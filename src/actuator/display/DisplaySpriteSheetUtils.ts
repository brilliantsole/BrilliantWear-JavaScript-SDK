import {
  DisplayBezierCurve,
  DisplayBitmap,
  DisplaySize,
} from "./DisplayManager.ts";
import { concatenateArrayBuffers } from "../../utils/ArrayBufferUtils.ts";
import { createConsole } from "../../utils/Console.ts";
import { quantizeCanvas } from "./DisplayBitmapUtils.ts";
import {
  DisplayContextCommand,
  parseDisplayContextCommands,
  serializeDisplayContextCommands,
} from "./DisplayContextCommand.ts";
import { DisplayManagerInterface } from "./DisplayManagerInterface.ts";
import opentype, { type Glyph, type Font } from "opentype.js";
import decompress from "woff2-encoder/decompress";
import RangeHelper from "../../utils/RangeHelper.ts";
import { Vector2 } from "../../utils/MathUtils.ts";
import { simplifyCurves } from "./PathUtils.ts";
import {
  DisplayContextState,
  isDirectionHorizontal,
} from "./DisplayContextState.ts";
import { classifySubpath } from "./SvgUtils.ts";
import { removeRedundantCharacters, removeSubstrings } from "../../utils/stringUtils.ts";
import { textDecoder, textEncoder } from "../../utils/Text.ts";

const _console = createConsole("DisplaySpriteSheetUtils", { log: false });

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

export const spriteHeaderLength = 2 * 2; // width, height
export function calculateSpriteSheetHeaderLength(numberOfSprites: number) {
  // numberOfSprites, spriteOffsets, spriteHeader
  return 1 + numberOfSprites * 2 + numberOfSprites * spriteHeaderLength;
}
export function getCurvesPoints(curves: DisplayBezierCurve[]) {
  const curvePoints: Vector2[] = [];
  curves.forEach((curve, index) => {
    if (index == 0) {
      curvePoints.push(curve.controlPoints[0]);
    }
    curvePoints.push(curve.controlPoints.at(-1)!);
  });
  return curvePoints;
}
export function serializeSpriteSheet(
  displayManager: DisplayManagerInterface,
  spriteSheet: DisplaySpriteSheet,
  includeHeader = false,
) {
  const { name, sprites } = spriteSheet;
  _console.log(`serializing ${name} spriteSheet`, spriteSheet, {
    includeHeader,
  });

  let headerDataView: DataView | undefined;
  if (includeHeader) {
    // [headerLength, nameLength, name, numberOfSpriteNames, nameOffsets, ...names]

    const encodedName = textEncoder.encode(name);
    _console.log("encodedName", encodedName, { name });
    const encodedSpriteNames = sprites.map((sprite) =>
      textEncoder.encode(sprite.name),
    );
    _console.log("encodedSpriteNames", encodedSpriteNames);

    let headerLength = 0;
    headerLength += 2; // headerLength
    headerLength += 2; // nameLength
    headerLength += encodedName.byteLength; // name
    headerLength += 1; // numberOfSprites
    headerLength += 2 * sprites.length; // nameOffsets
    headerLength += encodedSpriteNames.reduce(
      (encodedSpriteNamesLength, encodedSpriteName) =>
        encodedSpriteNamesLength + encodedSpriteName.byteLength,
      0,
    ); // namesLength
    _console.log({ headerLength });
    headerDataView = new DataView(new ArrayBuffer(headerLength));
    _console.log("created headerDataView", headerDataView);

    let offset = 0;
    headerDataView.setUint16(offset, headerLength, true);
    offset += 2;
    headerDataView.setUint16(offset, encodedName.byteLength, true);
    offset += 2;
    for (const value of encodedName) {
      headerDataView.setUint8(offset++, value);
    }

    headerDataView.setUint8(offset++, sprites.length);

    let spriteNamesOffset = offset + 2 * sprites.length;
    for (const encodedSpriteName of encodedSpriteNames) {
      _console.log("encodedSpriteName", encodedSpriteName);
      headerDataView.setUint16(offset, spriteNamesOffset, true);
      offset += 2;
      _console.log("before", { spriteNamesOffset });
      for (const value of encodedSpriteName) {
        headerDataView.setUint8(spriteNamesOffset++, value);
      }
      _console.log("after", { spriteNamesOffset });
    }

    _console.log("serialized headerDataView", headerDataView);
  }

  const numberOfSprites = sprites.length;
  const numberOfSpritesDataView = new DataView(new ArrayBuffer(1));
  numberOfSpritesDataView.setUint8(0, numberOfSprites);

  const spritePayloads = sprites.map((sprite, spriteIndex) => {
    const commandsData = serializeDisplayContextCommands(
      displayManager,
      sprite.commands,
    );
    const dataView = new DataView(new ArrayBuffer(spriteHeaderLength));
    dataView.setUint16(0, sprite.width, true);
    dataView.setUint16(2, sprite.height, true);
    const serializedSprite = concatenateArrayBuffers(dataView, commandsData);
    _console.log("serializedSprite", sprite, serializedSprite, { spriteIndex });
    return serializedSprite;
  });
  const spriteOffsetsDataView = new DataView(
    new ArrayBuffer(sprites.length * 2),
  );
  let spriteOffset =
    numberOfSpritesDataView.byteLength + spriteOffsetsDataView.byteLength;
  spritePayloads.forEach((spritePayload, spriteIndex) => {
    _console.log("spriteOffsets", { spriteIndex, spriteOffset }, spritePayload);
    spriteOffsetsDataView.setUint16(spriteIndex * 2, spriteOffset, true);
    spriteOffset += spritePayload.byteLength;
  });

  // [numberOfSprites, ...spriteOffsets, ...[width, height, ...commands]]
  const serializedSpriteSheet = concatenateArrayBuffers(
    headerDataView,
    numberOfSpritesDataView,
    spriteOffsetsDataView,
    spritePayloads,
  );
  _console.log("serializedSpriteSheet", serializedSpriteSheet);

  return serializedSpriteSheet;
}

export function parseSpriteSheet(
  displayManager: DisplayManagerInterface,
  dataView: DataView<ArrayBuffer>,
  name?: string,
  includesHeader = true,
): DisplaySpriteSheet {
  _console.assertWithError(
    includesHeader || name != undefined,
    "name not defined and header is not included",
  );

  _console.log("parseSpriteSheet", dataView, { name, includesHeader });

  const spriteNames: string[] = [];
  const sprites: DisplaySprite[] = [];

  let offset = 0;
  if (includesHeader) {
    // [headerLength, name, numberOfSpriteNames, nameOffsets, ...[nameLength, name]]

    const headerLength = dataView.getUint16(offset, true);
    offset += 2;
    _console.log({ headerLength });
    if (headerLength == 2) {
      _console.log("spriteSheet doesn't contain any metadata");
    } else {
      const nameLength = dataView.getUint16(offset, true);
      offset += 2;
      _console.log({ nameLength });
      name = textDecoder.decode(
        dataView.buffer.slice(offset, offset + nameLength),
      );
      _console.log({ name });
      offset += nameLength;

      const numberOfSpriteNames = dataView.getUint8(offset++);
      _console.log({ numberOfSpriteNames });

      for (
        let spriteNameIndex = 0;
        spriteNameIndex < numberOfSpriteNames;
        spriteNameIndex++
      ) {
        const isLast = spriteNameIndex == numberOfSpriteNames - 1;

        _console.log("parsing", { spriteNameIndex, isLast });

        const spriteNameOffset = dataView.getUint16(offset, true);
        _console.log({ spriteNameOffset });
        offset += 2;

        const nextSpriteNameOffset = isLast
          ? headerLength
          : dataView.getUint16(offset, true);
        const spriteNameLength = nextSpriteNameOffset - spriteNameOffset;
        _console.log({ nextSpriteNameOffset, spriteNameLength });

        const spriteName = textDecoder.decode(
          dataView.buffer.slice(
            spriteNameOffset,
            spriteNameOffset + spriteNameLength,
          ),
        );
        _console.log({ spriteName });

        spriteNames.push(spriteName);
      }
      _console.log("spriteNames", spriteNames);

      offset = headerLength;
    }
  }

  const baseOffset = offset;
  // [numberOfSprites, ...spriteOffsets, ...[width, height, commands]]
  const numberOfSprites = dataView.getUint8(offset++);
  _console.log({ numberOfSprites, offset });

  for (let spriteIndex = 0; spriteIndex < numberOfSprites; spriteIndex++) {
    const isLast = spriteIndex == numberOfSprites - 1;

    _console.log("parsing", { spriteIndex, offset, isLast });
    const spriteOffset = dataView.getUint16(offset, true) + baseOffset;
    _console.log({ spriteOffset });
    offset += 2;

    let spriteDataViewOffset = 0;
    const width = dataView.getUint16(spriteOffset + spriteDataViewOffset, true);
    spriteDataViewOffset += 2;
    const height = dataView.getUint16(
      spriteOffset + spriteDataViewOffset,
      true,
    );
    spriteDataViewOffset += 2;
    _console.log({
      width,
      height,
    });

    const nextSpriteOffset = isLast
      ? dataView.byteLength
      : dataView.getUint16(offset, true) + baseOffset;
    const commandsDataByteLength =
      nextSpriteOffset - spriteOffset - spriteHeaderLength;
    _console.log({ nextSpriteOffset, commandsDataByteLength });

    const commandsDataView = new DataView(
      dataView.buffer.slice(
        spriteOffset + spriteDataViewOffset,
        spriteOffset + spriteDataViewOffset + commandsDataByteLength,
      ),
    );
    _console.log("commandsDataView", commandsDataView);

    const commands = parseDisplayContextCommands(
      displayManager,
      commandsDataView,
    );
    _console.log("commands", commands);

    const sprite: DisplaySprite = {
      name: spriteNames[spriteIndex] ?? spriteIndex.toString(),
      width,
      height,
      commands,
    };
    sprites.push(sprite);
  }

  _console.assertTypeWithError(name, "string");
  name = name!;

  const spriteSheet: DisplaySpriteSheet = {
    name,
    sprites,
  };
  _console.log("parsedSpriteSheet", spriteSheet);
  return spriteSheet;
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
export const defaultFontToSpriteSheetOptions: FontToSpriteSheetOptions = {
  spacing: "font",
  verticalMetrics: "font",
  characterSet: "ascii",
  includeUnmapped: false,
  render: "vector",
  style: "fill",
  lineWidth: 1,
  overrideMaxSpriteHeight: true,
};

type ResolvedFontToSpriteSheetOptions = {
  spacing: "centered" | "font";
  monospace: boolean;
  verticalMetrics: "glyphs" | "font";
  characters?: string;
  characterSet: "ascii" | "all";
  script?: string;
  includeUnmapped: boolean;
  render: "vector" | "bitmap";
  style: "fill" | "stroke";
  lineWidth: number;
  ascent?: number;
  descent?: number;
  maxSpriteHeight?: number;
  overrideMaxSpriteHeight: boolean;
};
const warnedDeprecatedFontOptions = new Set<string>();
function warnDeprecatedFontOption(oldName: string, newName: string) {
  if (warnedDeprecatedFontOptions.has(oldName)) {
    return;
  }
  warnedDeprecatedFontOptions.add(oldName);
  _console.warn(`fontToSpriteSheet option "${oldName}" is deprecated: use "${newName}"`);
}
/** new option names win; the old ones still work (with a warning when they're the only ones given) */
function resolveFontToSpriteSheetOptions(
  options: FontToSpriteSheetOptions = {},
): ResolvedFontToSpriteSheetOptions {
  const o = options;
  const pick = <T>(
    newValue: T | undefined,
    oldName: keyof FontToSpriteSheetOptions,
    newName: string,
    fromOld: () => T | undefined,
  ): T | undefined => {
    if (newValue != undefined) {
      return newValue;
    }
    if (o[oldName] != undefined) {
      warnDeprecatedFontOption(oldName, newName);
      return fromOld();
    }
    return undefined;
  };
  const d = defaultFontToSpriteSheetOptions;
  return {
    spacing: o.spacing ?? d.spacing!,
    monospace: o.monospace ?? false,
    verticalMetrics: o.verticalMetrics ?? d.verticalMetrics!,
    characters: pick(o.characters, "string", "characters", () => o.string),
    characterSet:
      pick(o.characterSet, "englishOnly", "characterSet", () =>
        o.englishOnly ? "ascii" : "all",
      ) ?? d.characterSet!,
    script: o.script,
    includeUnmapped:
      pick(o.includeUnmapped, "unicodeOnly", "includeUnmapped", () => !o.unicodeOnly) ??
      d.includeUnmapped!,
    render:
      pick(o.render, "usePath", "render", () => (o.usePath ? "vector" : "bitmap")) ??
      d.render!,
    style:
      pick(o.style, "stroke", "style", () => (o.stroke ? "stroke" : "fill")) ??
      d.style!,
    lineWidth:
      pick(o.lineWidth, "strokeWidth", "lineWidth", () => o.strokeWidth) ??
      d.lineWidth!,
    ascent: pick(o.ascent, "maxSpriteY", "ascent", () => o.maxSpriteY),
    descent: pick(o.descent, "minSpriteY", "descent", () =>
      o.minSpriteY == undefined ? undefined : -o.minSpriteY,
    ),
    maxSpriteHeight: o.maxSpriteHeight,
    overrideMaxSpriteHeight:
      o.overrideMaxSpriteHeight ?? d.overrideMaxSpriteHeight!,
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
export async function parseFont(arrayBuffer: ArrayBuffer) {
  if (isWoff2(arrayBuffer)) {
    const result = await decompress(arrayBuffer);
    // @ts-expect-error
    arrayBuffer = result.buffer;
  }
  const font = opentype.parse(arrayBuffer);
  //_console.log("font", font);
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

  //_console.log("range", rangeHelper.range);
  return rangeHelper.span > 0 ? rangeHelper.range : undefined;
}

export const englishRegex = /^[A-Za-z0-9 !"#$%&'()*+,\-./:;?@[\]^_`{|}~\\]+$/;

type FontGlyphCharacters = {
  glyph: Glyph;
  /** the characters this glyph draws (a glyph can be shared by several), empty for unmapped glyphs */
  characters: string[];
};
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

export function contourArea(points: Vector2[]) {
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    area += (points[j].x - points[i].x) * (points[j].y + points[i].y);
  }
  return area;
}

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
/** the size in options: fontSize */
function getFontSizeFromOptions(options: FontToSpriteSheetOptions) {
  _console.assertWithError(
    typeof options.fontSize == "number",
    `options.fontSize must be a number (got ${options.fontSize})`,
  );
  return options.fontSize!;
}

export function getFontMetrics(
  font: Font | Font[],
  options: FontToSpriteSheetOptions & { fontSize: number },
): FontMetrics;
export function getFontMetrics(
  font: Font | Font[],
  fontSize: number,
  options?: FontToSpriteSheetOptions,
): FontMetrics;
export function getFontMetrics(
  font: Font | Font[],
  fontSizeOrOptions: number | FontToSpriteSheetOptions,
  _options?: FontToSpriteSheetOptions,
): FontMetrics {
  let fontSize: number;
  if (typeof fontSizeOrOptions == "object") {
    _options = fontSizeOrOptions;
    fontSize = getFontSizeFromOptions(_options);
  } else {
    fontSize = fontSizeOrOptions;
  }
  _console.assertTypeWithError(fontSize, "number");

  const options = resolveFontToSpriteSheetOptions(_options);

  const fonts = Array.isArray(font) ? font : [font];

  let minSpriteY = Infinity;
  let maxSpriteY = -Infinity;

  const strokeWidth = options.style == "stroke" ? options.lineWidth || 1 : 0;

  let string = options.characters;
  if (string) {
    string = removeRedundantCharacters(string);
    _console.log("filtered string", string);
  }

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

    _console.log({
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

  let maxSpriteHeight =
    options.maxSpriteHeight ?? maxSpriteY - minSpriteY + strokeWidth;

  if (options.maxSpriteHeight) {
    if (options.overrideMaxSpriteHeight) {
      maxSpriteHeight = options.maxSpriteHeight;
    } else {
      maxSpriteHeight = Math.max(options.maxSpriteHeight, maxSpriteHeight);
    }
  }
  _console.log({ maxSpriteHeight, minSpriteY, maxSpriteY }, options);
  return {
    ascent: maxSpriteY,
    descent: -minSpriteY,
    maxSpriteHeight,
    maxSpriteY,
    minSpriteY,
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

/**
 * Turns a font (or a list of fonts, used like CSS font-family fallbacks) into a sprite sheet, one sprite per character.
 * @example fontToSpriteSheet(font, { fontSize: 32, name: "english" })
 * @example fontToSpriteSheet([latinFont, chineseFont], { fontSize: 24, characterSet: "all", characters: "Hello 你好" })
 */
export async function fontToSpriteSheet(
  font: Font | Font[],
  options: FontToSpriteSheetOptions & { fontSize: number },
): Promise<DisplaySpriteSheet>;
/** the original signature: same as fontToSpriteSheet(font, { fontSize, name, ...options }) */
export async function fontToSpriteSheet(
  font: Font | Font[],
  fontSize: number,
  spriteSheetName?: string,
  options?: FontToSpriteSheetOptions,
): Promise<DisplaySpriteSheet>;
export async function fontToSpriteSheet(
  font: Font | Font[],
  fontSizeOrOptions: number | FontToSpriteSheetOptions,
  spriteSheetName?: string,
  _options?: FontToSpriteSheetOptions,
): Promise<DisplaySpriteSheet> {
  let fontSize: number;
  if (typeof fontSizeOrOptions == "object") {
    _options = fontSizeOrOptions;
    fontSize = getFontSizeFromOptions(_options);
    spriteSheetName = _options.name;
  } else {
    fontSize = fontSizeOrOptions;
    spriteSheetName = spriteSheetName ?? _options?.name;
  }
  _console.assertTypeWithError(fontSize, "number");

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

  const { maxSpriteHeight, maxSpriteY, minSpriteY } = getFontMetrics(
    fonts,
    fontSize,
    options,
  );
  spriteSheet.metrics = {
    ascent: maxSpriteY,
    descent: -minSpriteY,
    lineHeight: Math.ceil(maxSpriteHeight), // the sprites' height
  };
  // _console.log({ maxSpriteHeight, maxSpriteY, minSpriteY });
  const strokeWidth = options.style == "stroke" ? options.lineWidth || 1 : 0;

  let string = options.characters;
  if (string) {
    string = removeRedundantCharacters(string);
    _console.log("filtered string", string);
  }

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
      glyphCharacters.forEach(({ glyph }) => {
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

    for (const { glyph, characters } of glyphCharacters) {
      // one sprite per character the glyph draws (unmapped glyphs use the glyph's name)
      const names = (characters.length > 0 ? characters : [glyph.name]).filter(
        (name): name is string => typeof name == "string",
      );
      if (names.length == 0) {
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
      const spriteWidth =
        options.spacing == "font"
          ? Math.max(Math.round(_spriteWidth), hasInk ? 1 : 0)
          : Math.ceil(_spriteWidth);
      const spriteHeight = Math.ceil(maxSpriteHeight);
      const monospaceOffsetX = (spriteWidth - glyphSpriteWidth) / 2;

      const commands: DisplayContextCommand[] = [];

      const path = glyph.getPath(
        -bbox.x1 * fontScale,
        bbox.y2 * fontScale,
        fontSize,
      );
      if (options.style == "stroke") {
        path.stroke = "white";
        path.strokeWidth = strokeWidth;
        commands.push({ type: "setLineWidth", lineWidth: strokeWidth });
        commands.push({ type: "setIgnoreFill", ignoreFill: true });
      } else {
        path.fill = "white";
      }

      const bitmapWidth = (bbox.x2 - bbox.x1) * fontScale + strokeWidth;
      const bitmapHeight = (bbox.y2 - bbox.y1) * fontScale + strokeWidth;

      // where the glyph's ink (and outline) goes, from the sprite's top-left corner
      // (an outline adds strokeWidth / 2 on each side, which the sprite's size already makes room for)
      const inkLeft =
        options.spacing == "font"
          ? (bbox.x1 - fontBoxLeft) * fontScale + strokeWidth / 2 + monospaceOffsetX
          : (spriteWidth - bitmapWidth) / 2 + strokeWidth / 2;
      // baseline at maxSpriteY (the ascent) below the top
      const inkTop = maxSpriteY - bbox.y2 * fontScale + strokeWidth / 2;
      // the sprite's commands are relative to its center (the default center alignment), and bitmapX/Y is the
      // ink's center offset from the sprite's center
      const bitmapX = inkLeft + bitmapWidth / 2 - spriteWidth / 2;
      const bitmapY = inkTop + bitmapHeight / 2 - spriteHeight / 2;
      if (options.render == "vector") {
        // the path's ink starts at (0, 0)
        const pathOffset: Vector2 = {
          x: -bitmapWidth / 2 + bitmapX,
          y: -bitmapHeight / 2 + bitmapY,
        };
        _console.log(`${names.join(",")} path.commands`, path.commands);
        let curves: DisplayBezierCurve[] = [];
        let startPoint: Vector2 = { x: 0, y: 0 };

        const allCurves: DisplayBezierCurve[][] = [];
        const parsedPaths: { path: Vector2[]; isHole: boolean }[] = [];
        let wasHole = false;

        let pathCommands = path.commands;
        pathCommands.forEach((cmd) => {
          switch (cmd.type) {
            case "M": // moveTo
              {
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
              {
                if (curves.length === 0) {
                  break;
                }

                curves = simplifyCurves(curves);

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
              }
              break;
          }
        });

        _console.log("allCurves", allCurves);
        allCurves.sort((a, b) => {
          const aPoints = getCurvesPoints(a);
          const bPoints = getCurvesPoints(b);
          return contourArea(bPoints) - contourArea(aPoints);
        });
        _console.log("sorted allCurves", allCurves);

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
            commands.push({
              type: "drawPolygon",
              points: controlPoints,
            });
          } else {
            commands.push({ type: "drawClosedPath", curves });
          }
        });
      } else {
        if (bitmapWidth > 0 && bitmapHeight > 0) {
          const _bitmapWidth = Math.ceil(bitmapWidth);
          const _bitmapHeight = Math.ceil(bitmapHeight);

          if (!canvas) {
            canvas = document.createElement("canvas");
            ctx = canvas.getContext("2d")!;
          }
          canvas.width = _bitmapWidth;
          canvas.height = _bitmapHeight;

          ctx!.imageSmoothingEnabled = false;

          ctx!.fillStyle = "black";
          ctx!.fillRect(0, 0, canvas.width, canvas.height);

          path.draw(ctx!);
          const { colorIndices } = await quantizeCanvas(canvas, 2, [
            "#000000",
            "#ffffff",
          ]);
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
            offsetX: bitmapX,
            offsetY: bitmapY,
            bitmap,
          });
        }
      }

      names.forEach((name) => {
        const sprite: DisplaySprite = {
          name,
          commands,
          width: spriteWidth,
          height: spriteHeight,
        };
        spriteSheet.sprites.push(sprite);
      });
    }

    if (string != undefined && string.length == 0) {
      break;
    }
  }

  return spriteSheet;
}

export function stringToSprites(
  string: string,
  spriteSheet: DisplaySpriteSheet,
  requireAll = false,
) {
  const sprites: DisplaySprite[] = [];
  let substring = string;
  while (substring.length > 0) {
    let longestSprite: DisplaySprite | undefined;

    spriteSheet.sprites.forEach((sprite) => {
      if (substring.startsWith(sprite.name)) {
        if (!longestSprite || sprite.name.length > longestSprite.name.length) {
          longestSprite = sprite;
        }
      }
    });

    // _console.log("longestSprite", longestSprite);
    if (requireAll) {
      _console.assertWithError(
        longestSprite,
        `couldn't find sprite with name prefixing "${substring}"`,
      );
    }

    if (longestSprite) {
      sprites.push(longestSprite);
      substring = substring.substring(longestSprite!.name.length);
    } else {
      substring = substring.substring(1);
    }
    //_console.log("new substring", substring);
  }

  //_console.log(`string "${string}" to sprites`, sprites);
  return sprites;
}

export function getReferencedSprites(
  sprite: DisplaySprite,
  spriteSheet: DisplaySpriteSheet,
) {
  const sprites: DisplaySprite[] = [];
  sprite.commands
    .filter((command) => command.type == "drawSprite")
    .map((command) => command.spriteIndex)
    .map((spriteIndex) => spriteSheet.sprites[spriteIndex])
    .forEach((_sprite) => {
      if (!sprites.includes(_sprite)) {
        sprites.push(_sprite);
        sprites.push(...getReferencedSprites(_sprite, spriteSheet));
      }
    });
  _console.log("referencedSprites", sprite, sprites);
  return sprites;
}
export function reduceSpriteSheet(
  spriteSheet: DisplaySpriteSheet,
  spriteNames: string | string[],
  requireAll = false,
) {
  const reducedSpriteSheet = Object.assign({}, spriteSheet);
  if (!(spriteNames instanceof Array)) {
    spriteNames = stringToSprites(spriteNames, spriteSheet, requireAll).map(
      (sprite) => sprite.name,
    );
  }
  _console.log("reducingSpriteSheet", spriteSheet, spriteNames);
  reducedSpriteSheet.sprites = [];
  spriteSheet.sprites.forEach((sprite) => {
    if (spriteNames.includes(sprite.name)) {
      reducedSpriteSheet.sprites.push(sprite);
      reducedSpriteSheet.sprites.push(
        ...getReferencedSprites(sprite, spriteSheet),
      );
    }
  });
  _console.log("reducedSpriteSheet", reducedSpriteSheet);
  return reducedSpriteSheet;
}

export function stringToSpriteLines(
  string: string,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  requireAll = false,
  maxLineBreadth = Infinity,
  separators = [" "],
): DisplaySpriteLines {
  _console.log("stringToSpriteLines", string);
  const isSpritesDirectionHorizontal = isDirectionHorizontal(
    contextState.spritesDirection,
  );
  const isSpritesLineDirectionHorizontal = isDirectionHorizontal(
    contextState.spritesLineDirection,
  );
  const areSpritesDirectionsOrthogonal =
    isSpritesDirectionHorizontal != isSpritesLineDirectionHorizontal;

  const lineStrings = string.split("\n");
  let lineBreadth = 0;

  if (isSpritesDirectionHorizontal) {
    maxLineBreadth /= contextState.spriteScaleX;
  } else {
    maxLineBreadth /= contextState.spriteScaleY;
  }

  const sprites: {
    sprite: DisplaySprite;
    spriteSheet: DisplaySpriteSheet;
  }[][] = [];
  let latestSeparatorIndex = -1;
  let latestSeparator: string | undefined;
  let latestSeparatorLineBreadth: number | undefined;
  let latestSeparatorBreadth: number | undefined;
  const spritesLineIndices: number[][] = [];

  lineStrings.forEach((lineString) => {
    sprites.push([]);
    spritesLineIndices.push([]);
    const i = sprites.length - 1;
    if (areSpritesDirectionsOrthogonal) {
      lineBreadth = 0;
    } else {
      lineBreadth += contextState.spritesLineSpacing;
    }

    let lineSubstring = lineString;
    while (lineSubstring.length > 0) {
      let longestSprite: DisplaySprite | undefined;
      let longestSpriteSheet: DisplaySpriteSheet | undefined;
      for (let spriteSheetName in spriteSheets) {
        const spriteSheet = spriteSheets[spriteSheetName];
        spriteSheet.sprites.forEach((sprite) => {
          if (lineSubstring.startsWith(sprite.name)) {
            if (
              !longestSprite ||
              sprite.name.length > longestSprite.name.length
            ) {
              longestSprite = sprite;
              longestSpriteSheet = spriteSheet;
            }
          }
        });
      }
      //_console.log("longestSprite", longestSprite);
      if (requireAll) {
        _console.assertWithError(
          longestSprite,
          `couldn't find sprite with name prefixing "${lineSubstring}"`,
        );
      }

      if (longestSprite && longestSpriteSheet) {
        const isSeparator =
          separators.length > 0
            ? separators.includes(longestSprite.name)
            : true;

        sprites[i].push({
          sprite: longestSprite,
          spriteSheet: longestSpriteSheet,
        });

        // _console.log({
        //   name: longestSprite!.name,
        //   isSeparator,
        //   lineBreadth,
        //   latestSeparatorIndex,
        //   latestSeparatorLineBreadth,
        //   latestSeparator,
        //   index: sprites[i].length - 1,
        // });

        let newLineBreadth = lineBreadth;
        const longestSpriteBreadth = isSpritesDirectionHorizontal
          ? longestSprite.width
          : longestSprite.height;
        newLineBreadth += longestSpriteBreadth;
        newLineBreadth += contextState.spritesSpacing;
        if (newLineBreadth >= maxLineBreadth) {
          if (isSeparator) {
            if (longestSprite.name.trim().length == 0) {
              sprites[i].pop();
            }
            spritesLineIndices[i].push(sprites[i].length);
            lineBreadth = 0;
          } else {
            if (latestSeparatorIndex != -1) {
              if (latestSeparator!.trim().length == 0) {
                sprites[i].splice(latestSeparatorIndex, 1);
                lineBreadth -= latestSeparatorBreadth!;
                latestSeparatorIndex;
              }
              spritesLineIndices[i].push(latestSeparatorIndex);
              lineBreadth = newLineBreadth - latestSeparatorLineBreadth!;
            } else {
              spritesLineIndices[i].push(sprites[i].length - 1);
              lineBreadth = 0;
            }
          }
          latestSeparatorIndex = -1;
          latestSeparator = undefined;
        } else {
          lineBreadth = newLineBreadth;

          if (isSeparator) {
            latestSeparator = longestSprite.name;
            latestSeparatorIndex = sprites[i].length - 1;
            //_console.log({ latestSeparatorIndex });
            latestSeparatorLineBreadth = lineBreadth;
            latestSeparatorBreadth = longestSpriteBreadth;
          }
        }

        lineSubstring = lineSubstring.substring(longestSprite!.name.length);
      } else {
        lineSubstring = lineSubstring.substring(1);
      }
    }
  });

  const spriteLines: DisplaySpriteLine[] = [];
  sprites.forEach((_sprites, i) => {
    let spriteLine: DisplaySpriteLine = [];
    spriteLines.push(spriteLine);

    let spriteSubLine: DisplaySpriteSubLine | undefined;

    _sprites.forEach(({ sprite, spriteSheet }, index) => {
      if (spritesLineIndices[i].includes(index)) {
        spriteLine = [];
        spriteLines.push(spriteLine);
        spriteSubLine = undefined;
      }

      if (!spriteSubLine || spriteSubLine.spriteSheetName != spriteSheet.name) {
        spriteSubLine = {
          spriteSheetName: spriteSheet.name,
          spriteNames: [],
        };
        spriteLine.push(spriteSubLine);
      }
      spriteSubLine.spriteNames.push(sprite.name);
    });
  });
  _console.log(`spriteLines for "${string}"`, spriteLines);
  return spriteLines;
}

export function getFontMaxHeight(font: Font, fontSize: number) {
  const scale = (1 / font.unitsPerEm) * fontSize;
  const maxHeight = (font.ascender - font.descender) * scale;
  _console.log({ font: font.getEnglishName("fullName"), maxHeight, fontSize });
  return maxHeight;
}
export function getMaxSpriteSheetSize(spriteSheet: DisplaySpriteSheet) {
  const size: DisplaySize = { width: 0, height: 0 };
  spriteSheet.sprites.forEach((sprite) => {
    size.width = Math.max(size.width, sprite.width);
    size.height = Math.max(size.height, sprite.height);
  });
  return size;
}

export function assertValidSpriteLines(
  displayManager: DisplayManagerInterface,
  spriteLines: DisplaySpriteLines,
) {
  spriteLines.forEach((spriteLine) => {
    spriteLine.forEach((spriteSubLine) => {
      const { spriteSheetName, spriteNames } = spriteSubLine;
      displayManager.assertLoadedSpriteSheet(spriteSheetName);
      const spriteSheet = displayManager.spriteSheets[spriteSheetName];
      spriteNames.forEach((spriteName) => {
        const sprite = spriteSheet.sprites.find(
          (sprite) => sprite.name == spriteName,
        );
        _console.assertWithError(
          sprite,
          `no sprite with name "${spriteName}" found in spriteSheet "${spriteSheetName}"`,
        );
      });
    });
  });
}

export function getExpandedSpriteLines(
  spriteLines: DisplaySpriteLines,
  spriteSheets: Record<string, DisplaySpriteSheet>,
) {
  const expandedSpritesLines: DisplaySprite[][] = [];

  spriteLines.forEach((spriteLine) => {
    const _spritesLine: DisplaySprite[] = [];

    spriteLine.forEach(({ spriteSheetName, spriteNames }) => {
      const spriteSheet = spriteSheets[spriteSheetName];
      _console.assertWithError(
        spriteSheet,
        `no spriteSheet found with name "${spriteSheetName}"`,
      );

      spriteNames.forEach((spriteName) => {
        const sprite = spriteSheet.sprites.find(
          (sprite) => sprite.name == spriteName,
        )!;
        _console.assertWithError(
          sprite,
          `no sprite found with name "${spriteName} in "${spriteSheetName}" spriteSheet`,
        );
        _spritesLine.push(sprite);
      });
    });
    expandedSpritesLines.push(_spritesLine);
  });
  return expandedSpritesLines;
}

export function getExpandedSpriteLinesSize(
  expandedSpritesLines: DisplaySprite[][],
  contextState: DisplayContextState,
) {
  const localSize = { width: 0, height: 0 };

  const isSpritesDirectionHorizontal = isDirectionHorizontal(
    contextState.spritesDirection,
  );
  const isSpritesLineDirectionHorizontal = isDirectionHorizontal(
    contextState.spritesLineDirection,
  );

  const areSpritesDirectionsOrthogonal =
    isSpritesDirectionHorizontal != isSpritesLineDirectionHorizontal;

  const breadthSizeKey = isSpritesDirectionHorizontal ? "width" : "height";
  const depthSizeKey = isSpritesLineDirectionHorizontal ? "width" : "height";

  if (!areSpritesDirectionsOrthogonal) {
    if (isSpritesDirectionHorizontal) {
      localSize.height += contextState.spritesLineHeight;
    } else {
      localSize.width += contextState.spritesLineHeight;
    }
  }

  const lineBreadths: number[] = [];

  expandedSpritesLines.forEach((expandedSpriteLine, lineIndex) => {
    let spritesLineBreadth = 0;

    expandedSpriteLine.forEach((sprite) => {
      spritesLineBreadth += isSpritesDirectionHorizontal
        ? sprite.width
        : sprite.height;
      spritesLineBreadth += contextState.spritesSpacing;
    });
    spritesLineBreadth -= contextState.spritesSpacing;

    if (areSpritesDirectionsOrthogonal) {
      localSize[breadthSizeKey] = Math.max(
        localSize[breadthSizeKey],
        spritesLineBreadth,
      );

      localSize[depthSizeKey] += contextState.spritesLineHeight;
    } else {
      localSize[breadthSizeKey] += spritesLineBreadth;
    }

    localSize[depthSizeKey] += contextState.spritesLineSpacing;

    // _console.log({
    //   lineIndex,
    //   spritesBreadth: spritesSize[breadthSizeKey],
    //   spritesDepth: spritesSize[depthSizeKey],
    // });

    lineBreadths.push(spritesLineBreadth);
  });
  localSize[depthSizeKey] -= contextState.spritesLineSpacing;

  // _console.log({
  //   spritesWidth: spritesSize.width,
  //   spritesHeight: spritesSize.height,
  // });

  const spritesScaledWidth =
    localSize.width * Math.abs(contextState.spriteScaleX);
  const spritesScaledHeight =
    localSize.height * Math.abs(contextState.spriteScaleY);

  const size: DisplaySize = {
    width: spritesScaledWidth,
    height: spritesScaledHeight,
  };

  // _console.log("localSize", localSize);
  // _console.log("size", size);
  // _console.log("lineBreadths", lineBreadths);

  return { localSize, size, lineBreadths };
}

export function getSpriteLinesMetrics(
  spriteLines: DisplaySpriteLines,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
) {
  const expandedSpritesLines = getExpandedSpriteLines(
    spriteLines,
    spriteSheets,
  );
  return {
    expandedSpritesLines,
    numberOfLines: expandedSpritesLines.length,
    ...getExpandedSpriteLinesSize(expandedSpritesLines, contextState),
  };
}

export type DisplaySpriteLinesMetrics = {
  localSize: DisplaySize;
  size: DisplaySize;
  lineBreadths: number[];
  expandedSpritesLines: DisplaySprite[][];
  numberOfLines: number;
};
export function stringToSpriteLinesMetrics(
  string: string,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  requireAll?: boolean,
  maxLineBreadth?: number,
  separators?: string[],
): DisplaySpriteLinesMetrics {
  return getSpriteLinesMetrics(
    stringToSpriteLines(
      string,
      spriteSheets,
      contextState,
      requireAll,
      maxLineBreadth,
      separators,
    ),
    spriteSheets,
    contextState,
  );
}

export function spriteLinesToSerializedLines(
  displayManager: DisplayManagerInterface,
  spriteLines: DisplaySpriteLines,
) {
  const spriteSerializedLines: DisplaySpriteSerializedLines = [];
  spriteLines.forEach((spriteLine) => {
    const serializedLine: DisplaySpriteSerializedLine = [];
    spriteLine.forEach((spriteSubLine) => {
      displayManager.assertLoadedSpriteSheet(spriteSubLine.spriteSheetName);
      const spriteSheet =
        displayManager.spriteSheets[spriteSubLine.spriteSheetName];
      const spriteSheetIndex =
        displayManager.spriteSheetIndices[spriteSheet.name];
      const serializedSubLine: DisplaySpriteSerializedSubLine = {
        spriteSheetIndex,
        spriteIndices: [],
      };
      spriteSubLine.spriteNames.forEach((spriteName) => {
        let spriteIndex = spriteSheet.sprites.findIndex(
          (sprite) => sprite.name == spriteName,
        );
        _console.assertWithError(
          spriteIndex != -1,
          `sprite "${spriteName}" not found`,
        );
        spriteIndex = spriteIndex!;
        serializedSubLine.spriteIndices.push(spriteIndex);
      });
      serializedLine.push(serializedSubLine);
    });
    spriteSerializedLines.push(serializedLine);
  });
  _console.log("spriteSerializedLines", spriteSerializedLines);
  return spriteSerializedLines;
}

export function verifySpriteSheet(spriteSheet: DisplaySpriteSheet) {
  _console.assertRangeWithError(
    "spriteSheet.sprites.length",
    spriteSheet.sprites.length,
    1,
    255,
  );
}
