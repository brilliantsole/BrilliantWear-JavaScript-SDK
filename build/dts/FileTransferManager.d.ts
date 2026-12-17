import { FileLike } from "./utils/ArrayBufferUtils.ts";
import Device, { SendMessagesCallback } from "./Device.ts";
import EventDispatcher from "./utils/EventDispatcher.ts";
import { ConnectionType } from "./connection/BaseConnectionManager.ts";
import { ExtendedTfliteFileConfiguration, TfliteFileConfiguration } from "./tflite/TfliteManager.ts";
import { DisplaySpriteSheetFileConfiguration, ExtendedDisplaySpriteSheetFileConfiguration } from "./actuator/display/DisplayManager.ts";
import { CameraImageFileConfiguration, ExtendedCameraImageFileConfiguration } from "./sensor/camera/CameraManager.ts";
import { ExtendedWifiServerCertFileConfiguration, ExtendedWifiServerKeyFileConfiguration, WifiServerCertFileConfiguration, WifiServerKeyFileConfiguration } from "./WifiManager.ts";
declare const emptyHeaderDataView: DataView<ArrayBuffer>;
/**
 * A file type's top bit: the file is compressed (as an LZ4 frame storing its size; the device tells the algorithm from
 * the file's first bytes). A device's file types have it set on the types it can receive compressed
 */
export declare const FileTypeCompressedFlag = 128;
export { emptyHeaderDataView };
export declare const FileTransferMessageTypes: readonly ["getFileTypes", "maxFileLength", "getFileType", "setFileType", "getFileLength", "setFileLength", "getFileChecksum", "setFileChecksum", "setFileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred"];
export type FileTransferMessageType = (typeof FileTransferMessageTypes)[number];
export declare const FileTypes: readonly ["tflite", "wifiServerCert", "wifiServerKey", "spriteSheet", "cameraImage", "firmware"];
export type FileType = (typeof FileTypes)[number];
export type FileOrBlob = File | Blob;
export declare const FileTransferStatuses: readonly ["idle", "sending", "receiving"];
export type FileTransferStatus = (typeof FileTransferStatuses)[number];
export declare const FileTransferCommands: readonly ["startSend", "startReceive", "cancel"];
export type FileTransferCommand = (typeof FileTransferCommands)[number];
export declare const FileTransferCommandStatusMap: Record<FileTransferCommand, FileTransferStatus>;
export declare const FileTransferDirections: readonly ["sending", "receiving"];
export type FileTransferDirection = (typeof FileTransferDirections)[number];
export declare const FileTransferEventTypes: readonly ["getFileTypes", "maxFileLength", "getFileType", "setFileType", "getFileLength", "setFileLength", "getFileChecksum", "setFileChecksum", "setFileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "fileTransferProgress", "fileTransferComplete", "fileReceived", "fileSent"];
export type FileTransferEventType = (typeof FileTransferEventTypes)[number];
export declare const RequiredFileTransferMessageTypes: FileTransferMessageType[];
export interface BaseFileConfiguration {
    readonly fileType: FileType;
    file: FileLike;
}
export interface BaseExtendedFileConfiguration extends BaseFileConfiguration {
    checksum: number;
    length: number;
    indirectly?: boolean;
    buffer: ArrayBuffer;
    file: FileOrBlob;
    direction: FileTransferDirection;
    removed?: boolean;
}
export type FileConfiguration = TfliteFileConfiguration | DisplaySpriteSheetFileConfiguration | CameraImageFileConfiguration | WifiServerCertFileConfiguration | WifiServerKeyFileConfiguration;
export type ExtendedFileConfiguration = ExtendedTfliteFileConfiguration | ExtendedDisplaySpriteSheetFileConfiguration | ExtendedCameraImageFileConfiguration | ExtendedWifiServerCertFileConfiguration | ExtendedWifiServerKeyFileConfiguration;
export interface FileTransferEventMessages {
    getFileTypes: {
        fileTypes: FileType[];
    };
    maxFileLength: {
        maxFileLength: number;
    };
    getFileType: {
        fileType: FileType;
    };
    getFileLength: {
        fileLength: number;
    };
    getFileChecksum: {
        fileChecksum: number;
    };
    fileTransferStatus: {
        fileType: FileType;
        fileTransferStatus: FileTransferStatus;
    };
    getFileBlock: {
        fileTransferBlock: DataView;
    };
    fileTransferProgress: {
        fileType: FileType;
        progress: number;
        direction: FileTransferDirection;
        bytesTransferred: number;
        file?: FileOrBlob;
        fileConfiguration?: ExtendedFileConfiguration;
        indirectly?: boolean;
        isComplete: boolean;
    };
    fileTransferComplete: {
        fileType: FileType;
        direction: FileTransferDirection;
        file: FileOrBlob;
        indirectly?: boolean;
        fileConfiguration: ExtendedFileConfiguration;
    };
    fileReceived: {
        fileType: FileType;
        file: FileOrBlob;
        indirectly?: boolean;
        fileConfiguration: ExtendedFileConfiguration;
    };
    fileSent: {
        fileType: FileType;
        file: FileOrBlob;
        indirectly?: boolean;
        fileConfiguration: ExtendedFileConfiguration;
    };
    fileBytesTransferred: {
        bytesTransferred: number;
    };
}
export type FileTransferEventDispatcher = EventDispatcher<Device, FileTransferEventType, FileTransferEventMessages>;
export type SendFileTransferMessagesCallback = SendMessagesCallback<FileTransferMessageType>;
export type SendFileCallback = (fileType: FileType, file: FileLike, includesHeader?: boolean) => Promise<boolean>;
export type OnParseFileCallback = (fileConfiguration: Partial<FileConfiguration>) => Promise<void>;
export type OnFileConfigurationCallback = (fileConfiguration: ExtendedFileConfiguration) => Promise<void>;
declare class FileTransferManager {
    #private;
    constructor();
    sendMessages: SendFileTransferMessagesCallback;
    eventDispatcher: FileTransferEventDispatcher;
    get addEventListener(): <T extends "*" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent">(type: T, listener: (event: import("./utils/EventDispatcher.ts").ListenerEvent<Device, "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent", FileTransferEventMessages, T>) => void, options?: import("./utils/EventDispatcher.ts").EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent">(type: T, listener: (event: import("./utils/EventDispatcher.ts").ListenerEvent<Device, "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent", FileTransferEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("./utils/EventDispatcher.ts").ListenerEvent<Device, "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent", FileTransferEventMessages, T>>;
    get fileTypes(): ("cameraImage" | "tflite" | "wifiServerCert" | "wifiServerKey" | "spriteSheet" | "firmware")[];
    /** the file types the device can receive compressed (sent compressed when that saves enough, if compressFiles) */
    get compressibleFileTypes(): ("cameraImage" | "tflite" | "wifiServerCert" | "wifiServerKey" | "spriteSheet" | "firmware")[];
    /** compress files the device can receive compressed (default true) */
    compressFiles: boolean;
    static get MaxLength(): number;
    /** kB */
    get maxLength(): number;
    get type(): "cameraImage" | "tflite" | "wifiServerCert" | "wifiServerKey" | "spriteSheet" | "firmware" | undefined;
    /** whether the current file transfer is of a compressed file */
    get isCompressed(): boolean;
    get length(): number;
    get checksum(): number;
    get status(): "idle" | "sending" | "receiving";
    parseMessage(messageType: FileTransferMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
    send(type: FileType, file: FileLike, includesHeader?: boolean): Promise<boolean | undefined>;
    /**
     * Send a firmware image (e.g. an ESP32 app .bin) as a "firmware" file. The device writes it straight to its OTA
     * partition, and only acknowledges the last block once it has verified the image and set it to boot - so the
     * transfer going back to "idle" before it completes means the device rejected it. Resolves once it's accepted
     * (the device then restarts into it). Pass a signal that aborts on disconnection.
     */
    sendFirmware(file: FileLike, options?: {
        onProgress?: (progress: number) => void;
        signal?: AbortSignal;
    }): Promise<void>;
    get pendingBufferWithHeader(): ArrayBuffer | undefined;
    onFileConfiguration: OnFileConfigurationCallback;
    onParseFile<T extends FileConfiguration>(partialFileConfiguration: Partial<T>): Promise<void>;
    get bytesTransferred(): number;
    mtu: number;
    get indirectSentBlocks(): DataView<ArrayBuffer>[];
    fileConfigurations: ExtendedFileConfiguration[];
    getCurrentFileConfiguration(): ExtendedFileConfiguration | undefined;
    get headerLength(): number | undefined;
    receive(type: FileType): Promise<boolean>;
    cancel(): Promise<void>;
    requestRequiredInformation(): void;
    clear(): void;
    connectionType?: ConnectionType;
    get isClientConnectionType(): boolean;
}
export default FileTransferManager;
