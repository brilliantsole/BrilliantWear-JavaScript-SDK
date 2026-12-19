import { createConsole } from "../utils/Console.ts";
import SensorDataManager, {
  SensorTypes,
  SensorType,
} from "./SensorDataManager.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import Device, { SendMessagesCallback } from "../Device.ts";
import autoBind from "auto-bind";

const _console = createConsole("SensorConfigurationManager", { log: false });

export type SensorConfiguration = { [sensorType in SensorType]?: number };

export const MaxSensorRate = 2 ** 16 - 1;
export const SensorRateStep = 5;

export const SensorConfigurationMessageTypes = [
  "getSensorConfiguration",
  "setSensorConfiguration",
] as const;
export type SensorConfigurationMessageType =
  (typeof SensorConfigurationMessageTypes)[number];

export const SensorConfigurationEventTypes = SensorConfigurationMessageTypes;
export type SensorConfigurationEventType =
  (typeof SensorConfigurationEventTypes)[number];

export interface SensorConfigurationEventMessages {
  getSensorConfiguration: { sensorConfiguration: SensorConfiguration };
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
  for (let byteOffset = 0; byteOffset < dataView.byteLength; byteOffset += 3) {
    const sensorTypeIndex = dataView.getUint8(byteOffset);
    const sensorType = SensorTypes[sensorTypeIndex];

    const sensorRate = dataView.getUint16(byteOffset + 1, true);
    _console.log({ sensorType, sensorRate });

    if (!sensorType) {
      _console.warn(`unknown sensorType index ${sensorTypeIndex}`);
      continue;
    }
    if (callback && !callback(sensorType, sensorRate, context)) {
      continue;
    }
    parsedSensorConfiguration[sensorType] = sensorRate;
  }
  _console.log({ parsedSensorConfiguration });
  return parsedSensorConfiguration;
}

export function assertValidSensorRate(sensorRate: number) {
  _console.assertTypeWithError(sensorRate, "number");
  _console.assertWithError(
    sensorRate >= 0,
    `sensorRate must be 0 or greater (got ${sensorRate})`,
  );
  _console.assertWithError(
    sensorRate < MaxSensorRate,
    `sensorRate must be 0 or greater (got ${sensorRate})`,
  );
  _console.assertWithError(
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
  const dataView = new DataView(new ArrayBuffer(sensorTypes.length * 3));
  sensorTypes.forEach((sensorType, index) => {
    SensorDataManager.AssertValidSensorType(sensorType);
    const sensorTypeEnum = SensorTypes.indexOf(sensorType);
    dataView.setUint8(index * 3, sensorTypeEnum);

    const sensorRate = sensorConfiguration[sensorType]!;
    assertValidSensorRate(sensorRate);
    dataView.setUint16(index * 3 + 1, sensorRate, true);
  });
  _console.log({ sensorConfigurationData: dataView });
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
  get availableSensorTypes() {
    return this.#availableSensorTypes || [];
  }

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
    _console.log({ updatedConfiguration: this.#configuration });
    this.#dispatchEvent("getSensorConfiguration", {
      sensorConfiguration: this.configuration,
    });
  }

  clear() {
    this.#availableSensorTypes = [];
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
    _console.log({ newSensorConfiguration });
    if (this.#isRedundant(newSensorConfiguration)) {
      _console.log("redundant sensor configuration");
      return;
    }
    const sensorTypes = Object.keys(newSensorConfiguration) as SensorType[];
    sensorTypes.forEach((sensorType) => {
      const sensorRate = newSensorConfiguration[sensorType];
      if (this.configuration[sensorType] == sensorRate) {
        delete newSensorConfiguration[sensorType];
      }
    });

    const setSensorConfigurationData = serializeSensorConfiguration(
      newSensorConfiguration,
      this.availableSensorTypes,
    );
    _console.log({ setSensorConfigurationData });

    const promise = this.waitForEvent("getSensorConfiguration");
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
    _console.log({ parsedSensorConfiguration });
    if (isFull) {
      const sensorTypes = Object.keys(
        parsedSensorConfiguration,
      ) as SensorType[];
      this.#availableSensorTypes = [
        ...this.availableSensorTypes,
        ...sensorTypes.filter((sensorType) => !this.hasSensorType(sensorType)),
      ];
      _console.log("availableSensorTypes", this.#availableSensorTypes);
    }
    return parsedSensorConfiguration;
  }

  static #AssertValidSensorRate(sensorRate: number) {
    _console.assertTypeWithError(sensorRate, "number");
    _console.assertWithError(
      sensorRate >= 0,
      `sensorRate must be 0 or greater (got ${sensorRate})`,
    );
    _console.assertWithError(
      sensorRate < MaxSensorRate,
      `sensorRate must be 0 or greater (got ${sensorRate})`,
    );
    _console.assertWithError(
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
    _console.log({ messageType, isSending }, dataView);

    switch (messageType) {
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
