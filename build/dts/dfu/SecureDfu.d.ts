import type { DfuImage, DfuProgressCallback, DfuTransport } from "./DfuTypes.ts";
export declare class SecureDfuError extends Error {
    resultCode?: number | undefined;
    extendedError?: number | undefined;
    constructor(message: string, resultCode?: number | undefined, extendedError?: number | undefined);
}
export interface SecureDfuOptions {
    onProgress?: DfuProgressCallback;
    /** how many times to retry an object that doesn't arrive intact */
    maxRetries?: number;
    /**
     * Flow control: wait for a "packet receipt notification" from the bootloader every this many packets.
     * Without it, the bootloader drops packets when they arrive faster than it can store them
     * (packet writes don't wait for it). Lowered automatically if packets still get dropped. 0 disables it.
     * Defaults to 12, like nRF Connect.
     */
    packetReceiptNotificationInterval?: number;
    /**
     * Milliseconds to wait after creating each data object, before sending its data, so the bootloader can
     * prepare its flash - otherwise it can drop the first packets. Defaults to 300, like nRF Connect.
     * Raised automatically if packets still get dropped.
     */
    dataObjectPreparationDelay?: number;
    signal?: AbortSignal;
}
export declare const DefaultPacketReceiptNotificationInterval: number;
export declare const DefaultDataObjectPreparationDelay = 300;
export declare function performSecureDfu(transport: DfuTransport, image: DfuImage, options?: SecureDfuOptions): Promise<void>;
