import { createLogger } from "../../utils/Logger.ts";
import { TxRxMessageType } from "../BaseConnectionManager.ts";
import {
  MicrophoneCommands,
  MicrophoneCompression,
  MicrophoneCompressions,
  MicrophoneConfiguration,
  MicrophoneConfigurationTypes,
  MicrophoneInformationTypes,
  MicrophoneStatuses,
} from "../../sensor/microphone/MicrophoneManager.ts";
import { encodeImaAdpcmFrame } from "../../sensor/microphone/imaAdpcm.ts";
import { encodeMuLawFrame } from "../../sensor/microphone/muLaw.ts";

const logger = createLogger("VirtualConnectionManager", { log: false });

/** What a virtual device's microphone offers (see VirtualDeviceAdapter.microphone) */
export interface VirtualMicrophoneOptions {
  /** Hz, in any order (default [16000]) */
  sampleRates?: number[];
  /** the one it starts with (default: the highest) */
  sampleRate?: number;
  /** how it can encode its samples (default all: "none", "mulaw", "adpcm") */
  compressions?: MicrophoneCompression[];
  /** dB (default -20 to 20) */
  gainRange?: { min: number; max: number };
}

type VirtualMicrophoneConfiguration = Required<Pick<MicrophoneConfiguration, "sampleRate" | "compression" | "gain">>;

/** the microphone status of a virtual device: it streams or it doesn't (no voice detection or inferencing) */
export type VirtualMicrophoneStatus = "idle" | "streaming";

interface VirtualMicrophoneHost {
  readonly options: VirtualMicrophoneOptions;
  readonly isConnected: boolean;
  getMicrophoneData?(sampleCount: number, context: { sampleRate: number; timestamp: number }): ArrayLike<number> | undefined;
  onMicrophoneStatus?(status: VirtualMicrophoneStatus): void;
  onMicrophoneConfiguration?(configuration: MicrophoneConfiguration): void;
  queueRxMessage(messageType: TxRxMessageType, data: number[] | ArrayBuffer | ArrayBufferView): void;
  flushRxMessages(): void;
}

/** a packet's length (ms): what the firmware sends too */
const packetDuration = 20;
/** pulling further behind than this (eg a hidden tab's throttled timers): it skips ahead (the app sees the gap) */
const maxLagDuration = 1000;

/**
 * A virtual device's microphone: answers the microphone messages as the firmware does, and sends the adapter's samples
 * as microphone data while the app has it streaming - pulled (getMicrophoneData), or pushed (push)
 */
export class VirtualMicrophone {
  constructor(private readonly host: VirtualMicrophoneHost) {
    this.#configuration = this.#defaultConfiguration();
  }

  get sampleRates() {
    const sampleRates = this.host.options.sampleRates?.length ? this.host.options.sampleRates : [16000];
    return [...new Set(sampleRates)].sort((a, b) => a - b);
  }
  get compressions() {
    return this.host.options.compressions?.length ? this.host.options.compressions : [...MicrophoneCompressions];
  }
  get gainRange() {
    return this.host.options.gainRange ?? { min: -20, max: 20 };
  }
  #defaultConfiguration(): VirtualMicrophoneConfiguration {
    const { sampleRates } = this;
    const sampleRate = this.host.options.sampleRate;
    return {
      sampleRate: sampleRate && sampleRates.includes(sampleRate) ? sampleRate : sampleRates.at(-1)!,
      compression: this.compressions.includes("none") ? "none" : this.compressions[0],
      gain: 0,
    };
  }

  #configuration: VirtualMicrophoneConfiguration;
  get configuration(): MicrophoneConfiguration {
    return { ...this.#configuration };
  }
  #status: VirtualMicrophoneStatus = "idle";
  get status() {
    return this.#status;
  }

  // MESSAGES
  /** answers one of the microphone's "get" messages; returns whether it's one */
  answer(messageType: TxRxMessageType) {
    switch (messageType) {
      case "getMicrophoneInformation":
        this.host.queueRxMessage(messageType, this.#information());
        return true;
      case "getMicrophoneConfiguration":
        this.host.queueRxMessage(messageType, this.#serializeConfiguration());
        return true;
      case "microphoneStatus":
        this.host.queueRxMessage(messageType, [MicrophoneStatuses.indexOf(this.#status)]);
        return true;
    }
    return false;
  }
  /** handles a microphone message from the app; returns whether it's one */
  onMessage(messageType: TxRxMessageType, dataView: DataView<ArrayBuffer>) {
    switch (messageType) {
      case "setMicrophoneConfiguration":
        this.#setConfiguration(dataView);
        this.host.queueRxMessage("setMicrophoneConfiguration", this.#serializeConfiguration());
        return true;
      case "microphoneCommand": {
        const command = MicrophoneCommands[dataView.getUint8(0)];
        switch (command) {
          case "start":
            this.#setStatus("streaming");
            break;
          case "stop":
            this.#setStatus("idle");
            break;
          case "resetConfiguration":
            this.#updateConfiguration(this.#defaultConfiguration());
            this.host.queueRxMessage("setMicrophoneConfiguration", this.#serializeConfiguration());
            break;
          default:
            // (voice detection and inferencing are firmware features: a virtual device doesn't have them)
            logger.log(`the virtual microphone ignores "${command}"`);
            this.host.queueRxMessage("microphoneStatus", [MicrophoneStatuses.indexOf(this.#status)]);
            break;
        }
        return true;
      }
    }
    return false;
  }

  /** [type u8][length u8][value]... */
  #information() {
    const bytes: number[] = [];
    const add = (type: (typeof MicrophoneInformationTypes)[number], value: number[]) =>
      bytes.push(MicrophoneInformationTypes.indexOf(type), value.length, ...value);
    add("sampleRates", this.sampleRates.flatMap(uint32Bytes));
    add("compressions", this.compressions.map((compression) => MicrophoneCompressions.indexOf(compression)));
    add("vad", [0]);
    const { min, max } = this.gainRange;
    add("gainRange", [int8Byte(min * 2), int8Byte(max * 2)]);
    add("resetConfiguration", [1]);
    return bytes;
  }
  #serializeConfiguration() {
    const { sampleRate, compression, gain } = this.#configuration;
    const bytes: number[] = [];
    const add = (type: (typeof MicrophoneConfigurationTypes)[number], value: number[]) =>
      bytes.push(MicrophoneConfigurationTypes.indexOf(type), value.length, ...value);
    add("sampleRate", uint32Bytes(sampleRate));
    add("compression", [MicrophoneCompressions.indexOf(compression)]);
    add("gain", [int8Byte(gain * 2)]);
    return bytes;
  }
  /** the settings it has, as the app sent them (the others stay) */
  #setConfiguration(dataView: DataView<ArrayBuffer>) {
    const configuration = { ...this.#configuration };
    for (let offset = 0; offset + 2 <= dataView.byteLength; ) {
      const type = MicrophoneConfigurationTypes[dataView.getUint8(offset)];
      const length = dataView.getUint8(offset + 1);
      offset += 2;
      if (offset + length > dataView.byteLength) {
        break;
      }
      switch (type) {
        case "sampleRate":
          if (length == 4) {
            const sampleRate = dataView.getUint32(offset, true);
            if (this.sampleRates.includes(sampleRate)) {
              configuration.sampleRate = sampleRate;
            }
          }
          break;
        case "compression":
          if (length == 1) {
            const compression = MicrophoneCompressions[dataView.getUint8(offset)];
            if (compression && this.compressions.includes(compression)) {
              configuration.compression = compression;
            }
          }
          break;
        case "gain":
          if (length == 1) {
            const { min, max } = this.gainRange;
            configuration.gain = Math.min(Math.max(dataView.getInt8(offset) / 2, min), max);
          }
          break;
      }
      offset += length;
    }
    this.#updateConfiguration(configuration);
  }
  #updateConfiguration(configuration: VirtualMicrophoneConfiguration) {
    const previous = this.#configuration;
    this.#configuration = configuration;
    if (previous.sampleRate != configuration.sampleRate && this.#status == "streaming") {
      // (it restarts at the new rate, like the firmware)
      this.#restart();
    }
    if (
      previous.sampleRate != configuration.sampleRate ||
      previous.compression != configuration.compression ||
      previous.gain != configuration.gain
    ) {
      this.host.onMicrophoneConfiguration?.(this.configuration);
    }
  }

  // STREAMING
  #setStatus(status: VirtualMicrophoneStatus) {
    if (this.#status != status) {
      this.#status = status;
      if (status == "streaming") {
        this.#restart();
      } else {
        this.#stopTimer();
        this.#pending = [];
      }
      this.host.onMicrophoneStatus?.(status);
    }
    this.host.queueRxMessage("microphoneStatus", [MicrophoneStatuses.indexOf(this.#status)]);
  }
  /** (the device's sample index restarts with its status) */
  #sampleIndex = 0;
  #startTime = 0;
  #pulledSamples = 0;
  #timeoutId?: ReturnType<typeof setTimeout>;
  #restart() {
    this.#stopTimer();
    this.#sampleIndex = 0;
    this.#pulledSamples = 0;
    this.#pending = [];
    this.#resampler = undefined;
    this.#startTime = Date.now();
    if (this.host.getMicrophoneData) {
      this.#timeoutId = setTimeout(() => this.#pull(), packetDuration);
    }
  }
  #stopTimer() {
    if (this.#timeoutId != undefined) {
      clearTimeout(this.#timeoutId);
      this.#timeoutId = undefined;
    }
  }
  get #samplesPerPacket() {
    // (even: ADPCM packs two samples per byte)
    return Math.max(2, Math.round((this.#configuration.sampleRate * packetDuration) / 1000 / 2) * 2);
  }
  /** pulls the samples that are due (in packets), from getMicrophoneData */
  #pull() {
    this.#timeoutId = undefined;
    if (this.#status != "streaming" || !this.host.isConnected || !this.host.getMicrophoneData) {
      return;
    }
    const { sampleRate } = this.#configuration;
    const now = Date.now();
    let due = Math.floor(((now - this.#startTime) * sampleRate) / 1000) - this.#pulledSamples;
    const maxLag = (sampleRate * maxLagDuration) / 1000;
    if (due > maxLag) {
      // (fell behind: skip ahead, so the app sees a gap rather than a burst)
      this.#sampleIndex = (this.#sampleIndex + due - this.#samplesPerPacket) >>> 0;
      this.#pulledSamples += due - this.#samplesPerPacket;
      due = this.#samplesPerPacket;
    }
    const samplesPerPacket = this.#samplesPerPacket;
    let didSend = false;
    while (due >= samplesPerPacket) {
      const timestamp = this.#startTime + (this.#pulledSamples * 1000) / sampleRate;
      let samples: ArrayLike<number> | undefined;
      try {
        samples = this.host.getMicrophoneData(samplesPerPacket, { sampleRate, timestamp });
      } catch (error) {
        logger.error("getMicrophoneData threw", error);
      }
      this.#pulledSamples += samplesPerPacket;
      due -= samplesPerPacket;
      if (samples && samples.length > 0) {
        // (exactly a packet: short ones are padded with silence)
        const packet = new Float32Array(samplesPerPacket);
        packet.set(samples.length > samplesPerPacket ? Array.prototype.slice.call(samples, 0, samplesPerPacket) : samples);
        this.#sendPacket(packet);
        didSend = true;
      } else {
        // (nothing for this packet: a gap)
        this.#sampleIndex = (this.#sampleIndex + samplesPerPacket) >>> 0;
      }
    }
    if (didSend) {
      this.host.flushRxMessages();
    }
    this.#timeoutId = setTimeout(() => this.#pull(), packetDuration);
  }

  // PUSHED SAMPLES
  /** samples at the configured rate, waiting for a whole packet */
  #pending: number[] = [];
  /** (where resampling the pushed samples is: their rate, and the last sample and position, for the next push) */
  #resampler?: { sampleRate: number; lastSample: number; position: number };
  /** pushed samples (-1 to 1) at `sampleRate`: sent while it's streaming, resampled to the configured rate */
  #didWarnPushWithPull = false;
  push(samples: ArrayLike<number>, sampleRate: number) {
    if (this.host.getMicrophoneData) {
      // (one or the other: the pulled samples have their own timing)
      if (!this.#didWarnPushWithPull) {
        this.#didWarnPushWithPull = true;
        console.warn("setMicrophoneData is ignored: the virtual device's adapter has getMicrophoneData (its samples are pulled)");
      }
      return;
    }
    if (this.#status != "streaming" || !this.host.isConnected || samples.length == 0) {
      return;
    }
    const outputRate = this.#configuration.sampleRate;
    if (sampleRate == outputRate) {
      for (let i = 0; i < samples.length; i++) this.#pending.push(samples[i]);
    } else {
      // linear, across pushes: positions are in input samples, from the last sample of the previous push (-1)
      if (this.#resampler?.sampleRate != sampleRate) {
        this.#resampler = { sampleRate, lastSample: samples[0], position: 0 };
      }
      const resampler = this.#resampler;
      const step = sampleRate / outputRate;
      let position = resampler.position;
      const at = (index: number) => (index < 0 ? resampler.lastSample : samples[index]);
      while (position <= samples.length - 1) {
        const index = Math.floor(position);
        const fraction = position - index;
        const a = at(index);
        const b = index + 1 <= samples.length - 1 ? at(index + 1) : a;
        this.#pending.push(a + (b - a) * fraction);
        position += step;
      }
      resampler.position = position - samples.length;
      resampler.lastSample = samples[samples.length - 1];
    }
    const samplesPerPacket = this.#samplesPerPacket;
    let didSend = false;
    while (this.#pending.length >= samplesPerPacket) {
      this.#sendPacket(Float32Array.from(this.#pending.splice(0, samplesPerPacket)));
      didSend = true;
    }
    if (didSend) {
      this.host.flushRxMessages();
    }
  }

  /** [first sample index u32], then the samples in the configured compression, with the configured gain */
  #sendPacket(samples: Float32Array) {
    const { compression, gain } = this.#configuration;
    const gainFactor = 10 ** (gain / 20);
    const pcm = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      const sample = Math.min(Math.max(samples[i] * gainFactor, -1), 1);
      pcm[i] = Math.round(sample * 32767);
    }
    let encoded: Uint8Array;
    switch (compression) {
      case "mulaw":
        encoded = encodeMuLawFrame(pcm);
        break;
      case "adpcm":
        encoded = encodeImaAdpcmFrame(pcm);
        break;
      default:
        encoded = new Uint8Array(pcm.buffer);
        break;
    }
    const packet = new Uint8Array(4 + encoded.byteLength);
    new DataView(packet.buffer).setUint32(0, this.#sampleIndex, true);
    packet.set(encoded, 4);
    this.#sampleIndex = (this.#sampleIndex + samples.length) >>> 0;
    this.host.queueRxMessage("microphoneData", packet);
  }

  /** (the device disconnected: it stops, like a real one) */
  stop() {
    this.#stopTimer();
    this.#pending = [];
    this.#resampler = undefined;
    if (this.#status != "idle") {
      this.#status = "idle";
      this.host.onMicrophoneStatus?.("idle");
    }
  }
}

function uint32Bytes(value: number) {
  return [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255];
}
function int8Byte(value: number) {
  return Math.round(value) & 255;
}
