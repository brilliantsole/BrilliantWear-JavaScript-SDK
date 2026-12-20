/// <reference types="web-bluetooth" />
/**
 * @copyright Zack Qattan 2024
 * @license MIT
 * @version 0.0.11
 */
/// <reference types="node" />
import * as dgram from "dgram";
import * as Noble from "@stoprocent/noble";
import { EventEmitter } from "events";
import { Agent, ClientRequest, ClientRequestArgs, IncomingMessage, OutgoingHttpHeaders, Server as Server$2 } from "http";
import { Server as Server$3 } from "https";
import { createConnection } from "net";
import { Duplex } from "stream";
import { SecureContextOptions } from "tls";
import { URL as URL$1 } from "url";
import { ZlibOptions } from "zlib";
import "svg-pathdata";
interface ConsoleLevelFlags {
  log?: boolean;
  warn?: boolean;
  error?: boolean;
  assert?: boolean;
  table?: boolean;
}
interface ConsoleOptions {
  /** local time, eg 13:21:05.123 */
  timestamp?: boolean;
  /** console type (module name), eg [DisplayManager] */
  type?: boolean;
  /** color the prefix per console type (browser devtools only) */
  color?: boolean;
  /** append the calling function, eg [DisplayManager.show] (devtools also link to the calling line) */
  callerFunction?: boolean;
}
export declare function setConsoleOptions(options: ConsoleOptions): void;
/** @throws {Error} if no console with type is found */
export declare function setConsoleLevelFlagsForType(type: string, levelFlags: ConsoleLevelFlags): void;
export declare function setAllConsoleLevelFlags(levelFlags: ConsoleLevelFlags): void;
declare namespace environment_d_exports {
  export { isAndroid, isIOS, isInBluefy, isInBrowser, isInDev, isInIframe, isInNode, isInProduction, isInWKWebView, isInWebBLE, isMac, isSafari };
}
declare const isInProduction: boolean;
declare const isInDev: boolean;
declare const isInBrowser: boolean;
declare let isInIframe: boolean;
declare const isInWKWebView: boolean;
declare const isInNode: boolean;
declare const isInBluefy: boolean;
declare const isInWebBLE: boolean;
declare const isAndroid: boolean;
declare const isSafari: boolean;
declare const isIOS: boolean;
declare const isMac: boolean;
/** The SDK's version - package.json's "version" when it was built, e.g. "0.0.11" ("dev" if running from source) */
export declare const Version: string;
/** When this build of the SDK was made (ISO 8601), e.g. "2026-12-14T16:21:00.000Z" ("" if running from source) */
export declare const BuildTime: string;
/**
 * The version of the protocol this SDK uses to talk to devices (messages, sprite sheet formats...). Devices report
 * theirs as their softwareRevision (device information). When the protocol changes, it goes up here and in the
 * firmwares together: a device with a lower one needs its firmware updated, a higher one needs a newer SDK
 * (see device.isProtocolCompatible and device.outdated).
 *
 * Adding a message isn't a change: messages have two-level ids (see TxRxMessageGroups and MessageIds), so a new one
 * doesn't move any other, and a side that doesn't know it skips it. It changes when a message's format changes, or
 * one is removed or moved.
 *
 * A device using another version is "incompatible" (device.connectionStatus): none of its tx/rx messages are used,
 * only what doesn't depend on the protocol - so only its firmware can be updated: over Bluetooth's SMP/DFU services,
 * or the OTA channel (ESP32, see firmware-update-protocol.md). These must stay the same in every version (frozen):
 * - the softwareRevision (Bluetooth's Device Information service, and the "deviceInformation" WebSocket/UDP message)
 * - the WebSocket/UDP message framing ([type u8][length u16]), and the numbers of its "ping", "pong",
 *   "deviceInformation" and "ota" messages (new ones only added at the end)
 * - the OTA channel (its Bluetooth service, and its messages: it has its own version for changes)
 */
export declare const ProtocolVersion = 2;
/**
 * The first protocol version whose firmwares have the OTA channel (see firmware-update-protocol.md): over
 * WebSocket/UDP, an older device isn't asked for it (over Bluetooth, the service is there or not)
 */
export declare const FirstOtaChannelProtocolVersion = 2;
/**
 * The version of the protocol servers and clients use to talk (window/iframe, broadcast, WebSocket, UDP): their
 * messages, and the device messages relayed between them (with the devices' own two-level ids, see
 * getDeviceMessageIds - so adding a device message doesn't change it). It goes up when a server message changes (or
 * one is added: their types are a flat list), and so does ProtocolVersion's.
 * A server and client compare both when they connect, and don't talk if either differs (see client.outdated).
 * The "protocol" message (the first server message type) and the transports' framing must stay the same (frozen).
 */
export declare const ServerProtocolVersion = 1;
interface Vector2 {
  x: number;
  y: number;
}
interface Vector3 extends Vector2 {
  z: number;
}
interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}
interface Euler {
  heading: number;
  pitch: number;
  roll: number;
  absolute?: boolean;
}
interface Size2 {
  width: number;
  height: number;
}
type ValueOf<T> = T[keyof T];
type AddProperty<T, Key extends string, Value> = T & { [K in Key]: Value; };
type AddKeysAsPropertyToInterface<Interface, Key extends string> = { [Value in keyof Interface]: AddProperty<Interface[Value], Key, Value>; };
type ExtendInterfaceValues<Interface, T> = { [Key in keyof Interface]: [Interface[Key]] extends [undefined] ? T : Interface[Key] & T; };
type CapitalizeFirstLetter<S extends string> = S extends `${infer First}${infer Rest}` ? `${Uppercase<First>}${Rest}` : S;
type AddPrefix<P extends string, S extends string> = `${P}${CapitalizeFirstLetter<S>}`;
type AddPrefixToInterfaceKeys<Interface, P extends string> = { [Key in keyof Interface as `${AddPrefix<P, Key & string>}`]: Interface[Key]; };
type IfAny<T, Y, N> = 0 extends 1 & T ? Y : N;
type OneOrMany<T> = T | T[];
export declare const wildcardEventType: "*";
type WildcardEventType = typeof wildcardEventType;
type EventMap<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = { [T in keyof EventMessages]: {
  type: T;
  target: Target;
  message: EventMessages[T];
}; } & {
  [wildcardEventType]: { [T in keyof EventMessages]: {
    type: T;
    target: Target;
    message: EventMessages[T];
  }; }[keyof EventMessages];
};
type EventListenerMap<Target extends any, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = { [T in keyof EventMessages]: (event: {
  type: T;
  target: Target;
  message: EventMessages[T];
}) => void; } & {
  [wildcardEventType]: (event: Event$1<Target, EventType, EventMessages>) => void;
};
type Event$1<Target extends any, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = EventMap<Target, EventType, EventMessages>[keyof EventMessages];
type SpecificEvent<Target extends any, EventType extends string, EventMessages extends Partial<Record<EventType, any>>, SpecificEventType extends EventType> = {
  type: SpecificEventType;
  target: Target;
  message: EventMessages[SpecificEventType];
};
type ListenerEvent<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>, T extends EventType | WildcardEventType> = T extends WildcardEventType ? Event$1<Target, EventType, EventMessages> : SpecificEvent<Target, EventType, EventMessages, T & EventType>;
type BoundEventListener<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>, K extends EventType | typeof wildcardEventType> = K extends typeof wildcardEventType ? (event: Event$1<Target, EventType, EventMessages>) => void : (event: SpecificEvent<Target, EventType, EventMessages, K & EventType>) => void;
type BoundEventListeners<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = { [K in EventType | typeof wildcardEventType]?: OneOrMany<BoundEventListener<Target, EventType, EventMessages, K>>; };
type EventDispatcherTypes<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = {
  Event: Event$1<Target, EventType, EventMessages>;
  EventMap: EventMap<Target, EventType, EventMessages>;
  EventListenerMap: EventListenerMap<Target, EventType, EventMessages>;
  BoundEventListeners: BoundEventListeners<Target, EventType, EventMessages>;
  EventDispatcher: EventDispatcher<Target, EventType, EventMessages>;
};
type EventDispatcherOptions = {
  once?: boolean;
  immediate?: boolean;
  signal?: AbortSignal;
};
declare class EventDispatcher<Target extends any, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> {
  #private;
  get latestEvents(): Partial<{ [K in EventType]: {
    type: K;
    target: Target;
    message: EventMessages[K];
  }; }>;
  getLatestMessage<K extends EventType>(type: K): EventMessages[K] | undefined;
  constructor(target: Target, validEventTypes: readonly EventType[]);
  addEventListener<T extends EventType | WildcardEventType>(type: T, listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void, options?: EventDispatcherOptions): void;
  removeEventListener<T extends EventType | WildcardEventType>(type: T, listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void): void;
  removeEventListeners<T extends EventType | WildcardEventType>(type: T): void;
  removeAllEventListeners(): void;
  dispatchEvent<T extends EventType>(type: T, message: EventMessages[T]): void;
  waitForEvent<T extends EventType>(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }): Promise<ListenerEvent<Target, EventType, EventMessages, T>>;
}
interface PnpId {
  source: "Bluetooth" | "USB";
  vendorId: number;
  productId: number;
  productVersion: number;
}
interface DeviceInformation {
  manufacturerName: string;
  modelNumber: string;
  softwareRevision: string;
  hardwareRevision: string;
  firmwareRevision: string;
  pnpId: PnpId;
  serialNumber: string;
}
declare const DeviceInformationTypes: readonly ["manufacturerName", "modelNumber", "hardwareRevision", "firmwareRevision", "softwareRevision", "pnpId", "serialNumber"];
type DeviceInformationType = (typeof DeviceInformationTypes)[number];
interface DeviceInformationEventMessages {
  manufacturerName: {
    manufacturerName: string;
  };
  modelNumber: {
    modelNumber: string;
  };
  softwareRevision: {
    softwareRevision: string;
  };
  hardwareRevision: {
    hardwareRevision: string;
  };
  firmwareRevision: {
    firmwareRevision: string;
  };
  pnpId: {
    pnpId: PnpId;
  };
  serialNumber: {
    serialNumber: string;
  };
  deviceInformation: {
    deviceInformation: DeviceInformation;
  };
}
export declare function concatenateArrayBuffers(...arrayBuffers: any[]): ArrayBuffer;
type FileLike = number[] | ArrayBuffer | DataView | Uint8Array | URL | string | File | Buffer | Blob;
/**
 * How a device's firmware can be updated
 * - "smp": mcumgr/SMP (Zephyr, MCUboot)
 * - "dfu": Nordic Secure DFU (nRF5 SDK 15+ secure bootloader, buttonless service 0xFE59)
 * - "legacyDfu": Nordic Legacy DFU (nRF5 SDK 11 / Adafruit nRF52 bootloader). Node.js only - Web Bluetooth blocklists it
 * - "fileTransfer": the app image (.bin) is sent as a "firmware" file over any connection (bluetooth, websocket, udp),
 *   and the device flashes it itself (ESP32: esp_ota). Available when the device's fileTypes include "firmware"
 */
export declare const FirmwareUpdateTypes: readonly ["smp", "dfu", "legacyDfu", "ota"];
type FirmwareUpdateType = (typeof FirmwareUpdateTypes)[number];
export declare const DfuTypes: readonly ["dfu", "legacyDfu"];
type DfuType = (typeof DfuTypes)[number];
/** messages exchanged with a running app (before it reboots into its bootloader) */
declare const DfuMessageTypes: readonly ["dfuButtonless", "legacyDfuControl", "legacyDfuVersion"];
type DfuMessageType = (typeof DfuMessageTypes)[number];
declare const DfuImageTypes: readonly ["softdevice_bootloader", "softdevice", "bootloader", "application"];
type DfuImageType = (typeof DfuImageTypes)[number];
interface DfuImage {
  type: DfuImageType;
  /** firmware */
  bin: Uint8Array;
  /** init packet */
  dat: Uint8Array;
  /** only for "softdevice_bootloader" */
  softdeviceSize?: number;
  /** only for "softdevice_bootloader" */
  bootloaderSize?: number;
}
interface DfuPackage {
  /** which DFU protocol the package was made for */
  type: DfuType;
  /** in the order they should be sent */
  images: DfuImage[];
}
interface DfuProgress {
  /** 0 to 1 */
  progress: number;
  bytesSent: number;
  totalBytes: number;
}
type DfuProgressCallback = (progress: DfuProgress) => void;
/**
 * A connection to a device's bootloader (the "DfuTarg"/"AdaDFU" device), with its control point and packet characteristics
 */
interface DfuTransport {
  readonly type: DfuType;
  readonly isConnected: boolean;
  /** bytes per packet write. The protocols may lower it if writes fail */
  packetSize: number;
  /**
   * Find the bootloader (e.g. show the Web Bluetooth chooser, or scan in Node.js) without connecting yet.
   * In the browser this needs a user gesture.
   */
  requestDevice?(): Promise<void>;
  /** has a bootloader been chosen/found, so connect() can be called? */
  readonly hasDevice?: boolean;
  /** true in the browser: requestDevice() must be called from a user gesture (e.g. a click) */
  readonly requestDeviceNeedsUserGesture?: boolean;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  writeControl(data: Uint8Array): Promise<void>;
  writePacket(data: Uint8Array): Promise<void>;
  onControl?: (dataView: DataView) => void;
  onDisconnect?: () => void;
}
declare const ConnectionTypes: readonly ["none", "bluetooth", "client", "webSocket", "udp"];
type ConnectionType = (typeof ConnectionTypes)[number];
declare const ClientConnectionTypes: readonly ["bluetooth", "webSocket", "udp"];
type ClientConnectionType = (typeof ClientConnectionTypes)[number];
interface BaseConnectOptions {
  type?: ConnectionType;
}
interface BluetoothConnectOptions extends BaseConnectOptions {
  type: "bluetooth";
}
interface BaseWifiConnectOptions extends BaseConnectOptions {
  ipAddress: string;
}
interface ClientConnectOptions extends BaseConnectOptions {
  type: "client";
  subType?: ClientConnectionType;
}
interface WebSocketConnectOptions extends BaseWifiConnectOptions {
  type: "webSocket";
}
interface UDPConnectOptions extends BaseWifiConnectOptions {
  type: "udp";
  receivePort?: number;
}
type ConnectOptions = {
  reconnect?: boolean;
  signal?: AbortSignal;
  useAvailableDevice?: boolean;
} & (BluetoothConnectOptions | WebSocketConnectOptions | UDPConnectOptions | ClientConnectOptions);
type ConnectionManagerConnectOptions = ConnectOptions;
export declare const ConnectionStatuses: readonly ["notConnected", "connecting", "connected", "disconnecting"];
type ConnectionStatus = (typeof ConnectionStatuses)[number];
export declare const ConnectionEventTypes: readonly ["notConnected", "connecting", "connected", "disconnecting", "connectionStatus", "isConnected"];
type ConnectionEventType = (typeof ConnectionEventTypes)[number];
/**
 * A device's connection status: a connection's, plus "incompatible" - the device is reached, but uses another protocol
 * version (see ProtocolVersion), so only its firmware can be updated (see device.outdated)
 */
export declare const DeviceConnectionStatuses: readonly ["notConnected", "connecting", "connected", "disconnecting", "incompatible"];
type DeviceConnectionStatus = (typeof DeviceConnectionStatuses)[number];
interface DeviceConnectionStatusEventMessages {
  notConnected: any;
  connecting: any;
  connected: any;
  disconnecting: any;
  /** which side to update: "firmware" (the device's protocol is older) or "sdk" (it's newer) */
  incompatible: {
    protocolVersion: number;
    outdated: "firmware" | "sdk";
  };
  connectionStatus: {
    connectionStatus: DeviceConnectionStatus;
  };
  isConnected: {
    isConnected: boolean;
  };
}
interface TxMessage {
  type: TxRxMessageType;
  data?: ArrayBuffer;
}
/**
 * The tx/rx messages' groups (see MessageIds): a message's id is [its group's index here, its index in the group].
 * New groups only go at the end, and new messages only at the end of their group (and the same in the firmwares)
 */
export declare const TxRxMessageGroups: readonly [readonly ["isCharging", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "getRequiredInformation", "isAuthenticated"], readonly ["getSensorConfiguration", "setSensorConfiguration"], readonly ["getSensorPositions", "getSensorScalars", "sensorData"], readonly ["getVibrationLocations", "triggerVibration"], readonly ["getFileTransferInformation", "getFileTransferConfiguration", "setFileTransferConfiguration", "fileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred"], readonly ["getTfliteInformation", "tfliteStatus", "getTfliteModel", "getTfliteConfiguration", "setTfliteConfiguration", "tfliteInference"], readonly ["isWifiAvailable", "getWifiConfiguration", "setWifiConfiguration", "wifiStatus", "ipAddress"], readonly ["cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "getCameraInformation"], readonly ["microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "getMicrophoneInformation"], readonly ["isDisplayAvailable", "displayStatus", "getDisplayInformation", "displayCommand", "getDisplayConfiguration", "setDisplayConfiguration", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex"], readonly ["getSensorCounts", "getSensorSizes"], readonly ["getLedInformation", "setLeds", "clearLeds"], readonly ["getTrackpadInformation"]];
export declare const TxRxMessageTypes: readonly ["isCharging", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "getRequiredInformation", "isAuthenticated", "getSensorConfiguration", "setSensorConfiguration", "getSensorPositions", "getSensorScalars", "sensorData", "getVibrationLocations", "triggerVibration", "getFileTransferInformation", "getFileTransferConfiguration", "setFileTransferConfiguration", "fileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "getTfliteInformation", "tfliteStatus", "getTfliteModel", "getTfliteConfiguration", "setTfliteConfiguration", "tfliteInference", "isWifiAvailable", "getWifiConfiguration", "setWifiConfiguration", "wifiStatus", "ipAddress", "cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "getCameraInformation", "microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "getMicrophoneInformation", "isDisplayAvailable", "displayStatus", "getDisplayInformation", "displayCommand", "getDisplayConfiguration", "setDisplayConfiguration", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "getSensorCounts", "getSensorSizes", "getLedInformation", "setLeds", "clearLeds", "getTrackpadInformation"];
type TxRxMessageType = (typeof TxRxMessageTypes)[number];
export declare const ConnectionMessageTypes: readonly ["batteryLevel", "manufacturerName", "modelNumber", "hardwareRevision", "firmwareRevision", "softwareRevision", "pnpId", "serialNumber", "rx", "tx", "isCharging", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "getRequiredInformation", "isAuthenticated", "getSensorConfiguration", "setSensorConfiguration", "getSensorPositions", "getSensorScalars", "sensorData", "getVibrationLocations", "triggerVibration", "getFileTransferInformation", "getFileTransferConfiguration", "setFileTransferConfiguration", "fileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "getTfliteInformation", "tfliteStatus", "getTfliteModel", "getTfliteConfiguration", "setTfliteConfiguration", "tfliteInference", "isWifiAvailable", "getWifiConfiguration", "setWifiConfiguration", "wifiStatus", "ipAddress", "cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "getCameraInformation", "microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "getMicrophoneInformation", "isDisplayAvailable", "displayStatus", "getDisplayInformation", "displayCommand", "getDisplayConfiguration", "setDisplayConfiguration", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "getSensorCounts", "getSensorSizes", "getLedInformation", "setLeds", "clearLeds", "getTrackpadInformation", "smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion", "ota"];
type ConnectionMessageType = (typeof ConnectionMessageTypes)[number];
type ConnectionStatusCallback = (status: ConnectionStatus) => void;
type MessageReceivedCallback = (messageType: ConnectionMessageType, dataView: DataView<ArrayBuffer>) => void;
type MessagesReceivedCallback = () => void;
type MessageSentCallback = (message: TxMessage, indirectly?: boolean) => void;
type MessagesSentCallback = (messages: TxMessage[], indirectly?: boolean) => void;
declare abstract class BaseConnectionManager {
  #private;
  abstract get bluetoothId(): string;
  onStatusUpdated?: ConnectionStatusCallback;
  onMessageReceived?: MessageReceivedCallback;
  onMessagesReceived?: MessagesReceivedCallback;
  onMessageSent?: MessageSentCallback;
  onMessagesSent?: MessagesSentCallback;
  protected get baseConstructor(): typeof BaseConnectionManager;
  constructor();
  /** how this connection can update the device's firmware (empty if it can't) */
  get firmwareUpdateTypes(): FirmwareUpdateType[];
  get canUpdateFirmware(): boolean;
  /**
   * a connection to the device's bootloader, once the app has rebooted into it.
   * In the browser, call its requestDevice() from a user gesture
   */
  createDfuTransport(type: DfuType): DfuTransport | undefined;
  static type: ConnectionType;
  abstract readonly type: ConnectionType;
  get status(): "connecting" | "connected" | "disconnecting" | "notConnected";
  protected set status(newConnectionStatus: "connecting" | "connected" | "disconnecting" | "notConnected");
  get isConnected(): boolean;
  get isAvailable(): boolean;
  /** @throws {Error} if connected */
  protected assertIsNotConnected(): void;
  /** @throws {Error} if not connected */
  protected assertIsConnected(): void;
  /** @throws {Error} if not connected or is disconnecting */
  assertIsConnectedAndNotDisconnecting(): void;
  private _signal?;
  protected _checkSignalIfAborted(disconnectIfAborted?: boolean): boolean;
  protected _useAvailableDevce?: Boolean;
  connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
  get canReconnect(): boolean;
  reconnect(): Promise<boolean>;
  disconnect(): Promise<boolean>;
  sendSmpMessage(data: ArrayBuffer): Promise<void>;
  sendDfuMessage(messageType: DfuMessageType, data: ArrayBuffer): Promise<void>;
  /**
   * whether the device may have the OTA channel over this connection (see firmware-update-protocol.md): Bluetooth
   * knows (the service is there or not), WebSocket/UDP can only ask
   */
  get mayHaveOtaChannel(): boolean;
  /** the name the device advertises (Bluetooth), if any */
  get advertisedName(): string | undefined;
  /** a message for the OTA channel */
  sendOtaMessage(data: ArrayBuffer): Promise<void>;
  sendTxMessages(messages: TxMessage[] | undefined, sendImmediately?: boolean, indirectly?: boolean): Promise<void>;
  protected defaultMtu: number;
  mtu?: number;
  sendTxData(data: ArrayBuffer): Promise<void>;
  protected parseRxMessage(dataView: DataView<ArrayBuffer>): void;
  clear(): void;
  remove(): void;
}
export declare const TfliteTasks: readonly ["classification", "regression"];
type TfliteTask = (typeof TfliteTasks)[number];
/** Sensor types a model can use (a device may support fewer, see TfliteInformation.sensorTypes) */
export declare const TfliteSensorTypes: readonly ["pressure", "acceleration", "linearAcceleration", "gyroscope", "magnetometer", "microphone", "camera", "gravity", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration"];
type TfliteSensorType = (typeof TfliteSensorTypes)[number];
declare const TfliteTensorTypes: readonly ["float32", "float16", "int32", "uint8", "int64", "string", "bool", "int16", "complex64", "int8", "float64", "complex128", "uint64", "resource", "variant", "uint32", "uint16", "int4", "bfloat16", "int2", "uint4", "float8_e4m3fn", "float8_e5m2"];
type TfliteTensorType = (typeof TfliteTensorTypes)[number] | "unknown";
type TfliteModelSource = ArrayBuffer | ArrayBufferView;
/** Names of every metadata entry in the model (the converter adds its own, e.g. "min_runtime_version") */
export declare function listTfliteMetadata(model: TfliteModelSource): string[];
/** The whole payload of a metadata entry (binary entries like "bw_tflite"), or undefined if the model doesn't have it */
export declare function getTfliteMetadataBytes(model: TfliteModelSource, name: string): Uint8Array | undefined;
export declare function getTfliteMetadataString(model: TfliteModelSource, name: string): string | undefined;
/**
 * Returns a new model whose metadata entry `name` holds `payload` (which can't contain zero bytes).
 * Updates in place when the existing entry has room; otherwise adds a header block in front of the original bytes.
 */
export declare function setTfliteMetadata(model: TfliteModelSource, name: string, payload: string | TfliteModelSource, minCapacity?: number): ArrayBuffer;
/**
 * Returns a new model whose metadata entry `name` holds exactly `payload` (any bytes, unpadded), for binary entries
 * like "bw_tflite"
 */
export declare function setTfliteMetadataBytes(model: TfliteModelSource, name: string, payload: TfliteModelSource): ArrayBuffer;
interface TfliteTensorInfo {
  name: string;
  shape: number[];
  type: TfliteTensorType;
  /** number of values (product of the shape) */
  count: number;
  scale?: number;
  zeroPoint?: number;
}
interface TfliteModelInfo {
  inputs: TfliteTensorInfo[];
  outputs: TfliteTensorInfo[];
  /** the builtin operator codes the model uses (tflite's BuiltinOperator; 32 is a custom op) */
  operators: number[];
  metadata: {
    name: string;
    byteLength: number;
  }[];
  numberOfBuffers: number;
}
/** Input/output tensors (of the first subgraph) and metadata entries */
export declare function getTfliteModelInfo(model: TfliteModelSource): TfliteModelInfo;
/** the metadata entry the firmware reads when a model loads */
export declare const TfliteModelMetadataName = "bw_tflite";
/** "bw_tflite" entries, in the firmware's TfliteModelMetadataType order */
export declare const TfliteModelMetadataTypes: readonly ["name", "task", "classes", "idleClass", "sensorTypes", "sampleInterval", "sampleRate", "windowDuration", "sensorScales", "preprocessing", "preprocessingVersion", "frameLength", "frameStride", "fftLength", "numberOfFilters", "numberOfCoefficients", "lowFrequency", "highFrequency", "normalizationWindow", "preEmphasis", "preEmphasisShift", "noiseFloor", "colorDepth", "resizeMode", "threshold", "inferenceInterval", "captureDelay"];
type TfliteModelMetadataType = (typeof TfliteModelMetadataTypes)[number];
/**
 * How the model's input is made. "raw" is the sensor data itself (motion, pressure, or audio samples), "image" is the
 * camera's picture resized to the input, and "spectrogram" / "mfe" / "mfcc" are Edge Impulse's audio features.
 */
export declare const TflitePreprocessings: readonly ["raw", "image", "spectrogram", "mfe", "mfcc"];
type TflitePreprocessing = (typeof TflitePreprocessings)[number];
export declare const TfliteColorDepths: readonly ["rgb", "grayscale"];
type TfliteColorDepth = (typeof TfliteColorDepths)[number];
/** how the camera's picture is fit to the model's input (Edge Impulse's resize modes) */
export declare const TfliteResizeModes: readonly ["squash", "fitShortest", "fitLongest"];
type TfliteResizeMode = (typeof TfliteResizeModes)[number];
/** the device's model status: "ready", or why the model couldn't be used */
export declare const TfliteStatuses: readonly ["noModel", "ready", "invalidModel", "noMetadata", "invalidMetadata", "unsupportedSensorType", "unsupportedSampleRate", "unsupportedPreprocessing", "unsupportedOperator", "arenaTooSmall", "inputMismatch", "outputMismatch"];
type TfliteStatus = (typeof TfliteStatuses)[number];
/**
 * Everything the device needs to run a model, stored in the model as its "bw_tflite" metadata.
 * Values are in the units the SDK reports sensor data in (and Edge Impulse receives it in).
 */
interface TfliteModelMetadata {
  name?: string;
  /** "classification" by default */
  task?: TfliteTask;
  /** names for the model's outputs, in order (one per output) */
  classes?: string[];
  /** index of an output whose inference isn't reported (classification), e.g. an "idle" or "noise" class */
  idleClass?: number;
  /** the camera or microphone alone, or motion sensor types, or pressure */
  sensorTypes: TfliteSensorType[];
  /** ms between motion / pressure samples (a multiple of 5) */
  sampleInterval?: number;
  /** microphone sample rate in Hz (8000 or 16000) */
  sampleRate?: number;
  /** ms of data the model looks at. Checked against the model's input, and for audio features it's Edge Impulse's window (which can be a bit longer than its frames) */
  windowDuration?: number;
  /** multiplies each sensor type's data before it goes to the model (1 by default) */
  sensorScales?: Partial<Record<TfliteSensorType, number>>;
  /** required for the microphone; "image" for the camera and "raw" otherwise by default */
  preprocessing?: TflitePreprocessing;
  /** Edge Impulse's implementation version of the audio features (the latest the device supports by default) */
  preprocessingVersion?: number;
  /** ms (spectrogram, mfe, mfcc) */
  frameLength?: number;
  /** ms, at most frameLength (spectrogram, mfe, mfcc) */
  frameStride?: number;
  /** a power of 2 (spectrogram, mfe, mfcc) */
  fftLength?: number;
  /** mel filters (mfe, mfcc) */
  numberOfFilters?: number;
  /** cepstral coefficients (mfcc) */
  numberOfCoefficients?: number;
  /** Hz (mfe, mfcc) */
  lowFrequency?: number;
  /** Hz, 0 for half the sample rate (mfe, mfcc; 0 by default) */
  highFrequency?: number;
  /** frames of mean and variance normalization, 0 for none (mfcc) */
  normalizationWindow?: number;
  /** 0-1 (mfcc) */
  preEmphasis?: number;
  /** only 1 is supported (mfcc) */
  preEmphasisShift?: number;
  /** dB, 0 or below (spectrogram, mfe) */
  noiseFloor?: number;
  /** checked against the model's input (camera) */
  colorDepth?: TfliteColorDepth;
  /** "fitShortest" by default (camera) */
  resizeMode?: TfliteResizeMode;
  /** default TfliteConfiguration.threshold (0 by default) */
  threshold?: number;
  /** default TfliteConfiguration.inferenceInterval in ms (0, automatic, by default) */
  inferenceInterval?: number;
  /** default TfliteConfiguration.captureDelay in ms (0 by default) */
  captureDelay?: number;
}
/** what the device can run (its getTfliteInformation reply) */
interface TfliteInformation {
  /** bytes; 0 when the device can't run models */
  maxModelLength: number;
  /** bytes of memory for the model's tensors */
  arenaSize: number;
  sensorTypes: TfliteSensorType[];
  /** audio feature versions (raw and image list 0-255) */
  preprocessings: {
    preprocessing: TflitePreprocessing;
    minVersion: number;
    maxVersion: number;
  }[];
  fftLengths: number[];
  maxClasses: number;
  /** tflite BuiltinOperator codes */
  operators: number[];
  resizeModes: TfliteResizeMode[];
  maxMetadataLength: number;
}
/**
 * The "bw_tflite" bytes for the metadata ([version][type, length, value]...). Throws on values the format can't hold;
 * validateTfliteModel checks whether a device can use them.
 */
export declare function serializeTfliteModelMetadata(metadata: TfliteModelMetadata): Uint8Array;
/**
 * Parses "bw_tflite" bytes. With hasVersion false, the bytes are the entries alone (as the device reports them).
 * Unknown entries are skipped.
 */
export declare function parseTfliteModelMetadata(bytes: Uint8Array, hasVersion?: boolean): TfliteModelMetadata;
/** The model's "bw_tflite" metadata, or undefined if it has none */
export declare function readTfliteMetadata(model: TfliteModelSource): TfliteModelMetadata | undefined;
interface TfliteModelIssue {
  /** what the device would report ("ready" for warnings) */
  status: TfliteStatus;
  level: "error" | "warning";
  message: string;
}
interface TfliteModelSummary {
  /** e.g. 49 frames of MFCC, or 100 motion samples */
  numberOfSamples?: number;
  valuesPerSample?: number;
  /** ms of data per inference */
  windowDuration?: number;
  /** ms between inferences with the default (automatic) interval, before the device stretches it for slow models */
  inferenceInterval?: number;
}
interface TfliteModelValidationOptions {
  /** the device's information, to check what it supports (sensor types, fft lengths, operators...) */
  information?: TfliteInformation;
  /** the device's number of pressure sensors (for pressure models) */
  numberOfPressureSensors?: number;
}
/**
 * The checks the device makes when the model loads (in the same order, so the first error is the status it would
 * report), plus what the device's information says it supports. Doesn't check the memory the model needs.
 */
export declare function validateTfliteModel(model: TfliteModelSource, metadata?: TfliteModelMetadata | undefined, { information, numberOfPressureSensors }?: TfliteModelValidationOptions): {
  status: TfliteStatus;
  issues: TfliteModelIssue[];
  summary: TfliteModelSummary;
};
/** thrown by createTfliteModel and uploadTfliteModel for a model the device wouldn't run */
export declare class TfliteModelError extends Error {
  status: TfliteStatus;
  issues: TfliteModelIssue[];
  constructor(status: TfliteStatus, issues: TfliteModelIssue[]);
}
/**
 * Returns a copy of the model with the metadata embedded as its "bw_tflite" entry (replacing any it had).
 * Validates the model first (against the device's information when given) and throws a TfliteModelError if a device
 * wouldn't run it; warnings are logged. Pass { validate: false } to skip.
 */
export declare function createTfliteModel(model: TfliteModelSource, metadata: TfliteModelMetadata, { validate, ...options }?: {
  validate?: boolean;
} & TfliteModelValidationOptions): ArrayBuffer;
/** settings that can change while a model is loaded */
export declare const TfliteConfigurationTypes: readonly ["enabled", "threshold", "inferenceInterval", "captureDelay"];
type TfliteConfigurationType = (typeof TfliteConfigurationTypes)[number];
interface TfliteConfiguration {
  enabled: boolean;
  threshold: number;
  inferenceInterval: number;
  captureDelay: number;
}
interface TfliteEventMessages {
  getTfliteInformation: {
    tfliteInformation: TfliteInformation;
  };
  tfliteStatus: {
    tfliteStatus: TfliteStatus;
  };
  getTfliteModel: {
    tfliteModel?: TfliteModelMetadata;
  };
  getTfliteConfiguration: {
    tfliteConfiguration: TfliteConfiguration;
  };
  tfliteInference: {
    tfliteInference: TfliteInference;
  };
}
interface TfliteInference {
  timestamp: number;
  values: number[];
  maxValue?: number;
  maxIndex?: number;
  maxClass?: string;
  classValues?: {
    [key: string]: number;
  };
}
interface BaseTfliteFileConfiguration {
  fileType: "tflite";
  /** the model's "bw_tflite" metadata */
  metadata?: TfliteModelMetadata;
}
type TfliteFileConfiguration = BaseFileConfiguration & BaseTfliteFileConfiguration;
type ExtendedTfliteFileConfiguration = BaseExtendedFileConfiguration & BaseTfliteFileConfiguration;
interface TfliteUploadOptions extends Omit<TfliteModelValidationOptions, "information"> {
  /**
   * metadata to embed in the model before uploading (replacing any it has); without it the model must already have
   * its "bw_tflite" metadata (see createTfliteModel)
   */
  metadata?: TfliteModelMetadata;
}
export declare const DisplaySegmentCaps: readonly ["flat", "round"];
type DisplaySegmentCap = (typeof DisplaySegmentCaps)[number];
/**
 * How polygons and closed paths decide what's inside (named like canvas's fill rules). "evenodd": inside where an odd
 * number of edges are crossed getting there, so where a shape overlaps itself is a hole. "nonzero": inside unless the
 * edges crossed (counted by direction) cancel out, so overlaps stay filled, as in fonts and canvas's default
 */
export declare const DisplayFillRules: readonly ["evenodd", "nonzero"];
type DisplayFillRule = (typeof DisplayFillRules)[number];
export declare const DisplayAlignments: readonly ["start", "center", "end"];
type DisplayAlignment = (typeof DisplayAlignments)[number];
declare const DisplayAlignmentDirections: readonly ["horizontal", "vertical"];
type DisplayAlignmentDirection = (typeof DisplayAlignmentDirections)[number];
export declare const DisplayDirections: readonly ["right", "left", "up", "down"];
type DisplayDirection = (typeof DisplayDirections)[number];
type DisplayContextState = {
  backgroundColorIndex: number;
  fillColorIndex: number;
  lineColorIndex: number;
  ignoreFill: boolean;
  ignoreLine: boolean;
  fillBackground: boolean;
  fillRule: DisplayFillRule;
  lineWidth: number;
  rotation: number;
  horizontalAlignment: DisplayAlignment;
  verticalAlignment: DisplayAlignment;
  segmentStartCap: DisplaySegmentCap;
  segmentEndCap: DisplaySegmentCap;
  segmentStartRadius: number;
  segmentEndRadius: number;
  cropTop: number;
  cropRight: number;
  cropBottom: number;
  cropLeft: number;
  rotationCropTop: number;
  rotationCropRight: number;
  rotationCropBottom: number;
  rotationCropLeft: number;
  bitmapColorIndices: number[];
  bitmapScaleX: number;
  bitmapScaleY: number;
  spriteColorIndices: number[];
  spriteScaleX: number;
  spriteScaleY: number;
  spriteSheetName?: string;
  spritesLineHeight: number;
  spritesDirection: DisplayDirection;
  spritesLineDirection: DisplayDirection;
  spritesSpacing: number;
  spritesLineSpacing: number;
  spritesAlignment: DisplayAlignment;
  spritesLineAlignment: DisplayAlignment;
};
type DisplayContextStateKey = keyof DisplayContextState;
type PartialDisplayContextState = Partial<DisplayContextState>;
/**
 * How pixels between palette colors are drawn:
 * - "none": each pixel gets its nearest color (crisp: icons, UI, text, pixel art)
 * - "ordered": a fixed 8x8 Bayer pattern mixes neighboring colors (stable between frames, so camera or video frames
 *   don't shimmer)
 * - "floyd-steinberg": each pixel's error spreads to its neighbors (smoothest gradients for still photos)
 * - "atkinson": spreads only 3/4 of the error (higher contrast, cleaner on very few colors, like the original Mac)
 */
type DitherMode = "none" | "ordered" | "floyd-steinberg" | "atkinson";
/** how images become bitmaps (all optional; the defaults match how it's always worked) */
type DisplayImageOptions = {
  /**
   * How pixels between the palette's colors are drawn. Sprite sheets are compressed when they're uploaded (if the device
   * accepts that), and dithering makes them compress less: "ordered" (a repeating pattern) compresses well,
   * "floyd-steinberg" and "atkinson" (noise-like) much less (eg a photo's 6 KB bitmap: 0.6 KB vs 2.4 KB compressed).
   * - "none" (default): each pixel gets its nearest color (crisp: icons, UI, text, pixel art)
   * - "ordered": a fixed pattern mixes neighboring colors (stable between frames: camera or video frames don't shimmer)
   * - "floyd-steinberg": each pixel's error spreads to its neighbors (smoothest gradients for still photos)
   * - "atkinson": spreads 3/4 of the error (higher contrast, cleaner with very few colors)
   */
  dither?: DitherMode;
  /**
   * How images are scaled to the bitmap's size:
   * "pixelated" (default): nearest pixel, keeps hard edges (pixel art, icons).
   * "smooth": averages pixels, like a browser shows a resized photo (no jagged or shimmering edges)
   */
  resize?: "pixelated" | "smooth";
  /** what semi-transparent pixels are blended over (default "#000000", the display's off) */
  background?: string;
  /**
   * Mostly transparent pixels (alpha < 128) get color index 0, the background (left out of the palette), eg for
   * sprites drawn over other things. Default false: they're blended over the background like any pixel
   */
  transparent?: boolean;
  /** draw with these colors (hex) instead of building a palette: each pixel gets the nearest (eg to keep a stream's) */
  colors?: string[];
  /**
   * Keep the palette's colors in the same slots as these (hex, eg the previous frame's colors): each color goes in the
   * slot of the nearest of them, so a stream of frames doesn't reshuffle its palette (which would show as the colors of
   * what's on screen changing for a moment). Color 0 is still the one closest to black (the background)
   */
  matchColors?: string[];
};
/**
 * Reduces RGBA pixels (eg ImageData.data) to numberOfColors colors, or to the given colors: each pixel's index in
 * the returned colors, plus the reduced pixels. No canvas needed (works in workers and Node). Pixels that aren't
 * fully opaque count as black
 */
declare function _quantizePixels(pixels: Uint8ClampedArray | Uint8Array, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): {
  /** the quantized image as a PNG (made the first time it's read) */
  readonly blob: Blob;
  colors: string[];
  colorIndices: number[];
  /** the reduced pixels (RGBA) */
  pixels: Uint8ClampedArray<ArrayBuffer>;
};
declare function _quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): Promise<{
  /** the quantized image as a PNG (made the first time it's read) */
  readonly blob: Blob;
  colors: string[];
  colorIndices: number[];
  /** the reduced pixels (RGBA) */
  pixels: Uint8ClampedArray<ArrayBuffer>;
}>;
declare function _resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): Promise<{
  /** the quantized image as a PNG (made the first time it's read) */
  readonly blob: Blob;
  colors: string[];
  colorIndices: number[];
  /** the reduced pixels (RGBA) */
  pixels: Uint8ClampedArray<ArrayBuffer>;
}>;
declare function _canvasToBitmaps(canvas: HTMLCanvasElement, numberOfColors: number, mtu: number, options?: DisplayImageOptions): Promise<{
  bitmapRows: DisplayBitmap[][];
  colors: string[];
}>;
declare function _imageToBitmaps(image: CanvasImageSource, width: number, height: number, numberOfColors: number, mtu: number, options?: DisplayImageOptions): Promise<{
  bitmapRows: DisplayBitmap[][];
  colors: string[];
}>;
declare function _canvasToSprite(canvas: HTMLCanvasElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: DisplayImageOptions): Promise<{
  sprite: DisplaySprite;
  blob: Blob;
}>;
declare function _imageToSprite(image: CanvasImageSource, spriteName: string, width: number, height: number, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: DisplayImageOptions): Promise<{
  sprite: DisplaySprite;
  blob: Blob;
}>;
declare function _canvasToSpriteSheet(canvas: HTMLCanvasElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, maxFileLength?: number, options?: DisplayImageOptions): Promise<DisplaySpriteSheet>;
declare function _imageToSpriteSheet(image: CanvasImageSource, spriteSheetName: string, spriteName: string, width: number, height: number, numberOfColors: number, paletteName: string, maxFileLength?: number, options?: DisplayImageOptions): Promise<DisplaySpriteSheet>;
/** the size to draw an image at (px) */
type DisplayImageSize = {
  width: number;
  height: number;
};
type QuantizePixelsOptions = DisplayImageOptions & DisplayImageSize & {
  /** how many colors (2-16) */
  numberOfColors: number;
  /** colors to use (hex), instead of picking the best ones for the image */
  colors?: string[];
};
type QuantizeImageOptions = QuantizePixelsOptions & {
  /** a canvas to draw on (eg one to show the result); one is made if left out */
  canvas?: HTMLCanvasElement;
};
type ResizeImageOptions = DisplayImageSize & Pick<DisplayImageOptions, "resize"> & {
  canvas?: HTMLCanvasElement;
};
type CanvasToBitmapsOptions = DisplayImageOptions & {
  numberOfColors: number;
  /** the largest message (bytes) a bitmap must fit in: the image is split into bitmaps that each fit */
  mtu: number;
};
type ImageToBitmapsOptions = CanvasToBitmapsOptions & DisplayImageSize;
type CanvasToSpriteOptions = DisplayImageOptions & {
  /** the sheet to add the sprite to (a sprite with the same name is replaced) */
  spriteSheet: DisplaySpriteSheet;
  spriteName: string;
  numberOfColors: number;
  /** the sheet's palette to use (made if missing). Default: the sheet's name */
  paletteName?: string;
  /** set the palette's colors from this image (default true), or draw it with the palette's current colors */
  overridePalette?: boolean;
  /** where in the palette this image's colors start (default 0) */
  paletteOffset?: number;
};
type ImageToSpriteOptions = CanvasToSpriteOptions & DisplayImageSize;
type CanvasToSpriteSheetOptions = DisplayImageOptions & {
  /** the sprite sheet's name */
  name: string;
  /** the sprite's name (default "image"). An image split to fit maxFileLength is sprites "image0", "image1"... */
  spriteName?: string;
  numberOfColors: number;
  /** default: the sheet's name */
  paletteName?: string;
  /** the largest sheet (bytes): bigger images are split into horizontal strips, one sprite each */
  maxFileLength?: number;
};
type ImageToSpriteSheetOptions = CanvasToSpriteSheetOptions & DisplayImageSize;
/**
 * Reduces RGBA pixels (eg ImageData.data) to a few colors: no canvas needed (works in workers and Node)
 * @example const { colors, colorIndices } = quantizePixels(imageData.data, { width, height, numberOfColors: 4 });
 */
export declare function quantizePixels(pixels: Uint8ClampedArray | Uint8Array, options: QuantizePixelsOptions): ReturnType<typeof _quantizePixels>;
/** @deprecated use quantizePixels(pixels, { width, height, numberOfColors, colors, ...options }) */
export declare function quantizePixels(pixels: Uint8ClampedArray | Uint8Array, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): ReturnType<typeof _quantizePixels>;
/**
 * Draws an image at a size, on a canvas (made if not given)
 * @example const canvas = resizeImage(image, { width: 160, height: 100, resize: "smooth" });
 */
export declare function resizeImage(image: CanvasImageSource, options: ResizeImageOptions): HTMLCanvasElement;
/** @deprecated use resizeImage(image, { width, height, canvas, resize }) */
export declare function resizeImage(image: CanvasImageSource, width: number, height: number, canvas?: HTMLCanvasElement, options?: Pick<DisplayImageOptions, "resize">): HTMLCanvasElement;
/**
 * Draws an image at a size and reduces it to a few colors: each pixel's color index, the colors, and a PNG preview
 * @example const { colors, colorIndices } = await resizeAndQuantizeImage(image, { width: 160, height: 100, numberOfColors: 4, dither: "floyd-steinberg" });
 */
export declare function resizeAndQuantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): ReturnType<typeof _resizeAndQuantizeImage>;
/** @deprecated use resizeAndQuantizeImage(image, { width, height, numberOfColors, colors, canvas, ...options }) */
export declare function resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): ReturnType<typeof _resizeAndQuantizeImage>;
/** the same as resizeAndQuantizeImage */
export declare function quantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): ReturnType<typeof _quantizeImage>;
/** @deprecated use quantizeImage(image, { width, height, numberOfColors, colors, canvas, ...options }) */
export declare function quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): ReturnType<typeof _quantizeImage>;
/**
 * Reduces a canvas to a few colors, split into bitmaps that each fit in a message of mtu bytes (rows of bitmaps)
 * @example const { bitmapRows, colors } = await canvasToBitmaps(canvas, { numberOfColors: 4, mtu: 247 });
 */
export declare function canvasToBitmaps(canvas: HTMLCanvasElement, options: CanvasToBitmapsOptions): ReturnType<typeof _canvasToBitmaps>;
/** @deprecated use canvasToBitmaps(canvas, { numberOfColors, mtu, ...options }) */
export declare function canvasToBitmaps(canvas: HTMLCanvasElement, numberOfColors: number, mtu: number, options?: DisplayImageOptions): ReturnType<typeof _canvasToBitmaps>;
/** canvasToBitmaps for an image drawn at a size */
export declare function imageToBitmaps(image: CanvasImageSource, options: ImageToBitmapsOptions): ReturnType<typeof _imageToBitmaps>;
/** @deprecated use imageToBitmaps(image, { width, height, numberOfColors, mtu, ...options }) */
export declare function imageToBitmaps(image: CanvasImageSource, width: number, height: number, numberOfColors: number, mtu: number, options?: DisplayImageOptions): ReturnType<typeof _imageToBitmaps>;
/**
 * Adds a canvas to a sprite sheet as a sprite (a bitmap, with its colors in one of the sheet's palettes)
 * @example await canvasToSprite(canvas, { spriteSheet, spriteName: "logo", numberOfColors: 4 });
 */
export declare function canvasToSprite(canvas: HTMLCanvasElement, options: CanvasToSpriteOptions): ReturnType<typeof _canvasToSprite>;
/** @deprecated use canvasToSprite(canvas, { spriteSheet, spriteName, numberOfColors, paletteName, overridePalette, paletteOffset, ...options }) */
export declare function canvasToSprite(canvas: HTMLCanvasElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: DisplayImageOptions): ReturnType<typeof _canvasToSprite>;
/** canvasToSprite for an image drawn at a size */
export declare function imageToSprite(image: CanvasImageSource, options: ImageToSpriteOptions): ReturnType<typeof _imageToSprite>;
/** @deprecated use imageToSprite(image, { spriteSheet, spriteName, width, height, numberOfColors, paletteName, overridePalette, paletteOffset, ...options }) */
export declare function imageToSprite(image: CanvasImageSource, spriteName: string, width: number, height: number, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: DisplayImageOptions): ReturnType<typeof _imageToSprite>;
/**
 * A sprite sheet with a canvas as its sprite (split into strips if it's bigger than maxFileLength)
 * @example const spriteSheet = await canvasToSpriteSheet(canvas, { name: "photo", numberOfColors: 4 });
 */
export declare function canvasToSpriteSheet(canvas: HTMLCanvasElement, options: CanvasToSpriteSheetOptions): ReturnType<typeof _canvasToSpriteSheet>;
/** @deprecated use canvasToSpriteSheet(canvas, { name, spriteName, numberOfColors, paletteName, maxFileLength, ...options }) */
export declare function canvasToSpriteSheet(canvas: HTMLCanvasElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, maxFileLength?: number, options?: DisplayImageOptions): ReturnType<typeof _canvasToSpriteSheet>;
/**
 * A sprite sheet with an image drawn at a size as its sprite (split into strips if it's bigger than maxFileLength)
 * @example const spriteSheet = await imageToSpriteSheet(image, { name: "photo", width: 160, height: 100, numberOfColors: 4, dither: "floyd-steinberg", resize: "smooth" });
 */
export declare function imageToSpriteSheet(image: CanvasImageSource, options: ImageToSpriteSheetOptions): ReturnType<typeof _imageToSpriteSheet>;
/** @deprecated use imageToSpriteSheet(image, { name, spriteName, width, height, numberOfColors, paletteName, maxFileLength, ...options }) */
export declare function imageToSpriteSheet(image: CanvasImageSource, spriteSheetName: string, spriteName: string, width: number, height: number, numberOfColors: number, paletteName: string, maxFileLength?: number, options?: DisplayImageOptions): ReturnType<typeof _imageToSpriteSheet>;
/**
 * A point of a line (drawSegments, curves, open paths, wireframes), with the line's radius there: the line's width
 * follows them, each segment tapering from its start point's radius to its end point's - e.g. for handwriting or
 * pressure strokes.
 *
 * - If no point has a radius, the line uses the context's segmentStartRadius/segmentEndRadius along its length.
 * - If some do, a point without one gets one by distance, between the nearest points that have one (a missing first or
 *   last radius is segmentStartRadius or segmentEndRadius). In a wireframe (not one line), all its points need one.
 * - Curves: only the points the line passes through (each curve's start and end) can have one, not control handles.
 * - Filled shapes (drawPolygon, drawClosedPath) throw if a point has one: their outline is lineWidth all the way round.
 *
 * They're sent in 1/4 px (or 1/16 px, if one is over 63.75 px): about 1 byte per point.
 *
 * @example
 * ```js
 * await displayCanvas.drawSegments([
 *   { x: 40, y: 200, radius: 1 },
 *   { x: 160, y: 180, radius: 8 },
 *   { x: 280, y: 210, radius: 2 },
 * ]);
 * ```
 * @demo display-brush
 */
type DisplayPoint = Vector2 & {
  /** the line's radius at this point (in pixels) */
  radius?: number;
};
export declare const maxDisplayScale = 50;
declare const DisplayCropDirections: readonly ["top", "right", "bottom", "left"];
type DisplayCropDirection = (typeof DisplayCropDirections)[number];
export declare function pixelDepthToNumberOfColors(pixelDepth: DisplayPixelDepth): number;
declare const DisplayScaleDirections: readonly ["x", "y", "all"];
type DisplayScaleDirection = (typeof DisplayScaleDirections)[number];
type DisplayColorRGB = {
  r: number;
  g: number;
  b: number;
};
type DisplayColorRGBOrString = DisplayColorRGB | string;
export declare const displayCurveTypeToNumberOfControlPoints: Record<DisplayBezierCurveType, number>;
export declare function isWireframePolygon({ points, edges }: DisplayWireframe): Vector2[] | undefined;
export declare function mergeWireframes(a: DisplayWireframe, b: DisplayWireframe): DisplayWireframe;
export declare function intersectWireframes(a: DisplayWireframe, b: DisplayWireframe, ignoreDirection?: boolean): DisplayWireframe;
type DisplayDrawCallback = (displayManager: DisplayManagerInterface) => Promise<void>;
interface DisplayManagerInterface {
  get isReady(): boolean;
  get device(): Device | undefined;
  get contextState(): DisplayContextState;
  serializeContextState(other?: PartialDisplayContextState): DisplayContextCommand[];
  setContextState(newState: PartialDisplayContextState, sendImmediately?: boolean): Promise<void>;
  parseContextCommands(dataView: DataView): Promise<void>;
  flushContextCommands(): Promise<void>;
  get brightness(): number;
  setBrightness(newDisplayBrightness: number, sendImmediately?: boolean): Promise<void>;
  setDrawCallback(drawCallback?: DisplayDrawCallback): void;
  get drawCallback(): DisplayDrawCallback | undefined;
  draw(): Promise<void>;
  get isWaitingToDraw(): boolean;
  get isDrawing(): boolean;
  show(sendImmediately?: boolean, waitUntilReady?: boolean): Promise<void>;
  clear(sendImmediately?: boolean, waitUntilReady?: boolean): Promise<void>;
  get colors(): string[];
  get numberOfColors(): number;
  /**
   * Colors change with the frame: sent before a show, they change when that frame appears (so what's on screen isn't
   * recolored before it's replaced). Sent without a show (eg sendImmediately, to recolor what's on screen without
   * redrawing it), they change right away
   */
  setColor(colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean): Promise<void>;
  serializeColors(other?: string[]): DisplayContextCommand[];
  assertValidColorIndex(colorIndex: number): void;
  assertValidLineWidth(lineWidth: number): void;
  assertValidNumberOfColors(numberOfColors: number): void;
  assertValidBitmap(bitmap: DisplayBitmap, checkSize?: boolean): void;
  get opacities(): number[];
  /** changes with the frame, like setColor */
  setColorOpacity(colorIndex: number, opacity: number, sendImmediately?: boolean): Promise<void>;
  /** changes with the frame, like setColor */
  setOpacity(opacity: number, sendImmediately?: boolean): Promise<void>;
  serializeOpacities(other?: number[]): DisplayContextCommand[];
  saveContext(sendImmediately?: boolean): Promise<void>;
  restoreContext(sendImmediately?: boolean): Promise<void>;
  selectFillColor(fillColorIndex: number, sendImmediately?: boolean): Promise<void>;
  selectBackgroundColor(backgroundColorIndex: number, sendImmediately?: boolean): Promise<void>;
  selectLineColor(lineColorIndex: number, sendImmediately?: boolean): Promise<void>;
  setLineWidth(lineWidth: number, sendImmediately?: boolean): Promise<void>;
  setIgnoreFill(ignoreFill: boolean, sendImmediately?: boolean): Promise<void>;
  setIgnoreLine(ignoreLine: boolean, sendImmediately?: boolean): Promise<void>;
  setFillBackground(fillBackground: boolean, sendImmediately?: boolean): Promise<void>;
  /** how polygons and closed paths decide what's inside: "evenodd" (the default) or "nonzero" (see DisplayFillRules) */
  setFillRule(fillRule: DisplayFillRule, sendImmediately?: boolean): Promise<void>;
  setAlignment(alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  resetAlignment(sendImmediately?: boolean): Promise<void>;
  setRotation(rotation: number, isRadians?: boolean, sendImmediately?: boolean): Promise<void>;
  clearRotation(sendImmediately?: boolean): Promise<void>;
  setSegmentStartCap(segmentStartCap: DisplaySegmentCap, sendImmediately?: boolean): Promise<void>;
  setSegmentEndCap(segmentEndCap: DisplaySegmentCap, sendImmediately?: boolean): Promise<void>;
  setSegmentCap(segmentCap: DisplaySegmentCap, sendImmediately?: boolean): Promise<void>;
  setSegmentStartRadius(segmentStartRadius: number, sendImmediately?: boolean): Promise<void>;
  setSegmentEndRadius(segmentEndRadius: number, sendImmediately?: boolean): Promise<void>;
  setSegmentRadius(segmentRadius: number, sendImmediately?: boolean): Promise<void>;
  setCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean): Promise<void>;
  setCropTop(cropTop: number, sendImmediately?: boolean): Promise<void>;
  setCropRight(cropRight: number, sendImmediately?: boolean): Promise<void>;
  setCropBottom(cropBottom: number, sendImmediately?: boolean): Promise<void>;
  setCropLeft(cropLeft: number, sendImmediately?: boolean): Promise<void>;
  clearCrop(sendImmediately?: boolean): Promise<void>;
  setRotationCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropTop(rotationCropTop: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropRight(rotationCropRight: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropBottom(rotationCropBottom: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropLeft(rotationCropLeft: number, sendImmediately?: boolean): Promise<void>;
  clearRotationCrop(sendImmediately?: boolean): Promise<void>;
  selectBitmapColor(bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean): Promise<void>;
  get bitmapColorIndices(): number[];
  get bitmapColors(): string[];
  selectBitmapColors(bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean): Promise<void>;
  setBitmapColor(bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean): Promise<void>;
  setBitmapColorOpacity(bitmapColorIndex: number, opacity: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScaleDirection(direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScaleX(bitmapScaleX: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScaleY(bitmapScaleY: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScale(bitmapScale: number, sendImmediately?: boolean): Promise<void>;
  resetBitmapScale(sendImmediately?: boolean): Promise<void>;
  selectSpriteColor(spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean): Promise<void>;
  get spriteColorIndices(): number[];
  get spriteColors(): string[];
  selectSpriteColors(spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean): Promise<void>;
  resetSpriteColors(sendImmediately?: boolean): Promise<void>;
  setSpriteColor(spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean): Promise<void>;
  setSpriteColorOpacity(spriteColorIndex: number, opacity: number, sendImmediately?: boolean): Promise<void>;
  setSpriteScaleDirection(direction: DisplayScaleDirection, spriteScale: number, sendImmediately?: boolean): Promise<void>;
  setSpriteScaleX(spriteScaleX: number, sendImmediately?: boolean): Promise<void>;
  setSpriteScaleY(spriteScaleY: number, sendImmediately?: boolean): Promise<void>;
  setSpriteScale(spriteScale: number, sendImmediately?: boolean): Promise<void>;
  resetSpriteScale(sendImmediately?: boolean): Promise<void>;
  setSpritesLineHeight(spritesLineHeight: number, sendImmediately?: boolean): Promise<void>;
  setSpritesDirectionGeneric(direction: DisplayDirection, isOrthogonal: boolean, sendImmediately?: boolean): Promise<void>;
  setSpritesDirection(spritesDirection: DisplayDirection, sendImmediately?: boolean): Promise<void>;
  setSpritesLineDirection(spritesLineDirection: DisplayDirection, sendImmediately?: boolean): Promise<void>;
  setSpritesSpacingGeneric(spacing: number, isOrthogonal: boolean, sendImmediately?: boolean): Promise<void>;
  setSpritesSpacing(spritesSpacing: number, sendImmediately?: boolean): Promise<void>;
  setSpritesLineSpacing(spritesSpacing: number, sendImmediately?: boolean): Promise<void>;
  setSpritesAlignmentGeneric(alignment: DisplayAlignment, isOrthogonal: boolean, sendImmediately?: boolean): Promise<void>;
  setSpritesAlignment(spritesAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setSpritesLineAlignment(spritesLineAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  clearRect(x: number, y: number, width: number, height: number, sendImmediately?: boolean): Promise<void>;
  drawRect(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean): Promise<void>;
  drawRoundRect(offsetX: number, offsetY: number, width: number, height: number, borderRadius: number, sendImmediately?: boolean): Promise<void>;
  drawCircle(offsetX: number, offsetY: number, radius: number, sendImmediately?: boolean): Promise<void>;
  drawEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, sendImmediately?: boolean): Promise<void>;
  drawRegularPolygon(offsetX: number, offsetY: number, radius: number, numberOfSides: number, sendImmediately?: boolean): Promise<void>;
  drawPolygon(points: Vector2[], sendImmediately?: boolean): Promise<void>;
  drawWireframe(wireframe: DisplayWireframe, sendImmediately?: boolean): Promise<void>;
  drawCurve(curveType: DisplayBezierCurveType, controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawCurves(curveType: DisplayBezierCurveType, controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawQuadraticBezierCurve(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawQuadraticBezierCurves(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawCubicBezierCurve(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawCubicBezierCurves(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  _drawPath(isClosed: boolean, curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  drawPath(curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  drawClosedPath(curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  drawSegment(startX: number, startY: number, endX: number, endY: number, sendImmediately?: boolean): Promise<void>;
  drawSegments(points: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawArc(offsetX: number, offsetY: number, radius: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean): Promise<void>;
  drawArcEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean): Promise<void>;
  drawBitmap(offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean): Promise<void>;
  runContextCommand(command: DisplayContextCommand, sendImmediately?: boolean): Promise<void>;
  runContextCommands(commands: DisplayContextCommand[], sendImmediately?: boolean): Promise<void>;
  imageToBitmap(image: CanvasImageSource, width: number, height: number, numberOfColors?: number, options?: DisplayImageOptions): Promise<{
    blob: Blob;
    bitmap: DisplayBitmap;
  }>;
  quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, options?: DisplayImageOptions): Promise<{
    blob: Blob;
    colors: string[];
    colorIndices: number[];
  }>;
  resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): Promise<{
    blob: Blob;
    colors: string[];
    colorIndices: number[];
  }>;
  uploadSpriteSheet(spriteSheet: DisplaySpriteSheet): Promise<void>;
  uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]): Promise<void>;
  selectSpriteSheet(spriteSheetName: string, sendImmediately?: boolean): Promise<void>;
  drawSprite(offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean): Promise<void>;
  textToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLines;
  textToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLinesMetrics;
  drawSprites(offsetX: number, offsetY: number, spriteLines: DisplaySpriteLines, sendImmediately?: boolean): Promise<void>;
  drawSpriteText(offsetX: number, offsetY: number, string: string, requireAllOrOptions?: boolean | DrawSpriteTextOptions, maxLineBreadth?: number, separators?: string[], sendImmediately?: boolean): Promise<void>;
  /** @deprecated renamed drawSpriteText */
  drawSpritesString(...args: Parameters<DisplayManagerInterface["drawSpriteText"]>): Promise<void>;
  /** @deprecated renamed textToSpriteLines */
  stringToSpriteLines(...args: Parameters<DisplayManagerInterface["textToSpriteLines"]>): DisplaySpriteLines;
  /** @deprecated renamed textToSpriteLinesMetrics */
  stringToSpriteLinesMetrics(...args: Parameters<DisplayManagerInterface["textToSpriteLinesMetrics"]>): DisplaySpriteLinesMetrics;
  assertLoadedSpriteSheet(spriteSheetName: string): void;
  assertSelectedSpriteSheet(spriteSheetName: string): void;
  assertAnySelectedSpriteSheet(): void;
  assertSprite(spriteName: string): void;
  getSprite(spriteName: string): DisplaySprite | undefined;
  getSpriteSheetPalette(paletteName: string): DisplaySpriteSheetPalette | undefined;
  drawSpriteFromSpriteSheet(offsetX: number, offsetY: number, spriteName: string, spriteSheet: DisplaySpriteSheet, paletteName?: string, sendImmediately?: boolean): Promise<void>;
  getSelectedSpriteSheet(): DisplaySpriteSheet | undefined;
  getSelectedSpriteSheetIndex(): number | undefined;
  getSelectedSpriteSheetName(): string | undefined;
  spriteSheets: Record<string, DisplaySpriteSheet>;
  spriteSheetIndices: Record<string, number>;
  getSpriteSheetByIndex(index: number): DisplaySpriteSheet | undefined;
  assertSpriteSheetPalette(paletteName: string): void;
  selectSpriteSheetPalette(paletteName: string, offset?: number, sendImmediately?: boolean): Promise<void>;
  serializeSpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean): ArrayBuffer;
  parseSpriteSheet(dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean): DisplaySpriteSheet;
  startSprite(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean): Promise<void>;
  endSprite(sendImmediately?: boolean): Promise<void>;
  clearContext(sendImmediately?: boolean): Promise<void>;
}
/** drawSpriteText's options (its 4th argument, instead of requireAll, maxLineBreadth and separators) */
type DrawSpriteTextOptions = {
  /**
   * The palette slot (a number, 0 to numberOfColors - 1) the glyphs draw in, for this text only: their color 1 is
   * mapped to it while drawing, then the mapping goes back. Left out: whatever selectSpriteColor set. The slot's color is
   * set with setColor (eg setColor(1, "white"), then colorIndex: 1).
   *
   * Applying it and putting it back costs a few bytes per frame (strings in a row with the same colorIndex share it).
   * For text drawn every frame, call selectSpriteColor(1, slot) and setSpritesLineHeight(...) once instead: they stay
   * set, so later frames send nothing extra.
   *
   * Text on a color: glyphs from fontToSpriteSheet draw their holes (the inside of "o", "d") in their color 0, which is
   * the display's background (slot 0) unless mapped. Outside a sprite, each draw also replaces the box it covers, so
   * text over a shape needs setFillBackground(true) with the shape's slot as its background color, and its color 0
   * mapped to that slot too (selectSpriteColor(0, slot)). Inside a sprite (startSprite...endSprite) shapes layer, so
   * just map color 0. Text directly over an image or gradient keeps flat-colored holes
   */
  colorIndex?: number;
  /** throw if a character isn't in any uploaded sheet (default false: it's skipped) */
  requireAll?: boolean;
  /** wrap lines wider than this (px) */
  maxLineBreadth?: number;
  /** where lines may wrap (default: spaces) */
  separators?: string[];
  /**
   * Background colors behind parts of the text, like highlighting text with the mouse: each covers the characters
   * from start to end (string positions, as text.slice(start, end) or a textarea's selection), line by line, tight to
   * them. Later ones are drawn over earlier ones. Drawn inside a sprite the size of the text (so rotation and scale
   * keep it together), so not while defining a sprite. Costs more to send than plain text (eg about 55 bytes more
   * for one highlight on one line), so use it for what's meant to stand out
   * @example highlights: [{ start: 4, end: 9, backgroundColorIndex: 2 }]
   */
  highlights?: DisplaySpritesHighlight[];
};
/** @deprecated renamed DrawSpriteTextOptions */
type DrawSpritesStringOptions = DrawSpriteTextOptions;
/** part of the text with a background color (drawSpriteText's highlights) */
type DisplaySpritesHighlight = {
  /** the first character (a string position, as text.slice(start, end)) */
  start: number;
  /** after the last character */
  end: number;
  /** the palette slot behind these characters (and inside their holes, like the inside of an "o") */
  backgroundColorIndex: number;
  /** the palette slot the characters themselves draw in (default: the rest of the text's) */
  colorIndex?: number;
};
export declare const DisplayContextCommandTypes: readonly ["show", "clear", "setColor", "setColorOpacity", "setOpacity", "selectBackgroundColor", "selectFillColor", "selectLineColor", "setIgnoreFill", "setIgnoreLine", "setFillBackground", "setLineWidth", "setRotation", "clearRotation", "setHorizontalAlignment", "setVerticalAlignment", "resetAlignment", "setSegmentStartCap", "setSegmentEndCap", "setSegmentCap", "setSegmentStartRadius", "setSegmentEndRadius", "setSegmentRadius", "setCropTop", "setCropRight", "setCropBottom", "setCropLeft", "clearCrop", "setRotationCropTop", "setRotationCropRight", "setRotationCropBottom", "setRotationCropLeft", "clearRotationCrop", "selectBitmapColor", "selectBitmapColors", "setBitmapScaleX", "setBitmapScaleY", "setBitmapScale", "resetBitmapScale", "selectSpriteColor", "selectSpriteColors", "resetSpriteColors", "setSpriteScaleX", "setSpriteScaleY", "setSpriteScale", "resetSpriteScale", "setSpritesLineHeight", "setSpritesDirection", "setSpritesLineDirection", "setSpritesSpacing", "setSpritesLineSpacing", "setSpritesAlignment", "setSpritesLineAlignment", "clearRect", "drawRect", "drawRoundRect", "drawCircle", "drawArc", "drawEllipse", "drawArcEllipse", "drawSegment", "drawSegments", "drawRegularPolygon", "drawPolygon", "drawWireframe", "drawQuadraticBezierCurve", "drawQuadraticBezierCurves", "drawCubicBezierCurve", "drawCubicBezierCurves", "drawPath", "drawClosedPath", "drawBitmap", "selectSpriteSheet", "drawSprite", "drawSprites", "startSprite", "endSprite", "clearContext", "setFillRule"];
type DisplayContextCommandType = (typeof DisplayContextCommandTypes)[number];
export declare const DisplaySpriteContextCommandTypes: readonly ["selectFillColor", "selectLineColor", "setIgnoreFill", "setIgnoreLine", "setFillRule", "setLineWidth", "setRotation", "clearRotation", "setVerticalAlignment", "setHorizontalAlignment", "resetAlignment", "setSegmentStartCap", "setSegmentEndCap", "setSegmentCap", "setSegmentStartRadius", "setSegmentEndRadius", "setSegmentRadius", "setCropTop", "setCropRight", "setCropBottom", "setCropLeft", "clearCrop", "setRotationCropTop", "setRotationCropRight", "setRotationCropBottom", "setRotationCropLeft", "clearRotationCrop", "selectBitmapColor", "selectBitmapColors", "setBitmapScaleX", "setBitmapScaleY", "setBitmapScale", "resetBitmapScale", "selectSpriteColor", "selectSpriteColors", "resetSpriteColors", "setSpriteScaleX", "setSpriteScaleY", "setSpriteScale", "resetSpriteScale", "clearRect", "drawRect", "drawRoundRect", "drawCircle", "drawEllipse", "drawRegularPolygon", "drawPolygon", "drawWireframe", "drawQuadraticBezierCurve", "drawQuadraticBezierCurves", "drawCubicBezierCurve", "drawCubicBezierCurves", "drawPath", "drawClosedPath", "drawSegment", "drawSegments", "drawArc", "drawArcEllipse", "drawBitmap", "drawSprite"];
type DisplaySpriteContextCommandType = (typeof DisplaySpriteContextCommandTypes)[number];
interface BaseDisplayContextCommand {
  type: DisplayContextCommandType | "runDisplayContextCommands";
  hide?: boolean;
}
interface SimpleDisplayCommand extends BaseDisplayContextCommand {
  type: "show" | "clear" | "clearRotation" | "clearCrop" | "clearRotationCrop" | "resetBitmapScale" | "resetSpriteColors" | "resetSpriteScale" | "resetAlignment" | "endSprite" | "clearContext";
}
interface SetDisplayColorCommand extends BaseDisplayContextCommand {
  type: "setColor";
  colorIndex: number;
  color: DisplayColorRGBOrString;
}
interface SetDisplayColorOpacityCommand extends BaseDisplayContextCommand {
  type: "setColorOpacity";
  colorIndex: number;
  opacity: number;
}
interface SetDisplayOpacityCommand extends BaseDisplayContextCommand {
  type: "setOpacity";
  opacity: number;
}
interface SetDisplayHorizontalAlignmentCommand extends BaseDisplayContextCommand {
  type: "setHorizontalAlignment";
  horizontalAlignment: DisplayAlignment;
}
interface SetDisplayVerticalAlignmentCommand extends BaseDisplayContextCommand {
  type: "setVerticalAlignment";
  verticalAlignment: DisplayAlignment;
}
interface SelectDisplayBackgroundColorCommand extends BaseDisplayContextCommand {
  type: "selectBackgroundColor";
  backgroundColorIndex: number;
}
interface SelectDisplayFillColorCommand extends BaseDisplayContextCommand {
  type: "selectFillColor";
  fillColorIndex: number;
}
interface SelectDisplayLineColorCommand extends BaseDisplayContextCommand {
  type: "selectLineColor";
  lineColorIndex: number;
}
interface SelectDisplayIgnoreFillCommand extends BaseDisplayContextCommand {
  type: "setIgnoreFill";
  ignoreFill: boolean;
}
interface SelectDisplayIgnoreLineCommand extends BaseDisplayContextCommand {
  type: "setIgnoreLine";
  ignoreLine: boolean;
}
interface SelectDisplayFillBackgroundCommand extends BaseDisplayContextCommand {
  type: "setFillBackground";
  fillBackground: boolean;
}
interface SetDisplayFillRuleCommand extends BaseDisplayContextCommand {
  type: "setFillRule";
  fillRule: DisplayFillRule;
}
interface SetDisplayLineWidthCommand extends BaseDisplayContextCommand {
  type: "setLineWidth";
  lineWidth: number;
}
interface SetDisplayRotationCommand extends BaseDisplayContextCommand {
  type: "setRotation";
  rotation: number;
  isRadians?: boolean;
}
interface SetDisplaySegmentStartCapCommand extends BaseDisplayContextCommand {
  type: "setSegmentStartCap";
  segmentStartCap: DisplaySegmentCap;
}
interface SetDisplaySegmentEndCapCommand extends BaseDisplayContextCommand {
  type: "setSegmentEndCap";
  segmentEndCap: DisplaySegmentCap;
}
interface SetDisplaySegmentCapCommand extends BaseDisplayContextCommand {
  type: "setSegmentCap";
  segmentCap: DisplaySegmentCap;
}
interface SetDisplaySegmentStartRadiusCommand extends BaseDisplayContextCommand {
  type: "setSegmentStartRadius";
  segmentStartRadius: number;
}
interface SetDisplaySegmentEndRadiusCommand extends BaseDisplayContextCommand {
  type: "setSegmentEndRadius";
  segmentEndRadius: number;
}
interface SetDisplaySegmentRadiusCommand extends BaseDisplayContextCommand {
  type: "setSegmentRadius";
  segmentRadius: number;
}
interface SetDisplayCropTopCommand extends BaseDisplayContextCommand {
  type: "setCropTop";
  cropTop: number;
}
interface SetDisplayCropRightCommand extends BaseDisplayContextCommand {
  type: "setCropRight";
  cropRight: number;
}
interface SetDisplayCropBottomCommand extends BaseDisplayContextCommand {
  type: "setCropBottom";
  cropBottom: number;
}
interface SetDisplayCropLeftCommand extends BaseDisplayContextCommand {
  type: "setCropLeft";
  cropLeft: number;
}
interface SetDisplayRotationCropTopCommand extends BaseDisplayContextCommand {
  type: "setRotationCropTop";
  rotationCropTop: number;
}
interface SetDisplayRotationCropRightCommand extends BaseDisplayContextCommand {
  type: "setRotationCropRight";
  rotationCropRight: number;
}
interface SetDisplayRotationCropBottomCommand extends BaseDisplayContextCommand {
  type: "setRotationCropBottom";
  rotationCropBottom: number;
}
interface SetDisplayRotationCropLeftCommand extends BaseDisplayContextCommand {
  type: "setRotationCropLeft";
  rotationCropLeft: number;
}
interface SelectDisplayBitmapColorIndexCommand extends BaseDisplayContextCommand {
  type: "selectBitmapColor";
  bitmapColorIndex: number;
  colorIndex: number;
}
interface SelectDisplayBitmapColorIndicesCommand extends BaseDisplayContextCommand {
  type: "selectBitmapColors";
  bitmapColorPairs: DisplayBitmapColorPair[];
}
interface SetDisplayBitmapScaleXCommand extends BaseDisplayContextCommand {
  type: "setBitmapScaleX";
  bitmapScaleX: number;
}
interface SetDisplayBitmapScaleYCommand extends BaseDisplayContextCommand {
  type: "setBitmapScaleY";
  bitmapScaleY: number;
}
interface SetDisplayBitmapScaleCommand extends BaseDisplayContextCommand {
  type: "setBitmapScale";
  bitmapScale: number;
}
interface SelectDisplaySpriteColorIndexCommand extends BaseDisplayContextCommand {
  type: "selectSpriteColor";
  spriteColorIndex: number;
  colorIndex: number;
}
interface SelectDisplaySpriteColorIndicesCommand extends BaseDisplayContextCommand {
  type: "selectSpriteColors";
  spriteColorPairs: DisplaySpriteColorPair[];
}
interface SetDisplaySpriteScaleXCommand extends BaseDisplayContextCommand {
  type: "setSpriteScaleX";
  spriteScaleX: number;
}
interface SetDisplaySpriteScaleYCommand extends BaseDisplayContextCommand {
  type: "setSpriteScaleY";
  spriteScaleY: number;
}
interface SetDisplaySpriteScaleCommand extends BaseDisplayContextCommand {
  type: "setSpriteScale";
  spriteScale: number;
}
interface SetDisplaySpritesLineHeightCommand extends BaseDisplayContextCommand {
  type: "setSpritesLineHeight";
  spritesLineHeight: number;
}
interface SetDisplaySpritesDirectionCommand extends BaseDisplayContextCommand {
  type: "setSpritesDirection";
  spritesDirection: DisplayDirection;
}
interface SetDisplaySpritesLineDirectionCommand extends BaseDisplayContextCommand {
  type: "setSpritesLineDirection";
  spritesLineDirection: DisplayDirection;
}
interface SetDisplaySpritesSpacingCommand extends BaseDisplayContextCommand {
  type: "setSpritesSpacing";
  spritesSpacing: number;
}
interface SetDisplaySpritesLineSpacingCommand extends BaseDisplayContextCommand {
  type: "setSpritesLineSpacing";
  spritesLineSpacing: number;
}
interface SetDisplaySpritesAlignmentCommand extends BaseDisplayContextCommand {
  type: "setSpritesAlignment";
  spritesAlignment: DisplayAlignment;
}
interface SetDisplaySpritesLineAlignmentCommand extends BaseDisplayContextCommand {
  type: "setSpritesLineAlignment";
  spritesLineAlignment: DisplayAlignment;
}
interface BasePositionDisplayContextCommand extends BaseDisplayContextCommand {
  x: number;
  y: number;
}
interface BaseOffsetPositionDisplayContextCommand extends BaseDisplayContextCommand {
  offsetX: number;
  offsetY: number;
}
interface BaseSizeDisplayContextCommand extends BaseDisplayContextCommand {
  width: number;
  height: number;
}
interface BaseDisplayRectCommand extends BasePositionDisplayContextCommand, BaseSizeDisplayContextCommand {}
interface BaseDisplayCenterRectCommand extends BaseOffsetPositionDisplayContextCommand, BaseSizeDisplayContextCommand {}
interface ClearDisplayRectCommand extends BaseDisplayRectCommand {
  type: "clearRect";
}
interface DrawDisplayRectCommand extends BaseDisplayCenterRectCommand {
  type: "drawRect";
}
interface DrawDisplayRoundedRectCommand extends BaseOffsetPositionDisplayContextCommand, BaseSizeDisplayContextCommand {
  type: "drawRoundRect";
  borderRadius: number;
}
interface DrawDisplayCircleCommand extends BaseOffsetPositionDisplayContextCommand {
  type: "drawCircle";
  radius: number;
}
interface DrawDisplayEllipseCommand extends BaseOffsetPositionDisplayContextCommand {
  type: "drawEllipse";
  radiusX: number;
  radiusY: number;
}
interface DrawDisplayRegularPolygonCommand extends BaseOffsetPositionDisplayContextCommand {
  type: "drawRegularPolygon";
  radius: number;
  numberOfSides: number;
}
interface DrawDisplayPolygonCommand extends BaseDisplayContextCommand {
  type: "drawPolygon";
  points: Vector2[];
}
interface DrawDisplaySegmentCommand extends BaseDisplayContextCommand {
  type: "drawSegment";
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}
interface DrawDisplaySegmentsCommand extends BaseDisplayContextCommand {
  type: "drawSegments";
  points: Vector2[];
}
interface DrawDisplayBezierCurveCommand extends BaseDisplayContextCommand {
  type: "drawQuadraticBezierCurve" | "drawQuadraticBezierCurves" | "drawCubicBezierCurve" | "drawCubicBezierCurves";
  controlPoints: Vector2[];
}
interface DrawDisplayPathCommand extends BaseDisplayContextCommand {
  type: "drawPath" | "drawClosedPath";
  curves: DisplayBezierCurve[];
}
interface DrawDisplayWireframeCommand extends BaseDisplayContextCommand {
  type: "drawWireframe";
  wireframe: DisplayWireframe;
}
interface DrawDisplayArcCommand extends BaseOffsetPositionDisplayContextCommand {
  type: "drawArc";
  radius: number;
  startAngle: number;
  angleOffset: number;
  isRadians?: boolean;
}
interface DrawDisplayArcEllipseCommand extends BaseOffsetPositionDisplayContextCommand {
  type: "drawArcEllipse";
  radiusX: number;
  radiusY: number;
  startAngle: number;
  angleOffset: number;
  isRadians?: boolean;
}
interface DrawDisplayBitmapCommand extends BaseOffsetPositionDisplayContextCommand {
  type: "drawBitmap";
  bitmap: DisplayBitmap;
}
interface SelectDisplaySpriteSheetCommand extends BaseDisplayContextCommand {
  type: "selectSpriteSheet";
  spriteSheetIndex: number;
}
interface DrawDisplaySpriteCommand extends BaseOffsetPositionDisplayContextCommand {
  type: "drawSprite";
  spriteIndex: number;
}
interface DrawDisplaySpritesCommand extends BaseOffsetPositionDisplayContextCommand {
  type: "drawSprites";
  spriteSerializedLines: DisplaySpriteSerializedLines;
}
interface StartDisplaySpriteCommand extends BaseDisplayCenterRectCommand {
  type: "startSprite";
}
type DisplayContextCommand = SimpleDisplayCommand | SetDisplayFillRuleCommand | SetDisplayColorCommand | SetDisplayColorOpacityCommand | SetDisplayOpacityCommand | SelectDisplayBackgroundColorCommand | SelectDisplayFillColorCommand | SelectDisplayLineColorCommand | SetDisplayLineWidthCommand | SetDisplayRotationCommand | SetDisplaySegmentStartCapCommand | SetDisplaySegmentEndCapCommand | SetDisplaySegmentCapCommand | SetDisplaySegmentStartRadiusCommand | SetDisplaySegmentEndRadiusCommand | SetDisplaySegmentRadiusCommand | SetDisplayCropTopCommand | SetDisplayCropRightCommand | SetDisplayCropBottomCommand | SetDisplayCropLeftCommand | SetDisplayRotationCropTopCommand | SetDisplayRotationCropRightCommand | SetDisplayRotationCropBottomCommand | SetDisplayRotationCropLeftCommand | SelectDisplayBitmapColorIndexCommand | SelectDisplayBitmapColorIndicesCommand | SetDisplayBitmapScaleXCommand | SetDisplayBitmapScaleYCommand | SetDisplayBitmapScaleCommand | SelectDisplaySpriteColorIndexCommand | SelectDisplaySpriteColorIndicesCommand | SetDisplaySpriteScaleXCommand | SetDisplaySpriteScaleYCommand | SetDisplaySpriteScaleCommand | ClearDisplayRectCommand | DrawDisplayRectCommand | DrawDisplayRoundedRectCommand | DrawDisplayCircleCommand | DrawDisplayEllipseCommand | DrawDisplayRegularPolygonCommand | DrawDisplayPolygonCommand | DrawDisplaySegmentCommand | DrawDisplaySegmentsCommand | DrawDisplayArcCommand | DrawDisplayArcEllipseCommand | DrawDisplayBitmapCommand | DrawDisplaySpriteCommand | DrawDisplaySpritesCommand | SelectDisplaySpriteSheetCommand | SetDisplayHorizontalAlignmentCommand | SetDisplayVerticalAlignmentCommand | SetDisplaySpritesDirectionCommand | SetDisplaySpritesLineDirectionCommand | SetDisplaySpritesSpacingCommand | SetDisplaySpritesLineSpacingCommand | SetDisplaySpritesAlignmentCommand | SetDisplaySpritesLineAlignmentCommand | SetDisplaySpritesLineHeightCommand | DrawDisplayWireframeCommand | DrawDisplayBezierCurveCommand | DrawDisplayPathCommand | SelectDisplayIgnoreFillCommand | SelectDisplayIgnoreLineCommand | SelectDisplayFillBackgroundCommand | StartDisplaySpriteCommand;
/******************************************
 * FONT
 ******************************************/
declare class Font {
  names: FontNames;
  unitsPerEm: number;
  ascender: number;
  descender: number;
  createdTimestamp: number;
  tables: {
    [tableName: string]: Table;
  };
  supported: boolean;
  glyphs: GlyphSet;
  encoding: Encoding;
  substitution: Substitution;
  readonly defaultRenderOptions: RenderOptions;
  constructor(options: FontConstructorOptions);
  charToGlyph(c: string): Glyph;
  charToGlyphIndex(s: string): number;
  download(fileName?: string): void;
  draw(ctx: CanvasRenderingContext2D, text: string, x?: number, y?: number, fontSize?: number, options?: RenderOptions): void;
  drawMetrics(ctx: CanvasRenderingContext2D, text: string, x?: number, y?: number, fontSize?: number, options?: RenderOptions): void;
  drawPoints(ctx: CanvasRenderingContext2D, text: string, x?: number, y?: number, fontSize?: number, options?: RenderOptions): void;
  forEachGlyph(text: string, x: number | undefined, y: number | undefined, fontSize: number | undefined, options: RenderOptions | undefined, callback: (glyph: Glyph, x: number, y: number, fontSize: number, options?: RenderOptions) => void): number;
  getAdvanceWidth(text: string, fontSize?: number, options?: RenderOptions): number;
  getEnglishName(name: string): string;
  getKerningValue(leftGlyph: Glyph | number, rightGlyph: Glyph | number): number;
  getPath(text: string, x: number, y: number, fontSize: number, options?: RenderOptions): Path;
  getPaths(text: string, x: number, y: number, fontSize: number, options?: RenderOptions): Path[];
  glyphIndexToName(gid: number): string;
  glyphNames: GlyphNames;
  hasChar(c: string): boolean;
  kerningPairs: KerningPairs;
  nameToGlyph(name: string): Glyph;
  nameToGlyphIndex(name: string): number;
  numberOfHMetrics: number;
  numGlyphs: number;
  outlinesFormat: string;
  stringToGlyphs(s: string): Glyph[];
  toArrayBuffer(): ArrayBuffer;
  toBuffer(): ArrayBuffer;
  toTables(): Table;
  validate(): void;
}
type FontConstructorOptions = FontConstructorOptionsBase & Partial<FontOptions> & {
  glyphs: Glyph[];
};
interface FontOptions {
  empty?: boolean | undefined;
  familyName: string;
  styleName: string;
  fullName?: string | undefined;
  postScriptName?: string | undefined;
  designer?: string | undefined;
  designerURL?: string | undefined;
  manufacturer?: string | undefined;
  manufacturerURL?: string | undefined;
  license?: string | undefined;
  licenseURL?: string | undefined;
  version?: string | undefined;
  description?: string | undefined;
  copyright?: string | undefined;
  trademark?: string | undefined;
  unitsPerEm: number;
  ascender: number;
  descender: number;
  createdTimestamp: number;
  weightClass?: string | undefined;
  widthClass?: string | undefined;
  fsSelection?: string | undefined;
}
interface FontConstructorOptionsBase {
  familyName: string;
  styleName: string;
  unitsPerEm: number;
  ascender: number;
  descender: number;
}
interface FontNames {
  copyright: LocalizedName;
  description: LocalizedName;
  designer: LocalizedName;
  designerURL: LocalizedName;
  fontFamily: LocalizedName;
  fontSubfamily: LocalizedName;
  fullName: LocalizedName;
  license: LocalizedName;
  licenseURL: LocalizedName;
  manufacturer: LocalizedName;
  manufacturerURL: LocalizedName;
  postScriptName: LocalizedName;
  trademark: LocalizedName;
  version: LocalizedName;
}
interface Table {
  [propName: string]: any;
  encode(): number[];
  fields: Field[];
  sizeOf(): number;
  tables: Table[];
  tableName: string;
}
interface KerningPairs {
  [pair: string]: number;
}
interface LocalizedName {
  [lang: string]: string;
}
interface Field {
  name: string;
  type: string;
  value: any;
}
/******************************************
 * GLYPH
 ******************************************/
declare class Glyph {
  index: number;
  name: string | null;
  unicode?: number | undefined;
  unicodes: number[];
  xMin?: number | undefined;
  xMax?: number | undefined;
  yMin?: number | undefined;
  yMax?: number | undefined;
  advanceWidth?: number | undefined;
  leftSideBearing?: number | undefined;
  path: Path;
  private bindConstructorValues(options: GlyphOptions): void;
  constructor(options: GlyphOptions);
  addUnicode(unicode: number): void;
  getBoundingBox(): BoundingBox;
  getPath(x?: number, y?: number, fontSize?: number, options?: RenderOptions, font?: Font): Path;
  getContours(): Contour;
  getMetrics(): Metrics;
  draw(ctx: CanvasRenderingContext2D, x?: number, y?: number, fontSize?: number, options?: RenderOptions): void;
  drawPoints(ctx: CanvasRenderingContext2D, x?: number, y?: number, fontSize?: number, options?: RenderOptions): void;
  drawMetrics(ctx: CanvasRenderingContext2D, x?: number, y?: number, fontSize?: number, options?: RenderOptions): void;
}
interface GlyphOptions {
  index?: number | undefined;
  name?: string | undefined;
  unicode?: number | undefined;
  unicodes?: number[] | undefined;
  xMin?: number | undefined;
  yMin?: number | undefined;
  xMax?: number | undefined;
  yMax?: number | undefined;
  advanceWidth?: number | undefined;
  leftSideBearing?: number | undefined;
  path?: Path | (() => Path) | undefined;
}
declare class GlyphNames {
  private names;
  constructor(post: Post);
  glyphIndexToName(gid: number): string;
  nameToGlyphIndex(name: string): number;
}
declare class GlyphSet {
  private font;
  private glyphs;
  constructor(font: Font, glyphs: Glyph[] | Array<() => Glyph>);
  get(index: number): Glyph;
  length: number;
  push(index: number, loader: () => Glyph): void;
}
interface Post {
  glyphNameIndex?: number[] | undefined;
  isFixedPitch: number;
  italicAngle: number;
  maxMemType1: number;
  minMemType1: number;
  maxMemType42: number;
  minMemType42: number;
  names?: string[] | undefined;
  numberOfGlyphs?: number | undefined;
  offset?: number[] | undefined;
  underlinePosition: number;
  underlineThickness: number;
  version: number;
}
interface RenderOptions {
  script?: string | undefined;
  language?: string | undefined;
  kerning?: boolean | undefined;
  xScale?: number | undefined;
  yScale?: number | undefined;
  letterSpacing?: number | undefined;
  tracking?: number | undefined;
  features?: {
    [key: string]: boolean;
  } | undefined;
}
interface Metrics {
  leftSideBearing: number;
  rightSideBearing?: number | undefined;
  xMax: number;
  xMin: number;
  yMax: number;
  yMin: number;
}
interface Contour extends Array<Point> {}
interface Point {
  lastPointOfContour?: boolean | undefined;
}
/******************************************
 * PATH
 ******************************************/
declare class Path {
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
  constructor();
  bezierCurveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void;
  close: () => void;
  closePath(): void;
  commands: PathCommand[];
  curveTo: (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => void;
  draw(ctx: CanvasRenderingContext2D): void;
  extend(pathOrCommands: Path | PathCommand[] | BoundingBox): void;
  getBoundingBox(): BoundingBox;
  lineTo(x: number, y: number): void;
  moveTo(x: number, y: number): void;
  quadraticCurveTo(x1: number, y1: number, x: number, y: number): void;
  quadTo: (x1: number, y1: number, x: number, y: number) => void;
  toDOMElement(decimalPlaces: number): SVGPathElement;
  toPathData(decimalPlaces: number): string;
  toSVG(decimalPlaces: number): string;
  unitsPerEm: number;
}
type PathCommand = {
  type: 'M';
  x: number;
  y: number;
} | {
  type: 'L';
  x: number;
  y: number;
} | {
  type: 'C';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x: number;
  y: number;
} | {
  type: 'Q';
  x1: number;
  y1: number;
  x: number;
  y: number;
} | {
  type: 'Z';
};
/******************************************
 * UTIL CLASSES
 ******************************************/
declare class BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  isEmpty(): boolean;
  addPoint(x: number, y: number): void;
  addX(x: number): void;
  addY(y: number): void;
  addBezier(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x: number, y: number): void;
  addQuad(x0: number, y0: number, x1: number, y1: number, x: number, y: number): void;
}
interface Encoding {
  charset: string;
  charToGlyphIndex(c: string): number;
  font: Font;
}
type Substitution = (font: Font) => any;
/** offset in unscaled sprite pixels: `along` the sprites direction, `across` toward the next line */
type DisplaySpriteOffset = {
  along?: number;
  across?: number;
};
/**
 * moves the cursor for the rest of the line (e.g. kerning, or a baseline shift with `across`).
 * A number is an `along` offset: negative pulls the next sprites closer
 */
type DisplaySpriteShiftOp = {
  shift: number | DisplaySpriteOffset;
};
/**
 * draws the next sprite centered over the previous sprite without advancing (like a combining sprite),
 * optionally offset - e.g. to place a diacritic by hand
 */
type DisplaySpriteAttachOp = {
  attach: true | DisplaySpriteOffset;
};
/** a positioning op inside a sprite line (sent as the reserved sprite index 255) */
type DisplaySpriteOp = DisplaySpriteShiftOp | DisplaySpriteAttachOp;
/** a sprite name, or a positioning op */
type DisplaySpriteLineEntry = string | DisplaySpriteOp;
type DisplaySpriteSubLine = {
  spriteSheetName: string;
  /** sprite names, optionally mixed with positioning ops ({shift} / {attach}) */
  spriteNames: DisplaySpriteLineEntry[];
};
type DisplaySpriteLine = DisplaySpriteSubLine[];
type DisplaySpriteLines = DisplaySpriteLine[];
type DisplaySpriteSerializedSubLine = {
  spriteSheetIndex: number;
  /** sprite indices, optionally mixed with positioning ops */
  spriteIndices: (number | DisplaySpriteOp)[];
};
type DisplaySpriteSerializedLine = DisplaySpriteSerializedSubLine[];
type DisplaySpriteSerializedLines = DisplaySpriteSerializedLine[];
type DisplaySprite = {
  name: string;
  width: number;
  height: number;
  /**
   * drawn centered over the previous sprite in a sprite line, without advancing
   * (e.g. a diacritic) - so "é" can be "e" + a combining "´"
   */
  combining?: boolean;
  /** (combining sprites from fontToSpriteSheet) sits above its base, so it's raised over tall bases and other marks */
  markAbove?: boolean;
  /** (letters from fontToSpriteSheet) taller than the x-height (capitals, ascenders): marks above it are raised */
  tall?: boolean;
  /**
   * px of the sprite's left edge past where its advance starts, eg the entry stroke of a cursive letter, or a "j"'s
   * tail (from fontToSpriteSheet). Sprites going left or right advance by width - overhangLeft - overhangRight, so
   * the overhang overlaps the previous sprite like canvas text does. Up to 255
   */
  overhangLeft?: number;
  /** px of the sprite's right edge past where its advance ends (eg a cursive letter's exit stroke). Up to 255 */
  overhangRight?: number;
  commands: DisplayContextCommand[];
};
type DisplaySpriteSheetPalette = {
  name: string;
  numberOfColors: number;
  colors: string[];
  opacities?: number[];
};
/** set on sprite sheets made from fonts (fontToSpriteSheet) */
type DisplaySpriteSheetMetrics = {
  /** px above the baseline */
  ascent: number;
  /** px below the baseline (positive) */
  descent: number;
  /**
   * the sprites' height: lines stacked this far apart touch without overlapping.
   * Use it for setSpritesLineHeight, times a factor for looser lines (like a unitless CSS line-height)
   */
  lineHeight: number;
  /**
   * px a combining mark above is raised over a tall base (or over another mark above): the font's
   * cap height - x-height. Set when the sheet has combining marks above
   */
  markRaise?: number;
};
/** px to add between two sprites (usually negative, eg "A" then "V"): kerning[leftName][rightName] */
type DisplaySpriteSheetKerning = Record<string, Record<string, number>>;
type DisplaySpriteSheet = {
  name: string;
  metrics?: DisplaySpriteSheetMetrics;
  /** set by fontToSpriteSheet with `kerning: true`: drawing text with the sheet then applies it */
  kerning?: DisplaySpriteSheetKerning;
  palettes?: DisplaySpriteSheetPalette[];
  sprites: DisplaySprite[];
};
type FontToSpriteSheetOptions = {
  /** px, like the size in ctx.font = "24px Roboto" (required when passing options as the 2nd argument) */
  fontSize?: number;
  /** the sprite sheet's name (default: the font's full name) */
  name?: string;
  /** only these characters (eg the text you're about to draw), instead of the whole characterSet */
  characters?: string;
  /**
   * "ascii" (default): printable ASCII (letters, digits, punctuation, space).
   * "all": every character in the font; narrow it with `characters` or `script`
   */
  characterSet?: "ascii" | "all";
  /** only characters of this Unicode script, eg "Latin", "Han", "Arabic" */
  script?: string;
  /** with characterSet "all": also include glyphs not mapped to any character (named by their glyph name) */
  includeUnmapped?: boolean;
  /** "vector" (default): outlines, scale cleanly. "bitmap": pixels, can be smaller for small, complex glyphs */
  render?: "vector" | "bitmap";
  /**
   * How each glyph sits in its sprite:
   * "font" (default): placed like ctx.fillText places it, at its left side bearing within its advance width, so text
   * spaces like the font intends.
   * "centered": centered in a box as wide as its advance width (the original behavior). A glyph that sticks out of its advance (eg "j" to the left, an italic "f" to the right)
   * widens its sprite by that much, since sprites can't overlap.
   */
  spacing?: "centered" | "font";
  /**
   * Every sprite as wide as the widest included glyph, with each glyph centered in it, so text doesn't shift as
   * characters change (clocks, counters, scores). Include only the characters you need (eg characters: "0123456789:")
   * to keep them from being as wide as "W".
   */
  monospace?: boolean;
  /**
   * How accented characters (é, ệ, Ñ...) are included:
   * "decomposed" (default): as their base letter plus separate accent sprites (combining marks) that the display
   * draws over the letter, like Unicode's NFD form. Far fewer sprites (e.g. Vietnamese needs ~25 instead of ~135),
   * and each accent adds 1 byte when drawing. Falls back to "precomposed" for characters whose parts the font
   * doesn't have, and for marks that attach to a side of the letter (the horn in ơ/ư, the ogonek in ą).
   * "precomposed": one sprite per accented character, like Unicode's NFC form (the original behavior)
   */
  diacritics?: "decomposed" | "precomposed";
  /**
   * Store the font's kerning (eg "AV", "To" pulled closer) in the sheet, so drawing text with it nudges those pairs,
   * like canvas text does. Each nudge costs 2 bytes when drawing (typically 5-10% of character pairs in Latin
   * text). Default false. Ignored with monospace. Only pairs the font's `kern` table or simple GPOS kerning cover
   * (opentype.js doesn't read every font's kerning)
   */
  kerning?: boolean;
  /**
   * Letters that connect to their neighbors (Arabic, Persian, Urdu...) get a sprite for each joined form they need
   * (initial, medial, final), and drawn text picks the right one, so words are connected like canvas text.
   * Default true. false: just the separate (isolated) letters - a smaller sheet, with unconnected text.
   * In the text, a zero-width non-joiner (U+200C) keeps two letters apart, a zero-width joiner (U+200D) connects them
   */
  joining?: boolean;
  /** like ctx.fillText / ctx.strokeText (default "fill"). Single-line fonts (SVG fonts) are always lines */
  style?: "fill" | "stroke";
  /**
   * outline width for style "stroke", like ctx.lineWidth (default 1). For single-line fonts (SVG fonts), the lines'
   * width (default fontSize / 16, at least 1: about a regular weight) - their widest with taper or nibAngle. Lines
   * thinner than 3px (without taper or nibAngle) get flat ends and no round joints, which look the same at that width
   * and draw about twice as fast
   */
  lineWidth?: number;
  /**
   * single-line fonts (SVG fonts): 0 to 1, how much thinner each stroke gets toward its ends, like a brush pen
   * (1: to a point). Default 0. Adds about 1 byte per point to the sheet (not to drawing text with it).
   * render "vector" only
   */
  taper?: number;
  /**
   * single-line fonts (SVG fonts): a broad-nib (calligraphy) pen held at this angle, in degrees counterclockwise
   * from horizontal (eg 30): strokes across the nib are lineWidth wide, strokes along it a quarter of that.
   * Default: none (a round pen). Adds about 1 byte per point to the sheet (not to drawing text with it).
   * render "vector" only
   */
  nibAngle?: number;
  /**
   * How tall the sprites are (all sprites in a sheet share a height and baseline):
   * "font" (default): the font's own ascent and descent (the largest of its listed fonts), like canvas
   * fontBoundingBoxAscent/Descent, so every sheet made from the same fonts and size lines up, whatever characters
   * it has (eg a sheet per piece of text, or English and Vietnamese sheets).
   * "glyphs": just tall enough for the included glyphs, so it depends on which characters you include
   * (the original behavior: tighter for eg digits only).
   */
  verticalMetrics?: "glyphs" | "font";
  /** px above the baseline to make room for (overrides verticalMetrics) */
  ascent?: number;
  /** px below the baseline to make room for, positive (overrides verticalMetrics) */
  descent?: number;
  /** @deprecated use `verticalMetrics: "font"` to line sheets up, or `ascent`/`descent` */
  maxSpriteHeight?: number;
  /** @deprecated use `verticalMetrics: "font"` to line sheets up, or `ascent`/`descent` */
  overrideMaxSpriteHeight?: boolean;
  /** @deprecated use `characters` */
  string?: string;
  /** @deprecated use `characterSet: "ascii"` (englishOnly: true) or `"all"` (false) */
  englishOnly?: boolean;
  /** @deprecated use `includeUnmapped` (the opposite) */
  unicodeOnly?: boolean;
  /** @deprecated use `render: "vector"` (true) or `"bitmap"` (false) */
  usePath?: boolean;
  /** @deprecated use `style: "stroke"` */
  stroke?: boolean;
  /** @deprecated use `lineWidth` */
  strokeWidth?: number;
  /** @deprecated use `descent` (= -minSpriteY) */
  minSpriteY?: number;
  /** @deprecated use `ascent` (= maxSpriteY) */
  maxSpriteY?: number;
};
/** what parseFont takes: the font file's bytes, a File or Blob, a fetch Response, or a URL to fetch it from */
type FontSource = ArrayBuffer | ArrayBufferView | Blob | Response | string | URL;
/**
 * Reads a font (TTF, OTF, WOFF or WOFF2) for fontToSpriteSheet. Also single-line (stroke) fonts as SVG fonts, like the
 * Hershey and EMS fonts or Relief SingleLine: their glyphs become lines instead of filled shapes (see lineWidth,
 * taper and nibAngle in fontToSpriteSheet)
 * @example await parseFont("fonts/Roboto.ttf") // a URL (fetched)
 * @example await parseFont("fonts/HersheyScript1.svg") // a single-line SVG font
 * @example await parseFont(fileInput.files[0]) // a File or Blob
 * @example await parseFont(arrayBuffer) // the file's bytes (eg fs.readFileSync(path) in Node)
 */
export declare function parseFont(source: FontSource): Promise<Font>;
export declare function getFontUnicodeRange(font: Font): Range | undefined;
export declare const englishRegex: RegExp;
type FontMetrics = {
  /** px above the baseline */
  ascent: number;
  /** px below the baseline (positive) */
  descent: number;
  maxSpriteHeight: number;
  /** @deprecated use `ascent` */
  maxSpriteY: number;
  /** @deprecated use `descent` (= -minSpriteY) */
  minSpriteY: number;
};
export declare function getFontMetrics(font: Font | Font[], options: FontToSpriteSheetOptions & {
  fontSize: number;
}): FontMetrics;
export declare function getFontMetrics(font: Font | Font[], fontSize: number, options?: FontToSpriteSheetOptions): FontMetrics;
/**
 * Turns a font (or a list of fonts, used like CSS font-family fallbacks) into a sprite sheet, one sprite per character.
 * @example fontToSpriteSheet(font, { fontSize: 32, name: "english" })
 * @example fontToSpriteSheet([latinFont, chineseFont], { fontSize: 24, characterSet: "all", characters: "Hello 你好" })
 */
export declare function fontToSpriteSheet(font: Font | Font[], options: FontToSpriteSheetOptions & {
  fontSize: number;
}): Promise<DisplaySpriteSheet>;
/** the original signature: same as fontToSpriteSheet(font, { fontSize, name, ...options }) */
export declare function fontToSpriteSheet(font: Font | Font[], fontSize: number, spriteSheetName?: string, options?: FontToSpriteSheetOptions): Promise<DisplaySpriteSheet>;
export declare function textToSprites(string: string, spriteSheet: DisplaySpriteSheet, requireAll?: boolean): DisplaySprite[];
export declare function textToSpriteLines(string: string, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, requireAll?: boolean, maxLineBreadth?: number, separators?: string[],
/** called for each character no sprite (or base + marks, or joined form) draws */
onMissingCharacter?: (character: string) => void): DisplaySpriteLines;
/** the part of the string a sprite line entry came from: string.slice(start, end), like a selection */
type DisplaySpriteRange = {
  start: number;
  end: number;
};
/** ranges[line][subLine][entry]: the same shape as the sprite lines, each entry's range in the string */
type DisplaySpriteLinesRanges = DisplaySpriteRange[][][];
/**
 * textToSpriteLines, and where each sprite line entry came from in the string (by index, like string.slice), eg to
 * highlight part of the text. An accent drawn as its own sprite, a joined form or a kerning op gets the range of the
 * character it belongs to (so a range covers whole characters: "é" as e + ´ is one character)
 */
export declare function textToSpriteLinesWithRanges(string: string, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, requireAll?: boolean, maxLineBreadth?: number, separators?: string[],
/** called for each character no sprite (or base + marks, or joined form) draws */
onMissingCharacter?: (character: string) => void): {
  spriteLines: DisplaySpriteLines;
  ranges: DisplaySpriteLinesRanges;
};
/**
 * The characters in `text` these sprite sheets can't draw (each once, in order), eg to make a small sheet with
 * just those, next to a sheet with a whole alphabet. Accented letters count as covered when their letter and accents
 * are (diacritics "decomposed"), and invisible characters (zero-width joiners...) are never missing
 * @example
 * const missing = getMissingSpriteCharacters("Hello 你好", { english: englishSheet }); // "你好"
 */
export declare function getMissingSpriteCharacters(text: string, spriteSheets: Record<string, DisplaySpriteSheet> | DisplaySpriteSheet[]): string;
export declare function getFontMaxHeight(font: Font, fontSize: number): number;
export declare function getMaxSpriteSheetSize(spriteSheet: DisplaySpriteSheet): DisplaySize;
/** a sprite, or a positioning op */
type DisplayExpandedSpriteLineEntry = DisplaySprite | DisplaySpriteOp;
/** a rectangle a range of the text covers on one line, in the text block's own coordinates */
type DisplaySpriteRangeRect = {
  /** which line (of the sprite lines, so wrapped lines count) */
  line: number;
  /** its top-left corner, from the text block's center (unscaled sprite pixels, like a sprite's commands) */
  x: number;
  y: number;
  width: number;
  height: number;
};
/**
 * The rectangles a range of the string covers, one per line it's on: from its first character's start to its last
 * character's end along the line, and the line's height across it. In the text block's own coordinates: from its
 * center, unscaled (as drawn inside a sprite the size of the block), laid out like drawSprites (alignment, direction,
 * spacing, kerning). Ranges are by string index, from textToSpriteLinesWithRanges
 * @example
 * const { spriteLines, ranges } = textToSpriteLinesWithRanges(text, sheets, state);
 * const { rects, localSize } = getSpriteLinesRangeRects(spriteLines, ranges, sheets, state, { start: 4, end: 9 });
 */
export declare function getSpriteLinesRangeRects(spriteLines: DisplaySpriteLines, ranges: DisplaySpriteLinesRanges, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, range: DisplaySpriteRange): {
  rects: DisplaySpriteRangeRect[];
  localSize: {
    width: number;
    height: number;
  };
};
/** a run of a line's sprites drawn the same way (eg the highlighted part), and the rectangle it covers */
type DisplaySpriteLineRun<Key> = {
  key: Key;
  /** the run as a one-line sprite lines (kerning before its first sprite left out: its position has it) */
  spriteLine: DisplaySpriteLine;
  rect: DisplaySpriteRangeRect;
  /** the line it's on */
  line: number;
  /** where its first sprite starts along the line, from the line's start (before line alignment) */
  along: number;
  /** the line's across offset (from shift ops) at its first sprite */
  across: number;
};
/**
 * Splits each line into runs of consecutive sprites with the same key (getKey gets each entry's range), in the text
 * block's own coordinates, eg to draw the highlighted part of a line differently. Ops go with the sprite they move
 */
export declare function getSpriteLinesRuns<Key>(spriteLines: DisplaySpriteLines, ranges: DisplaySpriteLinesRanges, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, getKey: (range: DisplaySpriteRange | undefined) => Key): {
  runs: DisplaySpriteLineRun<Key>[];
  localSize: {
    width: number;
    height: number;
  };
  areSpritesDirectionsOrthogonal: boolean;
  lineBreadths: number[];
};
type DisplaySpriteLinesMetrics = {
  localSize: DisplaySize;
  size: DisplaySize;
  lineBreadths: number[];
  expandedSpritesLines: DisplayExpandedSpriteLineEntry[][];
  numberOfLines: number;
};
/** @deprecated renamed textToSprites */
export declare const stringToSprites: typeof textToSprites;
/** @deprecated renamed textToSpriteLines */
export declare const stringToSpriteLines: typeof textToSpriteLines;
/** @deprecated renamed textToSpriteLinesWithRanges */
export declare const stringToSpriteLinesWithRanges: typeof textToSpriteLinesWithRanges;
interface DisplayCanvasEventMessages {
  contextState: {
    contextState: DisplayContextState;
    differences: DisplayContextStateKey[];
  };
  numberOfColors: {
    numberOfColors: number;
  };
  brightness: {
    brightness: number;
  };
  color: {
    colorIndex: number;
    color: DisplayColorRGB;
    colorHex: string;
  };
  colorOpacity: {
    opacity: number;
    colorIndex: number;
  };
  resize: {
    width: number;
    height: number;
  };
  update: {};
  ready: {
    /**
     * ms from show()/clear() to this frame being ready: the device's own latency when one is connected
     * (from its displayReady), otherwise the simulated latency
     */
    drawTime: number;
    /** ms since the previous ready (eg 1000 / frameInterval = frames per second) */
    frameInterval: number;
    /** true when no device is connected and the latency was simulated */
    isSimulated: boolean;
  };
  device: {
    device?: Device;
  };
  deviceIsConnected: {
    device: Device;
    isConnected: boolean;
  };
  deviceConnected: {
    device: Device;
  };
  deviceNotConnected: {
    device: Device;
  };
  deviceSpriteSheetUploadStart: {
    device: Device;
    spriteSheet: DisplaySpriteSheet;
    spriteSheetName: string;
  };
  deviceSpriteSheetUploadProgress: {
    device: Device;
    spriteSheet: DisplaySpriteSheet;
    spriteSheetName: string;
    progress: number;
  };
  deviceSpriteSheetUploadComplete: {
    device: Device;
    spriteSheet: DisplaySpriteSheet;
    spriteSheetName: string;
    success: boolean;
  };
  deviceUpdated: {
    device: Device;
  };
  draw: {};
}
/** Latency of show()/clear() when no device is connected (see DisplayCanvas.simulatedLatency) */
type DisplaySimulatedLatency = {
  /** per frame, whatever is drawn: sending the commands, the device parsing them, the "ready" reply */
  baseMs?: number;
  /**
   * per unit of draw weight at processorSpeed 1: 1 ≈ a 32x32 filled rectangle. More shapes, bigger ones, outlines,
   * rotation, bitmaps and long lines weigh more (see DisplayDrawWeight.ts)
   */
  perDrawMs?: number;
  /** divides perDrawMs: 2 = twice as fast a processor, 0.5 = half as fast */
  processorSpeed?: number;
  /** random extra delay, 0 to jitterMs (radio timing, retries) */
  jitterMs?: number;
  /** display refresh rate in Hz: the frame is only ready on the next refresh. 0 = don't wait for a refresh */
  refreshRate?: number;
};
/**
 * Starting points, not measurements: tune them against a real device (time from show() to the "ready" event). The
 * display-calibration example times each kind of draw command on connected glasses and fits a preset.
 * @demo display-calibration
 */
declare const DisplaySimulatedLatencyPresets: {
  /** ready immediately */
  readonly none: {
    readonly baseMs: 0;
    readonly perDrawMs: 0;
    readonly processorSpeed: 1;
    readonly jitterMs: 0;
    readonly refreshRate: 0;
  };
  /** the previous fixed 50 ms */
  readonly legacy: {
    readonly baseMs: 50;
    readonly perDrawMs: 0;
    readonly processorSpeed: 1;
    readonly jitterMs: 0;
    readonly refreshRate: 0;
  };
  /** fast processor and link, eg ESP32-S3 over WiFi */
  readonly fast: {
    readonly baseMs: 8;
    readonly perDrawMs: 0.2;
    readonly processorSpeed: 1;
    readonly jitterMs: 2;
    readonly refreshRate: 60;
  };
  /**
   * nRF52 + FPGA over Bluetooth, like Frame: measured on Frame with the display-calibration example (405 frames:
   * ~45 ms for an empty frame, or a refresh later, ~62 ms)
   */
  readonly frame: {
    readonly baseMs: 39;
    readonly perDrawMs: 0.52;
    readonly processorSpeed: 1;
    readonly jitterMs: 8;
    readonly refreshRate: 60;
  };
  /** slow processor and link */
  readonly slow: {
    readonly baseMs: 60;
    readonly perDrawMs: 4;
    readonly processorSpeed: 1;
    readonly jitterMs: 15;
    readonly refreshRate: 30;
  };
};
type DisplaySimulatedLatencyPreset = keyof typeof DisplaySimulatedLatencyPresets;
declare class DisplayCanvas implements DisplayManagerInterface {
  #private;
  private static OnDisplayCanvas;
  constructor();
  get addEventListener(): <T extends "device" | "deviceConnected" | "deviceNotConnected" | "deviceIsConnected" | "*" | "ready" | "brightness" | "numberOfColors" | "color" | "contextState" | "colorOpacity" | "resize" | "update" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T, listener: (event: ListenerEvent<DisplayCanvas, "device" | "deviceConnected" | "deviceNotConnected" | "deviceIsConnected" | "ready" | "brightness" | "numberOfColors" | "color" | "contextState" | "colorOpacity" | "resize" | "update" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw", DisplayCanvasEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "device" | "deviceConnected" | "deviceNotConnected" | "deviceIsConnected" | "*" | "ready" | "brightness" | "numberOfColors" | "color" | "contextState" | "colorOpacity" | "resize" | "update" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T, listener: (event: ListenerEvent<DisplayCanvas, "device" | "deviceConnected" | "deviceNotConnected" | "deviceIsConnected" | "ready" | "brightness" | "numberOfColors" | "color" | "contextState" | "colorOpacity" | "resize" | "update" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw", DisplayCanvasEventMessages, T>) => void) => void;
  get waitForEvent(): <T extends "device" | "deviceConnected" | "deviceNotConnected" | "deviceIsConnected" | "ready" | "brightness" | "numberOfColors" | "color" | "contextState" | "colorOpacity" | "resize" | "update" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<DisplayCanvas, "device" | "deviceConnected" | "deviceNotConnected" | "deviceIsConnected" | "ready" | "brightness" | "numberOfColors" | "color" | "contextState" | "colorOpacity" | "resize" | "update" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw", DisplayCanvasEventMessages, T>>;
  get removeEventListeners(): <T extends "device" | "deviceConnected" | "deviceNotConnected" | "deviceIsConnected" | "*" | "ready" | "brightness" | "numberOfColors" | "color" | "contextState" | "colorOpacity" | "resize" | "update" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T) => void;
  removeAllEventListeners(): void;
  get canvas(): HTMLCanvasElement | undefined;
  set canvas(newCanvas: HTMLCanvasElement | undefined);
  get context(): CanvasRenderingContext2D;
  setContextState(newState: PartialDisplayContextState, sendImmediately?: boolean): Promise<void>;
  get width(): number;
  get height(): number;
  get aspectRatio(): number;
  /**
   * The connected device trims and merges the commands queued for it before sending them (default true): what's drawn
   * is the same, with fewer bytes to send. Turn it off to send every command exactly as it was called (eg to compare
   * them with what's sent). See trimContextCommands
   */
  get trimsContextCommands(): boolean;
  set trimsContextCommands(trimsContextCommands: boolean);
  /**
   * Whether the preview shows the display's pixels: each pixel is lit by what's at its center (not blended with what
   * its edges cover), in its nearest palette color - the only colors the display shows. Off: the canvas's own smoothed
   * drawing (faster)
   */
  snapToPalette: boolean;
  get applyTransparency(): boolean;
  set applyTransparency(newValue: boolean);
  get device(): Device | undefined;
  get deviceDisplayManager(): DisplayManager | undefined;
  get isDeviceClientConnectionType(): boolean | undefined;
  get isSettingDevice(): boolean;
  set device(newDevice: Device | undefined);
  flushContextCommands(): Promise<void>;
  get numberOfColors(): number;
  set numberOfColors(newNumberOfColors: number);
  assertValidColorIndex(colorIndex: number): void;
  get colors(): string[];
  get opacities(): number[];
  get contextState(): DisplayContextState;
  serializeContextState(other?: PartialDisplayContextState): DisplayContextCommand[];
  show(sendImmediately?: boolean, waitUntilReady?: boolean): Promise<void>;
  /**
   * How long show()/clear() take to become ready when no device is connected, to mimic a real device.
   * A preset name ("none", "fast", "frame", "slow") or your own values; set processorSpeed to make the
   * per-draw cost faster (2 = twice as fast) or slower (0.5 = half as fast).
   */
  get simulatedLatency(): Required<DisplaySimulatedLatency>;
  set simulatedLatency(newSimulatedLatency: DisplaySimulatedLatencyPreset | DisplaySimulatedLatency);
  /** shortcut for simulatedLatency.processorSpeed */
  get processorSpeed(): number;
  set processorSpeed(newProcessorSpeed: number);
  /** @deprecated use simulatedLatency = { baseMs } */
  get interval(): number;
  /** @deprecated use simulatedLatency = { baseMs } */
  set interval(newInterval: number);
  /** the summed weight of the draws in the last frame shown (1 ≈ a 32x32 filled rectangle) */
  get lastFrameDrawWeight(): number;
  /** the latency of the last show()/clear() without a device, in ms */
  get lastSimulatedLatency(): number;
  get isReady(): boolean;
  /** ms from the last show()/clear() to it being ready (the device's latency, or the simulated one) */
  get lastDrawTime(): number;
  waitUntilReady(): Promise<void>;
  clear(sendImmediately?: boolean, waitUntilReady?: boolean): Promise<void>;
  setColor(colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean): Promise<void>;
  serializeColors(other?: string[]): DisplayContextCommand[];
  setColorOpacity(colorIndex: number, opacity: number, sendImmediately?: boolean): Promise<void>;
  setOpacity(opacity: number, sendImmediately?: boolean): Promise<void>;
  serializeOpacities(other?: number[]): DisplayContextCommand[];
  saveContext(sendImmediately?: boolean): Promise<void>;
  restoreContext(sendImmediately?: boolean): Promise<void>;
  clearContext(sendImmediately?: boolean): Promise<void>;
  selectBackgroundColor(backgroundColorIndex: number, sendImmediately?: boolean): Promise<void>;
  selectFillColor(fillColorIndex: number, sendImmediately?: boolean): Promise<void>;
  selectLineColor(lineColorIndex: number, sendImmediately?: boolean): Promise<void>;
  setIgnoreFill(ignoreFill: boolean, sendImmediately?: boolean): Promise<void>;
  setIgnoreLine(ignoreLine: boolean, sendImmediately?: boolean): Promise<void>;
  /**
   * Fill each shape's box with the background color (selectBackgroundColor) before drawing it. For text (drawSprites,
   * drawSpriteText) the box is the whole text block: as wide as its widest line, as tall as its lines, eg a highlight
   * or label behind it. Not inside a sprite (startSprite...endSprite): there, draw a rectangle behind the text instead.
   *
   * Text on a color: glyphs from fontToSpriteSheet draw their holes (the inside of "o", "d") in their color 0, which is
   * the display's background (slot 0) unless mapped. Outside a sprite, each draw also replaces the box it covers, so
   * text over a shape needs setFillBackground(true) with the shape's slot as its background color, and its color 0
   * mapped to that slot too (selectSpriteColor(0, slot)). Inside a sprite (startSprite...endSprite) shapes layer, so
   * just map color 0. Text directly over an image or gradient keeps flat-colored holes
   * @example setColor(2, "#2050c0"); selectBackgroundColor(2); setFillBackground(true); selectSpriteColor(0, 2)
   */
  setFillBackground(fillBackground: boolean, sendImmediately?: boolean): Promise<void>;
  setFillRule(fillRule: DisplayFillRule, sendImmediately?: boolean): Promise<void>;
  assertValidLineWidth(lineWidth: number): void;
  setLineWidth(lineWidth: number, sendImmediately?: boolean): Promise<void>;
  setAlignment(alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  resetAlignment(sendImmediately?: boolean): Promise<void>;
  setRotation(rotation: number, isRadians: boolean, sendImmediately?: boolean): Promise<void>;
  clearRotation(sendImmediately?: boolean): Promise<void>;
  setSegmentStartCap(segmentStartCap: DisplaySegmentCap, sendImmediately?: boolean): Promise<void>;
  setSegmentEndCap(segmentEndCap: DisplaySegmentCap, sendImmediately?: boolean): Promise<void>;
  setSegmentCap(segmentCap: DisplaySegmentCap, sendImmediately?: boolean): Promise<void>;
  setSegmentStartRadius(segmentStartRadius: number, sendImmediately?: boolean): Promise<void>;
  setSegmentEndRadius(segmentEndRadius: number, sendImmediately?: boolean): Promise<void>;
  setSegmentRadius(segmentRadius: number, sendImmediately?: boolean): Promise<void>;
  setCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean): Promise<void>;
  setCropTop(cropTop: number, sendImmediately?: boolean): Promise<void>;
  setCropRight(cropRight: number, sendImmediately?: boolean): Promise<void>;
  setCropBottom(cropBottom: number, sendImmediately?: boolean): Promise<void>;
  setCropLeft(cropLeft: number, sendImmediately?: boolean): Promise<void>;
  clearCrop(sendImmediately?: boolean): Promise<void>;
  setRotationCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropTop(rotationCropTop: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropRight(rotationCropRight: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropBottom(rotationCropBottom: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropLeft(rotationCropLeft: number, sendImmediately?: boolean): Promise<void>;
  clearRotationCrop(sendImmediately?: boolean): Promise<void>;
  get bitmapColorIndices(): number[];
  get bitmapColors(): string[];
  selectBitmapColor(bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean): Promise<void>;
  selectBitmapColors(bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean): Promise<void>;
  setBitmapColor(bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean): Promise<void>;
  setBitmapColorOpacity(bitmapColorIndex: number, opacity: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScaleDirection(direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScaleX(bitmapScaleX: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScaleY(bitmapScaleY: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScale(bitmapScale: number, sendImmediately?: boolean): Promise<void>;
  resetBitmapScale(sendImmediately?: boolean): Promise<void>;
  get spriteColorIndices(): number[];
  get spriteColors(): string[];
  get spriteBitmapColorIndices(): number[];
  get spriteBitmapColors(): string[];
  selectSpriteColor(spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean): Promise<void>;
  selectSpriteColors(spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean): Promise<void>;
  setSpriteColor(spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean): Promise<void>;
  setSpriteColorOpacity(spriteColorIndex: number, opacity: number, sendImmediately?: boolean): Promise<void>;
  resetSpriteColors(sendImmediately?: boolean): Promise<void>;
  setSpriteScaleDirection(direction: DisplayScaleDirection, spriteScale: number, sendImmediately?: boolean): Promise<void>;
  setSpriteScaleX(spriteScaleX: number, sendImmediately?: boolean): Promise<void>;
  setSpriteScaleY(spriteScaleY: number, sendImmediately?: boolean): Promise<void>;
  setSpriteScale(spriteScale: number, sendImmediately?: boolean): Promise<void>;
  resetSpriteScale(sendImmediately?: boolean): Promise<void>;
  /**
   * The distance between lines of sprites (px). 0 (the default): each drawSprites uses its sheets' own line height,
   * applied and put back for that draw (a few bytes per frame). Set it once to avoid that for text drawn every frame
   */
  setSpritesLineHeight(spritesLineHeight: number, sendImmediately?: boolean): Promise<void>;
  setSpritesDirectionGeneric(direction: DisplayDirection, isOrthogonal: boolean, sendImmediately?: boolean): Promise<void>;
  setSpritesDirection(spritesDirection: DisplayDirection, sendImmediately?: boolean): Promise<void>;
  setSpritesLineDirection(spritesLineDirection: DisplayDirection, sendImmediately?: boolean): Promise<void>;
  setSpritesSpacingGeneric(spacing: number, isOrthogonal: boolean, sendImmediately?: boolean): Promise<void>;
  setSpritesSpacing(spritesSpacing: number, sendImmediately?: boolean): Promise<void>;
  setSpritesLineSpacing(spritesSpacing: number, sendImmediately?: boolean): Promise<void>;
  setSpritesAlignmentGeneric(alignment: DisplayAlignment, isOrthogonal: boolean, sendImmediately?: boolean): Promise<void>;
  setSpritesAlignment(spritesAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setSpritesLineAlignment(spritesLineAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  clearRect(x: number, y: number, width: number, height: number, sendImmediately?: boolean): Promise<void>;
  drawRect(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean): Promise<void>;
  drawRoundRect(offsetX: number, offsetY: number, width: number, height: number, borderRadius: number, sendImmediately?: boolean): Promise<void>;
  drawCircle(offsetX: number, offsetY: number, radius: number, sendImmediately?: boolean): Promise<void>;
  drawEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, sendImmediately?: boolean): Promise<void>;
  drawRegularPolygon(offsetX: number, offsetY: number, radius: number, numberOfSides: number, sendImmediately?: boolean): Promise<void>;
  /** bytes a context command takes in a message (its type included), or undefined if it sends nothing */
  getContextCommandLength(command: DisplayContextCommand): number | undefined;
  /** the largest context command the connected device takes in one message (undefined with no device connected) */
  get maxContextCommandLength(): number | undefined;
  drawPolygon(points: Vector2[], sendImmediately?: boolean): Promise<void>;
  drawWireframe(wireframe: DisplayWireframe, sendImmediately?: boolean): Promise<void>;
  drawCurve(curveType: DisplayBezierCurveType, controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawCurves(curveType: DisplayBezierCurveType, controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawQuadraticBezierCurve(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawQuadraticBezierCurves(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawCubicBezierCurve(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawCubicBezierCurves(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  _drawPath(isClosed: boolean, curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  drawPath(curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  drawClosedPath(curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  drawSegment(startX: number, startY: number, endX: number, endY: number, sendImmediately?: boolean): Promise<void>;
  drawSegments(points: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawArc(offsetX: number, offsetY: number, radius: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean): Promise<void>;
  drawArcEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean): Promise<void>;
  assertValidNumberOfColors(numberOfColors: number): void;
  assertValidBitmap(bitmap: DisplayBitmap): void;
  drawBitmap(offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean): Promise<void>;
  get spriteSheets(): Record<string, DisplaySpriteSheet>;
  get spriteSheetIndices(): Record<string, number>;
  getSpriteSheetByIndex(index: number): DisplaySpriteSheet | undefined;
  uploadSpriteSheet(spriteSheet: DisplaySpriteSheet): Promise<void>;
  uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]): Promise<void>;
  assertLoadedSpriteSheet(spriteSheetName: string): void;
  assertSelectedSpriteSheet(spriteSheetName: string): void;
  assertAnySelectedSpriteSheet(): void;
  assertSprite(spriteName: string): void;
  getSprite(spriteName: string): DisplaySprite | undefined;
  getSpriteSheetPalette(paletteName: string): DisplaySpriteSheetPalette | undefined;
  getSelectedSpriteSheet(): DisplaySpriteSheet | undefined;
  getSelectedSpriteSheetIndex(): number;
  getSelectedSpriteSheetName(): string | undefined;
  selectSpriteSheet(spriteSheetName: string, sendImmediately?: boolean): Promise<void>;
  drawSprite(offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean): Promise<void>;
  drawSprites(offsetX: number, offsetY: number, spriteLines: DisplaySpriteLines, sendImmediately?: boolean): Promise<void>;
  drawSpriteFromSpriteSheet(offsetX: number, offsetY: number, spriteName: string, spriteSheet: DisplaySpriteSheet, paletteName?: string, sendImmediately?: boolean): Promise<void>;
  /**
   * Draws text with the uploaded sprite sheets, at (offsetX, offsetY) by the current alignment.
   * @example drawSpriteText(320, 200, "Hello", { colorIndex: 1, maxLineBreadth: 600 })
   * The 4th argument is an options object (DrawSpriteTextOptions), or the original requireAll (then maxLineBreadth
   * and separators).
   *
   * Line height: the sheets' own unless setSpritesLineHeight set one, and colorIndex: for this text only. Both are
   * applied and put back, a few bytes per frame. For text drawn every frame, set them once by hand
   * (setSpritesLineHeight, selectSpriteColor): they stay set, so later frames send nothing extra
   */
  drawSpriteText(offsetX: number, offsetY: number, string: string, requireAllOrOptions?: boolean | DrawSpriteTextOptions, maxLineBreadth?: number, separators?: string[], sendImmediately?: boolean): Promise<void>;
  textToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLines;
  textToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLinesMetrics;
  /** @deprecated renamed drawSpriteText */
  drawSpritesString(...args: Parameters<DisplayCanvas["drawSpriteText"]>): Promise<void>;
  /** @deprecated renamed textToSpriteLines */
  stringToSpriteLines(...args: Parameters<DisplayCanvas["textToSpriteLines"]>): DisplaySpriteLines;
  /** @deprecated renamed textToSpriteLinesMetrics */
  stringToSpriteLinesMetrics(...args: Parameters<DisplayCanvas["textToSpriteLinesMetrics"]>): DisplaySpriteLinesMetrics;
  get brightness(): number;
  setBrightness(newBrightness: number, sendImmediately?: boolean): Promise<void>;
  runContextCommand(command: DisplayContextCommand, sendImmediately?: boolean): Promise<void>;
  runContextCommands(commands: DisplayContextCommand[], sendImmediately?: boolean): Promise<void>;
  parseContextCommands(dataView: DataView, sendImmediately?: boolean): Promise<void>;
  get ignoreDevice(): boolean;
  previewSprite(offsetX: number, offsetY: number, sprite: DisplaySprite, spriteSheet: DisplaySpriteSheet): void;
  previewSpriteCommands(commands: DisplayContextCommand[]): void;
  assertSpriteSheetPalette(paletteName: string): void;
  selectSpriteSheetPalette(paletteName: string, offset?: number, indicesOnly?: boolean, sendImmediately?: boolean): Promise<void>;
  imageToBitmap(image: CanvasImageSource, width: number, height: number, numberOfColors?: number, options?: DisplayImageOptions): Promise<{
    blob: Blob;
    bitmap: DisplayBitmap;
  }>;
  quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, options?: DisplayImageOptions): Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  serializeSpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean): ArrayBuffer;
  parseSpriteSheet(dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean): DisplaySpriteSheet;
  startSprite(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean): Promise<void>;
  endSprite(sendImmediately?: boolean): Promise<void>;
  get isDrawing(): boolean;
  get isWaitingToDraw(): boolean;
  get drawCallback(): DisplayDrawCallback | undefined;
  setDrawCallback(drawCallback?: DisplayDrawCallback): void;
  draw(): Promise<void>;
}
export declare const DefaultNumberOfDisplayColors = 16;
declare const DisplayStatuses: readonly ["awake", "asleep"];
type DisplayStatus = (typeof DisplayStatuses)[number];
export declare const DisplayInformationTypes: readonly ["type", "width", "height", "pixelDepth", "brightnessRange"];
declare const DisplayTypes: readonly ["none", "generic", "monocularLeft", "monocularRight", "binocular"];
type DisplayType = (typeof DisplayTypes)[number];
export declare const DisplayPixelDepths: readonly ["1", "2", "4"];
type DisplayPixelDepth = (typeof DisplayPixelDepths)[number];
declare const DisplayMessageTypes: readonly ["isDisplayAvailable", "displayStatus", "getDisplayInformation", "displayCommand", "getDisplayConfiguration", "setDisplayConfiguration", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex"];
type DisplayMessageType = (typeof DisplayMessageTypes)[number];
type DisplaySize = {
  width: number;
  height: number;
};
type DisplayInformation = {
  type: DisplayType;
  width: number;
  height: number;
  pixelDepth: DisplayPixelDepth;
  /** the brightness it takes (left out on displays whose brightness can't be set, e.g. e-paper) */
  brightnessRange?: {
    min: number;
    max: number;
  };
};
export declare const DisplayConfigurationTypes: readonly ["brightness"];
type DisplayConfigurationType = (typeof DisplayConfigurationTypes)[number];
type DisplayConfiguration = {
  /** within displayInformation.brightnessRange (only on displays whose brightness can be set) */
  brightness?: number;
};
type DisplayBitmapColorPair = {
  bitmapColorIndex: number;
  colorIndex: number;
};
type DisplaySpriteColorPair = {
  spriteColorIndex: number;
  colorIndex: number;
};
type DisplayWireframeEdge = {
  startIndex: number;
  endIndex: number;
};
type DisplayWireframe = {
  /** (with a radius at each, or none: see DisplayPoint) */
  points: DisplayPoint[];
  edges: DisplayWireframeEdge[];
};
export declare const DisplayBezierCurveTypes: readonly ["segment", "quadratic", "cubic"];
type DisplayBezierCurveType = (typeof DisplayBezierCurveTypes)[number];
type DisplayBezierCurve = {
  type: DisplayBezierCurveType;
  /** (a radius only at the points the line passes through, not control handles: see DisplayPoint) */
  controlPoints: DisplayPoint[];
};
declare const DisplayEventTypes: readonly ["isDisplayAvailable", "displayStatus", "getDisplayInformation", "displayCommand", "getDisplayConfiguration", "setDisplayConfiguration", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "displayContextState", "displayColor", "displayColorOpacity", "displayOpacity", "displaySpriteSheetUploadStart", "displaySpriteSheetUploadProgress", "displaySpriteSheetUploadComplete", "displayDraw"];
type DisplayEventType = (typeof DisplayEventTypes)[number];
interface DisplayEventMessages {
  isDisplayAvailable: {
    isDisplayAvailable: boolean;
  };
  displayStatus: {
    displayStatus: DisplayStatus;
    previousDisplayStatus: DisplayStatus;
  };
  getDisplayInformation: {
    displayInformation: DisplayInformation;
  };
  getDisplayConfiguration: {
    displayConfiguration: DisplayConfiguration;
  };
  displayContextState: {
    displayContextState: DisplayContextState;
    differences: DisplayContextStateKey[];
  };
  displayColor: {
    colorIndex: number;
    color: DisplayColorRGB;
    colorHex: string;
  };
  displayColorOpacity: {
    opacity: number;
    colorIndex: number;
  };
  displayOpacity: {
    opacity: number;
  };
  displayReady: {
    /** ms from show()/clear() to the device reporting that the frame is on screen */
    drawTime: number;
    /** ms since the previous displayReady (eg 1000 / frameInterval = frames per second) */
    frameInterval: number;
  };
  getDisplaySpriteSheetName: {
    spriteSheetName: string;
  };
  displaySpriteSheetUploadStart: {
    spriteSheetName: string;
    spriteSheet: DisplaySpriteSheet;
  };
  displaySpriteSheetUploadProgress: {
    spriteSheetName: string;
    spriteSheet: DisplaySpriteSheet;
    progress: number;
  };
  displaySpriteSheetUploadComplete: {
    spriteSheetName: string;
    spriteSheet: DisplaySpriteSheet;
    /** false if the device couldn't load it (eg not enough memory) */
    success: boolean;
  };
  displayDraw: {};
  displayContextCommands: {
    displayContextCommands: DisplayContextCommand[];
  };
}
type DisplayEventDispatcher = EventDispatcher<Device, DisplayEventType, DisplayEventMessages>;
type SendDisplayMessagesCallback = SendMessagesCallback<DisplayMessageType>;
export declare const MinSpriteSheetNameLength = 1;
export declare const MaxSpriteSheetNameLength = 30;
type DisplayBitmap = {
  width: number;
  height: number;
  numberOfColors: number;
  pixels: number[];
};
interface BaseDisplaySpriteSheetFileConfiguration {
  fileType: "spriteSheet";
  spriteSheetIndex?: number;
  spriteSheet: DisplaySpriteSheet;
}
type DisplaySpriteSheetFileConfiguration = BaseFileConfiguration & BaseDisplaySpriteSheetFileConfiguration;
type ExtendedDisplaySpriteSheetFileConfiguration = BaseExtendedFileConfiguration & BaseDisplaySpriteSheetFileConfiguration;
declare class DisplayManager implements DisplayManagerInterface {
  #private;
  constructor(device: Device);
  get device(): Device;
  sendMessages: SendDisplayMessagesCallback;
  eventDispatcher: DisplayEventDispatcher;
  get waitForEvent(): <T extends "isDisplayAvailable" | "displayStatus" | "getDisplayInformation" | "getDisplayConfiguration" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displayReady" | "getDisplaySpriteSheetName" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "displayContextCommands" | "displayCommand" | "setDisplayConfiguration" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<Device, "isDisplayAvailable" | "displayStatus" | "getDisplayInformation" | "getDisplayConfiguration" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displayReady" | "getDisplaySpriteSheetName" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "displayContextCommands" | "displayCommand" | "setDisplayConfiguration" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex", DisplayEventMessages, T>>;
  get isAvailable(): boolean;
  get contextState(): DisplayContextState;
  get pendingContextState(): DisplayContextState;
  serializeContextState(other?: PartialDisplayContextState): DisplayContextCommand[];
  setContextState(newState: PartialDisplayContextState, sendImmediately?: boolean): Promise<void>;
  get displayStatus(): "asleep" | "awake";
  get isDisplayAwake(): boolean;
  wake(): Promise<void>;
  sleep(): Promise<void>;
  toggle(): Promise<void>;
  get numberOfColors(): number;
  get displayInformation(): DisplayInformation;
  get pixelDepth(): "1" | "2" | "4";
  get width(): number;
  get height(): number;
  get size(): {
    width: number;
    height: number;
  };
  get type(): "none" | "generic" | "monocularLeft" | "monocularRight" | "binocular";
  /** the display's settings (brightness, on displays whose brightness can be set) */
  get displayConfiguration(): DisplayConfiguration;
  get brightness(): number;
  /**
   * Changes some of the display's settings, and resolves with its configuration once the device has applied them.
   * brightness is rounded and kept within displayInformation.brightnessRange; throws for a setting the display doesn't
   * have (e.g. brightness on e-paper)
   */
  setDisplayConfiguration(newDisplayConfiguration: DisplayConfiguration, sendImmediately?: boolean): Promise<DisplayConfiguration>;
  /** whether its brightness can be set (it's in displayConfiguration) - e-paper displays have none */
  get hasBrightness(): boolean;
  /** sets displayConfiguration.brightness (on a display without brightness, e.g. e-paper, this does nothing) */
  setBrightness(newDisplayBrightness: number, sendImmediately?: boolean): Promise<void>;
  getMaxCommandDataLength(single?: boolean): number;
  /**
   * throws if a context command this long (in bytes, its type included) can't be sent in one message. Commands that
   * can be split (drawSegments, drawSprites) are split before this; the others (eg a polygon with too many points) can't
   */
  assertFitsInOneMessage(byteLength: number, commandType: DisplayContextCommandType): void;
  /**
   * Fewer bytes to send: the queued commands, trimmed and merged (trimContextCommands: eg the rotation set twice before
   * anything is drawn, or setSpriteScaleX(2) + setSpriteScaleY(2) -> setSpriteScale(2)), keeping the state they end
   * with for what's sent after. Only while the commands reported as sent are the queued ones (as they are unless
   * relaying through a server), so the report stays true. Commands that are the same object keep their bytes
   */
  /**
   * Trim and merge queued commands before sending them (default true): what's drawn is the same, with fewer bytes to
   * send. Turn it off to send every command exactly as it was called (eg to compare them with what's sent)
   */
  trimsContextCommands: boolean;
  flushContextCommands(): Promise<void>;
  show(sendImmediately?: boolean, waitUntilReady?: boolean): Promise<void>;
  clear(sendImmediately?: boolean, waitUntilReady?: boolean): Promise<void>;
  assertValidColorIndex(colorIndex: number): void;
  get colors(): string[];
  setColor(colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean): Promise<void>;
  serializeColors(other?: string[]): DisplayContextCommand[];
  get opacities(): number[];
  serializeOpacities(other?: number[]): DisplayContextCommand[];
  setColorOpacity(colorIndex: number, opacity: number, sendImmediately?: boolean): Promise<void>;
  setOpacity(opacity: number, sendImmediately?: boolean): Promise<void>;
  saveContext(sendImmediately?: boolean): Promise<void>;
  restoreContext(sendImmediately?: boolean): Promise<void>;
  clearContext(sendImmediately?: boolean): Promise<void>;
  selectFillColor(fillColorIndex: number, sendImmediately?: boolean): Promise<void>;
  selectBackgroundColor(backgroundColorIndex: number, sendImmediately?: boolean): Promise<void>;
  selectLineColor(lineColorIndex: number, sendImmediately?: boolean): Promise<void>;
  setIgnoreFill(ignoreFill: boolean, sendImmediately?: boolean): Promise<void>;
  setIgnoreLine(ignoreLine: boolean, sendImmediately?: boolean): Promise<void>;
  setFillBackground(fillBackground: boolean, sendImmediately?: boolean): Promise<void>;
  setFillRule(fillRule: DisplayFillRule, sendImmediately?: boolean): Promise<void>;
  assertValidLineWidth(lineWidth: number): void;
  setLineWidth(lineWidth: number, sendImmediately?: boolean): Promise<void>;
  setAlignment(alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  resetAlignment(sendImmediately?: boolean): Promise<void>;
  setRotation(rotation: number, isRadians?: boolean, sendImmediately?: boolean): Promise<void>;
  clearRotation(sendImmediately?: boolean): Promise<void>;
  setSegmentStartCap(segmentStartCap: DisplaySegmentCap, sendImmediately?: boolean): Promise<void>;
  setSegmentEndCap(segmentEndCap: DisplaySegmentCap, sendImmediately?: boolean): Promise<void>;
  setSegmentCap(segmentCap: DisplaySegmentCap, sendImmediately?: boolean): Promise<void>;
  setSegmentStartRadius(segmentStartRadius: number, sendImmediately?: boolean): Promise<void>;
  setSegmentEndRadius(segmentEndRadius: number, sendImmediately?: boolean): Promise<void>;
  setSegmentRadius(segmentRadius: number, sendImmediately?: boolean): Promise<void>;
  setCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean): Promise<void>;
  setCropTop(cropTop: number, sendImmediately?: boolean): Promise<void>;
  setCropRight(cropRight: number, sendImmediately?: boolean): Promise<void>;
  setCropBottom(cropBottom: number, sendImmediately?: boolean): Promise<void>;
  setCropLeft(cropLeft: number, sendImmediately?: boolean): Promise<void>;
  clearCrop(sendImmediately?: boolean): Promise<void>;
  setRotationCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropTop(rotationCropTop: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropRight(rotationCropRight: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropBottom(rotationCropBottom: number, sendImmediately?: boolean): Promise<void>;
  setRotationCropLeft(rotationCropLeft: number, sendImmediately?: boolean): Promise<void>;
  clearRotationCrop(sendImmediately?: boolean): Promise<void>;
  selectBitmapColor(bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean): Promise<void>;
  get bitmapColorIndices(): number[];
  get bitmapColors(): string[];
  selectBitmapColors(bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean): Promise<void>;
  setBitmapColor(bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean): Promise<void>;
  setBitmapColorOpacity(bitmapColorIndex: number, opacity: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScaleDirection(direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScaleX(bitmapScaleX: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScaleY(bitmapScaleY: number, sendImmediately?: boolean): Promise<void>;
  setBitmapScale(bitmapScale: number, sendImmediately?: boolean): Promise<void>;
  resetBitmapScale(sendImmediately?: boolean): Promise<void>;
  selectSpriteColor(spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean): Promise<void>;
  get spriteColorIndices(): number[];
  get spriteColors(): string[];
  selectSpriteColors(spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean): Promise<void>;
  setSpriteColor(spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean): Promise<void>;
  setSpriteColorOpacity(spriteColorIndex: number, opacity: number, sendImmediately?: boolean): Promise<void>;
  resetSpriteColors(sendImmediately?: boolean): Promise<void>;
  setSpriteScaleDirection(direction: DisplayScaleDirection, spriteScale: number, sendImmediately?: boolean): Promise<void>;
  setSpriteScaleX(spriteScaleX: number, sendImmediately?: boolean): Promise<void>;
  setSpriteScaleY(spriteScaleY: number, sendImmediately?: boolean): Promise<void>;
  setSpriteScale(spriteScale: number, sendImmediately?: boolean): Promise<void>;
  resetSpriteScale(sendImmediately?: boolean): Promise<void>;
  setSpritesLineHeight(spritesLineHeight: number, sendImmediately?: boolean): Promise<void>;
  setSpritesDirectionGeneric(direction: DisplayDirection, isOrthogonal: boolean, sendImmediately?: boolean): Promise<void>;
  setSpritesDirection(spritesDirection: DisplayDirection, sendImmediately?: boolean): Promise<void>;
  setSpritesLineDirection(spritesLineDirection: DisplayDirection, sendImmediately?: boolean): Promise<void>;
  setSpritesSpacingGeneric(spacing: number, isOrthogonal: boolean, sendImmediately?: boolean): Promise<void>;
  setSpritesSpacing(spritesSpacing: number, sendImmediately?: boolean): Promise<void>;
  setSpritesLineSpacing(spritesSpacing: number, sendImmediately?: boolean): Promise<void>;
  setSpritesAlignmentGeneric(alignment: DisplayAlignment, isOrthogonal: boolean, sendImmediately?: boolean): Promise<void>;
  setSpritesAlignment(spritesAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setSpritesLineAlignment(spritesLineAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  clearRect(x: number, y: number, width: number, height: number, sendImmediately?: boolean): Promise<void>;
  drawRect(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean): Promise<void>;
  drawRoundRect(offsetX: number, offsetY: number, width: number, height: number, borderRadius: number, sendImmediately?: boolean): Promise<void>;
  drawCircle(offsetX: number, offsetY: number, radius: number, sendImmediately?: boolean): Promise<void>;
  drawEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, sendImmediately?: boolean): Promise<void>;
  drawRegularPolygon(offsetX: number, offsetY: number, radius: number, numberOfSides: number, sendImmediately?: boolean): Promise<void>;
  drawPolygon(points: Vector2[], sendImmediately?: boolean): Promise<void>;
  drawWireframe(wireframe: DisplayWireframe, sendImmediately?: boolean): Promise<void>;
  drawCurve(curveType: DisplayBezierCurveType, controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawCurves(curveType: DisplayBezierCurveType, controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawQuadraticBezierCurve(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawQuadraticBezierCurves(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawCubicBezierCurve(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawCubicBezierCurves(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  _drawPath(isClosed: boolean, curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  drawPath(curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  drawClosedPath(curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  drawSegment(startX: number, startY: number, endX: number, endY: number, sendImmediately?: boolean): Promise<void>;
  drawSegments(points: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawArc(offsetX: number, offsetY: number, radius: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean): Promise<void>;
  drawArcEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean): Promise<void>;
  assertValidNumberOfColors(numberOfColors: number): void;
  assertValidBitmap(bitmap: DisplayBitmap, checkSize?: boolean): void;
  drawBitmap(offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean): Promise<void>;
  imageToBitmap(image: CanvasImageSource, width: number, height: number, numberOfColors?: number, options?: DisplayImageOptions): Promise<{
    blob: Blob;
    bitmap: DisplayBitmap;
  }>;
  quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, options?: DisplayImageOptions): Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  runContextCommand(command: DisplayContextCommand, sendImmediately?: boolean): Promise<void>;
  runContextCommands(commands: DisplayContextCommand[], sendImmediately?: boolean): Promise<void>;
  parseContextCommands(dataView: DataView, sendImmediately?: boolean): Promise<void>;
  get isReady(): boolean;
  get minReadyInterval(): number;
  set minReadyInterval(newMinReadyInterval: number);
  /** ms from the last show()/clear() to the device reporting the frame was on screen */
  get lastDrawTime(): number;
  get spriteSheets(): Record<string, DisplaySpriteSheet>;
  get spriteSheetIndices(): Record<string, number>;
  getSpriteSheetByIndex(index: number): DisplaySpriteSheet | undefined;
  get pendingSpriteSheet(): DisplaySpriteSheet | undefined;
  set pendingSpriteSheet(newPendingSpriteSheet: DisplaySpriteSheet | undefined);
  get pendingSpriteSheetName(): string | undefined;
  get pendingSpriteSheetIndex(): number | undefined;
  private _pendingSelectedSpriteSheetIndex?;
  sendFile: SendFileCallback;
  onParseFile: OnParseFileCallback;
  serializeSpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean): ArrayBuffer;
  parseSpriteSheet(dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean): DisplaySpriteSheet;
  uploadSpriteSheet(spriteSheet: DisplaySpriteSheet): Promise<void>;
  connectionType?: ConnectionType;
  get isClientConnectionType(): boolean;
  clientMtu?: number;
  uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]): Promise<void>;
  assertLoadedSpriteSheet(spriteSheetName: string): void;
  assertSelectedSpriteSheet(spriteSheetName: string): void;
  assertAnySelectedSpriteSheet(): void;
  assertSprite(spriteName: string): void;
  getSprite(spriteName: string): DisplaySprite | undefined;
  getSpriteSheetPalette(paletteName: string): DisplaySpriteSheetPalette | undefined;
  getSelectedSpriteSheet(): DisplaySpriteSheet | undefined;
  getSelectedSpriteSheetIndex(): number;
  getSelectedSpriteSheetName(): string | undefined;
  get pendingSelectedSpriteSheet(): DisplaySpriteSheet | undefined;
  selectSpriteSheet(spriteSheetName: string, sendImmediately?: boolean): Promise<void>;
  drawSprite(offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean): Promise<void>;
  drawSprites(offsetX: number, offsetY: number, spriteLines: DisplaySpriteLines, sendImmediately?: boolean): Promise<void>;
  /** see DisplayCanvas.drawSpriteText */
  drawSpriteText(offsetX: number, offsetY: number, string: string, requireAllOrOptions?: boolean | DrawSpriteTextOptions, maxLineBreadth?: number, separators?: string[], sendImmediately?: boolean): Promise<void>;
  textToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLines;
  textToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLinesMetrics;
  /** @deprecated renamed drawSpriteText */
  drawSpritesString(...args: Parameters<DisplayManager["drawSpriteText"]>): Promise<void>;
  /** @deprecated renamed textToSpriteLines */
  stringToSpriteLines(...args: Parameters<DisplayManager["textToSpriteLines"]>): DisplaySpriteLines;
  /** @deprecated renamed textToSpriteLinesMetrics */
  stringToSpriteLinesMetrics(...args: Parameters<DisplayManager["textToSpriteLinesMetrics"]>): DisplaySpriteLinesMetrics;
  drawSpriteFromSpriteSheet(offsetX: number, offsetY: number, spriteName: string, spriteSheet: DisplaySpriteSheet, paletteName?: string, sendImmediately?: boolean): Promise<void>;
  parseMessage(messageType: DisplayMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
  assertSpriteSheetPalette(paletteName: string): void;
  selectSpriteSheetPalette(paletteName: string, offset?: number, indicesOnly?: boolean, sendImmediately?: boolean): Promise<void>;
  startSprite(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean): Promise<void>;
  endSprite(sendImmediately?: boolean): Promise<void>;
  get displayCanvas(): DisplayCanvas | undefined;
  set displayCanvas(displayCanvas: DisplayCanvas | undefined);
  reset(): void;
  get mtu(): number;
  set mtu(newMtu: number);
  get isDrawing(): boolean;
  get isWaitingToDraw(): boolean;
  get drawCallback(): DisplayDrawCallback | undefined;
  setDrawCallback(drawCallback?: DisplayDrawCallback): void;
  draw(): Promise<void>;
}
export declare const CameraCommands: readonly ["focus", "takePicture", "stop", "sleep", "wake", "resetConfiguration"];
type CameraCommand = (typeof CameraCommands)[number];
declare const CameraStatuses: readonly ["idle", "focusing", "takingPicture", "asleep", "disabled"];
type CameraStatus = (typeof CameraStatuses)[number];
declare const CameraDataTypes: readonly ["headerSize", "header", "imageSize", "image", "footerSize", "footer"];
type CameraDataType = (typeof CameraDataTypes)[number];
/**
 * The camera's settings. Except width, the values are the sensor's own (register or driver values, not standard units),
 * so they differ between devices: see cameraConfigurationRanges for what this device takes
 */
export declare const CameraConfigurationTypes: readonly ["width", "quality", "exposure", "gain", "redGain", "greenGain", "blueGain", "autoWhiteBalance", "autoGain", "autoExposure", "autoExposureLevel", "brightness", "saturation", "contrast", "sharpness", "horizontalMirror", "verticalFlip", "whiteBalancePreset", "maxGain", "metering", "zoom", "pan", "tilt", "imageFormat"];
type CameraConfigurationType = (typeof CameraConfigurationTypes)[number];
/** on/off settings (booleans) - the rest are numbers */
export declare const CameraConfigurationBooleanTypes: readonly ["autoWhiteBalance", "autoGain", "autoExposure", "horizontalMirror", "verticalFlip"];
type CameraConfigurationBooleanType = (typeof CameraConfigurationBooleanTypes)[number];
export declare const CameraWhiteBalancePresets: readonly ["auto", "sunny", "cloudy", "office", "home"];
type CameraWhiteBalancePreset = (typeof CameraWhiteBalancePresets)[number];
export declare const CameraMeteringModes: readonly ["spot", "centerWeighted", "average"];
type CameraMeteringMode = (typeof CameraMeteringModes)[number];
export declare const CameraImageFormats: readonly ["jpeg"];
type CameraImageFormat = (typeof CameraImageFormats)[number];
/** each image format's MIME type (a picture's blob type) */
export declare const CameraImageMimeTypes: { [format in CameraImageFormat]: string; };
/** settings that are one of a list of names (see cameraConfigurationOptions for the ones this device has) */
export declare const CameraConfigurationOptions: {
  readonly whiteBalancePreset: readonly ["auto", "sunny", "cloudy", "office", "home"];
  readonly metering: readonly ["spot", "centerWeighted", "average"];
  readonly imageFormat: readonly ["jpeg"];
};
type CameraConfigurationOptionType = keyof typeof CameraConfigurationOptions;
export declare const CameraConfigurationOptionTypes: CameraConfigurationOptionType[];
type CameraConfigurationNumberType = Exclude<CameraConfigurationType, CameraConfigurationBooleanType | CameraConfigurationOptionType>;
/** settings that are normalized from -1 to 1 (0 in the middle of their range) - the other number settings, except width, go from 0 to 1 */
export declare const CameraConfigurationCenteredTypes: readonly ["autoExposureLevel", "brightness", "saturation", "contrast", "sharpness", "pan", "tilt"];
type CameraConfigurationCenteredType = (typeof CameraConfigurationCenteredTypes)[number];
export declare const CameraInformationTypes: readonly ["aspectRatio", "range", "values", "focus", "focusPoint", "sleep", "resetConfiguration"];
type CameraInformationType = (typeof CameraInformationTypes)[number];
type CameraConfiguration = { [type in CameraConfigurationNumberType]?: number; } & { [type in CameraConfigurationBooleanType]?: boolean; } & {
  whiteBalancePreset?: CameraWhiteBalancePreset;
  metering?: CameraMeteringMode;
  imageFormat?: CameraImageFormat;
};
type CameraConfigurationOptionsOnDevice = {
  whiteBalancePreset?: CameraWhiteBalancePreset[];
  metering?: CameraMeteringMode[];
  imageFormat?: CameraImageFormat[];
};
/** the values a number setting takes on this device */
type CameraConfigurationRange = {
  min: number;
  max: number;
  /** values are min + a multiple of step (if there's no values list) */
  step: number;
  /** the only values it takes, if it's a list */
  values?: number[];
};
type CameraConfigurationRanges = { [type in CameraConfigurationNumberType]?: CameraConfigurationRange; };
/** what the device's camera can do (anything it doesn't say is left out) */
type CameraInformation = {
  /** width:height of its images (e.g. 4:3, or 1:1 for square) */
  aspectRatio?: {
    width: number;
    height: number;
  };
  ranges: CameraConfigurationRanges;
  /** the names each list setting (whiteBalancePreset, metering, imageFormat) takes on this device */
  options: CameraConfigurationOptionsOnDevice;
  /**
   * whether focusCamera() is available: it moves the lens on autofocus cameras, and settles exposure and white balance
   * on the Frame
   */
  focus?: boolean;
  /** whether focusCamera() can focus on a point of the image (autofocus cameras that can choose where to focus) */
  focusPoint?: boolean;
  /** whether sleepCamera() and wakeCamera() are available (some boards can't power their camera down) */
  sleep?: boolean;
  /** whether resetCameraConfiguration() is available */
  resetConfiguration?: boolean;
};
/** a point of the image, as it's seen (after zoom, pan, tilt, mirror and flip): x and y from 0 to 1, from the top-left */
interface CameraFocusPoint {
  x: number;
  y: number;
}
interface CameraImage {
  blob: Blob;
  url: string;
  _url?: string;
  arrayBuffer: ArrayBuffer;
  timestamp: number;
  latency: number;
  isFile?: boolean;
  /** the camera's configuration when the picture was taken */
  cameraConfiguration: CameraConfiguration;
}
/**
 * A streamed picture that stopped arriving before it was complete. No (corrupt) image is built for it; with
 * `autoPicture` on, the next picture is requested right away.
 * - `"timeout"`: no camera data for `incompleteImageTimeout` ms (or 4 x the camera sensor rate, if longer)
 * - `"stopped"`: the camera stopped taking the picture (e.g. a `stop` command) before all of it arrived
 * - `"file"`: a picture received as a file transfer (camera sensor rate 0) didn't contain the whole picture
 */
interface CameraImageIncomplete {
  reason: "timeout" | "stopped" | "file";
  headerProgress: number;
  imageProgress: number;
  footerProgress: number;
  timestamp: number;
}
/**
 * How long a streamed picture may go without new data before it's given up on. The firmware retries a chunk it
 * can't send for up to 1 s and then resends the whole picture, so this leaves room for that.
 */
export declare const DefaultIncompleteImageTimeout = 2000;
interface CameraImageFrame extends CameraImage {
  duration: number;
  timeOffset: number;
}
interface CameraEventMessages {
  cameraStatus: {
    cameraStatus: CameraStatus;
    previousCameraStatus: CameraStatus;
  };
  getCameraConfiguration: {
    cameraConfiguration: CameraConfiguration;
  };
  getCameraInformation: {
    cameraInformation: CameraInformation;
  };
  cameraImageProgress: {
    progress: number;
    type: CameraDataType;
  };
  cameraImage: CameraImage;
  cameraImageIncomplete: CameraImageIncomplete;
  isRecordingCamera: {
    isRecordingCamera: boolean;
  };
  cameraRecording: {
    imageFrames: CameraImageFrame[];
    /** the camera's configuration for the recording's first frame (each frame has its own, if it changed while recording) */
    cameraConfiguration: CameraConfiguration;
    blob: Blob;
    url: string;
    _url?: string;
  };
  autoPicture: {
    autoPicture: boolean;
  };
  startRecordingCamera: {};
  stopRecordingCamera: {};
}
interface BaseCameraImageFileConfiguration extends BaseFileConfiguration {
  fileType: "cameraImage";
  cameraImage: CameraImage;
}
type CameraImageFileConfiguration = BaseFileConfiguration & BaseCameraImageFileConfiguration;
type ExtendedCameraImageFileConfiguration = BaseExtendedFileConfiguration & BaseCameraImageFileConfiguration;
declare const FileTransferMessageTypes: readonly ["getFileTransferInformation", "getFileTransferConfiguration", "setFileTransferConfiguration", "fileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred"];
type FileTransferMessageType = (typeof FileTransferMessageTypes)[number];
/** how a file is sent: "lz4" is an LZ4 frame (storing its size) of the file */
export declare const FileCompressions: readonly ["none", "lz4"];
type FileCompression = (typeof FileCompressions)[number];
/**
 * A file transfer's configuration, set in one message before a transfer starts (and sent by the device before it
 * sends a file). Its length and checksum (CRC-32) are of the bytes transferred, so of the compressed file if compressed
 */
interface FileTransferConfiguration {
  fileType: FileType;
  compression: FileCompression;
  length: number;
  checksum: number;
}
export declare const FileTypes: readonly ["tflite", "spriteSheet", "cameraImage"];
type FileType = (typeof FileTypes)[number];
type FileOrBlob = File | Blob;
declare const FileTransferStatuses: readonly ["idle", "sending", "receiving"];
type FileTransferStatus = (typeof FileTransferStatuses)[number];
export declare const FileTransferDirections: readonly ["sending", "receiving"];
type FileTransferDirection = (typeof FileTransferDirections)[number];
declare const FileTransferEventTypes: readonly ["getFileTransferInformation", "getFileTransferConfiguration", "setFileTransferConfiguration", "fileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "fileTransferProgress", "fileTransferComplete", "fileReceived", "fileSent"];
type FileTransferEventType = (typeof FileTransferEventTypes)[number];
interface BaseFileConfiguration {
  readonly fileType: FileType;
  file: FileLike;
}
interface BaseExtendedFileConfiguration extends BaseFileConfiguration {
  checksum: number;
  length: number;
  indirectly?: boolean;
  buffer: ArrayBuffer;
  file: FileOrBlob;
  direction: FileTransferDirection;
  removed?: boolean;
}
type FileConfiguration = TfliteFileConfiguration | DisplaySpriteSheetFileConfiguration | CameraImageFileConfiguration;
type ExtendedFileConfiguration = ExtendedTfliteFileConfiguration | ExtendedDisplaySpriteSheetFileConfiguration | ExtendedCameraImageFileConfiguration;
interface FileTransferEventMessages {
  getFileTransferInformation: {
    fileTypes: FileType[];
    fileTypeCompressions: FileTypeCompressions;
    maxFileLength: number;
  };
  getFileTransferConfiguration: {
    fileTransferConfiguration: FileTransferConfiguration;
  };
  fileTransferStatus: {
    fileType: FileType;
    fileTransferStatus: FileTransferStatus;
  };
  getFileBlock: {
    fileTransferBlock: DataView;
  };
  fileTransferProgress: {
    fileType: FileType;
    progress: number;
    direction: FileTransferDirection;
    bytesTransferred: number;
    file?: FileOrBlob;
    fileConfiguration?: ExtendedFileConfiguration;
    indirectly?: boolean;
    isComplete: boolean;
  };
  fileTransferComplete: {
    fileType: FileType;
    direction: FileTransferDirection;
    file: FileOrBlob;
    indirectly?: boolean;
    fileConfiguration: ExtendedFileConfiguration;
  };
  fileReceived: {
    fileType: FileType;
    file: FileOrBlob;
    indirectly?: boolean;
    fileConfiguration: ExtendedFileConfiguration;
  };
  fileSent: {
    fileType: FileType;
    file: FileOrBlob;
    indirectly?: boolean;
    fileConfiguration: ExtendedFileConfiguration;
  };
  fileBytesTransferred: {
    bytesTransferred: number;
  };
}
/** the compressions the device can take each of its file types in */
type FileTypeCompressions = Partial<Record<FileType, FileCompression[]>>;
type FileTransferEventDispatcher = EventDispatcher<Device, FileTransferEventType, FileTransferEventMessages>;
type SendFileTransferMessagesCallback = SendMessagesCallback<FileTransferMessageType>;
type SendFileCallback = (fileType: FileType, file: FileLike, includesHeader?: boolean) => Promise<boolean>;
type OnParseFileCallback = (fileConfiguration: Partial<FileConfiguration>) => Promise<void>;
type OnFileConfigurationCallback = (fileConfiguration: ExtendedFileConfiguration) => Promise<void>;
declare class FileTransferManager {
  #private;
  constructor();
  sendMessages: SendFileTransferMessagesCallback;
  eventDispatcher: FileTransferEventDispatcher;
  get addEventListener(): <T extends "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "*" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock">(type: T, listener: (event: ListenerEvent<Device, "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock", FileTransferEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "*" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock">(type: T, listener: (event: ListenerEvent<Device, "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock", FileTransferEventMessages, T>) => void) => void;
  get waitForEvent(): <T extends "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<Device, "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock", FileTransferEventMessages, T>>;
  /** the compressions the device can take each of its file types in (e.g. { spriteSheet: ["none", "lz4"] }) */
  get fileTypeCompressions(): Readonly<FileTypeCompressions>;
  /** the file types the device takes */
  get fileTypes(): ("cameraImage" | "tflite" | "spriteSheet")[];
  /** compress files the device can take compressed, when that saves enough (default true) */
  compressFiles: boolean;
  static get MaxLength(): number;
  /** the largest file the device takes (bytes) */
  get maxLength(): number;
  /** the whole information as one "getFileTransferInformation" message (e.g. for a server's new client) */
  serializeInformation(): DataView<ArrayBuffer>;
  /** the whole configuration as one "getFileTransferConfiguration" message (e.g. for a server's new client) */
  serializeConfiguration(): DataView<ArrayBuffer>;
  get type(): "cameraImage" | "tflite" | "spriteSheet" | undefined;
  /** how the current file transfer's file is compressed */
  get compression(): "none" | "lz4";
  /** the current file transfer's length (bytes transferred) */
  get length(): number;
  /** the current file transfer's checksum (of the bytes transferred) */
  get checksum(): number;
  get configuration(): FileTransferConfiguration;
  get status(): "idle" | "sending" | "receiving";
  parseMessage(messageType: FileTransferMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
  send(type: FileType, file: FileLike, includesHeader?: boolean): Promise<boolean | undefined>;
  get pendingBufferWithHeader(): ArrayBuffer | undefined;
  onFileConfiguration: OnFileConfigurationCallback;
  onParseFile<T extends FileConfiguration>(partialFileConfiguration: Partial<T>): Promise<void>;
  get bytesTransferred(): number;
  mtu: number;
  get indirectSentBlocks(): DataView<ArrayBuffer>[];
  fileConfigurations: ExtendedFileConfiguration[];
  getCurrentFileConfiguration(): ExtendedFileConfiguration | undefined;
  get headerLength(): number | undefined;
  receive(type: FileType): Promise<boolean>;
  cancel(): Promise<void>;
  clear(): void;
  connectionType?: ConnectionType;
  get isClientConnectionType(): boolean;
}
export declare const MinWifiSSIDLength = 1;
export declare const MaxWifiSSIDLength = 32;
export declare const MinWifiPasswordLength = 8;
export declare const MaxWifiPasswordLength = 64;
/** join a network (wifiSSID and wifiPassword), or be an access point named after the device (open, or with wifiPassword) */
export declare const WifiModes: readonly ["station", "accessPoint"];
type WifiMode = (typeof WifiModes)[number];
/** what the device's Wi-Fi is doing */
export declare const WifiStatuses: readonly ["disabled", "connecting", "connected", "accessPoint", "noSsid", "notFound", "wrongPassword", "failed"];
type WifiStatus = (typeof WifiStatuses)[number];
/** a device's address when it's an access point (wifiMode "accessPoint") */
export declare const WifiAccessPointIpAddress = "192.168.4.1";
/**
 * a device's name on the local network: "brilliantsole-<id>.local" (in station and access point mode). It comes from
 * the device's id, so renaming the device doesn't change it. Devices also advertise a "_brilliantsole._tcp" mDNS
 * service, which Node.js and native apps can browse for (browsers can't)
 */
export declare function getWifiHostname(id: string): string;
export declare const WifiConfigurationTypes: readonly ["ssid", "password", "enabled", "mode"];
type WifiConfigurationType = (typeof WifiConfigurationTypes)[number];
/** the device's Wi-Fi settings (the password itself never leaves the device: only whether it has one) */
type WifiConfiguration = {
  ssid: string;
  hasPassword: boolean;
  enabled: boolean;
  mode: WifiMode;
};
/** what setWifiConfiguration takes: any of these, changed together (one reconnect) */
type WifiConfigurationUpdate = {
  /** "" clears it */
  ssid?: string;
  /** "" clears it */
  password?: string;
  enabled?: boolean;
  mode?: WifiMode;
};
interface WifiEventMessages {
  isWifiAvailable: {
    isWifiAvailable: boolean;
  };
  getWifiConfiguration: {
    wifiConfiguration: WifiConfiguration;
  };
  wifiStatus: {
    wifiStatus: WifiStatus;
  };
  isWifiConnected: {
    isWifiConnected: boolean;
  };
  ipAddress: {
    ipAddress?: string;
  };
}
declare const TrackpadTapGestures: readonly ["tap"];
type TrackpadTapGesture = (typeof TrackpadTapGestures)[number];
declare const TrackpadSwipeGestures: readonly ["swipeLeft", "swipeRight", "swipeUp", "swipeDown"];
type TrackpadSwipeGesture = (typeof TrackpadSwipeGestures)[number];
interface TrackpadInformation {
  index: number;
  bitmapSize?: Size2;
}
type TrackpadsInformation = TrackpadInformation[];
interface TrackpadTouch {
  trackpadIndex: number;
  touchIndex: number;
  value: number;
  isDown: boolean;
  position?: Vector2;
  delta?: Vector2;
  area?: number;
  strength?: number;
}
interface TrackpadBitmap {
  width: number;
  height: number;
  rows: Boolean[][];
}
interface TrackpadHeatmap {
  width: number;
  height: number;
  /** per-channel delta from the reference, normalized to [-1, 1] (>0 = touch) */
  rows: number[][];
}
interface TrackpadSensorDataEventMessages {
  trackpadBitmaps: {
    trackpadBitmaps: TrackpadSensorEventMessages["trackpadBitmap"][];
  };
  trackpadTouches: {
    trackpadTouches: TrackpadSensorEventMessages["trackpadTouch"][];
  };
  trackpadTouchMovements: {
    trackpadTouchMovements: TrackpadSensorEventMessages["trackpadTouchMovement"][];
  };
  trackpadTouchPositions: {
    trackpadTouchPositions: TrackpadSensorEventMessages["trackpadTouchPosition"][];
  };
  trackpadGestures: {
    trackpadGestures: TrackpadSensorEventMessages["trackpadGesture"][];
  };
  trackpadTouchStrengths: {
    trackpadTouchStrengths: TrackpadSensorEventMessages["trackpadTouchStrength"][];
  };
  trackpadTouchAreas: {
    trackpadTouchAreas: TrackpadSensorEventMessages["trackpadTouchArea"][];
  };
  trackpadHeatmaps: {
    trackpadHeatmaps: TrackpadSensorEventMessages["trackpadHeatmap"][];
  };
}
interface TrackpadSensorEventMessages {
  trackpadBitmap: {
    trackpadIndex: number;
    bitmap: TrackpadBitmap;
  };
  trackpadTouch: {
    trackpadIndex: number;
    touchIndex: number;
    value: number;
    isDown: boolean;
  };
  trackpadTouchMovement: {
    trackpadIndex: number;
    touchIndex: number;
    delta: Vector2;
  };
  trackpadTouchPosition: {
    trackpadIndex: number;
    touchIndex: number;
    position: Vector2;
  };
  trackpadGesture: {
    trackpadIndex: number;
    gesture: TrackpadTapGesture;
    position: Vector2;
  } | {
    trackpadIndex: number;
    gesture: TrackpadSwipeGesture;
    delta: Vector2;
  };
  trackpadTouchStrength: {
    trackpadIndex: number;
    touchIndex: number;
    strength: number;
  };
  trackpadTouchArea: {
    trackpadIndex: number;
    touchIndex: number;
    area: number;
  };
  trackpadHeatmap: {
    trackpadIndex: number;
    heatmap: TrackpadHeatmap;
  };
  trackpadInformation: {
    trackpadInformation: TrackpadInformation;
  };
  getTrackpadInformation: {
    trackpadsInformation: TrackpadsInformation;
  };
  trackpadTouchDown: {
    trackpadIndex: number;
    touchIndex: number;
    position?: Vector2;
  };
  trackpadTouchUp: {
    trackpadIndex: number;
    touchIndex: number;
    position?: Vector2;
  };
  trackpadTap: {
    trackpadIndex: number;
    gesture: TrackpadTapGesture;
    position: Vector2;
  };
  trackpadSwipe: {
    trackpadIndex: number;
    gesture: TrackpadSwipeGesture;
    delta: Vector2;
  };
  trackpadSwipeLeft: {
    trackpadIndex: number;
    gesture: TrackpadSwipeGesture;
    delta: Vector2;
  };
  trackpadSwipeRight: {
    trackpadIndex: number;
    gesture: TrackpadSwipeGesture;
    delta: Vector2;
  };
  trackpadSwipeUp: {
    trackpadIndex: number;
    gesture: TrackpadSwipeGesture;
    delta: Vector2;
  };
  trackpadSwipeDown: {
    trackpadIndex: number;
    gesture: TrackpadSwipeGesture;
    delta: Vector2;
  };
}
declare namespace bluetoothUUIDs_d_exports {
  export { BluetoothCharacteristicName, BluetoothServiceName, allCharacteristicNames, allCharacteristicUUIDs, allServiceUUIDs, characteristicNames, characteristicUUIDs, dfuBluetoothUUIDs, getCharacteristicNameFromUUID, getCharacteristicProperties, getServiceNameFromUUID, ignoredServiceNames, optionalCharacteristicNames, optionalServiceUUIDs, serviceDataUUID, serviceUUIDs };
}
type BluetoothServiceName = "genericAccess" | "genericAttribute" | "deviceInformation" | "battery" | "main" | "smp" | "dfu" | "legacyDfu";
type BluetoothCharacteristicName = DeviceInformationType | "batteryLevel" | "rx" | "tx" | "ota" | "smp" | "dfuButtonless" | "dfuControl" | "dfuPacket" | "legacyDfuControl" | "legacyDfuPacket" | "legacyDfuVersion";
declare const dfuBluetoothUUIDs: {
  dfu: {
    service: string;
    control: string;
    packet: string;
  };
  legacyDfu: {
    service: string;
    control: string;
    packet: string;
  };
};
/** services that are recognized but skipped (their characteristics aren't discovered, read or subscribed to) */
declare const ignoredServiceNames: BluetoothServiceName[];
/** characteristics that are optional (a device doesn't need them to be considered connected) */
declare const optionalCharacteristicNames: BluetoothCharacteristicName[];
declare const serviceUUIDs: BluetoothServiceUUID[];
/** used by Web Bluetooth's requestDevice (legacy dfu is blocklisted by Web Bluetooth, so it isn't requested) */
declare const optionalServiceUUIDs: BluetoothServiceUUID[];
declare const allServiceUUIDs: BluetoothServiceUUID[];
declare function getServiceNameFromUUID(serviceUUID: BluetoothServiceUUID): BluetoothServiceName | undefined;
declare const characteristicUUIDs: BluetoothCharacteristicUUID[];
declare const allCharacteristicUUIDs: BluetoothCharacteristicUUID[];
declare const characteristicNames: BluetoothCharacteristicName[];
declare const allCharacteristicNames: BluetoothCharacteristicName[];
declare function getCharacteristicNameFromUUID(characteristicUUID: BluetoothCharacteristicUUID): BluetoothCharacteristicName | undefined;
declare function getCharacteristicProperties(characteristicName: BluetoothCharacteristicName): BluetoothCharacteristicProperties;
declare const serviceDataUUID = "0000";
declare abstract class BluetoothConnectionManager extends BaseConnectionManager {
  get isAvailable(): boolean;
  isInRange: boolean;
  static type: "bluetooth";
  readonly type: "bluetooth";
  protected onCharacteristicValueChanged(characteristicName: BluetoothCharacteristicName, dataView: DataView<ArrayBuffer>): void;
  protected abstract hasCharacteristic(characteristicName: BluetoothCharacteristicName): boolean;
  get firmwareUpdateTypes(): ("smp" | "dfu" | "legacyDfu" | "ota")[];
  protected writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer): Promise<void>;
  sendSmpMessage(data: ArrayBuffer): Promise<void>;
  get mayHaveOtaChannel(): boolean;
  sendOtaMessage(data: ArrayBuffer): Promise<void>;
  sendDfuMessage(messageType: DfuMessageType, data: ArrayBuffer): Promise<void>;
  sendTxData(data: ArrayBuffer): Promise<void>;
}
/**
 * The SDK's noble scanner, so it can be paused while scanning for the bootloader.
 * Passed in rather than imported: importing NobleScanner here creates a circular import
 * (Device -> NobleConnectionManager -> NobleDfuTransport -> NobleScanner -> DeviceManager -> Device)
 */
interface NobleDfuScanner {
  readonly isScanning: boolean;
  startScan(): unknown;
  stopScan(): unknown;
}
interface NobleDfuTransportOptions {
  type: DfuType;
  /** connect to this peripheral directly (legacy DFU bootloaders keep the app's address) */
  peripheral?: Noble.Peripheral;
  /** otherwise scan for a bootloader, preferring this address (the secure bootloader uses the app's address + 1) */
  expectedAddress?: string;
  /** or match a discovered peripheral yourself */
  match?: (peripheral: Noble.Peripheral) => boolean;
  scanTimeout?: number;
  /** paused while scanning for the bootloader, then resumed */
  scanner?: NobleDfuScanner;
  packetSize?: number;
  /** called before connecting/after disconnecting, e.g. so a connection manager can ignore the peripheral meanwhile */
  onWillConnect?: () => void;
  onDidDisconnect?: () => void;
}
declare class NobleDfuTransport implements DfuTransport {
  #private;
  readonly type: DfuType;
  packetSize: number;
  onControl?: (dataView: DataView) => void;
  onDisconnect?: () => void;
  constructor(options: NobleDfuTransportOptions);
  get hasDevice(): boolean;
  get isConnected(): boolean;
  /** scan for the bootloader */
  requestDevice(): Promise<void>;
  connect(attempts?: number): Promise<void>;
  disconnect(): Promise<void>;
  writeControl(data: Uint8Array): Promise<void>;
  writePacket(data: Uint8Array): Promise<void>;
}
export declare const DeviceTypes: readonly ["leftInsole", "rightInsole", "leftGlove", "rightGlove", "glasses", "generic", "leftRing", "rightRing"];
type DeviceType = (typeof DeviceTypes)[number];
export declare const Sides: readonly ["left", "right"];
type Side = (typeof Sides)[number];
/**
 * What the device says about charging (the "isCharging" message's byte):
 * - "notCharging" (0), "charging" (1)
 * - "notSupported" (2): the device can't tell whether it's charging (eg no charger chip it can ask)
 * - "unknown" (3): it can tell, but doesn't know yet (eg its charger chip hasn't answered). Also the value before the
 *   device has said anything
 */
export declare const ChargingStatuses: readonly ["notCharging", "charging", "notSupported", "unknown"];
type ChargingStatus = (typeof ChargingStatuses)[number];
export declare const MinNameLength = 2;
export declare const MaxNameLength = 30;
interface InformationEventMessages {
  isCharging: {
    isCharging: boolean;
    chargingStatus: ChargingStatus;
  };
  getMtu: {
    mtu: number;
  };
  getId: {
    id: string;
  };
  getName: {
    name: string;
  };
  getType: {
    type: DeviceType;
  };
  getCurrentTime: {
    currentTime: number;
  };
  isAuthenticated: {
    isAuthenticated: boolean;
  };
}
declare const ServerMessageTypes: readonly ["protocol", "isScanningAvailable", "isScanning", "startScan", "stopScan", "discoveredDevice", "discoveredDevices", "expiredDiscoveredDevice", "connectToDevice", "disconnectFromDevice", "connectedDevices", "deviceMessage", "requiredDeviceInformation", "pubSub"];
type ServerMessageType = (typeof ServerMessageTypes)[number];
type MessageLike = number | number[] | ArrayBufferLike | DataView<ArrayBuffer> | boolean | string | any;
interface Message<MessageType extends string> {
  type: MessageType;
  data?: MessageLike | MessageLike[];
}
type MessageOrMessageType<MessageType extends string> = Message<MessageType> | MessageType;
type ServerMessage = Message<ServerMessageType>;
type ServerMessageOrMessageType = MessageOrMessageType<ServerMessageType>;
type DeviceMessage = Message<DeviceEventType>;
type ClientDeviceMessage = Message<ConnectionMessageType>;
/** what a server or client says about itself when they connect (the "protocol" message) */
interface ServerProtocol {
  /** see BW.ServerProtocolVersion */
  serverProtocolVersion: number;
  /** see BW.ProtocolVersion */
  protocolVersion: number;
  /** its SDK's version (BW.Version), to say which one to update */
  version: string;
}
declare const ClientTypes: readonly ["window", "webSocket", "udp", "broadcast"];
type ClientType = (typeof ClientTypes)[number];
declare const ClientConnectionStatuses: readonly ["notConnected", "connecting", "connected", "disconnecting", "incompatible"];
type ClientConnectionStatus = (typeof ClientConnectionStatuses)[number];
declare const ClientEventTypes: readonly ["notConnected", "connecting", "connected", "disconnecting", "incompatible", "connectionStatus", "isConnected", "isScanningAvailable", "isScanning", "discoveredDevice", "discoveredDeviceUpdate", "expiredDiscoveredDevice", "discoveredDevices", "scanningAvailable", "scanningNotAvailable", "scanning", "notScanning"];
type ClientEventType = (typeof ClientEventTypes)[number];
interface ClientConnectionEventMessages {
  notConnected: any;
  connecting: any;
  connected: any;
  disconnecting: any;
  /** which side to update: "client" (its protocol is older) or "server" (it's newer) */
  incompatible: {
    outdated: "client" | "server";
    serverProtocol?: ServerProtocol;
  };
  connectionStatus: {
    connectionStatus: ClientConnectionStatus;
  };
  isConnected: {
    isConnected: boolean;
  };
}
type ClientEventMessages = ClientConnectionEventMessages & ScannerEventMessages;
type ServerURL = string | URL;
declare abstract class BaseClient {
  #private;
  static type: ClientType;
  abstract readonly type: ClientType;
  protected get baseConstructor(): typeof BaseClient;
  private static OnClient;
  constructor();
  readonly isClient = true;
  static get clientMtu(): number;
  get clientMtu(): number;
  get devices(): {
    [bluetoothId: string]: Device;
  };
  get addEventListener(): <T extends "connecting" | "connected" | "disconnecting" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "*" | "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, listener: (event: ListenerEvent<BaseClient, "connecting" | "connected" | "disconnecting" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ClientEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "connecting" | "connected" | "disconnecting" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "*" | "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, listener: (event: ListenerEvent<BaseClient, "connecting" | "connected" | "disconnecting" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ClientEventMessages, T>) => void) => void;
  get waitForEvent(): <T extends "connecting" | "connected" | "disconnecting" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<BaseClient, "connecting" | "connected" | "disconnecting" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ClientEventMessages, T>>;
  abstract isConnected: boolean;
  protected assertConnection(): void;
  abstract isDisconnected: boolean;
  protected assertDisconnection(): void;
  abstract connect(): void;
  abstract disconnect(): void;
  abstract reconnect(): void;
  abstract toggleConnection(url?: ServerURL): void;
  private static _defaultReconnectOnDisconnection;
  static get DefaultReconnectOnDisconnection(): boolean;
  static set DefaultReconnectOnDisconnection(newDefaultReconnectOnDisconnection: boolean);
  protected get _isWaitingToReattemptConnection(): boolean;
  protected set _isWaitingToReattemptConnection(newIsWaitingToReattemptConnection: boolean);
  get isWaitingToReattemptConnection(): boolean;
  protected _reconnectOnDisconnection: boolean;
  get reconnectOnDisconnection(): boolean;
  set reconnectOnDisconnection(newReconnectOnDisconnection: boolean);
  abstract sendToServer(...messages: ServerMessageOrMessageType[]): void;
  get hasConnectedOnce(): boolean;
  protected get _connectionStatus(): "connecting" | "connected" | "disconnecting" | "notConnected" | "incompatible";
  protected set _connectionStatus(newConnectionStatus: "connecting" | "connected" | "disconnecting" | "notConnected" | "incompatible");
  get connectionStatus(): ClientConnectionStatus;
  /** what the server said about its protocol versions and SDK version (undefined until connected) */
  get serverProtocol(): Readonly<ServerProtocol> | undefined;
  /** whether the server uses the same protocol versions (BW.ServerProtocolVersion, BW.ProtocolVersion), undefined until known */
  get isProtocolCompatible(): boolean | undefined;
  /** which side to update when the protocol versions differ: "client" (this SDK's are older) or "server" */
  get outdated(): "client" | "server" | undefined;
  static RequiredMessageTypes: ServerMessageOrMessageType[];
  protected _sendRequiredMessages(): void;
  protected parseMessage(dataView: DataView<ArrayBuffer>): void;
  get isScanningAvailable(): boolean;
  protected requestIsScanningAvailable(): void;
  get isScanning(): boolean;
  startScan(): void;
  stopScan(): void;
  toggleScan(): void;
  get discoveredDevices(): Readonly<DiscoveredDevicesMap>;
  requestDiscoveredDevices(): void;
  connectToDevice(bluetoothId: string, connectionType?: ClientConnectionType): Device;
  protected sendConnectToDeviceMessage(bluetoothId: string, connectionType?: ClientConnectionType): void;
  protected onConnectedBluetoothDeviceIds(bluetoothIds: string[]): Device[];
  disconnectFromDevice(bluetoothId: string): void;
  protected requestDisconnectionFromDevice(bluetoothId: string): Device;
  protected sendDisconnectFromDeviceMessage(bluetoothId: string): void;
  protected sendDeviceMessage(bluetoothId: string, ...messages: ClientDeviceMessage[]): void;
  protected sendRequiredDeviceInformationMessage(bluetoothId: string): void;
}
declare class WindowClient extends BaseClient {
  #private;
  static type: "window";
  readonly type: "window";
  static readonly shared: WindowClient;
  constructor();
  get isConnected(): boolean;
  get isDisconnected(): boolean;
  connect(): void;
  disconnect(): void;
  reconnect(): void;
  toggleConnection(): void;
  sendToServer(...messages: ServerMessageOrMessageType[]): void;
}
/**
 * A client of the broadcast server (another page of this origin), while this page is a broadcast client (see
 * BroadcastManager): its devices appear here as client devices. Connecting is automatic
 */
declare class BroadcastClient extends BaseClient {
  #private;
  static type: "broadcast";
  readonly type: "broadcast";
  static readonly shared: BroadcastClient;
  constructor();
  get isConnected(): boolean;
  get isDisconnected(): boolean;
  connect(): void;
  disconnect(): void;
  reconnect(): void;
  toggleConnection(): void;
  sendToServer(...messages: ServerMessageOrMessageType[]): void;
}
declare class WebSocketClient extends BaseClient {
  #private;
  static type: "webSocket";
  readonly type: "webSocket";
  get webSocket(): WebSocket | undefined;
  set webSocket(newWebSocket: WebSocket | undefined);
  get isConnected(): boolean;
  get isDisconnected(): boolean;
  url: URL | undefined;
  connect(url?: string | URL): void;
  disconnect(): void;
  reconnect(): void;
  toggleConnection(url?: ServerURL): void;
  sendToServer(...messages: ServerMessageOrMessageType[]): void;
}
declare const platformClients: readonly [typeof WindowClient, typeof WebSocketClient, typeof BroadcastClient];
type PlatformClient = InstanceType<(typeof platformClients)[number]>;
export declare const Clients: readonly [];
type Client = PlatformClient;
declare class NullScanner extends BaseScanner {
  #private;
  static readonly shared: NullScanner;
  readonly connectionType = "none";
  get isScanning(): boolean;
  get isScanningAvailable(): boolean;
  get canReset(): boolean;
  get devices(): {
    [bluetoothId: string]: Device;
  };
}
declare const _default$2: NullScanner;
type ScannerLike = BaseScanner | Client;
interface DiscoveredDeviceMetadata {
  bluetoothId: string;
  name: string;
  deviceType: DeviceType;
  rssi: number;
  ipAddress?: string;
}
type DiscoveredDeviceMetadataKeys = (keyof DiscoveredDeviceMetadata)[];
interface DiscoveredDeviceEventMessages {
  expired: {};
  rssi: {
    rssi: number;
  };
  name: {
    name: string;
  };
  deviceType: {
    deviceType: DeviceType;
  };
  ipAddress: {
    ipAddress: string;
  };
  device: {
    device: Device;
  };
  update: {
    keys: DiscoveredDeviceMetadataKeys;
  };
  connectionStatus: {
    connectionStatus: DeviceConnectionStatus;
    device: Device;
  };
  connected: {
    device: Device;
  };
  notConnected: {
    device: Device;
  };
  connecting: {
    device: Device;
  };
  disconnecting: {
    device: Device;
  };
  incompatible: {
    device: Device;
  };
}
declare class DiscoveredDevice {
  #private;
  scanner: ScannerLike;
  get bluetoothId(): string;
  get name(): string | undefined;
  get deviceType(): "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "generic" | "leftRing" | "rightRing" | undefined;
  get rssi(): number | undefined;
  get ipAddress(): string | undefined;
  get device(): Device | undefined;
  private set _device(value);
  get expired(): boolean;
  constructor(scanner: ScannerLike, metadata: DiscoveredDeviceMetadata, device?: Device);
  get isConnected(): boolean;
  get connectionStatus(): "connecting" | "connected" | "disconnecting" | "notConnected" | "incompatible";
  connect(connectionType?: ConnectionType): Promise<void>;
  _expire(): void;
  update(metadata: DiscoveredDeviceMetadata): DiscoveredDeviceMetadataKeys;
  get addEventListener(): <T extends "connecting" | "connected" | "disconnecting" | "device" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "ipAddress" | "*" | "name" | "update" | "expired" | "rssi" | "deviceType">(type: T, listener: (event: ListenerEvent<DiscoveredDevice, "connecting" | "connected" | "disconnecting" | "device" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "ipAddress" | "name" | "update" | "expired" | "rssi" | "deviceType", DiscoveredDeviceEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "connecting" | "connected" | "disconnecting" | "device" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "ipAddress" | "*" | "name" | "update" | "expired" | "rssi" | "deviceType">(type: T, listener: (event: ListenerEvent<DiscoveredDevice, "connecting" | "connected" | "disconnecting" | "device" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "ipAddress" | "name" | "update" | "expired" | "rssi" | "deviceType", DiscoveredDeviceEventMessages, T>) => void) => void;
  get waitForEvent(): <T extends "connecting" | "connected" | "disconnecting" | "device" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "ipAddress" | "name" | "update" | "expired" | "rssi" | "deviceType">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<DiscoveredDevice, "connecting" | "connected" | "disconnecting" | "device" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "ipAddress" | "name" | "update" | "expired" | "rssi" | "deviceType", DiscoveredDeviceEventMessages, T>>;
  toJSON(): {
    bluetoothId: string;
    name: string | undefined;
    deviceType: "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "generic" | "leftRing" | "rightRing" | undefined;
    rssi: number | undefined;
    ipAddress: string | undefined;
  };
}
type DiscoveredDevicesMap = {
  [bluetoothId: string]: DiscoveredDevice;
};
declare const ScannerEventTypes: readonly ["isScanningAvailable", "isScanning", "discoveredDevice", "discoveredDeviceUpdate", "expiredDiscoveredDevice", "discoveredDevices", "scanningAvailable", "scanningNotAvailable", "scanning", "notScanning"];
type ScannerEventType = (typeof ScannerEventTypes)[number];
interface ScannerEventMessages {
  discoveredDevice: {
    discoveredDevice: DiscoveredDevice;
  };
  discoveredDeviceUpdate: {
    discoveredDevice: DiscoveredDevice;
    keys: DiscoveredDeviceMetadataKeys;
  };
  expiredDiscoveredDevice: {
    discoveredDevice: DiscoveredDevice;
  };
  discoveredDevices: {
    discoveredDevices: DiscoveredDevicesMap;
  };
  isScanningAvailable: {
    isScanningAvailable: boolean;
  };
  isScanning: {
    isScanning: boolean;
  };
  scanning: {};
  notScanning: {};
  scanningAvailable: {};
  scanningNotAvailable: {};
}
declare abstract class BaseScanner {
  #private;
  private static OnScanner;
  protected get baseConstructor(): typeof BaseScanner;
  readonly connectionType: ConnectionType;
  readonly isClient = false;
  constructor();
  get addEventListener(): <T extends "*" | "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, listener: (event: ListenerEvent<BaseScanner, "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ScannerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "*" | "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, listener: (event: ListenerEvent<BaseScanner, "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ScannerEventMessages, T>) => void) => void;
  get waitForEvent(): <T extends "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<BaseScanner, "discoveredDevice" | "discoveredDeviceUpdate" | "expiredDiscoveredDevice" | "discoveredDevices" | "isScanningAvailable" | "isScanning" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ScannerEventMessages, T>>;
  get isScanningAvailable(): boolean;
  protected set _isScanningAvailable(newIsScanningAvailable: boolean);
  get isScanning(): boolean;
  protected set _isScanning(newIsScanning: boolean);
  startScan(): boolean;
  stopScan(): boolean;
  toggleScan(): boolean;
  get discoveredDevices(): Readonly<DiscoveredDevicesMap>;
  get discoveredDevicesArray(): DiscoveredDevice[];
  protected _parseManufacturerData(dataView: DataView | string): {
    deviceType: "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "generic" | "leftRing" | "rightRing" | undefined;
    ipAddress: string | undefined;
  };
  protected _onDiscoveredDevice(discoveredDeviceMetadata: DiscoveredDeviceMetadata): void;
  static get DiscoveredDeviceExpirationTimeout(): number;
  connectToDevice(bluetoothId: string, connectionType?: ConnectionType): Promise<void>;
  disconnectFromDevice(bluetoothId: string): Promise<void>;
  abstract _createConnectionManager(bluetoothId: string): ConnectionManager;
  get canReset(): boolean;
  reset(): void;
}
declare class NobleScanner extends BaseScanner {
  #private;
  static readonly shared: NobleScanner;
  readonly connectionType = "bluetooth";
  constructor();
  startScan(): boolean;
  stopScan(): boolean;
  get canReset(): boolean;
  reset(): void;
  connectToDevice(bluetoothId: string, connectionType?: ClientConnectionType): Promise<void>;
  disconnectFromDevice(bluetoothId: string): Promise<void>;
  _createConnectionManager(bluetoothId: string): NobleConnectionManager;
}
interface HasConnectionManager {
  connectionManager: NobleConnectionManager | undefined;
}
interface NoblePeripheral extends Noble.Peripheral, HasConnectionManager {
  scanner: NobleScanner;
  shouldConnect?: boolean;
}
interface NobleService extends Noble.Service, HasConnectionManager {
  name: BluetoothServiceName;
}
interface NobleCharacteristic extends Noble.Characteristic, HasConnectionManager {
  name: BluetoothCharacteristicName;
}
declare class NobleConnectionManager extends BluetoothConnectionManager {
  #private;
  get bluetoothId(): string;
  get advertisedName(): string | undefined;
  protected hasCharacteristic(characteristicName: BluetoothCharacteristicName): boolean;
  createDfuTransport(type: DfuType): NobleDfuTransport;
  get isConnected(): boolean;
  constructor(noblePeripheral?: NoblePeripheral);
  connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
  disconnect(): Promise<boolean>;
  writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer): Promise<void>;
  get canReconnect(): boolean;
  reconnect(): Promise<boolean>;
  get noblePeripheral(): NoblePeripheral | undefined;
  set noblePeripheral(newNoblePeripheral: NoblePeripheral | undefined);
  onNoblePeripheralConnect(noblePeripheral: NoblePeripheral): Promise<void>;
  onNoblePeripheralDisconnect(noblePeripheral: NoblePeripheral): Promise<void>;
  onNoblePeripheralRssiUpdate(noblePeripheral: NoblePeripheral, rssi: number): Promise<void>;
  onNoblePeripheralServicesDiscover(noblePeripheral: NoblePeripheral, services: NobleService[]): Promise<void>;
  onNobleServiceCharacteristicsDiscover(service: NobleService, characteristics: NobleCharacteristic[]): Promise<void>;
  onNobleCharacteristicData(characteristic: NobleCharacteristic, data: Buffer, isNotification: boolean): void;
  onNobleCharacteristicWrite(characteristic: NobleCharacteristic): void;
  onNobleCharacteristicNotify(characteristic: NobleCharacteristic, isSubscribed: boolean): void;
  remove(): void;
}
declare class UDPConnectionManager extends BaseConnectionManager {
  #private;
  get bluetoothId(): string;
  defaultMtu: number;
  constructor(ipAddress: string, bluetoothId?: string, receivePort?: number);
  get isAvailable(): boolean;
  static type: "udp";
  readonly type: "udp";
  get ipAddress(): string;
  set ipAddress(newIpAddress: string);
  get receivePort(): number | undefined;
  set receivePort(newReceivePort: number | undefined);
  get socket(): dgram.Socket | undefined;
  set socket(newSocket: dgram.Socket | undefined);
  sendSmpMessage(data: ArrayBuffer): Promise<void>;
  sendTxData(data: ArrayBuffer): Promise<void>;
  get mayHaveOtaChannel(): boolean;
  sendOtaMessage(data: ArrayBuffer): Promise<void>;
  connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
  disconnect(): Promise<boolean>;
  get canReconnect(): boolean;
  reconnect(): Promise<boolean>;
  clear(): void;
  remove(): void;
}
type SendClientMessageCallback = (...messages: ClientDeviceMessage[]) => void;
type SendClientConnectMessageCallback = (connectionType?: ClientConnectionType) => void;
declare class ClientConnectionManager extends BaseConnectionManager {
  #private;
  static type: "client";
  readonly type: "client";
  subType?: ClientConnectionType;
  get canUpdateFirmware(): boolean;
  client: Client;
  discoveredDevice: DiscoveredDevice;
  get bluetoothId(): string;
  set bluetoothId(newBluetoothId: string);
  get isConnected(): boolean;
  set isConnected(newIsConnected: boolean);
  get isAvailable(): boolean;
  connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
  disconnect(): Promise<boolean>;
  get canReconnect(): boolean;
  reconnect(): Promise<boolean>;
  sendClientMessage: SendClientMessageCallback;
  sendClientConnectMessage: SendClientConnectMessageCallback;
  sendClientDisconnectMessage: Function;
  sendRequiredDeviceInformationMessage: Function;
  sendSmpMessage(data: ArrayBuffer): Promise<void>;
  sendOtaMessage(data: ArrayBuffer): Promise<void>;
  sendTxData(data: ArrayBuffer): Promise<void>;
  onClientMessage(dataView: DataView<ArrayBuffer>): void;
}
type WebBluetoothLike = {
  requestDevice(options: RequestDeviceOptions): Promise<BluetoothDevice>;
};
interface WebBluetoothDfuTransportOptions {
  type: DfuType;
  /** navigator.bluetooth (or the "webbluetooth" package's bluetooth in Node.js) */
  bluetooth: WebBluetoothLike;
  /**
   * the bootloader's BluetoothDevice, if already known.
   * Legacy DFU bootloaders keep the app's address, so this can be the app's device.
   * Secure DFU bootloaders use a different address, so it's chosen with requestDevice()
   */
  device?: BluetoothDevice;
  /** extra requestDevice filters */
  filters?: BluetoothLEScanFilter[];
  packetSize?: number;
}
declare class WebBluetoothDfuTransport implements DfuTransport {
  #private;
  readonly type: DfuType;
  packetSize: number;
  onControl?: (dataView: DataView) => void;
  onDisconnect?: () => void;
  constructor(options: WebBluetoothDfuTransportOptions);
  get device(): BluetoothDevice | undefined;
  get hasDevice(): boolean;
  get requestDeviceNeedsUserGesture(): boolean;
  get isConnected(): boolean;
  /** Shows the chooser. Needs a user gesture in the browser. The bootloader can show up in the chooser after it opens. */
  requestDevice(): Promise<void>;
  connect(attempts?: number): Promise<void>;
  disconnect(): Promise<void>;
  writeControl(data: Uint8Array): Promise<void>;
  writePacket(data: Uint8Array): Promise<void>;
}
declare class WebBluetoothConnectionManager extends BluetoothConnectionManager {
  #private;
  get bluetoothId(): string;
  protected hasCharacteristic(characteristicName: BluetoothCharacteristicName): boolean;
  createDfuTransport(type: DfuType): WebBluetoothDfuTransport;
  get advertisedName(): string | undefined;
  get device(): BluetoothDevice | undefined;
  set device(newDevice: BluetoothDevice | undefined);
  get server(): BluetoothRemoteGATTServer | undefined;
  get isConnected(): boolean;
  get deviceMap(): Map<BluetoothDevice, WebBluetoothConnectionManager>;
  connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
  disconnect(): Promise<boolean>;
  writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer): Promise<void>;
  /**
   * a device chosen before, not connected now. Whether it's in range is only known by trying (isInRange: the last
   * attempt's result), so it doesn't stop reconnecting: the device may come back in range
   */
  get canReconnect(): boolean;
  reconnect(): Promise<boolean>;
  remove(): void;
}
declare class WebSocketConnectionManager extends BaseConnectionManager {
  #private;
  get bluetoothId(): string;
  defaultMtu: number;
  constructor(ipAddress?: string, bluetoothId?: string);
  get isAvailable(): boolean;
  static type: "webSocket";
  readonly type: "webSocket";
  get webSocket(): WebSocket | undefined;
  set webSocket(newWebSocket: WebSocket | undefined);
  get ipAddress(): string;
  set ipAddress(newIpAddress: string);
  get url(): string;
  connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
  disconnect(): Promise<boolean>;
  get canReconnect(): boolean;
  reconnect(): Promise<boolean>;
  sendSmpMessage(data: ArrayBuffer): Promise<void>;
  sendTxData(data: ArrayBuffer): Promise<void>;
  get mayHaveOtaChannel(): boolean;
  sendOtaMessage(data: ArrayBuffer): Promise<void>;
  remove(): void;
}
export declare const ConnectionManagers: readonly [typeof BluetoothConnectionManager, typeof WebBluetoothConnectionManager, typeof WebSocketConnectionManager, typeof ClientConnectionManager, typeof NobleConnectionManager, typeof UDPConnectionManager];
type ConnectionManager = InstanceType<NonNullable<(typeof ConnectionManagers)[number]>>;
declare class RangeHelper2 {
  #private;
  get updatedAtLeastOnce(): boolean;
  reset(): void;
  update(vector2: Vector2): void;
  getNormalization(vector2: Vector2, weightByRange?: boolean, clampValue?: boolean): Vector2;
  updateAndGetNormalization(vector2: Vector2, weightByRange?: boolean): Vector2;
}
type CenterOfPressure = Vector2;
type PressureSensorPosition = Vector2;
interface PressureSensorValue {
  /** undefined if the device doesn't say where its sensors are */
  position?: PressureSensorPosition;
  rawValue: number;
  /** rawValue, scaled by the device's pressure scalar and divided by the number of sensors */
  scaledValue: number;
  /** scaledValue above the sensor's baseline (what it reads with no weight on it - see PressureData.isCalibrated) */
  truncatedScaledValue: number;
  /** truncatedScaledValue relative to its recent peak (0 to 1) */
  normalizedValue: number;
  /** the sensor's share of scaledSum (0 if there's no center) */
  weightedValue: number;
}
interface PressureData {
  sensors: PressureSensorValue[];
  /** the sum of the sensors' truncatedScaledValues */
  scaledSum: number;
  /** scaledSum relative to its recent peak (0 to 1) */
  normalizedSum: number;
  /**
   * whether the sensors' baselines have been found (they're learned while the foot is unloaded, e.g. between steps -
   * until then they're 0, so a tight shoe's pressure counts as load)
   */
  isCalibrated: boolean;
  /** where the pressure is, from the sensors' positions (if the device has them, and there's enough pressure) */
  center?: CenterOfPressure;
  /** center, normalized by the range it's been in (see autoRange) */
  normalizedCenter?: CenterOfPressure;
}
interface PressureDataEventMessages {
  pressure: {
    pressure: PressureData;
  };
}
interface PressureSensorEventMessages {
  pressureAutoRangeEnabled: {};
  pressureAutoRangeDisabled: {};
  pressureAutoRange: {
    pressureAutoRange: boolean;
  };
}
export declare const DefaultNumberOfPressureSensors = 8;
interface Activity {
  still: boolean;
  walking: boolean;
  running: boolean;
  bicycle: boolean;
  vehicle: boolean;
  tilting: boolean;
}
declare const DeviceOrientations: readonly ["portraitUpright", "landscapeLeft", "portraitUpsideDown", "landscapeRight", "faceUp", "faceDown", "unknown"];
type DeviceOrientation = (typeof DeviceOrientations)[number];
interface MotionSensorDataEventMessages {
  acceleration: {
    acceleration: Vector3;
  };
  gravity: {
    gravity: Vector3;
  };
  linearAcceleration: {
    linearAcceleration: Vector3;
  };
  gyroscope: {
    gyroscope: Vector3;
  };
  magnetometer: {
    magnetometer: Vector3;
  };
  gameRotation: {
    gameRotation: Quaternion;
    gameRotationEuler: Euler;
  };
  rotation: {
    rotation: Quaternion;
    rotationEuler: Euler;
  };
  orientation: {
    orientation: Euler;
  };
  stepDetector: {
    stepDetector: Object;
  };
  stepCounter: {
    stepCounter: number;
  };
  activity: {
    activity: Activity;
  };
  deviceOrientation: {
    deviceOrientation: DeviceOrientation;
  };
  tapDetector: {
    tapDetector: Object;
  };
  gameRotatedLinearAcceleration: {
    gameRotatedLinearAcceleration: Vector3;
  };
  rotatedLinearAcceleration: {
    rotatedLinearAcceleration: Vector3;
  };
  gameRotatedGyroscope: {
    gameRotatedGyroscope: Vector3;
  };
  rotatedGyroscope: {
    rotatedGyroscope: Vector3;
  };
  gameRotatedMagnetometer: {
    gameRotatedMagnetometer: Vector3;
  };
  rotatedMagnetometer: {
    rotatedMagnetometer: Vector3;
  };
  tiltCompensatedGameRotatedGyroscope: {
    tiltCompensatedGameRotatedGyroscope: Vector3;
  };
  tiltCompensatedRotatedGyroscope: {
    tiltCompensatedRotatedGyroscope: Vector3;
  };
  tiltCompensatedGameRotatedLinearAcceleration: {
    tiltCompensatedGameRotatedLinearAcceleration: Vector3;
  };
  tiltCompensatedRotatedLinearAcceleration: {
    tiltCompensatedRotatedLinearAcceleration: Vector3;
  };
  tiltCompensatedGameRotatedMagnetometer: {
    tiltCompensatedGameRotatedMagnetometer: Vector3;
  };
  tiltCompensatedRotatedMagnetometer: {
    tiltCompensatedRotatedMagnetometer: Vector3;
  };
}
interface PpgSensorDataEventMessages {
  ppgGreen: {
    ppgGreen: number[];
  };
  ppgRed: {
    ppgRed: number[];
  };
  ppgIr: {
    ppgIr: number[];
  };
  ppgHeartRate: {
    ppgHeartRate: {
      bpm: number;
      /** [0, 100] */
      quality: number;
    };
  };
  ppgPulseInterval: {
    ppgPulseInterval: {
      /** "Pulse interval (PPI)", ms */
      ppi: number;
      /** [0, 100] */
      quality: number;
    };
  };
  ppgSpo2: {
    ppgSpo2: {
      /** percent */
      spo2: number;
      /** [0, 100] */
      quality: number;
    };
  };
  ppgSpo2R: {
    ppgSpo2R: {
      r: number;
      /** [0, 100] */
      quality: number;
    };
  };
  ppgIsWearing: {
    ppgIsWearing: boolean;
  };
  ppgGreenPerfusion: {
    /** percent % */
    ppgGreenPerfusion: number[];
  };
  ppgRedPerfusion: {
    /** percent % */
    ppgRedPerfusion: number[];
  };
  ppgIrPerfusion: {
    /** percent % */
    ppgIrPerfusion: number[];
  };
}
interface BarometerSensorDataEventMessages {
  barometer: {
    barometer: number;
  };
}
interface Button {
  index: number;
  value: number;
  isDown: boolean;
}
interface ButtonSensorDataEventMessages {
  buttons: {
    buttons: Button[];
  };
}
interface ButtonSensorEventMessages {
  numberOfButtons: {
    numberOfButtons: number;
  };
  button: {
    button: Button;
  };
  buttonDown: {
    button: Button;
  };
  buttonUp: {
    button: Button;
    duration: number;
  };
}
interface Touch {
  index: number;
  value: number;
  isDown: boolean;
}
interface TouchSensorDataEventMessages {
  touches: {
    touches: Touch[];
  };
}
interface TouchSensorEventMessages {
  numberOfTouches: {
    numberOfTouches: number;
  };
  touch: {
    touch: Touch;
  };
  touchDown: {
    touch: Touch;
  };
  touchUp: {
    touch: Touch;
    duration: number;
  };
}
interface Switch {
  index: number;
  value: number;
  isDown: boolean;
}
interface SwitchSensorDataEventMessages {
  switches: {
    switches: Switch[];
  };
}
interface SwitchSensorEventMessages {
  numberOfSwitches: {
    numberOfSwitches: number;
  };
  switch: {
    switch: Switch;
  };
  switchDown: {
    switch: Switch;
  };
  switchUp: {
    switch: Switch;
    duration: number;
  };
}
interface LightSensorDataEventMessages {
  light: {
    /** lux */
    light: number;
  };
}
interface TemperatureSensorDataEventMessages {
  temperature: {
    /** celsius */
    temperature: number;
  };
}
export declare const SensorTypes: readonly ["pressure", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation", "activity", "stepCounter", "stepDetector", "deviceOrientation", "tapDetector", "barometer", "camera", "microphone", "buttons", "touches", "light", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "temperature", "switches", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgIsWearing", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion", "gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer"];
type SensorType = (typeof SensorTypes)[number];
export declare const ContinuousSensorTypes: readonly ["pressure", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation", "barometer", "light", "temperature", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion", "gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer"];
type ContinuousSensorType = (typeof ContinuousSensorTypes)[number];
interface BaseSensorDataEventMessage {
  timestamp: number;
  isLast: boolean;
}
type BaseSensorDataEventMessages = BarometerSensorDataEventMessages & MotionSensorDataEventMessages & PressureDataEventMessages & ButtonSensorDataEventMessages & TouchSensorDataEventMessages & LightSensorDataEventMessages & TrackpadSensorDataEventMessages & TemperatureSensorDataEventMessages & SwitchSensorDataEventMessages & PpgSensorDataEventMessages;
type _SensorDataEventMessages = ExtendInterfaceValues<AddKeysAsPropertyToInterface<BaseSensorDataEventMessages, "sensorType">, BaseSensorDataEventMessage>;
type SensorDataEventMessage = ValueOf<_SensorDataEventMessages>;
interface AnySensorDataEventMessages {
  sensorData: SensorDataEventMessage;
  isLast: boolean;
}
type SensorDataEventMessages = (_SensorDataEventMessages & AnySensorDataEventMessages) & PressureSensorEventMessages & ButtonSensorEventMessages & TouchSensorEventMessages & TrackpadSensorEventMessages & TemperatureSensorDataEventMessages & SwitchSensorEventMessages & PpgSensorDataEventMessages;
interface SensorMetaDataEventMessages {}
type SensorConfiguration = { [sensorType in SensorType]?: number; };
export declare const MaxSensorRate: number;
export declare const SensorRateStep = 5;
interface SensorConfigurationEventMessages {
  getSensorConfiguration: {
    sensorConfiguration: SensorConfiguration;
  };
}
export declare const VibrationWaveformEffects: readonly ["none", "strongClick100", "strongClick60", "strongClick30", "sharpClick100", "sharpClick60", "sharpClick30", "softBump100", "softBump60", "softBump30", "doubleClick100", "doubleClick60", "tripleClick100", "softFuzz60", "strongBuzz100", "alert750ms", "alert1000ms", "strongClick1_100", "strongClick2_80", "strongClick3_60", "strongClick4_30", "mediumClick100", "mediumClick80", "mediumClick60", "sharpTick100", "sharpTick80", "sharpTick60", "shortDoubleClickStrong100", "shortDoubleClickStrong80", "shortDoubleClickStrong60", "shortDoubleClickStrong30", "shortDoubleClickMedium100", "shortDoubleClickMedium80", "shortDoubleClickMedium60", "shortDoubleSharpTick100", "shortDoubleSharpTick80", "shortDoubleSharpTick60", "longDoubleSharpClickStrong100", "longDoubleSharpClickStrong80", "longDoubleSharpClickStrong60", "longDoubleSharpClickStrong30", "longDoubleSharpClickMedium100", "longDoubleSharpClickMedium80", "longDoubleSharpClickMedium60", "longDoubleSharpTick100", "longDoubleSharpTick80", "longDoubleSharpTick60", "buzz100", "buzz80", "buzz60", "buzz40", "buzz20", "pulsingStrong100", "pulsingStrong60", "pulsingMedium100", "pulsingMedium60", "pulsingSharp100", "pulsingSharp60", "transitionClick100", "transitionClick80", "transitionClick60", "transitionClick40", "transitionClick20", "transitionClick10", "transitionHum100", "transitionHum80", "transitionHum60", "transitionHum40", "transitionHum20", "transitionHum10", "transitionRampDownLongSmooth2_100", "transitionRampDownLongSmooth1_100", "transitionRampDownMediumSmooth1_100", "transitionRampDownMediumSmooth2_100", "transitionRampDownShortSmooth1_100", "transitionRampDownShortSmooth2_100", "transitionRampDownLongSharp1_100", "transitionRampDownLongSharp2_100", "transitionRampDownMediumSharp1_100", "transitionRampDownMediumSharp2_100", "transitionRampDownShortSharp1_100", "transitionRampDownShortSharp2_100", "transitionRampUpLongSmooth1_100", "transitionRampUpLongSmooth2_100", "transitionRampUpMediumSmooth1_100", "transitionRampUpMediumSmooth2_100", "transitionRampUpShortSmooth1_100", "transitionRampUpShortSmooth2_100", "transitionRampUpLongSharp1_100", "transitionRampUpLongSharp2_100", "transitionRampUpMediumSharp1_100", "transitionRampUpMediumSharp2_100", "transitionRampUpShortSharp1_100", "transitionRampUpShortSharp2_100", "transitionRampDownLongSmooth1_50", "transitionRampDownLongSmooth2_50", "transitionRampDownMediumSmooth1_50", "transitionRampDownMediumSmooth2_50", "transitionRampDownShortSmooth1_50", "transitionRampDownShortSmooth2_50", "transitionRampDownLongSharp1_50", "transitionRampDownLongSharp2_50", "transitionRampDownMediumSharp1_50", "transitionRampDownMediumSharp2_50", "transitionRampDownShortSharp1_50", "transitionRampDownShortSharp2_50", "transitionRampUpLongSmooth1_50", "transitionRampUpLongSmooth2_50", "transitionRampUpMediumSmooth1_50", "transitionRampUpMediumSmooth2_50", "transitionRampUpShortSmooth1_50", "transitionRampUpShortSmooth2_50", "transitionRampUpLongSharp1_50", "transitionRampUpLongSharp2_50", "transitionRampUpMediumSharp1_50", "transitionRampUpMediumSharp2_50", "transitionRampUpShortSharp1_50", "transitionRampUpShortSharp2_50", "longBuzz100", "smoothHum50", "smoothHum40", "smoothHum30", "smoothHum20", "smoothHum10"];
type VibrationWaveformEffect = (typeof VibrationWaveformEffects)[number];
export declare const VibrationLocations: readonly ["front", "rear", "left", "right"];
type VibrationLocation = (typeof VibrationLocations)[number];
export declare const VibrationTypes: readonly ["waveformEffect", "waveform"];
type VibrationType = (typeof VibrationTypes)[number];
interface VibrationWaveformEffectSegment {
  effect?: VibrationWaveformEffect;
  delay?: number;
  loopCount?: number;
}
interface VibrationWaveformSegment {
  /** in ms */
  duration: number;
  /** [0, 1] */
  amplitude: number;
}
export declare const MaxNumberOfVibrationWaveformEffectSegments = 8;
export declare const MaxVibrationWaveformSegmentDuration = 2550;
export declare const MaxVibrationWaveformEffectSegmentDelay = 1270;
export declare const MaxVibrationWaveformEffectSegmentLoopCount = 3;
export declare const MaxNumberOfVibrationWaveformSegments = 20;
export declare const MaxVibrationWaveformEffectSequenceLoopCount = 6;
interface BaseVibrationConfiguration {
  type: VibrationType;
  locations?: VibrationLocation[];
}
interface VibrationWaveformEffectConfiguration extends BaseVibrationConfiguration {
  type: "waveformEffect";
  segments: VibrationWaveformEffectSegment[];
  loopCount?: number;
}
interface VibrationWaveformConfiguration extends BaseVibrationConfiguration {
  type: "waveform";
  segments: VibrationWaveformSegment[];
}
type VibrationConfiguration = VibrationWaveformEffectConfiguration | VibrationWaveformConfiguration;
/** the channel versions this SDK can use (the device reports its own in "info") */
export declare const OtaChannelVersion = 1;
export declare const OtaStatuses: readonly ["idle", "receiving", "restarting"];
type OtaStatus = (typeof OtaStatuses)[number];
/** why an update failed (the device says) */
export declare const OtaErrors: readonly ["none", "notSupported", "tooBig", "notAnAppImage", "wrongChip", "writeFailed", "invalidImage", "checksumMismatch", "wrongOffset", "notUpdating", "cancelled", "invalidMessage"];
type OtaError = (typeof OtaErrors)[number];
interface OtaInfo {
  /** the channel's version on the device */
  version: number;
  /** the most bytes a block can carry over this connection */
  maxBlockLength: number;
  /** the biggest firmware the device can take (0: it can't be updated) */
  maxLength: number;
  status: OtaStatus;
  /** the device's type, as an index of BW.DeviceTypes */
  deviceType: number;
  name: string;
  firmwareRevision: string;
  softwareRevision: string;
}
declare const FirmwareMessageTypes: readonly ["smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion", "ota"];
type FirmwareMessageType = (typeof FirmwareMessageTypes)[number];
declare const FirmwareEventTypes: readonly ["smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion", "ota", "firmwareImages", "otaInfo", "firmwareUploadProgress", "firmwareStatus", "firmwareUploadComplete"];
type FirmwareEventType = (typeof FirmwareEventTypes)[number];
export declare const FirmwareStatuses: readonly ["idle", "uploading", "uploaded", "pending", "testing", "erasing", "enteringBootloader", "waitingForBootloader", "connectingToBootloader"];
type FirmwareStatus = (typeof FirmwareStatuses)[number];
interface FirmwareImage {
  slot: number;
  active: boolean;
  confirmed: boolean;
  pending: boolean;
  permanent: boolean;
  bootable: boolean;
  version: string;
  hash?: Uint8Array;
  empty?: boolean;
}
interface FirmwareEventMessages {
  smp: {
    dataView: DataView<ArrayBuffer>;
  };
  dfuButtonless: {
    dataView: DataView<ArrayBuffer>;
  };
  legacyDfuControl: {
    dataView: DataView<ArrayBuffer>;
  };
  legacyDfuVersion: {
    legacyDfuVersion: number;
  };
  ota: {
    dataView: DataView<ArrayBuffer>;
  };
  otaInfo: {
    otaInfo: OtaInfo;
  };
  firmwareImages: {
    firmwareImages: FirmwareImage[];
  };
  firmwareUploadProgress: {
    progress: number;
  };
  firmwareStatus: {
    firmwareStatus: FirmwareStatus;
  };
}
type FirmwareEventDispatcher = EventDispatcher<Device, FirmwareEventType, FirmwareEventMessages>;
type SendDfuMessageCallback = (messageType: DfuMessageType, data: ArrayBuffer) => Promise<void>;
interface FirmwareUploadOptions {
  /** defaults to the package's type (.zip) or "smp" (.bin) */
  type?: FirmwareUpdateType;
  signal?: AbortSignal;
  /**
   * dfu/legacyDfu flow control: the bootloader confirms every this many packets
   * (default 12 for dfu like nRF Connect, 10 for legacyDfu). Lowered automatically if packets get dropped
   */
  packetReceiptNotificationInterval?: number;
  /** dfu only: milliseconds to wait after creating each data object before sending it (default 300, like nRF Connect) */
  dataObjectPreparationDelay?: number;
}
declare class FirmwareManager {
  #private;
  sendMessages: SendSmpMessageCallback;
  sendDfuMessage: SendDfuMessageCallback;
  getFirmwareUpdateTypes: () => FirmwareUpdateType[];
  createDfuTransport: (type: DfuType) => DfuTransport | undefined;
  /** resolves when the device disconnects (or times out) */
  waitForDisconnection: (timeout: number) => Promise<void>;
  /** sends a message over the OTA channel (see firmware-update-protocol.md) */
  sendOtaMessage?: (message: ArrayBuffer) => Promise<void> | void;
  /** a lower limit on OTA block lengths than the device's (e.g. a server relay's) */
  getMaxOtaBlockLength?: () => number | undefined;
  /** the device stops/starts reconnecting while it's in its bootloader */
  onDfuStart?: () => void;
  onDfuEnd?: (didSucceed: boolean) => void;
  get firmwareUpdateTypes(): ("smp" | "dfu" | "legacyDfu" | "ota")[];
  /** the preferred way to update the firmware ("smp", "dfu" or "legacyDfu"), if any */
  get firmwareUpdateType(): FirmwareUpdateType | undefined;
  constructor();
  eventDispatcher: FirmwareEventDispatcher;
  get addEventListenter(): <T extends "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "*" | "firmwareUploadComplete">(type: T, listener: (event: ListenerEvent<Device, "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete", FirmwareEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "*" | "firmwareUploadComplete">(type: T, listener: (event: ListenerEvent<Device, "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete", FirmwareEventMessages, T>) => void) => void;
  get waitForEvent(): <T extends "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<Device, "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete", FirmwareEventMessages, T>>;
  parseMessage(messageType: FirmwareMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
  /**
   * - "smp" devices: a .bin (MCUboot image), uploaded to slot 1 (then use testImage/confirmImage/reset)
   * - "ota" devices (ESP32): the app .bin (.pio/build/<env>/firmware.bin), or a merged image (the app is extracted
   *   from it). The device verifies it, restarts into it, and keeps it once a client reconnects (otherwise it rolls
   *   back)
   * - "dfu"/"legacyDfu" devices: a Nordic DFU package (.zip). The device reboots into its bootloader,
   *   which is then connected to and updated. In the browser, call this from a user gesture (e.g. a click):
   *   the Bluetooth chooser opens so you can pick the bootloader ("DfuTarg")
   */
  uploadFirmware(file: FileLike, options?: FirmwareUploadOptions): Promise<void>;
  get status(): "idle" | "uploading" | "uploaded" | "pending" | "testing" | "erasing" | "enteringBootloader" | "waitingForBootloader" | "connectingToBootloader";
  /** what the device said about its OTA channel (undefined until it has, or if it has none) */
  get otaInfo(): OtaInfo | undefined;
  /** the device's last "info" message, as it sent it (for a server to pass on to clients) */
  get otaInfoMessage(): DataView<ArrayBuffer> | undefined;
  clearOta(): void;
  /** asks the device for its OTA channel's info ("otaInfo" event) */
  requestOtaInfo(): Promise<void>;
  /** the connection was lost: an "ota" upload stops (the device keeps its firmware) */
  onDisconnected(): void;
  /** from the legacy DFU "version" characteristic (1 = the app) */
  get legacyDfuVersion(): number | undefined;
  get isUpdatingViaDfu(): boolean;
  /**
   * stop an upload: "ota" cancels it (the device keeps its firmware). "dfu": the device may stay in its bootloader until
   * it times out, or until you upload again
   */
  abortFirmwareUpload(): void;
  get isWaitingForBootloader(): boolean;
  /**
   * While the status is "waitingForBootloader" (browser only): pick the bootloader ("DfuTarg") in the Bluetooth chooser.
   * Call this from a user gesture (e.g. a click)
   */
  connectToBootloader(): Promise<void>;
  get images(): FirmwareImage[];
  getImages(): Promise<void>;
  testImage(imageIndex?: number): Promise<void>;
  eraseImage(): Promise<void>;
  confirmImage(imageIndex?: number): Promise<void>;
  echo(string: string): Promise<void>;
  reset(): Promise<void>;
  get mtu(): number;
  set mtu(newMtu: number);
}
export declare const MicrophoneCommands: readonly ["start", "stop", "vad", "inferencing", "resetConfiguration"];
type MicrophoneCommand = (typeof MicrophoneCommands)[number];
declare const MicrophoneStatuses: readonly ["idle", "streaming", "vad", "inferencing", "disabled"];
type MicrophoneStatus = (typeof MicrophoneStatuses)[number];
export declare const MicrophoneConfigurationTypes: readonly ["sampleRate", "compression", "gain", "vadSensitivity", "vadHangover"];
type MicrophoneConfigurationType = (typeof MicrophoneConfigurationTypes)[number];
/** how the device encodes its samples: 16-bit, 8-bit mu-law, or 4-bit IMA ADPCM */
export declare const MicrophoneCompressions: readonly ["none", "mulaw", "adpcm"];
type MicrophoneCompression = (typeof MicrophoneCompressions)[number];
/**
 * how readily voice detection (the "vad" command) calls a sound voice: "high" catches quieter speech and also more
 * noise, "veryLow" ignores more noise and can miss quiet speech
 */
export declare const MicrophoneVadSensitivities: readonly ["high", "medium", "low", "veryLow"];
type MicrophoneVadSensitivity = (typeof MicrophoneVadSensitivities)[number];
export declare const MicrophoneInformationTypes: readonly ["sampleRates", "compressions", "vad", "gainRange", "resetConfiguration", "vadSensitivities", "vadHangoverRange"];
type MicrophoneInformationType = (typeof MicrophoneInformationTypes)[number];
type MicrophoneConfiguration = {
  /** Hz (one of microphoneInformation.sampleRates) */
  sampleRate?: number;
  /** one of microphoneInformation.compressions */
  compression?: MicrophoneCompression;
  /** the device's gain in dB, in 0.5dB steps (within microphoneInformation.gainRange) */
  gain?: number;
  /** how readily voice detection calls a sound voice (one of microphoneInformation.vadSensitivities). Applies right away */
  vadSensitivity?: MicrophoneVadSensitivity;
  /**
   * ms voice detection waits after speech stops before it ends (within microphoneInformation.vadHangoverRange): longer
   * keeps short pauses in one clip. Applies right away
   */
  vadHangover?: number;
};
/** what the device's microphone can do (anything it doesn't say is left out) */
type MicrophoneInformation = {
  /** Hz */
  sampleRates?: number[];
  compressions?: MicrophoneCompression[];
  /** whether it can detect voice (the "vad" command) */
  vad?: boolean;
  /** dB */
  gainRange?: {
    min: number;
    max: number;
  };
  /** whether resetMicrophoneConfiguration() is available */
  resetConfiguration?: boolean;
  /** the vadSensitivity values it takes */
  vadSensitivities?: MicrophoneVadSensitivity[];
  /** ms (vadHangover) */
  vadHangoverRange?: {
    min: number;
    max: number;
  };
};
interface MicrophoneRecordingConfiguration {
  sampleOffset: number;
  microphoneConfiguration: Readonly<MicrophoneConfiguration>;
}
interface MicrophoneEventMessages {
  microphoneStatus: {
    microphoneStatus: MicrophoneStatus;
    previousMicrophoneStatus: MicrophoneStatus;
  };
  getMicrophoneConfiguration: {
    microphoneConfiguration: MicrophoneConfiguration;
  };
  getMicrophoneInformation: {
    microphoneInformation: MicrophoneInformation;
  };
  microphoneData: {
    samples: Float32Array;
    sampleRate: number;
    /** samples missing right before this packet (lost packets, fifo overruns, or VAD silence) */
    skippedSamples: number;
    /** the microphone's configuration for this packet (how it was recorded and sent) */
    microphoneConfiguration: Readonly<MicrophoneConfiguration>;
  };
  isRecordingMicrophone: {
    isRecordingMicrophone: boolean;
  };
  microphoneRecording: {
    samples: Float32Array;
    /** the recording's rate (its first samples' rate: later samples at another rate are resampled to it) */
    sampleRate: number;
    /**
     * the microphone's configurations during the recording: each from its sampleOffset (in the recording's samples)
     * on - one, at 0, unless the configuration changed while recording
     */
    microphoneConfigurations: MicrophoneRecordingConfiguration[];
    blob: Blob;
    url: string;
    _url?: string;
  };
  startRecordingMicrophone: {};
  stopRecordingMicrophone: {};
}
export declare const LedTypes: readonly ["digitalSingle", "analogSingle", "digitalRGB", "analogRGB"];
type LedType = (typeof LedTypes)[number];
export declare const LedValueTypes: readonly ["color", "brightness"];
type LedValueType = (typeof LedValueTypes)[number];
type LedValue = DisplayColorRGB | number;
type Led = {
  index: number;
  type: LedType;
  color: DisplayColorRGB;
  maxColor: DisplayColorRGB;
  isSingle: boolean;
  isRGB: boolean;
  isAnalog: boolean;
  isDigital: boolean;
};
interface LedEventMessages {
  getLedInformation: {
    leds: Led[];
  };
  setLed: {
    ledIndex: number;
    led: Led;
  };
}
interface LedColorConfiguration {
  index: number;
  color: DisplayColorRGBOrString;
}
interface LedBrightnessConfiguration {
  index: number;
  brightness: number;
}
type LedConfiguration = LedColorConfiguration | LedBrightnessConfiguration;
export declare const DeviceEventTypes: readonly ["connectionMessage", "notConnected", "connecting", "connected", "disconnecting", "incompatible", "connectionStatus", "isConnected", "rx", "tx", "batteryLevel", "isCharging", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "getRequiredInformation", "isAuthenticated", "manufacturerName", "modelNumber", "hardwareRevision", "firmwareRevision", "softwareRevision", "pnpId", "serialNumber", "deviceInformation", "getSensorConfiguration", "setSensorConfiguration", "getSensorPositions", "getSensorScalars", "sensorData", "pressure", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation", "activity", "stepCounter", "stepDetector", "deviceOrientation", "tapDetector", "barometer", "camera", "microphone", "buttons", "touches", "light", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "temperature", "switches", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgIsWearing", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion", "gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer", "pressureAutoRangeEnabled", "pressureAutoRangeDisabled", "pressureAutoRange", "numberOfButtons", "button", "buttonDown", "buttonUp", "numberOfTouches", "touch", "touchDown", "touchUp", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "getTrackpadInformation", "trackpadInformation", "trackpadBitmap", "trackpadTouch", "trackpadTouchMovement", "trackpadTouchPosition", "trackpadGesture", "trackpadTouchStrength", "trackpadTouchArea", "trackpadHeatmap", "trackpadTouchDown", "trackpadTouchUp", "trackpadTap", "trackpadSwipe", "trackpadSwipeLeft", "trackpadSwipeRight", "trackpadSwipeUp", "trackpadSwipeDown", "numberOfSwitches", "switch", "switchDown", "switchUp", "ppgWearing", "ppgNotWearing", "getVibrationLocations", "triggerVibration", "getFileTransferInformation", "getFileTransferConfiguration", "setFileTransferConfiguration", "fileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "fileTransferProgress", "fileTransferComplete", "fileReceived", "fileSent", "getTfliteInformation", "tfliteStatus", "getTfliteModel", "getTfliteConfiguration", "setTfliteConfiguration", "tfliteInference", "isWifiAvailable", "getWifiConfiguration", "setWifiConfiguration", "wifiStatus", "ipAddress", "isWifiConnected", "cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "getCameraInformation", "cameraImageProgress", "cameraImage", "cameraImageIncomplete", "isRecordingCamera", "startRecordingCamera", "stopRecordingCamera", "cameraRecording", "autoPicture", "microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "getMicrophoneInformation", "isRecordingMicrophone", "startRecordingMicrophone", "stopRecordingMicrophone", "microphoneRecording", "isDisplayAvailable", "displayStatus", "getDisplayInformation", "displayCommand", "getDisplayConfiguration", "setDisplayConfiguration", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "displayContextState", "displayColor", "displayColorOpacity", "displayOpacity", "displaySpriteSheetUploadStart", "displaySpriteSheetUploadProgress", "displaySpriteSheetUploadComplete", "displayDraw", "getSensorCounts", "getSensorSizes", "getLedInformation", "setLeds", "clearLeds", "setLed", "smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion", "ota", "firmwareImages", "otaInfo", "firmwareUploadProgress", "firmwareStatus", "firmwareUploadComplete"];
type DeviceEventType = (typeof DeviceEventTypes)[number];
interface DeviceEventMessages extends DeviceConnectionStatusEventMessages, DeviceInformationEventMessages, InformationEventMessages, SensorDataEventMessages, SensorConfigurationEventMessages, TfliteEventMessages, FileTransferEventMessages, WifiEventMessages, CameraEventMessages, MicrophoneEventMessages, DisplayEventMessages, SensorMetaDataEventMessages, LedEventMessages, FirmwareEventMessages {
  batteryLevel: {
    batteryLevel: number;
  };
  connectionMessage: {
    messageType: ConnectionMessageType;
    dataView: DataView<ArrayBuffer>;
  };
}
type SendMessagesCallback<MessageType extends string> = (messages?: {
  type: MessageType;
  data?: ArrayBuffer;
}[], sendImmediately?: boolean) => Promise<void>;
type SendSmpMessageCallback = (data: ArrayBuffer) => Promise<void>;
type DeviceEventDispatcherTypes = EventDispatcherTypes<Device, DeviceEventType, DeviceEventMessages>;
type DeviceEvent = DeviceEventDispatcherTypes["Event"];
type DeviceEventMap = DeviceEventDispatcherTypes["EventMap"];
type DeviceEventListenerMap = DeviceEventDispatcherTypes["EventListenerMap"];
type BoundDeviceEventListeners = DeviceEventDispatcherTypes["BoundEventListeners"];
declare class Device {
  #private;
  private static OnDevice;
  private static OnDeviceConnectionStatusUpdated;
  get bluetoothId(): string | undefined;
  get isAvailable(): boolean | undefined;
  constructor();
  get addEventListener(): <T extends "connecting" | "connected" | "disconnecting" | "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "batteryLevel" | "connectionMessage" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "manufacturerName" | "modelNumber" | "softwareRevision" | "hardwareRevision" | "firmwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "isCharging" | "getMtu" | "getId" | "getName" | "getType" | "getCurrentTime" | "isAuthenticated" | "sensorData" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "getTrackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "getSensorConfiguration" | "getTfliteInformation" | "tfliteStatus" | "getTfliteModel" | "getTfliteConfiguration" | "tfliteInference" | "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "isWifiAvailable" | "getWifiConfiguration" | "wifiStatus" | "isWifiConnected" | "ipAddress" | "cameraStatus" | "getCameraConfiguration" | "getCameraInformation" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "cameraRecording" | "autoPicture" | "startRecordingCamera" | "stopRecordingCamera" | "microphoneStatus" | "getMicrophoneConfiguration" | "getMicrophoneInformation" | "microphoneData" | "isRecordingMicrophone" | "microphoneRecording" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "isDisplayAvailable" | "displayStatus" | "getDisplayInformation" | "getDisplayConfiguration" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displayReady" | "getDisplaySpriteSheetName" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "displayContextCommands" | "getLedInformation" | "setLed" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "*" | "rx" | "tx" | "setName" | "setType" | "setCurrentTime" | "getRequiredInformation" | "setSensorConfiguration" | "getSensorPositions" | "getSensorScalars" | "camera" | "microphone" | "ppgWearing" | "ppgNotWearing" | "getVibrationLocations" | "triggerVibration" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock" | "setTfliteConfiguration" | "setWifiConfiguration" | "cameraCommand" | "setCameraConfiguration" | "cameraData" | "microphoneCommand" | "setMicrophoneConfiguration" | "displayCommand" | "setDisplayConfiguration" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "getSensorCounts" | "getSensorSizes" | "setLeds" | "clearLeds" | "firmwareUploadComplete">(type: T, listener: (event: ListenerEvent<Device, "connecting" | "connected" | "disconnecting" | "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "batteryLevel" | "connectionMessage" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "manufacturerName" | "modelNumber" | "softwareRevision" | "hardwareRevision" | "firmwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "isCharging" | "getMtu" | "getId" | "getName" | "getType" | "getCurrentTime" | "isAuthenticated" | "sensorData" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "getTrackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "getSensorConfiguration" | "getTfliteInformation" | "tfliteStatus" | "getTfliteModel" | "getTfliteConfiguration" | "tfliteInference" | "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "isWifiAvailable" | "getWifiConfiguration" | "wifiStatus" | "isWifiConnected" | "ipAddress" | "cameraStatus" | "getCameraConfiguration" | "getCameraInformation" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "cameraRecording" | "autoPicture" | "startRecordingCamera" | "stopRecordingCamera" | "microphoneStatus" | "getMicrophoneConfiguration" | "getMicrophoneInformation" | "microphoneData" | "isRecordingMicrophone" | "microphoneRecording" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "isDisplayAvailable" | "displayStatus" | "getDisplayInformation" | "getDisplayConfiguration" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displayReady" | "getDisplaySpriteSheetName" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "displayContextCommands" | "getLedInformation" | "setLed" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "rx" | "tx" | "setName" | "setType" | "setCurrentTime" | "getRequiredInformation" | "setSensorConfiguration" | "getSensorPositions" | "getSensorScalars" | "camera" | "microphone" | "ppgWearing" | "ppgNotWearing" | "getVibrationLocations" | "triggerVibration" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock" | "setTfliteConfiguration" | "setWifiConfiguration" | "cameraCommand" | "setCameraConfiguration" | "cameraData" | "microphoneCommand" | "setMicrophoneConfiguration" | "displayCommand" | "setDisplayConfiguration" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "getSensorCounts" | "getSensorSizes" | "setLeds" | "clearLeds" | "firmwareUploadComplete", DeviceEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "connecting" | "connected" | "disconnecting" | "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "batteryLevel" | "connectionMessage" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "manufacturerName" | "modelNumber" | "softwareRevision" | "hardwareRevision" | "firmwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "isCharging" | "getMtu" | "getId" | "getName" | "getType" | "getCurrentTime" | "isAuthenticated" | "sensorData" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "getTrackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "getSensorConfiguration" | "getTfliteInformation" | "tfliteStatus" | "getTfliteModel" | "getTfliteConfiguration" | "tfliteInference" | "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "isWifiAvailable" | "getWifiConfiguration" | "wifiStatus" | "isWifiConnected" | "ipAddress" | "cameraStatus" | "getCameraConfiguration" | "getCameraInformation" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "cameraRecording" | "autoPicture" | "startRecordingCamera" | "stopRecordingCamera" | "microphoneStatus" | "getMicrophoneConfiguration" | "getMicrophoneInformation" | "microphoneData" | "isRecordingMicrophone" | "microphoneRecording" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "isDisplayAvailable" | "displayStatus" | "getDisplayInformation" | "getDisplayConfiguration" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displayReady" | "getDisplaySpriteSheetName" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "displayContextCommands" | "getLedInformation" | "setLed" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "*" | "rx" | "tx" | "setName" | "setType" | "setCurrentTime" | "getRequiredInformation" | "setSensorConfiguration" | "getSensorPositions" | "getSensorScalars" | "camera" | "microphone" | "ppgWearing" | "ppgNotWearing" | "getVibrationLocations" | "triggerVibration" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock" | "setTfliteConfiguration" | "setWifiConfiguration" | "cameraCommand" | "setCameraConfiguration" | "cameraData" | "microphoneCommand" | "setMicrophoneConfiguration" | "displayCommand" | "setDisplayConfiguration" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "getSensorCounts" | "getSensorSizes" | "setLeds" | "clearLeds" | "firmwareUploadComplete">(type: T, listener: (event: ListenerEvent<Device, "connecting" | "connected" | "disconnecting" | "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "batteryLevel" | "connectionMessage" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "manufacturerName" | "modelNumber" | "softwareRevision" | "hardwareRevision" | "firmwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "isCharging" | "getMtu" | "getId" | "getName" | "getType" | "getCurrentTime" | "isAuthenticated" | "sensorData" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "getTrackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "getSensorConfiguration" | "getTfliteInformation" | "tfliteStatus" | "getTfliteModel" | "getTfliteConfiguration" | "tfliteInference" | "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "isWifiAvailable" | "getWifiConfiguration" | "wifiStatus" | "isWifiConnected" | "ipAddress" | "cameraStatus" | "getCameraConfiguration" | "getCameraInformation" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "cameraRecording" | "autoPicture" | "startRecordingCamera" | "stopRecordingCamera" | "microphoneStatus" | "getMicrophoneConfiguration" | "getMicrophoneInformation" | "microphoneData" | "isRecordingMicrophone" | "microphoneRecording" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "isDisplayAvailable" | "displayStatus" | "getDisplayInformation" | "getDisplayConfiguration" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displayReady" | "getDisplaySpriteSheetName" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "displayContextCommands" | "getLedInformation" | "setLed" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "rx" | "tx" | "setName" | "setType" | "setCurrentTime" | "getRequiredInformation" | "setSensorConfiguration" | "getSensorPositions" | "getSensorScalars" | "camera" | "microphone" | "ppgWearing" | "ppgNotWearing" | "getVibrationLocations" | "triggerVibration" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock" | "setTfliteConfiguration" | "setWifiConfiguration" | "cameraCommand" | "setCameraConfiguration" | "cameraData" | "microphoneCommand" | "setMicrophoneConfiguration" | "displayCommand" | "setDisplayConfiguration" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "getSensorCounts" | "getSensorSizes" | "setLeds" | "clearLeds" | "firmwareUploadComplete", DeviceEventMessages, T>) => void) => void;
  get waitForEvent(): <T extends "connecting" | "connected" | "disconnecting" | "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "batteryLevel" | "connectionMessage" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "manufacturerName" | "modelNumber" | "softwareRevision" | "hardwareRevision" | "firmwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "isCharging" | "getMtu" | "getId" | "getName" | "getType" | "getCurrentTime" | "isAuthenticated" | "sensorData" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "getTrackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "getSensorConfiguration" | "getTfliteInformation" | "tfliteStatus" | "getTfliteModel" | "getTfliteConfiguration" | "tfliteInference" | "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "isWifiAvailable" | "getWifiConfiguration" | "wifiStatus" | "isWifiConnected" | "ipAddress" | "cameraStatus" | "getCameraConfiguration" | "getCameraInformation" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "cameraRecording" | "autoPicture" | "startRecordingCamera" | "stopRecordingCamera" | "microphoneStatus" | "getMicrophoneConfiguration" | "getMicrophoneInformation" | "microphoneData" | "isRecordingMicrophone" | "microphoneRecording" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "isDisplayAvailable" | "displayStatus" | "getDisplayInformation" | "getDisplayConfiguration" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displayReady" | "getDisplaySpriteSheetName" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "displayContextCommands" | "getLedInformation" | "setLed" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "rx" | "tx" | "setName" | "setType" | "setCurrentTime" | "getRequiredInformation" | "setSensorConfiguration" | "getSensorPositions" | "getSensorScalars" | "camera" | "microphone" | "ppgWearing" | "ppgNotWearing" | "getVibrationLocations" | "triggerVibration" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock" | "setTfliteConfiguration" | "setWifiConfiguration" | "cameraCommand" | "setCameraConfiguration" | "cameraData" | "microphoneCommand" | "setMicrophoneConfiguration" | "displayCommand" | "setDisplayConfiguration" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "getSensorCounts" | "getSensorSizes" | "setLeds" | "clearLeds" | "firmwareUploadComplete">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<Device, "connecting" | "connected" | "disconnecting" | "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "batteryLevel" | "connectionMessage" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "manufacturerName" | "modelNumber" | "softwareRevision" | "hardwareRevision" | "firmwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "isCharging" | "getMtu" | "getId" | "getName" | "getType" | "getCurrentTime" | "isAuthenticated" | "sensorData" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "getTrackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "getSensorConfiguration" | "getTfliteInformation" | "tfliteStatus" | "getTfliteModel" | "getTfliteConfiguration" | "tfliteInference" | "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "isWifiAvailable" | "getWifiConfiguration" | "wifiStatus" | "isWifiConnected" | "ipAddress" | "cameraStatus" | "getCameraConfiguration" | "getCameraInformation" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "cameraRecording" | "autoPicture" | "startRecordingCamera" | "stopRecordingCamera" | "microphoneStatus" | "getMicrophoneConfiguration" | "getMicrophoneInformation" | "microphoneData" | "isRecordingMicrophone" | "microphoneRecording" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "isDisplayAvailable" | "displayStatus" | "getDisplayInformation" | "getDisplayConfiguration" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displayReady" | "getDisplaySpriteSheetName" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "displayContextCommands" | "getLedInformation" | "setLed" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "rx" | "tx" | "setName" | "setType" | "setCurrentTime" | "getRequiredInformation" | "setSensorConfiguration" | "getSensorPositions" | "getSensorScalars" | "camera" | "microphone" | "ppgWearing" | "ppgNotWearing" | "getVibrationLocations" | "triggerVibration" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock" | "setTfliteConfiguration" | "setWifiConfiguration" | "cameraCommand" | "setCameraConfiguration" | "cameraData" | "microphoneCommand" | "setMicrophoneConfiguration" | "displayCommand" | "setDisplayConfiguration" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "getSensorCounts" | "getSensorSizes" | "setLeds" | "clearLeds" | "firmwareUploadComplete", DeviceEventMessages, T>>;
  get removeEventListeners(): <T extends "connecting" | "connected" | "disconnecting" | "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "batteryLevel" | "connectionMessage" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "manufacturerName" | "modelNumber" | "softwareRevision" | "hardwareRevision" | "firmwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "isCharging" | "getMtu" | "getId" | "getName" | "getType" | "getCurrentTime" | "isAuthenticated" | "sensorData" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "getTrackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "getSensorConfiguration" | "getTfliteInformation" | "tfliteStatus" | "getTfliteModel" | "getTfliteConfiguration" | "tfliteInference" | "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "isWifiAvailable" | "getWifiConfiguration" | "wifiStatus" | "isWifiConnected" | "ipAddress" | "cameraStatus" | "getCameraConfiguration" | "getCameraInformation" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "cameraRecording" | "autoPicture" | "startRecordingCamera" | "stopRecordingCamera" | "microphoneStatus" | "getMicrophoneConfiguration" | "getMicrophoneInformation" | "microphoneData" | "isRecordingMicrophone" | "microphoneRecording" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "isDisplayAvailable" | "displayStatus" | "getDisplayInformation" | "getDisplayConfiguration" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displayReady" | "getDisplaySpriteSheetName" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "displayContextCommands" | "getLedInformation" | "setLed" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "*" | "rx" | "tx" | "setName" | "setType" | "setCurrentTime" | "getRequiredInformation" | "setSensorConfiguration" | "getSensorPositions" | "getSensorScalars" | "camera" | "microphone" | "ppgWearing" | "ppgNotWearing" | "getVibrationLocations" | "triggerVibration" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock" | "setTfliteConfiguration" | "setWifiConfiguration" | "cameraCommand" | "setCameraConfiguration" | "cameraData" | "microphoneCommand" | "setMicrophoneConfiguration" | "displayCommand" | "setDisplayConfiguration" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "getSensorCounts" | "getSensorSizes" | "setLeds" | "clearLeds" | "firmwareUploadComplete">(type: T) => void;
  removeAllEventListeners(): void;
  get connectionManager(): ConnectionManager | undefined;
  set connectionManager(newConnectionManager: ConnectionManager | undefined);
  /**
   * whether the device takes commands and settings - a device that requires authentication (REQUIRE_AUTH in its firmware)
   * ignores them until it's authenticated, so the SDK throws instead of sending them (they'd never be answered)
   */
  get isAuthenticated(): boolean;
  private sendTxMessages;
  connect(options?: ConnectOptions): Promise<boolean | undefined>;
  get isConnected(): boolean;
  /**
   * @private the message types the device sent as its required information (what a server passes on to its clients,
   * with their latest values)
   */
  get _requiredInformationMessageTypes(): ReadonlySet<ConnectionMessageType>;
  /** the default connectionTimeout (ms) for new devices */
  static get DefaultConnectionTimeout(): number;
  static set DefaultConnectionTimeout(newDefaultConnectionTimeout: number);
  /**
   * How long (ms) setting up a connection may take once the device is reached (not counting the time in the
   * browser's device chooser): the device's information has to arrive. If it doesn't (eg firmware that doesn't answer
   * one of the messages), the connection is closed with a warning naming what didn't arrive, and connect() resolves
   * false - instead of staying "connecting" forever. 0: no limit
   */
  connectionTimeout: number;
  get canReconnect(): boolean | undefined;
  reconnect(): Promise<boolean | undefined>;
  static CanConnect(): Promise<boolean>;
  static Connect(options?: ConnectOptions): Promise<Device | undefined>;
  static get ReconnectOnDisconnection(): boolean;
  static set ReconnectOnDisconnection(newReconnectOnDisconnection: boolean);
  get reconnectOnDisconnection(): boolean;
  set reconnectOnDisconnection(newReconnectOnDisconnection: boolean);
  get connectionType(): "udp" | "webSocket" | "bluetooth" | "client" | "none";
  disconnect(): Promise<void>;
  toggleConnection(options: ConnectOptions): Promise<void>;
  toggleConnection(reconnect?: boolean): Promise<void>;
  /**
   * "incompatible": the device is reached, but uses another protocol version - only its firmware can be updated
   * (see device.outdated). It's not connected (isConnected is false)
   */
  get connectionStatus(): DeviceConnectionStatus;
  get isConnectionBusy(): boolean;
  get connectionAbortSignal(): AbortSignal;
  get connectionAbortSignalObject(): EventDispatcherOptions;
  _onRemoteConnectionMessageSent(messageType: ConnectionMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
  latestConnectionMessages: Map<ConnectionMessageType, DataView>;
  /**
   * The version of the protocol the device's firmware uses (its softwareRevision), to compare with this SDK's
   * (BW.ProtocolVersion). Undefined until it's known, or if the device doesn't report a number
   */
  get protocolVersion(): number | undefined;
  /** whether the device and this SDK use the same protocol version (undefined until it's known) */
  get isProtocolCompatible(): boolean | undefined;
  /**
   * Which side to update when the protocol versions differ: "firmware" (the device's is older than this SDK's) or
   * "sdk" (the device's is newer). Undefined when they match or aren't known yet
   */
  get outdated(): "firmware" | "sdk" | undefined;
  get deviceInformation(): DeviceInformation;
  get batteryLevel(): number;
  private _informationManager;
  get id(): string;
  /** true only while it's charging (false if the device can't tell: see chargingStatus) */
  get isCharging(): boolean;
  /**
   * "charging", "notCharging", "notSupported" (the device can't tell, eg no charger chip it can ask) or "unknown" (it
   * doesn't know yet). Updated with the "isCharging" event
   */
  get chargingStatus(): "notCharging" | "charging" | "notSupported" | "unknown";
  get name(): string;
  get setName(): (newName: string) => Promise<void>;
  get type(): "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "generic" | "leftRing" | "rightRing";
  get setType(): (newType: DeviceType) => Promise<void>;
  get isInsole(): boolean;
  get isGlove(): boolean;
  get isRing(): boolean;
  get isGlasses(): boolean;
  get isGeneric(): boolean;
  get side(): "left" | "right";
  get mtu(): number;
  get sensorTypes(): SensorType[];
  get continuousSensorTypes(): ("barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "light" | "temperature" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion")[];
  get sensorScalars(): Map<"barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "camera" | "microphone", number>;
  get sensorCounts(): Map<"barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "camera" | "microphone", number>;
  /**
   * the size in mm of each instance of each sensor type that has them, by index: e.g. `get("pressure")[0]` for all the
   * pressure sensors (their positions are relative to it), or `get("trackpadTouches")[trackpadIndex]` for a trackpad
   */
  get sensorSizes(): Map<"barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "camera" | "microphone", Size2[]>;
  get sensorConfiguration(): SensorConfiguration;
  get setSensorConfiguration(): (newSensorConfiguration: SensorConfiguration, clearRest?: boolean, sendImmediately?: boolean) => Promise<void>;
  get toggleSensor(): (sensorType: SensorType, sensorRate: number, clearRest?: boolean, sendImmediately?: boolean) => Promise<void>;
  get availableSensorTypes(): ("barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "camera" | "microphone")[];
  get hasSensorType(): (sensorType: SensorType) => boolean;
  get hasSensorTypes(): (sensorTypes: SensorType[]) => boolean;
  get getLatestMessage(): <K extends "connecting" | "connected" | "disconnecting" | "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "barometer" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "stepDetector" | "stepCounter" | "activity" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "pressure" | "buttons" | "touches" | "light" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "temperature" | "switches" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "batteryLevel" | "connectionMessage" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "manufacturerName" | "modelNumber" | "softwareRevision" | "hardwareRevision" | "firmwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "isCharging" | "getMtu" | "getId" | "getName" | "getType" | "getCurrentTime" | "isAuthenticated" | "sensorData" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "getTrackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "getSensorConfiguration" | "getTfliteInformation" | "tfliteStatus" | "getTfliteModel" | "getTfliteConfiguration" | "tfliteInference" | "getFileTransferInformation" | "getFileTransferConfiguration" | "fileTransferStatus" | "getFileBlock" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileBytesTransferred" | "isWifiAvailable" | "getWifiConfiguration" | "wifiStatus" | "isWifiConnected" | "ipAddress" | "cameraStatus" | "getCameraConfiguration" | "getCameraInformation" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "cameraRecording" | "autoPicture" | "startRecordingCamera" | "stopRecordingCamera" | "microphoneStatus" | "getMicrophoneConfiguration" | "getMicrophoneInformation" | "microphoneData" | "isRecordingMicrophone" | "microphoneRecording" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "isDisplayAvailable" | "displayStatus" | "getDisplayInformation" | "getDisplayConfiguration" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displayReady" | "getDisplaySpriteSheetName" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "displayContextCommands" | "getLedInformation" | "setLed" | "otaInfo" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "rx" | "tx" | "setName" | "setType" | "setCurrentTime" | "getRequiredInformation" | "setSensorConfiguration" | "getSensorPositions" | "getSensorScalars" | "camera" | "microphone" | "ppgWearing" | "ppgNotWearing" | "getVibrationLocations" | "triggerVibration" | "setFileTransferConfiguration" | "fileTransferCommand" | "setFileBlock" | "setTfliteConfiguration" | "setWifiConfiguration" | "cameraCommand" | "setCameraConfiguration" | "cameraData" | "microphoneCommand" | "setMicrophoneConfiguration" | "displayCommand" | "setDisplayConfiguration" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "getSensorCounts" | "getSensorSizes" | "setLeds" | "clearLeds" | "firmwareUploadComplete">(type: K) => DeviceEventMessages[K] | undefined;
  clearSensorConfiguration(): Promise<void>;
  static get ClearSensorConfigurationOnLeave(): boolean;
  static set ClearSensorConfigurationOnLeave(newClearSensorConfigurationOnLeave: boolean);
  get clearSensorConfigurationOnLeave(): boolean;
  set clearSensorConfigurationOnLeave(newClearSensorConfigurationOnLeave: boolean);
  get numberOfPressureSensors(): number;
  get pressureSensorPositions(): Vector2[];
  get autoPressureRange(): boolean;
  get setPressureAutoRange(): (newAutoRange: boolean) => void;
  get togglePressureAutoRange(): () => void;
  get resetPressureRange(): () => void;
  get hasButtons(): boolean;
  get numberOfButtons(): number;
  get hasTouches(): boolean;
  get numberOfTouches(): number;
  get hasSwitches(): boolean;
  get numberOfSwitches(): number;
  get numberOfGreenPPGSensors(): number;
  get numberOfRedPPGSensors(): number;
  get numberOfIrPPGSensors(): number;
  get vibrationLocations(): ("left" | "right" | "front" | "rear")[];
  get hasVibration(): boolean;
  get triggerVibration(): {
    (vibrationConfiguration: VibrationConfiguration, sendImmediately?: boolean): Promise<void>;
    (vibrationConfigurations: VibrationConfiguration[], sendImmediately?: boolean): Promise<void>;
  };
  /** @private (for the server) */
  get _firmwareManager(): FirmwareManager;
  get _fileTransferManager(): FileTransferManager;
  /**
   * The latest of a message, for a server's new client: messages that are pieces of state (settings and information,
   * which the device can send in parts - e.g. a "set" reply has only what changed) are built from the current state,
   * as one whole message; the others are the last one the device sent
   */
  _getLatestConnectionMessage(messageType: ConnectionMessageType): DataView<ArrayBufferLike> | undefined;
  get fileTypes(): ("cameraImage" | "tflite" | "spriteSheet")[];
  get maxFileLength(): number;
  /** send files LZ4-compressed when the device accepts their type compressed and it saves at least 10% (default true) */
  get compressFiles(): boolean;
  set compressFiles(compressFiles: boolean);
  /** the compressions the device can take each of its file types in (e.g. { spriteSheet: ["none", "lz4"] }) */
  get fileTypeCompressions(): Readonly<Partial<Record<"cameraImage" | "tflite" | "spriteSheet", ("none" | "lz4")[]>>>;
  /** the current (or last) file transfer's configuration (its length and checksum are of the bytes transferred) */
  get fileTransferConfiguration(): FileTransferConfiguration;
  get validFileTypes(): ("cameraImage" | "tflite" | "spriteSheet")[];
  sendFile(fileType: FileType, file: FileLike): Promise<boolean>;
  receiveFile(fileType: FileType): Promise<boolean>;
  get fileTransferStatus(): "idle" | "sending" | "receiving";
  cancelFileTransfer(): void;
  private get _tfliteManager();
  /** whether the device can run models (from its tflite information) */
  get isTfliteAvailable(): boolean;
  /** what the device can run: sensor types, audio features, fft lengths, operators, memory... */
  get tfliteInformation(): TfliteInformation | undefined;
  /** "ready", or why the device's model can't be used */
  get tfliteStatus(): "noModel" | "ready" | "invalidModel" | "noMetadata" | "invalidMetadata" | "unsupportedSensorType" | "unsupportedSampleRate" | "unsupportedPreprocessing" | "unsupportedOperator" | "arenaTooSmall" | "inputMismatch" | "outputMismatch";
  get tfliteIsReady(): boolean;
  /** the device's model's metadata (sensor types, classes, preprocessing...), when it's ready */
  get tfliteModel(): TfliteModelMetadata | undefined;
  get tfliteName(): string | undefined;
  get tfliteClasses(): string[] | undefined;
  get tfliteTask(): "classification" | "regression" | undefined;
  get tfliteSensorTypes(): ("acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "pressure" | "camera" | "microphone")[];
  /** the device's sensor types that models can use */
  get allowedTfliteSensorTypes(): ("acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "pressure" | "camera" | "microphone")[];
  /**
   * Uploads a model that has "bw_tflite" metadata (or pass { metadata } to embed it), and resolves once the device
   * has loaded it. Throws a TfliteModelError if the device couldn't run it.
   */
  get uploadTfliteModel(): (file: FileLike, options?: TfliteUploadOptions) => Promise<"ready">;
  /** checks a model against what this device supports, without uploading it */
  get validateTfliteModel(): (model: ArrayBuffer | ArrayBufferView, metadata?: TfliteModelMetadata, options?: Omit<TfliteModelValidationOptions, "information">) => {
    status: TfliteStatus;
    issues: TfliteModelIssue[];
    summary: TfliteModelSummary;
  };
  get tfliteConfiguration(): Readonly<TfliteConfiguration>;
  get setTfliteConfiguration(): (newConfiguration: Partial<TfliteConfiguration>, sendImmediately?: boolean) => Promise<Readonly<TfliteConfiguration>>;
  get tfliteInferencingEnabled(): boolean;
  get setTfliteInferencingEnabled(): (enabled: boolean, sendImmediately?: boolean) => Promise<void>;
  enableTfliteInferencing(): Promise<void>;
  disableTfliteInferencing(): Promise<void>;
  get toggleTfliteInferencing(): () => Promise<void>;
  get tfliteThreshold(): number;
  get setTfliteThreshold(): (threshold: number, sendImmediately?: boolean) => Promise<void>;
  get tfliteInferenceInterval(): number;
  get setTfliteInferenceInterval(): (inferenceInterval: number, sendImmediately?: boolean) => Promise<void>;
  get tfliteCaptureDelay(): number;
  get setTfliteCaptureDelay(): (captureDelay: number, sendImmediately?: boolean) => Promise<void>;
  get canUpdateFirmware(): boolean;
  private sendSmpMessage;
  /**
   * what the device said about its OTA channel (ESP32 firmware updates - see firmware-update-protocol.md): its name,
   * type, firmware revision, the biggest firmware it takes... Undefined if it has none ("otaInfo" event)
   */
  get otaInfo(): OtaInfo | undefined;
  /** how this device's firmware can be updated over the current connection ("smp", "dfu", "legacyDfu", "ota") */
  get firmwareUpdateTypes(): ("smp" | "dfu" | "legacyDfu" | "ota")[];
  /** the preferred firmware update type, if any */
  get firmwareUpdateType(): "smp" | "dfu" | "legacyDfu" | "ota" | undefined;
  /** true while a DFU update is in progress (the device has rebooted into its bootloader) */
  get isUpdatingFirmwareViaDfu(): boolean;
  /**
   * - "smp": a .bin image
   * - "dfu"/"legacyDfu": a Nordic DFU package (.zip). In the browser, call it from a user gesture (it opens the Bluetooth chooser for the bootloader)
   */
  get uploadFirmware(): (file: FileLike, options?: FirmwareUploadOptions) => Promise<void>;
  /** browser only: if firmwareStatus is "waitingForBootloader", call this from a user gesture to choose the bootloader */
  get connectToBootloader(): () => Promise<void>;
  get isWaitingForBootloader(): boolean;
  get abortFirmwareUpload(): () => void;
  get canReset(): boolean;
  reset(): Promise<boolean>;
  get firmwareStatus(): "idle" | "uploading" | "uploaded" | "pending" | "testing" | "erasing" | "enteringBootloader" | "waitingForBootloader" | "connectingToBootloader";
  get getFirmwareImages(): () => Promise<void>;
  get firmwareImages(): FirmwareImage[];
  get eraseFirmwareImage(): () => Promise<void>;
  get confirmFirmwareImage(): (imageIndex?: number) => Promise<void>;
  get testFirmwareImage(): (imageIndex?: number) => Promise<void>;
  get isWifiAvailable(): boolean;
  /** the device's Wi-Fi settings: ssid, hasPassword (the password itself can't be read back), enabled, mode */
  get wifiConfiguration(): WifiConfiguration;
  /** changes some of the Wi-Fi settings together (one reconnect): ssid, password, enabled, mode */
  get setWifiConfiguration(): (newWifiConfiguration: WifiConfigurationUpdate, sendImmediately?: boolean) => Promise<WifiConfiguration>;
  get wifiSSID(): string;
  setWifiSSID(newWifiSSID: string): Promise<void>;
  /** whether the device has a wifi password (it can't be read back) */
  get hasWifiPassword(): boolean;
  setWifiPassword(newWifiPassword: string): Promise<void>;
  /** joined a network, or the access point is up (wifiStatus "connected" or "accessPoint") */
  get isWifiConnected(): boolean;
  /** what the Wi-Fi is doing, e.g. "connecting", "notFound" or "wrongPassword" */
  get wifiStatus(): "connecting" | "connected" | "disabled" | "accessPoint" | "noSsid" | "notFound" | "wrongPassword" | "failed";
  /**
   * the device's name on the local network ("brilliantsole-<id>.local"), when it has Wi-Fi: connect with it instead of
   * the IP address, which the router can change. Renaming the device doesn't change it
   */
  get wifiHostname(): string | undefined;
  /** "station" (join wifiSSID) or "accessPoint" (be its own network) */
  get wifiMode(): "accessPoint" | "station";
  get setWifiMode(): (newWifiMode: WifiMode, sendImmediately?: boolean) => Promise<void>;
  get ipAddress(): string | undefined;
  get wifiConnectionEnabled(): boolean;
  get enableWifiConnection(): () => Promise<void>;
  get setWifiConnectionEnabled(): (newWifiConnectionEnabled: boolean, sendImmediately?: boolean) => Promise<void>;
  get disableWifiConnection(): () => Promise<void>;
  get toggleWifiConnection(): () => Promise<void>;
  reconnectViaWebSockets(): Promise<void>;
  reconnectViaUDP(): Promise<void>;
  private get _cameraManager();
  get hasCamera(): boolean;
  get isCameraDisabled(): boolean;
  get cameraStatus(): "idle" | "disabled" | "focusing" | "takingPicture" | "asleep";
  takePicture(sensorRate?: number, sendImmediately?: boolean): Promise<void>;
  get autoPicture(): boolean;
  set autoPicture(newAutoPicture: boolean);
  /**
   * Focuses the camera (see cameraInformation.focus), on a point of the image if one is given (see
   * cameraInformation.focusPoint), and resolves once it's done - so a picture can be taken next
   */
  focusCamera(point?: CameraFocusPoint, sensorRate?: number, sendImmediately?: boolean): Promise<void>;
  stopCamera(sendImmediately?: boolean): Promise<void>;
  wakeCamera(sendImmediately?: boolean): Promise<void>;
  sleepCamera(sendImmediately?: boolean): Promise<void>;
  /** every camera setting back to how it starts (see cameraInformation.resetConfiguration) - resolves with them */
  resetCameraConfiguration(sendImmediately?: boolean): Promise<CameraConfiguration>;
  get cameraConfiguration(): CameraConfiguration;
  get availableCameraConfigurationTypes(): ("width" | "quality" | "exposure" | "gain" | "redGain" | "greenGain" | "blueGain" | "autoWhiteBalance" | "autoGain" | "autoExposure" | "autoExposureLevel" | "brightness" | "saturation" | "contrast" | "sharpness" | "horizontalMirror" | "verticalFlip" | "whiteBalancePreset" | "maxGain" | "metering" | "zoom" | "pan" | "tilt" | "imageFormat")[];
  /** the values each number setting takes on this device (min, max, step, or a list of values) */
  get cameraConfigurationRanges(): CameraConfigurationRanges;
  /** the closest value this device takes for a number setting (e.g. getClosestCameraConfigurationValue("width", 720)) */
  get getClosestCameraConfigurationValue(): (type: CameraConfigurationNumberType, value: number) => number;
  /**
   * cameraConfiguration with each number setting from 0 to 1 across this device's range (-1 to 1 for brightness,
   * contrast, saturation, sharpness and autoExposureLevel) - width stays in pixels
   */
  get normalizedCameraConfiguration(): CameraConfiguration;
  /** setCameraConfiguration with normalized values (see normalizedCameraConfiguration) */
  get setNormalizedCameraConfiguration(): (newNormalizedCameraConfiguration: CameraConfiguration, sendImmediately?: boolean) => Promise<CameraConfiguration>;
  /** the names each list setting (whiteBalancePreset, metering, imageFormat) takes on this device */
  get cameraConfigurationOptions(): CameraConfigurationOptionsOnDevice;
  /** what the camera can do: aspectRatio and ranges */
  get cameraInformation(): CameraInformation;
  /** the image height for cameraConfiguration.width (if the device says its aspect ratio) */
  get cameraHeight(): number | undefined;
  get setCameraConfiguration(): (newCameraConfiguration: CameraConfiguration, sendImmediately?: boolean) => Promise<CameraConfiguration>;
  get isRecordingCamera(): boolean;
  get startRecordingCamera(): (audioStream?: MediaStream) => void;
  get stopRecordingCamera(): () => Promise<void>;
  get toggleCameraRecording(): (audioStream?: MediaStream) => void;
  get hasMicrophone(): boolean;
  get isMicrophoneDisabled(): boolean;
  get microphoneStatus(): "idle" | "disabled" | "streaming" | "vad" | "inferencing";
  startMicrophone(sensorRate?: number, sendImmediately?: boolean): Promise<void>;
  stopMicrophone(sendImmediately?: boolean): Promise<void>;
  /** every microphone setting back to how it starts (see microphoneInformation.resetConfiguration) - resolves with them */
  resetMicrophoneConfiguration(sendImmediately?: boolean): Promise<MicrophoneConfiguration>;
  enableMicrophoneVad(sensorRate?: number, sendImmediately?: boolean): Promise<void>;
  toggleMicrophone(sensorRate?: number, sendImmediately?: boolean): Promise<void>;
  get microphoneConfiguration(): MicrophoneConfiguration;
  get availableMicrophoneConfigurationTypes(): ("gain" | "sampleRate" | "compression" | "vadSensitivity" | "vadHangover")[];
  /** what the microphone can do: sampleRates, compressions, vad (voice detection), gainRange, vadSensitivities, vadHangoverRange */
  get microphoneInformation(): MicrophoneInformation;
  get setMicrophoneConfiguration(): (newMicrophoneConfiguration: MicrophoneConfiguration) => Promise<MicrophoneConfiguration>;
  get audioContext(): AudioContext | undefined;
  set audioContext(newAudioContext: AudioContext | undefined);
  get microphoneMediaStreamDestination(): MediaStreamAudioDestinationNode;
  /**
   * Playback only: how loud the microphone plays through the audioContext (it needs one). The samples themselves
   * don't change (see microphoneSoftwareGain)
   */
  get microphoneGainNode(): GainNode;
  /**
   * Multiplies every microphone sample as it's received (default 1, eg 4 for a quiet microphone), so the
   * microphoneData event, recordings and playback all get it. Samples stay in [-1, 1], so loud parts clip. Done here in
   * the SDK, after the device's own gain (microphoneConfiguration.gain). Multiplies with microphoneGainNode for playback
   */
  get microphoneSoftwareGain(): number;
  set microphoneSoftwareGain(newMicrophoneSoftwareGain: number);
  get isRecordingMicrophone(): boolean;
  startRecordingMicrophone(): void;
  stopRecordingMicrophone(): void;
  toggleMicrophoneRecording(): void;
  get isDisplayAvailable(): boolean;
  get isDisplayReady(): boolean;
  get displayContextState(): DisplayContextState;
  get displayColors(): string[];
  get displayBitmapColors(): string[];
  get displayBitmapColorIndices(): number[];
  get displayColorOpacities(): number[];
  get displayStatus(): "asleep" | "awake";
  get displayBrightness(): number;
  get setDisplayBrightness(): (newDisplayBrightness: number, sendImmediately?: boolean) => Promise<void>;
  /** the display's settings (brightness, on displays whose brightness can be set) */
  get displayConfiguration(): DisplayConfiguration;
  get setDisplayConfiguration(): (newDisplayConfiguration: DisplayConfiguration, sendImmediately?: boolean) => Promise<DisplayConfiguration>;
  get pendingDisplaySpriteSheetName(): string | undefined;
  get parseDisplaySpriteSheet(): (dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean) => DisplaySpriteSheet;
  get displayInformation(): DisplayInformation;
  get numberOfDisplayColors(): number;
  get wakeDisplay(): () => Promise<void>;
  get sleepDisplay(): () => Promise<void>;
  get toggleDisplay(): () => Promise<void>;
  get isDisplayAwake(): boolean;
  get showDisplay(): (sendImmediately?: boolean, waitUntilReady?: boolean) => Promise<void>;
  get clearDisplay(): (sendImmediately?: boolean, waitUntilReady?: boolean) => Promise<void>;
  get isWaitingToDrawDisplay(): boolean;
  get isDrawingDisplay(): boolean;
  get drawDisplay(): () => Promise<void>;
  get setDrawDisplayCallback(): (drawCallback?: DisplayDrawCallback) => void;
  get drawDisplayCallback(): DisplayDrawCallback | undefined;
  get setDisplayColor(): (colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean) => Promise<void>;
  get setDisplayColorOpacity(): (colorIndex: number, opacity: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayOpacity(): (opacity: number, sendImmediately?: boolean) => Promise<void>;
  get saveDisplayContext(): (sendImmediately?: boolean) => Promise<void>;
  get restoreDisplayContext(): (sendImmediately?: boolean) => Promise<void>;
  get clearDisplayRect(): (x: number, y: number, width: number, height: number, sendImmediately?: boolean) => Promise<void>;
  get selectDisplayBackgroundColor(): (backgroundColorIndex: number, sendImmediately?: boolean) => Promise<void>;
  get selectDisplayFillColor(): (fillColorIndex: number, sendImmediately?: boolean) => Promise<void>;
  get selectDisplayLineColor(): (lineColorIndex: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayIgnoreFill(): (ignoreFill: boolean, sendImmediately?: boolean) => Promise<void>;
  get setDisplayIgnoreLine(): (ignoreLine: boolean, sendImmediately?: boolean) => Promise<void>;
  get setDisplayFillBackground(): (fillBackground: boolean, sendImmediately?: boolean) => Promise<void>;
  get setDisplayFillRule(): (fillRule: DisplayFillRule, sendImmediately?: boolean) => Promise<void>;
  get setDisplayLineWidth(): (lineWidth: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayRotation(): (rotation: number, isRadians?: boolean, sendImmediately?: boolean) => Promise<void>;
  get clearDisplayRotation(): (sendImmediately?: boolean) => Promise<void>;
  get setDisplaySegmentStartCap(): (segmentStartCap: DisplaySegmentCap, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySegmentEndCap(): (segmentEndCap: DisplaySegmentCap, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySegmentCap(): (segmentCap: DisplaySegmentCap, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySegmentStartRadius(): (segmentStartRadius: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySegmentEndRadius(): (segmentEndRadius: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySegmentRadius(): (segmentRadius: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayCropTop(): (cropTop: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayCropRight(): (cropRight: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayCropBottom(): (cropBottom: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayCropLeft(): (cropLeft: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayCrop(): (cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean) => Promise<void>;
  get clearDisplayCrop(): (sendImmediately?: boolean) => Promise<void>;
  get clearDisplayContext(): (sendImmediately?: boolean) => Promise<void>;
  get setDisplayRotationCropTop(): (rotationCropTop: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayRotationCropRight(): (rotationCropRight: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayRotationCropBottom(): (rotationCropBottom: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayRotationCropLeft(): (rotationCropLeft: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayRotationCrop(): (cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean) => Promise<void>;
  get clearDisplayRotationCrop(): (sendImmediately?: boolean) => Promise<void>;
  get flushDisplayContextCommands(): () => Promise<void>;
  get drawDisplayRect(): (offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean) => Promise<void>;
  get drawDisplayCircle(): (offsetX: number, offsetY: number, radius: number, sendImmediately?: boolean) => Promise<void>;
  get drawDisplayEllipse(): (offsetX: number, offsetY: number, radiusX: number, radiusY: number, sendImmediately?: boolean) => Promise<void>;
  get drawDisplayRoundRect(): (offsetX: number, offsetY: number, width: number, height: number, borderRadius: number, sendImmediately?: boolean) => Promise<void>;
  get drawDisplayRegularPolygon(): (offsetX: number, offsetY: number, radius: number, numberOfSides: number, sendImmediately?: boolean) => Promise<void>;
  get drawDisplayPolygon(): (points: Vector2[], sendImmediately?: boolean) => Promise<void>;
  get drawDisplayWireframe(): (wireframe: DisplayWireframe, sendImmediately?: boolean) => Promise<void>;
  get drawDisplaySegment(): (startX: number, startY: number, endX: number, endY: number, sendImmediately?: boolean) => Promise<void>;
  get drawDisplaySegments(): (points: DisplayPoint[], sendImmediately?: boolean) => Promise<void>;
  get drawDisplayArc(): (offsetX: number, offsetY: number, radius: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean) => Promise<void>;
  get drawDisplayArcEllipse(): (offsetX: number, offsetY: number, radiusX: number, radiusY: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean) => Promise<void>;
  get drawDisplayBitmap(): (offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean) => Promise<void>;
  get imageToDisplayBitmap(): (image: CanvasImageSource, width: number, height: number, numberOfColors?: number, options?: DisplayImageOptions) => Promise<{
    blob: Blob;
    bitmap: DisplayBitmap;
  }>;
  get quantizeDisplayImage(): (image: CanvasImageSource, width: number, height: number, numberOfColors: number, options?: DisplayImageOptions) => Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  get resizeAndQuantizeDisplayImage(): (image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions) => Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  get setDisplayContextState(): (newState: PartialDisplayContextState, sendImmediately?: boolean) => Promise<void>;
  get selectDisplayBitmapColor(): (bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean) => Promise<void>;
  get selectDisplayBitmapColors(): (bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapColor(): (bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapColorOpacity(): (bitmapColorIndex: number, opacity: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapScaleDirection(): (direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapScaleX(): (bitmapScaleX: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapScaleY(): (bitmapScaleY: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapScale(): (bitmapScale: number, sendImmediately?: boolean) => Promise<void>;
  get resetDisplayBitmapScale(): (sendImmediately?: boolean) => Promise<void>;
  get selectDisplaySpriteColor(): (spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean) => Promise<void>;
  get selectDisplaySpriteColors(): (spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpriteColor(): (spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpriteColorOpacity(): (spriteColorIndex: number, opacity: number, sendImmediately?: boolean) => Promise<void>;
  get resetDisplaySpriteColors(): (sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpriteScaleDirection(): (direction: DisplayScaleDirection, spriteScale: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpriteScaleX(): (spriteScaleX: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpriteScaleY(): (spriteScaleY: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpriteScale(): (spriteScale: number, sendImmediately?: boolean) => Promise<void>;
  get resetDisplaySpriteScale(): (sendImmediately?: boolean) => Promise<void>;
  get displayManager(): DisplayManager;
  get displayCanvas(): DisplayCanvas | undefined;
  get uploadDisplaySpriteSheet(): (spriteSheet: DisplaySpriteSheet) => Promise<void>;
  get uploadDisplaySpriteSheets(): (spriteSheets: DisplaySpriteSheet[]) => Promise<void>;
  get selectDisplaySpriteSheet(): (spriteSheetName: string, sendImmediately?: boolean) => Promise<void>;
  get drawDisplaySprite(): (offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean) => Promise<void>;
  get startDisplaySprite(): (offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean) => Promise<void>;
  get endDisplaySprite(): (sendImmediately?: boolean) => Promise<void>;
  get displaySpriteSheets(): Record<string, DisplaySpriteSheet>;
  get serializeDisplaySpriteSheet(): (spriteSheet: DisplaySpriteSheet, includeHeader?: boolean) => ArrayBuffer;
  get setDisplayAlignment(): (alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean) => Promise<void>;
  get setDisplayVerticalAlignment(): (verticalAlignment: DisplayAlignment, sendImmediately?: boolean) => Promise<void>;
  get setDisplayHorizontalAlignment(): (horizontalAlignment: DisplayAlignment, sendImmediately?: boolean) => Promise<void>;
  get resetDisplayAlignment(): (sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpritesDirection(): (spritesDirection: DisplayDirection, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpritesLineDirection(): (spritesLineDirection: DisplayDirection, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpritesSpacing(): (spritesSpacing: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpritesLineSpacing(): (spritesSpacing: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpritesAlignment(): (spritesAlignment: DisplayAlignment, sendImmediately?: boolean) => Promise<void>;
  get drawDisplayQuadraticBezierCurve(): (controlPoints: DisplayPoint[], sendImmediately?: boolean) => Promise<void>;
  get drawDisplayQuadraticBezierCurves(): (controlPoints: DisplayPoint[], sendImmediately?: boolean) => Promise<void>;
  get drawDisplayCubicBezierCurve(): (controlPoints: DisplayPoint[], sendImmediately?: boolean) => Promise<void>;
  get drawDisplayCubicBezierCurves(): (controlPoints: DisplayPoint[], sendImmediately?: boolean) => Promise<void>;
  get drawDisplayPath(): (curves: DisplayBezierCurve[], sendImmediately?: boolean) => Promise<void>;
  get drawDisplayClosedPath(): (curves: DisplayBezierCurve[], sendImmediately?: boolean) => Promise<void>;
  get leds(): Led[];
  get hasLeds(): boolean;
  get setLed(): (ledConfiguration: LedConfiguration, sendImmediately?: boolean) => Promise<void>;
  get setLeds(): (ledConfigurations: LedConfiguration[], sendImmediately?: boolean) => Promise<void>;
  get clearLeds(): (sendImmediately?: boolean) => Promise<void>;
  get hasTrackpad(): boolean;
  get trackpadsInformation(): TrackpadsInformation;
  get trackpadTouches(): TrackpadTouch[][];
}
interface LocalStorageDeviceInformation {
  type: DeviceType;
  id: string;
  name: string;
  bluetoothId: string;
  ipAddress?: string;
  /** when the device has Wi-Fi (see device.wifiHostname) */
  wifiHostname?: string;
}
interface BaseDeviceManagerDeviceEventMessage {
  device: Device;
}
type DeviceManagerDeviceEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<DeviceEventMessages, "device">, BaseDeviceManagerDeviceEventMessage>;
declare const wildcardDeviceEventType: "device*";
type WildcardDeviceEventMessage<BaseMessage> = { [K in DeviceEventType]: BaseMessage & (K extends keyof DeviceEventMessages ? IfAny<DeviceEventMessages[K], {}, DeviceEventMessages[K]> : {}) & {
  deviceEventType: K;
  device: Device;
}; }[DeviceEventType];
interface BaseDeviceManagerEventMessages {
  availableDevice: {
    device: Device;
  };
  unavailableDevice: {
    device: Device;
  };
  availableDevices: {
    availableDevices: Device[];
  };
  connectedDevices: {
    connectedDevices: Device[];
  };
  [wildcardDeviceEventType]: WildcardDeviceEventMessage<BaseDeviceManagerDeviceEventMessage>;
}
declare const DeviceManagerEventTypes: readonly [...("deviceOrientation" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus")[], "availableDevice", "unavailableDevice", "availableDevices", "connectedDevices", "device*"];
type DeviceManagerEventType = (typeof DeviceManagerEventTypes)[number];
type DeviceManagerEventMessages = DeviceManagerDeviceEventMessages & BaseDeviceManagerEventMessages;
type DeviceManagerEventDisptcherTypes = EventDispatcherTypes<DeviceManager, DeviceManagerEventType, DeviceManagerEventMessages>;
type DeviceManagerEvent = DeviceManagerEventDisptcherTypes["Event"];
type DeviceManagerEventMap = DeviceManagerEventDisptcherTypes["EventMap"];
type DeviceManagerEventListenerMap = DeviceManagerEventDisptcherTypes["EventListenerMap"];
type BoundDeviceManagerEventListeners = DeviceManagerEventDisptcherTypes["BoundEventListeners"];
declare class DeviceManager {
  #private;
  static readonly shared: DeviceManager;
  constructor();
  private _onDevice;
  _onDeviceConnectionStatusUpdated(device: Device, connectionStatus: ConnectionStatus): void;
  get connectedDevices(): Device[];
  get useLocalStorage(): boolean;
  set useLocalStorage(newUseLocalStorage: boolean);
  get canUseLocalStorage(): boolean;
  /**
   * the addresses connectViaWifi tries by default: the hostnames of the devices with Wi-Fi this browser has connected
   * to over Bluetooth (most recent last), then the access point address (192.168.4.1)
   */
  get wifiAddresses(): string[];
  /**
   * connects over Wi-Fi to the device at the first of `addresses` (IP addresses or ".local" hostnames) that answers,
   * trying them one at a time, and resolves to that device - or to undefined when none answers (each gets `timeout` ms).
   * A device on other firmware resolves too, with connectionStatus "incompatible" (only its firmware can be updated).
   *
   * With no addresses, it tries wifiAddresses: the devices this browser has connected to over Bluetooth, then the
   * access point address.
   *
   * _Browsers can't search the network, so only these addresses are tried. From a page served over https, Chrome asks
   * for local network access first; other browsers only allow it from pages served over http, or from localhost_
   */
  connectViaWifi(addresses?: string | string[], { timeout }?: {
    timeout?: number;
  }): Promise<Device | undefined>;
  get availableDevices(): Device[];
  getAvailableDeviceByBluetoothId(bluetoothId: string, connectionType?: ConnectionType): Device | undefined;
  bluetoothDeviceMap: Record<string, Device>;
  get canGetDevices(): false | (() => Promise<BluetoothDevice[]>);
  /**
   * retrieves devices already connected via web bluetooth in other tabs/windows
   *
   * _only available on web-bluetooth enabled browsers_
   */
  getDevices(): Promise<Device[] | undefined>;
  get addEventListener(): <T extends "device*" | "deviceOrientation" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "availableDevice" | "unavailableDevice" | "availableDevices" | "connectedDevices" | "*">(type: T, listener: (event: ListenerEvent<DeviceManager, "device*" | "deviceOrientation" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "availableDevice" | "unavailableDevice" | "availableDevices" | "connectedDevices", DeviceManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "device*" | "deviceOrientation" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "availableDevice" | "unavailableDevice" | "availableDevices" | "connectedDevices" | "*">(type: T, listener: (event: ListenerEvent<DeviceManager, "device*" | "deviceOrientation" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "availableDevice" | "unavailableDevice" | "availableDevices" | "connectedDevices", DeviceManagerEventMessages, T>) => void) => void;
  get removeEventListeners(): <T extends "device*" | "deviceOrientation" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "availableDevice" | "unavailableDevice" | "availableDevices" | "connectedDevices" | "*">(type: T) => void;
  get waitForEvent(): <T extends "device*" | "deviceOrientation" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "availableDevice" | "unavailableDevice" | "availableDevices" | "connectedDevices">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<DeviceManager, "device*" | "deviceOrientation" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "availableDevice" | "unavailableDevice" | "availableDevices" | "connectedDevices", DeviceManagerEventMessages, T>>;
  private _checkDeviceAvailability;
}
declare const _default$1: DeviceManager;
declare const ServerTypes: readonly ["window", "webSocket", "udp", "broadcast"];
type ServerType = (typeof ServerTypes)[number];
interface BaseServerClient {
  readonly type: ServerType;
}
declare const ServerEventTypes: readonly ["clientConnected", "clientNotConnected"];
type ServerEventType = (typeof ServerEventTypes)[number];
interface BaseServerEventMessages<ServerClient extends BaseServerClient> {
  clientConnected: {
    client: ServerClient;
  };
  clientNotConnected: {
    client: ServerClient;
  };
}
type BaseServerEventDispatcherTypes<ServerClient extends BaseServerClient> = EventDispatcherTypes<BaseServer<ServerClient>, ServerEventType, BaseServerEventMessages<ServerClient>>;
interface BaseServerClientContext<ServerClient extends BaseServerClient> {
  client: ServerClient;
  responseMessages: (ArrayBuffer | undefined)[];
  localBroadcastMessages: (ArrayBuffer | undefined)[];
  broadcastMessages: (ArrayBuffer | undefined)[];
}
declare abstract class BaseServer<ServerClient extends BaseServerClient> {
  #private;
  get scanner(): BaseScanner;
  set scanner(newScanner: BaseScanner);
  static type: ServerType;
  abstract readonly type: ServerType;
  protected get baseConstructor(): typeof BaseServer;
  static get clientMtu(): number;
  get clientMtu(): number;
  get addEventListener(): <T extends "*" | "clientConnected" | "clientNotConnected">(type: T, listener: (event: ListenerEvent<BaseServer<ServerClient>, "clientConnected" | "clientNotConnected", BaseServerEventMessages<ServerClient>, T>) => void, options?: EventDispatcherOptions) => void;
  protected get dispatchEvent(): <T extends "clientConnected" | "clientNotConnected">(type: T, message: BaseServerEventMessages<ServerClient>[T]) => void;
  get removeEventListener(): <T extends "*" | "clientConnected" | "clientNotConnected">(type: T, listener: (event: ListenerEvent<BaseServer<ServerClient>, "clientConnected" | "clientNotConnected", BaseServerEventMessages<ServerClient>, T>) => void) => void;
  get waitForEvent(): <T extends "clientConnected" | "clientNotConnected">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<BaseServer<ServerClient>, "clientConnected" | "clientNotConnected", BaseServerEventMessages<ServerClient>, T>>;
  private static OnServer;
  constructor();
  clients: ServerClient[];
  static get ClearSensorConfigurationsWhenNoClients(): boolean;
  static set ClearSensorConfigurationsWhenNoClients(newValue: boolean);
  get clearSensorConfigurationsWhenNoClients(): boolean;
  set clearSensorConfigurationsWhenNoClients(newValue: boolean);
  protected _onClientConnected(client: ServerClient): void;
  protected _onClientNotConnected(client: ServerClient): void;
  _sendToClient(client: ServerClient, arrayBuffer: ArrayBuffer, isWrapped?: boolean): boolean;
  protected _onSendToClient(client: ServerClient): void;
  broadcast(arrayBuffer: ArrayBuffer, clients?: ServerClient[], excludeClients?: ServerClient[], isWrapped?: boolean): void;
  protected parseClientMessage(client: ServerClient, dataView: DataView<ArrayBuffer>): BaseServerClientContext<BaseServerClient> | undefined;
  protected sendClientContext(clientContext: BaseServerClientContext<ServerClient>): void;
}
export declare function wait(delay: number, signal?: AbortSignal): Promise<void>;
export declare class Timer {
  #private;
  get callback(): Function;
  set callback(newCallback: Function);
  get interval(): number;
  set interval(newInterval: number);
  constructor(callback: Function, interval: number);
  get isRunning(): boolean;
  start(immediately?: boolean): void;
  stop(): void;
  restart(startImmediately?: boolean): void;
}
// can not get all overload of BufferConstructor['from'], need to copy all it's first arguments here
// https://github.com/microsoft/TypeScript/issues/32164
type BufferLike = string | Buffer | DataView | number | ArrayBufferView | Uint8Array | ArrayBuffer | SharedArrayBuffer | Blob | readonly any[] | readonly number[] | {
  valueOf(): ArrayBuffer;
} | {
  valueOf(): SharedArrayBuffer;
} | {
  valueOf(): Uint8Array;
} | {
  valueOf(): readonly number[];
} | {
  valueOf(): string;
} | {
  [Symbol.toPrimitive](hint: string): string;
};
// WebSocket socket.
declare class WebSocket$1 extends EventEmitter {
  /** The connection is not yet open. */
  static readonly CONNECTING: 0;
  /** The connection is open and ready to communicate. */
  static readonly OPEN: 1;
  /** The connection is in the process of closing. */
  static readonly CLOSING: 2;
  /** The connection is closed. */
  static readonly CLOSED: 3;
  binaryType: "nodebuffer" | "arraybuffer" | "fragments";
  readonly bufferedAmount: number;
  readonly extensions: string;
  /** Indicates whether the websocket is paused */
  readonly isPaused: boolean;
  readonly protocol: string;
  /** The current state of the connection */
  readonly readyState: typeof WebSocket$1.CONNECTING | typeof WebSocket$1.OPEN | typeof WebSocket$1.CLOSING | typeof WebSocket$1.CLOSED;
  readonly url: string;
  /** The connection is not yet open. */
  readonly CONNECTING: 0;
  /** The connection is open and ready to communicate. */
  readonly OPEN: 1;
  /** The connection is in the process of closing. */
  readonly CLOSING: 2;
  /** The connection is closed. */
  readonly CLOSED: 3;
  onopen: ((event: WebSocket$1.Event) => void) | null;
  onerror: ((event: WebSocket$1.ErrorEvent) => void) | null;
  onclose: ((event: WebSocket$1.CloseEvent) => void) | null;
  onmessage: ((event: WebSocket$1.MessageEvent) => void) | null;
  constructor(address: null);
  constructor(address: string | URL$1, options?: WebSocket$1.ClientOptions | ClientRequestArgs);
  constructor(address: string | URL$1, protocols?: string | string[], options?: WebSocket$1.ClientOptions | ClientRequestArgs);
  close(code?: number, data?: string | Buffer): void;
  ping(data?: any, mask?: boolean, cb?: (err: Error) => void): void;
  pong(data?: any, mask?: boolean, cb?: (err: Error) => void): void;
  // https://github.com/websockets/ws/issues/2076#issuecomment-1250354722
  send(data: BufferLike, cb?: (err?: Error) => void): void;
  send(data: BufferLike, options: {
    mask?: boolean | undefined;
    binary?: boolean | undefined;
    compress?: boolean | undefined;
    fin?: boolean | undefined;
  }, cb?: (err?: Error) => void): void;
  terminate(): void;
  /**
   * Pause the websocket causing it to stop emitting events. Some events can still be
   * emitted after this is called, until all buffered data is consumed. This method
   * is a noop if the ready state is `CONNECTING` or `CLOSED`.
   */
  pause(): void;
  /**
   * Make a paused socket resume emitting events. This method is a noop if the ready
   * state is `CONNECTING` or `CLOSED`.
   */
  resume(): void;
  // HTML5 WebSocket events
  addEventListener<K extends keyof WebSocket$1.WebSocketEventMap>(type: K, listener: ((event: WebSocket$1.WebSocketEventMap[K]) => void) | {
    handleEvent(event: WebSocket$1.WebSocketEventMap[K]): void;
  }, options?: WebSocket$1.EventListenerOptions): void;
  removeEventListener<K extends keyof WebSocket$1.WebSocketEventMap>(type: K, listener: ((event: WebSocket$1.WebSocketEventMap[K]) => void) | {
    handleEvent(event: WebSocket$1.WebSocketEventMap[K]): void;
  }): void;
  // Events
  on(event: "close", listener: (this: WebSocket$1, code: number, reason: Buffer) => void): this;
  on(event: "error", listener: (this: WebSocket$1, error: Error) => void): this;
  on(event: "upgrade", listener: (this: WebSocket$1, request: IncomingMessage) => void): this;
  on(event: "message", listener: (this: WebSocket$1, data: WebSocket$1.RawData, isBinary: boolean) => void): this;
  on(event: "open", listener: (this: WebSocket$1) => void): this;
  on(event: "ping" | "pong", listener: (this: WebSocket$1, data: Buffer) => void): this;
  on(event: "redirect", listener: (this: WebSocket$1, url: string, request: ClientRequest) => void): this;
  on(event: "unexpected-response", listener: (this: WebSocket$1, request: ClientRequest, response: IncomingMessage) => void): this;
  on(event: string | symbol, listener: (this: WebSocket$1, ...args: any[]) => void): this;
  once(event: "close", listener: (this: WebSocket$1, code: number, reason: Buffer) => void): this;
  once(event: "error", listener: (this: WebSocket$1, error: Error) => void): this;
  once(event: "upgrade", listener: (this: WebSocket$1, request: IncomingMessage) => void): this;
  once(event: "message", listener: (this: WebSocket$1, data: WebSocket$1.RawData, isBinary: boolean) => void): this;
  once(event: "open", listener: (this: WebSocket$1) => void): this;
  once(event: "ping" | "pong", listener: (this: WebSocket$1, data: Buffer) => void): this;
  once(event: "redirect", listener: (this: WebSocket$1, url: string, request: ClientRequest) => void): this;
  once(event: "unexpected-response", listener: (this: WebSocket$1, request: ClientRequest, response: IncomingMessage) => void): this;
  once(event: string | symbol, listener: (this: WebSocket$1, ...args: any[]) => void): this;
  off(event: "close", listener: (this: WebSocket$1, code: number, reason: Buffer) => void): this;
  off(event: "error", listener: (this: WebSocket$1, error: Error) => void): this;
  off(event: "upgrade", listener: (this: WebSocket$1, request: IncomingMessage) => void): this;
  off(event: "message", listener: (this: WebSocket$1, data: WebSocket$1.RawData, isBinary: boolean) => void): this;
  off(event: "open", listener: (this: WebSocket$1) => void): this;
  off(event: "ping" | "pong", listener: (this: WebSocket$1, data: Buffer) => void): this;
  off(event: "redirect", listener: (this: WebSocket$1, url: string, request: ClientRequest) => void): this;
  off(event: "unexpected-response", listener: (this: WebSocket$1, request: ClientRequest, response: IncomingMessage) => void): this;
  off(event: string | symbol, listener: (this: WebSocket$1, ...args: any[]) => void): this;
  addListener(event: "close", listener: (code: number, reason: Buffer) => void): this;
  addListener(event: "error", listener: (error: Error) => void): this;
  addListener(event: "upgrade", listener: (request: IncomingMessage) => void): this;
  addListener(event: "message", listener: (data: WebSocket$1.RawData, isBinary: boolean) => void): this;
  addListener(event: "open", listener: () => void): this;
  addListener(event: "ping" | "pong", listener: (data: Buffer) => void): this;
  addListener(event: "redirect", listener: (url: string, request: ClientRequest) => void): this;
  addListener(event: "unexpected-response", listener: (request: ClientRequest, response: IncomingMessage) => void): this;
  addListener(event: string | symbol, listener: (...args: any[]) => void): this;
  removeListener(event: "close", listener: (code: number, reason: Buffer) => void): this;
  removeListener(event: "error", listener: (error: Error) => void): this;
  removeListener(event: "upgrade", listener: (request: IncomingMessage) => void): this;
  removeListener(event: "message", listener: (data: WebSocket$1.RawData, isBinary: boolean) => void): this;
  removeListener(event: "open", listener: () => void): this;
  removeListener(event: "ping" | "pong", listener: (data: Buffer) => void): this;
  removeListener(event: "redirect", listener: (url: string, request: ClientRequest) => void): this;
  removeListener(event: "unexpected-response", listener: (request: ClientRequest, response: IncomingMessage) => void): this;
  removeListener(event: string | symbol, listener: (...args: any[]) => void): this;
}
declare namespace WebSocket$1 {
  /**
   * Data represents the raw message payload received over the WebSocket.
   */
  type RawData = Buffer | ArrayBuffer | Buffer[];
  /**
   * Data represents the message payload received over the WebSocket.
   */
  type Data = string | Buffer | ArrayBuffer | Buffer[];
  /**
   * CertMeta represents the accepted types for certificate & key data.
   */
  type CertMeta = string | string[] | Buffer | Buffer[];
  /**
   * VerifyClientCallbackSync is a synchronous callback used to inspect the
   * incoming message. The return value (boolean) of the function determines
   * whether or not to accept the handshake.
   */
  type VerifyClientCallbackSync<Request extends IncomingMessage = IncomingMessage> = (info: {
    origin: string;
    secure: boolean;
    req: Request;
  }) => boolean;
  /**
   * VerifyClientCallbackAsync is an asynchronous callback used to inspect the
   * incoming message. The return value (boolean) of the function determines
   * whether or not to accept the handshake.
   */
  type VerifyClientCallbackAsync<Request extends IncomingMessage = IncomingMessage> = (info: {
    origin: string;
    secure: boolean;
    req: Request;
  }, callback: (res: boolean, code?: number, message?: string, headers?: OutgoingHttpHeaders) => void) => void;
  /**
   * FinishRequestCallback is a callback for last minute customization of the
   * headers. If finishRequest is set, then it has the responsibility to call
   * request.end() once it is done setting request headers.
   */
  type FinishRequestCallback = (request: ClientRequest, websocket: WebSocket$1) => void;
  interface ClientOptions extends SecureContextOptions {
    protocol?: string | undefined;
    followRedirects?: boolean | undefined;
    generateMask?(mask: Buffer): void;
    handshakeTimeout?: number | undefined;
    maxRedirects?: number | undefined;
    perMessageDeflate?: boolean | PerMessageDeflateOptions | undefined;
    localAddress?: string | undefined;
    protocolVersion?: number | undefined;
    headers?: {
      [key: string]: string;
    } | undefined;
    origin?: string | undefined;
    agent?: Agent | undefined;
    host?: string | undefined;
    family?: number | undefined;
    checkServerIdentity?(servername: string, cert: CertMeta): boolean;
    rejectUnauthorized?: boolean | undefined;
    allowSynchronousEvents?: boolean | undefined;
    autoPong?: boolean | undefined;
    maxPayload?: number | undefined;
    maxBufferedChunks?: number | undefined;
    maxFragments?: number | undefined;
    skipUTF8Validation?: boolean | undefined;
    createConnection?: typeof createConnection | undefined;
    finishRequest?: FinishRequestCallback | undefined;
  }
  interface PerMessageDeflateOptions {
    serverNoContextTakeover?: boolean | undefined;
    clientNoContextTakeover?: boolean | undefined;
    serverMaxWindowBits?: number | undefined;
    clientMaxWindowBits?: number | undefined;
    zlibDeflateOptions?: {
      flush?: number | undefined;
      finishFlush?: number | undefined;
      chunkSize?: number | undefined;
      windowBits?: number | undefined;
      level?: number | undefined;
      memLevel?: number | undefined;
      strategy?: number | undefined;
      dictionary?: Buffer | Buffer[] | DataView | undefined;
      info?: boolean | undefined;
    } | undefined;
    zlibInflateOptions?: ZlibOptions | undefined;
    threshold?: number | undefined;
    concurrencyLimit?: number | undefined;
  }
  interface Event {
    type: string;
    target: WebSocket$1;
  }
  interface ErrorEvent {
    error: any;
    message: string;
    type: string;
    target: WebSocket$1;
  }
  interface CloseEvent {
    wasClean: boolean;
    code: number;
    reason: string;
    type: string;
    target: WebSocket$1;
  }
  interface MessageEvent {
    data: Data;
    type: string;
    target: WebSocket$1;
  }
  interface WebSocketEventMap {
    open: Event;
    error: ErrorEvent;
    close: CloseEvent;
    message: MessageEvent;
  }
  interface EventListenerOptions {
    once?: boolean | undefined;
  }
  interface ServerOptions<U extends typeof WebSocket$1 = typeof WebSocket$1, V extends typeof IncomingMessage = typeof IncomingMessage> {
    host?: string | undefined;
    port?: number | undefined;
    backlog?: number | undefined;
    server?: Server$2<V> | Server$3<V> | undefined;
    verifyClient?: VerifyClientCallbackAsync<InstanceType<V>> | VerifyClientCallbackSync<InstanceType<V>> | undefined;
    handleProtocols?: (protocols: Set<string>, request: InstanceType<V>) => string | false;
    path?: string | undefined;
    noServer?: boolean | undefined;
    allowSynchronousEvents?: boolean | undefined;
    autoPong?: boolean | undefined;
    clientTracking?: boolean | undefined;
    perMessageDeflate?: boolean | PerMessageDeflateOptions | undefined;
    maxPayload?: number | undefined;
    maxBufferedChunks?: number | undefined;
    maxFragments?: number | undefined;
    skipUTF8Validation?: boolean | undefined;
    WebSocket?: U | undefined;
  }
  interface AddressInfo {
    address: string;
    family: string;
    port: number;
  }
}
import AddressInfo = WebSocket$1.AddressInfo;
import CertMeta = WebSocket$1.CertMeta;
import ClientOptions = WebSocket$1.ClientOptions;
import CloseEvent = WebSocket$1.CloseEvent;
import Data = WebSocket$1.Data;
import ErrorEvent = WebSocket$1.ErrorEvent;
import Event = WebSocket$1.Event;
import EventListenerOptions = WebSocket$1.EventListenerOptions;
import FinishRequestCallback = WebSocket$1.FinishRequestCallback;
import MessageEvent = WebSocket$1.MessageEvent;
import PerMessageDeflateOptions = WebSocket$1.PerMessageDeflateOptions;
import RawData = WebSocket$1.RawData;
import ServerOptions = WebSocket$1.ServerOptions;
import VerifyClientCallbackAsync = WebSocket$1.VerifyClientCallbackAsync;
import VerifyClientCallbackSync = WebSocket$1.VerifyClientCallbackSync;
// WebSocket Server
declare class Server$1<T extends typeof WebSocket$1 = typeof WebSocket$1, U extends typeof IncomingMessage = typeof IncomingMessage> extends EventEmitter {
  options: WebSocket$1.ServerOptions<T, U>;
  path: string;
  clients: Set<InstanceType<T>>;
  constructor(options?: WebSocket$1.ServerOptions<T, U>, callback?: () => void);
  address(): WebSocket$1.AddressInfo | string | null;
  close(cb?: (err?: Error) => void): void;
  handleUpgrade(request: InstanceType<U>, socket: Duplex, upgradeHead: Buffer, callback: (client: InstanceType<T>, request: InstanceType<U>) => void): void;
  shouldHandle(request: InstanceType<U>): boolean | Promise<boolean>;
  // Events
  on(event: "connection", cb: (this: Server$1<T>, websocket: InstanceType<T>, request: InstanceType<U>) => void): this;
  on(event: "error", cb: (this: Server$1<T>, error: Error) => void): this;
  on(event: "headers", cb: (this: Server$1<T>, headers: string[], request: InstanceType<U>) => void): this;
  on(event: "close" | "listening", cb: (this: Server$1<T>) => void): this;
  on(event: "wsClientError", cb: (this: Server$1<T>, error: Error, socket: Duplex, request: InstanceType<U>) => void): this;
  on(event: string | symbol, listener: (this: Server$1<T>, ...args: any[]) => void): this;
  once(event: "connection", cb: (this: Server$1<T>, websocket: InstanceType<T>, request: InstanceType<U>) => void): this;
  once(event: "error", cb: (this: Server$1<T>, error: Error) => void): this;
  once(event: "headers", cb: (this: Server$1<T>, headers: string[], request: InstanceType<U>) => void): this;
  once(event: "close" | "listening", cb: (this: Server$1<T>) => void): this;
  once(event: "wsClientError", cb: (this: Server$1<T>, error: Error, socket: Duplex, request: InstanceType<U>) => void): this;
  once(event: string | symbol, listener: (this: Server$1<T>, ...args: any[]) => void): this;
  off(event: "connection", cb: (this: Server$1<T>, websocket: InstanceType<T>, request: InstanceType<U>) => void): this;
  off(event: "error", cb: (this: Server$1<T>, error: Error) => void): this;
  off(event: "headers", cb: (this: Server$1<T>, headers: string[], request: InstanceType<U>) => void): this;
  off(event: "close" | "listening", cb: (this: Server$1<T>) => void): this;
  off(event: "wsClientError", cb: (this: Server$1<T>, error: Error, socket: Duplex, request: InstanceType<U>) => void): this;
  off(event: string | symbol, listener: (this: Server$1<T>, ...args: any[]) => void): this;
  addListener(event: "connection", cb: (websocket: InstanceType<T>, request: InstanceType<U>) => void): this;
  addListener(event: "error", cb: (error: Error) => void): this;
  addListener(event: "headers", cb: (headers: string[], request: InstanceType<U>) => void): this;
  addListener(event: "close" | "listening", cb: () => void): this;
  addListener(event: "wsClientError", cb: (error: Error, socket: Duplex, request: InstanceType<U>) => void): this;
  addListener(event: string | symbol, listener: (...args: any[]) => void): this;
  removeListener(event: "connection", cb: (websocket: InstanceType<T>, request: InstanceType<U>) => void): this;
  removeListener(event: "error", cb: (error: Error) => void): this;
  removeListener(event: "headers", cb: (headers: string[], request: InstanceType<U>) => void): this;
  removeListener(event: "close" | "listening", cb: () => void): this;
  removeListener(event: "wsClientError", cb: (error: Error, socket: Duplex, request: InstanceType<U>) => void): this;
  removeListener(event: string | symbol, listener: (...args: any[]) => void): this;
}
declare const WebSocketServer$1: typeof Server$1;
interface WebSocketServer$1 extends Server$1 {} // eslint-disable-line @typescript-eslint/no-empty-interface
interface WebSocketServerClient extends WebSocket$1, BaseServerClient {
  isAlive: boolean;
  pingClientTimer?: Timer;
  type: "webSocket";
}
declare class WebSocketServer extends BaseServer<WebSocketServerClient> {
  #private;
  static type: "webSocket";
  readonly type: "webSocket";
  get server(): WebSocketServer$1 | undefined;
  set server(newServer: WebSocketServer$1 | undefined);
  _sendToClient(client: WebSocketServerClient, arrayBuffer: ArrayBuffer, isWrapped?: boolean): boolean;
}
interface UDPServerClient extends dgram.RemoteInfo, BaseServerClient {
  type: "udp";
  receivePort?: number;
  isAlive?: boolean;
  removeSelfTimer: Timer;
  lastTimeSentData: number;
}
declare class UDPServer extends BaseServer<UDPServerClient> {
  #private;
  static type: "udp";
  readonly type: "udp";
  get socket(): dgram.Socket | undefined;
  set socket(newSocket: dgram.Socket | undefined);
  _sendToClient(client: UDPServerClient, arrayBuffer: ArrayBuffer, isWrapped?: boolean): boolean;
}
interface WindowManagerServerClient {
  type: "window";
  iframe: HTMLIFrameElement;
  messageChannel?: MessageChannel;
  didSendMessagePort?: boolean;
  didLoad?: boolean;
  transfer?: Transferable[];
}
interface WindowServerClient extends BaseServerClient, WindowManagerServerClient {
  type: "window";
}
/** a client page, as the server sees it */
interface BroadcastManagerClient {
  type: "broadcast";
  /** the client page's id */
  id: string;
}
interface BroadcastServerClient extends BaseServerClient, BroadcastManagerClient {
  type: "broadcast";
}
type PlatformServerClient = WindowServerClient | BroadcastServerClient;
export declare const Servers: readonly [typeof WebSocketServer, typeof UDPServer];
type Server = InstanceType<NonNullable<(typeof Servers)[number]>>;
type ServerClient = PlatformServerClient;
type ServerEventMessages = BaseServerEventMessages<ServerClient>;
type ServerEventDispatcherTypes = BaseServerEventDispatcherTypes<ServerClient>;
type ServerEvent = ServerEventDispatcherTypes["Event"];
type ServerEventMap = ServerEventDispatcherTypes["EventMap"];
type ServerEventListenerMap = ServerEventDispatcherTypes["EventListenerMap"];
type ServerEventDispatcher = ServerEventDispatcherTypes["EventDispatcher"];
type BoundServerEventListeners = ServerEventDispatcherTypes["BoundEventListeners"];
type Guard<TArgs extends unknown[]> = (...args: TArgs) => boolean;
type GuardManagerOptions = {
  signal?: AbortSignal;
};
export declare const DefaultGuardManagerOptions: GuardManagerOptions;
type GuardManagerObject<TArgs extends unknown[]> = {
  guard: Guard<TArgs>;
  signalAbortController?: AbortController;
} & GuardManagerOptions;
declare class GuardManager<TArgs extends unknown[]> {
  #private;
  add(guard: Guard<TArgs>, options?: GuardManagerOptions): void;
  remove(guard: Guard<TArgs>): void;
  evaluate(...args: TArgs): boolean;
  clear(): void;
  get length(): number;
  get isEmpty(): boolean;
}
interface BaseServerManagerServerEventMessage {
  server: Server;
}
type ServerManagerServerEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<ServerEventMessages, "server">, BaseServerManagerServerEventMessage>;
declare const wildcardServerEventType: "server*";
type WildcardServerEventMessage<BaseMessage> = { [K in ServerEventType]: BaseMessage & (K extends keyof ServerEventMessages ? IfAny<ServerEventMessages[K], {}, ServerEventMessages[K]> : {}) & {
  serverEventType: K;
  server: Server;
}; }[ServerEventType];
interface BaseServerManagerEventMessages {
  server: {
    server: Server;
  };
  servers: {
    servers: Server[];
  };
  [wildcardServerEventType]: WildcardServerEventMessage<BaseServerManagerServerEventMessage>;
}
type ServerManagerEventMessages = ServerManagerServerEventMessages & BaseServerManagerEventMessages;
interface BaseServerClientGuardManagerArg {
  client: ServerClient;
  message?: ServerMessage;
  server: Server;
}
interface BaseServerClientDeviceGuardManagerArg {
  device: Device;
  client: ServerClient;
  message?: DeviceMessage;
  server: Server;
}
interface BaseServerClientDeviceSensorDataGuardManagerArg {
  device: Device;
  client: ServerClient;
  sensorType: SensorType;
  sensorData: DataView;
  server: Server;
}
interface BaseServerClientDeviceSensorConfigurationGuardManagerArg {
  device: Device;
  client: ServerClient;
  sensorType: SensorType;
  sensorRate: number;
  server: Server;
}
interface BaseServerClientDeviceDisplayContextCommandGuardManagerArg {
  device: Device;
  client: ServerClient;
  displayContextCommand: DisplayContextCommand;
  server: Server;
}
interface BaseServerClientDeviceVibrationConfigurationGuardManagerArg {
  device: Device;
  client: ServerClient;
  vibrationConfiguration: VibrationConfiguration;
  server: Server;
}
interface BaseServerClientDeviceFileGuardManagerArg {
  device: Device;
  client: ServerClient;
  fileConfiguration: ExtendedFileConfiguration;
  server: Server;
}
declare class ServerManager {
  #private;
  static readonly shared: ServerManager;
  constructor();
  get servers(): Server[];
  getServerByClient(client: ServerClient): Server | undefined;
  get addEventListener(): <T extends "*" | "server*" | "server" | "serverClientConnected" | "serverClientNotConnected" | "servers">(type: T, listener: (event: ListenerEvent<ServerManager, "server*" | "server" | "serverClientConnected" | "serverClientNotConnected" | "servers", ServerManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "*" | "server*" | "server" | "serverClientConnected" | "serverClientNotConnected" | "servers">(type: T, listener: (event: ListenerEvent<ServerManager, "server*" | "server" | "serverClientConnected" | "serverClientNotConnected" | "servers", ServerManagerEventMessages, T>) => void) => void;
  get removeEventListeners(): <T extends "*" | "server*" | "server" | "serverClientConnected" | "serverClientNotConnected" | "servers">(type: T) => void;
  private broadcast;
  clientToServerGuardManager: GuardManager<[BaseServerClientGuardManagerArg]>;
  serverToClientGuardManager: GuardManager<[BaseServerClientGuardManagerArg]>;
  clientToDeviceGuardManager: GuardManager<[BaseServerClientDeviceGuardManagerArg]>;
  deviceToClientGuardManager: GuardManager<[BaseServerClientDeviceGuardManagerArg]>;
  deviceSensorDataToClientGuardManager: GuardManager<[BaseServerClientDeviceSensorDataGuardManagerArg]>;
  clientSensorConfigurationToDeviceGuardManager: GuardManager<[BaseServerClientDeviceSensorConfigurationGuardManagerArg]>;
  clientDisplayContextCommandToDeviceGuardManager: GuardManager<[BaseServerClientDeviceDisplayContextCommandGuardManagerArg]>;
  deviceDisplayContextCommandToClientGuardManager: GuardManager<[BaseServerClientDeviceDisplayContextCommandGuardManagerArg]>;
  clientVibrationConfigurationToDeviceGuardManager: GuardManager<[BaseServerClientDeviceVibrationConfigurationGuardManagerArg]>;
  deviceFileToClientGuardManager: GuardManager<[BaseServerClientDeviceFileGuardManagerArg]>;
}
declare const _default$5: ServerManager;
interface BaseClientManagerClientEventMessage {
  client: Client;
}
type ClientManagerClientEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<ClientEventMessages, "client">, BaseClientManagerClientEventMessage>;
declare const wildcardClientEventType: "client*";
type WildcardClientEventMessage<BaseMessage> = { [K in ClientEventType]: BaseMessage & (K extends keyof ClientEventMessages ? IfAny<ClientEventMessages[K], {}, ClientEventMessages[K]> : {}) & {
  clientEventType: K;
  client: Client;
}; }[ClientEventType];
interface BaseClientManagerEventMessages {
  client: {
    client: Client;
  };
  clients: {
    clients: Client[];
  };
  [wildcardClientEventType]: WildcardClientEventMessage<BaseClientManagerClientEventMessage>;
}
type ClientManagerEventMessages = ClientManagerClientEventMessages & BaseClientManagerEventMessages;
declare class ClientManager {
  #private;
  static readonly shared: ClientManager;
  constructor();
  get clients(): BaseClient[];
  get addEventListener(): <T extends "*" | "client" | "clientConnected" | "clientNotConnected" | "client*" | "clientConnecting" | "clientDisconnecting" | "clientIncompatible" | "clientConnectionStatus" | "clientIsConnected" | "clientDiscoveredDevice" | "clientDiscoveredDeviceUpdate" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDevices" | "clientIsScanningAvailable" | "clientIsScanning" | "clientScanning" | "clientNotScanning" | "clientScanningAvailable" | "clientScanningNotAvailable" | "clients">(type: T, listener: (event: ListenerEvent<ClientManager, "client" | "clientConnected" | "clientNotConnected" | "client*" | "clientConnecting" | "clientDisconnecting" | "clientIncompatible" | "clientConnectionStatus" | "clientIsConnected" | "clientDiscoveredDevice" | "clientDiscoveredDeviceUpdate" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDevices" | "clientIsScanningAvailable" | "clientIsScanning" | "clientScanning" | "clientNotScanning" | "clientScanningAvailable" | "clientScanningNotAvailable" | "clients", ClientManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "*" | "client" | "clientConnected" | "clientNotConnected" | "client*" | "clientConnecting" | "clientDisconnecting" | "clientIncompatible" | "clientConnectionStatus" | "clientIsConnected" | "clientDiscoveredDevice" | "clientDiscoveredDeviceUpdate" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDevices" | "clientIsScanningAvailable" | "clientIsScanning" | "clientScanning" | "clientNotScanning" | "clientScanningAvailable" | "clientScanningNotAvailable" | "clients">(type: T, listener: (event: ListenerEvent<ClientManager, "client" | "clientConnected" | "clientNotConnected" | "client*" | "clientConnecting" | "clientDisconnecting" | "clientIncompatible" | "clientConnectionStatus" | "clientIsConnected" | "clientDiscoveredDevice" | "clientDiscoveredDeviceUpdate" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDevices" | "clientIsScanningAvailable" | "clientIsScanning" | "clientScanning" | "clientNotScanning" | "clientScanningAvailable" | "clientScanningNotAvailable" | "clients", ClientManagerEventMessages, T>) => void) => void;
  get removeEventListeners(): <T extends "*" | "client" | "clientConnected" | "clientNotConnected" | "client*" | "clientConnecting" | "clientDisconnecting" | "clientIncompatible" | "clientConnectionStatus" | "clientIsConnected" | "clientDiscoveredDevice" | "clientDiscoveredDeviceUpdate" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDevices" | "clientIsScanningAvailable" | "clientIsScanning" | "clientScanning" | "clientNotScanning" | "clientScanningAvailable" | "clientScanningNotAvailable" | "clients">(type: T) => void;
}
declare const _default: ClientManager;
type PubSubPeer = ServerClient | Client;
interface PubSubManagerEventMessages {
  peerConnected: {
    peer: PubSubPeer;
  };
  peerNotConnected: {
    peer: PubSubPeer;
  };
  subscribed: {
    peer: PubSubPeer;
    type: string;
  };
  unsubscribed: {
    peer: PubSubPeer;
    type: string;
  };
  peerSubscribed: {
    peer: PubSubPeer;
    type: string;
  };
  peerUnsubscribed: {
    peer: PubSubPeer;
    type: string;
  };
  published: {
    peers: PubSubPeer[];
    type: string;
    data: DataView;
  };
  peerPublished: {
    peer: PubSubPeer;
    type: string;
    data: DataView;
  };
}
type PubSubEvent = {
  type: string;
  target: PubSubManager;
  message: PubSubEventMessage;
};
type PubSubEventMessage = {
  /** the peer (another window, an iframe, a server...) it came from. Undefined when isLocal */
  peer?: PubSubPeer;
  /** published in this page (by a channel, or by the manager for a channel's listeners), not received from a peer */
  isLocal: boolean;
  /** the channel that published it, when isLocal and it came from one (undefined: published on the manager) */
  channel?: PubSubChannel;
  /** this listener's own copy */
  data: DataView;
};
type PubSubListener = (event: PubSubEvent) => void;
/**
 * "local": the others in this page: its channels (see PubSubManager.createChannel), and the manager's own listeners
 * when a channel publishes
 */
type PubSubPeerOrType = PubSubPeer | ServerType | "local";
type BasePubSubManagerOptions = {
  /**
   * Usually left out: messages are matched by type, whoever sent them. Peers can be peer objects (one connection),
   * peer types (eg "broadcast", "window"), and/or "local" (the others in this page).
   *
   * When publishing: only send to these (eg ["local"]: only this page, no peers). Left out: every peer that
   * subscribed, and everyone in this page but the publisher.
   *
   * When subscribing: only ask these peers, out of the ones connected right now, to send this type. It doesn't filter
   * what the listener gets (it gets this type from any peer that sends it), and peers that connect
   * later are asked too. ["local"]: ask no peers.
   */
  peers?: PubSubPeerOrType[];
  /** the opposite of peers: skip these (when publishing, don't send to them; when subscribing, don't ask them) */
  ignorePeers?: PubSubPeerOrType[];
};
type PubSubManagerPublishOptions = BasePubSubManagerOptions;
type PubSubManagerListenerOptions = BasePubSubManagerOptions & EventDispatcherOptions;
interface PubSubManagerPeerSubscriptionGuardManagerArg {
  peer: PubSubPeer;
  type: string;
  data: DataView;
  sendingPeer?: PubSubPeer;
}
declare class PubSubManager {
  #private;
  get addEventListener(): <T extends "*" | "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T, listener: (event: ListenerEvent<PubSubManager, "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished", PubSubManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "*" | "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T, listener: (event: ListenerEvent<PubSubManager, "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished", PubSubManagerEventMessages, T>) => void) => void;
  get waitForEvent(): <T extends "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<PubSubManager, "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished", PubSubManagerEventMessages, T>>;
  get removeEventListeners(): <T extends "*" | "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T) => void;
  get removeAllEventListeners(): () => void;
  static readonly shared: PubSubManager;
  protected _init(): void;
  get peers(): PubSubPeer[];
  /**
   * Listen for a type from peers (other windows, iframes, the parent page, servers) and from this page's channels.
   * Never from the manager's own publish: like everyone here, the manager doesn't hear itself
   */
  subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions): void;
  /** @internal (a channel's subscribe) */
  _subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions, channel?: PubSubChannel): void;
  /** removes a listener added with subscribe (a channel's are removed with its own unsubscribe or close) */
  unsubscribe(type: string, listener: PubSubListener): void;
  /** @internal (a channel's unsubscribe) */
  _unsubscribe(type: string, listener: PubSubListener, channel?: PubSubChannel): void;
  /**
   * Send a type to every peer that subscribed to it, and to this page's channels (a moment later, as messages from
   * peers arrive). Not to the manager's own listeners: nobody hears itself. Returns the peers it was sent to
   */
  publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions): PubSubPeer[];
  /** @internal (a channel's publish: its own listeners don't get it) */
  _publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions, channel?: PubSubChannel): PubSubPeer[];
  /** the channels that are open */
  get channels(): PubSubChannel[];
  /**
   * Optional: a module's own handle, so it can talk to the rest of this page too. Everyone hears everyone else and
   * nobody hears itself: its listeners get messages from peers, other channels and the manager's publish, and what it
   * publishes goes to peers, other channels and the manager's listeners, never back to itself. close() removes all of
   * its listeners. Each call gives a new channel
   */
  createChannel(): PubSubChannel;
  /** @internal (PubSubChannel.close) */
  _closeChannel(channel: PubSubChannel): void;
  private _parsePeerMessage;
  peerSubscriptionGuardManager: GuardManager<[PubSubManagerPeerSubscriptionGuardManagerArg]>;
}
/**
 * A module's own handle on the PubSubManager (PubSubManager.createChannel): same types, peers and options, plus the
 * other modules in this page. What it publishes never comes back to its own listeners, and close() removes all of them
 */
export declare class PubSubChannel {
  #private;
  constructor(manager: PubSubManager);
  get isClosed(): boolean;
  /** listen for a type: from peers, other channels and the manager's publish (not from this channel's own publish) */
  subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions): void;
  unsubscribe(type: string, listener: PubSubListener): void;
  /** send a type to peers that subscribed, the other channels and the manager's listeners (not this channel's own) */
  publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions): PubSubPeer[];
  /** removes all of this channel's listeners: it can't be used after */
  close(): void;
}
declare const _default$3: PubSubManager;
interface BaseScannerManagerScannerEventMessage {
  scanner: ScannerLike;
}
type ScannerManagerScannerEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<ScannerEventMessages, "scanner">, BaseScannerManagerScannerEventMessage>;
declare const wildcardScannerEventType: "scanner*";
type WildcardScannerEventMessage<BaseMessage> = { [K in ScannerEventType]: BaseMessage & (K extends keyof ScannerEventMessages ? IfAny<ScannerEventMessages[K], {}, ScannerEventMessages[K]> : {}) & {
  scannerEventType: K;
  scanner: ScannerLike;
}; }[ScannerEventType];
interface BaseScannerManagerEventMessages {
  scanner: {
    scanner: ScannerLike;
  };
  scanners: {
    scanners: ScannerLike[];
  };
  discoveredDevices: {
    discoveredDevices: DiscoveredDevicesMap;
  };
  [wildcardScannerEventType]: WildcardScannerEventMessage<BaseScannerManagerScannerEventMessage>;
}
type ScannerManagerEventMessages = ScannerManagerScannerEventMessages & BaseScannerManagerEventMessages;
declare class ScannerManager {
  #private;
  static readonly shared: ScannerManager;
  constructor();
  get scanners(): ScannerLike[];
  get discoveredDevices(): DiscoveredDevicesMap;
  private _onScanner;
  get addEventListener(): <T extends "*" | "discoveredDevices" | "scanner*" | "scanner" | "scannerDiscoveredDevice" | "scannerDiscoveredDeviceUpdate" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerScanning" | "scannerNotScanning" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scanners">(type: T, listener: (event: ListenerEvent<ScannerManager, "discoveredDevices" | "scanner*" | "scanner" | "scannerDiscoveredDevice" | "scannerDiscoveredDeviceUpdate" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerScanning" | "scannerNotScanning" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scanners", ScannerManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "*" | "discoveredDevices" | "scanner*" | "scanner" | "scannerDiscoveredDevice" | "scannerDiscoveredDeviceUpdate" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerScanning" | "scannerNotScanning" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scanners">(type: T, listener: (event: ListenerEvent<ScannerManager, "discoveredDevices" | "scanner*" | "scanner" | "scannerDiscoveredDevice" | "scannerDiscoveredDeviceUpdate" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerScanning" | "scannerNotScanning" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scanners", ScannerManagerEventMessages, T>) => void) => void;
  get removeEventListeners(): <T extends "*" | "discoveredDevices" | "scanner*" | "scanner" | "scannerDiscoveredDevice" | "scannerDiscoveredDeviceUpdate" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerScanning" | "scannerNotScanning" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scanners">(type: T) => void;
}
declare const _default$4: ScannerManager;
/**
 * A Bluetooth library (e.g. a Capacitor or React Native Bluetooth plugin), as the SDK uses it: plain calls into the
 * library, with no SDK logic. BluetoothAdapterScanner and its connection manager do the rest (finding the device's
 * characteristics, connecting, messages, firmware updates), so an adapter only needs to change when the library does.
 *
 * Data is DataView in both directions, and UUIDs are strings (any case; full or 16-bit). Calls are made one at a time
 * (each waits for the last to finish), so the library doesn't need to queue them.
 *
 * See capacitorCommunityAdapter and capgoAdapter for adapters of 2 Capacitor plugins.
 */
interface BluetoothAdapter {
  /** for logs */
  readonly name?: string;
  /** called once, before anything else (e.g. the library's initialize, or asking for permissions) */
  initialize?(): Promise<void>;
  /** whether Bluetooth is on */
  isEnabled(): Promise<boolean>;
  /** calls `callback` when Bluetooth is turned on or off. Without it, isEnabled is checked every few seconds */
  onEnabledChange?(callback: (enabled: boolean) => void): Promise<void> | void;
  /**
   * scans for devices advertising one of `serviceUUIDs`, calling `onResult` for each advertisement (repeats included:
   * the SDK updates the device's rssi and expires devices it stops hearing from)
   */
  startScan(serviceUUIDs: string[], onResult: (result: BluetoothAdapterScanResult) => void): Promise<void>;
  stopScan(): Promise<void>;
  /** connects (without discovering services), calling `onDisconnect` whenever the connection is lost or closed */
  connect(deviceId: string, onDisconnect: () => void): Promise<void>;
  disconnect(deviceId: string): Promise<void>;
  /** discovers the device's services and characteristics (once connected) */
  getServices(deviceId: string): Promise<BluetoothAdapterService[]>;
  /** calls `onValue` with each notification (or indication) of the characteristic */
  startNotifications(deviceId: string, service: string, characteristic: string, onValue: (value: DataView) => void): Promise<void>;
  read(deviceId: string, service: string, characteristic: string): Promise<DataView>;
  write(deviceId: string, service: string, characteristic: string, value: DataView, withResponse: boolean): Promise<void>;
  /**
   * asks for a larger MTU after connecting (Android needs it: otherwise messages are 20 bytes). Returns the MTU, if
   * known. Leave it out where the library or platform negotiates it (e.g. iOS)
   */
  requestMtu?(deviceId: string, mtu: number): Promise<number | void>;
  /**
   * the devices among `deviceIds` (ones connected to before) that can be connected to without scanning first, e.g.
   * the community plugin's getDevices. Leave it out if the library can't
   */
  getKnownDevices?(deviceIds: string[]): Promise<{
    deviceId: string;
    name?: string;
  }[]>;
}
interface BluetoothAdapterScanResult {
  deviceId: string;
  name?: string;
  rssi?: number;
  /** the first manufacturer data, as [company id u16 (little-endian)][data] - how the device says what it is */
  manufacturerData?: DataView;
}
interface BluetoothAdapterService {
  uuid: string;
  characteristics: BluetoothAdapterCharacteristic[];
}
interface BluetoothAdapterCharacteristic {
  uuid: string;
  /** what it supports (the SDK knows its own characteristics' properties, so this is optional) */
  properties?: Partial<{
    read: boolean;
    write: boolean;
    writeWithoutResponse: boolean;
    notify: boolean;
    indicate: boolean;
  }>;
}
/** [company id u16 (little-endian)][data], as BluetoothAdapterScanResult.manufacturerData */
export declare function manufacturerDataToDataView(companyId: number, data: DataView | ArrayBuffer | ArrayLike<number>): DataView<ArrayBuffer>;
/** what the connection manager needs from its scanner (BluetoothAdapterScanner) */
interface BluetoothAdapterConnectionManagerScanner {
  readonly adapter: BluetoothAdapter;
  /** runs `operation` once the ones before it are done (one Bluetooth call at a time) */
  _queue<T>(operation: () => Promise<T>): Promise<T>;
  /** the device was connected to: remembered for next time */
  _onConnected(connectionManager: BluetoothAdapterConnectionManager): void;
  /** the name the device advertised, if it was discovered */
  _getAdvertisedName(deviceId: string): string | undefined;
}
/** A device connected to through a BluetoothAdapter (see BluetoothAdapterScanner) */
declare class BluetoothAdapterConnectionManager extends BluetoothConnectionManager {
  #private;
  get bluetoothId(): string;
  constructor(scanner: BluetoothAdapterConnectionManagerScanner, deviceId: string);
  get advertisedName(): string | undefined;
  protected hasCharacteristic(characteristicName: BluetoothCharacteristicName): boolean;
  get firmwareUpdateTypes(): ("smp" | "ota")[];
  connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
  get canReconnect(): boolean;
  reconnect(): Promise<boolean>;
  writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer): Promise<void>;
  disconnect(): Promise<boolean>;
}
/**
 * Scans for and connects to devices through a BluetoothAdapter: a Bluetooth library the SDK doesn't use directly (e.g.
 * a Capacitor plugin). Created with useBluetoothAdapter: there's one, like the other scanners
 */
declare class BluetoothAdapterScanner extends BaseScanner {
  #private;
  readonly connectionType = "bluetooth";
  get adapter(): BluetoothAdapter;
  constructor(adapter: BluetoothAdapter);
  get ready(): Promise<void>;
  /** @private runs `operation` once the ones before it are done (some libraries fail on overlapping calls) */
  _queue<T>(operation: () => Promise<T>): Promise<T>;
  startScan(): boolean;
  stopScan(): boolean;
  /** @private */
  _getAdvertisedName(deviceId: string): string | undefined;
  _createConnectionManager(bluetoothId: string): BluetoothAdapterConnectionManager;
  /** @private */
  _onConnected(connectionManager: BluetoothAdapterConnectionManager): void;
}
/**
 * Scans for and connects to devices with a Bluetooth library the SDK doesn't use directly, e.g. in a Capacitor app:
 *
 *     BW.useBluetoothAdapter(BW.capacitorCommunityAdapter(BleClient));
 *
 * Creates the scanner (BluetoothAdapterScanner) once, and returns it. It's one of ScannerManager's scanners, like the
 * others: scan with it, and connect to its discovered devices. Calling it again with another adapter throws
 */
declare function useBluetoothAdapter(adapter: BluetoothAdapter): BluetoothAdapterScanner;
interface CommunityBleClient {
  initialize(options?: object): Promise<void>;
  isEnabled(): Promise<boolean>;
  startEnabledNotifications(callback: (enabled: boolean) => void): Promise<void>;
  requestLEScan(options: {
    services?: string[];
    allowDuplicates?: boolean;
  }, callback: (result: {
    device: {
      deviceId: string;
      name?: string;
    };
    localName?: string;
    rssi?: number;
    manufacturerData?: {
      [companyId: string]: DataView;
    };
  }) => void): Promise<void>;
  stopLEScan(): Promise<void>;
  connect(deviceId: string, onDisconnect?: (deviceId: string) => void, options?: object): Promise<void>;
  disconnect(deviceId: string): Promise<void>;
  discoverServices(deviceId: string): Promise<void>;
  getServices(deviceId: string): Promise<BluetoothAdapterService[]>;
  startNotifications(deviceId: string, service: string, characteristic: string, callback: (value: DataView) => void): Promise<void>;
  read(deviceId: string, service: string, characteristic: string): Promise<DataView>;
  write(deviceId: string, service: string, characteristic: string, value: DataView): Promise<void>;
  writeWithoutResponse(deviceId: string, service: string, characteristic: string, value: DataView): Promise<void>;
  getDevices(deviceIds: string[]): Promise<{
    deviceId: string;
    name?: string;
  }[]>;
}
/**
 * An adapter for @capacitor-community/bluetooth-le, from its BleClient:
 *
 *     import { BleClient } from "@capacitor-community/bluetooth-le";
 *     BW.useBluetoothAdapter(BW.capacitorCommunityAdapter(BleClient));
 *
 * (The plugin has no call to ask for a larger MTU, so there's no requestMtu.)
 */
export declare function capacitorCommunityAdapter(BleClient: CommunityBleClient): BluetoothAdapter;
interface CapgoBluetoothLowEnergy {
  initialize(options: {
    mode: "central";
  }): Promise<void>;
  isEnabled(): Promise<{
    enabled: boolean;
  }>;
  startScan(options: {
    services?: string[];
    timeout?: number;
    allowDuplicates?: boolean;
  }): Promise<void>;
  stopScan(): Promise<void>;
  connect(options: {
    deviceId: string;
  }): Promise<void>;
  disconnect(options: {
    deviceId: string;
  }): Promise<void>;
  discoverServices(options: {
    deviceId: string;
  }): Promise<void>;
  getServices(options: {
    deviceId: string;
  }): Promise<{
    services: BluetoothAdapterService[];
  }>;
  startCharacteristicNotifications(options: {
    deviceId: string;
    service: string;
    characteristic: string;
  }): Promise<void>;
  readCharacteristic(options: {
    deviceId: string;
    service: string;
    characteristic: string;
  }): Promise<{
    value: number[];
  }>;
  writeCharacteristic(options: {
    deviceId: string;
    service: string;
    characteristic: string;
    value: number[];
    type: "withResponse" | "withoutResponse";
  }): Promise<void>;
  requestMtu?(options: {
    deviceId: string;
    mtu: number;
  }): Promise<{
    mtu: number;
  }>;
  addListener(eventName: string, listener: (event: any) => void): Promise<unknown>;
}
/**
 * An adapter for @capgo/capacitor-bluetooth-low-energy, from its BluetoothLowEnergy plugin object:
 *
 *     import { BluetoothLowEnergy } from "@capgo/capacitor-bluetooth-low-energy";
 *     BW.useBluetoothAdapter(BW.capgoAdapter(BluetoothLowEnergy));
 *
 * (Bluetooth being on is checked every few seconds: not every version of the plugin has an event for it.)
 */
export declare function capgoAdapter(BluetoothLowEnergy: CapgoBluetoothLowEnergy): BluetoothAdapter;
interface NativeScriptCharacteristic {
  UUID: string;
  properties?: Partial<{
    read: boolean;
    write: boolean;
    writeWithoutResponse: boolean;
    notify: boolean;
    indicate: boolean;
  }>;
}
interface NativeScriptService {
  UUID: string;
  characteristics?: NativeScriptCharacteristic[];
}
interface NativeScriptPeripheral {
  UUID: string;
  name?: string;
  localName?: string;
  RSSI?: number | string;
  manufacturerId?: number;
  advertismentData?: {
    localName?: string;
    manufacturerData?: ArrayBuffer;
    manufacturerId?: number;
  };
  services?: NativeScriptService[];
}
interface NativeScriptCharacteristicOptions {
  peripheralUUID: string;
  serviceUUID: string;
  characteristicUUID: string;
}
interface NativeScriptBluetooth {
  isBluetoothEnabled(): Promise<boolean>;
  startScanning(options: {
    filters?: {
      serviceUUID?: string;
    }[];
    avoidDuplicates?: boolean;
    onDiscovered?: (peripheral: NativeScriptPeripheral) => void;
  }): Promise<void>;
  stopScanning(): Promise<void>;
  connect(options: {
    UUID: string;
    onDisconnected?: (peripheral: {
      UUID: string;
      name?: string;
    }) => void;
    autoDiscoverAll?: boolean;
  }): Promise<{
    services?: NativeScriptService[];
  } | void>;
  disconnect(options: {
    UUID: string;
  }): Promise<void>;
  startNotifying(options: NativeScriptCharacteristicOptions & {
    onNotify: (result: {
      value: ArrayBuffer;
    }) => void;
  }): Promise<unknown>;
  read(options: NativeScriptCharacteristicOptions): Promise<{
    value: ArrayBuffer;
  } | unknown>;
  write(options: NativeScriptCharacteristicOptions & {
    value: number[];
  }): Promise<unknown>;
  writeWithoutResponse(options: NativeScriptCharacteristicOptions & {
    value: number[];
  }): Promise<unknown>;
  requestMtu?(options: {
    peripheralUUID: string;
    value: number;
  }): Promise<number>;
}
/**
 * An adapter for @nativescript-community/ble, from its Bluetooth object:
 *
 *     import { Bluetooth } from "@nativescript-community/ble";
 *     BW.useBluetoothAdapter(BW.nativescriptAdapter(new Bluetooth()));
 *
 * (Connecting discovers the device's services, so getServices returns them. Bluetooth being on is checked every few
 * seconds.)
 */
export declare function nativescriptAdapter(bluetooth: NativeScriptBluetooth): BluetoothAdapter;
/** data as an LZ4 frame (independent blocks, content size, no checksums) */
export declare function compressLz4Frame(data: Uint8Array): Uint8Array;
/** whether the bytes start like an LZ4 frame */
export declare function isLz4Frame(data: Uint8Array): boolean;
/** an LZ4 frame's data (any block options; checksums are skipped, not checked) */
export declare function decompressLz4Frame(frame: Uint8Array): Uint8Array;
/**
 * Import an Edge Impulse deployment ("Custom block" export: its deployment-metadata.json and trained.tflite) as a model
 * with "bw_tflite" metadata, so the device runs it with the same settings Edge Impulse trained it with.
 */
/** the parts of Edge Impulse's deployment-metadata.json that are used */
interface EdgeImpulseDeploymentMetadata {
  classes: string[];
  frequency: number;
  sensor?: string;
  project?: {
    name?: string;
  };
  impulse: {
    inputBlocks: {
      type: string;
      windowSizeMs?: number;
      frequencyHz?: number;
      resizeMode?: string;
      imageWidth?: number;
      imageHeight?: number;
    }[];
    dspBlocks: {
      type: string;
      axes?: string[];
      implementationVersion?: number;
      metadata?: {
        dspConfig?: {
          options?: Record<string, unknown>;
          normalizeData?: string;
        };
      };
      config?: Record<string, unknown>;
    }[];
    learnBlocks: {
      type: string;
      thresholds?: {
        minConfidenceRating?: number;
      };
    }[];
  };
}
interface EdgeImpulseImportOptions extends TfliteModelValidationOptions {
  /** a class (name or output index) whose inferences aren't reported, e.g. "idle" or "noise" */
  idleClass?: string | number;
  /** replaces the project's name */
  name?: string;
  /** replaces the learn block's minimum confidence */
  threshold?: number;
}
/**
 * The "bw_tflite" metadata for an Edge Impulse deployment (deployment-metadata.json, as an object or JSON text).
 * Throws for impulses the device can't run (e.g. spectral analysis, or axes it doesn't send in that order).
 */
export declare function getEdgeImpulseTfliteMetadata(deploymentMetadata: EdgeImpulseDeploymentMetadata | string, { idleClass, name, threshold }?: Omit<EdgeImpulseImportOptions, keyof TfliteModelValidationOptions>): TfliteModelMetadata;
/**
 * The trained model (trained.tflite from Edge Impulse's "Custom block" export) with "bw_tflite" metadata from its
 * deployment-metadata.json, ready for uploadTfliteModel. Validates it like createTfliteModel (pass the device's
 * information to check against what it supports).
 */
export declare function importEdgeImpulseModel(deploymentMetadata: EdgeImpulseDeploymentMetadata | string, model: TfliteModelSource, { idleClass, name, threshold, ...validationOptions }?: EdgeImpulseImportOptions): ArrayBuffer;
/** how an SVG is sized and placed */
type ParseSvgOptions = {
  /** crop to the shapes (removes empty space around them). Default false */
  fit?: boolean;
  /** scale to this width (px). With height too, the SVG is stretched to both */
  width?: number;
  /** scale to this height (px) */
  height?: number;
  /** width / height, used if only one of width and height is given */
  aspectRatio?: number;
  offsetX?: number;
  offsetY?: number;
  /** around (0, 0), as sprites are drawn (default true), or from (0, 0) */
  centered?: boolean;
  /** the display the commands are for (to measure them in its message sizes) */
  displayManager?: DisplayManagerInterface;
  /**
   * draw <text> (default true): each as a bitmap of how the browser renders it (its own fonts, at the size it's
   * converted at), in its fill color. Not where nothing can render it (eg a worker, or Node without @napi-rs/canvas)
   */
  includeText?: boolean;
};
type SvgToDisplayContextCommandsOptions = ParseSvgOptions & {
  /** how many colors (2-16), including color 0, the background */
  numberOfColors: number;
  /** where the SVG's color indices start (default 0) */
  paletteOffset?: number;
  /** draw with these colors (matched to the SVG's, index 0 is the background) instead of the SVG's own */
  colors?: string[];
};
/**
 * How an SVG becomes a sprite:
 * - "vector" (default): shapes, drawn by the display. Small, scales sharply, but within the display's limits (curves
 *   flattened to 2px, strokes at least 2px wide, 200 points per shape). Text is a bitmap of the browser's rendering
 * - "bitmap": pixels, drawn by the browser (main thread, not workers) or @napi-rs/canvas (Node). What the browser
 *   shows (gradients, text, small curves), and quick for the display to draw, but bigger, and fixed at its size.
 *   Lines much thinner than a pixel at that size (eg a 1px line in an SVG drawn at a quarter of its size) can vanish
 * - "auto": the bitmap if it's smaller than the vector shapes, or if the shapes would lose detail (simplified to fit,
 *   or text dropped); else the shapes. Shapes where bitmaps can't be drawn (eg in a worker)
 */
type SvgRenderMode = "vector" | "bitmap" | "auto";
type SvgRenderOptions = {
  /** default "vector" */
  render?: SvgRenderMode;
  /** for bitmaps: how in-between colors are drawn (default "none": crisp, as fits most SVGs) */
  dither?: DitherMode;
};
type SvgToSpriteOptions = ParseSvgOptions & SvgRenderOptions & {
  /** the sheet to add the sprite to (a sprite with the same name is replaced) */
  spriteSheet: DisplaySpriteSheet;
  spriteName: string;
  numberOfColors: number;
  /** the sheet's palette to use (made if missing). Default: the sheet's name */
  paletteName?: string;
  /** set the palette's colors from the SVG (default true), or draw it with the palette's current colors */
  overridePalette?: boolean;
  /** where in the palette the SVG's colors start (default 0) */
  paletteOffset?: number;
};
type SvgToSpriteSheetOptions = ParseSvgOptions & SvgRenderOptions & {
  /** for bitmaps: the largest sheet (bytes). Bigger bitmaps are split into strips, sprites "svg0", "svg1"... */
  maxFileLength?: number;
  /** the sprite sheet's name */
  name: string;
  /** the sprite's name (default "svg") */
  spriteName?: string;
  numberOfColors: number;
  /** default: the sheet's name */
  paletteName?: string;
  /**
   * the palette's colors (index 0 is the background): the SVG is drawn with the nearest of them, eg
   * ["black", "white"] for white shapes on the display's black. Default: the SVG's own colors
   */
  colors?: string[];
};
declare function _svgToDisplayContextCommands(svgString: string | SVGSVGElement, numberOfColors: number, paletteOffset: number, colors?: string[], options?: ParseSvgOptions): Promise<{
  commands: DisplayContextCommand[];
  colors: string[];
  width: number;
  height: number;
  approximations: Set<"simplified" | "text">;
}>;
declare function _svgToSprite(svgString: string | SVGSVGElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: ParseSvgOptions, renderOptions?: SvgRenderOptions): Promise<DisplaySprite>;
declare function _svgToSpriteSheet(svgString: string | SVGSVGElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, options?: ParseSvgOptions, colors?: string[], renderOptions?: SvgRenderOptions & {
  maxFileLength?: number;
}): Promise<DisplaySpriteSheet>;
/**
 * An SVG as display commands (eg a sprite's), with the colors they use (index 0 is the background)
 * @example const { commands, colors, width, height } = await svgToDisplayContextCommands(svg, { numberOfColors: 4, height: 100 });
 */
export declare function svgToDisplayContextCommands(svg: string | SVGSVGElement, options: SvgToDisplayContextCommandsOptions): ReturnType<typeof _svgToDisplayContextCommands>;
/** @deprecated use svgToDisplayContextCommands(svg, { numberOfColors, paletteOffset, colors, ...options }) */
export declare function svgToDisplayContextCommands(svg: string | SVGSVGElement, numberOfColors: number, paletteOffset: number, colors?: string[], options?: ParseSvgOptions): ReturnType<typeof _svgToDisplayContextCommands>;
/**
 * Adds an SVG to a sprite sheet as a sprite (its colors in the sheet's palette, unless overridePalette is false)
 * @example await svgToSprite(svg, { spriteSheet, spriteName: "icon", numberOfColors: 4, height: 50 });
 */
export declare function svgToSprite(svg: string | SVGSVGElement, options: SvgToSpriteOptions): ReturnType<typeof _svgToSprite>;
/** @deprecated use svgToSprite(svg, { spriteSheet, spriteName, numberOfColors, paletteName, overridePalette }) */
export declare function svgToSprite(svg: string | SVGSVGElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: ParseSvgOptions): ReturnType<typeof _svgToSprite>;
/**
 * An SVG as a sprite sheet with one sprite
 * @example const spriteSheet = await svgToSpriteSheet(svg, { name: "logo", numberOfColors: 4, height: 100 });
 * @example // white on the display's black, whatever the SVG's colors
 * const spriteSheet = await svgToSpriteSheet(svg, { name: "music", numberOfColors: 2, colors: ["black", "white"] });
 */
export declare function svgToSpriteSheet(svg: string | SVGSVGElement, options: SvgToSpriteSheetOptions): ReturnType<typeof _svgToSpriteSheet>;
/** @deprecated use svgToSpriteSheet(svg, { name, spriteName, numberOfColors, paletteName, ...options }) */
export declare function svgToSpriteSheet(svg: string | SVGSVGElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, options?: ParseSvgOptions): ReturnType<typeof _svgToSpriteSheet>;
export declare function getSvgStringFromDataUrl(string: string): string;
/** whether the string parses as SVG markup (no DOM needed) */
export declare function isValidSVG(svgString: string): boolean;
/**
 * Fewer points along the same line: every dropped point is within `tolerance` (px) of the result (Douglas-Peucker).
 * `closed`: the points are a ring (a polygon), whose start point is no more special than any other: the result may
 * start at another point of the ring
 */
export declare function simplifyPoints(points: Vector2[], tolerance?: number, closed?: boolean): Vector2[];
/** points -> a smooth run of cubic curves near them (least-squares fitting, Schneider's algorithm): the control points */
export declare function simplifyPointsAsCubicCurveControlPoints(points: Vector2[], error?: number): Vector2[];
/**
 * The same path in fewer, simpler curves, within `epsilon` px:
 * - curves that stay within epsilon of the straight line between their ends become segments (worked out exactly,
 *   from where the curve is farthest from it)
 * - cubic curves within epsilon of a quadratic one become that quadratic: a control point less to send, and the display
 *   flattens a quadratic into fewer edges (it allows a quadratic's edges up to its curve tolerance from the curve, about
 *   twice what it allows a cubic's), so it fills faster. Large arcs look more faceted: speed over smoothness
 * - runs of segments lose the points that keep them within epsilon / 2 of where they were (Douglas-Peucker), so straight
 *   runs drawn as many short segments become a few, and nearly straight joins merge
 * - zero-length curves are dropped
 * - `closed`: the path is filled as a closed shape, so a last segment back to the start point is dropped (the display
 *   closes it)
 * Returns the curves unchanged if nothing would be left
 */
export declare function simplifyCurves(curves: DisplayBezierCurve[], epsilon?: number, closed?: boolean): DisplayBezierCurve[];
/**
 * Where the browser loads HarfBuzz from: harfbuzzjs's dist/index.mjs, with harfbuzz.js and harfbuzz.wasm next to
 * it (eg to self-host it). Node uses the "harfbuzzjs" package instead
 */
export declare function setHarfBuzzUrl(url: string): void;
/** a font read from an SVG font by parseFont: its glyphs are lines, not outlines */
export declare function isSingleLineFont(font: Font): boolean;
/**
 * A canvas with a 2D context (getContext("2d"), getImageData...), in a browser, a worker, or Node (with
 * @napi-rs/canvas installed). Typed as a <canvas> for convenience: only use what all three have
 */
export declare function createCanvas(width?: number, height?: number): Promise<HTMLCanvasElement>;
/**
 * An image to draw on a canvas (eg to turn into a bitmap), from a URL, a file's bytes or a Blob: an ImageBitmap in
 * browsers and workers, an @napi-rs/canvas Image in Node (where a URL can also be a file path)
 */
export declare function loadImage(source: string | URL | ArrayBuffer | Uint8Array | Blob): Promise<CanvasImageSource>;
export declare function hexToRGB(hex: string): DisplayColorRGB;
export declare function projectColor(color: DisplayColorRGB, maxColor: DisplayColorRGB): number;
export declare function rgbToHex({ r, g, b }: DisplayColorRGB): string;
interface DevicePairPressureData {
  sides: { [key in Side]: PressureData; };
  sensors: { [key in Side]: PressureSensorValue[]; };
  scaledSum: number;
  normalizedSum: number;
  /** whether both sides are calibrated (see PressureData.isCalibrated) */
  isCalibrated: boolean;
  center?: CenterOfPressure;
  normalizedCenter?: CenterOfPressure;
}
interface DevicePairPressureDataEventMessage {
  pressure: DevicePairPressureData;
}
interface DevicePairPressureDataEventMessages {
  pressure: DevicePairPressureDataEventMessage;
}
type DevicePairSensorDataTimestamps = { [side in Side]: number; };
interface BaseDevicePairSensorDataEventMessage {
  timestamps: DevicePairSensorDataTimestamps;
}
type BaseDevicePairSensorDataEventMessages = DevicePairPressureDataEventMessages;
type _DevicePairSensorDataEventMessages = ExtendInterfaceValues<AddKeysAsPropertyToInterface<BaseDevicePairSensorDataEventMessages, "sensorType">, BaseDevicePairSensorDataEventMessage>;
type DevicePairSensorDataEventMessage = ValueOf<_DevicePairSensorDataEventMessages>;
interface AnyDevicePairSensorDataEventMessages {
  sensorData: DevicePairSensorDataEventMessage;
}
type DevicePairSensorDataEventMessages = _DevicePairSensorDataEventMessages & AnyDevicePairSensorDataEventMessages;
interface BaseDevicePairDeviceEventMessage {
  device: Device;
  side: Side;
}
type DevicePairDeviceEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<DeviceEventMessages, "device" | Side>, BaseDevicePairDeviceEventMessage>;
interface BaseDevicePairEventMessages {
  isConnected: {
    isConnected: boolean;
  };
  [wildcardDeviceEventType]: WildcardDeviceEventMessage<BaseDevicePairDeviceEventMessage>;
}
declare const DevicePairEventTypes: readonly ["isConnected", "device*", "pressure", "sensorData", ...("deviceOrientation" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftSmp" | "leftOta" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftBarometer" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftStepDetector" | "leftStepCounter" | "leftActivity" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPressure" | "leftButtons" | "leftTouches" | "leftLight" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTemperature" | "leftSwitches" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBatteryLevel" | "leftConnectionMessage" | "leftNotConnected" | "leftIncompatible" | "leftConnectionStatus" | "leftIsConnected" | "leftManufacturerName" | "leftModelNumber" | "leftSoftwareRevision" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftIsCharging" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftIsAuthenticated" | "leftSensorData" | "leftIsLast" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftGetTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftGetSensorConfiguration" | "leftGetTfliteInformation" | "leftTfliteStatus" | "leftGetTfliteModel" | "leftGetTfliteConfiguration" | "leftTfliteInference" | "leftGetFileTransferInformation" | "leftGetFileTransferConfiguration" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftFileBytesTransferred" | "leftIsWifiAvailable" | "leftGetWifiConfiguration" | "leftWifiStatus" | "leftIsWifiConnected" | "leftIpAddress" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftGetCameraInformation" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftGetMicrophoneInformation" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftMicrophoneRecording" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftGetDisplayInformation" | "leftGetDisplayConfiguration" | "leftDisplayContextState" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftDisplayContextCommands" | "leftGetLedInformation" | "leftSetLed" | "leftOtaInfo" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightSmp" | "rightOta" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightBarometer" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightStepDetector" | "rightStepCounter" | "rightActivity" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPressure" | "rightButtons" | "rightTouches" | "rightLight" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTemperature" | "rightSwitches" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBatteryLevel" | "rightConnectionMessage" | "rightNotConnected" | "rightIncompatible" | "rightConnectionStatus" | "rightIsConnected" | "rightManufacturerName" | "rightModelNumber" | "rightSoftwareRevision" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightIsCharging" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightIsAuthenticated" | "rightSensorData" | "rightIsLast" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightGetTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightGetSensorConfiguration" | "rightGetTfliteInformation" | "rightTfliteStatus" | "rightGetTfliteModel" | "rightGetTfliteConfiguration" | "rightTfliteInference" | "rightGetFileTransferInformation" | "rightGetFileTransferConfiguration" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightFileBytesTransferred" | "rightIsWifiAvailable" | "rightGetWifiConfiguration" | "rightWifiStatus" | "rightIsWifiConnected" | "rightIpAddress" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightGetCameraInformation" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightGetMicrophoneInformation" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightMicrophoneRecording" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightGetDisplayInformation" | "rightGetDisplayConfiguration" | "rightDisplayContextState" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightDisplayContextCommands" | "rightGetLedInformation" | "rightSetLed" | "rightOtaInfo" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus")[]];
type DevicePairEventType = (typeof DevicePairEventTypes)[number];
type DevicePairEventMessages = BaseDevicePairEventMessages & DevicePairSensorDataEventMessages & DevicePairDeviceEventMessages;
type DevicePairEventDispatcherTypes = EventDispatcherTypes<DevicePair, DevicePairEventType, DevicePairEventMessages>;
type DevicePairEvent = DevicePairEventDispatcherTypes["Event"];
type DevicePairEventMap = DevicePairEventDispatcherTypes["EventMap"];
type DevicePairEventListenerMap = DevicePairEventDispatcherTypes["EventListenerMap"];
type BoundDevicePairEventListeners = DevicePairEventDispatcherTypes["BoundEventListeners"];
export declare const DevicePairTypes: readonly ["insoles", "gloves", "rings"];
type DevicePairType = (typeof DevicePairTypes)[number];
declare class DevicePair {
  #private;
  constructor(type: DevicePairType);
  get sides(): readonly ["left", "right"];
  get type(): "insoles" | "gloves" | "rings";
  get addEventListener(): <T extends "device*" | "deviceOrientation" | "pressure" | "isConnected" | "sensorData" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "*" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftSmp" | "leftOta" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftBarometer" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftStepDetector" | "leftStepCounter" | "leftActivity" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPressure" | "leftButtons" | "leftTouches" | "leftLight" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTemperature" | "leftSwitches" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBatteryLevel" | "leftConnectionMessage" | "leftNotConnected" | "leftIncompatible" | "leftConnectionStatus" | "leftIsConnected" | "leftManufacturerName" | "leftModelNumber" | "leftSoftwareRevision" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftIsCharging" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftIsAuthenticated" | "leftSensorData" | "leftIsLast" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftGetTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftGetSensorConfiguration" | "leftGetTfliteInformation" | "leftTfliteStatus" | "leftGetTfliteModel" | "leftGetTfliteConfiguration" | "leftTfliteInference" | "leftGetFileTransferInformation" | "leftGetFileTransferConfiguration" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftFileBytesTransferred" | "leftIsWifiAvailable" | "leftGetWifiConfiguration" | "leftWifiStatus" | "leftIsWifiConnected" | "leftIpAddress" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftGetCameraInformation" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftGetMicrophoneInformation" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftMicrophoneRecording" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftGetDisplayInformation" | "leftGetDisplayConfiguration" | "leftDisplayContextState" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftDisplayContextCommands" | "leftGetLedInformation" | "leftSetLed" | "leftOtaInfo" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightSmp" | "rightOta" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightBarometer" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightStepDetector" | "rightStepCounter" | "rightActivity" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPressure" | "rightButtons" | "rightTouches" | "rightLight" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTemperature" | "rightSwitches" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBatteryLevel" | "rightConnectionMessage" | "rightNotConnected" | "rightIncompatible" | "rightConnectionStatus" | "rightIsConnected" | "rightManufacturerName" | "rightModelNumber" | "rightSoftwareRevision" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightIsCharging" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightIsAuthenticated" | "rightSensorData" | "rightIsLast" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightGetTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightGetSensorConfiguration" | "rightGetTfliteInformation" | "rightTfliteStatus" | "rightGetTfliteModel" | "rightGetTfliteConfiguration" | "rightTfliteInference" | "rightGetFileTransferInformation" | "rightGetFileTransferConfiguration" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightFileBytesTransferred" | "rightIsWifiAvailable" | "rightGetWifiConfiguration" | "rightWifiStatus" | "rightIsWifiConnected" | "rightIpAddress" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightGetCameraInformation" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightGetMicrophoneInformation" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightMicrophoneRecording" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightGetDisplayInformation" | "rightGetDisplayConfiguration" | "rightDisplayContextState" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightDisplayContextCommands" | "rightGetLedInformation" | "rightSetLed" | "rightOtaInfo" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus">(type: T, listener: (event: ListenerEvent<DevicePair, "device*" | "deviceOrientation" | "pressure" | "isConnected" | "sensorData" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftSmp" | "leftOta" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftBarometer" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftStepDetector" | "leftStepCounter" | "leftActivity" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPressure" | "leftButtons" | "leftTouches" | "leftLight" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTemperature" | "leftSwitches" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBatteryLevel" | "leftConnectionMessage" | "leftNotConnected" | "leftIncompatible" | "leftConnectionStatus" | "leftIsConnected" | "leftManufacturerName" | "leftModelNumber" | "leftSoftwareRevision" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftIsCharging" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftIsAuthenticated" | "leftSensorData" | "leftIsLast" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftGetTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftGetSensorConfiguration" | "leftGetTfliteInformation" | "leftTfliteStatus" | "leftGetTfliteModel" | "leftGetTfliteConfiguration" | "leftTfliteInference" | "leftGetFileTransferInformation" | "leftGetFileTransferConfiguration" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftFileBytesTransferred" | "leftIsWifiAvailable" | "leftGetWifiConfiguration" | "leftWifiStatus" | "leftIsWifiConnected" | "leftIpAddress" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftGetCameraInformation" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftGetMicrophoneInformation" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftMicrophoneRecording" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftGetDisplayInformation" | "leftGetDisplayConfiguration" | "leftDisplayContextState" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftDisplayContextCommands" | "leftGetLedInformation" | "leftSetLed" | "leftOtaInfo" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightSmp" | "rightOta" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightBarometer" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightStepDetector" | "rightStepCounter" | "rightActivity" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPressure" | "rightButtons" | "rightTouches" | "rightLight" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTemperature" | "rightSwitches" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBatteryLevel" | "rightConnectionMessage" | "rightNotConnected" | "rightIncompatible" | "rightConnectionStatus" | "rightIsConnected" | "rightManufacturerName" | "rightModelNumber" | "rightSoftwareRevision" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightIsCharging" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightIsAuthenticated" | "rightSensorData" | "rightIsLast" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightGetTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightGetSensorConfiguration" | "rightGetTfliteInformation" | "rightTfliteStatus" | "rightGetTfliteModel" | "rightGetTfliteConfiguration" | "rightTfliteInference" | "rightGetFileTransferInformation" | "rightGetFileTransferConfiguration" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightFileBytesTransferred" | "rightIsWifiAvailable" | "rightGetWifiConfiguration" | "rightWifiStatus" | "rightIsWifiConnected" | "rightIpAddress" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightGetCameraInformation" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightGetMicrophoneInformation" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightMicrophoneRecording" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightGetDisplayInformation" | "rightGetDisplayConfiguration" | "rightDisplayContextState" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightDisplayContextCommands" | "rightGetLedInformation" | "rightSetLed" | "rightOtaInfo" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus", DevicePairEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
  get removeEventListener(): <T extends "device*" | "deviceOrientation" | "pressure" | "isConnected" | "sensorData" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "*" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftSmp" | "leftOta" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftBarometer" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftStepDetector" | "leftStepCounter" | "leftActivity" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPressure" | "leftButtons" | "leftTouches" | "leftLight" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTemperature" | "leftSwitches" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBatteryLevel" | "leftConnectionMessage" | "leftNotConnected" | "leftIncompatible" | "leftConnectionStatus" | "leftIsConnected" | "leftManufacturerName" | "leftModelNumber" | "leftSoftwareRevision" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftIsCharging" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftIsAuthenticated" | "leftSensorData" | "leftIsLast" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftGetTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftGetSensorConfiguration" | "leftGetTfliteInformation" | "leftTfliteStatus" | "leftGetTfliteModel" | "leftGetTfliteConfiguration" | "leftTfliteInference" | "leftGetFileTransferInformation" | "leftGetFileTransferConfiguration" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftFileBytesTransferred" | "leftIsWifiAvailable" | "leftGetWifiConfiguration" | "leftWifiStatus" | "leftIsWifiConnected" | "leftIpAddress" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftGetCameraInformation" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftGetMicrophoneInformation" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftMicrophoneRecording" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftGetDisplayInformation" | "leftGetDisplayConfiguration" | "leftDisplayContextState" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftDisplayContextCommands" | "leftGetLedInformation" | "leftSetLed" | "leftOtaInfo" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightSmp" | "rightOta" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightBarometer" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightStepDetector" | "rightStepCounter" | "rightActivity" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPressure" | "rightButtons" | "rightTouches" | "rightLight" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTemperature" | "rightSwitches" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBatteryLevel" | "rightConnectionMessage" | "rightNotConnected" | "rightIncompatible" | "rightConnectionStatus" | "rightIsConnected" | "rightManufacturerName" | "rightModelNumber" | "rightSoftwareRevision" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightIsCharging" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightIsAuthenticated" | "rightSensorData" | "rightIsLast" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightGetTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightGetSensorConfiguration" | "rightGetTfliteInformation" | "rightTfliteStatus" | "rightGetTfliteModel" | "rightGetTfliteConfiguration" | "rightTfliteInference" | "rightGetFileTransferInformation" | "rightGetFileTransferConfiguration" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightFileBytesTransferred" | "rightIsWifiAvailable" | "rightGetWifiConfiguration" | "rightWifiStatus" | "rightIsWifiConnected" | "rightIpAddress" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightGetCameraInformation" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightGetMicrophoneInformation" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightMicrophoneRecording" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightGetDisplayInformation" | "rightGetDisplayConfiguration" | "rightDisplayContextState" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightDisplayContextCommands" | "rightGetLedInformation" | "rightSetLed" | "rightOtaInfo" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus">(type: T, listener: (event: ListenerEvent<DevicePair, "device*" | "deviceOrientation" | "pressure" | "isConnected" | "sensorData" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftSmp" | "leftOta" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftBarometer" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftStepDetector" | "leftStepCounter" | "leftActivity" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPressure" | "leftButtons" | "leftTouches" | "leftLight" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTemperature" | "leftSwitches" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBatteryLevel" | "leftConnectionMessage" | "leftNotConnected" | "leftIncompatible" | "leftConnectionStatus" | "leftIsConnected" | "leftManufacturerName" | "leftModelNumber" | "leftSoftwareRevision" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftIsCharging" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftIsAuthenticated" | "leftSensorData" | "leftIsLast" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftGetTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftGetSensorConfiguration" | "leftGetTfliteInformation" | "leftTfliteStatus" | "leftGetTfliteModel" | "leftGetTfliteConfiguration" | "leftTfliteInference" | "leftGetFileTransferInformation" | "leftGetFileTransferConfiguration" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftFileBytesTransferred" | "leftIsWifiAvailable" | "leftGetWifiConfiguration" | "leftWifiStatus" | "leftIsWifiConnected" | "leftIpAddress" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftGetCameraInformation" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftGetMicrophoneInformation" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftMicrophoneRecording" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftGetDisplayInformation" | "leftGetDisplayConfiguration" | "leftDisplayContextState" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftDisplayContextCommands" | "leftGetLedInformation" | "leftSetLed" | "leftOtaInfo" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightSmp" | "rightOta" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightBarometer" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightStepDetector" | "rightStepCounter" | "rightActivity" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPressure" | "rightButtons" | "rightTouches" | "rightLight" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTemperature" | "rightSwitches" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBatteryLevel" | "rightConnectionMessage" | "rightNotConnected" | "rightIncompatible" | "rightConnectionStatus" | "rightIsConnected" | "rightManufacturerName" | "rightModelNumber" | "rightSoftwareRevision" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightIsCharging" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightIsAuthenticated" | "rightSensorData" | "rightIsLast" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightGetTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightGetSensorConfiguration" | "rightGetTfliteInformation" | "rightTfliteStatus" | "rightGetTfliteModel" | "rightGetTfliteConfiguration" | "rightTfliteInference" | "rightGetFileTransferInformation" | "rightGetFileTransferConfiguration" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightFileBytesTransferred" | "rightIsWifiAvailable" | "rightGetWifiConfiguration" | "rightWifiStatus" | "rightIsWifiConnected" | "rightIpAddress" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightGetCameraInformation" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightGetMicrophoneInformation" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightMicrophoneRecording" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightGetDisplayInformation" | "rightGetDisplayConfiguration" | "rightDisplayContextState" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightDisplayContextCommands" | "rightGetLedInformation" | "rightSetLed" | "rightOtaInfo" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus", DevicePairEventMessages, T>) => void) => void;
  get waitForEvent(): <T extends "device*" | "deviceOrientation" | "pressure" | "isConnected" | "sensorData" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftSmp" | "leftOta" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftBarometer" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftStepDetector" | "leftStepCounter" | "leftActivity" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPressure" | "leftButtons" | "leftTouches" | "leftLight" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTemperature" | "leftSwitches" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBatteryLevel" | "leftConnectionMessage" | "leftNotConnected" | "leftIncompatible" | "leftConnectionStatus" | "leftIsConnected" | "leftManufacturerName" | "leftModelNumber" | "leftSoftwareRevision" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftIsCharging" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftIsAuthenticated" | "leftSensorData" | "leftIsLast" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftGetTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftGetSensorConfiguration" | "leftGetTfliteInformation" | "leftTfliteStatus" | "leftGetTfliteModel" | "leftGetTfliteConfiguration" | "leftTfliteInference" | "leftGetFileTransferInformation" | "leftGetFileTransferConfiguration" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftFileBytesTransferred" | "leftIsWifiAvailable" | "leftGetWifiConfiguration" | "leftWifiStatus" | "leftIsWifiConnected" | "leftIpAddress" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftGetCameraInformation" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftGetMicrophoneInformation" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftMicrophoneRecording" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftGetDisplayInformation" | "leftGetDisplayConfiguration" | "leftDisplayContextState" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftDisplayContextCommands" | "leftGetLedInformation" | "leftSetLed" | "leftOtaInfo" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightSmp" | "rightOta" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightBarometer" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightStepDetector" | "rightStepCounter" | "rightActivity" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPressure" | "rightButtons" | "rightTouches" | "rightLight" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTemperature" | "rightSwitches" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBatteryLevel" | "rightConnectionMessage" | "rightNotConnected" | "rightIncompatible" | "rightConnectionStatus" | "rightIsConnected" | "rightManufacturerName" | "rightModelNumber" | "rightSoftwareRevision" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightIsCharging" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightIsAuthenticated" | "rightSensorData" | "rightIsLast" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightGetTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightGetSensorConfiguration" | "rightGetTfliteInformation" | "rightTfliteStatus" | "rightGetTfliteModel" | "rightGetTfliteConfiguration" | "rightTfliteInference" | "rightGetFileTransferInformation" | "rightGetFileTransferConfiguration" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightFileBytesTransferred" | "rightIsWifiAvailable" | "rightGetWifiConfiguration" | "rightWifiStatus" | "rightIsWifiConnected" | "rightIpAddress" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightGetCameraInformation" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightGetMicrophoneInformation" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightMicrophoneRecording" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightGetDisplayInformation" | "rightGetDisplayConfiguration" | "rightDisplayContextState" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightDisplayContextCommands" | "rightGetLedInformation" | "rightSetLed" | "rightOtaInfo" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<DevicePair, "device*" | "deviceOrientation" | "pressure" | "isConnected" | "sensorData" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftSmp" | "leftOta" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftBarometer" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftStepDetector" | "leftStepCounter" | "leftActivity" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPressure" | "leftButtons" | "leftTouches" | "leftLight" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTemperature" | "leftSwitches" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBatteryLevel" | "leftConnectionMessage" | "leftNotConnected" | "leftIncompatible" | "leftConnectionStatus" | "leftIsConnected" | "leftManufacturerName" | "leftModelNumber" | "leftSoftwareRevision" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftIsCharging" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftIsAuthenticated" | "leftSensorData" | "leftIsLast" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftGetTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftGetSensorConfiguration" | "leftGetTfliteInformation" | "leftTfliteStatus" | "leftGetTfliteModel" | "leftGetTfliteConfiguration" | "leftTfliteInference" | "leftGetFileTransferInformation" | "leftGetFileTransferConfiguration" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftFileBytesTransferred" | "leftIsWifiAvailable" | "leftGetWifiConfiguration" | "leftWifiStatus" | "leftIsWifiConnected" | "leftIpAddress" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftGetCameraInformation" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftGetMicrophoneInformation" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftMicrophoneRecording" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftGetDisplayInformation" | "leftGetDisplayConfiguration" | "leftDisplayContextState" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftDisplayContextCommands" | "leftGetLedInformation" | "leftSetLed" | "leftOtaInfo" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightSmp" | "rightOta" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightBarometer" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightStepDetector" | "rightStepCounter" | "rightActivity" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPressure" | "rightButtons" | "rightTouches" | "rightLight" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTemperature" | "rightSwitches" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBatteryLevel" | "rightConnectionMessage" | "rightNotConnected" | "rightIncompatible" | "rightConnectionStatus" | "rightIsConnected" | "rightManufacturerName" | "rightModelNumber" | "rightSoftwareRevision" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightIsCharging" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightIsAuthenticated" | "rightSensorData" | "rightIsLast" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightGetTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightGetSensorConfiguration" | "rightGetTfliteInformation" | "rightTfliteStatus" | "rightGetTfliteModel" | "rightGetTfliteConfiguration" | "rightTfliteInference" | "rightGetFileTransferInformation" | "rightGetFileTransferConfiguration" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightFileBytesTransferred" | "rightIsWifiAvailable" | "rightGetWifiConfiguration" | "rightWifiStatus" | "rightIsWifiConnected" | "rightIpAddress" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightGetCameraInformation" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightGetMicrophoneInformation" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightMicrophoneRecording" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightGetDisplayInformation" | "rightGetDisplayConfiguration" | "rightDisplayContextState" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightDisplayContextCommands" | "rightGetLedInformation" | "rightSetLed" | "rightOtaInfo" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus", DevicePairEventMessages, T>>;
  get removeEventListeners(): <T extends "device*" | "deviceOrientation" | "pressure" | "isConnected" | "sensorData" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceBarometer" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceStepDetector" | "deviceStepCounter" | "deviceActivity" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePressure" | "deviceButtons" | "deviceTouches" | "deviceLight" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTemperature" | "deviceSwitches" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBatteryLevel" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceManufacturerName" | "deviceModelNumber" | "deviceSoftwareRevision" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceIsCharging" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceIsAuthenticated" | "deviceSensorData" | "deviceIsLast" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceGetTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceGetSensorConfiguration" | "deviceGetTfliteInformation" | "deviceTfliteStatus" | "deviceGetTfliteModel" | "deviceGetTfliteConfiguration" | "deviceTfliteInference" | "deviceGetFileTransferInformation" | "deviceGetFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileBytesTransferred" | "deviceIsWifiAvailable" | "deviceGetWifiConfiguration" | "deviceWifiStatus" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceGetCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceGetMicrophoneInformation" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceGetDisplayInformation" | "deviceGetDisplayConfiguration" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceDisplayContextCommands" | "deviceGetLedInformation" | "deviceSetLed" | "deviceOtaInfo" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "*" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftSmp" | "leftOta" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftBarometer" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftStepDetector" | "leftStepCounter" | "leftActivity" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPressure" | "leftButtons" | "leftTouches" | "leftLight" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTemperature" | "leftSwitches" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBatteryLevel" | "leftConnectionMessage" | "leftNotConnected" | "leftIncompatible" | "leftConnectionStatus" | "leftIsConnected" | "leftManufacturerName" | "leftModelNumber" | "leftSoftwareRevision" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftIsCharging" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftIsAuthenticated" | "leftSensorData" | "leftIsLast" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftGetTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftGetSensorConfiguration" | "leftGetTfliteInformation" | "leftTfliteStatus" | "leftGetTfliteModel" | "leftGetTfliteConfiguration" | "leftTfliteInference" | "leftGetFileTransferInformation" | "leftGetFileTransferConfiguration" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftFileBytesTransferred" | "leftIsWifiAvailable" | "leftGetWifiConfiguration" | "leftWifiStatus" | "leftIsWifiConnected" | "leftIpAddress" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftGetCameraInformation" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftGetMicrophoneInformation" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftMicrophoneRecording" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftGetDisplayInformation" | "leftGetDisplayConfiguration" | "leftDisplayContextState" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftDisplayContextCommands" | "leftGetLedInformation" | "leftSetLed" | "leftOtaInfo" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightSmp" | "rightOta" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightBarometer" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightStepDetector" | "rightStepCounter" | "rightActivity" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPressure" | "rightButtons" | "rightTouches" | "rightLight" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTemperature" | "rightSwitches" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBatteryLevel" | "rightConnectionMessage" | "rightNotConnected" | "rightIncompatible" | "rightConnectionStatus" | "rightIsConnected" | "rightManufacturerName" | "rightModelNumber" | "rightSoftwareRevision" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightIsCharging" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightIsAuthenticated" | "rightSensorData" | "rightIsLast" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightGetTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightGetSensorConfiguration" | "rightGetTfliteInformation" | "rightTfliteStatus" | "rightGetTfliteModel" | "rightGetTfliteConfiguration" | "rightTfliteInference" | "rightGetFileTransferInformation" | "rightGetFileTransferConfiguration" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightFileBytesTransferred" | "rightIsWifiAvailable" | "rightGetWifiConfiguration" | "rightWifiStatus" | "rightIsWifiConnected" | "rightIpAddress" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightGetCameraInformation" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightGetMicrophoneInformation" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightMicrophoneRecording" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightGetDisplayInformation" | "rightGetDisplayConfiguration" | "rightDisplayContextState" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightDisplayContextCommands" | "rightGetLedInformation" | "rightSetLed" | "rightOtaInfo" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus">(type: T) => void;
  get removeAllEventListeners(): () => void;
  get left(): Device | undefined;
  get right(): Device | undefined;
  get isConnected(): boolean;
  get isPartiallyConnected(): boolean;
  get isHalfConnected(): boolean;
  assignDevice(device: Device): Device | undefined;
  setSensorConfiguration(sensorConfiguration: SensorConfiguration): Promise<void>;
  resetPressureRange(resetSides?: boolean): void;
  setPressureAutoRange(newPressureAutoRange: boolean): void;
  togglePressureAutoRange(): void;
  triggerVibration(vibrationConfigurations: VibrationConfiguration[], sendImmediately?: boolean): Promise<PromiseSettledResult<void | undefined>[]>;
  static get insoles(): DevicePair;
  static get gloves(): DevicePair;
  static get rings(): DevicePair;
}
type BoundGenericEventListeners = {
  [eventType: string]: Function | Function[];
};
declare function addEventListeners(target: any, boundEventListeners: BoundGenericEventListeners, options?: AddEventListenerOptions): void;
declare function removeEventListeners(target: any, boundEventListeners: BoundGenericEventListeners): void;
declare function throttle<T extends (...args: any[]) => void>(fn: T, interval: number, trailing?: boolean): (...args: Parameters<T>) => void;
declare function debounce<T extends (...args: any[]) => void>(fn: T, interval: number, callImmediately?: boolean): (...args: Parameters<T>) => void;
/** zip files start with "PK\x03\x04" */
export declare function isZip(data: ArrayBuffer | Uint8Array): boolean;
/**
 * Parse a Nordic DFU package (.zip with a manifest.json, .bin and .dat files), as made by
 * - nrfutil pkg generate (Secure DFU), e.g. tools/bcl603/izefia_dfu.py
 * - adafruit-nrfutil dfu genpkg (Legacy DFU), e.g. PlatformIO's firmware.zip for Adafruit nRF52 boards
 */
export declare function parseDfuPackage(data: ArrayBuffer | Uint8Array): DfuPackage;
interface DfuTransferOptions {
  onProgress?: DfuProgressCallback;
  signal?: AbortSignal;
  /**
   * flow control: the bootloader confirms every this many packets (default 12 for dfu, 10 for legacyDfu).
   * Lowered automatically if packets get dropped
   */
  packetReceiptNotificationInterval?: number;
  /** dfu only: milliseconds to wait after creating each data object before sending it (default 300) */
  dataObjectPreparationDelay?: number;
}
interface UploadDfuFirmwareOptions extends DfuTransferOptions {
  /** defaults to Web Bluetooth in the browser, noble in Node.js */
  transport?: DfuTransport;
}
/**
 * Upload a DFU package (.zip) to a device that's already in its bootloader (e.g. "DfuTarg"),
 * like after an interrupted update.
 * In the browser, call this from a user gesture (it shows the Bluetooth chooser).
 * In Node.js, it scans for the first bootloader it finds.
 */
export declare function uploadDfuFirmware(file: FileLike | DfuPackage, options?: UploadDfuFirmwareOptions): Promise<void>;
interface EspAppImageInfo {
  chipId: number;
  /** e.g. "ESP32-S3" */
  chip: string;
  version: string;
  projectName: string;
  /**
   * time and date from the app description, e.g. "14:02:03 Dec 14 2026".
   * Arduino builds embed when the Arduino core was built, not the sketch
   */
  buildTime: string;
  idfVersion: string;
}
/** returns undefined if it isn't an ESP32 app image (e.g. a merged or bootloader image, or a .zip) */
export declare function parseEspAppImage(data: ArrayBuffer | Uint8Array): EspAppImageInfo | undefined;
export declare function isEspAppImage(data: ArrayBuffer | Uint8Array): boolean;
interface ExtractedEspAppImage {
  /** the app image to send */
  image: Uint8Array;
  info: EspAppImageInfo;
  /** where the app was in the file (0 unless it's a merged image) */
  offset: number;
  isMerged: boolean;
}
/**
 * Get the app image from an app .bin (returned as is) or a merged image (bootloader + partition table + app).
 * Returns undefined if there's no app image in it.
 */
export declare function extractEspAppImage(data: ArrayBuffer | Uint8Array): ExtractedEspAppImage | undefined;
interface Range {
  min: number;
  max: number;
  span: number;
}
declare class RangeHelper {
  #private;
  get updatedAtLeastOnce(): boolean;
  get min(): number;
  get max(): number;
  get span(): number;
  get range(): Range;
  set min(newMin: number);
  set max(newMax: number);
  reset(): void;
  update(value: number): void;
  getNormalization(value: number, weightByRange?: boolean, clampValue?: boolean): number;
  updateAndGetNormalization(value: number, weightByRange?: boolean): number;
}
export declare const EventUtils: {
  addEventListeners: typeof addEventListeners;
  removeEventListeners: typeof removeEventListeners;
};
export declare const ThrottleUtils: {
  throttle: typeof throttle;
  debounce: typeof debounce;
};
export { BaseScanner, type BluetoothAdapter, type BluetoothAdapterCharacteristic, type BluetoothAdapterScanResult, BluetoothAdapterScanner, type BluetoothAdapterService, BluetoothConnectionManager, bluetoothUUIDs_d_exports as BluetoothUUIDs, type BoundDeviceEventListeners, type BoundDeviceManagerEventListeners, type BoundDevicePairEventListeners, type BoundServerEventListeners, type CameraCommand, type CameraConfiguration, type CameraConfigurationBooleanType, type CameraConfigurationCenteredType, type CameraConfigurationNumberType, type CameraConfigurationOptionType, type CameraConfigurationOptionsOnDevice, type CameraConfigurationRange, type CameraConfigurationRanges, type CameraConfigurationType, type CameraFocusPoint, type CameraImageFormat, type CameraImageIncomplete, type CameraInformation, type CameraInformationType, type CameraMeteringMode, type CameraWhiteBalancePreset, type CanvasToBitmapsOptions, type CanvasToSpriteOptions, type CanvasToSpriteSheetOptions, type CenterOfPressure, type ChargingStatus, type Client, _default as ClientManager, type ConnectionEventType, type ConnectionManager, type ConnectionManagerConnectOptions, type ConnectionMessageType, type ConnectionStatus, type ConsoleOptions, type ContinuousSensorType, Device, type DeviceConnectionStatus, type DeviceEvent, type DeviceEventListenerMap, type DeviceEventMap, type DeviceEventType, type DeviceInformation, _default$1 as DeviceManager, type DeviceManagerEvent, type DeviceManagerEventListenerMap, type DeviceManagerEventMap, DevicePair, type DevicePairEvent, type DevicePairEventListenerMap, type DevicePairEventMap, type DevicePairType, type DeviceType, type DfuImage, type DfuImageType, type DfuPackage, type DfuProgress, type DfuTransport, type DfuType, DiscoveredDevice, type DiscoveredDeviceMetadata, type DisplayAlignment, type DisplayBezierCurveType, type DisplayBitmap, type DisplayBitmapColorPair, type DisplayColorRGB, type DisplayColorRGBOrString, type DisplayConfiguration, type DisplayConfigurationType, type DisplayContextCommand, type DisplayContextCommandType, type DisplayDirection, type DisplayFillRule, type DisplayImageOptions, type DisplayImageSize, type DisplayInformation, type DisplayManagerInterface, type DisplayPoint, type DisplaySegmentCap, type DisplaySize, type DisplaySprite, type DisplaySpriteAttachOp, type DisplaySpriteColorPair, type DisplaySpriteContextCommandType, type DisplaySpriteLine, type DisplaySpriteLineEntry, type DisplaySpriteLineRun, type DisplaySpriteLines, type DisplaySpriteLinesRanges, type DisplaySpriteOffset, type DisplaySpriteOp, type DisplaySpriteRange, type DisplaySpriteRangeRect, type DisplaySpriteSheet, type DisplaySpriteSheetKerning, type DisplaySpriteSheetMetrics, type DisplaySpriteSheetPalette, type DisplaySpriteShiftOp, type DisplaySpriteSubLine, type DisplaySpritesHighlight, type DisplayWireframe, type DisplayWireframeEdge, type DitherMode, type DrawSpriteTextOptions, type DrawSpritesStringOptions, type EdgeImpulseDeploymentMetadata, type EdgeImpulseImportOptions, environment_d_exports as Environment, type EspAppImageInfo, type Euler, type EventDispatcherOptions, type ExtractedEspAppImage, type FileCompression, type FileTransferConfiguration, type FileTransferDirection, type FileType, type FileTypeCompressions, type FirmwareImage, type FirmwareStatus, type FirmwareUpdateType, type FirmwareUploadOptions, type FontMetrics, type FontSource, type FontToSpriteSheetOptions, type Guard, GuardManager, type GuardManagerObject, type GuardManagerOptions, type ImageToBitmapsOptions, type ImageToSpriteOptions, type ImageToSpriteSheetOptions, type Led, type LedBrightnessConfiguration, type LedColorConfiguration, type LedConfiguration, type LedType, type LedValue, type LedValueType, type LocalStorageDeviceInformation, type MicrophoneCommand, type MicrophoneCompression, type MicrophoneConfiguration, type MicrophoneConfigurationType, type MicrophoneInformation, type MicrophoneInformationType, type MicrophoneRecordingConfiguration, type MicrophoneVadSensitivity, NobleDfuTransport, _default$2 as NullScanner, type OtaError, type OtaInfo, type OtaStatus, type ParseSvgOptions, type PressureData, type PressureSensorPosition, type PressureSensorValue, type PubSubEvent, type PubSubEventMessage, type PubSubListener, _default$3 as PubSubManager, type PubSubPeerOrType, type QuantizeImageOptions, type QuantizePixelsOptions, type Quaternion, type Range, RangeHelper, RangeHelper2, type ResizeImageOptions, type ScannerLike, _default$4 as ScannerManager, type SensorConfiguration, type SensorType, type Server, type ServerClient, type ServerEvent, type ServerEventDispatcher, type ServerEventDispatcherTypes, type ServerEventListenerMap, type ServerEventMap, _default$5 as ServerManager, type Side, type SvgRenderMode, type SvgRenderOptions, type SvgToDisplayContextCommandsOptions, type SvgToSpriteOptions, type SvgToSpriteSheetOptions, type TfliteColorDepth, type TfliteConfiguration, type TfliteConfigurationType, type TfliteFileConfiguration, type TfliteInference, type TfliteInformation, type TfliteModelInfo, type TfliteModelIssue, type TfliteModelMetadata, type TfliteModelMetadataType, type TfliteModelSummary, type TfliteModelValidationOptions, type TflitePreprocessing, type TfliteResizeMode, type TfliteSensorType, type TfliteStatus, type TfliteTask, type TfliteTensorInfo, type TfliteUploadOptions, type TxRxMessageType, UDPServer, type UploadDfuFirmwareOptions, type Vector2, type Vector3, type VibrationConfiguration, type VibrationLocation, type VibrationType, type VibrationWaveformConfiguration, type VibrationWaveformEffect, type VibrationWaveformEffectConfiguration, type VibrationWaveformEffectSegment, type VibrationWaveformSegment, WebBluetoothDfuTransport, WebSocketServer, type WifiConfiguration, type WifiConfigurationType, type WifiConfigurationUpdate, type WifiMode, type WifiStatus, type WildcardEventType, useBluetoothAdapter };