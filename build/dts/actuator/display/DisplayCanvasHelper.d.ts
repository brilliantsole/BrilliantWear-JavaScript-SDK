import Device from "../../Device.ts";
import { DisplayBitmapColorPair, DisplaySpriteColorPair, DisplayBitmap, DisplayBezierCurve, DisplayBezierCurveType, DisplayWireframe } from "./DisplayManager.ts";
import { type DisplayImageOptions } from "./DisplayBitmapUtils.ts";
import { DisplayAlignment, DisplayAlignmentDirection, DisplayContextState, DisplayContextStateKey, DisplayDirection, DisplaySegmentCap, DisplayFillRule, PartialDisplayContextState } from "./DisplayContextState.ts";
import { DisplayDrawCallback, DisplayManagerInterface } from "./DisplayManagerInterface.ts";
import { DisplayScaleDirection, DisplayColorRGB, DisplayCropDirection, DisplayColorRGBOrString } from "./DisplayUtils.ts";
import { EventDispatcherTypes } from "../../utils/EventDispatcher.ts";
import { Vector2 } from "../../utils/MathUtils.ts";
import { DisplayContextCommand } from "./DisplayContextCommand.ts";
import { DisplaySprite, DisplaySpriteLines, DisplaySpriteSheet, DisplaySpriteSheetPalette } from "./DisplaySpriteSheetUtils.ts";
export declare const DisplayCanvasHelperEventTypes: readonly ["contextState", "numberOfColors", "brightness", "color", "colorOpacity", "resize", "update", "ready", "device", "deviceIsConnected", "deviceConnected", "deviceNotConnected", "deviceSpriteSheetUploadStart", "deviceSpriteSheetUploadProgress", "deviceSpriteSheetUploadComplete", "deviceUpdated", "draw"];
export type DisplayCanvasHelperEventType = (typeof DisplayCanvasHelperEventTypes)[number];
export interface DisplayCanvasHelperEventMessages {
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
export type DisplayCanvasHelperEventDispatcherTypes = EventDispatcherTypes<DisplayCanvasHelper, DisplayCanvasHelperEventType, DisplayCanvasHelperEventMessages>;
export type DisplayCanvasHelperEvent = DisplayCanvasHelperEventDispatcherTypes["Event"];
export type DisplayCanvasHelperEventMap = DisplayCanvasHelperEventDispatcherTypes["EventMap"];
export type DisplayCanvasHelperEventListenerMap = DisplayCanvasHelperEventDispatcherTypes["EventListenerMap"];
export type DisplayCanvasHelperEventDispatcher = DisplayCanvasHelperEventDispatcherTypes["EventDispatcher"];
export type BoundDisplayCanvasHelperEventListeners = DisplayCanvasHelperEventDispatcherTypes["BoundEventListeners"];
/** Latency of show()/clear() when no device is connected (see DisplayCanvasHelper.simulatedLatency) */
export type DisplaySimulatedLatency = {
    /** per frame, whatever is drawn: sending the commands, the device parsing them, the "ready" reply */
    baseMs?: number;
    /**
     * per unit of draw weight at processorSpeed 1: 1 ≈ a 32x32 rectangle with an outline. Bigger and more complex draws
     * (curves, bitmaps, rotated shapes, many sprites) weigh more (see DisplayDrawWeight.ts)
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
 * Starting points, not measurements: tune them against a real device
 * (time from show() to the "ready" event in the SDK's logs).
 */
export declare const DisplaySimulatedLatencyPresets: {
    /** ready immediately */
    readonly none: {
        readonly baseMs: 0;
        readonly perDrawMs: 0;
        readonly processorSpeed: 1;
        readonly jitterMs: 0;
        readonly refreshRate: 0;
    };
    /** the previous fixed 50 ms */
    readonly legacy: {
        readonly baseMs: 50;
        readonly perDrawMs: 0;
        readonly processorSpeed: 1;
        readonly jitterMs: 0;
        readonly refreshRate: 0;
    };
    /** fast processor and link, eg ESP32-S3 over WiFi */
    readonly fast: {
        readonly baseMs: 8;
        readonly perDrawMs: 0.2;
        readonly processorSpeed: 1;
        readonly jitterMs: 2;
        readonly refreshRate: 60;
    };
    /** nRF52 + FPGA over Bluetooth, like Frame */
    readonly frame: {
        readonly baseMs: 45;
        readonly perDrawMs: 0.8;
        readonly processorSpeed: 1;
        readonly jitterMs: 8;
        readonly refreshRate: 60;
    };
    /** slow processor and link */
    readonly slow: {
        readonly baseMs: 60;
        readonly perDrawMs: 4;
        readonly processorSpeed: 1;
        readonly jitterMs: 15;
        readonly refreshRate: 30;
    };
};
export type DisplaySimulatedLatencyPreset = keyof typeof DisplaySimulatedLatencyPresets;
export type DisplayBoundingBox = {
    x: number;
    y: number;
    width: number;
    height: number;
};
declare class DisplayCanvasHelper implements DisplayManagerInterface {
    #private;
    private static OnDisplayCanvasHelper;
    constructor();
    get addEventListener(): <T extends "color" | "*" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T, listener: (event: import("../../utils/EventDispatcher.ts").ListenerEvent<DisplayCanvasHelper, "color" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw", DisplayCanvasHelperEventMessages, T>) => void, options?: import("../../utils/EventDispatcher.ts").EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "color" | "*" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T, listener: (event: import("../../utils/EventDispatcher.ts").ListenerEvent<DisplayCanvasHelper, "color" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw", DisplayCanvasHelperEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "color" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("../../utils/EventDispatcher.ts").ListenerEvent<DisplayCanvasHelper, "color" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw", DisplayCanvasHelperEventMessages, T>>;
    get removeEventListeners(): <T extends "color" | "*" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T) => void;
    removeAllEventListeners(): void;
    get canvas(): HTMLCanvasElement | undefined;
    set canvas(newCanvas: HTMLCanvasElement | undefined);
    get context(): CanvasRenderingContext2D;
    setContextState(newState: PartialDisplayContextState, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get width(): number;
    get height(): number;
    get aspectRatio(): number;
    /**
     * The connected device trims and merges the commands queued for it before sending them (default true): what's drawn
     * is the same, with fewer bytes to send. Turn it off to send every command exactly as it was called (eg to compare
     * them with what's sent). See trimContextCommands
     */
    get trimsContextCommands(): boolean;
    set trimsContextCommands(trimsContextCommands: boolean);
    get applyTransparency(): boolean;
    set applyTransparency(newValue: boolean);
    get device(): Device | undefined;
    get deviceDisplayManager(): import("./DisplayManager.ts").default | undefined;
    get isDeviceClientConnectionType(): boolean | undefined;
    get isSettingDevice(): boolean;
    set device(newDevice: Device | undefined);
    flushContextCommands(isSending?: boolean): Promise<void>;
    get numberOfColors(): number;
    set numberOfColors(newNumberOfColors: number);
    assertValidColorIndex(colorIndex: number): void;
    get colors(): string[];
    get opacities(): number[];
    get contextState(): DisplayContextState;
    serializeContextState(other?: PartialDisplayContextState): DisplayContextCommand[];
    show(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean): Promise<void>;
    /**
     * How long show()/clear() take to become ready when no device is connected, to mimic a real device.
     * A preset name ("none", "fast", "frame", "slow") or your own values; set processorSpeed to make the
     * per-draw cost faster (2 = twice as fast) or slower (0.5 = half as fast).
     */
    get simulatedLatency(): Required<DisplaySimulatedLatency>;
    set simulatedLatency(newSimulatedLatency: DisplaySimulatedLatencyPreset | DisplaySimulatedLatency);
    /** shortcut for simulatedLatency.processorSpeed */
    get processorSpeed(): number;
    set processorSpeed(newProcessorSpeed: number);
    /** @deprecated use simulatedLatency = { baseMs } */
    get interval(): number;
    /** @deprecated use simulatedLatency = { baseMs } */
    set interval(newInterval: number);
    /** the summed weight of the draws in the last frame shown (1 ≈ a 32x32 rectangle with an outline) */
    get lastFrameDrawWeight(): number;
    /** the latency of the last show()/clear() without a device, in ms */
    get lastSimulatedLatency(): number;
    get isReady(): boolean;
    /** ms from the last show()/clear() to it being ready (the device's latency, or the simulated one) */
    get lastDrawTime(): number;
    waitUntilReady(): Promise<void>;
    clear(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean): Promise<void>;
    setColor(colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    serializeColors(other?: string[]): DisplayContextCommand[];
    setColorOpacity(colorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setOpacity(opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    serializeOpacities(other?: number[]): DisplayContextCommand[];
    saveContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    restoreContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectBackgroundColor(backgroundColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectFillColor(fillColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectLineColor(lineColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setIgnoreFill(ignoreFill: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setIgnoreLine(ignoreLine: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setFillBackground(fillBackground: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setFillRule(fillRule: DisplayFillRule, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    assertValidLineWidth(lineWidth: number): void;
    setLineWidth(lineWidth: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setAlignment(alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetAlignment(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotation(rotation: number, isRadians: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRotation(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentStartCap(segmentStartCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentEndCap(segmentEndCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentCap(segmentCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentStartRadius(segmentStartRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentEndRadius(segmentEndRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentRadius(segmentRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropTop(cropTop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropRight(cropRight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropBottom(cropBottom: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropLeft(cropLeft: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearCrop(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropTop(rotationCropTop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropRight(rotationCropRight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropBottom(rotationCropBottom: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropLeft(rotationCropLeft: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRotationCrop(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get bitmapColorIndices(): number[];
    get bitmapColors(): string[];
    selectBitmapColor(bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectBitmapColors(bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapColor(bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapColorOpacity(bitmapColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleDirection(direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleX(bitmapScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleY(bitmapScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScale(bitmapScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetBitmapScale(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get spriteColorIndices(): number[];
    get spriteColors(): string[];
    get spriteBitmapColorIndices(): number[];
    get spriteBitmapColors(): string[];
    selectSpriteColor(spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectSpriteColors(spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteColor(spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteColorOpacity(spriteColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteColors(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleDirection(direction: DisplayScaleDirection, spriteScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleX(spriteScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleY(spriteScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScale(spriteScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteScale(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineHeight(spritesLineHeight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesDirectionGeneric(direction: DisplayDirection, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesDirection(spritesDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineDirection(spritesLineDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesSpacingGeneric(spacing: number, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesSpacing(spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineSpacing(spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesAlignmentGeneric(alignment: DisplayAlignment, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesAlignment(spritesAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineAlignment(spritesLineAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRect(x: number, y: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawRect(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawRoundRect(offsetX: number, offsetY: number, width: number, height: number, borderRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCircle(offsetX: number, offsetY: number, radius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawRegularPolygon(offsetX: number, offsetY: number, radius: number, numberOfSides: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /** bytes a context command takes in a message (its type included), or undefined if it sends nothing */
    getContextCommandLength(command: DisplayContextCommand): number | undefined;
    /** the largest context command the connected device takes in one message (undefined with no device connected) */
    get maxContextCommandLength(): number | undefined;
    drawPolygon(points: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawWireframe(wireframe: DisplayWireframe, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCurve(curveType: DisplayBezierCurveType, controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCurves(curveType: DisplayBezierCurveType, controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawQuadraticBezierCurve(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawQuadraticBezierCurves(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCubicBezierCurve(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCubicBezierCurves(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    _drawPath(isClosed: boolean, curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawPath(curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawClosedPath(curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSegment(startX: number, startY: number, endX: number, endY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSegments(points: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawArc(offsetX: number, offsetY: number, radius: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawArcEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    assertValidNumberOfColors(numberOfColors: number): void;
    assertValidBitmap(bitmap: DisplayBitmap): void;
    drawBitmap(offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get spriteSheets(): Record<string, DisplaySpriteSheet>;
    get spriteSheetIndices(): Record<string, number>;
    getSpriteSheetByIndex(index: number): DisplaySpriteSheet | undefined;
    uploadSpriteSheet(spriteSheet: DisplaySpriteSheet): Promise<void>;
    uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]): Promise<void>;
    assertLoadedSpriteSheet(spriteSheetName: string): void;
    assertSelectedSpriteSheet(spriteSheetName: string, isSending?: boolean): void;
    assertAnySelectedSpriteSheet(isSending?: boolean): void;
    assertSprite(spriteName: string, isSending?: boolean): void;
    getSprite(spriteName: string, isSending?: boolean): DisplaySprite | undefined;
    getSpriteSheetPalette(paletteName: string, isSending?: boolean): DisplaySpriteSheetPalette | undefined;
    getSelectedSpriteSheet(isSending?: boolean): DisplaySpriteSheet | undefined;
    getSelectedSpriteSheetIndex(isSending?: boolean): number;
    getSelectedSpriteSheetName(isSending?: boolean): string | undefined;
    selectSpriteSheet(spriteSheetName: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSprite(offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSprites(offsetX: number, offsetY: number, spriteLines: DisplaySpriteLines, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSpriteFromSpriteSheet(offsetX: number, offsetY: number, spriteName: string, spriteSheet: DisplaySpriteSheet, paletteName?: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSpritesString(offsetX: number, offsetY: number, string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    stringToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], isSending?: boolean): DisplaySpriteLines;
    stringToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], isSending?: boolean): import("./DisplaySpriteSheetUtils.ts").DisplaySpriteLinesMetrics;
    get brightness(): number;
    setBrightness(newBrightness: number, sendImmediately?: boolean): Promise<void>;
    runContextCommand(command: DisplayContextCommand, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    runContextCommands(commands: DisplayContextCommand[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    parseContextCommands(dataView: DataView, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get ignoreDevice(): boolean;
    previewSprite(offsetX: number, offsetY: number, sprite: DisplaySprite, spriteSheet: DisplaySpriteSheet): void;
    previewSpriteCommands(commands: DisplayContextCommand[]): void;
    assertSpriteSheetPalette(paletteName: string, isSending?: boolean): void;
    selectSpriteSheetPalette(paletteName: string, offset?: number, indicesOnly?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    imageToBitmap(image: CanvasImageSource, width: number, height: number, numberOfColors?: number, options?: DisplayImageOptions): Promise<{
        blob: Blob;
        bitmap: DisplayBitmap;
    }>;
    quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, options?: DisplayImageOptions): Promise<{
        readonly blob: Blob;
        colors: string[];
        colorIndices: number[];
        pixels: Uint8ClampedArray<ArrayBuffer>;
    }>;
    resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): Promise<{
        readonly blob: Blob;
        colors: string[];
        colorIndices: number[];
        pixels: Uint8ClampedArray<ArrayBuffer>;
    }>;
    serializeSpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean): ArrayBuffer;
    parseSpriteSheet(dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean): DisplaySpriteSheet;
    startSprite(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    endSprite(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get isDrawing(): boolean;
    get isWaitingToDraw(): boolean;
    get drawCallback(): DisplayDrawCallback | undefined;
    setDrawCallback(drawCallback?: DisplayDrawCallback): void;
    draw(): Promise<void>;
}
export default DisplayCanvasHelper;
