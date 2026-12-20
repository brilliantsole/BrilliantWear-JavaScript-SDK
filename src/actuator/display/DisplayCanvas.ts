import {
  callDisplayInternal,
  runWithDisplayInternalCall,
  takeDisplayInternalCall,
  type DisplayInternalCall,
} from "./DisplayInternalCall.ts";
import {
  assertWireframePointRadii,
  roundWireframePointRadii,
  type DisplayPoint,
  fillPathPointRadii,
  fillPointRadii,
  getCurvesOnLineIndices,
  hasPointRadii,
  assertNoPointRadii,
  withMaxPointRadius,
} from "./DisplayPointRadii.ts";
import Device, {
  BoundDeviceEventListeners,
  DeviceEventMap,
} from "../../Device.ts";
import {
  DisplayBitmapColorPair,
  DisplaySpriteColorPair,
  DisplayBitmap,
  DisplaySegment,
  DisplayBezierCurve,
  DisplayBezierCurveType,
  DisplayWireframe,
  DisplaySize,
} from "./DisplayManager.ts";
import {
  assertValidBitmapPixels,
  imageToBitmap,
  type DisplayImageOptions,
  quantizeImage,
  resizeAndQuantizeImage,
} from "./DisplayBitmapUtils.ts";
import { hexToRGB, rgbToHex, stringToRGB } from "../../utils/ColorUtils.ts";
import { createConsole } from "../../utils/Console.ts";
import {
  DefaultDisplayContextState,
  resetContextState,
  DisplayAlignment,
  DisplayAlignmentDirection,
  DisplayAlignmentDirections,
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
} from "./DisplayContextState.ts";
import DisplayContextStateHelper from "./DisplayContextStateHelper.ts";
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
  serializeOpacities,
  DrawSpriteTextOptions,
  getDrawSpriteTextOptions,
  drawSpriteTextWithHighlights,
} from "./DisplayManagerInterface.ts";
import {
  assertValidColor,
  assertValidOpacity,
  assertValidSegmentCap,
  assertValidFillRule,
  DisplayScaleDirection,
  DisplayColorRGB,
  DisplayCropDirection,
  DisplayCropDirections,
  DisplayCropDirectionToStateKey,
  DisplayRotationCropDirectionToCommandType,
  DisplayRotationCropDirectionToStateKey,
  maxDisplayScale,
  roundScale,
  minDisplayScale,
  DisplayAlignmentDirectionToCommandType,
  DisplayAlignmentDirectionToStateKey,
  assertValidAlignment,
  assertValidDirection,
  trimWireframe,
  assertValidNumberOfControlPoints,
  assertValidPathNumberOfControlPoints,
  assertValidPath,
  displayCurveTypeToNumberOfControlPoints,
  maxNumberOfDisplayCurvePoints,
  assertValidPolygonNumberOfPoints,
  displayCurveTolerance,
  maxDisplayCurveToleranceScale,
  minDisplayCurveToleranceScale,
  assertValidWireframe,
  isWireframePolygon,
  DisplayColorRGBOrString,
} from "./DisplayUtils.ts";
import EventDispatcher, {
  EventDispatcherTypes,
} from "../../utils/EventDispatcher.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../../utils/EventUtils.ts";
import {
  clamp,
  degToRad,
  getVector2DistanceSquared,
  getVector2Midpoint,
  normalizeRadians,
  Vector2,
} from "../../utils/MathUtils.ts";
import { wait } from "../../utils/Timer.ts";
import {
  DisplayContextCommand,
  DisplayPaletteCommandType,
  DisplayPaletteCommandTypes,
  parseDisplayContextCommands,
  serializeContextState,
  serializeDisplayContextCommand,
} from "./DisplayContextCommand.ts";
import {
  assertValidSpriteLines,
  DisplaySprite,
  DisplaySpriteLines,
  DisplaySpriteSheet,
  DisplaySpriteSheetPalette,
  getSpriteLinesMetrics,
  getSpriteLinesLineHeight,
  parseSpriteSheet,
  serializeSpriteSheet,
  textToSpriteLines,
  textToSpriteLinesMetrics,
  isSpriteOp,
  layoutExpandedSpriteLine,
  verifySpriteSheet,
} from "./DisplaySpriteSheetUtils.ts";
import {
  getDrawWeight,
  getPointsSize,
  getPolylineLength,
  type DisplayDrawWeightInput,
} from "./DisplayDrawWeight.ts";
import autoBind from "auto-bind";

const _console = createConsole("DisplayCanvas", { log: false });

/** lengths of the curves in a chain of control points (each curve shares its first point with the previous one) */
function splitCurveLength(
  curveType: DisplayBezierCurveType,
  controlPoints: Vector2[],
) {
  const pointsPerCurve =
    curveType == "segment" ? 1 : curveType == "quadratic" ? 2 : 3;
  const lengths: number[] = [];
  for (
    let i = 0;
    i + pointsPerCurve < controlPoints.length;
    i += pointsPerCurve
  ) {
    lengths.push(
      getPolylineLength(controlPoints.slice(i, i + pointsPerCurve + 1)),
    );
  }
  return lengths;
}

export const DisplayCanvasEventTypes = [
  "contextState",
  "numberOfColors",
  "brightness",
  "color",
  "colorOpacity",
  "resize",
  "update",
  "ready",
  "device",
  "deviceIsConnected",
  "deviceConnected",
  "deviceNotConnected",
  "deviceSpriteSheetUploadStart",
  "deviceSpriteSheetUploadProgress",
  "deviceSpriteSheetUploadComplete",
  "deviceUpdated",
  "draw",
] as const;
export type DisplayCanvasEventType = (typeof DisplayCanvasEventTypes)[number];

export interface DisplayCanvasEventMessages {
  contextState: {
    contextState: DisplayContextState;
    differences: DisplayContextStateKey[];
  };
  numberOfColors: {
    numberOfColors: number;
  };
  brightness: {
    brightness: number;
  };
  color: {
    colorIndex: number;
    color: DisplayColorRGB;
    colorHex: string;
  };
  colorOpacity: {
    opacity: number;
    colorIndex: number;
  };
  // opacity: {
  //   opacity: number;
  // };
  resize: {
    width: number;
    height: number;
  };
  update: {};
  ready: {
    /**
     * ms from show()/clear() to this frame being ready: the device's own latency when one is connected
     * (from its displayReady), otherwise the simulated latency
     */
    drawTime: number;
    /** ms since the previous ready (eg 1000 / frameInterval = frames per second) */
    frameInterval: number;
    /** true when no device is connected and the latency was simulated */
    isSimulated: boolean;
  };

  device: {
    device?: Device;
  };
  deviceIsConnected: {
    device: Device;
    isConnected: boolean;
  };
  deviceConnected: {
    device: Device;
  };
  deviceNotConnected: {
    device: Device;
  };

  deviceSpriteSheetUploadStart: {
    device: Device;
    spriteSheet: DisplaySpriteSheet;
    spriteSheetName: string;
  };
  deviceSpriteSheetUploadProgress: {
    device: Device;
    spriteSheet: DisplaySpriteSheet;
    spriteSheetName: string;
    progress: number;
  };
  deviceSpriteSheetUploadComplete: {
    device: Device;
    spriteSheet: DisplaySpriteSheet;
    spriteSheetName: string;
    success: boolean;
  };

  deviceUpdated: {
    device: Device;
  };

  draw: {};
}

export type DisplayCanvasEventDispatcherTypes = EventDispatcherTypes<
  DisplayCanvas,
  DisplayCanvasEventType,
  DisplayCanvasEventMessages
>;
export type DisplayCanvasEvent = DisplayCanvasEventDispatcherTypes["Event"];
export type DisplayCanvasEventMap =
  DisplayCanvasEventDispatcherTypes["EventMap"];
export type DisplayCanvasEventListenerMap =
  DisplayCanvasEventDispatcherTypes["EventListenerMap"];
export type DisplayCanvasEventDispatcher =
  DisplayCanvasEventDispatcherTypes["EventDispatcher"];
export type BoundDisplayCanvasEventListeners =
  DisplayCanvasEventDispatcherTypes["BoundEventListeners"];

/** Latency of show()/clear() when no device is connected (see DisplayCanvas.simulatedLatency) */
export type DisplaySimulatedLatency = {
  /** per frame, whatever is drawn: sending the commands, the device parsing them, the "ready" reply */
  baseMs?: number;
  /**
   * per unit of draw weight at processorSpeed 1: 1 ≈ a 32x32 filled rectangle. More shapes, bigger ones, outlines,
   * rotation, bitmaps and long lines weigh more (see DisplayDrawWeight.ts)
   */
  perDrawMs?: number;
  /** divides perDrawMs: 2 = twice as fast a processor, 0.5 = half as fast */
  processorSpeed?: number;
  /** random extra delay, 0 to jitterMs (radio timing, retries) */
  jitterMs?: number;
  /** display refresh rate in Hz: the frame is only ready on the next refresh. 0 = don't wait for a refresh */
  refreshRate?: number;
};
/**
 * Starting points, not measurements: tune them against a real device (time from show() to the "ready" event). The
 * display-calibration example times each kind of draw command on connected glasses and fits a preset.
 * @demo display-calibration
 */
export const DisplaySimulatedLatencyPresets = {
  /** ready immediately */
  none: {
    baseMs: 0,
    perDrawMs: 0,
    processorSpeed: 1,
    jitterMs: 0,
    refreshRate: 0,
  },
  /** the previous fixed 50 ms */
  legacy: {
    baseMs: 50,
    perDrawMs: 0,
    processorSpeed: 1,
    jitterMs: 0,
    refreshRate: 0,
  },
  /** fast processor and link, eg ESP32-S3 over WiFi */
  fast: {
    baseMs: 8,
    perDrawMs: 0.2,
    processorSpeed: 1,
    jitterMs: 2,
    refreshRate: 60,
  },
  /**
   * nRF52 + FPGA over Bluetooth, like Frame: measured on Frame with the display-calibration example (405 frames:
   * ~45 ms for an empty frame, or a refresh later, ~62 ms)
   */
  frame: {
    baseMs: 39,
    perDrawMs: 0.52,
    processorSpeed: 1,
    jitterMs: 8,
    refreshRate: 60,
  },
  /** slow processor and link */
  slow: {
    baseMs: 60,
    perDrawMs: 4,
    processorSpeed: 1,
    jitterMs: 15,
    refreshRate: 30,
  },
} as const satisfies Record<string, Required<DisplaySimulatedLatency>>;
export type DisplaySimulatedLatencyPreset =
  keyof typeof DisplaySimulatedLatencyPresets;

export type DisplayBoundingBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * connected to a device as a client (eg through a server), the device's display manager draws: forwards the call to
 * it, saying it's from this display canvas, unless this display canvas is sending its drawing (see
 * DisplayInternalCall.ts)
 */
function ForwardToDeviceIfClient(
  target: any,
  methodName: string,
  descriptor: PropertyDescriptor,
) {
  const originalMethod: Function = descriptor.value;
  descriptor.value = function (this: any, ...args: any[]) {
    const call = takeDisplayInternalCall();
    const device: Device | undefined = this.device;

    if (
      this.isDeviceClientConnectionType &&
      device?.isConnected &&
      !this.ignoreDevice &&
      !this.isSettingDevice &&
      !call.isSending
    ) {
      const displayManager: any = device.displayManager;
      return runWithDisplayInternalCall(
        { ...call, displayCanvas: this },
        methodName,
        () => displayManager[methodName](...args),
      );
    }

    return runWithDisplayInternalCall(call, methodName, () =>
      originalMethod.apply(this, args),
    );
  };
}

class DisplayCanvas implements DisplayManagerInterface {
  // DISPLAY CANVAS MANAGER
  private static OnDisplayCanvas: (displayCanvas: DisplayCanvas) => void;

  constructor() {
    autoBind(this);

    this.numberOfColors = 16;
    this.#bitmapContext = this.#bitmapCanvas.getContext("2d")!;
    this.#bitmapContext.imageSmoothingEnabled = false;

    this.#initThisEventListeners();
  }
  #initThisEventListeners() {
    DisplayCanvas.OnDisplayCanvas(this);
  }

  // EVENT DISPATCHER
  #eventDispatcher: DisplayCanvasEventDispatcher = new EventDispatcher(
    this as DisplayCanvas,
    DisplayCanvasEventTypes,
  );
  get addEventListener() {
    return this.#eventDispatcher.addEventListener;
  }
  get #dispatchEvent() {
    return this.#eventDispatcher.dispatchEvent;
  }
  get removeEventListener() {
    return this.#eventDispatcher.removeEventListener;
  }
  get waitForEvent() {
    return this.#eventDispatcher.waitForEvent;
  }
  get removeEventListeners() {
    return this.#eventDispatcher.removeEventListeners;
  }
  removeAllEventListeners() {
    this.#eventDispatcher.removeAllEventListeners();
    this.#initThisEventListeners();
  }

  // CANVAS
  #canvas?: HTMLCanvasElement;
  get canvas() {
    return this.#canvas;
  }
  set canvas(newCanvas) {
    this.#setCanvas(newCanvas);
  }
  async #setCanvas(newCanvas?: HTMLCanvasElement) {
    _console.assertWithError(
      newCanvas?.nodeName == "CANVAS",
      `assigned non-canvas type ${newCanvas?.nodeName}`,
    );
    if (this.#canvas == newCanvas) {
      // _console.log("redundant canvas assignment", newCanvas);
      return;
    }
    this.#canvas = newCanvas;
    // _console.log("assigned canvas", this.canvas);

    this.#context = this.#canvas?.getContext("2d", {
      willReadFrequently: true,
    })!;
    await this.#updateCanvas(false);
  }
  #context!: CanvasRenderingContext2D;
  get context() {
    return this.#context;
  }
  @ForwardToDeviceIfClient
  async setContextState(
    newState: PartialDisplayContextState,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const contextCommands = serializeContextState(
      this,
      newState,
      this.numberOfColors,
      this.contextState,
    );
    _console.log("setContextState", newState, contextCommands, { isSending });
    await callDisplayInternal({ isSending }, this.runContextCommands, contextCommands, sendImmediately);
  }

  get width() {
    return this.canvas?.width || 0;
  }
  get height() {
    return this.canvas?.height || 0;
  }
  get aspectRatio() {
    return this.width / this.height;
  }

  async #updateCanvas(sendImmediately?: boolean, waitUntilReady?: boolean) {
    if (!this.canvas) {
      return;
    }
    this.canvas!.style.aspectRatio = `${this.aspectRatio}`;
    if (!this.device?.isConnected) {
      return;
    }

    _console.log("updateCanvas");

    const { width, height } = this.device.displayInformation!;
    // _console.log({ width, height });

    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.style.aspectRatio = `${width / height}`;

    this.#dispatchEvent("resize", { width: this.width, height: this.height });

    await callDisplayInternal({ isSending: this.#isSettingDevice }, this.clear, sendImmediately, waitUntilReady);
  }

  // CONTEXT STACK
  // TRIMMING
  #trimsContextCommands = true;
  /**
   * The connected device trims and merges the commands queued for it before sending them (default true): what's drawn
   * is the same, with fewer bytes to send. Turn it off to send every command exactly as it was called (eg to compare
   * them with what's sent). See trimContextCommands
   */
  get trimsContextCommands() {
    return this.#trimsContextCommands;
  }
  set trimsContextCommands(trimsContextCommands: boolean) {
    this.#trimsContextCommands = trimsContextCommands;
    if (this.device?.isDisplayAvailable) {
      this.deviceDisplayManager!.trimsContextCommands = trimsContextCommands;
    }
  }

  // THE LAST FRAME
  // With no device connected, what each frame would have sent it: each call that would have gone to the device's
  // display manager, and the context the frame started with. When a device connects, a page with a draw callback
  // draws again; one that draws without one (calling the draw methods and show() itself) may not draw again until
  // something changes, so the device gets its last frame instead of a blank one. The calls keep their arguments as
  // they were passed (not copied): fine for frames drawn from fresh values each time
  #frameCalls: [string, any[], DisplayInternalCall][] = [];
  #frameStartState?: DisplayContextState;
  #lastFrame?: {
    startState: DisplayContextState;
    calls: [string, any[], DisplayInternalCall][];
  };
  #recordFrameCall(name: string, args: any[], call: DisplayInternalCall) {
    if (this.device?.isConnected || this.#ignoreDevice) {
      return;
    }
    // (the default context, with a bitmap and sprite color per display color: the default state's are empty, and
    // restoring empty ones would fail - so the frame couldn't be drawn on a device connected later)
    if (!this.#frameStartState) {
      const startState = structuredClone(DefaultDisplayContextState);
      resetContextState(startState, this.numberOfColors);
      this.#frameStartState = startState;
    }
    this.#frameCalls.push([name, args, call]);
  }
  #endRecordedFrame() {
    if (this.device?.isConnected || this.#ignoreDevice) {
      this.#lastFrame = undefined;
      this.#frameCalls = [];
      return;
    }
    if (this.#frameCalls.length > 0) {
      this.#lastFrame = {
        startState: this.#frameStartState!,
        calls: this.#frameCalls,
      };
    }
    this.#frameCalls = [];
    this.#frameStartState = structuredClone(this.contextState);
  }
  /**
   * Draws the last frame drawn without a device again, now that one is connected: the same calls, from the context
   * it started with, so the device, the preview and this helper's palette and context end up as if the page had drawn
   * it now (each call is to the method that recorded it, with the arguments it was given)
   */
  async #drawLastFrame() {
    if (!this.#lastFrame) {
      return; // (the page showed a newer frame while the device was being set up)
    }
    const { startState, calls } = this.#lastFrame;
    this.#lastFrame = undefined;
    await this.setContextState(startState);
    for (const [name, args, call] of calls) {
      await runWithDisplayInternalCall(call, name, () =>
        (this as any)[name](...args),
      );
    }
    await this.show(true, true);
  }

  #frontDrawStack: Function[] = [];
  #rearDrawStack: Function[] = [];
  #drawFrontDrawStack() {
    if (!this.context) {
      return;
    }
    _console.log("drawFrontDrawStack", this.#frontDrawStack);
    this.#context.imageSmoothingEnabled = false;

    this.#save();
    this.#context.resetTransform();
    this.#context.clearRect(0, 0, this.width, this.height);
    this.#restore();

    this.#drawBackground();

    if (this.snapToPalette) {
      this.#drawFrontDrawStackSampled();
    } else {
      this.#frontDrawStack.forEach((callback) => callback());
    }
    if (this.#applyTransparency) {
      this.#applyTransparencyToCanvas();
    }
    this.#dispatchEvent("update", {});
  }
  /**
   * Whether the preview shows the display's pixels: each pixel is lit by what's at its center (not blended with what
   * its edges cover), in its nearest palette color - the only colors the display shows. Off: the canvas's own smoothed
   * drawing (faster)
   */
  snapToPalette = true;
  // the display lights pixel x when point x is in a shape (a shape's start included, its end not). A canvas pixel x
  // covers x to x + 1, and blends what its area covers: so the draw stack is drawn this many times larger, and each
  // pixel takes the color of the small pixel at x, whose center is just after x (so a shape's edge on a whole or half
  // pixel never splits it). Close to the display's pixels on any machine, for 1px lines and thin strokes too
  static #SampleScale = 4;
  #sampleCanvas?: HTMLCanvasElement | OffscreenCanvas;
  #sampleContext?: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  #drawFrontDrawStackSampled() {
    const { width, height } = this.canvas!;
    const scale = DisplayCanvas.#SampleScale;
    const [sampleWidth, sampleHeight] = [width * scale, height * scale];
    if (!this.#sampleCanvas) {
      this.#sampleCanvas =
        typeof OffscreenCanvas != "undefined"
          ? new OffscreenCanvas(sampleWidth, sampleHeight)
          : document.createElement("canvas");
      this.#sampleContext = this.#sampleCanvas.getContext("2d", {
        willReadFrequently: true,
      })! as CanvasRenderingContext2D;
    }
    if (
      this.#sampleCanvas.width != sampleWidth ||
      this.#sampleCanvas.height != sampleHeight
    ) {
      this.#sampleCanvas.width = sampleWidth;
      this.#sampleCanvas.height = sampleHeight;
    }
    const sampleContext = this.#sampleContext! as CanvasRenderingContext2D;
    sampleContext.resetTransform();
    sampleContext.imageSmoothingEnabled = false;
    sampleContext.fillStyle = this.#colorIndexToRgbString(0);
    sampleContext.fillRect(0, 0, sampleWidth, sampleHeight);
    // (display point x at the start of sample pixel x * scale)
    sampleContext.setTransform(scale, 0, 0, scale, 0, 0);

    const context = this.#context;
    this.#context = sampleContext;
    try {
      this.#frontDrawStack.forEach((callback) => callback());
    } finally {
      this.#context = context;
    }

    const samples = sampleContext.getImageData(
      0,
      0,
      sampleWidth,
      sampleHeight,
    ).data;
    const imageData = context.createImageData(width, height);
    const data = imageData.data;
    const palette: DisplayColorRGB[] = [];
    for (let colorIndex = 0; colorIndex < this.numberOfColors; colorIndex++) {
      palette.push(this.#colorIndexToRgb(colorIndex));
    }
    // (most pixels are already a palette color)
    const nearest = new Map<number, DisplayColorRGB>();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const s = (y * scale * sampleWidth + x * scale) * 4;
        const [r, g, b] = [samples[s], samples[s + 1], samples[s + 2]];
        const key = (r << 16) | (g << 8) | b;
        let color = nearest.get(key);
        if (!color) {
          let closestDistance = Infinity;
          for (const paletteColor of palette) {
            const distance =
              (paletteColor.r - r) ** 2 +
              (paletteColor.g - g) ** 2 +
              (paletteColor.b - b) ** 2;
            if (distance < closestDistance) {
              closestDistance = distance;
              color = paletteColor;
            }
          }
          nearest.set(key, color!);
        }
        const i = (y * width + x) * 4;
        data[i] = color!.r;
        data[i + 1] = color!.g;
        data[i + 2] = color!.b;
        data[i + 3] = 255;
      }
    }
    context.putImageData(imageData, 0, 0);
  }
  #applyTransparencyToCanvas() {
    const ctx = this.context;
    const imageData = ctx.getImageData(
      0,
      0,
      this.canvas!.width,
      this.canvas!.height,
    );
    const data = imageData.data;

    const alphaBoost = 1.0; // >1 = more opaque, try 1.1–1.5 for subtlety

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Perceived brightness
      const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
      const alpha = Math.min(255, brightness * alphaBoost);

      // Unpremultiply for clarity
      const scale = alpha > 0 ? 255 / alpha : 0;
      data[i] = Math.min(255, r * scale);
      data[i + 1] = Math.min(255, g * scale);
      data[i + 2] = Math.min(255, b * scale);
      data[i + 3] = alpha;
    }

    ctx.putImageData(imageData, 0, 0);
  }

  #drawBackground() {
    // _console.log("drawBackground");
    this.#save();
    this.#context.resetTransform();
    this.#context.fillStyle = this.#colorIndexToRgbString(0);
    this.#context.fillRect(0, 0, this.width, this.height);
    this.#restore();
  }
  #applyTransparency = false;
  get applyTransparency() {
    return this.#applyTransparency;
  }
  set applyTransparency(newValue) {
    this.#applyTransparency = newValue;
    // _console.log({ applyTransparency: this.applyTransparency });
    this.#drawFrontDrawStack();
  }

  // DEVICE
  #device?: Device;
  get device() {
    return this.#device;
  }
  get deviceDisplayManager() {
    return this.#device?.displayManager;
  }
  get isDeviceClientConnectionType() {
    return this.deviceDisplayManager?.isClientConnectionType;
  }
  #isSettingDevice = false;
  get isSettingDevice() {
    return this.#isSettingDevice;
  }
  set device(newDevice) {
    if (this.#isSettingDevice) {
      _console.error("already setting device");
      return;
    }
    this.#setDevice(newDevice);
  }
  async #setDevice(newDevice?: Device) {
    if (this.#device == newDevice) {
      _console.log("redundant device assignment", newDevice);
      return;
    }

    if (newDevice) {
      _console.assertWithError(
        newDevice.isConnected,
        "device must be connected",
      );
      _console.assertWithError(
        newDevice.isDisplayAvailable,
        "display must have a display",
      );
    }

    _console.log("setDevice", newDevice);

    this.#setIsReady(false);
    if (this.#device) {
      this.#device.displayManager.displayCanvas = undefined;
      removeEventListeners(this.device, this.#boundDeviceEventListeners);
    }
    this.#device = newDevice;
    this.#device!.displayManager.displayCanvas = this;
    this.#device!.displayManager.trimsContextCommands =
      this.#trimsContextCommands;
    addEventListeners(this.#device, this.#boundDeviceEventListeners);
    _console.log("assigned device", this.device);
    // drawn by the page without a draw callback, which may not draw again by itself: the last frame is drawn again
    const drawsLastFrame = Boolean(
      this.device && !this.#drawCallback && this.#lastFrame,
    );
    if (this.device) {
      this.#isSettingDevice = true;
      this.numberOfColors = this.device.numberOfDisplayColors!;
      await this.#updateCanvas(true, false);
      await this.#updateDevice(true, true);
    }
    if (drawsLastFrame) {
      await this.#drawLastFrame();
    } else {
      await this.draw();
    }
    _console.log("finished setting device", newDevice);
    this.#isSettingDevice = false;

    this.#setIsReady(this.device?.isDisplayReady ?? true);
    await this.waitUntilReady();

    if (this.device) {
      this.#dispatchEvent("deviceIsConnected", {
        device: this.device,
        isConnected: this.device!.isConnected,
      });
      this.#dispatchEvent(
        this.device.isConnected ? "deviceConnected" : "deviceNotConnected",
        {
          device: this.device,
        },
      );
    }

    this.#dispatchEvent("device", {
      device: this.device,
    });
  }

  async flushContextCommands() {
    const { isSending } = takeDisplayInternalCall();
    if (this.#device?.isConnected) {
      await callDisplayInternal(
        { isSending },
        this.#device.flushDisplayContextCommands,
      );
    }
    this.#onSentContextCommands();
  }

  // DEVICE EVENTLISTENERS
  #boundDeviceEventListeners: BoundDeviceEventListeners = {
    isConnected: this.#onDeviceIsConnected.bind(this),
    connected: this.#onDeviceConnected.bind(this),
    notConnected: this.#onDeviceNotConnected.bind(this),
    displayReady: this.#onDeviceDisplayReady.bind(this),
    displaySpriteSheetUploadStart:
      this.#onDeviceDisplaySpriteSheetUploadStart.bind(this),
    displaySpriteSheetUploadProgress:
      this.#onDeviceDisplaySpriteSheetUploadProgress.bind(this),
    displaySpriteSheetUploadComplete:
      this.#onDeviceDisplaySpriteSheetUploadComplete.bind(this),
    displayContextCommands: this.#onDeviceDisplayContextCommands.bind(this),
  };
  #onDeviceIsConnected(event: DeviceEventMap["isConnected"]) {
    const { isConnected } = event.message;
    this.#dispatchEvent("deviceIsConnected", {
      device: this.device!,
      isConnected,
    });
  }
  async #onDeviceConnected(event: DeviceEventMap["connected"]) {
    _console.log("device connected");
    await this.#updateCanvas(false);
    await this.#updateDevice(false);
    await this.flushContextCommands();
    this.#dispatchEvent("deviceConnected", { device: this.device! });
    // FIX - messages flushed properly?
  }
  #onDeviceNotConnected(event: DeviceEventMap["notConnected"]) {
    _console.log("device not connected");
    this.#dispatchEvent("deviceNotConnected", { device: this.device! });
    this.#setIsReady(true);
  }
  async #onDeviceDisplayReady(event: DeviceEventMap["displayReady"]) {
    _console.log("device display ready");
    // this.#setIsReady(true)
    // await wait(5); // we need to wait for some reason
    if (!this.#isSettingDevice) {
      this.#setIsReady(true, event.message.drawTime);
    }
  }

  #onDeviceDisplaySpriteSheetUploadStart(
    event: DeviceEventMap["displaySpriteSheetUploadStart"],
  ) {
    const device = event.target;
    const { spriteSheet, spriteSheetName } = event.message;
    this.#dispatchEvent("deviceSpriteSheetUploadStart", {
      device,
      spriteSheet,
      spriteSheetName,
    });
  }
  #onDeviceDisplaySpriteSheetUploadProgress(
    event: DeviceEventMap["displaySpriteSheetUploadProgress"],
  ) {
    const device = event.target;
    const { spriteSheet, spriteSheetName, progress } = event.message;
    this.#dispatchEvent("deviceSpriteSheetUploadProgress", {
      device,
      spriteSheet,
      spriteSheetName,
      progress,
    });
  }
  #onDeviceDisplaySpriteSheetUploadComplete(
    event: DeviceEventMap["displaySpriteSheetUploadComplete"],
  ) {
    const device = event.target;
    const { spriteSheet, spriteSheetName, success } = event.message;
    _console.log(
      "displaySpriteSheetUploadComplete",
      success,
      spriteSheet,
      spriteSheetName,
    );
    this.#dispatchEvent("deviceSpriteSheetUploadComplete", {
      device,
      spriteSheet,
      spriteSheetName,
      success,
    });
  }
  async #onDeviceDisplayContextCommands(
    event: DeviceEventMap["displayContextCommands"],
  ) {
    const { displayContextCommands } = event.message;
    _console.log("onDeviceDisplayContextCommands", displayContextCommands);
    // like the device: colors sent with a show change when it's ready (with the frame), colors sent without one now.
    // A message without colors (eg the first part of a frame) changes none
    const types = displayContextCommands.map((command) => command.type);
    if (types.includes("show") || types.includes("clear")) {
      return;
    }
    this.#onSentContextCommands(
      types.some((type) =>
        DisplayPaletteCommandTypes.includes(type as DisplayPaletteCommandType),
      ),
    );
  }

  #onSentContextCommands(flushPalette = true) {
    let redraw = false;
    if (flushPalette) {
      redraw = this.#flushColors() || redraw;
      redraw = this.#flushOpacities() || redraw;
    }
    redraw = this.#flushBrightness() || redraw; // (each flushed, even once one has)
    _console.log("onSentContextCommands", { redraw });
    if (redraw) {
      this.#drawFrontDrawStack();
    }
  }

  async #updateDevice(sendImmediately?: boolean, updateSelf?: boolean) {
    await this.#updateDeviceColors(false, updateSelf);
    await this.#updateDeviceOpacity(false, updateSelf);
    await this.#updateDeviceContextState(false, false, updateSelf);
    await this.#updateDeviceBrightness(false, updateSelf);
    await this.#updateDeviceDrawCallback(false); // favor the displayManager over the device
    await this.#updateDeviceSpriteSheets(updateSelf);
    await this.#updateDeviceSelectedSpriteSheet(false, false, updateSelf);
    _console.log("deviceUpdated");
    if (sendImmediately) {
      await this.flushContextCommands();
    }
    this.#dispatchEvent("deviceUpdated", { device: this.device! });
  }

  // NUMBER OF COLORS
  #numberOfColors: number = 0;
  get numberOfColors() {
    return this.#numberOfColors;
  }
  set numberOfColors(newNumberOfColors) {
    if (this.#numberOfColors == newNumberOfColors) {
      return;
    }

    this.#numberOfColors = newNumberOfColors;
    // _console.log({ numberOfColors: this.numberOfColors });

    this.#colors = getDefaultColors(this.numberOfColors);
    this.#opacities = new Array(this.numberOfColors).fill(1);
    this.contextState.bitmapColorIndices = getDefaultColorIndices(
      this.numberOfColors,
    );
    this.contextState.spriteColorIndices = getDefaultColorIndices(
      this.numberOfColors,
    );

    this.#dispatchEvent("numberOfColors", {
      numberOfColors: this.numberOfColors,
    });
  }

  // COLORS
  assertValidColorIndex(colorIndex: number) {
    _console.assertRangeWithError(
      "colorIndex",
      colorIndex,
      0,
      this.numberOfColors - 1,
    );
  }
  #pendingColors: string[] = [];
  #setColor(colorIndex: number, colorHex: string) {
    this.#pendingColors[colorIndex] = colorHex;
  }
  #colors: string[] = [];
  get colors() {
    return this.#colors;
  }
  #flushColors() {
    if (this.#pendingColors.length == 0) {
      return false;
    }
    this.#pendingColors.forEach((colorHex, colorIndex) => {
      this.#colors[colorIndex] = colorHex;
      const color = hexToRGB(colorHex);
      this.#dispatchEvent("color", { colorIndex, colorHex, color });
    });
    this.#pendingColors.length = 0;
    _console.log("flushColors");
    return true;
  }
  #resetColors() {
    this.#colors = getDefaultColors(this.numberOfColors);
    this.#pendingColors.length = 0;
  }
  async #updateDeviceColors(sendImmediately?: boolean, updateSelf?: boolean) {
    if (!this.device?.isConnected) {
      return;
    }
    for (const [colorIndex, color] of this.colors.entries()) {
      _console.log("updating color", {
        colorIndex,
        color,
        sendImmediately,
        updateSelf,
      });

      if (updateSelf) {
        await callDisplayInternal(
          { isSending: false },
          this.setColor,
          colorIndex,
          this.deviceDisplayManager!.colors[colorIndex],
          false,
        );
      } else {
        await callDisplayInternal(
          { isSending: false, displayCanvas: this },
          this.deviceDisplayManager!.setColor,
          colorIndex,
          color,
          false,
        );
      }
    }
    if (sendImmediately) {
      await this.flushContextCommands();
    }
  }

  // OPACITIES
  #opacities: number[] = [];
  get opacities() {
    return this.#opacities;
  }
  #pendingOpacities: number[] = [];
  #setColorOpacity(colorIndex: number, opacity: number) {
    this.#pendingOpacities[colorIndex] = opacity;
  }
  #flushOpacities() {
    if (this.#pendingOpacities.length == 0) {
      return false;
    }
    this.#pendingOpacities.forEach((opacity, colorIndex) => {
      this.#opacities[colorIndex] = opacity;
      this.#dispatchEvent("colorOpacity", { colorIndex, opacity });
    });
    this.#pendingOpacities.length = 0;
    _console.log("flushOpacities");
    return true;
  }
  #resetOpacities() {
    this.#opacities.length = 0;
    this.#pendingOpacities.length = 0;
  }

  async #updateDeviceOpacity(
    sendImmediately?: boolean,
    updateSelf?: boolean,
    isSending?: boolean,
  ) {
    if (!this.device?.isConnected) {
      return;
    }
    for (const [colorIndex, opacity] of this.#opacities.entries()) {
      if (updateSelf) {
        await callDisplayInternal(
          { isSending: false },
          this.setColorOpacity,
          colorIndex,
          this.deviceDisplayManager!.opacities[colorIndex],
          false,
        );
      } else {
        await callDisplayInternal(
          { isSending: false, displayCanvas: this },
          this.deviceDisplayManager!.setColorOpacity,
          colorIndex,
          opacity,
          false,
        );
      }
    }
    if (sendImmediately) {
      await callDisplayInternal({ isSending }, this.flushContextCommands);
    }
  }

  // CONEXT STATE
  #contextStateHelper = new DisplayContextStateHelper();
  get contextState() {
    return this.#contextStateHelper.state;
  }
  serializeContextState(other?: PartialDisplayContextState) {
    return this.#contextStateHelper.serialize(this, this.numberOfColors, other);
  }
  #onContextStateUpdate(differences: DisplayContextStateKey[]) {
    if (differences.length == 0) {
      return;
    }
    this.#dispatchEvent("contextState", {
      contextState: this.contextState,
      differences,
    });
  }
  #resetContextState(
    keepColorIndices?: boolean,
    keepSpriteColorIndices?: boolean,
  ) {
    _console.log("resetContextState", {
      keepColorIndices,
      keepSpriteColorIndices,
    });
    const differences = this.#contextStateHelper.reset(
      this.numberOfColors,
      keepColorIndices,
      keepSpriteColorIndices,
    );
    _console.log("resetContextState differences", differences);
    return differences;
  }
  async #updateDeviceContextState(
    sendImmediately?: boolean,
    isSending?: boolean,
    updateSelf?: boolean,
  ) {
    if (!this.device?.isConnected) {
      return;
    }
    _console.log("updateDeviceContextState", { sendImmediately, updateSelf });

    if (updateSelf) {
      await this.setContextState(
        this.deviceDisplayManager!.contextState,
        sendImmediately,
      );
    } else {
      if (this.deviceDisplayManager) {
        await callDisplayInternal(
          { isSending, displayCanvas: this },
          this.deviceDisplayManager.setContextState,
          this.contextState,
          sendImmediately,
        );
      }
    }
  }

  @ForwardToDeviceIfClient
  async show(
    sendImmediately = true,
    waitUntilReady?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("showDisplay", { sendImmediately, waitUntilReady });

    const drawWeight = this.#takeFrameDrawWeight();
    this.#lastFrameDrawWeight = drawWeight;
    this.#frontDrawStack = this.#rearDrawStack.slice();
    this.#rearDrawStack.length = 0;
    this.#endRecordedFrame();

    this.#setIsReady(false);

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.show,
        sendImmediately,
        waitUntilReady,
      );
    } else {
      await this.#waitSimulatedLatency(drawWeight);
      if (this.device) {
        return;
      }
      this.#setIsReady(true);
    }
  }

  // SIMULATED LATENCY (no device connected)
  #simulatedLatency: Required<DisplaySimulatedLatency> = {
    ...DisplaySimulatedLatencyPresets.legacy,
  };
  /**
   * How long show()/clear() take to become ready when no device is connected, to mimic a real device.
   * A preset name ("none", "fast", "frame", "slow") or your own values; set processorSpeed to make the
   * per-draw cost faster (2 = twice as fast) or slower (0.5 = half as fast).
   */
  get simulatedLatency(): Required<DisplaySimulatedLatency> {
    return this.#simulatedLatency;
  }
  set simulatedLatency(
    newSimulatedLatency:
      | DisplaySimulatedLatencyPreset
      | DisplaySimulatedLatency,
  ) {
    const values =
      typeof newSimulatedLatency == "string"
        ? DisplaySimulatedLatencyPresets[newSimulatedLatency]
        : newSimulatedLatency;
    _console.assertWithError(values, `unknown preset "${newSimulatedLatency}"`);
    this.#simulatedLatency = {
      ...DisplaySimulatedLatencyPresets.none,
      ...values,
    };
    _console.log("simulatedLatency", this.#simulatedLatency);
  }
  /** shortcut for simulatedLatency.processorSpeed */
  get processorSpeed() {
    return this.#simulatedLatency.processorSpeed;
  }
  set processorSpeed(newProcessorSpeed: number) {
    _console.assertWithError(
      newProcessorSpeed > 0,
      `processorSpeed must be > 0 (got ${newProcessorSpeed})`,
    );
    this.#simulatedLatency = {
      ...this.#simulatedLatency,
      processorSpeed: newProcessorSpeed,
    };
  }
  /** @deprecated use simulatedLatency = { baseMs } */
  get interval() {
    return this.#simulatedLatency.baseMs;
  }
  /** @deprecated use simulatedLatency = { baseMs } */
  set interval(newInterval) {
    this.simulatedLatency = { baseMs: newInterval };
  }
  // weight of the draws since the last show() (see DisplayDrawWeight.ts): 1 ≈ a 32x32 filled rectangle
  #frameDrawWeight = 0;
  #lastFrameDrawWeight = 0;
  /** the summed weight of the draws in the last frame shown (1 ≈ a 32x32 filled rectangle) */
  get lastFrameDrawWeight() {
    return this.#lastFrameDrawWeight;
  }
  #addDrawWeight(
    input: DisplayDrawWeightInput,
    contextState: DisplayContextState = this.contextState,
  ) {
    // also computed with a device connected, to compare against its real drawTime when tuning simulatedLatency
    this.#frameDrawWeight += getDrawWeight(
      input,
      contextState,
      { width: this.width, height: this.height },
      this.#isDrawingSprite || this.#isDrawingBlankSprite,
    );
  }
  #addSpritesDrawWeight(
    spriteLines: DisplaySpriteLines,
    contextState: DisplayContextState,
  ) {
    const numberOfSprites = spriteLines
      .flat()
      .reduce(
        (sum, subLine) =>
          sum +
          subLine.spriteNames.filter((spriteName) => !isSpriteOp(spriteName))
            .length,
        0,
      );
    if (numberOfSprites == 0) {
      return;
    }
    const { size } = getSpriteLinesMetrics(
      spriteLines,
      this.#spriteSheets,
      contextState,
    );
    // each sprite is sent on its own: one sprite's worth of overhead each, plus the pixels of the whole block
    this.#addDrawWeight({
      type: "sprite",
      width: size.width,
      height: size.height,
    });
    for (let i = 1; i < numberOfSprites; i++) {
      this.#addDrawWeight({ type: "sprite", width: 0, height: 0 });
    }
  }
  #takeFrameDrawWeight() {
    const weight = this.#frameDrawWeight;
    this.#frameDrawWeight = 0;
    return weight;
  }
  #lastSimulatedLatency = 0;
  /** the latency of the last show()/clear() without a device, in ms */
  get lastSimulatedLatency() {
    return this.#lastSimulatedLatency;
  }
  #getSimulatedLatency(drawWeight: number) {
    const { baseMs, perDrawMs, processorSpeed, jitterMs, refreshRate } =
      this.#simulatedLatency;
    const start = performance.now();
    let latency =
      baseMs +
      (drawWeight * perDrawMs) / processorSpeed +
      Math.random() * jitterMs;
    if (refreshRate > 0) {
      // the new frame only appears at the next display refresh (on a clock that keeps running between frames)
      const period = 1000 / refreshRate;
      const readyAt = start + latency;
      latency = Math.ceil(readyAt / period) * period - start;
    }
    return Math.max(0, latency);
  }
  async #waitSimulatedLatency(drawWeight: number) {
    const latency = this.#getSimulatedLatency(drawWeight);
    this.#lastSimulatedLatency = latency;
    this.#lastFrameDrawWeight = drawWeight;
    _console.log(
      `simulated latency ${latency.toFixed(1)}ms (draw weight ${drawWeight.toFixed(2)})`,
    );
    if (latency > 0) {
      await wait(latency);
    }
  }

  #isReady = true;
  get isReady() {
    return this.#isReady && !this.#isSettingDevice;
  }
  #showRequestTime = 0;
  #lastReadyTime = 0;
  #lastDrawTime = 0;
  /** ms from the last show()/clear() to it being ready (the device's latency, or the simulated one) */
  get lastDrawTime() {
    return this.#lastDrawTime;
  }
  #setIsReady(isReady: boolean, deviceDrawTime?: number) {
    if (this.#isSettingDevice) {
      return;
    }
    if (!isReady && this.#isReady) {
      this.#showRequestTime = performance.now();
    }
    this.#isReady = isReady;
    _console.log({ isReady: this.#isReady });
    if (this.#isReady) {
      const now = performance.now();
      const drawTime =
        deviceDrawTime ??
        (this.#showRequestTime ? now - this.#showRequestTime : 0);
      const frameInterval = this.#lastReadyTime ? now - this.#lastReadyTime : 0;
      this.#lastReadyTime = now;
      this.#lastDrawTime = drawTime;
      this.#onSentContextCommands();
      this.#drawFrontDrawStack();
      this.#dispatchEvent("ready", {
        drawTime,
        frameInterval,
        isSimulated: deviceDrawTime == undefined,
      });
    }
  }
  async waitUntilReady() {
    if (this.isReady) {
      return;
    }
    await this.waitForEvent("ready");
  }

  @ForwardToDeviceIfClient
  async clear(
    sendImmediately = true,
    waitUntilReady?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("clearDisplay", {
      sendImmediately,
      waitUntilReady,
      isSending,
    });

    this.#frontDrawStack.length = 0;
    this.#rearDrawStack.length = 0;

    this.#setIsReady(false);
    this.#save();
    this.#context.resetTransform();
    this.#context.clearRect(0, 0, this.width, this.height);
    this.#restore();
    this.#drawBackground();

    this.#isDrawingBlankSprite = false;

    // (with no device: what was drawn so far is cleared away, so the last frame is a blank display)
    if (!this.device?.isConnected && !this.#ignoreDevice) {
      this.#frameCalls = [];
      this.#frameStartState = structuredClone(this.contextState);
      this.#lastFrame = {
        startState: this.#frameStartState,
        calls: [["clear", [sendImmediately, waitUntilReady], { isSending }]],
      };
    }

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.clear,
        sendImmediately,
        waitUntilReady,
      );
    } else {
      this.#takeFrameDrawWeight(); // cleared: nothing drawn is shown
      await this.#waitSimulatedLatency(0);
      if (this.device) {
        return;
      }
      this.#setIsReady(true);
    }
  }

  @ForwardToDeviceIfClient
  async setColor(
    colorIndex: number,
    color: DisplayColorRGBOrString,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    this.assertValidColorIndex(colorIndex);

    if (typeof color == "string") {
      color = stringToRGB(color);
    } else {
      color = color;
    }
    assertValidColor(color);

    const colorHex = rgbToHex(color);
    if (this.colors[colorIndex] == colorHex) {
      _console.log(`redundant color #${colorIndex} ${colorHex}`);
      return;
    }

    _console.log(`setting color #${colorIndex}`, color);
    this.#setColor(colorIndex, colorHex);

    this.#recordFrameCall("setColor", [
      colorIndex,
      color,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setColor,
        colorIndex,
        color,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  serializeColors(other?: string[]): DisplayContextCommand[] {
    return serializeColors(this, other);
  }

  @ForwardToDeviceIfClient
  async setColorOpacity(
    colorIndex: number,
    opacity: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    this.assertValidColorIndex(colorIndex);
    assertValidOpacity(opacity);
    if (
      Math.floor(255 * this.#opacities[colorIndex]) == Math.floor(255 * opacity)
    ) {
      // _console.log(`redundant opacity #${colorIndex} ${opacity}`);
      return;
    }
    this.#setColorOpacity(colorIndex, opacity);
    this.#recordFrameCall("setColorOpacity", [
      colorIndex,
      opacity,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setColorOpacity,
        colorIndex,
        opacity,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  @ForwardToDeviceIfClient
  async setOpacity(
    opacity: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidOpacity(opacity);
    this.#recordFrameCall("setOpacity", [opacity, sendImmediately], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setOpacity,
        opacity,
        sendImmediately,
      );
    }
    this.#opacities.forEach((_, colorIndex) => {
      this.#setColorOpacity(colorIndex, opacity);
    });
  }
  serializeOpacities(other?: number[]): DisplayContextCommand[] {
    return serializeOpacities(this, other);
  }

  // CONTEXT COMMANDS
  #contextStack: DisplayContextState[] = [];
  #saveContext(sendImmediately?: boolean, isSending?: boolean) {
    _console.log("#saveContext", { sendImmediately, isSending });
    const savedContext = structuredClone(this.contextState);
    this.#contextStack.push(savedContext);
    _console.log("#savedContext", savedContext, {
      "#contextStack.length": this.#contextStack.length,
    });
  }
  @ForwardToDeviceIfClient
  async saveContext(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("saveContext");
    this.#saveContext(sendImmediately, isSending);

    if (this.device?.isConnected && !this.#ignoreDevice) {
      // (nothing is sent: the state is kept here, and restoreContext sets what changed since)
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #restoreContext(sendImmediately?: boolean, isSending?: boolean) {
    _console.log("#restoreContext", { sendImmediately, isSending });

    const restoredContext = this.#contextStack.pop();
    if (!restoredContext) {
      _console.warn("#contextStack empty");
      return [];
    }
    _console.log("#restoredContext", restoredContext, {
      "#contextStack.length": this.#contextStack.length,
    });
    const differences = this.#contextStateHelper.update(restoredContext);
    _console.log("restoreContext differences", differences);
    return differences;
  }
  @ForwardToDeviceIfClient
  async restoreContext(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("restoreContext", { sendImmediately, isSending });
    const differences = this.#restoreContext(sendImmediately);

    // (sent as the state restored to: the device has no context stack)
    this.#recordFrameCall("setContextState", [
      structuredClone(this.contextState),
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      if (true) {
        this.#updateDeviceContextState(sendImmediately, isSending);
      } else {
        await callDisplayInternal(
          { isSending, displayCanvas: this },
          this.deviceDisplayManager!.restoreContext,
          sendImmediately,
        );
      }
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }

    this.#onContextStateUpdate(differences);
  }
  #clearContext(isSending?: boolean) {
    _console.log("#clearContext", { isSending });
    const differences = this.#resetContextState(
      true,
      this.#isDrawingSprite || this.#isDrawingBlankSprite, // FIX?
    );
    return differences;
  }
  @ForwardToDeviceIfClient
  async clearContext(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("clearContext", { sendImmediately, isSending });
    const differences = this.#clearContext(isSending);
    if (differences.length == 0) {
      _console.log("no need to clear context - skipping");
      return;
    }

    this.#recordFrameCall("clearContext", [sendImmediately], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      if (false) {
        this.#updateDeviceContextState(sendImmediately, isSending);
      } else {
        await callDisplayInternal(
          { isSending, displayCanvas: this },
          this.deviceDisplayManager!.clearContext,
          sendImmediately,
        );
      }
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }

    this.#onContextStateUpdate(differences);
  }

  @ForwardToDeviceIfClient
  async selectBackgroundColor(
    backgroundColorIndex: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    this.assertValidColorIndex(backgroundColorIndex);
    const differences = this.#contextStateHelper.update({
      backgroundColorIndex,
    });

    this.#recordFrameCall("selectBackgroundColor", [
      backgroundColorIndex,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.selectBackgroundColor,
        backgroundColorIndex,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async selectFillColor(
    fillColorIndex: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("selectFillColor", {
      fillColorIndex,
      sendImmediately,
      isSending,
    });
    this.assertValidColorIndex(fillColorIndex);
    const differences = this.#contextStateHelper.update({
      fillColorIndex,
    });

    this.#recordFrameCall("selectFillColor", [
      fillColorIndex,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.selectFillColor,
        fillColorIndex,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async selectLineColor(
    lineColorIndex: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    this.assertValidColorIndex(lineColorIndex);
    const differences = this.#contextStateHelper.update({
      lineColorIndex,
    });

    _console.log("selectLineColor", {
      lineColorIndex,
      sendImmediately,
      isSending,
    });

    this.#recordFrameCall("selectLineColor", [
      lineColorIndex,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.selectLineColor,
        lineColorIndex,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async setIgnoreFill(
    ignoreFill: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("setIgnoreFill", { ignoreFill, sendImmediately, isSending });
    const differences = this.#contextStateHelper.update({
      ignoreFill,
    });

    this.#recordFrameCall("setIgnoreFill", [
      ignoreFill,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setIgnoreFill,
        ignoreFill,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async setIgnoreLine(
    ignoreLine: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      ignoreLine,
    });

    this.#recordFrameCall("setIgnoreLine", [
      ignoreLine,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setIgnoreLine,
        ignoreLine,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  /**
   * Fill each shape's box with the background color (selectBackgroundColor) before drawing it. For text (drawSprites,
   * drawSpriteText) the box is the whole text block: as wide as its widest line, as tall as its lines, eg a highlight
   * or label behind it. Not inside a sprite (startSprite...endSprite): there, draw a rectangle behind the text instead.
   *
   * Text on a color: glyphs from fontToSpriteSheet draw their holes (the inside of "o", "d") in their color 0, which is
   * the display's background (slot 0) unless mapped. Outside a sprite, each draw also replaces the box it covers, so
   * text over a shape needs setFillBackground(true) with the shape's slot as its background color, and its color 0
   * mapped to that slot too (selectSpriteColor(0, slot)). Inside a sprite (startSprite...endSprite) shapes layer, so
   * just map color 0. Text directly over an image or gradient keeps flat-colored holes
   * @example setColor(2, "#2050c0"); selectBackgroundColor(2); setFillBackground(true); selectSpriteColor(0, 2)
   */
  @ForwardToDeviceIfClient
  async setFillBackground(
    fillBackground: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      fillBackground,
    });

    this.#recordFrameCall("setFillBackground", [
      fillBackground,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setFillBackground,
        fillBackground,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async setFillRule(
    fillRule: DisplayFillRule,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidFillRule(fillRule);
    const differences = this.#contextStateHelper.update({
      fillRule,
    });

    this.#recordFrameCall("setFillRule", [
      fillRule,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setFillRule,
        fillRule,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  assertValidLineWidth(lineWidth: number) {
    _console.assertRangeWithError(
      "lineWidth",
      lineWidth,
      0,
      Math.max(this.width, this.height),
    );
  }
  @ForwardToDeviceIfClient
  async setLineWidth(
    lineWidth: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    this.assertValidLineWidth(lineWidth);
    const differences = this.#contextStateHelper.update({
      lineWidth,
    });

    this.#recordFrameCall("setLineWidth", [
      lineWidth,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setLineWidth,
        lineWidth,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async setAlignment(
    alignmentDirection: DisplayAlignmentDirection,
    alignment: DisplayAlignment,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.assertEnumWithError(
      DisplayAlignmentDirections,
      alignmentDirection,
    );
    const alignmentCommand =
      DisplayAlignmentDirectionToCommandType[alignmentDirection];
    const alignmentKey =
      DisplayAlignmentDirectionToStateKey[alignmentDirection];
    const differences = this.#contextStateHelper.update({
      [alignmentKey]: alignment,
    });

    // _console.log({
    //   alignmentKey,
    //   alignment,
    //   differences,
    // });

    // _console.log({ [cropCommand]: crop });
    this.#recordFrameCall("setAlignment", [
      alignmentDirection,
      alignment,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setAlignment,
        alignmentDirection,
        alignment,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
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
  @ForwardToDeviceIfClient
  async resetAlignment(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      verticalAlignment: DefaultDisplayContextState.verticalAlignment,
      horizontalAlignment: DefaultDisplayContextState.horizontalAlignment,
    });

    this.#recordFrameCall("resetAlignment", [sendImmediately], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.resetAlignment,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }

  @ForwardToDeviceIfClient
  async setRotation(
    rotation: number,
    isRadians: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    rotation = isRadians ? rotation : degToRad(rotation);
    rotation = normalizeRadians(rotation);
    // _console.log({ rotation });
    isRadians = true;

    const differences = this.#contextStateHelper.update({
      rotation,
    });

    this.#recordFrameCall("setRotation", [
      rotation,
      isRadians,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setRotation,
        rotation,
        isRadians,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async clearRotation(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      rotation: 0,
    });

    this.#recordFrameCall("clearRotation", [sendImmediately], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.clearRotation,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async setSegmentStartCap(
    segmentStartCap: DisplaySegmentCap,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidSegmentCap(segmentStartCap);
    const differences = this.#contextStateHelper.update({
      segmentStartCap,
    });

    // _console.log({ segmentStartCap });
    this.#recordFrameCall("setSegmentStartCap", [
      segmentStartCap,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSegmentStartCap,
        segmentStartCap,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async setSegmentEndCap(
    segmentEndCap: DisplaySegmentCap,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidSegmentCap(segmentEndCap);
    const differences = this.#contextStateHelper.update({
      segmentEndCap,
    });

    // _console.log({ segmentEndCap });
    this.#recordFrameCall("setSegmentEndCap", [
      segmentEndCap,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSegmentEndCap,
        segmentEndCap,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async setSegmentCap(
    segmentCap: DisplaySegmentCap,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidSegmentCap(segmentCap);
    const differences = this.#contextStateHelper.update({
      segmentStartCap: segmentCap,
      segmentEndCap: segmentCap,
    });

    // _console.log({ segmentCap });
    this.#recordFrameCall("setSegmentCap", [
      segmentCap,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSegmentCap,
        segmentCap,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async setSegmentStartRadius(
    segmentStartRadius: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      segmentStartRadius,
    });

    // _console.log({ segmentStartRadius });
    this.#recordFrameCall("setSegmentStartRadius", [
      segmentStartRadius,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSegmentStartRadius,
        segmentStartRadius,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async setSegmentEndRadius(
    segmentEndRadius: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      segmentEndRadius,
    });

    // _console.log({ segmentEndRadius });
    this.#recordFrameCall("setSegmentEndRadius", [
      segmentEndRadius,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSegmentEndRadius,
        segmentEndRadius,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  // START
  @ForwardToDeviceIfClient
  async setSegmentRadius(
    segmentRadius: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      segmentStartRadius: segmentRadius,
      segmentEndRadius: segmentRadius,
    });

    // _console.log({ segmentRadius });
    this.#recordFrameCall("setSegmentRadius", [
      segmentRadius,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSegmentRadius,
        segmentRadius,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  @ForwardToDeviceIfClient
  async setCrop(
    cropDirection: DisplayCropDirection,
    crop: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.assertEnumWithError(DisplayCropDirections, cropDirection);
    crop = Math.max(0, crop);
    const cropKey = DisplayCropDirectionToStateKey[cropDirection];
    const differences = this.#contextStateHelper.update({
      [cropKey]: crop,
    });

    this.#recordFrameCall("setCrop", [
      cropDirection,
      crop,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setCrop,
        cropDirection,
        crop,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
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
  @ForwardToDeviceIfClient
  async clearCrop(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      cropTop: 0,
      cropRight: 0,
      cropBottom: 0,
      cropLeft: 0,
    });

    this.#recordFrameCall("clearCrop", [sendImmediately], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.clearCrop,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }

  @ForwardToDeviceIfClient
  async setRotationCrop(
    cropDirection: DisplayCropDirection,
    crop: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.assertEnumWithError(DisplayCropDirections, cropDirection);
    const cropCommand =
      DisplayRotationCropDirectionToCommandType[cropDirection];
    const cropKey = DisplayRotationCropDirectionToStateKey[cropDirection];
    const differences = this.#contextStateHelper.update({
      [cropKey]: crop,
    });

    // _console.log({ [cropCommand]: crop });
    this.#recordFrameCall("setRotationCrop", [
      cropDirection,
      crop,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setRotationCrop,
        cropDirection,
        crop,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  async setRotationCropTop(
    rotationCropTop: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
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
  @ForwardToDeviceIfClient
  async clearRotationCrop(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      rotationCropTop: 0,
      rotationCropRight: 0,
      rotationCropBottom: 0,
      rotationCropLeft: 0,
    });

    this.#recordFrameCall("clearRotationCrop", [sendImmediately], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.clearRotationCrop,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }

  get bitmapColorIndices() {
    return this.contextState.bitmapColorIndices;
  }
  get bitmapColors() {
    return this.bitmapColorIndices.map((colorIndex) => this.colors[colorIndex]);
  }
  @ForwardToDeviceIfClient
  async selectBitmapColor(
    bitmapColorIndex: number,
    colorIndex: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    this.assertValidColorIndex(bitmapColorIndex);
    const bitmapColorIndices = this.contextState.bitmapColorIndices.slice();
    bitmapColorIndices[bitmapColorIndex] = colorIndex;
    const differences = this.#contextStateHelper.update({
      bitmapColorIndices,
    });

    // _console.log({ bitmapColorIndex, colorIndex });

    this.#recordFrameCall("selectBitmapColor", [
      bitmapColorIndex,
      colorIndex,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.selectBitmapColor,
        bitmapColorIndex,
        colorIndex,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }

  @ForwardToDeviceIfClient
  async selectBitmapColors(
    bitmapColorPairs: DisplayBitmapColorPair[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.assertRangeWithError(
      "bitmapColors",
      bitmapColorPairs.length,
      1,
      this.numberOfColors,
    );
    const bitmapColorIndices = this.contextState.bitmapColorIndices.slice();
    bitmapColorPairs.forEach(({ bitmapColorIndex, colorIndex }) => {
      this.assertValidColorIndex(bitmapColorIndex);
      this.assertValidColorIndex(colorIndex);
      bitmapColorIndices[bitmapColorIndex] = colorIndex;
    });

    const differences = this.#contextStateHelper.update({
      bitmapColorIndices,
    });

    this.#recordFrameCall("selectBitmapColors", [
      bitmapColorPairs,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.selectBitmapColors,
        bitmapColorPairs,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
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
  async setBitmapColorOpacity(
    bitmapColorIndex: number,
    opacity: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal(
      { isSending },
      this.setColorOpacity,
      this.bitmapColorIndices[bitmapColorIndex],
      opacity,
      sendImmediately,
    );
  }

  @ForwardToDeviceIfClient
  async setBitmapScaleDirection(
    direction: DisplayScaleDirection,
    bitmapScale: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    bitmapScale = clamp(bitmapScale, minDisplayScale, maxDisplayScale);
    bitmapScale = roundScale(bitmapScale);
    //_console.log({ bitmapScale });
    const newState: PartialDisplayContextState = {};
    switch (direction) {
      case "all":
        newState.bitmapScaleX = bitmapScale;
        newState.bitmapScaleY = bitmapScale;
        break;
      case "x":
        newState.bitmapScaleX = bitmapScale;
        break;
      case "y":
        newState.bitmapScaleY = bitmapScale;
        break;
    }
    const differences = this.#contextStateHelper.update(newState);

    this.#recordFrameCall("setBitmapScaleDirection", [
      direction,
      bitmapScale,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setBitmapScaleDirection,
        direction,
        bitmapScale,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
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
  @ForwardToDeviceIfClient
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
  @ForwardToDeviceIfClient
  async resetBitmapScale(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      bitmapScaleX: 1,
      bitmapScaleY: 1,
    });

    this.#recordFrameCall("resetBitmapScale", [sendImmediately], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.resetBitmapScale,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }

  get spriteColorIndices() {
    return this.contextState.spriteColorIndices;
  }
  get spriteColors() {
    return this.spriteColorIndices.map((colorIndex) => this.colors[colorIndex]);
  }
  get spriteBitmapColorIndices() {
    return this.bitmapColorIndices.map(
      (colorIndex) => this.spriteColorIndices[colorIndex],
    );
  }
  get spriteBitmapColors() {
    return this.spriteBitmapColorIndices.map(
      (colorIndex) => this.colors[colorIndex],
    );
  }
  @ForwardToDeviceIfClient
  async selectSpriteColor(
    spriteColorIndex: number,
    colorIndex: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    this.assertValidColorIndex(spriteColorIndex);
    const spriteColorIndices = this.contextState.spriteColorIndices.slice();
    if (this.#isDrawingBlankSprite) {
      spriteColorIndices[spriteColorIndex] =
        this.#blankSpriteColorIndices![colorIndex];
    } else {
      spriteColorIndices[spriteColorIndex] = colorIndex;
    }
    const differences = this.#contextStateHelper.update({
      spriteColorIndices,
    });

    _console.log({ spriteColorIndex, colorIndex });
    _console.log("spriteColorIndices", spriteColorIndices);

    this.#recordFrameCall("selectSpriteColor", [
      spriteColorIndex,
      colorIndex,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.selectSpriteColor,
        spriteColorIndex,
        colorIndex,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }

  @ForwardToDeviceIfClient
  async selectSpriteColors(
    spriteColorPairs: DisplaySpriteColorPair[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.assertRangeWithError(
      "spriteColors",
      spriteColorPairs.length,
      1,
      this.numberOfColors,
    );
    const spriteColorIndices = this.contextState.spriteColorIndices.slice();
    spriteColorPairs.forEach(({ spriteColorIndex, colorIndex }) => {
      this.assertValidColorIndex(spriteColorIndex);
      this.assertValidColorIndex(colorIndex);
      // FIX
      if (this.#isDrawingBlankSprite) {
        spriteColorIndices[spriteColorIndex] =
          this.#blankSpriteColorIndices![colorIndex];
      } else {
        spriteColorIndices[spriteColorIndex] = colorIndex;
      }
    });

    const differences = this.#contextStateHelper.update({
      spriteColorIndices,
    });

    this.#recordFrameCall("selectSpriteColors", [
      spriteColorPairs,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.selectSpriteColors,
        spriteColorPairs,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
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
  async setSpriteColorOpacity(
    spriteColorIndex: number,
    opacity: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal(
      { isSending },
      this.setColorOpacity,
      this.spriteColorIndices[spriteColorIndex],
      opacity,
      sendImmediately,
    );
  }

  @ForwardToDeviceIfClient
  async resetSpriteColors(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    const spriteColorIndices = getDefaultColorIndices(this.numberOfColors);
    const differences = this.#contextStateHelper.update({
      spriteColorIndices,
    });

    this.#recordFrameCall("resetSpriteColors", [sendImmediately], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.resetSpriteColors,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }

  @ForwardToDeviceIfClient
  async setSpriteScaleDirection(
    direction: DisplayScaleDirection,
    spriteScale: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    spriteScale = clamp(spriteScale, minDisplayScale, maxDisplayScale);
    spriteScale = roundScale(spriteScale);
    const newState: PartialDisplayContextState = {};
    switch (direction) {
      case "all":
        newState.spriteScaleX = spriteScale;
        newState.spriteScaleY = spriteScale;
        break;
      case "x":
        newState.spriteScaleX = spriteScale;
        break;
      case "y":
        newState.spriteScaleY = spriteScale;
        break;
    }
    const differences = this.#contextStateHelper.update(newState);

    this.#recordFrameCall("setSpriteScaleDirection", [
      direction,
      spriteScale,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSpriteScaleDirection,
        direction,
        spriteScale,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }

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
  @ForwardToDeviceIfClient
  async resetSpriteScale(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    const differences = this.#contextStateHelper.update({
      spriteScaleX: 1,
      spriteScaleY: 1,
    });

    this.#recordFrameCall("resetSpriteScale", [sendImmediately], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.resetSpriteScale,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }

  /**
   * The distance between lines of sprites (px). 0 (the default): each drawSprites uses its sheets' own line height,
   * applied and put back for that draw (a few bytes per frame). Set it once to avoid that for text drawn every frame
   */
  @ForwardToDeviceIfClient
  async setSpritesLineHeight(
    spritesLineHeight: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    spritesLineHeight = Math.round(spritesLineHeight);
    this.assertValidLineWidth(spritesLineHeight);
    const differences = this.#contextStateHelper.update({
      spritesLineHeight,
    });

    _console.log("setSpritesLineHeight", {
      spritesLineHeight,
      sendImmediately,
      isSending,
      differences,
    });

    this.#recordFrameCall("setSpritesLineHeight", [
      spritesLineHeight,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSpritesLineHeight,
        spritesLineHeight,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }

  @ForwardToDeviceIfClient
  async setSpritesDirectionGeneric(
    direction: DisplayDirection,
    isOrthogonal: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidDirection(direction);
    const stateKey: DisplayContextStateKey = isOrthogonal
      ? "spritesLineDirection"
      : "spritesDirection";
    const differences = this.#contextStateHelper.update({
      [stateKey]: direction,
    });

    this.#recordFrameCall("setSpritesDirectionGeneric", [
      direction,
      isOrthogonal,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSpritesDirectionGeneric,
        direction,
        isOrthogonal,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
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

  @ForwardToDeviceIfClient
  async setSpritesSpacingGeneric(
    spacing: number,
    isOrthogonal: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const stateKey: DisplayContextStateKey = isOrthogonal
      ? "spritesLineSpacing"
      : "spritesSpacing";
    const differences = this.#contextStateHelper.update({
      [stateKey]: spacing,
    });

    this.#recordFrameCall("setSpritesSpacingGeneric", [
      spacing,
      isOrthogonal,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSpritesSpacingGeneric,
        spacing,
        isOrthogonal,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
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

  @ForwardToDeviceIfClient
  async setSpritesAlignmentGeneric(
    alignment: DisplayAlignment,
    isOrthogonal: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidAlignment(alignment);
    const stateKey: DisplayContextStateKey = isOrthogonal
      ? "spritesLineAlignment"
      : "spritesAlignment";
    const differences = this.#contextStateHelper.update({
      [stateKey]: alignment,
    });

    this.#recordFrameCall("setSpritesAlignmentGeneric", [
      alignment,
      isOrthogonal,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.setSpritesAlignmentGeneric,
        alignment,
        isOrthogonal,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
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

  #clearRectToCanvas(
    x: number,
    y: number,
    width: number,
    height: number,
    {
      backgroundColorIndex,
      spriteColorIndices,
      fillBackground,
    }: DisplayContextState,
  ) {
    this.#save();
    if (this.#useSpriteColorIndices) {
      backgroundColorIndex = spriteColorIndices[backgroundColorIndex];
    }
    //this.context.resetTransform();
    this.context.fillStyle = this.#colorIndexToRgbString(
      fillBackground ? backgroundColorIndex : 0,
    );
    // _console.log({
    //   useSpriteColorIndices: this.#useSpriteColorIndices,
    //   backgroundColorIndex,
    //   fillBackground,
    //   fillStyle: this.context.fillStyle,
    // });
    //this.context.fillStyle = "red"; // remove when done debugigng
    this.context.lineWidth = 0;
    this.context.fillRect(x, y, width, height);
    this.#restore();
  }
  @ForwardToDeviceIfClient
  async clearRect(
    x: number,
    y: number,
    width: number,
    height: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({ type: "rect", width, height });
    this.#rearDrawStack.push(() =>
      this.#clearRectToCanvas(x, y, width, height, contextState),
    );
    this.#recordFrameCall("clearRect", [
      x,
      y,
      width,
      height,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.clearRect,
        x,
        y,
        width,
        height,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #save() {
    //console.trace("save", window.s);
    const ctx = this.#context;
    ctx.save();
  }
  #restore() {
    //console.trace("restore");
    const ctx = this.#context;
    ctx.restore();
  }
  #transformContext(offsetX: number, offsetY: number, rotation: number) {
    this.#translateContext(offsetX, offsetY);
    this.#rotateContext(rotation);
  }
  #translateContext(offsetX: number, offsetY: number) {
    const ctx = this.context;
    ctx.translate(offsetX, offsetY);
  }
  #rotateContext(rotation: number) {
    const ctx = this.context;
    ctx.rotate(rotation);
  }
  #scaleContext(scaleX: number, scaleY: number) {
    const ctx = this.context;
    ctx.scale(scaleX, scaleY);
  }
  #correctAlignmentTranslation(
    { width, height }: DisplayBoundingBox,
    { verticalAlignment, horizontalAlignment }: DisplayContextState,
  ) {
    switch (horizontalAlignment) {
      case "start":
        this.#translateContext(width / 2, 0);
        break;
      case "center":
        break;
      case "end":
        this.#translateContext(-width / 2, 0);
        break;
    }
    switch (verticalAlignment) {
      case "start":
        this.#translateContext(0, height / 2);
        break;
      case "center":
        break;
      case "end":
        this.#translateContext(0, -height / 2);
        break;
    }
  }
  #rotateBoundingBox(
    box: DisplayBoundingBox,
    rotation: number,
  ): DisplayBoundingBox {
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);

    const corners = [
      { x: box.x, y: box.y },
      { x: box.x, y: box.height + box.y },
      { x: box.x + box.width, y: box.y },
      { x: box.x + box.width, y: box.height + box.y },
    ];

    const rotated = corners.map(({ x, y }) => ({
      x: x * cos - y * sin,
      y: x * sin + y * cos,
    }));

    const xs = rotated.map((p) => p.x);
    const ys = rotated.map((p) => p.y);

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }
  #offsetBoundingBox(
    box: DisplayBoundingBox,
    offsetX: number,
    offsetY: number,
  ): DisplayBoundingBox {
    const offsetBoundingBox = structuredClone(box);
    offsetBoundingBox.x += offsetX;
    offsetBoundingBox.y += offsetY;
    return offsetBoundingBox;
  }
  #_clearBoundingBoxOnDraw = true;
  get #clearBoundingBoxOnDraw() {
    return this.#_clearBoundingBoxOnDraw && !this.#isDrawingSprite;
  }
  #clearBoundingBox(
    { x, y, width, height }: DisplayBoundingBox,
    contextState: DisplayContextState,
  ) {
    this.#clearRectToCanvas(x, y, width, height, contextState);
  }
  #getOuterPadding(lineWidth: number) {
    return Math.ceil(lineWidth / 2);
  }
  #getRectBoundingBox(
    width: number,
    height: number,
    { lineWidth, verticalAlignment, horizontalAlignment }: DisplayContextState,
    applyLineWidth = true,
  ): DisplayBoundingBox {
    const outerPadding = applyLineWidth ? this.#getOuterPadding(lineWidth) : 0;
    const boundingBox = {
      x: 0,
      y: 0,
      width: width + outerPadding * 2,
      height: height + outerPadding * 2,
    };
    assertValidAlignment(horizontalAlignment);
    assertValidAlignment(verticalAlignment);
    switch (horizontalAlignment) {
      case "start":
        break;
      case "center":
        boundingBox.x -= boundingBox.width / 2;
        break;
      case "end":
        boundingBox.x -= boundingBox.width;
        break;
    }
    switch (verticalAlignment) {
      case "start":
        break;
      case "center":
        boundingBox.y -= boundingBox.height / 2;
        break;
      case "end":
        boundingBox.y -= boundingBox.height;
        break;
    }
    return boundingBox;
  }
  #applyClip(
    { x, y, height, width }: DisplayBoundingBox,
    { cropTop, cropRight, cropBottom, cropLeft }: DisplayContextState,
  ) {
    const ctx = this.context;
    ctx.beginPath();
    ctx.rect(x + cropLeft, y + cropTop, width - cropRight, height - cropBottom);
    ctx.clip();
  }
  #applyRotationClip(
    { x, y, height, width }: DisplayBoundingBox,
    {
      rotationCropTop,
      rotationCropRight,
      rotationCropBottom,
      rotationCropLeft,
    }: DisplayContextState,
  ) {
    const ctx = this.context;
    ctx.beginPath();
    ctx.rect(
      x + rotationCropLeft,
      y + rotationCropTop,
      width - rotationCropRight,
      height - rotationCropBottom,
    );

    ctx.clip();
  }

  #hexToRgbWithOpacity(hex: string, opacity: number): DisplayColorRGB {
    // Expand shorthand hex (#f00 → #ff0000)
    if (hex.length === 4) {
      hex = "#" + [...hex.slice(1)].map((c) => c + c).join("");
    }

    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);

    // Darken color by blending toward black
    const darken = (c: number) => Math.round(c * opacity);

    const dr = darken(r);
    const dg = darken(g);
    const db = darken(b);

    return { r: dr, g: dg, b: db };
  }
  #hexToRgbStringWithOpacity(hex: string, opacity: number) {
    const { r, g, b } = this.#hexToRgbWithOpacity(hex, opacity);
    return `rgb(${r}, ${g}, ${b})`;
  }
  #getColorOpacity(colorIndex: number, includeBrightness = false) {
    return (
      this.opacities[colorIndex] *
      (includeBrightness ? this.#brightnessOpacity : 1)
    );
  }
  #colorIndexToRgbString(colorIndex: number) {
    return this.#hexToRgbStringWithOpacity(
      this.colors[colorIndex],
      this.#getColorOpacity(colorIndex),
    );
  }
  #colorIndexToRgb(colorIndex: number) {
    return this.#hexToRgbWithOpacity(
      this.colors[colorIndex],
      this.#getColorOpacity(colorIndex),
    );
  }
  #ignoreCanvasContextStyle = "rgba(0,0,0,0)";
  #updateContext({
    lineWidth,
    fillColorIndex,
    lineColorIndex,
    spriteColorIndices,
    ignoreFill,
    ignoreLine,
  }: DisplayContextState) {
    if (this.#useSpriteColorIndices) {
      //_console.log("spriteColorIndices", spriteColorIndices);
      fillColorIndex = spriteColorIndices[fillColorIndex];
      lineColorIndex = spriteColorIndices[lineColorIndex];
    }
    this.context.fillStyle = ignoreFill
      ? this.#ignoreCanvasContextStyle
      : this.#colorIndexToRgbString(fillColorIndex);
    this.context.strokeStyle = ignoreLine
      ? this.#ignoreCanvasContextStyle
      : this.#colorIndexToRgbString(lineColorIndex);
    this.context.lineWidth = lineWidth;
    // _console.log({ fillColorIndex, lineColorIndex, lineWidth });
    // _console.log({fillStyle: this.context.fillStyle, strokeStyle: this.context.strokeStyle})
  }
  #drawRectToCanvas(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    contextState: DisplayContextState,
  ) {
    this.#updateContext(contextState);

    this.#save();
    const localBox = this.#getRectBoundingBox(width, height, contextState);
    const rotatedLocalBox = this.#rotateBoundingBox(
      localBox,
      contextState.rotation,
    );
    const rotatedBox = this.#offsetBoundingBox(
      rotatedLocalBox,
      offsetX,
      offsetY,
    );
    this.#applyClip(rotatedBox, contextState);
    if (this.#clearBoundingBoxOnDraw) {
      this.#clearBoundingBox(rotatedBox, contextState);
    }
    this.#transformContext(offsetX, offsetY, contextState.rotation);
    this.#applyRotationClip(localBox, contextState);

    const outerPadding = this.#getOuterPadding(contextState.lineWidth);
    const startX = localBox.x + outerPadding;
    const startY = localBox.y + outerPadding;
    this.context.fillRect(startX, startY, width, height);
    if (contextState.lineWidth > 0) {
      this.context.strokeRect(startX, startY, width, height);
    }
    this.#restore();
  }
  @ForwardToDeviceIfClient
  async drawRect(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({ type: "rect", width, height });
    //console.log("drawRect contextState", contextState);
    this.#rearDrawStack.push(() =>
      this.#drawRectToCanvas(offsetX, offsetY, width, height, contextState),
    );
    this.#recordFrameCall("drawRect", [
      offsetX,
      offsetY,
      width,
      height,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawRect,
        offsetX,
        offsetY,
        width,
        height,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #drawRoundRectToCanvas(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    borderRadius: number,
    contextState: DisplayContextState,
  ) {
    this.#updateContext(contextState);

    const maxBorderRadius = Math.min(width, height) / 2;
    borderRadius = Math.min(borderRadius, maxBorderRadius);

    this.#save();
    const localBox = this.#getRectBoundingBox(width, height, contextState);
    const rotatedLocalBox = this.#rotateBoundingBox(
      localBox,
      contextState.rotation,
    );
    const rotatedBox = this.#offsetBoundingBox(
      rotatedLocalBox,
      offsetX,
      offsetY,
    );
    this.#applyClip(rotatedBox, contextState);
    if (this.#clearBoundingBoxOnDraw) {
      this.#clearBoundingBox(rotatedBox, contextState);
    }
    this.#transformContext(offsetX, offsetY, contextState.rotation);
    this.#applyRotationClip(localBox, contextState);

    const outerPadding = this.#getOuterPadding(contextState.lineWidth);
    const startX = localBox.x + outerPadding;
    const startY = localBox.y + outerPadding;

    this.context.beginPath();
    this.context.roundRect(startX, startY, width, height, borderRadius);
    this.context.fill();
    if (contextState.lineWidth > 0) {
      this.context.stroke();
    }
    this.#restore();
  }
  @ForwardToDeviceIfClient
  async drawRoundRect(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    borderRadius: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({ type: "roundRect", width, height });
    this.#rearDrawStack.push(() =>
      this.#drawRoundRectToCanvas(
        offsetX,
        offsetY,
        width,
        height,
        borderRadius,
        contextState,
      ),
    );
    this.#recordFrameCall("drawRoundRect", [
      offsetX,
      offsetY,
      width,
      height,
      borderRadius,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawRoundRect,
        offsetX,
        offsetY,
        width,
        height,
        borderRadius,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #getCircleBoundingBox(
    radius: number,
    contextState: DisplayContextState,
  ): DisplayBoundingBox {
    const diameter = radius * 2;
    return this.#getRectBoundingBox(diameter, diameter, contextState);
  }
  #drawCircleToCanvas(
    offsetX: number,
    offsetY: number,
    radius: number,
    contextState: DisplayContextState,
  ) {
    this.#drawArcEllipseToCanvas(
      offsetX,
      offsetY,
      radius,
      radius,
      0,
      360,
      false,
      contextState,
    );
  }
  @ForwardToDeviceIfClient
  async drawCircle(
    offsetX: number,
    offsetY: number,
    radius: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "ellipse",
      width: 2 * radius,
      height: 2 * radius,
    });
    this.#rearDrawStack.push(() =>
      this.#drawCircleToCanvas(offsetX, offsetY, radius, contextState),
    );
    this.#recordFrameCall("drawCircle", [
      offsetX,
      offsetY,
      radius,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawCircle,
        offsetX,
        offsetY,
        radius,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #drawEllipseToCanvas(
    offsetX: number,
    offsetY: number,
    radiusX: number,
    radiusY: number,
    contextState: DisplayContextState,
  ) {
    this.#drawArcEllipseToCanvas(
      offsetX,
      offsetY,
      radiusX,
      radiusY,
      0,
      360,
      false,
      contextState,
    );
  }
  @ForwardToDeviceIfClient
  async drawEllipse(
    offsetX: number,
    offsetY: number,
    radiusX: number,
    radiusY: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "ellipse",
      width: 2 * radiusX,
      height: 2 * radiusY,
    });
    this.#rearDrawStack.push(() =>
      this.#drawEllipseToCanvas(
        offsetX,
        offsetY,
        radiusX,
        radiusY,
        contextState,
      ),
    );
    this.#recordFrameCall("drawEllipse", [
      offsetX,
      offsetY,
      radiusX,
      radiusY,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawEllipse,
        offsetX,
        offsetY,
        radiusX,
        radiusY,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #getRegularPolygonBoundingBox(
    radius: number,
    numberOfSides: number,
    { lineWidth }: DisplayContextState,
  ): DisplayBoundingBox {
    let outerPadding = Math.ceil(lineWidth / 2);
    const shapeFactor = 1 / Math.cos(Math.PI / numberOfSides);
    outerPadding = Math.ceil(outerPadding * shapeFactor);

    const diameter = radius * 2;
    const regularPolygonBoundingBox = {
      x: -radius - outerPadding,
      y: -radius - outerPadding,
      width: diameter + outerPadding * 2,
      height: diameter + outerPadding * 2,
    };
    //_console.log("regularPolygonBoundingBox", regularPolygonBoundingBox);
    return regularPolygonBoundingBox;
  }
  #drawRegularPolygonToCanvas(
    offsetX: number,
    offsetY: number,
    radius: number,
    numberOfSides: number,
    contextState: DisplayContextState,
  ) {
    this.#updateContext(contextState);

    this.#save();
    const localBox = this.#getRegularPolygonBoundingBox(
      radius,
      numberOfSides,
      contextState,
    );
    const rotatedLocalBox = this.#rotateBoundingBox(
      localBox,
      contextState.rotation,
    );
    const rotatedBox = this.#offsetBoundingBox(
      rotatedLocalBox,
      offsetX,
      offsetY,
    );
    this.#applyClip(rotatedBox, contextState);
    if (this.#clearBoundingBoxOnDraw) {
      this.#clearBoundingBox(rotatedBox, contextState);
    }
    this.#transformContext(offsetX, offsetY, contextState.rotation);
    this.#applyRotationClip(localBox, contextState);

    this.context.beginPath();
    const angleStep = (Math.PI * 2) / numberOfSides;
    for (let i = 0; i < numberOfSides; i++) {
      const angle = i * angleStep;
      const x = radius * Math.cos(angle);
      const y = radius * Math.sin(angle);
      if (i === 0) {
        this.context.moveTo(x, y);
      } else {
        this.context.lineTo(x, y);
      }
    }
    this.context.closePath();

    this.context.fill();
    if (contextState.lineWidth > 0) {
      this.context.stroke();
    }
    this.#restore();
  }
  @ForwardToDeviceIfClient
  async drawRegularPolygon(
    offsetX: number,
    offsetY: number,
    radius: number,
    numberOfSides: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    if (numberOfSides < 3) {
      _console.error(`invalid numberOfSides ${numberOfSides}`);
      return;
    }
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "polygon",
      width: 2 * radius,
      height: 2 * radius,
      numberOfEdges: numberOfSides,
    });
    this.#rearDrawStack.push(() =>
      this.#drawRegularPolygonToCanvas(
        offsetX,
        offsetY,
        radius,
        numberOfSides,
        contextState,
      ),
    );
    this.#recordFrameCall("drawRegularPolygon", [
      offsetX,
      offsetY,
      radius,
      numberOfSides,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawRegularPolygon,
        offsetX,
        offsetY,
        radius,
        numberOfSides,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #getPointsBoundingBox(
    points: Vector2[],
    { lineWidth, verticalAlignment, horizontalAlignment }: DisplayContextState,
    applyLineWidth = true,
    applyAlignment = false,
  ): DisplayBoundingBox {
    const outerPadding = applyLineWidth ? this.#getOuterPadding(lineWidth) : 0;

    let minX = 0;
    let maxX = 0;
    let minY = 0;
    let maxY = 0;
    points.forEach((point, index) => {
      if (index == 0) {
        minX = maxX = point.x;
        minY = maxY = point.y;
      } else {
        minX = Math.min(minX, point.x);
        maxX = Math.max(maxX, point.x);

        minY = Math.min(minY, point.y);
        maxY = Math.max(maxY, point.y);
      }
    });

    const pointsBoundingBox = {
      x: minX - outerPadding,
      y: minY - outerPadding,
      width: maxX - minX + outerPadding * 2,
      height: maxY - minY + outerPadding * 2,
    };
    if (applyAlignment) {
      assertValidAlignment(horizontalAlignment);
      assertValidAlignment(verticalAlignment);
      switch (horizontalAlignment) {
        case "start":
          pointsBoundingBox.x = 0;
          break;
        case "center":
          break;
        case "end":
          pointsBoundingBox.x = -pointsBoundingBox.width;
          break;
      }
      switch (verticalAlignment) {
        case "start":
          pointsBoundingBox.y = 0;
          break;
        case "center":
          break;
        case "end":
          pointsBoundingBox.y = -pointsBoundingBox.height;
          break;
      }
    }
    //_console.log("pointsBoundingBox", pointsBoundingBox);
    return pointsBoundingBox;
  }
  #alignBoundingBox(
    boundingBox: DisplayBoundingBox,
    { verticalAlignment, horizontalAlignment }: DisplayContextState,
  ): DisplayBoundingBox {
    const alignedBoundingBox = structuredClone(boundingBox);
    assertValidAlignment(horizontalAlignment);
    assertValidAlignment(verticalAlignment);
    switch (horizontalAlignment) {
      case "start":
        alignedBoundingBox.x = 0;
        break;
      case "center":
        break;
      case "end":
        alignedBoundingBox.x = -alignedBoundingBox.width;
        break;
    }
    switch (verticalAlignment) {
      case "start":
        alignedBoundingBox.y = 0;
        break;
      case "center":
        break;
      case "end":
        alignedBoundingBox.y = -alignedBoundingBox.height;
        break;
    }
    //_console.log("alignedBoundingBox", alignedBoundingBox);
    return alignedBoundingBox;
  }
  #drawPolygonToCanvas(
    offsetX: number,
    offsetY: number,
    points: Vector2[],
    contextState: DisplayContextState,
  ) {
    //_console.log("drawPolygonToCanvas", { offsetX, offsetY, points });
    this.#updateContext(contextState);

    this.#save();
    const centeredLocalBox = this.#getPointsBoundingBox(
      points,
      contextState,
      true,
      false,
    );
    const localBox = this.#alignBoundingBox(centeredLocalBox, contextState);
    const rotatedLocalBox = this.#rotateBoundingBox(
      localBox,
      contextState.rotation,
    );
    const rotatedBox = this.#offsetBoundingBox(
      rotatedLocalBox,
      offsetX,
      offsetY,
    );
    this.#applyClip(rotatedBox, contextState);
    if (this.#clearBoundingBoxOnDraw) {
      this.#clearBoundingBox(rotatedBox, contextState);
    }
    this.#transformContext(offsetX, offsetY, contextState.rotation);
    this.#applyRotationClip(localBox, contextState);
    this.context.translate(
      localBox.x - centeredLocalBox.x,
      localBox.y - centeredLocalBox.y,
    );

    this.context.beginPath();
    points.forEach((point, index) => {
      //_console.log(index, point);
      if (index == 0) {
        this.context.moveTo(point.x, point.y);
      } else {
        this.context.lineTo(point.x, point.y);
      }
    });
    this.context.closePath();

    // by the context's fill rule, like the firmware's scanline fill: "evenodd" pairs up each scanline's crossings,
    // "nonzero" fills where their directions don't cancel out
    this.context.fill(contextState.fillRule ?? "evenodd");
    if (contextState.lineWidth > 0) {
      this.context.stroke();
    }
    this.#restore();
  }
  /** bytes a context command takes in a message (its type included), or undefined if it sends nothing */
  getContextCommandLength(command: DisplayContextCommand) {
    return serializeDisplayContextCommand(this, command)?.byteLength;
  }
  /** the largest context command the connected device takes in one message (undefined with no device connected) */
  get maxContextCommandLength() {
    return this.device?.isConnected
      ? this.deviceDisplayManager!.getMaxCommandDataLength(true)
      : undefined;
  }
  /**
   * With a device connected: throws if this command can't be sent in one message (it can't be split), before the
   * preview draws it, so the preview doesn't show what the device won't
   */
  #assertFitsInOneMessage(command: DisplayContextCommand) {
    if (!this.device?.isConnected || this.#ignoreDevice) {
      return;
    }
    const length = this.getContextCommandLength(command);
    if (length != undefined) {
      this.deviceDisplayManager!.assertFitsInOneMessage(length, command.type);
    }
  }
  @ForwardToDeviceIfClient
  async drawPolygon(
    points: Vector2[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidPolygonNumberOfPoints(points.length);
    assertNoPointRadii(points, "polygon");
    this.#assertFitsInOneMessage({ type: "drawPolygon", points });
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "polygon",
      ...getPointsSize(points),
      numberOfEdges: points.length,
    });
    this.#rearDrawStack.push(() =>
      this.#drawPolygonToCanvas(0, 0, points, contextState),
    );
    this.#recordFrameCall("drawPolygon", [points, sendImmediately], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawPolygon,
        points,
        sendImmediately,
      );
    }
  }
  #getWireframeBoundingBox(
    { edges, points }: DisplayWireframe,
    contextState: DisplayContextState,
  ): DisplayBoundingBox {
    const segments: DisplaySegment[] = [];
    edges.forEach((edge) => {
      const { startIndex, endIndex } = edge;
      const point = points[startIndex];
      const nextPoint = points[endIndex];
      segments.push({ start: point, end: nextPoint });
    });
    return this.#_getSegmentsBoundingBox(segments, contextState);
  }
  #drawWireframeToCanvas(
    wireframe: DisplayWireframe,
    contextState: DisplayContextState,
  ) {
    _console.log("drawWireframeToCanvas", wireframe);
    this.#updateContext(contextState);

    this.#save();
    const box = this.#getWireframeBoundingBox(
      wireframe,
      withMaxPointRadius(contextState, wireframe.points),
    );
    if (this.#clearBoundingBoxOnDraw) {
      this.#clearBoundingBox(box, contextState);
    }

    const { points, edges } = wireframe;
    const _clearBoundingBoxOnDraw = this.#_clearBoundingBoxOnDraw;
    this.#_clearBoundingBoxOnDraw = false;
    edges.forEach((edge) => {
      const { startIndex, endIndex } = edge;
      const startPoint = points[startIndex];
      const endPoint = points[endIndex];

      // (with radii, the edge tapers from its start point's to its end point's)
      const edgeContextState =
        startPoint.radius !== undefined && endPoint.radius !== undefined
          ? {
              ...contextState,
              segmentStartRadius: startPoint.radius,
              segmentEndRadius: endPoint.radius,
            }
          : contextState;
      this.#drawSegmentToCanvas(
        startPoint.x,
        startPoint.y,
        endPoint.x,
        endPoint.y,
        edgeContextState,
        false,
      );
    });
    this.#_clearBoundingBoxOnDraw = _clearBoundingBoxOnDraw;

    this.#restore();
  }
  @ForwardToDeviceIfClient
  async drawWireframe(
    wireframe: DisplayWireframe,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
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
    // (with radii, each edge tapers between its points: not one line, so not drawn as one)
    if (
      this.#contextStateHelper.isSegmentUniform &&
      !hasPointRadii(wireframe.points)
    ) {
      const polygon = isWireframePolygon(wireframe);
      if (polygon) {
        return this.drawSegments(polygon, sendImmediately);
      }
    }
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "segments",
      lengths: wireframe.edges.map(({ startIndex, endIndex }) =>
        getPolylineLength([
          wireframe.points[startIndex],
          wireframe.points[endIndex],
        ]),
      ),
    });
    this.#rearDrawStack.push(() =>
      this.#drawWireframeToCanvas(wireframe, contextState),
    );
    this.#recordFrameCall("drawWireframe", [
      wireframe,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawWireframe,
        wireframe,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }

  /**
   * @param limit whether to stop at maxNumberOfDisplayCurvePoints, like the device: only for closed paths (an open line
   * with more is sent to the device in pieces, and drawn whole)
   */
  #appendCurvePoint(curvePoints: Vector2[], curvePoint: Vector2, limit = true) {
    if (limit && curvePoints.length >= maxNumberOfDisplayCurvePoints) {
      _console.warn(
        `numberOfDisplayCurvePoints ${curvePoints.length} exceeded (max ${maxNumberOfDisplayCurvePoints})`,
      );
    } else {
      curvePoints.push(curvePoint);
      //_console.log(`appendCurvePoint curvePoints.length ${curvePoints.length}`);
    }
  }
  #appendCurvePoints(
    curvePoints: Vector2[],
    _curvePoints: Vector2[],
    limit = true,
  ) {
    _curvePoints.forEach((curvePoint) => {
      this.#appendCurvePoint(curvePoints, curvePoint, limit);
    });
  }

  #generateQuadraticCurvePoints(controlPoints: Vector2[]) {
    assertValidNumberOfControlPoints("quadratic", controlPoints);
    // _console.log("generateQuadraticCurvePoints", controlPoints, { depth });
    const [p0, p1, p2] = controlPoints;
    if (false) {
      const c1: Vector2 = {
        x: p0.x + (2 / 3) * (p1.x - p0.x),
        y: p0.y + (2 / 3) * (p1.y - p0.y),
      };
      const c2: Vector2 = {
        x: p2.x + (2 / 3) * (p1.x - p2.x),
        y: p2.y + (2 / 3) * (p1.y - p2.y),
      };
      return this.#generateCubicCurvePoints([p0, c1, c2, p2]);
    } else {
      const curvePoints: Vector2[] = [];

      const p01 = getVector2Midpoint(p0, p1);
      const p12 = getVector2Midpoint(p1, p2);
      const mid = getVector2Midpoint(p01, p12);

      const d2 = getVector2DistanceSquared(p1, mid);

      if (d2 <= this.#curveToleranceSquared) {
        curvePoints.push(p2);
      } else {
        curvePoints.push(...this.#generateQuadraticCurvePoints([p0, p01, mid]));
        curvePoints.push(...this.#generateQuadraticCurvePoints([mid, p12, p2]));
      }

      return curvePoints;
    }
  }
  #appendQuadraticCurvePoints(
    curvePoints: Vector2[],
    controlPoints: Vector2[],
  ) {
    this.#appendCurvePoints(
      curvePoints,
      this.#generateQuadraticCurvePoints(controlPoints),
    );
  }

  #generateCubicCurvePoints(controlPoints: Vector2[]): Vector2[] {
    assertValidNumberOfControlPoints("cubic", controlPoints);
    const [p0, p1, p2, p3] = controlPoints;
    const curvePoints: Vector2[] = [];

    const p01 = getVector2Midpoint(p0, p1);
    const p12 = getVector2Midpoint(p1, p2);
    const p23 = getVector2Midpoint(p2, p3);
    const p012 = getVector2Midpoint(p01, p12);
    const p123 = getVector2Midpoint(p12, p23);
    const mid = getVector2Midpoint(p012, p123);

    const d2a = getVector2DistanceSquared(p1, mid);
    const d2b = getVector2DistanceSquared(p2, mid);

    if (
      d2a <= this.#curveToleranceSquared &&
      d2b <= this.#curveToleranceSquared
    ) {
      curvePoints.push(p3);
    } else {
      curvePoints.push(...this.#generateCubicCurvePoints([p0, p01, p012, mid]));
      curvePoints.push(...this.#generateCubicCurvePoints([mid, p123, p23, p3]));
    }

    return curvePoints;
  }
  #appendCubicCurvePoints(curvePoints: Vector2[], controlPoints: Vector2[]) {
    this.#appendCurvePoints(
      curvePoints,
      this.#generateCubicCurvePoints(controlPoints),
    );
  }

  #generateGenericCurvePoints(
    curveType: DisplayBezierCurveType,
    controlPoints: Vector2[],
    isStart: boolean,
  ) {
    assertValidNumberOfControlPoints(curveType, controlPoints);
    let curvePoints: Vector2[] = [];
    if (isStart) {
      this.#appendCurvePoint(curvePoints, controlPoints[0]);
    }
    switch (curveType) {
      case "segment":
        this.#appendCurvePoint(curvePoints, controlPoints[1]);
        break;
      case "quadratic":
        this.#appendQuadraticCurvePoints(curvePoints, controlPoints);
        break;
      case "cubic":
        this.#appendCubicCurvePoints(curvePoints, controlPoints);
        break;
    }
    return curvePoints;
  }
  #appendGenericCurvePoints(
    curvePoints: Vector2[],
    curveType: DisplayBezierCurveType,
    controlPoints: Vector2[],
    isStart: boolean,
    limit = true,
  ) {
    const _curvePoints = this.#generateGenericCurvePoints(
      curveType,
      controlPoints,
      isStart,
    );
    this.#appendCurvePoints(curvePoints, _curvePoints, limit);
  }
  /**
   * gives the points a curve just added to a line (from startIndex, its start point) radii by distance along it, from
   * its start radius to its end radius, like the firmware (when the curve's points have radii)
   */
  #setCurvePointRadii(
    curvePoints: DisplayPoint[],
    startIndex: number,
    controlPoints: DisplayPoint[],
  ) {
    const startRadius = controlPoints[0].radius;
    const endRadius = controlPoints.at(-1)!.radius;
    if (startRadius === undefined || endRadius === undefined) {
      return;
    }
    const lengths: number[] = [];
    for (let i = startIndex + 1; i < curvePoints.length; i++) {
      const a = curvePoints[i - 1];
      const b = curvePoints[i];
      lengths.push(Math.hypot(b.x - a.x, b.y - a.y));
    }
    const totalLength = lengths.reduce((sum, length) => sum + length, 0);
    let distance = 0;
    for (let i = startIndex; i < curvePoints.length; i++) {
      if (i > startIndex) {
        distance += lengths[i - startIndex - 1];
      }
      const t = totalLength > 0 ? distance / totalLength : 0;
      curvePoints[i] = {
        ...curvePoints[i],
        radius: startRadius + (endRadius - startRadius) * t,
      };
    }
  }
  #drawCurveToCanvas(
    curveType: DisplayBezierCurveType,
    controlPoints: DisplayPoint[],
    contextState: DisplayContextState,
  ) {
    const curvePoints: DisplayPoint[] = this.#generateGenericCurvePoints(
      curveType,
      controlPoints,
      true,
    );
    this.#setCurvePointRadii(curvePoints, 0, controlPoints);
    this.#drawSegmentsToCanvas(curvePoints, contextState);
  }
  @ForwardToDeviceIfClient
  async drawCurve(
    curveType: DisplayBezierCurveType,
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidNumberOfControlPoints(curveType, controlPoints);
    if (hasPointRadii(controlPoints)) {
      // (with radii, it's sent as curves: one curve - only those carry radii)
      return callDisplayInternal(
        { isSending },
        this.drawCurves,
        curveType,
        controlPoints,
        sendImmediately,
      );
    }
    this.#assertFitsInOneMessage({
      type:
        curveType == "cubic"
          ? "drawCubicBezierCurve"
          : "drawQuadraticBezierCurve",
      controlPoints,
    });
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "curves",
      ...getPointsSize(controlPoints),
      curveLengths: [getPolylineLength(controlPoints)],
      isClosed: false,
    });
    this.#rearDrawStack.push(() =>
      this.#drawCurveToCanvas(curveType, controlPoints, contextState),
    );
    this.#recordFrameCall("drawCurve", [
      curveType,
      controlPoints,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawCurve,
        curveType,
        controlPoints,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #drawCurvesToCanvas(
    curveType: DisplayBezierCurveType,
    controlPoints: Vector2[],
    contextState: DisplayContextState,
  ) {
    assertValidPathNumberOfControlPoints(curveType, controlPoints);
    const numberOfControlPoints =
      displayCurveTypeToNumberOfControlPoints[curveType];
    const curvePointsJump = numberOfControlPoints - 1;
    const numberOfCurves =
      (controlPoints.length - 1) / (numberOfControlPoints - 1);
    //_console.log({ numberOfControlPoints, curvePointsJump, numberOfCurves });

    const curvePoints: DisplayPoint[] = [];
    let curvePointOffset = 0;
    for (let i = 0; i < numberOfCurves; i++) {
      const isStart = i == 0;
      const curveControlPoints = controlPoints.slice(
        curvePointOffset,
        curvePointOffset + numberOfControlPoints,
      );
      const startIndex = isStart ? curvePoints.length : curvePoints.length - 1;
      this.#appendGenericCurvePoints(
        curvePoints,
        curveType,
        curveControlPoints,
        isStart,
        false,
      );
      this.#setCurvePointRadii(curvePoints, startIndex, curveControlPoints);
      curvePointOffset += curvePointsJump;
    }
    // _console.log({ curveType, controlPoints, curvePoints });
    this.#drawSegmentsToCanvas(curvePoints, contextState);
  }
  @ForwardToDeviceIfClient
  async drawCurves(
    curveType: DisplayBezierCurveType,
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidPathNumberOfControlPoints(curveType, controlPoints);
    // (a radius at each curve's start and end, if some have one: see DisplayPointRadii)
    controlPoints = fillPointRadii(
      controlPoints,
      this.contextState.segmentStartRadius,
      this.contextState.segmentEndRadius,
      getCurvesOnLineIndices(
        controlPoints.length,
        displayCurveTypeToNumberOfControlPoints[curveType],
      ),
    );
    // (too many curves for one message are sent to the device in pieces)
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight(
      {
        type: "curves",
        ...getPointsSize(controlPoints),
        curveLengths: splitCurveLength(curveType, controlPoints),
        isClosed: false,
        hasPointRadii: hasPointRadii(controlPoints),
      },
      withMaxPointRadius(this.contextState, controlPoints),
    );
    this.#rearDrawStack.push(() =>
      this.#drawCurvesToCanvas(curveType, controlPoints, contextState),
    );
    this.#recordFrameCall("drawCurves", [
      curveType,
      controlPoints,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawCurves,
        curveType,
        controlPoints,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }

  async drawQuadraticBezierCurve(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.drawCurve,
      "quadratic",
      controlPoints,
      sendImmediately,
    );
  }
  async drawQuadraticBezierCurves(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal(
      { isSending },
      this.drawCurves,
      "quadratic",
      controlPoints,
      sendImmediately,
    );
  }

  async drawCubicBezierCurve(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this.drawCurve, "cubic", controlPoints, sendImmediately);
  }
  async drawCubicBezierCurves(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this.drawCurves, "cubic", controlPoints, sendImmediately);
  }

  #drawPathToCanvas(
    isClosed: boolean,
    curves: DisplayBezierCurve[],
    contextState: DisplayContextState,
  ) {
    const curvePoints: DisplayPoint[] = [];
    let _controlPoints: DisplayPoint[];
    curves.forEach((curve, index) => {
      const isStart = index == 0;
      const { type, controlPoints } = curve;
      //_console.log({ type, controlPoints });
      if (isStart) {
        _controlPoints = controlPoints;
      } else {
        _controlPoints = [_controlPoints.at(-1)!, ...controlPoints];
      }
      const startIndex = isStart ? curvePoints.length : curvePoints.length - 1;
      this.#appendGenericCurvePoints(
        curvePoints,
        type,
        _controlPoints,
        isStart,
        isClosed,
      );
      if (!isClosed) {
        this.#setCurvePointRadii(curvePoints, startIndex, _controlPoints);
      }
    });

    contextState.verticalAlignment = "center";
    contextState.horizontalAlignment = "center";
    if (isClosed) {
      this.#drawPolygonToCanvas(0, 0, curvePoints, contextState);
    } else {
      this.#drawSegmentsToCanvas(curvePoints, contextState);
    }
  }
  @ForwardToDeviceIfClient
  async _drawPath(
    isClosed: boolean,
    curves: DisplayBezierCurve[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidPath(curves);
    // (an open path too long for one message is sent to the device in pieces; a closed one is one filled shape)
    if (isClosed) {
      assertNoPointRadii(
        curves.flatMap((curve) => curve.controlPoints),
        "closed path",
      );
      this.#assertFitsInOneMessage({ type: "drawClosedPath", curves });
    } else {
      // (a radius at the start and each curve's end, if some have one: see DisplayPointRadii)
      curves = fillPathPointRadii(
        curves,
        this.contextState.segmentStartRadius,
        this.contextState.segmentEndRadius,
      );
    }
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight(
      {
        type: "curves",
        ...getPointsSize(curves.flatMap((curve) => curve.controlPoints)),
        curveLengths: curves.map((curve) =>
          getPolylineLength(curve.controlPoints),
        ),
        isClosed,
      },
      withMaxPointRadius(
        this.contextState,
        curves.flatMap((curve) => curve.controlPoints),
      ),
    );
    this.#rearDrawStack.push(() =>
      this.#drawPathToCanvas(isClosed, curves, contextState),
    );
    this.#recordFrameCall("_drawPath", [
      isClosed,
      curves,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!._drawPath,
        isClosed,
        curves,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  async drawPath(
    curves: DisplayBezierCurve[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this._drawPath, false, curves, sendImmediately);
  }
  async drawClosedPath(
    curves: DisplayBezierCurve[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await callDisplayInternal({ isSending }, this._drawPath, true, curves, sendImmediately);
  }

  #getLocalSegmentBoundingBox(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    {
      lineWidth,
      segmentStartRadius,
      segmentEndRadius,
      segmentStartCap,
      segmentEndCap,
    }: DisplayContextState,
  ): DisplayBoundingBox {
    const outerPadding = this.#getOuterPadding(lineWidth);
    const dx = endX - startX;
    const dy = endY - startY;
    const length = Math.sqrt(dx * dx + dy * dy);
    const maxRadius =
      Math.max(segmentStartRadius, segmentEndRadius) + outerPadding;
    const width = maxRadius * 2;
    let height = length;
    height += outerPadding * 2;
    if (segmentStartCap == "round") {
      height += segmentStartRadius;
    }
    if (segmentEndCap == "round") {
      height += segmentEndRadius;
    }

    let y = -outerPadding;
    if (segmentStartCap == "round") {
      y -= segmentStartRadius;
    }

    const box: DisplayBoundingBox = {
      x: -maxRadius,
      y,
      height,
      width,
    };
    return box;
  }
  #getSegmentBoundingBox(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    contextState: DisplayContextState,
  ): DisplayBoundingBox {
    const localBox = this.#getLocalSegmentBoundingBox(
      startX,
      startY,
      endX,
      endY,
      contextState,
    );
    const dx = endX - startX;
    const dy = endY - startY;
    const angle = Math.atan2(dy, dx) - Math.PI / 2;
    const rotatedBox = this.#rotateBoundingBox(localBox, angle);
    const offsetBox = this.#offsetBoundingBox(rotatedBox, startX, startY);
    return offsetBox;
  }
  #drawSegmentToCanvas(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    contextState: DisplayContextState,
    clearBoundingBox = true,
  ) {
    // _console.log("drawSegmentToCanvas", { startX, startY, endX, endY });

    this.#updateContext(contextState);

    const dx = endX - startX;
    const dy = endY - startY;
    const length = Math.sqrt(dx * dx + dy * dy);
    const rotation = Math.atan2(dy, dx) - Math.PI / 2;

    if (length == 0) {
      return;
    }

    this.#save();
    const localBox = this.#getLocalSegmentBoundingBox(
      startX,
      startY,
      endX,
      endY,
      contextState,
    );
    const rotatedLocalBox = this.#rotateBoundingBox(localBox, rotation);
    const rotatedBox = this.#offsetBoundingBox(rotatedLocalBox, startX, startY);
    this.#applyClip(rotatedBox, contextState);
    if (this.#clearBoundingBoxOnDraw && clearBoundingBox) {
      this.#clearBoundingBox(rotatedBox, contextState);
    }
    this.#translateContext(startX, startY);
    this.#rotateContext(rotation);
    this.#applyRotationClip(localBox, contextState);

    const x0 = 0;
    const x1 = 0;
    const y0 = 0;
    const y1 = length;

    // like the firmware: the sides a whole number of units from the line (its outline has whole-unit points) - to the
    // nearest, but at least 1 for any radius above 0, and in a sprite drawn smaller at least a pixel on screen, so the
    // line doesn't vanish - and round caps of the radius to the nearest unit (none under half a pixel on screen)
    const pixelScale = this.#pixelScale;
    const minRadius = pixelScale < 1 ? Math.ceil(1 / pixelScale) : 1;
    const toSideRadius = (radius: number) => (radius > 0 ? Math.max(minRadius, Math.round(radius)) : 0);
    const toCapRadius = (radius: number) =>
      pixelScale >= 1
        ? Math.round(radius)
        : Math.round(radius * pixelScale) == 0
          ? 0
          : Math.max(Math.round(radius), minRadius);
    const r0 = toSideRadius(contextState.segmentStartRadius);
    const r1 = toSideRadius(contextState.segmentEndRadius);
    const capRadius0 = toCapRadius(contextState.segmentStartRadius);
    const capRadius1 = toCapRadius(contextState.segmentEndRadius);

    if (contextState.segmentStartCap == "round" && capRadius0 > 0) {
      this.context.beginPath();
      this.context.arc(x0, y0, capRadius0, 0, Math.PI * 2);
      this.context.closePath();
      this.context.fill();
      if (contextState.lineWidth > 0) {
        this.context.stroke();
      }
    }
    if (contextState.segmentEndCap == "round" && capRadius1 > 0) {
      this.context.beginPath();
      this.context.arc(x1, y1, capRadius1, 0, Math.PI * 2);
      this.context.closePath();
      this.context.fill();
      if (contextState.lineWidth > 0) {
        this.context.stroke();
      }
    }

    // full trapezoid (top right, clockwise)
    this.context.beginPath();
    this.context.moveTo(r0, 0);
    this.context.lineTo(-r0, 0);
    this.context.lineTo(-r1, length);
    this.context.lineTo(r1, length);
    this.context.closePath();
    this.context.fill();

    // Stroke only the side edges (top right, clockwise)
    if (contextState.lineWidth > 0) {
      this.context.beginPath();

      this.context.moveTo(r0, 0);
      if (contextState.segmentStartCap === "flat") {
        this.context.lineTo(-r0, 0);
      } else {
        this.context.moveTo(-r0, 0);
      }

      this.context.lineTo(-r1, length);

      if (contextState.segmentEndCap === "flat") {
        this.context.lineTo(r1, length);
      } else {
        this.context.moveTo(r1, length);
      }

      this.context.lineTo(r0, 0);
      if (contextState.segmentStartCap === "flat") {
        this.context.closePath();
      }
      this.context.stroke();
    }

    this.#restore();
  }
  @ForwardToDeviceIfClient
  async drawSegment(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    if (startX == endX && startY == endY) {
      _console.error(`cannot draw segment of length 0`);
      return;
    }
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "segments",
      lengths: [Math.hypot(endX - startX, endY - startY)],
    });
    this.#rearDrawStack.push(() =>
      this.#drawSegmentToCanvas(startX, startY, endX, endY, contextState),
    );
    this.#recordFrameCall("drawSegment", [
      startX,
      startY,
      endX,
      endY,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawSegment,
        startX,
        startY,
        endX,
        endY,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #getSegmentsBoundingBox(
    points: Vector2[],
    contextState: DisplayContextState,
  ): DisplayBoundingBox {
    const segments: DisplaySegment[] = [];
    points.forEach((point, index) => {
      if (index == points.length - 1) {
        return;
      }
      const nextPoint = points[index + 1];
      segments.push({ start: point, end: nextPoint });
    });
    return this.#_getSegmentsBoundingBox(segments, contextState);
  }
  #_getSegmentsBoundingBox(
    segments: DisplaySegment[],
    { lineWidth, segmentStartRadius, segmentEndRadius }: DisplayContextState,
  ): DisplayBoundingBox {
    const outerPadding = Math.ceil(lineWidth / 2);
    // (the radius changes along the whole line, so any point can have either one: the larger is used everywhere)
    segmentStartRadius = segmentEndRadius = Math.max(
      segmentStartRadius,
      segmentEndRadius,
    );

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    segments.forEach((segment, index) => {
      const startX = segment.start.x;
      const startY = segment.start.y;
      const endX = segment.end.x;
      const endY = segment.end.y;

      if (index == 0) {
        minX = Math.min(startX - segmentStartRadius, endX - segmentEndRadius);
        maxX = Math.max(startX + segmentStartRadius, endX + segmentEndRadius);
        minY = Math.min(startY - segmentStartRadius, endY - segmentEndRadius);
        maxY = Math.max(startY + segmentStartRadius, endY + segmentEndRadius);
      } else {
        minX = Math.min(
          minX,
          Math.min(startX - segmentStartRadius, endX - segmentEndRadius),
        );
        maxX = Math.max(
          maxX,
          Math.max(startX + segmentStartRadius, endX + segmentEndRadius),
        );
        minY = Math.min(
          minY,
          Math.min(startY - segmentStartRadius, endY - segmentEndRadius),
        );
        maxY = Math.max(
          maxY,
          Math.max(startY + segmentStartRadius, endY + segmentEndRadius),
        );
      }
    });

    const segmentsBoundingBox = {
      x: minX - outerPadding,
      y: minY - outerPadding,
      width: maxX - minX + outerPadding * 2,
      height: maxY - minY + outerPadding * 2,
    };
    //_console.log("segmentsBoundingBox", segmentsBoundingBox);
    return segmentsBoundingBox;
  }
  #drawSegmentsToCanvas(points: DisplayPoint[], contextState: DisplayContextState) {
    this.#updateContext(contextState);

    this.#save();
    const box = this.#getSegmentsBoundingBox(
      points,
      withMaxPointRadius(contextState, points),
    );
    if (this.#clearBoundingBoxOnDraw) {
      this.#clearBoundingBox(box, contextState);
    }

    const _clearBoundingBoxOnDraw = this.#_clearBoundingBoxOnDraw;
    this.#_clearBoundingBoxOnDraw = false;
    // like the firmware: one line, so the start/end radius changes along its whole length (by distance), the start
    // cap is only at the first point and the end cap only at the last, and the joints between segments are round
    const lengths = points
      .slice(1)
      .map((point, index) =>
        Math.hypot(point.x - points[index].x, point.y - points[index].y),
      );
    const totalLength = lengths.reduce((sum, length) => sum + length, 0);
    const { segmentStartRadius, segmentEndRadius } = contextState;
    // (with a radius at each point, each segment tapers from its start point's to its end point's)
    const hasRadii = points.every((point) => point.radius !== undefined);
    const radiusAt = (distance: number) =>
      totalLength > 0
        ? segmentStartRadius +
          ((segmentEndRadius - segmentStartRadius) * distance) / totalLength
        : segmentStartRadius;
    let distance = 0;
    points.forEach((point, index) => {
      if (index > 0) {
        const previousPoint = points[index - 1];

        const startX = previousPoint.x;
        const startY = previousPoint.y;
        const endX = point.x;
        const endY = point.y;

        const length = lengths[index - 1];
        const segmentContextState: DisplayContextState = {
          ...contextState,
          segmentStartRadius: hasRadii
            ? previousPoint.radius!
            : radiusAt(distance),
          segmentEndRadius: hasRadii ? point.radius! : radiusAt(distance + length),
          segmentStartCap: index == 1 ? contextState.segmentStartCap : "round",
          segmentEndCap:
            index == points.length - 1 ? contextState.segmentEndCap : "round",
        };
        distance += length;

        this.#drawSegmentToCanvas(
          startX,
          startY,
          endX,
          endY,
          segmentContextState,
          false,
        );
      }
    });
    this.#_clearBoundingBoxOnDraw = _clearBoundingBoxOnDraw;

    this.#restore();
  }
  @ForwardToDeviceIfClient
  async drawSegments(
    points: DisplayPoint[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.assertRangeWithError("numberOfPoints", points.length, 2, 255);
    // (a radius at every point, if some have one: see DisplayPointRadii)
    points = fillPointRadii(
      points,
      this.contextState.segmentStartRadius,
      this.contextState.segmentEndRadius,
    );
    // _console.log({ points });
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight(
      {
        type: "segments",
        isConnected: true,
        hasPointRadii: hasPointRadii(points),
        lengths: points
          .slice(1)
          .map((point, i) => getPolylineLength([points[i], point])),
      },
      withMaxPointRadius(this.contextState, points),
    );
    this.#rearDrawStack.push(() =>
      this.#drawSegmentsToCanvas(points, contextState),
    );
    this.#recordFrameCall("drawSegments", [points, sendImmediately], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawSegments,
        points,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #drawArcToCanvas(
    offsetX: number,
    offsetY: number,
    radius: number,
    startAngle: number,
    angleOffset: number,
    isRadians: boolean,
    contextState: DisplayContextState,
  ) {
    this.#drawArcEllipseToCanvas(
      offsetX,
      offsetY,
      radius,
      radius,
      startAngle,
      angleOffset,
      isRadians,
      contextState,
    );
  }

  @ForwardToDeviceIfClient
  async drawArc(
    offsetX: number,
    offsetY: number,
    radius: number,
    startAngle: number,
    angleOffset: number,
    isRadians?: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    startAngle = isRadians ? startAngle : degToRad(startAngle);
    angleOffset = isRadians ? angleOffset : degToRad(angleOffset);
    isRadians = true;

    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "ellipse",
      width: 2 * radius,
      height: 2 * radius,
      isArc: true,
    });
    this.#rearDrawStack.push(() =>
      this.#drawArcToCanvas(
        offsetX,
        offsetY,
        radius,
        startAngle,
        angleOffset,
        isRadians,
        contextState,
      ),
    );
    this.#recordFrameCall("drawArc", [
      offsetX,
      offsetY,
      radius,
      startAngle,
      angleOffset,
      isRadians,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawArc,
        offsetX,
        offsetY,
        radius,
        startAngle,
        angleOffset,
        isRadians,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #drawArcEllipseToCanvas(
    offsetX: number,
    offsetY: number,
    radiusX: number,
    radiusY: number,
    startAngle: number,
    angleOffset: number,
    isRadians: boolean,
    contextState: DisplayContextState,
  ) {
    // _console.log("drawArcEllipseToCanvas");

    startAngle = isRadians ? startAngle : degToRad(startAngle);
    angleOffset = isRadians ? angleOffset : degToRad(angleOffset);
    isRadians = true;

    this.#updateContext(contextState);

    this.#save();
    const localBox = this.#getRectBoundingBox(
      radiusX * 2,
      radiusY * 2,
      contextState,
    );
    const rotatedLocalBox = this.#rotateBoundingBox(
      localBox,
      contextState.rotation,
    );
    const rotatedBox = this.#offsetBoundingBox(
      rotatedLocalBox,
      offsetX,
      offsetY,
    );
    this.#applyClip(rotatedBox, contextState);
    if (this.#clearBoundingBoxOnDraw) {
      this.#clearBoundingBox(rotatedBox, contextState);
    }
    this.#transformContext(offsetX, offsetY, contextState.rotation);
    this.#applyRotationClip(localBox, contextState);

    const outerPadding = this.#getOuterPadding(contextState.lineWidth);
    const startX = localBox.x + outerPadding;
    const startY = localBox.y + outerPadding;
    const centerX = startX + radiusX;
    const centerY = startY + radiusY;

    // draw elliptical pie slice (includes radial lines)
    this.context.beginPath();
    this.context.moveTo(centerX, centerY);
    const clockwise = angleOffset > 0;
    const endAngle = startAngle + angleOffset;

    this.context.ellipse(
      centerX,
      centerY,
      radiusX,
      radiusY,
      0,
      startAngle,
      endAngle,
      !clockwise,
    );
    this.context.closePath();
    this.context.fill();

    // Stroke only the elliptical arc
    if (contextState.lineWidth > 0) {
      this.context.beginPath();
      this.context.ellipse(
        centerX,
        centerY,
        radiusX,
        radiusY,
        0,
        startAngle,
        endAngle,
        !clockwise,
      );
      this.context.stroke();
    }

    this.#restore();
  }
  @ForwardToDeviceIfClient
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
    const { isSending } = takeDisplayInternalCall();
    startAngle = isRadians ? startAngle : degToRad(startAngle);
    angleOffset = isRadians ? angleOffset : degToRad(angleOffset);
    isRadians = true;

    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "ellipse",
      width: 2 * radiusX,
      height: 2 * radiusY,
      isArc: true,
    });
    this.#rearDrawStack.push(() =>
      this.#drawArcEllipseToCanvas(
        offsetX,
        offsetY,
        radiusX,
        radiusY,
        startAngle,
        angleOffset,
        isRadians,
        contextState,
      ),
    );
    this.#recordFrameCall("drawArcEllipse", [
      offsetX,
      offsetY,
      radiusX,
      radiusY,
      startAngle,
      angleOffset,
      isRadians,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawArcEllipse,
        offsetX,
        offsetY,
        radiusX,
        radiusY,
        startAngle,
        angleOffset,
        isRadians,
        sendImmediately,
      );
    }
  }

  #bitmapCanvas = document.createElement("canvas");
  #bitmapContext!: CanvasRenderingContext2D;
  async #drawBitmapToCanvas(
    offsetX: number,
    offsetY: number,
    bitmap: DisplayBitmap,
    contextState: DisplayContextState,
    isZeroTransparent = false,
  ) {
    this.#updateContext(contextState);

    const { bitmapScaleX, bitmapScaleY } = contextState;
    const width = bitmap.width * Math.abs(bitmapScaleX);
    const height = bitmap.height * Math.abs(bitmapScaleY);

    this.#save();
    const localBox = this.#getRectBoundingBox(
      width,
      height,
      contextState,
      false,
    );
    const rotatedLocalBox = this.#rotateBoundingBox(
      localBox,
      contextState.rotation,
    );
    const rotatedBox = this.#offsetBoundingBox(
      rotatedLocalBox,
      offsetX,
      offsetY,
    );
    this.#applyClip(rotatedBox, contextState);
    if (this.#clearBoundingBoxOnDraw) {
      this.#clearBoundingBox(rotatedBox, contextState);
    }
    this.#transformContext(offsetX, offsetY, contextState.rotation);
    this.#applyRotationClip(localBox, contextState);

    this.#bitmapCanvas.width = bitmap.width;
    this.#bitmapCanvas.height = bitmap.height;

    const bitmapImageData = this.#bitmapContext.createImageData(
      bitmap.width,
      bitmap.height,
    );
    const rawBitmapImageData = bitmapImageData.data;

    const startX = localBox.x;
    const startY = localBox.y;
    bitmap.pixels.forEach((pixel, pixelIndex) => {
      if (isZeroTransparent && pixel == 0) {
        return; // stays fully transparent (createImageData is zeroed)
      }
      let colorIndex = contextState.bitmapColorIndices[pixel];
      if (this.#useSpriteColorIndices) {
        colorIndex = contextState.spriteColorIndices[colorIndex];
      }
      const color = hexToRGB(this.colors[colorIndex]);
      const opacity = this.#getColorOpacity(colorIndex);

      const imageDataOffset = pixelIndex * 4;

      rawBitmapImageData[imageDataOffset + 0] = color.r;
      rawBitmapImageData[imageDataOffset + 1] = color.g;
      rawBitmapImageData[imageDataOffset + 2] = color.b;
      rawBitmapImageData[imageDataOffset + 3] = Math.floor(opacity * 255);
    });

    // _console.log("rawBitmapImageData", rawBitmapImageData);

    this.#bitmapContext.putImageData(bitmapImageData, 0, 0);
    this.#context.scale(Math.sign(bitmapScaleX), Math.sign(bitmapScaleY));
    this.#context.drawImage(this.#bitmapCanvas, startX, startY, width, height);

    this.#restore();
  }

  assertValidNumberOfColors(numberOfColors: number) {
    _console.assertRangeWithError(
      "numberOfColors",
      numberOfColors,
      2,
      this.numberOfColors,
    );
  }
  assertValidBitmap(bitmap: DisplayBitmap) {
    this.assertValidNumberOfColors(bitmap.numberOfColors);
    assertValidBitmapPixels(bitmap);
  }
  @ForwardToDeviceIfClient
  async drawBitmap(
    offsetX: number,
    offsetY: number,
    bitmap: DisplayBitmap,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("drawBitmap", {
      offsetX,
      offsetY,
      bitmap,
      sendImmediately,
      isSending,
    });
    this.assertValidBitmap(bitmap);
    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "bitmap",
      width: bitmap.width,
      height: bitmap.height,
      numberOfColors: bitmap.numberOfColors,
    });
    // (read now: the bitmap is drawn later, when the flag is no longer set)
    const isZeroTransparent = this.#isDrawingOverlaySprite;
    this.#rearDrawStack.push(() =>
      this.#drawBitmapToCanvas(
        offsetX,
        offsetY,
        bitmap,
        contextState,
        isZeroTransparent,
      ),
    );
    this.#recordFrameCall("drawBitmap", [
      offsetX,
      offsetY,
      bitmap,
      sendImmediately,
    ], { isSending });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawBitmap,
        offsetX,
        offsetY,
        bitmap,
        sendImmediately,
      );
    }
  }

  // SPRITES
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

  async uploadSpriteSheet(spriteSheet: DisplaySpriteSheet) {
    _console.log("uploadSpriteSheet", spriteSheet);
    verifySpriteSheet(spriteSheet);
    const isPending =
      this.deviceDisplayManager?.pendingSpriteSheet == spriteSheet;
    spriteSheet = structuredClone(spriteSheet);
    if (isPending) {
      _console.log("spriteSheet is already pending under device - won't copy");
      this.deviceDisplayManager!.pendingSpriteSheet = spriteSheet;
    }

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { displayCanvas: this },
        this.deviceDisplayManager!.uploadSpriteSheet,
        spriteSheet,
      );
      const spriteSheetIndex =
        this.deviceDisplayManager!.spriteSheetIndices[spriteSheet.name];
      _console.assertWithError(
        spriteSheetIndex != undefined,
        `no spriteSheetIndex found for spriteSheetName "${spriteSheet.name}"`,
      );
      this.#spriteSheets[spriteSheet.name] = spriteSheet;
      this.#spriteSheetIndices[spriteSheet.name] = spriteSheetIndex;
      _console.log(
        `updated spriteSheetIndex #${this.#spriteSheetIndices[spriteSheet.name]} for spriteSheet "${spriteSheet.name}" after uploading to device`,
      );

      if (
        spriteSheetIndex ==
        // @ts-expect-error
        this.deviceDisplayManager!._pendingSelectedSpriteSheetIndex
      ) {
        await callDisplayInternal({ isSending: true }, this.selectSpriteSheet, spriteSheet.name, true);
      }
    } else {
      this.#spriteSheets[spriteSheet.name] = spriteSheet;
      _console.log(`added spriteSheet "${spriteSheet.name}" (no index)`);
    }
  }
  async uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]) {
    _console.log("uploadSpriteSheets", spriteSheets);
    for (const spriteSheet of spriteSheets) {
      _console.log(`uploading spriteSheet "${spriteSheet.name}"...`);
      await this.uploadSpriteSheet(spriteSheet);
    }
    _console.log("finished uploadSpriteSheets", spriteSheets);
  }
  assertLoadedSpriteSheet(spriteSheetName: string) {
    assertLoadedSpriteSheet(this, spriteSheetName);
  }
  @ForwardToDeviceIfClient
  assertSelectedSpriteSheet(spriteSheetName: string) {
    const { isSending } = takeDisplayInternalCall();
    assertSelectedSpriteSheet(this, spriteSheetName, isSending);
  }
  @ForwardToDeviceIfClient
  assertAnySelectedSpriteSheet() {
    const { isSending } = takeDisplayInternalCall();
    assertAnySelectedSpriteSheet(this, isSending);
  }
  @ForwardToDeviceIfClient
  assertSprite(spriteName: string) {
    const { isSending } = takeDisplayInternalCall();
    return assertSprite(this, spriteName, isSending);
  }
  @ForwardToDeviceIfClient
  getSprite(
    spriteName: string,
  ): DisplaySprite | undefined {
    const { isSending } = takeDisplayInternalCall();
    return getSprite(this, spriteName, isSending);
  }
  @ForwardToDeviceIfClient
  getSpriteSheetPalette(
    paletteName: string,
  ): DisplaySpriteSheetPalette | undefined {
    const { isSending } = takeDisplayInternalCall();
    return getSpriteSheetPalette(this, paletteName, isSending);
  }
  @ForwardToDeviceIfClient
  getSelectedSpriteSheet() {
    const { isSending } = takeDisplayInternalCall();
    if (this.contextState.spriteSheetName) {
      return this.#spriteSheets[this.contextState.spriteSheetName];
    }
  }
  @ForwardToDeviceIfClient
  getSelectedSpriteSheetIndex() {
    const { isSending } = takeDisplayInternalCall();
    return this.#spriteSheetIndices[
      callDisplayInternal({ isSending }, this.getSelectedSpriteSheetName)!
    ];
  }
  @ForwardToDeviceIfClient
  getSelectedSpriteSheetName() {
    const { isSending } = takeDisplayInternalCall();
    return callDisplayInternal({ isSending }, this.getSelectedSpriteSheet)?.name;
  }
  @ForwardToDeviceIfClient
  async selectSpriteSheet(
    spriteSheetName: string,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("selectSpriteSheet", {
      spriteSheetName,
      sendImmediately,
      isSending,
    });
    this.assertLoadedSpriteSheet(spriteSheetName);
    const differences = this.#contextStateHelper.update({
      spriteSheetName,
    });

    if (
      isSending &&
      // @ts-expect-error
      this.deviceDisplayManager!._pendingSelectedSpriteSheetIndex != undefined
    ) {
      _console.log(
        // @ts-expect-error
        `clearing _pendingSelectedSpriteSheetIndex #${this.deviceDisplayManager!._pendingSelectedSpriteSheetIndex}`,
      );
      // @ts-expect-error
      this.deviceDisplayManager!._pendingSelectedSpriteSheetIndex = undefined;
    }

    this.#recordFrameCall("selectSpriteSheet", [
      spriteSheetName,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.selectSpriteSheet,
        spriteSheetName,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#onContextStateUpdate(differences);
  }
  #runSpriteCommand(
    command: DisplayContextCommand,
    contextState: DisplayContextState,
  ) {
    // _console.log("runSpriteCommand", command);
    if (command.type == "drawSprite") {
      const spriteSheet = this.spriteSheets[contextState.spriteSheetName!];
      const sprite = spriteSheet.sprites[command.spriteIndex];
      if (sprite) {
        _console.log("drawing sub sprite", sprite);
        const _contextState = structuredClone(this.contextState);
        this.#saveContextForSprite(
          command.offsetX,
          command.offsetY,
          sprite,
          _contextState,
        );
        sprite.commands.forEach((command) => {
          this.#runSpriteCommand(command, _contextState);
        });
        this.#restoreContextForSprite();
      } else {
        _console.error(
          `sprite index ${command.spriteIndex} not found in spriteSheet`,
        );
      }
    } else {
      this.runContextCommand(command);
    }
  }
  #drawSpriteToCanvas(
    offsetX: number,
    offsetY: number,
    sprite: DisplaySprite,
    contextState: DisplayContextState,
  ) {
    _console.log("drawSprite");
    //this.#setIgnoreDevice(true);
    this.#saveContextForSprite(offsetX, offsetY, sprite, contextState);
    this.#setIsDrawingSprite(true);

    sprite.commands.forEach((command) => {
      this.#runSpriteCommand(command, contextState);
    });

    this.#restoreContextForSprite();
    this.#setIsDrawingSprite(false);
    //this.#setIgnoreDevice(false);
    _console.log("finished drawSprite");
  }
  @ForwardToDeviceIfClient
  async drawSprite(
    offsetX: number,
    offsetY: number,
    spriteName: string,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("drawSprite", { offsetX, offsetY, spriteName });
    _console.assertWithError(
      callDisplayInternal({ isSending }, this.getSelectedSpriteSheet),
      "no spriteSheet selected",
    );
    const sprite = callDisplayInternal({ isSending }, this.getSelectedSpriteSheet)?.sprites.find(
      (sprite) => sprite.name == spriteName,
    );
    _console.assertWithError(sprite, `sprite "${spriteName}" not found`);
    _console.assertWithError("width" in sprite!, "sprite has no width");
    _console.assertWithError("height" in sprite!, "sprite has no height");

    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({
      type: "sprite",
      width: sprite!.width,
      height: sprite!.height,
    });
    this.#drawSpriteToCanvas(offsetX, offsetY, sprite!, contextState);

    this.#recordFrameCall("drawSprite", [
      offsetX,
      offsetY,
      spriteName,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawSprite,
        offsetX,
        offsetY,
        spriteName,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #drawSpritesToCanvas(
    offsetX: number,
    offsetY: number,
    spriteLines: DisplaySpriteLines,
    contextState: DisplayContextState,
  ) {
    _console.log("#drawSpritesToCanvas", spriteLines);

    const { expandedSpritesLines, lineBreadths, localSize, size } =
      getSpriteLinesMetrics(spriteLines, this.#spriteSheets, contextState);

    const isSpritesDirectionPositive = isDirectionPositive(
      contextState.spritesDirection,
    );
    const isSpritesLineDirectionPositive = isDirectionPositive(
      contextState.spritesLineDirection,
    );

    const isSpritesDirectionHorizontal = isDirectionHorizontal(
      contextState.spritesDirection,
    );
    const isSpritesLineDirectionHorizontal = isDirectionHorizontal(
      contextState.spritesLineDirection,
    );

    const areSpritesDirectionsOrthogonal =
      isSpritesDirectionHorizontal != isSpritesLineDirectionHorizontal;

    const breadthSizeKey = isSpritesDirectionHorizontal ? "width" : "height";

    const spritesBreadthSign = isSpritesDirectionPositive ? 1 : -1;
    const spritesDepthSign = isSpritesLineDirectionPositive ? 1 : -1;

    //this.#setIgnoreDevice(true);
    this.#setCanvasContextTransform(
      offsetX,
      offsetY,
      localSize.width,
      localSize.height,
      contextState,
    );
    this.#setIsDrawingSprite(true);

    this.#saveContext();

    this.clearCrop();
    this.clearRotation();
    this.clearRotationCrop();
    this.resetSpriteScale();

    if (isSpritesDirectionHorizontal) {
      if (isSpritesDirectionPositive) {
        this.setHorizontalAlignment("start");
      } else {
        this.setHorizontalAlignment("end");
      }
    } else {
      if (isSpritesDirectionPositive) {
        this.setVerticalAlignment("start");
      } else {
        this.setVerticalAlignment("end");
      }
    }

    if (areSpritesDirectionsOrthogonal) {
      if (isSpritesLineDirectionHorizontal) {
        if (isSpritesLineDirectionPositive) {
          this.setHorizontalAlignment("start");
        } else {
          this.setHorizontalAlignment("end");
        }
      } else {
        if (isSpritesLineDirectionPositive) {
          this.setVerticalAlignment("start");
        } else {
          this.setVerticalAlignment("end");
        }
      }
    } else {
      if (isSpritesDirectionHorizontal) {
        this.setVerticalAlignment("start");
      } else {
        this.setHorizontalAlignment("start");
      }
    }

    let spritesBreadthStart = 0;
    switch (contextState.spritesDirection) {
      case "right":
        spritesBreadthStart = -localSize.width / 2;
        break;
      case "left":
        spritesBreadthStart = localSize.width / 2;
        break;
      case "up":
        spritesBreadthStart = localSize.height / 2;
        break;
      case "down":
        spritesBreadthStart = -localSize.height / 2;
        break;
    }

    const spriteOffset = {
      x: 0,
      y: 0,
    };

    const breadthOffsetKey = isSpritesDirectionHorizontal ? "x" : "y";
    const depthOffsetKey = isSpritesLineDirectionHorizontal ? "x" : "y";

    const signedSpritesSpacing =
      spritesBreadthSign * contextState.spritesSpacing;
    const signedSpriteLineSpacing =
      spritesDepthSign * contextState.spritesLineSpacing;
    const signedSpriteLineHeight =
      spritesDepthSign * contextState.spritesLineHeight;

    if (!areSpritesDirectionsOrthogonal) {
      spriteOffset[breadthOffsetKey] = spritesBreadthStart;
    }

    if (areSpritesDirectionsOrthogonal) {
      switch (contextState.spritesLineDirection) {
        case "right":
          spriteOffset[depthOffsetKey] = -localSize.width / 2;
          break;
        case "left":
          spriteOffset[depthOffsetKey] = localSize.width / 2;
          break;
        case "up":
          spriteOffset[depthOffsetKey] = localSize.height / 2;
          break;
        case "down":
          spriteOffset[depthOffsetKey] = -localSize.height / 2;
          break;
      }
    } else {
      switch (contextState.spritesDirection) {
        case "right":
        case "left":
          spriteOffset.y = -localSize.height / 2;
          break;
        case "up":
        case "down":
          spriteOffset.x = -localSize.width / 2;
          break;
      }
    }

    expandedSpritesLines.forEach((_spritesLine, lineIndex) => {
      const spritesLineBreadth = lineBreadths[lineIndex];
      if (areSpritesDirectionsOrthogonal) {
        switch (contextState.spritesLineAlignment) {
          case "start":
            spriteOffset[breadthOffsetKey] = spritesBreadthStart;
            break;
          case "center":
            spriteOffset[breadthOffsetKey] =
              spritesBreadthStart +
              spritesBreadthSign *
                ((localSize[breadthSizeKey] - spritesLineBreadth) / 2);
            break;
          case "end":
            spriteOffset[breadthOffsetKey] =
              spritesBreadthStart +
              spritesBreadthSign *
                (localSize[breadthSizeKey] - spritesLineBreadth);
            break;
        }
      }
      const lineStart = spriteOffset[breadthOffsetKey];
      const { placements, breadth: lineLayoutBreadth } =
        layoutExpandedSpriteLine(_spritesLine, contextState);
      placements.forEach(
        ({ sprite, along, across, isOverlay, overlapsPrevious }) => {
          const _spriteOffset = {
            x: spriteOffset.x,
            y: spriteOffset.y,
          };
          _spriteOffset[breadthOffsetKey] =
            lineStart + spritesBreadthSign * along;

          const spriteAlignmentOffsetKey = isSpritesDirectionHorizontal
            ? "y"
            : "x";
          const spriteDepth = isSpritesDirectionHorizontal
            ? sprite.height
            : sprite.width;

          switch (contextState.spritesAlignment) {
            case "start":
              break;
            case "center":
              _spriteOffset[spriteAlignmentOffsetKey] +=
                spritesDepthSign *
                ((contextState.spritesLineHeight - spriteDepth) / 2);
              break;
            case "end":
              _spriteOffset[spriteAlignmentOffsetKey] +=
                spritesDepthSign *
                (contextState.spritesLineHeight - spriteDepth);
              break;
          }
          _spriteOffset[spriteAlignmentOffsetKey] += spritesDepthSign * across;

          // like the firmware, bitmap 0 values are transparent in overlaid sprites (and ones overlapping the previous
          // sprite, so they don't erase its overhang)
          this.#isDrawingOverlaySprite = isOverlay || Boolean(overlapsPrevious);
          const spriteContextState = structuredClone(this.contextState);
          this.#saveContextForSprite(
            _spriteOffset.x,
            _spriteOffset.y,
            sprite,
            spriteContextState,
          );
          sprite.commands.forEach((command) => {
            this.#runSpriteCommand(command, spriteContextState);
          });
          this.#restoreContextForSprite();
          this.#isDrawingOverlaySprite = false;
        },
      );

      spriteOffset[breadthOffsetKey] =
        lineStart + spritesBreadthSign * lineLayoutBreadth;
      if (areSpritesDirectionsOrthogonal) {
        spriteOffset[depthOffsetKey] += signedSpriteLineHeight;
      }
      spriteOffset[depthOffsetKey] += signedSpriteLineSpacing;
    });

    this.#resetCanvasContextTransform();
    this.#restoreContext();

    this.#setIsDrawingSprite(false);
    //this.#setIgnoreDevice(false);

    _console.log("finished #drawSpritesToCanvas");
  }
  @ForwardToDeviceIfClient
  async drawSprites(
    offsetX: number,
    offsetY: number,
    spriteLines: DisplaySpriteLines,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    assertValidSpriteLines(this, spriteLines);

    const contextState = structuredClone(this.contextState);
    if (contextState.spritesLineHeight == 0) {
      // 0 (the default): the line height of the sheets drawn from, for just this draw (as the device does)
      contextState.spritesLineHeight = getSpriteLinesLineHeight(
        spriteLines,
        this.spriteSheets,
        contextState,
      );
      _console.assertWithError(
        contextState.spritesLineHeight > 0,
        "no line height for these sprites: upload their sprite sheet first, or call setSpritesLineHeight",
      );
    }
    this.#addSpritesDrawWeight(spriteLines, contextState);
    this.#drawSpritesToCanvas(offsetX, offsetY, spriteLines, contextState);

    this.#recordFrameCall("drawSprites", [
      offsetX,
      offsetY,
      spriteLines,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.drawSprites,
        offsetX,
        offsetY,
        spriteLines,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  async drawSpriteFromSpriteSheet(
    offsetX: number,
    offsetY: number,
    spriteName: string,
    spriteSheet: DisplaySpriteSheet,
    paletteName?: string,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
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
  /**
   * Draws text with the uploaded sprite sheets, at (offsetX, offsetY) by the current alignment.
   * @example drawSpriteText(320, 200, "Hello", { colorIndex: 1, maxLineBreadth: 600 })
   * The 4th argument is an options object (DrawSpriteTextOptions), or the original requireAll (then maxLineBreadth
   * and separators).
   *
   * Line height: the sheets' own unless setSpritesLineHeight set one, and colorIndex: for this text only. Both are
   * applied and put back, a few bytes per frame. For text drawn every frame, set them once by hand
   * (setSpritesLineHeight, selectSpriteColor): they stay set, so later frames send nothing extra
   */
  @ForwardToDeviceIfClient
  async drawSpriteText(
    offsetX: number,
    offsetY: number,
    string: string,
    requireAllOrOptions?: boolean | DrawSpriteTextOptions,
    maxLineBreadth?: number,
    separators?: string[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("drawSpriteText", { offsetX, offsetY, string, isSending });
    const options = getDrawSpriteTextOptions(
      this,
      requireAllOrOptions,
      maxLineBreadth,
      separators,
    );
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
    const previousColorIndex = this.contextState.spriteColorIndices[1];
    if (colorIndex == undefined || colorIndex == previousColorIndex) {
      await callDisplayInternal(
        { isSending },
        this.drawSprites,
        offsetX,
        offsetY,
        spriteLines,
        sendImmediately,
      );
      return;
    }
    _console.assertWithError(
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
  @ForwardToDeviceIfClient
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
      this.contextState,
      requireAll,
      maxLineBreadth,
      separators,
    );
  }
  @ForwardToDeviceIfClient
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
      this.contextState,
      requireAll,
      maxLineBreadth,
      separators,
    );
  }

  /** @deprecated renamed drawSpriteText */
  drawSpritesString(...args: Parameters<DisplayCanvas["drawSpriteText"]>) {
    return this.drawSpriteText(...args);
  }
  /** @deprecated renamed textToSpriteLines */
  stringToSpriteLines(...args: Parameters<DisplayCanvas["textToSpriteLines"]>) {
    return this.textToSpriteLines(...args);
  }
  /** @deprecated renamed textToSpriteLinesMetrics */
  stringToSpriteLinesMetrics(
    ...args: Parameters<DisplayCanvas["textToSpriteLinesMetrics"]>
  ) {
    return this.textToSpriteLinesMetrics(...args);
  }

  // BRIGHTNESS
  #brightness: number = 50;
  get brightness() {
    return this.#brightness;
  }
  get #brightnessOpacity() {
    return this.brightness / 100;
  }
  #didSetBrightness = false;
  #flushBrightness() {
    if (!this.#didSetBrightness) {
      return false;
    }
    _console.log("flushBrightness");
    this.#didSetBrightness = false;
    return true;
  }
  async setBrightness(newBrightness: number, sendImmediately?: boolean) {
    if (this.#brightness == newBrightness) {
      // _console.log(`redundant brightness ${newBrightness}`);
      return;
    }
    this.#brightness = newBrightness;
    // _console.log({ brightness: this.brightness });
    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { displayCanvas: this },
        this.deviceDisplayManager!.setBrightness,
        newBrightness,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
    this.#didSetBrightness = true;
    this.#dispatchEvent("brightness", { brightness: this.brightness });
  }
  async #resetBrightness() {
    await this.setBrightness(50);
  }
  async #updateDeviceDrawCallback(updateSelf?: boolean) {
    if (!this.device?.isConnected) {
      return;
    }
    _console.log("#updateDeviceDrawCallback", { updateSelf });
    if (updateSelf) {
      this.setDrawCallback(this.deviceDisplayManager!.drawCallback);
    } else {
      this.deviceDisplayManager!.setDrawCallback(this.drawCallback);
    }
  }
  async #updateDeviceBrightness(
    sendImmediately?: boolean,
    updateSelf?: boolean,
  ) {
    if (!this.device?.isConnected) {
      return;
    }
    // _console.log("updateDeviceBrightness");
    if (!this.deviceDisplayManager!.hasBrightness) {
      return; // (e.g. e-paper)
    }
    if (updateSelf) {
      await this.setBrightness(
        this.deviceDisplayManager!.brightness,
        sendImmediately,
      );
    } else {
      await callDisplayInternal(
        { displayCanvas: this },
        this.deviceDisplayManager!.setBrightness,
        this.brightness,
        sendImmediately,
      );
    }
  }
  async #updateDeviceSpriteSheets(updateSelf?: boolean) {
    if (!this.device?.isConnected) {
      return;
    }
    _console.log("updateDeviceSpriteSheets", { updateSelf });

    const directDeviceSpriteSheets: DisplaySpriteSheet[] = [];
    if (updateSelf) {
      Object.values(this.deviceDisplayManager!.spriteSheets).forEach(
        (spriteSheet) => {
          const spriteSheetIndex =
            this.deviceDisplayManager!.spriteSheetIndices[spriteSheet.name];
          this.#spriteSheets[spriteSheet.name] = spriteSheet;
          this.#spriteSheetIndices[spriteSheet.name] = spriteSheetIndex;
          this.spriteSheetIndices[spriteSheet.name];
          _console.log(
            `updated spriteSheetIndex #${this.#spriteSheetIndices[spriteSheet.name]} for spriteSheet "${spriteSheet.name}" after adding directly from device`,
          );
          directDeviceSpriteSheets.push(spriteSheet);
        },
      );
      _console.log("directDeviceSpriteSheets", directDeviceSpriteSheets);
    }

    const sortedSpriteSheets = Object.values(this.spriteSheets)
      .sort(
        (a, b) =>
          this.spriteSheetIndices[a.name] - this.spriteSheetIndices[b.name],
      )
      .filter((spriteSheet) => {
        const alreadyIncluded = directDeviceSpriteSheets.includes(spriteSheet);
        if (alreadyIncluded) {
          _console.log(
            `spriteSheet "${spriteSheet.name} already included in device - skipping"`,
            spriteSheet,
          );
        }
        return !alreadyIncluded;
      });
    _console.log("sortedSpriteSheets", sortedSpriteSheets);

    await this.uploadSpriteSheets(sortedSpriteSheets);
  }
  async #updateDeviceSelectedSpriteSheet(
    sendImmediately?: boolean,
    isSending?: boolean,
    updateSelf?: boolean,
  ) {
    if (!this.device?.isConnected) {
      return;
    }
    if (!callDisplayInternal({ isSending }, this.getSelectedSpriteSheetName)) {
      return;
    }
    _console.log("updateDeviceSelectedSpriteSheet", {
      sendImmediately,
      isSending,
      updateSelf,
    });

    if (this.deviceDisplayManager) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager.selectSpriteSheet,
        callDisplayInternal({ isSending }, this.getSelectedSpriteSheetName)!,
        sendImmediately,
      );
    }
  }

  // CONTEXT COMMANDS
  async runContextCommand(
    command: DisplayContextCommand,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return runDisplayContextCommand(this, command, sendImmediately, isSending);
  }
  async runContextCommands(
    commands: DisplayContextCommand[],
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    return runDisplayContextCommands(
      this,
      commands,
      sendImmediately,
      isSending,
    );
  }
  async parseContextCommands(
    dataView: DataView,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.log("parseContextCommands", dataView, {
      sendImmediately,
      isSending,
    });

    const parsedContextCommands = parseDisplayContextCommands(this, dataView);
    _console.log("parsedContextCommands", parsedContextCommands);
    await callDisplayInternal(
      { isSending },
      this.runContextCommands,
      parsedContextCommands,
      sendImmediately,
    );
  }

  get #contextScale() {
    const transform = this.#context.getTransform();
    const scaleX = transform.a;
    const scaleY = transform.d;
    return { x: scaleX, y: scaleY };
  }
  #setCanvasContextTransform(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    contextState: DisplayContextState,
  ) {
    this.#rearDrawStack.push(() => {
      const scaledWidth = width * Math.abs(contextState.spriteScaleX);
      const scaledHeight = height * Math.abs(contextState.spriteScaleY);

      this.#save();
      const localBox = this.#getRectBoundingBox(
        scaledWidth,
        scaledHeight,
        contextState,
        false,
      );
      const rotatedLocalBox = this.#rotateBoundingBox(
        localBox,
        contextState.rotation,
      );
      const rotatedBox = this.#offsetBoundingBox(
        rotatedLocalBox,
        offsetX,
        offsetY,
      );
      this.#applyClip(rotatedBox, contextState);
      if (this.#clearBoundingBoxOnDraw) {
        this.#clearBoundingBox(rotatedBox, contextState);
      }
      this.#transformContext(offsetX, offsetY, contextState.rotation);
      this.#applyRotationClip(localBox, contextState);

      this.#correctAlignmentTranslation(localBox, contextState);
      this.#scaleContext(contextState.spriteScaleX, contextState.spriteScaleY);
      const scaleX = Math.abs(contextState.spriteScaleX);
      const scaleY = Math.abs(contextState.spriteScaleY);
      this.#curveScaleStack.push({
        max: this.#curveScale * Math.max(scaleX, scaleY),
        min: this.#pixelScale * Math.min(scaleX, scaleY),
      });
    });
  }
  #resetCanvasContextTransform() {
    this.#rearDrawStack.push(() => {
      //_console.log("reset transform");
      this.#restore();
      this.#curveScaleStack.pop();
    });
  }
  /** how much larger than its own units what's being drawn is (sprites drawn with a sprite scale): most and least */
  #curveScaleStack: { max: number; min: number }[] = [];
  get #curveScale() {
    return this.#curveScaleStack.at(-1)?.max ?? 1;
  }
  /** screen pixels per unit of what's being drawn, in its thinnest direction (like the firmware) */
  get #pixelScale() {
    const scale = this.#curveScaleStack.at(-1)?.min ?? 1;
    return scale > 0 ? scale : 1;
  }
  /**
   * curves are flattened in their own units, so in a sprite drawn smaller the tolerance is divided by its scale, to
   * stay within displayCurveTolerance px on screen with no more points than needed - like the firmware (between
   * minDisplayCurveToleranceScale and maxDisplayCurveToleranceScale: not finer in sprites drawn larger, for speed)
   */
  get #curveToleranceSquared() {
    const scale = clamp(this.#curveScale, minDisplayCurveToleranceScale, maxDisplayCurveToleranceScale);
    return (displayCurveTolerance / scale) ** 2;
  }

  #_ignoreDevice = false;
  #_ignoreDeviceCounter = 0;
  #setIgnoreDevice(newIgnoreDevice: boolean, override = false) {
    if (override) {
      this.#_ignoreDeviceCounter = newIgnoreDevice ? 1 : 0;
    } else {
      this.#_ignoreDeviceCounter += newIgnoreDevice ? 1 : -1;
      this.#_ignoreDeviceCounter = Math.max(0, this.#_ignoreDeviceCounter);
      _console.log({
        ignoreDeviceCounter: this.#_ignoreDeviceCounter,
      });
    }
    const ignoreDevice = this.#_ignoreDeviceCounter > 0;
    this.#_ignoreDevice = ignoreDevice;
    _console.log({
      ignoreDevice,
    });
    this.#rearDrawStack.push(() => {
      //_console.log({ ignoreDevice });
      this.#_ignoreDevice = ignoreDevice;
    });
  }
  get ignoreDevice() {
    return this.#ignoreDevice;
  }
  get #ignoreDevice() {
    if (this.#_ignoreDevice) {
      return true;
    }
    if (this.#isDrawingBlankSprite) {
      return this.#isDrawingSpriteCounter > 1;
    }
    return this.#isDrawingSprite;
  }
  get #useSpriteColorIndices() {
    return this.#isDrawingSprite;
  }
  #spriteContextStack: DisplayContextState[] = [];
  #spriteStack: DisplaySprite[] = [];
  #saveContextForSprite(
    offsetX: number,
    offsetY: number,
    sprite: DisplaySprite | DisplaySize,
    contextState: DisplayContextState,
  ) {
    this.#setCanvasContextTransform(
      offsetX,
      offsetY,
      sprite.width,
      sprite.height,
      contextState,
    );

    if ("name" in sprite) {
      _console.assertWithError(
        !this.#spriteStack.includes(sprite),
        `cyclical sprite ${sprite.name} found in stack`,
      );
    }

    _console.log("#saveContextForSprite", contextState);
    this.#spriteContextStack.push(contextState);
    this.#resetContextState(true, true);
  }
  #restoreContextForSprite() {
    this.#resetCanvasContextTransform();

    const contextState = this.#spriteContextStack.pop();
    if (!contextState) {
      _console.warn("#spriteContextStack empty");
      return;
    }
    _console.log("#restoreContextForSprite", contextState);
    this.#contextStateHelper.update(contextState);
  }

  #runPreviewSpriteCommand(
    command: DisplayContextCommand,
    spriteSheet: DisplaySpriteSheet,
  ) {
    //_console.log("runPreviewSpriteCommand", command);
    if (command.type == "drawSprite") {
      const sprite = spriteSheet.sprites[command.spriteIndex];
      if (sprite) {
        _console.log("drawing sub sprite", sprite);
        const contextState = structuredClone(this.contextState);
        this.#saveContextForSprite(
          command.offsetX,
          command.offsetY,
          sprite,
          contextState,
        );
        sprite.commands.forEach((command) => {
          this.#runPreviewSpriteCommand(command, spriteSheet);
        });
        this.#restoreContextForSprite();
      } else {
        _console.error(
          `spriteIndex ${command.spriteIndex} not found in spriteSheet`,
        );
      }
    } else {
      this.runContextCommand(command);
    }
  }
  previewSprite(
    offsetX: number,
    offsetY: number,
    sprite: DisplaySprite,
    spriteSheet: DisplaySpriteSheet,
  ) {
    //this.#setIgnoreDevice(true);
    const contextState = structuredClone(this.contextState);
    this.#saveContextForSprite(offsetX, offsetY, sprite, contextState);
    this.#setIsDrawingSprite(true);

    sprite.commands.forEach((command) => {
      this.#runPreviewSpriteCommand(command, spriteSheet);
    });

    this.#restoreContextForSprite();
    this.#setIsDrawingSprite(false);
    //this.#setIgnoreDevice(false);
  }
  previewSpriteCommands(commands: DisplayContextCommand[]) {
    this.#setIsDrawingSprite(true);

    commands.forEach((command) => {
      this.runContextCommand(command);
    });

    this.#setIsDrawingSprite(false);
  }

  // SPRITE SHEET PALETTES

  assertSpriteSheetPalette(paletteName: string) {
    const { isSending } = takeDisplayInternalCall();
    assertSpriteSheetPalette(this, paletteName, isSending);
  }
  @ForwardToDeviceIfClient
  async selectSpriteSheetPalette(
    paletteName: string,
    offset?: number,
    indicesOnly?: boolean,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    await selectSpriteSheetPalette(
      this,
      paletteName,
      offset,
      indicesOnly,
      sendImmediately,
      isSending,
    );
  }

  #reset() {
    this.#setIsDrawingSprite(false, true);
    this.#setIgnoreDevice(false, true);
    this.#resetColors();
    this.#resetOpacities();
    this.#resetContextState();
    this.#resetBrightness();
    Object.keys(this.#spriteSheets).forEach(
      (spriteSheetName) => delete this.#spriteSheets[spriteSheetName],
    );
    Object.keys(this.#spriteSheetIndices).forEach(
      (spriteSheetName) => delete this.#spriteSheetIndices[spriteSheetName],
    );
    this.#isDrawingBlankSprite = false;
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
  async quantizeImage(
    image: CanvasImageSource,
    width: number,
    height: number,
    numberOfColors: number,
    options?: DisplayImageOptions,
  ) {
    return quantizeImage(image, { width, height, numberOfColors, ...options });
  }

  async resizeAndQuantizeImage(
    image: CanvasImageSource,
    width: number,
    height: number,
    numberOfColors: number,
    colors?: string[],
    options?: DisplayImageOptions,
  ) {
    return resizeAndQuantizeImage(image, {
      width,
      height,
      numberOfColors,
      colors,
      ...options,
    });
  }

  serializeSpriteSheet(
    spriteSheet: DisplaySpriteSheet,
    includeHeader?: boolean,
  ): ArrayBuffer {
    return serializeSpriteSheet(this, spriteSheet, includeHeader);
  }
  parseSpriteSheet(
    dataView: DataView<ArrayBuffer>,
    name?: string,
    includesHeader?: boolean,
  ) {
    return parseSpriteSheet(this, dataView, name, includesHeader);
  }

  #startSprite(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    contextState: DisplayContextState,
  ) {
    //this.#setIgnoreDevice(true);
    this.#saveContextForSprite(
      offsetX,
      offsetY,
      { width, height },
      contextState,
    );
    this.#setIsDrawingSprite(true);

    this.#blankSpriteColorIndices =
      this.contextState.spriteColorIndices.slice();
    _console.log("#blankSpriteColorIndices", this.#blankSpriteColorIndices);
  }
  #isDrawingSprite = false;
  /** drawing a combining sprite / attached sprite in drawSprites (bitmap 0 values are transparent) */
  #isDrawingOverlaySprite = false;
  #isDrawingSpriteCounter = 0;
  #setIsDrawingSprite(newIsDrawingSprite: boolean, override = false) {
    if (override) {
      this.#isDrawingSpriteCounter = newIsDrawingSprite ? 1 : 0;
    } else {
      this.#isDrawingSpriteCounter += newIsDrawingSprite ? 1 : -1;
      this.#isDrawingSpriteCounter = Math.max(0, this.#isDrawingSpriteCounter);
      _console.log({
        isDrawingSpriteCounter: this.#isDrawingSpriteCounter,
      });
    }
    const isDrawingSprite = this.#isDrawingSpriteCounter > 0;
    this.#isDrawingSprite = isDrawingSprite;
    _console.log({
      isDrawingSprite,
    });
    this.#rearDrawStack.push(() => {
      //_console.log({ isDrawingSprite });
      this.#isDrawingSprite = isDrawingSprite;
    });
  }
  #isDrawingBlankSprite = false;
  #blankSpriteColorIndices?: number[];
  @ForwardToDeviceIfClient
  async startSprite(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    sendImmediately?: boolean,
  ) {
    const { isSending } = takeDisplayInternalCall();
    _console.assertWithError(
      !this.#isDrawingBlankSprite,
      `already drawing blank sprite`,
    );
    this.#isDrawingBlankSprite = true;

    const contextState = structuredClone(this.contextState);
    this.#addDrawWeight({ type: "sprite", width, height });
    this.#startSprite(offsetX, offsetY, width, height, contextState);

    this.#recordFrameCall("startSprite", [
      offsetX,
      offsetY,
      width,
      height,
      sendImmediately,
    ], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.startSprite,
        offsetX,
        offsetY,
        width,
        height,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
  }
  #endSprite() {
    this.#restoreContextForSprite();
    this.#blankSpriteColorIndices = undefined;
    this.#setIsDrawingSprite(false);
    this.#setIgnoreDevice(false);
  }
  @ForwardToDeviceIfClient
  async endSprite(sendImmediately?: boolean) {
    const { isSending } = takeDisplayInternalCall();
    _console.assertWithError(
      this.#isDrawingBlankSprite,
      `not drawing blank sprite`,
    );
    this.#isDrawingBlankSprite = false;

    this.#endSprite();

    this.#recordFrameCall("endSprite", [sendImmediately], { isSending });

    if (this.device?.isConnected && !this.#ignoreDevice) {
      await callDisplayInternal(
        { isSending, displayCanvas: this },
        this.deviceDisplayManager!.endSprite,
        sendImmediately,
      );
    } else {
      if (sendImmediately) {
        this.#onSentContextCommands();
      }
    }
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
  setDrawCallback(drawCallback?: DisplayDrawCallback) {
    _console.log("setDraw", drawCallback);
    this.#drawCallback = drawCallback;
  }

  async draw() {
    if (this.#isDrawing) {
      _console.log("already drawing - flagging isWaitingToDraw");
      this.#isWaitingToDraw = true;
      return;
    }
    this.#isWaitingToDraw = false;
    this.#isDrawing = true;

    _console.log("draw");
    this.#dispatchEvent("draw", {});

    // a draw callback that throws still ends the frame (showing what it drew), and doesn't stop later draws
    let callbackError: unknown;
    try {
      if (this.#drawCallback) {
        await this.#drawCallback(this);
      } else {
        _console.log("no drawCallback defined");
      }
    } catch (error) {
      callbackError = error;
    }
    try {
      await this.show(true, true);
      _console.log("finished draw");
    } finally {
      this.#isDrawing = false;
      if (this.#isWaitingToDraw) {
        _console.log("drawing again due to flagged isWaitingToDraw");
        this.draw();
      }
    }
    if (callbackError) {
      throw callbackError;
    }
  }
}
export default DisplayCanvas;
