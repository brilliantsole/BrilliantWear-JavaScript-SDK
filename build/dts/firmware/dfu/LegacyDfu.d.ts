import type { DfuImage, DfuProgressCallback, DfuTransport } from "./DfuTypes.ts";
export declare class LegacyDfuError extends Error {
    status?: number | undefined;
    constructor(message: string, status?: number | undefined);
}
/** written to the app's control point to reboot into the bootloader ("start dfu" + "application") */
export declare const LegacyDfuEnterBootloaderCommand: Uint8Array<ArrayBuffer>;
/** the "DFU Version" characteristic: 1 means it's the app (Bluefruit's BLEDfu), >= 5 means it's the bootloader */
export declare const LegacyDfuAppVersion = 1;
export interface LegacyDfuOptions {
    onProgress?: DfuProgressCallback;
    /** wait for a "packet receipt notification" every this many packets (flow control) */
    packetReceiptNotificationInterval?: number;
    signal?: AbortSignal;
}
export declare function performLegacyDfu(transport: DfuTransport, image: DfuImage, options?: LegacyDfuOptions): Promise<void>;
