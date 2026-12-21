import { createLogger } from "../utils/Logger.ts";
import SensorDataManager, {
  SensorTypes,
  SensorType,
  readSensorType,
  serializeSensorType,
} from "./SensorDataManager.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import Device from "../Device.ts";
import { SendMessagesCallback } from "../DeviceMessages.ts";
import autoBind from "auto-bind";

const logger = createLogger("SensorConfigurationManager", { log: false });

export type SensorConfiguration = { [sensorType in SensorType]?: number };

export const MaxSensorRate = 2 ** 16 - 1;
export const SensorRateStep = 5;

export const SensorConfigurationMessageTypes = [
  "getSensorConfiguration",
  "setSensorConfiguration",
  /** the sensor types the device has now (sent again when they change: eg a pressure layout with positions) */
  "getAvailableSensorTypes",
] as const;
export type SensorConfigurationMessageType =
  (typeof SensorConfigurationMessageTypes)[number];

export const SensorConfigurationEventTypes = [
  "sensorConfiguration",
  "availableSensorTypes",
] as const;
export type SensorConfigurationEventType =
  (typeof SensorConfigurationEventTypes)[number];

export interface SensorConfigurationEventMessages {
  sensorConfiguration: { sensorConfiguration: SensorConfiguration };
  availableSensorTypes: { availableSensorTypes: SensorType[] };
}

export type SensorConfigurationEventDispatcher = EventDispatcher<
  Device,
  SensorConfigurationEventType,
  SensorConfigurationEventMessages
>;

export type SendSensorConfigurationMessagesCallback =
  SendMessagesCallback<SensorConfigurationMessageType>;

export function parseSensorConfiguration(
  dataView: DataView<ArrayBuffer>,
  callback?: (
    sensorType: SensorType,
    sensorRate: number,
    context?: any,
  ) => boolean,
  context?: any,
) {
  const parsedSensorConfiguration: SensorConfiguration = {};
  // [sensorType][rate u16] each (see SensorTypeIds)
  for (let byteOffset = 0; byteOffset < dataView.byteLength; ) {
    const { sensorType, id, byteOffset: offset } = readSensorType(dataView, byteOffset);
    byteOffset = offset + 2;
    if (byteOffset > dataView.byteLength) {
      break;
    }

    const sensorRate = dataView.getUint16(offset, true);
    logger.log({ sensorType, sensorRate });

    if (!sensorType) {
      logger.warn(`unknown sensorType ${id}`);
      continue;
    }
    if (callback && !callback(sensorType, sensorRate, context)) {
      continue;
    }
    parsedSensorConfiguration[sensorType] = sensorRate;
  }
  logger.log({ parsedSensorConfiguration });
  return parsedSensorConfiguration;
}

export function assertValidSensorRate(sensorRate: number) {
  logger.assertTypeWithError(sensorRate, "number");
  logger.assertWithError(
    sensorRate >= 0,
    `sensorRate must be 0 or greater (got ${sensorRate})`,
  );
  logger.assertWithError(
    sensorRate < MaxSensorRate,
    `sensorRate must be 0 or greater (got ${sensorRate})`,
  );
  logger.assertWithError(
    sensorRate % SensorRateStep == 0,
    `sensorRate must be multiple of ${SensorRateStep}`,
  );
}

export function serializeSensorConfiguration(
  sensorConfiguration: SensorConfiguration,
  availableSensorTypes?: SensorType[],
) {
  let sensorTypes = Object.keys(sensorConfiguration) as SensorType[];
  if (availableSensorTypes) {
    sensorTypes = sensorTypes.filter((sensorType) =>
      availableSensorTypes.includes(sensorType),
    );
  }
  const bytes: number[] = [];
  sensorTypes.forEach((sensorType) => {
    SensorDataManager.AssertValidSensorType(sensorType);
    const sensorRate = sensorConfiguration[sensorType]!;
    assertValidSensorRate(sensorRate);
    bytes.push(...serializeSensorType(sensorType), sensorRate & 255, sensorRate >> 8);
  });
  const dataView = new DataView(Uint8Array.from(bytes).buffer);
  logger.log({ sensorConfigurationData: dataView });
  return dataView;
}

class SensorConfigurationManager {
  constructor() {
    autoBind(this);
  }

  sendMessages!: SendSensorConfigurationMessagesCallback;

  eventDispatcher!: SensorConfigurationEventDispatcher;
  get addEventListener() {
    return this.eventDispatcher.addEventListener;
  }
  get #dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }
  get waitForEvent() {
    return this.eventDispatcher.waitForEvent;
  }

  #availableSensorTypes!: SensorType[];
  /**
   * the sensor types the device has now (they can change: eg a pressure layout with positions offers
   * "pressureCenter"), and its "availableSensorTypes" event when they do. A copy
   */
  get availableSensorTypes() {
    return (this.#availableSensorTypes || []).slice();
  }
  /** whether the device sends its available sensor types (otherwise they're the ones in its sensor configuration) */
  #hasAvailableSensorTypesMessage = false;

  hasSensorType(sensorType: SensorType) {
    return this.availableSensorTypes.includes(sensorType);
  }
  hasSensorTypes(sensorTypes: SensorType[]) {
    return sensorTypes.every((sensorType) => this.hasSensorType(sensorType));
  }

  #configuration: SensorConfiguration = {};
  get configuration() {
    return this.#configuration;
  }

  #updateConfiguration(updatedConfiguration: SensorConfiguration) {
    this.#configuration = updatedConfiguration;
    logger.log({ updatedConfiguration: this.#configuration });
    this.#dispatchEvent("sensorConfiguration", {
      sensorConfiguration: this.configuration,
    });
  }

  clear() {
    this.#availableSensorTypes = [];
    this.#hasAvailableSensorTypesMessage = false;
    this.#updateConfiguration({});
  }

  #isRedundant(sensorConfiguration: SensorConfiguration) {
    let sensorTypes = Object.keys(sensorConfiguration) as SensorType[];
    return sensorTypes.every((sensorType) => {
      return this.configuration[sensorType] == sensorConfiguration[sensorType];
    });
  }

  async setConfiguration(
    newSensorConfiguration: SensorConfiguration,
    clearRest?: boolean,
    sendImmediately?: boolean,
  ) {
    newSensorConfiguration = structuredClone(newSensorConfiguration);
    if (clearRest) {
      newSensorConfiguration = Object.assign(
        structuredClone(this.zeroSensorConfiguration),
        newSensorConfiguration,
      );
    }
    logger.log({ newSensorConfiguration });
    if (this.#isRedundant(newSensorConfiguration)) {
      logger.log("redundant sensor configuration");
      return;
    }
    const sensorTypes = Object.keys(newSensorConfiguration) as SensorType[];
    sensorTypes.forEach((sensorType) => {
      const sensorRate = newSensorConfiguration[sensorType];
      if (this.configuration[sensorType] == sensorRate) {
        delete newSensorConfiguration[sensorType];
      }
    });

    const unavailableSensorTypes = (Object.keys(newSensorConfiguration) as SensorType[]).filter(
      (sensorType) => !this.hasSensorType(sensorType),
    );
    if (unavailableSensorTypes.length > 0) {
      logger.warn(`skipping sensor types the device doesn't have (now): ${unavailableSensorTypes.join(", ")}`);
    }
    const setSensorConfigurationData = serializeSensorConfiguration(
      newSensorConfiguration,
      this.availableSensorTypes,
    );
    logger.log({ setSensorConfigurationData });

    const promise = this.waitForEvent("sensorConfiguration");
    this.sendMessages(
      [
        {
          type: "setSensorConfiguration",
          data: setSensorConfigurationData.buffer,
        },
      ],
      sendImmediately,
    );
    await promise;
  }
  async toggleSensor(
    sensorType: SensorType,
    sensorRate: number,
    clearRest?: boolean,
    sendImmediately?: boolean,
  ) {
    const newSensorConfiguration: SensorConfiguration = {};
    if (this.configuration[sensorType]) {
      newSensorConfiguration[sensorType] = 0;
    } else {
      newSensorConfiguration[sensorType] = sensorRate;
    }
    await this.setConfiguration(
      newSensorConfiguration,
      clearRest,
      sendImmediately,
    );
  }

  #parse(dataView: DataView<ArrayBuffer>, isFull: boolean) {
    const parsedSensorConfiguration = parseSensorConfiguration(dataView);
    logger.log({ parsedSensorConfiguration });
    // (a device that doesn't send its available sensor types: they're the ones in its sensor configuration, which can
    // come in more than one message)
    if (isFull && !this.#hasAvailableSensorTypesMessage) {
      const sensorTypes = Object.keys(
        parsedSensorConfiguration,
      ) as SensorType[];
      const newSensorTypes = sensorTypes.filter((sensorType) => !this.hasSensorType(sensorType));
      if (newSensorTypes.length > 0) {
        this.#availableSensorTypes = [...this.availableSensorTypes, ...newSensorTypes];
        logger.log("availableSensorTypes", this.#availableSensorTypes);
        this.#dispatchEvent("availableSensorTypes", { availableSensorTypes: this.availableSensorTypes });
      }
    }
    return parsedSensorConfiguration;
  }

  /** replaces the available sensor types, and drops the ones that are gone from the configuration */
  #parseAvailableSensorTypes(dataView: DataView<ArrayBuffer>) {
    this.#hasAvailableSensorTypesMessage = true;
    const availableSensorTypes: SensorType[] = [];
    for (let byteOffset = 0; byteOffset < dataView.byteLength; ) {
      const { sensorType, id, byteOffset: offset } = readSensorType(dataView, byteOffset);
      byteOffset = offset;
      if (!sensorType) {
        logger.warn(`unknown sensorType ${id}`);
        continue;
      }
      availableSensorTypes.push(sensorType);
    }
    const didChange =
      availableSensorTypes.length != this.availableSensorTypes.length ||
      availableSensorTypes.some((sensorType) => !this.hasSensorType(sensorType));
    this.#availableSensorTypes = availableSensorTypes;
    logger.log({ availableSensorTypes });
    if (didChange) {
      this.#dispatchEvent("availableSensorTypes", { availableSensorTypes: this.availableSensorTypes });
    }
    const goneSensorTypes = (Object.keys(this.configuration) as SensorType[]).filter(
      (sensorType) => !availableSensorTypes.includes(sensorType),
    );
    if (goneSensorTypes.length > 0) {
      const configuration = { ...this.configuration };
      goneSensorTypes.forEach((sensorType) => delete configuration[sensorType]);
      this.#updateConfiguration(configuration);
    }
  }

  static #AssertValidSensorRate(sensorRate: number) {
    logger.assertTypeWithError(sensorRate, "number");
    logger.assertWithError(
      sensorRate >= 0,
      `sensorRate must be 0 or greater (got ${sensorRate})`,
    );
    logger.assertWithError(
      sensorRate < MaxSensorRate,
      `sensorRate must be 0 or greater (got ${sensorRate})`,
    );
    logger.assertWithError(
      sensorRate % SensorRateStep == 0,
      `sensorRate must be multiple of ${SensorRateStep}`,
    );
  }

  #assertValidSensorRate(sensorRate: number) {
    SensorConfigurationManager.#AssertValidSensorRate(sensorRate);
  }

  // ZERO
  static #ZeroSensorConfiguration: SensorConfiguration = {};
  static get ZeroSensorConfiguration() {
    return this.#ZeroSensorConfiguration;
  }
  static {
    SensorTypes.forEach((sensorType) => {
      this.#ZeroSensorConfiguration[sensorType] = 0;
    });
  }
  get zeroSensorConfiguration() {
    const zeroSensorConfiguration: SensorConfiguration = {};
    this.#availableSensorTypes.forEach((sensorType) => {
      zeroSensorConfiguration[sensorType] = 0;
    });
    return zeroSensorConfiguration;
  }
  async clearSensorConfiguration() {
    return this.setConfiguration(this.zeroSensorConfiguration);
  }

  // MESSAGE
  parseMessage(
    messageType: SensorConfigurationMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "getAvailableSensorTypes":
        this.#parseAvailableSensorTypes(dataView);
        break;
      case "getSensorConfiguration":
      case "setSensorConfiguration":
        // the device replies to "set" with only the sensors it was sent, and may send "get" in more than one message -
        // so each reply is merged into the configuration (the sensors in "get" replies are the ones it has)
        this.#updateConfiguration({
          ...this.configuration,
          ...this.#parse(dataView, messageType == "getSensorConfiguration"),
        });
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }
}

export default SensorConfigurationManager;
