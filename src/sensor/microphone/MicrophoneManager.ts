import Device from "../../Device.ts";
import { SendMessagesCallback } from "../../DeviceMessages.ts";
import { createLogger } from "../../utils/Logger.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import autoBind from "auto-bind";
import { float32ArrayToWav } from "./AudioUtils.ts";
import {
  createMicrophonePlayer,
  loadMicrophonePlayer,
} from "./MicrophonePlayer.ts";

import {
  enumToArrayBuffer,
  parseTypeLengthValues,
} from "../../utils/ParseUtils.ts";
import {
  decode4BitFrame,
  imaAdpcmSampleCount,
  int16ToFloat32,
} from "./imaAdpcm.ts";
import { decodeMuLawSample } from "./muLaw.ts";

const logger = createLogger("MicrophoneManager", { log: false });

/** resamples by `ratio` (output rate / input rate), linearly: cheap, and fine for speech */
function resampleLinear(samples: Float32Array, ratio: number) {
  const output = new Float32Array(
    Math.max(1, Math.round(samples.length * ratio)),
  );
  const step = 1 / ratio;
  for (let i = 0; i < output.length; i++) {
    const position = i * step;
    const index = Math.floor(position);
    const a = samples[Math.min(index, samples.length - 1)];
    const b = samples[Math.min(index + 1, samples.length - 1)];
    output[i] = a + (b - a) * (position - index);
  }
  return output;
}

export const MicrophoneSensorTypes = ["microphone"] as const;
export type MicrophoneSensorType = (typeof MicrophoneSensorTypes)[number];

export const MicrophoneCommands = [
  "start",
  "stop",
  "vad",
  "inferencing",
  /** every setting back to how it starts (the device replies with them all) */
  "resetConfiguration",
] as const;
export type MicrophoneCommand = (typeof MicrophoneCommands)[number];

export const MicrophoneStatuses = [
  "idle",
  "streaming",
  "vad",
  "inferencing",
  "disabled",
] as const;
export type MicrophoneStatus = (typeof MicrophoneStatuses)[number];

// (on the wire, configuration and information are [type u8][length u8][value]..., and unknown types are skipped)
export const MicrophoneConfigurationTypes = [
  "sampleRate",
  "compression",
  "gain",
  "vadSensitivity",
  "vadHangover",
] as const;
export type MicrophoneConfigurationType =
  (typeof MicrophoneConfigurationTypes)[number];

/** how the device encodes its samples: 16-bit, 8-bit mu-law, or 4-bit IMA ADPCM */
export const MicrophoneCompressions = ["none", "mulaw", "adpcm"] as const;
export type MicrophoneCompression = (typeof MicrophoneCompressions)[number];

/**
 * how readily voice detection (the "vad" command) calls a sound voice: "high" catches quieter speech and also more
 * noise, "veryLow" ignores more noise and can miss quiet speech
 */
export const MicrophoneVadSensitivities = [
  "high",
  "medium",
  "low",
  "veryLow",
] as const;
export type MicrophoneVadSensitivity =
  (typeof MicrophoneVadSensitivities)[number];

export const MicrophoneInformationTypes = [
  "sampleRates",
  "compressions",
  "vad",
  "gainRange",
  "resetConfiguration",
  "vadSensitivities",
  "vadHangoverRange",
] as const;
export type MicrophoneInformationType =
  (typeof MicrophoneInformationTypes)[number];

export const MicrophoneMessageTypes = [
  "microphoneStatus",
  "microphoneCommand",
  "getMicrophoneConfiguration",
  "setMicrophoneConfiguration",
  "microphoneData",
  "getMicrophoneInformation",
] as const;
export type MicrophoneMessageType = (typeof MicrophoneMessageTypes)[number];

export type MicrophoneConfiguration = {
  /** Hz (one of microphoneInformation.sampleRates) */
  sampleRate?: number;
  /** one of microphoneInformation.compressions */
  compression?: MicrophoneCompression;
  /** the device's gain in dB, in 0.5dB steps (within microphoneInformation.gainRange) */
  gain?: number;
  /** how readily voice detection calls a sound voice (one of microphoneInformation.vadSensitivities). Applies right away */
  vadSensitivity?: MicrophoneVadSensitivity;
  /**
   * ms voice detection waits after speech stops before it ends (within microphoneInformation.vadHangoverRange): longer
   * keeps short pauses in one clip. Applies right away
   */
  vadHangover?: number;
};

/** what the device's microphone can do (anything it doesn't say is left out) */
export type MicrophoneInformation = {
  /** Hz, low to high. A sampleRate it doesn't have is set to the closest one (between two as close, the higher one) */
  sampleRates?: number[];
  compressions?: MicrophoneCompression[];
  /** whether it can detect voice (the "vad" command) */
  vad?: boolean;
  /** dB */
  gainRange?: { min: number; max: number };
  /** whether resetMicrophoneConfiguration() is available */
  resetConfiguration?: boolean;
  /** the vadSensitivity values it takes */
  vadSensitivities?: MicrophoneVadSensitivity[];
  /** ms (vadHangover) */
  vadHangoverRange?: { min: number; max: number };
};

export const MicrophoneEventTypes = [
  "microphoneStatus",
  "microphoneConfiguration",
  "microphoneData",
  "microphoneInformation",
  "isRecordingMicrophone",
  "startRecordingMicrophone",
  "stopRecordingMicrophone",
  "microphoneRecording",
] as const;
export type MicrophoneEventType = (typeof MicrophoneEventTypes)[number];

export interface MicrophoneRecordingConfiguration {
  sampleOffset: number;
  microphoneConfiguration: Readonly<MicrophoneConfiguration>;
}

export interface MicrophoneEventMessages {
  microphoneStatus: {
    microphoneStatus: MicrophoneStatus;
    previousMicrophoneStatus: MicrophoneStatus;
  };
  microphoneConfiguration: {
    microphoneConfiguration: MicrophoneConfiguration;
  };
  microphoneInformation: {
    microphoneInformation: MicrophoneInformation;
  };
  microphoneData: {
    samples: Float32Array;
    sampleRate: number;
    /** samples missing right before this packet (lost packets, fifo overruns, or VAD silence) */
    skippedSamples: number;
    /** the microphone's configuration for this packet (how it was recorded and sent) */
    microphoneConfiguration: Readonly<MicrophoneConfiguration>;
  };
  isRecordingMicrophone: {
    isRecordingMicrophone: boolean;
  };
  microphoneRecording: {
    samples: Float32Array;
    /** the recording's rate (its first samples' rate: later samples at another rate are resampled to it) */
    sampleRate: number;
    /**
     * the microphone's configurations during the recording: each from its sampleOffset (in the recording's samples)
     * on - one, at 0, unless the configuration changed while recording
     */
    microphoneConfigurations: MicrophoneRecordingConfiguration[];
    blob: Blob;
    url: string;
    /** @internal (for the SDK's own classes) */
    _url?: string;
  };
  startRecordingMicrophone: {};
  stopRecordingMicrophone: {};
}

export type MicrophoneEventDispatcher = EventDispatcher<
  Device,
  MicrophoneEventType,
  MicrophoneEventMessages
>;
export type SendMicrophoneMessagesCallback =
  SendMessagesCallback<MicrophoneMessageType>;

class MicrophoneManager {
  constructor() {
    autoBind(this);
  }

  sendMessages!: SendMicrophoneMessagesCallback;

  eventDispatcher!: MicrophoneEventDispatcher;
  get #dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }
  get waitForEvent() {
    return this.eventDispatcher.waitForEvent;
  }

  // MICROPHONE STATUS
  #microphoneStatus!: MicrophoneStatus;
  get microphoneStatus() {
    return this.#microphoneStatus;
  }
  #parseMicrophoneStatus(dataView: DataView<ArrayBuffer>) {
    const microphoneStatusIndex = dataView.getUint8(0);
    const newMicrophoneStatus = MicrophoneStatuses[microphoneStatusIndex];
    this.#updateMicrophoneStatus(newMicrophoneStatus);
  }
  #updateMicrophoneStatus(newMicrophoneStatus: MicrophoneStatus) {
    logger.assertEnumWithError(MicrophoneStatuses, newMicrophoneStatus);
    if (newMicrophoneStatus == this.#microphoneStatus) {
      logger.log(`redundant microphoneStatus ${newMicrophoneStatus}`);
      return;
    }
    const previousMicrophoneStatus = this.#microphoneStatus;
    this.#microphoneStatus = newMicrophoneStatus;
    logger.log(`updated microphoneStatus to "${this.microphoneStatus}"`);

    this.#clearPlayback();

    // every status change restarts the device's sample index at 0
    this.#nextSampleIndex = undefined;

    this.#dispatchEvent("microphoneStatus", {
      microphoneStatus: this.microphoneStatus,
      previousMicrophoneStatus,
    });
  }

  // MICROPHONE COMMAND
  async #sendMicrophoneCommand(
    command: MicrophoneCommand,
    sendImmediately?: boolean,
  ) {
    logger.assertEnumWithError(MicrophoneCommands, command);
    logger.log(`sending microphone command "${command}"`);

    const promise = this.waitForEvent("microphoneStatus");
    logger.log(`setting command "${command}"`);

    this.sendMessages(
      [
        {
          type: "microphoneCommand",
          data: enumToArrayBuffer(MicrophoneCommands, command),
        },
      ],
      sendImmediately,
    );

    await promise;
  }
  #parseMicrophoneCommand(dataView: DataView<ArrayBuffer>) {
    logger.log("parseMicrophoneCommand", dataView);
    const commandEnum = dataView.getUint8(0);
    const command = MicrophoneCommands[commandEnum];
    logger.assertEnumWithError(MicrophoneCommands, command);
    logger.log({ command });
    // TODO
  }
  #assertIsIdle() {
    logger.assertWithError(
      this.#microphoneStatus == "idle",
      `microphone is not idle - currently ${this.#microphoneStatus}`,
    );
  }
  #assertIsNotIdle() {
    logger.assertWithError(
      this.#microphoneStatus != "idle",
      `microphone is idle`,
    );
  }
  #assertIsNotDisabled() {
    logger.assertWithError(
      this.#microphoneStatus != "disabled",
      `microphone is disabled`,
    );
  }
  #assertIsStreaming() {
    logger.assertWithError(
      this.#microphoneStatus == "streaming",
      `microphone is not recording - currently ${this.#microphoneStatus}`,
    );
  }

  async start(sendImmediately?: boolean) {
    // this.#assertIsNotDisabled();
    await this.#sendMicrophoneCommand("start", sendImmediately);
  }
  async stop(stopRecording?: boolean, sendImmediately?: boolean) {
    if (this.microphoneStatus == "idle") {
      logger.log("microphone is already idle");
      return;
    }
    // TODO: - stop recording?
    await this.#sendMicrophoneCommand("stop", sendImmediately);
  }
  async vad(sendImmediately?: boolean) {
    logger.assertWithError(
      this.#microphoneInformation.vad != false,
      "this microphone can't detect voice (microphoneInformation.vad is false)",
    );
    await this.#sendMicrophoneCommand("vad", sendImmediately);
  }
  /**
   * Puts every setting back to how it starts (the device's defaults), and resolves with the configuration. While
   * streaming, the microphone restarts with them (as with setMicrophoneConfiguration)
   */
  async resetConfiguration(sendImmediately?: boolean) {
    logger.assertWithError(
      this.#microphoneInformation.resetConfiguration,
      "this microphone can't reset its configuration (microphoneInformation.resetConfiguration isn't true)",
    );
    logger.assertWithError(
      this.#microphoneStatus != "inferencing",
      "microphone is busy inferencing",
    );
    const promise = this.waitForEvent("microphoneConfiguration");
    this.sendMessages(
      [
        {
          type: "microphoneCommand",
          data: enumToArrayBuffer(MicrophoneCommands, "resetConfiguration"),
        },
      ],
      sendImmediately,
    );
    await promise;
    return this.#microphoneConfiguration;
  }
  async toggle(sendImmediately?: boolean) {
    switch (this.microphoneStatus) {
      case "idle":
        this.start(sendImmediately);
        break;
      case "streaming":
        this.stop(undefined, sendImmediately);
        break;
    }
  }

  // MICROPHONE DATA
  #assertValidCompression() {
    logger.assertEnumWithError(MicrophoneCompressions, this.compression!);
  }
  #fadeDuration = 0.01;
  #applyFade = false;
  #playbackTime = 0;
  #minLead = 0.02;
  #targetLead = 0.12;
  #maxLead = 0.6;
  #pendingBufferSources: AudioBufferSourceNode[] = [];

  // HEADER
  // every microphoneData message starts with a uint32 (little-endian): the device-side index of the
  // packet's first sample, counted at the configured sample rate since the microphone was turned on
  static readonly MicrophoneDataHeaderLength = 4;
  // with resampling on the device, the sample count deduced from the payload can be off by one
  static readonly SampleIndexTolerance = 1;
  /** index the next packet should start at if nothing was skipped */
  #nextSampleIndex?: number;
  #getSkippedSamples(firstSampleIndex: number) {
    if (this.#nextSampleIndex == undefined) {
      return 0;
    }
    // signed 32-bit difference, so wrapping past 2^32 still works
    const difference = (firstSampleIndex - this.#nextSampleIndex) | 0;
    if (difference < 0) {
      if (difference < -MicrophoneManager.SampleIndexTolerance) {
        logger.log(
          `sample index went back (${this.#nextSampleIndex} -> ${firstSampleIndex}) - assuming restart`,
        );
      }
      return 0;
    }
    if (difference <= MicrophoneManager.SampleIndexTolerance) {
      return 0;
    }
    return difference;
  }

  #parseMicrophoneData(_dataView: DataView<ArrayBuffer>) {
    this.#assertValidCompression();

    logger.log("parsing microphone data", _dataView);

    const headerLength = MicrophoneManager.MicrophoneDataHeaderLength;
    if (_dataView.byteLength < headerLength) {
      logger.log(
        `microphoneData too short for header (${_dataView.byteLength} bytes)`,
      );
      return;
    }
    const firstSampleIndex = _dataView.getUint32(0, true);
    const dataView = new DataView(
      _dataView.buffer,
      _dataView.byteOffset + headerLength,
      _dataView.byteLength - headerLength,
    );

    let numberOfSamples: number | undefined;
    switch (this.compression) {
      case "none":
        numberOfSamples = dataView.byteLength / 2;
        break;
      case "mulaw":
        numberOfSamples = dataView.byteLength;
        break;
      case "adpcm":
        numberOfSamples = imaAdpcmSampleCount(dataView.byteLength);
        break;
      default:
        throw `uncaught compression "${this.compression}"`;
    }

    let samples: Float32Array | undefined;

    switch (this.compression) {
      case "none":
        samples = new Float32Array(numberOfSamples);
        for (let i = 0; i < numberOfSamples; i++) {
          samples[i] = dataView.getInt16(i * 2, true) / 2 ** 15; // Normalize to [-1, 1]
        }
        break;
      case "mulaw":
        samples = new Float32Array(numberOfSamples);
        for (let i = 0; i < numberOfSamples; i++) {
          samples[i] = decodeMuLawSample(dataView.getUint8(i)) / 2 ** 15; // Normalize to [-1, 1]
        }
        break;
      case "adpcm":
        samples = int16ToFloat32(decode4BitFrame(dataView, true));
        break;
      default:
        throw `uncaught compression "${this.compression}"`;
    }

    if (this.#softwareGain != 1) {
      const gain = this.#softwareGain;
      for (let i = 0; i < samples.length; i++) {
        const sample = samples[i] * gain;
        samples[i] = sample > 1 ? 1 : sample < -1 ? -1 : sample; // (stays in [-1, 1]: loud parts clip)
      }
    }

    logger.log("samples", samples);

    // (the first packet after a status change: the device's index restarted, so a pause can only be timed)
    const isIndexRestart = this.#nextSampleIndex == undefined;
    const skippedSamples = this.#getSkippedSamples(firstSampleIndex);
    if (skippedSamples > 0) {
      logger.log(
        `skipped ${skippedSamples} samples before ${firstSampleIndex}`,
      );
    }
    // trust the device's index over our own count, so rounding never accumulates
    this.#nextSampleIndex = (firstSampleIndex + samples.length) >>> 0;

    const microphoneConfiguration = this.#getMicrophoneConfigurationSnapshot();
    if (this.#isRecording && this.#microphoneRecordingData) {
      this.#addRecordingSamples(
        samples,
        skippedSamples,
        isIndexRestart,
        microphoneConfiguration,
      );
    }

    if (this.#audioContext && this.#gainNode) {
      if (this.#player) {
        // (a copy: the samples also go to the microphoneData event and recordings)
        const copy = samples.slice();
        this.#player.port.postMessage(
          { samples: copy, sampleRate: this.sampleRate! },
          [copy.buffer],
        );
      } else {
        this.#scheduleBufferSource(samples);
      }
    }

    this.#dispatchEvent("microphoneData", {
      samples,
      sampleRate: this.sampleRate!,
      skippedSamples,
      microphoneConfiguration,
    });
  }
  /** a frozen copy of the configuration, shared by the packets until it changes */
  #microphoneConfigurationSnapshot?: Readonly<MicrophoneConfiguration>;
  #getMicrophoneConfigurationSnapshot() {
    this.#microphoneConfigurationSnapshot ??= Object.freeze({
      ...this.#microphoneConfiguration,
    });
    return this.#microphoneConfigurationSnapshot;
  }
  /**
   * Fallback playback (no AudioWorklet): a node per packet, each starting where the last one ends, about
   * #targetLead ahead (re-anchored when that drifts outside #minLead..#maxLead)
   */
  #scheduleBufferSource(samples: Float32Array) {
    const audioContext = this.#audioContext!;
    const audioBuffer = audioContext.createBuffer(
      1,
      samples.length,
      this.sampleRate!,
    );
    audioBuffer.getChannelData(0).set(samples);

    const bufferSource = audioContext.createBufferSource();
    bufferSource.onended = () => {
      bufferSource.disconnect();
      this.#pendingBufferSources.splice(
        this.#pendingBufferSources.indexOf(bufferSource),
        1,
      );
    };
    bufferSource.buffer = audioBuffer;

    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = this.sampleRate!;

    if (this.#applyFade) {
      for (let i = 0; i < this.#fadeDuration * sampleRate; i++) {
        channelData[i] *= i / (this.#fadeDuration * sampleRate);
      }

      for (
        let i = channelData.length - 1;
        i >= channelData.length - this.#fadeDuration * sampleRate;
        i--
      ) {
        channelData[i] *=
          (channelData.length - i) / (this.#fadeDuration * sampleRate);
      }
    }

    bufferSource.connect(this.#gainNode!);

    const now = audioContext.currentTime;

    if (
      this.#playbackTime < now + this.#minLead ||
      this.#playbackTime > now + this.#maxLead
    ) {
      this.#playbackTime = now + this.#targetLead;
    }
    bufferSource.start(this.#playbackTime);
    this.#pendingBufferSources.push(bufferSource);
    this.#playbackTime += audioBuffer.duration;
  }
  // CONFIG
  #microphoneConfiguration: MicrophoneConfiguration = {};
  get microphoneConfiguration() {
    return this.#microphoneConfiguration;
  }
  #availableMicrophoneConfigurationTypes!: MicrophoneConfigurationType[];
  get availableMicrophoneConfigurationTypes() {
    return this.#availableMicrophoneConfigurationTypes;
  }

  get sampleRate() {
    return this.#microphoneConfiguration.sampleRate;
  }
  get compression() {
    return this.#microphoneConfiguration.compression;
  }

  #parseMicrophoneConfiguration(dataView: DataView<ArrayBuffer>) {
    const parsedMicrophoneConfiguration: MicrophoneConfiguration = {};

    parseTypeLengthValues(
      dataView,
      MicrophoneConfigurationTypes,
      (type, value) => {
        switch (type) {
          case "sampleRate":
            if (value.byteLength == 4) {
              parsedMicrophoneConfiguration.sampleRate = value.getUint32(
                0,
                true,
              );
            }
            break;
          case "compression":
            if (value.byteLength == 1) {
              const compression = MicrophoneCompressions[value.getUint8(0)];
              if (compression) {
                parsedMicrophoneConfiguration.compression = compression;
              }
            }
            break;
          case "gain":
            if (value.byteLength == 1) {
              parsedMicrophoneConfiguration.gain = value.getInt8(0) / 2;
            }
            break;
          case "vadSensitivity":
            if (value.byteLength == 1) {
              const vadSensitivity =
                MicrophoneVadSensitivities[value.getUint8(0)];
              if (vadSensitivity) {
                parsedMicrophoneConfiguration.vadSensitivity = vadSensitivity;
              }
            }
            break;
          case "vadHangover":
            if (value.byteLength == 2) {
              parsedMicrophoneConfiguration.vadHangover = value.getUint16(
                0,
                true,
              );
            }
            break;
        }
      },
    );

    logger.log({ parsedMicrophoneConfiguration });
    // (merged: a configuration can come in several messages)
    Object.assign(this.#microphoneConfiguration, parsedMicrophoneConfiguration);
    this.#microphoneConfigurationSnapshot = undefined;
    this.#availableMicrophoneConfigurationTypes = Object.keys(
      this.#microphoneConfiguration,
    ) as MicrophoneConfigurationType[];
    this.#dispatchEvent("microphoneConfiguration", {
      microphoneConfiguration: this.#microphoneConfiguration,
    });
  }

  // INFORMATION
  #microphoneInformation: MicrophoneInformation = {};
  /** what the device's microphone can do (sample rates, compressions, voice detection, gain range) */
  get microphoneInformation() {
    return this.#microphoneInformation;
  }
  #parseMicrophoneInformation(dataView: DataView<ArrayBuffer>) {
    // (merged: the information can come in several messages)
    const microphoneInformation = this.#microphoneInformation;

    parseTypeLengthValues(
      dataView,
      MicrophoneInformationTypes,
      (type, value) => {
        switch (type) {
          case "sampleRates":
            // (added to: a list can be split into entries)
            microphoneInformation.sampleRates ??= [];
            for (let i = 0; i + 4 <= value.byteLength; i += 4) {
              const sampleRate = value.getUint32(i, true);
              if (!microphoneInformation.sampleRates.includes(sampleRate)) {
                microphoneInformation.sampleRates.push(sampleRate);
              }
            }
            // (low to high, whatever order the device sends them in)
            microphoneInformation.sampleRates.sort((a, b) => a - b);
            break;
          case "compressions":
            microphoneInformation.compressions ??= [];
            for (let i = 0; i < value.byteLength; i++) {
              const compression = MicrophoneCompressions[value.getUint8(i)];
              // (ones this SDK can't decode are left out)
              if (
                compression &&
                !microphoneInformation.compressions.includes(compression)
              ) {
                microphoneInformation.compressions.push(compression);
              }
            }
            break;
          case "vad":
            if (value.byteLength == 1) {
              microphoneInformation.vad = value.getUint8(0) != 0;
            }
            break;
          case "gainRange":
            if (value.byteLength == 2) {
              microphoneInformation.gainRange = {
                min: value.getInt8(0) / 2,
                max: value.getInt8(1) / 2,
              };
            }
            break;
          case "resetConfiguration":
            if (value.byteLength == 1) {
              microphoneInformation.resetConfiguration = value.getUint8(0) != 0;
            }
            break;
          case "vadSensitivities":
            microphoneInformation.vadSensitivities ??= [];
            for (let i = 0; i < value.byteLength; i++) {
              const vadSensitivity = MicrophoneVadSensitivities[value.getUint8(i)];
              if (
                vadSensitivity &&
                !microphoneInformation.vadSensitivities.includes(vadSensitivity)
              ) {
                microphoneInformation.vadSensitivities.push(vadSensitivity);
              }
            }
            break;
          case "vadHangoverRange":
            if (value.byteLength == 4) {
              microphoneInformation.vadHangoverRange = {
                min: value.getUint16(0, true),
                max: value.getUint16(2, true),
              };
            }
            break;
        }
      },
    );

    logger.log({ microphoneInformation });
    this.#dispatchEvent("microphoneInformation", {
      microphoneInformation,
    });
  }

  /**
   * Changes some of the microphone's settings, and resolves with its configuration once the device has applied them.
   * - sampleRate is snapped to the closest one the device has, gain to its range in 0.5dB steps, and vadHangover to its
   *   range in whole ms
   * - throws for a setting the device doesn't have, a compression or vadSensitivity it doesn't have, or a value of the
   *   wrong type
   */
  async setMicrophoneConfiguration(
    newMicrophoneConfiguration: MicrophoneConfiguration,
  ) {
    logger.log({ newMicrophoneConfiguration });
    const microphoneConfiguration: MicrophoneConfiguration = {};
    (
      Object.keys(newMicrophoneConfiguration) as MicrophoneConfigurationType[]
    ).forEach((type) => {
      this.#assertAvailableMicrophoneConfigurationType(type);
      const value = this.#getValidValue(type, newMicrophoneConfiguration[type]);
      // (only what changes)
      if (this.#microphoneConfiguration[type] != value) {
        // @ts-expect-error
        microphoneConfiguration[type] = value;
      }
    });
    if (Object.keys(microphoneConfiguration).length == 0) {
      logger.log("redundant microphone configuration");
      return this.#microphoneConfiguration;
    }
    const setMicrophoneConfigurationData = this.#createData(
      microphoneConfiguration,
    );
    logger.log({ setMicrophoneConfigurationData });

    const promise = this.waitForEvent("microphoneConfiguration");
    this.sendMessages([
      {
        type: "setMicrophoneConfiguration",
        data: setMicrophoneConfigurationData.buffer,
      },
    ]);
    await promise;

    // (the device may still not apply a value - e.g. while it's busy inferencing)
    (
      Object.keys(microphoneConfiguration) as MicrophoneConfigurationType[]
    ).forEach((type) => {
      const sent = microphoneConfiguration[type];
      const actual = this.#microphoneConfiguration[type];
      if (sent != actual) {
        logger.warn(`microphone ${type} is ${actual} (asked for ${sent})`);
      }
    });
    return this.#microphoneConfiguration;
  }

  #assertAvailableMicrophoneConfigurationType(
    microphoneConfigurationType: MicrophoneConfigurationType,
  ) {
    logger.assertWithError(
      this.#availableMicrophoneConfigurationTypes,
      "must get initial microphoneConfiguration",
    );
    const isMicrophoneConfigurationTypeAvailable =
      this.#availableMicrophoneConfigurationTypes?.includes(
        microphoneConfigurationType,
      );
    logger.assertWithError(
      isMicrophoneConfigurationTypeAvailable,
      `unavailable microphone configuration type "${microphoneConfigurationType}"`,
    );
    return isMicrophoneConfigurationTypeAvailable;
  }

  static AssertValidMicrophoneConfigurationType(
    microphoneConfigurationType: MicrophoneConfigurationType,
  ) {
    logger.assertEnumWithError(
      MicrophoneConfigurationTypes,
      microphoneConfigurationType,
    );
  }
  static AssertValidMicrophoneConfigurationTypeEnum(
    microphoneConfigurationTypeEnum: number,
  ) {
    logger.assertTypeWithError(microphoneConfigurationTypeEnum, "number");
    logger.assertWithError(
      microphoneConfigurationTypeEnum in MicrophoneConfigurationTypes,
      `invalid microphoneConfigurationTypeEnum ${microphoneConfigurationTypeEnum}`,
    );
  }

  /** the value as it's sent: sampleRate snapped to the closest one the device has, gain to its range in 0.5dB steps */
  #getValidValue(
    type: MicrophoneConfigurationType,
    value: MicrophoneConfiguration[MicrophoneConfigurationType],
  ) {
    const information = this.#microphoneInformation;
    switch (type) {
      case "sampleRate": {
        logger.assertWithError(
          typeof value == "number" && Number.isFinite(value),
          `microphone sampleRate must be a number (got ${value})`,
        );
        const sampleRates = information.sampleRates;
        if (!sampleRates?.length) {
          return value;
        }
        // the closest one it has (between two as close, the higher one)
        return sampleRates.reduce((closest, sampleRate) => {
          const distance = Math.abs(sampleRate - (value as number));
          const closestDistance = Math.abs(closest - (value as number));
          return distance < closestDistance || (distance == closestDistance && sampleRate > closest)
            ? sampleRate
            : closest;
        });
      }
      case "compression":
        logger.assertEnumWithError(
          MicrophoneCompressions,
          value as MicrophoneCompression,
        );
        logger.assertWithError(
          information.compressions?.includes(value as MicrophoneCompression) ??
            true,
          `unsupported microphone compression "${value}" (supported: ${information.compressions?.join(", ")})`,
        );
        return value;
      case "gain": {
        logger.assertWithError(
          typeof value == "number" && Number.isFinite(value),
          `microphone gain must be a number (got ${value})`,
        );
        let gain = Math.round((value as number) * 2) / 2;
        const range = information.gainRange;
        if (range) {
          gain = Math.min(Math.max(gain, range.min), range.max);
        }
        return gain;
      }
      case "vadSensitivity":
        logger.assertEnumWithError(
          MicrophoneVadSensitivities,
          value as MicrophoneVadSensitivity,
        );
        logger.assertWithError(
          information.vadSensitivities?.includes(
            value as MicrophoneVadSensitivity,
          ) ?? true,
          `unsupported microphone vadSensitivity "${value}" (supported: ${information.vadSensitivities?.join(", ")})`,
        );
        return value;
      case "vadHangover": {
        logger.assertWithError(
          typeof value == "number" && Number.isFinite(value),
          `microphone vadHangover must be a number of ms (got ${value})`,
        );
        let vadHangover = Math.round(value as number);
        const range = information.vadHangoverRange;
        if (range) {
          vadHangover = Math.min(Math.max(vadHangover, range.min), range.max);
        }
        return Math.min(Math.max(vadHangover, 0), 0xffff);
      }
    }
    return value;
  }

  /** the whole current configuration as one "getMicrophoneConfiguration" message (e.g. for a server's new client) */
  serializeMicrophoneConfiguration() {
    return this.#createData(this.#microphoneConfiguration);
  }
  /** the whole microphone information as one "getMicrophoneInformation" message (e.g. for a server's new client) */
  serializeMicrophoneInformation() {
    const {
      sampleRates,
      compressions,
      vad,
      gainRange,
      resetConfiguration,
      vadSensitivities,
      vadHangoverRange,
    } = this.#microphoneInformation;
    const bytes: number[] = [];
    const add = (type: MicrophoneInformationType, value: number[]) =>
      bytes.push(MicrophoneInformationTypes.indexOf(type), value.length, ...value);
    if (sampleRates) {
      add(
        "sampleRates",
        sampleRates.flatMap((sampleRate) => [
          sampleRate & 0xff,
          (sampleRate >>> 8) & 0xff,
          (sampleRate >>> 16) & 0xff,
          (sampleRate >>> 24) & 0xff,
        ]),
      );
    }
    if (compressions) {
      add(
        "compressions",
        compressions.map((compression) =>
          MicrophoneCompressions.indexOf(compression),
        ),
      );
    }
    if (vad != undefined) {
      add("vad", [vad ? 1 : 0]);
    }
    if (resetConfiguration != undefined) {
      add("resetConfiguration", [resetConfiguration ? 1 : 0]);
    }
    if (gainRange) {
      add("gainRange", [
        Math.round(gainRange.min * 2) & 0xff,
        Math.round(gainRange.max * 2) & 0xff,
      ]);
    }
    if (vadSensitivities) {
      add(
        "vadSensitivities",
        vadSensitivities.map((vadSensitivity) =>
          MicrophoneVadSensitivities.indexOf(vadSensitivity),
        ),
      );
    }
    if (vadHangoverRange) {
      add("vadHangoverRange", [
        vadHangoverRange.min & 0xff,
        (vadHangoverRange.min >> 8) & 0xff,
        vadHangoverRange.max & 0xff,
        (vadHangoverRange.max >> 8) & 0xff,
      ]);
    }
    return new DataView(Uint8Array.from(bytes).buffer);
  }

  #createData(microphoneConfiguration: MicrophoneConfiguration) {
    const microphoneConfigurationTypes = Object.keys(
      microphoneConfiguration,
    ) as MicrophoneConfigurationType[];

    const bytes: number[] = [];
    microphoneConfigurationTypes.forEach((microphoneConfigurationType) => {
      MicrophoneManager.AssertValidMicrophoneConfigurationType(
        microphoneConfigurationType,
      );
      const value = microphoneConfiguration[microphoneConfigurationType];
      bytes.push(
        MicrophoneConfigurationTypes.indexOf(microphoneConfigurationType),
      );
      switch (microphoneConfigurationType) {
        case "sampleRate":
          {
            const sampleRate = value as number;
            bytes.push(
              4,
              sampleRate & 0xff,
              (sampleRate >> 8) & 0xff,
              (sampleRate >> 16) & 0xff,
              (sampleRate >>> 24) & 0xff,
            );
          }
          break;
        case "compression":
          bytes.push(
            1,
            MicrophoneCompressions.indexOf(value as MicrophoneCompression),
          );
          break;
        case "gain":
          // (0.5dB steps)
          bytes.push(1, Math.round((value as number) * 2) & 0xff);
          break;
        case "vadSensitivity":
          bytes.push(
            1,
            MicrophoneVadSensitivities.indexOf(
              value as MicrophoneVadSensitivity,
            ),
          );
          break;
        case "vadHangover": {
          const vadHangover = value as number;
          bytes.push(2, vadHangover & 0xff, (vadHangover >> 8) & 0xff);
          break;
        }
      }
    });
    const dataView = new DataView(Uint8Array.from(bytes).buffer);
    logger.log({ microphoneConfigurationData: dataView });
    return dataView;
  }

  // MESSAGE
  parseMessage(
    messageType: MicrophoneMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "microphoneStatus":
        this.#parseMicrophoneStatus(dataView);
        break;
      case "getMicrophoneConfiguration":
      case "setMicrophoneConfiguration":
        this.#parseMicrophoneConfiguration(dataView);
        break;
      case "microphoneData":
        this.#parseMicrophoneData(dataView);
        break;
      case "microphoneCommand":
        this.#parseMicrophoneCommand(dataView);
        break;
      case "getMicrophoneInformation":
        this.#parseMicrophoneInformation(dataView);
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  #audioContext?: AudioContext;
  get audioContext() {
    return this.#audioContext;
  }
  /**
   * Where the microphone plays (through gainNode, then mediaStreamDestination). Assigning another context replaces
   * gainNode and mediaStreamDestination with new ones (nodes can't be shared between contexts)
   */
  set audioContext(newAudioContext) {
    if (this.#audioContext == newAudioContext) {
      logger.log("redundant audioContext assignment", this.#audioContext);
      return;
    }

    // the previous context's nodes
    this.#clearPlayback();
    if (this.#player) {
      this.#player.port.postMessage({ close: true });
      this.#player.disconnect();
      this.#player = undefined;
    }
    if (this.#mediaStreamDestination) {
      this.#mediaStreamDestination.disconnect();
      this.#mediaStreamDestination = undefined;
    }
    if (this.#gainNode) {
      this.#gainNode.disconnect();
      this.#gainNode = undefined;
    }

    this.#audioContext = newAudioContext;

    logger.log("assigned new audioContext", this.#audioContext);
    if (newAudioContext) {
      this.#playbackTime = newAudioContext.currentTime;
      // (until it's loaded, or if it can't be, packets are played with AudioBufferSourceNodes)
      loadMicrophonePlayer(newAudioContext).then((canUsePlayer) => {
        if (!canUsePlayer || this.#audioContext != newAudioContext) {
          return;
        }
        this.#player = createMicrophonePlayer(newAudioContext);
        if (this.#gainNode) {
          this.#player.connect(this.#gainNode);
        }
        logger.log("using the microphone player");
      });
    }
  }

  /** the AudioWorkletNode playing the samples (see MicrophonePlayer.ts) */
  #player?: AudioWorkletNode;
  /** drops what's waiting to be played (eg the microphone stopped) */
  #clearPlayback() {
    this.#pendingBufferSources.forEach((bufferSource) => {
      bufferSource.stop();
      bufferSource.disconnect();
    });
    this.#pendingBufferSources.length = 0;
    this.#player?.port.postMessage({ reset: true });
  }

  #softwareGain = 1;
  /**
   * Multiplies every sample as it's received (default 1, eg 4 for a quiet microphone), so everything gets it: the
   * microphoneData event's samples, recordings and playback. Samples stay in [-1, 1], so loud parts clip.
   * gainNode is separate and only changes playback (it needs an audioContext): the two multiply. Done here, after the
   * device's own gain (see MicrophoneConfiguration.gain)
   */
  get softwareGain() {
    return this.#softwareGain;
  }
  set softwareGain(newSoftwareGain: number) {
    logger.assertWithError(
      Number.isFinite(newSoftwareGain) && newSoftwareGain >= 0,
      `microphone softwareGain must be a number 0 or more (got ${newSoftwareGain})`,
    );
    this.#softwareGain = newSoftwareGain;
  }

  #gainNode?: GainNode;
  /**
   * Playback only (the audioContext's output, mediaStreamDestination): changes how loud it plays, not the samples
   * (see softwareGain for that). Needs an audioContext
   */
  get gainNode() {
    logger.assertWithError(
      this.#audioContext,
      "audioContext assignment required for gainNode",
    );
    if (!this.#gainNode) {
      logger.log("creating gainNode...");
      this.#gainNode = this.#audioContext!.createGain();
      this.#player?.connect(this.#gainNode);
      logger.log("created gainNode", this.#gainNode);
    }
    return this.#gainNode;
  }

  #mediaStreamDestination?: MediaStreamAudioDestinationNode;
  get mediaStreamDestination() {
    logger.assertWithError(
      this.#audioContext,
      "audioContext assignment required for mediaStreamDestination",
    );
    if (!this.#mediaStreamDestination) {
      logger.log("creating mediaStreamDestination...");
      this.#mediaStreamDestination =
        this.#audioContext!.createMediaStreamDestination();
      this.gainNode?.connect(this.#mediaStreamDestination);
      logger.log(
        "created mediaStreamDestination",
        this.#mediaStreamDestination,
      );
    }
    return this.#mediaStreamDestination;
  }

  #isRecording = false;
  get isRecording() {
    return this.#isRecording;
  }
  #microphoneRecordingData?: Float32Array[];
  /** the recording's rate: the rate of its first samples (later samples at another rate are resampled to it) */
  #recordingSampleRate?: number;
  #recordingLength = 0;
  #recordingConfigurations: MicrophoneRecordingConfiguration[] = [];
  /** when the last recorded packet arrived (ms), to time a pause in the microphone */
  #recordingLastPacketTime?: number;
  #addRecordingSamples(
    samples: Float32Array,
    skippedSamples: number,
    isIndexRestart: boolean,
    microphoneConfiguration: Readonly<MicrophoneConfiguration>,
  ) {
    const data = this.#microphoneRecordingData!;
    const sampleRate = this.sampleRate!;
    const now = performance.now();
    if (this.#recordingSampleRate == undefined) {
      this.#recordingSampleRate = sampleRate;
    }
    const recordingSampleRate = this.#recordingSampleRate;
    const rateRatio = recordingSampleRate / sampleRate;

    // only gaps that happen during a recording are filled - not the time before its first packet
    if (data.length > 0) {
      let silentSamples = Math.round(skippedSamples * rateRatio);
      if (isIndexRestart && this.#recordingLastPacketTime != undefined) {
        // the microphone was stopped (or changed mode) and started again: keep the pause, so the recording lasts
        // as long as it ran (and stays in sync with eg a camera recording)
        const pauseSeconds =
          (now - this.#recordingLastPacketTime) / 1000 -
          samples.length / sampleRate;
        silentSamples = Math.max(
          silentSamples,
          Math.round(pauseSeconds * recordingSampleRate),
        );
      }
      if (silentSamples > 0) {
        logger.log(`adding ${silentSamples} samples of silence`);
        data.push(new Float32Array(silentSamples));
        this.#recordingLength += silentSamples;
      }
    }
    if (
      this.#recordingConfigurations.at(-1)?.microphoneConfiguration !=
      microphoneConfiguration
    ) {
      this.#recordingConfigurations.push({
        sampleOffset: this.#recordingLength,
        microphoneConfiguration,
      });
    }
    const recordingSamples =
      sampleRate == recordingSampleRate
        ? samples
        : resampleLinear(samples, rateRatio);
    data.push(recordingSamples);
    this.#recordingLength += recordingSamples.length;
    this.#recordingLastPacketTime = now;
  }
  startRecording() {
    if (this.isRecording) {
      logger.log("already recording microphone");
      return;
    }
    this.#microphoneRecordingData = [];
    this.#recordingSampleRate = undefined;
    this.#recordingLength = 0;
    this.#recordingConfigurations = [];
    this.#recordingLastPacketTime = undefined;
    this.#isRecording = true;
    this.#dispatchEvent("isRecordingMicrophone", {
      isRecordingMicrophone: this.isRecording,
    });
    this.#dispatchEvent("startRecordingMicrophone", {});
  }
  stopRecording() {
    if (!this.isRecording) {
      logger.log("already not recording");
      return;
    }
    this.#isRecording = false;
    if (
      this.#microphoneRecordingData &&
      this.#microphoneRecordingData.length > 0
    ) {
      logger.log(
        "parsing microphone data...",
        this.#microphoneRecordingData.length,
      );
      // (one copy into the final array; the chunks are let go before the WAV is made)
      const samples = new Float32Array(this.#recordingLength);
      let offset = 0;
      for (const chunk of this.#microphoneRecordingData) {
        samples.set(chunk, offset);
        offset += chunk.length;
      }
      this.#microphoneRecordingData = undefined;

      const blob = float32ArrayToWav(samples, this.#recordingSampleRate!, 1);
      this.#dispatchEvent("microphoneRecording", {
        get url() {
          if (!this._url) {
            this._url = URL.createObjectURL(this.blob);
          }
          return this._url;
        },
        samples,
        sampleRate: this.#recordingSampleRate!,
        microphoneConfigurations: this.#recordingConfigurations,
        blob,
      });
    }
    this.#microphoneRecordingData = undefined;
    this.#dispatchEvent("isRecordingMicrophone", {
      isRecordingMicrophone: this.isRecording,
    });
    this.#dispatchEvent("stopRecordingMicrophone", {});
  }
  toggleRecording() {
    if (this.#isRecording) {
      this.stopRecording();
    } else {
      this.startRecording();
    }
  }

  get isDisabled() {
    return this.#microphoneStatus == "disabled";
  }

  clear() {
    // @ts-ignore
    this.#microphoneStatus = undefined;
    this.#microphoneConfiguration = {};
    this.#microphoneInformation = {};
    this.#nextSampleIndex = undefined;
    if (this.isRecording) {
      this.stopRecording();
    }
  }
}

export default MicrophoneManager;
