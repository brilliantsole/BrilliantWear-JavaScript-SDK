// logging, the environment, events, math types and other helpers

export { default as LogManager } from "./LogManager.ts";
export type {
  LogExportFormat,
  LogManagerEvent,
  LogManagerEventMap,
  LogManagerEventListenerMap,
  BoundLogManagerEventListeners,
} from "./LogManager.ts";
export type { LogPrintOptions, LogModule, LogLevel, LogPrintLevels, LogEntry, LogRecordingOptions } from "./Logger.ts";
export * as Environment from "./environment.ts";
export type { Vector2, Vector3, Quaternion, Euler } from "./MathUtils.ts";
export { default as GuardManager } from "./GuardManager.ts";
export type { GuardManagerObject, GuardManagerOptions, Guard } from "./GuardManager.ts";

// LZ4 frames: how files are compressed when sent to devices that accept it (eg sprite sheets on the Frame)
export { compressLz4Frame } from "./Lz4.ts";

export type { WildcardEventType, EventDispatcherOptions } from "./EventDispatcher.ts";
export { EventStream } from "./EventStream.ts";
export type { EventStreamSubscribeOptions, EventStreamWindowOptions } from "./EventStream.ts";

export type { Range } from "./RangeHelper.ts";

