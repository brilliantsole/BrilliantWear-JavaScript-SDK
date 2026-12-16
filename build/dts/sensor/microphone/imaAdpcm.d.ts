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
export declare const IMA_ADPCM_HEADER_SIZE = 4;
export declare const IMA_ADPCM_MAX_STEP_INDEX = 88;
export type FrameInput = DataView | Uint8Array | ArrayBuffer;
/** Number of samples an IMA ADPCM frame of this byte length decodes to. */
export declare function imaAdpcmSampleCount(byteLength: number): number;
/**
 * Decodes one IMA ADPCM frame into 16-bit PCM.
 * Returns an empty array for frames with no samples.
 * Throws on an invalid step index.
 */
export declare function decodeImaAdpcmFrame(input: FrameInput): Int16Array;
/** Decodes one upper-4-bit frame (no header) into 16-bit PCM. */
export declare function decodeUpper4BitFrame(input: FrameInput): Int16Array;
/** Decodes a 4-bit frame in either mode. */
export declare function decode4BitFrame(input: FrameInput, useImaAdpcm: boolean): Int16Array;
/** Converts 16-bit PCM to floats in [-1, 1) for Web Audio (AudioBuffer.copyToChannel). */
export declare function int16ToFloat32(samples: Int16Array): Float32Array;
