import { DisplayBezierCurve, DisplaySize } from "./DisplayManager.ts";
import { DisplayContextCommand } from "./DisplayContextCommand.ts";
import { DisplayManagerInterface } from "./DisplayManagerInterface.ts";
import * as opentype from "opentype.js";
import type { Font } from "opentype.js";
import { Vector2 } from "../../utils/MathUtils.ts";
import { DisplayContextState } from "./DisplayContextState.ts";
/** offset in unscaled sprite pixels: `along` the sprites direction, `across` toward the next line */
export type DisplaySpriteOffset = {
    along?: number;
    across?: number;
};
/**
 * moves the cursor for the rest of the line (e.g. kerning, or a baseline shift with `across`).
 * A number is an `along` offset: negative pulls the next sprites closer
 */
export type DisplaySpriteShiftOp = {
    shift: number | DisplaySpriteOffset;
};
/**
 * draws the next sprite centered over the previous sprite without advancing (like a combining sprite),
 * optionally offset - e.g. to place a diacritic by hand
 */
export type DisplaySpriteAttachOp = {
    attach: true | DisplaySpriteOffset;
};
/** a positioning op inside a sprite line (sent as the reserved sprite index 255) */
export type DisplaySpriteOp = DisplaySpriteShiftOp | DisplaySpriteAttachOp;
/** a sprite name, or a positioning op */
export type DisplaySpriteLineEntry = string | DisplaySpriteOp;
export type DisplaySpriteSubLine = {
    spriteSheetName: string;
    /** sprite names, optionally mixed with positioning ops ({shift} / {attach}) */
    spriteNames: DisplaySpriteLineEntry[];
};
export type DisplaySpriteLine = DisplaySpriteSubLine[];
export type DisplaySpriteLines = DisplaySpriteLine[];
export type DisplaySpriteSerializedSubLine = {
    spriteSheetIndex: number;
    /** sprite indices, optionally mixed with positioning ops */
    spriteIndices: (number | DisplaySpriteOp)[];
};
export type DisplaySpriteSerializedLine = DisplaySpriteSerializedSubLine[];
export type DisplaySpriteSerializedLines = DisplaySpriteSerializedLine[];
export type DisplaySprite = {
    name: string;
    width: number;
    height: number;
    /**
     * drawn centered over the previous sprite in a sprite line, without advancing
     * (e.g. a diacritic) - so "é" can be "e" + a combining "´"
     */
    combining?: boolean;
    /** (combining sprites from fontToSpriteSheet) sits above its base, so it's raised over tall bases and other marks */
    markAbove?: boolean;
    /** (letters from fontToSpriteSheet) taller than the x-height (capitals, ascenders): marks above it are raised */
    tall?: boolean;
    /**
     * px of the sprite's left edge past where its advance starts, eg the entry stroke of a cursive letter, or a "j"'s
     * tail (from fontToSpriteSheet). Sprites going left or right advance by width - overhangLeft - overhangRight, so
     * the overhang overlaps the previous sprite like canvas text does. Up to 255
     */
    overhangLeft?: number;
    /** px of the sprite's right edge past where its advance ends (eg a cursive letter's exit stroke). Up to 255 */
    overhangRight?: number;
    commands: DisplayContextCommand[];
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
    /**
     * px a combining mark above is raised over a tall base (or over another mark above): the font's
     * cap height - x-height. Set when the sheet has combining marks above
     */
    markRaise?: number;
};
/** px to add between two sprites (usually negative, eg "A" then "V"): kerning[leftName][rightName] */
export type DisplaySpriteSheetKerning = Record<string, Record<string, number>>;
export type DisplaySpriteSheet = {
    name: string;
    metrics?: DisplaySpriteSheetMetrics;
    /** set by fontToSpriteSheet with `kerning: true`: drawing text with the sheet then applies it */
    kerning?: DisplaySpriteSheetKerning;
    palettes?: DisplaySpriteSheetPalette[];
    sprites: DisplaySprite[];
};
export declare const spriteHeaderLength: number;
/** top bit of a sprite's serialized width marks it as combining */
export declare const spriteCombiningFlag = 32768;
export declare const spriteWidthMask = 32767;
/** top bit of a sprite's serialized height: overhangLeft u8 and overhangRight u8 follow it */
export declare const spriteOverhangFlag = 32768;
export declare const spriteHeightMask = 32767;
/** the overhang a sprite has before and after it along the sprites direction (only left and right have any) */
export declare function getSpriteOverhangs(sprite: DisplaySprite, contextState: DisplayContextState): {
    before: number;
    after: number;
};
export declare const spriteOpIndex = 255;
export declare function isSpriteOp(entry: unknown): entry is DisplaySpriteOp;
export type DisplayResolvedSpriteOp = {
    attach: boolean;
    along: number;
    across: number;
};
/** normalizes an op into integer along/across offsets */
export declare function resolveSpriteOp(op: DisplaySpriteOp): DisplayResolvedSpriteOp;
/** the bytes for an op, including the leading 255 */
export declare function serializeSpriteOp(op: DisplaySpriteOp): number[];
/** parses an op after its leading 255 */
export declare function parseSpriteOp(dataView: DataView, offset: number): {
    op: DisplaySpriteOp;
    offset: number;
};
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
    /**
     * How accented characters (é, ệ, Ñ...) are included:
     * "decomposed" (default): as their base letter plus separate accent sprites (combining marks) that the display
     * draws over the letter, like Unicode's NFD form. Far fewer sprites (e.g. Vietnamese needs ~25 instead of ~135),
     * and each accent adds 1 byte when drawing. Falls back to "precomposed" for characters whose parts the font
     * doesn't have, and for marks that attach to a side of the letter (the horn in ơ/ư, the ogonek in ą).
     * "precomposed": one sprite per accented character, like Unicode's NFC form (the original behavior)
     */
    diacritics?: "decomposed" | "precomposed";
    /**
     * Store the font's kerning (eg "AV", "To" pulled closer) in the sheet, so drawing text with it nudges those pairs,
     * like canvas text does. Each nudge costs 2 bytes when drawing (typically 5-10% of character pairs in Latin
     * text). Default false. Ignored with monospace. Only pairs the font's `kern` table or simple GPOS kerning cover
     * (opentype.js doesn't read every font's kerning)
     */
    kerning?: boolean;
    /**
     * Letters that connect to their neighbors (Arabic, Persian, Urdu...) get a sprite for each joined form they need
     * (initial, medial, final), and drawn text picks the right one, so words are connected like canvas text.
     * Default true. false: just the separate (isolated) letters - a smaller sheet, with unconnected text.
     * In the text, a zero-width non-joiner (U+200C) keeps two letters apart, a zero-width joiner (U+200D) connects them
     */
    joining?: boolean;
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
/** what parseFont takes: the font file's bytes, a File or Blob, a fetch Response, or a URL to fetch it from */
export type FontSource = ArrayBuffer | ArrayBufferView | Blob | Response | string | URL;
/**
 * Reads a font (TTF, OTF, WOFF or WOFF2) for fontToSpriteSheet.
 * @example await parseFont("fonts/Roboto.ttf") // a URL (fetched)
 * @example await parseFont(fileInput.files[0]) // a File or Blob
 * @example await parseFont(arrayBuffer) // the file's bytes (eg fs.readFileSync(path) in Node)
 */
export declare function parseFont(source: FontSource): Promise<opentype.Font>;
export declare function getFontUnicodeRange(font: Font): import("../../utils/RangeHelper.ts").Range | undefined;
export declare const englishRegex: RegExp;
export type DisplayJoiningForm = "isol" | "init" | "medi" | "fina";
/** a letter with joined forms (joins its neighbors) */
export declare function isJoiningCharacter(character: string): boolean;
/** the sprite name of a letter's joined form, eg "ب.init" (the isolated form is just the letter) */
export declare function getJoinedFormName(name: string, form: DisplayJoiningForm): string;
/** lam + alef is drawn as one mandatory ligature (لا) */
export declare const lamCharacter = "\u0644";
export declare const alefCharacters: string[];
/**
 * the form of each letter (by its index in the string) from its neighbors, like a text shaper.
 * Letters without joined forms (not Arabic script) are left out
 */
export declare function getJoiningForms(string: string): Map<number, DisplayJoiningForm>;
/** a Unicode combining mark (accents etc, U+0300-036F and others) */
export declare function isCombiningMark(character: string): boolean;
/** dotless forms, used under marks above (so "í" isn't drawn with a dot under the accent) */
export declare const dotlessCharacters: Record<string, string>;
export type DecomposedCharacter = {
    /** the base letter (with any side-attached marks still composed, eg "ơ") */
    base: string;
    /** combining marks drawn over/under the base, in order */
    marks: string[];
};
/**
 * splits an accented character into a base letter + combining marks (Unicode NFD), keeping side-attached marks
 * (horn, ogonek) in the base. Undefined if it doesn't decompose, or if `fonts` are given and lack a part
 */
export declare function decomposeCharacter(character: string, fonts?: Font[]): DecomposedCharacter | undefined;
/** where a combining mark goes relative to the default (centered over/under its base, at its font height) */
export type DisplayMarkPlacement = {
    /** raised this many steps (metrics.markRaise each): over tall bases, and stacked over other marks above */
    level: number;
    /** beside the previous mark above instead of over it (Vietnamese tone marks next to a circumflex) */
    side?: "left" | "right";
};
/** the marks above drawn so far over the current base */
export type DisplayMarkCluster = {
    isTall: boolean;
    marksAbove: string[];
};
/** where the next mark goes in a cluster (and adds it to the cluster) */
export declare function placeMark(cluster: DisplayMarkCluster, mark: string, isAbove: boolean): DisplayMarkPlacement;
/** the sprite name of a mark's variant, eg "\u0301.raised.right" */
export declare function getMarkVariantName(mark: string, { level, side }: DisplayMarkPlacement): string;
/** how far (px) a mark beside a circumflex is moved from center: its ink starts about where the circumflex ends */
export declare function getMarkSideOffset(circumflexWidth: number, markWidth: number): number;
/** how far (px) a mark beside a circumflex is lifted (like fonts' precomposed ấ ầ ẩ) */
export declare function getMarkSideLift(markRaise: number): number;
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
export declare function textToSprites(string: string, spriteSheet: DisplaySpriteSheet, requireAll?: boolean): DisplaySprite[];
export declare function getReferencedSprites(sprite: DisplaySprite, spriteSheet: DisplaySpriteSheet): DisplaySprite[];
export declare function reduceSpriteSheet(spriteSheet: DisplaySpriteSheet, spriteNames: string | string[], requireAll?: boolean): DisplaySpriteSheet;
export declare function textToSpriteLines(string: string, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], 
/** called for each character no sprite (or base + marks, or joined form) draws */
onMissingCharacter?: (character: string) => void): DisplaySpriteLines;
/** the part of the string a sprite line entry came from: string.slice(start, end), like a selection */
export type DisplaySpriteRange = {
    start: number;
    end: number;
};
/** ranges[line][subLine][entry]: the same shape as the sprite lines, each entry's range in the string */
export type DisplaySpriteLinesRanges = DisplaySpriteRange[][][];
/**
 * textToSpriteLines, and where each sprite line entry came from in the string (by index, like string.slice), eg to
 * highlight part of the text. An accent drawn as its own sprite, a joined form or a kerning op gets the range of the
 * character it belongs to (so a range covers whole characters: "é" as e + ´ is one character)
 */
export declare function textToSpriteLinesWithRanges(string: string, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], 
/** called for each character no sprite (or base + marks, or joined form) draws */
onMissingCharacter?: (character: string) => void): {
    spriteLines: DisplaySpriteLines;
    ranges: DisplaySpriteLinesRanges;
};
/**
 * The characters in `text` these sprite sheets can't draw (each once, in order), eg to make a small sheet with
 * just those, next to a sheet with a whole alphabet. Accented letters count as covered when their letter and accents
 * are (diacritics "decomposed"), and invisible characters (zero-width joiners...) are never missing
 * @example
 * const missing = getMissingSpriteCharacters("Hello 你好", { english: englishSheet }); // "你好"
 */
export declare function getMissingSpriteCharacters(text: string, spriteSheets: Record<string, DisplaySpriteSheet> | DisplaySpriteSheet[]): string;
export declare function getFontMaxHeight(font: Font, fontSize: number): number;
export declare function getMaxSpriteSheetSize(spriteSheet: DisplaySpriteSheet): DisplaySize;
export declare function assertValidSpriteLines(displayManager: DisplayManagerInterface, spriteLines: DisplaySpriteLines): void;
/** a sprite, or a positioning op */
export type DisplayExpandedSpriteLineEntry = DisplaySprite | DisplaySpriteOp;
export type DisplaySpritePlacement = {
    sprite: DisplaySprite;
    /** position of the sprite's start edge along the line, from the line's start (unscaled sprite pixels) */
    along: number;
    /** offset toward the next line (from shift/attach ops) */
    across: number;
    /** drawn over the previous sprite (combining sprite or attach op) */
    isOverlay: boolean;
    /**
     * overlaps the previous sprite (their overhangs): drawn with bitmap 0 values transparent, like an overlay, so it
     * doesn't erase the previous sprite's overhang
     */
    overlapsPrevious?: boolean;
};
/**
 * lays out one sprite line the same way the firmware does:
 * - sprites advance by their breadth + spritesSpacing, less their overhang: a sprite after another overlaps it by
 *   the previous sprite's overhang after it plus its own overhang before it (see DisplaySprite.overhangLeft), so
 *   glyphs advance like canvas text. The first sprite of a line starts at the line's start
 * - shift ops move the cursor (along) or the rest of the line (across)
 * - combining sprites, and the sprite after an attach op, are centered over the previous
 *   non-overlay sprite without advancing (so several can stack on one base)
 */
export declare function layoutExpandedSpriteLine(entries: DisplayExpandedSpriteLineEntry[], contextState: DisplayContextState): {
    placements: DisplaySpritePlacement[];
    breadth: number;
};
export declare function getExpandedSpriteLines(spriteLines: DisplaySpriteLines, spriteSheets: Record<string, DisplaySpriteSheet>): DisplayExpandedSpriteLineEntry[][];
/** a rectangle a range of the text covers on one line, in the text block's own coordinates */
export type DisplaySpriteRangeRect = {
    /** which line (of the sprite lines, so wrapped lines count) */
    line: number;
    /** its top-left corner, from the text block's center (unscaled sprite pixels, like a sprite's commands) */
    x: number;
    y: number;
    width: number;
    height: number;
};
/**
 * The rectangles a range of the string covers, one per line it's on: from its first character's start to its last
 * character's end along the line, and the line's height across it. In the text block's own coordinates: from its
 * center, unscaled (as drawn inside a sprite the size of the block), laid out like drawSprites (alignment, direction,
 * spacing, kerning). Ranges are by string index, from textToSpriteLinesWithRanges
 * @example
 * const { spriteLines, ranges } = textToSpriteLinesWithRanges(text, sheets, state);
 * const { rects, localSize } = getSpriteLinesRangeRects(spriteLines, ranges, sheets, state, { start: 4, end: 9 });
 */
export declare function getSpriteLinesRangeRects(spriteLines: DisplaySpriteLines, ranges: DisplaySpriteLinesRanges, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, range: DisplaySpriteRange): {
    rects: DisplaySpriteRangeRect[];
    localSize: {
        width: number;
        height: number;
    };
};
/** a run of a line's sprites drawn the same way (eg the highlighted part), and the rectangle it covers */
export type DisplaySpriteLineRun<Key> = {
    key: Key;
    /** the run as a one-line sprite lines (kerning before its first sprite left out: its position has it) */
    spriteLine: DisplaySpriteLine;
    rect: DisplaySpriteRangeRect;
    /** the line it's on */
    line: number;
    /** where its first sprite starts along the line, from the line's start (before line alignment) */
    along: number;
    /** the line's across offset (from shift ops) at its first sprite */
    across: number;
};
/**
 * Splits each line into runs of consecutive sprites with the same key (getKey gets each entry's range), in the text
 * block's own coordinates, eg to draw the highlighted part of a line differently. Ops go with the sprite they move
 */
export declare function getSpriteLinesRuns<Key>(spriteLines: DisplaySpriteLines, ranges: DisplaySpriteLinesRanges, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, getKey: (range: DisplaySpriteRange | undefined) => Key): {
    runs: DisplaySpriteLineRun<Key>[];
    localSize: {
        width: number;
        height: number;
    };
    areSpritesDirectionsOrthogonal: boolean;
    lineBreadths: number[];
};
/**
 * The runs (getSpriteLinesRuns) with the same key as one sprite lines each, so each key is one drawSprites: each run
 * is moved to where it was with a shift op (along to its start, and across to the line's across offset there).
 * Drawn at the text block's top-left corner (horizontal/vertical alignment "start"), with the same layout state, each
 * sprite lands where drawing the whole text puts it. With `padLines`, every line is there and as long as the text's
 * (a shift op at its end), so the block is the same size and lines align the same (needed unless the sprites go right,
 * lines go down and line alignment is "start"); without it, the empty lines before and after are left out and
 * `firstLine` says which line the sprite lines start at
 */
export declare function mergeSpriteLineRunsByKey<Key>(runs: DisplaySpriteLineRun<Key>[], lineBreadths: number[], spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, padLines: boolean): Map<Key, {
    spriteLines: DisplaySpriteLines;
    firstLine: number;
}>;
export declare function getExpandedSpriteLinesSize(expandedSpritesLines: DisplayExpandedSpriteLineEntry[][], contextState: DisplayContextState): {
    localSize: {
        width: number;
        height: number;
    };
    size: DisplaySize;
    lineBreadths: number[];
};
/**
 * The line height drawSprites uses when spritesLineHeight is 0 (the default): the tallest font line height of the
 * sheets drawn from (their metrics), or for other sheets the deepest sprite drawn (its height when lines go up or
 * down, its width when they go left or right)
 */
export declare function getSpriteLinesLineHeight(spriteLines: DisplaySpriteLines, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState): number;
export declare function getSpriteLinesMetrics(spriteLines: DisplaySpriteLines, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState): {
    localSize: {
        width: number;
        height: number;
    };
    size: DisplaySize;
    lineBreadths: number[];
    expandedSpritesLines: DisplayExpandedSpriteLineEntry[][];
    numberOfLines: number;
};
export type DisplaySpriteLinesMetrics = {
    localSize: DisplaySize;
    size: DisplaySize;
    lineBreadths: number[];
    expandedSpritesLines: DisplayExpandedSpriteLineEntry[][];
    numberOfLines: number;
};
export declare function textToSpriteLinesMetrics(string: string, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLinesMetrics;
export declare function spriteLinesToSerializedLines(displayManager: DisplayManagerInterface, spriteLines: DisplaySpriteLines): DisplaySpriteSerializedLines;
export declare function verifySpriteSheet(spriteSheet: DisplaySpriteSheet): void;
/** @deprecated renamed textToSprites */
export declare const stringToSprites: typeof textToSprites;
/** @deprecated renamed textToSpriteLines */
export declare const stringToSpriteLines: typeof textToSpriteLines;
/** @deprecated renamed textToSpriteLinesWithRanges */
export declare const stringToSpriteLinesWithRanges: typeof textToSpriteLinesWithRanges;
/** @deprecated renamed textToSpriteLinesMetrics */
export declare const stringToSpriteLinesMetrics: typeof textToSpriteLinesMetrics;
