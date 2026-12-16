import type { FileLike } from "../../utils/ArrayBufferUtils.ts";
import type { DfuImage, DfuPackage, DfuProgressCallback, DfuTransport } from "./DfuTypes.ts";
export declare function loadDfuPackage(file: FileLike | DfuPackage): Promise<DfuPackage>;
export declare function getDfuImage(dfuPackage: DfuPackage): DfuImage;
export interface DfuTransferOptions {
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
/** run the DFU protocol over a transport that's already connected to the bootloader, then disconnect */
export declare function transferDfuImage(transport: DfuTransport, image: DfuImage, options?: DfuTransferOptions): Promise<void>;
export interface UploadDfuFirmwareOptions extends DfuTransferOptions {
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
