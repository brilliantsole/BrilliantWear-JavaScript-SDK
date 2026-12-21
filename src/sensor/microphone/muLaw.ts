/**
 * μ-law (G.711): 8-bit samples, as the microphone sends them with its "mulaw" compression (the firmware's
 * mulaw_encode in audio_dsp.c). Each byte is one sample: a sign bit, a 3-bit exponent and a 4-bit mantissa, inverted.
 * No state is kept between samples.
 */

const BIAS = 0x84;
const CLIP = 32635;

/** Encodes one 16-bit PCM sample as a μ-law byte. */
export function encodeMuLawSample(sample: number): number {
  let sign = 0;
  if (sample < 0) {
    sample = -sample;
    sign = 0x80;
  }
  sample = Math.min(sample + BIAS, CLIP);
  // (the position of its highest bit above bit 7: 0 to 7)
  const high = sample >> 7;
  const exponent = high < 2 ? 0 : 31 - Math.clz32(high);
  const mantissa = (sample >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

/** Decodes one μ-law byte into a 16-bit PCM sample. */
export function decodeMuLawSample(muLawSample: number): number {
  muLawSample = ~muLawSample & 0xff;
  const exponent = (muLawSample >> 4) & 0x07;
  const mantissa = muLawSample & 0x0f;
  // (((mantissa << 3) + BIAS) << exponent) - BIAS
  const sample = (((mantissa << 3) + BIAS) << exponent) - BIAS;
  return muLawSample & 0x80 ? -sample : sample;
}

/** Encodes 16-bit PCM as μ-law: one byte per sample. */
export function encodeMuLawFrame(samples: Int16Array): Uint8Array {
  const frame = new Uint8Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    frame[i] = encodeMuLawSample(samples[i]);
  }
  return frame;
}

/** Decodes μ-law bytes into 16-bit PCM. */
export function decodeMuLawFrame(frame: DataView | Uint8Array): Int16Array {
  const bytes = frame instanceof Uint8Array ? frame : new Uint8Array(frame.buffer, frame.byteOffset, frame.byteLength);
  const samples = new Int16Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    samples[i] = decodeMuLawSample(bytes[i]);
  }
  return samples;
}
