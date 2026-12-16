/** pass a previous crc to continue it */
export declare function crc32(data: Uint8Array, crc?: number): number;
export declare function wait(ms: number): Promise<void>;
export declare function uint32ToBytes(value: number): Uint8Array<ArrayBuffer>;
export declare function concatBytes(...arrays: Uint8Array[]): Uint8Array<ArrayBuffer>;
/** "aa:bb:cc:dd:ee:ff" + 1 => "aa:bb:cc:dd:ef:00" (the secure bootloader advertises at the app's address + 1) */
export declare function incrementBluetoothAddress(address: string, amount?: number): string | undefined;
export declare function normalizeBluetoothAddress(address?: string): string | undefined;
/**
 * Holds control point notifications until something waits for them.
 * Waiting rejects if the transport disconnects or the timeout passes.
 */
export declare class DfuNotificationQueue {
    #private;
    push(dataView: DataView): void;
    next(predicate: (dataView: DataView) => boolean, timeout?: number, description?: string): Promise<DataView<ArrayBufferLike>>;
    /** drop buffered notifications */
    clear(): void;
    rejectAll(error: Error): void;
}
/** for the browser, where requestDevice needs a user gesture */
export declare function isMissingUserGestureError(error: any): boolean;
