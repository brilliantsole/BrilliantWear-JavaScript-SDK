// Fonts to sprite sheets: loading fonts (opentype.js, WOFF2), their metrics and kerning, and fontToSpriteSheet - with
// the single-line (SVG) fonts, shaping (HarfBuzz) and overlap removal next to it in font/

import { DisplayBezierCurve, DisplayBitmap } from "../DisplayManager.ts";
import { DisplayContextCommand } from "../DisplayContextCommand.ts";
import type * as OpenType from "opentype.js";
import type { Glyph, Font } from "opentype.js";
import { createCanvas } from "../CanvasUtils.ts";
import {
  setFontData,
  shapeRange,
  canShapeFont,
  type DisplayShapedRun,
} from "./DisplayShaping.ts";
import RangeHelper from "../../../utils/RangeHelper.ts";
import { Vector2 } from "../../../utils/MathUtils.ts";
import { contourArea, simplifyCurves } from "../PathUtils.ts";
import { classifySubpath, doCurvesCrossThemselves } from "../SvgUtils.ts";
import { removePathOverlaps } from "./DisplayOverlaps.ts";
import {
  getDefaultSingleLineWidth,
  getSingleLineGlyphCommands,
  getSingleLineMaxRadius,
  isSingleLineFont,
  isSvgFontData,
  parseSvgFont,
} from "./SingleLineFontUtils.ts";
import {
  removeRedundantCharacters,
  removeSubstrings,
} from "../../../utils/stringUtils.ts";
import { createLogger } from "../../../utils/Logger.ts";
import {
  type DisplaySprite,
  type DisplaySpriteSheet,
  type DisplaySpriteSheetKerning,
  getCurvesPoints,
} from "../DisplaySpriteSheet.ts";
import {
  type DisplayJoiningForm,
  type DisplayMarkCluster,
  type DisplayMarkPlacement,
  alefCharacters,
  decomposeCharacter,
  dotlessCharacters,
  fontsHaveCharacter,
  getFontsGlyph,
  getJoinedFormName,
  getJoiningType,
  getMarkSideLift,
  getMarkSideOffset,
  getMarkVariantName,
  isCombiningMark,
  isJoiningCharacter,
  lamCharacter,
  placeMark,
} from "./DisplayCharacters.ts";

const logger = createLogger("DisplayFont", { log: false });
// The font libraries load the first time a font is used (most apps never use one), each in its own file in the
// ES module build
let opentypeModule: typeof OpenType | undefined;
async function loadOpentype() {
  // (a default export when bundled, the module itself otherwise)
  const loadedModule: any = await import("opentype.js");
  opentypeModule ??= (loadedModule.parse ? loadedModule : loadedModule.default) as typeof OpenType;
  return opentypeModule;
}
async function decompressWoff2(arrayBuffer: ArrayBuffer) {
  const { default: decompress } = await import("woff2-encoder/decompress");
  return decompress(arrayBuffer);
}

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
  /** like ctx.fillText / ctx.strokeText (default "fill"). Single-line fonts (SVG fonts) are always lines */
  style?: "fill" | "stroke";
  /**
   * outline width for style "stroke", like ctx.lineWidth (default 1). For single-line fonts (SVG fonts), the lines'
   * width (default fontSize / 16, at least 1: about a regular weight) - their widest with taper or nibAngle. Lines
   * thinner than 3px (without taper or nibAngle) get flat ends and no round joints, which look the same at that width
   * and draw about twice as fast
   */
  lineWidth?: number;
  /**
   * single-line fonts (SVG fonts): 0 to 1, how much thinner each stroke gets toward its ends, like a brush pen
   * (1: to a point). Default 0. Adds about 1 byte per point to the sheet (not to drawing text with it).
   * render "vector" only
   */
  taper?: number;
  /**
   * single-line fonts (SVG fonts): a broad-nib (calligraphy) pen held at this angle, in degrees counterclockwise
   * from horizontal (eg 30): strokes across the nib are lineWidth wide, strokes along it a quarter of that.
   * Default: none (a round pen). Adds about 1 byte per point to the sheet (not to drawing text with it).
   * render "vector" only
   */
  nibAngle?: number;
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
};
export const defaultFontToSpriteSheetOptions: FontToSpriteSheetOptions = {
  spacing: "font",
  diacritics: "decomposed",
  verticalMetrics: "font",
  characterSet: "ascii",
  includeUnmapped: false,
  render: "vector",
  style: "fill",
  lineWidth: 1,
};

type ResolvedFontToSpriteSheetOptions = {
  spacing: "centered" | "font";
  joining: boolean;
  kerning: boolean;
  diacritics: "decomposed" | "precomposed";
  monospace: boolean;
  verticalMetrics: "glyphs" | "font";
  characters?: string;
  characterSet: "ascii" | "all";
  script?: string;
  includeUnmapped: boolean;
  render: "vector" | "bitmap";
  style: "fill" | "stroke";
  lineWidth: number;
  /** (single-line fonts default to a width by font size) */
  isLineWidthSet: boolean;
  taper: number;
  nibAngle?: number;
  ascent?: number;
  descent?: number;
};
/** the options with their defaults */
function resolveFontToSpriteSheetOptions(
  options: FontToSpriteSheetOptions = {},
): ResolvedFontToSpriteSheetOptions {
  const o = options;
  const d = defaultFontToSpriteSheetOptions;
  return {
    spacing: o.spacing ?? d.spacing!,
    kerning: o.kerning ?? false,
    joining: o.joining ?? true,
    diacritics: o.diacritics ?? d.diacritics!,
    monospace: o.monospace ?? false,
    verticalMetrics: o.verticalMetrics ?? d.verticalMetrics!,
    characters: o.characters,
    characterSet: o.characterSet ?? d.characterSet!,
    script: o.script,
    includeUnmapped: o.includeUnmapped ?? d.includeUnmapped!,
    render: o.render ?? d.render!,
    style: o.style ?? d.style!,
    lineWidth: o.lineWidth ?? d.lineWidth!,
    isLineWidthSet: o.lineWidth != undefined,
    taper: o.taper ?? 0,
    nibAngle: o.nibAngle,
    ascent: o.ascent,
    descent: o.descent,
  };
}

function isWoff2(arrayBuffer: ArrayBuffer) {
  if (arrayBuffer.byteLength < 4) return false;

  const header = new Uint8Array(arrayBuffer, 0, 4);
  return (
    header[0] === 0x77 && // 'w'
    header[1] === 0x4f && // 'O'
    header[2] === 0x46 && // 'F'
    header[3] === 0x32 // '2'
  );
}
/** what parseFont takes: the font file's bytes, a File or Blob, a fetch Response, or a URL to fetch it from */
export type FontSource = ArrayBuffer | ArrayBufferView | Blob | Response | string | URL;

/** the first 4 bytes of each font format parseFont reads (TrueType, OpenType, a collection, WOFF, WOFF2) */
const fontSignatures = ["\x00\x01\x00\x00", "true", "OTTO", "ttcf", "wOFF", "wOF2"];
function getFontSignature(arrayBuffer: ArrayBuffer) {
  return String.fromCharCode(...new Uint8Array(arrayBuffer, 0, Math.min(4, arrayBuffer.byteLength)));
}

/** the font file's bytes, from any FontSource */
async function fontSourceToArrayBuffer(source: FontSource): Promise<ArrayBuffer> {
  if (source instanceof ArrayBuffer) {
    return source;
  }
  if (ArrayBuffer.isView(source)) {
    // (eg a Uint8Array or a Node Buffer: just its bytes, as a view can be part of a bigger buffer)
    return new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice().buffer;
  }
  if (typeof Blob != "undefined" && source instanceof Blob) {
    return source.arrayBuffer(); // eg a File from <input type="file"> or a drop
  }
  if (typeof Response != "undefined" && source instanceof Response) {
    return source.arrayBuffer();
  }
  if (typeof source == "string" || source instanceof URL) {
    const url = source.toString();
    const response = await fetch(url); // (a relative URL is relative to the page, as with fetch)
    if (!response.ok) {
      throw new Error(`couldn't load the font at ${url}: ${response.status} ${response.statusText}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    if (!fontSignatures.includes(getFontSignature(arrayBuffer)) && !isSvgFontData(arrayBuffer)) {
      const contentType = response.headers.get("content-type") ?? "";
      throw new Error(
        `${url} isn't a font file${contentType ? ` (it's ${contentType})` : ""}` +
          (contentType.includes("css") ? ": that's a stylesheet, use the font file's URL from inside it" : ""),
      );
    }
    return arrayBuffer;
  }
  throw new Error("parseFont takes a URL, a File or Blob, a Response, or the font file's bytes (ArrayBuffer)");
}

/**
 * Reads a font (TTF, OTF, WOFF or WOFF2) for fontToSpriteSheet. Also single-line (stroke) fonts as SVG fonts, like the
 * Hershey and EMS fonts or Relief SingleLine: their glyphs become lines instead of filled shapes (see lineWidth,
 * taper and nibAngle in fontToSpriteSheet)
 * @example await parseFont("fonts/Roboto.ttf") // a URL (fetched)
 * @example await parseFont("fonts/HersheyScript1.svg") // a single-line SVG font
 * @example await parseFont(fileInput.files[0]) // a File or Blob
 * @example await parseFont(arrayBuffer) // the file's bytes (eg fs.readFileSync(path) in Node)
 */
export async function parseFont(source: FontSource) {
  let arrayBuffer = await fontSourceToArrayBuffer(source);
  if (isSvgFontData(arrayBuffer)) {
    const [opentype, { SVGPathData }] = await Promise.all([loadOpentype(), import("svg-pathdata")]);
    return parseSvgFont(new TextDecoder().decode(arrayBuffer), opentype, SVGPathData);
  }
  if (isWoff2(arrayBuffer)) {
    const result = await decompressWoff2(arrayBuffer);
    // @ts-expect-error
    arrayBuffer = result.buffer;
  }
  const opentype = await loadOpentype();
  const font = opentype.parse(arrayBuffer);
  // HarfBuzz (for joined letters) reads the font file itself
  setFontData(font, arrayBuffer);
  //logger.log("font", font);
  return font;
}

export function getFontUnicodeRange(font: Font) {
  const rangeHelper = new RangeHelper();

  for (let i = 0; i < font.glyphs.length; i++) {
    const glyph = font.glyphs.get(i);
    if (!glyph.unicodes || glyph.unicodes.length === 0) continue;

    glyph.unicodes
      .filter((unicode) => {
        const char = String.fromCodePoint(unicode);
        // Keep only letters (any language)
        return /\p{Letter}/u.test(char);
      })
      .forEach((unicode) => rangeHelper.update(unicode));
  }

  //logger.log("range", rangeHelper.range);
  return rangeHelper.span > 0 ? rangeHelper.range : undefined;
}

export const englishRegex = /^[A-Za-z0-9 !"#$%&'()*+,\-./:;?@[\]^_`{|}~\\]+$/;

// JOINING (Arabic script): letters take an isolated, initial, medial or final form depending on their neighbors

const warnedShapingFonts = new WeakSet<Font>();
/**
 * font.stringToGlyphs, or undefined if opentype.js can't apply the font's substitutions (eg "lookupType: 5 -
 * substFormat: 3 is not yet supported" in opentype.js 1.3): its letters are then drawn separately
 */
function shapeString(font: Font, string: string) {
  try {
    return font.stringToGlyphs(string);
  } catch (error) {
    if (!warnedShapingFonts.has(font)) {
      warnedShapingFonts.add(font);
      logger.warn(
        `can't get joined letter forms from "${font.getEnglishName("fullName")}" (${(error as Error).message}): its letters will be drawn separately`,
      );
    }
    return undefined;
  }
}
/** a letter's (or lam-alef's) joined form, and the glyph drawing it */
type JoinedFormGlyph = { name: string; glyph: Glyph };

/** the letters (and lam-alef pairs) to make joined forms for, from the characters a font covers */
function getJoiningNames(letters: string[]) {
  const names = letters.filter(isJoiningCharacter);
  if (letters.includes(lamCharacter)) {
    alefCharacters
      .filter((alef) => letters.includes(alef))
      .forEach((alef) => names.push(lamCharacter + alef));
  }
  return names;
}

/** one glyph drawing several (eg a letter's body + its dots, placed by the font), in font units */
function combineShapedGlyphs(font: Font, name: string, run: DisplayShapedRun) {
  if (run.glyphs.length == 1 && run.glyphs[0].x == 0 && run.glyphs[0].y == 0) {
    const glyph = font.glyphs.get(run.glyphs[0].glyphIndex);
    if (glyph.advanceWidth == run.advance) {
      return glyph;
    }
  }
  // (loaded by getJoinedFormGlyphs)
  const opentype = opentypeModule!;
  const path = new opentype.Path();
  for (const { glyphIndex, x, y } of run.glyphs) {
    for (const command of font.glyphs.get(glyphIndex).path.commands) {
      const moved: any = { ...command };
      for (const key of ["x", "x1", "x2"]) if (key in moved) moved[key] += x;
      for (const key of ["y", "y1", "y2"]) if (key in moved) moved[key] += y;
      path.commands.push(moved);
    }
  }
  return new opentype.Glyph({ name, advanceWidth: run.advance, path });
}

const tatweel = "\u0640";
/** the strings that put a letter in each form (next to a tatweel, which joins on both sides) */
function getJoinedFormContexts(name: string): [DisplayJoiningForm, string, number][] {
  const contexts: [DisplayJoiningForm, string, number][] = [
    ["isol", name, 0],
    ["fina", tatweel + name, tatweel.length],
  ];
  if (getJoiningType(Array.from(name).at(-1)!) == "D") {
    contexts.push(["init", name + tatweel, 0], ["medi", tatweel + name + tatweel, tatweel.length]);
  }
  return contexts;
}

/**
 * the glyphs for each joined form of these letters (and lam-alef pairs), named eg "ب.init" (the isolated
 * lam-alef is "لا"). Forms drawn the same as the isolated letter are left out. Shaped with HarfBuzz when it's
 * available (any font), else opentype.js (fonts with simple substitutions)
 */
async function getJoinedFormGlyphs(font: Font, names: string[]) {
  await loadOpentype();
  const result: JoinedFormGlyph[] = [];
  if (names.length == 0) {
    return result;
  }
  if (await canShapeFont(font)) {
    for (const name of names) {
      const runs = new Map<DisplayJoiningForm, DisplayShapedRun>();
      for (const [form, text, start] of getJoinedFormContexts(name)) {
        const run = await shapeRange(font, text, start, start + name.length);
        if (run) {
          runs.set(form, run);
        }
      }
      const isolated = runs.get("isol");
      if (!isolated) {
        continue;
      }
      const key = (run: DisplayShapedRun) => JSON.stringify(run);
      for (const [form, run] of runs) {
        const isLigature = name.length > 1;
        // single letters' isolated form is their own glyph (already in the sheet); a lam-alef needs one
        if (form == "isol" ? !isLigature : key(run) == key(isolated)) {
          continue;
        }
        const formName = getJoinedFormName(name, form);
        result.push({ name: formName, glyph: combineShapedGlyphs(font, formName, run) });
      }
    }
    return result;
  }

  // opentype.js: only fonts whose forms are simple substitutions
  const tatweelGlyph = font.charToGlyph(tatweel);
  const shapeOne = (string: string) => {
    // opentype.js returns right-to-left text in display order: pick the glyph that isn't a tatweel
    const glyphs = shapeString(font, string)?.filter(
      (glyph) => glyph.index != 0 && glyph.index != tatweelGlyph?.index,
    );
    return glyphs?.length == 1 ? glyphs[0] : undefined;
  };
  for (const name of names) {
    const isolated = shapeOne(name);
    if (!isolated) {
      continue;
    }
    for (const [form, text] of getJoinedFormContexts(name)) {
      const glyph = shapeOne(text);
      const isLigature = name.length > 1;
      if (glyph && (form == "isol" ? isLigature : glyph.index != isolated.index)) {
        result.push({ name: getJoinedFormName(name, form), glyph });
      }
    }
  }
  return result;
}

type FontGlyphCharacters = {
  glyph: Glyph;
  /** the characters this glyph draws (a glyph can be shared by several), empty for unmapped glyphs */
  characters: string[];
};
/** the font's x-height and cap height (font units), from the OS/2 table or the "x" and "H" glyphs */
function getFontCaseHeights(font: Font) {
  const os2 = (font.tables as any).os2;
  const glyphTop = (character: string) => {
    const glyph = font.charToGlyph(character);
    return glyph && glyph.index != 0 ? glyph.getBoundingBox().y2 : undefined;
  };
  const xHeight: number =
    (os2?.sxHeight || undefined) ?? glyphTop("x") ?? font.unitsPerEm * 0.5;
  const capHeight: number =
    (os2?.sCapHeight || undefined) ?? glyphTop("H") ?? font.unitsPerEm * 0.7;
  return { xHeight, capHeight };
}
/** a mark glyph sits above its base (vs below it) */
function isMarkGlyphAbove(font: Font, glyph: Glyph) {
  const { y1, y2 } = glyph.getBoundingBox();
  return (y1 + y2) / 2 > getFontCaseHeights(font).xHeight / 2;
}
/** a letter taller than the x-height (capitals, ascenders): marks above it are raised */
function isGlyphTall(font: Font, glyph: Glyph) {
  return glyph.getBoundingBox().y2 > getFontCaseHeights(font).xHeight * 1.15;
}
/**
 * for diacritics "decomposed": the characters to build sprites for (accented characters replaced with their
 * base + marks, plus dotless i/j when needed), and the mark variants (raised / beside) they need
 */
function getDecomposedCharacters(fonts: Font[], characters: string) {
  const result = new Set<string>();
  const markVariants = new Map<string, { mark: string } & DisplayMarkPlacement>();
  for (const character of Array.from(characters)) {
    const decomposed = decomposeCharacter(character, fonts);
    if (!decomposed) {
      result.add(character);
      continue;
    }
    const { base, marks } = decomposed;
    const isMarkAbove = (mark: string) => {
      const { font, glyph } = getFontsGlyph(fonts, mark)!;
      return isMarkGlyphAbove(font, glyph);
    };
    const dotless = dotlessCharacters[base];
    const isDotless =
      dotless != undefined && marks.some(isMarkAbove) && fontsHaveCharacter(fonts, dotless);
    result.add(isDotless ? dotless : base);

    const baseGlyph = getFontsGlyph(fonts, base)!;
    const cluster: DisplayMarkCluster = {
      isTall: !isDotless && isGlyphTall(baseGlyph.font, baseGlyph.glyph),
      marksAbove: [],
    };
    marks.forEach((mark) => {
      result.add(mark);
      const placement = placeMark(cluster, mark, isMarkAbove(mark));
      if (placement.level > 0 || placement.side) {
        markVariants.set(getMarkVariantName(mark, placement), { mark, ...placement });
      }
      if (placement.side) {
        result.add("\u0302"); // its width places the mark
      }
    });
  }
  addTypedMarkVariants(fonts, [...result], markVariants);
  return { characters: [...result].join(""), markVariants };
}
/**
 * marks typed on their own (eg Arabic vowel marks, which aren't part of precomposed characters): which letters
 * they'll go over isn't known, so marks above get raised variants when there are tall letters to go over, and
 * when several marks above could stack (eg shadda + fatha)
 */
function addTypedMarkVariants(
  fonts: Font[],
  characters: string[],
  markVariants: Map<string, { mark: string } & DisplayMarkPlacement>,
) {
  const marksAbove = characters.filter((character) => {
    if (!isCombiningMark(character)) return false;
    const found = getFontsGlyph(fonts, character);
    return found != undefined && isMarkGlyphAbove(found.font, found.glyph);
  });
  if (marksAbove.length == 0) {
    return;
  }
  const hasTallLetters = characters.some((character) => {
    if (isCombiningMark(character) || !/\p{L}/u.test(character)) return false;
    const found = getFontsGlyph(fonts, character);
    return found != undefined && isGlyphTall(found.font, found.glyph);
  });
  const canStack = marksAbove.length > 1;
  const maxLevel = (hasTallLetters ? 1 : 0) + (canStack ? 1 : 0);
  for (const mark of marksAbove) {
    for (let level = 1; level <= maxLevel; level++) {
      const placement = { level };
      markVariants.set(getMarkVariantName(mark, placement), { mark, ...placement });
    }
  }
}

/**
 * The glyphs of a font that pass the options' filters, each with the characters it draws.
 * With requestedCharacters, only those characters are looked up (via the font's character map), and
 * foundCharacters lists the ones this font has, so the rest can be looked up in a fallback font.
 */
function getFontGlyphCharacters(
  font: Font,
  options: ResolvedFontToSpriteSheetOptions,
  requestedCharacters?: string,
) {
  const isAscii = options.characterSet == "ascii";
  const requireUnicode = isAscii || !options.includeUnmapped;
  const scriptRegex = options.script
    ? new RegExp(`\\p{Script=${options.script}}`, "u")
    : undefined;
  const isAllowed = (character: string) =>
    (!scriptRegex || scriptRegex.test(character)) &&
    (!isAscii || englishRegex.test(character));

  const glyphCharacters = new Map<Glyph, string[]>();
  const foundCharacters: string[] = [];
  if (requestedCharacters != undefined) {
    // code points, so characters above U+FFFF (emoji, rarer CJK) stay whole
    for (const character of Array.from(requestedCharacters)) {
      const glyph = font.charToGlyph(character);
      if (!glyph || glyph.index == 0) {
        continue; // .notdef: not in this font
      }
      foundCharacters.push(character);
      if (!isAllowed(character)) {
        continue;
      }
      const characters = glyphCharacters.get(glyph) ?? [];
      characters.push(character);
      glyphCharacters.set(glyph, characters);
    }
  } else {
    for (let index = 0; index < font.glyphs.length; index++) {
      const glyph = font.glyphs.get(index);
      const unicodes = glyph.unicodes?.length
        ? glyph.unicodes
        : glyph.unicode != undefined
          ? [glyph.unicode]
          : [];
      if (unicodes.length == 0) {
        if (!requireUnicode) {
          glyphCharacters.set(glyph, []);
        }
        continue;
      }
      const characters = Array.from(
        new Set(unicodes.map((unicode) => String.fromCodePoint(unicode))),
      ).filter(isAllowed);
      if (characters.length > 0) {
        glyphCharacters.set(glyph, characters);
      }
    }
  }
  return {
    glyphCharacters: [...glyphCharacters].map(
      ([glyph, characters]): FontGlyphCharacters => ({ glyph, characters }),
    ),
    foundCharacters,
  };
}


export type FontMetrics = {
  /** px above the baseline */
  ascent: number;
  /** px below the baseline (positive) */
  descent: number;
  /** the sprites' height: ascent + descent (+ the line width when stroked) */
  maxSpriteHeight: number;
};
/** the size in options: fontSize */
function getFontSizeFromOptions(options: FontToSpriteSheetOptions) {
  logger.assertWithError(
    typeof options.fontSize == "number",
    `options.fontSize must be a number (got ${options.fontSize})`,
  );
  return options.fontSize!;
}

/**
 * A font's (or fonts') vertical metrics at a size, with fontToSpriteSheet's options: what its sprite sheet's will be
 * @example const { ascent, descent } = getFontMetrics(font, { fontSize: 24 });
 */
export function getFontMetrics(
  font: Font | Font[],
  _options: FontToSpriteSheetOptions & { fontSize: number },
): FontMetrics {
  const fontSize = getFontSizeFromOptions(_options);
  const options = resolveFontToSpriteSheetOptions(_options);

  const fonts = Array.isArray(font) ? font : [font];

  let minSpriteY = Infinity;
  let maxSpriteY = -Infinity;

  let string = options.characters;
  if (string) {
    string = removeRedundantCharacters(string);
    logger.log("filtered string", string);
    if (options.diacritics == "decomposed") {
      string = getDecomposedCharacters(fonts, string).characters;
    }
  }
  const strokeWidth = getSheetStrokeWidth(fonts, options, fontSize, string);

  if (options.verticalMetrics == "font") {
    // the fonts' own line metrics (like canvas fontBoundingBoxAscent/Descent): the same for any characters, and
    // exactly the font's line height (getFontMaxHeight), so lines of sprites stack without their boxes overlapping
    // (on some displays an overlapping box erases what's under it). A glyph taller than the font's ascent (rare,
    // eg some stacked accents) would be clipped: give a bigger `ascent` for those.
    for (const font of fonts) {
      const fontScale = (1 / font.unitsPerEm) * fontSize;
      maxSpriteY = Math.max(maxSpriteY, font.ascender * fontScale);
      minSpriteY = Math.min(minSpriteY, font.descender * fontScale);
    }
    string = "";
  }

  for (const font of string == "" ? [] : fonts) {
    const fontScale = (1 / font.unitsPerEm) * fontSize;

    const { glyphCharacters, foundCharacters } = getFontGlyphCharacters(
      font,
      options,
      string,
    );
    glyphCharacters.forEach(({ glyph }) => {
      const bbox = glyph.getBoundingBox();
      minSpriteY = Math.min(minSpriteY, bbox.y1 * fontScale);
      maxSpriteY = Math.max(maxSpriteY, bbox.y2 * fontScale);
    });

    logger.log({
      fontName: font.getEnglishName("fullName"),
      minSpriteY,
      maxSpriteY,
    });

    if (string != undefined) {
      // fallback fonts only need to cover what this one didn't
      string = removeSubstrings(string, foundCharacters);
      if (string.length == 0) {
        break;
      }
    }
  }

  minSpriteY = options.descent != undefined ? -options.descent : minSpriteY;
  maxSpriteY = options.ascent ?? maxSpriteY;

  if (minSpriteY == Infinity) {
    minSpriteY = 0;
  }
  if (maxSpriteY == -Infinity) {
    maxSpriteY = 0;
  }

  const maxSpriteHeight = maxSpriteY - minSpriteY + strokeWidth;
  logger.log({ maxSpriteHeight, minSpriteY, maxSpriteY }, options);
  return {
    ascent: maxSpriteY,
    descent: -minSpriteY,
    maxSpriteHeight,
  };
}

/** a glyph's own sprite box, before monospace */
function getGlyphSpriteBox(
  glyph: Glyph,
  fontScale: number,
  strokeWidth: number,
  spacing: "centered" | "font",
) {
  const bbox = glyph.getBoundingBox();
  const advanceWidth = glyph.advanceWidth ?? 0;
  const hasInk = bbox.x2 > bbox.x1;
  // "font": the sprite spans the advance width, widened by any ink sticking out of it
  const fontBoxLeft = hasInk ? Math.min(0, bbox.x1) : 0;
  const fontBoxRight = hasInk ? Math.max(advanceWidth, bbox.x2) : advanceWidth;
  const width =
    spacing == "font"
      ? (fontBoxRight - fontBoxLeft) * fontScale + strokeWidth
      : Math.max(Math.max(bbox.x2, bbox.x2 - bbox.x1), advanceWidth) *
          fontScale +
        strokeWidth;
  return { bbox, hasInk, fontBoxLeft, width };
}

/** a single-line font's line options at this size */
function getSingleLineOptions(options: ResolvedFontToSpriteSheetOptions, fontSize: number) {
  return {
    lineWidth: options.isLineWidthSet ? options.lineWidth : getDefaultSingleLineWidth(fontSize),
    taper: options.render == "vector" ? options.taper : 0,
    nibAngle: options.render == "vector" ? options.nibAngle : undefined,
    fontSize,
  };
}
/** px the font's glyphs' ink reaches past their outlines on each side, times 2: an outline's or a line's width */
function getFontStrokeWidth(font: Font, options: ResolvedFontToSpriteSheetOptions, fontSize: number) {
  if (isSingleLineFont(font)) {
    return getSingleLineMaxRadius(getSingleLineOptions(options, fontSize)) * 2;
  }
  return options.style == "stroke" ? options.lineWidth || 1 : 0;
}

/**
 * the line width a sheet's sprites make room for (an outline's, or a single-line font's lines): the widest among the
 * fonts its glyphs come from, the same for every sprite so baselines line up. A fallback font that supplies none (eg a
 * pen font listed after a font that has every character) doesn't change it
 */
function getSheetStrokeWidth(
  fonts: Font[],
  options: ResolvedFontToSpriteSheetOptions,
  fontSize: number,
  characters?: string,
) {
  if (characters == undefined) {
    // (no characters given: every font supplies glyphs)
    return Math.max(0, ...fonts.map((font) => getFontStrokeWidth(font, options, fontSize)));
  }
  let strokeWidth = 0;
  let remaining: string = characters;
  for (const font of fonts) {
    const { glyphCharacters, foundCharacters } = getFontGlyphCharacters(font, options, remaining);
    if (glyphCharacters.length > 0) {
      strokeWidth = Math.max(strokeWidth, getFontStrokeWidth(font, options, fontSize));
    }
    // fallback fonts only cover what the fonts before them didn't
    remaining = removeSubstrings(remaining, foundCharacters);
    if (remaining.length == 0) {
      break;
    }
  }
  return strokeWidth;
}

/** px: filled contours this small (dots) are drawn as their bounding box, so they don't shrink or vanish */
const maxDotSize = 5;
/** above this many sprites, kerning isn't looked up (every pair is checked) */
const maxKerningSprites = 600;
/** the font's kerning between every pair of sprites made from the same font, in px (pairs under 0.1px left out) */
function getSpriteSheetKerning(
  glyphs: Map<string, { font: Font; glyph: Glyph }>,
  fontSize: number,
) {
  const kerning: DisplaySpriteSheetKerning = {};
  // (glyphs made by combining several, eg joined Arabic forms, aren't in the font's kerning)
  const entries = [...glyphs].filter(
    ([name, { glyph }]) => name.trim().length > 0 && typeof glyph.index == "number",
  );
  if (entries.length > maxKerningSprites) {
    logger.warn(
      `kerning skipped: ${entries.length} sprites (max ${maxKerningSprites}) - include just the characters you need`,
    );
    return kerning;
  }
  for (const [leftName, left] of entries) {
    const scale = fontSize / left.font.unitsPerEm;
    for (const [rightName, right] of entries) {
      if (right.font != left.font) {
        continue;
      }
      const value = left.font.getKerningValue(left.glyph, right.glyph) * scale;
      if (Math.abs(value) >= 0.1) {
        (kerning[leftName] ??= {})[rightName] = Math.round(value * 100) / 100;
      }
    }
  }
  return kerning;
}

/**
 * Turns a font (or a list of fonts, used like CSS font-family fallbacks) into a sprite sheet, one sprite per character.
 * @example fontToSpriteSheet(font, { fontSize: 32, name: "english" })
 * @example fontToSpriteSheet([latinFont, chineseFont], { fontSize: 24, characterSet: "all", characters: "Hello 你好" })
 */
export async function fontToSpriteSheet(
  font: Font | Font[],
  _options: FontToSpriteSheetOptions & { fontSize: number },
): Promise<DisplaySpriteSheet> {
  const fontSize = getFontSizeFromOptions(_options);
  let spriteSheetName = _options.name;
  const options = resolveFontToSpriteSheetOptions(_options);

  const fonts = Array.isArray(font) ? font : [font];
  font = fonts[0];
  spriteSheetName = spriteSheetName || font.getEnglishName("fullName");
  const spriteSheet: DisplaySpriteSheet = {
    name: spriteSheetName,
    sprites: [],
  };
  // only needed for bitmap glyphs (render: "bitmap"), so vector sheets can be made without a DOM (eg Node)
  let canvas: HTMLCanvasElement | undefined;
  let ctx: CanvasRenderingContext2D | undefined;

  // (maxSpriteY: the ascent, where the baseline is below the sprites' top)
  const { maxSpriteHeight, ascent: maxSpriteY, descent } = getFontMetrics(fonts, {
    ...options,
    fontSize,
  });
  spriteSheet.metrics = {
    ascent: maxSpriteY,
    descent,
    lineHeight: Math.ceil(maxSpriteHeight), // the sprites' height
  };

  let string = options.characters;
  if (string) {
    string = removeRedundantCharacters(string);
    logger.log("filtered string", string);
  }

  const isDecomposed = options.diacritics == "decomposed";
  const isAllCharacters = string == undefined;
  // mark variants (raised over tall bases or other marks, or beside a circumflex) the characters need
  let markVariants = new Map<string, { mark: string } & DisplayMarkPlacement>();
  if (!isDecomposed && string) {
    addTypedMarkVariants(fonts, Array.from(string), markVariants);
  }
  if (isDecomposed) {
    if (string) {
      ({ characters: string, markVariants } = getDecomposedCharacters(fonts, string));
    } else {
      // every accented character the fonts have
      const accented = fonts
        .flatMap((font) => Object.keys((font as any).tables.cmap?.glyphIndexMap ?? {}))
        .map((codePoint) => String.fromCodePoint(Number(codePoint)))
        .filter((character) => character.normalize("NFD") != character)
        .join("");
      markVariants = getDecomposedCharacters(fonts, accented).markVariants;
    }
    logger.log("decomposed string", string, markVariants);
  }
  const strokeWidth = getSheetStrokeWidth(fonts, options, fontSize, string);
  // the glyph each sprite was made from, for kerning
  const kerningGlyphs = new Map<string, { font: Font; glyph: Glyph }>();

  // a circumflex's ink width (px), for placing marks beside it
  const circumflexWidth = (() => {
    const found = getFontsGlyph(fonts, "\u0302");
    if (!found) return 0;
    const { x1, x2 } = found.glyph.getBoundingBox();
    return (x2 - x1) * (fontSize / found.font.unitsPerEm);
  })();

  // monospace: the widest glyph's width, found with the same font fallback as the build below
  let monospaceWidth: number | undefined;
  if (options.monospace) {
    monospaceWidth = 0;
    let remaining = string;
    for (const font of fonts) {
      const fontScale = (1 / font.unitsPerEm) * fontSize;
      const { glyphCharacters, foundCharacters } = getFontGlyphCharacters(
        font,
        options,
        remaining,
      );
      glyphCharacters.forEach(({ glyph, characters }) => {
        if (characters.length > 0 && characters.every(isCombiningMark)) {
          return; // combining sprites don't take up room
        }
        const { width } = getGlyphSpriteBox(glyph, fontScale, strokeWidth, options.spacing);
        monospaceWidth = Math.max(monospaceWidth!, width);
      });
      if (remaining != undefined) {
        remaining = removeSubstrings(remaining, foundCharacters);
        if (remaining.length == 0) {
          break;
        }
      }
    }
  }

  for (const font of fonts) {
    const fontScale = (1 / font.unitsPerEm) * fontSize;

    const { glyphCharacters, foundCharacters } = getFontGlyphCharacters(
      font,
      options,
      string,
    );
    if (string != undefined) {
      // fallback fonts only need to cover what this one didn't
      string = removeSubstrings(string, foundCharacters);
    }
    if (options.joining) {
      // joined forms (Arabic) of the letters this font has, as extra sprites named eg "ب.init"
      const names = getJoiningNames(glyphCharacters.flatMap(({ characters }) => characters));
      for (const { name, glyph } of await getJoinedFormGlyphs(font, names)) {
        const existing = glyphCharacters.find((entry) => entry.glyph == glyph);
        if (existing) {
          existing.characters.push(name);
        } else {
          glyphCharacters.push({ glyph, characters: [name] });
        }
      }
    }

    for (const { glyph, characters } of glyphCharacters) {
      // one sprite per character the glyph draws (unmapped glyphs use the glyph's name)
      let names = (characters.length > 0 ? characters : [glyph.name]).filter(
        (name): name is string => typeof name == "string",
      );
      if (isDecomposed && isAllCharacters) {
        // drawn as base + marks instead
        names = names.filter((name) => !decomposeCharacter(name, fonts));
      }
      // combining marks become combining sprites (centered over the previous sprite when drawn)
      const markNames = names.filter(isCombiningMark);
      names = names.filter((name) => !isCombiningMark(name));
      if (names.length == 0 && markNames.length == 0) {
        continue;
      }

      const {
        bbox,
        hasInk,
        fontBoxLeft,
        width: glyphSpriteWidth,
      } = getGlyphSpriteBox(glyph, fontScale, strokeWidth, options.spacing);
      // monospace: the glyph's own box, centered in the shared width
      const _spriteWidth = monospaceWidth ?? glyphSpriteWidth;
      // sprites have whole-pixel sizes: rounding up (centered) drifts text right by up to 1px per character,
      // so "font" rounds to the nearest pixel to keep the line's total width close to the font's
      // joined letters (Arabic): rounded down, so their connecting strokes reach the sprite's edges and meet the
      // next letter's without a gap
      const isJoined = names.some(
        (name) => isJoiningCharacter(Array.from(name)[0]) && !monospaceWidth,
      );
      const spriteWidth =
        options.spacing == "font"
          ? Math.max(
              isJoined ? Math.floor(_spriteWidth) : Math.round(_spriteWidth),
              hasInk ? 1 : 0,
            )
          : Math.ceil(_spriteWidth);
      const spriteHeight = Math.ceil(maxSpriteHeight);
      const monospaceOffsetX = (spriteWidth - glyphSpriteWidth) / 2;

      const bitmapWidth = (bbox.x2 - bbox.x1) * fontScale + strokeWidth;
      const bitmapHeight = (bbox.y2 - bbox.y1) * fontScale + strokeWidth;

      // draws the glyph's ink at (inkLeft, inkTop) from the top-left corner of a spriteWidth-wide sprite
      const buildCommands = async (
        spriteWidth: number,
        inkLeft: number,
        inkTop: number,
      ) => {
        const commands: DisplayContextCommand[] = [];

        const path = glyph.getPath(
          -bbox.x1 * fontScale,
          bbox.y2 * fontScale,
          fontSize,
        );
        const isSingleLine = isSingleLineFont(font);
        if (isSingleLine) {
          // (bitmaps: drawn as round-capped lines)
          path.fill = null;
          path.stroke = "white";
          path.strokeWidth = getSingleLineOptions(options, fontSize).lineWidth;
        } else if (options.style == "stroke") {
          // (outlined, a glyph built from overlapping contours, like a variable font's, would show their edges
          // inside it: merged into one outline first)
          path.commands = await removePathOverlaps(path.commands);
          path.stroke = "white";
          path.strokeWidth = strokeWidth;
          commands.push({ type: "setLineWidth", lineWidth: strokeWidth });
          commands.push({ type: "setIgnoreFill", ignoreFill: true });
        } else {
          path.fill = "white";
        }

        // the sprite's commands are relative to its center (the default center alignment), and bitmapX/Y is the
        // ink's center offset from the sprite's center
        const bitmapX = inkLeft + bitmapWidth / 2 - spriteWidth / 2;
        const bitmapY = inkTop + bitmapHeight / 2 - spriteHeight / 2;
        if (options.render == "vector" && isSingleLine) {
          // lines, not filled shapes: each stroke of the glyph, from its ink's top-left corner
          commands.push(
            ...getSingleLineGlyphCommands(
              path.commands,
              { x: -bitmapWidth / 2 + bitmapX, y: -bitmapHeight / 2 + bitmapY },
              getSingleLineOptions(options, fontSize),
            ),
          );
        } else if (options.render == "vector") {
          // the path's ink starts at (0, 0)
          const pathOffset: Vector2 = {
            x: -bitmapWidth / 2 + bitmapX,
            y: -bitmapHeight / 2 + bitmapY,
          };
          logger.log(`${names.join(",")} path.commands`, path.commands);
          let curves: DisplayBezierCurve[] = [];
          let startPoint: Vector2 = { x: 0, y: 0 };

          const allCurves: DisplayBezierCurve[][] = [];
          const parsedPaths: { path: Vector2[]; isHole: boolean }[] = [];
          let wasHole = false;
          // fonts fill by the nonzero rule, the display by even-odd unless told otherwise: the same only while no
          // contour crosses itself (eg Roboto's "&" is one contour whose strokes cross: by even-odd, holes where they do)
          let crossesItself = false;

          /** adds the contour so far (at "Z", the next "M", or the end of the path) */
          const closeContour = () => {
            if (curves.length === 0) {
              return;
            }
            curves = simplifyCurves(curves, 1, true); // (a glyph's contours are closed shapes)

            // Flatten all control points
            const controlPoints = curves.flatMap((c) => c.controlPoints);

            // Apply path offset
            controlPoints.forEach((pt) => {
              pt.x = pt.x + pathOffset.x;
              pt.y = pt.y + pathOffset.y;
            });

            allCurves.push(curves);

            // Reset curves
            curves = [];
          };

          let pathCommands = path.commands;
          pathCommands.forEach((cmd) => {
            switch (cmd.type) {
              case "M": // moveTo
                {
                  // a new contour (opentype.js 2 doesn't end contours with "Z")
                  closeContour();
                  startPoint.x = cmd.x;
                  startPoint.y = cmd.y;
                }
                break;

              case "L": // lineTo
                {
                  const controlPoints: Vector2[] = [{ x: cmd.x, y: cmd.y }];
                  if (curves.length === 0) {
                    controlPoints.unshift({ ...startPoint });
                  }
                  curves.push({ type: "segment", controlPoints });
                }
                break;

              case "Q": // quadratic Bezier
                {
                  const controlPoints: Vector2[] = [
                    { x: cmd.x1, y: cmd.y1 },
                    { x: cmd.x, y: cmd.y },
                  ];
                  if (curves.length === 0) {
                    controlPoints.unshift({ ...startPoint });
                  }
                  curves.push({ type: "quadratic", controlPoints });
                }
                break;

              case "C": // cubic Bezier
                {
                  const controlPoints: Vector2[] = [
                    { x: cmd.x1, y: cmd.y1 },
                    { x: cmd.x2, y: cmd.y2 },
                    { x: cmd.x, y: cmd.y },
                  ];
                  if (curves.length === 0) {
                    controlPoints.unshift({ ...startPoint });
                  }
                  curves.push({ type: "cubic", controlPoints });
                }
                break;

              case "Z": // closePath
                closeContour();
                break;
            }
          });
          closeContour();

          logger.log("allCurves", allCurves);
          allCurves.sort((a, b) => {
            const aPoints = getCurvesPoints(a);
            const bPoints = getCurvesPoints(b);
            return contourArea(bPoints) - contourArea(aPoints);
          });
          logger.log("sorted allCurves", allCurves);

          allCurves.forEach((curves) => {
            let controlPoints = curves.flatMap((c) => c.controlPoints);
            const isHole = classifySubpath(controlPoints, parsedPaths, "nonzero");
            parsedPaths.push({ path: controlPoints, isHole });
            if (isHole != wasHole) {
              wasHole = isHole;
              if (isHole) {
                commands.push({
                  type: "selectFillColor",
                  fillColorIndex: 0,
                });
              } else {
                commands.push({
                  type: "selectFillColor",
                  fillColorIndex: 1,
                });
              }
            }

            // a tiny filled contour (a dot, eg in Arabic letters or "i"): with whole-pixel corners, only the pixels
            // whose centers fall inside get drawn, so a 3-4px round dot can shrink to a pixel or vanish. Drawn as
            // its whole bounding box instead, it keeps its size
            if (!isHole) {
              const xs = controlPoints.map(({ x }) => x);
              const ys = controlPoints.map(({ y }) => y);
              const left = Math.floor(Math.min(...xs));
              const right = Math.ceil(Math.max(...xs));
              const top = Math.floor(Math.min(...ys));
              const bottom = Math.ceil(Math.max(...ys));
              if (right - left <= maxDotSize && bottom - top <= maxDotSize) {
                commands.push({
                  type: "drawPolygon",
                  points: [
                    { x: left, y: top },
                    { x: right, y: top },
                    { x: right, y: bottom },
                    { x: left, y: bottom },
                  ],
                });
                return;
              }
            }

            const isSegments = curves.every((c) => c.type === "segment");
            controlPoints.forEach((controlPoint) => {
              controlPoint.x = Math.round(controlPoint.x);
              controlPoint.y = Math.round(controlPoint.y);
            });
            controlPoints = controlPoints.map(({ x, y }) => ({
              x: Math.round(x),
              y: Math.round(y),
            }));
            if (isSegments) {
              // a contour of fewer than 3 distinct points (some fonts have them, eg Great Vibes) encloses nothing
              const distinctPoints = new Set(controlPoints.map(({ x, y }) => `${x},${y}`));
              if (distinctPoints.size < 3) {
                return;
              }
              commands.push({
                type: "drawPolygon",
                points: controlPoints,
              });
            } else {
              commands.push({ type: "drawClosedPath", curves });
            }
            if (!isHole && !crossesItself && options.style != "stroke") {
              crossesItself = doCurvesCrossThemselves(curves);
            }
          });
          if (crossesItself) {
            // (a sprite starts with the default context, so this only affects this glyph)
            commands.unshift({ type: "setFillRule", fillRule: "nonzero" });
          }
        } else {
          if (bitmapWidth > 0 && bitmapHeight > 0) {
            const _bitmapWidth = Math.ceil(bitmapWidth);
            const _bitmapHeight = Math.ceil(bitmapHeight);

            if (!canvas) {
              // a <canvas>, an OffscreenCanvas in workers, or @napi-rs/canvas in Node
              canvas = await createCanvas();
              ctx = canvas.getContext("2d", { willReadFrequently: true })!; // read back for each glyph
            }
            canvas.width = _bitmapWidth;
            canvas.height = _bitmapHeight;

            ctx!.imageSmoothingEnabled = false;

            ctx!.fillStyle = "black";
            ctx!.fillRect(0, 0, canvas.width, canvas.height);

            // (the ink starts strokeWidth / 2 in, so an outline's or a line's outer half fits)
            ctx!.setTransform(1, 0, 0, 1, strokeWidth / 2, strokeWidth / 2);
            ctx!.lineCap = isSingleLine ? "round" : "butt";
            ctx!.lineJoin = isSingleLine ? "round" : "miter";
            path.draw(ctx!);
            ctx!.setTransform(1, 0, 0, 1, 0, 0);
            // white glyph on black: each pixel is whichever of the two it's closer to (what quantizing to a
            // black/white palette gives, without a color quantizer's histograms - several times faster)
            const { data } = ctx!.getImageData(0, 0, _bitmapWidth, _bitmapHeight);
            const colorIndices: number[] = new Array(_bitmapWidth * _bitmapHeight);
            for (let pixelIndex = 0; pixelIndex < colorIndices.length; pixelIndex++) {
              const offset = pixelIndex * 4;
              colorIndices[pixelIndex] =
                data[offset] + data[offset + 1] + data[offset + 2] > 382 ? 1 : 0;
            }
            const bitmap: DisplayBitmap = {
              width: _bitmapWidth,
              height: _bitmapHeight,
              numberOfColors: 2,
              pixels: colorIndices,
            };

            commands.push({
              type: "selectBitmapColor",
              bitmapColorIndex: 1,
              colorIndex: 1,
            });
            if (false) {
              // debugging
              commands.push({
                type: "selectFillColor",
                fillColorIndex: 2,
              });
              commands.push({
                type: "drawRect",
                offsetX: 0,
                offsetY: 0,
                width: spriteWidth,
                height: spriteHeight,
              });
            }

            commands.push({
              type: "drawBitmap",
              offsetX: bitmapX - strokeWidth / 2,
              offsetY: bitmapY - strokeWidth / 2,
              bitmap,
            });
          }
        }
        return commands;
      };

      if (names.length > 0) {
        // where the glyph's ink (and outline) goes, from the sprite's top-left corner
        // (an outline adds strokeWidth / 2 on each side, which the sprite's size already makes room for)
        const inkLeft =
          options.spacing == "font"
            ? (bbox.x1 - fontBoxLeft) * fontScale +
              strokeWidth / 2 +
              monospaceOffsetX
            : (spriteWidth - bitmapWidth) / 2 + strokeWidth / 2;
        // baseline at maxSpriteY (the ascent) below the top
        const inkTop = maxSpriteY - bbox.y2 * fontScale + strokeWidth / 2;
        const commands = await buildCommands(spriteWidth, inkLeft, inkTop);
        const isTall = hasInk && isGlyphTall(font, glyph);

        // how far the sprite reaches past the glyph's advance on each side (ink outside it, and an outline's half
        // width), so drawn text advances by the font's advance like canvas text: "font" spacing only (monospace and
        // "centered" sprites advance by their width)
        let overhangLeft = 0;
        let overhangRight = 0;
        if (options.spacing == "font" && monospaceWidth == undefined && hasInk) {
          const advance = (glyph.advanceWidth ?? 0) * fontScale;
          const roundedAdvance = isJoined ? Math.floor(advance) : Math.round(advance);
          overhangLeft = Math.max(0, Math.min(255, Math.round(-fontBoxLeft * fontScale + strokeWidth / 2)));
          overhangRight = Math.max(0, Math.min(255, spriteWidth - overhangLeft - roundedAdvance));
        }

        names.forEach((name) => {
          kerningGlyphs.set(name, { font, glyph });
          const sprite: DisplaySprite = {
            name,
            commands,
            width: spriteWidth,
            height: spriteHeight,
          };
          if (overhangLeft) sprite.overhangLeft = overhangLeft;
          if (overhangRight) sprite.overhangRight = overhangRight;
          if (isTall && /\p{L}/u.test(name)) {
            sprite.tall = true;
          }
          spriteSheet.sprites.push(sprite);
        });
      }

      if (markNames.length > 0 && hasInk) {
        // just as wide as its ink, which is centered: the display centers it over the previous sprite
        const markSpriteWidth = Math.max(1, Math.ceil(bitmapWidth));
        const inkLeft = (markSpriteWidth - bitmapWidth) / 2 + strokeWidth / 2;
        // at its height in the font (made for lowercase letters)
        const inkTop = maxSpriteY - bbox.y2 * fontScale + strokeWidth / 2;
        const commands = await buildCommands(markSpriteWidth, inkLeft, inkTop);
        const isAbove = isMarkGlyphAbove(font, glyph);

        const markRaise = (() => {
          const { xHeight, capHeight } = getFontCaseHeights(font);
          return Math.max(0, (capHeight - xHeight) * fontScale);
        })();
        if (isAbove) {
          spriteSheet.metrics!.markRaise ??= Math.round(markRaise);
        }

        for (const name of markNames) {
          const sprite: DisplaySprite = {
            name,
            commands,
            width: markSpriteWidth,
            height: spriteHeight,
            combining: true,
          };
          if (isAbove) {
            sprite.markAbove = true;
          }
          spriteSheet.sprites.push(sprite);

          // variants: the offset is built into the sprite (raised, or off-center in a wider box), so drawing
          // one costs a single byte like any sprite
          for (const variant of markVariants.values()) {
            if (variant.mark != name) {
              continue;
            }
            const sideOffset = variant.side
              ? getMarkSideOffset(circumflexWidth, bitmapWidth) * (variant.side == "left" ? -1 : 1)
              : 0;
            const variantWidth = Math.max(1, Math.ceil(bitmapWidth + 2 * Math.abs(sideOffset)));
            const variantInkLeft = (variantWidth - bitmapWidth) / 2 + sideOffset + strokeWidth / 2;
            // kept inside the sprite's top, or it would be clipped
            const variantInkTop = Math.max(
              strokeWidth / 2,
              inkTop -
                variant.level * Math.round(markRaise) -
                (variant.side ? getMarkSideLift(Math.round(markRaise)) : 0),
            );
            spriteSheet.sprites.push({
              ...sprite,
              name: getMarkVariantName(name, variant),
              width: variantWidth,
              commands: await buildCommands(variantWidth, variantInkLeft, variantInkTop),
            });
          }
        }
      }
    }

    if (string != undefined && string.length == 0) {
      break;
    }
  }

  if (options.kerning && !options.monospace) {
    spriteSheet.kerning = getSpriteSheetKerning(kerningGlyphs, fontSize);
  }

  return spriteSheet;
}

export function getFontMaxHeight(font: Font, fontSize: number) {
  const scale = (1 / font.unitsPerEm) * fontSize;
  const maxHeight = (font.ascender - font.descender) * scale;
  logger.log({ font: font.getEnglishName("fullName"), maxHeight, fontSize });
  return maxHeight;
}
