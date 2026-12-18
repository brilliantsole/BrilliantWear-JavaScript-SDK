import Device, { SendMessagesCallback } from "../../Device.ts";
import { createConsole } from "../../utils/Console.ts";
import { isInBrowser, isInNode } from "../../utils/environment.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import autoBind from "auto-bind";
import { enumToArrayBuffer, parseMessage } from "../../utils/ParseUtils.ts";
import { concatenateArrayBuffers } from "../../utils/ArrayBufferUtils.ts";
import {
  BaseExtendedFileConfiguration,
  BaseFileConfiguration,
  emptyHeaderDataView,
  OnParseFileCallback,
} from "../../FileTransferManager.ts";

/** NODE_START */
import sharp from "sharp";
import { spawn } from "child_process";
import fs from "fs/promises";
import os from "os";
/** NODE_END */

const _console = createConsole("CameraManager", { log: false });

export const CameraSensorTypes = ["camera"] as const;
export type CameraSensorType = (typeof CameraSensorTypes)[number];

export const CameraCommands = [
  "focus",
  "takePicture",
  "stop",
  "sleep",
  "wake",
] as const;
export type CameraCommand = (typeof CameraCommands)[number];

export const CameraStatuses = [
  "idle",
  "focusing",
  "takingPicture",
  "asleep",
  "disabled",
] as const;
export type CameraStatus = (typeof CameraStatuses)[number];

export const CameraDataTypes = [
  "headerSize",
  "header",
  "imageSize",
  "image",
  "footerSize",
  "footer",
] as const;
export type CameraDataType = (typeof CameraDataTypes)[number];

export const CameraConfigurationTypes = [
  "resolution",
  "qualityFactor",
  "shutter",
  "gain",
  "redGain",
  "greenGain",
  "blueGain",
  "autoWhiteBalanceEnabled",
  "autoGainEnabled",
  "exposure",
  "autoExposureEnabled",
  "autoExposureLevel",
  "brightness",
  "saturation",
  "contrast",
  "sharpness",
] as const;
export type CameraConfigurationType = (typeof CameraConfigurationTypes)[number];

export const CameraMessageTypes = [
  "cameraStatus",
  "cameraCommand",
  "getCameraConfiguration",
  "setCameraConfiguration",
  "cameraData",
] as const;
export type CameraMessageType = (typeof CameraMessageTypes)[number];

export type CameraConfiguration = {
  [cameraConfigurationType in CameraConfigurationType]?: number;
};
export type CameraConfigurationRanges = {
  [cameraConfigurationType in CameraConfigurationType]: {
    min: number;
    max: number;
  };
};

export const RequiredCameraMessageTypes: CameraMessageType[] = [
  "getCameraConfiguration",
  "cameraStatus",
] as const;

export const CameraEventTypes = [
  ...CameraMessageTypes,
  "cameraImageProgress",
  "cameraImage",
  "cameraImageIncomplete",
  "isRecordingCamera",
  "startRecordingCamera",
  "stopRecordingCamera",
  "cameraRecording",
  "autoPicture",
] as const;
export type CameraEventType = (typeof CameraEventTypes)[number];

// recording formats, in order of preference: the first one this browser can record is used. mp4 (H.264) plays and
// seeks everywhere (Safari records it with AAC, Chrome with Opus); webm is the fallback (Firefox), and Chrome's webm has
// no duration or seek index
const RecordingMimeTypes = [
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4;codecs=avc1,opus",
  "video/mp4;codecs=avc1",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export interface CameraImage {
  blob: Blob;
  url: string;
  _url?: string;
  arrayBuffer: ArrayBuffer;
  timestamp: number;
  latency: number;
  isFile?: boolean;
}
/**
 * A streamed picture that stopped arriving before it was complete. No (corrupt) image is built for it; with
 * `autoPicture` on, the next picture is requested right away.
 * - `"timeout"`: no camera data for `incompleteImageTimeout` ms (or 4 x the camera sensor rate, if longer)
 * - `"stopped"`: the camera stopped taking the picture (e.g. a `stop` command) before all of it arrived
 * - `"file"`: a picture received as a file transfer (camera sensor rate 0) didn't contain the whole picture
 */
export interface CameraImageIncomplete {
  reason: "timeout" | "stopped" | "file";
  headerProgress: number;
  imageProgress: number;
  footerProgress: number;
  timestamp: number;
}

/**
 * How long a streamed picture may go without new data before it's given up on. The firmware retries a chunk it
 * can't send for up to 1 s and then resends the whole picture, so this leaves room for that.
 */
export const DefaultIncompleteImageTimeout = 2000;

export interface CameraImageFrame extends CameraImage {
  duration: number;
  timeOffset: number;
}
export interface CameraEventMessages {
  cameraStatus: {
    cameraStatus: CameraStatus;
    previousCameraStatus: CameraStatus;
  };
  getCameraConfiguration: { cameraConfiguration: CameraConfiguration };
  cameraImageProgress: { progress: number; type: CameraDataType };
  cameraImage: CameraImage;
  cameraImageIncomplete: CameraImageIncomplete;
  isRecordingCamera: {
    isRecordingCamera: boolean;
  };
  cameraRecording: {
    imageFrames: CameraImageFrame[];
    configuration: CameraConfiguration;
    blob: Blob;
    url: string;
    _url?: string;
  };
  autoPicture: {
    autoPicture: boolean;
  };
  startRecordingCamera: {};
  stopRecordingCamera: {};
}

export type CameraEventDispatcher = EventDispatcher<
  Device,
  CameraEventType,
  CameraEventMessages
>;
export type SendCameraMessagesCallback =
  SendMessagesCallback<CameraMessageType>;

export interface BaseCameraImageFileConfiguration extends BaseFileConfiguration {
  fileType: "cameraImage";
  cameraImage: CameraImage;
}

export type CameraImageFileConfiguration = BaseFileConfiguration &
  BaseCameraImageFileConfiguration;

export type ExtendedCameraImageFileConfiguration =
  BaseExtendedFileConfiguration & BaseCameraImageFileConfiguration;

class CameraManager {
  constructor() {
    autoBind(this);
  }

  sendMessages!: SendCameraMessagesCallback;
  onParseFile!: OnParseFileCallback;

  eventDispatcher!: CameraEventDispatcher;
  get #dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }
  get waitForEvent() {
    return this.eventDispatcher.waitForEvent;
  }

  requestRequiredInformation(sendImmediately?: boolean) {
    _console.log("requesting required camera information");
    const messages = RequiredCameraMessageTypes.map((messageType) => ({
      type: messageType,
    }));
    this.sendMessages(messages, sendImmediately);
  }

  // CAMERA STATUS
  #cameraStatus!: CameraStatus;
  get cameraStatus() {
    return this.#cameraStatus;
  }
  #parseCameraStatus(dataView: DataView<ArrayBuffer>) {
    const cameraStatusIndex = dataView.getUint8(0);
    const newCameraStatus = CameraStatuses[cameraStatusIndex];
    this.#updateCameraStatus(newCameraStatus);
  }
  #latestTakingPictureTimestamp = 0;
  #updateCameraStatus(newCameraStatus: CameraStatus) {
    _console.assertEnumWithError(CameraStatuses, newCameraStatus);
    if (newCameraStatus == this.#cameraStatus) {
      _console.log(`redundant cameraStatus ${newCameraStatus}`);
      return;
    }
    const previousCameraStatus = this.#cameraStatus;
    this.#cameraStatus = newCameraStatus;
    _console.log(`updated cameraStatus to "${this.cameraStatus}"`);
    this.#dispatchEvent("cameraStatus", {
      cameraStatus: this.cameraStatus,
      previousCameraStatus,
    });

    if (this.cameraStatus == "takingPicture") {
      this.#latestTakingPictureTimestamp = Date.now();
    }

    if (
      previousCameraStatus == "takingPicture" &&
      this.#cameraStatus != "takingPicture" &&
      this.#isReceivingImage
    ) {
      // the firmware sends its status after the picture's last chunk, so this picture won't be completed
      this.#onIncompleteImage("stopped");
    }
  }

  // CAMERA COMMAND
  async #sendCameraCommand(command: CameraCommand, sendImmediately?: boolean) {
    _console.assertEnumWithError(CameraCommands, command);
    _console.log(`sending camera command "${command}"`);

    const promise = this.waitForEvent("cameraStatus");
    _console.log(`setting command "${command}"`);

    this.sendMessages(
      [
        {
          type: "cameraCommand",
          data: enumToArrayBuffer(CameraCommands, command),
        },
      ],
      sendImmediately,
    );

    await promise;
  }
  #assertIsAsleep() {
    _console.assertWithError(
      this.#cameraStatus == "asleep",
      `camera is not asleep - currently ${this.#cameraStatus}`,
    );
  }
  #assertIsAwake() {
    _console.assertWithError(
      this.#cameraStatus != "asleep",
      `camera is not awake - currently ${this.#cameraStatus}`,
    );
  }
  #assertIsNotDisabled() {
    _console.assertWithError(
      this.#cameraStatus != "disabled",
      `camera is not awake - currently ${this.#cameraStatus}`,
    );
  }
  async focus(sendImmediately?: boolean) {
    this.#assertIsAwake();
    await this.#sendCameraCommand("focus", sendImmediately);
  }
  async takePicture(sendImmediately?: boolean) {
    this.#assertIsAwake();
    // this.#assertIsNotDisabled();
    await this.#sendCameraCommand("takePicture", sendImmediately);
  }
  async stop(sendImmediately?: boolean) {
    this.#assertIsAwake();
    await this.#sendCameraCommand("stop", sendImmediately);
  }
  async sleep(sendImmediately?: boolean) {
    this.#assertIsAwake();
    await this.#sendCameraCommand("sleep", sendImmediately);
  }
  async wake(sendImmediately?: boolean) {
    this.#assertIsAsleep();
    await this.#sendCameraCommand("wake", sendImmediately);
  }

  // CAMERA DATA
  #sensorRate = 0;
  get sensorRate() {
    return this.#sensorRate;
  }
  set sensorRate(newSensorRate) {
    if (this.#sensorRate == newSensorRate) {
      return;
    }
    this.#sensorRate = newSensorRate;
    _console.log({ sensorRate: this.sensorRate });
  }
  #parseCameraData(dataView: DataView<ArrayBuffer>, isFile?: boolean) {
    _console.log("parsing camera data", dataView, { isFile });
    parseMessage(
      dataView,
      CameraDataTypes,
      this.#onCameraData.bind(this),
      { isFile },
      true,
    );
  }
  #buildImageTimeout: ReturnType<typeof setTimeout> | undefined;
  #clearBuildImageTimeout() {
    if (this.#buildImageTimeout == undefined) {
      return;
    }
    _console.log("clearBuildImageTimeout", this.#buildImageTimeout);
    clearTimeout(this.#buildImageTimeout);
    this.#buildImageTimeout = undefined;
  }
  #incompleteImageTimeout = DefaultIncompleteImageTimeout;
  /** ms without camera data before a streamed picture is given up on (see `cameraImageIncomplete`) */
  get incompleteImageTimeout() {
    return this.#incompleteImageTimeout;
  }
  set incompleteImageTimeout(newIncompleteImageTimeout: number) {
    _console.assertWithError(
      newIncompleteImageTimeout > 0,
      `incompleteImageTimeout must be positive (got ${newIncompleteImageTimeout})`,
    );
    this.#incompleteImageTimeout = newIncompleteImageTimeout;
  }
  // a watchdog, not a deadline: restarted by every chunk, so slow-but-steady pictures still complete
  #setBuildImageTimeout() {
    this.#clearBuildImageTimeout();
    const timeoutInterval = Math.max(
      4 * this.sensorRate,
      this.#incompleteImageTimeout,
    );
    _console.log("setBuildImageTimeout", { timeoutInterval });
    this.#buildImageTimeout = setTimeout(() => {
      this.#buildImageTimeout = undefined;
      _console.log("buildImageTimeout triggered");
      this.#onIncompleteImage("timeout");
    }, timeoutInterval);
  }

  // an image has started (imageSize received) and hasn't been built or given up on yet
  get #isReceivingImage() {
    return this.#imageSize > 0 && !this.#didBuildImage;
  }
  get #isImageComplete() {
    return (
      this.#headerProgress == 1 &&
      this.#imageProgress == 1 &&
      this.#footerProgress == 1
    );
  }
  #onIncompleteImage(reason: CameraImageIncomplete["reason"]) {
    this.#clearBuildImageTimeout();
    if (!this.#isReceivingImage && reason != "file") {
      return;
    }
    const incomplete: CameraImageIncomplete = {
      reason,
      headerProgress: this.#headerProgress,
      imageProgress: this.#imageProgress,
      footerProgress: this.#footerProgress,
      timestamp: Date.now(),
    };
    _console.log("incomplete image", incomplete);

    // drop this picture's partial data; a complete header/footer is kept (the firmware only sends them once)
    this.#didBuildImage = true; // handled: don't build or report it again
    this.#imageChunks = [];
    this.#imageBytes = 0;
    this.#imageProgress = 0;
    if (this.#headerProgress != 1) {
      this.#headerData = undefined;
      this.#headerProgress = 0;
    }
    if (this.#footerProgress != 1) {
      this.#footerData = undefined;
      this.#footerProgress = 0;
    }

    this.#dispatchEvent("cameraImageIncomplete", incomplete);

    // streaming: ask for the next picture instead of stalling (the firmware restarts with a fresh frame)
    this.#takeNextPicture();
  }
  #onCameraData(
    cameraDataType: CameraDataType,
    dataView: DataView<ArrayBuffer>,
    context = { isFile: false },
  ) {
    const { isFile } = context;
    _console.log("#onCameraData", { cameraDataType, dataView, isFile });
    this.#clearBuildImageTimeout();
    switch (cameraDataType) {
      case "headerSize":
        this.#headerSize = dataView.getUint16(0, true);
        _console.log({ headerSize: this.#headerSize });
        this.#headerData = undefined;
        this.#headerProgress = 0;
        break;
      case "header":
        this.#headerData = concatenateArrayBuffers(this.#headerData, dataView);
        _console.log({ headerData: this.#headerData });
        this.#headerProgress = this.#headerData?.byteLength / this.#headerSize;
        _console.log({ headerProgress: this.#headerProgress });
        this.#dispatchEvent("cameraImageProgress", {
          progress: this.#headerProgress,
          type: "header",
        });
        if (this.#headerProgress == 1) {
          _console.log("finished getting header data");
        }
        break;
      case "imageSize":
        this.#imageSize = dataView.getUint32(0, true);
        _console.log({ imageSize: this.#imageSize });
        this.#imageChunks = [];
        this.#imageBytes = 0;
        this.#imageProgress = 0;
        this.#didBuildImage = false;
        break;
      case "image":
        // kept as chunks and joined once in #buildImage (joining per chunk copies the picture over and over)
        this.#imageChunks.push(
          dataView.byteOffset == 0 &&
            dataView.byteLength == dataView.buffer.byteLength
            ? dataView.buffer
            : dataView.buffer.slice(
                dataView.byteOffset,
                dataView.byteOffset + dataView.byteLength,
              ),
        );
        this.#imageBytes += dataView.byteLength;
        this.#imageProgress = this.#imageBytes / this.#imageSize;
        _console.log({ imageProgress: this.#imageProgress });
        this.#dispatchEvent("cameraImageProgress", {
          progress: this.#imageProgress,
          type: "image",
        });
        if (this.#imageProgress == 1) {
          _console.log("finished getting image data");
        }
        break;
      case "footerSize":
        this.#footerSize = dataView.getUint16(0, true);
        _console.log({ footerSize: this.#footerSize });
        this.#footerData = undefined;
        this.#footerProgress = 0;
        break;
      case "footer":
        this.#footerData = concatenateArrayBuffers(this.#footerData, dataView);
        _console.log({ footerData: this.#footerData });
        this.#footerProgress = this.#footerData?.byteLength / this.#footerSize;
        _console.log({ footerProgress: this.#footerProgress });
        this.#dispatchEvent("cameraImageProgress", {
          progress: this.#footerProgress,
          type: "footer",
        });
        if (this.#footerProgress == 1) {
          _console.log("finished getting footer data");
        }
        break;
    }

    if (!this.#isReceivingImage) {
      return;
    }
    if (this.#isImageComplete) {
      // header and footer persist across pictures, so this can complete on any chunk
      this.#buildImage(isFile);
    } else if (!isFile) {
      // streamed pictures only: a file arrives whole (or not at all) via the file transfer
      this.#setBuildImageTimeout();
    }
  }

  #headerSize: number = 0;
  #headerData?: ArrayBuffer;
  #headerProgress: number = 0;

  #imageSize: number = 0;
  #imageChunks: ArrayBuffer[] = [];
  #imageBytes: number = 0;
  #imageProgress: number = 0;

  #footerSize: number = 0;
  #footerData?: ArrayBuffer;
  #footerProgress: number = 0;

  #didBuildImage: boolean = false;
  #latestCameraImage?: CameraImage;
  #buildImage(isFile?: boolean) {
    _console.log("building image...", { isFile });
    const now = Date.now();
    const timestamp = this.#latestTakingPictureTimestamp;
    //_console.log({ now, timestamp });
    const imageData = concatenateArrayBuffers(
      this.#headerData,
      ...this.#imageChunks,
      this.#footerData,
    );
    this.#imageChunks = []; // (joined: free the chunks)
    _console.log({ imageData });
    this.#didBuildImage = true;

    const blob = new Blob([imageData], { type: "image/jpeg" });
    _console.log("created blob", blob);

    const cameraImage: CameraImage = {
      get url() {
        if (!this._url) {
          this._url = URL.createObjectURL(this.blob);
        }
        return this._url;
      },
      blob,
      timestamp,
      latency: now - timestamp,
      arrayBuffer: imageData,
      isFile,
    };

    this.#latestCameraImage = cameraImage;
    this.#dispatchEvent("cameraImage", cameraImage);

    if (this.isRecording && !this.#isStoppingRecording) {
      this.#cameraRecordingData!.push(cameraImage);
      if (isInBrowser) {
        this.#addRecordingFrame(cameraImage);
      }
    }

    this.#takeNextPicture();
  }

  /** autoPicture: request the next picture. A failure (eg the camera is asleep) is logged, not thrown */
  #takeNextPicture() {
    if (!this.autoPicture) {
      return;
    }
    this.takePicture().catch((error) => {
      _console.warn("autoPicture: couldn't take the next picture", error);
    });
  }

  #buildHeaderCameraData() {
    if (this.#headerSize && this.#headerProgress == 1 && this.#headerData) {
      const headerDataView = new DataView(new ArrayBuffer(8));
      headerDataView.setUint8(0, CameraDataTypes.indexOf("headerSize"));
      headerDataView.setUint16(1, 2, true);
      headerDataView.setUint16(3, this.#headerSize, true);
      headerDataView.setUint8(5, CameraDataTypes.indexOf("header"));
      headerDataView.setUint16(6, this.#headerSize, true);
      return concatenateArrayBuffers(headerDataView, this.#headerData);
    }
  }
  #buildFooterCameraData() {
    if (this.#footerSize && this.#footerProgress == 1 && this.#footerData) {
      const footerDataView = new DataView(new ArrayBuffer(8));
      footerDataView.setUint8(0, CameraDataTypes.indexOf("footerSize"));
      footerDataView.setUint16(1, 2, true);
      footerDataView.setUint16(3, this.#footerSize, true);
      footerDataView.setUint8(5, CameraDataTypes.indexOf("footer"));
      footerDataView.setUint16(6, this.#footerSize, true);
      return concatenateArrayBuffers(footerDataView, this.#footerData);
    }
  }
  buildCameraMetaData() {
    const cameraData = [
      this.#buildHeaderCameraData(),
      this.#buildFooterCameraData(),
    ];
    return concatenateArrayBuffers(cameraData);
  }

  // CONFIG
  #cameraConfiguration: CameraConfiguration = {};
  get cameraConfiguration() {
    return this.#cameraConfiguration;
  }
  #availableCameraConfigurationTypes!: CameraConfigurationType[];
  get availableCameraConfigurationTypes() {
    return this.#availableCameraConfigurationTypes;
  }

  #cameraConfigurationRanges: CameraConfigurationRanges = {
    resolution: { min: 96, max: 2560 },
    qualityFactor: { min: 0, max: 100 },

    shutter: { min: 4, max: 16383 },
    gain: { min: 0, max: 248 },
    redGain: { min: 0, max: 2047 },
    greenGain: { min: 0, max: 2047 },
    blueGain: { min: 0, max: 2047 },

    autoWhiteBalanceEnabled: { min: 0, max: 1 },
    autoGainEnabled: { min: 0, max: 1 },

    exposure: { min: 0, max: 1200 },
    autoExposureEnabled: { min: 0, max: 1 },
    autoExposureLevel: { min: -4, max: 4 },

    brightness: { min: -3, max: 3 },
    saturation: { min: -4, max: 4 },
    contrast: { min: -3, max: 3 },
    sharpness: { min: -3, max: 3 },
  };
  get cameraConfigurationRanges() {
    return this.#cameraConfigurationRanges;
  }

  #parseCameraConfiguration(dataView: DataView<ArrayBuffer>) {
    const parsedCameraConfiguration: CameraConfiguration = {};

    let byteOffset = 0;
    const size = 2;
    while (byteOffset < dataView.byteLength) {
      const cameraConfigurationTypeIndex = dataView.getUint8(byteOffset++);
      const cameraConfigurationType =
        CameraConfigurationTypes[cameraConfigurationTypeIndex];
      _console.assertWithError(
        cameraConfigurationType,
        `invalid cameraConfigurationTypeIndex ${cameraConfigurationTypeIndex}`,
      );

      _console.log({ cameraConfigurationType });

      let value: number | undefined;
      switch (cameraConfigurationType) {
        // FILL
        case "autoExposureLevel":
        case "brightness":
        case "saturation":
        case "contrast":
        case "sharpness":
          value = dataView.getInt16(byteOffset, true);
          break;
        default:
          value = dataView.getUint16(byteOffset, true);
          break;
      }

      _console.log({ [cameraConfigurationType]: value });
      _console.assertTypeWithError(value, "number");
      parsedCameraConfiguration[cameraConfigurationType] = value;
      byteOffset += size;
    }

    _console.log({ parsedCameraConfiguration });
    this.#availableCameraConfigurationTypes = Object.keys(
      parsedCameraConfiguration,
    ) as CameraConfigurationType[];
    this.#cameraConfiguration = parsedCameraConfiguration;
    this.#dispatchEvent("getCameraConfiguration", {
      cameraConfiguration: this.#cameraConfiguration,
    });
  }

  #isCameraConfigurationRedundant(cameraConfiguration: CameraConfiguration) {
    let cameraConfigurationTypes = Object.keys(
      cameraConfiguration,
    ) as CameraConfigurationType[];
    return cameraConfigurationTypes.every((cameraConfigurationType) => {
      return (
        this.cameraConfiguration[cameraConfigurationType] ==
        cameraConfiguration[cameraConfigurationType]
      );
    });
  }
  async setCameraConfiguration(
    newCameraConfiguration: CameraConfiguration,
    sendImmediately?: boolean,
  ) {
    _console.log({ newCameraConfiguration });
    if (this.#isCameraConfigurationRedundant(newCameraConfiguration)) {
      _console.log("redundant camera configuration");
      return;
    }
    const setCameraConfigurationData = this.#createData(newCameraConfiguration);
    _console.log({ setCameraConfigurationData });

    const promise = this.waitForEvent("getCameraConfiguration");
    this.sendMessages(
      [
        {
          type: "setCameraConfiguration",
          data: setCameraConfigurationData.buffer,
        },
      ],
      sendImmediately,
    );
    await promise;
  }

  #assertAvailableCameraConfigurationType(
    cameraConfigurationType: CameraConfigurationType,
  ) {
    _console.assertWithError(
      this.#availableCameraConfigurationTypes,
      "must get initial cameraConfiguration",
    );
    const isCameraConfigurationTypeAvailable =
      this.#availableCameraConfigurationTypes?.includes(
        cameraConfigurationType,
      );
    _console.assertWithError(
      isCameraConfigurationTypeAvailable,
      `unavailable camera configuration type "${cameraConfigurationType}"`,
    );
    return isCameraConfigurationTypeAvailable;
  }

  static AssertValidCameraConfigurationType(
    cameraConfigurationType: CameraConfigurationType,
  ) {
    _console.assertEnumWithError(
      CameraConfigurationTypes,
      cameraConfigurationType,
    );
  }
  static AssertValidCameraConfigurationTypeEnum(
    cameraConfigurationTypeEnum: number,
  ) {
    _console.assertTypeWithError(cameraConfigurationTypeEnum, "number");
    _console.assertWithError(
      cameraConfigurationTypeEnum in CameraConfigurationTypes,
      `invalid cameraConfigurationTypeEnum ${cameraConfigurationTypeEnum}`,
    );
  }

  #createData(cameraConfiguration: CameraConfiguration) {
    let cameraConfigurationTypes = Object.keys(
      cameraConfiguration,
    ) as CameraConfigurationType[];
    cameraConfigurationTypes = cameraConfigurationTypes.filter(
      (cameraConfigurationType) =>
        this.#assertAvailableCameraConfigurationType(cameraConfigurationType),
    );

    const dataView = new DataView(
      new ArrayBuffer(cameraConfigurationTypes.length * 3),
    );
    cameraConfigurationTypes.forEach((cameraConfigurationType, index) => {
      CameraManager.AssertValidCameraConfigurationType(cameraConfigurationType);
      const cameraConfigurationTypeEnum = CameraConfigurationTypes.indexOf(
        cameraConfigurationType,
      );
      dataView.setUint8(index * 3, cameraConfigurationTypeEnum);

      const value = cameraConfiguration[cameraConfigurationType]!;
      //this.#assertValidCameraConfigurationValue(cameraConfigurationType, value);
      const offset = index * 3 + 1;
      switch (cameraConfigurationType) {
        // FILL
        case "autoExposureLevel":
          dataView.setInt16(offset, value, true);
          break;
        default:
          dataView.setUint16(offset, value, true);
          break;
      }
    });
    _console.log({ sensorConfigurationData: dataView });
    return dataView;
  }

  // RECORDING
  #isRecording = false;
  get isRecording() {
    return this.#isRecording;
  }
  #cameraRecordingData?: CameraImage[];
  get isRecordingAvailable() {
    return Boolean((isInBrowser && window.MediaRecorder) || isInNode);
  }
  // browser: each picture is drawn on a canvas that's filmed one frame per picture (captureStream(0) + requestFrame,
  // so nothing is encoded between pictures, and it works in a background tab). The MediaRecorder starts with the first
  // picture, so the video has that picture's size from its first frame
  #recordingAudioStream?: MediaStream;
  #recordingCanvas?: HTMLCanvasElement;
  #recordingCanvasContext?: CanvasRenderingContext2D;
  #recordingCanvasStream?: MediaStream;
  #recordingVideoTrack?: CanvasCaptureMediaStreamTrack;
  #recordingMediaRecorder?: MediaRecorder;
  #recordingChunks?: Blob[];
  /** pictures are decoded asynchronously: chained, so they're drawn in order (and stopRecording can wait for them) */
  #recordingFrames: Promise<void> = Promise.resolve();
  #recordingSession = 0;
  #stopRecordingMedia() {
    this.#recordingCanvasStream?.getTracks().forEach((track) => track.stop());
    this.#recordingCanvasStream = undefined;
    this.#recordingVideoTrack = undefined;
    this.#recordingMediaRecorder = undefined;
    this.#recordingAudioStream = undefined;
  }
  #addRecordingFrame(cameraImage: CameraImage) {
    const session = this.#recordingSession;
    this.#recordingFrames = this.#recordingFrames.then(async () => {
      let bitmap: ImageBitmap;
      try {
        bitmap = await createImageBitmap(cameraImage.blob);
      } catch (error) {
        _console.warn("couldn't decode a picture for the recording", error);
        return;
      }
      if (session != this.#recordingSession) {
        bitmap.close();
        return;
      }
      if (!this.#recordingMediaRecorder) {
        this.#startRecordingMedia(bitmap.width, bitmap.height);
      }
      const canvas = this.#recordingCanvas!;
      // (a picture of another size, eg the resolution changed while recording, is scaled to the video's size)
      this.#recordingCanvasContext!.drawImage(
        bitmap,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      bitmap.close();
      this.#recordingVideoTrack?.requestFrame();
    });
  }
  #startRecordingMedia(width: number, height: number) {
    this.#recordingCanvas =
      this.#recordingCanvas ?? document.createElement("canvas");
    this.#recordingCanvas.width = width;
    this.#recordingCanvas.height = height;
    this.#recordingCanvasContext =
      this.#recordingCanvasContext ?? this.#recordingCanvas.getContext("2d")!;

    this.#recordingCanvasStream = this.#recordingCanvas.captureStream(0);
    this.#recordingVideoTrack =
      this.#recordingCanvasStream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
    const audioTracks = this.#recordingAudioStream?.getAudioTracks() ?? [];
    const mediaStream = new MediaStream([
      this.#recordingVideoTrack,
      ...audioTracks,
    ]);
    const mimeType = RecordingMimeTypes.find((mimeType) =>
      MediaRecorder.isTypeSupported(mimeType),
    );
    _console.log({ recordingMimeType: mimeType, width, height });
    this.#recordingMediaRecorder = new MediaRecorder(
      mediaStream,
      mimeType ? { mimeType } : undefined,
    );
    const chunks: Blob[] = (this.#recordingChunks = []);
    this.#recordingMediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    };
    this.#recordingMediaRecorder.start();
  }
  /**
   * Records the pictures (see `autoPicture`) into a video, dispatched as `cameraRecording` by `stopRecording`.
   * In a browser, `audioStream`'s audio (eg the microphone) is recorded with it, in sync with when the pictures arrive.
   */
  startRecording(audioStream?: MediaStream) {
    if (!this.isRecordingAvailable) {
      _console.error("camera recording is not available");
      return;
    }
    if (this.isRecording) {
      _console.log("already recording camera");
      return;
    }
    this.#cameraRecordingData = [];
    if (isInBrowser) {
      this.#recordingSession++;
      this.#recordingAudioStream = audioStream;
      this.#recordingFrames = Promise.resolve();
    }
    this.#isRecording = true;
    this.#dispatchEvent("isRecordingCamera", {
      isRecordingCamera: this.isRecording,
    });
    this.#dispatchEvent("startRecordingCamera", {});
  }
  #isStoppingRecording = false;
  /** Stops recording: `cameraRecording` is dispatched with the video once it's ready (if any pictures were recorded) */
  async stopRecording() {
    if (!this.isRecording) {
      _console.log("already not recording");
      return;
    }
    if (this.#isStoppingRecording) {
      _console.log("already stopping recording");
      return;
    }
    this.#isStoppingRecording = true;
    const images = this.#cameraRecordingData ?? [];
    const imageFrames: CameraImageFrame[] = images.map((image, index) => {
      const isLast = index == images.length - 1;
      const timeOffset = image.timestamp - images[0].timestamp;
      const duration = isLast
        ? 0
        : images[index + 1].timestamp - images[index].timestamp;
      return {
        ...image,
        timeOffset,
        duration,
      };
    });

    let blob: Blob | undefined;
    try {
      if (isInBrowser) {
        blob = await this.#finishBrowserRecording();
      } else if (isInNode && imageFrames.length > 0) {
        blob = await this.#encodeNodeRecording(imageFrames);
      }
    } catch (error) {
      _console.error("camera recording failed", error);
    }

    if (blob && imageFrames.length > 0) {
      this.#dispatchEvent("cameraRecording", {
        imageFrames,
        configuration: structuredClone(this.cameraConfiguration),
        blob,
        get url() {
          if (!this._url) {
            this._url = URL.createObjectURL(this.blob);
          }
          return this._url;
        },
      });
    } else {
      _console.log("no pictures recorded - nothing to save");
    }

    this.#isStoppingRecording = false;
    this.#isRecording = false;
    this.#cameraRecordingData = undefined;
    this.#dispatchEvent("isRecordingCamera", {
      isRecordingCamera: this.isRecording,
    });
    this.#dispatchEvent("stopRecordingCamera", {});
  }
  async #finishBrowserRecording() {
    // (the pictures still being decoded go in first)
    await this.#recordingFrames;
    this.#recordingSession++;
    const mediaRecorder = this.#recordingMediaRecorder;
    const chunks = this.#recordingChunks ?? [];
    let blob: Blob | undefined;
    if (mediaRecorder && mediaRecorder.state != "inactive") {
      blob = await new Promise<Blob>((resolve) => {
        mediaRecorder.onstop = () =>
          resolve(new Blob(chunks, { type: mediaRecorder.mimeType }));
        mediaRecorder.stop();
      });
    }
    this.#stopRecordingMedia();
    this.#recordingChunks = undefined;
    return blob;
  }
  /** Node: an mp4 made with ffmpeg (which has to be installed), each picture shown for as long as it was current */
  async #encodeNodeRecording(imageFrames: CameraImageFrame[]) {
    const metadata = await sharp(imageFrames[0].arrayBuffer).metadata();
    const { width, height } = metadata;
    const fps = 30;
    const filename = `${os.tmpdir()}/camera-recording-${Date.now()}-${Math.random().toString(36).slice(2)}.mp4`;
    const ffmpeg = spawn("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-s",
      `${width}x${height}`,
      "-r",
      `${fps}`,
      "-i",
      "-",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-y",
      filename,
    ]);
    let hasEnded = false;
    const finished = new Promise<void>((resolve, reject) => {
      ffmpeg.on("close", (code) => {
        hasEnded = true;
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited with ${code}`));
      });
      ffmpeg.on("error", (error) => {
        // (eg ffmpeg isn't installed)
        hasEnded = true;
        reject(error);
      });
    });
    // (awaited below, after the frames are written: this keeps an early failure from being an unhandled rejection)
    finished.catch(() => {});
    // (a write error, eg ffmpeg exited, is reported by "close"/"error" above)
    ffmpeg.stdin.on("error", () => {});
    const write = async (data: Buffer) => {
      if (!ffmpeg.stdin.write(data)) {
        // wait until ffmpeg has caught up, instead of queueing every frame in memory
        await new Promise<void>((resolve) => {
          const done = () => {
            ffmpeg.stdin.off("drain", done);
            ffmpeg.off("close", done);
            ffmpeg.off("error", done);
            resolve();
          };
          ffmpeg.stdin.once("drain", done);
          ffmpeg.once("close", done);
          ffmpeg.once("error", done);
        });
      }
    };

    try {
      for (let i = 0; i < imageFrames.length; i++) {
        if (hasEnded) {
          break;
        }
        const imageFrame = imageFrames[i];
        const rawRGBA = await sharp(imageFrame.arrayBuffer, {
          failOn: "none",
        })
          .resize(width, height)
          .ensureAlpha()
          .raw()
          .toBuffer();

        // (the last picture is shown as long as the one before it)
        const duration =
          i == imageFrames.length - 1 && i > 0
            ? imageFrames[i - 1].duration
            : imageFrame.duration;
        const frames = Math.max(
          1,
          Math.round(Math.max(0, duration) / (1000 / fps)),
        );
        for (let j = 0; j < frames && !hasEnded; j++) {
          await write(rawRGBA);
        }
      }
      ffmpeg.stdin.end();
      await finished;
      const videoData = await fs.readFile(filename);
      return new Blob([videoData], { type: "video/mp4" });
    } finally {
      await fs.unlink(filename).catch(() => {});
    }
  }
  toggleRecording(audioStream?: MediaStream) {
    if (this.isRecording) {
      this.stopRecording();
    } else {
      this.startRecording(audioStream);
    }
  }

  // AUTO
  #autoPicture = false;
  get autoPicture() {
    return this.#autoPicture;
  }
  set autoPicture(newAutoPicture) {
    if (this.#autoPicture == newAutoPicture) {
      return;
    }
    this.#autoPicture = newAutoPicture;
    _console.log({ autoPicture: this.#autoPicture });
    this.#dispatchEvent("autoPicture", { autoPicture: this.autoPicture });
  }

  // MESSAGE
  parseMessage(
    messageType: CameraMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    _console.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "cameraStatus":
        this.#parseCameraStatus(dataView);
        break;
      case "getCameraConfiguration":
      case "setCameraConfiguration":
        this.#parseCameraConfiguration(dataView);
        break;
      case "cameraData":
        this.#parseCameraData(dataView);
        break;
      case "cameraCommand":
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  clear() {
    // @ts-ignore
    this.#cameraStatus = undefined;
    this.#cameraConfiguration = {};
    this.#headerSize = 0;
    this.#headerData = undefined;
    this.#headerProgress = 0;
    this.#imageSize = 0;
    this.#imageChunks = [];
    this.#imageBytes = 0;
    this.#imageProgress = 0;
    this.#footerSize = 0;
    this.#footerData = undefined;
    this.#footerProgress = 0;
    this.#didBuildImage = false;
    //this.autoPicture = false;
    this.#sensorRate = 0;
    this.#clearBuildImageTimeout();
    if (this.isRecording) {
      this.stopRecording();
    }
  }

  async onFileConfiguration(
    fileConfiguration: ExtendedCameraImageFileConfiguration,
  ) {
    _console.log("onFileConfiguration", fileConfiguration);
    const dataView = new DataView(
      fileConfiguration.buffer.slice(emptyHeaderDataView.byteLength),
    );
    // building the picture is synchronous: if this file didn't complete one, it's reported as incomplete
    // (not as the previous picture)
    const previousCameraImage = this.#latestCameraImage;
    this.#parseCameraData(dataView, true);
    const cameraImage = this.#latestCameraImage;
    if (!cameraImage || cameraImage == previousCameraImage) {
      _console.warn("camera image file didn't contain a whole picture");
      this.#onIncompleteImage("file");
      this.onParseFile({ fileType: "cameraImage" });
      return;
    }
    this.onParseFile({ fileType: "cameraImage", cameraImage });
  }

  get isDisabled() {
    return this.cameraStatus == "disabled";
  }
}

export default CameraManager;
