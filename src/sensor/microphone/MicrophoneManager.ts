import Device, { SendMessagesCallback } from "../../Device.ts";
import { createConsole } from "../../utils/Console.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import autoBind from "auto-bind";
import { concatenateArrayBuffers } from "../../utils/ArrayBufferUtils.ts";
import { float32ArrayToWav } from "./AudioUtils.ts";

import * as _alawmulaw from "alawmulaw";
import { enumToArrayBuffer } from "../../utils/ParseUtils.ts";
import {
  decode4BitFrame,
  imaAdpcmSampleCount,
  int16ToFloat32,
} from "./imaAdpcm.ts";
const alawmulaw = (_alawmulaw as any).default ?? _alawmulaw;
const { mulaw } = alawmulaw;

const _console = createConsole("MicrophoneManager", { log: false });

export const MicrophoneSensorTypes = ["microphone"] as const;
export type MicrophoneSensorType = (typeof MicrophoneSensorTypes)[number];

export const MicrophoneCommands = [
  "start",
  "stop",
  "vad",
  "inferencing",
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

export const MicrophoneConfigurationTypes = ["sampleRate", "bitDepth"] as const;
export type MicrophoneConfigurationType =
  (typeof MicrophoneConfigurationTypes)[number];

export const MicrophoneSampleRates = ["8000", "16000"] as const;
export type MicrophoneSampleRate = (typeof MicrophoneSampleRates)[number];

export const MicrophoneBitDepths = ["8", "16", "4"] as const;
export type MicrophoneBitDepth = (typeof MicrophoneBitDepths)[number];

export const MicrophoneMessageTypes = [
  "microphoneStatus",
  "microphoneCommand",
  "getMicrophoneConfiguration",
  "setMicrophoneConfiguration",
  "microphoneData",
] as const;
export type MicrophoneMessageType = (typeof MicrophoneMessageTypes)[number];

export type MicrophoneConfiguration = {
  sampleRate?: MicrophoneSampleRate;
  bitDepth?: MicrophoneBitDepth;
};

export const MicrophoneConfigurationValues = {
  sampleRate: MicrophoneSampleRates,
  bitDepth: MicrophoneBitDepths,
};

export const RequiredMicrophoneMessageTypes: MicrophoneMessageType[] = [
  "getMicrophoneConfiguration",
  "microphoneStatus",
] as const;

export const MicrophoneEventTypes = [
  ...MicrophoneMessageTypes,
  "isRecordingMicrophone",
  "startRecordingMicrophone",
  "stopRecordingMicrophone",
  "microphoneRecording",
] as const;
export type MicrophoneEventType = (typeof MicrophoneEventTypes)[number];

export interface MicrophoneEventMessages {
  microphoneStatus: {
    microphoneStatus: MicrophoneStatus;
    previousMicrophoneStatus: MicrophoneStatus;
  };
  getMicrophoneConfiguration: {
    microphoneConfiguration: MicrophoneConfiguration;
  };
  microphoneData: {
    samples: Float32Array;
    sampleRate: MicrophoneSampleRate;
    bitDepth: MicrophoneBitDepth;
    /** samples missing right before this packet (lost packets, fifo overruns, or VAD silence) */
    skippedSamples: number;
  };
  isRecordingMicrophone: {
    isRecordingMicrophone: boolean;
  };
  microphoneRecording: {
    samples: Float32Array;
    configuration: MicrophoneConfiguration;
    blob: Blob;
    url: string;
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

  requestRequiredInformation() {
    _console.log("requesting required microphone information");
    const messages = RequiredMicrophoneMessageTypes.map((messageType) => ({
      type: messageType,
    }));
    this.sendMessages(messages, false);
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
    _console.assertEnumWithError(MicrophoneStatuses, newMicrophoneStatus);
    if (newMicrophoneStatus == this.#microphoneStatus) {
      _console.log(`redundant microphoneStatus ${newMicrophoneStatus}`);
      return;
    }
    const previousMicrophoneStatus = this.#microphoneStatus;
    this.#microphoneStatus = newMicrophoneStatus;
    _console.log(`updated microphoneStatus to "${this.microphoneStatus}"`);

    this.#pendingBufferSources.forEach((bufferSource) => {
      bufferSource.stop();
      bufferSource.disconnect();
    });
    this.#pendingBufferSources.length = 0;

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
    _console.assertEnumWithError(MicrophoneCommands, command);
    _console.log(`sending microphone command "${command}"`);

    const promise = this.waitForEvent("microphoneStatus");
    _console.log(`setting command "${command}"`);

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
    _console.log("parseMicrophoneCommand", dataView);
    const commandEnum = dataView.getUint8(0);
    const command = MicrophoneCommands[commandEnum];
    _console.assertEnumWithError(MicrophoneCommands, command);
    _console.log({ command });
    // TODO
  }
  #assertIsIdle() {
    _console.assertWithError(
      this.#microphoneStatus == "idle",
      `microphone is not idle - currently ${this.#microphoneStatus}`,
    );
  }
  #assertIsNotIdle() {
    _console.assertWithError(
      this.#microphoneStatus != "idle",
      `microphone is idle`,
    );
  }
  #assertIsNotDisabled() {
    _console.assertWithError(
      this.#microphoneStatus != "disabled",
      `microphone is disabled`,
    );
  }
  #assertIsStreaming() {
    _console.assertWithError(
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
      _console.log("microphone is already idle");
      return;
    }
    // TODO: - stop recording?
    await this.#sendMicrophoneCommand("stop", sendImmediately);
  }
  async vad(sendImmediately?: boolean) {
    await this.#sendMicrophoneCommand("vad", sendImmediately);
  }
  async toggle(sendImmediately?: boolean) {
    switch (this.microphoneStatus) {
      case "idle":
        this.start(sendImmediately);
        break;
      case "streaming":
        this.stop(sendImmediately);
        break;
    }
  }

  // MICROPHONE DATA
  #assertValidBitDepth() {
    _console.assertEnumWithError(MicrophoneBitDepths, this.bitDepth!);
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
        _console.log(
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
    this.#assertValidBitDepth();

    _console.log("parsing microphone data", _dataView);

    const headerLength = MicrophoneManager.MicrophoneDataHeaderLength;
    if (_dataView.byteLength < headerLength) {
      _console.log(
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
    switch (this.bitDepth) {
      case "16":
      case "8":
        numberOfSamples = dataView.byteLength / this.#bytesPerSample!;
        break;
      case "4":
        numberOfSamples = imaAdpcmSampleCount(dataView.byteLength);
        break;
      default:
        throw `uncaught bitDepth "${this.bitDepth}"`;
        break;
    }

    let samples: Float32Array | undefined;

    switch (this.bitDepth) {
      case "16":
      case "8":
        {
          samples = new Float32Array(numberOfSamples);
          for (let i = 0; i < numberOfSamples; i++) {
            let sample;
            switch (this.bitDepth) {
              case "16":
                sample = dataView.getInt16(i * 2, true);
                samples[i] = sample / 2 ** 15; // Normalize to [-1, 1]
                break;
              case "8":
                // mu-law compression
                sample = dataView.getUint8(i);
                sample = mulaw.decodeSample(sample);
                sample = sample / 2 ** 15; // Normalize to [-1, 1]
                samples[i] = sample;
                break;
            }
          }
        }
        break;
      case "4":
        {
          const rawSamples = decode4BitFrame(dataView, true);
          samples = int16ToFloat32(rawSamples);
        }
        break;
      default:
        throw `uncaught bitDepth "${this.bitDepth}"`;
        break;
    }

    _console.log("samples", samples);

    const skippedSamples = this.#getSkippedSamples(firstSampleIndex);
    if (skippedSamples > 0) {
      _console.log(
        `skipped ${skippedSamples} samples before ${firstSampleIndex}`,
      );
    }
    // trust the device's index over our own count, so rounding never accumulates
    this.#nextSampleIndex = (firstSampleIndex + samples.length) >>> 0;

    if (this.#isRecording && this.#microphoneRecordingData) {
      // only fill gaps that happen during a recording - not the time before its first packet
      if (skippedSamples > 0 && this.#microphoneRecordingData.length > 0) {
        _console.log(`adding ${skippedSamples} samples of silence`);
        this.#microphoneRecordingData.push(new Float32Array(skippedSamples)); // silence
      }
      this.#microphoneRecordingData.push(samples);
    }

    if (this.#audioContext) {
      if (this.#gainNode) {
        const audioBuffer = this.#audioContext.createBuffer(
          1,
          samples.length,
          Number(this.sampleRate!),
        );
        audioBuffer.getChannelData(0).set(samples);

        const bufferSource = this.#audioContext.createBufferSource();
        bufferSource.onended = () => {
          bufferSource.disconnect();
          this.#pendingBufferSources.splice(
            this.#pendingBufferSources.indexOf(bufferSource),
            1,
          );
        };
        bufferSource.buffer = audioBuffer;

        const channelData = audioBuffer.getChannelData(0);
        const sampleRate = Number(this.sampleRate!);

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

        const now = this.#audioContext.currentTime;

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
    }

    this.#dispatchEvent("microphoneData", {
      samples,
      sampleRate: this.sampleRate!,
      bitDepth: this.bitDepth!,
      skippedSamples,
    });
  }
  get #bytesPerSample() {
    switch (this.bitDepth) {
      case "4":
        return 0.5;
      case "8":
        return 1;
      case "16":
        return 2;
    }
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

  get bitDepth() {
    return this.#microphoneConfiguration.bitDepth;
  }
  get sampleRate() {
    return this.#microphoneConfiguration.sampleRate;
  }

  #parseMicrophoneConfiguration(dataView: DataView<ArrayBuffer>) {
    const parsedMicrophoneConfiguration: MicrophoneConfiguration = {};

    let byteOffset = 0;
    while (byteOffset < dataView.byteLength) {
      const microphoneConfigurationTypeIndex = dataView.getUint8(byteOffset++);
      const microphoneConfigurationType =
        MicrophoneConfigurationTypes[microphoneConfigurationTypeIndex];
      _console.assertWithError(
        microphoneConfigurationType,
        `invalid microphoneConfigurationTypeIndex ${microphoneConfigurationTypeIndex}`,
      );
      let rawValue = dataView.getUint8(byteOffset++);
      const values = MicrophoneConfigurationValues[microphoneConfigurationType];
      const value = values[rawValue];
      _console.assertEnumWithError(values, value);
      _console.log({ microphoneConfigurationType, value });
      // @ts-expect-error
      parsedMicrophoneConfiguration[microphoneConfigurationType] = value;
    }

    _console.log({ parsedMicrophoneConfiguration });
    this.#availableMicrophoneConfigurationTypes = Object.keys(
      parsedMicrophoneConfiguration,
    ) as MicrophoneConfigurationType[];
    this.#microphoneConfiguration = parsedMicrophoneConfiguration;
    this.#dispatchEvent("getMicrophoneConfiguration", {
      microphoneConfiguration: this.#microphoneConfiguration,
    });
  }

  #isMicrophoneConfigurationRedundant(
    microphoneConfiguration: MicrophoneConfiguration,
  ) {
    let microphoneConfigurationTypes = Object.keys(
      microphoneConfiguration,
    ) as MicrophoneConfigurationType[];
    return microphoneConfigurationTypes.every((microphoneConfigurationType) => {
      return (
        this.microphoneConfiguration[microphoneConfigurationType] ==
        microphoneConfiguration[microphoneConfigurationType]
      );
    });
  }
  async setMicrophoneConfiguration(
    newMicrophoneConfiguration: MicrophoneConfiguration,
  ) {
    _console.log({ newMicrophoneConfiguration });
    if (this.#isMicrophoneConfigurationRedundant(newMicrophoneConfiguration)) {
      _console.log("redundant microphone configuration");
      return;
    }
    const setMicrophoneConfigurationData = this.#createData(
      newMicrophoneConfiguration,
    );
    _console.log({ setMicrophoneConfigurationData });

    const promise = this.waitForEvent("getMicrophoneConfiguration");
    this.sendMessages([
      {
        type: "setMicrophoneConfiguration",
        data: setMicrophoneConfigurationData.buffer,
      },
    ]);
    await promise;
  }

  #assertAvailableMicrophoneConfigurationType(
    microphoneConfigurationType: MicrophoneConfigurationType,
  ) {
    _console.assertWithError(
      this.#availableMicrophoneConfigurationTypes,
      "must get initial microphoneConfiguration",
    );
    const isMicrophoneConfigurationTypeAvailable =
      this.#availableMicrophoneConfigurationTypes?.includes(
        microphoneConfigurationType,
      );
    _console.assertWithError(
      isMicrophoneConfigurationTypeAvailable,
      `unavailable microphone configuration type "${microphoneConfigurationType}"`,
    );
    return isMicrophoneConfigurationTypeAvailable;
  }

  static AssertValidMicrophoneConfigurationType(
    microphoneConfigurationType: MicrophoneConfigurationType,
  ) {
    _console.assertEnumWithError(
      MicrophoneConfigurationTypes,
      microphoneConfigurationType,
    );
  }
  static AssertValidMicrophoneConfigurationTypeEnum(
    microphoneConfigurationTypeEnum: number,
  ) {
    _console.assertTypeWithError(microphoneConfigurationTypeEnum, "number");
    _console.assertWithError(
      microphoneConfigurationTypeEnum in MicrophoneConfigurationTypes,
      `invalid microphoneConfigurationTypeEnum ${microphoneConfigurationTypeEnum}`,
    );
  }

  #createData(microphoneConfiguration: MicrophoneConfiguration) {
    let microphoneConfigurationTypes = Object.keys(
      microphoneConfiguration,
    ) as MicrophoneConfigurationType[];
    microphoneConfigurationTypes = microphoneConfigurationTypes.filter(
      (microphoneConfigurationType) =>
        this.#assertAvailableMicrophoneConfigurationType(
          microphoneConfigurationType,
        ),
    );

    const dataView = new DataView(
      new ArrayBuffer(microphoneConfigurationTypes.length * 2),
    );
    microphoneConfigurationTypes.forEach(
      (microphoneConfigurationType, index) => {
        MicrophoneManager.AssertValidMicrophoneConfigurationType(
          microphoneConfigurationType,
        );
        const microphoneConfigurationTypeEnum =
          MicrophoneConfigurationTypes.indexOf(microphoneConfigurationType);
        dataView.setUint8(index * 2, microphoneConfigurationTypeEnum);

        let value = microphoneConfiguration[microphoneConfigurationType]!;
        if (typeof value == "number") {
          // @ts-ignore
          value = value.toString();
        }
        const values =
          MicrophoneConfigurationValues[microphoneConfigurationType];
        _console.assertEnumWithError(values, value);
        // @ts-expect-error
        const rawValue = values.indexOf(value);
        dataView.setUint8(index * 2 + 1, rawValue);
      },
    );
    _console.log({ sensorConfigurationData: dataView });
    return dataView;
  }

  // MESSAGE
  parseMessage(
    messageType: MicrophoneMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    _console.log({ messageType, isSending }, dataView);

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
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  #audioContext?: AudioContext;
  get audioContext() {
    return this.#audioContext;
  }
  set audioContext(newAudioContext) {
    if (this.#audioContext == newAudioContext) {
      _console.log("redundant audioContext assignment", this.#audioContext);
      return;
    }

    this.#audioContext = newAudioContext;

    _console.log("assigned new audioContext", this.#audioContext);
    if (this.#audioContext) {
      this.#playbackTime = this.#audioContext.currentTime;
    } else {
      if (this.#mediaStreamDestination) {
        this.#mediaStreamDestination.disconnect();
        this.#mediaStreamDestination = undefined;
      }
      if (this.#gainNode) {
        this.#gainNode.disconnect();
        this.#gainNode = undefined;
      }
    }
  }

  #gainNode?: GainNode;
  get gainNode() {
    _console.assertWithError(
      this.#audioContext,
      "audioContext assignment required for gainNode",
    );
    if (!this.#gainNode) {
      _console.log("creating gainNode...");
      this.#gainNode = this.#audioContext!.createGain();
      _console.log("created gainNode", this.#gainNode);
    }
    return this.#gainNode;
  }

  #mediaStreamDestination?: MediaStreamAudioDestinationNode;
  get mediaStreamDestination() {
    _console.assertWithError(
      this.#audioContext,
      "audioContext assignment required for mediaStreamDestination",
    );
    if (!this.#mediaStreamDestination) {
      _console.log("creating mediaStreamDestination...");
      this.#mediaStreamDestination =
        this.#audioContext!.createMediaStreamDestination();
      this.gainNode?.connect(this.#mediaStreamDestination);
      _console.log(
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
  startRecording() {
    if (this.isRecording) {
      _console.log("already recording microphone");
      return;
    }
    this.#microphoneRecordingData = [];
    this.#isRecording = true;
    this.#dispatchEvent("isRecordingMicrophone", {
      isRecordingMicrophone: this.isRecording,
    });
    this.#dispatchEvent("startRecordingMicrophone", {});
  }
  stopRecording() {
    if (!this.isRecording) {
      _console.log("already not recording");
      return;
    }
    this.#isRecording = false;
    if (
      this.#microphoneRecordingData &&
      this.#microphoneRecordingData.length > 0
    ) {
      _console.log(
        "parsing microphone data...",
        this.#microphoneRecordingData.length,
      );
      const arrayBuffer = concatenateArrayBuffers(
        ...this.#microphoneRecordingData,
      );
      const samples = new Float32Array(arrayBuffer);

      const blob = float32ArrayToWav(samples, Number(this.sampleRate)!, 1);
      this.#dispatchEvent("microphoneRecording", {
        get url() {
          if (!this._url) {
            this._url = URL.createObjectURL(this.blob);
          }
          return this._url;
        },
        samples,
        configuration: structuredClone(this.microphoneConfiguration),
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
    this.#nextSampleIndex = undefined;
    if (this.isRecording) {
      this.stopRecording();
    }
  }
}

export default MicrophoneManager;
