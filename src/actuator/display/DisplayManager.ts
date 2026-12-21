import {
  callDisplayInternal,
  runWithDisplayInternalCall,
  takeDisplayInternalCall,
} from "./DisplayInternalCall.ts";
import {
  assertWireframePointRadii,
  roundWireframePointRadii,
  type DisplayPoint,
  fillPathPointRadii,
  fillPointRadii,
  getCurvesOnLineIndices,
  getMaxPointRadius,
  hasPointRadii,
  assertNoPointRadii,
} from "./DisplayPointRadii.ts";
import { parseTypeLengthValues } from "../../utils/ParseUtils.ts";
import {
  DisplayLinePiece,
  doesLineBoxFit,
  getCurvesLength,
  getCurvesPoints,
  getLineBox,
  getLineSpriteCommands,
  getPathLength,
  getPathPoints,
  getSplitLineCommands,
  halveCurvesControlPoints,
  halvePath,
  halveSegmentsPoints,
  splitUntilFits,
} from "./DisplaySplitting.ts";
import { getPolylineLength } from "./DisplayDrawWeight.ts";
import Device from "../../Device.ts";
import { SendMessagesCallback } from "../../DeviceMessages.ts";
import {
  concatenateArrayBuffers,
  valueToUInt8ArrayBuffer,
} from "../../utils/ArrayBufferUtils.ts";
import { createLogger } from "../../utils/Logger.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import autoBind from "auto-bind";
import {
  clamp,
  degToRad,
  normalizeRadians,
  Vector2,
} from "../../utils/MathUtils.ts";
import { hexToRGB, rgbToHex, stringToRGB } from "../../utils/ColorUtils.ts";
import DisplayContextStateHelper from "./DisplayContextStateHelper.ts";
import {
  assertValidSegmentCap,
  assertValidFillRule,
  DisplayScaleDirection,
  DisplayBitmapScaleDirectionToCommandType,
  DisplayColorRGB,
  DisplayCropDirection,
  DisplayCropDirections,
  DisplayCropDirectionToCommandType,
  DisplayCropDirectionToStateKey,
  DisplayRotationCropDirectionToCommandType,
  DisplayRotationCropDirectionToStateKey,
  maxDisplayScale,
  roundScale,
  minDisplayScale,
  assertValidAlignment,
  DisplayAlignmentDirectionToCommandType,
  DisplayAlignmentDirectionToStateKey,
  assertValidDirection,
  assertValidAlignmentDirection,
  assertValidWireframe,
  trimWireframe,
  assertValidNumberOfControlPoints,
  assertValidPathNumberOfControlPoints,
  assertValidPath,
  isWireframePolygon,
  DisplayColorRGBOrString,
  assertValidPolygonNumberOfPoints,
  maxNumberOfDisplaySegmentsPoints,
  maxNumberOfDisplayCurvePoints,
  displayCurveTypeToNumberOfControlPoints,
} from "./DisplayUtils.ts";
import {
  assertValidBitmapPixels,
  drawBitmapHeaderLength,
  getBitmapNumberOfBytes,
  imageToBitmap,
  type DisplayImageOptions,
  type QuantizeImageOptions,
  quantizeImage,
  resizeAndQuantizeImage,
} from "./DisplayBitmapUtils.ts";
import {
  DefaultDisplayContextState,
  DisplayAlignment,
  DisplayAlignmentDirection,
  DisplayContextState,
  DisplayContextStateKey,
  DisplayDirection,
  DisplaySegmentCap,
  DisplayFillRule,
  isDirectionHorizontal,
  isDirectionPositive,
  PartialDisplayContextState,
  getDefaultColorIndices,
  getDefaultColors,
  getDisplayColorHex,
} from "./DisplayContextState.ts";
import {
  DisplayContextCommand,
  DisplayContextCommandType,
  DisplayPaletteCommandTypes,
  DisplayPaletteCommandType,
  parseDisplayContextCommands,
  serializeContextState,
  serializeDisplayContextCommand,
  trimContextCommands,
  serializeDisplayContextCommandData,
} from "./DisplayContextCommand.ts";
import {
  assertAnySelectedSpriteSheet,
  assertLoadedSpriteSheet,
  assertSelectedSpriteSheet,
  assertSprite,
  assertSpriteSheetPalette,
  DisplayDrawCallback,
  DisplayManagerInterface,
  drawSpriteFromSpriteSheet,
  getSprite,
  getSpriteSheetByIndex,
  getSpriteSheetPalette,
  runDisplayContextCommand,
  runDisplayContextCommands,
  selectSpriteSheetPalette,
  serializeColors,
  DrawSpriteTextOptions,
  getDrawSpriteTextOptions,
  drawSpriteTextWithHighlights,
} from "./DisplayManagerInterface.ts";
import {
  BaseExtendedFileConfiguration,
  BaseFileConfiguration,
  OnParseFileCallback,
  SendFileCallback,
} from "../../FileTransferManager.ts";
import { textDecoder, textEncoder } from "../../utils/Text.ts";
import {
  DisplaySprite,
  DisplaySpriteSheetPalette,
  serializeSpriteSheet,
  DisplaySpriteSheet,
  DisplaySpriteLines,
  parseSpriteSheet,
  verifySpriteSheet,
} from "./DisplaySpriteSheet.ts";
import {
  textToSpriteLines,
  textToSpriteLinesMetrics,
  spriteLinesToSerializedLines,
  getSpriteLinesMetrics,
  getSpriteLinesLineHeight,
} from "./DisplayTextLayout.ts";
import { default as DisplayCanvas } from "./DisplayCanvas.ts";
import { ConnectionType } from "../../connection/BaseConnectionManager.ts";

const logger = createLogger("DisplayManager", { log: false });

export const DisplayCommands = ["sleep", "wake"] as const;
export type DisplayCommand = (typeof DisplayCommands)[number];

export const DisplayStatuses = ["awake", "asleep"] as const;
export type DisplayStatus = (typeof DisplayStatuses)[number];

// (on the wire, information and configuration are [type u8][length u8][value]..., and unknown types are skipped)
export const DisplayInformationTypes = [
  "type",
  "width",
  "height",
  "pixelDepth",
  /** [min u8][max u8]: the brightness it takes (only on displays whose brightness can be set) */
  "brightnessRange",
  /** [u8]: 1 on displays you see through (eg glasses: black shows as clear), 0 on screens */
  "isSeeThrough",
  /** [u8]: 1 on round displays (the corners aren't visible) */
  "isRound",
  /** [r, g, b]...: the only colors it can show (eg e-ink), slot 0's default first. Left out on full-color displays */
  "fixedColors",
  /** [u8]: the trackpad over the display (a touchscreen): see trackpadIndex */
  "trackpadIndex",
  /** [u8]...: the refresh modes it has (DisplayRefreshModes, eg e-ink): see the refreshMode setting */
  "refreshModes",
] as const;
export type DisplayInformationType = (typeof DisplayInformationTypes)[number];

export const DisplayTypes = [
  "none",
  "generic",
  "monocularLeft",
  "monocularRight",
  "binocular",
] as const;
export type DisplayType = (typeof DisplayTypes)[number];

export const DisplayPixelDepths = ["1", "2", "4"] as const;

/**
 * How an e-ink display updates the image: "full" (it flashes to reset every pixel: the cleanest, and the slowest),
 * "partial" (only what changed, without a flash: faster, but leftover "ghost" images build up, so the device mixes in
 * a full refresh now and then) or "fast" (a shorter full refresh: quicker, with more ghosting and less contrast)
 */
export const DisplayRefreshModes = ["full", "partial", "fast"] as const;
export type DisplayRefreshMode = (typeof DisplayRefreshModes)[number];
export type DisplayPixelDepth = (typeof DisplayPixelDepths)[number];

export const DisplayMessageTypes = [
  "isDisplayAvailable",
  "displayStatus",
  "getDisplayInformation",
  "displayCommand",
  "getDisplayConfiguration",
  "setDisplayConfiguration",
  "displayContextCommands",
  "displayReady",
  "getDisplaySpriteSheetName",
  "setDisplaySpriteSheetName",
  "displaySpriteSheetIndex",
] as const;
export type DisplayMessageType = (typeof DisplayMessageTypes)[number];

export type DisplaySize = {
  width: number;
  height: number;
};
export type DisplayInformation = {
  type: DisplayType;
  width: number;
  height: number;
  pixelDepth: DisplayPixelDepth;
  /** the brightness it takes (left out on displays whose brightness can't be set, e.g. e-paper) */
  brightnessRange?: { min: number; max: number };
  /** you see through it (eg glasses): black shows as clear. False on screens, where black is black */
  isSeeThrough: boolean;
  /** it's round: the corners of its width x height aren't visible */
  isRound: boolean;
  /**
   * the only colors it can show (eg ["#ffffff", "#000000", "#ff0000"] on black/white/red e-ink, or shades of green on
   * green-only glasses). setColor still takes any color: it's shown as the nearest of these (see colors). Undefined on
   * full-color displays
   */
  fixedColors?: string[];
  /**
   * the trackpad over the display, on touchscreens: its touches have a displayPosition (in pixels). Undefined when the
   * display has none
   */
  trackpadIndex?: number;
  /** the refresh modes it has, on displays where there's a choice (eg e-ink): see setRefreshMode */
  refreshModes?: DisplayRefreshMode[];
};

export const DisplayConfigurationTypes = ["brightness", "refreshMode"] as const;
export type DisplayConfigurationType =
  (typeof DisplayConfigurationTypes)[number];
export type DisplayConfiguration = {
  /** within displayInformation.brightnessRange (only on displays whose brightness can be set) */
  brightness?: number;
  /** one of displayInformation.refreshModes (only on displays that have a choice, eg e-ink) */
  refreshMode?: DisplayRefreshMode;
};

export type DisplayBitmapColorPair = {
  bitmapColorIndex: number;
  colorIndex: number;
};

export type DisplaySpriteColorPair = {
  spriteColorIndex: number;
  colorIndex: number;
};

export type DisplayWireframeEdge = {
  startIndex: number;
  endIndex: number;
};
export type DisplaySegment = {
  start: Vector2;
  end: Vector2;
};
export type DisplayWireframe = {
  /** (with a radius at each, or none: see DisplayPoint) */
  points: DisplayPoint[];
  edges: DisplayWireframeEdge[];
};

export const DisplayBezierCurveTypes = [
  "segment",
  "quadratic",
  "cubic",
] as const;
export type DisplayBezierCurveType = (typeof DisplayBezierCurveTypes)[number];
export type DisplayBezierCurve = {
  type: DisplayBezierCurveType;
  /** (a radius only at the points the line passes through, not control handles: see DisplayPoint) */
  controlPoints: DisplayPoint[];
};

export const displayCurveTypeBitWidth = 2;
export const displayCurveTypesPerByte = 8 / displayCurveTypeBitWidth;

export const DisplayPointDataTypes = ["int8", "int16", "float"] as const;
export type DisplayPointDataType = (typeof DisplayPointDataTypes)[number];
export const displayPointDataTypeToSize: Record<DisplayPointDataType, number> =
  {
    int8: 1 * 2,
    int16: 2 * 2,
    float: 4 * 2,
  };
export const displayPointDataTypeToRange: Record<
  DisplayPointDataType,
  { min: number; max: number }
> = {
  int8: { min: -(2 ** 7), max: 2 ** 7 - 1 },
  int16: { min: -(2 ** 15), max: 2 ** 15 - 1 },
  float: { min: -Infinity, max: Infinity },
};

export const DisplayInformationValues = {
  type: DisplayTypes,
  pixelDepth: DisplayPixelDepths,
};

export const DisplayEventTypes = [
  "isDisplayAvailable",
  "displayStatus",
  "displayInformation",
  "displayConfiguration",
  "displayContextCommands",
  "displayReady",
  "displaySpriteSheetName",
  "displayContextState",
  "displayColor",
  "displaySpriteSheetUploadStart",
  "displaySpriteSheetUploadProgress",
  "displaySpriteSheetUploadComplete",
  "displayDraw",
] as const;
export type DisplayEventType = (typeof DisplayEventTypes)[number];

/** sent by the device in place of a spriteSheet index when it couldn't load the spriteSheet */
export const DisplaySpriteSheetIndexNone = 255;

export interface DisplayEventMessages {
  isDisplayAvailable: { isDisplayAvailable: boolean };
  displayStatus: {
    displayStatus: DisplayStatus;
    previousDisplayStatus: DisplayStatus;
  };
  displayInformation: {
    displayInformation: DisplayInformation;
  };
  displayConfiguration: {
    displayConfiguration: DisplayConfiguration;
  };
  displayContextState: {
    displayContextState: DisplayContextState;
    differences: DisplayContextStateKey[];
  };
  displayColor: {
    colorIndex: number;
    color: DisplayColorRGB;
    colorHex: string;
  };
  displayReady: {
    /** ms from show()/clear() to the device reporting that the frame is on screen */
    drawTime: number;
    /** ms since the previous displayReady (eg 1000 / frameInterval = frames per second) */
    frameInterval: number;
  };
  displaySpriteSheetName: {
    spriteSheetName: string;
  };

  displaySpriteSheetUploadStart: {
    spriteSheetName: string;
    spriteSheet: DisplaySpriteSheet;
  };
  displaySpriteSheetUploadProgress: {
    spriteSheetName: string;
    spriteSheet: DisplaySpriteSheet;
    progress: number;
  };
  displaySpriteSheetUploadComplete: {
    spriteSheetName: string;
    spriteSheet: DisplaySpriteSheet;
    /** false if the device couldn't load it (eg not enough memory), or the upload was cancelled */
    success: boolean;
    /** the upload was cancelled (Device.cancelFileTransfer()) */
    cancelled?: boolean;
  };
  displayDraw: {};
  displayContextCommands: {
    displayContextCommands: DisplayContextCommand[];
  };
}

export type DisplayEventDispatcher = EventDispatcher<
  Device,
  DisplayEventType,
  DisplayEventMessages
>;
export type SendDisplayMessagesCallback =
  SendMessagesCallback<DisplayMessageType>;

export const MinSpriteSheetNameLength = 1;
export const MaxSpriteSheetNameLength = 30;

export type DisplayBitmap = {
  width: number;
  height: number;
  numberOfColors: number;
  pixels: number[];
};

export interface BaseDisplaySpriteSheetFileConfiguration {
  fileType: "spriteSheet";
  spriteSheetIndex?: number;
  spriteSheet: DisplaySpriteSheet;
}

export type DisplaySpriteSheetFileConfiguration = BaseFileConfiguration &
  BaseDisplaySpriteSheetFileConfiguration;

export type ExtendedDisplaySpriteSheetFileConfiguration =
  BaseExtendedFileConfiguration & BaseDisplaySpriteSheetFileConfiguration;

/**
 * with a display canvas (displayManager.displayCanvas), it draws first and then sends it here: forwards the call to
 * it, unless it's that display canvas calling (see DisplayInternalCall.ts)
 */
function ForwardToHelper(
  target: any,
  methodName: string,
  descriptor: PropertyDescriptor,
) {
  const originalMethod: Function = descriptor.value;
  descriptor.value = function (this: any, ...args: any[]) {
    const call = takeDisplayInternalCall();
    const helper = this.displayCanvas;

    if (helper && helper !== call.displayCanvas) {
      return runWithDisplayInternalCall(call, methodName, () =>
        helper[methodName](...args),
      );
    }

    return runWithDisplayInternalCall(call, methodName, () =>
      originalMethod.apply(this, args),
    );
  };
}

class DisplayManager implements DisplayManagerInterface {
  constructor(device: Device) {
    autoBind(this);
    this.#device = device;
  }

  #device!: Device;
  get device() {
    return this.#device;
  }

  sendMessages!: SendDisplayMessagesCallback;

  eventDispatcher!: DisplayEventDispatcher;
  get #dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }
  get waitForEvent() {
    return this.eventDispatcher.waitForEvent;
  }

  // IS DISPLAY AVAILABLE
  #isAvailable = false;
  get isAvailable() {
    return this.#isAvailable;
  }

  #assertDisplayIsAvailable() {
    logger.assertWithError(this.#isAvailable, "display is not available");
  }

  #parseIsDisplayAvailable(dataView: DataView<ArrayBuffer>) {
    const newIsDisplayAvailable = dataView.getUint8(0) == 1;
    this.#isAvailable = newIsDisplayAvailable;
    logger.log({ isDisplayAvailable: this.#isAvailable });
    this.#dispatchEvent("isDisplayAvailable", {
      isDisplayAvailable: this.#isAvailable,
    });
  }

  // DISPLAY CONTEXT STATE
  #contextStateHelper = new DisplayContextStateHelper();
  #pendingContextStateHelper = new DisplayContextStateHelper();
  #getContextStateHelper(isSending?: boolean) {
    const pending = this.#shouldWait(isSending);
    return pending ? this.#pendingContextStateHelper : this.#contextStateHelper;
  }
  get contextState() {
    return this.#contextStateHelper.state;
  }
  get pendingContextState() {
    return this.#pendingContextStateHelper.state;
  }
  #getContextState(isSending?: boolean) {
    return this.#getContextStateHelper(isSending).state;
  }
  #resetContextState(
    keepColorIndices?: boolean,
    keepSpriteColorIndices?: boolean,
    isSending?: boolean,
  ) {
    logger.log("resetContextState", {
      keepColorIndices,
      keepSpriteColorIndices,
      isSending,
    });
    const contextStateHelper = this.#getContextStateHelper(isSending);
    const differences = contextStateHelper.reset(
      this.numberOfColors,
      keepColorIndices,
      keepSpriteColorIndices,
    );
    if (!this.#shouldWait(isSending)) {
      this.#onContextStateUpdate(differences);
    }
    return differences;
  }
  #onContextStateUpdate(differences: DisplayContextStateKey[]) {
    if (differences.length == 0) {
      return;
    }
    logger.log("onContextStateUpdate", differences);

    this.#dispatchEvent("displayContextState", {
      displayContextState: this.contextState,
      differences,
    });
  }
  serializeContextState(other?: PartialDisplayContextState) {
    return this.#contextStateHelper.serialize(this, this.numberOfColors, other);
  }
  @ForwardToHelper
  async setContextState(
    newState: PartialDisplayContextState,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const contextState = this.#getContextState(isSending);
    const contextCommands = serializeContextState(
      this,
      newState,
      this.numberOfColors,
      contextState,
    );
    logger.log("setContextState", newState, contextCommands, {
      sendImmediately,
      isSending,
    });
    await callDisplayInternal({ isSending }, this.runContextCommands, contextCommands, sendImmediately);
  }

  // DISPLAY STATUS
  #displayStatus!: DisplayStatus;
  get displayStatus() {
    return this.#displayStatus;
  }
  get isDisplayAwake() {
    return this.#displayStatus == "awake";
  }
  #parseDisplayStatus(dataView: DataView<ArrayBuffer>) {
    const displayStatusIndex = dataView.getUint8(0);
    const newDisplayStatus = DisplayStatuses[displayStatusIndex];
    this.#updateDisplayStatus(newDisplayStatus);
  }
  #updateDisplayStatus(newDisplayStatus: DisplayStatus) {
    logger.assertEnumWithError(DisplayStatuses, newDisplayStatus);
    if (newDisplayStatus == this.#displayStatus) {
      logger.log(`redundant displayStatus ${newDisplayStatus}`);
      return;
    }
    const previousDisplayStatus = this.#displayStatus;
    this.#displayStatus = newDisplayStatus;
    logger.log(`updated displayStatus to "${this.displayStatus}"`);
    this.#dispatchEvent("displayStatus", {
      displayStatus: this.displayStatus,
      previousDisplayStatus,
    });
  }

  // DISPLAY COMMAND
  async #sendDisplayCommand(
    command: DisplayCommand,
    sendImmediately?: boolean,
  ) {
    logger.assertEnumWithError(DisplayCommands, command);
    logger.log(`sending display command "${command}"`);

    const promise = this.waitForEvent("displayStatus");
    logger.log(`setting command "${command}"`);
    const commandEnum = DisplayCommands.indexOf(command);

    this.sendMessages(
      [
        {
          type: "displayCommand",
          data: valueToUInt8ArrayBuffer(commandEnum),
        },
      ],
      sendImmediately,
    );

    await promise;
  }
  #assertIsAwake() {
    logger.assertWithError(
      this.#displayStatus == "awake",
      `display is not awake - currently ${this.#displayStatus}`,
    );
  }
  #assertIsNotAwake() {
    logger.assertWithError(
      this.#displayStatus != "awake",
      `display is awake`,
    );
  }

  async wake() {
    this.#assertIsNotAwake();
    await this.#sendDisplayCommand("wake");
  }
  async sleep() {
    this.#assertIsAwake();
    await this.#sendDisplayCommand("sleep");
  }
  async toggle() {
    switch (this.displayStatus) {
      case "asleep":
        this.wake();
        break;
      case "awake":
        this.sleep();
        break;
    }
  }

  get numberOfColors() {
    return 2 ** Number(this.pixelDepth ?? 0);
  }

  // INFORMATION
  #displayInformation?: DisplayInformation;
  get displayInformation() {
    return this.#displayInformation!;
  }

  get pixelDepth() {
    return this.#displayInformation?.pixelDepth!;
  }
  get width() {
    return this.#displayInformation?.width!;
  }
  get height() {
    return this.#displayInformation?.height!;
  }
  get size() {
    return {
      width: this.width!,
      height: this.height!,
    };
  }
  get type() {
    return this.#displayInformation?.type!;
  }

  #parseDisplayInformation(dataView: DataView<ArrayBuffer>) {
    // @ts-expect-error
    const parsedDisplayInformation: DisplayInformation = {};

    parseTypeLengthValues(dataView, DisplayInformationTypes, (type, value) => {
      switch (type) {
        case "width":
        case "height":
          if (value.byteLength == 2) {
            parsedDisplayInformation[type] = value.getUint16(0, true);
          }
          break;
        case "pixelDepth":
        case "type":
          if (value.byteLength == 1) {
            const values = DisplayInformationValues[type];
            const parsedValue = values[value.getUint8(0)];
            // (a value this SDK doesn't know is left out)
            if (parsedValue != undefined) {
              // @ts-expect-error
              parsedDisplayInformation[type] = parsedValue;
            }
          }
          break;
        case "brightnessRange":
          if (value.byteLength == 2) {
            parsedDisplayInformation.brightnessRange = {
              min: value.getUint8(0),
              max: value.getUint8(1),
            };
          }
          break;
        case "isSeeThrough":
        case "isRound":
          if (value.byteLength == 1) {
            parsedDisplayInformation[type] = value.getUint8(0) != 0;
          }
          break;
        case "fixedColors":
          if (value.byteLength >= 3 && value.byteLength % 3 == 0) {
            const fixedColors: string[] = [];
            for (let offset = 0; offset < value.byteLength; offset += 3) {
              fixedColors.push(
                rgbToHex({ r: value.getUint8(offset), g: value.getUint8(offset + 1), b: value.getUint8(offset + 2) }),
              );
            }
            parsedDisplayInformation.fixedColors = fixedColors;
          }
          break;
        case "trackpadIndex":
          if (value.byteLength == 1) {
            parsedDisplayInformation.trackpadIndex = value.getUint8(0);
          }
          break;
        case "refreshModes":
          {
            // (modes this SDK doesn't know are left out)
            const refreshModes = Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength))
              .map((index) => DisplayRefreshModes[index])
              .filter((mode) => mode != undefined);
            if (refreshModes.length > 0) {
              parsedDisplayInformation.refreshModes = refreshModes;
            }
          }
          break;
      }
    });
    parsedDisplayInformation.isSeeThrough ??= false;
    parsedDisplayInformation.isRound ??= false;

    logger.log({ parsedDisplayInformation });
    const missingDisplayInformationType = (["type", "width", "height", "pixelDepth"] as const).find(
      (type) => !(type in parsedDisplayInformation),
    );
    logger.assertWithError(
      !missingDisplayInformationType,
      `missingDisplayInformationType ${missingDisplayInformationType}`,
    );
    this.#displayInformation = parsedDisplayInformation;
    this.#colors = getDefaultColors(this.numberOfColors, this.fixedColors);
    this.contextState.bitmapColorIndices = getDefaultColorIndices(this.numberOfColors);
    this.contextState.spriteColorIndices = getDefaultColorIndices(this.numberOfColors);
    this.#pendingContextStateHelper.update(this.contextState);

    this.#dispatchEvent("displayInformation", {
      displayInformation: this.#displayInformation,
    });
  }

  // DISPLAY CONFIGURATION
  #displayConfiguration: DisplayConfiguration = {};
  /** the display's settings (brightness, on displays whose brightness can be set) */
  get displayConfiguration() {
    return this.#displayConfiguration;
  }
  get brightness() {
    return this.#displayConfiguration.brightness!;
  }

  #parseDisplayConfiguration(dataView: DataView<ArrayBuffer>) {
    const parsedDisplayConfiguration: DisplayConfiguration = {};
    parseTypeLengthValues(dataView, DisplayConfigurationTypes, (type, value) => {
      switch (type) {
        case "brightness":
          if (value.byteLength == 1) {
            parsedDisplayConfiguration.brightness = value.getUint8(0);
          }
          break;
        case "refreshMode":
          if (value.byteLength == 1 && DisplayRefreshModes[value.getUint8(0)] != undefined) {
            parsedDisplayConfiguration.refreshMode = DisplayRefreshModes[value.getUint8(0)];
          }
          break;
      }
    });
    // (merged: a reply to a "set" only has what was set)
    Object.assign(this.#displayConfiguration, parsedDisplayConfiguration);
    logger.log({ displayConfiguration: this.#displayConfiguration });
    this.#dispatchEvent("displayConfiguration", {
      displayConfiguration: this.#displayConfiguration,
    });
  }
  /**
   * Changes some of the display's settings, and resolves with its configuration once the device has applied them.
   * brightness is rounded and kept within displayInformation.brightnessRange, and refreshMode must be one of
   * displayInformation.refreshModes; throws for a setting the display doesn't have (e.g. brightness on e-paper)
   */
  async setDisplayConfiguration(
    newDisplayConfiguration: DisplayConfiguration,
    sendImmediately?: boolean,
  ) {
    this.#assertDisplayIsAvailable();
    const bytes: number[] = [];
    (
      Object.keys(newDisplayConfiguration) as DisplayConfigurationType[]
    ).forEach((type) => {
      logger.assertEnumWithError(DisplayConfigurationTypes, type);
      logger.assertWithError(
        type in this.#displayConfiguration,
        `this display has no "${type}" setting`,
      );
      switch (type) {
        case "brightness": {
          const value = newDisplayConfiguration.brightness;
          logger.assertWithError(
            typeof value == "number" && Number.isFinite(value),
            `display brightness must be a number (got ${value})`,
          );
          const range = this.#displayInformation?.brightnessRange ?? {
            min: 0,
            max: 255,
          };
          const brightness = Math.min(
            Math.max(Math.round(value!), range.min),
            range.max,
          );
          if (brightness != this.#displayConfiguration.brightness) {
            bytes.push(DisplayConfigurationTypes.indexOf(type), 1, brightness);
          }
          break;
        }
        case "refreshMode": {
          const value = newDisplayConfiguration.refreshMode!;
          const refreshModes = this.#displayInformation?.refreshModes ?? [];
          logger.assertWithError(
            refreshModes.includes(value),
            `this display's refresh modes are ${refreshModes.join(", ")} (got ${value})`,
          );
          if (value != this.#displayConfiguration.refreshMode) {
            bytes.push(DisplayConfigurationTypes.indexOf(type), 1, DisplayRefreshModes.indexOf(value));
          }
          break;
        }
      }
    });
    if (bytes.length == 0) {
      logger.log("redundant display configuration");
      return this.#displayConfiguration;
    }
    const promise = this.waitForEvent("displayConfiguration");
    this.sendMessages(
      [
        {
          type: "setDisplayConfiguration",
          data: Uint8Array.from(bytes).buffer,
        },
      ],
      sendImmediately,
    );
    await promise;
    return this.#displayConfiguration;
  }
  /** whether its brightness can be set (it's in displayConfiguration) - e-paper displays have none */
  get hasBrightness() {
    return "brightness" in this.#displayConfiguration;
  }
  /** sets displayConfiguration.brightness (on a display without brightness, e.g. e-paper, this does nothing) */
  @ForwardToHelper
  async setBrightness(
    newDisplayBrightness: number,
    sendImmediately?: boolean,
  ) {
    const { displayCanvas } = takeDisplayInternalCall();
    if (!this.hasBrightness) {
      logger.log("this display has no brightness");
      return;
    }
    await this.setDisplayConfiguration(
      { brightness: newDisplayBrightness },
      sendImmediately,
    );
  }

  /** the refresh mode, on displays that have a choice (eg e-ink): see displayInformation.refreshModes */
  get refreshMode() {
    return this.#displayConfiguration.refreshMode;
  }
  /** sets displayConfiguration.refreshMode (on a display without a choice of refresh mode, this does nothing) */
  async setRefreshMode(newRefreshMode: DisplayRefreshMode, sendImmediately?: boolean) {
    if (!("refreshMode" in this.#displayConfiguration)) {
      logger.log("this display has no refresh modes");
      return;
    }
    await this.setDisplayConfiguration({ refreshMode: newRefreshMode }, sendImmediately);
  }

  // DISPLAY CONTEXT
  getMaxCommandDataLength(single?: boolean) {
    if (this.isClientConnectionType && !single) {
      logger.assertTypeWithError(this.clientMtu, "number");
      return this.clientMtu! - 5; // FIX - "single" implies main header?
    }
    // (the ATT header, the message's, and the command's type)
    return this.mtu - 8;
  }
  /**
   * throws if a context command this long (in bytes, its type included) can't be sent in one message. Commands that
   * can be split (drawSegments, drawSprites) are split before this; the others (eg a polygon with too many points) can't
   */
  assertFitsInOneMessage(byteLength: number, commandType: DisplayContextCommandType) {
    const maxLength = this.getMaxCommandDataLength(true);
    logger.assertWithError(
      byteLength <= maxLength,
      `${commandType} is too large to send (${byteLength} bytes, max ${maxLength}): use fewer points, or draw it from a sprite sheet`,
    );
  }
  /** whether a context command (its type included) fits in one message */
  #fitsInOneMessage(command: DisplayContextCommand) {
    const dataView = serializeDisplayContextCommandData(this, command);
    return !dataView || dataView.byteLength + 1 <= this.getMaxCommandDataLength(true);
  }
  /**
   * Sends a line that's too long for one message in pieces, drawn as one line like the preview draws it (see
   * DisplaySplitting): each piece gets the radius the whole line has there, in a blank sprite over the line's box so
   * the pieces don't erase each other, and the settings are put back after. (displayCanvas isn't involved: the
   * preview already drew the whole line)
   * @param points the whole line's points (for its box)
   * @param maxPointRadius the line's largest point radius, if its points have radii (then the pieces carry them)
   */
  async #sendSplitLine(
    pieces: DisplayLinePiece[],
    points: Vector2[],
    sendImmediately?: boolean,
    isSending?: boolean,
    maxPointRadius?: number,
  ) {
    const contextState = this.#getContextState(isSending);
    const hasPointRadii = maxPointRadius !== undefined;
    let commands: DisplayContextCommand[];
    const box = getLineBox(points, contextState, maxPointRadius);
    if (this.#isDrawingBlankSprite) {
      // (already in a sprite, which is written once: the pieces don't erase each other)
      commands = getSplitLineCommands(pieces, contextState, contextState, true, hasPointRadii);
    } else if (
      doesLineBoxFit(box, contextState, this.width, this.height)
    ) {
      commands = getLineSpriteCommands(
        this,
        pieces,
        box,
        contextState,
        this.numberOfColors,
        hasPointRadii,
      );
    } else {
      logger.warn(
        `a line this big (${box.width}x${box.height}) is drawn in pieces, which can erase a little of each other where they meet: draw it as shorter lines to avoid it`,
      );
      commands = getSplitLineCommands(pieces, contextState, contextState, true, hasPointRadii);
    }
    logger.log("sending a line in pieces", { pieces, commands });
    // all queued before awaiting any, so calls made right after this one (without await, eg in a draw callback) are
    // queued after them
    await Promise.all(
      commands.map((command, index) =>
        this.#sendContextCommand(
          command,
          index == commands.length - 1 ? sendImmediately : false,
          isSending,
        ),
      ),
    );
  }
  #contextCommandBuffers: ArrayBuffer[] = [];
  #contextCommandBufferCommands: DisplayContextCommand[] = [];
  #contextCommands: DisplayContextCommand[] = [];
  async #sendContextCommand(
    contextCommand: DisplayContextCommand,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    // logger.log("sendContextCommand", contextCommand, {
    //   sendImmediately,
    //   isSending,
    // });

    let promise: Promise<void> | undefined;

    if (!isSending) {
      const serializedContextCommand = serializeDisplayContextCommand(
        this,
        contextCommand,
      );
      if (!serializedContextCommand) {
        return;
      }

      // (thrown, not logged: a command that doesn't fit would otherwise be drawn in the preview but never sent)
      this.assertFitsInOneMessage(
        serializedContextCommand.byteLength,
        contextCommand.type,
      );

      const newLength = this.#contextCommandBuffers.reduce(
        (sum, buffer) => sum + buffer.byteLength,
        serializedContextCommand.byteLength,
      );
      if (
        newLength > this.getMaxCommandDataLength() &&
        !this.#isSendingContextCommands
      ) {
        logger.log("displayContextCommandBuffers too full - sending now");
        promise = this.#sendContextCommands(isSending, true);
      }
      this.#contextCommandBuffers.push(serializedContextCommand);
      this.#contextCommandBufferCommands.push(contextCommand);
    }

    if (!this.#shouldWait(isSending)) {
      this.#contextCommands.push(contextCommand);
    }

    if (promise) {
      await promise;
    }
    if (sendImmediately) {
      await this.#sendContextCommands(isSending);
    }
  }
  /**
   * Fewer bytes to send: the queued commands, trimmed and merged (trimContextCommands: eg the rotation set twice before
   * anything is drawn, or setSpriteScaleX(2) + setSpriteScaleY(2) -> setSpriteScale(2)), keeping the state they end
   * with for what's sent after. Only while the commands reported as sent are the queued ones (as they are unless
   * relaying through a server), so the report stays true. Commands that are the same object keep their bytes
   */
  /**
   * Trim and merge queued commands before sending them (default true): what's drawn is the same, with fewer bytes to
   * send. Turn it off to send every command exactly as it was called (eg to compare them with what's sent)
   */
  trimsContextCommands = true;
  #didWarnTrimFailed = false;
  #trimQueuedContextCommands() {
    const queued = this.#contextCommandBufferCommands;
    if (!this.trimsContextCommands || queued.length < 2) {
      return;
    }
    const isInSync =
      this.#contextCommands.length == queued.length &&
      queued.every((command, index) => this.#contextCommands[index] === command);
    if (!isInSync) {
      return;
    }
    // (if trimming fails, the commands go as they are: trimming only ever saves bytes, so it never stops a send)
    let trimmed: DisplayContextCommand[];
    let buffers: ArrayBuffer[];
    try {
      trimmed = trimContextCommands(queued, { keepFinalState: true });
      if (trimmed.length == queued.length && trimmed.every((command, index) => command === queued[index])) {
        return;
      }
      buffers = trimmed.map((command) => {
        const index = queued.indexOf(command);
        return index >= 0 ? this.#contextCommandBuffers[index] : serializeDisplayContextCommand(this, command)!;
      });
      if (buffers.some((buffer) => !buffer)) {
        throw new Error("a merged command didn't serialize");
      }
    } catch (error) {
      if (!this.#didWarnTrimFailed) {
        this.#didWarnTrimFailed = true;
        console.warn("couldn't trim the display commands, so they're sent as they are:", error);
      }
      return;
    }
    logger.log(`trimmed queued commands: ${queued.length} -> ${trimmed.length}`, queued, trimmed);
    this.#contextCommandBuffers = buffers;
    this.#contextCommandBufferCommands = trimmed.slice();
    this.#contextCommands = trimmed.slice();
  }
  /**
   * Which queued commands go in the next message. All of them if they fit. Otherwise as many as fit, keeping the
   * palette commands (setColor) for the last message: the device changes colors with the
   * show in the same message (or at the end of a message without one), so a frame's colors change with the frame even
   * when it's sent in several messages. Drawing uses color indices, so sending them later draws the same. Not done when
   * the queue isn't what's reported as sent (relaying through a server: see #canReorderQueuedCommands), or when the
   * palette commands take more than half a message (only with trimming off: they'd then just go in order).
   * isPartial: sent because the next command doesn't fit, so more of the frame follows (the colors wait for the rest)
   */
  #chooseQueuedCommandsToSend(isPartial = false): number[] {
    const buffers = this.#contextCommandBuffers;
    const commands = this.#contextCommandBufferCommands;
    const maxLength = this.getMaxCommandDataLength();
    const lengths = buffers.map((buffer) => buffer.byteLength);
    const all = lengths.map((_, index) => index);
    if (!isPartial && lengths.reduce((sum, length) => sum + length, 0) <= maxLength) {
      return all;
    }
    const prefix = () => {
      const indices: number[] = [];
      let total = 0;
      for (const index of all) {
        if (total + lengths[index] > maxLength) break;
        total += lengths[index];
        indices.push(index);
      }
      return indices;
    };
    const isPaletteCommand = (index: number) => DisplayPaletteCommandTypes.includes(commands[index].type as DisplayPaletteCommandType);
    const paletteLength = all.filter(isPaletteCommand).reduce((sum, index) => sum + lengths[index], 0);
    if (!this.#canReorderQueuedCommands() || paletteLength == 0 || paletteLength > maxLength / 2) {
      return prefix();
    }
    // the other commands in order, as many as fit. When this is the end of what's queued, always leaving the last (eg
    // the show) to go with the colors
    const others = all.filter((index) => !isPaletteCommand(index));
    const indices: number[] = [];
    let total = 0;
    for (const index of isPartial ? others : others.slice(0, -1)) {
      if (total + lengths[index] > maxLength) break;
      total += lengths[index];
      indices.push(index);
    }
    return indices.length > 0 ? indices : prefix();
  }
  /**
   * Whether the queued commands can be sent in another order (the palette commands held for the last message). When
   * the queue is what's reported as sent (the commands are reported in the order they go). Or as a client (eg an
   * iframe): nothing is reported here (the server reports what it sends the device), and the server sends the device
   * what it gets in the order it gets it, so the colors have to be held here too, or a frame sent to the server in
   * several messages would change the colors before it's shown
   */
  #canReorderQueuedCommands() {
    const commands = this.#contextCommandBufferCommands;
    const isInSync =
      this.#contextCommands.length == commands.length &&
      commands.every((command, index) => this.#contextCommands[index] === command);
    return isInSync || (this.isClientConnectionType && this.#contextCommands.length == 0);
  }
  #isSendingContextCommands = false;
  #sendContextCommandsWhenDone = false;
  async #sendContextCommands(isSending?: boolean, isPartial?: boolean) {
    logger.log("sendContextCommands", { isSending });

    let numberOfCommands = 0;
    let reorderedCommands: DisplayContextCommand[] | undefined;
    if (!isSending) {
      if (this.#isSendingContextCommands) {
        logger.log("already sending contextCommands");
        this.#sendContextCommandsWhenDone = true;
        return;
      }

      if (this.#contextCommandBuffers.length == 0) {
        logger.log("no contextCommandBuffers to send");
        return;
      }
      this.#isSendingContextCommands = true;
      this.#trimQueuedContextCommands();

      const indices = this.#chooseQueuedCommandsToSend(isPartial);
      numberOfCommands = indices.length;
      const isPrefix = indices.every((queueIndex, index) => queueIndex == index);
      const isSent = new Set(indices);
      const contextCommandBuffers = indices.map((index) => this.#contextCommandBuffers[index]);
      const contextCommandBufferCommands = indices.map((index) => this.#contextCommandBufferCommands[index]);
      this.#contextCommandBuffers = this.#contextCommandBuffers.filter((_, index) => !isSent.has(index));
      this.#contextCommandBufferCommands = this.#contextCommandBufferCommands.filter((_, index) => !isSent.has(index));
      if (!isPrefix && !this.isClientConnectionType) {
        // (only chosen when the queue is what's reported as sent: report these, as sent. As a client nothing's reported
        // here)
        this.#contextCommands = this.#contextCommands.filter((_, index) => !isSent.has(index));
        reorderedCommands = contextCommandBufferCommands;
      }
      const didntSendAllContextCommandBuffers = this.#contextCommandBuffers.length > 0;
      this.#sendContextCommandsWhenDone =
        this.#sendContextCommandsWhenDone || didntSendAllContextCommandBuffers;

      logger.log({ numberOfCommands, didntSendAllContextCommandBuffers });

      if (contextCommandBuffers.length > 0) {
        const data = concatenateArrayBuffers(contextCommandBuffers);
        logger.log(
          "sending displayContextCommands buffers",
          contextCommandBuffers.slice(),
          data,
          contextCommandBufferCommands,
        );
        await this.sendMessages(
          [{ type: "displayContextCommands", data }],
          true,
        );
      }

      this.#isSendingContextCommands = false;
    } else {
      numberOfCommands = this.#contextCommands.length;
    }

    if (reorderedCommands) {
      logger.log("dispatching contextCommands", reorderedCommands);
      this.#dispatchEvent("displayContextCommands", {
        displayContextCommands: reorderedCommands,
      });
    } else if (!this.#shouldWait(isSending)) {
      if (this.#contextCommands.length > 0) {
        const displayContextCommands = this.#contextCommands.splice(
          0,
          numberOfCommands,
        );
        logger.log("dispatching contextCommands", displayContextCommands);
        this.#dispatchEvent("displayContextCommands", {
          displayContextCommands,
        });
      }
    }

    if (this.isClientConnectionType && isSending) {
      this.#pendingContextStateHelper.update(this.contextState);
      this.#pendingContextStack = structuredClone(this.#contextStack);
      logger.log("updated pendingContextStateHelper and pendingContextStack");
    }

    if (!isSending) {
      if (this.#sendContextCommandsWhenDone) {
        this.#sendContextCommandsWhenDone = false;
        logger.log(
          `${this.#contextCommandBuffers.length} followup contextCommands`,
          this.#contextCommandBufferCommands,
        );
        await this.#sendContextCommands(isSending);
      }
    }
  }
  async flushContextCommands() {
    const { isSending } = takeDisplayInternalCall();
    logger.log("flushContextCommands", { isSending });
    await this.#sendContextCommands(isSending);
  }
  async #show(sendImmediately?: boolean, isSending?: boolean) {
    await this.#sendContextCommand(
      { type: "show" },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async show(
    sendImmediately = true,
    waitUntilReady = false,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.log("showDisplay", { sendImmediately, waitUntilReady, isSending });

    let promise: Promise<unknown> | undefined;
    if (waitUntilReady) {
      promise = this.waitForEvent("displayReady");
    }

    if (this.#shouldWait(isSending)) {
      await this.#show(sendImmediately, isSending);
      if (waitUntilReady) {
        await promise;
      }
      return;
    }

    this.#isReady = false;
    this.#lastShowRequestTime = Date.now();
    await this.#show(sendImmediately, isSending);

    if (isSending) {
      // await this.#onDisplayReady();
      this.#isReady = true;
    } else if (waitUntilReady) {
      await promise;
    }
  }
  async #clear(sendImmediately?: boolean, isSending?: boolean) {
    await this.#sendContextCommand(
      { type: "clear" },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async clear(
    sendImmediately = true,
    waitUntilReady = false,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.log("clearDisplay", {
      sendImmediately,
      waitUntilReady,
      isSending,
    });

    let promise: Promise<unknown> | undefined;
    if (waitUntilReady) {
      promise = this.waitForEvent("displayReady");
    }

    if (this.#shouldWait(isSending)) {
      await this.#clear(sendImmediately, isSending);
      if (waitUntilReady) {
        await promise;
      }
      return;
    }

    this.#isReady = false;
    this.#lastShowRequestTime = Date.now();
    await this.#clear(sendImmediately, isSending);

    if (isSending) {
      // await this.#onDisplayReady();
      this.#isReady = true;
    } else if (waitUntilReady) {
      await promise;
    }
  }

  assertValidColorIndex(colorIndex: number) {
    logger.assertRangeWithError(
      "colorIndex",
      colorIndex,
      0,
      this.numberOfColors - 1,
    );
  }
  #colors: string[] = [];
  get colors() {
    return this.#colors;
  }
  /** the only colors the display can show (eg e-ink), if it has fixed colors: see DisplayInformation.fixedColors */
  get fixedColors() {
    return this.#displayInformation?.fixedColors;
  }
  async #setColor(
    colorIndex: number,
    color: DisplayColorRGBOrString,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setColor", color, colorIndex },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setColor(
    colorIndex: number,
    color: DisplayColorRGBOrString,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.log("setColor", { color, colorIndex, sendImmediately, isSending });
    if (typeof color == "string") {
      color = stringToRGB(color);
    }
    // (on a display with fixed colors, the nearest of them: what it shows, and what it's sent)
    const colorHex = getDisplayColorHex(color, this.fixedColors);
    color = hexToRGB(colorHex);

    if (this.#shouldWait(isSending)) {
      await this.#setColor(colorIndex, color, sendImmediately, isSending);
      return;
    }

    if (this.colors[colorIndex] == colorHex) {
      logger.log(`redundant color #${colorIndex} ${colorHex}`);
      return;
    }

    await this.#setColor(colorIndex, color, sendImmediately, isSending);

    this.colors[colorIndex] = colorHex;
    this.#dispatchEvent("displayColor", {
      colorIndex,
      color,
      colorHex,
    });
  }
  serializeColors(other?: string[]): DisplayContextCommand[] {
    return serializeColors(this, other);
  }
  #contextStack: DisplayContextState[] = [];
  #pendingContextStack: DisplayContextState[] = [];
  #getContextStack(isSending?: boolean) {
    const pending = this.#shouldWait(isSending);
    return pending ? this.#pendingContextStack : this.#contextStack;
  }
  async #saveContext(sendImmediately?: boolean, isSending?: boolean) {
    logger.log("#saveContext", { sendImmediately, isSending });
    const contextStateHelper = this.#getContextStateHelper(isSending);
    const contextStack = this.#getContextStack(isSending);
    const savedContext = structuredClone(contextStateHelper.state);
    contextStack.push(savedContext);
    logger.log("#savedContext", savedContext, {
      "contextStack.length": contextStack.length,
    });
    // nothing to send - we don't clear the context on save
  }
  @ForwardToHelper
  async saveContext(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.log("saveContext", { sendImmediately, isSending });
    await this.#saveContext(sendImmediately, isSending);

    // (nothing is sent: the state is kept here, and restoreContext sets what changed since)
  }
  async #restoreContext(sendImmediately?: boolean, isSending?: boolean) {
    logger.log("#restoreContext", { sendImmediately, isSending });

    const contextStateHelper = this.#getContextStateHelper(isSending);
    const contextStack = this.#getContextStack(isSending);

    const restoredContext = contextStack.pop();
    if (!restoredContext) {
      logger.warn("#contextStack empty");
      return [];
    }

    logger.log("#restoredContext", restoredContext, {
      "contextStack.length": contextStack.length,
    });

    if (this.#shouldWait(isSending)) {
      await callDisplayInternal({ isSending }, this.setContextState, restoredContext, sendImmediately);
    } else {
      const differences = contextStateHelper.update(restoredContext);
      logger.log(
        "restoreContext differences",
        differences,
        structuredClone(contextStateHelper.state),
      );
      if (!this.#shouldWait(isSending)) {
        this.#onContextStateUpdate(differences);
      }
      return differences;
    }
  }
  @ForwardToHelper
  async restoreContext(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.log("restoreContext", { sendImmediately, isSending });
    // (sends what changed since the saved state: there's no restore command)
    await this.#restoreContext(sendImmediately, isSending);
  }
  #clearContext(isSending?: boolean) {
    logger.log("#clearContext", { isSending });
    const differences = this.#resetContextState(
      true,
      this.#isDrawingBlankSprite,
      isSending,
    );
    return differences;
  }
  @ForwardToHelper
  async clearContext(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.log("clearContext", { sendImmediately, isSending });
    this.#clearContext(isSending);

    await this.#sendContextCommand(
      { type: "clearContext" },
      sendImmediately,
      isSending,
    );
  }

  async #selectFillColor(
    fillColorIndex: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "selectFillColor", fillColorIndex },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async selectFillColor(
    fillColorIndex: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    this.assertValidColorIndex(fillColorIndex);
    const partialState: PartialDisplayContextState = { fillColorIndex };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#selectFillColor(fillColorIndex, sendImmediately, isSending);
      return;
    }
    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      logger.log("redundant fillColor");
      return;
    }
    await this.#selectFillColor(fillColorIndex, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async #selectBackgroundColor(
    backgroundColorIndex: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "selectBackgroundColor", backgroundColorIndex },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async selectBackgroundColor(
    backgroundColorIndex: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    this.assertValidColorIndex(backgroundColorIndex);
    const partialState: PartialDisplayContextState = {
      backgroundColorIndex,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#selectBackgroundColor(
        backgroundColorIndex,
        sendImmediately,
        isSending,
      );
      return;
    }
    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }
    await this.#selectBackgroundColor(
      backgroundColorIndex,
      sendImmediately,
      isSending,
    );
    this.#onContextStateUpdate(differences);
  }
  async #selectLineColor(
    lineColorIndex: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "selectLineColor", lineColorIndex },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async selectLineColor(
    lineColorIndex: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    this.assertValidColorIndex(lineColorIndex);
    const partialState: PartialDisplayContextState = {
      lineColorIndex,
    };
    logger.log("selectLineColor", {
      lineColorIndex,
      sendImmediately,
      isSending,
    });
    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#selectLineColor(lineColorIndex, sendImmediately, isSending);
      return;
    }
    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }
    await this.#selectLineColor(lineColorIndex, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async #setIgnoreFill(
    ignoreFill: boolean,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setIgnoreFill", ignoreFill },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setIgnoreFill(
    ignoreFill: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = { ignoreFill };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setIgnoreFill(ignoreFill, sendImmediately, isSending);
      return;
    }
    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }
    await this.#setIgnoreFill(ignoreFill, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async #setIgnoreLine(
    ignoreLine: boolean,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setIgnoreLine", ignoreLine },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setIgnoreLine(
    ignoreLine: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = { ignoreLine };
    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      this.#setIgnoreLine(ignoreLine, sendImmediately, isSending);
      return;
    }
    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }
    this.#setIgnoreLine(ignoreLine, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async #setFillBackground(
    fillBackground: boolean,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setFillBackground", fillBackground },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setFillBackground(
    fillBackground: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = { fillBackground };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setFillBackground(fillBackground, sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setFillBackground(fillBackground, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async #setFillRule(
    fillRule: DisplayFillRule,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setFillRule", fillRule },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setFillRule(
    fillRule: DisplayFillRule,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidFillRule(fillRule);
    const partialState: PartialDisplayContextState = { fillRule };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setFillRule(fillRule, sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setFillRule(fillRule, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  assertValidLineWidth(lineWidth: number) {
    logger.assertRangeWithError(
      "lineWidth",
      lineWidth,
      0,
      Math.max(this.width, this.height),
    );
  }
  async #setLineWidth(
    lineWidth: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setLineWidth", lineWidth },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setLineWidth(
    lineWidth: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    this.assertValidLineWidth(lineWidth);
    const partialState: PartialDisplayContextState = { lineWidth };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setLineWidth(lineWidth, sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setLineWidth(lineWidth, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }

  async #setAlignment(
    alignmentDirection: DisplayAlignmentDirection,
    alignment: DisplayAlignment,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    const alignmentCommand =
      DisplayAlignmentDirectionToCommandType[alignmentDirection];
    const alignmentKey =
      DisplayAlignmentDirectionToStateKey[alignmentDirection];

    await this.#sendContextCommand(
      // @ts-expect-error
      { type: alignmentCommand, [alignmentKey]: alignment },
      sendImmediately,
      isSending,
    );
  }

  @ForwardToHelper
  async setAlignment(
    alignmentDirection: DisplayAlignmentDirection,
    alignment: DisplayAlignment,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidAlignmentDirection(alignmentDirection);

    const alignmentKey =
      DisplayAlignmentDirectionToStateKey[alignmentDirection];
    const partialState: PartialDisplayContextState = {
      [alignmentKey]: alignment,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setAlignment(
        alignmentDirection,
        alignment,
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    logger.log({ alignmentKey, alignment, differences });

    if (differences.length == 0) {
      return;
    }

    await this.#setAlignment(
      alignmentDirection,
      alignment,
      sendImmediately,
      isSending,
    );
    this.#onContextStateUpdate(differences);
  }

  async setHorizontalAlignment(
    horizontalAlignment: DisplayAlignment,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setAlignment,
      "horizontal",
      horizontalAlignment,
      sendImmediately,
    );
  }
  async setVerticalAlignment(
    verticalAlignment: DisplayAlignment,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setAlignment,
      "vertical",
      verticalAlignment,
      sendImmediately,
    );
  }
  async #resetAlignment(sendImmediately?: boolean, isSending?: boolean) {
    await this.#sendContextCommand(
      { type: "resetAlignment" },
      sendImmediately,
      isSending,
    );
  }

  @ForwardToHelper
  async resetAlignment(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = {
      verticalAlignment: DefaultDisplayContextState.verticalAlignment,
      horizontalAlignment: DefaultDisplayContextState.horizontalAlignment,
    };
    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#resetAlignment(sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#resetAlignment(sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }

  async #setRotation(
    rotation: number,
    isRadians?: boolean,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setRotation", rotation, isRadians },
      sendImmediately,
      isSending,
    );
  }

  @ForwardToHelper
  async setRotation(
    rotation: number,
    isRadians?: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    rotation = isRadians ? rotation : degToRad(rotation);
    rotation = normalizeRadians(rotation);
    isRadians = true;

    const partialState: PartialDisplayContextState = { rotation };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setRotation(rotation, isRadians, sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setRotation(rotation, isRadians, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async #clearRotation(sendImmediately?: boolean, isSending?: boolean) {
    await this.#sendContextCommand(
      { type: "clearRotation" },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async clearRotation(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = { rotation: 0 };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#clearRotation(sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#clearRotation(sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async #setSegmentStartCap(
    segmentStartCap: DisplaySegmentCap,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setSegmentStartCap", segmentStartCap },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setSegmentStartCap(
    segmentStartCap: DisplaySegmentCap,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidSegmentCap(segmentStartCap);
    const partialState: PartialDisplayContextState = { segmentStartCap };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setSegmentStartCap(
        segmentStartCap,
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setSegmentStartCap(segmentStartCap, sendImmediately, isSending);

    this.#onContextStateUpdate(differences);
  }

  async #setSegmentEndCap(
    segmentEndCap: DisplaySegmentCap,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setSegmentEndCap", segmentEndCap },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setSegmentEndCap(
    segmentEndCap: DisplaySegmentCap,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidSegmentCap(segmentEndCap);
    const partialState: PartialDisplayContextState = { segmentEndCap };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setSegmentEndCap(segmentEndCap, sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setSegmentEndCap(segmentEndCap, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async #setSegmentCap(
    segmentCap: DisplaySegmentCap,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setSegmentCap", segmentCap },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setSegmentCap(
    segmentCap: DisplaySegmentCap,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidSegmentCap(segmentCap);

    const partialState: PartialDisplayContextState = {
      segmentStartCap: segmentCap,
      segmentEndCap: segmentCap,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setSegmentCap(segmentCap, sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setSegmentCap(segmentCap, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async #setSegmentStartRadius(
    segmentStartRadius: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setSegmentStartRadius", segmentStartRadius },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setSegmentStartRadius(
    segmentStartRadius: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = { segmentStartRadius };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setSegmentStartRadius(
        segmentStartRadius,
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);

    if (differences.length == 0) {
      return;
    }

    await this.#setSegmentStartRadius(
      segmentStartRadius,
      sendImmediately,
      isSending,
    );

    this.#onContextStateUpdate(differences);
  }
  async #setSegmentEndRadius(
    segmentEndRadius: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setSegmentEndRadius", segmentEndRadius },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setSegmentEndRadius(
    segmentEndRadius: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = { segmentEndRadius };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setSegmentEndRadius(
        segmentEndRadius,
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setSegmentEndRadius(
      segmentEndRadius,
      sendImmediately,
      isSending,
    );

    this.#onContextStateUpdate(differences);
  }
  async #setSegmentRadius(
    segmentRadius: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setSegmentRadius", segmentRadius },
      sendImmediately,
      isSending,
    );
  }

  @ForwardToHelper
  async setSegmentRadius(
    segmentRadius: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = {
      segmentStartRadius: segmentRadius,
      segmentEndRadius: segmentRadius,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setSegmentRadius(segmentRadius, sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setSegmentRadius(segmentRadius, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }

  async #setCrop(
    cropDirection: DisplayCropDirection,
    crop: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    const cropCommand = DisplayCropDirectionToCommandType[cropDirection];
    const cropKey = DisplayCropDirectionToStateKey[cropDirection];

    await this.#sendContextCommand(
      // @ts-expect-error
      { type: cropCommand, [cropKey]: crop },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setCrop(
    cropDirection: DisplayCropDirection,
    crop: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.assertEnumWithError(DisplayCropDirections, cropDirection);
    crop = Math.max(0, crop);

    const cropKey = DisplayCropDirectionToStateKey[cropDirection];
    const partialState: PartialDisplayContextState = {
      [cropKey]: crop,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setCrop(cropDirection, crop, sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setCrop(cropDirection, crop, sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async setCropTop(
    cropTop: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this.setCrop, "top", cropTop, sendImmediately);
  }
  async setCropRight(
    cropRight: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this.setCrop, "right", cropRight, sendImmediately);
  }
  async setCropBottom(
    cropBottom: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this.setCrop, "bottom", cropBottom, sendImmediately);
  }
  async setCropLeft(
    cropLeft: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this.setCrop, "left", cropLeft, sendImmediately);
  }

  async #clearCrop(sendImmediately?: boolean, isSending?: boolean) {
    await this.#sendContextCommand(
      { type: "clearCrop" },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async clearCrop(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = {
      cropTop: 0,
      cropRight: 0,
      cropBottom: 0,
      cropLeft: 0,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#clearCrop(sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#clearCrop(sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }

  async #setRotationCrop(
    cropDirection: DisplayCropDirection,
    crop: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    const cropCommand =
      DisplayRotationCropDirectionToCommandType[cropDirection];
    const cropKey = DisplayRotationCropDirectionToStateKey[cropDirection];

    await this.#sendContextCommand(
      // @ts-expect-error
      { type: cropCommand, [cropKey]: crop },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setRotationCrop(
    cropDirection: DisplayCropDirection,
    crop: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.assertEnumWithError(DisplayCropDirections, cropDirection);

    const cropKey = DisplayRotationCropDirectionToStateKey[cropDirection];
    const partialState: PartialDisplayContextState = {
      [cropKey]: crop,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setRotationCrop(
        cropDirection,
        crop,
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#setRotationCrop(
      cropDirection,
      crop,
      sendImmediately,
      isSending,
    );
    this.#onContextStateUpdate(differences);
  }
  async setRotationCropTop(
    rotationCropTop: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setRotationCrop,
      "top",
      rotationCropTop,
      sendImmediately,
    );
  }
  async setRotationCropRight(
    rotationCropRight: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setRotationCrop,
      "right",
      rotationCropRight,
      sendImmediately,
    );
  }
  async setRotationCropBottom(
    rotationCropBottom: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setRotationCrop,
      "bottom",
      rotationCropBottom,
      sendImmediately,
    );
  }
  async setRotationCropLeft(
    rotationCropLeft: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setRotationCrop,
      "left",
      rotationCropLeft,
      sendImmediately,
    );
  }
  async #clearRotationCrop(sendImmediately?: boolean, isSending?: boolean) {
    await this.#sendContextCommand(
      { type: "clearRotationCrop" },
      sendImmediately,
      isSending,
    );
  }

  @ForwardToHelper
  async clearRotationCrop(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = {
      rotationCropTop: 0,
      rotationCropRight: 0,
      rotationCropBottom: 0,
      rotationCropLeft: 0,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#clearRotationCrop(sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#clearRotationCrop(sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }
  async #selectBitmapColor(
    bitmapColorIndex: number,
    colorIndex: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "selectBitmapColor", bitmapColorIndex, colorIndex },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async selectBitmapColor(
    bitmapColorIndex: number,
    colorIndex: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    this.assertValidColorIndex(bitmapColorIndex);
    this.assertValidColorIndex(colorIndex);

    const contextState = this.#getContextState(isSending);

    const bitmapColorIndices = contextState.bitmapColorIndices.slice();
    bitmapColorIndices[bitmapColorIndex] = colorIndex;

    const partialState: PartialDisplayContextState = {
      bitmapColorIndices,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#selectBitmapColor(
        bitmapColorIndex,
        colorIndex,
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#selectBitmapColor(
      bitmapColorIndex,
      colorIndex,
      sendImmediately,
      isSending,
    );
    this.#onContextStateUpdate(differences);
  }
  get bitmapColorIndices() {
    return this.contextState.bitmapColorIndices;
  }
  get bitmapColors() {
    return this.bitmapColorIndices.map((colorIndex) => this.colors[colorIndex]);
  }
  async #selectBitmapColors(
    bitmapColorPairs: DisplayBitmapColorPair[],
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "selectBitmapColors", bitmapColorPairs },
      sendImmediately,
      isSending,
    );
  }

  @ForwardToHelper
  async selectBitmapColors(
    bitmapColorPairs: DisplayBitmapColorPair[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.assertRangeWithError(
      "bitmapColors",
      bitmapColorPairs.length,
      1,
      this.numberOfColors,
    );

    const contextState = this.#getContextState(isSending);

    const bitmapColorIndices = contextState.bitmapColorIndices.slice();
    bitmapColorPairs.forEach(({ bitmapColorIndex, colorIndex }) => {
      this.assertValidColorIndex(bitmapColorIndex);
      this.assertValidColorIndex(colorIndex);
      bitmapColorIndices[bitmapColorIndex] = colorIndex;
    });

    const partialState: PartialDisplayContextState = {
      bitmapColorIndices,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#selectBitmapColors(
        bitmapColorPairs,
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#selectBitmapColors(
      bitmapColorPairs,
      sendImmediately,
      isSending,
    );
    this.#onContextStateUpdate(differences);
  }
  async setBitmapColor(
    bitmapColorIndex: number,
    color: DisplayColorRGBOrString,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal(
      { isSending },
      this.setColor,
      this.bitmapColorIndices[bitmapColorIndex],
      color,
      sendImmediately,
    );
  }

  @ForwardToHelper
  async setBitmapScaleDirection(
    direction: DisplayScaleDirection,
    bitmapScale: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    bitmapScale = clamp(bitmapScale, minDisplayScale, maxDisplayScale);
    bitmapScale = roundScale(bitmapScale);
    const commandType = DisplayBitmapScaleDirectionToCommandType[direction];
    logger.log({ [commandType]: bitmapScale });
    const partialState: PartialDisplayContextState = {};
    let command: DisplayContextCommand;
    switch (direction) {
      case "all":
        partialState.bitmapScaleX = bitmapScale;
        partialState.bitmapScaleY = bitmapScale;
        command = { type: "setBitmapScale", bitmapScale };
        break;
      case "x":
        partialState.bitmapScaleX = bitmapScale;
        command = { type: "setBitmapScaleX", bitmapScaleX: bitmapScale };
        break;
      case "y":
        partialState.bitmapScaleY = bitmapScale;
        command = { type: "setBitmapScaleY", bitmapScaleY: bitmapScale };
        break;
    }

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#sendContextCommand(command, sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }
    const dataView = serializeDisplayContextCommandData(this, command);
    if (!dataView) {
      return;
    }
    await this.#sendContextCommand(command, sendImmediately, isSending);

    this.#onContextStateUpdate(differences);
  }
  async setBitmapScaleX(
    bitmapScaleX: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal(
      { isSending },
      this.setBitmapScaleDirection,
      "x",
      bitmapScaleX,
      sendImmediately,
    );
  }
  async setBitmapScaleY(
    bitmapScaleY: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal(
      { isSending },
      this.setBitmapScaleDirection,
      "y",
      bitmapScaleY,
      sendImmediately,
    );
  }
  async setBitmapScale(
    bitmapScale: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal(
      { isSending },
      this.setBitmapScaleDirection,
      "all",
      bitmapScale,
      sendImmediately,
    );
  }

  async #resetBitmapScale(sendImmediately?: boolean, isSending?: boolean) {
    await this.#sendContextCommand(
      { type: "resetBitmapScale" },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async resetBitmapScale(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = {
      bitmapScaleX: 1,
      bitmapScaleY: 1,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#resetBitmapScale(sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#resetBitmapScale(sendImmediately, isSending);
    this.#onContextStateUpdate(differences);
  }

  async #selectSpriteColor(
    spriteColorIndex: number,
    colorIndex: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "selectSpriteColor", spriteColorIndex, colorIndex },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async selectSpriteColor(
    spriteColorIndex: number,
    colorIndex: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    this.assertValidColorIndex(spriteColorIndex);
    this.assertValidColorIndex(colorIndex);

    const contextState = this.#getContextState(isSending);
    const spriteColorIndices = contextState.spriteColorIndices.slice();
    spriteColorIndices[spriteColorIndex] = colorIndex;

    const partialState: PartialDisplayContextState = { spriteColorIndices };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#selectSpriteColor(
        spriteColorIndex,
        colorIndex,
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#selectSpriteColor(
      spriteColorIndex,
      colorIndex,
      sendImmediately,
      isSending,
    );

    this.#onContextStateUpdate(differences);
  }
  get spriteColorIndices() {
    return this.contextState.spriteColorIndices;
  }
  get spriteColors() {
    return this.spriteColorIndices.map((colorIndex) => this.colors[colorIndex]);
  }

  async #selectSpriteColors(
    spriteColorPairs: DisplaySpriteColorPair[],
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "selectSpriteColors", spriteColorPairs },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async selectSpriteColors(
    spriteColorPairs: DisplaySpriteColorPair[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.assertRangeWithError(
      "spriteColors",
      spriteColorPairs.length,
      1,
      this.numberOfColors,
    );

    const contextState = this.#getContextState(isSending);

    const spriteColorIndices = contextState.spriteColorIndices.slice();
    spriteColorPairs.forEach(({ spriteColorIndex, colorIndex }) => {
      this.assertValidColorIndex(spriteColorIndex);
      this.assertValidColorIndex(colorIndex);
      spriteColorIndices[spriteColorIndex] = colorIndex;
    });

    const partialState: PartialDisplayContextState = {
      spriteColorIndices,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#selectSpriteColors(
        spriteColorPairs,
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#selectSpriteColors(
      spriteColorPairs,
      sendImmediately,
      isSending,
    );
    this.#onContextStateUpdate(differences);
  }
  async setSpriteColor(
    spriteColorIndex: number,
    color: DisplayColorRGBOrString,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal(
      { isSending },
      this.setColor,
      this.spriteColorIndices[spriteColorIndex],
      color,
      sendImmediately,
    );
  }
  async #resetSpriteColors(sendImmediately?: boolean, isSending?: boolean) {
    await this.#sendContextCommand(
      { type: "resetSpriteColors" },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async resetSpriteColors(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const spriteColorIndices = getDefaultColorIndices(this.numberOfColors);

    const partialState: PartialDisplayContextState = { spriteColorIndices };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#resetSpriteColors(sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update({
      spriteColorIndices,
    });
    if (differences.length == 0) {
      return;
    }
    await this.#resetSpriteColors(sendImmediately, isSending);

    this.#onContextStateUpdate(differences);
  }
  @ForwardToHelper
  async setSpriteScaleDirection(
    direction: DisplayScaleDirection,
    spriteScale: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    spriteScale = clamp(spriteScale, minDisplayScale, maxDisplayScale);
    spriteScale = roundScale(spriteScale);
    logger.log({ direction, spriteScale });
    const partialState: PartialDisplayContextState = {};
    let command: DisplayContextCommand;
    switch (direction) {
      case "all":
        partialState.spriteScaleX = spriteScale;
        partialState.spriteScaleY = spriteScale;
        command = { type: "setSpriteScale", spriteScale };
        break;
      case "x":
        partialState.spriteScaleX = spriteScale;
        command = { type: "setSpriteScaleX", spriteScaleX: spriteScale };
        break;
      case "y":
        partialState.spriteScaleY = spriteScale;
        command = { type: "setSpriteScaleY", spriteScaleY: spriteScale };
        break;
    }
    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#sendContextCommand(command, sendImmediately, isSending);
      return;
    }
    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }
    const dataView = serializeDisplayContextCommandData(this, command);
    if (!dataView) {
      return;
    }

    await this.#sendContextCommand(command, sendImmediately, isSending);

    this.#onContextStateUpdate(differences);
  }
  @ForwardToHelper
  async setSpriteScaleX(
    spriteScaleX: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal(
      { isSending },
      this.setSpriteScaleDirection,
      "x",
      spriteScaleX,
      sendImmediately,
    );
  }
  async setSpriteScaleY(
    spriteScaleY: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal(
      { isSending },
      this.setSpriteScaleDirection,
      "y",
      spriteScaleY,
      sendImmediately,
    );
  }
  async setSpriteScale(
    spriteScale: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal(
      { isSending },
      this.setSpriteScaleDirection,
      "all",
      spriteScale,
      sendImmediately,
    );
  }

  async #resetSpriteScale(sendImmediately?: boolean, isSending?: boolean) {
    await this.#sendContextCommand(
      { type: "resetSpriteScale" },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async resetSpriteScale(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const partialState: PartialDisplayContextState = {
      spriteScaleX: 1,
      spriteScaleY: 1,
    };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#resetSpriteScale(sendImmediately, isSending);
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#resetSpriteScale(sendImmediately, isSending);

    this.#onContextStateUpdate(differences);
  }

  async #setSpritesLineHeight(
    spritesLineHeight: number,
    sendImmediately?: boolean,
    isSending?: boolean,
  ) {
    await this.#sendContextCommand(
      { type: "setSpritesLineHeight", spritesLineHeight },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async setSpritesLineHeight(
    spritesLineHeight: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    spritesLineHeight = Math.round(spritesLineHeight);
    this.assertValidLineWidth(spritesLineHeight);

    logger.log("setSpritesLineHeight", { spritesLineHeight, isSending });

    const partialState: PartialDisplayContextState = { spritesLineHeight };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#setSpritesLineHeight(
        spritesLineHeight,
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);

    logger.log("setSpritesLineHeight", {
      spritesLineHeight,
      sendImmediately,
      isSending,
      differences,
    });
    if (differences.length == 0) {
      return;
    }

    await this.#setSpritesLineHeight(
      spritesLineHeight,
      sendImmediately,
      isSending,
    );

    this.#onContextStateUpdate(differences);
  }
  @ForwardToHelper
  async setSpritesDirectionGeneric(
    direction: DisplayDirection,
    isOrthogonal: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidDirection(direction);
    const stateKey: DisplayContextStateKey = isOrthogonal
      ? "spritesLineDirection"
      : "spritesDirection";
    const commandType: DisplayContextCommandType = isOrthogonal
      ? "setSpritesLineDirection"
      : "setSpritesDirection";

    const partialState: PartialDisplayContextState = {
      [stateKey]: direction,
    };
    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#sendContextCommand(
        //@ts-expect-error
        { type: commandType, [stateKey]: direction },
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    await this.#sendContextCommand(
      //@ts-expect-error
      { type: commandType, [stateKey]: direction },
      sendImmediately,
      isSending,
    );
    this.#onContextStateUpdate(differences);
  }
  async setSpritesDirection(
    spritesDirection: DisplayDirection,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setSpritesDirectionGeneric,
      spritesDirection,
      false,
      sendImmediately,
    );
  }
  async setSpritesLineDirection(
    spritesLineDirection: DisplayDirection,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setSpritesDirectionGeneric,
      spritesLineDirection,
      true,
      sendImmediately,
    );
  }
  @ForwardToHelper
  async setSpritesSpacingGeneric(
    spacing: number,
    isOrthogonal: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const stateKey: DisplayContextStateKey = isOrthogonal
      ? "spritesLineSpacing"
      : "spritesSpacing";
    const commandType: DisplayContextCommandType = isOrthogonal
      ? "setSpritesLineSpacing"
      : "setSpritesSpacing";

    const partialState: PartialDisplayContextState = {
      [stateKey]: spacing,
    };
    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#sendContextCommand(
        //@ts-expect-error
        { type: commandType, [stateKey]: spacing },
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }
    await this.#sendContextCommand(
      //@ts-expect-error
      { type: commandType, [stateKey]: spacing },
      sendImmediately,
      isSending,
    );
    this.#onContextStateUpdate(differences);
  }
  async setSpritesSpacing(
    spritesSpacing: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setSpritesSpacingGeneric,
      spritesSpacing,
      false,
      sendImmediately,
    );
  }
  async setSpritesLineSpacing(
    spritesSpacing: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setSpritesSpacingGeneric,
      spritesSpacing,
      true,
      sendImmediately,
    );
  }
  @ForwardToHelper
  async setSpritesAlignmentGeneric(
    alignment: DisplayAlignment,
    isOrthogonal: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidAlignment(alignment);
    const stateKey: DisplayContextStateKey = isOrthogonal
      ? "spritesLineAlignment"
      : "spritesAlignment";
    const commandType: DisplayContextCommandType = isOrthogonal
      ? "setSpritesLineAlignment"
      : "setSpritesAlignment";

    const partialState: PartialDisplayContextState = {
      [stateKey]: alignment,
    };
    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#sendContextCommand(
        //@ts-expect-error
        {
          type: commandType,
          [stateKey]: alignment,
        },
        sendImmediately,
        isSending,
      );
      return;
    }
    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }
    await this.#sendContextCommand(
      //@ts-expect-error
      {
        type: commandType,
        [stateKey]: alignment,
      },
      sendImmediately,
      isSending,
    );
    this.#onContextStateUpdate(differences);
  }
  async setSpritesAlignment(
    spritesAlignment: DisplayAlignment,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setSpritesAlignmentGeneric,
      spritesAlignment,
      false,
      sendImmediately,
    );
  }
  async setSpritesLineAlignment(
    spritesLineAlignment: DisplayAlignment,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.setSpritesAlignmentGeneric,
      spritesLineAlignment,
      true,
      sendImmediately,
    );
  }
  @ForwardToHelper
  async clearRect(
    x: number,
    y: number,
    width: number,
    height: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await this.#sendContextCommand(
      {
        type: "clearRect",
        x,
        y,
        width,
        height,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawRect(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await this.#sendContextCommand(
      {
        type: "drawRect",
        offsetX,
        offsetY,
        width,
        height,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawRoundRect(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    borderRadius: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await this.#sendContextCommand(
      {
        type: "drawRoundRect",
        offsetX,
        offsetY,
        width,
        height,
        borderRadius,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawCircle(
    offsetX: number,
    offsetY: number,
    radius: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await this.#sendContextCommand(
      {
        type: "drawCircle",
        offsetX,
        offsetY,
        radius,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawEllipse(
    offsetX: number,
    offsetY: number,
    radiusX: number,
    radiusY: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await this.#sendContextCommand(
      {
        type: "drawEllipse",
        offsetX,
        offsetY,
        radiusX,
        radiusY,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawRegularPolygon(
    offsetX: number,
    offsetY: number,
    radius: number,
    numberOfSides: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await this.#sendContextCommand(
      {
        type: "drawRegularPolygon",
        offsetX,
        offsetY,
        radius,
        numberOfSides,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawPolygon(
    points: Vector2[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidPolygonNumberOfPoints(points.length);
    assertNoPointRadii(points, "polygon");
    await this.#sendContextCommand(
      { type: "drawPolygon", points },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawWireframe(
    wireframe: DisplayWireframe,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    wireframe = trimWireframe(wireframe);
    if (wireframe.points.length == 0) {
      return;
    }
    assertValidWireframe(wireframe);
    assertWireframePointRadii(wireframe.points);
    wireframe = {
      ...wireframe,
      points: roundWireframePointRadii(wireframe.points),
    };
    const contextStateHelper = this.#getContextStateHelper(isSending);

    // (with radii, each edge tapers between its points: not one line, so not drawn as one)
    if (contextStateHelper.isSegmentUniform && !hasPointRadii(wireframe.points)) {
      const polygon = isWireframePolygon(wireframe);
      if (polygon) {
        return this.drawSegments(polygon, sendImmediately);
      }
    }
    const commandType: DisplayContextCommandType = "drawWireframe";
    const dataView = serializeDisplayContextCommandData(this, {
      type: commandType,
      wireframe,
    });
    if (!dataView) {
      return;
    }
    // TODO: - split into sub-wireframes
    this.assertFitsInOneMessage(dataView.byteLength + 1, commandType);
    await this.#sendContextCommand(
      {
        type: "drawWireframe",
        wireframe,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawCurve(
    curveType: DisplayBezierCurveType,
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidNumberOfControlPoints(curveType, controlPoints);
    if (hasPointRadii(controlPoints)) {
      // (with radii, it's sent as curves: one curve - only those carry radii)
      return callDisplayInternal(
        { isSending, displayCanvas },
        this.drawCurves,
        curveType,
        controlPoints,
        sendImmediately,
      );
    }
    const commandType: DisplayContextCommandType =
      curveType == "cubic"
        ? "drawCubicBezierCurve"
        : "drawQuadraticBezierCurve";
    await this.#sendContextCommand(
      {
        type: commandType,
        controlPoints,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawCurves(
    curveType: DisplayBezierCurveType,
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidPathNumberOfControlPoints(curveType, controlPoints);
    // (a radius at each curve's start and end, if some have one: see DisplayPointRadii)
    const lineState = this.#getContextState(isSending);
    controlPoints = fillPointRadii(
      controlPoints,
      lineState.segmentStartRadius,
      lineState.segmentEndRadius,
      getCurvesOnLineIndices(
        controlPoints.length,
        displayCurveTypeToNumberOfControlPoints[curveType],
      ),
    );
    const commandType: DisplayContextCommandType =
      curveType == "cubic"
        ? "drawCubicBezierCurves"
        : "drawQuadraticBezierCurves";
    const dataView = serializeDisplayContextCommandData(this, {
      type: commandType,
      controlPoints,
    });
    if (!dataView) {
      return;
    }
    // (one drawing can be at most maxNumberOfDisplayCurvePoints points once its curves are flattened: the device
    // drops the rest)
    const fits = (piece: Vector2[]) =>
      this.#fitsInOneMessage({ type: commandType, controlPoints: piece }) &&
      getCurvesPoints(curveType, piece).length <= maxNumberOfDisplayCurvePoints;
    if (fits(controlPoints)) {
      await this.#sendContextCommand(
        { type: commandType, controlPoints },
        sendImmediately,
        isSending,
      );
      return;
    }
    // too many curves for one drawing: sent in pieces (split between curves), drawn as one line
    const pieces = splitUntilFits(
      controlPoints,
      fits,
      (piece) => halveCurvesControlPoints(curveType, piece),
    ).map(
      (piece): DisplayLinePiece => ({
        command: { type: commandType, controlPoints: piece },
        length: getCurvesLength(curveType, piece),
      }),
    );
    await this.#sendSplitLine(
      pieces,
      getCurvesPoints(curveType, controlPoints),
      sendImmediately,
      isSending,
      getMaxPointRadius(controlPoints),
    );
  }
  @ForwardToHelper
  async drawQuadraticBezierCurve(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.drawCurve,
      "quadratic",
      controlPoints,
      sendImmediately,
    );
  }
  @ForwardToHelper
  async drawQuadraticBezierCurves(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.drawCurves,
      "quadratic",
      controlPoints,
      sendImmediately,
    );
  }
  @ForwardToHelper
  async drawCubicBezierCurve(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this.drawCurve, "cubic", controlPoints, sendImmediately);
  }
  @ForwardToHelper
  async drawCubicBezierCurves(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this.drawCurves, "cubic", controlPoints, sendImmediately);
  }

  /** @internal (for the SDK's own classes) */
  @ForwardToHelper
  async _drawPath(
    isClosed: boolean,
    curves: DisplayBezierCurve[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    assertValidPath(curves);
    if (!isClosed) {
      // (a radius at the start and each curve's end, if some have one: see DisplayPointRadii)
      const lineState = this.#getContextState(isSending);
      curves = fillPathPointRadii(
        curves,
        lineState.segmentStartRadius,
        lineState.segmentEndRadius,
      );
    }

    const commandType: DisplayContextCommandType = isClosed
      ? "drawClosedPath"
      : "drawPath";
    const dataView = serializeDisplayContextCommandData(this, {
      type: commandType,
      curves,
    });
    if (!dataView) {
      return;
    }
    // (one drawing can be at most maxNumberOfDisplayCurvePoints points once its curves are flattened: the device
    // drops the rest)
    const fits = (piece: DisplayBezierCurve[]) =>
      this.#fitsInOneMessage({ type: commandType, curves: piece }) &&
      (isClosed || getPathPoints(piece).length <= maxNumberOfDisplayCurvePoints);
    if (fits(curves)) {
      await this.#sendContextCommand(
        { type: commandType, curves },
        sendImmediately,
        isSending,
      );
      return;
    }
    if (isClosed) {
      // (a closed path is one filled shape, so it can't be split)
      this.assertFitsInOneMessage(dataView.byteLength + 1, commandType);
    }
    // too many curves for one drawing: sent in pieces (split between curves), drawn as one line
    const pieces = splitUntilFits(
      curves,
      fits,
      halvePath,
    ).map(
      (piece): DisplayLinePiece => ({
        command: { type: commandType, curves: piece },
        length: getPathLength(piece),
      }),
    );
    await this.#sendSplitLine(
      pieces,
      getPathPoints(curves),
      sendImmediately,
      isSending,
      getMaxPointRadius(curves.flatMap((curve) => curve.controlPoints)),
    );
  }
  async drawPath(
    curves: DisplayBezierCurve[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this._drawPath, false, curves, sendImmediately);
  }
  async drawClosedPath(
    curves: DisplayBezierCurve[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this._drawPath, true, curves, sendImmediately);
  }
  @ForwardToHelper
  async drawSegment(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await this.#sendContextCommand(
      {
        type: "drawSegment",
        startX,
        startY,
        endX,
        endY,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawSegments(
    points: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.assertRangeWithError("numberOfPoints", points.length, 2, maxNumberOfDisplaySegmentsPoints);
    // (a radius at every point, if some have one: see DisplayPointRadii)
    const lineState = this.#getContextState(isSending);
    points = fillPointRadii(
      points,
      lineState.segmentStartRadius,
      lineState.segmentEndRadius,
    );
    const commandType: DisplayContextCommandType = "drawSegments";
    const dataView = serializeDisplayContextCommandData(this, {
      type: commandType,
      points,
    });
    if (!dataView) {
      return;
    }
    const command: DisplayContextCommand = { type: "drawSegments", points };
    if (this.#fitsInOneMessage(command)) {
      await this.#sendContextCommand(command, sendImmediately, isSending);
      return;
    }
    // too long for one message: sent in pieces (sharing their end points), drawn as one line
    const pieces = splitUntilFits(
      points,
      (piece) => this.#fitsInOneMessage({ type: "drawSegments", points: piece }),
      halveSegmentsPoints,
    ).map(
      (piece): DisplayLinePiece => ({
        command: { type: "drawSegments", points: piece },
        length: getPolylineLength(piece),
      }),
    );
    await this.#sendSplitLine(
      pieces,
      points,
      sendImmediately,
      isSending,
      getMaxPointRadius(points),
    );
  }
  @ForwardToHelper
  async drawArc(
    offsetX: number,
    offsetY: number,
    radius: number,
    startAngle: number,
    angleOffset: number,
    isRadians?: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await this.#sendContextCommand(
      {
        type: "drawArc",
        offsetX,
        offsetY,
        radius,
        startAngle,
        angleOffset,
        isRadians,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawArcEllipse(
    offsetX: number,
    offsetY: number,
    radiusX: number,
    radiusY: number,
    startAngle: number,
    angleOffset: number,
    isRadians?: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await this.#sendContextCommand(
      {
        type: "drawArcEllipse",
        offsetX,
        offsetY,
        radiusX,
        radiusY,
        startAngle,
        angleOffset,
        isRadians,
      },
      sendImmediately,
      isSending,
    );
  }

  assertValidNumberOfColors(numberOfColors: number) {
    logger.assertRangeWithError(
      "numberOfColors",
      numberOfColors,
      2,
      this.numberOfColors,
    );
  }

  assertValidBitmap(bitmap: DisplayBitmap, checkSize?: boolean) {
    this.assertValidNumberOfColors(bitmap.numberOfColors);
    assertValidBitmapPixels(bitmap);
    if (checkSize) {
      this.#assertValidBitmapSize(bitmap);
    }
  }
  #assertValidBitmapSize(bitmap: DisplayBitmap) {
    const pixelDataLength = getBitmapNumberOfBytes(bitmap);
    logger.assertRangeWithError(
      "bitmap.pixels.length",
      pixelDataLength,
      1,
      this.getMaxCommandDataLength(true) - drawBitmapHeaderLength,
    );
  }
  @ForwardToHelper
  async drawBitmap(
    offsetX: number,
    offsetY: number,
    bitmap: DisplayBitmap,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    this.assertValidBitmap(bitmap, true);
    await this.#sendContextCommand(
      { type: "drawBitmap", offsetX, offsetY, bitmap },
      sendImmediately,
      isSending,
    );
  }

  async imageToBitmap(
    image: CanvasImageSource,
    width: number,
    height: number,
    numberOfColors?: number,
    options?: DisplayImageOptions,
  ) {
    return imageToBitmap(
      image,
      width,
      height,
      this.colors,
      this.bitmapColorIndices,
      numberOfColors,
      options,
    );
  }
  /** the same as BW.quantizeImage */
  async quantizeImage(image: CanvasImageSource, options: QuantizeImageOptions) {
    return quantizeImage(image, options);
  }
  /** the same as BW.resizeAndQuantizeImage */
  async resizeAndQuantizeImage(image: CanvasImageSource, options: QuantizeImageOptions) {
    return resizeAndQuantizeImage(image, options);
  }

  // CONTEXT COMMANDS
  async runContextCommand(
    command: DisplayContextCommand,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    logger.log("runContextCommand", command, {
      sendImmediately,
      isSending,
    });

    if (this.displayCanvas) {
      await callDisplayInternal(
        { isSending },
        this.displayCanvas.runContextCommand,
        command,
        sendImmediately,
      );
    } else {
      await runDisplayContextCommand(this, command, sendImmediately, isSending);
    }
  }
  async runContextCommands(
    commands: DisplayContextCommand[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    logger.log("runContextCommands", commands, {
      sendImmediately,
      isSending,
    });

    if (this.displayCanvas && !this.#shouldWait(isSending)) {
      await callDisplayInternal(
        { isSending },
        this.displayCanvas.runContextCommands,
        commands,
        sendImmediately,
      );
    } else {
      await runDisplayContextCommands(
        this,
        commands,
        sendImmediately,
        isSending,
      );
    }
  }
  async parseContextCommands(
    dataView: DataView,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    logger.log("parseContextCommands", dataView, {
      sendImmediately,
      isSending,
    });

    if (this.displayCanvas) {
      await callDisplayInternal(
        { isSending },
        this.displayCanvas.parseContextCommands,
        dataView,
        sendImmediately,
      );
    } else {
      const parsedContextCommands = parseDisplayContextCommands(this, dataView);
      logger.log("parsedContextCommands", parsedContextCommands);
      await callDisplayInternal(
        { isSending },
        this.runContextCommands,
        parsedContextCommands,
        sendImmediately,
      );
    }
  }

  #isReady = true;
  get isReady() {
    return this.isAvailable && this.#isReady;
  }
  #lastReadyTime = 0;
  #lastShowRequestTime = 0;
  // (the firmware sends displayReady once the display has swapped and cleared its buffers: no delay is needed)
  #lastDrawTime = 0;
  /** ms from the last show()/clear() to the device reporting the frame was on screen */
  get lastDrawTime() {
    return this.#lastDrawTime;
  }
  async #onDisplayReady() {
    logger.log("onDisplayReady");
    const now = Date.now();
    const timeSinceLastDraw = this.#lastShowRequestTime
      ? now - this.#lastShowRequestTime
      : 0;
    const timeSinceLastReady = now - this.#lastReadyTime;
    this.#lastDrawTime = timeSinceLastDraw;
    const frameInterval = this.#lastReadyTime ? timeSinceLastReady : 0;
    //logger.log(`${timeSinceLastReady}ms since last render`);
    logger.log(`${timeSinceLastDraw}ms draw time`);
    this.#isReady = true;
    this.#lastReadyTime = Date.now();
    this.#dispatchEvent("displayReady", {
      drawTime: timeSinceLastDraw,
      frameInterval,
    });
  }
  async #parseDisplayReady(dataView: DataView<ArrayBuffer>) {
    return this.#onDisplayReady();
  }

  // SPRITE SHEET
  #spriteSheets: Record<string, DisplaySpriteSheet> = {};
  #spriteSheetIndices: Record<string, number> = {};
  get spriteSheets() {
    return this.#spriteSheets;
  }
  get spriteSheetIndices() {
    return this.#spriteSheetIndices;
  }
  getSpriteSheetByIndex(index: number) {
    return getSpriteSheetByIndex(this, index);
  }
  async #setSpriteSheetName(
    spriteSheetName: string,
    sendImmediately?: boolean,
  ) {
    logger.log("setDisplaySpriteSheetName", {
      spriteSheetName,
      sendImmediately,
    });
    if (typeof spriteSheetName == "number") {
      // @ts-expect-error
      spriteSheetName = spriteSheetName.toString();
    }
    logger.assertTypeWithError(spriteSheetName, "string");
    logger.assertRangeWithError(
      "newName",
      spriteSheetName.length,
      MinSpriteSheetNameLength,
      MaxSpriteSheetNameLength,
    );
    const setSpriteSheetNameData = textEncoder.encode(spriteSheetName);
    logger.log({ setSpriteSheetNameData });

    const promise = this.waitForEvent("displaySpriteSheetName");
    this.sendMessages(
      [
        {
          type: "setDisplaySpriteSheetName",
          data: setSpriteSheetNameData.buffer,
        },
      ],
      sendImmediately,
    );
    await promise;
  }
  #pendingSpriteSheet?: DisplaySpriteSheet;
  get pendingSpriteSheet() {
    return this.#pendingSpriteSheet;
  }
  set pendingSpriteSheet(newPendingSpriteSheet) {
    this.#pendingSpriteSheet = newPendingSpriteSheet;
    logger.log("pendingSpriteSheet", this.#pendingSpriteSheet);
  }
  #pendingSpriteSheetName?: string;
  get pendingSpriteSheetName() {
    return this.#pendingSpriteSheetName;
  }
  #pendingSpriteSheetIndex?: number;
  get pendingSpriteSheetIndex() {
    return this.#pendingSpriteSheetIndex;
  }

  private _pendingSelectedSpriteSheetIndex?: number;
  #updateSpriteSheetName(updatedSpriteSheetName: string) {
    logger.assertTypeWithError(updatedSpriteSheetName, "string");
    this.#pendingSpriteSheetName = updatedSpriteSheetName;
    logger.log({ updatedSpriteSheetName: this.#pendingSpriteSheetName });
    this.#dispatchEvent("displaySpriteSheetName", {
      spriteSheetName: this.#pendingSpriteSheetName,
    });
  }
  sendFile!: SendFileCallback;
  onParseFile!: OnParseFileCallback;
  @ForwardToHelper
  serializeSpriteSheet(
    spriteSheet: DisplaySpriteSheet,
    includeHeader?: boolean,
  ): ArrayBuffer {
    const { displayCanvas } = takeDisplayInternalCall();
    return serializeSpriteSheet(this, spriteSheet, includeHeader);
  }
  parseSpriteSheet(
    dataView: DataView<ArrayBuffer>,
    name?: string,
    includesHeader?: boolean,
  ) {
    const { displayCanvas } = takeDisplayInternalCall();
    return parseSpriteSheet(this, dataView, name, includesHeader);
  }

  @ForwardToHelper
  async uploadSpriteSheet(
    spriteSheet: DisplaySpriteSheet,
  ) {
    const { displayCanvas } = takeDisplayInternalCall();
    logger.log("uploadSpriteSheet", spriteSheet);
    verifySpriteSheet(spriteSheet);
    if (spriteSheet.sprites.length == 0) {
      logger.log("no sprites in spriteSheet");
      return;
    }
    if (this.spriteSheets[spriteSheet.name] == spriteSheet) {
      logger.log("already uploaded spriteSheet");
      return;
    }
    if (this.#pendingSpriteSheet == spriteSheet) {
      logger.log("spriteSheet already pending");
      const { message } = await this.waitForEvent(
        "displaySpriteSheetUploadComplete",
      );
      if (!message.success) {
        throw this.#uploadError(spriteSheet.name, message.cancelled);
      }
      return;
    }
    spriteSheet = this.#displayCanvas
      ? spriteSheet
      : structuredClone(spriteSheet);
    // if (
    //   spriteSheet.name == this.#pendingSpriteSheetName &&
    //   this.#pendingSpriteSheetIndex == undefined
    // ) {
    //   logger.log("set pending spriteSheet, but didn't set spriteSheet yet");
    //   this.#pendingSpriteSheet = spriteSheet;
    //   return;
    // }
    if (
      spriteSheet.name == this.#pendingSpriteSheetName &&
      this.#pendingSpriteSheetIndex != undefined
    ) {
      logger.log(
        `already uploaded spriteSheet "${this.#pendingSpriteSheetName}" under pendingSpriteSheetIndex #${this.#pendingSpriteSheetIndex}`,
      );

      this.#pendingSpriteSheet = spriteSheet;
      this.#onSpriteSheetIndex(this.#pendingSpriteSheetIndex);
      return;
    }
    if (this.#pendingSpriteSheet) {
      logger.log(
        "existing pendingSpriteSheet - waiting for that to finish",
        this.#pendingSpriteSheet,
      );
      await this.waitForEvent("displaySpriteSheetUploadComplete");
      logger.log(
        "finished waiting for pendingSpriteSheet",
        this.#pendingSpriteSheet,
      );
      await callDisplayInternal({ displayCanvas }, this.uploadSpriteSheet, spriteSheet);
      return;
    }
    this.#pendingSpriteSheet = spriteSheet;
    const includeHeader = true;
    const buffer = this.serializeSpriteSheet(
      this.#pendingSpriteSheet,
      includeHeader,
    );
    this.#setSpriteSheetName(this.#pendingSpriteSheet.name, false);
    const abortController = new AbortController();
    const promise = new Promise<{
      isSameSpriteSheet: boolean;
      success: boolean;
      cancelled?: boolean;
    }>((resolve) => {
      this.eventDispatcher.addEventListener(
        "displaySpriteSheetUploadComplete",
        (event) => {
          const {
            spriteSheetName,
            spriteSheet: _spriteSheet,
            success,
            cancelled,
          } = event.message;
          if (spriteSheetName == spriteSheet.name) {
            const isSameSpriteSheet = spriteSheet == _spriteSheet;
            logger.log("finished uploading spriteSheet", {
              isSameSpriteSheet,
            });
            abortController.abort();
            resolve({ isSameSpriteSheet, success, cancelled });
          } else {
            logger.log(
              `different spriteSheet was uploaded (got "${spriteSheetName}", expected "${spriteSheet.name}") - waiting for right one`,
            );
          }
        },
        { signal: abortController.signal },
      );
    });
    this.sendFile("spriteSheet", buffer, includeHeader);
    const { isSameSpriteSheet, success, cancelled } = await promise;

    logger.log({ isSameSpriteSheet, success });
    if (!success) {
      throw this.#uploadError(spriteSheet.name, cancelled);
    }
  }
  #uploadError(spriteSheetName: string, cancelled?: boolean) {
    return new Error(
      cancelled
        ? `the upload of spriteSheet "${spriteSheetName}" was cancelled`
        : `device failed to load spriteSheet "${spriteSheetName}" (eg not enough memory)`,
    );
  }
  /** @internal the sprite sheet's upload was cancelled: it's no longer pending (so the next one doesn't wait for it) */
  _onUploadCancelled() {
    const spriteSheet = this.#pendingSpriteSheet;
    if (!spriteSheet) {
      return;
    }
    logger.log(`the upload of spriteSheet "${spriteSheet.name}" was cancelled`);
    this.#pendingSpriteSheet = undefined;
    this.#pendingSpriteSheetIndex = undefined;
    this.#dispatchEvent("displaySpriteSheetUploadComplete", {
      spriteSheet,
      spriteSheetName: spriteSheet.name,
      success: false,
      cancelled: true,
    });
  }
  connectionType?: ConnectionType;
  get isClientConnectionType() {
    return this.connectionType == "client";
  }
  #shouldWait(isSending?: boolean) {
    return this.isClientConnectionType && !isSending;
  }
  clientMtu?: number;
  async uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]) {
    for (const spriteSheet of spriteSheets) {
      await this.uploadSpriteSheet(spriteSheet);
    }
  }
  assertLoadedSpriteSheet(spriteSheetName: string) {
    assertLoadedSpriteSheet(this, spriteSheetName);
  }
  assertSelectedSpriteSheet(spriteSheetName: string) {
    const { isSending } = takeDisplayInternalCall();
    assertSelectedSpriteSheet(this, spriteSheetName, isSending);
  }
  assertAnySelectedSpriteSheet() {
    const { isSending } = takeDisplayInternalCall();
    assertAnySelectedSpriteSheet(this, isSending);
  }
  assertSprite(spriteName: string) {
    const { isSending } = takeDisplayInternalCall();
    return assertSprite(this, spriteName, isSending);
  }
  getSprite(
    spriteName: string,
  ): DisplaySprite | undefined {
    const { isSending } = takeDisplayInternalCall();
    return getSprite(this, spriteName, isSending);
  }
  getSpriteSheetPalette(
    paletteName: string,
  ): DisplaySpriteSheetPalette | undefined {
    const { isSending } = takeDisplayInternalCall();
    return getSpriteSheetPalette(this, paletteName, isSending);
  }

  getSelectedSpriteSheet() {
    const { isSending } = takeDisplayInternalCall();
    const pending = this.#shouldWait(isSending);
    if (pending) {
      return this.pendingSelectedSpriteSheet;
    }
    if (this.contextState.spriteSheetName) {
      return this.#spriteSheets[this.contextState.spriteSheetName];
    }
  }
  getSelectedSpriteSheetIndex() {
    const { isSending } = takeDisplayInternalCall();
    return this.#spriteSheetIndices[
      callDisplayInternal({ isSending }, this.getSelectedSpriteSheetName)!
    ];
  }
  getSelectedSpriteSheetName() {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal({ isSending }, this.getSelectedSpriteSheet)?.name;
  }

  get pendingSelectedSpriteSheet() {
    if (this.pendingContextState.spriteSheetName) {
      return this.#spriteSheets[this.pendingContextState.spriteSheetName];
    }
  }

  @ForwardToHelper
  async selectSpriteSheet(
    spriteSheetName: string,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.log("selectSpriteSheet", {
      spriteSheetName,
      sendImmediately,
      isSending,
    });
    this.assertLoadedSpriteSheet(spriteSheetName);

    if (isSending && this._pendingSelectedSpriteSheetIndex != undefined) {
      logger.log(
        `clearing _pendingSelectedSpriteSheetIndex #${this._pendingSelectedSpriteSheetIndex}`,
      );
      this._pendingSelectedSpriteSheetIndex = undefined;
    }

    const spriteSheetIndex = this.spriteSheetIndices[spriteSheetName];
    const partialState: PartialDisplayContextState = { spriteSheetName };

    if (this.#shouldWait(isSending)) {
      this.#pendingContextStateHelper.update(partialState);
      await this.#sendContextCommand(
        { type: "selectSpriteSheet", spriteSheetIndex },
        sendImmediately,
        isSending,
      );
      return;
    }

    const differences = this.#contextStateHelper.update(partialState);
    if (differences.length == 0) {
      return;
    }

    // logger.log("selecting", { spriteSheetIndex, spriteSheetName });
    await this.#sendContextCommand(
      { type: "selectSpriteSheet", spriteSheetIndex },
      sendImmediately,
      isSending,
    );
    this.#onContextStateUpdate(differences);
  }
  @ForwardToHelper
  async drawSprite(
    offsetX: number,
    offsetY: number,
    spriteName: string,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const selectedSpriteSheet = callDisplayInternal({ isSending }, this.getSelectedSpriteSheet);

    logger.assertWithError(selectedSpriteSheet, "no spriteSheet selected");
    logger.log(
      `drawing sprite "${spriteName}" in selectedSpriteSheet`,
      selectedSpriteSheet,
    );
    let spriteIndex = selectedSpriteSheet!.sprites.findIndex(
      (sprite) => sprite.name == spriteName,
    );
    logger.assertWithError(
      spriteIndex != -1,
      `sprite "${spriteName}" not found in spriteSheet`,
    );

    await this.#sendContextCommand(
      {
        type: "drawSprite",
        offsetX,
        offsetY,
        spriteIndex,
      },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async drawSprites(
    offsetX: number,
    offsetY: number,
    spriteLines: DisplaySpriteLines,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    const contextState = this.#getContextState(isSending);
    logger.log("drawSprites", {
      isSending,
      contextState,
    });
    if (contextState.spritesLineHeight == 0) {
      // 0 (the default): the line height of the sheets drawn from, for just this draw (so the state stays 0)
      const spritesLineHeight = getSpriteLinesLineHeight(spriteLines, this.spriteSheets, contextState);
      logger.assertWithError(
        spritesLineHeight > 0,
        "no line height for these sprites: upload their sprite sheet first, or call setSpritesLineHeight",
      );
      // (queued together, before awaiting any: calls made right after this one go after all of it)
      await Promise.all([
        callDisplayInternal(
          { isSending, displayCanvas },
          this.setSpritesLineHeight,
          spritesLineHeight,
          false,
        ),
        callDisplayInternal(
          { isSending, displayCanvas },
          this.drawSprites,
          offsetX,
          offsetY,
          spriteLines,
          false,
        ),
        callDisplayInternal({ isSending, displayCanvas }, this.setSpritesLineHeight, 0, sendImmediately),
      ]);
      return;
    }
    const spriteSerializedLines = spriteLinesToSerializedLines(
      this,
      spriteLines,
    );
    logger.log("spriteSerializedLines", spriteSerializedLines);
    const commandType: DisplayContextCommandType = "drawSprites";
    const dataView = serializeDisplayContextCommandData(this, {
      type: commandType,
      offsetX,
      offsetY,
      spriteSerializedLines: spriteSerializedLines,
    });
    if (!dataView) {
      return;
    }
    if (dataView.byteLength > this.getMaxCommandDataLength(true)) {
      logger.log("breaking up sprites...");
      // split by lines: a single line that's too large can't be split (it would split into itself forever)
      logger.assertWithError(
        spriteLines.length > 1,
        `a line of sprites is too large to send (${dataView.byteLength + 1} bytes, max ${this.getMaxCommandDataLength(
          true,
        )}): break it into more lines (eg maxLineBreadth)`,
      );
      // Every part is queued before awaiting any, so calls made right after this one (without await, eg in a draw
      // callback) are queued after all of it, not inside the sprite. Each part is called with displayCanvas (and
      // the generic setters, which take it) so it goes to the device only: the preview already drew the whole thing,
      // and forwarding a setter to the preview could skip it there as unchanged)
      const promises: Promise<unknown>[] = [];
      const mid = Math.floor(spriteLines.length / 2);
      const firstHalf = spriteLines.slice(0, mid);
      const secondHalf = spriteLines.slice(mid);
      // logger.log({ firstHalf, secondHalf });

      let firstHalfOffsetX = offsetX;
      let firstHalfOffsetY = offsetY;
      let secondHalfOffsetX = offsetX;
      let secondHalfOffsetY = offsetY;

      let didStartSprite = false;
      if (!this.#isDrawingBlankSprite) {
        didStartSprite = true;

        const { localSize } = getSpriteLinesMetrics(
          spriteLines,
          this.spriteSheets,
          contextState,
        );

        const {
          spritesLineHeight,
          spritesDirection,
          spritesLineDirection,
          spritesAlignment,
          spritesLineAlignment,
          spritesLineSpacing,
          spritesSpacing,
          horizontalAlignment,
          verticalAlignment,
        } = contextState;
        logger.log("starting sprites sprite...", {
          spritesLineHeight,
          spritesDirection,
          spritesLineDirection,
          spritesAlignment,
          spritesLineAlignment,
          spritesLineSpacing,
          spritesSpacing,
          horizontalAlignment,
          verticalAlignment,
        });
        promises.push(
          callDisplayInternal(
            { isSending, displayCanvas },
            this.startSprite,
            offsetX,
            offsetY,
            localSize.width,
            localSize.height,
            false,
          ),
          callDisplayInternal(
            { isSending, displayCanvas },
            this.setSpritesLineHeight,
            spritesLineHeight,
            false,
          ),
          callDisplayInternal(
            { isSending, displayCanvas },
            this.setSpritesDirectionGeneric,
            spritesDirection,
            false,
            false,
          ),
          callDisplayInternal(
            { isSending, displayCanvas },
            this.setSpritesDirectionGeneric,
            spritesLineDirection,
            true,
            false,
          ),
          callDisplayInternal(
            { isSending, displayCanvas },
            this.setSpritesAlignmentGeneric,
            spritesAlignment,
            false,
            false,
          ),
          callDisplayInternal(
            { isSending, displayCanvas },
            this.setSpritesAlignmentGeneric,
            spritesLineAlignment,
            true,
            false,
          ),
          callDisplayInternal(
            { isSending, displayCanvas },
            this.setSpritesSpacingGeneric,
            spritesSpacing,
            false,
            false,
          ),
          callDisplayInternal(
            { isSending, displayCanvas },
            this.setSpritesSpacingGeneric,
            spritesLineSpacing,
            true,
            false,
          ),
          callDisplayInternal(
            { isSending, displayCanvas },
            this.setAlignment,
            "horizontal",
            horizontalAlignment,
            false,
          ),
          callDisplayInternal(
            { isSending, displayCanvas },
            this.setAlignment,
            "vertical",
            verticalAlignment,
            false,
          ),
        );

        switch (horizontalAlignment) {
          case "start":
            firstHalfOffsetX = -localSize.width / 2;
            break;
          case "center":
            firstHalfOffsetX = -localSize.width / 4;
            break;
          case "end":
            firstHalfOffsetX = 0;
            break;
        }

        switch (verticalAlignment) {
          case "start":
            firstHalfOffsetY = -localSize.height / 2;
            break;
          case "center":
            firstHalfOffsetY = -localSize.height / 4;
            break;
          case "end":
            firstHalfOffsetY = 0;
            break;
        }

        secondHalfOffsetX = firstHalfOffsetX;
        secondHalfOffsetY = firstHalfOffsetY;
      }

      logger.log("sending first half sprites", firstHalf);
      promises.push(
        callDisplayInternal(
          { isSending, displayCanvas },
          this.drawSprites,
          firstHalfOffsetX,
          firstHalfOffsetY,
          firstHalf,
          false,
        ),
      );

      const { localSize: firstHalfSize } = getSpriteLinesMetrics(
        firstHalf,
        this.#spriteSheets,
        contextState,
      );

      const isSpritesLineDirectionPositive = isDirectionPositive(
        contextState.spritesLineDirection,
      );

      const isSpritesLineDirectionHorizontal = isDirectionHorizontal(
        contextState.spritesLineDirection,
      );

      const sign = isSpritesLineDirectionPositive ? 1 : -1;
      if (isSpritesLineDirectionHorizontal) {
        secondHalfOffsetX += firstHalfSize.width * sign;
      } else {
        secondHalfOffsetY += firstHalfSize.height * sign;
      }

      logger.log("sending second half sprites", secondHalf);
      promises.push(
        callDisplayInternal(
          { isSending, displayCanvas },
          this.drawSprites,
          secondHalfOffsetX,
          secondHalfOffsetY,
          secondHalf,
          false,
        ),
      );
      if (didStartSprite) {
        logger.log("ending sprites sprite...");
        promises.push(
          callDisplayInternal({ isSending, displayCanvas }, this.endSprite, sendImmediately),
        );
      }
      await Promise.all(promises);
    } else {
      await this.#sendContextCommand(
        { type: "drawSprites", spriteSerializedLines, offsetX, offsetY },
        sendImmediately,
        isSending,
      );
    }
  }

  /** see DisplayCanvas.drawSpriteText */
  @ForwardToHelper
  async drawSpriteText(
    offsetX: number,
    offsetY: number,
    string: string,
    options: DrawSpriteTextOptions = {},
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.log("drawSpriteText", { offsetX, offsetY, string, isSending });
    options = getDrawSpriteTextOptions(this, options);
    if (options.highlights?.length) {
      await drawSpriteTextWithHighlights(
        this,
        offsetX,
        offsetY,
        string,
        options,
        this.#isDrawingBlankSprite,
        sendImmediately,
        isSending,
      );
      return;
    }
    const spriteLines = callDisplayInternal(
      { isSending },
      this.textToSpriteLines,
      string,
      options.requireAll,
      options.maxLineBreadth,
      options.separators,
    );
    const { colorIndex } = options;
    const previousColorIndex = this.#getContextState(isSending).spriteColorIndices[1];
    if (colorIndex == undefined || colorIndex == previousColorIndex) {
      await callDisplayInternal({ isSending }, this.drawSprites, offsetX, offsetY, spriteLines, sendImmediately);
      return;
    }
    logger.assertWithError(
      !this.#isDrawingBlankSprite,
      "colorIndex can't be used while defining a sprite: use selectSpriteColor",
    );
    // glyph color 1 -> colorIndex for this text only (queued together, before awaiting any)
    await Promise.all([
      callDisplayInternal({ isSending }, this.selectSpriteColor, 1, colorIndex, false),
      callDisplayInternal({ isSending }, this.drawSprites, offsetX, offsetY, spriteLines, false),
      callDisplayInternal({ isSending }, this.selectSpriteColor, 1, previousColorIndex, sendImmediately),
    ]);
  }
  textToSpriteLines(
    string: string,
    requireAll?: boolean,
    maxLineBreadth?: number,
    separators?: string[],
  ): DisplaySpriteLines {
    const { isSending } = takeDisplayInternalCall();
    return textToSpriteLines(
      string,
      this.spriteSheets,
      this.#getContextState(isSending),
      requireAll,
      maxLineBreadth,
      separators,
    );
  }
  textToSpriteLinesMetrics(
    string: string,
    requireAll?: boolean,
    maxLineBreadth?: number,
    separators?: string[],
  ) {
    const { isSending } = takeDisplayInternalCall();
    return textToSpriteLinesMetrics(
      string,
      this.spriteSheets,
      this.#getContextState(isSending),
      requireAll,
      maxLineBreadth,
      separators,
    );
  }

  @ForwardToHelper
  async drawSpriteFromSpriteSheet(
    offsetX: number,
    offsetY: number,
    spriteName: string,
    spriteSheet: DisplaySpriteSheet,
    paletteName?: string,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    return drawSpriteFromSpriteSheet(
      this,
      offsetX,
      offsetY,
      spriteName,
      spriteSheet,
      paletteName,
      sendImmediately,
      isSending,
    );
  }

  #onSpriteSheetLoadFailed(spriteSheetName: string) {
    logger.error(
      `device failed to load spriteSheet "${spriteSheetName}" (eg not enough memory)`,
    );
    this.#pendingSpriteSheetIndex = undefined;
    // the device may have dropped its old copy while making room, so don't assume it still has one
    delete this.#spriteSheetIndices[spriteSheetName];
    delete this.#spriteSheets[spriteSheetName];
    const spriteSheet = this.#pendingSpriteSheet;
    this.#pendingSpriteSheet = undefined;
    if (spriteSheet) {
      this.#dispatchEvent("displaySpriteSheetUploadComplete", {
        spriteSheet,
        spriteSheetName,
        success: false,
      });
    }
  }
  #parseSpriteSheetIndex(dataView: DataView<ArrayBuffer>) {
    const spriteSheetIndex = dataView.getUint8(0);
    this.#onSpriteSheetIndex(spriteSheetIndex);
  }
  #onSpriteSheetIndex(spriteSheetIndex: number) {
    logger.log({
      pendingSpriteSheet: this.#pendingSpriteSheet,
      spriteSheetName: this.#pendingSpriteSheetName,
      spriteSheetIndex,
    });
    if (this.#pendingSpriteSheetName == undefined) {
      logger.log("pendingSpriteSheetName is undefined - skipping");
      return;
    }
    if (spriteSheetIndex == DisplaySpriteSheetIndexNone) {
      this.#onSpriteSheetLoadFailed(this.#pendingSpriteSheetName);
      return;
    }
    if (this.#pendingSpriteSheetName == undefined) {
      logger.log(
        "expected spriteSheetName when receiving spriteSheetIndex - skipping",
      );
      return;
    }
    if (this.#pendingSpriteSheet == undefined) {
      logger.log(
        "expected pendingSpriteSheet when receiving spriteSheetIndex - skipping",
      );
      this.#pendingSpriteSheetIndex = spriteSheetIndex;
      return;
    }
    this.#pendingSpriteSheetIndex = undefined;

    // the device may have reused this slot (evicting a sheet the app marked unused): forget whatever was there
    for (const [name, index] of Object.entries(this.#spriteSheetIndices)) {
      if (index == spriteSheetIndex && name != this.#pendingSpriteSheetName) {
        logger.log(
          `spriteSheet "${name}" was replaced by "${this.#pendingSpriteSheetName}" at spriteSheetIndex #${spriteSheetIndex}`,
        );
        delete this.#spriteSheetIndices[name];
        delete this.#spriteSheets[name];
      }
    }

    this.#spriteSheets[this.#pendingSpriteSheetName!] =
      this.#pendingSpriteSheet!;
    this.#spriteSheetIndices[this.#pendingSpriteSheetName!] = spriteSheetIndex;
    logger.log(
      `finished uploading "${this.#pendingSpriteSheetName!}" spriteSheet at spriteSheetIndex #${spriteSheetIndex}`,
    );
    const spriteSheet = this.#pendingSpriteSheet!;

    this.#dispatchEvent("displaySpriteSheetUploadComplete", {
      spriteSheet,
      spriteSheetName: spriteSheet.name,
      success: true,
    });
    this.onParseFile({
      fileType: "spriteSheet",
      spriteSheet,
      spriteSheetIndex,
    });
    this.#pendingSpriteSheet = undefined;

    if (!this.displayCanvas) {
      const spriteSheetIndex = this.spriteSheetIndices[spriteSheet.name];
      if (spriteSheetIndex == this._pendingSelectedSpriteSheetIndex) {
        callDisplayInternal({ isSending: true }, this.selectSpriteSheet, spriteSheet.name, true);
      }
    }
  }

  // MESSAGE
  parseMessage(
    messageType: DisplayMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "isDisplayAvailable":
        this.#parseIsDisplayAvailable(dataView);
        break;
      case "displayStatus":
        this.#parseDisplayStatus(dataView);
        break;
      case "getDisplayInformation":
        this.#parseDisplayInformation(dataView);
        break;
      case "getDisplayConfiguration":
      case "setDisplayConfiguration":
        this.#parseDisplayConfiguration(dataView);
        break;
      case "displayReady":
        this.#parseDisplayReady(dataView);
        break;
      case "getDisplaySpriteSheetName":
      case "setDisplaySpriteSheetName":
        const spriteSheetName = textDecoder.decode(
          dataView.buffer as ArrayBuffer,
        );
        logger.log({ spriteSheetName });
        this.#updateSpriteSheetName(spriteSheetName);
        break;
      case "displaySpriteSheetIndex":
        this.#parseSpriteSheetIndex(dataView);
        break;
      case "displayCommand":
        break;
      case "displayContextCommands":
        callDisplayInternal({ isSending: true }, this.parseContextCommands, dataView, true);
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  // SPRITE SHEET PALETTES

  assertSpriteSheetPalette(paletteName: string) {
    const { isSending } = takeDisplayInternalCall();
    assertSpriteSheetPalette(this, paletteName, isSending);
  }
  @ForwardToHelper
  async selectSpriteSheetPalette(
    paletteName: string,
    offset?: number,
    indicesOnly?: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    await selectSpriteSheetPalette(
      this,
      paletteName,
      offset,
      indicesOnly,
      sendImmediately,
      isSending,
    );
  }

  #isDrawingBlankSprite = false;
  @ForwardToHelper
  async startSprite(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.log("startSprite");

    logger.assertWithError(
      !this.#isDrawingBlankSprite,
      `already drawing blank sprite`,
    );
    this.#isDrawingBlankSprite = true;
    this.#saveContext(sendImmediately, isSending);
    this.#resetContextState(undefined, undefined, isSending);

    await this.#sendContextCommand(
      { type: "startSprite", offsetX, offsetY, width, height },
      sendImmediately,
      isSending,
    );
  }
  @ForwardToHelper
  async endSprite(
    sendImmediately?: boolean,
  ) {
    const { isSending, displayCanvas } = takeDisplayInternalCall();
    logger.log("endSprite");

    this.#restoreContext(sendImmediately, isSending);

    logger.assertWithError(
      this.#isDrawingBlankSprite,
      `not drawing blank sprite`,
    );
    this.#isDrawingBlankSprite = false;

    await this.#sendContextCommand(
      { type: "endSprite" },
      sendImmediately,
      isSending,
    );
  }

  #displayCanvas?: DisplayCanvas;
  get displayCanvas(): DisplayCanvas | undefined {
    return this.#displayCanvas;
  }
  set displayCanvas(
    displayCanvas: DisplayCanvas | undefined,
  ) {
    this.#displayCanvas = displayCanvas;
  }

  reset() {
    logger.log("clearing displayManager");
    // @ts-ignore
    this.#displayStatus = undefined;
    this.#isAvailable = false;
    this.#displayInformation = undefined;
    this.#displayConfiguration = {};
    this.#contextCommandBuffers = [];

    this.#resetContextState();
    this.#colors.length = 0;

    this.#isReady = true;
    this.#pendingSpriteSheet = undefined;
    this.#pendingSpriteSheetName = undefined;
    this.#pendingSpriteSheetIndex = undefined;

    this._pendingSelectedSpriteSheetIndex = undefined;

    this.#isDrawingBlankSprite = false;

    this.#isSendingContextCommands = false;
    this.#sendContextCommandsWhenDone = false;

    Object.keys(this.#spriteSheetIndices).forEach(
      (spriteSheetName) => delete this.#spriteSheetIndices[spriteSheetName],
    );
    Object.keys(this.#spriteSheets).forEach(
      (spriteSheetName) => delete this.#spriteSheets[spriteSheetName],
    );
  }

  // MTU
  #mtu!: number;
  get mtu() {
    return this.#mtu;
  }
  set mtu(newMtu: number) {
    this.#mtu = newMtu;
  }

  // DRAW
  #isDrawing = false;
  get isDrawing() {
    return this.#isDrawing;
  }
  #isWaitingToDraw = false;
  get isWaitingToDraw() {
    return this.#isWaitingToDraw;
  }

  #drawCallback?: DisplayDrawCallback;
  get drawCallback() {
    return this.#drawCallback;
  }
  @ForwardToHelper
  setDrawCallback(
    drawCallback?: DisplayDrawCallback,
  ) {
    const { displayCanvas } = takeDisplayInternalCall();
    logger.log("setDrawCallback", drawCallback);
    this.#drawCallback = drawCallback;
  }

  @ForwardToHelper
  async draw() {
    const { displayCanvas } = takeDisplayInternalCall();
    if (this.#isDrawing) {
      logger.log("already drawing - flagging isWaitingToDraw");
      this.#isWaitingToDraw = true;
      return;
    }
    this.#isWaitingToDraw = false;
    this.#isDrawing = true;

    logger.log("draw");
    this.#dispatchEvent("displayDraw", {});

    // a draw callback that throws still ends the frame (showing what it drew), and doesn't stop later draws
    let callbackError: unknown;
    try {
      if (this.#drawCallback) {
        await this.#drawCallback(this);
      } else {
        logger.log("no drawCallback defined");
      }
    } catch (error) {
      callbackError = error;
    }
    try {
      await this.show(true, true);
      logger.log("finished draw");
    } finally {
      this.#isDrawing = false;
      if (this.#isWaitingToDraw) {
        logger.log("drawing again due to flagged isWaitingToDraw");
        callDisplayInternal({ displayCanvas }, this.draw);
      }
    }
    if (callbackError) {
      throw callbackError;
    }
  }
}

export default DisplayManager;
