import { type MicrophoneSampleRate } from "../sensor/microphone/MicrophoneManager.ts";
/**
 * Read and write the "bw_config" metadata entry of a .tflite model, plus general model inspection.
 *
 * The firmware reads bw_config when a model loads and applies it like the "key=value" pairs in the model name
 * (it takes priority over the name). Writing doesn't re-serialize the model: a small block holding a new root
 * table and new buffers/metadata vectors is placed in front of the original bytes, which stay untouched and keep
 * their 16-byte alignment. The payload is stored zero-padded to at least 128 bytes so later edits that fit are made
 * in place; readers stop at the first zero byte.
 */
export declare const TfliteModelConfigMetadataName = "bw_config";
/** The firmware ignores a bw_config longer than this (tflite.cpp MODEL_CONFIG_MAX_LENGTH) */
export declare const TfliteModelConfigMaxLength = 255;
/** Payloads are zero-padded to at least this many bytes so later edits can be made in place */
export declare const TfliteMetadataMinCapacity = 128;
/** The firmware supports 1 to TFLITE_MODEL_MAX_NUMBER_OF_CLASSES outputs */
export declare const TfliteMaxNumberOfOutputs = 10;
/** With an automatic inferenceInterval the model runs this many times per window (tflite.cpp TFLITE_INFERENCE_SLICES_PER_WINDOW) */
export declare const TfliteInferenceSlicesPerWindow = 4;
export declare const TfliteTensorTypes: readonly ["float32", "float16", "int32", "uint8", "int64", "string", "bool", "int16", "complex64", "int8", "float64", "complex128", "uint64", "resource", "variant", "uint32", "uint16", "int4", "bfloat16", "int2", "uint4", "float8_e4m3fn", "float8_e5m2"];
export type TfliteTensorType = (typeof TfliteTensorTypes)[number] | "unknown";
export type TfliteModelSource = ArrayBuffer | ArrayBufferView;
/** Names of every metadata entry in the model (the converter adds its own, e.g. "min_runtime_version") */
export declare function listTfliteMetadata(model: TfliteModelSource): string[];
/** Payload of a metadata entry up to its first zero byte, or undefined if the model doesn't have it */
export declare function getTfliteMetadata(model: TfliteModelSource, name: string): Uint8Array | undefined;
export declare function getTfliteMetadataString(model: TfliteModelSource, name: string): string | undefined;
/**
 * Returns a new model whose metadata entry `name` holds `payload` (which can't contain zero bytes).
 * Updates in place when the existing entry has room; otherwise adds a header block in front of the original bytes.
 */
export declare function setTfliteMetadata(model: TfliteModelSource, name: string, payload: string | TfliteModelSource, minCapacity?: number): ArrayBuffer;
export interface TfliteTensorInfo {
    name: string;
    shape: number[];
    type: TfliteTensorType;
    /** number of values (product of the shape) */
    count: number;
    scale?: number;
    zeroPoint?: number;
}
export interface TfliteModelInfo {
    inputs: TfliteTensorInfo[];
    outputs: TfliteTensorInfo[];
    metadata: {
        name: string;
        byteLength: number;
    }[];
    numberOfBuffers: number;
}
/** Input/output tensors (of the first subgraph) and metadata entries */
export declare function getTfliteModelInfo(model: TfliteModelSource): TfliteModelInfo;
export declare const TflitePreprocessingTypes: readonly ["rawData", "image", "spectrogram", "mfe", "mfcc"];
export type TflitePreprocessingType = (typeof TflitePreprocessingTypes)[number];
/** Sensor types the firmware's config parser knows (tflite.cpp parseSensorTypeTable) */
export declare const TfliteModelConfigSensorTypeKeys: {
    readonly pressure: "p";
    readonly acceleration: "a";
    readonly linearAcceleration: "la";
    readonly gyroscope: "g";
    readonly magnetometer: "mg";
    readonly gravity: "gr";
    readonly tiltCompensatedGameRotatedGyroscope: "tg";
    readonly tiltCompensatedGameRotatedLinearAcceleration: "tla";
    readonly camera: "c";
    readonly microphone: "m";
};
export type TfliteModelConfigSensorType = keyof typeof TfliteModelConfigSensorTypeKeys;
/** Microphone feature settings. Anything left out keeps the firmware's default (shown in brackets). */
export interface TfliteModelMicrophoneConfig {
    /** microphone rate while inferencing, as in MicrophoneManager ["16000"] */
    sampleRate?: MicrophoneSampleRate;
    /** power of 2; 32-4096 on nRF (CMSIS) builds [256] */
    fftLength?: number;
    /** ms [25] */
    frameDuration?: number;
    /** ms, at most frameDuration [10] */
    frameStride?: number;
    /** Hz [80] */
    lowFrequency?: number;
    /** Hz, 0 = half the sample rate [0] */
    highFrequency?: number;
    /** for MFCC a power of 2 [40] */
    numberOfMelBins?: number;
    /** 0-1, stored as whole hundredths [0.98] */
    preEmphasis?: number;
    /** at most numberOfMelBins [13] */
    numberOfMfccCoefficients?: number;
    /** frames, 0 turns normalization off [151] */
    mfccNormalizationWindowSize?: number;
    /** dB, 0 or below [-100] */
    noiseFloor?: number;
}
export declare const TfliteModelMicrophoneConfigDefaults: Required<TfliteModelMicrophoneConfig>;
export interface TfliteModelConfig {
    sensorTypes?: TfliteModelConfigSensorType[];
    /** defaults to spectrogram for the microphone, image for the camera, raw data otherwise */
    preprocessing?: TflitePreprocessingType;
    /** 0-1 like TfliteManager.threshold; stored as a whole percent */
    threshold?: number;
    /**
     * ms from the start of one inference to the next once the window is full; 0 (the default) is automatic: the
     * window's length / TfliteInferenceSlicesPerWindow, or as often as capture + inference allow for camera models.
     * The device stretches it when inference takes longer than about 2/3 of it.
     */
    inferenceInterval?: number;
    microphone?: TfliteModelMicrophoneConfig;
    /** keys this SDK doesn't know, kept as is */
    extra?: Record<string, string>;
}
/** Same rules as the firmware: text before the first "key=" (e.g. a file name) is skipped, pairs are split by '_' */
export declare function parseTfliteModelConfigPairs(text: string): [string, string][];
/** Parse a bw_config string (or a model name with key=value pairs) into a TfliteModelConfig */
export declare function parseTfliteModelConfig(text: string): TfliteModelConfig;
/** Serialize a TfliteModelConfig into the bw_config string the firmware parses. Throws on values it can't store. */
export declare function serializeTfliteModelConfig(config: TfliteModelConfig): string;
export interface TfliteModelConfigIssue {
    level: "error" | "warning";
    message: string;
}
export interface TfliteModelConfigSummary {
    /** e.g. 49 frames of MFCC, or 100 motion samples */
    numberOfSamples?: number;
    valuesPerSample?: number;
    /** window length in ms (audio, or motion/pressure when options.sampleRate is given) */
    duration?: number;
    /** ms between inferences the device will use (before any stretching for slow inference); 0 = as often as possible */
    inferenceInterval?: number;
}
export interface TfliteModelConfigValidationOptions {
    /** TfliteManager.sampleRate (ms between motion/pressure samples), for motion/pressure window lengths */
    sampleRate?: number;
}
/**
 * The checks the firmware applies when the model loads / inferencing is enabled, against the model's input size.
 * "error" issues would stop the firmware from enabling inferencing.
 */
export declare function validateTfliteModelConfig(config: TfliteModelConfig, modelInfo?: TfliteModelInfo, options?: TfliteModelConfigValidationOptions): {
    issues: TfliteModelConfigIssue[];
    summary: TfliteModelConfigSummary;
};
/** The model's bw_config as a string, or undefined if it has none */
export declare function getTfliteModelConfigString(model: TfliteModelSource): string | undefined;
/** The model's bw_config, parsed, or undefined if it has none */
export declare function getTfliteModelConfig(model: TfliteModelSource): TfliteModelConfig | undefined;
/**
 * Returns a copy of the model with its bw_config set. Validates against the model's input size first and throws if
 * the firmware would reject the config (pass { validate: false } to skip).
 */
export declare function setTfliteModelConfig(model: TfliteModelSource, config: TfliteModelConfig | string, { validate, sampleRate, }?: {
    validate?: boolean;
} & TfliteModelConfigValidationOptions): ArrayBuffer;
/** For callers that need a copy of the model bytes as an ArrayBuffer (e.g. from a Uint8Array view) */
export declare function tfliteModelToArrayBuffer(model: TfliteModelSource): ArrayBuffer;
