import { createLogger } from "../utils/Logger.ts";
import EventDispatcher, { Listenable, EventDispatcherTypes, wildcardEventType, WildcardEventType } from "../utils/EventDispatcher.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../utils/EventUtils.ts";
import Device from "../Device.ts";
import {
  DeviceEventType,
  DeviceEventMessages,
  DeviceEventTypes,
  BoundDeviceEventListeners,
  DeviceEventMap,
} from "../DeviceEvents.ts";
import DevicePairSensorDataManager, {
  DevicePairSensorDataEventDispatcher,
} from "./DevicePairSensorDataManager.ts";
import { capitalizeFirstCharacter } from "../utils/stringUtils.ts";
import EventStream from "../utils/EventStream.ts";
import { Side, Sides } from "../InformationManager.ts";
import {
  StopVibrationOptions,
  VibrationEffectStep,
  VibrationOptions,
  VibrationPattern,
} from "../actuator/vibration/VibrationManager.ts";
import { SensorConfiguration } from "../sensor/SensorConfigurationManager.ts";
import {
  DevicePairSensorDataEventMessages,
  DevicePairSensorDataEventTypes,
} from "./DevicePairSensorDataManager.ts";
import {
  AddPrefixToInterfaceKeys,
  ExtendInterfaceValues,
  KeyOf,
} from "../utils/TypeScriptUtils.ts";
import DeviceManager, {
  WildcardDeviceEventMessage,
  wildcardDeviceEventType,
} from "../DeviceManager.ts";

const logger = createLogger("DevicePair", { log: false });

interface BaseDevicePairDeviceEventMessage {
  device: Device;
  side: Side;
}
type DevicePairDeviceEventMessages = ExtendInterfaceValues<
  AddPrefixToInterfaceKeys<DeviceEventMessages, "device" | Side>,
  BaseDevicePairDeviceEventMessage
>;

type DevicePairDeviceEventType = KeyOf<DevicePairDeviceEventMessages>;
function getDevicePairDeviceEventTypes(deviceEventType: DeviceEventType) {
  return ["device", ...Sides].map(
    (prefix) =>
      `${prefix}${capitalizeFirstCharacter(
        deviceEventType,
      )}` as DevicePairDeviceEventType,
  );
}
const DevicePairDeviceEventTypes = DeviceEventTypes.flatMap((eventType) =>
  getDevicePairDeviceEventTypes(eventType),
) as DevicePairDeviceEventType[];

/** a left and a right device's messages, matched up (each with the device it came from) */
export type DevicePairSides<Message> = {
  [side in Side]: Message & BaseDevicePairDeviceEventMessage;
};

export const DevicePairConnectionEventTypes = [
  "isConnected",
  wildcardDeviceEventType,
] as const;
export type DevicePairConnectionEventType =
  (typeof DevicePairConnectionEventTypes)[number];

export interface BaseDevicePairEventMessages {
  isConnected: { isConnected: boolean };
  [wildcardDeviceEventType]: WildcardDeviceEventMessage<BaseDevicePairDeviceEventMessage>;
}

export const DevicePairEventTypes = [
  ...DevicePairConnectionEventTypes,
  ...DevicePairSensorDataEventTypes,
  ...DevicePairDeviceEventTypes,
] as const;
export type DevicePairEventType = (typeof DevicePairEventTypes)[number];

export type DevicePairEventMessages = BaseDevicePairEventMessages &
  DevicePairSensorDataEventMessages &
  DevicePairDeviceEventMessages;

export type DevicePairEventDispatcherTypes = EventDispatcherTypes<
  DevicePair,
  DevicePairEventType,
  DevicePairEventMessages
>;
export type DevicePairEvent = DevicePairEventDispatcherTypes["Event"];
export type DevicePairEventMap = DevicePairEventDispatcherTypes["EventMap"];
export type DevicePairEventListenerMap =
  DevicePairEventDispatcherTypes["EventListenerMap"];
export type DevicePairEventDispatcher =
  DevicePairEventDispatcherTypes["EventDispatcher"];
export type BoundDevicePairEventListeners =
  DevicePairEventDispatcherTypes["BoundEventListeners"];

export const DevicePairTypes = ["insoles", "gloves", "rings", "wristbands"] as const;
export type DevicePairType = (typeof DevicePairTypes)[number];

class DevicePair extends Listenable<DevicePair, DevicePairEventType, DevicePairEventMessages> {
  constructor(type: DevicePairType) {
    super(DevicePairEventTypes);
    this.#type = type;
    this.#sensorDataManager.eventDispatcher = this
      .eventDispatcher as DevicePairSensorDataEventDispatcher;
  }

  get sides() {
    return Sides;
  }

  #type: DevicePairType;
  get type() {
    return this.#type;
  }


  // SIDES
  #left?: Device;
  get left() {
    return this.#left;
  }

  #right?: Device;
  get right() {
    return this.#right;
  }

  get isConnected() {
    return Sides.every((side) => this[side]?.isConnected);
  }
  get isPartiallyConnected() {
    return Sides.some((side) => this[side]?.isConnected);
  }
  get isHalfConnected() {
    return this.isPartiallyConnected && !this.isConnected;
  }
  #assertIsConnected() {
    logger.assertWithError(this.isConnected, "devicePair must be connected");
  }

  #isDeviceCorrectType(device: Device) {
    switch (this.type) {
      case "insoles":
        return device.isInsole;
      case "gloves":
        return device.isGlove;
      case "rings":
        return device.isRing;
      case "wristbands":
        return device.isWristband;
    }
  }

  assignDevice(device: Device) {
    if (!this.#isDeviceCorrectType(device)) {
      logger.log(
        `device is incorrect type ${device.type} for ${this.type} devicePair`,
      );
      return;
    }
    const side = device.side;

    const currentDevice = this[side];

    if (device == currentDevice) {
      logger.log("device already assigned");
      return;
    }

    if (currentDevice) {
      this.#removeDeviceEventListeners(currentDevice);
    }
    this.#addDeviceEventListeners(device);

    switch (side) {
      case "left":
        this.#left = device;
        break;
      case "right":
        this.#right = device;
        break;
    }

    logger.log(`assigned ${side} ${this.type} device`, device);

    this.resetPressureRange();

    this.dispatchEvent("isConnected", { isConnected: this.isConnected });
    this.dispatchEvent("deviceIsConnected", {
      device,
      isConnected: device.isConnected,
      side,
    });

    return currentDevice;
  }

  #addDeviceEventListeners(device: Device) {
    addEventListeners(device, this.#boundDeviceEventListeners);
  }
  #removeDeviceEventListeners(device: Device) {
    removeEventListeners(device, this.#boundDeviceEventListeners);
  }

  #removeDevice(device: Device) {
    const foundDevice = Sides.some((side) => {
      if (this[side] != device) {
        return false;
      }

      logger.log(`removing ${side} ${this.type} device`, device);
      removeEventListeners(device, this.#boundDeviceEventListeners);

      switch (side) {
        case "left":
          this.#left = undefined;
          break;
        case "right":
          this.#right = undefined;
          break;
      }

      return true;
    });
    if (foundDevice) {
      this.dispatchEvent("isConnected", { isConnected: this.isConnected });
    }
    return foundDevice;
  }

  #boundDeviceEventListeners: BoundDeviceEventListeners = {
    isConnected: this.#onDeviceIsConnected.bind(this),
    sensorData: this.#onDeviceSensorData.bind(this),
    type: this.#onDeviceGetType.bind(this),
    [wildcardEventType]: this.#onDeviceEvent.bind(this),
  };

  #onDeviceIsConnected(deviceEvent: DeviceEventMap["isConnected"]) {
    this.dispatchEvent("isConnected", { isConnected: this.isConnected });
  }

  #onDeviceGetType(deviceEvent: DeviceEventMap["type"]) {
    const { target: device } = deviceEvent;
    if (this[device.side] == device) {
      return;
    }
    const foundDevice = this.#removeDevice(device);
    if (!foundDevice) {
      return;
    }
    this.assignDevice(device);
  }
  #onDeviceEvent(deviceEvent: DeviceEventMap[WildcardEventType]) {
    const { type: deviceType, target: device, message } = deviceEvent;

    this.dispatchEvent(wildcardDeviceEventType, {
      ...message,
      device,
      deviceEventType: deviceType,
      side: device.side,
    });

    getDevicePairDeviceEventTypes(deviceType as DeviceEventType).forEach(
      (_type) => {
        this.dispatchEvent(_type, {
          ...message,
          device,
          side: device.side,
        });
      },
    );
  }

  // SENSOR CONFIGURATION
  async setSensorConfiguration(sensorConfiguration: SensorConfiguration) {
    for (let i = 0; i < Sides.length; i++) {
      const side = Sides[i];
      if (this[side]?.isConnected) {
        await this[side].setSensorConfiguration(sensorConfiguration);
      }
    }
  }

  // SENSOR DATA
  #sensorDataManager = new DevicePairSensorDataManager();
  #onDeviceSensorData(deviceEvent: DeviceEventMap["sensorData"]) {
    if (this.isConnected) {
      this.#sensorDataManager.onDeviceSensorData(deviceEvent);
    }
  }
  /**
   * A stream of the left and right devices' `type` events matched up: `{ left, right }`, once each side has a new
   * message since the last pair. When one side sends more often, its latest message is used. (For pressure, the
   * pair's own `"pressure"` stream also combines the two sides.)
   * @example
   * pair.streamSides("linearAcceleration").subscribe(({ left, right }) => {...});
   */
  streamSides<T extends keyof DeviceEventMessages & DeviceEventType>(
    type: T,
  ): EventStream<DevicePairSides<DeviceEventMessages[T]>, DevicePairEventType> {
    type Pair = DevicePairSides<DeviceEventMessages[T]>;
    return new EventStream<Pair, DevicePairEventType>(
      (emit, _end, signal) => {
        const latest: Partial<Pair> = {};
        const isNew = { left: false, right: false };
        Sides.forEach((side) => {
          const sideType = `${side}${capitalizeFirstCharacter(type)}` as DevicePairEventType;
          this.stream(sideType).subscribe(
            (message) => {
              latest[side] = message as Pair[Side];
              isNew[side] = true;
              if (isNew.left && isNew.right) {
                isNew.left = isNew.right = false;
                emit({ left: latest.left!, right: latest.right! });
              }
            },
            { signal },
          );
        });
      },
      (type) => this.stream(type),
    );
  }

  resetPressureRange(resetSides = true) {
    if (resetSides) {
      Sides.forEach((side) => this[side]?.resetPressureRange());
    }
    this.#sensorDataManager.resetPressureRange();
  }
  setPressureAutoRange(newPressureAutoRange: boolean) {
    Sides.forEach((side) =>
      this[side]?.setPressureAutoRange(newPressureAutoRange),
    );
  }
  togglePressureAutoRange() {
    Sides.forEach((side) => this[side]?.togglePressureAutoRange());
  }



  // VIBRATION
  /** device.vibrate() on both devices (the ones that are connected and have vibration) */
  async vibrate(pattern: VibrationPattern, options?: VibrationOptions) {
    return Promise.allSettled(
      this.#vibratingDevices.map((device) => device.vibrate(pattern, options)),
    );
  }
  /** device.playVibrationEffects() on both devices (the ones that are connected and have vibration) */
  async playVibrationEffects(
    effects: readonly VibrationEffectStep[],
    options?: VibrationOptions,
  ) {
    return Promise.allSettled(
      this.#vibratingDevices.map((device) =>
        device.playVibrationEffects(effects, options),
      ),
    );
  }
  /** device.stopVibration() on both devices (the ones that are connected and have vibration) */
  async stopVibration(options?: StopVibrationOptions) {
    return Promise.allSettled(
      this.#vibratingDevices.map((device) => device.stopVibration(options)),
    );
  }
  get #vibratingDevices() {
    return Sides.map((side) => this[side]).filter(
      (device) => device?.isConnected && device.hasVibration,
    ) as Device[];
  }

  // SHARED INSTANCES
  static #insoles = new DevicePair("insoles");
  static get insoles() {
    return this.#insoles;
  }
  static #gloves = new DevicePair("gloves");
  static get gloves() {
    return this.#gloves;
  }
  static #rings = new DevicePair("rings");
  static get rings() {
    return this.#rings;
  }
  static #wristbands = new DevicePair("wristbands");
  static get wristbands() {
    return this.#wristbands;
  }
  static {
    DeviceManager.addEventListener("deviceConnected", (event) => {
      const { device } = event.message;
      if (device.isInsole) {
        this.#insoles.assignDevice(device);
      }
      if (device.isGlove) {
        this.#gloves.assignDevice(device);
      }
      if (device.isRing) {
        this.#rings.assignDevice(device);
      }
      if (device.isWristband) {
        this.#wristbands.assignDevice(device);
      }
    });
  }
}

export default DevicePair;
