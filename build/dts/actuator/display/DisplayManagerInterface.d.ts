import type { DisplayImageOptions } from "./DisplayBitmapUtils.ts";
import { DisplayBitmapColorPair, DisplaySpriteColorPair, DisplayBitmap, DisplayBezierCurve, DisplayBezierCurveType, DisplayWireframe } from "./DisplayManager.ts";
import { DisplayContextCommand } from "./DisplayContextCommand.ts";
import { DisplayAlignment, DisplayAlignmentDirection, DisplayContextState, DisplayDirection, DisplaySegmentCap, DisplayFillRule, PartialDisplayContextState } from "./DisplayContextState.ts";
import { DisplaySprite, DisplaySpriteLines, DisplaySpriteLinesMetrics, DisplaySpriteSheet, DisplaySpriteSheetPalette } from "./DisplaySpriteSheetUtils.ts";
import { DisplayScaleDirection, DisplayCropDirection, DisplayColorRGBOrString } from "./DisplayUtils.ts";
import { Vector2 } from "../../utils/MathUtils.ts";
import { default as Device } from "../../Device.ts";
export type DisplayDrawCallback = (displayManager: DisplayManagerInterface) => Promise<void>;
export interface DisplayManagerInterface {
    get isReady(): boolean;
    get device(): Device | undefined;
    get contextState(): DisplayContextState;
    serializeContextState(other?: PartialDisplayContextState): DisplayContextCommand[];
    setContextState(newState: PartialDisplayContextState, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    parseContextCommands(dataView: DataView): Promise<void>;
    flushContextCommands(isSending?: boolean): Promise<void>;
    get brightness(): number;
    setBrightness(newDisplayBrightness: number, sendImmediately?: boolean): Promise<void>;
    setDrawCallback(drawCallback?: DisplayDrawCallback): void;
    get drawCallback(): DisplayDrawCallback | undefined;
    draw(): Promise<void>;
    get isWaitingToDraw(): boolean;
    get isDrawing(): boolean;
    show(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean): Promise<void>;
    clear(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean): Promise<void>;
    get colors(): string[];
    get numberOfColors(): number;
    /**
     * Colors change with the frame: sent before a show, they change when that frame appears (so what's on screen isn't
     * recolored before it's replaced). Sent without a show (eg sendImmediately, to recolor what's on screen without
     * redrawing it), they change right away
     */
    setColor(colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    serializeColors(other?: string[]): DisplayContextCommand[];
    assertValidColorIndex(colorIndex: number): void;
    assertValidLineWidth(lineWidth: number): void;
    assertValidNumberOfColors(numberOfColors: number): void;
    assertValidBitmap(bitmap: DisplayBitmap, checkSize?: boolean): void;
    get opacities(): number[];
    /** changes with the frame, like setColor */
    setColorOpacity(colorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /** changes with the frame, like setColor */
    setOpacity(opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    serializeOpacities(other?: number[]): DisplayContextCommand[];
    saveContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    restoreContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectFillColor(fillColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectBackgroundColor(backgroundColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectLineColor(lineColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setLineWidth(lineWidth: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setIgnoreFill(ignoreFill: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setIgnoreLine(ignoreLine: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setFillBackground(fillBackground: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /** how polygons and closed paths decide what's inside: "evenodd" (the default) or "nonzero" (see DisplayFillRules) */
    setFillRule(fillRule: DisplayFillRule, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setAlignment(alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetAlignment(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotation(rotation: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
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
    selectBitmapColor(bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get bitmapColorIndices(): number[];
    get bitmapColors(): string[];
    selectBitmapColors(bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapColor(bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapColorOpacity(bitmapColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleDirection(direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleX(bitmapScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleY(bitmapScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScale(bitmapScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetBitmapScale(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectSpriteColor(spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get spriteColorIndices(): number[];
    get spriteColors(): string[];
    selectSpriteColors(spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteColors(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteColor(spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteColorOpacity(spriteColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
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
    drawBitmap(offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    runContextCommand(command: DisplayContextCommand, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    runContextCommands(commands: DisplayContextCommand[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    imageToBitmap(image: CanvasImageSource, width: number, height: number, numberOfColors?: number, options?: DisplayImageOptions): Promise<{
        blob: Blob;
        bitmap: DisplayBitmap;
    }>;
    quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, options?: DisplayImageOptions): Promise<{
        blob: Blob;
        colors: string[];
        colorIndices: number[];
    }>;
    resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): Promise<{
        blob: Blob;
        colors: string[];
        colorIndices: number[];
    }>;
    uploadSpriteSheet(spriteSheet: DisplaySpriteSheet): Promise<void>;
    uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]): Promise<void>;
    selectSpriteSheet(spriteSheetName: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSprite(offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    textToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLines;
    textToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLinesMetrics;
    drawSprites(offsetX: number, offsetY: number, spriteLines: DisplaySpriteLines, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSpriteText(offsetX: number, offsetY: number, string: string, requireAllOrOptions?: boolean | DrawSpriteTextOptions, maxLineBreadth?: number, separators?: string[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /** @deprecated renamed drawSpriteText */
    drawSpritesString(...args: Parameters<DisplayManagerInterface["drawSpriteText"]>): Promise<void>;
    /** @deprecated renamed textToSpriteLines */
    stringToSpriteLines(...args: Parameters<DisplayManagerInterface["textToSpriteLines"]>): DisplaySpriteLines;
    /** @deprecated renamed textToSpriteLinesMetrics */
    stringToSpriteLinesMetrics(...args: Parameters<DisplayManagerInterface["textToSpriteLinesMetrics"]>): DisplaySpriteLinesMetrics;
    assertLoadedSpriteSheet(spriteSheetName: string): void;
    assertSelectedSpriteSheet(spriteSheetName: string, isSending?: boolean): void;
    assertAnySelectedSpriteSheet(isSending?: boolean): void;
    assertSprite(spriteName: string, isSending?: boolean): void;
    getSprite(spriteName: string, isSending?: boolean): DisplaySprite | undefined;
    getSpriteSheetPalette(paletteName: string, isSending?: boolean): DisplaySpriteSheetPalette | undefined;
    drawSpriteFromSpriteSheet(offsetX: number, offsetY: number, spriteName: string, spriteSheet: DisplaySpriteSheet, paletteName?: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    getSelectedSpriteSheet(isSending?: boolean): DisplaySpriteSheet | undefined;
    getSelectedSpriteSheetIndex(isSending?: boolean): number | undefined;
    getSelectedSpriteSheetName(isSending?: boolean): string | undefined;
    spriteSheets: Record<string, DisplaySpriteSheet>;
    spriteSheetIndices: Record<string, number>;
    getSpriteSheetByIndex(index: number): DisplaySpriteSheet | undefined;
    assertSpriteSheetPalette(paletteName: string, isSending?: boolean): void;
    selectSpriteSheetPalette(paletteName: string, offset?: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    serializeSpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean): ArrayBuffer;
    parseSpriteSheet(dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean): DisplaySpriteSheet;
    startSprite(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    endSprite(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
}
export declare function runDisplayContextCommand(displayManager: DisplayManagerInterface, command: DisplayContextCommand, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
export declare function runDisplayContextCommands(displayManager: DisplayManagerInterface, commands: DisplayContextCommand[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
export declare function assertLoadedSpriteSheet(displayManager: DisplayManagerInterface, spriteSheetName: string): void;
export declare function assertSelectedSpriteSheet(displayManager: DisplayManagerInterface, spriteSheetName: string, isSending?: boolean): void;
export declare function assertAnySelectedSpriteSheet(displayManager: DisplayManagerInterface, isSending?: boolean): void;
export declare function getSprite(displayManager: DisplayManagerInterface, spriteName: string, isSending?: boolean): DisplaySprite | undefined;
export declare function assertSprite(displayManager: DisplayManagerInterface, spriteName: string, isSending?: boolean): void;
export declare function getSpriteSheetPalette(displayManager: DisplayManagerInterface, paletteName: string, isSending?: boolean): DisplaySpriteSheetPalette | undefined;
export declare function assertSpriteSheetPalette(displayManagerInterface: DisplayManagerInterface, paletteName: string, isSending?: boolean): void;
export declare function selectSpriteSheetPalette(displayManagerInterface: DisplayManagerInterface, paletteName: string, offset?: number, indicesOnly?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
export declare function drawSpriteFromSpriteSheet(displayManagerInterface: DisplayManagerInterface, offsetX: number, offsetY: number, spriteName: string, spriteSheet: DisplaySpriteSheet, paletteName?: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
export declare function getSpriteSheetByIndex(displayManagerInterface: DisplayManagerInterface, index: number): DisplaySpriteSheet | undefined;
/** drawSpriteText's options (its 4th argument, instead of requireAll, maxLineBreadth and separators) */
export type DrawSpriteTextOptions = {
    /**
     * The palette slot (a number, 0 to numberOfColors - 1) the glyphs draw in, for this text only: their color 1 is
     * mapped to it while drawing, then the mapping goes back. Left out: whatever selectSpriteColor set. The slot's color is
     * set with setColor (eg setColor(1, "white"), then colorIndex: 1).
     *
     * Applying it and putting it back costs a few bytes per frame (strings in a row with the same colorIndex share it).
     * For text drawn every frame, call selectSpriteColor(1, slot) and setSpritesLineHeight(...) once instead: they stay
     * set, so later frames send nothing extra.
     *
     * Text on a color: glyphs from fontToSpriteSheet draw their holes (the inside of "o", "d") in their color 0, which is
     * the display's background (slot 0) unless mapped. Outside a sprite, each draw also replaces the box it covers, so
     * text over a shape needs setFillBackground(true) with the shape's slot as its background color, and its color 0
     * mapped to that slot too (selectSpriteColor(0, slot)). Inside a sprite (startSprite...endSprite) shapes layer, so
     * just map color 0. Text directly over an image or gradient keeps flat-colored holes
     */
    colorIndex?: number;
    /** throw if a character isn't in any uploaded sheet (default false: it's skipped) */
    requireAll?: boolean;
    /** wrap lines wider than this (px) */
    maxLineBreadth?: number;
    /** where lines may wrap (default: spaces) */
    separators?: string[];
    /**
     * Background colors behind parts of the text, like highlighting text with the mouse: each covers the characters
     * from start to end (string positions, as text.slice(start, end) or a textarea's selection), line by line, tight to
     * them. Later ones are drawn over earlier ones. Drawn inside a sprite the size of the text (so rotation and scale
     * keep it together), so not while defining a sprite. Costs more to send than plain text (eg about 55 bytes more
     * for one highlight on one line), so use it for what's meant to stand out
     * @example highlights: [{ start: 4, end: 9, backgroundColorIndex: 2 }]
     */
    highlights?: DisplaySpritesHighlight[];
};
/** @deprecated renamed DrawSpriteTextOptions */
export type DrawSpritesStringOptions = DrawSpriteTextOptions;
/** part of the text with a background color (drawSpriteText's highlights) */
export type DisplaySpritesHighlight = {
    /** the first character (a string position, as text.slice(start, end)) */
    start: number;
    /** after the last character */
    end: number;
    /** the palette slot behind these characters (and inside their holes, like the inside of an "o") */
    backgroundColorIndex: number;
    /** the palette slot the characters themselves draw in (default: the rest of the text's) */
    colorIndex?: number;
};
/** drawSpriteText's arguments, from either form: (requireAll, maxLineBreadth, separators) or an options object */
export declare function getDrawSpriteTextOptions(displayManager: DisplayManagerInterface, requireAllOrOptions?: boolean | DrawSpriteTextOptions, maxLineBreadth?: number, separators?: string[]): DrawSpriteTextOptions;
/**
 * drawSpriteText with highlights: inside a sprite the size of the text, a rectangle behind each highlighted part
 * of each line, then the text with each part's text and hole colors (glyphs draw their holes in their color 0): one
 * drawSprites per set of colors (the rest of the text, then each highlight), the parts in between skipped with shift
 * ops. The palette slots used are mapped to themselves for the sprite (blank sprites draw through the sprite colors),
 * and put back after
 */
export declare function drawSpriteTextWithHighlights(displayManager: DisplayManagerInterface, offsetX: number, offsetY: number, string: string, options: DrawSpriteTextOptions, isDrawingBlankSprite: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
export declare function serializeColors(displayManager: DisplayManagerInterface, other?: string[]): DisplayContextCommand[];
export declare function serializeOpacities(displayManager: DisplayManagerInterface, other?: number[]): DisplayContextCommand[];
