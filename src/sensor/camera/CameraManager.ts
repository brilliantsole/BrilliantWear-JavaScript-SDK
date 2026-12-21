import Device from "../../Device.ts";
import { SendMessagesCallback } from "../../DeviceMessages.ts";
import { createLogger } from "../../utils/Logger.ts";
import { parseTypeLengthValues } from "../../utils/ParseUtils.ts";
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

import { encodeCameraRecording } from "#platform/camera";

const logger = createLogger("CameraManager", { log: false });

export const CameraSensorTypes = ["camera"] as const;
export type CameraSensorType = (typeof CameraSensorTypes)[number];

export const CameraCommands = [
  "focus",
  "takePicture",
  "stop",
  "sleep",
  "wake",
  /** every setting back to how it starts (the device replies with them all) */
  "resetConfiguration",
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

// (on the wire, configuration and information are [type u8][length u8][value]..., unknown types are skipped, and either
// can come in several messages, which are merged)
/**
 * The camera's settings. Except width, the values are the sensor's own (register or driver values, not standard units),
 * so they differ between devices: see cameraConfigurationRanges for what this device takes
 */
export const CameraConfigurationTypes = [
  /** image width in pixels (the height follows from cameraInformation.aspectRatio) */
  "width",
  /** JPEG quality (imageFormat "jpeg"): higher is better quality and bigger files */
  "quality",
  /** manual exposure (setting it turns autoExposure off) */
  "exposure",
  /** manual sensor gain (setting it turns autoGain off) */
  "gain",
  /** white balance (setting one turns autoWhiteBalance off) */
  "redGain",
  "greenGain",
  "blueGain",
  "autoWhiteBalance",
  "autoGain",
  "autoExposure",
  /** brighter or darker auto exposure (when autoExposure is on) */
  "autoExposureLevel",
  "brightness",
  "saturation",
  "contrast",
  "sharpness",
  "horizontalMirror",
  "verticalFlip",
  /** fixed white balance for the light ("auto" turns autoWhiteBalance on, the others turn it off) */
  "whiteBalancePreset",
  /** the most autoGain (or the Frame's autoExposure) can raise the gain to - lower means less noise in the dark */
  "maxGain",
  /** what autoExposure measures: a spot in the middle, the middle weighted more, or the whole picture */
  "metering",
  /** 1 is the whole view - more crops into the middle (the most depends on the width: see cameraConfigurationRanges) */
  "zoom",
  /** moves the zoomed view: -1 left, 1 right */
  "pan",
  /** moves the zoomed view: -1 down, 1 up */
  "tilt",
  /** what a picture is encoded as (see cameraConfigurationOptions.imageFormat for this device's - only "jpeg" for now) */
  "imageFormat",
] as const;
export type CameraConfigurationType = (typeof CameraConfigurationTypes)[number];

/** on/off settings (booleans) - the rest are numbers */
export const CameraConfigurationBooleanTypes = [
  "autoWhiteBalance",
  "autoGain",
  "autoExposure",
  "horizontalMirror",
  "verticalFlip",
] as const satisfies readonly CameraConfigurationType[];
export type CameraConfigurationBooleanType =
  (typeof CameraConfigurationBooleanTypes)[number];

export const CameraWhiteBalancePresets = [
  "auto",
  "sunny",
  "cloudy",
  "office",
  "home",
] as const;
export type CameraWhiteBalancePreset =
  (typeof CameraWhiteBalancePresets)[number];
export const CameraMeteringModes = [
  "spot",
  "centerWeighted",
  "average",
] as const;
export type CameraMeteringMode = (typeof CameraMeteringModes)[number];
export const CameraImageFormats = ["jpeg"] as const;
export type CameraImageFormat = (typeof CameraImageFormats)[number];
/** each image format's MIME type (a picture's blob type) */
export const CameraImageMimeTypes: { [format in CameraImageFormat]: string } = {
  jpeg: "image/jpeg",
};
/** settings that are one of a list of names (see cameraConfigurationOptions for the ones this device has) */
export const CameraConfigurationOptions = {
  whiteBalancePreset: CameraWhiteBalancePresets,
  metering: CameraMeteringModes,
  imageFormat: CameraImageFormats,
} as const;
export type CameraConfigurationOptionType =
  keyof typeof CameraConfigurationOptions;
export const CameraConfigurationOptionTypes = Object.keys(
  CameraConfigurationOptions,
) as CameraConfigurationOptionType[];
const isOptionType = (
  type: CameraConfigurationType,
): type is CameraConfigurationOptionType => type in CameraConfigurationOptions;

export type CameraConfigurationNumberType = Exclude<
  CameraConfigurationType,
  CameraConfigurationBooleanType | CameraConfigurationOptionType
>;
/** settings that are normalized from -1 to 1 (0 in the middle of their range) - the other number settings, except width, go from 0 to 1 */
export const CameraConfigurationCenteredTypes = [
  "autoExposureLevel",
  "brightness",
  "saturation",
  "contrast",
  "sharpness",
  "pan",
  "tilt",
] as const satisfies readonly CameraConfigurationNumberType[];
export type CameraConfigurationCenteredType =
  (typeof CameraConfigurationCenteredTypes)[number];
const isCenteredType = (type: CameraConfigurationType) =>
  (CameraConfigurationCenteredTypes as readonly string[]).includes(type);

/** the automatic mode a manual setting turns off (the first one the device has - the Frame's autoExposure also sets gain) */
const AutoModes: {
  [type in CameraConfigurationType]?: CameraConfigurationBooleanType[];
} = {
  exposure: ["autoExposure"],
  gain: ["autoGain", "autoExposure"],
  redGain: ["autoWhiteBalance"],
  greenGain: ["autoWhiteBalance"],
  blueGain: ["autoWhiteBalance"],
};
const isBooleanType = (
  type: CameraConfigurationType,
): type is CameraConfigurationBooleanType =>
  (CameraConfigurationBooleanTypes as readonly string[]).includes(type);
// (signed on the wire)
const SignedCameraConfigurationTypes: readonly CameraConfigurationType[] = [
  "autoExposureLevel",
  "brightness",
  "saturation",
  "contrast",
  "sharpness",
  "pan",
  "tilt",
];
// (on the wire as whole numbers: zoom in hundredths, pan and tilt in thousandths)
const WireScales: { [type in CameraConfigurationType]?: number } = {
  zoom: 100,
  pan: 1000,
  tilt: 1000,
};
const fromWire = (type: CameraConfigurationType, value: number) =>
  value / (WireScales[type] ?? 1);
const toWire = (type: CameraConfigurationType, value: number) =>
  Math.round(value * (WireScales[type] ?? 1));

export const CameraInformationTypes = [
  /** [width u16][height u16] */
  "aspectRatio",
  /** [type u8][min i16][max i16][step u16] (one entry per setting) */
  "range",
  /** [type u8][value i16]... the only values a setting takes (one entry per setting) */
  "values",
  /** [u8] whether the focus command is available */
  "focus",
  /** [u8] whether the focus command takes a point ([x u16][y u16] in thousandths of the image, from its top-left) */
  "focusPoint",
  /** [u8] whether the sleep and wake commands are available */
  "sleep",
  /** [u8] whether the resetConfiguration command is available */
  "resetConfiguration",
] as const;
export type CameraInformationType = (typeof CameraInformationTypes)[number];

export const CameraMessageTypes = [
  "cameraStatus",
  "cameraCommand",
  "getCameraConfiguration",
  "setCameraConfiguration",
  "cameraData",
  "getCameraInformation",
] as const;
export type CameraMessageType = (typeof CameraMessageTypes)[number];

export type CameraConfiguration = {
  [type in CameraConfigurationNumberType]?: number;
} & {
  [type in CameraConfigurationBooleanType]?: boolean;
} & {
  whiteBalancePreset?: CameraWhiteBalancePreset;
  metering?: CameraMeteringMode;
  imageFormat?: CameraImageFormat;
};
export type CameraConfigurationOptionsOnDevice = {
  whiteBalancePreset?: CameraWhiteBalancePreset[];
  metering?: CameraMeteringMode[];
  imageFormat?: CameraImageFormat[];
};

/** the values a number setting takes on this device */
export type CameraConfigurationRange = {
  min: number;
  max: number;
  /** values are min + a multiple of step (if there's no values list) */
  step: number;
  /** the only values it takes, if it's a list */
  values?: number[];
};
export type CameraConfigurationRanges = {
  [type in CameraConfigurationNumberType]?: CameraConfigurationRange;
};

/** what the device's camera can do (anything it doesn't say is left out) */
export type CameraInformation = {
  /** width:height of its images (e.g. 4:3, or 1:1 for square) */
  aspectRatio?: { width: number; height: number };
  ranges: CameraConfigurationRanges;
  /** the names each list setting (whiteBalancePreset, metering, imageFormat) takes on this device */
  options: CameraConfigurationOptionsOnDevice;
  /**
   * whether focusCamera() is available: it moves the lens on autofocus cameras, and settles exposure and white balance
   * on the Frame
   */
  focus?: boolean;
  /** whether focusCamera() can focus on a point of the image (autofocus cameras that can choose where to focus) */
  focusPoint?: boolean;
  /** whether sleepCamera() and wakeCamera() are available (some boards can't power their camera down) */
  sleep?: boolean;
  /** whether resetCameraConfiguration() is available */
  resetConfiguration?: boolean;
};

/** a point of the image, as it's seen (after zoom, pan, tilt, mirror and flip): x and y from 0 to 1, from the top-left */
export interface CameraFocusPoint {
  x: number;
  y: number;
}

export const CameraEventTypes = [
  "cameraStatus",
  "cameraConfiguration",
  "cameraInformation",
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
  /** @internal (for the SDK's own classes) */
  _url?: string;
  arrayBuffer: ArrayBuffer;
  timestamp: number;
  latency: number;
  isFile?: boolean;
  /** the camera's configuration when the picture was taken */
  cameraConfiguration: CameraConfiguration;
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
  cameraConfiguration: { cameraConfiguration: CameraConfiguration };
  cameraInformation: { cameraInformation: CameraInformation };
  cameraImageProgress: { progress: number; type: CameraDataType };
  cameraImage: CameraImage;
  cameraImageIncomplete: CameraImageIncomplete;
  isRecordingCamera: {
    isRecordingCamera: boolean;
  };
  cameraRecording: {
    imageFrames: CameraImageFrame[];
    /** the camera's configuration for the recording's first frame (each frame has its own, if it changed while recording) */
    cameraConfiguration: CameraConfiguration;
    blob: Blob;
    url: string;
    /** @internal (for the SDK's own classes) */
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
  #latestTakingPictureConfiguration?: CameraConfiguration;
  #updateCameraStatus(newCameraStatus: CameraStatus) {
    logger.assertEnumWithError(CameraStatuses, newCameraStatus);
    if (newCameraStatus == this.#cameraStatus) {
      logger.log(`redundant cameraStatus ${newCameraStatus}`);
      return;
    }
    const previousCameraStatus = this.#cameraStatus;
    this.#cameraStatus = newCameraStatus;
    logger.log(`updated cameraStatus to "${this.cameraStatus}"`);
    this.#dispatchEvent("cameraStatus", {
      cameraStatus: this.cameraStatus,
      previousCameraStatus,
    });

    if (this.cameraStatus == "takingPicture") {
      this.#latestTakingPictureTimestamp = Date.now();
      // (the device applies new settings between pictures, so this is how this picture is taken)
      this.#latestTakingPictureConfiguration = { ...this.#cameraConfiguration };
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
  async #sendCameraCommand(
    command: CameraCommand,
    sendImmediately?: boolean,
    commandData?: number[],
  ) {
    logger.assertEnumWithError(CameraCommands, command);
    logger.log(`sending camera command "${command}"`);

    const promise = this.waitForEvent("cameraStatus");
    logger.log(`setting command "${command}"`);

    this.sendMessages(
      [
        {
          type: "cameraCommand",
          data: Uint8Array.from([
            CameraCommands.indexOf(command),
            ...(commandData ?? []),
          ]).buffer,
        },
      ],
      sendImmediately,
    );

    await promise;
  }
  #assertIsAsleep() {
    logger.assertWithError(
      this.#cameraStatus == "asleep",
      `camera is not asleep - currently ${this.#cameraStatus}`,
    );
  }
  #assertIsAwake() {
    logger.assertWithError(
      this.#cameraStatus != "asleep",
      `camera is not awake - currently ${this.#cameraStatus}`,
    );
  }
  #assertIsNotDisabled() {
    logger.assertWithError(
      this.#cameraStatus != "disabled",
      `camera is not awake - currently ${this.#cameraStatus}`,
    );
  }
  /**
   * Focuses the camera (if cameraInformation.focus says it can - else it throws): the status goes to "focusing", then back
   * to "idle", when this resolves - so a picture can be taken next. Autofocus cameras move the lens; the Frame settles its
   * exposure and white balance
   */
  async focus(point?: CameraFocusPoint, sendImmediately?: boolean) {
    this.#assertIsAwake();
    logger.assertWithError(
      this.#cameraInformation.focus != false,
      "this camera can't focus (cameraInformation.focus is false)",
    );
    let commandData: number[] | undefined;
    if (point) {
      logger.assertWithError(
        this.#cameraInformation.focusPoint,
        "this camera can't focus on a point (cameraInformation.focusPoint isn't true) - call focusCamera() without one",
      );
      const { x, y } = point;
      logger.assertWithError(
        [x, y].every((value) => typeof value == "number" && Number.isFinite(value)),
        `focus point x and y must be numbers from 0 to 1 (got ${x}, ${y})`,
      );
      // (thousandths, clamped to the image)
      const toWire = (value: number) =>
        Math.round(Math.min(1, Math.max(0, value)) * 1000);
      const wireX = toWire(x);
      const wireY = toWire(y);
      commandData = [wireX & 0xff, wireX >> 8, wireY & 0xff, wireY >> 8];
    }
    await this.#sendCameraCommand("focus", sendImmediately, commandData);
    while (this.#cameraStatus == "focusing") {
      await this.waitForEvent("cameraStatus");
    }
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
  /**
   * Puts every setting back to how it starts (the device's defaults), and resolves with the configuration. The camera
   * must be idle (not taking a picture, focusing or asleep)
   */
  async resetConfiguration(sendImmediately?: boolean) {
    logger.assertWithError(
      this.#cameraInformation.resetConfiguration,
      "this camera can't reset its configuration (cameraInformation.resetConfiguration isn't true)",
    );
    logger.assertWithError(
      this.#cameraStatus == "idle",
      `camera must be idle to reset its configuration - currently ${this.#cameraStatus}`,
    );
    const promise = this.waitForEvent("cameraConfiguration");
    this.sendMessages(
      [
        {
          type: "cameraCommand",
          data: enumToArrayBuffer(CameraCommands, "resetConfiguration"),
        },
      ],
      sendImmediately,
    );
    await promise;
    return this.#cameraConfiguration;
  }
  #assertCanSleep() {
    logger.assertWithError(
      this.#cameraInformation.sleep,
      "this camera can't sleep (cameraInformation.sleep isn't true)",
    );
  }
  async sleep(sendImmediately?: boolean) {
    this.#assertCanSleep();
    this.#assertIsAwake();
    await this.#sendCameraCommand("sleep", sendImmediately);
  }
  async wake(sendImmediately?: boolean) {
    this.#assertCanSleep();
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
    logger.log({ sensorRate: this.sensorRate });
  }
  #parseCameraData(dataView: DataView<ArrayBuffer>, isFile?: boolean) {
    logger.log("parsing camera data", dataView, { isFile });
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
    logger.log("clearBuildImageTimeout", this.#buildImageTimeout);
    clearTimeout(this.#buildImageTimeout);
    this.#buildImageTimeout = undefined;
  }
  #incompleteImageTimeout = DefaultIncompleteImageTimeout;
  /** ms without camera data before a streamed picture is given up on (see `cameraImageIncomplete`) */
  get incompleteImageTimeout() {
    return this.#incompleteImageTimeout;
  }
  set incompleteImageTimeout(newIncompleteImageTimeout: number) {
    logger.assertWithError(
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
    logger.log("setBuildImageTimeout", { timeoutInterval });
    this.#buildImageTimeout = setTimeout(() => {
      this.#buildImageTimeout = undefined;
      logger.log("buildImageTimeout triggered");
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
    logger.log("incomplete image", incomplete);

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
    logger.log("#onCameraData", { cameraDataType, dataView, isFile });
    this.#clearBuildImageTimeout();
    switch (cameraDataType) {
      case "headerSize":
        this.#headerSize = dataView.getUint16(0, true);
        logger.log({ headerSize: this.#headerSize });
        this.#headerData = undefined;
        this.#headerProgress = 0;
        break;
      case "header":
        this.#headerData = concatenateArrayBuffers(this.#headerData, dataView);
        logger.log({ headerData: this.#headerData });
        this.#headerProgress = this.#headerData?.byteLength / this.#headerSize;
        logger.log({ headerProgress: this.#headerProgress });
        this.#dispatchEvent("cameraImageProgress", {
          progress: this.#headerProgress,
          type: "header",
        });
        if (this.#headerProgress == 1) {
          logger.log("finished getting header data");
        }
        break;
      case "imageSize":
        this.#imageSize = dataView.getUint32(0, true);
        logger.log({ imageSize: this.#imageSize });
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
        logger.log({ imageProgress: this.#imageProgress });
        this.#dispatchEvent("cameraImageProgress", {
          progress: this.#imageProgress,
          type: "image",
        });
        if (this.#imageProgress == 1) {
          logger.log("finished getting image data");
        }
        break;
      case "footerSize":
        this.#footerSize = dataView.getUint16(0, true);
        logger.log({ footerSize: this.#footerSize });
        this.#footerData = undefined;
        this.#footerProgress = 0;
        break;
      case "footer":
        this.#footerData = concatenateArrayBuffers(this.#footerData, dataView);
        logger.log({ footerData: this.#footerData });
        this.#footerProgress = this.#footerData?.byteLength / this.#footerSize;
        logger.log({ footerProgress: this.#footerProgress });
        this.#dispatchEvent("cameraImageProgress", {
          progress: this.#footerProgress,
          type: "footer",
        });
        if (this.#footerProgress == 1) {
          logger.log("finished getting footer data");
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
    logger.log("building image...", { isFile });
    const now = Date.now();
    const timestamp = this.#latestTakingPictureTimestamp;
    //logger.log({ now, timestamp });
    const imageData = concatenateArrayBuffers(
      this.#headerData,
      ...this.#imageChunks,
      this.#footerData,
    );
    this.#imageChunks = []; // (joined: free the chunks)
    logger.log({ imageData });
    this.#didBuildImage = true;

    const cameraConfiguration = this.#latestTakingPictureConfiguration ?? {
      ...this.#cameraConfiguration,
    };
    // (devices without the setting send JPEG)
    const blob = new Blob([imageData], {
      type: CameraImageMimeTypes[cameraConfiguration.imageFormat ?? "jpeg"],
    });
    logger.log("created blob", blob);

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
      cameraConfiguration,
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
      logger.warn("autoPicture: couldn't take the next picture", error);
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

  // INFORMATION
  #cameraInformation: CameraInformation = { ranges: {}, options: {} };
  /** what the camera can do: aspectRatio and ranges */
  get cameraInformation() {
    return this.#cameraInformation;
  }
  /** the values each number setting takes on this device (from cameraInformation) */
  get cameraConfigurationRanges() {
    return this.#cameraInformation.ranges;
  }
  /** the names each list setting (whiteBalancePreset, metering, imageFormat) takes on this device (from cameraInformation) */
  get cameraConfigurationOptions() {
    return this.#cameraInformation.options;
  }
  /** the image height for the current width (if the device says its aspect ratio) */
  get height() {
    const width = this.#cameraConfiguration.width;
    const aspectRatio = this.#cameraInformation.aspectRatio;
    if (width == undefined || !aspectRatio) {
      return undefined;
    }
    return Math.round((width * aspectRatio.height) / aspectRatio.width);
  }
  /**
   * the closest value this device takes for a number setting (in its range, on its step, or from its list) - e.g. to
   * ask for about 720 wide on any device. The value as is if the device doesn't say its range
   */
  getClosestCameraConfigurationValue(
    type: CameraConfigurationNumberType,
    value: number,
  ) {
    const range = this.#cameraInformation.ranges[type];
    if (!range) {
      return value;
    }
    if (range.values) {
      return range.values.reduce((closest, candidate) =>
        Math.abs(candidate - value) < Math.abs(closest - value)
          ? candidate
          : closest,
      );
    }
    const clamped = Math.min(Math.max(value, range.min), range.max);
    let stepped =
      range.min + Math.round((clamped - range.min) / range.step) * range.step;
    // (a step past max goes back one)
    if (stepped > range.max) {
      stepped -= range.step;
    }
    // (no floating point leftovers for fractional steps, e.g. zoom's 0.01)
    return Number(stepped.toFixed(6));
  }
  // NORMALIZED
  /** a setting's value from 0 to 1 (or -1 to 1 for the centered ones) across this device's range - width stays in pixels */
  #normalize(type: CameraConfigurationNumberType, value: number) {
    const range = this.#cameraInformation.ranges[type];
    if (type == "width" || !range) {
      return type == "width" ? value : undefined;
    }
    const span = range.max - range.min;
    if (span == 0) {
      return 0;
    }
    const normalized = (value - range.min) / span;
    return isCenteredType(type) ? normalized * 2 - 1 : normalized;
  }
  #denormalize(type: CameraConfigurationNumberType, value: number) {
    if (type == "width") {
      return value;
    }
    const range = this.#cameraInformation.ranges[type];
    logger.assertWithError(
      range,
      `the device doesn't say the range of camera ${type}, so it can't be normalized`,
    );
    const min = isCenteredType(type) ? -1 : 0;
    const clamped = Math.min(Math.max(value, min), 1);
    const normalized = isCenteredType(type) ? (clamped + 1) / 2 : clamped;
    return range!.min + normalized * (range!.max - range!.min);
  }
  /**
   * cameraConfiguration with each number setting from 0 to 1 across this device's range (-1 to 1, 0 in the middle, for
   * brightness, contrast, saturation, sharpness and autoExposureLevel) - so the same code works on any device. width stays
   * in pixels, and the on/off settings stay booleans. A setting the device doesn't give a range for is left out
   */
  get normalizedCameraConfiguration() {
    const normalizedCameraConfiguration: CameraConfiguration = {};
    (
      Object.keys(this.#cameraConfiguration) as CameraConfigurationType[]
    ).forEach((type) => {
      const value = this.#cameraConfiguration[type];
      if (isBooleanType(type) || isOptionType(type)) {
        // @ts-expect-error
        normalizedCameraConfiguration[type] = value;
        return;
      }
      const normalized = this.#normalize(type, value as number);
      if (normalized != undefined) {
        normalizedCameraConfiguration[type] = normalized;
      }
    });
    return normalizedCameraConfiguration;
  }
  /**
   * setCameraConfiguration with normalized values (see normalizedCameraConfiguration), resolving with the normalized
   * configuration the device applied (values are snapped to the device's steps, so they can differ a little)
   */
  async setNormalizedCameraConfiguration(
    newNormalizedCameraConfiguration: CameraConfiguration,
    sendImmediately?: boolean,
  ) {
    const cameraConfiguration: CameraConfiguration = {};
    (
      Object.keys(newNormalizedCameraConfiguration) as CameraConfigurationType[]
    ).forEach((type) => {
      const value = newNormalizedCameraConfiguration[type];
      if (isBooleanType(type) || isOptionType(type)) {
        // @ts-expect-error
        cameraConfiguration[type] = value;
        return;
      }
      logger.assertWithError(
        typeof value == "number" && Number.isFinite(value),
        `camera ${type} must be a number (got ${value})`,
      );
      cameraConfiguration[type] = this.#denormalize(type, value as number);
    });
    await this.setCameraConfiguration(cameraConfiguration, sendImmediately);
    return this.normalizedCameraConfiguration;
  }

  #parseCameraInformation(dataView: DataView<ArrayBuffer>) {
    // (merged: the information can come in several messages)
    const cameraInformation = this.#cameraInformation;
    parseTypeLengthValues(dataView, CameraInformationTypes, (type, value) => {
      switch (type) {
        case "aspectRatio":
          if (value.byteLength == 4) {
            cameraInformation.aspectRatio = {
              width: value.getUint16(0, true),
              height: value.getUint16(2, true),
            };
          }
          break;
        case "range":
          {
            if (value.byteLength != 7) {
              break;
            }
            const configurationType =
              CameraConfigurationTypes[value.getUint8(0)];
            if (
              !configurationType ||
              isBooleanType(configurationType) ||
              isOptionType(configurationType)
            ) {
              break;
            }
            cameraInformation.ranges[configurationType] = {
              min: fromWire(configurationType, value.getInt16(1, true)),
              max: fromWire(configurationType, value.getInt16(3, true)),
              step: fromWire(configurationType, value.getUint16(5, true) || 1),
            };
          }
          break;
        case "focus":
          if (value.byteLength == 1) {
            cameraInformation.focus = value.getUint8(0) != 0;
          }
          break;
        case "focusPoint":
          if (value.byteLength == 1) {
            cameraInformation.focusPoint = value.getUint8(0) != 0;
          }
          break;
        case "sleep":
          if (value.byteLength == 1) {
            cameraInformation.sleep = value.getUint8(0) != 0;
          }
          break;
        case "resetConfiguration":
          if (value.byteLength == 1) {
            cameraInformation.resetConfiguration = value.getUint8(0) != 0;
          }
          break;
        case "values":
          {
            if (value.byteLength < 3) {
              break;
            }
            const configurationType =
              CameraConfigurationTypes[value.getUint8(0)];
            if (!configurationType || isBooleanType(configurationType)) {
              break;
            }
            if (isOptionType(configurationType)) {
              const names = CameraConfigurationOptions[configurationType];
              const options: string[] = [];
              for (let i = 1; i + 2 <= value.byteLength; i += 2) {
                const name = names[value.getInt16(i, true)];
                if (name) {
                  options.push(name);
                }
              }
              // @ts-expect-error
              cameraInformation.options[configurationType] = options;
              break;
            }
            const values: number[] = [];
            for (let i = 1; i + 2 <= value.byteLength; i += 2) {
              values.push(fromWire(configurationType, value.getInt16(i, true)));
            }
            values.sort((a, b) => a - b);
            cameraInformation.ranges[configurationType] = {
              min: values[0],
              max: values[values.length - 1],
              step: 1,
              values,
            };
          }
          break;
      }
    });
    logger.log({ cameraInformation });
    this.#dispatchEvent("cameraInformation", { cameraInformation });
  }

  #parseCameraConfiguration(dataView: DataView<ArrayBuffer>) {
    const parsedCameraConfiguration: CameraConfiguration = {};

    parseTypeLengthValues(dataView, CameraConfigurationTypes, (type, value) => {
      if (isBooleanType(type)) {
        if (value.byteLength == 1) {
          parsedCameraConfiguration[type] = value.getUint8(0) != 0;
        }
      } else if (isOptionType(type)) {
        const name = CameraConfigurationOptions[type][value.getUint8(0)];
        if (value.byteLength == 1 && name) {
          // @ts-expect-error
          parsedCameraConfiguration[type] = name;
        }
      } else if (value.byteLength == 2) {
        parsedCameraConfiguration[type] = fromWire(
          type,
          SignedCameraConfigurationTypes.includes(type)
            ? value.getInt16(0, true)
            : value.getUint16(0, true),
        );
      }
    });

    logger.log({ parsedCameraConfiguration });
    // (merged: a configuration can come in several messages, and a "set" reply only has what was set)
    Object.assign(this.#cameraConfiguration, parsedCameraConfiguration);
    this.#availableCameraConfigurationTypes = Object.keys(
      this.#cameraConfiguration,
    ) as CameraConfigurationType[];
    this.#dispatchEvent("cameraConfiguration", {
      cameraConfiguration: this.#cameraConfiguration,
    });
  }

  /**
   * Changes some of the camera's settings, and resolves with the camera's configuration once the device has applied them.
   * - numbers are snapped to the closest value the device takes (see cameraConfigurationRanges)
   * - setting exposure, gain or a white balance gain turns its automatic mode off (unless it's set in the same call)
   * - throws for a setting the device doesn't have, or a value of the wrong type
   */
  async setCameraConfiguration(
    newCameraConfiguration: CameraConfiguration,
    sendImmediately?: boolean,
  ) {
    logger.log({ newCameraConfiguration });
    const cameraConfiguration: CameraConfiguration = {};
    (Object.keys(newCameraConfiguration) as CameraConfigurationType[]).forEach(
      (type) => {
        this.#assertAvailableCameraConfigurationType(type);
        const value = newCameraConfiguration[type];
        if (isBooleanType(type)) {
          logger.assertTypeWithError(value, "boolean");
          cameraConfiguration[type] = value as boolean;
          return;
        }
        if (isOptionType(type)) {
          const options: readonly string[] =
            this.#cameraInformation.options[type] ??
            CameraConfigurationOptions[type];
          logger.assertWithError(
            options.includes(value as string),
            `camera ${type} must be one of ${options.join(", ")} (got ${value})`,
          );
          // @ts-expect-error
          cameraConfiguration[type] = value;
          return;
        }
        logger.assertWithError(
          typeof value == "number" && Number.isFinite(value),
          `camera ${type} must be a number (got ${value})`,
        );
        const closest = this.getClosestCameraConfigurationValue(
          type,
          value as number,
        );
        if (closest != value) {
          logger.log(`camera ${type} ${value} -> ${closest}`);
        }
        cameraConfiguration[type] = closest;

        const autoMode = AutoModes[type]?.find(
          (autoMode) => autoMode in this.#cameraConfiguration,
        );
        if (
          autoMode &&
          !(autoMode in newCameraConfiguration) &&
          this.#cameraConfiguration[autoMode] == true
        ) {
          cameraConfiguration[autoMode] = false;
        }
      },
    );

    // (only what changes)
    (Object.keys(cameraConfiguration) as CameraConfigurationType[]).forEach(
      (type) => {
        if (this.#cameraConfiguration[type] == cameraConfiguration[type]) {
          delete cameraConfiguration[type];
        }
      },
    );
    if (Object.keys(cameraConfiguration).length == 0) {
      logger.log("redundant camera configuration");
      return this.#cameraConfiguration;
    }

    const setCameraConfigurationData = this.#createData(cameraConfiguration);
    logger.log({ setCameraConfigurationData });

    const promise = this.waitForEvent("cameraConfiguration");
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

    // (the device may still adjust a value - e.g. a width the sensor can't do exactly - or not apply it)
    (Object.keys(cameraConfiguration) as CameraConfigurationType[]).forEach(
      (type) => {
        const sent = cameraConfiguration[type];
        const actual = this.#cameraConfiguration[type];
        if (sent != actual) {
          logger.warn(`camera ${type} is ${actual} (asked for ${sent})`);
        }
      },
    );
    return this.#cameraConfiguration;
  }

  #assertAvailableCameraConfigurationType(
    cameraConfigurationType: CameraConfigurationType,
  ) {
    logger.assertWithError(
      this.#availableCameraConfigurationTypes,
      "must get initial cameraConfiguration",
    );
    const isCameraConfigurationTypeAvailable =
      this.#availableCameraConfigurationTypes?.includes(
        cameraConfigurationType,
      );
    logger.assertWithError(
      isCameraConfigurationTypeAvailable,
      `unavailable camera configuration type "${cameraConfigurationType}"`,
    );
    return isCameraConfigurationTypeAvailable;
  }

  static AssertValidCameraConfigurationType(
    cameraConfigurationType: CameraConfigurationType,
  ) {
    logger.assertEnumWithError(
      CameraConfigurationTypes,
      cameraConfigurationType,
    );
  }
  static AssertValidCameraConfigurationTypeEnum(
    cameraConfigurationTypeEnum: number,
  ) {
    logger.assertTypeWithError(cameraConfigurationTypeEnum, "number");
    logger.assertWithError(
      cameraConfigurationTypeEnum in CameraConfigurationTypes,
      `invalid cameraConfigurationTypeEnum ${cameraConfigurationTypeEnum}`,
    );
  }

  /** the whole current configuration as one "getCameraConfiguration" message (e.g. for a server's new client) */
  serializeCameraConfiguration() {
    return this.#createData(this.#cameraConfiguration);
  }
  /** the whole camera information as one "getCameraInformation" message (e.g. for a server's new client) */
  serializeCameraInformation() {
    const {
      aspectRatio,
      ranges,
      options,
      focus,
      focusPoint,
      sleep,
      resetConfiguration,
    } = this.#cameraInformation;
    const bytes: number[] = [];
    const add = (
      type: (typeof CameraInformationTypes)[number],
      value: number[],
    ) => bytes.push(CameraInformationTypes.indexOf(type), value.length, ...value);
    const u16 = (value: number) => [value & 0xff, (value >> 8) & 0xff];
    if (aspectRatio) {
      add("aspectRatio", [...u16(aspectRatio.width), ...u16(aspectRatio.height)]);
    }
    (Object.keys(ranges ?? {}) as CameraConfigurationType[]).forEach((type) => {
      const range = ranges[type as keyof typeof ranges]!;
      const typeEnum = CameraConfigurationTypes.indexOf(type);
      if (range.values) {
        add("values", [
          typeEnum,
          ...range.values.flatMap((value) => u16(toWire(type, value))),
        ]);
      } else {
        add("range", [
          typeEnum,
          ...u16(toWire(type, range.min)),
          ...u16(toWire(type, range.max)),
          ...u16(toWire(type, range.step)),
        ]);
      }
    });
    (Object.keys(options ?? {}) as CameraConfigurationType[]).forEach((type) => {
      const names = CameraConfigurationOptions[
        type as keyof typeof CameraConfigurationOptions
      ] as readonly string[];
      const values = (options[type as keyof typeof options] as string[]) ?? [];
      add("values", [
        CameraConfigurationTypes.indexOf(type),
        ...values.flatMap((name) => u16(names.indexOf(name))),
      ]);
    });
    if (focus != undefined) {
      add("focus", [focus ? 1 : 0]);
    }
    if (focusPoint != undefined) {
      add("focusPoint", [focusPoint ? 1 : 0]);
    }
    if (sleep != undefined) {
      add("sleep", [sleep ? 1 : 0]);
    }
    if (resetConfiguration != undefined) {
      add("resetConfiguration", [resetConfiguration ? 1 : 0]);
    }
    return new DataView(Uint8Array.from(bytes).buffer);
  }

  #createData(cameraConfiguration: CameraConfiguration) {
    const cameraConfigurationTypes = Object.keys(
      cameraConfiguration,
    ) as CameraConfigurationType[];

    const bytes: number[] = [];
    cameraConfigurationTypes.forEach((cameraConfigurationType) => {
      CameraManager.AssertValidCameraConfigurationType(cameraConfigurationType);
      const value = cameraConfiguration[cameraConfigurationType];
      bytes.push(CameraConfigurationTypes.indexOf(cameraConfigurationType));
      if (isBooleanType(cameraConfigurationType)) {
        bytes.push(1, value ? 1 : 0);
      } else if (isOptionType(cameraConfigurationType)) {
        bytes.push(
          1,
          (
            CameraConfigurationOptions[
              cameraConfigurationType
            ] as readonly string[]
          ).indexOf(value as string),
        );
      } else {
        const number = toWire(cameraConfigurationType, value as number);
        // (little-endian; negative numbers as two's complement)
        bytes.push(2, number & 0xff, (number >> 8) & 0xff);
      }
    });
    const dataView = new DataView(Uint8Array.from(bytes).buffer);
    logger.log({ cameraConfigurationData: dataView });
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
        logger.warn("couldn't decode a picture for the recording", error);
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
    logger.log({ recordingMimeType: mimeType, width, height });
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
      logger.error("camera recording is not available");
      return;
    }
    if (this.isRecording) {
      logger.log("already recording camera");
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
      logger.log("already not recording");
      return;
    }
    if (this.#isStoppingRecording) {
      logger.log("already stopping recording");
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
      } else if (encodeCameraRecording && imageFrames.length > 0) {
        blob = await encodeCameraRecording(imageFrames);
      }
    } catch (error) {
      logger.error("camera recording failed", error);
    }

    if (blob && imageFrames.length > 0) {
      this.#dispatchEvent("cameraRecording", {
        imageFrames,
        cameraConfiguration: imageFrames[0].cameraConfiguration,
        blob,
        get url() {
          if (!this._url) {
            this._url = URL.createObjectURL(this.blob);
          }
          return this._url;
        },
      });
    } else {
      logger.log("no pictures recorded - nothing to save");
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
    logger.log({ autoPicture: this.#autoPicture });
    this.#dispatchEvent("autoPicture", { autoPicture: this.autoPicture });
  }

  // MESSAGE
  parseMessage(
    messageType: CameraMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "cameraStatus":
        this.#parseCameraStatus(dataView);
        break;
      case "getCameraConfiguration":
      case "setCameraConfiguration":
        this.#parseCameraConfiguration(dataView);
        break;
      case "getCameraInformation":
        this.#parseCameraInformation(dataView);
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
    this.#cameraInformation = { ranges: {}, options: {} };
    this.#latestTakingPictureConfiguration = undefined;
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
    logger.log("onFileConfiguration", fileConfiguration);
    const dataView = new DataView(
      fileConfiguration.buffer.slice(emptyHeaderDataView.byteLength),
    );
    // building the picture is synchronous: if this file didn't complete one, it's reported as incomplete
    // (not as the previous picture)
    const previousCameraImage = this.#latestCameraImage;
    this.#parseCameraData(dataView, true);
    const cameraImage = this.#latestCameraImage;
    if (!cameraImage || cameraImage == previousCameraImage) {
      logger.warn("camera image file didn't contain a whole picture");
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
