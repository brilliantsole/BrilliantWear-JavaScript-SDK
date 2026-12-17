import { DisplayContextCommand } from "./DisplayContextCommand.ts";
import { DisplayBezierCurve } from "./DisplayManager.ts";
import { Vector2 } from "../../utils/MathUtils.ts";
import { DisplaySprite, DisplaySpriteSheet } from "./DisplaySpriteSheetUtils.ts";
import { RGB, DitherMode } from "../../utils/ColorQuantization.ts";
import { DisplayManagerInterface } from "./DisplayManagerInterface.ts";
type ParsedColor = {
    rgb: RGB;
    alpha: number;
};
/** a CSS color (hex, rgb(), hsl(), a name, transparent), or undefined if it isn't one */
export declare function parseSvgColor(value: string): ParsedColor | undefined;
type FillRule = "nonzero" | "evenodd";
export declare function classifySubpath(subpath: Vector2[], previous: {
    path: Vector2[];
    isHole: boolean;
}[], fillRule: FillRule): boolean;
/**
 * Whether a closed loop of display curves crosses itself (as the display flattens it). Filled by the even-odd rule,
 * where it overlaps itself is a hole; by the nonzero rule (as fonts are), it's filled
 */
export declare function doCurvesCrossThemselves(curves: DisplayBezierCurve[]): boolean;
/** how an SVG is sized and placed */
export type ParseSvgOptions = {
    /** crop to the shapes (removes empty space around them). Default false */
    fit?: boolean;
    /** scale to this width (px). With height too, the SVG is stretched to both */
    width?: number;
    /** scale to this height (px) */
    height?: number;
    /** width / height, used if only one of width and height is given */
    aspectRatio?: number;
    offsetX?: number;
    offsetY?: number;
    /** around (0, 0), as sprites are drawn (default true), or from (0, 0) */
    centered?: boolean;
    /** the display the commands are for (to measure them in its message sizes) */
    displayManager?: DisplayManagerInterface;
    /**
     * draw <text> (default true): each as a bitmap of how the browser renders it (its own fonts, at the size it's
     * converted at), in its fill color. Not where nothing can render it (eg a worker, or Node without @napi-rs/canvas)
     */
    includeText?: boolean;
};
export type SvgToDisplayContextCommandsOptions = ParseSvgOptions & {
    /** how many colors (2-16), including color 0, the background */
    numberOfColors: number;
    /** where the SVG's color indices start (default 0) */
    paletteOffset?: number;
    /** draw with these colors (matched to the SVG's, index 0 is the background) instead of the SVG's own */
    colors?: string[];
};
/**
 * How an SVG becomes a sprite:
 * - "vector" (default): shapes, drawn by the display. Small, scales sharply, but within the display's limits (curves
 *   flattened to 2px, strokes at least 2px wide, 200 points per shape). Text is a bitmap of the browser's rendering
 * - "bitmap": pixels, drawn by the browser (main thread, not workers) or @napi-rs/canvas (Node). What the browser
 *   shows (gradients, text, small curves), and quick for the display to draw, but bigger, and fixed at its size.
 *   Lines much thinner than a pixel at that size (eg a 1px line in an SVG drawn at a quarter of its size) can vanish
 * - "auto": the bitmap if it's smaller than the vector shapes, or if the shapes would lose detail (simplified to fit,
 *   or text dropped); else the shapes. Shapes where bitmaps can't be drawn (eg in a worker)
 */
export type SvgRenderMode = "vector" | "bitmap" | "auto";
export type SvgRenderOptions = {
    /** default "vector" */
    render?: SvgRenderMode;
    /** for bitmaps: how in-between colors are drawn (default "none": crisp, as fits most SVGs) */
    dither?: DitherMode;
};
export type SvgToSpriteOptions = ParseSvgOptions & SvgRenderOptions & {
    /** the sheet to add the sprite to (a sprite with the same name is replaced) */
    spriteSheet: DisplaySpriteSheet;
    spriteName: string;
    numberOfColors: number;
    /** the sheet's palette to use (made if missing). Default: the sheet's name */
    paletteName?: string;
    /** set the palette's colors from the SVG (default true), or draw it with the palette's current colors */
    overridePalette?: boolean;
    /** where in the palette the SVG's colors start (default 0) */
    paletteOffset?: number;
};
export type SvgToSpriteSheetOptions = ParseSvgOptions & SvgRenderOptions & {
    /** for bitmaps: the largest sheet (bytes). Bigger bitmaps are split into strips, sprites "svg0", "svg1"... */
    maxFileLength?: number;
    /** the sprite sheet's name */
    name: string;
    /** the sprite's name (default "svg") */
    spriteName?: string;
    numberOfColors: number;
    /** default: the sheet's name */
    paletteName?: string;
    /**
     * the palette's colors (index 0 is the background): the SVG is drawn with the nearest of them, eg
     * ["black", "white"] for white shapes on the display's black. Default: the SVG's own colors
     */
    colors?: string[];
};
/**
 * SVG text from: SVG markup, an <svg> element (browser), a data: URL, a URL (fetched), or in Node a file path. Works
 * without a DOM (Node, web workers) except for elements
 */
export declare function getSvgString(input: string | SVGSVGElement): Promise<string>;
declare function _svgToDisplayContextCommands(svgString: string | SVGSVGElement, numberOfColors: number, paletteOffset: number, colors?: string[], options?: ParseSvgOptions): Promise<{
    commands: DisplayContextCommand[];
    colors: string[];
    width: number;
    height: number;
    approximations: Set<"text" | "simplified">;
}>;
declare function _svgToSprite(svgString: string | SVGSVGElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: ParseSvgOptions, renderOptions?: SvgRenderOptions): Promise<DisplaySprite>;
declare function _svgToSpriteSheet(svgString: string | SVGSVGElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, options?: ParseSvgOptions, colors?: string[], renderOptions?: SvgRenderOptions & {
    maxFileLength?: number;
}): Promise<DisplaySpriteSheet>;
/**
 * An SVG as display commands (eg a sprite's), with the colors they use (index 0 is the background)
 * @example const { commands, colors, width, height } = await svgToDisplayContextCommands(svg, { numberOfColors: 4, height: 100 });
 */
export declare function svgToDisplayContextCommands(svg: string | SVGSVGElement, options: SvgToDisplayContextCommandsOptions): ReturnType<typeof _svgToDisplayContextCommands>;
/** @deprecated use svgToDisplayContextCommands(svg, { numberOfColors, paletteOffset, colors, ...options }) */
export declare function svgToDisplayContextCommands(svg: string | SVGSVGElement, numberOfColors: number, paletteOffset: number, colors?: string[], options?: ParseSvgOptions): ReturnType<typeof _svgToDisplayContextCommands>;
/**
 * Adds an SVG to a sprite sheet as a sprite (its colors in the sheet's palette, unless overridePalette is false)
 * @example await svgToSprite(svg, { spriteSheet, spriteName: "icon", numberOfColors: 4, height: 50 });
 */
export declare function svgToSprite(svg: string | SVGSVGElement, options: SvgToSpriteOptions): ReturnType<typeof _svgToSprite>;
/** @deprecated use svgToSprite(svg, { spriteSheet, spriteName, numberOfColors, paletteName, overridePalette }) */
export declare function svgToSprite(svg: string | SVGSVGElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: ParseSvgOptions): ReturnType<typeof _svgToSprite>;
/**
 * An SVG as a sprite sheet with one sprite
 * @example const spriteSheet = await svgToSpriteSheet(svg, { name: "logo", numberOfColors: 4, height: 100 });
 * @example // white on the display's black, whatever the SVG's colors
 * const spriteSheet = await svgToSpriteSheet(svg, { name: "music", numberOfColors: 2, colors: ["black", "white"] });
 */
export declare function svgToSpriteSheet(svg: string | SVGSVGElement, options: SvgToSpriteSheetOptions): ReturnType<typeof _svgToSpriteSheet>;
/** @deprecated use svgToSpriteSheet(svg, { name, spriteName, numberOfColors, paletteName, ...options }) */
export declare function svgToSpriteSheet(svg: string | SVGSVGElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, options?: ParseSvgOptions): ReturnType<typeof _svgToSpriteSheet>;
export declare function getSvgStringFromDataUrl(string: string): string;
/** whether the string parses as SVG markup (no DOM needed) */
export declare function isValidSVG(svgString: string): boolean;
export {};
