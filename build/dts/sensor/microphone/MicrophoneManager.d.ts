import Device, { SendMessagesCallback } from "../../Device.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
export declare const MicrophoneSensorTypes: readonly ["microphone"];
export type MicrophoneSensorType = (typeof MicrophoneSensorTypes)[number];
export declare const MicrophoneCommands: readonly ["start", "stop", "vad", "inferencing"];
export type MicrophoneCommand = (typeof MicrophoneCommands)[number];
export declare const MicrophoneStatuses: readonly ["idle", "streaming", "vad", "inferencing", "disabled"];
export type MicrophoneStatus = (typeof MicrophoneStatuses)[number];
export declare const MicrophoneConfigurationTypes: readonly ["sampleRate", "bitDepth"];
export type MicrophoneConfigurationType = (typeof MicrophoneConfigurationTypes)[number];
export declare const MicrophoneSampleRates: readonly ["8000", "16000"];
export type MicrophoneSampleRate = (typeof MicrophoneSampleRates)[number];
export declare const MicrophoneBitDepths: readonly ["8", "16", "4"];
export type MicrophoneBitDepth = (typeof MicrophoneBitDepths)[number];
export declare const MicrophoneMessageTypes: readonly ["microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData"];
export type MicrophoneMessageType = (typeof MicrophoneMessageTypes)[number];
export type MicrophoneConfiguration = {
    sampleRate?: MicrophoneSampleRate;
    bitDepth?: MicrophoneBitDepth;
};
export declare const MicrophoneConfigurationValues: {
    sampleRate: readonly ["8000", "16000"];
    bitDepth: readonly ["8", "16", "4"];
};
export declare const RequiredMicrophoneMessageTypes: MicrophoneMessageType[];
export declare const MicrophoneEventTypes: readonly ["microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "isRecordingMicrophone", "startRecordingMicrophone", "stopRecordingMicrophone", "microphoneRecording"];
export type MicrophoneEventType = (typeof MicrophoneEventTypes)[number];
export interface MicrophoneEventMessages {
    microphoneStatus: {
        microphoneStatus: MicrophoneStatus;
        previousMicrophoneStatus: MicrophoneStatus;
    };
    getMicrophoneConfiguration: {
        microphoneConfiguration: MicrophoneConfiguration;
    };
    microphoneData: {
        samples: Float32Array;
        sampleRate: MicrophoneSampleRate;
        bitDepth: MicrophoneBitDepth;
        /** samples missing right before this packet (lost packets, fifo overruns, or VAD silence) */
        skippedSamples: number;
    };
    isRecordingMicrophone: {
        isRecordingMicrophone: boolean;
    };
    microphoneRecording: {
        samples: Float32Array;
        configuration: MicrophoneConfiguration;
        blob: Blob;
        url: string;
        _url?: string;
    };
    startRecordingMicrophone: {};
    stopRecordingMicrophone: {};
}
export type MicrophoneEventDispatcher = EventDispatcher<Device, MicrophoneEventType, MicrophoneEventMessages>;
export type SendMicrophoneMessagesCallback = SendMessagesCallback<MicrophoneMessageType>;
declare class MicrophoneManager {
    #private;
    constructor();
    sendMessages: SendMicrophoneMessagesCallback;
    eventDispatcher: MicrophoneEventDispatcher;
    get waitForEvent(): <T extends "microphoneStatus" | "microphoneCommand" | "getMicrophoneConfiguration" | "setMicrophoneConfiguration" | "microphoneData" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("../../utils/EventDispatcher.ts").ListenerEvent<Device, "microphoneStatus" | "microphoneCommand" | "getMicrophoneConfiguration" | "setMicrophoneConfiguration" | "microphoneData" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording", MicrophoneEventMessages, T>>;
    requestRequiredInformation(): void;
    get microphoneStatus(): "idle" | "disabled" | "vad" | "inferencing" | "streaming";
    start(sendImmediately?: boolean): Promise<void>;
    stop(stopRecording?: boolean, sendImmediately?: boolean): Promise<void>;
    vad(sendImmediately?: boolean): Promise<void>;
    toggle(sendImmediately?: boolean): Promise<void>;
    static readonly MicrophoneDataHeaderLength = 4;
    static readonly SampleIndexTolerance = 1;
    get microphoneConfiguration(): MicrophoneConfiguration;
    get availableMicrophoneConfigurationTypes(): ("sampleRate" | "bitDepth")[];
    get bitDepth(): "4" | "8" | "16" | undefined;
    get sampleRate(): "8000" | "16000" | undefined;
    setMicrophoneConfiguration(newMicrophoneConfiguration: MicrophoneConfiguration): Promise<void>;
    static AssertValidMicrophoneConfigurationType(microphoneConfigurationType: MicrophoneConfigurationType): void;
    static AssertValidMicrophoneConfigurationTypeEnum(microphoneConfigurationTypeEnum: number): void;
    parseMessage(messageType: MicrophoneMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
    get audioContext(): AudioContext | undefined;
    /**
     * Where the microphone plays (through gainNode, then mediaStreamDestination). Assigning another context replaces
     * gainNode and mediaStreamDestination with new ones (nodes can't be shared between contexts)
     */
    set audioContext(newAudioContext: AudioContext | undefined);
    /**
     * Multiplies every sample as it's received (default 1, eg 4 for a quiet microphone), so everything gets it: the
     * microphoneData event's samples, recordings and playback. Samples stay in [-1, 1], so loud parts clip.
     * gainNode is separate and only changes playback (it needs an audioContext): the two multiply
     */
    get gain(): number;
    set gain(newGain: number);
    /**
     * Playback only (the audioContext's output, mediaStreamDestination): changes how loud it plays, not the samples
     * (see gain for that). Needs an audioContext
     */
    get gainNode(): GainNode;
    get mediaStreamDestination(): MediaStreamAudioDestinationNode;
    get isRecording(): boolean;
    startRecording(): void;
    stopRecording(): void;
    toggleRecording(): void;
    get isDisabled(): boolean;
    clear(): void;
}
export default MicrophoneManager;
