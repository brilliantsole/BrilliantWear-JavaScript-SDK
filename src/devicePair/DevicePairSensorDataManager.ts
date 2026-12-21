import DevicePairPressureSensorDataManager, {
  DevicePairPressureDataEventMessages,
} from "./DevicePairPressureSensorDataManager.ts";
import { createLogger } from "../utils/Logger.ts";
import { Side } from "../InformationManager.ts";
import { SensorType } from "../sensor/SensorDataManager.ts";
import { DeviceEventMap } from "../DeviceEvents.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import DevicePair from "./DevicePair.ts";
import {
  AddKeysAsPropertyToInterface,
  ExtendInterfaceValues,
  ValueOf,
} from "../utils/TypeScriptUtils.ts";

const logger = createLogger("DevicePairSensorDataManager", { log: false });

export const DevicePairSensorTypes = ["pressure", "sensorData"] as const;
export type DevicePairSensorType = (typeof DevicePairSensorTypes)[number];

export const DevicePairSensorDataEventTypes = DevicePairSensorTypes;
export type DevicePairSensorDataEventType =
  (typeof DevicePairSensorDataEventTypes)[number];

export type DevicePairSensorDataTimestamps = { [side in Side]: number };

interface BaseDevicePairSensorDataEventMessage {
  timestamps: DevicePairSensorDataTimestamps;
}

type BaseDevicePairSensorDataEventMessages =
  DevicePairPressureDataEventMessages;
type _DevicePairSensorDataEventMessages = ExtendInterfaceValues<
  AddKeysAsPropertyToInterface<
    BaseDevicePairSensorDataEventMessages,
    "sensorType"
  >,
  BaseDevicePairSensorDataEventMessage
>;

export type DevicePairSensorDataEventMessage =
  ValueOf<_DevicePairSensorDataEventMessages>;
interface AnyDevicePairSensorDataEventMessages {
  sensorData: DevicePairSensorDataEventMessage;
}
export type DevicePairSensorDataEventMessages =
  _DevicePairSensorDataEventMessages & AnyDevicePairSensorDataEventMessages;

export type DevicePairSensorDataEventDispatcher = EventDispatcher<
  DevicePair,
  DevicePairSensorDataEventType,
  DevicePairSensorDataEventMessages
>;

class DevicePairSensorDataManager {
  eventDispatcher!: DevicePairSensorDataEventDispatcher;
  get dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }

  #timestamps: {
    [sensorType in SensorType]?: Partial<DevicePairSensorDataTimestamps>;
  } = {};

  pressureSensorDataManager = new DevicePairPressureSensorDataManager();
  resetPressureRange() {
    this.pressureSensorDataManager.resetPressureRange();
  }

  /** a side's sensor data update: each of its sensor types the pair uses */
  onDeviceSensorData(event: DeviceEventMap["sensorData"]) {
    for (const sensorType of event.message.sensorTypes) {
      this.#onDeviceSensorType(event, sensorType);
    }
  }
  #onDeviceSensorType(event: DeviceEventMap["sensorData"], sensorType: SensorType) {
    const { timestamp } = event.message;

    logger.log({ sensorType, timestamp, event });

    if (!this.#timestamps[sensorType]) {
      this.#timestamps[sensorType] = {};
    }
    this.#timestamps[sensorType]![event.target.side] = timestamp;

    let value;
    // (the pair's sensor type: its "pressure" comes from each side's "pressureTotal" and "pressureCenter")
    let pairSensorType: "pressure" | undefined;
    switch (sensorType) {
      case "pressureTotal":
        pairSensorType = "pressure";
        value = this.pressureSensorDataManager.onDevicePressureTotal(
          event as unknown as DeviceEventMap["pressureTotal"],
        );
        break;
      case "pressureCenter":
        this.pressureSensorDataManager.onDevicePressureCenter(
          event as unknown as DeviceEventMap["pressureCenter"],
        );
        break;
      case "pressureContact":
        if (!(event.message as unknown as DeviceEventMap["pressureContact"]["message"]).pressureContact.isDown) {
          this.pressureSensorDataManager.onDevicePressureUp(event.target.side);
        }
        break;
      default:
        logger.log(`uncaught sensorType "${sensorType}"`);
        break;
    }

    if (value && pairSensorType) {
      // (each side's time of the device sensor type it came from)
      const timestamps = Object.assign(
        {},
        this.#timestamps[sensorType],
      ) as DevicePairSensorDataTimestamps;
      const message = { sensorType: pairSensorType, timestamps, pressure: value };
      this.dispatchEvent(pairSensorType, message);
      this.dispatchEvent("sensorData", message);
    } else {
      logger.log("no value received");
    }
  }
}

export default DevicePairSensorDataManager;
