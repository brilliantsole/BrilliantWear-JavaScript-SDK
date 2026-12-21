import { createLogger } from "../utils/Logger.ts";
import { textDecoder, textEncoder } from "../utils/Text.ts";
import { SensorType, readSensorType, serializeSensorType } from "../sensor/SensorDataManager.ts";

const logger = createLogger("TfliteMetadata", { log: false });

/**
 * Read and write a .tflite model's metadata, including the "bw_tflite" entry that describes how the device runs the
 * model (sensor types, sample rate, preprocessing, classes and defaults), so it doesn't have to be set separately.
 *
 * Writing doesn't re-serialize the model: a small block holding a new root table and new buffers/metadata vectors is
 * placed in front of the original bytes, which stay untouched and keep their 16-byte alignment.
 */

// MARK: - CONSTANTS

/** Text payloads are zero-padded to at least this many bytes so later edits can be made in place */
export const TfliteMetadataMinCapacity = 128;
/** The firmware supports 1 to TFLITE_MODEL_MAX_NUMBER_OF_CLASSES outputs */
export const TfliteMaxNumberOfOutputs = 10;
/** With an automatic inferenceInterval the model runs this many times per window (tflite.cpp TFLITE_INFERENCE_SLICES_PER_WINDOW) */
export const TfliteInferenceSlicesPerWindow = 4;

export const TfliteTasks = ["classification", "regression"] as const;
export type TfliteTask = (typeof TfliteTasks)[number];

/** Sensor types a model can use (a device may support fewer, see TfliteInformation.sensorTypes) */
export const TfliteSensorTypes = [
  "pressure",
  "pressureRaw",
  "pressureTotal",
  "pressureCenter",
  "acceleration",
  "linearAcceleration",
  "gyroscope",
  "magnetometer",
  "microphone",
  "camera",
  "gravity",
  "levelGyroscope",
  "levelLinearAcceleration",
] as const satisfies readonly SensorType[];
export type TfliteSensorType = (typeof TfliteSensorTypes)[number];

const FILE_IDENTIFIER = "TFL3";
// field indices from tensorflow/lite/schema/schema.fbs
const MODEL_VERSION = 0; // uint32, the only scalar field of Model; every other known field is an offset
const MODEL_OPERATOR_CODES = 1;
const MODEL_SUBGRAPHS = 2;
const MODEL_BUFFERS = 4;
const MODEL_METADATA = 6;
const MODEL_KNOWN_FIELD_COUNT = 10;
const OPERATOR_CODE_DEPRECATED_BUILTIN_CODE = 0;
const OPERATOR_CODE_BUILTIN_CODE = 3;
const METADATA_NAME = 0;
const METADATA_BUFFER = 1;
const BUFFER_DATA = 0;
const SUBGRAPH_TENSORS = 0;
const SUBGRAPH_INPUTS = 1;
const SUBGRAPH_OUTPUTS = 2;
const TENSOR_SHAPE = 0;
const TENSOR_TYPE = 1;
const TENSOR_NAME = 3;
const TENSOR_QUANTIZATION = 4;
const QUANTIZATION_SCALE = 2;
const QUANTIZATION_ZERO_POINT = 3;

export const TfliteTensorTypes = [
  "float32",
  "float16",
  "int32",
  "uint8",
  "int64",
  "string",
  "bool",
  "int16",
  "complex64",
  "int8",
  "float64",
  "complex128",
  "uint64",
  "resource",
  "variant",
  "uint32",
  "uint16",
  "int4",
  "bfloat16",
  "int2",
  "uint4",
  "float8_e4m3fn",
  "float8_e5m2",
] as const;
export type TfliteTensorType = (typeof TfliteTensorTypes)[number] | "unknown";

export type TfliteModelSource = ArrayBuffer | ArrayBufferView;

// MARK: - FLATBUFFER READING

function toBytes(source: TfliteModelSource | string): Uint8Array {
  if (typeof source == "string") {
    return textEncoder.encode(source);
  }
  if (source instanceof ArrayBuffer) {
    return new Uint8Array(source);
  }
  return new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
}
function viewOf(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}
function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}
function decodeText(bytes: Uint8Array): string {
  return textDecoder.decode(bytes);
}

interface FlatbufferTable {
  pos: number;
  numberOfFields: number;
  /** absolute position of a field, or 0 when absent */
  fieldPos(index: number): number;
}
function readTable(view: DataView, tablePos: number): FlatbufferTable {
  const vtablePos = tablePos - view.getInt32(tablePos, true);
  const numberOfFields = (view.getUint16(vtablePos, true) - 4) >> 1;
  return {
    pos: tablePos,
    numberOfFields,
    fieldPos(index: number) {
      if (index >= numberOfFields) {
        return 0;
      }
      const offset = view.getUint16(vtablePos + 4 + 2 * index, true);
      return offset ? tablePos + offset : 0;
    },
  };
}
const deref = (view: DataView, pos: number) => pos + view.getUint32(pos, true);
function readVector(view: DataView, fieldPos: number) {
  if (!fieldPos) {
    return undefined;
  }
  const vectorPos = deref(view, fieldPos);
  return { pos: vectorPos + 4, length: view.getUint32(vectorPos, true) };
}
function readTableVector(view: DataView, fieldPos: number) {
  const vector = readVector(view, fieldPos);
  const tables: number[] = [];
  if (vector) {
    for (let index = 0; index < vector.length; index++) {
      tables.push(deref(view, vector.pos + 4 * index));
    }
  }
  return tables;
}
function readString(view: DataView, bytes: Uint8Array, fieldPos: number) {
  const vector = readVector(view, fieldPos);
  return vector
    ? decodeText(bytes.subarray(vector.pos, vector.pos + vector.length))
    : undefined;
}
function readInt32Vector(view: DataView, fieldPos: number) {
  const vector = readVector(view, fieldPos);
  const values: number[] = [];
  if (vector) {
    for (let index = 0; index < vector.length; index++) {
      values.push(view.getInt32(vector.pos + 4 * index, true));
    }
  }
  return values;
}

interface ParsedModel {
  view: DataView;
  model: FlatbufferTable;
  buffers: number[];
  metadata: { tablePos: number; name?: string; bufferIndex: number }[];
}
function parseModel(bytes: Uint8Array): ParsedModel {
  logger.assertWithError(
    bytes.byteLength >= 8 &&
      decodeText(bytes.subarray(4, 8)) == FILE_IDENTIFIER,
    `not a .tflite model (missing "${FILE_IDENTIFIER}" file identifier)`,
  );
  const view = viewOf(bytes);
  const model = readTable(view, deref(view, 0));
  const buffers = readTableVector(view, model.fieldPos(MODEL_BUFFERS));
  const metadata = readTableVector(view, model.fieldPos(MODEL_METADATA)).map(
    (tablePos) => {
      const table = readTable(view, tablePos);
      const bufferFieldPos = table.fieldPos(METADATA_BUFFER);
      return {
        tablePos,
        name: readString(view, bytes, table.fieldPos(METADATA_NAME)),
        bufferIndex: bufferFieldPos ? view.getUint32(bufferFieldPos, true) : 0,
      };
    },
  );
  return { view, model, buffers, metadata };
}
function bufferData(view: DataView, bufferTablePos: number) {
  return readVector(
    view,
    readTable(view, bufferTablePos).fieldPos(BUFFER_DATA),
  );
}

// MARK: - METADATA

/** Names of every metadata entry in the model (the converter adds its own, e.g. "min_runtime_version") */
export function listTfliteMetadata(model: TfliteModelSource): string[] {
  return parseModel(toBytes(model)).metadata.map((entry) => entry.name ?? "");
}

/** Payload of a metadata entry up to its first zero byte, or undefined if the model doesn't have it */
export function getTfliteMetadata(
  model: TfliteModelSource,
  name: string,
): Uint8Array | undefined {
  const bytes = toBytes(model);
  const { view, buffers, metadata } = parseModel(bytes);
  const entry = metadata.find((m) => m.name == name);
  if (!entry || entry.bufferIndex >= buffers.length) {
    return undefined;
  }
  const data = bufferData(view, buffers[entry.bufferIndex]);
  if (!data) {
    return new Uint8Array(0);
  }
  const payload = bytes.subarray(data.pos, data.pos + data.length);
  const end = payload.indexOf(0);
  return payload.slice(0, end == -1 ? payload.length : end);
}
/** The whole payload of a metadata entry (binary entries like "bw_tflite"), or undefined if the model doesn't have it */
export function getTfliteMetadataBytes(
  model: TfliteModelSource,
  name: string,
): Uint8Array | undefined {
  const bytes = toBytes(model);
  const { view, buffers, metadata } = parseModel(bytes);
  const entry = metadata.find((m) => m.name == name);
  if (!entry || entry.bufferIndex >= buffers.length) {
    return undefined;
  }
  const data = bufferData(view, buffers[entry.bufferIndex]);
  return data ? bytes.slice(data.pos, data.pos + data.length) : new Uint8Array(0);
}
export function getTfliteMetadataString(
  model: TfliteModelSource,
  name: string,
): string | undefined {
  const payload = getTfliteMetadata(model, name);
  return payload == undefined ? undefined : decodeText(payload);
}

/**
 * Returns a new model whose metadata entry `name` holds `payload` (which can't contain zero bytes).
 * Updates in place when the existing entry has room; otherwise adds a header block in front of the original bytes.
 */
export function setTfliteMetadata(
  model: TfliteModelSource,
  name: string,
  payload: string | TfliteModelSource,
  minCapacity: number = TfliteMetadataMinCapacity,
): ArrayBuffer {
  const payloadBytes = toBytes(payload);
  logger.assertWithError(
    !payloadBytes.includes(0),
    "metadata payload can't contain zero bytes",
  );
  return writeTfliteMetadata(model, name, payloadBytes, minCapacity, false);
}
/**
 * Returns a new model whose metadata entry `name` holds exactly `payload` (any bytes, unpadded), for binary entries
 * like "bw_tflite"
 */
export function setTfliteMetadataBytes(
  model: TfliteModelSource,
  name: string,
  payload: TfliteModelSource,
): ArrayBuffer {
  const payloadBytes = toBytes(payload);
  return writeTfliteMetadata(model, name, payloadBytes, 0, true);
}
function writeTfliteMetadata(
  model: TfliteModelSource,
  name: string,
  payloadBytes: Uint8Array,
  minCapacity: number,
  isExactLength: boolean,
): ArrayBuffer {
  const original = toBytes(model);
  const { view, model: modelTable, buffers, metadata } = parseModel(original);

  const existing = metadata.find((m) => m.name == name);
  if (existing && existing.bufferIndex < buffers.length) {
    const data = bufferData(view, buffers[existing.bufferIndex]);
    // binary entries are only updated in place when they keep their length, since there's no end marker
    if (
      data &&
      (isExactLength
        ? data.length == payloadBytes.length
        : data.length >= payloadBytes.length)
    ) {
      logger.log(`updating "${name}" in place`);
      const result = original.slice();
      result.set(payloadBytes, data.pos);
      result.fill(0, data.pos + payloadBytes.length, data.pos + data.length);
      return result.buffer;
    }
  }

  for (
    let index = MODEL_KNOWN_FIELD_COUNT;
    index < modelTable.numberOfFields;
    index++
  ) {
    logger.assertWithError(
      !modelTable.fieldPos(index),
      `unsupported .tflite schema (unknown Model field ${index})`,
    );
  }

  const nameBytes = textEncoder.encode(name);
  const capacity = Math.max(minCapacity, payloadBytes.length);
  const newBufferIndex = buffers.length;

  const block = new Uint8Array(
    256 +
      4 * (buffers.length + metadata.length + 2) +
      nameBytes.length +
      capacity +
      64,
  );
  const out = viewOf(block);
  let pos = 8;
  const align = (n: number, extra = 0) => {
    while ((pos + extra) % n != 0) pos++;
  };
  /** [position, absolute target in the original model], resolved once the block size is known */
  const patches: [number, number][] = [];
  const offsetTo = (at: number, target: number) =>
    out.setUint32(at, target - at, true);

  block.set(textEncoder.encode(FILE_IDENTIFIER), 4);

  // Model vtable + table: every original field, with buffers and metadata replaced
  const numberOfFields = Math.max(
    modelTable.numberOfFields,
    MODEL_METADATA + 1,
  );
  const present: number[] = [];
  for (let index = 0; index < numberOfFields; index++) {
    if (
      index == MODEL_BUFFERS ||
      index == MODEL_METADATA ||
      modelTable.fieldPos(index)
    ) {
      present.push(index);
    }
  }
  align(2);
  const modelVtablePos = pos;
  out.setUint16(pos, 4 + 2 * numberOfFields, true);
  out.setUint16(pos + 2, 4 + 4 * present.length, true);
  for (let index = 0; index < numberOfFields; index++) {
    const slot = present.indexOf(index);
    out.setUint16(pos + 4 + 2 * index, slot == -1 ? 0 : 4 + 4 * slot, true);
  }
  pos += 4 + 2 * numberOfFields;
  align(4);
  const modelTablePos = pos;
  out.setInt32(pos, modelTablePos - modelVtablePos, true);
  const modelFieldPos: Record<number, number> = {};
  present.forEach(
    (index, slot) => (modelFieldPos[index] = modelTablePos + 4 + 4 * slot),
  );
  pos += 4 + 4 * present.length;
  out.setUint32(0, modelTablePos, true); // root offset

  for (const index of present) {
    if (index == MODEL_BUFFERS || index == MODEL_METADATA) {
      continue;
    }
    const oldFieldPos = modelTable.fieldPos(index);
    if (index == MODEL_VERSION) {
      out.setUint32(
        modelFieldPos[index],
        view.getUint32(oldFieldPos, true),
        true,
      );
    } else {
      patches.push([modelFieldPos[index], deref(view, oldFieldPos)]);
    }
  }

  // metadata vector: original entries (minus a replaced one) + the new entry
  const keptMetadata = metadata.filter((m) => m.name != name);
  align(4);
  offsetTo(modelFieldPos[MODEL_METADATA], pos);
  out.setUint32(pos, keptMetadata.length + 1, true);
  pos += 4;
  keptMetadata.forEach((m, index) =>
    patches.push([pos + 4 * index, m.tablePos]),
  );
  const newMetadataEntryPos = pos + 4 * keptMetadata.length;
  pos += 4 * (keptMetadata.length + 1);

  // buffers vector: original buffers + the new one
  offsetTo(modelFieldPos[MODEL_BUFFERS], pos);
  out.setUint32(pos, buffers.length + 1, true);
  pos += 4;
  buffers.forEach((tablePos, index) =>
    patches.push([pos + 4 * index, tablePos]),
  );
  const newBufferEntryPos = pos + 4 * buffers.length;
  pos += 4 * (buffers.length + 1);

  // new Metadata table { name, buffer }
  align(2);
  const metadataVtablePos = pos;
  out.setUint16(pos, 8, true);
  out.setUint16(pos + 2, 12, true);
  out.setUint16(pos + 4, 4, true);
  out.setUint16(pos + 6, 8, true);
  pos += 8;
  align(4);
  const metadataTablePos = pos;
  out.setInt32(pos, metadataTablePos - metadataVtablePos, true);
  out.setUint32(pos + 8, newBufferIndex, true);
  offsetTo(newMetadataEntryPos, metadataTablePos);
  pos += 12;

  // new Buffer table { data }
  align(2);
  const bufferVtablePos = pos;
  out.setUint16(pos, 6, true);
  out.setUint16(pos + 2, 8, true);
  out.setUint16(pos + 4, 4, true);
  pos += 6;
  align(4);
  const bufferTablePos = pos;
  out.setInt32(pos, bufferTablePos - bufferVtablePos, true);
  offsetTo(newBufferEntryPos, bufferTablePos);
  pos += 8;

  // name string (zero-terminated, as FlatBuffers strings are)
  align(4);
  offsetTo(metadataTablePos + 4, pos);
  out.setUint32(pos, nameBytes.length, true);
  block.set(nameBytes, pos + 4);
  pos += 4 + nameBytes.length + 1;

  // data vector, 16-byte aligned like the schema's force_align: 16 on Buffer.data
  align(16, 4);
  offsetTo(bufferTablePos + 4, pos);
  out.setUint32(pos, capacity, true);
  block.set(payloadBytes, pos + 4); // the rest of the capacity stays zero
  pos += 4 + capacity;

  // pad to a multiple of 16 so the original model keeps its alignment
  align(16);
  const blockSize = pos;
  for (const [at, oldTarget] of patches) {
    out.setUint32(at, blockSize + oldTarget - at, true);
  }

  const result = new Uint8Array(blockSize + original.byteLength);
  result.set(block.subarray(0, blockSize), 0);
  result.set(original, blockSize);
  logger.log(`added "${name}" (${blockSize} byte header block)`);
  return result.buffer;
}

// MARK: - MODEL INFO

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
  /** the builtin operator codes the model uses (tflite's BuiltinOperator; 32 is a custom op) */
  operators: number[];
  metadata: { name: string; byteLength: number }[];
  numberOfBuffers: number;
}

/** Input/output tensors (of the first subgraph) and metadata entries */
export function getTfliteModelInfo(model: TfliteModelSource): TfliteModelInfo {
  const bytes = toBytes(model);
  const { view, model: modelTable, buffers, metadata } = parseModel(bytes);
  const info: TfliteModelInfo = {
    inputs: [],
    outputs: [],
    operators: readTableVector(view, modelTable.fieldPos(MODEL_OPERATOR_CODES))
      .map((operatorCodePos) => {
        const operatorCode = readTable(view, operatorCodePos);
        const deprecatedPos = operatorCode.fieldPos(
          OPERATOR_CODE_DEPRECATED_BUILTIN_CODE,
        );
        const builtinPos = operatorCode.fieldPos(OPERATOR_CODE_BUILTIN_CODE);
        // newer converters set builtin_code; older ones only deprecated_builtin_code (int8)
        return Math.max(
          deprecatedPos ? view.getInt8(deprecatedPos) : 0,
          builtinPos ? view.getInt32(builtinPos, true) : 0,
        );
      })
      .filter((code, index, codes) => codes.indexOf(code) == index),
    numberOfBuffers: buffers.length,
    metadata: metadata.map((m) => {
      const data =
        m.bufferIndex < buffers.length
          ? bufferData(view, buffers[m.bufferIndex])
          : undefined;
      return { name: m.name ?? "", byteLength: data?.length ?? 0 };
    }),
  };

  const subgraphPos = readTableVector(
    view,
    modelTable.fieldPos(MODEL_SUBGRAPHS),
  )[0];
  if (subgraphPos == undefined) {
    return info;
  }
  const subgraph = readTable(view, subgraphPos);
  const tensors = readTableVector(view, subgraph.fieldPos(SUBGRAPH_TENSORS));
  const readTensor = (index: number): TfliteTensorInfo => {
    const tensor = readTable(view, tensors[index]);
    const typeFieldPos = tensor.fieldPos(TENSOR_TYPE);
    const shape = readInt32Vector(view, tensor.fieldPos(TENSOR_SHAPE));
    const tensorInfo: TfliteTensorInfo = {
      name:
        readString(view, bytes, tensor.fieldPos(TENSOR_NAME)) ??
        `tensor ${index}`,
      shape,
      type:
        TfliteTensorTypes[typeFieldPos ? view.getInt8(typeFieldPos) : 0] ??
        "unknown",
      count: shape.reduce(
        (count, dimension) => count * Math.max(dimension, 1),
        1,
      ),
    };
    const quantizationFieldPos = tensor.fieldPos(TENSOR_QUANTIZATION);
    if (quantizationFieldPos) {
      const quantization = readTable(view, deref(view, quantizationFieldPos));
      const scale = readVector(view, quantization.fieldPos(QUANTIZATION_SCALE));
      const zeroPoint = readVector(
        view,
        quantization.fieldPos(QUANTIZATION_ZERO_POINT),
      );
      if (scale?.length) tensorInfo.scale = view.getFloat32(scale.pos, true);
      if (zeroPoint?.length)
        tensorInfo.zeroPoint = Number(view.getBigInt64(zeroPoint.pos, true));
    }
    return tensorInfo;
  };
  info.inputs = readInt32Vector(view, subgraph.fieldPos(SUBGRAPH_INPUTS)).map(
    readTensor,
  );
  info.outputs = readInt32Vector(view, subgraph.fieldPos(SUBGRAPH_OUTPUTS)).map(
    readTensor,
  );
  return info;
}

// MARK: - BW_TFLITE METADATA

/** the metadata entry the firmware reads when a model loads */
export const TfliteModelMetadataName = "bw_tflite";
export const TfliteModelMetadataVersion = 1;
/** the firmware's TFLITE_MODEL_METADATA_MAX_LENGTH (without the version byte) */
export const TfliteModelMetadataMaxLength = 512;

/** "bw_tflite" entries, in the firmware's TfliteModelMetadataType order */
export const TfliteModelMetadataTypes = [
  "name",
  "task",
  "classes",
  "idleClass",
  "sensorTypes",
  "sampleInterval",
  "sampleRate",
  "windowDuration",
  "sensorScales",
  "preprocessing",
  "preprocessingVersion",
  "frameLength",
  "frameStride",
  "fftLength",
  "numberOfFilters",
  "numberOfCoefficients",
  "lowFrequency",
  "highFrequency",
  "normalizationWindow",
  "preEmphasis",
  "preEmphasisShift",
  "noiseFloor",
  "colorDepth",
  "resizeMode",
  "threshold",
  "inferenceInterval",
  "captureDelay",
] as const;
export type TfliteModelMetadataType = (typeof TfliteModelMetadataTypes)[number];

/**
 * How the model's input is made. "raw" is the sensor data itself (motion, pressure, or audio samples), "image" is the
 * camera's picture resized to the input, and "spectrogram" / "mfe" / "mfcc" are Edge Impulse's audio features.
 */
export const TflitePreprocessings = [
  "raw",
  "image",
  "spectrogram",
  "mfe",
  "mfcc",
] as const;
export type TflitePreprocessing = (typeof TflitePreprocessings)[number];

export const TfliteColorDepths = ["rgb", "grayscale"] as const;
export type TfliteColorDepth = (typeof TfliteColorDepths)[number];

/** how the camera's picture is fit to the model's input (Edge Impulse's resize modes) */
export const TfliteResizeModes = [
  /** stretched to the input's size */
  "squash",
  /** cropped to the input's aspect ratio */
  "fitShortest",
  /** fit inside the input, with black bars */
  "fitLongest",
] as const;
export type TfliteResizeMode = (typeof TfliteResizeModes)[number];

/** the device's model status: "ready", or why the model couldn't be used */
export const TfliteStatuses = [
  "noModel",
  "ready",
  /** not a .tflite model the device can read (schema, input or output types) */
  "invalidModel",
  /** the model has no "bw_tflite" metadata (create it with createTfliteModel) */
  "noMetadata",
  /** unknown version, malformed or out-of-range values, or missing required values */
  "invalidMetadata",
  /** a sensor type the device doesn't have, or a combination it can't run */
  "unsupportedSensorType",
  /** a sample interval or microphone sample rate the device can't use */
  "unsupportedSampleRate",
  /** a preprocessing type, version or setting (fft length, resize mode...) the device can't do */
  "unsupportedPreprocessing",
  /** an operator the device's firmware doesn't include */
  "unsupportedOperator",
  /** the model's tensors don't fit in the device's memory for models */
  "arenaTooSmall",
  /** the metadata doesn't add up to the model's input */
  "inputMismatch",
  /** the classes / task don't match the model's output */
  "outputMismatch",
] as const;
export type TfliteStatus = (typeof TfliteStatuses)[number];

/**
 * Everything the device needs to run a model, stored in the model as its "bw_tflite" metadata.
 * Values are in the units the SDK reports sensor data in (and Edge Impulse receives it in).
 */
export interface TfliteModelMetadata {
  name?: string;
  /** "classification" by default */
  task?: TfliteTask;
  /** names for the model's outputs, in order (one per output) */
  classes?: string[];
  /** index of an output whose inference isn't reported (classification), e.g. an "idle" or "noise" class */
  idleClass?: number;
  /** the camera or microphone alone, or motion sensor types, or pressure types (pressure, pressureRaw, pressureTotal, pressureCenter) */
  sensorTypes: TfliteSensorType[];
  /** ms between motion / pressure samples (a multiple of 5) */
  sampleInterval?: number;
  /** microphone sample rate in Hz (8000 or 16000) */
  sampleRate?: number;
  /** ms of data the model looks at. Checked against the model's input, and for audio features it's Edge Impulse's window (which can be a bit longer than its frames) */
  windowDuration?: number;
  /** multiplies each sensor type's data before it goes to the model (1 by default) */
  sensorScales?: Partial<Record<TfliteSensorType, number>>;
  /** required for the microphone; "image" for the camera and "raw" otherwise by default */
  preprocessing?: TflitePreprocessing;
  /** Edge Impulse's implementation version of the audio features (the latest the device supports by default) */
  preprocessingVersion?: number;
  /** ms (spectrogram, mfe, mfcc) */
  frameLength?: number;
  /** ms, at most frameLength (spectrogram, mfe, mfcc) */
  frameStride?: number;
  /** a power of 2 (spectrogram, mfe, mfcc) */
  fftLength?: number;
  /** mel filters (mfe, mfcc) */
  numberOfFilters?: number;
  /** cepstral coefficients (mfcc) */
  numberOfCoefficients?: number;
  /** Hz (mfe, mfcc) */
  lowFrequency?: number;
  /** Hz, 0 for half the sample rate (mfe, mfcc; 0 by default) */
  highFrequency?: number;
  /** frames of mean and variance normalization, 0 for none (mfcc) */
  normalizationWindow?: number;
  /** 0-1 (mfcc) */
  preEmphasis?: number;
  /** only 1 is supported (mfcc) */
  preEmphasisShift?: number;
  /** dB, 0 or below (spectrogram, mfe) */
  noiseFloor?: number;
  /** checked against the model's input (camera) */
  colorDepth?: TfliteColorDepth;
  /** "fitShortest" by default (camera) */
  resizeMode?: TfliteResizeMode;
  /** default TfliteConfiguration.threshold (0 by default) */
  threshold?: number;
  /** default TfliteConfiguration.inferenceInterval in ms (0, automatic, by default) */
  inferenceInterval?: number;
  /** default TfliteConfiguration.captureDelay in ms (0 by default) */
  captureDelay?: number;
}

/** what the device can run (its getTfliteInformation reply) */
export interface TfliteInformation {
  /** bytes; 0 when the device can't run models */
  maxModelLength: number;
  /** bytes of memory for the model's tensors */
  arenaSize: number;
  sensorTypes: TfliteSensorType[];
  /** audio feature versions (raw and image list 0-255) */
  preprocessings: {
    preprocessing: TflitePreprocessing;
    minVersion: number;
    maxVersion: number;
  }[];
  fftLengths: number[];
  maxClasses: number;
  /** tflite BuiltinOperator codes */
  operators: number[];
  resizeModes: TfliteResizeMode[];
  maxMetadataLength: number;
}

const metadataValueFormats: Partial<
  Record<TfliteModelMetadataType, "u8" | "u16" | "i16" | "u32" | "f32">
> = {
  task: "u8",
  idleClass: "u8",
  preprocessing: "u8",
  preprocessingVersion: "u8",
  preEmphasisShift: "u8",
  colorDepth: "u8",
  resizeMode: "u8",
  sampleInterval: "u16",
  windowDuration: "u16",
  frameLength: "u16",
  frameStride: "u16",
  fftLength: "u16",
  numberOfFilters: "u16",
  numberOfCoefficients: "u16",
  lowFrequency: "u16",
  highFrequency: "u16",
  normalizationWindow: "u16",
  inferenceInterval: "u16",
  captureDelay: "u16",
  noiseFloor: "i16",
  sampleRate: "u32",
  preEmphasis: "f32",
  threshold: "f32",
};
const formatSizes = { u8: 1, u16: 2, i16: 2, u32: 4, f32: 4 };
const formatRanges = {
  u8: [0, 255],
  u16: [0, 65535],
  i16: [-32768, 32767],
  u32: [0, 4294967295],
};

const tflitePressureSensorTypes: readonly TfliteSensorType[] = ["pressure", "pressureRaw", "pressureTotal", "pressureCenter"];

/** a sensor type's bytes (its number, see SensorTypeIds) */
function sensorTypeToBytes(sensorType: TfliteSensorType) {
  logger.assertEnumWithError(TfliteSensorTypes, sensorType);
  return serializeSensorType(sensorType);
}
/** the sensor type at offset, and where what follows starts */
function readTfliteSensorType(view: DataView, offset: number) {
  const { sensorType, id, byteOffset } = readSensorType(view, offset);
  logger.assertWithError(
    TfliteSensorTypes.includes(sensorType as TfliteSensorType),
    `sensor type ${id} isn't a model sensor type`,
  );
  return { sensorType: sensorType as TfliteSensorType, byteOffset };
}

/** Writes a type-length-value list ([type, length, value]...) */
export function serializeTypeLengthValues(
  entries: [type: number, value: Uint8Array][],
) {
  const length = entries.reduce((sum, [, value]) => sum + 2 + value.length, 0);
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const [type, value] of entries) {
    logger.assertWithError(
      value.length <= 255,
      `entry ${type} is too long (${value.length} bytes, max 255)`,
    );
    bytes[offset++] = type;
    bytes[offset++] = value.length;
    bytes.set(value, offset);
    offset += value.length;
  }
  return bytes;
}
/** Reads a type-length-value list; throws if an entry overruns it */
export function parseTypeLengthValues(bytes: Uint8Array) {
  const entries: [type: number, value: Uint8Array][] = [];
  let offset = 0;
  while (offset < bytes.length) {
    logger.assertWithError(
      offset + 2 <= bytes.length && offset + 2 + bytes[offset + 1] <= bytes.length,
      `entry at ${offset} overruns the ${bytes.length} bytes`,
    );
    const length = bytes[offset + 1];
    entries.push([bytes[offset], bytes.slice(offset + 2, offset + 2 + length)]);
    offset += 2 + length;
  }
  return entries;
}

/**
 * The "bw_tflite" bytes for the metadata ([version][type, length, value]...). Throws on values the format can't hold;
 * validateTfliteModel checks whether a device can use them.
 */
export function serializeTfliteModelMetadata(
  metadata: TfliteModelMetadata,
): Uint8Array {
  const entries: [number, Uint8Array][] = [];
  const add = (type: TfliteModelMetadataType, value: Uint8Array) =>
    entries.push([TfliteModelMetadataTypes.indexOf(type), value]);
  const addNumber = (type: TfliteModelMetadataType, value: number) => {
    const format = metadataValueFormats[type]!;
    logger.assertWithError(
      typeof value == "number" && Number.isFinite(value),
      `${type} must be a number (got ${value})`,
    );
    if (format != "f32") {
      const [min, max] = formatRanges[format];
      logger.assertWithError(
        Number.isInteger(value) && value >= min && value <= max,
        `${type} must be a whole number from ${min} to ${max} (got ${value})`,
      );
    }
    const view = new DataView(new ArrayBuffer(formatSizes[format]));
    switch (format) {
      case "u8":
        view.setUint8(0, value);
        break;
      case "u16":
        view.setUint16(0, value, true);
        break;
      case "i16":
        view.setInt16(0, value, true);
        break;
      case "u32":
        view.setUint32(0, value, true);
        break;
      case "f32":
        view.setFloat32(0, value, true);
        break;
    }
    add(type, new Uint8Array(view.buffer));
  };
  const enumIndex = <T extends string>(
    type: TfliteModelMetadataType,
    values: readonly T[],
    value: T,
  ) => {
    logger.assertWithError(
      values.includes(value),
      `${type} must be one of ${values.join(", ")} (got ${value})`,
    );
    return values.indexOf(value);
  };

  for (const type of TfliteModelMetadataTypes) {
    const value = metadata[type];
    if (value == undefined) {
      continue;
    }
    switch (type) {
      case "name":
        add(type, textEncoder.encode(value as string));
        break;
      case "task":
        addNumber(type, enumIndex(type, TfliteTasks, value as TfliteTask));
        break;
      case "classes":
        {
          const classes = value as string[];
          logger.assertWithError(
            Array.isArray(classes) &&
              classes.every((name) => typeof name == "string" && !name.includes("\0")),
            "classes must be strings (without \\0)",
          );
          add(type, textEncoder.encode(classes.join("\0")));
        }
        break;
      case "sensorTypes":
        add(
          type,
          Uint8Array.from(
            (value as TfliteSensorType[]).flatMap((sensorType) =>
              sensorTypeToBytes(sensorType),
            ),
          ),
        );
        break;
      case "sensorScales":
        {
          const scales = Object.entries(
            value as Partial<Record<TfliteSensorType, number>>,
          ).filter(([, scale]) => scale != undefined);
          // [sensorType][scale f32] each
          const bytes: number[] = [];
          scales.forEach(([sensorType, scale]) => {
            logger.assertWithError(
              Number.isFinite(scale),
              `sensorScales.${sensorType} must be a number`,
            );
            const scaleView = new DataView(new ArrayBuffer(4));
            scaleView.setFloat32(0, scale!, true);
            bytes.push(
              ...sensorTypeToBytes(sensorType as TfliteSensorType),
              ...new Uint8Array(scaleView.buffer),
            );
          });
          add(type, Uint8Array.from(bytes));
        }
        break;
      case "preprocessing":
        addNumber(
          type,
          enumIndex(type, TflitePreprocessings, value as TflitePreprocessing),
        );
        break;
      case "colorDepth":
        addNumber(type, enumIndex(type, TfliteColorDepths, value as TfliteColorDepth));
        break;
      case "resizeMode":
        addNumber(type, enumIndex(type, TfliteResizeModes, value as TfliteResizeMode));
        break;
      default:
        addNumber(type, value as number);
        break;
    }
  }
  const values = serializeTypeLengthValues(entries);
  logger.assertWithError(
    values.length <= TfliteModelMetadataMaxLength,
    `the metadata is ${values.length} bytes (max ${TfliteModelMetadataMaxLength}) - shorten the name or class names`,
  );
  const bytes = new Uint8Array(1 + values.length);
  bytes[0] = TfliteModelMetadataVersion;
  bytes.set(values, 1);
  return bytes;
}

/**
 * Parses "bw_tflite" bytes. With hasVersion false, the bytes are the entries alone (as the device reports them).
 * Unknown entries are skipped.
 */
export function parseTfliteModelMetadata(
  bytes: Uint8Array,
  hasVersion = true,
): TfliteModelMetadata {
  if (hasVersion) {
    logger.assertWithError(
      bytes.length >= 1 && bytes[0] == TfliteModelMetadataVersion,
      `unsupported ${TfliteModelMetadataName} version ${bytes[0]} (expected ${TfliteModelMetadataVersion})`,
    );
    bytes = bytes.subarray(1);
  }
  const metadata: TfliteModelMetadata = { sensorTypes: [] };
  const record = metadata as unknown as Record<string, unknown>;
  for (const [typeEnum, value] of parseTypeLengthValues(bytes)) {
    const type = TfliteModelMetadataTypes[typeEnum];
    if (!type) {
      logger.log(`skipping unknown metadata type ${typeEnum}`);
      continue;
    }
    const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
    const format = metadataValueFormats[type];
    if (format) {
      logger.assertWithError(
        value.length == formatSizes[format],
        `${type} has ${value.length} bytes (expected ${formatSizes[format]})`,
      );
    }
    switch (type) {
      case "name":
        metadata.name = textDecoder.decode(value);
        break;
      case "classes":
        metadata.classes = textDecoder.decode(value).split("\0");
        break;
      case "sensorTypes":
        metadata.sensorTypes = [];
        for (let offset = 0; offset < view.byteLength; ) {
          const { sensorType, byteOffset } = readTfliteSensorType(view, offset);
          metadata.sensorTypes.push(sensorType);
          offset = byteOffset;
        }
        break;
      case "sensorScales":
        {
          const sensorScales: Partial<Record<TfliteSensorType, number>> = {};
          for (let offset = 0; offset < view.byteLength; ) {
            const { sensorType, byteOffset } = readTfliteSensorType(view, offset);
            logger.assertWithError(
              byteOffset + 4 <= view.byteLength,
              "sensorScales must be [sensorType, float32] pairs",
            );
            sensorScales[sensorType] = Number(view.getFloat32(byteOffset, true).toPrecision(7));
            offset = byteOffset + 4;
          }
          metadata.sensorScales = sensorScales;
        }
        break;
      case "task":
        metadata.task = TfliteTasks[view.getUint8(0)];
        break;
      case "preprocessing":
        metadata.preprocessing = TflitePreprocessings[view.getUint8(0)];
        break;
      case "colorDepth":
        metadata.colorDepth = TfliteColorDepths[view.getUint8(0)];
        break;
      case "resizeMode":
        metadata.resizeMode = TfliteResizeModes[view.getUint8(0)];
        break;
      default:
        switch (format) {
          case "u8":
            record[type] = view.getUint8(0);
            break;
          case "u16":
            record[type] = view.getUint16(0, true);
            break;
          case "i16":
            record[type] = view.getInt16(0, true);
            break;
          case "u32":
            record[type] = view.getUint32(0, true);
            break;
          case "f32":
            // (float32 → the shortest decimal that rounds to it, e.g. 0.98 instead of 0.9800000190734863)
            record[type] = Number(view.getFloat32(0, true).toPrecision(7));
            break;
        }
        break;
    }
  }
  return metadata;
}

/** The model's "bw_tflite" metadata, or undefined if it has none */
export function readTfliteMetadata(
  model: TfliteModelSource,
): TfliteModelMetadata | undefined {
  const bytes = getTfliteMetadataBytes(model, TfliteModelMetadataName);
  return bytes == undefined ? undefined : parseTfliteModelMetadata(bytes);
}

// MARK: - VALIDATION

export interface TfliteModelIssue {
  /** what the device would report ("ready" for warnings) */
  status: TfliteStatus;
  level: "error" | "warning";
  message: string;
}
export interface TfliteModelSummary {
  /** e.g. 49 frames of MFCC, or 100 motion samples */
  numberOfSamples?: number;
  valuesPerSample?: number;
  /** ms of data per inference */
  windowDuration?: number;
  /** ms between inferences with the default (automatic) interval, before the device stretches it for slow models */
  inferenceInterval?: number;
}
export interface TfliteModelValidationOptions {
  /** the device's information, to check what it supports (sensor types, fft lengths, operators...) */
  information?: TfliteInformation;
  /** the device's number of pressure sensors (for pressure models) */
  numberOfPressureSensors?: number;
}
/** each adds 3 values (x, y, z) per sample */
const motionSensorTypes: TfliteSensorType[] = [
  "acceleration",
  "linearAcceleration",
  "gravity",
  "gyroscope",
  "magnetometer",
  "levelGyroscope",
  "levelLinearAcceleration",
];
const isPowerOfTwo = (n: number) => n > 0 && (n & (n - 1)) == 0;
/** the audio feature versions the latest firmware supports (tflite.cpp supportedAudioPreprocessingVersions) */
const defaultAudioPreprocessingVersions: Partial<
  Record<TflitePreprocessing, [number, number]>
> = { spectrogram: [4, 4], mfe: [4, 4], mfcc: [4, 4] };

/**
 * The checks the device makes when the model loads (in the same order, so the first error is the status it would
 * report), plus what the device's information says it supports. Doesn't check the memory the model needs.
 */
export function validateTfliteModel(
  model: TfliteModelSource,
  metadata: TfliteModelMetadata | undefined = readTfliteMetadata(model),
  { information, numberOfPressureSensors }: TfliteModelValidationOptions = {},
): {
  status: TfliteStatus;
  issues: TfliteModelIssue[];
  summary: TfliteModelSummary;
} {
  const issues: TfliteModelIssue[] = [];
  const summary: TfliteModelSummary = {};
  const error = (status: TfliteStatus, message: string) =>
    issues.push({ status, level: "error", message });
  const warning = (message: string) =>
    issues.push({ status: "ready", level: "warning", message });
  const result = () => ({
    status: issues.find((issue) => issue.level == "error")?.status ?? "ready",
    issues,
    summary,
  });

  let modelInfo: TfliteModelInfo;
  try {
    modelInfo = getTfliteModelInfo(model);
  } catch (e) {
    error("invalidModel", e instanceof Error ? e.message : String(e));
    return result();
  }
  if (information && information.maxModelLength == 0) {
    error("invalidModel", "the device can't run models");
    return result();
  }
  const modelLength = toBytes(model).byteLength;
  if (information && modelLength > information.maxModelLength) {
    error(
      "invalidModel",
      `the model is ${modelLength} bytes (the device takes up to ${information.maxModelLength})`,
    );
  }
  if (!metadata) {
    error("noMetadata", `the model has no "${TfliteModelMetadataName}" metadata`);
    return result();
  }
  let metadataLength = 0;
  try {
    metadataLength = serializeTfliteModelMetadata(metadata).length - 1;
  } catch (e) {
    error("invalidMetadata", e instanceof Error ? e.message : String(e));
    return result();
  }
  if (information && metadataLength > information.maxMetadataLength) {
    error(
      "invalidMetadata",
      `the metadata is ${metadataLength} bytes (the device takes up to ${information.maxMetadataLength})`,
    );
  }
  if (information) {
    const unsupportedOperators = modelInfo.operators.filter(
      (operator) => !information.operators.includes(operator),
    );
    if (unsupportedOperators.length > 0) {
      error(
        "unsupportedOperator",
        `the device doesn't include operator${unsupportedOperators.length > 1 ? "s" : ""} ${unsupportedOperators.join(", ")} (tflite BuiltinOperator codes)`,
      );
    }
  }

  const input = modelInfo.inputs[0];
  const output = modelInfo.outputs[0];
  if (!input || !output) {
    error("invalidModel", "the model has no input or output tensor");
    return result();
  }
  if (input.type != "float32" && input.type != "int8") {
    error("invalidModel", `input type ${input.type} isn't supported (float32 or int8)`);
  }
  if (output.type != "float32" && output.type != "int8") {
    error("invalidModel", `output type ${output.type} isn't supported (float32 or int8)`);
  }
  const maxClasses = information?.maxClasses ?? TfliteMaxNumberOfOutputs;
  if (output.count < 1 || output.count > maxClasses) {
    error("outputMismatch", `the model has ${output.count} outputs (1-${maxClasses} are supported)`);
  }

  // same order as tflite.cpp applyModelMetadata
  const task = metadata.task ?? "classification";
  if (task == "classification" && output.count < 2) {
    error("outputMismatch", `classification needs at least 2 outputs (the model has ${output.count}) - use the "regression" task`);
  }
  if (metadata.classes && metadata.classes.length != output.count) {
    error("outputMismatch", `there are ${metadata.classes.length} classes, but the model has ${output.count} outputs`);
  }
  if (metadata.idleClass != undefined) {
    if (task != "classification") {
      error("invalidMetadata", "an idle class needs the classification task");
    } else if (metadata.idleClass >= output.count) {
      error("outputMismatch", `idle class ${metadata.idleClass} isn't one of the model's ${output.count} outputs`);
    }
  }

  const sensorTypes = metadata.sensorTypes ?? [];
  if (sensorTypes.length == 0) {
    error("invalidMetadata", "the metadata has no sensor types");
    return result();
  }
  for (const sensorType of sensorTypes) {
    if (!TfliteSensorTypes.includes(sensorType)) {
      error("invalidMetadata", `${sensorType} isn't a model sensor type`);
    } else if (information && !information.sensorTypes.includes(sensorType)) {
      error("unsupportedSensorType", `the device can't use ${sensorType} for models`);
    }
  }
  if (new Set(sensorTypes).size != sensorTypes.length) {
    error("invalidMetadata", "a sensor type is listed twice");
  }
  const isMicrophone = sensorTypes.includes("microphone");
  const isCamera = sensorTypes.includes("camera");
  // pressure types: "pressure" and "pressureRaw" add a value per sensor to each sample, "pressureTotal" 1, "pressureCenter"
  // 2 (0, 0 while up)
  const pressureSensorTypes = sensorTypes.filter((sensorType) => tflitePressureSensorTypes.includes(sensorType));
  const isPressure = pressureSensorTypes.length > 0;
  const numberOfPerSensorPressureTypes = pressureSensorTypes.filter(
    (sensorType) => sensorType == "pressure" || sensorType == "pressureRaw",
  ).length;
  const pressureValuesPerSample =
    numberOfPerSensorPressureTypes * (numberOfPressureSensors ?? 0) +
    (sensorTypes.includes("pressureTotal") ? 1 : 0) +
    (sensorTypes.includes("pressureCenter") ? 2 : 0);
  const numberOfMotionSensorTypes = sensorTypes.filter((sensorType) =>
    motionSensorTypes.includes(sensorType),
  ).length;
  if ((isMicrophone || isCamera) && sensorTypes.length > 1) {
    error("unsupportedSensorType", "camera and microphone models use only that sensor");
  }
  if (numberOfMotionSensorTypes > 0 && isPressure) {
    error("unsupportedSensorType", "motion and pressure sensor types can't be combined");
  }
  for (const sensorType of Object.keys(metadata.sensorScales ?? {})) {
    if (!sensorTypes.includes(sensorType as TfliteSensorType)) {
      error("invalidMetadata", `sensorScales.${sensorType} is for a sensor type the model doesn't use`);
    }
  }

  const preprocessing: TflitePreprocessing | undefined =
    metadata.preprocessing ?? (isCamera ? "image" : isMicrophone ? undefined : "raw");
  if (!preprocessing) {
    error("invalidMetadata", "microphone models need a preprocessing type");
    return result();
  }
  const isAudioFeatures = ["spectrogram", "mfe", "mfcc"].includes(preprocessing);
  if (
    (isCamera && preprocessing != "image") ||
    (isMicrophone && preprocessing != "raw" && !isAudioFeatures) ||
    (!isCamera && !isMicrophone && preprocessing != "raw")
  ) {
    error("unsupportedPreprocessing", `${preprocessing} preprocessing isn't available for ${sensorTypes.join(", ")}`);
  }

  const numberOfInputs = input.count;
  if (!isCamera && !isMicrophone) {
    if (metadata.sampleInterval == undefined) {
      error("invalidMetadata", "motion and pressure models need a sampleInterval");
    } else if (metadata.sampleInterval < 5 || metadata.sampleInterval % 5 != 0) {
      error("unsupportedSampleRate", `sampleInterval ${metadata.sampleInterval}ms must be a multiple of 5ms`);
    }
    const valuesPerSample = 3 * numberOfMotionSensorTypes + pressureValuesPerSample;
    if (numberOfPerSensorPressureTypes > 0 && numberOfPressureSensors == undefined) {
      warning("the number of pressure sensors isn't known, so the input size wasn't checked");
    } else if (numberOfInputs % valuesPerSample != 0) {
      error("inputMismatch", `the model takes ${numberOfInputs} inputs, which isn't a multiple of ${valuesPerSample} values per sample`);
    } else {
      summary.numberOfSamples = numberOfInputs / valuesPerSample;
      summary.valuesPerSample = valuesPerSample;
      if (metadata.sampleInterval) {
        summary.windowDuration = summary.numberOfSamples * metadata.sampleInterval;
        if (
          metadata.windowDuration != undefined &&
          Math.floor(metadata.windowDuration / metadata.sampleInterval) != summary.numberOfSamples
        ) {
          error("inputMismatch", `a ${metadata.windowDuration}ms window at ${metadata.sampleInterval}ms is ${Math.floor(metadata.windowDuration / metadata.sampleInterval)} samples, but the input holds ${summary.numberOfSamples}`);
        }
      }
    }
  }

  if (isMicrophone) {
    const { sampleRate } = metadata;
    if (sampleRate == undefined) {
      error("invalidMetadata", "microphone models need a sampleRate");
      return result();
    }
    if (sampleRate != 8000 && sampleRate != 16000) {
      error("unsupportedSampleRate", `microphone sampleRate ${sampleRate}Hz isn't supported (8000 or 16000)`);
      return result();
    }
    const sampleRateKHz = sampleRate / 1000;
    if (preprocessing == "raw") {
      summary.numberOfSamples = numberOfInputs;
      summary.valuesPerSample = 1;
      summary.windowDuration = numberOfInputs / sampleRateKHz;
      if (metadata.windowDuration != undefined && metadata.windowDuration * sampleRateKHz != numberOfInputs) {
        error("inputMismatch", `a ${metadata.windowDuration}ms window is ${metadata.windowDuration * sampleRateKHz} samples, but the input holds ${numberOfInputs}`);
      }
    } else if (isAudioFeatures) {
      const versions =
        information?.preprocessings.find((entry) => entry.preprocessing == preprocessing) ??
        (defaultAudioPreprocessingVersions[preprocessing]
          ? {
              minVersion: defaultAudioPreprocessingVersions[preprocessing]![0],
              maxVersion: defaultAudioPreprocessingVersions[preprocessing]![1],
            }
          : undefined);
      const version = metadata.preprocessingVersion ?? versions?.maxVersion;
      if (!versions || version == undefined || version < versions.minVersion || version > versions.maxVersion) {
        error("unsupportedPreprocessing", `${preprocessing} version ${version} isn't supported${versions ? ` (${versions.minVersion}-${versions.maxVersion})` : ""}`);
      }
      const isMel = preprocessing != "spectrogram";
      const isMfcc = preprocessing == "mfcc";
      const required: (keyof TfliteModelMetadata)[] = ["frameLength", "frameStride", "fftLength"];
      if (isMel) required.push("numberOfFilters", "lowFrequency");
      if (isMfcc) required.push("numberOfCoefficients", "normalizationWindow", "preEmphasis");
      else required.push("noiseFloor");
      const missing = required.filter((key) => metadata[key] == undefined);
      if (missing.length > 0) {
        error("invalidMetadata", `${preprocessing} needs ${missing.join(", ")}`);
        return result();
      }
      const { frameLength, frameStride, fftLength } = metadata as Required<TfliteModelMetadata>;
      if (frameLength <= 0 || frameStride <= 0) {
        error("invalidMetadata", "frameLength and frameStride must be above 0");
        return result();
      }
      if (frameStride > frameLength) {
        error("unsupportedPreprocessing", `frameStride ${frameStride}ms is longer than frameLength ${frameLength}ms`);
      }
      const isSupportedFftLength = (length: number) =>
        information ? information.fftLengths.includes(length) : isPowerOfTwo(length) && length >= 32 && length <= 4096;
      if (!isSupportedFftLength(fftLength)) {
        error("unsupportedPreprocessing", `fftLength ${fftLength} isn't supported${information ? ` (${information.fftLengths.join(", ")})` : " (a power of 2, 32-4096)"}`);
      }
      const frameSamples = frameLength * sampleRateKHz;
      if (frameSamples > fftLength) {
        warning(`frames are ${frameSamples} samples but fftLength is ${fftLength}, so only the first ${fftLength} samples of each frame are used`);
      }
      const nyquist = sampleRate / 2;
      if (isMel) {
        const { numberOfFilters, lowFrequency } = metadata as Required<TfliteModelMetadata>;
        const highFrequency = metadata.highFrequency ?? 0;
        if (numberOfFilters < 1 || numberOfFilters > fftLength / 2 + 1) {
          error("invalidMetadata", `numberOfFilters ${numberOfFilters} must be 1-${fftLength / 2 + 1}`);
        }
        if (isMfcc && (!isSupportedFftLength(numberOfFilters) || numberOfFilters > fftLength)) {
          error("unsupportedPreprocessing", `mfcc's numberOfFilters ${numberOfFilters} must be a supported fft length up to fftLength (its dct is an fft)`);
        }
        if (highFrequency > nyquist || lowFrequency >= (highFrequency || nyquist)) {
          error("invalidMetadata", `frequencies ${lowFrequency}-${highFrequency || nyquist}Hz must be within 0-${nyquist}Hz`);
        }
      }
      if (isMfcc) {
        const { numberOfCoefficients, numberOfFilters, preEmphasis } = metadata as Required<TfliteModelMetadata>;
        if (numberOfCoefficients < 1 || numberOfCoefficients > numberOfFilters) {
          error("invalidMetadata", `numberOfCoefficients ${numberOfCoefficients} must be 1-${numberOfFilters} (numberOfFilters)`);
        }
        if (!(preEmphasis >= 0 && preEmphasis <= 1)) {
          error("invalidMetadata", `preEmphasis must be 0-1 (got ${preEmphasis})`);
        }
        if (metadata.preEmphasisShift != undefined && metadata.preEmphasisShift != 1) {
          error("unsupportedPreprocessing", "only a preEmphasisShift of 1 is supported");
        }
      } else if ((metadata.noiseFloor as number) > 0) {
        error("invalidMetadata", "noiseFloor must be 0dB or below");
      }
      const valuesPerFrame =
        preprocessing == "spectrogram"
          ? fftLength / 2 + 1
          : preprocessing == "mfe"
            ? (metadata.numberOfFilters as number)
            : (metadata.numberOfCoefficients as number);
      if (!(valuesPerFrame > 0) || numberOfInputs % valuesPerFrame != 0) {
        error("inputMismatch", `the model takes ${numberOfInputs} inputs, which isn't a multiple of ${valuesPerFrame} values per frame`);
      } else {
        const numberOfFrames = numberOfInputs / valuesPerFrame;
        summary.numberOfSamples = numberOfFrames;
        summary.valuesPerSample = valuesPerFrame;
        summary.windowDuration = metadata.windowDuration ?? frameLength + (numberOfFrames - 1) * frameStride;
        if (metadata.windowDuration != undefined) {
          const windowSamples = metadata.windowDuration * sampleRateKHz;
          const expectedNumberOfFrames =
            windowSamples < frameSamples ? 0 : 1 + Math.floor((windowSamples - frameSamples) / (frameStride * sampleRateKHz));
          if (expectedNumberOfFrames != numberOfFrames) {
            error("inputMismatch", `a ${metadata.windowDuration}ms window is ${expectedNumberOfFrames} frames, but the input holds ${numberOfFrames}`);
          }
        }
      }
    }
  }

  if (isCamera) {
    const [, height, width, channels] = input.shape;
    if (input.shape.length != 4 || (channels != 1 && channels != 3)) {
      error("inputMismatch", `camera models need a [1, height, width, 1 or 3] input (got [${input.shape.join(", ")}])`);
    } else {
      summary.numberOfSamples = width * height;
      summary.valuesPerSample = channels;
      if (metadata.colorDepth && (metadata.colorDepth == "grayscale" ? 1 : 3) != channels) {
        error("inputMismatch", `colorDepth ${metadata.colorDepth} doesn't match the input's ${channels} channels`);
      }
    }
    if (metadata.resizeMode && information && !information.resizeModes.includes(metadata.resizeMode)) {
      error("unsupportedPreprocessing", `the device can't use resizeMode ${metadata.resizeMode}`);
    }
  }

  if (metadata.threshold != undefined && !(metadata.threshold >= 0)) {
    error("invalidMetadata", "threshold must be 0 or more");
  }
  const inferenceInterval = metadata.inferenceInterval ?? 0;
  if (inferenceInterval > 0) {
    summary.inferenceInterval = inferenceInterval;
    if (summary.windowDuration != undefined && inferenceInterval > summary.windowDuration) {
      warning(`inferenceInterval ${inferenceInterval}ms is longer than the ${summary.windowDuration}ms window, so some data is never classified`);
    }
  } else if (summary.windowDuration != undefined && !isCamera) {
    summary.inferenceInterval = Math.floor(summary.windowDuration / TfliteInferenceSlicesPerWindow);
  } else if (isCamera) {
    summary.inferenceInterval = 0;
  }
  return result();
}

/** thrown by createTfliteModel and uploadTfliteModel for a model the device wouldn't run */
export class TfliteModelError extends Error {
  status: TfliteStatus;
  issues: TfliteModelIssue[];
  constructor(status: TfliteStatus, issues: TfliteModelIssue[]) {
    super(
      issues
        .filter((issue) => issue.level == "error")
        .map((issue) => issue.message)
        .join("; ") || status,
    );
    this.name = "TfliteModelError";
    this.status = status;
    this.issues = issues;
  }
}

/**
 * Returns a copy of the model with the metadata embedded as its "bw_tflite" entry (replacing any it had).
 * Validates the model first (against the device's information when given) and throws a TfliteModelError if a device
 * wouldn't run it; warnings are logged. Pass { validate: false } to skip.
 */
export function createTfliteModel(
  model: TfliteModelSource,
  metadata: TfliteModelMetadata,
  { validate = true, ...options }: { validate?: boolean } & TfliteModelValidationOptions = {},
): ArrayBuffer {
  if (validate) {
    const { status, issues } = validateTfliteModel(model, metadata, options);
    issues
      .filter((issue) => issue.level == "warning")
      .forEach((issue) => console.warn(`[TfliteMetadata] ${issue.message}`));
    if (status != "ready") {
      throw new TfliteModelError(status, issues);
    }
  }
  return setTfliteMetadataBytes(
    model,
    TfliteModelMetadataName,
    serializeTfliteModelMetadata(metadata),
  );
}

/** For callers that need a copy of the model bytes as an ArrayBuffer (e.g. from a Uint8Array view) */
export function tfliteModelToArrayBuffer(
  model: TfliteModelSource,
): ArrayBuffer {
  return copyToArrayBuffer(toBytes(model));
}
