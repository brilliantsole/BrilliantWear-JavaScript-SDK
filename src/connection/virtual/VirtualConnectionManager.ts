import { createLogger } from "../../utils/Logger.ts";
import BaseConnectionManager, {
  ConnectionManagerConnectOptions,
  TxRxMessageIds,
  TxRxMessageType,
} from "../BaseConnectionManager.ts";
import { createIdMessage, parseIdMessages } from "../../utils/MessageIds.ts";
import { concatenateArrayBuffers } from "../../utils/ArrayBufferUtils.ts";
import { textDecoder, textEncoder } from "../../utils/Text.ts";
import { ProtocolVersion } from "../../version.ts";
import {
  DeviceType,
  DeviceTypes,
  ChargingStatuses,
} from "../../InformationManager.ts";
import { DeviceInformation } from "../../DeviceInformationManager.ts";
import {
  SensorType,
  serializeSensorType,
} from "../../sensor/SensorDataManager.ts";
import {
  SensorConfiguration,
  parseSensorConfiguration,
} from "../../sensor/SensorConfigurationManager.ts";
import {
  Vibration,
  VibrationLocation,
  VibrationLocations,
  parseVibrations,
} from "../../actuator/vibration/VibrationManager.ts";
import {
  LedType,
  LedTypes,
  LedValueTypes,
} from "../../actuator/led/LEDManager.ts";
import { DisplayColorRGB } from "../../actuator/display/DisplayUtils.ts";
import { Vector2 } from "../../utils/MathUtils.ts";
import {
  VirtualEventSensorTypes,
  VirtualSensorValue,
  VirtualSensorValues,
  getVirtualSensorRange,
  getVirtualSensorScalar,
  serializeVirtualSensorEntry,
  serializeVirtualSensorValue,
} from "./VirtualSensorData.ts";
import {
  VirtualMicrophone,
  VirtualMicrophoneOptions,
  VirtualMicrophoneStatus,
} from "./VirtualMicrophone.ts";
import { MicrophoneConfiguration } from "../../sensor/microphone/MicrophoneManager.ts";

const logger = createLogger("VirtualConnectionManager", { log: false });

/** an LED a virtual device has: its type, and for single-color LEDs, its color at full brightness (default white) */
export type VirtualLed = LedType | { type: LedType; maxColor?: DisplayColorRGB };

/** What a virtual device is (see VirtualDeviceAdapter) - what update() can change */
export interface VirtualDeviceProperties {
  /** default "Virtual Device" */
  name?: string;
  /** default "generic" */
  type?: DeviceType;
  /** the types it can be set to (device.setType), default [type] */
  availableTypes?: DeviceType[];
  /** default: a random one, made when the adapter is */
  id?: string;
  /** 0 to 100 (default 100) */
  batteryLevel?: number;
  /** left out: the device doesn't say whether it's charging */
  isCharging?: boolean;
  /** what device.deviceInformation shows (its softwareRevision is the SDK's protocol version) */
  deviceInformation?: Partial<
    Pick<
      DeviceInformation,
      | "manufacturerName"
      | "modelNumber"
      | "hardwareRevision"
      | "firmwareRevision"
      | "serialNumber"
    >
  >;

  /** the sensor types it has (device.sensorTypes) */
  sensorTypes?: SensorType[];
  /** its pressure sensors' positions (0 to 1, like device.pressureSensorPositions): how many it has */
  pressureSensorPositions?: Vector2[];
  /** how many pressure sensors it has, without positions (default: pressureSensorPositions' length) */
  numberOfPressureSensors?: number;
  numberOfButtons?: number;
  numberOfTouches?: number;
  numberOfToggles?: number;

  /** where it can vibrate (device.vibrationLocations): its vibrations go to onVibration */
  vibrationLocations?: VibrationLocation[];
  /** its LEDs (device.leds): their colors go to onLeds */
  leds?: VirtualLed[];
  /**
   * what its microphone offers, with "microphone" in sensorTypes (default: 16000 Hz, every compression, -20 to 20 dB).
   * Its samples come from getMicrophoneData, or VirtualConnectionManager.setMicrophoneData
   */
  microphone?: VirtualMicrophoneOptions;
}

/**
 * A virtual device: a device made in code, that the rest of the SDK (and the app, and servers sharing it) can't tell
 * from a real one - a phone's sensors as a device, a prototype, recorded data played back, a test...
 *
 * It says what it is (VirtualDeviceProperties), gives its sensors' values, and gets what the app sends it. Its
 * sensors' values come from getSensorData (pulled, at the rates the app sets), or from
 * VirtualConnectionManager.setSensorData (pushed) - either, or both.
 *
 * Every method is optional: what it leaves out, it doesn't have (or ignores).
 */
export interface VirtualDeviceAdapter extends VirtualDeviceProperties {
  /**
   * A sensor type's value now (see VirtualSensorValue), or undefined for none. Called at the sensor type's rate while
   * it's on (see onSensorConfiguration). The pressure types the device works out from "pressure" ("pressureTotal",
   * "pressureCenter"...) don't need their own
   */
  getSensorData?(
    sensorType: SensorType,
    context: { timestamp: number },
  ): VirtualSensorValue | undefined;
  /** the sensors' rates changed (ms, 0: off) - eg to start or stop the sensors the values come from */
  onSensorConfiguration?(sensorConfiguration: SensorConfiguration): void;
  /** the app wants it to vibrate (see device.vibrate): each of its vibrations, with every step written out */
  onVibration?(vibrations: Vibration[]): void;
  /** the app wants it to stop vibrating there */
  onStopVibration?(locations: VibrationLocation[]): void;
  /** its LEDs' colors changed: every LED's color, by index */
  onLeds?(colors: DisplayColorRGB[]): void;
  /**
   * The microphone's next samples (-1 to 1, `sampleCount` of them at `sampleRate`), while the app has it streaming:
   * called every 20 ms or so. Undefined or empty: none (the app sees a gap). Without it, push them with
   * VirtualConnectionManager.setMicrophoneData
   */
  getMicrophoneData?(
    sampleCount: number,
    context: { sampleRate: number; timestamp: number },
  ): ArrayLike<number> | undefined;
  /** the app started or stopped the microphone - eg to open the real microphone only while it's streaming */
  onMicrophoneStatus?(status: VirtualMicrophoneStatus): void;
  /** the app changed the microphone's settings (sampleRate, compression, gain) */
  onMicrophoneConfiguration?(microphoneConfiguration: MicrophoneConfiguration): void;
  /** the app renamed it (device.setName) */
  onSetName?(name: string): void;
  /** the app changed its type (device.setType) */
  onSetType?(type: DeviceType): void;
  /**
   * Every message the app sends it, before the device handles it - for what the adapter does itself. Return true when
   * it's handled (the device then ignores it); `sendMessage` answers (see VirtualConnectionManager.sendMessage)
   */
  onMessage?(
    messageType: TxRxMessageType,
    data: DataView<ArrayBuffer>,
    sendMessage: (messageType: TxRxMessageType, data?: ArrayBuffer | ArrayBufferView) => void,
  ): boolean | void;
}

// (the pressure types worked out from "pressure", like the firmware does)
const derivedPressureSensorTypes: SensorType[] = [
  "pressureRaw",
  "pressureTotal",
  "pressureCenter",
  "pressureContactArea",
  "pressureContact",
];
const pressureContactThreshold = 0.02;
const pressureDownThreshold = 0.02;
const pressureUpThreshold = 0.01;

/** the order the firmware sends its required information in (the ones a virtual device has) */
const requiredInformationMessageTypes: TxRxMessageType[] = [
  "isCharging",
  "getId",
  "getMtu",
  "getName",
  "getType",
  "getAvailableTypes",
  "getCurrentTime",
  "getAvailableSensorTypes",
  "getSensorConfiguration",
  "getSensorScalars",
  "getSensorCounts",
  "getSensorRanges",
  "getSensorPositions",
  "getVibrationLocations",
  "fileTransferStatus",
  "isWifiAvailable",
  "isDisplayAvailable",
  "getLedInformation",
  "getMicrophoneInformation",
  "getMicrophoneConfiguration",
  "microphoneStatus",
];
/** sensor types the scheduler doesn't sample: they have their own messages */
const unsampledSensorTypes: SensorType[] = ["microphone", "camera"];

let virtualDeviceCount = 0;

/**
 * The connection to a virtual device (see VirtualDeviceAdapter): it acts as the device's firmware, so the device works
 * like any other - including through servers, which pass it on to their clients.
 *
 * ```js
 * const device = await DeviceManager.connectVirtualDevice({
 *   name: "Virtual Insole",
 *   type: "leftInsole",
 *   sensorTypes: ["pressure", "pressureCenter", "acceleration"],
 *   pressureSensorPositions: [{ x: 0.3, y: 0.1 }, { x: 0.6, y: 0.9 }],
 *   getSensorData(sensorType, { timestamp }) {
 *     if (sensorType == "pressure") return [Math.random(), Math.random()];
 *     if (sensorType == "acceleration") return { x: 0, y: -1, z: 0 };
 *   },
 * });
 * ```
 * To push values, change it while it's connected, or answer messages, keep the connection:
 * `const connection = new VirtualConnectionManager(adapter)`, then `DeviceManager.connectVirtualDevice(connection)`
 */
class VirtualConnectionManager extends BaseConnectionManager {
  static type = "virtual" as const;
  readonly type = VirtualConnectionManager.type;

  // (not a Bluetooth device)
  get bluetoothId() {
    return "";
  }
  get isAvailable() {
    return true;
  }
  get receivesDeviceInformationAfterConnecting() {
    return true;
  }
  get canReconnect() {
    return true;
  }

  defaultMtu = 2 ** 10;

  #adapter: VirtualDeviceAdapter;
  /** what the device is now, and its callbacks (the adapter it was made with, with update()'s changes) */
  get adapter(): Readonly<VirtualDeviceAdapter> {
    return this.#adapter;
  }

  /** (its microphone: with "microphone" in sensorTypes) */
  #microphone: VirtualMicrophone;
  get #hasMicrophone() {
    return this.#sensorTypes.includes("microphone");
  }

  constructor(adapter: VirtualDeviceAdapter = {}) {
    super();
    this.mtu = this.defaultMtu;
    this.#adapter = { ...adapter };
    this.#adapter.id ??= `virtual-${Date.now().toString(36)}-${++virtualDeviceCount}`;
    this.#assertValid(this.#adapter);
    const connection = this;
    this.#microphone = new VirtualMicrophone({
      get options() {
        return connection.#adapter.microphone ?? {};
      },
      get isConnected() {
        return connection.status == "connected";
      },
      get getMicrophoneData() {
        const { getMicrophoneData } = connection.#adapter;
        return (
          getMicrophoneData &&
          ((sampleCount: number, context: { sampleRate: number; timestamp: number }) =>
            getMicrophoneData.call(connection.#adapter, sampleCount, context))
        );
      },
      onMicrophoneStatus: (status) => connection.#adapter.onMicrophoneStatus?.(status),
      onMicrophoneConfiguration: (configuration) => connection.#adapter.onMicrophoneConfiguration?.(configuration),
      queueRxMessage: (messageType, data) => connection.#queueRxMessage(messageType, data),
      flushRxMessages: () => connection.#flushRxMessages(),
    });
  }

  #assertValid(adapter: VirtualDeviceAdapter) {
    const type = adapter.type ?? "generic";
    logger.assertWithError(DeviceTypes.includes(type), `invalid type "${type}"`);
    adapter.availableTypes?.forEach((availableType) =>
      logger.assertWithError(DeviceTypes.includes(availableType), `invalid type "${availableType}"`),
    );
    adapter.vibrationLocations?.forEach((location) =>
      logger.assertWithError(VibrationLocations.includes(location), `invalid vibration location "${location}"`),
    );
    adapter.leds?.forEach((led) => {
      const ledType = typeof led == "string" ? led : led.type;
      logger.assertWithError(LedTypes.includes(ledType), `invalid LED type "${ledType}"`);
    });
  }

  // PROPERTIES
  get #name() {
    return this.#adapter.name ?? "Virtual Device";
  }
  get #type() {
    return this.#adapter.type ?? "generic";
  }
  get #availableTypes() {
    const availableTypes = this.#adapter.availableTypes ?? [this.#type];
    return availableTypes.includes(this.#type) ? availableTypes : [this.#type, ...availableTypes];
  }
  get #sensorTypes() {
    return this.#adapter.sensorTypes ?? [];
  }
  get #numberOfPressureSensors() {
    return this.#adapter.numberOfPressureSensors ?? this.#adapter.pressureSensorPositions?.length ?? 0;
  }
  get #leds() {
    return (this.#adapter.leds ?? []).map((led) => (typeof led == "string" ? { type: led } : led));
  }

  /**
   * Changes what the device is (and its callbacks): while it's connected, the app sees the changes right away, like a
   * real device's (eg device.batteryLevel, device.sensorTypes). Sensor types it no longer has are turned off
   */
  update(changes: Partial<VirtualDeviceAdapter>) {
    const adapter = { ...this.#adapter, ...changes };
    this.#assertValid(adapter);
    this.#adapter = adapter;
    if (this.status != "connected") {
      return;
    }
    const has = (...keys: (keyof VirtualDeviceAdapter)[]) => keys.some((key) => key in changes);
    if (has("batteryLevel")) {
      this.#sendBatteryLevel();
    }
    if (has("deviceInformation")) {
      this.#sendDeviceInformation();
    }
    const messageTypes: TxRxMessageType[] = [];
    if (has("isCharging")) messageTypes.push("isCharging");
    if (has("name")) messageTypes.push("getName");
    if (has("type", "availableTypes")) messageTypes.push("getType", "getAvailableTypes");
    if (has("sensorTypes")) {
      // (rates of the sensor types it no longer has are dropped)
      this.#sensorConfiguration.forEach((_, sensorType) => {
        if (!this.#sensorTypes.includes(sensorType)) {
          this.#sensorConfiguration.delete(sensorType);
        }
      });
      messageTypes.push("getAvailableSensorTypes", "getSensorConfiguration", "getSensorScalars", "getSensorRanges");
    }
    if (has("sensorTypes", "numberOfPressureSensors", "pressureSensorPositions", "numberOfButtons", "numberOfTouches", "numberOfToggles")) {
      messageTypes.push("getSensorCounts", "getSensorPositions");
    }
    if (has("vibrationLocations")) messageTypes.push("getVibrationLocations");
    if (has("leds")) messageTypes.push("getLedInformation");
    if (has("microphone", "sensorTypes") && this.#hasMicrophone) {
      messageTypes.push("getMicrophoneInformation", "getMicrophoneConfiguration");
    }
    if (has("sensorTypes") && !this.#hasMicrophone) {
      this.#microphone.stop();
    }
    messageTypes.forEach((messageType) => this.#answer(messageType));
    this.#flushRxMessages();
    if (has("sensorTypes")) {
      this.#onSensorConfigurationChanged();
    }
  }

  // CONNECTION
  async connect(options?: ConnectionManagerConnectOptions) {
    const canContinue = await super.connect(options);
    if (!canContinue) {
      return false;
    }
    this.#connect();
    return true;
  }
  async reconnect() {
    const canContinue = await super.reconnect();
    if (!canContinue) {
      return false;
    }
    this.#connect();
    return true;
  }
  #connect() {
    // (like a real device: it comes up a moment later)
    setTimeout(() => {
      if (this.status != "connecting") {
        return;
      }
      if (this._checkSignalIfAborted()) {
        return;
      }
      this.status = "connected";
      this.#sendDeviceInformation();
      this.#sendBatteryLevel();
    });
  }
  async disconnect() {
    const canContinue = await super.disconnect();
    if (!canContinue) {
      return false;
    }
    setTimeout(() => {
      if (this.status == "disconnecting") {
        this.status = "notConnected";
      }
    });
    return true;
  }
  protected set status(newStatus) {
    super.status = newStatus;
    if (newStatus == "notConnected") {
      this.#onDisconnected();
    }
  }
  get status() {
    return super.status;
  }
  #onDisconnected() {
    this.#microphone.stop();
    this.#rxMessages.length = 0;
    this.#isPressureDown = false;
    this.#latestValues.clear();
    if (this.#sensorConfiguration.size > 0) {
      // (its sensors turn off, like a real device's)
      this.#sensorConfiguration.clear();
      this.#onSensorConfigurationChanged();
    }
  }

  #sendDeviceInformation() {
    const deviceInformation = {
      ...this.#adapter.deviceInformation,
      softwareRevision: String(ProtocolVersion),
    };
    Object.entries(deviceInformation).forEach(([type, value]) => {
      if (typeof value != "string") {
        return;
      }
      this.onMessageReceived?.(
        type as keyof DeviceInformation,
        new DataView(textEncoder.encode(value).buffer as ArrayBuffer),
      );
    });
    this.onMessagesReceived?.();
  }
  #sendBatteryLevel() {
    const batteryLevel = Math.round(Math.min(Math.max(this.#adapter.batteryLevel ?? 100, 0), 100));
    this.onMessageReceived?.("batteryLevel", new DataView(Uint8Array.of(batteryLevel).buffer));
    this.onMessagesReceived?.();
  }

  // MESSAGES FROM THE DEVICE
  #rxMessages: ArrayBuffer[] = [];
  #flushTimeoutId?: ReturnType<typeof setTimeout>;
  /**
   * Sends a message from the device to the app, as its firmware would (eg an answer in onMessage, or what the device
   * does on its own). It's sent with the device's other messages, a moment later
   */
  sendMessage(messageType: TxRxMessageType, data?: ArrayBuffer | ArrayBufferView) {
    this.assertIsConnected();
    this.#queueRxMessage(messageType, data);
    this.#flushTimeoutId ??= setTimeout(() => this.#flushRxMessages());
  }
  #queueRxMessage(messageType: TxRxMessageType, data?: ArrayBuffer | ArrayBufferView | number[]) {
    let arrayBuffer: ArrayBuffer | undefined;
    if (Array.isArray(data)) {
      arrayBuffer = Uint8Array.from(data).buffer;
    } else if (data instanceof ArrayBuffer) {
      arrayBuffer = data;
    } else if (data) {
      arrayBuffer = new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice().buffer;
    }
    this.#rxMessages.push(createIdMessage(TxRxMessageIds, { type: messageType, data: arrayBuffer }));
  }
  #flushRxMessages() {
    if (this.#flushTimeoutId != undefined) {
      clearTimeout(this.#flushTimeoutId);
      this.#flushTimeoutId = undefined;
    }
    if (this.#rxMessages.length == 0 || this.status != "connected") {
      this.#rxMessages.length = 0;
      return;
    }
    const arrayBuffer = concatenateArrayBuffers(...this.#rxMessages);
    this.#rxMessages.length = 0;
    this.parseRxMessage(new DataView(arrayBuffer));
  }

  // MESSAGES TO THE DEVICE
  async sendTxData(data: ArrayBuffer) {
    await super.sendTxData(data);
    // (copied: the app may reuse its buffer)
    const dataView = new DataView(data.slice(0));
    // (answered a moment later, like a real device)
    setTimeout(() => {
      if (this.status != "connected") {
        return;
      }
      parseIdMessages(dataView, TxRxMessageIds, (messageType, messageDataView) => {
        try {
          this.#onTxMessage(messageType, messageDataView);
        } catch (error) {
          logger.error(`error handling "${messageType}"`, error);
        }
      });
      this.#flushRxMessages();
    });
  }

  #onTxMessage(messageType: TxRxMessageType, dataView: DataView<ArrayBuffer>) {
    logger.log("tx message", messageType, dataView);
    if (
      this.#adapter.onMessage?.(messageType, dataView, (type, data) => this.#queueRxMessage(type, data)) == true
    ) {
      return;
    }
    if (this.#hasMicrophone && this.#microphone.onMessage(messageType, dataView)) {
      return;
    }
    switch (messageType) {
      case "getRequiredInformation":
        requiredInformationMessageTypes.forEach((type) => this.#answer(type));
        this.#queueRxMessage("getRequiredInformation");
        break;
      case "setName": {
        const name = textDecoder.decode(dataView);
        this.#adapter.name = name;
        this.#queueRxMessage("setName", textEncoder.encode(name));
        this.#adapter.onSetName?.(name);
        break;
      }
      case "setType": {
        const type = DeviceTypes[dataView.getUint8(0)];
        if (type && this.#availableTypes.includes(type)) {
          this.#adapter.type = type;
          this.#adapter.onSetType?.(type);
        }
        this.#queueRxMessage("setType", [DeviceTypes.indexOf(this.#type)]);
        break;
      }
      case "setCurrentTime":
        this.#queueRxMessage("setCurrentTime", this.#currentTime());
        break;
      case "setSensorConfiguration":
        this.#setSensorConfiguration(dataView);
        break;
      case "triggerVibration": {
        const vibrations = parseVibrations(dataView).map((vibration) => ({
          ...vibration,
          locations: vibration.locations.filter((location) =>
            this.#adapter.vibrationLocations?.includes(location),
          ),
        }));
        this.#adapter.onVibration?.(vibrations.filter((vibration) => vibration.locations.length > 0) as Vibration[]);
        break;
      }
      case "stopVibration": {
        const mask = dataView.byteLength > 0 ? dataView.getUint8(0) : 0xff;
        const locations = VibrationLocations.filter(
          (location, index) => mask & (1 << index) && this.#adapter.vibrationLocations?.includes(location),
        );
        this.#adapter.onStopVibration?.(locations);
        break;
      }
      case "setLeds":
        this.#setLeds(dataView);
        break;
      case "clearLeds":
        this.#ledColors = this.#leds.map(() => ({ r: 0, g: 0, b: 0 }));
        this.#adapter.onLeds?.(this.#ledColors.map((color) => ({ ...color })));
        break;
      default:
        if (messageType.startsWith("get") || requiredInformationMessageTypes.includes(messageType)) {
          this.#answer(messageType);
        } else {
          logger.log(`ignoring "${messageType}"`);
        }
        break;
    }
  }

  #currentTime() {
    const dataView = new DataView(new ArrayBuffer(8));
    dataView.setBigUint64(0, BigInt(Date.now()), true);
    return dataView.buffer;
  }

  /** queues the device's answer to a "get" message (nothing, for one it doesn't have) */
  #answer(messageType: TxRxMessageType) {
    if (this.#hasMicrophone && this.#microphone.answer(messageType)) {
      return;
    }
    const sensorTypes = this.#sensorTypes;
    const perSensorType = (callback: (sensorType: SensorType) => number[] | undefined) =>
      sensorTypes.flatMap((sensorType) => {
        const bytes = callback(sensorType);
        return bytes ? [...serializeSensorType(sensorType), ...bytes] : [];
      });
    const float32 = (value: number) => Array.from(new Uint8Array(Float32Array.of(value).buffer));
    const uint16 = (value: number) => [value & 255, (value >> 8) & 255];

    switch (messageType) {
      case "isCharging": {
        const { isCharging } = this.#adapter;
        const chargingStatus =
          isCharging == undefined ? "notSupported" : isCharging ? "charging" : "notCharging";
        this.#queueRxMessage(messageType, [ChargingStatuses.indexOf(chargingStatus)]);
        break;
      }
      case "getId":
        this.#queueRxMessage(messageType, textEncoder.encode(this.#adapter.id!));
        break;
      case "getMtu":
        this.#queueRxMessage(messageType, uint16(this.mtu!));
        break;
      case "getName":
        this.#queueRxMessage(messageType, textEncoder.encode(this.#name));
        break;
      case "getType":
        this.#queueRxMessage(messageType, [DeviceTypes.indexOf(this.#type)]);
        break;
      case "getAvailableTypes":
        this.#queueRxMessage(
          messageType,
          this.#availableTypes.map((type) => DeviceTypes.indexOf(type)),
        );
        break;
      case "getCurrentTime":
        this.#queueRxMessage(messageType, this.#currentTime());
        break;
      case "getAvailableSensorTypes":
        this.#queueRxMessage(messageType, perSensorType(() => []));
        break;
      case "getSensorConfiguration":
        this.#queueRxMessage(
          messageType,
          perSensorType((sensorType) => uint16(this.#sensorConfiguration.get(sensorType) ?? 0)),
        );
        break;
      case "getSensorScalars":
        this.#queueRxMessage(
          messageType,
          perSensorType((sensorType) => {
            const scalar = getVirtualSensorScalar(sensorType);
            return scalar == 1 ? undefined : float32(scalar);
          }),
        );
        break;
      case "getSensorRanges":
        this.#queueRxMessage(
          messageType,
          perSensorType((sensorType) => {
            const range = getVirtualSensorRange(sensorType);
            return range && [...float32(range.min), ...float32(range.max)];
          }),
        );
        break;
      case "getSensorCounts": {
        const { numberOfButtons, numberOfTouches, numberOfToggles } = this.#adapter;
        const counts: { [sensorType in SensorType]?: number } = {
          pressure: this.#numberOfPressureSensors,
          buttons: numberOfButtons,
          touches: numberOfTouches,
          toggles: numberOfToggles,
        };
        // (0 for the ones it doesn't have, so a count goes away with its sensor type)
        this.#queueRxMessage(
          messageType,
          (Object.entries(counts) as [SensorType, number | undefined][]).flatMap(([sensorType, count]) => [
            ...serializeSensorType(sensorType),
            sensorTypes.includes(sensorType) ? (count ?? 0) : 0,
          ]),
        );
        break;
      }
      case "getSensorPositions": {
        const positions = this.#adapter.pressureSensorPositions;
        if (!positions || !sensorTypes.includes("pressure")) {
          this.#queueRxMessage(messageType);
          break;
        }
        const toUint16 = (value: number) => Math.round(Math.min(Math.max(value, 0), 1) * 65535);
        this.#queueRxMessage(messageType, [
          ...serializeSensorType("pressure"),
          positions.length,
          ...positions.flatMap(({ x, y }) => [...uint16(toUint16(x)), ...uint16(toUint16(y))]),
        ]);
        break;
      }
      case "getVibrationLocations":
        this.#queueRxMessage(
          messageType,
          (this.#adapter.vibrationLocations ?? []).map((location) => VibrationLocations.indexOf(location)),
        );
        break;
      case "fileTransferStatus":
        // ("idle": it has no files to transfer)
        this.#queueRxMessage(messageType, [0]);
        break;
      case "isWifiAvailable":
      case "isDisplayAvailable":
        this.#queueRxMessage(messageType, [0]);
        break;
      case "getLedInformation": {
        // a "led" entry (0) for each: [type u8], and for single-color LEDs [max r][max g][max b]
        const bytes = this.#leds.flatMap(({ type, maxColor }) => {
          const isSingle = type.endsWith("Single");
          const { r, g, b } = maxColor ?? { r: 255, g: 255, b: 255 };
          return isSingle ? [0, 4, LedTypes.indexOf(type), r, g, b] : [0, 1, LedTypes.indexOf(type)];
        });
        this.#ledColors = this.#leds.map(() => ({ r: 0, g: 0, b: 0 }));
        this.#queueRxMessage(messageType, bytes);
        break;
      }
      default:
        logger.log(`no answer to "${messageType}"`);
        break;
    }
  }

  // LEDS
  #ledColors: DisplayColorRGB[] = [];
  /** each: [index u8][value type u8] then [r][g][b] (color) or [brightness] */
  #setLeds(dataView: DataView<ArrayBuffer>) {
    const leds = this.#leds;
    for (let offset = 0; offset + 2 <= dataView.byteLength; ) {
      const index = dataView.getUint8(offset++);
      const valueType = LedValueTypes[dataView.getUint8(offset++)];
      let color: DisplayColorRGB | undefined;
      if (valueType == "color" && offset + 3 <= dataView.byteLength) {
        color = { r: dataView.getUint8(offset), g: dataView.getUint8(offset + 1), b: dataView.getUint8(offset + 2) };
        offset += 3;
      } else if (valueType == "brightness" && offset + 1 <= dataView.byteLength) {
        const brightness = dataView.getUint8(offset++) / 255;
        const { r, g, b } = leds[index]?.maxColor ?? { r: 255, g: 255, b: 255 };
        color = { r: Math.round(r * brightness), g: Math.round(g * brightness), b: Math.round(b * brightness) };
      } else {
        break;
      }
      if (index < leds.length) {
        this.#ledColors[index] = color;
      }
    }
    this.#adapter.onLeds?.(this.#ledColors.map((color) => ({ ...color })));
  }

  // SENSORS
  #sensorConfiguration = new Map<SensorType, number>();
  /** the sensors' rates now (ms; the ones left out are off) */
  get sensorConfiguration(): SensorConfiguration {
    return Object.fromEntries(this.#sensorConfiguration);
  }
  #setSensorConfiguration(dataView: DataView<ArrayBuffer>) {
    const sensorTypes = this.#sensorTypes;
    const configuration = parseSensorConfiguration(dataView, (sensorType) => sensorTypes.includes(sensorType));
    const bytes: number[] = [];
    (Object.entries(configuration) as [SensorType, number][]).forEach(([sensorType, rate]) => {
      if (rate > 0) {
        this.#sensorConfiguration.set(sensorType, rate);
      } else {
        this.#sensorConfiguration.delete(sensorType);
      }
      bytes.push(...serializeSensorType(sensorType), rate & 255, rate >> 8);
    });
    this.#queueRxMessage("setSensorConfiguration", bytes);
    this.#onSensorConfigurationChanged();
  }
  #onSensorConfigurationChanged() {
    const now = Date.now();
    // (a sensor type turned on is sent a rate from now; one already on keeps its time)
    this.#nextTimes.forEach((_, sensorType) => {
      if (!this.#sensorConfiguration.has(sensorType)) {
        this.#nextTimes.delete(sensorType);
      }
    });
    this.#sensorConfiguration.forEach((rate, sensorType) => {
      if (unsampledSensorTypes.includes(sensorType)) {
        return;
      }
      if (!this.#nextTimes.has(sensorType)) {
        this.#nextTimes.set(sensorType, now + rate);
      }
    });
    if (!this.#sensorConfiguration.has("pressureContact")) {
      this.#isPressureDown = false;
    }
    this.#schedule();
    this.#adapter.onSensorConfiguration?.(this.sensorConfiguration);
  }

  #nextTimes = new Map<SensorType, number>();
  #timeoutId?: ReturnType<typeof setTimeout>;
  #schedule() {
    if (this.#timeoutId != undefined) {
      clearTimeout(this.#timeoutId);
      this.#timeoutId = undefined;
    }
    if (this.#nextTimes.size == 0 || this.status != "connected") {
      return;
    }
    const nextTime = Math.min(...this.#nextTimes.values());
    this.#timeoutId = setTimeout(() => this.#onTimeout(), Math.max(0, nextTime - Date.now()));
  }
  #onTimeout() {
    this.#timeoutId = undefined;
    const now = Date.now();
    const dueSensorTypes: SensorType[] = [];
    this.#nextTimes.forEach((nextTime, sensorType) => {
      // (1 ms early is on time: timers can fire a little early)
      if (nextTime - 1 > now) {
        return;
      }
      dueSensorTypes.push(sensorType);
      const rate = this.#sensorConfiguration.get(sensorType)!;
      // (one that fell behind - eg a hidden tab's throttled timers - starts again from now, without catching up)
      this.#nextTimes.set(sensorType, nextTime + rate < now ? now + rate : nextTime + rate);
    });
    try {
      this.#sendSensorData(dueSensorTypes, now, (sensorType) => this.#getValue(sensorType, now));
    } finally {
      this.#schedule();
    }
  }

  /** the latest values pushed (setSensorData), sent at their rates */
  #latestValues = new Map<SensorType, VirtualSensorValue>();
  /** this update's values (so "pressure" is asked for once, for the types worked out from it) */
  #updateValues = new Map<SensorType, VirtualSensorValue | undefined>();
  #getValue(sensorType: SensorType, timestamp: number): VirtualSensorValue | undefined {
    if (this.#updateValues.has(sensorType)) {
      return this.#updateValues.get(sensorType);
    }
    let value = this.#adapter.getSensorData?.(sensorType, { timestamp });
    if (value == undefined && !VirtualEventSensorTypes.includes(sensorType)) {
      value = this.#latestValues.get(sensorType);
    }
    if (value == undefined && derivedPressureSensorTypes.includes(sensorType)) {
      value = this.#derivePressureValue(sensorType, timestamp);
    }
    this.#updateValues.set(sensorType, value);
    return value;
  }

  #isPressureDown = false;
  #derivePressureValue(sensorType: SensorType, timestamp: number): VirtualSensorValue | undefined {
    const loads = this.#getValue("pressure", timestamp);
    if (!Array.isArray(loads) || loads.length == 0 || !loads.every((load) => typeof load == "number")) {
      return;
    }
    const total = (loads as number[]).reduce((sum, load) => sum + load, 0) / loads.length;
    switch (sensorType) {
      case "pressureRaw":
        return loads;
      case "pressureTotal":
        return total;
      case "pressureContactArea":
        return (loads as number[]).filter((load) => load > pressureContactThreshold).length;
      case "pressureCenter": {
        const positions = this.#adapter.pressureSensorPositions;
        if (!positions || total <= pressureDownThreshold) {
          return;
        }
        let x = 0,
          y = 0,
          weight = 0;
        (loads as number[]).forEach((load, index) => {
          const position = positions[index];
          if (position) {
            x += position.x * load;
            y += position.y * load;
            weight += load;
          }
        });
        return weight > 0 ? { x: x / weight, y: y / weight } : undefined;
      }
      case "pressureContact": {
        const isDown = this.#isPressureDown ? total >= pressureUpThreshold : total > pressureDownThreshold;
        if (isDown == this.#isPressureDown) {
          return;
        }
        this.#isPressureDown = isDown;
        return isDown;
      }
    }
  }

  /**
   * Gives the sensors' values (see VirtualSensorValue), for the ones that are on: values of events ("stepDetector",
   * "buttons"...) are sent right away, the others are the sensor's value from now on, sent at its rate (unless
   * getSensorData gives one). Values of sensor types that are off are ignored
   *
   * ```js
   * connection.setSensorData({ acceleration: { x: 0, y: -1, z: 0 }, buttons: [true] });
   * ```
   * @throws {Error} if a value isn't one its sensor type takes, or the device doesn't have the sensor type
   */
  setSensorData(values: VirtualSensorValues) {
    const eventSensorTypes: SensorType[] = [];
    (Object.entries(values) as [SensorType, VirtualSensorValue | undefined][]).forEach(([sensorType, value]) => {
      logger.assertWithError(
        this.#sensorTypes.includes(sensorType),
        `the virtual device doesn't have "${sensorType}" (see sensorTypes)`,
      );
      if (value == undefined) {
        this.#latestValues.delete(sensorType);
        return;
      }
      // (checked now, so the error is the caller's)
      serializeVirtualSensorValue(sensorType, value);
      if (VirtualEventSensorTypes.includes(sensorType)) {
        eventSensorTypes.push(sensorType);
      } else {
        this.#latestValues.set(sensorType, value);
      }
    });
    if (this.status != "connected") {
      return;
    }
    const now = Date.now();
    this.#sendSensorData(
      eventSensorTypes.filter((sensorType) => this.#sensorConfiguration.has(sensorType)),
      now,
      (sensorType) => values[sensorType],
    );
  }

  /**
   * Gives the microphone's samples (-1 to 1) at `sampleRate` (default: the rate the app set, see
   * microphoneConfiguration), from any source at its own pace (eg the browser's microphone): while the app has it
   * streaming, they're sent in 20 ms packets, resampled to the app's rate. Ignored while it isn't streaming, and when
   * the adapter has getMicrophoneData (one or the other)
   *
   * ```js
   * connection.setMicrophoneData(audioBuffer.getChannelData(0), audioBuffer.sampleRate);
   * ```
   */
  setMicrophoneData(samples: ArrayLike<number>, sampleRate = this.#microphone.configuration.sampleRate!) {
    logger.assertWithError(this.#hasMicrophone, `the virtual device doesn't have "microphone" (see sensorTypes)`);
    this.#microphone.push(samples, sampleRate);
  }
  /** the microphone's status: "streaming" while the app has it on */
  get microphoneStatus() {
    return this.#microphone.status;
  }
  /** the microphone's settings, as the app set them (sampleRate, compression, gain) */
  get microphoneConfiguration() {
    return this.#microphone.configuration;
  }

  /** one "sensorData" message: [timestamp u16][continues u8], then [sensorType][length u8][data] for each */
  #sendSensorData(
    sensorTypes: SensorType[],
    timestamp: number,
    getValue: (sensorType: SensorType) => VirtualSensorValue | undefined,
  ) {
    this.#updateValues.clear();
    const entries: number[] = [];
    sensorTypes.forEach((sensorType) => {
      try {
        const value = getValue(sensorType);
        if (value == undefined) {
          return;
        }
        const data = serializeVirtualSensorValue(sensorType, value);
        if (data) {
          entries.push(...serializeVirtualSensorEntry(sensorType, data));
        }
      } catch (error) {
        logger.error(error);
      }
    });
    this.#updateValues.clear();
    if (entries.length == 0 || this.status != "connected") {
      return;
    }
    this.#queueRxMessage("sensorData", [timestamp & 255, (timestamp >> 8) & 255, 0, ...entries]);
    this.#flushRxMessages();
  }

  remove() {
    super.remove();
    if (this.#timeoutId != undefined) {
      clearTimeout(this.#timeoutId);
      this.#timeoutId = undefined;
    }
    if (this.#flushTimeoutId != undefined) {
      clearTimeout(this.#flushTimeoutId);
      this.#flushTimeoutId = undefined;
    }
  }
}

export default VirtualConnectionManager;
