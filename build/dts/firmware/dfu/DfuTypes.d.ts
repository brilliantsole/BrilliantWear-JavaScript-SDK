/**
 * How a device's firmware can be updated
 * - "smp": mcumgr/SMP (Zephyr, MCUboot)
 * - "dfu": Nordic Secure DFU (nRF5 SDK 15+ secure bootloader, buttonless service 0xFE59)
 * - "legacyDfu": Nordic Legacy DFU (nRF5 SDK 11 / Adafruit nRF52 bootloader). Node.js only - Web Bluetooth blocklists it
 * - "fileTransfer": the app image (.bin) is sent as a "firmware" file over any connection (bluetooth, websocket, udp),
 *   and the device flashes it itself (ESP32: esp_ota). Available when the device's fileTypes include "firmware"
 */
export declare const FirmwareUpdateTypes: readonly ["smp", "dfu", "legacyDfu", "fileTransfer"];
export type FirmwareUpdateType = (typeof FirmwareUpdateTypes)[number];
export declare const DfuTypes: readonly ["dfu", "legacyDfu"];
export type DfuType = (typeof DfuTypes)[number];
/** messages exchanged with a running app (before it reboots into its bootloader) */
export declare const DfuMessageTypes: readonly ["dfuButtonless", "legacyDfuControl", "legacyDfuVersion"];
export type DfuMessageType = (typeof DfuMessageTypes)[number];
export declare const DfuImageTypes: readonly ["softdevice_bootloader", "softdevice", "bootloader", "application"];
export type DfuImageType = (typeof DfuImageTypes)[number];
export interface DfuImage {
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
export interface DfuPackage {
    /** which DFU protocol the package was made for */
    type: DfuType;
    /** in the order they should be sent */
    images: DfuImage[];
}
export interface DfuProgress {
    /** 0 to 1 */
    progress: number;
    bytesSent: number;
    totalBytes: number;
}
export type DfuProgressCallback = (progress: DfuProgress) => void;
/**
 * A connection to a device's bootloader (the "DfuTarg"/"AdaDFU" device), with its control point and packet characteristics
 */
export interface DfuTransport {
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
