import {
  Logger,
  LogLevel,
  LogPrintLevels,
  LogLevels,
  LogEntry,
  LogPrintOptions,
  LogRecordingOptions,
  logRecorder,
  LogModule,
  LogModules,
} from "./Logger.ts";
import { Listenable, EventDispatcherTypes } from "./EventDispatcher.ts";
import { Singleton } from "./TypeScriptUtils.ts";

export const LogManagerEventTypes = ["log", "isRecording"] as const;
export type LogManagerEventType = (typeof LogManagerEventTypes)[number];

export interface LogManagerEventMessages {
  /** a log was recorded */
  log: { log: LogEntry };
  /** recording started or stopped */
  isRecording: { isRecording: boolean };
}

export type LogManagerEventDispatcherTypes = EventDispatcherTypes<
  LogManager,
  LogManagerEventType,
  LogManagerEventMessages
>;
export type LogManagerEvent = LogManagerEventDispatcherTypes["Event"];
export type LogManagerEventMap =
  LogManagerEventDispatcherTypes["EventMap"];
export type LogManagerEventListenerMap =
  LogManagerEventDispatcherTypes["EventListenerMap"];
export type BoundLogManagerEventListeners =
  LogManagerEventDispatcherTypes["BoundEventListeners"];

export type LogExportFormat = "json" | "csv";

const defaultMaxLogs = 10_000;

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
@Singleton
class LogManager extends Listenable<LogManager, LogManagerEventType, LogManagerEventMessages> {
  static readonly shared: LogManager;

  constructor() {
    super(LogManagerEventTypes);
    logRecorder.onLog = this.#onLog.bind(this);
  }

  // MODULES

  /** Every module of the SDK that logs, eg "DisplayManager" */
  get modules(): readonly LogModule[] {
    return LogModules;
  }
  /** Every level a module has: "log", "warn", "error", "assert", "table" */
  get levels(): readonly LogLevel[] {
    return LogLevels;
  }

  // PRINTING

  /**
   * What each module prints, eg printLevels.DisplayManager.log (a copy: change them with setPrintLevels)
   */
  get printLevels(): Record<LogModule, Required<LogPrintLevels>> {
    const printLevels = {} as Record<LogModule, Required<LogPrintLevels>>;
    for (const module of LogModules) {
      printLevels[module] = Logger.getLevelFlagsForModule(module);
    }
    return printLevels;
  }

  /**
   * What one module prints, eg getPrintLevels("DisplayManager").log
   * @throws {Error} if "module" isn't one of LogManager.modules
   */
  getPrintLevels(module: LogModule): Required<LogPrintLevels> {
    return Logger.getLevelFlagsForModule(module);
  }

  /**
   * Turns levels on or off for one or more modules; levels left out are unchanged
   * @example
   * LogManager.setPrintLevels("DisplayManager", { log: true, warn: true });
   * LogManager.setPrintLevels(["Device", "DeviceManager"], { log: true });
   * @throws {Error} if a module isn't one of LogManager.modules
   */
  setPrintLevels(
    modules: LogModule | readonly LogModule[],
    printLevels: LogPrintLevels,
  ) {
    const modulesArray: readonly LogModule[] = typeof modules == "string" ? [modules] : modules;
    modulesArray.forEach((module) => Logger.assertModule(module));
    modulesArray.forEach((module) => Logger.setLevelFlagsForModule(module, printLevels));
  }

  /**
   * Turns levels on or off for every module; levels left out are unchanged
   * @example
   * LogManager.setAllPrintLevels({ log: false, warn: false }); // only errors, asserts and tables
   */
  setAllPrintLevels(printLevels: LogPrintLevels) {
    this.setPrintLevels(LogModules, printLevels);
  }

  /** How printed logs look (a copy: change them with setPrintOptions) */
  get printOptions(): Required<LogPrintOptions> {
    return Logger.printOptions;
  }
  /**
   * Changes how printed logs look; options left out are unchanged
   * @example
   * LogManager.setPrintOptions({ timestamp: false, color: false });
   */
  setPrintOptions(options: LogPrintOptions) {
    Logger.setPrintOptions(options);
  }

  // RECORDING

  #logs: LogEntry[] = [];
  #recordingOptions?: Required<LogRecordingOptions>;

  get isRecording() {
    return Boolean(this.#recordingOptions);
  }
  /** The current recording's options (undefined when not recording) */
  get recordingOptions(): Required<LogRecordingOptions> | undefined {
    if (!this.#recordingOptions) return undefined;
    const { modules, levels, maxLogs } = this.#recordingOptions;
    return { modules: [...modules], levels: [...levels], maxLogs };
  }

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
  startRecording(options: LogRecordingOptions = {}) {
    const modules = [...(options.modules ?? LogModules)];
    modules.forEach((module) => Logger.assertModule(module));
    const levels = [...(options.levels ?? LogLevels)];
    levels.forEach((level) => {
      if (!LogLevels.includes(level)) {
        throw new Error(`no log level "${level}" (see LogManager.levels)`);
      }
    });
    const maxLogs = options.maxLogs ?? defaultMaxLogs;
    if (!(maxLogs > 0)) {
      throw new Error(`maxLogs must be more than 0 (got ${maxLogs})`);
    }

    const wasRecording = this.isRecording;
    if (!wasRecording) {
      this.#logs = [];
    }
    this.#recordingOptions = { modules, levels, maxLogs };
    logRecorder.recording = {
      modules: options.modules ? new Set(modules) : undefined,
      levels: options.levels ? new Set(levels) : undefined,
      maxLogs,
    };
    if (!wasRecording) {
      this.dispatchEvent("isRecording", { isRecording: true });
    }
  }

  /** Stops recording; the logs stay (see logs) until the next recording or clearLogs() */
  stopRecording() {
    if (!this.isRecording) return;
    this.#recordingOptions = undefined;
    logRecorder.recording = undefined;
    this.#trimLogs(true);
    this.dispatchEvent("isRecording", { isRecording: false });
  }

  /** The recorded logs, oldest first (a copy) */
  get logs(): LogEntry[] {
    this.#trimLogs(true);
    return this.#logs.slice();
  }

  /** Removes the recorded logs (recording, if it's on, continues) */
  clearLogs() {
    this.#logs = [];
  }

  /**
   * The recorded logs as text:
   * - "json": an array of logs, each { time, module, level, function, message, data }
   * - "csv": a header row, then a row per log: time (ISO 8601), module, level, function, message
   * @example
   * const csv = LogManager.exportLogs("csv");
   */
  exportLogs(format: LogExportFormat = "json"): string {
    const logs = this.logs;
    switch (format) {
      case "json":
        return JSON.stringify(logs, null, 2);
      case "csv": {
        const escape = (value: string) =>
          /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
        const rows = logs.map((log) =>
          [new Date(log.time).toISOString(), log.module, log.level, log.function, log.message]
            .map(escape)
            .join(","),
        );
        return ["time,module,level,function,message", ...rows].join("\n");
      }
      default:
        throw new Error(`no export format "${format}" (use "json" or "csv")`);
    }
  }

  #onLog(log: LogEntry) {
    if (!this.#recordingOptions) return;
    this.#logs.push(log);
    this.#trimLogs();
    this.dispatchEvent("log", { log });
  }

  /** drop the oldest logs past maxLogs (in batches, so a full recording doesn't copy the array on every log) */
  #trimLogs(exact = false) {
    const maxLogs = this.#recordingOptions?.maxLogs ?? this.#lastMaxLogs;
    this.#lastMaxLogs = maxLogs;
    const limit = exact ? maxLogs : maxLogs + Math.ceil(maxLogs / 10);
    if (this.#logs.length > limit) {
      this.#logs.splice(0, this.#logs.length - maxLogs);
    }
  }
  #lastMaxLogs = defaultMaxLogs;
}

export default LogManager.shared;
