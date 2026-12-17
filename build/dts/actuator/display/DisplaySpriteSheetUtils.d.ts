import { DisplayBezierCurve, DisplaySize } from "./DisplayManager.ts";
import { DisplayContextCommand } from "./DisplayContextCommand.ts";
import { DisplayManagerInterface } from "./DisplayManagerInterface.ts";
import opentype, { type Font } from "opentype.js";
import { Vector2 } from "../../utils/MathUtils.ts";
import { DisplayContextState } from "./DisplayContextState.ts";
export type DisplaySpriteSubLine = {
    spriteSheetName: string;
    spriteNames: string[];
};
export type DisplaySpriteLine = DisplaySpriteSubLine[];
export type DisplaySpriteLines = DisplaySpriteLine[];
export type DisplaySpriteSerializedSubLine = {
    spriteSheetIndex: number;
    spriteIndices: number[];
};
export type DisplaySpriteSerializedLine = DisplaySpriteSerializedSubLine[];
export type DisplaySpriteSerializedLines = DisplaySpriteSerializedLine[];
export type DisplaySpritePaletteSwap = {
    name: string;
    numberOfColors: number;
    spriteColorIndices: number[];
};
export type DisplaySprite = {
    name: string;
    width: number;
    height: number;
    paletteSwaps?: DisplaySpritePaletteSwap[];
    commands: DisplayContextCommand[];
};
export type DisplaySpriteSheetPaletteSwap = {
    name: string;
    numberOfColors: number;
    spriteColorIndices: number[];
};
export type DisplaySpriteSheetPalette = {
    name: string;
    numberOfColors: number;
    colors: string[];
    opacities?: number[];
};
/** set on sprite sheets made from fonts (fontToSpriteSheet) */
export type DisplaySpriteSheetMetrics = {
    /** px above the baseline */
    ascent: number;
    /** px below the baseline (positive) */
    descent: number;
    /**
     * the sprites' height: lines stacked this far apart touch without overlapping.
     * Use it for setSpritesLineHeight, times a factor for looser lines (like a unitless CSS line-height)
     */
    lineHeight: number;
};
export type DisplaySpriteSheet = {
    name: string;
    metrics?: DisplaySpriteSheetMetrics;
    palettes?: DisplaySpriteSheetPalette[];
    paletteSwaps?: DisplaySpriteSheetPaletteSwap[];
    sprites: DisplaySprite[];
};
export declare const spriteHeaderLength: number;
export declare function calculateSpriteSheetHeaderLength(numberOfSprites: number): number;
export declare function getCurvesPoints(curves: DisplayBezierCurve[]): Vector2[];
export declare function serializeSpriteSheet(displayManager: DisplayManagerInterface, spriteSheet: DisplaySpriteSheet, includeHeader?: boolean): ArrayBuffer;
export declare function parseSpriteSheet(displayManager: DisplayManagerInterface, dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean): DisplaySpriteSheet;
export type FontToSpriteSheetOptions = {
    /** px, like the size in ctx.font = "24px Roboto" (required when passing options as the 2nd argument) */
    fontSize?: number;
    /** the sprite sheet's name (default: the font's full name) */
    name?: string;
    /** only these characters (eg the text you're about to draw), instead of the whole characterSet */
    characters?: string;
    /**
     * "ascii" (default): printable ASCII (letters, digits, punctuation, space).
     * "all": every character in the font; narrow it with `characters` or `script`
     */
    characterSet?: "ascii" | "all";
    /** only characters of this Unicode script, eg "Latin", "Han", "Arabic" */
    script?: string;
    /** with characterSet "all": also include glyphs not mapped to any character (named by their glyph name) */
    includeUnmapped?: boolean;
    /** "vector" (default): outlines, scale cleanly. "bitmap": pixels, can be smaller for small, complex glyphs */
    render?: "vector" | "bitmap";
    /**
     * How each glyph sits in its sprite:
     * "font" (default): placed like ctx.fillText places it, at its left side bearing within its advance width, so text
     * spaces like the font intends.
     * "centered": centered in a box as wide as its advance width (the original behavior). A glyph that sticks out of its advance (eg "j" to the left, an italic "f" to the right)
     * widens its sprite by that much, since sprites can't overlap.
     */
    spacing?: "centered" | "font";
    /**
     * Every sprite as wide as the widest included glyph, with each glyph centered in it, so text doesn't shift as
     * characters change (clocks, counters, scores). Include only the characters you need (eg characters: "0123456789:")
     * to keep them from being as wide as "W".
     */
    monospace?: boolean;
    /** like ctx.fillText / ctx.strokeText (default "fill") */
    style?: "fill" | "stroke";
    /** outline width for style "stroke", like ctx.lineWidth (default 1) */
    lineWidth?: number;
    /**
     * How tall the sprites are (all sprites in a sheet share a height and baseline):
     * "font" (default): the font's own ascent and descent (the largest of its listed fonts), like canvas
     * fontBoundingBoxAscent/Descent, so every sheet made from the same fonts and size lines up, whatever characters
     * it has (eg a sheet per piece of text, or English and Vietnamese sheets).
     * "glyphs": just tall enough for the included glyphs, so it depends on which characters you include
     * (the original behavior: tighter for eg digits only).
     */
    verticalMetrics?: "glyphs" | "font";
    /** px above the baseline to make room for (overrides verticalMetrics) */
    ascent?: number;
    /** px below the baseline to make room for, positive (overrides verticalMetrics) */
    descent?: number;
    /** @deprecated use `verticalMetrics: "font"` to line sheets up, or `ascent`/`descent` */
    maxSpriteHeight?: number;
    /** @deprecated use `verticalMetrics: "font"` to line sheets up, or `ascent`/`descent` */
    overrideMaxSpriteHeight?: boolean;
    /** @deprecated use `characters` */
    string?: string;
    /** @deprecated use `characterSet: "ascii"` (englishOnly: true) or `"all"` (false) */
    englishOnly?: boolean;
    /** @deprecated use `includeUnmapped` (the opposite) */
    unicodeOnly?: boolean;
    /** @deprecated use `render: "vector"` (true) or `"bitmap"` (false) */
    usePath?: boolean;
    /** @deprecated use `style: "stroke"` */
    stroke?: boolean;
    /** @deprecated use `lineWidth` */
    strokeWidth?: number;
    /** @deprecated use `descent` (= -minSpriteY) */
    minSpriteY?: number;
    /** @deprecated use `ascent` (= maxSpriteY) */
    maxSpriteY?: number;
};
export declare const defaultFontToSpriteSheetOptions: FontToSpriteSheetOptions;
export declare function parseFont(arrayBuffer: ArrayBuffer): Promise<opentype.Font>;
export declare function getFontUnicodeRange(font: Font): import("../../utils/RangeHelper.ts").Range | undefined;
export declare const englishRegex: RegExp;
export declare function contourArea(points: Vector2[]): number;
export type FontMetrics = {
    /** px above the baseline */
    ascent: number;
    /** px below the baseline (positive) */
    descent: number;
    maxSpriteHeight: number;
    /** @deprecated use `ascent` */
    maxSpriteY: number;
    /** @deprecated use `descent` (= -minSpriteY) */
    minSpriteY: number;
};
export declare function getFontMetrics(font: Font | Font[], options: FontToSpriteSheetOptions & {
    fontSize: number;
}): FontMetrics;
export declare function getFontMetrics(font: Font | Font[], fontSize: number, options?: FontToSpriteSheetOptions): FontMetrics;
/**
 * Turns a font (or a list of fonts, used like CSS font-family fallbacks) into a sprite sheet, one sprite per character.
 * @example fontToSpriteSheet(font, { fontSize: 32, name: "english" })
 * @example fontToSpriteSheet([latinFont, chineseFont], { fontSize: 24, characterSet: "all", characters: "Hello 你好" })
 */
export declare function fontToSpriteSheet(font: Font | Font[], options: FontToSpriteSheetOptions & {
    fontSize: number;
}): Promise<DisplaySpriteSheet>;
/** the original signature: same as fontToSpriteSheet(font, { fontSize, name, ...options }) */
export declare function fontToSpriteSheet(font: Font | Font[], fontSize: number, spriteSheetName?: string, options?: FontToSpriteSheetOptions): Promise<DisplaySpriteSheet>;
export declare function stringToSprites(string: string, spriteSheet: DisplaySpriteSheet, requireAll?: boolean): DisplaySprite[];
export declare function getReferencedSprites(sprite: DisplaySprite, spriteSheet: DisplaySpriteSheet): DisplaySprite[];
export declare function reduceSpriteSheet(spriteSheet: DisplaySpriteSheet, spriteNames: string | string[], requireAll?: boolean): DisplaySpriteSheet;
export declare function stringToSpriteLines(string: string, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLines;
export declare function getFontMaxHeight(font: Font, fontSize: number): number;
export declare function getMaxSpriteSheetSize(spriteSheet: DisplaySpriteSheet): DisplaySize;
export declare function assertValidSpriteLines(displayManager: DisplayManagerInterface, spriteLines: DisplaySpriteLines): void;
export declare function getExpandedSpriteLines(spriteLines: DisplaySpriteLines, spriteSheets: Record<string, DisplaySpriteSheet>): DisplaySprite[][];
export declare function getExpandedSpriteLinesSize(expandedSpritesLines: DisplaySprite[][], contextState: DisplayContextState): {
    localSize: {
        width: number;
        height: number;
    };
    size: DisplaySize;
    lineBreadths: number[];
};
export declare function getSpriteLinesMetrics(spriteLines: DisplaySpriteLines, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState): {
    localSize: {
        width: number;
        height: number;
    };
    size: DisplaySize;
    lineBreadths: number[];
    expandedSpritesLines: DisplaySprite[][];
    numberOfLines: number;
};
export type DisplaySpriteLinesMetrics = {
    localSize: DisplaySize;
    size: DisplaySize;
    lineBreadths: number[];
    expandedSpritesLines: DisplaySprite[][];
    numberOfLines: number;
};
export declare function stringToSpriteLinesMetrics(string: string, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLinesMetrics;
export declare function spriteLinesToSerializedLines(displayManager: DisplayManagerInterface, spriteLines: DisplaySpriteLines): DisplaySpriteSerializedLines;
export declare function verifySpriteSheet(spriteSheet: DisplaySpriteSheet): void;
