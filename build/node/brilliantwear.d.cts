/// <reference types="web-bluetooth" />
/**
 * @copyright 2026 Brilliant Sole, Inc.
 * @license BUSL-1.1 (see LICENSE)
 * @version 0.0.11
 */
/// <reference types="node" />
import * as dgram from "dgram";
import { EventEmitter } from "events";
import { Agent, ClientRequest, ClientRequestArgs, IncomingMessage, OutgoingHttpHeaders, Server as Server$2 } from "http";
import { Server as Server$3 } from "https";
import { createConnection } from "net";
import { Duplex } from "stream";
import { SecureContextOptions } from "tls";
import { URL as URL$1 } from "url";
import { ZlibOptions } from "zlib";
import "svg-pathdata";
import * as Noble from "@stoprocent/noble";
import NobleInstance from "@stoprocent/noble";
/**
 * Every module of the SDK that logs, eg "DisplayManager". See LogManager.modules.
 * Some are only in the browser build or the Node build: settings for one that isn't loaded apply once it is
 */
declare const LogModules: readonly ["ArrayBufferUtils", "AudioUtils", "BarometerSensorDataManager", "BaseClient", "BaseConnectionManager", "BaseScanner", "BaseServer", "BluetoothAdapterConnectionManager", "BluetoothAdapterScanner", "BluetoothConnectionManager", "bluetoothUUIDs", "BroadcastClient", "BroadcastManager", "BroadcastServer", "ButtonSensorDataManager", "CameraManager", "CanvasUtils", "ClientConnectionManager", "ClientManager", "ColorUtils", "Device", "DeviceInformationManager", "DeviceManager", "DeviceSharing", "DevicePair", "DevicePairPressureSensorDataManager", "DevicePairSensorDataManager", "DfuPackage", "DfuUtils", "DiscoveredDevice", "DisplayBitmapUtils", "DisplayCanvas", "DisplayCanvasManager", "DisplayCharacters", "DisplayContextCommand", "DisplayContextCommandTrimming", "DisplayContextState", "DisplayContextStateHelper", "DisplayInternalCall", "DisplayManager", "DisplayManagerInterface", "DisplayPointRadii", "DisplayFont", "DisplayShaping", "DisplaySpriteSheet", "DisplayTextLayout", "DisplayUtils", "EdgeImpulse", "EventDispatcher", "EventStream", "EventUtils", "FileTransferManager", "FirmwareManager", "GuardManager", "InformationManager", "LedManager", "LegacyDfu", "LightSensorDataManager", "MathUtils", "MessageIds", "MicrophoneManager", "MicrophonePlayer", "MotionSensorDataManager", "nativescriptAdapter", "NobleDfuTransport", "nobleAdapter", "NullScanner", "Ota", "ParseUtils", "PathUtils", "PpgSensorDataManager", "PressureConfigurationManager", "PressureSensorDataManager", "PubSubManager", "PubSubManagerUtils", "ScannerManager", "SecureDfu", "SensorConfigurationManager", "SensorDataManager", "ServerManager", "ServerUtils", "SingleLineFontUtils", "SvgUtils", "ToggleSensorDataManager", "TemperatureSensorDataManager", "TfliteManager", "TfliteMetadata", "Timer", "TouchSensorDataManager", "TrackpadSensorDataManager", "TransportUtils", "UDPConnectionManager", "UDPServer", "uploadDfuFirmware", "VibrationManager", "VirtualConnectionManager", "WebBluetoothConnectionManager", "WebBluetoothScanner", "WebBluetoothDfuTransport", "WebSocketClient", "WebSocketConnectionManager", "WebSocketServer", "WifiManager", "WindowClient", "WindowManagerClient", "WindowManagerServer", "WindowManagerUtils", "WindowServer"];
type LogModule = (typeof LogModules)[number];
/** The kinds of log a module has, like the browser's console.log, console.warn... */
declare const LogLevels: readonly ["log", "warn", "error", "assert", "table"];
type LogLevel = (typeof LogLevels)[number];
/** Which levels a module prints, eg { log: true, warn: true } (levels left out are unchanged) */
type LogPrintLevels = { [level in LogLevel]?: boolean; };
interface LogPrintOptions {
  /** local time, eg 13:21:05.123 */
  timestamp?: boolean;
  /** module name, eg [DisplayManager] */
  module?: boolean;
  /** color the prefix per module (browser devtools only) */
  color?: boolean;
  /** append the calling function, eg [DisplayManager.show] (devtools also link to the calling line) */
  callerFunction?: boolean;
}
/** One recorded log (see LogManager.startRecording) */
interface LogEntry {
  /** when it was logged, in milliseconds since 1970 (like Date.now()) */
  time: number;
  /** the module that logged it, eg "DisplayManager" */
  module: LogModule;
  level: LogLevel;
  /** the function that logged it, eg "DisplayManager.show" ("" if unknown; the minified build mangles names) */
  function: string;
  /** what was logged, as one line of text */
  message: string;
  /**
   * what was logged, as plain values that survive JSON: objects are copied (up to a few levels deep),
   * binary data (ArrayBuffer, DataView, typed arrays) becomes an array of numbers, class instances become "[ClassName]"
   */
  data: any[];
}
interface LogRecordingOptions {
  /** the modules to record (default: all of them) */
  modules?: readonly LogModule[];
  /** the levels to record (default: all of them) */
  levels?: readonly LogLevel[];
  /** the most logs kept: older ones are dropped (default 10,000) */
  maxLogs?: number;
}
type ValueOf<T> = T[keyof T];
/** a union's members as one type with all their properties: A | B -> A & B */
type UnionToIntersection<U> = (U extends unknown ? (u: U) => void : never) extends ((i: infer I) => void) ? I : never;
type AddProperty<T, Key extends string, Value> = T & { [K in Key]: Value; };
type AddKeysAsPropertyToInterface<Interface, Key extends string> = { [Value in keyof Interface]: AddProperty<Interface[Value], Key, Value>; };
type ExtendInterfaceValues<Interface, T> = { [Key in keyof Interface]: [Interface[Key]] extends [undefined] ? T : Interface[Key] & T; };
type CapitalizeFirstLetter<S extends string> = S extends `${infer First}${infer Rest}` ? `${Uppercase<First>}${Rest}` : S;
type AddPrefix<P extends string, S extends string> = `${P}${CapitalizeFirstLetter<S>}`;
type AddPrefixToInterfaceKeys<Interface, P extends string> = { [Key in keyof Interface as `${AddPrefix<P, Key & string>}`]: Interface[Key]; };
type IfAny<T, Y, N> = 0 extends 1 & T ? Y : N;
type OneOrMany<T> = T | T[];
interface EventStreamSubscribeOptions {
  /** ends the subscription when it aborts */
  signal?: AbortSignal;
  /**
   * called once when the subscription ends: by an operator (eg `take`), by `until`, by the signal, or by calling the
   * function `subscribe` returned
   */
  onEnd?: () => void;
}
interface EventStreamWindowOptions {
  /** arrays of this many values (only full ones: a partial array when the stream ends is dropped) */
  count?: number;
  /** with `count`: how many values to move between arrays (default `count`, so arrays don't overlap; less overlaps) */
  step?: number;
  /** or arrays of the values in each period of this many milliseconds (empty periods are skipped) */
  ms?: number;
}
/**
 * A stream of an object's events, from its `stream()` method (eg `device.stream("pressure")`), that you can filter,
 * transform and stop, then `subscribe` to, `await` (`first`, `toArray`), or loop over with `for await`.
 *
 * - Values are the events' messages (eg `{ pressure, timestamp }`).
 * - Nothing listens until you subscribe, and each subscription has its own listener. Subscribing doesn't change the
 *   device: a sensor stream is empty until you turn the sensor on with `setSensorConfiguration`.
 * - `filter`, `map`, `take` and `toArray` work like the same methods on arrays (and on the web's Observables).
 * - Every operator returns a new stream: the one you called it on is unchanged.
 * @demo tflite-training
 */
export declare class EventStream<T, EventType extends string = never> {
  #private;
  /**
   * Calls `next` with each value until the stream ends.
   * @returns a function that ends the subscription
   */
  subscribe(next: (value: T) => void, options?: EventStreamSubscribeOptions): () => void;
  /** only the values `predicate` returns true for */
  filter<S extends T>(predicate: (value: T, index: number) => value is S): EventStream<S, EventType>;
  filter(predicate: (value: T, index: number) => boolean): EventStream<T, EventType>;
  /** each value transformed */
  map<U>(transform: (value: T, index: number) => U): EventStream<U, EventType>;
  /** the first `count` values, then it ends */
  take(count: number): EventStream<T, EventType>;
  /** resolves with the first value (rejects if the stream ends first, or with the signal's reason if it aborts) */
  first(options?: {
    signal?: AbortSignal;
  }): Promise<T>;
  /**
   * resolves with every value once the stream ends - so end it, eg with `take` or `until` (rejects with the signal's
   * reason if it aborts)
   */
  toArray(options?: {
    signal?: AbortSignal;
  }): Promise<T[]>;
  /**
   * ends the stream when `stop` happens: an event of the same object (eg `"notConnected"`), another stream's first
   * value, or a signal aborting
   */
  until(stop: EventType | EventStream<unknown, any> | AbortSignal): EventStream<T, EventType>;
  /** at most one value every `ms` milliseconds: the first right away, then the latest (eg for updating a UI) */
  throttle(ms: number): EventStream<T, EventType>;
  /**
   * at most one value per animation frame: the first right away, then the latest (eg for drawing a chart; outside
   * browsers, about 60 per second)
   */
  perFrame(): EventStream<T, EventType>;
  /**
   * arrays of values: `{ count: 50 }` (each 50 values), `{ count: 50, step: 10 }` (the last 50, every 10 values), or
   * `{ ms: 1000 }` (each second's values)
   */
  window(options: EventStreamWindowOptions): EventStream<T[], EventType>;
  /**
   * after each `trigger` (an event of the same object, eg `"tapDetector"`, or another stream's values), an array of
   * the next `count` values (a new trigger starts a new array)
   */
  after(trigger: EventType | EventStream<unknown, any>, count: number): EventStream<T[], EventType>;
  /**
   * the values, for `for await (const value of stream.values())` (stops listening when the loop ends)
   * @param options.bufferSize how many values to keep while the loop is busy: the oldest are dropped past it
   * (default 100)
   */
  values(options?: {
    bufferSize?: number;
    signal?: AbortSignal;
  }): AsyncIterableIterator<T>;
  /** `for await (const value of stream)` - the same as `stream.values()` */
  [Symbol.asyncIterator](): AsyncIterableIterator<T>;
}
declare const wildcardEventType: "*";
type WildcardEventType = typeof wildcardEventType;
/** what a listener can listen to: an event type, or the wildcard (every event) */
type ListenerEventType<EventType extends string> = EventType | WildcardEventType;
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
/** each event type's event, and every event for the wildcard (an indexed object type: quick for editors to look up) */
type ListenerEvents<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = { [K in EventType]: {
  type: K;
  target: Target;
  message: EventMessages[K];
}; } & {
  [wildcardEventType]: Event$1<Target, EventType, EventMessages>;
};
type ListenerEvent<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>, T extends EventType | WildcardEventType> = ListenerEvents<Target, EventType, EventMessages>[T];
type BoundEventListener<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>, K extends EventType | typeof wildcardEventType> = (event: ListenerEvent<Target, EventType, EventMessages, K>) => void;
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
  /**
   * @param changeKeys events named after a value of the target (eg "name" for `device.name`): each also dispatches a
   * "change" event, `{ key }`, so one listener can follow every value (validEventTypes must include "change")
   */
  constructor(target: Target, validEventTypes: readonly EventType[], changeKeys?: readonly EventType[]);
  addEventListener<T extends ListenerEventType<EventType>>(type: T, listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void, options?: EventDispatcherOptions): void;
  removeEventListener<T extends ListenerEventType<EventType>>(type: T, listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void): void;
  removeEventListeners<T extends ListenerEventType<EventType>>(type: T): void;
  removeAllEventListeners(): void;
  dispatchEvent<T extends EventType>(type: T, message: EventMessages[T]): void;
  /** rejects with the signal's reason if it aborts first (like Node's `events.once()`) */
  waitForEvent<T extends EventType>(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }): Promise<ListenerEvent<Target, EventType, EventMessages, T>>;
}
/**
 * Something you can listen to: the SDK's classes with events (Device, DeviceManager, the scanners, clients...) extend
 * it. Each event has a `type`, its `target` (the object) and a `message`.
 */
declare abstract class Listenable<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> {
  #private;
  /**
   * Calls `listener` with each event of this `type` (or every event, for `"*"`). Adding a listener that's already
   * added does nothing.
   * @param options.once remove the listener after its first event
   * @param options.immediate also call it now with the latest event of this type, if there's been one (eg to get a
   * value that was set before you started listening)
   * @param options.signal remove the listener when this signal aborts (nothing is added if it's already aborted)
   */
  addEventListener<T extends ListenerEventType<EventType>>(type: T, listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void, options?: EventDispatcherOptions): void;
  /** Removes a listener added with {@link addEventListener} */
  removeEventListener<T extends ListenerEventType<EventType>>(type: T, listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void): void;
  /** Removes every listener of this `type` */
  removeEventListeners<T extends ListenerEventType<EventType>>(type: T): void;
  /** Removes every listener */
  removeAllEventListeners(): void;
  /**
   * Resolves with the next event of this `type`.
   * @param options.immediate resolve now with the latest event of this type, if there's been one
   * @param options.signal reject with the signal's reason if it aborts first
   */
  waitForEvent<T extends EventType>(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }): Promise<ListenerEvent<Target, EventType, EventMessages, T>>;
  /**
   * A stream of this `type`'s event messages, to filter, transform and stop, then subscribe to or loop over (see
   * {@link EventStream}). Nothing listens until you subscribe.
   * @param options.immediate start with the latest message of this type, if there's been one (eg the current value)
   * @example
   * const values = await device.stream("pressure").take(100).toArray();
   * device.stream("batteryLevel", { immediate: true }).until("notConnected").subscribe(({ batteryLevel }) => {...});
   */
  stream<T extends EventType>(type: T, options?: {
    immediate?: boolean;
  }): EventStream<EventMessages[T], EventType>;
}
declare const LogManagerEventTypes: readonly ["log", "isRecording"];
type LogManagerEventType = (typeof LogManagerEventTypes)[number];
interface LogManagerEventMessages {
  /** a log was recorded */
  log: {
    log: LogEntry;
  };
  /** recording started or stopped */
  isRecording: {
    isRecording: boolean;
  };
}
type LogManagerEventDispatcherTypes = EventDispatcherTypes<LogManager, LogManagerEventType, LogManagerEventMessages>;
type LogManagerEvent = LogManagerEventDispatcherTypes["Event"];
type LogManagerEventMap = LogManagerEventDispatcherTypes["EventMap"];
type LogManagerEventListenerMap = LogManagerEventDispatcherTypes["EventListenerMap"];
type BoundLogManagerEventListeners = LogManagerEventDispatcherTypes["BoundEventListeners"];
type LogExportFormat = "json" | "csv";
/**
 * The SDK's logging, in one place: which modules print what to the console, and recording logs (with or without
 * printing them) to look at or export later.
 *
 * Every module of the SDK (eg "DisplayManager") has its own logger, with levels "log", "warn", "error", "assert" and
 * "table". By default errors, asserts and tables print, and logs and warnings don't (they do in the dev build).
 *
 * @example
 * // print one module's logs
 * BW.LogManager.setPrintLevels("DisplayManager", { log: true });
 *
 * // record every warning and error without printing them, then save them
 * BW.LogManager.setAllPrintLevels({ log: false, warn: false });
 * BW.LogManager.startRecording({ levels: ["warn", "error"] });
 * // ...
 * BW.LogManager.stopRecording();
 * const json = BW.LogManager.exportLogs("json");
 */
declare class LogManager extends Listenable<LogManager, LogManagerEventType, LogManagerEventMessages> {
  #private;
  static readonly shared: LogManager;
  constructor();
  /** Every module of the SDK that logs, eg "DisplayManager" */
  get modules(): readonly LogModule[];
  /** Every level a module has: "log", "warn", "error", "assert", "table" */
  get levels(): readonly LogLevel[];
  /**
   * What each module prints, eg printLevels.DisplayManager.log (a copy: change them with setPrintLevels)
   */
  get printLevels(): Record<LogModule, Required<LogPrintLevels>>;
  /**
   * What one module prints, eg getPrintLevels("DisplayManager").log
   * @throws {Error} if "module" isn't one of LogManager.modules
   */
  getPrintLevels(module: LogModule): Required<LogPrintLevels>;
  /**
   * Turns levels on or off for one or more modules; levels left out are unchanged
   * @example
   * LogManager.setPrintLevels("DisplayManager", { log: true, warn: true });
   * LogManager.setPrintLevels(["Device", "DeviceManager"], { log: true });
   * @throws {Error} if a module isn't one of LogManager.modules
   */
  setPrintLevels(modules: LogModule | readonly LogModule[], printLevels: LogPrintLevels): void;
  /**
   * Turns levels on or off for every module; levels left out are unchanged
   * @example
   * LogManager.setAllPrintLevels({ log: false, warn: false }); // only errors, asserts and tables
   */
  setAllPrintLevels(printLevels: LogPrintLevels): void;
  /** How printed logs look (a copy: change them with setPrintOptions) */
  get printOptions(): Required<LogPrintOptions>;
  /**
   * Changes how printed logs look; options left out are unchanged
   * @example
   * LogManager.setPrintOptions({ timestamp: false, color: false });
   */
  setPrintOptions(options: LogPrintOptions): void;
  get isRecording(): boolean;
  /** The current recording's options (undefined when not recording) */
  get recordingOptions(): Required<LogRecordingOptions> | undefined;
  /**
   * Starts recording logs, whether they're printed or not: a log is recorded if its module and level are in
   * "modules" and "levels". A new recording clears the previous one's logs; calling it while recording changes what's
   * recorded from then on, and keeps the logs so far.
   *
   * Recorded logs print with the SDK's recording function as their source in devtools, instead of the line that
   * logged them (each log still has its function name)
   * @example
   * LogManager.startRecording(); // everything
   * LogManager.startRecording({ modules: ["Device"], levels: ["warn", "error"] });
   * @throws {Error} if a module or level isn't valid, or maxLogs isn't a positive number
   */
  startRecording(options?: LogRecordingOptions): void;
  /** Stops recording; the logs stay (see logs) until the next recording or clearLogs() */
  stopRecording(): void;
  /** The recorded logs, oldest first (a copy) */
  get logs(): LogEntry[];
  /** Removes the recorded logs (recording, if it's on, continues) */
  clearLogs(): void;
  /**
   * The recorded logs as text:
   * - "json": an array of logs, each { time, module, level, function, message, data }
   * - "csv": a header row, then a row per log: time (ISO 8601), module, level, function, message
   * @example
   * const csv = LogManager.exportLogs("csv");
   */
  exportLogs(format?: LogExportFormat): string;
}
declare const _default$2: LogManager;
declare namespace environment_d_exports {
  export { isAndroid, isIOS, isInBluefy, isInBrowser, isInDev, isInIframe, isInNode, isInProduction, isInWKWebView, isInWebBLE, isMac, isSafari };
}
declare const isInProduction: boolean;
declare const isInDev: boolean;
declare const isInBrowser: boolean;
declare let isInIframe: boolean;
declare global {
  interface Window {
    webkit?: {
      messageHandlers?: unknown;
    };
  }
}
declare const isInWKWebView: boolean;
declare const isInNode: boolean;
declare const isInBluefy: boolean;
declare const isInWebBLE: boolean;
declare const isAndroid: boolean;
declare const isSafari: boolean;
declare const isIOS: boolean;
declare const isMac: boolean;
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
/** angles in degrees */
interface Euler {
  /** degrees */
  heading: number;
  /** degrees */
  pitch: number;
  /** degrees */
  roll: number;
  /** whether the heading is relative to north (from a magnetometer), or to where it started */
  absolute?: boolean;
}
interface Size2 {
  width: number;
  height: number;
}
/** returns whether to allow it (every guard has to). A guard that throws refuses (the error is logged) */
type Guard<TArgs extends unknown[]> = (...args: TArgs) => boolean;
type GuardManagerOptions = {
  signal?: AbortSignal;
};
type GuardManagerObject<TArgs extends unknown[]> = {
  guard: Guard<TArgs>;
  signalAbortController?: AbortController;
} & GuardManagerOptions;
declare class GuardManager<TArgs extends unknown[]> {
  #private;
  add(guard: Guard<TArgs>, options?: GuardManagerOptions): void;
  remove(guard: Guard<TArgs>): void;
  /** whether every guard allows it (a guard that throws refuses: one guard's mistake doesn't stop the messages) */
  evaluate(...args: TArgs): boolean;
  clear(): void;
  get length(): number;
  get isEmpty(): boolean;
}
/** data as an LZ4 frame (independent blocks, content size, no checksums) */
export declare function compressLz4Frame(data: Uint8Array): Uint8Array;
interface Range {
  min: number;
  max: number;
  span: number;
}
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
export declare const ProtocolVersion = 4;
/**
 * The version of the protocol servers and clients use to talk (window/iframe, broadcast, WebSocket, UDP): their
 * messages, and the device messages relayed between them (with the devices' own two-level ids, see
 * getDeviceMessageIds - so adding a device message doesn't change it). It goes up when a server message changes (or
 * one is added: their types are a flat list), and so does ProtocolVersion's.
 * A server and client compare both when they connect, and don't talk if either differs (see client.outdated).
 * The "protocol" message (the first server message type) and the transports' framing must stay the same (frozen).
 */
export declare const ServerProtocolVersion = 4;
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
declare const ConnectionTypes: readonly ["none", "bluetooth", "client", "webSocket", "udp", "virtual"];
type ConnectionType = (typeof ConnectionTypes)[number];
declare const ClientConnectionTypes: readonly ["bluetooth", "webSocket", "udp"];
type ClientConnectionType = (typeof ClientConnectionTypes)[number];
interface BaseConnectOptions {
  type?: ConnectionType;
}
interface BluetoothConnectOptions extends BaseConnectOptions {
  /** (optional: without a type, a device connects the way it last did, or over Bluetooth if it hasn't) */
  type?: "bluetooth";
}
interface BaseWifiConnectOptions extends BaseConnectOptions {
  /** the device's address (default: its own on its Wi-Fi network, device.ipAddress) */
  ipAddress?: string;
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
interface VirtualConnectOptions extends BaseConnectOptions {
  /** (a virtual device's connection: see DeviceManager.connectVirtualDevice) */
  type: "virtual";
}
type ConnectOptions = {
  reconnect?: boolean;
  signal?: AbortSignal;
} & (BluetoothConnectOptions | WebSocketConnectOptions | UDPConnectOptions | ClientConnectOptions | VirtualConnectOptions);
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
declare const TxRxMessageTypes: readonly ["isCharging", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "getRequiredInformation", "isAuthenticated", "getAvailableTypes", "getSensorConfiguration", "setSensorConfiguration", "getAvailableSensorTypes", "getSensorScalars", "getSensorPositions", "getSensorCounts", "getSensorSizes", "getSensorRanges", "getMotionAccuracy", "getSensorUnits", "sensorData", "getVibrationLocations", "triggerVibration", "stopVibration", "getFileTransferInformation", "getFileTransferConfiguration", "setFileTransferConfiguration", "fileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "getTfliteInformation", "tfliteStatus", "getTfliteModel", "getTfliteConfiguration", "setTfliteConfiguration", "tfliteInference", "isWifiAvailable", "getWifiConfiguration", "setWifiConfiguration", "wifiStatus", "ipAddress", "cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "getCameraInformation", "microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "getMicrophoneInformation", "isDisplayAvailable", "displayStatus", "getDisplayInformation", "displayCommand", "getDisplayConfiguration", "setDisplayConfiguration", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "getLedInformation", "setLeds", "clearLeds", "getTrackpadInformation", "getPressureInformation", "getPressureConfiguration", "setPressureConfiguration", "getPressureCalibration", "setPressureCalibration"];
type TxRxMessageType = (typeof TxRxMessageTypes)[number];
declare const ConnectionMessageTypes: readonly ["batteryLevel", "manufacturerName", "modelNumber", "hardwareRevision", "firmwareRevision", "softwareRevision", "pnpId", "serialNumber", "rx", "tx", "isCharging", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "getRequiredInformation", "isAuthenticated", "getAvailableTypes", "getSensorConfiguration", "setSensorConfiguration", "getAvailableSensorTypes", "getSensorScalars", "getSensorPositions", "getSensorCounts", "getSensorSizes", "getSensorRanges", "getMotionAccuracy", "getSensorUnits", "sensorData", "getVibrationLocations", "triggerVibration", "stopVibration", "getFileTransferInformation", "getFileTransferConfiguration", "setFileTransferConfiguration", "fileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "getTfliteInformation", "tfliteStatus", "getTfliteModel", "getTfliteConfiguration", "setTfliteConfiguration", "tfliteInference", "isWifiAvailable", "getWifiConfiguration", "setWifiConfiguration", "wifiStatus", "ipAddress", "cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "getCameraInformation", "microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "getMicrophoneInformation", "isDisplayAvailable", "displayStatus", "getDisplayInformation", "displayCommand", "getDisplayConfiguration", "setDisplayConfiguration", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "getLedInformation", "setLeds", "clearLeds", "getTrackpadInformation", "getPressureInformation", "getPressureConfiguration", "setPressureConfiguration", "getPressureCalibration", "setPressureCalibration", "smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion", "ota"];
type ConnectionMessageType = (typeof ConnectionMessageTypes)[number];
type ConnectionStatusCallback = (status: ConnectionStatus) => void;
type MessageReceivedCallback = (messageType: ConnectionMessageType, dataView: DataView<ArrayBuffer>) => void;
type MessagesReceivedCallback = () => void;
type MessageSentCallback = (message: TxMessage, indirectly?: boolean) => void;
type MessagesSentCallback = (messages: TxMessage[], indirectly?: boolean) => void;
declare abstract class BaseConnectionManager {
  #private;
  abstract get bluetoothId(): string;
  /**
   * whether the device's information (its protocol version...) arrives after the connection is up, as its first
   * reply (WebSocket, UDP) - over Bluetooth, it's read while connecting
   */
  get receivesDeviceInformationAfterConnecting(): boolean;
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
/** how a Device's managers send their messages to the device */
type SendMessagesCallback<MessageType extends string> = (messages?: {
  type: MessageType;
  data?: ArrayBuffer;
}[], sendImmediately?: boolean) => Promise<void>;
export declare const TfliteTasks: readonly ["classification", "regression"];
type TfliteTask = (typeof TfliteTasks)[number];
/** Sensor types a model can use (a device may support fewer, see TfliteInformation.sensorTypes) */
export declare const TfliteSensorTypes: readonly ["pressure", "pressureRaw", "pressureTotal", "pressureCenter", "acceleration", "linearAcceleration", "gyroscope", "magnetometer", "microphone", "camera", "gravity", "levelGyroscope", "levelLinearAcceleration"];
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
  /** the camera or microphone alone, or motion sensor types, or pressure types (pressure, pressureRaw, pressureTotal, pressureCenter) */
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
  tfliteInformation: {
    tfliteInformation: TfliteInformation;
  };
  tfliteStatus: {
    tfliteStatus: TfliteStatus;
  };
  tfliteModel: {
    tfliteModel?: TfliteModelMetadata;
  };
  tfliteConfiguration: {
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
/**
 * How pixels between palette colors are drawn:
 * - "none": each pixel gets its nearest color (crisp: icons, UI, text, pixel art)
 * - "ordered": a fixed 8x8 Bayer pattern mixes neighboring colors (stable between frames, so camera or video frames
 *   don't shimmer)
 * - "floyd-steinberg": each pixel's error spreads to its neighbors (smoothest gradients for still photos)
 * - "atkinson": spreads only 3/4 of the error (higher contrast, cleaner on very few colors, like the original Mac)
 */
type DitherMode = "none" | "ordered" | "floyd-steinberg" | "atkinson";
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
export declare function mergeWireframes(a: DisplayWireframe, b: DisplayWireframe): DisplayWireframe;
export declare function intersectWireframes(a: DisplayWireframe, b: DisplayWireframe, ignoreDirection?: boolean): DisplayWireframe;
export declare const DisplayContextCommandTypes: readonly ["show", "clear", "setColor", "selectBackgroundColor", "selectFillColor", "selectLineColor", "setIgnoreFill", "setIgnoreLine", "setFillBackground", "setLineWidth", "setRotation", "clearRotation", "setHorizontalAlignment", "setVerticalAlignment", "resetAlignment", "setSegmentStartCap", "setSegmentEndCap", "setSegmentCap", "setSegmentStartRadius", "setSegmentEndRadius", "setSegmentRadius", "setCropTop", "setCropRight", "setCropBottom", "setCropLeft", "clearCrop", "setRotationCropTop", "setRotationCropRight", "setRotationCropBottom", "setRotationCropLeft", "clearRotationCrop", "selectBitmapColor", "selectBitmapColors", "setBitmapScaleX", "setBitmapScaleY", "setBitmapScale", "resetBitmapScale", "selectSpriteColor", "selectSpriteColors", "resetSpriteColors", "setSpriteScaleX", "setSpriteScaleY", "setSpriteScale", "resetSpriteScale", "setSpritesLineHeight", "setSpritesDirection", "setSpritesLineDirection", "setSpritesSpacing", "setSpritesLineSpacing", "setSpritesAlignment", "setSpritesLineAlignment", "clearRect", "drawRect", "drawRoundRect", "drawCircle", "drawArc", "drawEllipse", "drawArcEllipse", "drawSegment", "drawSegments", "drawRegularPolygon", "drawPolygon", "drawWireframe", "drawQuadraticBezierCurve", "drawQuadraticBezierCurves", "drawCubicBezierCurve", "drawCubicBezierCurves", "drawPath", "drawClosedPath", "drawBitmap", "selectSpriteSheet", "drawSprite", "drawSprites", "startSprite", "endSprite", "clearContext", "setFillRule"];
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
type DisplayContextCommand = SimpleDisplayCommand | SetDisplayFillRuleCommand | SetDisplayColorCommand | SelectDisplayBackgroundColorCommand | SelectDisplayFillColorCommand | SelectDisplayLineColorCommand | SetDisplayLineWidthCommand | SetDisplayRotationCommand | SetDisplaySegmentStartCapCommand | SetDisplaySegmentEndCapCommand | SetDisplaySegmentCapCommand | SetDisplaySegmentStartRadiusCommand | SetDisplaySegmentEndRadiusCommand | SetDisplaySegmentRadiusCommand | SetDisplayCropTopCommand | SetDisplayCropRightCommand | SetDisplayCropBottomCommand | SetDisplayCropLeftCommand | SetDisplayRotationCropTopCommand | SetDisplayRotationCropRightCommand | SetDisplayRotationCropBottomCommand | SetDisplayRotationCropLeftCommand | SelectDisplayBitmapColorIndexCommand | SelectDisplayBitmapColorIndicesCommand | SetDisplayBitmapScaleXCommand | SetDisplayBitmapScaleYCommand | SetDisplayBitmapScaleCommand | SelectDisplaySpriteColorIndexCommand | SelectDisplaySpriteColorIndicesCommand | SetDisplaySpriteScaleXCommand | SetDisplaySpriteScaleYCommand | SetDisplaySpriteScaleCommand | ClearDisplayRectCommand | DrawDisplayRectCommand | DrawDisplayRoundedRectCommand | DrawDisplayCircleCommand | DrawDisplayEllipseCommand | DrawDisplayRegularPolygonCommand | DrawDisplayPolygonCommand | DrawDisplaySegmentCommand | DrawDisplaySegmentsCommand | DrawDisplayArcCommand | DrawDisplayArcEllipseCommand | DrawDisplayBitmapCommand | DrawDisplaySpriteCommand | DrawDisplaySpritesCommand | SelectDisplaySpriteSheetCommand | SetDisplayHorizontalAlignmentCommand | SetDisplayVerticalAlignmentCommand | SetDisplaySpritesDirectionCommand | SetDisplaySpritesLineDirectionCommand | SetDisplaySpritesSpacingCommand | SetDisplaySpritesLineSpacingCommand | SetDisplaySpritesAlignmentCommand | SetDisplaySpritesLineAlignmentCommand | SetDisplaySpritesLineHeightCommand | DrawDisplayWireframeCommand | DrawDisplayBezierCurveCommand | DrawDisplayPathCommand | SelectDisplayIgnoreFillCommand | SelectDisplayIgnoreLineCommand | SelectDisplayFillBackgroundCommand | StartDisplaySpriteCommand;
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
 * Draws an image at a size, on a canvas (made if not given)
 * @example const canvas = resizeImage(image, { width: 160, height: 100, resize: "smooth" });
 */
export declare function resizeImage(image: CanvasImageSource, options: ResizeImageOptions): HTMLCanvasElement;
/**
 * Draws an image at a size and reduces it to a few colors: each pixel's color index, the colors, and a PNG preview
 * @example const { colors, colorIndices } = await resizeAndQuantizeImage(image, { width: 160, height: 100, numberOfColors: 4, dither: "floyd-steinberg" });
 */
export declare function resizeAndQuantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): Promise<{
  /** the quantized image as a PNG (made the first time it's read) */
  readonly blob: Blob;
  colors: string[];
  colorIndices: number[];
  /** the reduced pixels (RGBA) */
  pixels: Uint8ClampedArray<ArrayBuffer>;
}>;
/** the same as resizeAndQuantizeImage */
export declare function quantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): Promise<{
  /** the quantized image as a PNG (made the first time it's read) */
  readonly blob: Blob;
  colors: string[];
  colorIndices: number[];
  /** the reduced pixels (RGBA) */
  pixels: Uint8ClampedArray<ArrayBuffer>;
}>;
/**
 * Reduces a canvas to a few colors, split into bitmaps that each fit in a message of mtu bytes (rows of bitmaps)
 * @example const { bitmapRows, colors } = await canvasToBitmaps(canvas, { numberOfColors: 4, mtu: 247 });
 */
export declare function canvasToBitmaps(canvas: HTMLCanvasElement, options: CanvasToBitmapsOptions): Promise<{
  bitmapRows: DisplayBitmap[][];
  colors: string[];
}>;
/** canvasToBitmaps for an image drawn at a size */
export declare function imageToBitmaps(image: CanvasImageSource, options: ImageToBitmapsOptions): Promise<{
  bitmapRows: DisplayBitmap[][];
  colors: string[];
}>;
/**
 * Adds a canvas to a sprite sheet as a sprite (a bitmap, with its colors in one of the sheet's palettes)
 * @example await canvasToSprite(canvas, { spriteSheet, spriteName: "logo", numberOfColors: 4 });
 */
export declare function canvasToSprite(canvas: HTMLCanvasElement, options: CanvasToSpriteOptions): Promise<{
  sprite: DisplaySprite;
  blob: Blob;
}>;
/** canvasToSprite for an image drawn at a size */
export declare function imageToSprite(image: CanvasImageSource, options: ImageToSpriteOptions): Promise<{
  sprite: DisplaySprite;
  blob: Blob;
}>;
/**
 * A sprite sheet with a canvas as its sprite (split into strips if it's bigger than maxFileLength)
 * @example const spriteSheet = await canvasToSpriteSheet(canvas, { name: "photo", numberOfColors: 4 });
 */
export declare function canvasToSpriteSheet(canvas: HTMLCanvasElement, options: CanvasToSpriteSheetOptions): Promise<DisplaySpriteSheet>;
/**
 * A sprite sheet with an image drawn at a size as its sprite (split into strips if it's bigger than maxFileLength)
 * @example const spriteSheet = await imageToSpriteSheet(image, { name: "photo", width: 160, height: 100, numberOfColors: 4, dither: "floyd-steinberg", resize: "smooth" });
 */
export declare function imageToSpriteSheet(image: CanvasImageSource, options: ImageToSpriteSheetOptions): Promise<DisplaySpriteSheet>;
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
  /** the only colors the display can show (eg e-ink), if it has fixed colors: see DisplayInformation.fixedColors */
  get fixedColors(): string[] | undefined;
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
  /** the same as BW.quantizeImage */
  quantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): Promise<{
    blob: Blob;
    colors: string[];
    colorIndices: number[];
  }>;
  /** the same as BW.resizeAndQuantizeImage */
  resizeAndQuantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): Promise<{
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
  drawSpriteText(offsetX: number, offsetY: number, string: string, options?: DrawSpriteTextOptions, sendImmediately?: boolean): Promise<void>;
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
type DisplaySpriteLinesMetrics = {
  localSize: DisplaySize;
  size: DisplaySize;
  lineBreadths: number[];
  expandedSpritesLines: DisplayExpandedSpriteLineEntry[][];
  numberOfLines: number;
};
declare const DisplayCanvasEventTypes: readonly ["contextState", "numberOfColors", "brightness", "color", "resize", "update", "ready", "device", "deviceIsConnected", "deviceConnected", "deviceNotConnected", "deviceSpriteSheetUploadStart", "deviceSpriteSheetUploadProgress", "deviceSpriteSheetUploadComplete", "deviceUpdated", "draw"];
type DisplayCanvasEventType = (typeof DisplayCanvasEventTypes)[number];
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
declare class DisplayCanvas extends Listenable<DisplayCanvas, DisplayCanvasEventType, DisplayCanvasEventMessages> implements DisplayManagerInterface {
  #private;
  private static OnDisplayCanvas;
  constructor();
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
  /** on a see-through display (isSeeThrough), draws dark pixels as clear, as you'd see it over what's behind the page */
  get applyTransparency(): boolean;
  set applyTransparency(newValue: boolean);
  get device(): Device | undefined;
  get deviceDisplayManager(): DisplayManager | undefined;
  get isDeviceClientConnectionType(): boolean | undefined;
  get isSettingDevice(): boolean;
  set device(newDevice: Device | undefined);
  flushContextCommands(): Promise<void>;
  /**
   * the only colors the display can show (eg ["#ffffff", "#000000"] for black/white e-ink), if it has fixed colors:
   * setColor shows the nearest of them. The device's, when it's set; otherwise set it to preview such a display
   */
  get fixedColors(): string[] | undefined;
  set fixedColors(newFixedColors: string[] | undefined);
  /** whether you see through the display (eg glasses: black shows as clear). The device's, when it's set */
  get isSeeThrough(): boolean;
  set isSeeThrough(newIsSeeThrough: boolean);
  /** whether the display is round (its corners aren't shown). The device's, when it's set */
  get isRound(): boolean;
  set isRound(newIsRound: boolean);
  get numberOfColors(): number;
  set numberOfColors(newNumberOfColors: number);
  assertValidColorIndex(colorIndex: number): void;
  get colors(): string[];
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
   *
   * Line height: the sheets' own unless setSpritesLineHeight set one, and colorIndex: for this text only. Both are
   * applied and put back, a few bytes per frame. For text drawn every frame, set them once by hand
   * (setSpritesLineHeight, selectSpriteColor): they stay set, so later frames send nothing extra
   */
  drawSpriteText(offsetX: number, offsetY: number, string: string, options?: DrawSpriteTextOptions, sendImmediately?: boolean): Promise<void>;
  textToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLines;
  textToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLinesMetrics;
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
  /** the same as BW.quantizeImage */
  quantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  /** the same as BW.resizeAndQuantizeImage */
  resizeAndQuantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): Promise<{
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
declare const DisplayStatuses: readonly ["awake", "asleep"];
type DisplayStatus = (typeof DisplayStatuses)[number];
export declare const DisplayInformationTypes: readonly ["type", "width", "height", "pixelDepth", "brightnessRange", "isSeeThrough", "isRound", "fixedColors", "trackpadIndex", "refreshModes"];
declare const DisplayTypes: readonly ["none", "generic", "monocularLeft", "monocularRight", "binocular"];
type DisplayType = (typeof DisplayTypes)[number];
export declare const DisplayPixelDepths: readonly ["1", "2", "4"];
/**
 * How an e-ink display updates the image: "full" (it flashes to reset every pixel: the cleanest, and the slowest),
 * "partial" (only what changed, without a flash: faster, but leftover "ghost" images build up, so the device mixes in
 * a full refresh now and then) or "fast" (a shorter full refresh: quicker, with more ghosting and less contrast)
 */
export declare const DisplayRefreshModes: readonly ["full", "partial", "fast"];
type DisplayRefreshMode = (typeof DisplayRefreshModes)[number];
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
  /** you see through it (eg glasses): black shows as clear. False on screens, where black is black */
  isSeeThrough: boolean;
  /** it's round: the corners of its width x height aren't visible */
  isRound: boolean;
  /**
   * the only colors it can show (eg ["#ffffff", "#000000", "#ff0000"] on black/white/red e-ink, or shades of green on
   * green-only glasses). setColor still takes any color: it's shown as the nearest of these (see colors). Undefined on
   * full-color displays
   */
  fixedColors?: string[];
  /**
   * the trackpad over the display, on touchscreens: its touches have a displayPosition (in pixels). Undefined when the
   * display has none
   */
  trackpadIndex?: number;
  /** the refresh modes it has, on displays where there's a choice (eg e-ink): see setRefreshMode */
  refreshModes?: DisplayRefreshMode[];
};
export declare const DisplayConfigurationTypes: readonly ["brightness", "refreshMode"];
type DisplayConfigurationType = (typeof DisplayConfigurationTypes)[number];
type DisplayConfiguration = {
  /** within displayInformation.brightnessRange (only on displays whose brightness can be set) */
  brightness?: number;
  /** one of displayInformation.refreshModes (only on displays that have a choice, eg e-ink) */
  refreshMode?: DisplayRefreshMode;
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
declare const DisplayEventTypes: readonly ["isDisplayAvailable", "displayStatus", "displayInformation", "displayConfiguration", "displayContextCommands", "displayReady", "displaySpriteSheetName", "displayContextState", "displayColor", "displaySpriteSheetUploadStart", "displaySpriteSheetUploadProgress", "displaySpriteSheetUploadComplete", "displayDraw"];
type DisplayEventType = (typeof DisplayEventTypes)[number];
interface DisplayEventMessages {
  isDisplayAvailable: {
    isDisplayAvailable: boolean;
  };
  displayStatus: {
    displayStatus: DisplayStatus;
    previousDisplayStatus: DisplayStatus;
  };
  displayInformation: {
    displayInformation: DisplayInformation;
  };
  displayConfiguration: {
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
  displayReady: {
    /** ms from show()/clear() to the device reporting that the frame is on screen */
    drawTime: number;
    /** ms since the previous displayReady (eg 1000 / frameInterval = frames per second) */
    frameInterval: number;
  };
  displaySpriteSheetName: {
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
    /** false if the device couldn't load it (eg not enough memory), or the upload was cancelled */
    success: boolean;
    /** the upload was cancelled (Device.cancelFileTransfer()) */
    cancelled?: boolean;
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
  get waitForEvent(): <T extends "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayConfiguration" | "displayContextCommands" | "displayReady" | "displaySpriteSheetName" | "displayContextState" | "displayColor" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw">(type: T, options?: {
    immediate?: boolean;
    signal?: AbortSignal;
  }) => Promise<ListenerEvent<Device, "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayConfiguration" | "displayContextCommands" | "displayReady" | "displaySpriteSheetName" | "displayContextState" | "displayColor" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw", DisplayEventMessages, T>>;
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
  get type(): "generic" | "none" | "monocularLeft" | "monocularRight" | "binocular";
  /** the display's settings (brightness, on displays whose brightness can be set) */
  get displayConfiguration(): DisplayConfiguration;
  get brightness(): number;
  /**
   * Changes some of the display's settings, and resolves with its configuration once the device has applied them.
   * brightness is rounded and kept within displayInformation.brightnessRange, and refreshMode must be one of
   * displayInformation.refreshModes; throws for a setting the display doesn't have (e.g. brightness on e-paper)
   */
  setDisplayConfiguration(newDisplayConfiguration: DisplayConfiguration, sendImmediately?: boolean): Promise<DisplayConfiguration>;
  /** whether its brightness can be set (it's in displayConfiguration) - e-paper displays have none */
  get hasBrightness(): boolean;
  /** sets displayConfiguration.brightness (on a display without brightness, e.g. e-paper, this does nothing) */
  setBrightness(newDisplayBrightness: number, sendImmediately?: boolean): Promise<void>;
  /** the refresh mode, on displays that have a choice (eg e-ink): see displayInformation.refreshModes */
  get refreshMode(): "full" | "partial" | "fast" | undefined;
  /** sets displayConfiguration.refreshMode (on a display without a choice of refresh mode, this does nothing) */
  setRefreshMode(newRefreshMode: DisplayRefreshMode, sendImmediately?: boolean): Promise<void>;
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
  /** the only colors the display can show (eg e-ink), if it has fixed colors: see DisplayInformation.fixedColors */
  get fixedColors(): string[] | undefined;
  setColor(colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean): Promise<void>;
  serializeColors(other?: string[]): DisplayContextCommand[];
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
  /** the same as BW.quantizeImage */
  quantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  /** the same as BW.resizeAndQuantizeImage */
  resizeAndQuantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  runContextCommand(command: DisplayContextCommand, sendImmediately?: boolean): Promise<void>;
  runContextCommands(commands: DisplayContextCommand[], sendImmediately?: boolean): Promise<void>;
  parseContextCommands(dataView: DataView, sendImmediately?: boolean): Promise<void>;
  get isReady(): boolean;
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
  drawSpriteText(offsetX: number, offsetY: number, string: string, options?: DrawSpriteTextOptions, sendImmediately?: boolean): Promise<void>;
  textToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLines;
  textToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLinesMetrics;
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
interface CameraImageFrame extends CameraImage {
  duration: number;
  timeOffset: number;
}
interface CameraEventMessages {
  cameraStatus: {
    cameraStatus: CameraStatus;
    previousCameraStatus: CameraStatus;
  };
  cameraConfiguration: {
    cameraConfiguration: CameraConfiguration;
  };
  cameraInformation: {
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
interface FileTransferInformation {
  fileTypes: FileType[];
  fileTypeCompressions: FileTypeCompressions;
  maxFileLength: number;
}
interface FileTransferEventMessages {
  fileTransferInformation: {
    fileTransferInformation: FileTransferInformation;
    fileTypes: FileType[];
    fileTypeCompressions: FileTypeCompressions;
    maxFileLength: number;
  };
  fileTransferConfiguration: {
    fileTransferConfiguration: FileTransferConfiguration;
  };
  fileTransferStatus: {
    fileType: FileType;
    fileTransferStatus: FileTransferStatus;
  };
  fileBlockReceived: {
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
  /** a transfer stopped by cancel() (the device went back to "idle") */
  fileTransferCancelled: {
    fileType: FileType;
  };
}
/** the compressions the device can take each of its file types in */
type FileTypeCompressions = Partial<Record<FileType, FileCompression[]>>;
type SendFileCallback = (fileType: FileType, file: FileLike, includesHeader?: boolean) => Promise<boolean>;
type OnParseFileCallback = (fileConfiguration: Partial<FileConfiguration>) => Promise<void>;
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
  wifiConfiguration: {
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
/** a swipe's direction: the nearest to its angle */
export declare const TrackpadSwipeDirections: readonly ["left", "right", "up", "down"];
type TrackpadSwipeDirection = (typeof TrackpadSwipeDirections)[number];
interface TrackpadTapMessage {
  trackpadIndex: number;
  gesture: TrackpadTapGesture;
  /** where it was tapped: a fraction of the pad's width and height (0 to 1), y up */
  normalizedPosition: Vector2;
  /** where it was tapped, in mm from the pad's bottom left, y up (undefined if the device doesn't send the pad's size) */
  position?: Vector2;
  /** where it was tapped, in the display's pixels from its top left, y down (only on a touchscreen) */
  displayPosition?: Vector2;
}
/**
 * A swipe. Every swipe has the nearest `direction` (each covers 90°, so one always fires): to accept only straighter
 * swipes, check `offAxis`, eg `device.stream("trackpadSwipeLeft").filter((swipe) => swipe.offAxis < 20)`.
 */
interface TrackpadSwipeMessage {
  trackpadIndex: number;
  /** `"swipe"` + the direction (eg "swipeLeft") */
  gesture: TrackpadSwipeGesture;
  /** the nearest direction to `angle` */
  direction: TrackpadSwipeDirection;
  /** how far it had moved when the device recognized the swipe: a fraction of the pad's width and height, y up */
  normalizedDelta: Vector2;
  /**
   * how far it had moved when the device recognized the swipe, in mm, y up (undefined if the device doesn't send the
   * pad's size)
   */
  delta?: Vector2;
  /**
   * degrees, counterclockwise from right: 0 is right, 90 up, -90 down, 180 left (like `Math.atan2`) - the angle of
   * `delta`, so a 45° swipe is diagonal on your finger (from `normalizedDelta` if the device doesn't send the pad's size)
   */
  angle: number;
  /** degrees away from the direction's axis: 0 is straight, 45 diagonal */
  offAxis: number;
  /**
   * how far it had moved in mm when the device recognized the swipe - not the whole swipe (follow `trackpadTouchMovement`
   * for that) - so mostly for comparing swipes (undefined if the device doesn't send the pad's size)
   */
  distance?: number;
}
export declare const TrackpadGestures: readonly ["tap", "swipeLeft", "swipeRight", "swipeUp", "swipeDown"];
type TrackpadGesture = (typeof TrackpadGestures)[number];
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
  /** its last position: a fraction of the pad's width and height, y up */
  normalizedPosition?: Vector2;
  /** its last position in mm, y up (if the device sends the pad's size) */
  position?: Vector2;
  /** its last position in the display's pixels, y down (only on a touchscreen) */
  displayPosition?: Vector2;
  /** its last movement: a fraction of the pad's width and height, y up */
  normalizedDelta?: Vector2;
  /** its last movement in mm, y up (if the device sends the pad's size) */
  delta?: Vector2;
  /** its last movement in the display's pixels, y down (only on a touchscreen) */
  displayDelta?: Vector2;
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
    /** a fraction of the pad's width and height, y up */
    normalizedDelta: Vector2;
    /** in mm, y up (undefined if the device doesn't send the pad's size) */
    delta?: Vector2;
    /** in the display's pixels, y down (only on a touchscreen: see displayInformation.trackpadIndex) */
    displayDelta?: Vector2;
  };
  trackpadTouchPosition: {
    trackpadIndex: number;
    touchIndex: number;
    /** a fraction of the pad's width and height (0 to 1), from its bottom left, y up */
    normalizedPosition: Vector2;
    /** in mm from the pad's bottom left, y up (undefined if the device doesn't send the pad's size) */
    position?: Vector2;
    /** in the display's pixels from its top left, y down (only on a touchscreen: see displayInformation.trackpadIndex) */
    displayPosition?: Vector2;
  };
  trackpadGesture: TrackpadTapMessage | TrackpadSwipeMessage;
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
  trackpadsInformation: {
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
  trackpadTap: TrackpadTapMessage;
  trackpadSwipe: TrackpadSwipeMessage;
  trackpadSwipeLeft: TrackpadSwipeMessage;
  trackpadSwipeRight: TrackpadSwipeMessage;
  trackpadSwipeUp: TrackpadSwipeMessage;
  trackpadSwipeDown: TrackpadSwipeMessage;
}
declare class UDPConnectionManager extends BaseConnectionManager {
  #private;
  get bluetoothId(): string;
  defaultMtu: number;
  constructor(ipAddress: string, bluetoothId?: string, receivePort?: number);
  get isAvailable(): boolean;
  static type: "udp";
  readonly type: "udp";
  get receivesDeviceInformationAfterConnecting(): boolean;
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
export declare const DeviceTypes: readonly ["leftInsole", "rightInsole", "leftGlove", "rightGlove", "glasses", "generic", "leftRing", "rightRing", "leftWristband", "rightWristband"];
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
  mtu: {
    mtu: number;
  };
  id: {
    id: string;
  };
  name: {
    name: string;
  };
  type: {
    type: DeviceType;
  };
  isAuthenticated: {
    isAuthenticated: boolean;
  };
  availableTypes: {
    availableTypes: DeviceType[];
  };
}
/**
 * The frame every server and client wraps server messages in, whatever carries them (WebSocket, UDP, an iframe's
 * window, a BroadcastChannel): `[type u8][length u16 (little-endian)][data]`, one or more per packet.
 *
 * - `ping`, `pong`: keep-alive (each transport decides when to ping: see its server and client)
 * - `serverMessage`: server messages (see ServerMessageTypes), one or more
 * - `setRemoteReceivePort`: UDP only: the port the client listens on (`[port u16 big-endian]`), echoed back
 * - `sharedDevicesMessage`: server messages the other way round, for the devices a client shares with its server (see
 *   client.shareDevices): from the client, the server messages a server sends (the client serves its devices); from
 *   the server, those a client sends (the server uses them)
 *
 * Every transport uses the same numbers, so a type a transport doesn't use is simply ignored
 */
declare const TransportMessageTypes: readonly ["ping", "pong", "serverMessage", "setRemoteReceivePort", "sharedDevicesMessage"];
type TransportMessageType = (typeof TransportMessageTypes)[number];
declare const ScannerEventTypes: readonly ["change", "isScanningAvailable", "isScanning", "discoveredDevice", "discoveredDeviceUpdate", "expiredDiscoveredDevice", "discoveredDevices", "scanningAvailable", "scanningNotAvailable", "scanning", "notScanning"];
type ScannerEventType = (typeof ScannerEventTypes)[number];
/** the scanner's values that have an event of the same name: each also dispatches a "change" event */
export declare const ScannerChangeKeys: readonly ["isScanningAvailable", "isScanning", "discoveredDevices"];
type ScannerChangeKey = (typeof ScannerChangeKeys)[number];
interface ScannerEventMessages {
  /** one of its values changed (see ScannerChangeKeys): read it as `scanner[key]` */
  change: {
    key: ScannerChangeKey;
  };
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
declare abstract class BaseScanner extends Listenable<BaseScanner, ScannerEventType, ScannerEventMessages> {
  #private;
  private static OnScanner?;
  /** scanners created before the ScannerManager (eg the platform's, as the SDK loads): it adds them when it's created */
  private static EarlyScanners;
  protected get baseConstructor(): typeof BaseScanner;
  readonly connectionType: ConnectionType;
  readonly isClient = false;
  /** @param isListed whether the ScannerManager lists it (not NullScanner, a server's scanner when it has none) */
  constructor(isListed?: boolean);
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
    deviceType: "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "generic" | "leftRing" | "rightRing" | "leftWristband" | "rightWristband" | undefined;
    ipAddress: string | undefined;
  };
  protected _onDiscoveredDevice(discoveredDeviceMetadata: DiscoveredDeviceMetadata): void;
  static get DiscoveredDeviceExpirationTimeout(): number;
  connectToDevice(bluetoothId: string, connectionType?: ConnectionType): Promise<void>;
  disconnectFromDevice(bluetoothId: string): Promise<void>;
  get canReset(): boolean;
  reset(): void;
}
declare const ClientTypes: readonly ["window", "webSocket", "udp", "broadcast"];
type ClientType = (typeof ClientTypes)[number];
declare const ClientConnectionStatuses: readonly ["notConnected", "connecting", "connected", "disconnecting", "incompatible"];
type ClientConnectionStatus = (typeof ClientConnectionStatuses)[number];
declare const ClientEventTypes: readonly ["notConnected", "connecting", "connected", "disconnecting", "incompatible", "connectionStatus", "isConnected", "change", "isScanningAvailable", "isScanning", "discoveredDevice", "discoveredDeviceUpdate", "expiredDiscoveredDevice", "discoveredDevices", "scanningAvailable", "scanningNotAvailable", "scanning", "notScanning", "canConnectViaBluetooth"];
type ClientEventType = (typeof ClientEventTypes)[number];
/** the client's values that have an event of the same name: each also dispatches a "change" event */
export declare const ClientChangeKeys: readonly ["connectionStatus", "isConnected", "isScanningAvailable", "isScanning", "discoveredDevices", "canConnectViaBluetooth"];
type ClientChangeKey = (typeof ClientChangeKeys)[number];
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
  canConnectViaBluetooth: {
    canConnectViaBluetooth: boolean;
  };
}
type ClientEventMessages = ClientConnectionEventMessages & Omit<ScannerEventMessages, "change"> & {
  /** one of its values changed (see ClientChangeKeys): read it as `client[key]` */
  change: {
    key: ClientChangeKey;
  };
};
type ServerURL = string | URL;
declare abstract class BaseClient extends Listenable<BaseClient, ClientEventType, ClientEventMessages> {
  #private;
  static type: ClientType;
  abstract readonly type: ClientType;
  protected get baseConstructor(): typeof BaseClient;
  private static OnClient;
  readonly isClient = true;
  static get clientMtu(): number;
  get clientMtu(): number;
  get devices(): {
    [bluetoothId: string]: Device;
  };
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
  /** sends bytes (transport frames) to the server, however this client reaches it */
  protected abstract _sendTransportToServer(arrayBuffer: ArrayBuffer): void;
  /** a frame other than server messages (eg "ping"): by default a ping gets a pong */
  protected _onTransportMessage(messageType: TransportMessageType, dataView: DataView<ArrayBuffer>): void;
  /** a packet from the server */
  protected _receiveFromServer(dataView: DataView<ArrayBuffer>): void;
  /**
   * Whether this page shares the devices it connected itself (over Bluetooth, Wi-Fi..., not ones it got from a server)
   * with its server: the server and its other clients can then use them like the server's own devices, if the server
   * takes them (see server.acceptsSharedDevices). Off by default. The page keeps using its devices as before
   */
  get shareDevices(): boolean;
  set shareDevices(newShareDevices: boolean);
  /** a "sharedDevicesMessage" frame from the server */
  protected _onSharedDevicesMessage(dataView: DataView<ArrayBuffer>): void;
  sendToServer(...messages: ServerMessageOrMessageType[]): void;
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
  /**
   * Whether connectViaBluetooth can ask the server to open its Bluetooth device chooser: its page can (see
   * DeviceManager.canConnectViaBluetooth), and lets this client (see ServerManager.clientToServerGuardManager, for
   * "connectViaBluetooth" messages). Kept up to date, with its "canConnectViaBluetooth" event.
   *
   * For a page that can't open the chooser itself (eg a cross-origin iframe without allow="bluetooth"), so its "Add
   * Device" button can ask the page around it instead:
   * ```js
   * if (BW.DeviceManager.canConnectViaBluetooth) await BW.DeviceManager.connectViaBluetooth();
   * else if (client.canConnectViaBluetooth) await client.connectViaBluetooth();
   * ```
   */
  get canConnectViaBluetooth(): boolean;
  /**
   * Asks the server to open its Bluetooth device chooser (like DeviceManager.connectViaBluetooth, on the server's
   * page), and resolves to the device the user picks once it's connected - or to undefined when the chooser is
   * cancelled, the device couldn't connect, or the server doesn't allow it. The device is one of the server's: its
   * other clients get it too.
   *
   * Call it from a user gesture (eg an "Add Device" button's click): browsers open the chooser only right after one.
   * A click in an iframe counts for the pages around it, so a WindowServer's page can open it; other servers' pages
   * (another tab's BroadcastServer) usually can't, and Node can't open one at all (see canConnectViaBluetooth).
   * `signal` stops waiting (the chooser stays open on the server's page)
   */
  connectViaBluetooth({ signal }?: {
    signal?: AbortSignal;
  }): Promise<Device | undefined>;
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
  protected _sendTransportToServer(arrayBuffer: ArrayBuffer): void;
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
  protected _sendTransportToServer(arrayBuffer: ArrayBuffer): void;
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
  protected _sendTransportToServer(arrayBuffer: ArrayBuffer): void;
}
declare const platformClients: readonly [typeof WindowClient, typeof WebSocketClient, typeof BroadcastClient];
type PlatformClient = InstanceType<(typeof platformClients)[number]>;
export declare const Clients: readonly [];
type Client = PlatformClient;
type ScannerLike = BaseScanner | Client;
interface DiscoveredDeviceMetadata {
  bluetoothId: string;
  name: string;
  deviceType: DeviceType;
  rssi: number;
  ipAddress?: string;
}
type DiscoveredDeviceMetadataKeys = (keyof DiscoveredDeviceMetadata)[];
declare const DiscoveredDeviceEventTypes: readonly ["change", "expired", "rssi", "name", "type", "ipAddress", "update", "device", "notConnected", "connecting", "connected", "disconnecting", "incompatible", "connectionStatus", "isConnected"];
type DiscoveredDeviceEventType = (typeof DiscoveredDeviceEventTypes)[number];
/** the discovered device's values that have an event of the same name: each also dispatches a "change" event */
export declare const DiscoveredDeviceChangeKeys: readonly ["name", "type", "rssi", "ipAddress", "device", "connectionStatus", "isConnected"];
type DiscoveredDeviceChangeKey = (typeof DiscoveredDeviceChangeKeys)[number];
interface DiscoveredDeviceEventMessages {
  /** one of its values changed (see DiscoveredDeviceChangeKeys): read it as `discoveredDevice[key]` */
  change: {
    key: DiscoveredDeviceChangeKey;
  };
  expired: {};
  rssi: {
    rssi: number;
  };
  name: {
    name: string;
  };
  type: {
    type: DeviceType;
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
  isConnected: {
    isConnected: boolean;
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
declare class DiscoveredDevice extends Listenable<DiscoveredDevice, DiscoveredDeviceEventType, DiscoveredDeviceEventMessages> {
  #private;
  scanner: ScannerLike;
  get bluetoothId(): string;
  get name(): string | undefined;
  /** its device type, as it advertises it (like `device.type`) */
  get type(): "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "generic" | "leftRing" | "rightRing" | "leftWristband" | "rightWristband" | undefined;
  get rssi(): number | undefined;
  get ipAddress(): string | undefined;
  get device(): Device | undefined;
  private set _device(value);
  get expired(): boolean;
  constructor(scanner: ScannerLike, metadata: DiscoveredDeviceMetadata, device?: Device);
  get isConnected(): boolean;
  get connectionStatus(): "connecting" | "connected" | "disconnecting" | "notConnected" | "incompatible";
  connect(connectionType?: ConnectionType): Promise<void>;
  /** updates the values in metadata (a server's updates only have the ones that changed); returns those that did */
  update(metadata: Partial<DiscoveredDeviceMetadata> & {
    bluetoothId: string;
  }): DiscoveredDeviceMetadataKeys;
  toJSON(): {
    bluetoothId: string;
    name: string | undefined;
    deviceType: "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "generic" | "leftRing" | "rightRing" | "leftWristband" | "rightWristband" | undefined;
    rssi: number | undefined;
    ipAddress: string | undefined;
  };
}
type DiscoveredDevicesMap = {
  [bluetoothId: string]: DiscoveredDevice;
};
declare const ServerMessageTypes: readonly ["protocol", "isScanningAvailable", "isScanning", "startScan", "stopScan", "discoveredDevice", "discoveredDevices", "expiredDiscoveredDevice", "connectToDevice", "disconnectFromDevice", "connectedDevices", "deviceMessage", "requiredDeviceInformation", "pubSub", "canConnectViaBluetooth", "connectViaBluetooth"];
type ServerMessageType = (typeof ServerMessageTypes)[number];
declare const DeviceMessageTypes: readonly ["connectionStatus", "batteryLevel", "deviceInformation", "rx", "smp"];
type DeviceMessageType = (typeof DeviceMessageTypes)[number];
type MessageLike = number | number[] | ArrayBufferLike | DataView<ArrayBuffer> | boolean | string | any;
interface Message<MessageType extends string> {
  type: MessageType;
  data?: MessageLike | MessageLike[];
}
type MessageOrMessageType<MessageType extends string> = Message<MessageType> | MessageType;
type ServerMessage = Message<ServerMessageType>;
type ServerMessageOrMessageType = MessageOrMessageType<ServerMessageType>;
/** a device's own messages, plus the server's messages about it (eg "isConnected": whether it's connected) */
type ServerDeviceMessageType = ConnectionMessageType | DeviceMessageType | "isConnected";
type DeviceMessage = Message<ServerDeviceMessageType>;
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
declare const ServerTypes: readonly ["window", "webSocket", "udp", "broadcast"];
type ServerType = (typeof ServerTypes)[number];
/** a server's own events (BaseServer's, and ServerManager's "server…" events) */
declare const ServerEventTypes: readonly ["clientConnected", "clientNotConnected"];
type ServerEventType = (typeof ServerEventTypes)[number];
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
declare namespace bluetoothUUIDs_d_exports {
  export { BluetoothCharacteristicName, BluetoothServiceName, allCharacteristicNames, allCharacteristicUUIDs, allServiceUUIDs, characteristicNames, characteristicUUIDs, dfuBluetoothUUIDs, getCharacteristicNameFromUUID, getCharacteristicProperties, getServiceNameFromUUID, ignoredServiceNames, manufacturerIds, optionalCharacteristicNames, optionalServiceUUIDs, serviceDataUUID, serviceUUIDs };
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
/**
 * the company ids the firmware advertises its manufacturer data with (Espressif and Nordic): its first byte is the
 * device type. Web Bluetooth's requestDevice asks for them, or the browser hides them from the page
 */
declare const manufacturerIds: number[];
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
  /**
   * a device chosen before, not connected now. Whether it's in range is only known by trying (isInRange: the last
   * attempt's result), so it doesn't stop reconnecting: the device may come back in range
   */
  get canReconnect(): boolean;
  reconnect(): Promise<boolean>;
  disconnect(): Promise<boolean>;
  writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer): Promise<void>;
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
  get receivesDeviceInformationAfterConnecting(): boolean;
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
type CenterOfPressure = Vector2;
/**
 * What a device with pressure sensors sends, each a sensor type with its own rate. The device calibrates them (each
 * sensor's baseline, learned while it's awake - see device.pressureCalibration), so every app and client gets the same
 * values:
 * - "pressure": each sensor's load, its reading above its baseline x its gain, in the event's `unit` (0 to 1 when
 *   "relative", the default; newtons for a device with calibrated load cells - see PressureLoadUnits)
 * - "pressureRaw": the readings (0 to 1 of the ADC's range)
 * - "pressureTotal": "relative": the loads averaged, weighted by each sensor's area (0 to 1); "newton": the total force
 * - "pressureCenter": where the loads are (0 to 1 of the layout's area), only while down - needs positions
 * - "pressureContactArea": how many sensors have a load
 * - "pressureContact": down or up, when it changes (and once when it's turned on)
 */
export declare const PressureSensorTypes: readonly ["pressure", "pressureRaw", "pressureTotal", "pressureCenter", "pressureContactArea", "pressureContact"];
type PressureSensorType = (typeof PressureSensorTypes)[number];
/**
 * the units of the pressure loads ("pressure" and "pressureTotal"), which depend on the hardware - the device says
 * which (the first is the default, for a device that doesn't):
 * - "relative": 0 to 1 of the sensor's full scale (eg an FSR insole's, after its calibration)
 * - "newton": force (eg a calibrated load cell's)
 *
 * New units are added at the end (the device sends their index)
 */
export declare const PressureLoadUnits: readonly ["relative", "newton"];
type PressureLoadUnit = (typeof PressureLoadUnits)[number];
type PressureSensorPosition = Vector2;
interface PressureSensorValue {
  /** the sensor's reading above its baseline, x its gain, in the event's `unit` (0 to 1 when "relative") */
  load: number;
  /** the load relative to its recent peak (0 to 1; see autoRange) */
  autoRangedLoad: number;
  /** where the sensor is: a fraction of the layout's width and height (undefined if the device doesn't say) */
  normalizedPosition?: PressureSensorPosition;
  /** where the sensor is, in mm (undefined if the device doesn't say, or doesn't send the layout's size) */
  position?: PressureSensorPosition;
}
/** where the load is (the center of pressure) */
interface PressureCenter {
  /** a fraction of the layout's width and height (0 to 1), from its bottom left, y up */
  normalizedPosition: CenterOfPressure;
  /** in mm from the layout's bottom left, y up (undefined if the device doesn't send the layout's size) */
  position?: CenterOfPressure;
  /** relative to the range the center has been in so far (0 to 1; see autoRange) */
  autoRangedPosition: CenterOfPressure;
}
interface PressureData {
  sensors: PressureSensorValue[];
}
/** how many of the sensors have a load */
interface PressureContactArea {
  count: number;
  /** count / the number of sensors (0 to 1) */
  fraction: number;
}
interface PressureDataEventMessages {
  pressure: {
    pressure: PressureData;
    /** the loads' unit (undefined: a unit added after this SDK version) */
    unit?: PressureLoadUnit;
  };
  /** each sensor's reading, 0 to 1 of the ADC's range */
  pressureRaw: {
    pressureRaw: number[];
  };
  /** pressureTotal: in the event's `unit` (0 to 1 when "relative"); autoRangedTotal: relative to its recent peak (see autoRange) */
  pressureTotal: {
    pressureTotal: number;
    autoRangedTotal: number;
    /** the total's unit (undefined: a unit added after this SDK version) */
    unit?: PressureLoadUnit;
  };
  /** where the load is (only sent while down) */
  pressureCenter: {
    pressureCenter: PressureCenter;
  };
  pressureContactArea: {
    pressureContactArea: PressureContactArea;
  };
  pressureContact: {
    pressureContact: {
      isDown: boolean;
    };
  };
}
interface PressureSensorEventMessages {
  pressureAutoRangeEnabled: {};
  pressureAutoRangeDisabled: {};
  pressureAutoRange: {
    pressureAutoRange: boolean;
  };
  pressureDown: {};
  pressureUp: {};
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
/** what the device's posture is, roughly (like a phone's): which way its screen or face points */
export declare const Postures: readonly ["portraitUpright", "landscapeLeft", "portraitUpsideDown", "landscapeRight", "faceUp", "faceDown", "unknown"];
type Posture = (typeof Postures)[number];
/** an orientation, as a quaternion and as Euler angles */
interface Orientation {
  /** a unit quaternion (each part -1 to 1), like three.js's: apply it to an object to turn it like the device */
  quaternion: Quaternion;
  /** the same, as degrees: heading (about the vertical), then pitch, then roll (three.js's "YXZ" order) */
  euler: Euler;
}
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
  /** in the world frame: heading relative to where it started (no magnetometer) */
  orientation: {
    orientation: Orientation;
  };
  /** in the earth frame: heading relative to north (with the magnetometer) */
  earthOrientation: {
    earthOrientation: Orientation;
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
  posture: {
    posture: Posture;
  };
  tapDetector: {
    tapDetector: Object;
  };
  worldLinearAcceleration: {
    /** g (1 g = 9.80665 m/s²) */
    worldLinearAcceleration: Vector3;
  };
  worldGyroscope: {
    /** degrees per second */
    worldGyroscope: Vector3;
  };
  worldMagnetometer: {
    /** microtesla (µT) */
    worldMagnetometer: Vector3;
  };
  earthLinearAcceleration: {
    /** g (1 g = 9.80665 m/s²) */
    earthLinearAcceleration: Vector3;
  };
  earthGyroscope: {
    /** degrees per second */
    earthGyroscope: Vector3;
  };
  earthMagnetometer: {
    /** microtesla (µT) */
    earthMagnetometer: Vector3;
  };
  levelLinearAcceleration: {
    /** g (1 g = 9.80665 m/s²) */
    levelLinearAcceleration: Vector3;
  };
  levelGyroscope: {
    /** degrees per second */
    levelGyroscope: Vector3;
  };
  levelMagnetometer: {
    /** microtesla (µT) */
    levelMagnetometer: Vector3;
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
    barometer: {
      /** pascals (Pa) */
      pressure: number;
    };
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
interface Toggle {
  index: number;
  /** the raw reading (0 = off) */
  value: number;
  isOn: boolean;
}
interface ToggleSensorDataEventMessages {
  toggles: {
    toggles: Toggle[];
  };
}
interface ToggleSensorEventMessages {
  numberOfToggles: {
    numberOfToggles: number;
  };
  /** every reading, on or off */
  toggle: {
    toggle: Toggle;
  };
  toggleOn: {
    toggle: Toggle;
  };
  /** duration: how long it was on (ms), 0 if it wasn't seen turning on */
  toggleOff: {
    toggle: Toggle;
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
    /** °C (celsius) */
    temperature: number;
  };
}
export declare const SensorTypes: readonly ["pressure", "pressureRaw", "pressureTotal", "pressureCenter", "pressureContactArea", "pressureContact", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "orientation", "earthOrientation", "worldLinearAcceleration", "worldGyroscope", "worldMagnetometer", "earthLinearAcceleration", "earthGyroscope", "earthMagnetometer", "levelLinearAcceleration", "levelGyroscope", "levelMagnetometer", "activity", "stepCounter", "stepDetector", "posture", "tapDetector", "barometer", "temperature", "light", "camera", "microphone", "buttons", "touches", "toggles", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgIsWearing", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion"];
type SensorType = (typeof SensorTypes)[number];
export declare const ContinuousSensorTypes: readonly ["pressure", "pressureRaw", "pressureTotal", "pressureCenter", "pressureContactArea", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "orientation", "earthOrientation", "worldLinearAcceleration", "worldGyroscope", "worldMagnetometer", "earthLinearAcceleration", "earthGyroscope", "earthMagnetometer", "levelLinearAcceleration", "levelGyroscope", "levelMagnetometer", "barometer", "light", "temperature", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion"];
type ContinuousSensorType = (typeof ContinuousSensorTypes)[number];
interface BaseSensorDataEventMessage {
  timestamp: number;
}
type BaseSensorDataEventMessages = BarometerSensorDataEventMessages & MotionSensorDataEventMessages & PressureDataEventMessages & ButtonSensorDataEventMessages & TouchSensorDataEventMessages & LightSensorDataEventMessages & TrackpadSensorDataEventMessages & TemperatureSensorDataEventMessages & ToggleSensorDataEventMessages & PpgSensorDataEventMessages;
type _SensorDataEventMessages = ExtendInterfaceValues<AddKeysAsPropertyToInterface<BaseSensorDataEventMessages, "sensorType">, BaseSensorDataEventMessage>;
/**
 * one update of the device's sensor data (everything it sent with the same timestamp): each sensor type's values, under
 * the same names as its own event's (eg `orientation`, `pressureTotal` and `normalizedTotal`), for the types it has
 */
type SensorDataUpdate = {
  timestamp: number;
  /** the sensor types in this update */
  sensorTypes: SensorType[];
  /**
   * false if the device split the update into several messages and the rest of it never came (eg a UDP packet that
   * was lost): it has what did
   */
  isComplete: boolean;
} & Partial<Omit<UnionToIntersection<ValueOf<BaseSensorDataEventMessages>>, "sensorType" | "timestamp">>;
interface AnySensorDataEventMessages {
  sensorData: SensorDataUpdate;
}
type SensorDataEventMessages = (_SensorDataEventMessages & AnySensorDataEventMessages) & PressureSensorEventMessages & ButtonSensorEventMessages & TouchSensorEventMessages & TrackpadSensorEventMessages & TemperatureSensorDataEventMessages & ToggleSensorEventMessages & PpgSensorDataEventMessages;
/**
 * how far something can be trusted, like Android's sensor accuracy (and the IMUs' own reports): "unreliable" (starting
 * up, or disturbed: don't use it), "low" (usable, may drift), "medium" (mostly settled), "high" (calibrated)
 */
export declare const MotionAccuracyLevels: readonly ["unreliable", "low", "medium", "high"];
type MotionAccuracyLevel = (typeof MotionAccuracyLevels)[number];
/**
 * the parts of an IMU whose accuracy is reported: "gyroscope" (its bias), "accelerometer" and "magnetometer" (their
 * calibration), "orientation" (the fused orientation, without north) and "heading" (relative to north)
 */
export declare const MotionAccuracyParts: readonly ["gyroscope", "accelerometer", "magnetometer", "orientation", "heading"];
type MotionAccuracyPart = (typeof MotionAccuracyParts)[number];
/**
 * how far each part of the IMU can be trusted, for the parts it reports that a sensor type being sent is built from
 * (a part it doesn't report is missing), and how far the heading may be off, in degrees, when it knows
 */
type MotionAccuracy = Partial<Record<MotionAccuracyPart, MotionAccuracyLevel>> & {
  headingError?: number;
};
/** the parts each motion sensor type is built from (see Device.getSensorAccuracy) */
export declare const MotionSensorAccuracyParts: Partial<Record<SensorType, readonly MotionAccuracyPart[]>>;
/**
 * The units each sensor type whose unit depends on the hardware can be in (the first is its default, for a device that
 * doesn't say). Every other sensor type has one fixed unit, converted by the firmware if needed (eg temperature, in
 * celsius): see its event's types
 */
export declare const SensorTypeUnits: {
  readonly pressure: readonly ["relative", "newton"];
  readonly pressureTotal: readonly ["relative", "newton"];
};
type SensorTypeWithUnits = keyof typeof SensorTypeUnits;
/** the units a sensor type can be in (never for one with a fixed unit) */
type SensorTypeUnit<T extends SensorType> = T extends SensorTypeWithUnits ? (typeof SensorTypeUnits)[T][number] : never;
/** a sensor type's range, in its units (eg g for acceleration, degrees per second for the gyroscope) */
interface SensorRange {
  min: number;
  max: number;
}
interface SensorMetaDataEventMessages {
  motionAccuracy: {
    motionAccuracy: MotionAccuracy;
  };
}
type SensorConfiguration = { [sensorType in SensorType]?: number; };
export declare const MaxSensorRate: number;
export declare const SensorRateStep = 5;
interface SensorConfigurationEventMessages {
  sensorConfiguration: {
    sensorConfiguration: SensorConfiguration;
  };
  availableSensorTypes: {
    availableSensorTypes: SensorType[];
  };
}
/**
 * The built-in vibration effects (the DRV2605 motor driver's effect library, in its order; the number is the effect's
 * strength in %). A device with a DRV2605 plays them itself; one with a plain motor plays close approximations
 */
export declare const VibrationEffects: readonly ["strongClick100", "strongClick60", "strongClick30", "sharpClick100", "sharpClick60", "sharpClick30", "softBump100", "softBump60", "softBump30", "doubleClick100", "doubleClick60", "tripleClick100", "softFuzz60", "strongBuzz100", "alert750ms", "alert1000ms", "strongClick1_100", "strongClick2_80", "strongClick3_60", "strongClick4_30", "mediumClick100", "mediumClick80", "mediumClick60", "sharpTick100", "sharpTick80", "sharpTick60", "shortDoubleClickStrong100", "shortDoubleClickStrong80", "shortDoubleClickStrong60", "shortDoubleClickStrong30", "shortDoubleClickMedium100", "shortDoubleClickMedium80", "shortDoubleClickMedium60", "shortDoubleSharpTick100", "shortDoubleSharpTick80", "shortDoubleSharpTick60", "longDoubleSharpClickStrong100", "longDoubleSharpClickStrong80", "longDoubleSharpClickStrong60", "longDoubleSharpClickStrong30", "longDoubleSharpClickMedium100", "longDoubleSharpClickMedium80", "longDoubleSharpClickMedium60", "longDoubleSharpTick100", "longDoubleSharpTick80", "longDoubleSharpTick60", "buzz100", "buzz80", "buzz60", "buzz40", "buzz20", "pulsingStrong100", "pulsingStrong60", "pulsingMedium100", "pulsingMedium60", "pulsingSharp100", "pulsingSharp60", "transitionClick100", "transitionClick80", "transitionClick60", "transitionClick40", "transitionClick20", "transitionClick10", "transitionHum100", "transitionHum80", "transitionHum60", "transitionHum40", "transitionHum20", "transitionHum10", "transitionRampDownLongSmooth2_100", "transitionRampDownLongSmooth1_100", "transitionRampDownMediumSmooth1_100", "transitionRampDownMediumSmooth2_100", "transitionRampDownShortSmooth1_100", "transitionRampDownShortSmooth2_100", "transitionRampDownLongSharp1_100", "transitionRampDownLongSharp2_100", "transitionRampDownMediumSharp1_100", "transitionRampDownMediumSharp2_100", "transitionRampDownShortSharp1_100", "transitionRampDownShortSharp2_100", "transitionRampUpLongSmooth1_100", "transitionRampUpLongSmooth2_100", "transitionRampUpMediumSmooth1_100", "transitionRampUpMediumSmooth2_100", "transitionRampUpShortSmooth1_100", "transitionRampUpShortSmooth2_100", "transitionRampUpLongSharp1_100", "transitionRampUpLongSharp2_100", "transitionRampUpMediumSharp1_100", "transitionRampUpMediumSharp2_100", "transitionRampUpShortSharp1_100", "transitionRampUpShortSharp2_100", "transitionRampDownLongSmooth1_50", "transitionRampDownLongSmooth2_50", "transitionRampDownMediumSmooth1_50", "transitionRampDownMediumSmooth2_50", "transitionRampDownShortSmooth1_50", "transitionRampDownShortSmooth2_50", "transitionRampDownLongSharp1_50", "transitionRampDownLongSharp2_50", "transitionRampDownMediumSharp1_50", "transitionRampDownMediumSharp2_50", "transitionRampDownShortSharp1_50", "transitionRampDownShortSharp2_50", "transitionRampUpLongSmooth1_50", "transitionRampUpLongSmooth2_50", "transitionRampUpMediumSmooth1_50", "transitionRampUpMediumSmooth2_50", "transitionRampUpShortSmooth1_50", "transitionRampUpShortSmooth2_50", "transitionRampUpLongSharp1_50", "transitionRampUpLongSharp2_50", "transitionRampUpMediumSharp1_50", "transitionRampUpMediumSharp2_50", "transitionRampUpShortSharp1_50", "transitionRampUpShortSharp2_50", "longBuzz100", "smoothHum50", "smoothHum40", "smoothHum30", "smoothHum20", "smoothHum10"];
type VibrationEffect = (typeof VibrationEffects)[number];
export declare const VibrationLocations: readonly ["front", "rear", "left", "right"];
type VibrationLocation = (typeof VibrationLocations)[number];
/** the most steps in one vibration (a pattern's steps, or effects and pauses) */
export declare const MaxVibrationSteps = 32;
/** the longest step or pause, in ms */
export declare const MaxVibrationDuration = 65535;
/** the most times a vibration, or an effect in it, can play */
export declare const MaxVibrationTimes = 255;
/** A pattern step: an intensity (0 to 1, default 1) for a while, or a pause */
type VibrationPatternStep = {
  /** in ms */
  duration: number;
  /** from 0 (off) to 1 (full strength), default 1 */
  intensity?: number;
  /**
   * true: ramps from the level it's at to "intensity" over "duration" (from 0 at the start and after a pause; when
   * the pattern repeats, from where it ended). false (default): jumps to "intensity" and holds it
   */
  ramp?: boolean;
} | {
  /** off, for this many ms */
  pause: number;
};
/**
 * What device.vibrate() plays:
 * - a number: full strength for that many ms, eg 200
 * - numbers: on and off, in turn, like the browser's navigator.vibrate(), eg [200, 100, 200]
 * - steps, eg [{ intensity: 0.5, duration: 300 }, { pause: 100 }, { duration: 100 }], or with ramps (fades):
 *   [{ intensity: 1, duration: 500, ramp: true }, { intensity: 0, duration: 500, ramp: true }]
 */
type VibrationPattern = number | readonly number[] | readonly VibrationPatternStep[];
/** An effect step: an effect (once, or "times" in a row), or a pause */
type VibrationEffectStep = VibrationEffect | {
  effect: VibrationEffect;
  /** plays in a row (default 1) */
  times?: number;
} | {
  /** off, for this many ms */
  pause: number;
};
interface VibrationOptions {
  /** where to vibrate (default: all of the device's vibrationLocations) */
  locations?: readonly VibrationLocation[];
  /** how many times to play it all (default 1) */
  times?: number;
  /** false: send it with the next messages (default true) */
  sendImmediately?: boolean;
}
interface StopVibrationOptions {
  /** where to stop (default: everywhere) */
  locations?: readonly VibrationLocation[];
  /** false: send it with the next messages (default true) */
  sendImmediately?: boolean;
}
/** A vibration as the device gets it (what server guards see): every step written out */
type Vibration = {
  type: "pattern";
  locations: VibrationLocation[];
  times: number;
  steps: {
    intensity: number;
    duration: number;
    ramp: boolean;
  }[];
} | {
  type: "effects";
  locations: VibrationLocation[];
  times: number;
  steps: ({
    effect: VibrationEffect;
    times: number;
  } | {
    pause: number;
  })[];
};
type VibrationType = Vibration["type"];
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
  leds: {
    leds: Led[];
  };
  led: {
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
/**
 * A sensor type's value, as a virtual device gives it - the same units as the device's events:
 * - "pressure", "pressureRaw": each sensor's value, 0 to 1
 * - "pressureTotal": 0 to 1; "pressureCenter": { x, y } (0 to 1, like pressureSensorPositions);
 *   "pressureContactArea": how many sensors are touching; "pressureContact": whether it's down
 * - motion vectors ("acceleration", "gyroscope"...): { x, y, z } in g, degrees per second, or microtesla
 * - "orientation", "earthOrientation": a quaternion { x, y, z, w }, or Euler angles { heading, pitch, roll } in degrees
 * - "stepCounter": the steps so far; "stepDetector", "tapDetector": true (a step or tap now)
 * - "activity": { still: true, walking: false... } (the ones left out are false); "posture": e.g. "sitting"
 * - "barometer": pascals; "temperature": °C; "light": lux
 * - "buttons", "touches", "toggles": each one's value (true/false, or 0 to 255) by index - a sparse array, eg
 *   [, true], reports only those given
 * - any sensor type: an ArrayBuffer (or typed array / DataView) is sent as is, in the device's format
 */
type VirtualSensorValue = number | boolean | readonly number[] | readonly (boolean | number | null | undefined)[] | Vector2 | Vector3 | Quaternion | Euler | Partial<Activity> | Posture | {
  pressure: number;
} | ArrayBuffer | ArrayBufferView;
type VirtualSensorValues = { [sensorType in SensorType]?: VirtualSensorValue; };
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
  /** Hz, low to high. A sampleRate it doesn't have is set to the closest one (between two as close, the higher one) */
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
  microphoneConfiguration: {
    microphoneConfiguration: MicrophoneConfiguration;
  };
  microphoneInformation: {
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
  };
  startRecordingMicrophone: {};
  stopRecordingMicrophone: {};
}
/** What a virtual device's microphone offers (see VirtualDeviceAdapter.microphone) */
interface VirtualMicrophoneOptions {
  /** Hz, in any order (default [16000]) */
  sampleRates?: number[];
  /** the one it starts with (default: the highest) */
  sampleRate?: number;
  /** how it can encode its samples (default all: "none", "mulaw", "adpcm") */
  compressions?: MicrophoneCompression[];
  /** dB (default -20 to 20) */
  gainRange?: {
    min: number;
    max: number;
  };
}
/** the microphone status of a virtual device: it streams or it doesn't (no voice detection or inferencing) */
type VirtualMicrophoneStatus = "idle" | "streaming";
/** an LED a virtual device has: its type, and for single-color LEDs, its color at full brightness (default white) */
type VirtualLed = LedType | {
  type: LedType;
  maxColor?: DisplayColorRGB;
};
/** What a virtual device is (see VirtualDeviceAdapter) - what update() can change */
interface VirtualDeviceProperties {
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
  deviceInformation?: Partial<Pick<DeviceInformation, "manufacturerName" | "modelNumber" | "hardwareRevision" | "firmwareRevision" | "serialNumber">>;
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
interface VirtualDeviceAdapter extends VirtualDeviceProperties {
  /**
   * A sensor type's value now (see VirtualSensorValue), or undefined for none. Called at the sensor type's rate while
   * it's on (see onSensorConfiguration). The pressure types the device works out from "pressure" ("pressureTotal",
   * "pressureCenter"...) don't need their own
   */
  getSensorData?(sensorType: SensorType, context: {
    timestamp: number;
  }): VirtualSensorValue | undefined;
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
  getMicrophoneData?(sampleCount: number, context: {
    sampleRate: number;
    timestamp: number;
  }): ArrayLike<number> | undefined;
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
  onMessage?(messageType: TxRxMessageType, data: DataView<ArrayBuffer>, sendMessage: (messageType: TxRxMessageType, data?: ArrayBuffer | ArrayBufferView) => void): boolean | void;
}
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
declare class VirtualConnectionManager extends BaseConnectionManager {
  #private;
  static type: "virtual";
  readonly type: "virtual";
  get bluetoothId(): string;
  get isAvailable(): boolean;
  get receivesDeviceInformationAfterConnecting(): boolean;
  get canReconnect(): boolean;
  defaultMtu: number;
  /** what the device is now, and its callbacks (the adapter it was made with, with update()'s changes) */
  get adapter(): Readonly<VirtualDeviceAdapter>;
  constructor(adapter?: VirtualDeviceAdapter);
  /**
   * Changes what the device is (and its callbacks): while it's connected, the app sees the changes right away, like a
   * real device's (eg device.batteryLevel, device.sensorTypes). Sensor types it no longer has are turned off
   */
  update(changes: Partial<VirtualDeviceAdapter>): void;
  connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
  reconnect(): Promise<boolean>;
  disconnect(): Promise<boolean>;
  protected set status(newStatus: "connecting" | "connected" | "disconnecting" | "notConnected");
  get status(): "connecting" | "connected" | "disconnecting" | "notConnected";
  /**
   * Sends a message from the device to the app, as its firmware would (eg an answer in onMessage, or what the device
   * does on its own). It's sent with the device's other messages, a moment later
   */
  sendMessage(messageType: TxRxMessageType, data?: ArrayBuffer | ArrayBufferView): void;
  sendTxData(data: ArrayBuffer): Promise<void>;
  /** the sensors' rates now (ms; the ones left out are off) */
  get sensorConfiguration(): SensorConfiguration;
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
  setSensorData(values: VirtualSensorValues): void;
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
  setMicrophoneData(samples: ArrayLike<number>, sampleRate?: number): void;
  /** the microphone's status: "streaming" while the app has it on */
  get microphoneStatus(): VirtualMicrophoneStatus;
  /** the microphone's settings, as the app set them (sampleRate, compression, gain) */
  get microphoneConfiguration(): MicrophoneConfiguration;
  remove(): void;
}
export declare const ConnectionManagers: readonly [typeof BluetoothConnectionManager, typeof WebBluetoothConnectionManager, typeof WebSocketConnectionManager, typeof ClientConnectionManager, typeof VirtualConnectionManager, typeof UDPConnectionManager];
type ConnectionManager = InstanceType<NonNullable<(typeof ConnectionManagers)[number]>>;
export declare const PressureInformationTypes: readonly ["numberOfInputs", "maxNumberOfSensors"];
export declare const PressureConfigurationTypes: readonly ["inputs", "positions", "size", "isDefault", "reset", "temporary", "gains", "areas"];
export declare const PressureCalibrationTypes: readonly ["isCalibrated", "baselines", "statuses", "zero", "reset", "isZeroing"];
/**
 * - "ok"
 * - "stuck": its baseline is near the top of the range, so it can't show load (eg it reads high when nothing touches it)
 * - "dead": its reading hasn't changed over many steps while the others' have
 *
 * A flagged sensor stays in the values (its load stays near 0): leave it out with a gain of 0
 */
export declare const PressureSensorStatuses: readonly ["ok", "stuck", "dead"];
type PressureSensorStatus = (typeof PressureSensorStatuses)[number];
/**
 * The device's calibration of its pressure sensors: each sensor's baseline (its reading with nothing on it), learned
 * while the device is awake - from the short unloaded moments of steps (on an insole, confirmed by the accelerometer),
 * or set with zeroPressure(). It belongs to the device, so a zero or a reset applies to every app and client
 */
interface PressureCalibration {
  /** after two steps, or a zero: until then the baselines are 0, so loads are the raw readings */
  isCalibrated: boolean;
  /** each sensor's baseline, 0 to 1 of the ADC's range (like "pressureRaw") */
  baselines: number[];
  statuses: PressureSensorStatus[];
  /** while a zero (zeroPressure()) is averaging the readings, about half a second */
  isZeroing: boolean;
}
/** what the device's board can read */
interface PressureInformation {
  /** a sensor's input is 0 to numberOfInputs - 1 (eg a 16-channel multiplexer: 0 to 15) */
  numberOfInputs: number;
  maxNumberOfSensors: number;
}
/** a sensor's position, from 0 to 1 across the layout's size (0, 0 is the top left) */
interface PressureSensorPosition2D {
  x: number;
  y: number;
}
interface PressureConfiguration {
  /** each sensor's input on the board, in order: sensor i's values come from inputs[i] */
  inputs: number[];
  /** each sensor's position (one for each input) */
  positions: PressureSensorPosition2D[];
  /** the area the positions are in, in mm (to 0.1 mm) */
  size: {
    width: number;
    height: number;
  };
  /** true when it's the firmware's default layout (nothing has been set) */
  isDefault: boolean;
  /** each sensor's gain (1 by default; 0 leaves the sensor out of the loads, total, center and contact area) */
  gains: number[];
  /** each sensor's area in mm^2 (0 = unknown): with every sensor's, the total and center are weighted by them */
  areas: number[];
}
/** what setPressureConfiguration takes: any of these, applied together */
interface PressureConfigurationUpdate {
  /** each sensor's input (1 to maxNumberOfSensors of them, each once). Changing how many needs their positions too */
  inputs?: number[];
  positions?: PressureSensorPosition2D[];
  /** in mm, to 0.1 mm (more decimals are rounded), up to 6553.5 */
  size?: {
    width: number;
    height: number;
  };
  /**
   * each sensor's gain, to even out sensors of different sensitivity (to 0.001, up to 65.535; 0 leaves the sensor out).
   * Changing the number of sensors without them sets them to 1
   */
  gains?: number[];
  /** each sensor's area in mm^2 (to 0.1 mm^2, up to 6553.5; 0 = unknown) */
  areas?: number[];
  /**
   * true: the device uses it without saving it, until it restarts (eg while finding which input each sensor is). By
   * default the device keeps it
   */
  temporary?: boolean;
}
/** (a set's reply comes as "getPressureConfiguration") */
export declare const PressureEventTypes: readonly ["pressureInformation", "pressureConfiguration", "pressureCalibration"];
interface PressureEventMessages {
  pressureInformation: {
    pressureInformation: PressureInformation;
  };
  pressureConfiguration: {
    pressureConfiguration: PressureConfiguration;
  };
  pressureCalibration: {
    pressureCalibration: PressureCalibration;
  };
}
/** a moment of the gain calibration: each sensor's load (0 to 1, as sent), and the foot's tilt (eg roll and pitch) */
interface PressureGainSample {
  loads: number[];
  tilt: Vector2;
}
interface PressureGainFit {
  /**
   * the gains to set (eg device.setPressureConfiguration({ gains })): the current gains, corrected. Their average over
   * the sensors that had a load stays the same. A sensor with little coverage stays near its gain, and a quiet one
   * keeps it
   */
  gains: number[];
  /**
   * how much of the time each sensor carried a real share of the load, 0 to 1: the gains of sensors under
   * minimumCoverage are guesses, so lean further toward them (and record again)
   */
  coverage: number[];
  /**
   * the sensors that never had a load while others did: dead, or never leaned on (their gains stay). The fit expects
   * every sensor to work (a dead one's share is missing from the total), so with a dead sensor its gains are unreliable
   */
  quietSensors: number[];
  /** how many samples were left out because a sensor was at its maximum (saturated: its load is unknown) */
  numberOfSaturatedSamples: number;
  /** how much the total load wandered while leaning, as a share of it (it should stay the same: the same weight) */
  totalVariation: number;
  /** ...with the gains as they were */
  totalVariationBefore: number;
  /** how well the center follows the tilt, 0 to 1 */
  tiltFit: number;
  /** ...with the gains as they were */
  tiltFitBefore: number;
  /** how many samples had enough load to count */
  numberOfSamples: number;
}
/** the share of samples a sensor should carry the load in, for its gain to be trusted */
declare const minimumCoverage = 0.05;
/**
 * Fits each pressure sensor's gain from a recording of the wearer standing and leaning around (heel to toe, edge to
 * edge, slowly, covering the whole foot): their weight stays the same, so the total should too, and the center of
 * pressure should follow the foot's tilt. Relative: it evens out the sensors' sensitivities, it doesn't give newtons.
 *
 * It expects working sensors: check `quietSensors` (and the device's sensor statuses) before using the gains. Samples
 * with a saturated sensor are left out.
 *
 * `x` holds each sensor's load × area (`areas` default to 1). Alternates between fitting how tilt maps to the center
 * (affine, per axis) and the gains that keep the total steady and the center on that map.
 */
interface PressureGainFitOptions {
  /** each sensor's area (any unit: only their ratios count). Default, or with any 0 (unknown): all the same */
  areas?: number[];
  /** the gains the loads were recorded with (default 1s): the fit's gains are these, corrected */
  gains?: number[];
}
export declare function fitPressureGains(samples: PressureGainSample[], positions: Vector2[], options?: PressureGainFitOptions): PressureGainFit;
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
export declare const DeviceEventTypes: readonly ["change", "connectionMessage", "notConnected", "connecting", "connected", "disconnecting", "incompatible", "connectionStatus", "isConnected", "batteryLevel", "isCharging", "mtu", "id", "name", "type", "isAuthenticated", "availableTypes", "manufacturerName", "modelNumber", "hardwareRevision", "firmwareRevision", "softwareRevision", "pnpId", "serialNumber", "deviceInformation", "sensorConfiguration", "availableSensorTypes", "sensorData", "pressure", "pressureRaw", "pressureTotal", "pressureCenter", "pressureContactArea", "pressureContact", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "orientation", "earthOrientation", "worldLinearAcceleration", "worldGyroscope", "worldMagnetometer", "earthLinearAcceleration", "earthGyroscope", "earthMagnetometer", "levelLinearAcceleration", "levelGyroscope", "levelMagnetometer", "activity", "stepCounter", "stepDetector", "posture", "tapDetector", "barometer", "temperature", "light", "camera", "microphone", "buttons", "touches", "toggles", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgIsWearing", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion", "pressureAutoRangeEnabled", "pressureAutoRangeDisabled", "pressureAutoRange", "pressureDown", "pressureUp", "numberOfButtons", "button", "buttonDown", "buttonUp", "numberOfTouches", "touch", "touchDown", "touchUp", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "trackpadsInformation", "trackpadInformation", "trackpadBitmap", "trackpadTouch", "trackpadTouchMovement", "trackpadTouchPosition", "trackpadGesture", "trackpadTouchStrength", "trackpadTouchArea", "trackpadHeatmap", "trackpadTouchDown", "trackpadTouchUp", "trackpadTap", "trackpadSwipe", "trackpadSwipeLeft", "trackpadSwipeRight", "trackpadSwipeUp", "trackpadSwipeDown", "numberOfToggles", "toggle", "toggleOn", "toggleOff", "ppgWearing", "ppgNotWearing", "vibrationLocations", "fileTransferInformation", "fileTransferConfiguration", "fileTransferStatus", "fileBlockReceived", "fileBlockSent", "fileBytesTransferred", "fileTransferProgress", "fileTransferComplete", "fileReceived", "fileSent", "fileTransferCancelled", "tfliteInformation", "tfliteStatus", "tfliteModel", "tfliteConfiguration", "tfliteInference", "isWifiAvailable", "wifiConfiguration", "wifiStatus", "ipAddress", "isWifiConnected", "cameraStatus", "cameraConfiguration", "cameraInformation", "cameraImageProgress", "cameraImage", "cameraImageIncomplete", "isRecordingCamera", "startRecordingCamera", "stopRecordingCamera", "cameraRecording", "autoPicture", "microphoneStatus", "microphoneConfiguration", "microphoneData", "microphoneInformation", "isRecordingMicrophone", "startRecordingMicrophone", "stopRecordingMicrophone", "microphoneRecording", "isDisplayAvailable", "displayStatus", "displayInformation", "displayConfiguration", "displayContextCommands", "displayReady", "displaySpriteSheetName", "displayContextState", "displayColor", "displaySpriteSheetUploadStart", "displaySpriteSheetUploadProgress", "displaySpriteSheetUploadComplete", "displayDraw", "motionAccuracy", "leds", "led", "pressureInformation", "pressureConfiguration", "pressureCalibration", "smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion", "ota", "firmwareImages", "otaInfo", "firmwareUploadProgress", "firmwareStatus", "firmwareUploadComplete"];
type DeviceEventType = (typeof DeviceEventTypes)[number];
/**
 * the device's values that have an event of the same name (eg "name" for `device.name`): each also dispatches a
 * "change" event with its key, so one listener can follow them all
 */
export declare const DeviceChangeKeys: readonly ["connectionStatus", "isConnected", "batteryLevel", "isCharging", "mtu", "id", "name", "type", "isAuthenticated", "availableTypes", "deviceInformation", "sensorConfiguration", "availableSensorTypes", "numberOfButtons", "numberOfTouches", "numberOfToggles", "trackpadsInformation", "vibrationLocations", "fileTransferInformation", "fileTransferConfiguration", "fileTransferStatus", "tfliteInformation", "tfliteStatus", "tfliteModel", "tfliteConfiguration", "isWifiAvailable", "wifiConfiguration", "wifiStatus", "ipAddress", "isWifiConnected", "cameraStatus", "cameraConfiguration", "cameraInformation", "isRecordingCamera", "autoPicture", "microphoneStatus", "microphoneConfiguration", "microphoneInformation", "isRecordingMicrophone", "isDisplayAvailable", "displayStatus", "displayInformation", "displayConfiguration", "displayContextState", "leds", "pressureInformation", "pressureConfiguration", "pressureCalibration", "motionAccuracy", "firmwareImages", "otaInfo", "firmwareStatus"];
type DeviceChangeKey = (typeof DeviceChangeKeys)[number];
interface DeviceEventMessages extends DeviceConnectionStatusEventMessages, DeviceInformationEventMessages, InformationEventMessages, SensorDataEventMessages, SensorConfigurationEventMessages, TfliteEventMessages, FileTransferEventMessages, WifiEventMessages, CameraEventMessages, MicrophoneEventMessages, DisplayEventMessages, SensorMetaDataEventMessages, LedEventMessages, PressureEventMessages, FirmwareEventMessages {
  batteryLevel: {
    batteryLevel?: number;
  };
  /** one of the device's values changed (see DeviceChangeKeys): read it as `device[key]` */
  change: {
    key: DeviceChangeKey;
  };
  connectionMessage: {
    messageType: ConnectionMessageType;
    dataView: DataView<ArrayBuffer>;
  };
}
type DeviceEventDispatcherTypes = EventDispatcherTypes<Device, DeviceEventType, DeviceEventMessages>;
type DeviceEvent = DeviceEventDispatcherTypes["Event"];
type DeviceEventMap = DeviceEventDispatcherTypes["EventMap"];
type DeviceEventListenerMap = DeviceEventDispatcherTypes["EventListenerMap"];
type BoundDeviceEventListeners = DeviceEventDispatcherTypes["BoundEventListeners"];
declare class Device extends Listenable<Device, DeviceEventType, DeviceEventMessages> {
  #private;
  private static OnDevice;
  private static OnDeviceConnectionStatusUpdated;
  get bluetoothId(): string | undefined;
  get isAvailable(): boolean | undefined;
  constructor();
  removeAllEventListeners(): void;
  /** the connection in use (the last one used, when it's not connected) */
  get connectionManager(): ConnectionManager | undefined;
  /** (the SDK's scanners and clients set it) makes this connection the one used - undefined: removes them all */
  set connectionManager(newConnectionManager: ConnectionManager | undefined);
  /**
   * whether the device takes commands and settings - a device that requires authentication (REQUIRE_AUTH in its firmware)
   * ignores them until it's authenticated, so the SDK throws instead of sending them (they'd never be answered)
   */
  get isAuthenticated(): boolean;
  private sendTxMessages;
  /**
   * Connects (resolves once it's connected, with whether it did). The type is how: without one, it connects the way it
   * last did, or over Bluetooth. `ipAddress` (WebSocket, UDP) defaults to the device's own on its Wi-Fi network
   * (device.ipAddress).
   *
   * Already connected another way, it switches: the device has one connection at a time, so the current one ends
   * first - and if the new one doesn't connect, it goes back to it (and resolves false)
   */
  connect(options?: ConnectOptions): Promise<boolean>;
  get isConnected(): boolean;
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
  static get ReconnectOnDisconnection(): boolean;
  static set ReconnectOnDisconnection(newReconnectOnDisconnection: boolean);
  get reconnectOnDisconnection(): boolean;
  set reconnectOnDisconnection(newReconnectOnDisconnection: boolean);
  get connectionType(): ConnectionType;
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
  /** 0-100, or undefined until the device sends it */
  get batteryLevel(): number | undefined;
  private _informationManager;
  get id(): string;
  /** true only while it's charging (false if the device can't tell: see chargingStatus) */
  get isCharging(): boolean;
  /**
   * "charging", "notCharging", "notSupported" (the device can't tell, eg no charger chip it can ask) or "unknown" (it
   * doesn't know yet). Updated with the "isCharging" event
   */
  get chargingStatus(): "notCharging" | "charging" | "notSupported" | "unknown";
  /** undefined until the device (or its advertisement) says it */
  get name(): string | undefined;
  setName(newName: string): Promise<void>;
  get type(): "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "generic" | "leftRing" | "rightRing" | "leftWristband" | "rightWristband";
  /** the types the device can be set to (its firmware decides), the default first, eg ["generic", "leftInsole", ...] */
  get availableTypes(): ("leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "generic" | "leftRing" | "rightRing" | "leftWristband" | "rightWristband")[];
  /** whether the device's type can be changed (it has more than one available type) */
  get canSetType(): boolean;
  /**
   * Sets the device's type (it keeps it)
   * @throws {Error} if "newType" isn't one of availableTypes
   */
  setType(newType: DeviceType): Promise<void>;
  get isInsole(): boolean;
  get isGlove(): boolean;
  get isRing(): boolean;
  get isWristband(): boolean;
  get isGlasses(): boolean;
  get isGeneric(): boolean;
  get side(): "left" | "right";
  get mtu(): number;
  get sensorTypes(): SensorType[];
  get continuousSensorTypes(): ("pressure" | "pressureRaw" | "pressureTotal" | "pressureCenter" | "pressureContactArea" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "orientation" | "earthOrientation" | "worldLinearAcceleration" | "worldGyroscope" | "worldMagnetometer" | "earthLinearAcceleration" | "earthGyroscope" | "earthMagnetometer" | "levelLinearAcceleration" | "levelGyroscope" | "levelMagnetometer" | "barometer" | "temperature" | "light" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion")[];
  get sensorScalars(): Map<"pressure" | "pressureRaw" | "pressureTotal" | "pressureCenter" | "pressureContactArea" | "pressureContact" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "orientation" | "earthOrientation" | "worldLinearAcceleration" | "worldGyroscope" | "worldMagnetometer" | "earthLinearAcceleration" | "earthGyroscope" | "earthMagnetometer" | "levelLinearAcceleration" | "levelGyroscope" | "levelMagnetometer" | "activity" | "stepCounter" | "stepDetector" | "posture" | "tapDetector" | "barometer" | "temperature" | "light" | "camera" | "microphone" | "buttons" | "touches" | "toggles" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion", number>;
  get sensorCounts(): Map<"pressure" | "pressureRaw" | "pressureTotal" | "pressureCenter" | "pressureContactArea" | "pressureContact" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "orientation" | "earthOrientation" | "worldLinearAcceleration" | "worldGyroscope" | "worldMagnetometer" | "earthLinearAcceleration" | "earthGyroscope" | "earthMagnetometer" | "levelLinearAcceleration" | "levelGyroscope" | "levelMagnetometer" | "activity" | "stepCounter" | "stepDetector" | "posture" | "tapDetector" | "barometer" | "temperature" | "light" | "camera" | "microphone" | "buttons" | "touches" | "toggles" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion", number>;
  /**
   * the size in mm of each instance of each sensor type that has them, by index: e.g. `get("pressure")[0]` for all the
   * pressure sensors (their positions are relative to it), or `get("trackpadTouches")[trackpadIndex]` for a trackpad.
   * Missing (undefined) for one the device doesn't send a size for
   */
  get sensorSizes(): Map<"pressure" | "pressureRaw" | "pressureTotal" | "pressureCenter" | "pressureContactArea" | "pressureContact" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "orientation" | "earthOrientation" | "worldLinearAcceleration" | "worldGyroscope" | "worldMagnetometer" | "earthLinearAcceleration" | "earthGyroscope" | "earthMagnetometer" | "levelLinearAcceleration" | "levelGyroscope" | "levelMagnetometer" | "activity" | "stepCounter" | "stepDetector" | "posture" | "tapDetector" | "barometer" | "temperature" | "light" | "camera" | "microphone" | "buttons" | "touches" | "toggles" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion", (Size2 | undefined)[]>;
  /**
   * each sensor type's range, in its units (after its scalar: eg g for acceleration, degrees per second for the
   * gyroscope, -1 to 1 for a quaternion, 0 to 1 for pressure), for those the device knows: `get("gyroscope")` →
   * `{ min: -2000, max: 2000 }`
   */
  get sensorRanges(): Map<"pressure" | "pressureRaw" | "pressureTotal" | "pressureCenter" | "pressureContactArea" | "pressureContact" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "orientation" | "earthOrientation" | "worldLinearAcceleration" | "worldGyroscope" | "worldMagnetometer" | "earthLinearAcceleration" | "earthGyroscope" | "earthMagnetometer" | "levelLinearAcceleration" | "levelGyroscope" | "levelMagnetometer" | "activity" | "stepCounter" | "stepDetector" | "posture" | "tapDetector" | "barometer" | "temperature" | "light" | "camera" | "microphone" | "buttons" | "touches" | "toggles" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion", SensorRange>;
  /**
   * the units the device says its sensor types are in, for those whose unit depends on the hardware (see SensorTypeUnits):
   * eg `get("pressure")` → "newton" for calibrated load cells. Most code doesn't need it: use getSensorUnit, or the
   * `unit` of each sensor data event
   */
  get sensorUnits(): Map<"pressure" | "pressureTotal", "relative" | "newton" | undefined>;
  /**
   * a sensor type's unit: the device's, or its default (the first in SensorTypeUnits: "relative" for "pressure" and
   * "pressureTotal") - undefined for a sensor type with one fixed unit (eg temperature, in celsius: see its event's types)
   */
  getSensorUnit<T extends SensorType>(sensorType: T): SensorTypeUnit<T> | undefined;
  /**
   * how far each part of the IMU can be trusted, for the parts it reports that a sensor type being sent is built from:
   * `{ gyroscope: "high", orientation: "medium", heading: "low", headingError: 12.5 }`. Each is "unreliable" (starting
   * up, or disturbed: don't use it), "low" (usable, may drift), "medium" (mostly settled) or "high" (calibrated);
   * `headingError` is how far the heading may be off, in degrees, when the device knows. The device sends it again
   * whenever it changes (the "motionAccuracy" event); it empties when the device disconnects
   */
  get motionAccuracy(): MotionAccuracy;
  /** asks the device for its motion accuracy (it also sends it on its own when it changes) */
  getMotionAccuracy(sendImmediately?: boolean): Promise<MotionAccuracy>;
  /**
   * how far a sensor type's values can be trusted: the lowest accuracy of the parts it's built from (eg
   * "worldLinearAcceleration": orientation, gyroscope, accelerometer) that the device reports - undefined if it
   * reports none of them
   */
  getSensorAccuracy(sensorType: SensorType): "unreliable" | "low" | "medium" | "high" | undefined;
  get sensorConfiguration(): SensorConfiguration;
  get setSensorConfiguration(): (newSensorConfiguration: SensorConfiguration, clearRest?: boolean, sendImmediately?: boolean) => Promise<void>;
  get toggleSensor(): (sensorType: SensorType, sensorRate: number, clearRest?: boolean, sendImmediately?: boolean) => Promise<void>;
  get availableSensorTypes(): ("pressure" | "pressureRaw" | "pressureTotal" | "pressureCenter" | "pressureContactArea" | "pressureContact" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "orientation" | "earthOrientation" | "worldLinearAcceleration" | "worldGyroscope" | "worldMagnetometer" | "earthLinearAcceleration" | "earthGyroscope" | "earthMagnetometer" | "levelLinearAcceleration" | "levelGyroscope" | "levelMagnetometer" | "activity" | "stepCounter" | "stepDetector" | "posture" | "tapDetector" | "barometer" | "temperature" | "light" | "camera" | "microphone" | "buttons" | "touches" | "toggles" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion")[];
  hasSensorType(sensorType: SensorType): boolean;
  hasSensorTypes(sensorTypes: SensorType[]): boolean;
  get getLatestMessage(): <K extends "type" | "connecting" | "connected" | "disconnecting" | "smp" | "ota" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "change" | "connectionMessage" | "notConnected" | "incompatible" | "connectionStatus" | "isConnected" | "batteryLevel" | "isCharging" | "mtu" | "id" | "name" | "isAuthenticated" | "availableTypes" | "manufacturerName" | "modelNumber" | "hardwareRevision" | "firmwareRevision" | "softwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "sensorConfiguration" | "availableSensorTypes" | "sensorData" | "pressure" | "pressureRaw" | "pressureTotal" | "pressureCenter" | "pressureContactArea" | "pressureContact" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "orientation" | "earthOrientation" | "worldLinearAcceleration" | "worldGyroscope" | "worldMagnetometer" | "earthLinearAcceleration" | "earthGyroscope" | "earthMagnetometer" | "levelLinearAcceleration" | "levelGyroscope" | "levelMagnetometer" | "activity" | "stepCounter" | "stepDetector" | "posture" | "tapDetector" | "barometer" | "temperature" | "light" | "camera" | "microphone" | "buttons" | "touches" | "toggles" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureDown" | "pressureUp" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "trackpadsInformation" | "trackpadInformation" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "numberOfToggles" | "toggle" | "toggleOn" | "toggleOff" | "ppgWearing" | "ppgNotWearing" | "vibrationLocations" | "fileTransferInformation" | "fileTransferConfiguration" | "fileTransferStatus" | "fileBlockReceived" | "fileBlockSent" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "fileTransferCancelled" | "tfliteInformation" | "tfliteStatus" | "tfliteModel" | "tfliteConfiguration" | "tfliteInference" | "isWifiAvailable" | "wifiConfiguration" | "wifiStatus" | "ipAddress" | "isWifiConnected" | "cameraStatus" | "cameraConfiguration" | "cameraInformation" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture" | "microphoneStatus" | "microphoneConfiguration" | "microphoneData" | "microphoneInformation" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording" | "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayConfiguration" | "displayContextCommands" | "displayReady" | "displaySpriteSheetName" | "displayContextState" | "displayColor" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "motionAccuracy" | "leds" | "led" | "pressureInformation" | "pressureConfiguration" | "pressureCalibration" | "firmwareImages" | "otaInfo" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete">(type: K) => DeviceEventMessages[K] | undefined;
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
  /**
   * forgets the recent peaks and range that the normalized pressure values are relative to (this app's only: the
   * device's baselines stay - see resetPressureCalibration)
   */
  get resetPressureRange(): () => void;
  /**
   * the device's calibration of its pressure sensors: whether it's calibrated, each sensor's baseline and status
   * (undefined without pressure sensors). It's the device's, so every app and client shares it
   */
  get pressureCalibration(): PressureCalibration | undefined;
  /** asks the device for its calibration, eg for the latest baselines (they're only sent when asked) */
  getPressureCalibration(sendImmediately?: boolean): Promise<PressureCalibration>;
  /**
   * Takes the pressure sensors' current readings as their baselines: do it with nothing on them (the foot lifted, the
   * glove off). Resolves once the device is done (about half a second)
   */
  zeroPressure(sendImmediately?: boolean): Promise<PressureCalibration>;
  /** forgets the pressure sensors' baselines and statuses: the device learns them again (on an insole, in a few steps) */
  resetPressureCalibration(sendImmediately?: boolean): Promise<PressureCalibration>;
  /** what the device's board can read: its number of inputs, and the most sensors a layout can have */
  get pressureInformation(): PressureInformation | undefined;
  /**
   * the device's pressure layout: each sensor's input on the board, its position, the size of the area the positions
   * are in, and whether it's the firmware's default (undefined without pressure sensors)
   */
  get pressureConfiguration(): PressureConfiguration | undefined;
  /** whether the device's pressure layout can be set (see setPressureConfiguration) */
  get canSetPressureConfiguration(): boolean;
  /**
   * Sets the device's pressure layout, for a device that takes different pressure-sensitive materials (an insole, a
   * glove...): which input each sensor is, their positions, and the size they're in. The device keeps it, and sends
   * its new sensor counts and positions (so pressure data, the center of pressure and models follow)
   */
  setPressureConfiguration(pressureConfigurationUpdate: PressureConfigurationUpdate, sendImmediately?: boolean): Promise<PressureConfiguration>;
  /** goes back to the firmware's default pressure layout */
  resetPressureConfiguration(sendImmediately?: boolean): Promise<PressureConfiguration>;
  /**
   * Works out each pressure sensor's gain, so their different sensitivities even out: record while the wearer stands
   * and slowly leans around (heel to toe, edge to edge, covering the whole foot). Their weight stays the same, so the
   * total should too, and the center should follow the foot's tilt (from "gravity", or "orientation").
   *
   * It turns on "pressure" and the tilt's sensor for the recording, then puts the sensor configuration back. It doesn't
   * change the gains: check the fit (coverage, quietSensors), then set them with setPressureConfiguration({ gains }).
   * Needs a layout with positions, and every sensor working
   */
  calibratePressureGains(options?: {
    /** how long to record (default 20 s) */
    durationMs?: number;
    /** stops the recording early (the fit uses what was recorded) */
    signal?: AbortSignal;
    /** how often to sample (default 20 ms) */
    sensorRate?: number;
  }): Promise<PressureGainFit>;
  get hasButtons(): boolean;
  get numberOfButtons(): number;
  get hasTouches(): boolean;
  get numberOfTouches(): number;
  get hasToggles(): boolean;
  get numberOfToggles(): number;
  get numberOfGreenPPGSensors(): number;
  get numberOfRedPPGSensors(): number;
  get numberOfIrPPGSensors(): number;
  get vibrationLocations(): ("left" | "right" | "front" | "rear")[];
  get hasVibration(): boolean;
  /**
   * Vibrates in a pattern: how strong, for how long. Replaces whatever its locations were playing
   * @example
   * device.vibrate(200); // 200 ms
   * device.vibrate([200, 100, 200]); // on, off, on
   * device.vibrate([{ intensity: 0.5, duration: 300 }, { pause: 100 }, { duration: 100 }], { times: 3 });
   * device.vibrate([{ intensity: 1, duration: 500, ramp: true }, { intensity: 0, duration: 500, ramp: true }]); // fade in, out
   * @throws {Error} if the pattern or options aren't valid, or the device has no vibration
   */
  vibrate(pattern: VibrationPattern, options?: VibrationOptions): Promise<void>;
  /**
   * Plays built-in effects (VibrationEffects), with pauses. Replaces whatever its locations were playing
   * @example
   * device.playVibrationEffects(["doubleClick100"]);
   * device.playVibrationEffects(["strongClick100", { pause: 200 }, { effect: "softBump60", times: 2 }], { times: 2 });
   * @throws {Error} if an effect or option isn't valid, or the device has no vibration
   */
  playVibrationEffects(effects: readonly VibrationEffectStep[], options?: VibrationOptions): Promise<void>;
  /**
   * Stops vibrating (everywhere, or at { locations })
   * @throws {Error} if the device has no vibration, or a location isn't one of its vibrationLocations
   */
  stopVibration(options?: StopVibrationOptions): Promise<void>;
  get fileTypes(): ("cameraImage" | "tflite" | "spriteSheet")[];
  /** the file types, their compressions and the maximum file length, together (updated with the event of the same name) */
  get fileTransferInformation(): FileTransferInformation;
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
  get tfliteSensorTypes(): ("pressure" | "pressureRaw" | "pressureTotal" | "pressureCenter" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "levelLinearAcceleration" | "levelGyroscope" | "camera" | "microphone")[];
  /** the device's sensor types that models can use */
  get allowedTfliteSensorTypes(): ("pressure" | "pressureRaw" | "pressureTotal" | "pressureCenter" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "levelLinearAcceleration" | "levelGyroscope" | "camera" | "microphone")[];
  /**
   * Uploads a model that has "bw_tflite" metadata (or pass { metadata } to embed it), and resolves once the device
   * has loaded it. Throws a TfliteModelError if the device couldn't run it.
   */
  uploadTfliteModel(file: FileLike, options?: TfliteUploadOptions): Promise<"ready">;
  /** checks a model against what this device supports, without uploading it */
  validateTfliteModel(model: ArrayBuffer | ArrayBufferView, metadata?: TfliteModelMetadata, options?: Omit<TfliteModelValidationOptions, "information">): {
    status: TfliteStatus;
    issues: TfliteModelIssue[];
    summary: TfliteModelSummary;
  };
  get tfliteConfiguration(): Readonly<TfliteConfiguration>;
  setTfliteConfiguration(newConfiguration: Partial<TfliteConfiguration>, sendImmediately?: boolean): Promise<Readonly<TfliteConfiguration>>;
  get tfliteInferencingEnabled(): boolean;
  setTfliteInferencingEnabled(enabled: boolean, sendImmediately?: boolean): Promise<void>;
  enableTfliteInferencing(): Promise<void>;
  disableTfliteInferencing(): Promise<void>;
  toggleTfliteInferencing(): Promise<void>;
  get tfliteThreshold(): number;
  setTfliteThreshold(threshold: number, sendImmediately?: boolean): Promise<void>;
  get tfliteInferenceInterval(): number;
  setTfliteInferenceInterval(inferenceInterval: number, sendImmediately?: boolean): Promise<void>;
  get tfliteCaptureDelay(): number;
  setTfliteCaptureDelay(captureDelay: number, sendImmediately?: boolean): Promise<void>;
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
  connectToBootloader(): Promise<void>;
  get isWaitingForBootloader(): boolean;
  abortFirmwareUpload(): void;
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
  setWifiConfiguration(newWifiConfiguration: WifiConfigurationUpdate, sendImmediately?: boolean): Promise<WifiConfiguration>;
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
  setWifiMode(newWifiMode: WifiMode, sendImmediately?: boolean): Promise<void>;
  get ipAddress(): string | undefined;
  get wifiConnectionEnabled(): boolean;
  enableWifiConnection(): Promise<void>;
  setWifiConnectionEnabled(newWifiConnectionEnabled: boolean, sendImmediately?: boolean): Promise<void>;
  disableWifiConnection(): Promise<void>;
  toggleWifiConnection(): Promise<void>;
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
  getClosestCameraConfigurationValue(type: CameraConfigurationNumberType, value: number): number;
  /**
   * cameraConfiguration with each number setting from 0 to 1 across this device's range (-1 to 1 for brightness,
   * contrast, saturation, sharpness and autoExposureLevel) - width stays in pixels
   */
  get normalizedCameraConfiguration(): CameraConfiguration;
  /** setCameraConfiguration with normalized values (see normalizedCameraConfiguration) */
  setNormalizedCameraConfiguration(newNormalizedCameraConfiguration: CameraConfiguration, sendImmediately?: boolean): Promise<CameraConfiguration>;
  /** the names each list setting (whiteBalancePreset, metering, imageFormat) takes on this device */
  get cameraConfigurationOptions(): CameraConfigurationOptionsOnDevice;
  /** what the camera can do: aspectRatio and ranges */
  get cameraInformation(): CameraInformation;
  /** the image height for cameraConfiguration.width (if the device says its aspect ratio) */
  get cameraHeight(): number | undefined;
  setCameraConfiguration(newCameraConfiguration: CameraConfiguration, sendImmediately?: boolean): Promise<CameraConfiguration>;
  get isRecordingCamera(): boolean;
  startRecordingCamera(audioStream?: MediaStream): void;
  stopRecordingCamera(): Promise<void>;
  toggleCameraRecording(audioStream?: MediaStream): void;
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
  setMicrophoneConfiguration(newMicrophoneConfiguration: MicrophoneConfiguration): Promise<MicrophoneConfiguration>;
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
  get displayStatus(): "asleep" | "awake" | undefined;
  get displayBrightness(): number | undefined;
  get setDisplayBrightness(): (newDisplayBrightness: number, sendImmediately?: boolean) => Promise<void>;
  /** the display's settings (brightness, on displays whose brightness can be set) */
  get displayRefreshMode(): "full" | "partial" | "fast" | undefined;
  get setDisplayRefreshMode(): (newRefreshMode: DisplayRefreshMode, sendImmediately?: boolean) => Promise<void>;
  get displayConfiguration(): DisplayConfiguration | undefined;
  get setDisplayConfiguration(): (newDisplayConfiguration: DisplayConfiguration, sendImmediately?: boolean) => Promise<DisplayConfiguration>;
  get pendingDisplaySpriteSheetName(): string | undefined;
  parseDisplaySpriteSheet(dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean): DisplaySpriteSheet;
  get displayInformation(): DisplayInformation | undefined;
  get numberOfDisplayColors(): number | undefined;
  get wakeDisplay(): () => Promise<void>;
  get sleepDisplay(): () => Promise<void>;
  get toggleDisplay(): () => Promise<void>;
  get isDisplayAwake(): boolean | undefined;
  get showDisplay(): (sendImmediately?: boolean, waitUntilReady?: boolean) => Promise<void>;
  get clearDisplay(): (sendImmediately?: boolean, waitUntilReady?: boolean) => Promise<void>;
  get isWaitingToDrawDisplay(): boolean | undefined;
  get isDrawingDisplay(): boolean | undefined;
  get drawDisplay(): () => Promise<void>;
  get setDrawDisplayCallback(): (drawCallback?: DisplayDrawCallback) => void;
  get drawDisplayCallback(): DisplayDrawCallback | undefined;
  get setDisplayColor(): (colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean) => Promise<void>;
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
  get quantizeDisplayImage(): (image: CanvasImageSource, options: QuantizeImageOptions) => Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  get resizeAndQuantizeDisplayImage(): (image: CanvasImageSource, options: QuantizeImageOptions) => Promise<{
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    pixels: Uint8ClampedArray<ArrayBuffer>;
  }>;
  get setDisplayContextState(): (newState: PartialDisplayContextState, sendImmediately?: boolean) => Promise<void>;
  get selectDisplayBitmapColor(): (bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean) => Promise<void>;
  get selectDisplayBitmapColors(): (bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapColor(): (bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapScaleDirection(): (direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapScaleX(): (bitmapScaleX: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapScaleY(): (bitmapScaleY: number, sendImmediately?: boolean) => Promise<void>;
  get setDisplayBitmapScale(): (bitmapScale: number, sendImmediately?: boolean) => Promise<void>;
  get resetDisplayBitmapScale(): (sendImmediately?: boolean) => Promise<void>;
  get selectDisplaySpriteColor(): (spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean) => Promise<void>;
  get selectDisplaySpriteColors(): (spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean) => Promise<void>;
  get setDisplaySpriteColor(): (spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean) => Promise<void>;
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
  serializeDisplaySpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean): ArrayBuffer;
  setDisplayAlignment(alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setDisplayVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  setDisplayHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  resetDisplayAlignment(sendImmediately?: boolean): Promise<void>;
  setDisplaySpritesDirection(spritesDirection: DisplayDirection, sendImmediately?: boolean): Promise<void>;
  setDisplaySpritesLineDirection(spritesLineDirection: DisplayDirection, sendImmediately?: boolean): Promise<void>;
  setDisplaySpritesSpacing(spritesSpacing: number, sendImmediately?: boolean): Promise<void>;
  setDisplaySpritesLineSpacing(spritesSpacing: number, sendImmediately?: boolean): Promise<void>;
  setDisplaySpritesAlignment(spritesAlignment: DisplayAlignment, sendImmediately?: boolean): Promise<void>;
  drawDisplayQuadraticBezierCurve(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawDisplayQuadraticBezierCurves(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawDisplayCubicBezierCurve(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawDisplayCubicBezierCurves(controlPoints: DisplayPoint[], sendImmediately?: boolean): Promise<void>;
  drawDisplayPath(curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  drawDisplayClosedPath(curves: DisplayBezierCurve[], sendImmediately?: boolean): Promise<void>;
  get leds(): Led[];
  get hasLeds(): boolean;
  setLed(ledConfiguration: LedConfiguration, sendImmediately?: boolean): Promise<void>;
  setLeds(ledConfigurations: LedConfiguration[], sendImmediately?: boolean): Promise<void>;
  clearLeds(sendImmediately?: boolean): Promise<void>;
  get hasTrackpad(): boolean;
  get trackpadsInformation(): TrackpadsInformation;
  get trackpadTouches(): TrackpadTouch[][];
}
interface BaseDeviceManagerDeviceEventMessage {
  device: Device;
}
type DeviceManagerDeviceEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<DeviceEventMessages, "device">, BaseDeviceManagerDeviceEventMessage>;
declare const wildcardDeviceEventType: "device*";
/**
 * one physical device, in DeviceManager.devices: its Device (once there is one) and/or its DiscoveredDevice (while a
 * scanner sees it)
 */
interface DeviceEntry {
  /** stays the same while the entry is in the list, even when the entry's device or discovered device changes (eg for keyed lists in a UI) */
  readonly key: string;
  /** the device's hardware id: the same over every connection type (known once it has connected) */
  readonly id?: string;
  /** the Device: the connected one, if there's more than one (eg one over Bluetooth and one through a server) */
  readonly device?: Device;
  /** every Device for this physical device */
  readonly devices: readonly Device[];
  /** its DiscoveredDevice, while a scanner sees it */
  readonly discoveredDevice?: DiscoveredDevice;
}
type WildcardDeviceEventMessage<BaseMessage> = { [K in DeviceEventType]: BaseMessage & (K extends keyof DeviceEventMessages ? IfAny<DeviceEventMessages[K], {}, DeviceEventMessages[K]> : {}) & {
  deviceEventType: K;
  device: Device;
}; }[DeviceEventType];
interface BaseDeviceManagerEventMessages {
  devices: {
    devices: DeviceEntry[];
  };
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
  canConnectViaBluetooth: {
    canConnectViaBluetooth: boolean;
  };
  [wildcardDeviceEventType]: WildcardDeviceEventMessage<BaseDeviceManagerDeviceEventMessage>;
}
declare const DeviceManagerEventTypes: readonly [...("deviceType" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceChange" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceMtu" | "deviceId" | "deviceName" | "deviceIsAuthenticated" | "deviceAvailableTypes" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceSensorConfiguration" | "deviceAvailableSensorTypes" | "deviceSensorData" | "devicePressure" | "devicePressureRaw" | "devicePressureTotal" | "devicePressureCenter" | "devicePressureContactArea" | "devicePressureContact" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceOrientation" | "deviceEarthOrientation" | "deviceWorldLinearAcceleration" | "deviceWorldGyroscope" | "deviceWorldMagnetometer" | "deviceEarthLinearAcceleration" | "deviceEarthGyroscope" | "deviceEarthMagnetometer" | "deviceLevelLinearAcceleration" | "deviceLevelGyroscope" | "deviceLevelMagnetometer" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "devicePosture" | "deviceTapDetector" | "deviceBarometer" | "deviceTemperature" | "deviceLight" | "deviceButtons" | "deviceTouches" | "deviceToggles" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureDown" | "devicePressureUp" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadsInformation" | "deviceTrackpadInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfToggles" | "deviceToggle" | "deviceToggleOn" | "deviceToggleOff" | "deviceFileTransferInformation" | "deviceFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceFileBlockReceived" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileTransferCancelled" | "deviceTfliteInformation" | "deviceTfliteStatus" | "deviceTfliteModel" | "deviceTfliteConfiguration" | "deviceTfliteInference" | "deviceIsWifiAvailable" | "deviceWifiConfiguration" | "deviceWifiStatus" | "deviceIpAddress" | "deviceIsWifiConnected" | "deviceCameraStatus" | "deviceCameraConfiguration" | "deviceCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceMicrophoneInformation" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceDisplayConfiguration" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceDisplaySpriteSheetName" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceMotionAccuracy" | "deviceLeds" | "deviceLed" | "devicePressureInformation" | "devicePressureConfiguration" | "devicePressureCalibration" | "deviceFirmwareImages" | "deviceOtaInfo" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus")[], "devices", "availableDevice", "unavailableDevice", "availableDevices", "connectedDevices", "canConnectViaBluetooth", "device*"];
type DeviceManagerEventType = (typeof DeviceManagerEventTypes)[number];
type DeviceManagerEventMessages = DeviceManagerDeviceEventMessages & BaseDeviceManagerEventMessages;
type DeviceManagerEventDisptcherTypes = EventDispatcherTypes<DeviceManager, DeviceManagerEventType, DeviceManagerEventMessages>;
type DeviceManagerEvent = DeviceManagerEventDisptcherTypes["Event"];
type DeviceManagerEventMap = DeviceManagerEventDisptcherTypes["EventMap"];
type DeviceManagerEventListenerMap = DeviceManagerEventDisptcherTypes["EventListenerMap"];
type BoundDeviceManagerEventListeners = DeviceManagerEventDisptcherTypes["BoundEventListeners"];
declare class DeviceManager extends Listenable<DeviceManager, DeviceManagerEventType, DeviceManagerEventMessages> {
  #private;
  static readonly shared: DeviceManager;
  constructor();
  /**
   * every device the SDK knows about, one entry per physical device: its Device and/or its DiscoveredDevice.
   *
   * A device is the same entry over every connection type once it has connected (they're matched by their hardware
   * id), and before that by its bluetoothId. Updated with the "devices" event. (a copy: changing it doesn't change the
   * SDK's list)
   */
  get devices(): DeviceEntry[];
  private _onDevice;
  get connectedDevices(): Device[];
  /**
   * A stream from each connected device - the ones connected now and the ones that connect later - with the device
   * each value came from. Each device's stream ends when it disconnects (and starts again if it reconnects).
   * @param streamOf the stream to follow for each device
   * @example
   * BW.DeviceManager.forEachDevice((device) => device.stream("batteryLevel", { immediate: true }))
   *   .subscribe(({ device, value }) => console.log(device.name, value.batteryLevel));
   */
  forEachDevice<T>(streamOf: (device: Device) => EventStream<T, any>): EventStream<{
    device: Device;
    value: T;
  }, DeviceManagerEventType>;
  /**
   * the addresses connectViaWifi tries by default: the hostnames of the devices with Wi-Fi this browser has connected
   * to (most recent first), then the access point address (192.168.4.1)
   */
  get wifiAddresses(): string[];
  /**
   * connects over Wi-Fi to the device at the first of `addresses` (IP addresses or ".local" hostnames) that answers,
   * trying them one at a time, and resolves to that device - or to undefined when none answers (each gets `timeout` ms).
   * A device on other firmware resolves too, with connectionStatus "incompatible" (only its firmware can be updated).
   *
   * With no addresses, it tries wifiAddresses: the devices with Wi-Fi this browser has connected to, then the access
   * point address.
   *
   * _Browsers can't search the network, so only these addresses are tried. From a page served over https, Chrome asks
   * for local network access first; other browsers only allow it from pages served over http, or from localhost_
   */
  connectViaWifi(addresses?: string | string[], { timeout }?: {
    timeout?: number;
  }): Promise<Device | undefined>;
  /**
   * Whether connectViaBluetooth can open the browser's device chooser: the browser has Web Bluetooth (not eg Firefox
   * or Safari), and a Bluetooth adapter (it becomes false when the browser says it has none, and follows it if that
   * changes - see the "canConnectViaBluetooth" event).
   *
   * Without it, devices are found by scanning (ScannerManager), eg in Node or a Capacitor app.
   *
   * It's also false in a page that isn't allowed to use Bluetooth: a cross-origin iframe without allow="bluetooth", or a
   * sandboxed one (its client can ask the page around it instead: see client.canConnectViaBluetooth). It starts as
   * whether the browser has Web Bluetooth, and is corrected once the browser says (right after loading): follow its
   * event rather than reading it once
   */
  get canConnectViaBluetooth(): boolean;
  /**
   * Opens the browser's Bluetooth device chooser, and connects to the device the user picks (call it from a user
   * gesture, eg an "Add Device" button's click). Resolves to that device once it's connected - or to undefined when
   * the user cancels the chooser, or it couldn't connect. A device on other firmware resolves too, with
   * connectionStatus "incompatible" (only its firmware can be updated).
   *
   * Picking a device the app already has resolves to that Device (reconnecting it if it isn't connected).
   *
   * The device reaches the rest of the app the same way as any other: DeviceManager's events (eg "deviceConnected")
   * and lists. `signal` cancels connecting. See canConnectViaBluetooth (throws without it: in Node, or a browser
   * without Web Bluetooth, devices are found by scanning - see ScannerManager)
   */
  connectViaBluetooth({ signal }?: {
    signal?: AbortSignal;
  }): Promise<Device | undefined>;
  /**
   * Connects a virtual device: a device made in code (a phone's sensors, a prototype, recorded data played back, a
   * test...), which the app - and servers, which pass it on to their clients - use like any other. The adapter says
   * what it is and gives its sensors' values (see VirtualDeviceAdapter). Resolves to the device once it's connected.
   *
   * To push values, change it while it's connected, or answer messages, pass a VirtualConnectionManager made from the
   * adapter, and keep it (see VirtualConnectionManager). Passing one again connects the same device again.
   *
   * ```js
   * const device = await DeviceManager.connectVirtualDevice({
   *   name: "Virtual Insole",
   *   type: "leftInsole",
   *   sensorTypes: ["pressure"],
   *   numberOfPressureSensors: 2,
   *   getSensorData: (sensorType) => [Math.random(), Math.random()],
   * });
   * ```
   */
  connectVirtualDevice(adapterOrConnection: VirtualDeviceAdapter | VirtualConnectionManager, { signal }?: {
    signal?: AbortSignal;
  }): Promise<Device>;
  get availableDevices(): Device[];
  getAvailableDeviceByBluetoothId(bluetoothId: string, connectionType?: ConnectionType): Device | undefined;
  private _checkDeviceAvailability;
}
declare const _default$1: DeviceManager;
interface BaseServerClient {
  readonly type: ServerType;
}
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
  /** the server messages to send back to the client */
  responseMessages: (ArrayBuffer | undefined)[];
}
declare abstract class BaseServer<ServerClient extends BaseServerClient> extends Listenable<BaseServer<ServerClient>, ServerEventType, BaseServerEventMessages<ServerClient>> {
  #private;
  get scanner(): BaseScanner;
  set scanner(newScanner: BaseScanner);
  static type: ServerType;
  abstract readonly type: ServerType;
  protected get baseConstructor(): typeof BaseServer;
  static get clientMtu(): number;
  get clientMtu(): number;
  constructor({ internal }?: {
    internal?: boolean;
  });
  clients: ServerClient[];
  static get ClearSensorConfigurationsWhenNoClients(): boolean;
  static set ClearSensorConfigurationsWhenNoClients(newValue: boolean);
  get clearSensorConfigurationsWhenNoClients(): boolean;
  set clearSensorConfigurationsWhenNoClients(newValue: boolean);
  protected _onClientConnected(client: ServerClient): void;
  protected _onClientNotConnected(client: ServerClient): void;
  /** sends bytes (transport frames) to the client, however this server reaches it: false if they weren't sent */
  protected _sendTransportToClient(client: ServerClient, arrayBuffer: ArrayBuffer): boolean;
  /**
   * a frame other than a server message (eg "ping"), returning any frame to send back. By default a ping gets a pong;
   * a server overrides this for its own frames (eg UDP's "setRemoteReceivePort")
   */
  protected _onTransportMessage(client: ServerClient, messageType: TransportMessageType, dataView: DataView<ArrayBuffer>): ArrayBuffer | undefined;
  /** a packet from the client: its frames are handled, and the replies sent back together */
  protected _receiveFromClient(client: ServerClient, dataView: DataView<ArrayBuffer>): void;
  protected _onSendToClient(client: ServerClient): void;
  /** sends server messages to the connected clients (all of them by default) */
  broadcast(arrayBuffer: ArrayBuffer, clients?: ServerClient[], excludeClients?: ServerClient[]): void;
  /** the default acceptsSharedDevices for new servers */
  static get DefaultAcceptsSharedDevices(): boolean;
  static set DefaultAcceptsSharedDevices(newValue: boolean);
  /**
   * Whether this server takes the devices its clients share (see client.shareDevices): they're then devices of this
   * page (in DeviceManager, like a client's), and shared with its other clients. Off by default
   */
  get acceptsSharedDevices(): boolean;
  set acceptsSharedDevices(newValue: boolean);
  /** whether clients see this device when it's connected (every device, but eg not another client's: see DeviceSharing.ts) */
  protected _shouldShareDevice(device: Device): boolean;
  protected parseClientMessage(client: ServerClient, dataView: DataView<ArrayBuffer>): BaseServerClientContext<BaseServerClient> | undefined;
}
declare class Timer {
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
  protected _sendTransportToClient(client: WebSocketServerClient, arrayBuffer: ArrayBuffer): boolean;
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
  protected _onTransportMessage(client: UDPServerClient, messageType: TransportMessageType, dataView: DataView<ArrayBuffer>): ArrayBuffer | undefined;
  protected _sendTransportToClient(client: UDPServerClient, arrayBuffer: ArrayBuffer): boolean;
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
declare const ServerManagerEventTypes: readonly [...("serverClientConnected" | "serverClientNotConnected")[], "server", "servers", "server*"];
type ServerManagerEventType = (typeof ServerManagerEventTypes)[number];
type ServerManagerEventMessages = ServerManagerServerEventMessages & BaseServerManagerEventMessages;
interface BaseServerClientGuardManagerArg {
  client: ServerClient;
  /**
   * the server message (eg { type: "startScan" }); undefined: the client at all (whether it may send or get anything) -
   * so check it with `message?.type`, and allow when there's none unless the client should get nothing
   */
  message?: ServerMessage;
  server: Server;
}
interface BaseServerClientDeviceGuardManagerArg {
  device: Device;
  client: ServerClient;
  /**
   * the device message (eg { type: "cameraCommand", data }, or { type: "cameraData", data }); undefined: the device at
   * all, for this client - so check it with `message?.type`
   */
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
interface BaseServerClientDeviceVibrationGuardManagerArg {
  device: Device;
  client: ServerClient;
  /** a vibration the client sent (with every step written out) */
  vibration: Vibration;
  server: Server;
}
interface BaseServerClientDeviceFileGuardManagerArg {
  device: Device;
  client: ServerClient;
  fileConfiguration: ExtendedFileConfiguration;
  server: Server;
}
declare class ServerManager extends Listenable<ServerManager, ServerManagerEventType, ServerManagerEventMessages> {
  #private;
  static readonly shared: ServerManager;
  constructor();
  get servers(): Server[];
  getServerByClient(client: ServerClient): Server | undefined;
  /** (each server adds itself when it's created) */
  private _onServer;
  /** sends server messages to every server's clients (each server wraps them for its own transport) */
  private broadcast;
  /** server messages from clients (eg "startScan", "connectToDevice", "connectViaBluetooth") */
  clientToServerGuardManager: GuardManager<[BaseServerClientGuardManagerArg]>;
  /** server messages to clients (eg "discoveredDevice") */
  serverToClientGuardManager: GuardManager<[BaseServerClientGuardManagerArg]>;
  /** device messages from clients to a device (eg "cameraCommand": taking pictures, "microphoneCommand", "setName") */
  clientToDeviceGuardManager: GuardManager<[BaseServerClientDeviceGuardManagerArg]>;
  /**
   * device messages from a device to clients (eg "cameraData": pictures, whichever client asked for them,
   * "microphoneData", "sensorData")
   */
  deviceToClientGuardManager: GuardManager<[BaseServerClientDeviceGuardManagerArg]>;
  /** each sensor type's data to clients (after deviceToClientGuardManager lets a client have "sensorData") */
  deviceSensorDataToClientGuardManager: GuardManager<[BaseServerClientDeviceSensorDataGuardManagerArg]>;
  /** each sensor's rate a client sets (the refused ones are left out; with none left, the client gets the current ones) */
  clientSensorConfigurationToDeviceGuardManager: GuardManager<[BaseServerClientDeviceSensorConfigurationGuardManagerArg]>;
  /** each display command a client draws with */
  clientDisplayContextCommandToDeviceGuardManager: GuardManager<[BaseServerClientDeviceDisplayContextCommandGuardManagerArg]>;
  /** each display command the device draws (eg from this page's app) that clients get, to show the same display */
  deviceDisplayContextCommandToClientGuardManager: GuardManager<[BaseServerClientDeviceDisplayContextCommandGuardManagerArg]>;
  /** each vibration a client sends */
  clientVibrationToDeviceGuardManager: GuardManager<[BaseServerClientDeviceVibrationGuardManagerArg]>;
  /** each of the device's files (eg sprite sheets) a client gets */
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
declare const ClientManagerEventTypes: readonly [...("clientConnected" | "clientNotConnected" | "clientConnecting" | "clientDisconnecting" | "clientChange" | "clientIncompatible" | "clientConnectionStatus" | "clientIsConnected" | "clientDiscoveredDevice" | "clientIsScanningAvailable" | "clientIsScanning" | "clientDiscoveredDeviceUpdate" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDevices" | "clientScanningAvailable" | "clientScanningNotAvailable" | "clientScanning" | "clientNotScanning" | "clientCanConnectViaBluetooth")[], "client", "clients", "client*"];
type ClientManagerEventType = (typeof ClientManagerEventTypes)[number];
type ClientManagerEventMessages = ClientManagerClientEventMessages & BaseClientManagerEventMessages;
declare class ClientManager extends Listenable<ClientManager, ClientManagerEventType, ClientManagerEventMessages> {
  #private;
  static readonly shared: ClientManager;
  constructor();
  get clients(): BaseClient[];
}
declare const _default: ClientManager;
type PubSubPeer = ServerClient | Client;
declare const PubSubManagerEventTypes: readonly ["peerConnected", "peerNotConnected", "subscribed", "unsubscribed", "peerSubscribed", "peerUnsubscribed", "published", "peerPublished"];
type PubSubManagerEventType = (typeof PubSubManagerEventTypes)[number];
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
declare class PubSubManager extends Listenable<PubSubManager, PubSubManagerEventType, PubSubManagerEventMessages> {
  #private;
  constructor();
  static readonly shared: PubSubManager;
  get peers(): PubSubPeer[];
  /**
   * Listen for a type from peers (other windows, iframes, the parent page, servers) and from this page's channels.
   * Never from the manager's own publish: like everyone here, the manager doesn't hear itself
   */
  subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions): void;
  /** removes a listener added with subscribe (a channel's are removed with its own unsubscribe or close) */
  unsubscribe(type: string, listener: PubSubListener): void;
  /**
   * Send a type to every peer that subscribed to it, and to this page's channels (a moment later, as messages from
   * peers arrive). Not to the manager's own listeners: nobody hears itself. Returns the peers it was sent to
   */
  publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions): PubSubPeer[];
  /** the channels that are open */
  get channels(): PubSubChannel[];
  /**
   * Optional: a module's own handle, so it can talk to the rest of this page too. Everyone hears everyone else and
   * nobody hears itself: its listeners get messages from peers, other channels and the manager's publish, and what it
   * publishes goes to peers, other channels and the manager's listeners, never back to itself. close() removes all of
   * its listeners. Each call gives a new channel
   */
  createChannel(): PubSubChannel;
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
declare const ScannerManagerEventTypes: readonly [...("scannerChange" | "scannerDiscoveredDevice" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerDiscoveredDeviceUpdate" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scannerScanning" | "scannerNotScanning")[], "scanner", "scanners", "discoveredDevices", "scanner*"];
type ScannerManagerEventType = (typeof ScannerManagerEventTypes)[number];
type ScannerManagerEventMessages = ScannerManagerScannerEventMessages & BaseScannerManagerEventMessages;
declare class ScannerManager extends Listenable<ScannerManager, ScannerManagerEventType, ScannerManagerEventMessages> {
  #private;
  static readonly shared: ScannerManager;
  constructor();
  /** the SDK's own scanners (eg Web Bluetooth's, Node's noble), then those of the clients of servers */
  get scanners(): ScannerLike[];
  get discoveredDevices(): {
    [bluetoothId: string]: DiscoveredDevice;
  };
  private _onScanner;
}
declare const _default$4: ScannerManager;
/**
 * A Bluetooth library (e.g. a Capacitor or React Native Bluetooth plugin, or noble in Node), as the SDK uses it: plain calls into the
 * library, with no SDK logic. BluetoothAdapterScanner and its connection manager do the rest (finding the device's
 * characteristics, connecting, messages, firmware updates), so an adapter only needs to change when the library does.
 *
 * Data is DataView in both directions, and UUIDs are strings (any case; full or 16-bit). Calls are made one at a time
 * (each waits for the last to finish), so the library doesn't need to queue them.
 *
 * See capacitorCommunityAdapter and capgoAdapter for adapters of 2 Capacitor plugins, and nobleAdapter (Node).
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
  /** why Bluetooth can't be used at all, if it can't (e.g. a package that isn't installed): startScan throws it */
  unavailableError?(): Error | undefined;
  /** resets the Bluetooth library (see BaseScanner.reset) */
  reset?(): void;
  /**
   * a connection to the device's bootloader, for a Nordic DFU firmware update (`type` "dfu" or "legacyDfu"), once the
   * app has rebooted into it. `scanner` is paused while the bootloader is scanned for. Leave it out if the library
   * can't: the device then only offers its other firmware updates
   */
  createDfuTransport?(type: DfuType, deviceId: string, scanner: {
    readonly isScanning: boolean;
    startScan(): unknown;
    stopScan(): unknown;
  }): DfuTransport | undefined;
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
/**
 * Scans for and connects to devices through a BluetoothAdapter: a Bluetooth library the SDK doesn't use directly (e.g.
 * a Capacitor plugin). Created with useBluetoothAdapter: there's one, like the other scanners
 */
declare class BluetoothAdapterScanner extends BaseScanner {
  #private;
  readonly connectionType = "bluetooth";
  get adapter(): BluetoothAdapter;
  /** @param start whether to start the adapter now (otherwise when it's first used: see Node's scanner) */
  constructor(adapter: BluetoothAdapter, { start }?: {
    start?: boolean | undefined;
  });
  get ready(): Promise<void>;
  get isScanningAvailable(): boolean;
  startScan(): boolean;
  stopScan(): boolean;
  get canReset(): boolean;
  reset(): void;
}
/**
 * Scans for and connects to devices with a Bluetooth library the SDK doesn't use directly, e.g. in a Capacitor app:
 *
 *     BW.useBluetoothAdapter(BW.capacitorCommunityAdapter(BleClient));
 *
 * Creates the scanner (BluetoothAdapterScanner) once, and returns it. It's one of ScannerManager's scanners, like the
 * others: scan with it, and connect to its discovered devices. Calling it again with another adapter throws.
 *
 * In Node, it's Node's Bluetooth scanner (with noble: see nobleAdapter) that gets the adapter, eg noble with other
 * bindings - before Bluetooth is first used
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
/** one side's latest "pressureTotal", and "pressureCenter" while it's down */
interface DevicePairSidePressure {
  total: number;
  /** the side's center (its `pressureCenter.normalizedPosition`): a fraction of its layout */
  normalizedCenter?: CenterOfPressure;
}
/**
 * Both insoles' pressure together, from each side's "pressureTotal" (and "pressureCenter" while it's down): enable
 * those sensor types on both
 */
interface DevicePairPressureData {
  sides: { [side in Side]: DevicePairSidePressure; };
  /** both sides' totals averaged (0 to 1) */
  total: number;
  /** total relative to the range it's been in (see autoRange) */
  autoRangedTotal: number;
  /**
   * fractions (0 to 1) - x: the right side's share of the total (0: all on the left foot, 1: all on the right). y: the
   * down sides' centers, weighted by their totals (so standing on one foot gives that foot's center)
   */
  normalizedCenter?: CenterOfPressure;
  /** normalizedCenter relative to the range it's been in (see autoRange) */
  autoRangedCenter?: CenterOfPressure;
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
/** a left and a right device's messages, matched up (each with the device it came from) */
type DevicePairSides<Message> = { [side in Side]: Message & BaseDevicePairDeviceEventMessage; };
interface BaseDevicePairEventMessages {
  isConnected: {
    isConnected: boolean;
  };
  [wildcardDeviceEventType]: WildcardDeviceEventMessage<BaseDevicePairDeviceEventMessage>;
}
declare const DevicePairEventTypes: readonly ["isConnected", "device*", "pressure", "sensorData", ...("deviceType" | "deviceConnecting" | "deviceConnected" | "deviceDisconnecting" | "deviceSmp" | "deviceOta" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceChange" | "deviceConnectionMessage" | "deviceNotConnected" | "deviceIncompatible" | "deviceConnectionStatus" | "deviceIsConnected" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceMtu" | "deviceId" | "deviceName" | "deviceIsAuthenticated" | "deviceAvailableTypes" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceSensorConfiguration" | "deviceAvailableSensorTypes" | "deviceSensorData" | "devicePressure" | "devicePressureRaw" | "devicePressureTotal" | "devicePressureCenter" | "devicePressureContactArea" | "devicePressureContact" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceOrientation" | "deviceEarthOrientation" | "deviceWorldLinearAcceleration" | "deviceWorldGyroscope" | "deviceWorldMagnetometer" | "deviceEarthLinearAcceleration" | "deviceEarthGyroscope" | "deviceEarthMagnetometer" | "deviceLevelLinearAcceleration" | "deviceLevelGyroscope" | "deviceLevelMagnetometer" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "devicePosture" | "deviceTapDetector" | "deviceBarometer" | "deviceTemperature" | "deviceLight" | "deviceButtons" | "deviceTouches" | "deviceToggles" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureDown" | "devicePressureUp" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceTrackpadsInformation" | "deviceTrackpadInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceNumberOfToggles" | "deviceToggle" | "deviceToggleOn" | "deviceToggleOff" | "deviceFileTransferInformation" | "deviceFileTransferConfiguration" | "deviceFileTransferStatus" | "deviceFileBlockReceived" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceFileTransferCancelled" | "deviceTfliteInformation" | "deviceTfliteStatus" | "deviceTfliteModel" | "deviceTfliteConfiguration" | "deviceTfliteInference" | "deviceIsWifiAvailable" | "deviceWifiConfiguration" | "deviceWifiStatus" | "deviceIpAddress" | "deviceIsWifiConnected" | "deviceCameraStatus" | "deviceCameraConfiguration" | "deviceCameraInformation" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceMicrophoneInformation" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceDisplayConfiguration" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceDisplaySpriteSheetName" | "deviceDisplayContextState" | "deviceDisplayColor" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceMotionAccuracy" | "deviceLeds" | "deviceLed" | "devicePressureInformation" | "devicePressureConfiguration" | "devicePressureCalibration" | "deviceFirmwareImages" | "deviceOtaInfo" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "leftType" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftSmp" | "leftOta" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftChange" | "leftConnectionMessage" | "leftNotConnected" | "leftIncompatible" | "leftConnectionStatus" | "leftIsConnected" | "leftBatteryLevel" | "leftIsCharging" | "leftMtu" | "leftId" | "leftName" | "leftIsAuthenticated" | "leftAvailableTypes" | "leftManufacturerName" | "leftModelNumber" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftSoftwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftSensorConfiguration" | "leftAvailableSensorTypes" | "leftSensorData" | "leftPressure" | "leftPressureRaw" | "leftPressureTotal" | "leftPressureCenter" | "leftPressureContactArea" | "leftPressureContact" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftOrientation" | "leftEarthOrientation" | "leftWorldLinearAcceleration" | "leftWorldGyroscope" | "leftWorldMagnetometer" | "leftEarthLinearAcceleration" | "leftEarthGyroscope" | "leftEarthMagnetometer" | "leftLevelLinearAcceleration" | "leftLevelGyroscope" | "leftLevelMagnetometer" | "leftActivity" | "leftStepCounter" | "leftStepDetector" | "leftPosture" | "leftTapDetector" | "leftBarometer" | "leftTemperature" | "leftLight" | "leftButtons" | "leftTouches" | "leftToggles" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftPressureDown" | "leftPressureUp" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftTrackpadsInformation" | "leftTrackpadInformation" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftNumberOfToggles" | "leftToggle" | "leftToggleOn" | "leftToggleOff" | "leftFileTransferInformation" | "leftFileTransferConfiguration" | "leftFileTransferStatus" | "leftFileBlockReceived" | "leftFileBytesTransferred" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftFileTransferCancelled" | "leftTfliteInformation" | "leftTfliteStatus" | "leftTfliteModel" | "leftTfliteConfiguration" | "leftTfliteInference" | "leftIsWifiAvailable" | "leftWifiConfiguration" | "leftWifiStatus" | "leftIpAddress" | "leftIsWifiConnected" | "leftCameraStatus" | "leftCameraConfiguration" | "leftCameraInformation" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftMicrophoneStatus" | "leftMicrophoneConfiguration" | "leftMicrophoneData" | "leftMicrophoneInformation" | "leftIsRecordingMicrophone" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftMicrophoneRecording" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftDisplayInformation" | "leftDisplayConfiguration" | "leftDisplayContextCommands" | "leftDisplayReady" | "leftDisplaySpriteSheetName" | "leftDisplayContextState" | "leftDisplayColor" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftMotionAccuracy" | "leftLeds" | "leftLed" | "leftPressureInformation" | "leftPressureConfiguration" | "leftPressureCalibration" | "leftFirmwareImages" | "leftOtaInfo" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "rightType" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightSmp" | "rightOta" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightChange" | "rightConnectionMessage" | "rightNotConnected" | "rightIncompatible" | "rightConnectionStatus" | "rightIsConnected" | "rightBatteryLevel" | "rightIsCharging" | "rightMtu" | "rightId" | "rightName" | "rightIsAuthenticated" | "rightAvailableTypes" | "rightManufacturerName" | "rightModelNumber" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightSoftwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightSensorConfiguration" | "rightAvailableSensorTypes" | "rightSensorData" | "rightPressure" | "rightPressureRaw" | "rightPressureTotal" | "rightPressureCenter" | "rightPressureContactArea" | "rightPressureContact" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightOrientation" | "rightEarthOrientation" | "rightWorldLinearAcceleration" | "rightWorldGyroscope" | "rightWorldMagnetometer" | "rightEarthLinearAcceleration" | "rightEarthGyroscope" | "rightEarthMagnetometer" | "rightLevelLinearAcceleration" | "rightLevelGyroscope" | "rightLevelMagnetometer" | "rightActivity" | "rightStepCounter" | "rightStepDetector" | "rightPosture" | "rightTapDetector" | "rightBarometer" | "rightTemperature" | "rightLight" | "rightButtons" | "rightTouches" | "rightToggles" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightPressureDown" | "rightPressureUp" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightTrackpadsInformation" | "rightTrackpadInformation" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightNumberOfToggles" | "rightToggle" | "rightToggleOn" | "rightToggleOff" | "rightFileTransferInformation" | "rightFileTransferConfiguration" | "rightFileTransferStatus" | "rightFileBlockReceived" | "rightFileBytesTransferred" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightFileTransferCancelled" | "rightTfliteInformation" | "rightTfliteStatus" | "rightTfliteModel" | "rightTfliteConfiguration" | "rightTfliteInference" | "rightIsWifiAvailable" | "rightWifiConfiguration" | "rightWifiStatus" | "rightIpAddress" | "rightIsWifiConnected" | "rightCameraStatus" | "rightCameraConfiguration" | "rightCameraInformation" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightMicrophoneStatus" | "rightMicrophoneConfiguration" | "rightMicrophoneData" | "rightMicrophoneInformation" | "rightIsRecordingMicrophone" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightMicrophoneRecording" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightDisplayInformation" | "rightDisplayConfiguration" | "rightDisplayContextCommands" | "rightDisplayReady" | "rightDisplaySpriteSheetName" | "rightDisplayContextState" | "rightDisplayColor" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightMotionAccuracy" | "rightLeds" | "rightLed" | "rightPressureInformation" | "rightPressureConfiguration" | "rightPressureCalibration" | "rightFirmwareImages" | "rightOtaInfo" | "rightFirmwareUploadProgress" | "rightFirmwareStatus")[]];
type DevicePairEventType = (typeof DevicePairEventTypes)[number];
type DevicePairEventMessages = BaseDevicePairEventMessages & DevicePairSensorDataEventMessages & DevicePairDeviceEventMessages;
type DevicePairEventDispatcherTypes = EventDispatcherTypes<DevicePair, DevicePairEventType, DevicePairEventMessages>;
type DevicePairEvent = DevicePairEventDispatcherTypes["Event"];
type DevicePairEventMap = DevicePairEventDispatcherTypes["EventMap"];
type DevicePairEventListenerMap = DevicePairEventDispatcherTypes["EventListenerMap"];
type BoundDevicePairEventListeners = DevicePairEventDispatcherTypes["BoundEventListeners"];
export declare const DevicePairTypes: readonly ["insoles", "gloves", "rings", "wristbands"];
type DevicePairType = (typeof DevicePairTypes)[number];
declare class DevicePair extends Listenable<DevicePair, DevicePairEventType, DevicePairEventMessages> {
  #private;
  constructor(type: DevicePairType);
  get sides(): readonly ["left", "right"];
  get type(): "insoles" | "gloves" | "rings" | "wristbands";
  get left(): Device | undefined;
  get right(): Device | undefined;
  get isConnected(): boolean;
  get isPartiallyConnected(): boolean;
  get isHalfConnected(): boolean;
  assignDevice(device: Device): Device | undefined;
  setSensorConfiguration(sensorConfiguration: SensorConfiguration): Promise<void>;
  /**
   * A stream of the left and right devices' `type` events matched up: `{ left, right }`, once each side has a new
   * message since the last pair. When one side sends more often, its latest message is used. (For pressure, the
   * pair's own `"pressure"` stream also combines the two sides.)
   * @example
   * pair.streamSides("linearAcceleration").subscribe(({ left, right }) => {...});
   */
  streamSides<T extends keyof DeviceEventMessages & DeviceEventType>(type: T): EventStream<DevicePairSides<DeviceEventMessages[T]>, DevicePairEventType>;
  resetPressureRange(resetSides?: boolean): void;
  setPressureAutoRange(newPressureAutoRange: boolean): void;
  togglePressureAutoRange(): void;
  /** device.vibrate() on both devices (the ones that are connected and have vibration) */
  vibrate(pattern: VibrationPattern, options?: VibrationOptions): Promise<PromiseSettledResult<void>[]>;
  /** device.playVibrationEffects() on both devices (the ones that are connected and have vibration) */
  playVibrationEffects(effects: readonly VibrationEffectStep[], options?: VibrationOptions): Promise<PromiseSettledResult<void>[]>;
  /** device.stopVibration() on both devices (the ones that are connected and have vibration) */
  stopVibration(options?: StopVibrationOptions): Promise<PromiseSettledResult<void>[]>;
  static get insoles(): DevicePair;
  static get gloves(): DevicePair;
  static get rings(): DevicePair;
  static get wristbands(): DevicePair;
}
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
/**
 * An SVG as display commands (eg a sprite's), with the colors they use (index 0 is the background)
 * @example const { commands, colors, width, height } = await svgToDisplayContextCommands(svg, { numberOfColors: 4, height: 100 });
 */
export declare function svgToDisplayContextCommands(svg: string | SVGSVGElement, options: SvgToDisplayContextCommandsOptions): Promise<{
  commands: DisplayContextCommand[];
  colors: string[];
  width: number;
  height: number;
  approximations: Set<"simplified" | "text">;
}>;
/**
 * Adds an SVG to a sprite sheet as a sprite (its colors in the sheet's palette, unless overridePalette is false)
 * @example await svgToSprite(svg, { spriteSheet, spriteName: "icon", numberOfColors: 4, height: 50 });
 */
export declare function svgToSprite(svg: string | SVGSVGElement, options: SvgToSpriteOptions): Promise<DisplaySprite>;
/**
 * An SVG as a sprite sheet with one sprite
 * @example const spriteSheet = await svgToSpriteSheet(svg, { name: "logo", numberOfColors: 4, height: 100 });
 * @example // white on the display's black, whatever the SVG's colors
 * const spriteSheet = await svgToSpriteSheet(svg, { name: "music", numberOfColors: 2, colors: ["black", "white"] });
 */
export declare function svgToSpriteSheet(svg: string | SVGSVGElement, options: SvgToSpriteSheetOptions): Promise<DisplaySpriteSheet>;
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
/**
 * Where the browser loads HarfBuzz from: harfbuzzjs's dist/index.mjs, with harfbuzz.js and harfbuzz.wasm next to
 * it (eg to self-host it). Node uses the "harfbuzzjs" package instead
 */
export declare function setHarfBuzzUrl(url: string): void;
/** a font read from an SVG font by parseFont: its glyphs are lines, not outlines */
export declare function isSingleLineFont(font: Font): boolean;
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
type FontMetrics = {
  /** px above the baseline */
  ascent: number;
  /** px below the baseline (positive) */
  descent: number;
  /** the sprites' height: ascent + descent (+ the line width when stroked) */
  maxSpriteHeight: number;
};
/**
 * A font's (or fonts') vertical metrics at a size, with fontToSpriteSheet's options: what its sprite sheet's will be
 * @example const { ascent, descent } = getFontMetrics(font, { fontSize: 24 });
 */
export declare function getFontMetrics(font: Font | Font[], _options: FontToSpriteSheetOptions & {
  fontSize: number;
}): FontMetrics;
/**
 * Turns a font (or a list of fonts, used like CSS font-family fallbacks) into a sprite sheet, one sprite per character.
 * @example fontToSpriteSheet(font, { fontSize: 32, name: "english" })
 * @example fontToSpriteSheet([latinFont, chineseFont], { fontSize: 24, characterSet: "all", characters: "Hello 你好" })
 */
export declare function fontToSpriteSheet(font: Font | Font[], _options: FontToSpriteSheetOptions & {
  fontSize: number;
}): Promise<DisplaySpriteSheet>;
export declare function getFontMaxHeight(font: Font, fontSize: number): number;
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
/**
 * The SDK's Bluetooth scanner, so it can be paused while scanning for the bootloader. Passed in (by nobleAdapter)
 * rather than imported, so this doesn't import the scanners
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
  /** the noble instance to scan with (the app's, if it isn't noble's default: see nobleAdapter) */
  noble?: typeof NobleInstance;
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
/** noble's bindings ("default": the platform's) and their options, as for noble's withBindings() */
type NobleAdapterOptions = {
  bindings?: Noble.BindingType;
} & Noble.WithBindingsOptions;
/**
 * Node's Bluetooth: the "@stoprocent/noble" package, as a BluetoothAdapter (so Node uses the same scanner and
 * connections as the other Bluetooth libraries). The SDK uses it automatically in Node, with noble's default instance.
 *
 * For other bindings or options (another HCI adapter, a UART dongle, the HCI user channel, BLE 5 extended mode...),
 * create one with them, before Bluetooth is first used (eg right after loading the SDK):
 *
 *     BW.useBluetoothAdapter(BW.nobleAdapter({ bindings: "hci", deviceId: 1 }));
 *
 * (noble's environment variables, eg NOBLE_HCI_DEVICE_ID, work too.)
 *
 * Linux (noble's HCI socket bindings): scanning isn't filtered by service (it then misses devices), so the
 * advertisements are filtered here, and a device is connected to when its next advertisement arrives while scanning
 */
export declare function nobleAdapter(options?: NobleAdapterOptions): BluetoothAdapter;
export { BaseScanner, type BluetoothAdapter, type BluetoothAdapterCharacteristic, type BluetoothAdapterScanResult, BluetoothAdapterScanner, type BluetoothAdapterService, BluetoothConnectionManager, bluetoothUUIDs_d_exports as BluetoothUUIDs, type BoundDeviceEventListeners, type BoundDeviceManagerEventListeners, type BoundDevicePairEventListeners, type BoundLogManagerEventListeners, type BoundServerEventListeners, type CameraCommand, type CameraConfiguration, type CameraConfigurationBooleanType, type CameraConfigurationCenteredType, type CameraConfigurationNumberType, type CameraConfigurationOptionType, type CameraConfigurationOptionsOnDevice, type CameraConfigurationRange, type CameraConfigurationRanges, type CameraConfigurationType, type CameraFocusPoint, type CameraImageFormat, type CameraImageIncomplete, type CameraInformation, type CameraInformationType, type CameraMeteringMode, type CameraWhiteBalancePreset, type CanvasToBitmapsOptions, type CanvasToSpriteOptions, type CanvasToSpriteSheetOptions, type CenterOfPressure, type ChargingStatus, type Client, type ClientChangeKey, _default as ClientManager, type ConnectionEventType, type ConnectionManager, type ConnectionManagerConnectOptions, type ConnectionMessageType, type ConnectionStatus, type ContinuousSensorType, Device, type DeviceChangeKey, type DeviceConnectionStatus, type DeviceEntry, type DeviceEvent, type DeviceEventListenerMap, type DeviceEventMap, type DeviceEventType, type DeviceInformation, _default$1 as DeviceManager, type DeviceManagerEvent, type DeviceManagerEventListenerMap, type DeviceManagerEventMap, DevicePair, type DevicePairEvent, type DevicePairEventListenerMap, type DevicePairEventMap, type DevicePairPressureData, type DevicePairSidePressure, type DevicePairSides, type DevicePairType, type DeviceType, type DfuImage, type DfuImageType, type DfuPackage, type DfuProgress, type DfuTransport, type DfuType, DiscoveredDevice, type DiscoveredDeviceChangeKey, type DiscoveredDeviceMetadata, type DisplayAlignment, type DisplayBezierCurveType, type DisplayBitmap, type DisplayBitmapColorPair, type DisplayColorRGB, type DisplayColorRGBOrString, type DisplayConfiguration, type DisplayConfigurationType, type DisplayContextCommand, type DisplayContextCommandType, type DisplayDirection, type DisplayDrawCallback, type DisplayFillRule, type DisplayImageOptions, type DisplayImageSize, type DisplayInformation, type DisplayManagerInterface, type DisplayPoint, type DisplayRefreshMode, type DisplaySegmentCap, type DisplaySize, type DisplaySprite, type DisplaySpriteAttachOp, type DisplaySpriteColorPair, type DisplaySpriteContextCommandType, type DisplaySpriteLine, type DisplaySpriteLineEntry, type DisplaySpriteLineRun, type DisplaySpriteLines, type DisplaySpriteLinesRanges, type DisplaySpriteOffset, type DisplaySpriteOp, type DisplaySpriteRange, type DisplaySpriteRangeRect, type DisplaySpriteSheet, type DisplaySpriteSheetKerning, type DisplaySpriteSheetMetrics, type DisplaySpriteSheetPalette, type DisplaySpriteShiftOp, type DisplaySpriteSubLine, type DisplaySpritesHighlight, type DisplayWireframe, type DisplayWireframeEdge, type DitherMode, type DrawSpriteTextOptions, type EdgeImpulseDeploymentMetadata, type EdgeImpulseImportOptions, environment_d_exports as Environment, type EspAppImageInfo, type Euler, type EventDispatcherOptions, type EventStreamSubscribeOptions, type EventStreamWindowOptions, type ExtractedEspAppImage, type FileCompression, type FileTransferConfiguration, type FileTransferDirection, type FileTransferInformation, type FileType, type FileTypeCompressions, type FirmwareImage, type FirmwareStatus, type FirmwareUpdateType, type FirmwareUploadOptions, type FontMetrics, type FontSource, type FontToSpriteSheetOptions, type Guard, GuardManager, type GuardManagerObject, type GuardManagerOptions, type ImageToBitmapsOptions, type ImageToSpriteOptions, type ImageToSpriteSheetOptions, type Led, type LedBrightnessConfiguration, type LedColorConfiguration, type LedConfiguration, type LedType, type LedValue, type LedValueType, type LogEntry, type LogExportFormat, type LogLevel, _default$2 as LogManager, type LogManagerEvent, type LogManagerEventListenerMap, type LogManagerEventMap, type LogModule, type LogPrintLevels, type LogPrintOptions, type LogRecordingOptions, type MicrophoneCommand, type MicrophoneCompression, type MicrophoneConfiguration, type MicrophoneConfigurationType, type MicrophoneInformation, type MicrophoneInformationType, type MicrophoneRecordingConfiguration, type MicrophoneVadSensitivity, type MotionAccuracy, type MotionAccuracyLevel, type MotionAccuracyPart, type NobleAdapterOptions, NobleDfuTransport, type Orientation, type OtaError, type OtaInfo, type OtaStatus, type ParseSvgOptions, type Posture, type PressureCalibration, type PressureCenter, type PressureConfiguration, type PressureConfigurationUpdate, type PressureContactArea, type PressureData, type PressureGainFit, type PressureGainFitOptions, type PressureGainSample, type PressureInformation, type PressureLoadUnit, type PressureSensorPosition, type PressureSensorPosition2D, type PressureSensorStatus, type PressureSensorType, type PressureSensorValue, type PubSubEvent, type PubSubEventMessage, type PubSubListener, _default$3 as PubSubManager, type PubSubPeerOrType, type QuantizeImageOptions, type QuantizePixelsOptions, type Quaternion, type Range, type ResizeImageOptions, type ScannerChangeKey, type ScannerLike, _default$4 as ScannerManager, type SensorConfiguration, type SensorRange, type SensorType, type SensorTypeUnit, type SensorTypeWithUnits, type Server, type ServerClient, type ServerEvent, type ServerEventDispatcher, type ServerEventDispatcherTypes, type ServerEventListenerMap, type ServerEventMap, _default$5 as ServerManager, type Side, type StopVibrationOptions, type SvgRenderMode, type SvgRenderOptions, type SvgToDisplayContextCommandsOptions, type SvgToSpriteOptions, type SvgToSpriteSheetOptions, type TfliteColorDepth, type TfliteConfiguration, type TfliteConfigurationType, type TfliteFileConfiguration, type TfliteInference, type TfliteInformation, type TfliteModelInfo, type TfliteModelIssue, type TfliteModelMetadata, type TfliteModelMetadataType, type TfliteModelSummary, type TfliteModelValidationOptions, type TflitePreprocessing, type TfliteResizeMode, type TfliteSensorType, type TfliteStatus, type TfliteTask, type TfliteTensorInfo, type TfliteUploadOptions, type TrackpadGesture, type TrackpadSwipeDirection, type TrackpadSwipeMessage, type TrackpadTapMessage, type TxRxMessageType, UDPServer, type UploadDfuFirmwareOptions, type Vector2, type Vector3, type Vibration, type VibrationEffect, type VibrationEffectStep, type VibrationLocation, type VibrationOptions, type VibrationPattern, type VibrationPatternStep, type VibrationType, VirtualConnectionManager, type VirtualDeviceAdapter, type VirtualDeviceProperties, type VirtualLed, type VirtualMicrophoneOptions, type VirtualMicrophoneStatus, type VirtualSensorValue, type VirtualSensorValues, WebBluetoothDfuTransport, WebSocketServer, type WifiConfiguration, type WifiConfigurationType, type WifiConfigurationUpdate, type WifiMode, type WifiStatus, type WildcardEventType, minimumCoverage as minimumPressureGainCoverage, useBluetoothAdapter };