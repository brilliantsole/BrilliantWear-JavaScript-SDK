import { createConsole } from "../utils/Console.ts";
import { textDecoder, textEncoder } from "../utils/Text.ts";
import type { TfliteSensorType } from "./TfliteManager.ts";
import {
  MicrophoneSampleRates,
  type MicrophoneSampleRate,
} from "../sensor/microphone/MicrophoneManager.ts";

const _console = createConsole("TfliteMetadata", { log: false });

/**
 * Read and write the "bw_config" metadata entry of a .tflite model, plus general model inspection.
 *
 * The firmware reads bw_config when a model loads and applies it like the "key=value" pairs in the model name
 * (it takes priority over the name). Writing doesn't re-serialize the model: a small block holding a new root
 * table and new buffers/metadata vectors is placed in front of the original bytes, which stay untouched and keep
 * their 16-byte alignment. The payload is stored zero-padded to at least 128 bytes so later edits that fit are made
 * in place; readers stop at the first zero byte.
 */

// MARK: - CONSTANTS

export const TfliteModelConfigMetadataName = "bw_config";
/** The firmware ignores a bw_config longer than this (tflite.cpp MODEL_CONFIG_MAX_LENGTH) */
export const TfliteModelConfigMaxLength = 255;
/** Payloads are zero-padded to at least this many bytes so later edits can be made in place */
export const TfliteMetadataMinCapacity = 128;
/** The firmware supports 1 to TFLITE_MODEL_MAX_NUMBER_OF_CLASSES outputs */
export const TfliteMaxNumberOfOutputs = 10;
/** With an automatic inferenceInterval the model runs this many times per window (tflite.cpp TFLITE_INFERENCE_SLICES_PER_WINDOW) */
export const TfliteInferenceSlicesPerWindow = 4;

const FILE_IDENTIFIER = "TFL3";
// field indices from tensorflow/lite/schema/schema.fbs
const MODEL_VERSION = 0; // uint32, the only scalar field of Model; every other known field is an offset
const MODEL_SUBGRAPHS = 2;
const MODEL_BUFFERS = 4;
const MODEL_METADATA = 6;
const MODEL_KNOWN_FIELD_COUNT = 10;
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
  _console.assertWithError(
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
  const original = toBytes(model);
  const payloadBytes = toBytes(payload);
  _console.assertWithError(
    !payloadBytes.includes(0),
    "metadata payload can't contain zero bytes",
  );

  const { view, model: modelTable, buffers, metadata } = parseModel(original);

  const existing = metadata.find((m) => m.name == name);
  if (existing && existing.bufferIndex < buffers.length) {
    const data = bufferData(view, buffers[existing.bufferIndex]);
    if (data && data.length >= payloadBytes.length) {
      _console.log(`updating "${name}" in place`);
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
    _console.assertWithError(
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
  _console.log(`added "${name}" (${blockSize} byte header block)`);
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

// MARK: - MODEL CONFIG

export const TflitePreprocessingTypes = [
  "rawData",
  "image",
  "spectrogram",
  "mfe",
  "mfcc",
] as const;
export type TflitePreprocessingType = (typeof TflitePreprocessingTypes)[number];
const preprocessingTypeKeys: Record<TflitePreprocessingType, string> = {
  rawData: "r",
  image: "i",
  spectrogram: "s",
  mfe: "mf",
  mfcc: "mc",
};

/** Sensor types the firmware's config parser knows (tflite.cpp parseSensorTypeTable) */
export const TfliteModelConfigSensorTypeKeys = {
  pressure: "p",
  acceleration: "a",
  linearAcceleration: "la",
  gyroscope: "g",
  magnetometer: "mg",
  gravity: "gr",
  tiltCompensatedGameRotatedGyroscope: "tg",
  tiltCompensatedGameRotatedLinearAcceleration: "tla",
  camera: "c",
  microphone: "m",
} as const satisfies Partial<Record<TfliteSensorType, string>>;
export type TfliteModelConfigSensorType =
  keyof typeof TfliteModelConfigSensorTypeKeys;
/** each adds 3 values (x, y, z) per sample (tflite.cpp TFLITE_MOTION_SENSOR_TYPE_CASES) */
const motionSensorTypes: TfliteModelConfigSensorType[] = [
  "acceleration",
  "linearAcceleration",
  "gravity",
  "gyroscope",
  "magnetometer",
  "tiltCompensatedGameRotatedGyroscope",
  "tiltCompensatedGameRotatedLinearAcceleration",
];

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
export const TfliteModelMicrophoneConfigDefaults: Required<TfliteModelMicrophoneConfig> =
  {
    sampleRate: "16000",
    fftLength: 256,
    frameDuration: 25,
    frameStride: 10,
    lowFrequency: 80,
    highFrequency: 0,
    numberOfMelBins: 40,
    preEmphasis: 0.98,
    numberOfMfccCoefficients: 13,
    mfccNormalizationWindowSize: 151,
    noiseFloor: -100,
  };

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

/** stored as kHz in the "sr" key */
const MICROPHONE_SAMPLE_RATE_KEY = "sr";
const sampleRateToKHz = (sampleRate: MicrophoneSampleRate) =>
  Number(sampleRate) / 1000;
/** the MicrophoneSampleRate for an "sr" value in kHz, or undefined if the SDK doesn't support that rate */
function sampleRateFromKHz(kHz: number): MicrophoneSampleRate | undefined {
  return MicrophoneSampleRates.find(
    (sampleRate) => sampleRateToKHz(sampleRate) == kHz,
  );
}

type NumericMicrophoneKey = Exclude<
  keyof TfliteModelMicrophoneConfig,
  "sampleRate"
>;
/** config key, how it's stored, and which audio preprocessing types use it */
const microphoneKeys: {
  property: NumericMicrophoneKey;
  key: string;
  toValue: (value: number) => number;
  fromValue: (value: number) => number;
  usedBy: TflitePreprocessingType[];
}[] = [
  {
    property: "fftLength",
    key: "fl",
    toValue: (v) => v,
    fromValue: (v) => v,
    usedBy: ["spectrogram", "mfe", "mfcc"],
  },
  {
    property: "frameDuration",
    key: "fd",
    toValue: (v) => v,
    fromValue: (v) => v,
    usedBy: ["spectrogram", "mfe", "mfcc"],
  },
  {
    property: "frameStride",
    key: "fsd",
    toValue: (v) => v,
    fromValue: (v) => v,
    usedBy: ["spectrogram", "mfe", "mfcc"],
  },
  {
    property: "lowFrequency",
    key: "lf",
    toValue: (v) => v,
    fromValue: (v) => v,
    usedBy: ["mfe", "mfcc"],
  },
  {
    property: "highFrequency",
    key: "hf",
    toValue: (v) => v,
    fromValue: (v) => v,
    usedBy: ["mfe", "mfcc"],
  },
  {
    property: "numberOfMelBins",
    key: "mb",
    toValue: (v) => v,
    fromValue: (v) => v,
    usedBy: ["mfe", "mfcc"],
  },
  {
    property: "preEmphasis",
    key: "pec",
    toValue: (v) => v * 100,
    fromValue: (v) => v / 100,
    usedBy: ["mfe", "mfcc"],
  },
  {
    property: "numberOfMfccCoefficients",
    key: "mc",
    toValue: (v) => v,
    fromValue: (v) => v,
    usedBy: ["mfcc"],
  },
  {
    property: "mfccNormalizationWindowSize",
    key: "mcw",
    toValue: (v) => v,
    fromValue: (v) => v,
    usedBy: ["mfcc"],
  },
  {
    property: "noiseFloor",
    key: "mn",
    toValue: (v) => -v,
    fromValue: (v) => -v,
    usedBy: ["spectrogram", "mfe"],
  },
];

/** Same rules as the firmware: text before the first "key=" (e.g. a file name) is skipped, pairs are split by '_' */
export function parseTfliteModelConfigPairs(text: string): [string, string][] {
  const pairs: [string, string][] = [];
  const firstEquals = text.indexOf("=");
  if (firstEquals == -1) {
    return pairs;
  }
  let pos = firstEquals;
  while (pos > 0 && text[pos - 1] != "_") pos--;
  while (pos < text.length) {
    const keyStart = pos;
    while (pos < text.length && text[pos] != "=") pos++;
    if (text[pos] != "=") break;
    const key = text.slice(keyStart, pos++);
    const valueStart = pos;
    while (pos < text.length && text[pos] != "_") pos++;
    pairs.push([key, text.slice(valueStart, pos)]);
    if (text[pos] == "_") pos++;
  }
  return pairs;
}
/** the firmware's atou(): leading integer, negatives become 0 */
const parseUnsigned = (value: string) => Math.max(0, parseInt(value, 10) || 0);

/** Parse a bw_config string (or a model name with key=value pairs) into a TfliteModelConfig */
export function parseTfliteModelConfig(text: string): TfliteModelConfig {
  const config: TfliteModelConfig = {};
  for (const [key, value] of parseTfliteModelConfigPairs(text)) {
    if (key == "st") {
      config.sensorTypes = value
        .split(",")
        .map((sensorTypeKey) =>
          (
            Object.keys(
              TfliteModelConfigSensorTypeKeys,
            ) as TfliteModelConfigSensorType[]
          ).find(
            (sensorType) =>
              TfliteModelConfigSensorTypeKeys[sensorType] == sensorTypeKey,
          ),
        )
        .filter(
          (sensorType): sensorType is TfliteModelConfigSensorType =>
            sensorType != undefined,
        );
      continue;
    }
    if (key == "pt") {
      const preprocessing = TflitePreprocessingTypes.find(
        (type) => preprocessingTypeKeys[type] == value,
      );
      if (preprocessing) {
        config.preprocessing = preprocessing;
      } else {
        (config.extra ??= {})[key] = value;
      }
      continue;
    }
    if (key == "t") {
      config.threshold = parseUnsigned(value) / 100;
      continue;
    }
    if (key == "ii") {
      config.inferenceInterval = parseUnsigned(value);
      continue;
    }
    if (key == MICROPHONE_SAMPLE_RATE_KEY) {
      const sampleRate = sampleRateFromKHz(parseUnsigned(value));
      if (sampleRate) {
        (config.microphone ??= {}).sampleRate = sampleRate;
      } else {
        // a rate this SDK doesn't support: keep it as is rather than dropping it
        _console.log(`unsupported microphone sample rate "${value}" kHz`);
        (config.extra ??= {})[key] = value;
      }
      continue;
    }
    const microphoneKey = microphoneKeys.find((m) => m.key == key);
    if (microphoneKey) {
      (config.microphone ??= {})[microphoneKey.property] =
        microphoneKey.fromValue(parseUnsigned(value));
      continue;
    }
    (config.extra ??= {})[key] = value;
  }
  return config;
}

function assertWholeNumber(
  value: number,
  label: string,
  { min = 0, max = 65535 } = {},
) {
  _console.assertWithError(
    Number.isFinite(value) &&
      Math.abs(value - Math.round(value)) < 1e-6 &&
      value >= min &&
      value <= max,
    `${label} must be a whole number from ${min} to ${max} (got ${value})`,
  );
  return Math.round(value);
}

/** Serialize a TfliteModelConfig into the bw_config string the firmware parses. Throws on values it can't store. */
export function serializeTfliteModelConfig(config: TfliteModelConfig): string {
  const parts: string[] = [];
  if (config.sensorTypes?.length) {
    const sensorTypeKeys = config.sensorTypes.map((sensorType) => {
      const sensorTypeKey = TfliteModelConfigSensorTypeKeys[sensorType];
      _console.assertWithError(
        sensorTypeKey != undefined,
        `sensorType "${sensorType}" can't be set in a model config`,
      );
      return sensorTypeKey;
    });
    parts.push(`st=${[...new Set(sensorTypeKeys)].join(",")}`);
  }
  if (config.preprocessing != undefined) {
    _console.assertEnumWithError(
      TflitePreprocessingTypes,
      config.preprocessing,
    );
    parts.push(`pt=${preprocessingTypeKeys[config.preprocessing]}`);
  }
  if (config.threshold != undefined) {
    parts.push(
      `t=${assertWholeNumber(config.threshold * 100, "threshold * 100 (whole percent)", { max: 100 })}`,
    );
  }
  if (config.inferenceInterval != undefined) {
    parts.push(
      `ii=${assertWholeNumber(config.inferenceInterval, "inferenceInterval (ms)")}`,
    );
  }
  const sampleRate = config.microphone?.sampleRate;
  if (sampleRate != undefined) {
    _console.assertEnumWithError(MicrophoneSampleRates, sampleRate);
    parts.push(`${MICROPHONE_SAMPLE_RATE_KEY}=${sampleRateToKHz(sampleRate)}`);
  }
  for (const microphoneKey of microphoneKeys) {
    const value = config.microphone?.[microphoneKey.property];
    if (value != undefined) {
      parts.push(
        `${microphoneKey.key}=${assertWholeNumber(microphoneKey.toValue(value), `microphone.${microphoneKey.property} (stored as ${microphoneKey.key})`)}`,
      );
    }
  }
  for (const [key, value] of Object.entries(config.extra ?? {})) {
    if (key == MICROPHONE_SAMPLE_RATE_KEY && sampleRate != undefined) {
      continue; // an unsupported rate kept from parsing is replaced by the sampleRate set above
    }
    _console.assertWithError(
      /^[^=_\0]+$/.test(key) && !/[_\0]/.test(value),
      `invalid extra config entry "${key}=${value}"`,
    );
    parts.push(`${key}=${value}`);
  }
  const string = parts.join("_");
  const length = textEncoder.encode(string).byteLength;
  _console.assertWithError(
    length <= TfliteModelConfigMaxLength,
    `model config is ${length} bytes; the firmware ignores configs over ${TfliteModelConfigMaxLength}`,
  );
  return string;
}

// MARK: - VALIDATION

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
const isPowerOfTwo = (n: number) => n > 0 && (n & (n - 1)) == 0;

/**
 * The checks the firmware applies when the model loads / inferencing is enabled, against the model's input size.
 * "error" issues would stop the firmware from enabling inferencing.
 */
export function validateTfliteModelConfig(
  config: TfliteModelConfig,
  modelInfo?: TfliteModelInfo,
  options: TfliteModelConfigValidationOptions = {},
): { issues: TfliteModelConfigIssue[]; summary: TfliteModelConfigSummary } {
  const issues: TfliteModelConfigIssue[] = [];
  const summary: TfliteModelConfigSummary = {};
  const error = (message: string) => issues.push({ level: "error", message });
  const warning = (message: string) =>
    issues.push({ level: "warning", message });

  let string = "";
  try {
    string = serializeTfliteModelConfig(config);
  } catch (e) {
    error(e instanceof Error ? e.message : String(e));
  }
  if (string.length == 0 && issues.length == 0) {
    warning("empty model config");
  }

  const sensorTypes = config.sensorTypes ?? [];
  const isMicrophone = sensorTypes.includes("microphone");
  const isCamera = sensorTypes.includes("camera");
  const motionCount = sensorTypes.filter((sensorType) =>
    motionSensorTypes.includes(sensorType),
  ).length;
  const isPressure = sensorTypes.includes("pressure");
  if ((isMicrophone || isCamera) && sensorTypes.length > 1)
    error(
      "the camera and microphone can't be combined with other sensor types",
    );
  if (motionCount > 0 && isPressure)
    error("motion and pressure sensor types can't be combined");

  const input = modelInfo?.inputs[0];
  const output = modelInfo?.outputs[0];
  if (modelInfo && !input) error("the model has no input tensor");
  if (input && input.type != "float32" && input.type != "int8")
    error(`input type ${input.type} isn't supported (float32 or int8)`);
  if (output && (output.count < 1 || output.count > TfliteMaxNumberOfOutputs)) {
    error(
      `the model has ${output.count} outputs (the firmware supports 1-${TfliteMaxNumberOfOutputs})`,
    );
  }
  if (output?.count == 1)
    warning("a model with 1 output needs the task set to regression");

  const numberOfInputs = input?.count ?? 0;
  const preprocessing =
    config.preprocessing ??
    (isMicrophone ? "spectrogram" : isCamera ? "image" : "rawData");
  if (isMicrophone) {
    const microphone = {
      ...TfliteModelMicrophoneConfigDefaults,
      ...config.microphone,
    };
    if (!MicrophoneSampleRates.includes(microphone.sampleRate)) {
      error(
        `microphone.sampleRate must be one of ${MicrophoneSampleRates.join(", ")} (got ${microphone.sampleRate})`,
      );
    }
    const sampleRateKHz = sampleRateToKHz(microphone.sampleRate);
    for (const microphoneKey of microphoneKeys) {
      if (
        config.microphone?.[microphoneKey.property] != undefined &&
        !microphoneKey.usedBy.includes(preprocessing)
      ) {
        warning(
          `microphone.${microphoneKey.property} isn't used by ${preprocessing} preprocessing`,
        );
      }
    }
    if (preprocessing == "rawData") {
      summary.numberOfSamples = numberOfInputs;
      summary.valuesPerSample = 1;
      summary.duration = numberOfInputs / sampleRateKHz;
    } else if (
      preprocessing == "spectrogram" ||
      preprocessing == "mfe" ||
      preprocessing == "mfcc"
    ) {
      const {
        fftLength,
        frameDuration,
        frameStride,
        numberOfMelBins,
        numberOfMfccCoefficients,
      } = microphone;
      if (!isPowerOfTwo(fftLength))
        error(`fftLength ${fftLength} isn't a power of 2`);
      else if (fftLength < 32 || fftLength > 4096)
        warning(
          `fftLength ${fftLength} is outside 32-4096, which nRF (CMSIS) builds reject`,
        );
      if (frameDuration <= 0 || frameStride <= 0)
        error("frameDuration and frameStride must be above 0");
      else if (frameStride > frameDuration)
        error(
          `frameStride ${frameStride}ms is longer than frameDuration ${frameDuration}ms`,
        );
      const frameSamples = frameDuration * sampleRateKHz;
      if (frameSamples > fftLength)
        warning(
          `frames are ${frameSamples} samples but fftLength is ${fftLength}: only the first ${fftLength} samples of each frame are used`,
        );
      if (preprocessing == "mfcc") {
        if (!isPowerOfTwo(numberOfMelBins))
          error(
            `mfcc needs a power-of-2 numberOfMelBins (got ${numberOfMelBins})`,
          );
        else if (numberOfMelBins < 32 || numberOfMelBins > 4096)
          warning(
            `numberOfMelBins ${numberOfMelBins} is outside 32-4096, which nRF (CMSIS) builds reject for mfcc`,
          );
        if (
          numberOfMfccCoefficients < 1 ||
          numberOfMfccCoefficients > numberOfMelBins
        ) {
          error(
            `numberOfMfccCoefficients must be 1-${numberOfMelBins} (numberOfMelBins)`,
          );
        }
      }
      const valuesPerFrame =
        preprocessing == "spectrogram"
          ? fftLength / 2 + 1
          : preprocessing == "mfe"
            ? numberOfMelBins
            : numberOfMfccCoefficients;
      if (input) {
        if (valuesPerFrame <= 0 || numberOfInputs % valuesPerFrame != 0) {
          error(
            `the model takes ${numberOfInputs} inputs, which isn't a multiple of ${valuesPerFrame} values per frame`,
          );
        } else {
          summary.numberOfSamples = numberOfInputs / valuesPerFrame;
          summary.valuesPerSample = valuesPerFrame;
          summary.duration =
            frameDuration + (summary.numberOfSamples - 1) * frameStride;
        }
      }
    } else {
      error(
        `${preprocessing} preprocessing isn't supported for the microphone`,
      );
    }
  } else if (isCamera && input) {
    const [, height, width, channels] = input.shape;
    if (input.shape.length < 4 || (channels != 1 && channels != 3)) {
      error(
        `camera models need a [1, height, width, 1 or 3] input (got [${input.shape.join(", ")}])`,
      );
    } else {
      summary.numberOfSamples = width * height;
      summary.valuesPerSample = channels;
    }
  } else if ((motionCount > 0 || isPressure) && input) {
    const valuesPerSample = 3 * motionCount + (isPressure ? 16 : 0);
    if (numberOfInputs % valuesPerSample != 0) {
      error(
        `the model takes ${numberOfInputs} inputs, which isn't a multiple of ${valuesPerSample} values per sample`,
      );
    } else {
      summary.numberOfSamples = numberOfInputs / valuesPerSample;
      summary.valuesPerSample = valuesPerSample;
      if (options.sampleRate) {
        summary.duration = summary.numberOfSamples * options.sampleRate;
      }
    }
  }

  // inference interval (same rule as tflite.cpp updateTimeBetweenInvocations)
  const inferenceInterval = config.inferenceInterval ?? 0;
  if (inferenceInterval > 0) {
    summary.inferenceInterval = inferenceInterval;
    if (summary.duration != undefined && inferenceInterval > summary.duration) {
      warning(
        `inferenceInterval ${inferenceInterval}ms is longer than the ${summary.duration}ms window, so some input is never classified`,
      );
    }
  } else if (summary.duration != undefined) {
    summary.inferenceInterval = Math.floor(
      summary.duration / TfliteInferenceSlicesPerWindow,
    );
  } else if (isCamera) {
    summary.inferenceInterval = 0;
  }
  return { issues, summary };
}

// MARK: - HIGH LEVEL

/** The model's bw_config as a string, or undefined if it has none */
export function getTfliteModelConfigString(
  model: TfliteModelSource,
): string | undefined {
  return getTfliteMetadataString(model, TfliteModelConfigMetadataName);
}
/** The model's bw_config, parsed, or undefined if it has none */
export function getTfliteModelConfig(
  model: TfliteModelSource,
): TfliteModelConfig | undefined {
  const string = getTfliteModelConfigString(model);
  return string == undefined ? undefined : parseTfliteModelConfig(string);
}

/**
 * Returns a copy of the model with its bw_config set. Validates against the model's input size first and throws if
 * the firmware would reject the config (pass { validate: false } to skip).
 */
export function setTfliteModelConfig(
  model: TfliteModelSource,
  config: TfliteModelConfig | string,
  {
    validate = true,
    sampleRate,
  }: { validate?: boolean } & TfliteModelConfigValidationOptions = {},
): ArrayBuffer {
  const parsedConfig =
    typeof config == "string" ? parseTfliteModelConfig(config) : config;
  const string =
    typeof config == "string" ? config : serializeTfliteModelConfig(config);
  _console.assertWithError(
    textEncoder.encode(string).byteLength <= TfliteModelConfigMaxLength,
    `model config is over ${TfliteModelConfigMaxLength} bytes`,
  );
  if (validate) {
    const { issues } = validateTfliteModelConfig(
      parsedConfig,
      getTfliteModelInfo(model),
      { sampleRate },
    );
    issues
      .filter((issue) => issue.level == "warning")
      .forEach((issue) => console.warn(`[TfliteMetadata] ${issue.message}`));
    const errors = issues.filter((issue) => issue.level == "error");
    _console.assertWithError(
      errors.length == 0,
      `invalid model config: ${errors.map((issue) => issue.message).join("; ")}`,
    );
  }
  return setTfliteMetadata(model, TfliteModelConfigMetadataName, string);
}

/** For callers that need a copy of the model bytes as an ArrayBuffer (e.g. from a Uint8Array view) */
export function tfliteModelToArrayBuffer(
  model: TfliteModelSource,
): ArrayBuffer {
  return copyToArrayBuffer(toBytes(model));
}
