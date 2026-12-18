import Device, { SendMessagesCallback } from "../../Device.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import { BaseExtendedFileConfiguration, BaseFileConfiguration, OnParseFileCallback } from "../../FileTransferManager.ts";
export declare const CameraSensorTypes: readonly ["camera"];
export type CameraSensorType = (typeof CameraSensorTypes)[number];
export declare const CameraCommands: readonly ["focus", "takePicture", "stop", "sleep", "wake"];
export type CameraCommand = (typeof CameraCommands)[number];
export declare const CameraStatuses: readonly ["idle", "focusing", "takingPicture", "asleep", "disabled"];
export type CameraStatus = (typeof CameraStatuses)[number];
export declare const CameraDataTypes: readonly ["headerSize", "header", "imageSize", "image", "footerSize", "footer"];
export type CameraDataType = (typeof CameraDataTypes)[number];
export declare const CameraConfigurationTypes: readonly ["resolution", "qualityFactor", "shutter", "gain", "redGain", "greenGain", "blueGain", "autoWhiteBalanceEnabled", "autoGainEnabled", "exposure", "autoExposureEnabled", "autoExposureLevel", "brightness", "saturation", "contrast", "sharpness"];
export type CameraConfigurationType = (typeof CameraConfigurationTypes)[number];
export declare const CameraMessageTypes: readonly ["cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData"];
export type CameraMessageType = (typeof CameraMessageTypes)[number];
export type CameraConfiguration = {
    [cameraConfigurationType in CameraConfigurationType]?: number;
};
export type CameraConfigurationRanges = {
    [cameraConfigurationType in CameraConfigurationType]: {
        min: number;
        max: number;
    };
};
export declare const RequiredCameraMessageTypes: CameraMessageType[];
export declare const CameraEventTypes: readonly ["cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "cameraImageProgress", "cameraImage", "cameraImageIncomplete", "isRecordingCamera", "startRecordingCamera", "stopRecordingCamera", "cameraRecording", "autoPicture"];
export type CameraEventType = (typeof CameraEventTypes)[number];
export interface CameraImage {
    blob: Blob;
    url: string;
    _url?: string;
    arrayBuffer: ArrayBuffer;
    timestamp: number;
    latency: number;
    isFile?: boolean;
}
/**
 * A streamed picture that stopped arriving before it was complete. No (corrupt) image is built for it; with
 * `autoPicture` on, the next picture is requested right away.
 * - `"timeout"`: no camera data for `incompleteImageTimeout` ms (or 4 x the camera sensor rate, if longer)
 * - `"stopped"`: the camera stopped taking the picture (e.g. a `stop` command) before all of it arrived
 * - `"file"`: a picture received as a file transfer (camera sensor rate 0) didn't contain the whole picture
 */
export interface CameraImageIncomplete {
    reason: "timeout" | "stopped" | "file";
    headerProgress: number;
    imageProgress: number;
    footerProgress: number;
    timestamp: number;
}
/**
 * How long a streamed picture may go without new data before it's given up on. The firmware retries a chunk it
 * can't send for up to 1 s and then resends the whole picture, so this leaves room for that.
 */
export declare const DefaultIncompleteImageTimeout = 2000;
export interface CameraImageFrame extends CameraImage {
    duration: number;
    timeOffset: number;
}
export interface CameraEventMessages {
    cameraStatus: {
        cameraStatus: CameraStatus;
        previousCameraStatus: CameraStatus;
    };
    getCameraConfiguration: {
        cameraConfiguration: CameraConfiguration;
    };
    cameraImageProgress: {
        progress: number;
        type: CameraDataType;
    };
    cameraImage: CameraImage;
    cameraImageIncomplete: CameraImageIncomplete;
    isRecordingCamera: {
        isRecordingCamera: boolean;
    };
    cameraRecording: {
        imageFrames: CameraImageFrame[];
        configuration: CameraConfiguration;
        blob: Blob;
        url: string;
        _url?: string;
    };
    autoPicture: {
        autoPicture: boolean;
    };
    startRecordingCamera: {};
    stopRecordingCamera: {};
}
export type CameraEventDispatcher = EventDispatcher<Device, CameraEventType, CameraEventMessages>;
export type SendCameraMessagesCallback = SendMessagesCallback<CameraMessageType>;
export interface BaseCameraImageFileConfiguration extends BaseFileConfiguration {
    fileType: "cameraImage";
    cameraImage: CameraImage;
}
export type CameraImageFileConfiguration = BaseFileConfiguration & BaseCameraImageFileConfiguration;
export type ExtendedCameraImageFileConfiguration = BaseExtendedFileConfiguration & BaseCameraImageFileConfiguration;
declare class CameraManager {
    #private;
    constructor();
    sendMessages: SendCameraMessagesCallback;
    onParseFile: OnParseFileCallback;
    eventDispatcher: CameraEventDispatcher;
    get waitForEvent(): <T extends "cameraStatus" | "cameraCommand" | "getCameraConfiguration" | "setCameraConfiguration" | "cameraData" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("../../utils/EventDispatcher.ts").ListenerEvent<Device, "cameraStatus" | "cameraCommand" | "getCameraConfiguration" | "setCameraConfiguration" | "cameraData" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture", CameraEventMessages, T>>;
    requestRequiredInformation(sendImmediately?: boolean): void;
    get cameraStatus(): "idle" | "focusing" | "takingPicture" | "asleep" | "disabled";
    focus(sendImmediately?: boolean): Promise<void>;
    takePicture(sendImmediately?: boolean): Promise<void>;
    stop(sendImmediately?: boolean): Promise<void>;
    sleep(sendImmediately?: boolean): Promise<void>;
    wake(sendImmediately?: boolean): Promise<void>;
    get sensorRate(): number;
    set sensorRate(newSensorRate: number);
    /** ms without camera data before a streamed picture is given up on (see `cameraImageIncomplete`) */
    get incompleteImageTimeout(): number;
    set incompleteImageTimeout(newIncompleteImageTimeout: number);
    buildCameraMetaData(): ArrayBuffer;
    get cameraConfiguration(): CameraConfiguration;
    get availableCameraConfigurationTypes(): ("resolution" | "qualityFactor" | "shutter" | "gain" | "redGain" | "greenGain" | "blueGain" | "autoWhiteBalanceEnabled" | "autoGainEnabled" | "exposure" | "autoExposureEnabled" | "autoExposureLevel" | "brightness" | "saturation" | "contrast" | "sharpness")[];
    get cameraConfigurationRanges(): CameraConfigurationRanges;
    setCameraConfiguration(newCameraConfiguration: CameraConfiguration, sendImmediately?: boolean): Promise<void>;
    static AssertValidCameraConfigurationType(cameraConfigurationType: CameraConfigurationType): void;
    static AssertValidCameraConfigurationTypeEnum(cameraConfigurationTypeEnum: number): void;
    get isRecording(): boolean;
    get isRecordingAvailable(): boolean;
    /**
     * Records the pictures (see `autoPicture`) into a video, dispatched as `cameraRecording` by `stopRecording`.
     * In a browser, `audioStream`'s audio (eg the microphone) is recorded with it, in sync with when the pictures arrive.
     */
    startRecording(audioStream?: MediaStream): void;
    /** Stops recording: `cameraRecording` is dispatched with the video once it's ready (if any pictures were recorded) */
    stopRecording(): Promise<void>;
    toggleRecording(audioStream?: MediaStream): void;
    get autoPicture(): boolean;
    set autoPicture(newAutoPicture: boolean);
    parseMessage(messageType: CameraMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
    clear(): void;
    onFileConfiguration(fileConfiguration: ExtendedCameraImageFileConfiguration): Promise<void>;
    get isDisabled(): boolean;
}
export default CameraManager;
