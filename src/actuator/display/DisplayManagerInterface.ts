import { callDisplayInternal } from "./DisplayInternalCall.ts";
import type { DisplayImageOptions } from "./DisplayBitmapUtils.ts";
import DisplayManager, {
  DisplayBitmapColorPair,
  DisplaySpriteColorPair,
  DisplayBitmap,
  DisplayBezierCurve,
  DisplayBezierCurveType,
  DisplayWireframe,
} from "./DisplayManager.ts";
import { createConsole } from "../../utils/Console.ts";
import type { DisplayPoint } from "./DisplayPointRadii.ts";
import DisplayCanvas from "./DisplayCanvas.ts";
import { DisplayContextCommand } from "./DisplayContextCommand.ts";
import {
  DisplayAlignment,
  DisplayAlignmentDirection,
  DisplayContextState,
  DisplayDirection,
  DisplaySegmentCap,
  DisplayFillRule,
  PartialDisplayContextState,
  getDefaultColors,
} from "./DisplayContextState.ts";
import {
  DisplaySprite,
  DisplaySpriteLine,
  DisplaySpriteLines,
  DisplaySpriteLinesMetrics,
  DisplaySpriteSheet,
  DisplaySpriteSheetPalette,
  DisplaySpriteSubLine,
  isSpriteOp,
  reduceSpriteSheet,
  textToSpriteLinesWithRanges,
  getSpriteLinesLineHeight,
  getSpriteLinesRangeRects,
  getSpriteLinesRuns,
  mergeSpriteLineRunsByKey,
  DisplaySpriteRange,
} from "./DisplaySpriteSheetUtils.ts";
import {
  DisplayScaleDirection,
  DisplayCropDirection,
  DisplayColorRGBOrString,
} from "./DisplayUtils.ts";
import { degToRad, Vector2 } from "../../utils/MathUtils.ts";

import { default as Device } from "../../Device.ts";

const _console = createConsole("DisplayManagerInterface", { log: false });

export type DisplayDrawCallback = (
  displayManager: DisplayManagerInterface,
) => Promise<void>;

export interface DisplayManagerInterface {
  get isReady(): boolean;

  get device(): Device | undefined;

  get contextState(): DisplayContextState;
  serializeContextState(
    other?: PartialDisplayContextState,
  ): DisplayContextCommand[];

  setContextState(
    newState: PartialDisplayContextState,
    sendImmediately?: boolean,
  ): Promise<void>;

  parseContextCommands(dataView: DataView): Promise<void>;

  flushContextCommands(): Promise<void>;

  get brightness(): number;
  setBrightness(
    newDisplayBrightness: number,
    sendImmediately?: boolean,
  ): Promise<void>;

  setDrawCallback(drawCallback?: DisplayDrawCallback): void;
  get drawCallback(): DisplayDrawCallback | undefined;
  draw(): Promise<void>;
  get isWaitingToDraw(): boolean;
  get isDrawing(): boolean;

  show(
    sendImmediately?: boolean,
    waitUntilReady?: boolean,
  ): Promise<void>;
  clear(
    sendImmediately?: boolean,
    waitUntilReady?: boolean,
  ): Promise<void>;

  get colors(): string[];
  get numberOfColors(): number;
  /**
   * Colors change with the frame: sent before a show, they change when that frame appears (so what's on screen isn't
   * recolored before it's replaced). Sent without a show (eg sendImmediately, to recolor what's on screen without
   * redrawing it), they change right away
   */
  setColor(
    colorIndex: number,
    color: DisplayColorRGBOrString,
    sendImmediately?: boolean,
  ): Promise<void>;
  serializeColors(other?: string[]): DisplayContextCommand[];

  assertValidColorIndex(colorIndex: number): void;
  assertValidLineWidth(lineWidth: number): void;
  assertValidNumberOfColors(numberOfColors: number): void;
  assertValidBitmap(bitmap: DisplayBitmap, checkSize?: boolean): void;

  get opacities(): number[];
  /** changes with the frame, like setColor */
  setColorOpacity(
    colorIndex: number,
    opacity: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  /** changes with the frame, like setColor */
  setOpacity(
    opacity: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  serializeOpacities(other?: number[]): DisplayContextCommand[];

  saveContext(sendImmediately?: boolean): Promise<void>;
  restoreContext(sendImmediately?: boolean): Promise<void>;

  selectFillColor(
    fillColorIndex: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  selectBackgroundColor(
    backgroundColorIndex: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  selectLineColor(
    lineColorIndex: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setLineWidth(
    lineWidth: number,
    sendImmediately?: boolean,
  ): Promise<void>;

  setIgnoreFill(
    ignoreFill: boolean,
    sendImmediately?: boolean,
  ): Promise<void>;
  setIgnoreLine(
    ignoreLine: boolean,
    sendImmediately?: boolean,
  ): Promise<void>;
  setFillBackground(
    fillBackground: boolean,
    sendImmediately?: boolean,
  ): Promise<void>;
  /** how polygons and closed paths decide what's inside: "evenodd" (the default) or "nonzero" (see DisplayFillRules) */
  setFillRule(
    fillRule: DisplayFillRule,
    sendImmediately?: boolean,
  ): Promise<void>;

  setAlignment(
    alignmentDirection: DisplayAlignmentDirection,
    alignment: DisplayAlignment,
    sendImmediately?: boolean,
  ): Promise<void>;
  setHorizontalAlignment(
    horizontalAlignment: DisplayAlignment,
    sendImmediately?: boolean,
  ): Promise<void>;
  setVerticalAlignment(
    verticalAlignment: DisplayAlignment,
    sendImmediately?: boolean,
  ): Promise<void>;
  resetAlignment(sendImmediately?: boolean): Promise<void>;

  setRotation(
    rotation: number,
    isRadians?: boolean,
    sendImmediately?: boolean,
  ): Promise<void>;
  clearRotation(sendImmediately?: boolean): Promise<void>;

  setSegmentStartCap(
    segmentStartCap: DisplaySegmentCap,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSegmentEndCap(
    segmentEndCap: DisplaySegmentCap,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSegmentCap(
    segmentCap: DisplaySegmentCap,
    sendImmediately?: boolean,
  ): Promise<void>;

  setSegmentStartRadius(
    segmentStartRadius: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSegmentEndRadius(
    segmentEndRadius: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSegmentRadius(
    segmentRadius: number,
    sendImmediately?: boolean,
  ): Promise<void>;

  setCrop(
    cropDirection: DisplayCropDirection,
    crop: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setCropTop(
    cropTop: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setCropRight(
    cropRight: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setCropBottom(
    cropBottom: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setCropLeft(
    cropLeft: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  clearCrop(sendImmediately?: boolean): Promise<void>;

  setRotationCrop(
    cropDirection: DisplayCropDirection,
    crop: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setRotationCropTop(
    rotationCropTop: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setRotationCropRight(
    rotationCropRight: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setRotationCropBottom(
    rotationCropBottom: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setRotationCropLeft(
    rotationCropLeft: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  clearRotationCrop(
    sendImmediately?: boolean,
  ): Promise<void>;

  selectBitmapColor(
    bitmapColorIndex: number,
    colorIndex: number,
    sendImmediately?: boolean,
  ): Promise<void>;

  get bitmapColorIndices(): number[];
  get bitmapColors(): string[];
  selectBitmapColors(
    bitmapColorPairs: DisplayBitmapColorPair[],
    sendImmediately?: boolean,
  ): Promise<void>;

  setBitmapColor(
    bitmapColorIndex: number,
    color: DisplayColorRGBOrString,
    sendImmediately?: boolean,
  ): Promise<void>;
  setBitmapColorOpacity(
    bitmapColorIndex: number,
    opacity: number,
    sendImmediately?: boolean,
  ): Promise<void>;

  setBitmapScaleDirection(
    direction: DisplayScaleDirection,
    bitmapScale: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setBitmapScaleX(
    bitmapScaleX: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setBitmapScaleY(
    bitmapScaleY: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setBitmapScale(
    bitmapScale: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  resetBitmapScale(
    sendImmediately?: boolean,
  ): Promise<void>;

  selectSpriteColor(
    spriteColorIndex: number,
    colorIndex: number,
    sendImmediately?: boolean,
  ): Promise<void>;

  get spriteColorIndices(): number[];
  get spriteColors(): string[];
  selectSpriteColors(
    spriteColorPairs: DisplaySpriteColorPair[],
    sendImmediately?: boolean,
  ): Promise<void>;
  resetSpriteColors(
    sendImmediately?: boolean,
  ): Promise<void>;

  setSpriteColor(
    spriteColorIndex: number,
    color: DisplayColorRGBOrString,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSpriteColorOpacity(
    spriteColorIndex: number,
    opacity: number,
    sendImmediately?: boolean,
  ): Promise<void>;

  setSpriteScaleDirection(
    direction: DisplayScaleDirection,
    spriteScale: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSpriteScaleX(
    spriteScaleX: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSpriteScaleY(
    spriteScaleY: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSpriteScale(
    spriteScale: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  resetSpriteScale(
    sendImmediately?: boolean,
  ): Promise<void>;

  setSpritesLineHeight(
    spritesLineHeight: number,
    sendImmediately?: boolean,
  ): Promise<void>;

  setSpritesDirectionGeneric(
    direction: DisplayDirection,
    isOrthogonal: boolean,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSpritesDirection(
    spritesDirection: DisplayDirection,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSpritesLineDirection(
    spritesLineDirection: DisplayDirection,
    sendImmediately?: boolean,
  ): Promise<void>;

  setSpritesSpacingGeneric(
    spacing: number,
    isOrthogonal: boolean,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSpritesSpacing(
    spritesSpacing: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSpritesLineSpacing(
    spritesSpacing: number,
    sendImmediately?: boolean,
  ): Promise<void>;

  setSpritesAlignmentGeneric(
    alignment: DisplayAlignment,
    isOrthogonal: boolean,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSpritesAlignment(
    spritesAlignment: DisplayAlignment,
    sendImmediately?: boolean,
  ): Promise<void>;
  setSpritesLineAlignment(
    spritesLineAlignment: DisplayAlignment,
    sendImmediately?: boolean,
  ): Promise<void>;

  clearRect(
    x: number,
    y: number,
    width: number,
    height: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  drawRect(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  drawRoundRect(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    borderRadius: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  drawCircle(
    offsetX: number,
    offsetY: number,
    radius: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  drawEllipse(
    offsetX: number,
    offsetY: number,
    radiusX: number,
    radiusY: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  drawRegularPolygon(
    offsetX: number,
    offsetY: number,
    radius: number,
    numberOfSides: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  drawPolygon(
    points: Vector2[],
    sendImmediately?: boolean,
  ): Promise<void>;

  drawWireframe(
    wireframe: DisplayWireframe,
    sendImmediately?: boolean,
  ): Promise<void>;

  drawCurve(
    curveType: DisplayBezierCurveType,
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ): Promise<void>;
  drawCurves(
    curveType: DisplayBezierCurveType,
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ): Promise<void>;

  drawQuadraticBezierCurve(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ): Promise<void>;
  drawQuadraticBezierCurves(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ): Promise<void>;

  drawCubicBezierCurve(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ): Promise<void>;
  drawCubicBezierCurves(
    controlPoints: DisplayPoint[],
    sendImmediately?: boolean,
  ): Promise<void>;

  _drawPath(
    isClosed: boolean,
    curves: DisplayBezierCurve[],
    sendImmediately?: boolean,
  ): Promise<void>;
  drawPath(
    curves: DisplayBezierCurve[],
    sendImmediately?: boolean,
  ): Promise<void>;
  drawClosedPath(
    curves: DisplayBezierCurve[],
    sendImmediately?: boolean,
  ): Promise<void>;

  drawSegment(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  drawSegments(
    points: DisplayPoint[],
    sendImmediately?: boolean,
  ): Promise<void>;

  drawArc(
    offsetX: number,
    offsetY: number,
    radius: number,
    startAngle: number,
    angleOffset: number,
    isRadians?: boolean,
    sendImmediately?: boolean,
  ): Promise<void>;
  drawArcEllipse(
    offsetX: number,
    offsetY: number,
    radiusX: number,
    radiusY: number,
    startAngle: number,
    angleOffset: number,
    isRadians?: boolean,
    sendImmediately?: boolean,
  ): Promise<void>;

  drawBitmap(
    offsetX: number,
    offsetY: number,
    bitmap: DisplayBitmap,
    sendImmediately?: boolean,
  ): Promise<void>;

  runContextCommand(
    command: DisplayContextCommand,
    sendImmediately?: boolean,
  ): Promise<void>;

  runContextCommands(
    commands: DisplayContextCommand[],
    sendImmediately?: boolean,
  ): Promise<void>;

  imageToBitmap(
    image: CanvasImageSource,
    width: number,
    height: number,
    numberOfColors?: number,
    options?: DisplayImageOptions,
  ): Promise<{
    blob: Blob;
    bitmap: DisplayBitmap;
  }>;
  quantizeImage(
    image: CanvasImageSource,
    width: number,
    height: number,
    numberOfColors: number,
    options?: DisplayImageOptions,
  ): Promise<{
    blob: Blob;
    colors: string[];
    colorIndices: number[];
  }>;
  resizeAndQuantizeImage(
    image: CanvasImageSource,
    width: number,
    height: number,
    numberOfColors: number,
    colors?: string[],
    options?: DisplayImageOptions,
  ): Promise<{
    blob: Blob;
    colors: string[];
    colorIndices: number[];
  }>;

  uploadSpriteSheet(spriteSheet: DisplaySpriteSheet): Promise<void>;
  uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]): Promise<void>;
  selectSpriteSheet(
    spriteSheetName: string,
    sendImmediately?: boolean,
  ): Promise<void>;
  drawSprite(
    offsetX: number,
    offsetY: number,
    spriteName: string,
    sendImmediately?: boolean,
  ): Promise<void>;
  textToSpriteLines(
    string: string,
    requireAll?: boolean,
    maxLineBreadth?: number,
    separators?: string[],
  ): DisplaySpriteLines;
  textToSpriteLinesMetrics(
    string: string,
    requireAll?: boolean,
    maxLineBreadth?: number,
    separators?: string[],
  ): DisplaySpriteLinesMetrics;
  drawSprites(
    offsetX: number,
    offsetY: number,
    spriteLines: DisplaySpriteLines,
    sendImmediately?: boolean,
  ): Promise<void>;
  drawSpriteText(
    offsetX: number,
    offsetY: number,
    string: string,
    requireAllOrOptions?: boolean | DrawSpriteTextOptions,
    maxLineBreadth?: number,
    separators?: string[],
    sendImmediately?: boolean,
  ): Promise<void>;
  /** @deprecated renamed drawSpriteText */
  drawSpritesString(...args: Parameters<DisplayManagerInterface["drawSpriteText"]>): Promise<void>;
  /** @deprecated renamed textToSpriteLines */
  stringToSpriteLines(...args: Parameters<DisplayManagerInterface["textToSpriteLines"]>): DisplaySpriteLines;
  /** @deprecated renamed textToSpriteLinesMetrics */
  stringToSpriteLinesMetrics(
    ...args: Parameters<DisplayManagerInterface["textToSpriteLinesMetrics"]>
  ): DisplaySpriteLinesMetrics;
  assertLoadedSpriteSheet(spriteSheetName: string): void;
  assertSelectedSpriteSheet(spriteSheetName: string): void;
  assertAnySelectedSpriteSheet(): void;
  assertSprite(spriteName: string): void;
  getSprite(spriteName: string): DisplaySprite | undefined;
  getSpriteSheetPalette(
    paletteName: string,
  ): DisplaySpriteSheetPalette | undefined;

  drawSpriteFromSpriteSheet(
    offsetX: number,
    offsetY: number,
    spriteName: string,
    spriteSheet: DisplaySpriteSheet,
    paletteName?: string,
    sendImmediately?: boolean,
  ): Promise<void>;

  getSelectedSpriteSheet(): DisplaySpriteSheet | undefined;
  getSelectedSpriteSheetIndex(): number | undefined;
  getSelectedSpriteSheetName(): string | undefined;

  spriteSheets: Record<string, DisplaySpriteSheet>;
  spriteSheetIndices: Record<string, number>;

  getSpriteSheetByIndex(index: number): DisplaySpriteSheet | undefined;

  assertSpriteSheetPalette(paletteName: string): void;
  selectSpriteSheetPalette(
    paletteName: string,
    offset?: number,
    sendImmediately?: boolean,
  ): Promise<void>;

  serializeSpriteSheet(
    spriteSheet: DisplaySpriteSheet,
    includeHeader?: boolean,
  ): ArrayBuffer;
  parseSpriteSheet(
    dataView: DataView<ArrayBuffer>,
    name?: string,
    includesHeader?: boolean,
  ): DisplaySpriteSheet;

  startSprite(
    offsetX: number,
    offsetY: number,
    width: number,
    height: number,
    sendImmediately?: boolean,
  ): Promise<void>;
  endSprite(sendImmediately?: boolean): Promise<void>;
  clearContext(sendImmediately?: boolean): Promise<void>;
}

export async function runDisplayContextCommand(
  displayManager: DisplayManagerInterface,
  command: DisplayContextCommand,
  sendImmediately?: boolean,
  isSending?: boolean,
) {
  _console.log("runDisplayContextCommand", command, {
    sendImmediately,
    isSending,
  });
  if (command.hide) {
    return;
  }
  switch (command.type) {
    case "show":
      await callDisplayInternal({ isSending }, displayManager.show, sendImmediately, false);
      break;
    case "clear":
      await callDisplayInternal({ isSending }, displayManager.clear, sendImmediately, false);
      break;
    case "clearRotation":
      await callDisplayInternal({ isSending }, displayManager.clearRotation, sendImmediately);
      break;
    case "clearCrop":
      await callDisplayInternal({ isSending }, displayManager.clearCrop, sendImmediately);
      break;
    case "clearRotationCrop":
      await callDisplayInternal({ isSending }, displayManager.clearRotationCrop, sendImmediately);
      break;
    case "resetBitmapScale":
      await callDisplayInternal({ isSending }, displayManager.resetBitmapScale, sendImmediately);
      break;
    case "resetSpriteScale":
      await callDisplayInternal({ isSending }, displayManager.resetSpriteScale, sendImmediately);
      break;
    case "setColor":
      {
        const { colorIndex, color } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setColor,
          colorIndex,
          color,
          sendImmediately,
        );
      }
      break;
    case "setColorOpacity":
      {
        const { colorIndex, opacity } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setColorOpacity,
          colorIndex,
          opacity,
          sendImmediately,
        );
      }
      break;
    case "setOpacity":
      {
        const { opacity } = command;
        await callDisplayInternal({ isSending }, displayManager.setOpacity, opacity, sendImmediately);
      }
      break;
    case "selectBackgroundColor":
      {
        const { backgroundColorIndex } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.selectBackgroundColor,
          backgroundColorIndex,
          sendImmediately,
        );
      }
      break;
    case "selectFillColor":
      {
        const { fillColorIndex } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.selectFillColor,
          fillColorIndex,
          sendImmediately,
        );
      }
      break;
    case "selectLineColor":
      {
        const { lineColorIndex } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.selectLineColor,
          lineColorIndex,
          sendImmediately,
        );
      }
      break;
    case "setIgnoreFill":
      {
        const { ignoreFill } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setIgnoreFill,
          ignoreFill,
          sendImmediately,
        );
      }
      break;
    case "setIgnoreLine":
      {
        const { ignoreLine } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setIgnoreLine,
          ignoreLine,
          sendImmediately,
        );
      }
      break;
    case "setFillBackground":
      {
        const { fillBackground } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setFillBackground,
          fillBackground,
          sendImmediately,
        );
      }
      break;
    case "setFillRule":
      {
        const { fillRule } = command;
        await callDisplayInternal({ isSending }, displayManager.setFillRule, fillRule, sendImmediately);
      }
      break;
    case "setLineWidth":
      {
        const { lineWidth } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setLineWidth,
          lineWidth,
          sendImmediately,
        );
      }
      break;
    case "setRotation":
      {
        let { rotation, isRadians } = command;
        rotation = isRadians ? rotation : degToRad(rotation);
        rotation;
        await callDisplayInternal(
          { isSending },
          displayManager.setRotation,
          rotation,
          true,
          sendImmediately,
        );
      }
      break;
    case "setSegmentStartCap":
      {
        const { segmentStartCap } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSegmentStartCap,
          segmentStartCap,
          sendImmediately,
        );
      }
      break;
    case "setSegmentEndCap":
      {
        const { segmentEndCap } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSegmentEndCap,
          segmentEndCap,
          sendImmediately,
        );
      }
      break;
    case "setSegmentCap":
      {
        const { segmentCap } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSegmentCap,
          segmentCap,
          sendImmediately,
        );
      }
      break;
    case "setSegmentStartRadius":
      {
        const { segmentStartRadius } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSegmentStartRadius,
          segmentStartRadius,
          sendImmediately,
        );
      }
      break;
    case "setSegmentEndRadius":
      {
        const { segmentEndRadius } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSegmentEndRadius,
          segmentEndRadius,
          sendImmediately,
        );
      }
      break;
    case "setSegmentRadius":
      {
        const { segmentRadius } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSegmentRadius,
          segmentRadius,
          sendImmediately,
        );
      }
      break;
    case "setHorizontalAlignment":
      {
        const { horizontalAlignment } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setHorizontalAlignment,
          horizontalAlignment,
          sendImmediately,
        );
      }
      break;
    case "setVerticalAlignment":
      {
        const { verticalAlignment } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setVerticalAlignment,
          verticalAlignment,
          sendImmediately,
        );
      }
      break;
    case "resetAlignment":
      {
        await callDisplayInternal({ isSending }, displayManager.resetAlignment, sendImmediately);
      }
      break;
    case "setCropTop":
      {
        const { cropTop } = command;
        await callDisplayInternal({ isSending }, displayManager.setCropTop, cropTop, sendImmediately);
      }
      break;
    case "setCropRight":
      {
        const { cropRight } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setCropRight,
          cropRight,
          sendImmediately,
        );
      }
      break;
    case "setCropBottom":
      {
        const { cropBottom } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setCropBottom,
          cropBottom,
          sendImmediately,
        );
      }
      break;
    case "setCropLeft":
      {
        const { cropLeft } = command;
        await callDisplayInternal({ isSending }, displayManager.setCropLeft, cropLeft, sendImmediately);
      }
      break;
    case "setRotationCropTop":
      {
        const { rotationCropTop } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setRotationCropTop,
          rotationCropTop,
          sendImmediately,
        );
      }
      break;
    case "setRotationCropRight":
      {
        const { rotationCropRight } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setRotationCropRight,
          rotationCropRight,
          sendImmediately,
        );
      }
      break;
    case "setRotationCropBottom":
      {
        const { rotationCropBottom } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setRotationCropBottom,
          rotationCropBottom,
          sendImmediately,
        );
      }
      break;
    case "setRotationCropLeft":
      {
        const { rotationCropLeft } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setRotationCropLeft,
          rotationCropLeft,
          sendImmediately,
        );
      }
      break;
    case "selectBitmapColor":
      {
        const { bitmapColorIndex, colorIndex } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.selectBitmapColor,
          bitmapColorIndex,
          colorIndex,
          sendImmediately,
        );
      }
      break;
    case "selectBitmapColors":
      {
        const { bitmapColorPairs } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.selectBitmapColors,
          bitmapColorPairs,
          sendImmediately,
        );
      }
      break;
    case "setBitmapScaleX":
      {
        const { bitmapScaleX } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setBitmapScaleX,
          bitmapScaleX,
          sendImmediately,
        );
      }
      break;
    case "setBitmapScaleY":
      {
        const { bitmapScaleY } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setBitmapScaleY,
          bitmapScaleY,
          sendImmediately,
        );
      }
      break;
    case "setBitmapScale":
      {
        const { bitmapScale } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setBitmapScale,
          bitmapScale,
          sendImmediately,
        );
      }
      break;
    case "selectSpriteColor":
      {
        const { spriteColorIndex, colorIndex } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.selectSpriteColor,
          spriteColorIndex,
          colorIndex,
          sendImmediately,
        );
      }
      break;
    case "selectSpriteColors":
      {
        const { spriteColorPairs } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.selectSpriteColors,
          spriteColorPairs,
          sendImmediately,
        );
      }
      break;
    case "setSpriteScaleX":
      {
        const { spriteScaleX } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSpriteScaleX,
          spriteScaleX,
          sendImmediately,
        );
      }
      break;
    case "setSpriteScaleY":
      {
        const { spriteScaleY } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSpriteScaleY,
          spriteScaleY,
          sendImmediately,
        );
      }
      break;
    case "setSpriteScale":
      {
        const { spriteScale } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSpriteScale,
          spriteScale,
          sendImmediately,
        );
      }
      break;

    case "clearRect":
      {
        const { x, y, width, height } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.clearRect,
          x,
          y,
          width,
          height,
          sendImmediately,
        );
      }
      break;
    case "drawRect":
      {
        const { offsetX, offsetY, width, height } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawRect,
          offsetX,
          offsetY,
          width,
          height,
          sendImmediately,
        );
      }
      break;
    case "drawRoundRect":
      {
        const { offsetX, offsetY, width, height, borderRadius } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawRoundRect,
          offsetX,
          offsetY,
          width,
          height,
          borderRadius,
          sendImmediately,
        );
      }
      break;
    case "drawCircle":
      {
        const { offsetX, offsetY, radius } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawCircle,
          offsetX,
          offsetY,
          radius,
          sendImmediately,
        );
      }
      break;
    case "drawEllipse":
      {
        const { offsetX, offsetY, radiusX, radiusY } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawEllipse,
          offsetX,
          offsetY,
          radiusX,
          radiusY,
          sendImmediately,
        );
      }
      break;
    case "drawPolygon":
      {
        const { points } = command;
        await callDisplayInternal({ isSending }, displayManager.drawPolygon, points, sendImmediately);
      }
      break;
    case "drawRegularPolygon":
      {
        const { offsetX, offsetY, radius, numberOfSides } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawRegularPolygon,
          offsetX,
          offsetY,
          radius,
          numberOfSides,
          sendImmediately,
        );
      }
      break;
    case "drawWireframe":
      {
        const { wireframe } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawWireframe,
          wireframe,
          sendImmediately,
        );
      }
      break;
    case "drawSegment":
      {
        const { startX, startY, endX, endY } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawSegment,
          startX,
          startY,
          endX,
          endY,
          sendImmediately,
        );
      }
      break;
    case "drawSegments":
      {
        const { points } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawSegments,
          points,
          sendImmediately,
        );
      }
      break;
    case "drawArc":
      {
        let { offsetX, offsetY, radius, startAngle, angleOffset, isRadians } =
          command;
        startAngle = isRadians ? startAngle : degToRad(startAngle);
        angleOffset = isRadians ? angleOffset : degToRad(angleOffset);

        await callDisplayInternal(
          { isSending },
          displayManager.drawArc,
          offsetX,
          offsetY,
          radius,
          startAngle,
          angleOffset,
          true,
          sendImmediately,
        );
      }
      break;
    case "drawArcEllipse":
      {
        let {
          offsetX,
          offsetY,
          radiusX,
          radiusY,
          startAngle,
          angleOffset,
          isRadians,
        } = command;
        startAngle = isRadians ? startAngle : degToRad(startAngle);
        angleOffset = isRadians ? angleOffset : degToRad(angleOffset);

        await callDisplayInternal(
          { isSending },
          displayManager.drawArcEllipse,
          offsetX,
          offsetY,
          radiusX,
          radiusY,
          startAngle,
          angleOffset,
          true,
          sendImmediately,
        );
      }
      break;
    case "drawBitmap":
      {
        const { offsetX, offsetY, bitmap } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawBitmap,
          offsetX,
          offsetY,
          bitmap,
          sendImmediately,
        );
      }
      break;
    case "drawSprite":
      {
        const { offsetX, offsetY, spriteIndex } = command;
        const selectedSpriteSheet =
          callDisplayInternal({ isSending }, displayManager.getSelectedSpriteSheet)!;
        if (!selectedSpriteSheet) {
          _console.warn(
            `no selectedSpriteSheet found (isSending: ${isSending}) - skipping command`,
          );
          return;
        }
        const sprite = selectedSpriteSheet.sprites[spriteIndex];
        if (!sprite) {
          _console.warn(
            `no sprite found for spriteIndex #${spriteIndex} in spriteSheet "${selectedSpriteSheet.name}" (isSending: ${isSending}) - skipping`,
          );
          return;
        }
        const spriteName = sprite.name;
        await callDisplayInternal(
          { isSending },
          displayManager.drawSprite,
          offsetX,
          offsetY,
          spriteName,
          sendImmediately,
        );
      }
      break;
    case "setSpritesLineHeight":
      {
        const { spritesLineHeight } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSpritesLineHeight,
          spritesLineHeight,
          sendImmediately,
        );
      }
      break;
    case "setSpritesSpacing":
      {
        const { spritesSpacing } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSpritesSpacing,
          spritesSpacing,
          sendImmediately,
        );
      }
      break;
    case "setSpritesAlignment":
      {
        const { spritesAlignment } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSpritesAlignment,
          spritesAlignment,
          sendImmediately,
        );
      }
      break;
    case "setSpritesDirection":
      {
        const { spritesDirection } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSpritesDirection,
          spritesDirection,
          sendImmediately,
        );
      }
      break;
    case "setSpritesLineAlignment":
      {
        const { spritesLineAlignment } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSpritesLineAlignment,
          spritesLineAlignment,
          sendImmediately,
        );
      }
      break;
    case "setSpritesLineDirection":
      {
        const { spritesLineDirection } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSpritesLineDirection,
          spritesLineDirection,
          sendImmediately,
        );
      }
      break;
    case "setSpritesLineSpacing":
      {
        const { spritesLineSpacing } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.setSpritesLineSpacing,
          spritesLineSpacing,
          sendImmediately,
        );
      }
      break;
    case "drawSprites":
      {
        const { offsetX, offsetY, spriteSerializedLines } = command;
        //_console.log({ offsetX, offsetY, spriteSerializedLines });
        const spriteLines: DisplaySpriteLines = [];
        spriteSerializedLines.forEach((spriteSerializedLine) => {
          const spriteLine: DisplaySpriteLine = [];
          spriteSerializedLine.forEach((spriteSerializedSubLine) => {
            const { spriteIndices, spriteSheetIndex } = spriteSerializedSubLine;
            // _console.log(
            //   { spriteIndices, spriteSheetIndex },
            //   displayManager.spriteSheetIndices
            // );
            const spriteSheetName = Object.entries(
              displayManager.spriteSheetIndices,
            ).find(([_spriteSheetName, _spriteSheetIndex]) => {
              return _spriteSheetIndex == spriteSheetIndex;
            })![0];
            //_console.log({ spriteSheetName });
            const spriteSheet = displayManager.spriteSheets[spriteSheetName];
            const spriteSubLine: DisplaySpriteSubLine = {
              spriteSheetName: spriteSheet.name,
              spriteNames: spriteIndices.map((spriteIndex) =>
                isSpriteOp(spriteIndex)
                  ? spriteIndex
                  : spriteSheet.sprites[spriteIndex].name,
              ),
            };
            spriteLine.push(spriteSubLine);
          });
          spriteLines.push(spriteLine);
        });
        //_console.log({ spriteLines });
        await callDisplayInternal(
          { isSending },
          displayManager.drawSprites,
          offsetX,
          offsetY,
          spriteLines,
          sendImmediately,
        );
      }
      break;
    case "selectSpriteSheet":
      {
        const { spriteSheetIndex } = command;
        const spriteSheetName = Object.entries(
          displayManager.spriteSheetIndices,
        ).find((entry) => entry[1] == spriteSheetIndex)?.[0];
        if (spriteSheetName != undefined) {
          await callDisplayInternal(
            { isSending },
            displayManager.selectSpriteSheet,
            spriteSheetName!,
            sendImmediately,
          );
        } else {
          _console.warn(
            `no spriteSheet found at index #${spriteSheetIndex} - storing for later`,
          );

          let deviceDisplayManager: DisplayManager | undefined;
          if (displayManager instanceof DisplayManager) {
            deviceDisplayManager = displayManager;
          } else if (displayManager instanceof DisplayCanvas) {
            deviceDisplayManager = displayManager.deviceDisplayManager;
          }
          _console.assertWithError(
            deviceDisplayManager,
            "deviceDisplayManager not found",
          );
          // @ts-expect-error
          deviceDisplayManager._pendingSelectedSpriteSheetIndex =
            spriteSheetIndex;
        }
      }
      break;
    case "resetSpriteColors":
      await callDisplayInternal({ isSending }, displayManager.resetSpriteColors, sendImmediately);
      break;

    case "drawQuadraticBezierCurve":
      {
        const { controlPoints } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawQuadraticBezierCurve,
          controlPoints,
          sendImmediately,
        );
      }
      break;
    case "drawQuadraticBezierCurves":
      {
        const { controlPoints } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawQuadraticBezierCurves,
          controlPoints,
          sendImmediately,
        );
      }
      break;
    case "drawCubicBezierCurve":
      {
        const { controlPoints } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawCubicBezierCurve,
          controlPoints,
          sendImmediately,
        );
      }
      break;
    case "drawCubicBezierCurves":
      {
        const { controlPoints } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.drawCubicBezierCurves,
          controlPoints,
          sendImmediately,
        );
      }
      break;
    case "drawClosedPath":
      {
        const { curves } = command;
        await callDisplayInternal({ isSending }, displayManager.drawClosedPath, curves, sendImmediately);
      }
      break;
    case "drawPath":
      {
        const { curves } = command;
        await callDisplayInternal({ isSending }, displayManager.drawPath, curves, sendImmediately);
      }
      break;
    case "startSprite":
      {
        const { offsetX, offsetY, width, height } = command;
        await callDisplayInternal(
          { isSending },
          displayManager.startSprite,
          offsetX,
          offsetY,
          width,
          height,
          sendImmediately,
        );
      }
      break;
    case "endSprite":
      await callDisplayInternal({ isSending }, displayManager.endSprite, sendImmediately);
      break;
    case "clearContext":
      await callDisplayInternal({ isSending }, displayManager.clearContext, sendImmediately);
      break;
  }
}

export async function runDisplayContextCommands(
  displayManager: DisplayManagerInterface,
  commands: DisplayContextCommand[],
  sendImmediately?: boolean,
  isSending?: boolean,
) {
  _console.log("runDisplayContextCommands", commands, {
    sendImmediately,
    isSending,
  });

  commands = commands.filter((command) => !command.hide);

  // Not awaited one by one: each command is queued before its first await, so they stay in order without waiting
  // for each other. A command that fails doesn't stop the rest; the errors are thrown together at the end
  const errors: unknown[] = [];
  const promises = commands.map((command) =>
    runDisplayContextCommand(displayManager, command, false, isSending).catch(
      (error) => {
        errors.push(error);
      },
    ),
  );
  if (sendImmediately) {
    await callDisplayInternal({ isSending }, displayManager.flushContextCommands);
  }
  await Promise.all(promises);
  if (errors.length == 1) {
    throw errors[0];
  } else if (errors.length > 1) {
    throw new AggregateError(
      errors,
      `${errors.length} of ${commands.length} context commands failed`,
    );
  }
}

export function assertLoadedSpriteSheet(
  displayManager: DisplayManagerInterface,
  spriteSheetName: string,
) {
  _console.assertWithError(
    displayManager.spriteSheets[spriteSheetName],
    `spriteSheet "${spriteSheetName}" not loaded`,
  );
}
export function assertSelectedSpriteSheet(
  displayManager: DisplayManagerInterface,
  spriteSheetName: string,
  isSending?: boolean,
) {
  displayManager.assertLoadedSpriteSheet(spriteSheetName);
  _console.assertWithError(
    callDisplayInternal({ isSending }, displayManager.getSelectedSpriteSheetName) == spriteSheetName,
    `spriteSheet "${spriteSheetName}" not selected`,
  );
}
export function assertAnySelectedSpriteSheet(
  displayManager: DisplayManagerInterface,
  isSending?: boolean,
) {
  _console.assertWithError(
    callDisplayInternal({ isSending }, displayManager.getSelectedSpriteSheet),
    "no spriteSheet selected",
  );
}
export function getSprite(
  displayManager: DisplayManagerInterface,
  spriteName: string,
  isSending?: boolean,
): DisplaySprite | undefined {
  displayManager.assertAnySelectedSpriteSheet();
  return callDisplayInternal(
    { isSending },
    displayManager.getSelectedSpriteSheet,
  )!.sprites.find((sprite) => sprite.name == spriteName);
}
export function assertSprite(
  displayManager: DisplayManagerInterface,
  spriteName: string,
  isSending?: boolean,
) {
  displayManager.assertAnySelectedSpriteSheet();
  const sprite = callDisplayInternal({ isSending }, displayManager.getSprite, spriteName);
  _console.assertWithError(sprite, `no sprite found with name "${spriteName}"`);
}
export function getSpriteSheetPalette(
  displayManager: DisplayManagerInterface,
  paletteName: string,
  isSending?: boolean,
): DisplaySpriteSheetPalette | undefined {
  return callDisplayInternal(
    { isSending },
    displayManager.getSelectedSpriteSheet,
  )?.palettes?.find((palette) => palette.name == paletteName);
}

export function assertSpriteSheetPalette(
  displayManagerInterface: DisplayManagerInterface,
  paletteName: string,
  isSending?: boolean,
) {
  const spriteSheetPalette = callDisplayInternal(
    { isSending },
    displayManagerInterface.getSpriteSheetPalette,
    paletteName,
  );
  _console.assertWithError(
    spriteSheetPalette,
    `no spriteSheetPalette found with name "${paletteName}"`,
  );
}
export async function selectSpriteSheetPalette(
  displayManagerInterface: DisplayManagerInterface,
  paletteName: string,
  offset?: number,
  indicesOnly?: boolean,
  sendImmediately?: boolean,
  isSending?: boolean,
) {
  offset = offset || 0;

  callDisplayInternal({ isSending }, displayManagerInterface.assertAnySelectedSpriteSheet);
  callDisplayInternal({ isSending }, displayManagerInterface.assertSpriteSheetPalette, paletteName);
  const palette = callDisplayInternal(
    { isSending },
    displayManagerInterface.getSpriteSheetPalette,
    paletteName,
  )!;

  _console.assertWithError(
    palette.numberOfColors + offset <= displayManagerInterface.numberOfColors,
    `invalid offset ${offset} and palette.numberOfColors ${palette.numberOfColors} (max ${displayManagerInterface.numberOfColors})`,
  );

  //_console.log({ indicesOnly });
  for (let index = 0; index < palette.numberOfColors; index++) {
    if (!indicesOnly) {
      const color = palette.colors[index];
      let opacity = palette.opacities?.[index];
      if (opacity == undefined) {
        opacity = 1;
      }
      //_console.log({ index, offset, color });
      callDisplayInternal({ isSending }, displayManagerInterface.setColor, index + offset, color, false);
      callDisplayInternal(
        { isSending },
        displayManagerInterface.setColorOpacity,
        index + offset,
        opacity,
        false,
      );
    }
    callDisplayInternal(
      { isSending },
      displayManagerInterface.selectSpriteColor,
      index,
      index + offset,
      false,
    );
  }

  if (sendImmediately) {
    callDisplayInternal({ isSending }, displayManagerInterface.flushContextCommands);
  }
}

export async function drawSpriteFromSpriteSheet(
  displayManagerInterface: DisplayManagerInterface,
  offsetX: number,
  offsetY: number,
  spriteName: string,
  spriteSheet: DisplaySpriteSheet,
  paletteName?: string,
  sendImmediately?: boolean,
  isSending?: boolean,
) {
  const reducedSpriteSheet = reduceSpriteSheet(spriteSheet, [spriteName]);
  await displayManagerInterface.uploadSpriteSheet(reducedSpriteSheet);
  await callDisplayInternal(
    { isSending },
    displayManagerInterface.selectSpriteSheet,
    spriteSheet.name,
    sendImmediately,
  );
  await callDisplayInternal(
    { isSending },
    displayManagerInterface.drawSprite,
    offsetX,
    offsetY,
    spriteName,
    false,
  );
  if (paletteName != undefined) {
    await callDisplayInternal(
      { isSending },
      displayManagerInterface.selectSpriteSheetPalette,
      paletteName,
      undefined,
      false,
    );
  }
  if (sendImmediately) {
    await callDisplayInternal({ isSending }, displayManagerInterface.flushContextCommands);
  }
}

export function getSpriteSheetByIndex(
  displayManagerInterface: DisplayManagerInterface,
  index: number,
) {
  for (const [spriteSheetName, _index] of Object.entries(
    displayManagerInterface.spriteSheetIndices,
  )) {
    if (_index == index) {
      return displayManagerInterface.spriteSheets[spriteSheetName];
    }
  }
}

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
export function getDrawSpriteTextOptions(
  displayManager: DisplayManagerInterface,
  requireAllOrOptions?: boolean | DrawSpriteTextOptions,
  maxLineBreadth?: number,
  separators?: string[],
): DrawSpriteTextOptions {
  const options: DrawSpriteTextOptions =
    typeof requireAllOrOptions == "object" && requireAllOrOptions != null
      ? requireAllOrOptions
      : { requireAll: requireAllOrOptions, maxLineBreadth, separators };
  const assertColorIndex = (name: string, colorIndex: unknown) => {
    _console.assertWithError(
      typeof colorIndex == "number",
      `${name} is a palette slot (a number from 0 to ${displayManager.numberOfColors - 1}), not a color: set the slot's color first, eg setColor(1, ${JSON.stringify(colorIndex)}), then pass ${name}: 1`,
    );
    displayManager.assertValidColorIndex(colorIndex as number);
  };
  if (options.colorIndex != undefined) {
    assertColorIndex("colorIndex", options.colorIndex);
  }
  options.highlights?.forEach((highlight, index) => {
    _console.assertWithError(
      typeof highlight?.start == "number" && typeof highlight?.end == "number",
      `highlights[${index}] needs a start and an end (string positions, as text.slice(start, end))`,
    );
    assertColorIndex(`highlights[${index}].backgroundColorIndex`, highlight.backgroundColorIndex);
    if (highlight.colorIndex != undefined) {
      assertColorIndex(`highlights[${index}].colorIndex`, highlight.colorIndex);
    }
  });
  return options;
}

/**
 * drawSpriteText with highlights: inside a sprite the size of the text, a rectangle behind each highlighted part
 * of each line, then the text with each part's text and hole colors (glyphs draw their holes in their color 0): one
 * drawSprites per set of colors (the rest of the text, then each highlight), the parts in between skipped with shift
 * ops. The palette slots used are mapped to themselves for the sprite (blank sprites draw through the sprite colors),
 * and put back after
 */
export async function drawSpriteTextWithHighlights(
  displayManager: DisplayManagerInterface,
  offsetX: number,
  offsetY: number,
  string: string,
  options: DrawSpriteTextOptions,
  isDrawingBlankSprite: boolean,
  sendImmediately?: boolean,
  isSending?: boolean,
) {
  _console.assertWithError(
    !isDrawingBlankSprite,
    "highlights can't be used while defining a sprite (they draw their own): draw rectangles behind the text instead",
  );
  // (a copy: the state changes as the calls below are made)
  const state = structuredClone(displayManager.contextState);
  const spriteSheets = displayManager.spriteSheets;
  const layoutState = structuredClone(state);
  const { spriteLines, ranges } = textToSpriteLinesWithRanges(
    string,
    spriteSheets,
    layoutState,
    options.requireAll,
    options.maxLineBreadth,
    options.separators,
  );
  if (layoutState.spritesLineHeight == 0) {
    layoutState.spritesLineHeight = getSpriteLinesLineHeight(spriteLines, spriteSheets, layoutState);
    _console.assertWithError(
      layoutState.spritesLineHeight > 0,
      "no line height for these sprites: upload their sprite sheet first, or call setSpritesLineHeight",
    );
  }

  // (clamped to the string, empty ones left out)
  const highlights = (options.highlights ?? [])
    .map((highlight) => ({
      ...highlight,
      start: Math.max(0, Math.min(string.length, Math.round(highlight.start))),
      end: Math.max(0, Math.min(string.length, Math.round(highlight.end))),
    }))
    .filter((highlight) => highlight.end > highlight.start);

  // each entry's colors: the last highlight it's in, else the rest of the text's
  const textColorIndex = options.colorIndex ?? state.spriteColorIndices[1];
  const holeColorIndex = state.spriteColorIndices[0];
  const getKey = (range: DisplaySpriteRange | undefined) => {
    let key = -1;
    highlights.forEach((highlight, index) => {
      if (range && range.start < highlight.end && range.end > highlight.start) key = index;
    });
    return key;
  };
  const { runs, localSize, areSpritesDirectionsOrthogonal, lineBreadths } = getSpriteLinesRuns(
    spriteLines,
    ranges,
    spriteSheets,
    layoutState,
    getKey,
  );
  _console.assertWithError(
    areSpritesDirectionsOrthogonal,
    "highlights need the lines to go across the text (eg setSpritesDirection(\"right\") with lines going down)",
  );

  // the slots used, mapped to themselves for the sprite (and put back after)
  const usedColorIndices = new Set<number>([textColorIndex, holeColorIndex]);
  highlights.forEach(({ backgroundColorIndex, colorIndex }) => {
    usedColorIndices.add(backgroundColorIndex);
    if (colorIndex != undefined) usedColorIndices.add(colorIndex);
  });
  // (only the ones that aren't already)
  const changedColorIndices = [...usedColorIndices].filter((index) => state.spriteColorIndices[index] != index);
  const previousPairs = changedColorIndices.map((spriteColorIndex) => ({
    spriteColorIndex,
    colorIndex: state.spriteColorIndices[spriteColorIndex],
  }));
  const identityPairs = changedColorIndices.map((index) => ({ spriteColorIndex: index, colorIndex: index }));

  // queued in order, before awaiting any (so calls made right after this one go after all of it)
  const promises: Promise<unknown>[] = [];
  const queue = (promise: Promise<unknown>) => promises.push(promise);
  if (identityPairs.length > 0) {
    queue(callDisplayInternal({ isSending }, displayManager.selectSpriteColors, identityPairs, false));
  }
  queue(
    callDisplayInternal(
      { isSending },
      displayManager.startSprite,
      offsetX,
      offsetY,
      Math.ceil(localSize.width),
      Math.ceil(localSize.height),
      false,
    ),
  );
  // inside the sprite: the text's layout, placed by top-left corners from the sprite's center
  queue(callDisplayInternal(
    { isSending },
    displayManager.setSpritesLineHeight,
    layoutState.spritesLineHeight,
    false,
  ));
  queue(callDisplayInternal({ isSending }, displayManager.setSpritesDirection, state.spritesDirection, false));
  queue(callDisplayInternal(
    { isSending },
    displayManager.setSpritesLineDirection,
    state.spritesLineDirection,
    false,
  ));
  queue(callDisplayInternal({ isSending }, displayManager.setSpritesAlignment, state.spritesAlignment, false));
  queue(callDisplayInternal({ isSending }, displayManager.setSpritesSpacing, state.spritesSpacing, false));
  queue(callDisplayInternal({ isSending }, displayManager.setSpritesLineSpacing, state.spritesLineSpacing, false));
  queue(callDisplayInternal(
    { isSending },
    displayManager.setSpritesLineAlignment,
    state.spritesLineAlignment,
    false,
  ));
  queue(callDisplayInternal({ isSending }, displayManager.setHorizontalAlignment, "start", false));
  queue(callDisplayInternal({ isSending }, displayManager.setVerticalAlignment, "start", false));
  // the backgrounds, in order (later ones over earlier ones)
  highlights.forEach((highlight) => {
    const { rects } = getSpriteLinesRangeRects(spriteLines, ranges, spriteSheets, layoutState, highlight);
    if (rects.length == 0) return;
    queue(callDisplayInternal(
      { isSending },
      displayManager.selectFillColor,
      highlight.backgroundColorIndex,
      false,
    ));
    rects.forEach((rect) => {
      queue(
        callDisplayInternal(
          { isSending },
          displayManager.drawRect,
          Math.round(rect.x),
          Math.round(rect.y),
          Math.round(rect.width),
          Math.round(rect.height),
          false,
        ),
      );
    });
  });
  // the text, run by run, with each run's text and hole colors. Glyphs draw with the fill color (through the sprite
  // colors), so it's put back after the rectangles
  if (highlights.length > 0) {
    queue(callDisplayInternal({ isSending }, displayManager.selectFillColor, state.fillColorIndex, false));
  }
  // one drawSprites per set of colors, from the block's top-left corner (as drawing the whole text). Lines are padded
  // to the text's widths unless they go right and down from the start: then the empty lines before are skipped instead
  const padLines = !(
    state.spritesDirection == "right" &&
    state.spritesLineDirection == "down" &&
    state.spritesLineAlignment == "start"
  );
  const merged = mergeSpriteLineRunsByKey(runs, lineBreadths, spriteSheets, layoutState, padLines);
  // (not rounded: like drawing the whole text, which places the block by its center)
  const blockX = -localSize.width / 2;
  const blockY = -localSize.height / 2;
  const lineAdvance = layoutState.spritesLineHeight + layoutState.spritesLineSpacing;
  [...merged.keys()]
    .sort((a, b) => a - b) // the rest of the text first, then the highlights in order
    .forEach((key) => {
      const { spriteLines: keySpriteLines, firstLine } = merged.get(key)!;
      const highlight = highlights[key];
      queue(callDisplayInternal(
        { isSending },
        displayManager.selectSpriteColor,
        0,
        highlight ? highlight.backgroundColorIndex : holeColorIndex,
        false,
      ));
      queue(callDisplayInternal(
        { isSending },
        displayManager.selectSpriteColor,
        1,
        highlight?.colorIndex ?? textColorIndex,
        false,
      ));
      queue(callDisplayInternal(
        { isSending },
        displayManager.drawSprites,
        blockX,
        blockY + firstLine * lineAdvance,
        keySpriteLines,
        false,
      ));
    });
  queue(callDisplayInternal(
    { isSending },
    displayManager.endSprite,
    previousPairs.length > 0 ? false : sendImmediately,
  ));
  if (previousPairs.length > 0) {
    queue(callDisplayInternal({ isSending }, displayManager.selectSpriteColors, previousPairs, sendImmediately));
  }
  await Promise.all(promises);
}

export function serializeColors(
  displayManager: DisplayManagerInterface,
  other?: string[],
): DisplayContextCommand[] {
  other = other ?? getDefaultColors(displayManager.numberOfColors);
  const commands: DisplayContextCommand[] = [];
  displayManager.colors.forEach((color, colorIndex) => {
    if (color != other[colorIndex]) {
      commands.push({ type: "setColor", colorIndex, color });
    }
  });
  return commands;
}
export function serializeOpacities(
  displayManager: DisplayManagerInterface,
  other?: number[],
): DisplayContextCommand[] {
  other = other ?? new Array(displayManager.numberOfColors).fill(1);
  const commands: DisplayContextCommand[] = [];
  displayManager.opacities.forEach((opacity, colorIndex) => {
    if (opacity != other[colorIndex]) {
      commands.push({ type: "setColorOpacity", colorIndex, opacity });
    }
  });
  return commands;
}
