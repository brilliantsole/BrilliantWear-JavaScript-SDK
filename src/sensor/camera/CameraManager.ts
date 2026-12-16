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
 */
export interface CameraImageIncomplete {
  reason: "timeout" | "stopped";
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
    if (!this.#isReceivingImage) {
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
    this.#imageData = undefined;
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
    if (this.autoPicture) {
      this.takePicture();
    }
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
        this.#imageData = undefined;
        this.#imageProgress = 0;
        this.#didBuildImage = false;
        break;
      case "image":
        this.#imageData = concatenateArrayBuffers(this.#imageData, dataView);
        _console.log({ imageData: this.#imageData });
        this.#imageProgress = this.#imageData?.byteLength / this.#imageSize;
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
  #imageData?: ArrayBuffer;
  #imageProgress: number = 0;

  #footerSize: number = 0;
  #footerData?: ArrayBuffer;
  #footerProgress: number = 0;

  #didBuildImage: boolean = false;
  #buildImage(isFile?: boolean) {
    _console.log("building image...", { isFile });
    const now = Date.now();
    const timestamp = this.#latestTakingPictureTimestamp;
    //_console.log({ now, timestamp });
    const imageData = concatenateArrayBuffers(
      this.#headerData,
      this.#imageData,
      this.#footerData,
    );
    _console.log({ imageData });
    this.#didBuildImage = true;

    const blob = new Blob([imageData], { type: "image/jpg" });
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

    this.#dispatchEvent("cameraImage", cameraImage);

    if (this.isRecording) {
      this.#cameraRecordingData!.push(cameraImage);
      if (isInBrowser) {
        if (
          this.#recordingImage &&
          this.#recordingCanvasContext &&
          this.#recordingCanvas
        ) {
          const promise = new Promise<void>((resolve) => {
            this.#recordingImage!.onload = () => resolve();
          });
          this.#recordingImage.src = cameraImage.url;
          promise.then(() => {
            const { width, height } = this.#recordingImage!;
            if (this.#recordingCanvas!.width != width) {
              this.#recordingCanvas!.width = width;
            }
            if (this.#recordingCanvas!.height != height) {
              this.#recordingCanvas!.height = height;
            }
            this.#recordingCanvasContext!.drawImage(
              this.#recordingImage!,
              0,
              0,
              width,
              height,
            );
          });
        } else {
          _console.error(
            "camera recording failed - recording image/canvas/context not found",
          );
          this.stopRecording();
        }
      }
    }

    if (this.autoPicture) {
      this.takePicture();
    }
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
  #recordingCanvas?: HTMLCanvasElement;
  #recordingImage?: HTMLImageElement;
  #recordingCanvasContext?: CanvasRenderingContext2D;
  #recordingCanvasStream?: MediaStream;
  #recordingMediaRecorder?: MediaRecorder;
  #recordingChunks?: Blob[];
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
      this.#recordingCanvas =
        this.#recordingCanvas ?? document.createElement("canvas");
      this.#recordingCanvasContext =
        this.#recordingCanvasContext ?? this.#recordingCanvas.getContext("2d")!;
      this.#recordingImage =
        this.#recordingImage ?? document.createElement("img");
      this.#recordingCanvasStream = this.#recordingCanvas.captureStream(30);
      const mediaStream = audioStream
        ? new MediaStream([
            ...this.#recordingCanvasStream.getVideoTracks(),
            ...audioStream.getAudioTracks(),
          ])
        : this.#recordingCanvasStream;
      this.#recordingMediaRecorder = new MediaRecorder(mediaStream, {
        mimeType: "video/webm; codecs=vp9,opus",
      });
      this.#recordingChunks = [];
      this.#recordingMediaRecorder.ondataavailable = (e) => {
        _console.log("adding chunk", e.data);
        this.#recordingChunks!.push(e.data);
      };
      this.#recordingMediaRecorder.start();
    }
    this.#isRecording = true;
    this.#dispatchEvent("isRecordingCamera", {
      isRecordingCamera: this.isRecording,
    });
    this.#dispatchEvent("startRecordingCamera", {});
  }
  async stopRecording() {
    if (!this.isRecording) {
      _console.log("already not recording");
      return;
    }
    if (this.#cameraRecordingData && this.#cameraRecordingData.length > 0) {
      const images = this.#cameraRecordingData;
      if (images.length > 0) {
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
        if (isInBrowser) {
          this.#recordingMediaRecorder!.onstop = () => {
            _console.log("recordingMediaRecorder onstop");
            const blob = new Blob(this.#recordingChunks, {
              type: this.#recordingMediaRecorder?.mimeType,
            });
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
            this.#recordingCanvasStream
              ?.getVideoTracks()
              .forEach((track) => track.stop());
          };
          this.#recordingMediaRecorder?.stop();
        } else if (isInNode) {
          const metadata = await sharp(images[0].arrayBuffer).metadata();
          const { width, height } = metadata;
          const fps = 30;
          const filename = `${new Date()
            .toLocaleString()
            .replaceAll("/", "-")}.mp4`;
          const ffmpeg = spawn("ffmpeg", [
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
            filename,
          ]);

          for (let i = 0; i < imageFrames.length; i++) {
            const imageFrame = imageFrames[i];
            const rawRGBA = await sharp(imageFrame.arrayBuffer, {
              failOn: "none",
            })
              .resize(width, height)
              .ensureAlpha()
              .raw()
              .toBuffer();

            const frames = Math.max(
              1,
              Math.round(Math.max(0, imageFrame.duration) / (1000 / fps)),
            );
            for (let j = 0; j < frames; j++) {
              ffmpeg.stdin.write(rawRGBA);
            }
          }
          const promise = new Promise<void>((resolve, reject) => {
            ffmpeg.on("close", (code) => {
              if (code === 0) resolve();
              else reject(new Error(`ffmpeg exited with ${code}`));
            });
            ffmpeg.on("error", reject);
          });
          ffmpeg.stdin.end();
          await promise;

          const videoData = await fs.readFile(filename);

          const blob = new Blob([videoData], { type: "video/mp4" });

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
          await fs.unlink(filename);
        }
      }
    }
    this.#isRecording = false;
    this.#cameraRecordingData = undefined;
    this.#dispatchEvent("isRecordingCamera", {
      isRecordingCamera: this.isRecording,
    });
    this.#dispatchEvent("stopRecordingCamera", {});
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
    this.#imageData = undefined;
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
    this.#parseCameraData(dataView, true);
    const { message: cameraImage } = await this.waitForEvent("cameraImage", {
      immediate: true,
    });
    this.onParseFile({ fileType: "cameraImage", cameraImage });
  }

  get isDisabled() {
    return this.cameraStatus == "disabled";
  }
}

export default CameraManager;
