import Device, { SendMessagesCallback } from "../../Device.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import { Vector2 } from "../../utils/MathUtils.ts";
import { DisplayScaleDirection, DisplayColorRGB, DisplayCropDirection, DisplayColorRGBOrString } from "./DisplayUtils.ts";
import { type DisplayImageOptions } from "./DisplayBitmapUtils.ts";
import { DisplayAlignment, DisplayAlignmentDirection, DisplayContextState, DisplayContextStateKey, DisplayDirection, DisplaySegmentCap, DisplayFillRule, PartialDisplayContextState } from "./DisplayContextState.ts";
import { DisplayContextCommand, DisplayContextCommandType } from "./DisplayContextCommand.ts";
import { DisplayDrawCallback, DisplayManagerInterface, DrawSpriteTextOptions } from "./DisplayManagerInterface.ts";
import { BaseExtendedFileConfiguration, BaseFileConfiguration, OnParseFileCallback, SendFileCallback } from "../../FileTransferManager.ts";
import { DisplaySprite, DisplaySpriteSheetPalette, DisplaySpriteSheet, DisplaySpriteLines } from "./DisplaySpriteSheetUtils.ts";
import { default as DisplayCanvasHelper } from "./DisplayCanvasHelper.ts";
import { ConnectionType } from "../../connection/BaseConnectionManager.ts";
export declare const DefaultNumberOfDisplayColors = 16;
export declare const DisplayCommands: readonly ["sleep", "wake"];
export type DisplayCommand = (typeof DisplayCommands)[number];
export declare const DisplayStatuses: readonly ["awake", "asleep"];
export type DisplayStatus = (typeof DisplayStatuses)[number];
export declare const DisplayInformationTypes: readonly ["type", "width", "height", "pixelDepth"];
export type DisplayInformationType = (typeof DisplayInformationTypes)[number];
export declare const DisplayTypes: readonly ["none", "generic", "monocularLeft", "monocularRight", "binocular"];
export type DisplayType = (typeof DisplayTypes)[number];
export declare const DisplayPixelDepths: readonly ["1", "2", "4"];
export type DisplayPixelDepth = (typeof DisplayPixelDepths)[number];
export declare const DisplayMessageTypes: readonly ["isDisplayAvailable", "displayStatus", "displayInformation", "displayCommand", "getDisplayBrightness", "setDisplayBrightness", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex"];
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
    points: Vector2[];
    edges: DisplayWireframeEdge[];
};
export declare const DisplayBezierCurveTypes: readonly ["segment", "quadratic", "cubic"];
export type DisplayBezierCurveType = (typeof DisplayBezierCurveTypes)[number];
export type DisplayBezierCurve = {
    type: DisplayBezierCurveType;
    controlPoints: Vector2[];
};
export declare const displayCurveTypeBitWidth = 2;
export declare const displayCurveTypesPerByte: number;
export declare const DisplayPointDataTypes: readonly ["int8", "int16", "float"];
export type DisplayPointDataType = (typeof DisplayPointDataTypes)[number];
export declare const displayPointDataTypeToSize: Record<DisplayPointDataType, number>;
export declare const displayPointDataTypeToRange: Record<DisplayPointDataType, {
    min: number;
    max: number;
}>;
export declare const DisplayInformationValues: {
    type: readonly ["none", "generic", "monocularLeft", "monocularRight", "binocular"];
    pixelDepth: readonly ["1", "2", "4"];
};
export declare const RequiredDisplayMessageTypes: DisplayMessageType[];
export declare const DisplayEventTypes: readonly ["isDisplayAvailable", "displayStatus", "displayInformation", "displayCommand", "getDisplayBrightness", "setDisplayBrightness", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "displayContextState", "displayColor", "displayColorOpacity", "displayOpacity", "displaySpriteSheetUploadStart", "displaySpriteSheetUploadProgress", "displaySpriteSheetUploadComplete", "displayDraw"];
export type DisplayEventType = (typeof DisplayEventTypes)[number];
/** sent by the device in place of a spriteSheet index when it couldn't load the spriteSheet */
export declare const DisplaySpriteSheetIndexNone = 255;
export interface DisplayEventMessages {
    isDisplayAvailable: {
        isDisplayAvailable: boolean;
    };
    displayStatus: {
        displayStatus: DisplayStatus;
        previousDisplayStatus: DisplayStatus;
    };
    displayInformation: {
        displayInformation: DisplayInformation;
    };
    getDisplayBrightness: {
        displayBrightness: number;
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
    displayColorOpacity: {
        opacity: number;
        colorIndex: number;
    };
    displayOpacity: {
        opacity: number;
    };
    displayReady: {
        /** ms from show()/clear() to the device reporting that the frame is on screen */
        drawTime: number;
        /** ms since the previous displayReady (eg 1000 / frameInterval = frames per second) */
        frameInterval: number;
    };
    getDisplaySpriteSheetName: {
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
        /** false if the device couldn't load it (eg not enough memory) */
        success: boolean;
    };
    displayDraw: {};
    displayContextCommands: {
        displayContextCommands: DisplayContextCommand[];
    };
}
export type DisplayEventDispatcher = EventDispatcher<Device, DisplayEventType, DisplayEventMessages>;
export type SendDisplayMessagesCallback = SendMessagesCallback<DisplayMessageType>;
export declare const MinSpriteSheetNameLength = 1;
export declare const MaxSpriteSheetNameLength = 30;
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
export type DisplaySpriteSheetFileConfiguration = BaseFileConfiguration & BaseDisplaySpriteSheetFileConfiguration;
export type ExtendedDisplaySpriteSheetFileConfiguration = BaseExtendedFileConfiguration & BaseDisplaySpriteSheetFileConfiguration;
declare class DisplayManager implements DisplayManagerInterface {
    #private;
    constructor(device: Device);
    get device(): Device;
    sendMessages: SendDisplayMessagesCallback;
    eventDispatcher: DisplayEventDispatcher;
    get waitForEvent(): <T extends "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("../../utils/EventDispatcher.ts").ListenerEvent<Device, "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw", DisplayEventMessages, T>>;
    requestRequiredInformation(): void;
    get isAvailable(): boolean;
    get contextState(): DisplayContextState;
    get pendingContextState(): DisplayContextState;
    serializeContextState(other?: PartialDisplayContextState): DisplayContextCommand[];
    setContextState(newState: PartialDisplayContextState, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    get displayStatus(): "asleep" | "awake";
    get isDisplayAwake(): boolean;
    wake(): Promise<void>;
    sleep(): Promise<void>;
    toggle(): Promise<void>;
    get numberOfColors(): number;
    get displayInformation(): DisplayInformation;
    get pixelDepth(): "1" | "2" | "4";
    get width(): number;
    get height(): number;
    get size(): {
        width: number;
        height: number;
    };
    get type(): "none" | "generic" | "monocularLeft" | "monocularRight" | "binocular";
    get brightness(): number;
    setBrightness(newDisplayBrightness: number, sendImmediately?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    getMaxCommandDataLength(single?: boolean): number;
    /**
     * throws if a context command this long (in bytes, its type included) can't be sent in one message. Commands that
     * can be split (drawSegments, drawSprites) are split before this; the others (eg a polygon with too many points) can't
     */
    assertFitsInOneMessage(byteLength: number, commandType: DisplayContextCommandType): void;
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
    trimsContextCommands: boolean;
    flushContextCommands(isSending?: boolean): Promise<void>;
    show(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    clear(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    assertValidColorIndex(colorIndex: number): void;
    get colors(): string[];
    setColor(colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    serializeColors(other?: string[]): DisplayContextCommand[];
    get opacities(): number[];
    serializeOpacities(other?: number[]): DisplayContextCommand[];
    setColorOpacity(colorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setOpacity(opacity: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    saveContext(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    restoreContext(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    clearContext(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    selectFillColor(fillColorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    selectBackgroundColor(backgroundColorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    selectLineColor(lineColorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setIgnoreFill(ignoreFill: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setIgnoreLine(ignoreLine: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setFillBackground(fillBackground: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setFillRule(fillRule: DisplayFillRule, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    assertValidLineWidth(lineWidth: number): void;
    setLineWidth(lineWidth: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setAlignment(alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetAlignment(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setRotation(rotation: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    clearRotation(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentStartCap(segmentStartCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentEndCap(segmentEndCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentCap(segmentCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentStartRadius(segmentStartRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentEndRadius(segmentEndRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentRadius(segmentRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setCropTop(cropTop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropRight(cropRight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropBottom(cropBottom: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropLeft(cropLeft: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearCrop(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setRotationCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setRotationCropTop(rotationCropTop: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setRotationCropRight(rotationCropRight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropBottom(rotationCropBottom: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropLeft(rotationCropLeft: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRotationCrop(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    selectBitmapColor(bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    get bitmapColorIndices(): number[];
    get bitmapColors(): string[];
    selectBitmapColors(bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setBitmapColor(bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapColorOpacity(bitmapColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleDirection(direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setBitmapScaleX(bitmapScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleY(bitmapScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScale(bitmapScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetBitmapScale(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    selectSpriteColor(spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    get spriteColorIndices(): number[];
    get spriteColors(): string[];
    selectSpriteColors(spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpriteColor(spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteColorOpacity(spriteColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteColors(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpriteScaleDirection(direction: DisplayScaleDirection, spriteScale: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpriteScaleX(spriteScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleY(spriteScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScale(spriteScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteScale(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpritesLineHeight(spritesLineHeight: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpritesDirectionGeneric(direction: DisplayDirection, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpritesDirection(spritesDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineDirection(spritesLineDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesSpacingGeneric(spacing: number, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpritesSpacing(spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineSpacing(spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesAlignmentGeneric(alignment: DisplayAlignment, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpritesAlignment(spritesAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineAlignment(spritesLineAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRect(x: number, y: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawRect(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawRoundRect(offsetX: number, offsetY: number, width: number, height: number, borderRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawCircle(offsetX: number, offsetY: number, radius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawRegularPolygon(offsetX: number, offsetY: number, radius: number, numberOfSides: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawPolygon(points: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawWireframe(wireframe: DisplayWireframe, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawCurve(curveType: DisplayBezierCurveType, controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawCurves(curveType: DisplayBezierCurveType, controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawQuadraticBezierCurve(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawQuadraticBezierCurves(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawCubicBezierCurve(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawCubicBezierCurves(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    _drawPath(isClosed: boolean, curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawPath(curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawClosedPath(curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawSegment(startX: number, startY: number, endX: number, endY: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawSegments(points: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawArc(offsetX: number, offsetY: number, radius: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawArcEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    assertValidNumberOfColors(numberOfColors: number): void;
    assertValidBitmap(bitmap: DisplayBitmap, checkSize?: boolean): void;
    drawBitmap(offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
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
    runContextCommand(command: DisplayContextCommand, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    runContextCommands(commands: DisplayContextCommand[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    parseContextCommands(dataView: DataView, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get isReady(): boolean;
    get minReadyInterval(): number;
    set minReadyInterval(newMinReadyInterval: number);
    /** ms from the last show()/clear() to the device reporting the frame was on screen */
    get lastDrawTime(): number;
    get spriteSheets(): Record<string, DisplaySpriteSheet>;
    get spriteSheetIndices(): Record<string, number>;
    getSpriteSheetByIndex(index: number): DisplaySpriteSheet | undefined;
    get pendingSpriteSheet(): DisplaySpriteSheet | undefined;
    set pendingSpriteSheet(newPendingSpriteSheet: DisplaySpriteSheet | undefined);
    get pendingSpriteSheetName(): string | undefined;
    get pendingSpriteSheetIndex(): number | undefined;
    private _pendingSelectedSpriteSheetIndex?;
    sendFile: SendFileCallback;
    onParseFile: OnParseFileCallback;
    serializeSpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean, displayCanvasHelper?: DisplayCanvasHelper): ArrayBuffer;
    parseSpriteSheet(dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean, displayCanvasHelper?: DisplayCanvasHelper): DisplaySpriteSheet;
    uploadSpriteSheet(spriteSheet: DisplaySpriteSheet, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    connectionType?: ConnectionType;
    get isClientConnectionType(): boolean;
    clientMtu?: number;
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
    get pendingSelectedSpriteSheet(): DisplaySpriteSheet | undefined;
    selectSpriteSheet(spriteSheetName: string, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawSprite(offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawSprites(offsetX: number, offsetY: number, spriteLines: DisplaySpriteLines, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    /** see DisplayCanvasHelper.drawSpriteText */
    drawSpriteText(offsetX: number, offsetY: number, string: string, requireAllOrOptions?: boolean | DrawSpriteTextOptions, maxLineBreadth?: number, separators?: string[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    textToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], isSending?: boolean): DisplaySpriteLines;
    textToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], isSending?: boolean): import("./DisplaySpriteSheetUtils.ts").DisplaySpriteLinesMetrics;
    /** @deprecated renamed drawSpriteText */
    drawSpritesString(...args: Parameters<DisplayManager["drawSpriteText"]>): Promise<void>;
    /** @deprecated renamed textToSpriteLines */
    stringToSpriteLines(...args: Parameters<DisplayManager["textToSpriteLines"]>): DisplaySpriteLines;
    /** @deprecated renamed textToSpriteLinesMetrics */
    stringToSpriteLinesMetrics(...args: Parameters<DisplayManager["textToSpriteLinesMetrics"]>): import("./DisplaySpriteSheetUtils.ts").DisplaySpriteLinesMetrics;
    drawSpriteFromSpriteSheet(offsetX: number, offsetY: number, spriteName: string, spriteSheet: DisplaySpriteSheet, paletteName?: string, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    parseMessage(messageType: DisplayMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
    assertSpriteSheetPalette(paletteName: string, isSending?: boolean): void;
    selectSpriteSheetPalette(paletteName: string, offset?: number, indicesOnly?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    startSprite(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    endSprite(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    get displayCanvasHelper(): DisplayCanvasHelper | undefined;
    set displayCanvasHelper(displayCanvasHelper: DisplayCanvasHelper | undefined);
    reset(): void;
    get mtu(): number;
    set mtu(newMtu: number);
    get isDrawing(): boolean;
    get isWaitingToDraw(): boolean;
    get drawCallback(): DisplayDrawCallback | undefined;
    setDrawCallback(drawCallback?: DisplayDrawCallback, displayCanvasHelper?: DisplayCanvasHelper): void;
    draw(displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
}
export default DisplayManager;
