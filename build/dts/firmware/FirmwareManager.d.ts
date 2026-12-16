import type Device from "../Device.ts";
import type { SendSmpMessageCallback } from "../Device.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import type { FileLike } from "../utils/ArrayBufferUtils.ts";
import { FirmwareUpdateTypes } from "./dfu/DfuTypes.ts";
import type { DfuMessageType, DfuTransport, DfuType, FirmwareUpdateType } from "./dfu/DfuTypes.ts";
export { FirmwareUpdateTypes };
export type { FirmwareUpdateType };
export declare const FirmwareMessageTypes: readonly ["smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion"];
export type FirmwareMessageType = (typeof FirmwareMessageTypes)[number];
export declare const FirmwareEventTypes: readonly ["smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion", "firmwareImages", "firmwareUploadProgress", "firmwareStatus", "firmwareUploadComplete"];
export type FirmwareEventType = (typeof FirmwareEventTypes)[number];
export declare const FirmwareStatuses: readonly ["idle", "uploading", "uploaded", "pending", "testing", "erasing", "enteringBootloader", "waitingForBootloader", "connectingToBootloader"];
export type FirmwareStatus = (typeof FirmwareStatuses)[number];
export interface FirmwareImage {
    slot: number;
    active: boolean;
    confirmed: boolean;
    pending: boolean;
    permanent: boolean;
    bootable: boolean;
    version: string;
    hash?: Uint8Array;
    empty?: boolean;
}
export interface FirmwareEventMessages {
    smp: {
        dataView: DataView<ArrayBuffer>;
    };
    dfuButtonless: {
        dataView: DataView<ArrayBuffer>;
    };
    legacyDfuControl: {
        dataView: DataView<ArrayBuffer>;
    };
    legacyDfuVersion: {
        legacyDfuVersion: number;
    };
    firmwareImages: {
        firmwareImages: FirmwareImage[];
    };
    firmwareUploadProgress: {
        progress: number;
    };
    firmwareStatus: {
        firmwareStatus: FirmwareStatus;
    };
}
export type FirmwareEventDispatcher = EventDispatcher<Device, FirmwareEventType, FirmwareEventMessages>;
export type SendDfuMessageCallback = (messageType: DfuMessageType, data: ArrayBuffer) => Promise<void>;
export interface FirmwareUploadOptions {
    /** defaults to the package's type (.zip) or "smp" (.bin) */
    type?: FirmwareUpdateType;
    signal?: AbortSignal;
    /**
     * dfu/legacyDfu flow control: the bootloader confirms every this many packets
     * (default 12 for dfu like nRF Connect, 10 for legacyDfu). Lowered automatically if packets get dropped
     */
    packetReceiptNotificationInterval?: number;
    /** dfu only: milliseconds to wait after creating each data object before sending it (default 300, like nRF Connect) */
    dataObjectPreparationDelay?: number;
}
declare class FirmwareManager {
    #private;
    sendMessages: SendSmpMessageCallback;
    sendDfuMessage: SendDfuMessageCallback;
    getFirmwareUpdateTypes: () => FirmwareUpdateType[];
    createDfuTransport: (type: DfuType) => DfuTransport | undefined;
    /** resolves when the device disconnects (or times out) */
    waitForDisconnection: (timeout: number) => Promise<void>;
    /** "fileTransfer": send the image as a "firmware" file - resolves once the device has verified it (it then restarts) */
    sendFirmwareFile?: (arrayBuffer: ArrayBuffer, onProgress: (progress: number) => void) => Promise<void>;
    /** the device stops/starts reconnecting while it's in its bootloader */
    onDfuStart?: () => void;
    onDfuEnd?: (didSucceed: boolean) => void;
    get firmwareUpdateTypes(): ("smp" | "dfu" | "legacyDfu" | "fileTransfer")[];
    /** the preferred way to update the firmware ("smp", "dfu" or "legacyDfu"), if any */
    get firmwareUpdateType(): FirmwareUpdateType | undefined;
    constructor();
    eventDispatcher: FirmwareEventDispatcher;
    get addEventListenter(): <T extends "*" | "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<Device, "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete", FirmwareEventMessages, T>) => void, options?: import("../utils/EventDispatcher.ts").EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<Device, "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete", FirmwareEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("../utils/EventDispatcher.ts").ListenerEvent<Device, "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete", FirmwareEventMessages, T>>;
    parseMessage(messageType: FirmwareMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
    /**
     * - "smp" devices: a .bin (MCUboot image), uploaded to slot 1 (then use testImage/confirmImage/reset)
     * - "fileTransfer" devices (ESP32): the app .bin (.pio/build/<env>/firmware.bin), or a merged image (the app is
     *   extracted from it). The device verifies it, restarts into it, and keeps it once a client reconnects
     *   (otherwise it rolls back)
     * - "dfu"/"legacyDfu" devices: a Nordic DFU package (.zip). The device reboots into its bootloader,
     *   which is then connected to and updated. In the browser, call this from a user gesture (e.g. a click):
     *   the Bluetooth chooser opens so you can pick the bootloader ("DfuTarg")
     */
    uploadFirmware(file: FileLike, options?: FirmwareUploadOptions): Promise<void>;
    get status(): "idle" | "uploading" | "uploaded" | "pending" | "testing" | "erasing" | "enteringBootloader" | "waitingForBootloader" | "connectingToBootloader";
    /** from the legacy DFU "version" characteristic (1 = the app) */
    get legacyDfuVersion(): number | undefined;
    get isUpdatingViaDfu(): boolean;
    /** stop a DFU upload (the device may stay in its bootloader until it times out, or until you upload again with uploadDfuFirmware) */
    abortFirmwareUpload(): void;
    get isWaitingForBootloader(): boolean;
    /**
     * While the status is "waitingForBootloader" (browser only): pick the bootloader ("DfuTarg") in the Bluetooth chooser.
     * Call this from a user gesture (e.g. a click)
     */
    connectToBootloader(): Promise<void>;
    get images(): FirmwareImage[];
    getImages(): Promise<void>;
    testImage(imageIndex?: number): Promise<void>;
    eraseImage(): Promise<void>;
    confirmImage(imageIndex?: number): Promise<void>;
    echo(string: string): Promise<void>;
    reset(): Promise<void>;
    get mtu(): number;
    set mtu(newMtu: number);
}
export default FirmwareManager;
