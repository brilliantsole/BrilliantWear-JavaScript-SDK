import type { Font } from "opentype.js";
export declare const defaultHarfBuzzUrl = "https://cdn.jsdelivr.net/npm/harfbuzzjs@1.6.4/dist/index.mjs";
/**
 * Where the browser loads HarfBuzz from: harfbuzzjs's dist/index.mjs, with harfbuzz.js and harfbuzz.wasm next to
 * it (eg to self-host it). Node uses the "harfbuzzjs" package instead
 */
export declare function setHarfBuzzUrl(url: string): void;
export declare function getHarfBuzzUrl(): string;
/** harfbuzzjs's module, loaded once (undefined if it can't be loaded) */
export declare function loadHarfBuzz(): Promise<any | undefined>;
/** the font file a Font was parsed from (parseFont does this) */
export declare function setFontData(font: Font, arrayBuffer: ArrayBuffer): void;
export declare function getFontData(font: Font): ArrayBuffer | undefined;
/** a glyph placed in a shaped run, in font units (y up), from the run's left edge */
export type DisplayShapedGlyph = {
    glyphIndex: number;
    x: number;
    y: number;
};
export type DisplayShapedRun = {
    glyphs: DisplayShapedGlyph[];
    /** font units */
    advance: number;
};
/** whether HarfBuzz can shape this font (it was parsed with parseFont, and HarfBuzz loads) */
export declare function canShapeFont(font: Font): Promise<boolean>;
/**
 * Shapes `text` like a browser would (contextual forms, ligatures, marks) and returns the glyphs of the characters
 * from `start` to `end` (UTF-16 indices), eg a letter's medial form from "ـبـ". Undefined without HarfBuzz
 */
export declare function shapeRange(font: Font, text: string, start: number, end: number): Promise<DisplayShapedRun | undefined>;
