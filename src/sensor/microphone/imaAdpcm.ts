/**
 * Decoders for 4-bit microphone frames produced by readFromFifo4BitDepth().
 *
 * IMA ADPCM frame (MICROPHONE_USE_IMA_ADPCM = 1), little-endian:
 *   [0..1] int16  predictor   (decoder state before the first nibble)
 *   [2]    uint8  stepIndex   (0..88)
 *   [3]    uint8  reserved    (0)
 *   [4..]  nibbles, low nibble first
 *   sampleCount = (byteLength - 4) * 2
 *
 * Upper-4-bit frame (MICROPHONE_USE_IMA_ADPCM = 0):
 *   no header, two signed 4-bit samples per byte, low nibble first
 *   sampleCount = byteLength * 2
 *
 * Every frame is self-contained: no state is kept between calls,
 * so lost packets never affect later frames.
 */

export const IMA_ADPCM_HEADER_SIZE = 4;
export const IMA_ADPCM_MAX_STEP_INDEX = 88;

const STEP_TABLE = new Int16Array([
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45,
  50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230,
  253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963,
  1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327,
  3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442,
  11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794,
  32767,
]);

const INDEX_TABLE = new Int8Array([
  -1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8,
]);

export type FrameInput = DataView | Uint8Array | ArrayBuffer;

function toDataView(input: FrameInput): DataView {
  if (input instanceof DataView) return input;
  if (input instanceof ArrayBuffer) return new DataView(input);
  return new DataView(input.buffer, input.byteOffset, input.byteLength);
}

/** Number of samples an IMA ADPCM frame of this byte length decodes to. */
export function imaAdpcmSampleCount(byteLength: number): number {
  return byteLength > IMA_ADPCM_HEADER_SIZE
    ? (byteLength - IMA_ADPCM_HEADER_SIZE) * 2
    : 0;
}

/**
 * Decodes one IMA ADPCM frame into 16-bit PCM.
 * Returns an empty array for frames with no samples.
 * Throws on an invalid step index.
 */
export function decodeImaAdpcmFrame(input: FrameInput): Int16Array {
  const view = toDataView(input);
  const samples = new Int16Array(imaAdpcmSampleCount(view.byteLength));
  if (samples.length === 0) return samples;

  let predictor = view.getInt16(0, true);
  let stepIndex = view.getUint8(2);
  if (stepIndex > IMA_ADPCM_MAX_STEP_INDEX) {
    throw new RangeError(`invalid IMA ADPCM step index ${stepIndex}`);
  }

  const decodeNibble = (nibble: number): number => {
    const step = STEP_TABLE[stepIndex];
    let delta = step >> 3;
    if (nibble & 4) delta += step;
    if (nibble & 2) delta += step >> 1;
    if (nibble & 1) delta += step >> 2;

    predictor += nibble & 8 ? -delta : delta;
    if (predictor > 32767) predictor = 32767;
    else if (predictor < -32768) predictor = -32768;

    stepIndex += INDEX_TABLE[nibble];
    if (stepIndex < 0) stepIndex = 0;
    else if (stepIndex > IMA_ADPCM_MAX_STEP_INDEX)
      stepIndex = IMA_ADPCM_MAX_STEP_INDEX;

    return predictor;
  };

  for (let i = 0; i < samples.length; i += 2) {
    const byte = view.getUint8(IMA_ADPCM_HEADER_SIZE + (i >> 1));
    samples[i] = decodeNibble(byte & 0x0f); // low nibble first
    samples[i + 1] = decodeNibble(byte >> 4);
  }
  return samples;
}

/**
 * Encodes 16-bit PCM as one IMA ADPCM frame (the format decodeImaAdpcmFrame reads): its header holds the first sample
 * as the predictor and a step index from the first difference, so the frame is self-contained. An odd last sample is
 * left out (two per byte).
 */
export function encodeImaAdpcmFrame(samples: Int16Array): Uint8Array {
  const sampleCount = samples.length - (samples.length % 2);
  const frame = new Uint8Array(IMA_ADPCM_HEADER_SIZE + sampleCount / 2);
  const view = new DataView(frame.buffer);
  if (sampleCount == 0) {
    return frame.subarray(0, IMA_ADPCM_HEADER_SIZE);
  }
  let predictor = samples[0];
  // (a step that fits the first difference)
  const firstDifference = Math.abs((samples[1] ?? predictor) - predictor);
  let stepIndex = 0;
  while (stepIndex < IMA_ADPCM_MAX_STEP_INDEX && STEP_TABLE[stepIndex] < firstDifference) {
    stepIndex++;
  }
  view.setInt16(0, predictor, true);
  view.setUint8(2, stepIndex);

  const encodeSample = (sample: number): number => {
    const step = STEP_TABLE[stepIndex];
    let difference = sample - predictor;
    let nibble = 0;
    if (difference < 0) {
      nibble = 8;
      difference = -difference;
    }
    let delta = step >> 3;
    if (difference >= step) {
      nibble |= 4;
      difference -= step;
      delta += step;
    }
    if (difference >= step >> 1) {
      nibble |= 2;
      difference -= step >> 1;
      delta += step >> 1;
    }
    if (difference >= step >> 2) {
      nibble |= 1;
      delta += step >> 2;
    }
    // (the same state as the decoder's)
    predictor += nibble & 8 ? -delta : delta;
    if (predictor > 32767) predictor = 32767;
    else if (predictor < -32768) predictor = -32768;
    stepIndex += INDEX_TABLE[nibble];
    if (stepIndex < 0) stepIndex = 0;
    else if (stepIndex > IMA_ADPCM_MAX_STEP_INDEX) stepIndex = IMA_ADPCM_MAX_STEP_INDEX;
    return nibble;
  };

  for (let i = 0; i < sampleCount; i += 2) {
    const low = encodeSample(samples[i]);
    const high = encodeSample(samples[i + 1]);
    frame[IMA_ADPCM_HEADER_SIZE + (i >> 1)] = low | (high << 4); // low nibble first
  }
  return frame;
}

/** Decodes one upper-4-bit frame (no header) into 16-bit PCM. */
export function decodeUpper4BitFrame(input: FrameInput): Int16Array {
  const view = toDataView(input);
  const samples = new Int16Array(view.byteLength * 2);
  for (let i = 0; i < view.byteLength; i++) {
    const byte = view.getUint8(i);
    // shift nibble to the top of an int32, then arithmetic-shift back: sign-extend and scale to int16
    samples[2 * i] = ((byte & 0x0f) << 28) >> 16;
    samples[2 * i + 1] = ((byte >> 4) << 28) >> 16;
  }
  return samples;
}

/** Decodes a 4-bit frame in either mode. */
export function decode4BitFrame(
  input: FrameInput,
  useImaAdpcm: boolean,
): Int16Array {
  return useImaAdpcm ? decodeImaAdpcmFrame(input) : decodeUpper4BitFrame(input);
}

/** Converts 16-bit PCM to floats in [-1, 1) for Web Audio (AudioBuffer.copyToChannel). */
export function int16ToFloat32(samples: Int16Array): Float32Array {
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) out[i] = samples[i] / 32768;
  return out;
}
