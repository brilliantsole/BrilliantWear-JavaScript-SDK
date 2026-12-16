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
export declare function setConsoleOptions(options: ConsoleOptions): void;
export declare function assertWithError(condition: unknown, message: string): asserts condition;
declare class Console {
    #private;
    readonly type: string;
    constructor(type: string);
    setLevelFlags(levelFlags: ConsoleLevelFlags): void;
    /** @throws {Error} if no console with type "type" is found */
    static setLevelFlagsForType(type: string, levelFlags: ConsoleLevelFlags): void;
    static setAllLevelFlags(levelFlags: ConsoleLevelFlags): void;
    static create(type: string, levelFlags?: ConsoleLevelFlags): Console;
    get log(): LogFunction;
    get warn(): LogFunction;
    get error(): LogFunction;
    get assert(): AssertLogFunction;
    /** no prefix: console.table needs the data as its first argument */
    get table(): LogFunction;
    /** @throws {Error} if condition is not met */
    assertWithError(condition: any, message: string): void;
    /** @throws {Error} if value's type doesn't match */
    assertTypeWithError(value: any, type: string): void;
    /** @throws {Error} if value's type doesn't match */
    assertEnumWithError<T extends string | number>(enumeration: readonly T[], value: T): void;
    /** @throws {Error} if value is not within some range */
    assertRangeWithError(name: string, value: number, min: number, max: number): void;
}
export declare function createConsole(type: string, levelFlags?: ConsoleLevelFlags): Console;
/** @throws {Error} if no console with type is found */
export declare function setConsoleLevelFlagsForType(type: string, levelFlags: ConsoleLevelFlags): void;
export declare function setAllConsoleLevelFlags(levelFlags: ConsoleLevelFlags): void;
export {};
