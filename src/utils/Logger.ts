import { isInBrowser, isInDev } from "./environment.ts";

export type LogFunction = (...data: any[]) => void;
export type AssertLogFunction = (condition: boolean, ...data: any[]) => void;

/**
 * Every module of the SDK that logs, eg "DisplayManager". See LogManager.modules.
 * Some are only in the browser build or the Node build: settings for one that isn't loaded apply once it is
 */
export const LogModules = [
  "ArrayBufferUtils",
  "AudioUtils",
  "BarometerSensorDataManager",
  "BaseClient",
  "BaseConnectionManager",
  "BaseScanner",
  "BaseServer",
  "BluetoothAdapterConnectionManager",
  "BluetoothAdapterScanner",
  "BluetoothConnectionManager",
  "bluetoothUUIDs",
  "BroadcastClient",
  "BroadcastManager",
  "BroadcastServer",
  "ButtonSensorDataManager",
  "CameraManager",
  "CanvasUtils",
  "ClientConnectionManager",
  "ClientManager",
  "ColorUtils",
  "Device",
  "DeviceInformationManager",
  "DeviceManager",
  "DeviceSharing",
  "DevicePair",
  "DevicePairPressureSensorDataManager",
  "DevicePairSensorDataManager",
  "DfuPackage",
  "DfuUtils",
  "DiscoveredDevice",
  "DisplayBitmapUtils",
  "DisplayCanvas",
  "DisplayCanvasManager",
  "DisplayCharacters",
  "DisplayContextCommand",
  "DisplayContextCommandTrimming",
  "DisplayContextState",
  "DisplayContextStateHelper",
  "DisplayInternalCall",
  "DisplayManager",
  "DisplayManagerInterface",
  "DisplayPointRadii",
  "DisplayFont",
  "DisplayShaping",
  "DisplaySpriteSheet",
  "DisplayTextLayout",
  "DisplayUtils",
  "EdgeImpulse",
  "EventDispatcher",
  "EventStream",
  "EventUtils",
  "FileTransferManager",
  "FirmwareManager",
  "GuardManager",
  "InformationManager",
  "LedManager",
  "LegacyDfu",
  "LightSensorDataManager",
  "MathUtils",
  "MessageIds",
  "MicrophoneManager",
  "MicrophonePlayer",
  "MotionSensorDataManager",
  "nativescriptAdapter",
  "NobleDfuTransport",
  "nobleAdapter",
  "NullScanner",
  "Ota",
  "ParseUtils",
  "PathUtils",
  "PpgSensorDataManager",
  "PressureConfigurationManager",
  "PressureSensorDataManager",
  "PubSubManager",
  "PubSubManagerUtils",
  "ScannerManager",
  "SecureDfu",
  "SensorConfigurationManager",
  "SensorDataManager",
  "ServerManager",
  "ServerUtils",
  "SingleLineFontUtils",
  "SvgUtils",
  "ToggleSensorDataManager",
  "TemperatureSensorDataManager",
  "TfliteManager",
  "TfliteMetadata",
  "Timer",
  "TouchSensorDataManager",
  "TrackpadSensorDataManager",
  "TransportUtils",
  "UDPConnectionManager",
  "UDPServer",
  "uploadDfuFirmware",
  "VibrationManager",
  "VirtualConnectionManager",
  "WebBluetoothConnectionManager",
  "WebBluetoothScanner",
  "WebBluetoothDfuTransport",
  "WebSocketClient",
  "WebSocketConnectionManager",
  "WebSocketServer",
  "WifiManager",
  "WindowClient",
  "WindowManagerClient",
  "WindowManagerServer",
  "WindowManagerUtils",
  "WindowServer",
] as const;
export type LogModule = (typeof LogModules)[number];

/** The kinds of log a module has, like the browser's console.log, console.warn... */
export const LogLevels = ["log", "warn", "error", "assert", "table"] as const;
export type LogLevel = (typeof LogLevels)[number];

/** Which levels a module prints, eg { log: true, warn: true } (levels left out are unchanged) */
export type LogPrintLevels = { [level in LogLevel]?: boolean };

export interface LogPrintOptions {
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
export interface LogEntry {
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

export interface LogRecordingOptions {
  /** the modules to record (default: all of them) */
  modules?: readonly LogModule[];
  /** the levels to record (default: all of them) */
  levels?: readonly LogLevel[];
  /** the most logs kept: older ones are dropped (default 10,000) */
  maxLogs?: number;
}

const printOptions: Required<LogPrintOptions> = {
  timestamp: true,
  module: true,
  color: true,
  callerFunction: true,
};

interface ConsoleLike {
  log?: LogFunction;
  warn?: LogFunction;
  error?: LogFunction;
  assert?: AssertLogFunction;
  table?: LogFunction;
}

const __console: ConsoleLike = console;

// console.assert not supported in WebBLE
if (!__console.assert) {
  const assert: AssertLogFunction = (condition, ...data) => {
    if (!condition) {
      __console.warn!(...data);
    }
  };
  __console.assert = assert;
}

// console.table not supported in WebBLE
if (!__console.table) {
  const table: LogFunction = (...data) => {
    __console.log!(...data);
  };
  __console.table = table;
}

function emptyFunction() {}

/** 13:21:05.123 */
function getTimestamp() {
  const date = new Date();
  const pad = (value: number, length = 2) =>
    String(value).padStart(length, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

/**
 * Name of the function that called logger.log(), from the stack:
 * Chrome/Node "    at DisplayManager.show (file:1:2)", Safari/Firefox "show@file:1:2".
 * Frames: [Error header in Chrome/Node], getCallerFunction, #get, the getter (log/warn/error...), the caller.
 * Names are only as good as the build: the minified bundle mangles them.
 */
function getCallerFunction(): string {
  const stack = new Error().stack;
  if (!stack) return "";
  const lines = stack.split("\n").filter((line) => line.trim().length > 0);
  // Chrome/Node start with "Error"; Safari/Firefox start with the first frame
  const frames = /^\s*at |@/.test(lines[0] ?? "") ? lines : lines.slice(1);
  const callerLine = frames[3];
  if (!callerLine) return "";

  let name = "";
  const v8Match = callerLine.match(/^\s*at (?:async )?(.*?) \(/);
  if (v8Match) {
    name = v8Match[1];
  } else if (/^\s*at /.test(callerLine)) {
    name = ""; // "at file:1:2": anonymous
  } else {
    name = callerLine.split("@")[0]; // Safari/Firefox, "" if anonymous
  }
  name = name.trim().replace(/^Object\.<anonymous>$/, "");
  return name;
}

function hashString(string: string) {
  let hash = 0;
  for (let i = 0; i < string.length; i++) {
    hash = (hash * 31 + string.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function assertWithError(
  condition: unknown,
  message: string,
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

// RECORDING

const maxDataDepth = 4;
const maxArrayLength = 1024;

/** a copy of a logged value that survives JSON (and doesn't change if the original does) */
function toPlainValue(value: any, depth = 0, seen = new Set<any>()): any {
  switch (typeof value) {
    case "string":
    case "boolean":
      return value;
    case "number":
      return Number.isFinite(value) ? value : String(value);
    case "bigint":
      return value.toString();
    case "undefined":
      return null;
    case "symbol":
      return value.toString();
    case "function":
      return `[Function ${value.name || "anonymous"}]`;
  }
  if (value === null) return null;
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack };
  }
  if (value instanceof Date) return value.toISOString();
  if (value instanceof ArrayBuffer) value = new Uint8Array(value);
  else if (value instanceof DataView)
    value = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (ArrayBuffer.isView(value)) {
    const array = Array.from(
      (value as unknown as ArrayLike<number | bigint>),
    ).slice(0, maxArrayLength);
    return array.map((number) =>
      typeof number == "bigint" ? number.toString() : toPlainValue(number),
    );
  }
  if (seen.has(value)) return "[Circular]";
  if (depth >= maxDataDepth) return Array.isArray(value) ? "[Array]" : "[Object]";
  seen.add(value);
  let plain: any;
  if (Array.isArray(value) || value instanceof Set) {
    plain = Array.from(value as Iterable<any>)
      .slice(0, maxArrayLength)
      .map((item) => toPlainValue(item, depth + 1, seen));
  } else if (value instanceof Map) {
    plain = {};
    for (const [key, item] of value) {
      plain[String(key)] = toPlainValue(item, depth + 1, seen);
    }
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      plain = `[${value.constructor?.name || "Object"}]`;
    } else {
      plain = {};
      for (const key of Object.keys(value)) {
        plain[key] = toPlainValue(value[key], depth + 1, seen);
      }
    }
  }
  seen.delete(value);
  return plain;
}

/** "a", 1, { b: 2 } → 'a 1 {"b":2}' */
function toMessage(data: any[]): string {
  return data
    .map((value) => (typeof value == "string" ? value : JSON.stringify(value)))
    .join(" ")
    .replace(/%c/g, "");
}

interface Recording {
  modules?: Set<string>;
  levels?: Set<string>;
  maxLogs: number;
}

/**
 * What LogManager records with (it starts and stops recordings, and keeps the logs)
 */
export const logRecorder = {
  recording: undefined as Recording | undefined,
  /** called with each recorded log */
  onLog: emptyFunction as (log: LogEntry) => void,
  /** (a log made while handling a recorded log isn't recorded, eg by an event listener) */
  isHandlingLog: false,
  shouldRecord(module: string, level: LogLevel) {
    const { recording } = this;
    if (!recording || this.isHandlingLog) return false;
    return (
      (!recording.modules || recording.modules.has(module)) &&
      (!recording.levels || recording.levels.has(level))
    );
  },
  record(module: LogModule, level: LogLevel, callerFunction: string, data: any[]) {
    const plainData = data.map((value) => toPlainValue(value));
    const log: LogEntry = {
      time: Date.now(),
      module,
      level,
      function: callerFunction,
      message: toMessage(plainData),
      data: plainData,
    };
    this.isHandlingLog = true;
    try {
      this.onLog(log);
    } finally {
      this.isHandlingLog = false;
    }
  },
};

// CONSOLE

const defaultLevelFlags: Required<LogPrintLevels> = {
  log: isInDev,
  warn: isInDev,
  error: true,
  assert: true,
  table: true,
};

/** (the SDK's modules log with these: see createLogger) */
export class Logger {
  static #loggers: { [module: string]: Logger } = {};
  /** flags set for loggers that aren't created yet (their module isn't loaded, or isn't in this build) */
  static #pendingLevelFlags: { [module: string]: LogPrintLevels } = {};

  readonly module: LogModule;
  #style: string;

  constructor(module: LogModule) {
    if (Logger.#loggers[module]) {
      throw new Error(`"${module}" logger already exists`);
    }
    Logger.#loggers[module] = this;
    this.module = module;
    this.#style = `color: hsl(${hashString(module) % 360}, 65%, 50%)`;
  }

  /**
   * Prefix arguments, eg "13:21:05.123 [DisplayManager]". The level is left to console.warn/error.
   * Built on every call by the getters below and bound to the native console function,
   * so the timestamp is current and devtools still link to the line that called logger.log().
   */
  #prefix(callerFunction?: string): any[] {
    const { timestamp, module, color } = printOptions;
    const parts: string[] = [];
    if (timestamp) {
      parts.push(getTimestamp());
    }
    if (module) {
      parts.push(`[${this.module}]`);
    }
    if (callerFunction) {
      parts.push(`[${callerFunction}]`);
    }
    if (parts.length == 0) {
      return [];
    }
    const text = parts.join(" ");
    if (color && isInBrowser) {
      return [`%c${text}`, this.#style];
    }
    return [text];
  }

  /**
   * The function for a level: nothing if it's neither printed nor recorded; the native console function if it's
   * only printed (so devtools link to the calling line); a wrapper that records (and maybe prints) otherwise
   */
  #get(level: LogLevel): LogFunction {
    const isPrinted = this.#levelFlags[level];
    const isRecorded = logRecorder.shouldRecord(this.module, level);
    if (!isPrinted && !isRecorded) {
      return emptyFunction;
    }
    const callerFunction =
      printOptions.callerFunction || isRecorded ? getCallerFunction() : "";
    const prefix = this.#prefix(
      printOptions.callerFunction ? callerFunction : undefined,
    );

    let print: LogFunction = emptyFunction;
    if (isPrinted) {
      switch (level) {
        case "assert":
          // the condition comes first, so the prefix goes after it
          print = (condition: boolean, ...data: any[]) =>
            __console.assert!(condition, ...prefix, ...data);
          break;
        case "table":
          // no prefix: console.table needs the data as its first argument
          print = __console.table!.bind(__console);
          break;
        default:
          print = __console[level]!.bind(__console, ...prefix);
          break;
      }
    }
    if (!isRecorded) {
      return print;
    }

    return (...data: any[]) => {
      if (level == "assert") {
        if (data[0]) return;
        logRecorder.record(this.module, level, callerFunction, data.slice(1));
      } else {
        logRecorder.record(this.module, level, callerFunction, data);
      }
      print(...data);
    };
  }

  #levelFlags: Required<LogPrintLevels> = { ...defaultLevelFlags };
  get levelFlags() {
    return { ...this.#levelFlags };
  }

  setLevelFlags(levelFlags: LogPrintLevels) {
    for (const level of LogLevels) {
      if (typeof levelFlags[level] == "boolean") {
        this.#levelFlags[level] = levelFlags[level];
      }
    }
  }

  /** @throws {Error} if "module" isn't one of LogModules */
  static assertModule(module: string): asserts module is LogModule {
    if (!(LogModules as readonly string[]).includes(module)) {
      throw new Error(`no log module "${module}" (see LogManager.modules)`);
    }
  }

  static setLevelFlagsForModule(module: LogModule, levelFlags: LogPrintLevels) {
    this.assertModule(module);
    if (this.#loggers[module]) {
      this.#loggers[module].setLevelFlags(levelFlags);
    } else {
      this.#pendingLevelFlags[module] = {
        ...this.#pendingLevelFlags[module],
        ...levelFlags,
      };
    }
  }

  static getLevelFlagsForModule(module: LogModule): Required<LogPrintLevels> {
    this.assertModule(module);
    if (this.#loggers[module]) {
      return this.#loggers[module].levelFlags;
    }
    return { ...defaultLevelFlags, ...this.#pendingLevelFlags[module] };
  }

  static create(module: LogModule, levelFlags?: LogPrintLevels): Logger {
    const logger = this.#loggers[module] || new Logger(module);
    if (isInDev && levelFlags) {
      logger.setLevelFlags(levelFlags);
    }
    // (what the app set before this logger existed)
    if (this.#pendingLevelFlags[module]) {
      logger.setLevelFlags(this.#pendingLevelFlags[module]);
      delete this.#pendingLevelFlags[module];
    }
    return logger;
  }

  static get printOptions(): Required<LogPrintOptions> {
    return { ...printOptions };
  }
  static setPrintOptions(options: LogPrintOptions) {
    for (const key of Object.keys(printOptions) as (keyof LogPrintOptions)[]) {
      if (typeof options[key] == "boolean") {
        printOptions[key] = options[key];
      }
    }
  }

  get log(): LogFunction {
    return this.#get("log");
  }

  get warn(): LogFunction {
    return this.#get("warn");
  }

  get error(): LogFunction {
    return this.#get("error");
  }

  get assert(): AssertLogFunction {
    return this.#get("assert") as AssertLogFunction;
  }

  get table(): LogFunction {
    return this.#get("table");
  }

  /** @throws {Error} if condition is not met */
  assertWithError(condition: any, message: string) {
    assertWithError(condition, message);
  }

  /** @throws {Error} if value's type doesn't match */
  assertTypeWithError(value: any, type: string) {
    this.assertWithError(
      typeof value == type,
      `value ${value} of type "${typeof value}" not of type "${type}"`,
    );
  }

  /** @throws {Error} if value's type doesn't match */
  assertEnumWithError<T extends string | number>(
    enumeration: readonly T[],
    value: T,
  ) {
    this.assertWithError(
      enumeration.includes(value),
      `invalid enum "${value}"`,
    );
  }

  /** @throws {Error} if value is not within some range */
  assertRangeWithError(name: string, value: number, min: number, max: number) {
    this.assertTypeWithError(value, "number");
    this.assertWithError(
      value >= min && value <= max,
      `${name} ${value} must be within [${min}, ${max}]`,
    );
  }
}

/** (a new module's logger: add its name to LogModules) */
export function createLogger(
  module: LogModule,
  levelFlags?: LogPrintLevels,
): Logger {
  return Logger.create(module, levelFlags);
}
