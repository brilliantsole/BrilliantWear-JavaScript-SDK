import { isInBrowser, isInDev, isInNode } from "./environment.ts";

export type LogFunction = (...data: any[]) => void;
export type AssertLogFunction = (condition: boolean, ...data: any[]) => void;

export interface ConsoleLevelFlags {
  log?: boolean;
  warn?: boolean;
  error?: boolean;
  assert?: boolean;
  table?: boolean;
}

export interface ConsoleOptions {
  /** local time, eg 13:21:05.123 */
  timestamp?: boolean;
  /** console type (module name), eg [DisplayManager] */
  type?: boolean;
  /** color the prefix per console type (browser devtools only) */
  color?: boolean;
  /** append the calling function, eg [DisplayManager.show] (devtools also link to the calling line) */
  callerFunction?: boolean;
}

const consoleOptions: Required<ConsoleOptions> = {
  timestamp: true,
  type: true,
  color: true,
  callerFunction: true,
};

export function setConsoleOptions(options: ConsoleOptions) {
  Object.assign(consoleOptions, options);
}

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
  const pad = (value: number, length = 2) => String(value).padStart(length, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

/**
 * Name of the function that called _console.log(), from the stack:
 * Chrome/Node "    at DisplayManager.show (file:1:2)", Safari/Firefox "show@file:1:2".
 * Frames: [Error header in Chrome/Node], getCallerFunction, #bind, the getter (log/warn/error), the caller.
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

class Console {
  static #consoles: { [type: string]: Console } = {};

  readonly type: string;
  #style: string;

  constructor(type: string) {
    if (Console.#consoles[type]) {
      throw new Error(`"${type}" console already exists`);
    }
    Console.#consoles[type] = this;
    this.type = type;
    this.#style = `color: hsl(${hashString(type) % 360}, 65%, 50%)`;
  }

  /**
   * Prefix arguments, eg "13:21:05.123 [DisplayManager]". The level is left to console.warn/error.
   * Built on every call by the getters below and bound to the native console function,
   * so the timestamp is current and devtools still link to the line that called _console.log().
   */
  #prefix(callerFunction?: string): any[] {
    const { timestamp, type, color } = consoleOptions;
    const parts: string[] = [];
    if (timestamp) {
      parts.push(getTimestamp());
    }
    if (type) {
      parts.push(`[${this.type}]`);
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
  #bind(level: "log" | "warn" | "error"): LogFunction {
    const callerFunction = consoleOptions.callerFunction
      ? getCallerFunction()
      : undefined;
    return __console[level]!.bind(__console, ...this.#prefix(callerFunction));
  }

  #levelFlags: ConsoleLevelFlags = {
    log: isInDev,
    warn: isInDev,
    assert: true,
    error: true,
    table: true,
  };

  setLevelFlags(levelFlags: ConsoleLevelFlags) {
    Object.assign(this.#levelFlags, levelFlags);
  }

  /** @throws {Error} if no console with type "type" is found */
  static setLevelFlagsForType(type: string, levelFlags: ConsoleLevelFlags) {
    if (!this.#consoles[type]) {
      throw new Error(`no console found with type "${type}"`);
    }
    this.#consoles[type].setLevelFlags(levelFlags);
  }

  static setAllLevelFlags(levelFlags: ConsoleLevelFlags) {
    for (const type in this.#consoles) {
      this.#consoles[type].setLevelFlags(levelFlags);
    }
  }

  static create(type: string, levelFlags?: ConsoleLevelFlags): Console {
    const console = this.#consoles[type] || new Console(type);
    if (isInDev && levelFlags) {
      console.setLevelFlags(levelFlags);
    }
    return console;
  }

  get log(): LogFunction {
    return this.#levelFlags.log ? this.#bind("log") : emptyFunction;
  }

  get warn(): LogFunction {
    return this.#levelFlags.warn ? this.#bind("warn") : emptyFunction;
  }

  get error(): LogFunction {
    return this.#levelFlags.error ? this.#bind("error") : emptyFunction;
  }

  get assert(): AssertLogFunction {
    if (!this.#levelFlags.assert) {
      return emptyFunction;
    }
    // the condition comes first, so the prefix can't be bound: insert it after the condition
    const prefix = this.#prefix();
    return (condition: boolean, ...data: any[]) => {
      if (!condition) {
        __console.assert!(condition, ...prefix, ...data);
      }
    };
  }

  /** no prefix: console.table needs the data as its first argument */
  get table(): LogFunction {
    return this.#levelFlags.table
      ? __console.table!.bind(__console)
      : emptyFunction;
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

export function createConsole(
  type: string,
  levelFlags?: ConsoleLevelFlags,
): Console {
  return Console.create(type, levelFlags);
}

/** @throws {Error} if no console with type is found */
export function setConsoleLevelFlagsForType(
  type: string,
  levelFlags: ConsoleLevelFlags,
) {
  Console.setLevelFlagsForType(type, levelFlags);
}

export function setAllConsoleLevelFlags(levelFlags: ConsoleLevelFlags) {
  Console.setAllLevelFlags(levelFlags);
}
