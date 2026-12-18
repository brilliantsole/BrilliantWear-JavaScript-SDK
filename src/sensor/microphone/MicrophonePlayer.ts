import { createConsole } from "../../utils/Console.ts";

const _console = createConsole("MicrophonePlayer", { log: false });

/**
 * Plays the microphone's samples through one AudioWorkletNode (instead of a node per packet):
 * - resampled continuously from the microphone's rate to the AudioContext's (any rate, no clicks between packets)
 * - a steady delay, starting at `MicrophonePlayerMinLatency`: it slightly speeds up or slows down (at most 0.5%) to
 *   follow the device's clock, and skips ahead when it's far behind
 * - when it runs out (the connection stalled for longer than the delay), it plays silence until there's enough again,
 *   and adds that stall to its delay (up to `MicrophonePlayerMaxLatency`), so hiccups that keep happening don't keep
 *   making gaps. Without more of them, the delay comes back down by 5 ms every second
 *
 * The processor's code is loaded from a blob URL. Where that's not possible (no AudioWorklet, an insecure context,
 * or a Content Security Policy that blocks blob: scripts), MicrophoneManager plays it with AudioBufferSourceNodes.
 */
export const MicrophonePlayerProcessorName = "brilliantwear-microphone-player";

/** the delay the player starts with and comes back to (seconds): absorbs packets arriving unevenly */
export const MicrophonePlayerMinLatency = 0.1;
/** the most the delay grows to (seconds), when the connection keeps stalling */
export const MicrophonePlayerMaxLatency = 0.4;

const processorSource = /* js */ `
const minLatency = ${MicrophonePlayerMinLatency};
const maxLatency = ${MicrophonePlayerMaxLatency};
const latencyMargin = 0.02;
const latencyDecayPerSecond = 0.005;
const maxRateAdjustment = 0.005;
class MicrophonePlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = 1 << 16; // input samples (4 s at 16 kHz)
    this.mask = this.size - 1;
    this.buffer = new Float32Array(this.size);
    this.inputRate = 16000;
    this.isClosed = false;
    this.latency = minLatency;
    this.reset();
    this.port.onmessage = ({ data }) => {
      if (data.close) {
        this.isClosed = true;
        return;
      }
      if (data.reset) {
        this.reset();
        return;
      }
      const { samples, sampleRate: inputRate } = data;
      if (inputRate != this.inputRate) {
        this.inputRate = inputRate;
        this.reset();
      }
      for (let i = 0; i < samples.length; i++) {
        this.buffer[(this.writeIndex + i) & this.mask] = samples[i];
      }
      this.writeIndex += samples.length;
      const fill = this.writeIndex - this.readPosition;
      if (fill > (this.latency + 0.2) * this.inputRate || fill > this.size - 4096) {
        // far behind (eg the context was suspended): skip ahead
        this.readPosition = this.writeIndex - this.latency * this.inputRate;
        this.averageFill = this.latency * this.inputRate;
      }
    };
  }
  reset() {
    this.writeIndex = 0;
    this.readPosition = 0;
    this.averageFill = 0;
    this.isBuffering = true;
    this.hasPlayed = false;
    this.silentFrames = 0;
  }
  process(inputs, outputs) {
    if (this.isClosed) {
      return false;
    }
    const output = outputs[0][0];
    const fill = this.writeIndex - this.readPosition;
    if (this.isBuffering) {
      if (this.hasPlayed) {
        this.silentFrames += output.length;
      }
      if (fill < this.latency * this.inputRate) {
        return true; // (outputs start as silence)
      }
      if (this.silentFrames > 0) {
        // it ran out: a delay this much longer would have covered that stall
        this.latency = Math.min(maxLatency, this.latency + this.silentFrames / sampleRate + latencyMargin);
        this.silentFrames = 0;
      }
      this.isBuffering = false;
      this.hasPlayed = true;
      this.averageFill = fill;
    }
    // without stalls, the delay comes back down
    this.latency = Math.max(minLatency, this.latency - (latencyDecayPerSecond * output.length) / sampleRate);
    const target = this.latency * this.inputRate;
    // follow the device's clock: a little faster when more is buffered than the target, slower when less
    this.averageFill += (fill - this.averageFill) * 0.01;
    const error = (this.averageFill - target) / target;
    const adjustment = Math.max(-maxRateAdjustment, Math.min(maxRateAdjustment, error * 0.02));
    const step = (this.inputRate / sampleRate) * (1 + adjustment);
    for (let i = 0; i < output.length; i++) {
      const index = Math.floor(this.readPosition);
      if (index + 1 >= this.writeIndex) {
        // ran out: silence until the delay has arrived again
        this.isBuffering = true;
        break;
      }
      const fraction = this.readPosition - index;
      const a = this.buffer[index & this.mask];
      const b = this.buffer[(index + 1) & this.mask];
      output[i] = a + (b - a) * fraction;
      this.readPosition += step;
    }
    return true;
  }
}
registerProcessor("${MicrophonePlayerProcessorName}", MicrophonePlayer);
`;

// once per AudioContext (devices sharing a context share the module)
const loadedContexts = new WeakMap<BaseAudioContext, Promise<boolean>>();
let processorUrl: string | undefined;

/** resolves to whether the player can be used in this context */
export function loadMicrophonePlayer(
  audioContext: BaseAudioContext,
): Promise<boolean> {
  let promise = loadedContexts.get(audioContext);
  if (!promise) {
    if (typeof AudioWorkletNode == "undefined" || !audioContext.audioWorklet) {
      _console.log("AudioWorklet unavailable - using AudioBufferSourceNodes");
      promise = Promise.resolve(false);
    } else {
      processorUrl =
        processorUrl ??
        URL.createObjectURL(
          new Blob([processorSource], { type: "application/javascript" }),
        );
      promise = audioContext.audioWorklet.addModule(processorUrl).then(
        () => true,
        (error) => {
          _console.warn(
            "couldn't load the microphone player (eg a Content Security Policy blocks blob: scripts) - using AudioBufferSourceNodes",
            error,
          );
          return false;
        },
      );
    }
    loadedContexts.set(audioContext, promise);
  }
  return promise;
}

export function createMicrophonePlayer(audioContext: BaseAudioContext) {
  return new AudioWorkletNode(audioContext, MicrophonePlayerProcessorName, {
    numberOfInputs: 0,
    numberOfOutputs: 1,
    outputChannelCount: [1],
  });
}
