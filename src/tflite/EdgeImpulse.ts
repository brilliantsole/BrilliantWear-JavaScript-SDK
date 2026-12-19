import { createConsole } from "../utils/Console.ts";
import { SensorTypes } from "../sensor/SensorDataManager.ts";
import {
  createTfliteModel,
  TfliteModelMetadata,
  TfliteModelSource,
  TfliteModelValidationOptions,
  TflitePreprocessing,
  TfliteResizeMode,
  TfliteSensorType,
  TfliteSensorTypes,
} from "./TfliteMetadata.ts";

const _console = createConsole("EdgeImpulse", { log: false });

/**
 * Import an Edge Impulse deployment ("Custom block" export: its deployment-metadata.json and trained.tflite) as a model
 * with "bw_tflite" metadata, so the device runs it with the same settings Edge Impulse trained it with.
 */

/** the parts of Edge Impulse's deployment-metadata.json that are used */
export interface EdgeImpulseDeploymentMetadata {
  classes: string[];
  frequency: number;
  sensor?: string;
  project?: { name?: string };
  impulse: {
    inputBlocks: {
      type: string;
      windowSizeMs?: number;
      frequencyHz?: number;
      resizeMode?: string;
      imageWidth?: number;
      imageHeight?: number;
    }[];
    dspBlocks: {
      type: string;
      axes?: string[];
      implementationVersion?: number;
      metadata?: { dspConfig?: { options?: Record<string, unknown>; normalizeData?: string } };
      config?: Record<string, unknown>;
    }[];
    learnBlocks: { type: string; thresholds?: { minConfidenceRating?: number } }[];
  };
}

export interface EdgeImpulseImportOptions extends TfliteModelValidationOptions {
  /** a class (name or output index) whose inferences aren't reported, e.g. "idle" or "noise" */
  idleClass?: string | number;
  /** replaces the project's name */
  name?: string;
  /** replaces the learn block's minimum confidence */
  threshold?: number;
}

/** each adds x, y, z axes ("acceleration.x"...), as the edge-impulse example uploads them */
const motionSensorTypes: TfliteSensorType[] = [
  "acceleration",
  "linearAcceleration",
  "gravity",
  "gyroscope",
  "magnetometer",
  "tiltCompensatedGameRotatedGyroscope",
  "tiltCompensatedGameRotatedLinearAcceleration",
];

const resizeModes: Record<string, TfliteResizeMode> = {
  squash: "squash",
  "fit-short": "fitShortest",
  "fit-shortest": "fitShortest",
  "fit-long": "fitLongest",
  "fit-longest": "fitLongest",
};

function option(options: Record<string, unknown>, ...names: string[]) {
  for (const name of names) {
    if (options[name] != undefined) {
      return options[name];
    }
  }
  return undefined;
}
function numberOption(options: Record<string, unknown>, ...names: string[]) {
  const value = option(options, ...names);
  if (value == undefined) {
    return undefined;
  }
  const number = Number(value);
  _console.assertWithError(
    Number.isFinite(number),
    `Edge Impulse option ${names[0]} isn't a number (${value})`,
  );
  return number;
}
/** seconds (Edge Impulse) to whole ms */
function secondsToMilliseconds(seconds: number | undefined, name: string) {
  if (seconds == undefined) {
    return undefined;
  }
  const milliseconds = Math.round(seconds * 1000);
  _console.assertWithError(
    Math.abs(milliseconds - seconds * 1000) < 1e-6,
    `${name} ${seconds}s isn't a whole number of ms`,
  );
  return milliseconds;
}

/**
 * The "bw_tflite" metadata for an Edge Impulse deployment (deployment-metadata.json, as an object or JSON text).
 * Throws for impulses the device can't run (e.g. spectral analysis, or axes it doesn't send in that order).
 */
export function getEdgeImpulseTfliteMetadata(
  deploymentMetadata: EdgeImpulseDeploymentMetadata | string,
  { idleClass, name, threshold }: Omit<EdgeImpulseImportOptions, keyof TfliteModelValidationOptions> = {},
): TfliteModelMetadata {
  const deployment: EdgeImpulseDeploymentMetadata =
    typeof deploymentMetadata == "string"
      ? JSON.parse(deploymentMetadata)
      : deploymentMetadata;
  const { impulse } = deployment;
  _console.assertWithError(
    impulse?.inputBlocks?.length == 1 && impulse.dspBlocks?.length == 1 && impulse.learnBlocks?.length >= 1,
    "only impulses with one input block, one processing block and a learn block are supported",
  );
  const inputBlock = impulse.inputBlocks[0];
  const dspBlock = impulse.dspBlocks[0];
  const learnBlock = impulse.learnBlocks[0];
  const options: Record<string, unknown> = {
    ...(dspBlock.config ?? {}),
    ...(dspBlock.metadata?.dspConfig?.options ?? {}),
  };
  const normalizeData = dspBlock.metadata?.dspConfig?.normalizeData;
  _console.assertWithError(
    normalizeData == undefined || normalizeData == "none",
    `the processing block's "${normalizeData}" normalization isn't supported`,
  );

  const metadata: TfliteModelMetadata = { sensorTypes: [] };
  metadata.name = name ?? deployment.project?.name;
  metadata.classes = deployment.classes?.slice();
  metadata.task = learnBlock.type.includes("regression") ? "regression" : "classification";
  if (metadata.task == "regression") {
    delete metadata.classes;
  }
  const confidence = threshold ?? learnBlock.thresholds?.minConfidenceRating;
  if (confidence != undefined && metadata.task == "classification") {
    metadata.threshold = confidence;
  }
  if (idleClass != undefined) {
    const index =
      typeof idleClass == "number" ? idleClass : (metadata.classes ?? []).indexOf(idleClass);
    _console.assertWithError(
      index >= 0 && index < (metadata.classes?.length ?? 0),
      `idle class ${idleClass} isn't one of the classes (${metadata.classes?.join(", ")})`,
    );
    metadata.idleClass = index;
  }

  const frequency = inputBlock.frequencyHz ?? deployment.frequency;
  if (inputBlock.windowSizeMs != undefined) {
    metadata.windowDuration = inputBlock.windowSizeMs;
  }
  const dspType = dspBlock.type;
  const version = dspBlock.implementationVersion;

  if (inputBlock.type == "image" || dspType == "image") {
    metadata.sensorTypes = ["camera"];
    metadata.preprocessing = "image";
    delete metadata.windowDuration;
    const channels = String(option(options, "channels") ?? "RGB").toLowerCase();
    metadata.colorDepth = channels == "grayscale" ? "grayscale" : "rgb";
    if (inputBlock.resizeMode) {
      const resizeMode = resizeModes[inputBlock.resizeMode];
      _console.assertWithError(resizeMode, `resize mode "${inputBlock.resizeMode}" isn't supported`);
      metadata.resizeMode = resizeMode;
    }
    return metadata;
  }

  const axes = dspBlock.axes ?? [];
  const isMicrophone =
    deployment.sensor == "microphone" ||
    (axes.length == 1 && ["audio", "microphone"].includes(axes[0].toLowerCase()));
  if (isMicrophone) {
    metadata.sensorTypes = ["microphone"];
    metadata.sampleRate = frequency;
    _console.assertWithError(
      ["raw", "spectrogram", "mfe", "mfcc"].includes(dspType),
      `the "${dspType}" processing block isn't supported for audio (raw, spectrogram, mfe or mfcc)`,
    );
    metadata.preprocessing = dspType as TflitePreprocessing;
    if (dspType == "raw") {
      return metadata;
    }
    if (version != undefined) {
      metadata.preprocessingVersion = version;
    }
    metadata.frameLength = secondsToMilliseconds(numberOption(options, "frame_length"), "frame_length");
    metadata.frameStride = secondsToMilliseconds(numberOption(options, "frame_stride"), "frame_stride");
    metadata.fftLength = numberOption(options, "fft_length");
    if (dspType == "mfe" || dspType == "mfcc") {
      metadata.numberOfFilters = numberOption(options, "num_filters");
      metadata.lowFrequency = numberOption(options, "low_frequency") ?? 0;
      metadata.highFrequency = numberOption(options, "high_frequency") ?? 0;
    }
    if (dspType == "mfcc") {
      metadata.numberOfCoefficients = numberOption(options, "num_cepstral");
      metadata.normalizationWindow = numberOption(options, "win_size");
      metadata.preEmphasis = numberOption(options, "pre_cof");
      metadata.preEmphasisShift = numberOption(options, "pre_shift");
    } else {
      metadata.noiseFloor = numberOption(options, "noise_floor_db");
    }
    return metadata;
  }

  // motion / pressure: axes like "acceleration.x" or "pressure.3", in the order the device sends them
  _console.assertWithError(
    dspType == "raw",
    `the "${dspType}" processing block isn't supported for ${axes.join(", ")} (use "raw")`,
  );
  metadata.preprocessing = "raw";
  const sensorTypes: TfliteSensorType[] = [];
  for (const axis of axes) {
    const sensorType = axis.split(".")[0] as TfliteSensorType;
    _console.assertWithError(
      TfliteSensorTypes.includes(sensorType) && sensorType != "microphone" && sensorType != "camera",
      `axis "${axis}" isn't a motion or pressure sensor axis (like "acceleration.x" or "pressure.0")`,
    );
    if (!sensorTypes.includes(sensorType)) {
      sensorTypes.push(sensorType);
    }
  }
  // the device sends each sensor type's axes together, in sensor type order (x, y, z for motion)
  sensorTypes.sort((a, b) => SensorTypes.indexOf(a) - SensorTypes.indexOf(b));
  const expectedAxes = sensorTypes.flatMap((sensorType) =>
    motionSensorTypes.includes(sensorType)
      ? ["x", "y", "z"].map((component) => `${sensorType}.${component}`)
      : axes.filter((axis) => axis.startsWith(`${sensorType}.`)),
  );
  _console.assertWithError(
    expectedAxes.length == axes.length && expectedAxes.every((axis, index) => axis == axes[index]),
    `the impulse's axes (${axes.join(", ")}) must be every axis of its sensor types, in the order the device sends them (${expectedAxes.join(", ")})`,
  );
  metadata.sensorTypes = sensorTypes;
  _console.assertWithError(frequency > 0, "the impulse has no frequency");
  const sampleInterval = 1000 / frequency;
  _console.assertWithError(
    Number.isInteger(sampleInterval),
    `${frequency}Hz isn't a whole number of ms per sample`,
  );
  metadata.sampleInterval = sampleInterval;
  const scale = numberOption(options, "scale-axes", "scale_axes");
  if (scale != undefined && scale != 1) {
    metadata.sensorScales = Object.fromEntries(sensorTypes.map((sensorType) => [sensorType, scale]));
  }
  return metadata;
}

/**
 * The trained model (trained.tflite from Edge Impulse's "Custom block" export) with "bw_tflite" metadata from its
 * deployment-metadata.json, ready for uploadTfliteModel. Validates it like createTfliteModel (pass the device's
 * information to check against what it supports).
 */
export function importEdgeImpulseModel(
  deploymentMetadata: EdgeImpulseDeploymentMetadata | string,
  model: TfliteModelSource,
  { idleClass, name, threshold, ...validationOptions }: EdgeImpulseImportOptions = {},
): ArrayBuffer {
  const metadata = getEdgeImpulseTfliteMetadata(deploymentMetadata, { idleClass, name, threshold });
  _console.log("Edge Impulse metadata", metadata);
  return createTfliteModel(model, metadata, validationOptions);
}
