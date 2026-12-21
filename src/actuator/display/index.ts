// the display: its commands and state, sprite sheets, fonts, text, and images and SVGs to bitmaps and sprites

export {
  DisplayPixelDepths,
  DisplayRefreshModes,
  DisplayInformationTypes,
  DisplayConfigurationTypes,
  MinSpriteSheetNameLength,
  MaxSpriteSheetNameLength,
  DisplayBezierCurveTypes,
} from "./DisplayManager.ts";
export type {
  DisplaySize,
  DisplayBitmapColorPair,
  DisplayInformation,
  DisplayConfiguration,
  DisplayConfigurationType,
  DisplayRefreshMode,
  DisplayBitmap,
  DisplaySpriteColorPair,
  DisplayWireframeEdge,
  DisplayWireframe,
  DisplayBezierCurveType,
} from "./DisplayManager.ts";
export type { DisplayPoint } from "./DisplayPointRadii.ts";
export type {
  DrawSpriteTextOptions,
  DisplaySpritesHighlight,
  DisplayDrawCallback,
  DisplayManagerInterface,
} from "./DisplayManagerInterface.ts";
export { DisplaySegmentCaps, DisplayFillRules, DisplayAlignments, DisplayDirections } from "./DisplayContextState.ts";
export type { DisplaySegmentCap, DisplayFillRule, DisplayAlignment, DisplayDirection } from "./DisplayContextState.ts";
export {
  maxDisplayScale,
  pixelDepthToNumberOfColors,
  displayCurveTypeToNumberOfControlPoints,
  mergeWireframes,
  intersectWireframes,
} from "./DisplayUtils.ts";
export type { DisplayColorRGB, DisplayColorRGBOrString } from "./DisplayUtils.ts";

// SVGs -> display commands and sprites (no DOM needed: also in Node and web workers)
export { svgToDisplayContextCommands, svgToSprite, svgToSpriteSheet, isValidSVG } from "./SvgUtils.ts";
export type {
  ParseSvgOptions,
  SvgToDisplayContextCommandsOptions,
  SvgToSpriteOptions,
  SvgToSpriteSheetOptions,
  SvgRenderMode,
  SvgRenderOptions,
} from "./SvgUtils.ts";
export { DisplayContextCommandTypes, DisplaySpriteContextCommandTypes } from "./DisplayContextCommand.ts";
export type {
  DisplayContextCommand,
  DisplayContextCommandType,
  DisplaySpriteContextCommandType,
} from "./DisplayContextCommand.ts";
export { simplifyPoints, simplifyPointsAsCubicCurveControlPoints } from "./PathUtils.ts";
export { setHarfBuzzUrl } from "./font/DisplayShaping.ts";

// isSingleLineFont: a font from parseFont is a single-line (SVG) font: its glyphs are lines (see fontToSpriteSheet's
// lineWidth, taper, nibAngle)
export { isSingleLineFont } from "./font/SingleLineFontUtils.ts";

export type {
  DisplaySprite,
  DisplaySpriteSheet,
  DisplaySpriteSheetMetrics,
  DisplaySpriteSheetKerning,
  DisplaySpriteSheetPalette,
  DisplaySpriteSubLine,
  DisplaySpriteLine,
  DisplaySpriteLines,
  DisplaySpriteLineEntry,
  DisplaySpriteOp,
  DisplaySpriteShiftOp,
  DisplaySpriteAttachOp,
  DisplaySpriteOffset,
} from "./DisplaySpriteSheet.ts";
export {
  parseFont,
  getFontUnicodeRange,
  fontToSpriteSheet,
  getFontMetrics,
  getFontMaxHeight,
} from "./font/DisplayFont.ts";
export type { FontToSpriteSheetOptions, FontMetrics, FontSource } from "./font/DisplayFont.ts";
export {
  textToSprites,
  textToSpriteLines,
  textToSpriteLinesWithRanges,
  getMissingSpriteCharacters,
} from "./DisplayTextLayout.ts";
export type {
  DisplaySpriteRange,
  DisplaySpriteLinesRanges,
  DisplaySpriteRangeRect,
  DisplaySpriteLineRun,
} from "./DisplayTextLayout.ts";

// images -> bitmaps: in browsers, workers and Node (with @napi-rs/canvas for decoding and resizing images)
export {
  resizeAndQuantizeImage,
  quantizeImage,
  imageToSprite,
  imageToSpriteSheet,
  canvasToSprite,
  canvasToSpriteSheet,
  resizeImage,
  imageToBitmaps,
  canvasToBitmaps,
} from "./DisplayBitmapUtils.ts";
export type {
  DisplayImageOptions,
  DisplayImageSize,
  QuantizePixelsOptions,
  QuantizeImageOptions,
  ResizeImageOptions,
  CanvasToBitmapsOptions,
  ImageToBitmapsOptions,
  CanvasToSpriteOptions,
  ImageToSpriteOptions,
  CanvasToSpriteSheetOptions,
  ImageToSpriteSheetOptions,
} from "./DisplayBitmapUtils.ts";
export { createCanvas, loadImage } from "./CanvasUtils.ts";
export type { DitherMode } from "./ColorQuantization.ts";
