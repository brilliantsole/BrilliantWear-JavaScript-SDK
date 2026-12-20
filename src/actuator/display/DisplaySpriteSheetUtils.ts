import {
  DisplayBezierCurve,
  DisplayBitmap,
  DisplaySize,
} from "./DisplayManager.ts";
import { concatenateArrayBuffers } from "../../utils/ArrayBufferUtils.ts";
import { stringToRGB, rgbToHex } from "../../utils/ColorUtils.ts";
import { createConsole } from "../../utils/Console.ts";
import {
  DisplayContextCommand,
  parseDisplayContextCommands,
  serializeDisplayContextCommands,
} from "./DisplayContextCommand.ts";
import { DisplayManagerInterface } from "./DisplayManagerInterface.ts";
import type * as OpenType from "opentype.js";
import type { Glyph, Font } from "opentype.js";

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
import { createCanvas } from "../../utils/CanvasUtils.ts";
import {
  setFontData,
  shapeRange,
  canShapeFont,
  type DisplayShapedRun,
} from "./DisplayShaping.ts";
import RangeHelper from "../../utils/RangeHelper.ts";
import { Vector2 } from "../../utils/MathUtils.ts";
import { simplifyCurves } from "./PathUtils.ts";
import {
  DisplayContextState,
  isDirectionHorizontal,
  isDirectionPositive,
} from "./DisplayContextState.ts";
import { classifySubpath, doCurvesCrossThemselves } from "./SvgUtils.ts";
import { removePathOverlaps } from "./DisplayOverlaps.ts";
import {
  getDefaultSingleLineWidth,
  getSingleLineGlyphCommands,
  getSingleLineMaxRadius,
  isSingleLineFont,
  isSvgFontData,
  parseSvgFont,
} from "./SingleLineFontUtils.ts";
import { removeRedundantCharacters, removeSubstrings } from "../../utils/stringUtils.ts";
import { textDecoder, textEncoder } from "../../utils/Text.ts";

const _console = createConsole("DisplaySpriteSheetUtils", { log: false });

/** offset in unscaled sprite pixels: `along` the sprites direction, `across` toward the next line */
export type DisplaySpriteOffset = { along?: number; across?: number };
/**
 * moves the cursor for the rest of the line (e.g. kerning, or a baseline shift with `across`).
 * A number is an `along` offset: negative pulls the next sprites closer
 */
export type DisplaySpriteShiftOp = { shift: number | DisplaySpriteOffset };
/**
 * draws the next sprite centered over the previous sprite without advancing (like a combining sprite),
 * optionally offset - e.g. to place a diacritic by hand
 */
export type DisplaySpriteAttachOp = { attach: true | DisplaySpriteOffset };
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

export const spriteHeaderLength = 2 * 2; // width, height
/** top bit of a sprite's serialized width marks it as combining */
export const spriteCombiningFlag = 0x8000;
export const spriteWidthMask = 0x7fff;
/** top bit of a sprite's serialized height: overhangLeft u8 and overhangRight u8 follow it */
export const spriteOverhangFlag = 0x8000;
export const spriteHeightMask = 0x7fff;
/** the overhang a sprite has before and after it along the sprites direction (only left and right have any) */
export function getSpriteOverhangs(sprite: DisplaySprite, contextState: DisplayContextState) {
  if (!isDirectionHorizontal(contextState.spritesDirection)) {
    return { before: 0, after: 0 };
  }
  const left = sprite.overhangLeft ?? 0;
  const right = sprite.overhangRight ?? 0;
  return isDirectionPositive(contextState.spritesDirection)
    ? { before: left, after: right }
    : { before: right, after: left };
}

// drawSprites ops (must match the firmware): a sprite index of 255 is followed by an op byte
//   1sssssss            shift along by a signed 7-bit value
//   0000 f a x w ...    w: int16 values, x: across value, a: along value, f: attach (next sprite only)
export const spriteOpIndex = 255;
const spriteOpShortShift = 0x80;
const spriteOpInt16 = 0x01;
const spriteOpAcross = 0x02;
const spriteOpAlong = 0x04;
const spriteOpAttach = 0x08;
const spriteOpReserved = 0x70;

export function isSpriteOp(entry: unknown): entry is DisplaySpriteOp {
  return (
    typeof entry == "object" &&
    entry != null &&
    ("shift" in entry || "attach" in entry)
  );
}
export type DisplayResolvedSpriteOp = {
  attach: boolean;
  along: number;
  across: number;
};
/** normalizes an op into integer along/across offsets */
export function resolveSpriteOp(op: DisplaySpriteOp): DisplayResolvedSpriteOp {
  const attach = "attach" in op;
  const value = attach
    ? (op as DisplaySpriteAttachOp).attach
    : (op as DisplaySpriteShiftOp).shift;
  let along = 0;
  let across = 0;
  if (typeof value == "number") {
    along = value;
  } else if (typeof value == "object" && value != null) {
    along = value.along ?? 0;
    across = value.across ?? 0;
  }
  return { attach, along: Math.round(along), across: Math.round(across) };
}
/** the bytes for an op, including the leading 255 */
export function serializeSpriteOp(op: DisplaySpriteOp): number[] {
  const { attach, along, across } = resolveSpriteOp(op);
  if (!attach && across == 0 && along >= -64 && along <= 63) {
    return [spriteOpIndex, spriteOpShortShift | (along & 0x7f)];
  }
  const isInt16 = [along, across].some((value) => value < -128 || value > 127);
  let flags = 0;
  if (attach) flags |= spriteOpAttach;
  if (along != 0) flags |= spriteOpAlong;
  if (across != 0) flags |= spriteOpAcross;
  if (isInt16) flags |= spriteOpInt16;
  const bytes = [spriteOpIndex, flags];
  const pushValue = (value: number) => {
    if (isInt16) {
      const clamped = Math.max(-32768, Math.min(32767, value)) & 0xffff;
      bytes.push(clamped & 0xff, clamped >> 8); // little-endian
    } else {
      bytes.push(value & 0xff);
    }
  };
  if (along != 0) pushValue(along);
  if (across != 0) pushValue(across);
  return bytes;
}
/** parses an op after its leading 255 */
export function parseSpriteOp(
  dataView: DataView,
  offset: number,
): { op: DisplaySpriteOp; offset: number } {
  const flags = dataView.getUint8(offset++);
  if (flags & spriteOpShortShift) {
    const along = ((flags << 25) >> 25) | 0; // sign-extend 7 bits
    return { op: { shift: along }, offset };
  }
  _console.assertWithError(
    (flags & spriteOpReserved) == 0,
    `invalid sprite op 0x${flags.toString(16)}`,
  );
  const isInt16 = (flags & spriteOpInt16) != 0;
  const readValue = () => {
    let value: number;
    if (isInt16) {
      value = dataView.getInt16(offset, true);
      offset += 2;
    } else {
      value = dataView.getInt8(offset);
      offset += 1;
    }
    return value;
  };
  const along = flags & spriteOpAlong ? readValue() : 0;
  const across = flags & spriteOpAcross ? readValue() : 0;
  const offsetValue: DisplaySpriteOffset = {};
  if (along != 0) offsetValue.along = along;
  if (across != 0) offsetValue.across = across;
  const hasOffset = along != 0 || across != 0;
  const op: DisplaySpriteOp =
    flags & spriteOpAttach
      ? { attach: hasOffset ? offsetValue : true }
      : { shift: across == 0 ? along : offsetValue };
  return { op, offset };
}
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

  const headerDataView = includeHeader
    ? serializeSpriteSheetHeader(spriteSheet)
    : undefined;

  const numberOfSprites = sprites.length;
  const numberOfSpritesDataView = new DataView(new ArrayBuffer(1));
  numberOfSpritesDataView.setUint8(0, numberOfSprites);

  const spritePayloads = sprites.map((sprite, spriteIndex) => {
    const commandsData = serializeDisplayContextCommands(
      displayManager,
      sprite.commands,
    );
    const overhangLeft = Math.max(0, Math.min(255, Math.round(sprite.overhangLeft ?? 0)));
    const overhangRight = Math.max(0, Math.min(255, Math.round(sprite.overhangRight ?? 0)));
    const hasOverhang = overhangLeft > 0 || overhangRight > 0;
    const dataView = new DataView(new ArrayBuffer(spriteHeaderLength + (hasOverhang ? 2 : 0)));
    _console.assertWithError(
      sprite.width <= spriteWidthMask,
      `sprite "${sprite.name}" width ${sprite.width} exceeds ${spriteWidthMask}`,
    );
    _console.assertWithError(
      sprite.height <= spriteHeightMask,
      `sprite "${sprite.name}" height ${sprite.height} exceeds ${spriteHeightMask}`,
    );
    dataView.setUint16(
      0,
      (sprite.width & spriteWidthMask) |
        (sprite.combining ? spriteCombiningFlag : 0),
      true,
    );
    dataView.setUint16(2, (sprite.height & spriteHeightMask) | (hasOverhang ? spriteOverhangFlag : 0), true);
    if (hasOverhang) {
      dataView.setUint8(4, overhangLeft);
      dataView.setUint8(5, overhangRight);
    }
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
  let header: ParsedSpriteSheetHeader | undefined;
  if (includesHeader) {
    header = parseSpriteSheetHeader(dataView);
    name = header.name ?? name;
    spriteNames.push(...header.spriteNames);
    offset = header.headerLength;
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
    const rawWidth = dataView.getUint16(
      spriteOffset + spriteDataViewOffset,
      true,
    );
    const width = rawWidth & spriteWidthMask;
    const combining = (rawWidth & spriteCombiningFlag) != 0;
    spriteDataViewOffset += 2;
    const rawHeight = dataView.getUint16(
      spriteOffset + spriteDataViewOffset,
      true,
    );
    const height = rawHeight & spriteHeightMask;
    spriteDataViewOffset += 2;
    let overhangLeft = 0;
    let overhangRight = 0;
    if (rawHeight & spriteOverhangFlag) {
      overhangLeft = dataView.getUint8(spriteOffset + spriteDataViewOffset++);
      overhangRight = dataView.getUint8(spriteOffset + spriteDataViewOffset++);
    }
    _console.log({
      width,
      height,
    });

    const nextSpriteOffset = isLast
      ? dataView.byteLength
      : dataView.getUint16(offset, true) + baseOffset;
    const commandsDataByteLength =
      nextSpriteOffset - spriteOffset - spriteDataViewOffset;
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
    if (combining) {
      sprite.combining = true;
    }
    if (overhangLeft) sprite.overhangLeft = overhangLeft;
    if (overhangRight) sprite.overhangRight = overhangRight;
    sprites.push(sprite);
  }

  _console.assertTypeWithError(name, "string");
  name = name!;

  const spriteSheet: DisplaySpriteSheet = {
    name,
    sprites,
  };
  if (header) {
    applySpriteSheetHeader(spriteSheet, header);
  }
  _console.log("parsedSpriteSheet", spriteSheet);
  return spriteSheet;
}

// THE HEADER
// What a sprite sheet carries besides its sprites' commands, for clients and servers passing sheets between them
// (eg an iframe and its parent window), so the receiver has the whole sheet. Devices never get it (the file transfer
// strips it): they only need the sprites.
//
// [headerLength u16, nameLength u16, name, numberOfSprites u8, ...nameOffsets u16 (one more than sprites: the last
//  is where the names end), ...names, flags u8, ...sections (each only if its flag is set)]
//   metrics:      ascent, descent, lineHeight, markRaise as float64 (markRaise NaN if not set)
//   sprite flags: a byte per sprite (bit 0: markAbove, bit 1: tall)
//   kerning:      numberOfPairs u16, ...[leftSpriteIndex u8, rightSpriteIndex u8, value int16 (hundredths of a px)]
//   palettes:     numberOfPalettes u8, ...[nameLength u8, name, numberOfColors u8, ...[r, g, b] u8,
//                 hasOpacities u8, ...opacity float32 (if hasOpacities)]
// Offsets are from the start of the header. Strings are UTF-8.

const spriteSheetHeaderFlags = {
  metrics: 1 << 0,
  spriteFlags: 1 << 1,
  kerning: 1 << 2,
  palettes: 1 << 3,
};
const spriteHeaderFlags = { markAbove: 1 << 0, tall: 1 << 1 };

type ParsedSpriteSheetHeader = {
  headerLength: number;
  name?: string;
  spriteNames: string[];
  metrics?: DisplaySpriteSheetMetrics;
  spriteFlags?: number[];
  kerning?: [number, number, number][];
  palettes?: DisplaySpriteSheetPalette[];
};

function serializeSpriteSheetHeader(spriteSheet: DisplaySpriteSheet) {
  const { name, sprites, metrics, kerning, palettes } = spriteSheet;
  const bytes: number[] = [];
  const u8 = (value: number) => bytes.push(value & 0xff);
  const u16 = (value: number) => bytes.push(value & 0xff, (value >> 8) & 0xff);
  const int16 = (value: number) => u16(value < 0 ? value + 0x10000 : value);
  const float = (value: number, length: 4 | 8) => {
    const dataView = new DataView(new ArrayBuffer(length));
    if (length == 4) dataView.setFloat32(0, value, true);
    else dataView.setFloat64(0, value, true);
    bytes.push(...new Uint8Array(dataView.buffer));
  };
  const text = (value: string) => Array.from(textEncoder.encode(value));

  // name and sprite names
  const encodedName = text(name);
  const encodedSpriteNames = sprites.map((sprite) => text(sprite.name));
  _console.assertRangeWithError("numberOfSprites", sprites.length, 0, 255);
  u16(0); // headerLength, set at the end
  u16(encodedName.length);
  bytes.push(...encodedName);
  u8(sprites.length);
  let nameOffset = bytes.length + 2 * (sprites.length + 1);
  for (const encodedSpriteName of encodedSpriteNames) {
    u16(nameOffset);
    nameOffset += encodedSpriteName.length;
  }
  u16(nameOffset); // where the names end
  for (const encodedSpriteName of encodedSpriteNames) bytes.push(...encodedSpriteName);

  // the rest
  const spriteIndices = new Map(sprites.map((sprite, index) => [sprite.name, index]));
  const kerningPairs: [number, number, number][] = [];
  for (const [left, rights] of Object.entries(kerning ?? {})) {
    for (const [right, value] of Object.entries(rights)) {
      const leftIndex = spriteIndices.get(left);
      const rightIndex = spriteIndices.get(right);
      if (leftIndex == undefined || rightIndex == undefined) continue;
      kerningPairs.push([leftIndex, rightIndex, Math.round(value * 100)]);
    }
  }
  const spriteFlags = sprites.map(
    (sprite) => (sprite.markAbove ? spriteHeaderFlags.markAbove : 0) | (sprite.tall ? spriteHeaderFlags.tall : 0),
  );
  const hasSpriteFlags = spriteFlags.some(Boolean);
  let flags = 0;
  if (metrics) flags |= spriteSheetHeaderFlags.metrics;
  if (hasSpriteFlags) flags |= spriteSheetHeaderFlags.spriteFlags;
  if (kerningPairs.length) flags |= spriteSheetHeaderFlags.kerning;
  if (palettes?.length) flags |= spriteSheetHeaderFlags.palettes;
  u8(flags);

  if (metrics) {
    float(metrics.ascent, 8);
    float(metrics.descent, 8);
    float(metrics.lineHeight, 8);
    float(metrics.markRaise ?? NaN, 8);
  }
  if (hasSpriteFlags) {
    spriteFlags.forEach(u8);
  }
  if (kerningPairs.length) {
    _console.assertRangeWithError("kerning pairs", kerningPairs.length, 0, 0xffff);
    u16(kerningPairs.length);
    for (const [leftIndex, rightIndex, value] of kerningPairs) {
      u8(leftIndex);
      u8(rightIndex);
      int16(value);
    }
  }
  if (palettes?.length) {
    _console.assertRangeWithError("palettes", palettes.length, 0, 255);
    u8(palettes.length);
    for (const palette of palettes) {
      const encodedPaletteName = text(palette.name);
      _console.assertRangeWithError("palette name length", encodedPaletteName.length, 0, 255);
      u8(encodedPaletteName.length);
      bytes.push(...encodedPaletteName);
      u8(palette.numberOfColors);
      for (let index = 0; index < palette.numberOfColors; index++) {
        const color = palette.colors[index] ?? "#000000";
        const { r, g, b } = stringToRGB(color);
        u8(r);
        u8(g);
        u8(b);
      }
      u8(palette.opacities ? 1 : 0);
      if (palette.opacities) {
        for (let index = 0; index < palette.numberOfColors; index++) {
          float(palette.opacities[index] ?? 1, 4);
        }
      }
    }
  }

  _console.assertWithError(
    bytes.length <= 0xffff,
    `the sprite sheet's header is too large (${bytes.length} bytes, max 65535): fewer sprites or kerning pairs`,
  );
  bytes[0] = bytes.length & 0xff;
  bytes[1] = (bytes.length >> 8) & 0xff;
  return new DataView(Uint8Array.from(bytes).buffer);
}

function parseSpriteSheetHeader(
  dataView: DataView<ArrayBuffer>,
): ParsedSpriteSheetHeader {
  const headerLength = dataView.getUint16(0, true);
  const header: ParsedSpriteSheetHeader = { headerLength, spriteNames: [] };
  if (headerLength <= 2) {
    _console.log("spriteSheet doesn't contain any metadata");
    return header;
  }
  let offset = 2;
  const text = (start: number, end: number) =>
    textDecoder.decode(dataView.buffer.slice(start, end));

  const nameLength = dataView.getUint16(offset, true);
  offset += 2;
  header.name = text(offset, offset + nameLength);
  offset += nameLength;

  const numberOfSprites = dataView.getUint8(offset++);
  const nameOffsets: number[] = [];
  for (let index = 0; index <= numberOfSprites; index++) {
    nameOffsets.push(dataView.getUint16(offset, true));
    offset += 2;
  }
  for (let index = 0; index < numberOfSprites; index++) {
    header.spriteNames.push(text(nameOffsets[index], nameOffsets[index + 1]));
  }
  offset = nameOffsets[numberOfSprites];

  const flags = dataView.getUint8(offset++);
  if (flags & spriteSheetHeaderFlags.metrics) {
    const values = [0, 1, 2, 3].map((index) => dataView.getFloat64(offset + index * 8, true));
    offset += 4 * 8;
    const [ascent, descent, lineHeight, markRaise] = values;
    header.metrics = { ascent, descent, lineHeight };
    if (!Number.isNaN(markRaise)) {
      header.metrics.markRaise = markRaise;
    }
  }
  if (flags & spriteSheetHeaderFlags.spriteFlags) {
    header.spriteFlags = [];
    for (let index = 0; index < numberOfSprites; index++) {
      header.spriteFlags.push(dataView.getUint8(offset++));
    }
  }
  if (flags & spriteSheetHeaderFlags.kerning) {
    const numberOfPairs = dataView.getUint16(offset, true);
    offset += 2;
    header.kerning = [];
    for (let index = 0; index < numberOfPairs; index++) {
      const leftIndex = dataView.getUint8(offset++);
      const rightIndex = dataView.getUint8(offset++);
      const value = dataView.getInt16(offset, true) / 100;
      offset += 2;
      header.kerning.push([leftIndex, rightIndex, value]);
    }
  }
  if (flags & spriteSheetHeaderFlags.palettes) {
    const numberOfPalettes = dataView.getUint8(offset++);
    header.palettes = [];
    for (let index = 0; index < numberOfPalettes; index++) {
      const paletteNameLength = dataView.getUint8(offset++);
      const paletteName = text(offset, offset + paletteNameLength);
      offset += paletteNameLength;
      const numberOfColors = dataView.getUint8(offset++);
      const colors: string[] = [];
      for (let colorIndex = 0; colorIndex < numberOfColors; colorIndex++) {
        colors.push(
          rgbToHex({
            r: dataView.getUint8(offset),
            g: dataView.getUint8(offset + 1),
            b: dataView.getUint8(offset + 2),
          }),
        );
        offset += 3;
      }
      const palette: DisplaySpriteSheetPalette = {
        name: paletteName,
        numberOfColors,
        colors,
      };
      if (dataView.getUint8(offset++)) {
        palette.opacities = [];
        for (let colorIndex = 0; colorIndex < numberOfColors; colorIndex++) {
          palette.opacities.push(dataView.getFloat32(offset, true));
          offset += 4;
        }
      }
      header.palettes.push(palette);
    }
  }
  _console.log("parsed spriteSheet header", header);
  return header;
}

/** the header's metrics, sprite flags, kerning and palettes, onto the parsed sheet */
function applySpriteSheetHeader(
  spriteSheet: DisplaySpriteSheet,
  header: ParsedSpriteSheetHeader,
) {
  if (header.metrics) {
    spriteSheet.metrics = header.metrics;
  }
  header.spriteFlags?.forEach((flags, index) => {
    const sprite = spriteSheet.sprites[index];
    if (!sprite) return;
    if (flags & spriteHeaderFlags.markAbove) sprite.markAbove = true;
    if (flags & spriteHeaderFlags.tall) sprite.tall = true;
  });
  if (header.kerning) {
    const kerning: DisplaySpriteSheetKerning = {};
    for (const [leftIndex, rightIndex, value] of header.kerning) {
      const left = spriteSheet.sprites[leftIndex]?.name;
      const right = spriteSheet.sprites[rightIndex]?.name;
      if (left == undefined || right == undefined) continue;
      (kerning[left] ??= {})[right] = value;
    }
    spriteSheet.kerning = kerning;
  }
  if (header.palettes) {
    spriteSheet.palettes = header.palettes;
  }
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
  diacritics: "decomposed",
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
    kerning: o.kerning ?? false,
    joining: o.joining ?? true,
    diacritics: o.diacritics ?? d.diacritics!,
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
    isLineWidthSet: o.lineWidth != undefined || o.strokeWidth != undefined,
    taper: o.taper ?? 0,
    nibAngle: o.nibAngle,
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

// JOINING (Arabic script): letters take an isolated, initial, medial or final form depending on their neighbors

export type DisplayJoiningForm = "isol" | "init" | "medi" | "fina";
/** Unicode joining types: D joins both sides, R only to the previous letter, C causes joining, T is skipped over */
type JoiningType = "D" | "R" | "C" | "T" | "U";
// from Unicode's ArabicShaping.txt (the Arabic blocks)
const rightJoiningRanges: [number, number][] = [
  [0x0622, 0x0625], [0x0627, 0x0627], [0x0629, 0x0629], [0x062f, 0x0632], [0x0648, 0x0648],
  [0x0671, 0x0673], [0x0675, 0x0677], [0x0688, 0x0699], [0x06c0, 0x06c0], [0x06c3, 0x06cb],
  [0x06cd, 0x06cd], [0x06cf, 0x06cf], [0x06d2, 0x06d3], [0x06d5, 0x06d5], [0x06ee, 0x06ef],
  [0x0759, 0x075b], [0x076b, 0x076c], [0x0771, 0x0771], [0x0773, 0x0774], [0x0778, 0x0779],
  [0x08aa, 0x08ac], [0x08ae, 0x08ae], [0x08b1, 0x08b2], [0x08b9, 0x08b9],
];
const dualJoiningRanges: [number, number][] = [
  [0x0620, 0x0620], [0x0626, 0x0626], [0x0628, 0x0628], [0x062a, 0x062e], [0x0633, 0x063f],
  [0x0641, 0x0647], [0x0649, 0x064a], [0x066e, 0x066f], [0x0678, 0x0687], [0x069a, 0x06bf],
  [0x06c1, 0x06c2], [0x06cc, 0x06cc], [0x06ce, 0x06ce], [0x06d0, 0x06d1], [0x06fa, 0x06fc],
  [0x06ff, 0x06ff], [0x0750, 0x0758], [0x075c, 0x076a], [0x076d, 0x0770], [0x0772, 0x0772],
  [0x0775, 0x0777], [0x077a, 0x077f], [0x08a0, 0x08a9], [0x08af, 0x08b0], [0x08b3, 0x08b8],
  [0x08ba, 0x08c7],
];
const inRanges = (codePoint: number, ranges: [number, number][]) =>
  ranges.some(([start, end]) => codePoint >= start && codePoint <= end);
const transparentRegex = /^[\p{Mn}\p{Me}\p{Cf}]$/u;
function getJoiningType(character: string): JoiningType {
  const codePoint = character.codePointAt(0)!;
  if (codePoint == 0x0640 || codePoint == 0x200d) return "C"; // tatweel, zero-width joiner
  if (codePoint == 0x200c) return "U"; // zero-width non-joiner
  if (inRanges(codePoint, dualJoiningRanges)) return "D";
  if (inRanges(codePoint, rightJoiningRanges)) return "R";
  if (transparentRegex.test(character)) return "T";
  return "U";
}
/** a letter with joined forms (joins its neighbors) */
export function isJoiningCharacter(character: string) {
  const type = getJoiningType(character);
  return type == "D" || type == "R";
}
/** the sprite name of a letter's joined form, eg "ب.init" (the isolated form is just the letter) */
export function getJoinedFormName(name: string, form: DisplayJoiningForm) {
  return form == "isol" ? name : `${name}.${form}`;
}
/** lam + alef is drawn as one mandatory ligature (لا) */
export const lamCharacter = "\u0644";
export const alefCharacters = ["\u0622", "\u0623", "\u0625", "\u0627"];
/**
 * the form of each letter (by its index in the string) from its neighbors, like a text shaper.
 * Letters without joined forms (not Arabic script) are left out
 */
export function getJoiningForms(string: string) {
  const characters: { character: string; index: number; type: JoiningType }[] = [];
  let index = 0;
  for (const character of string) {
    characters.push({ character, index, type: getJoiningType(character) });
    index += character.length;
  }
  const forms = new Map<number, DisplayJoiningForm>();
  const joinsForward = (type: JoiningType) => type == "D" || type == "C";
  const joinsBackward = (type: JoiningType) => type == "D" || type == "R" || type == "C";
  characters.forEach(({ type, index }, i) => {
    if (type != "D" && type != "R") {
      return;
    }
    // neighbors, skipping transparent characters (vowel marks)
    let previous: JoiningType = "U";
    for (let j = i - 1; j >= 0; j--) {
      if (characters[j].type != "T") {
        previous = characters[j].type;
        break;
      }
    }
    let next: JoiningType = "U";
    for (let j = i + 1; j < characters.length; j++) {
      if (characters[j].type != "T") {
        next = characters[j].type;
        break;
      }
    }
    const joinsPrevious = joinsForward(previous) && joinsBackward(type);
    const joinsNext = type == "D" && joinsBackward(next);
    forms.set(
      index,
      joinsPrevious && joinsNext ? "medi" : joinsPrevious ? "fina" : joinsNext ? "init" : "isol",
    );
  });
  return forms;
}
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
      _console.warn(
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
const combiningMarkRegex = /^\p{M}$/u;
/** a Unicode combining mark (accents etc, U+0300-036F and others) */
export function isCombiningMark(character: string) {
  return combiningMarkRegex.test(character);
}
/**
 * marks that attach to a side of their letter rather than centered over/under it (horn, ogonek, overlays):
 * they stay part of the base letter (eg "ờ" is drawn as "ơ" + a combining grave)
 */
const sideAttachedMarks = new Set([
  "\u031B", // horn
  "\u0328", // ogonek
  "\u0334", // tilde overlay
  "\u0335", // short stroke overlay
  "\u0336", // long stroke overlay
  "\u0337", // short solidus overlay
  "\u0338", // long solidus overlay
]);
/** dotless forms, used under marks above (so "í" isn't drawn with a dot under the accent) */
export const dotlessCharacters: Record<string, string> = {
  i: "\u0131",
  j: "\u0237",
};
function getFontsGlyph(fonts: Font[], character: string) {
  for (const font of fonts) {
    const glyph = font.charToGlyph(character);
    if (glyph && glyph.index != 0) {
      return { font, glyph };
    }
  }
  return undefined;
}
function fontsHaveCharacter(fonts: Font[], character: string) {
  return getFontsGlyph(fonts, character) != undefined;
}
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
export function decomposeCharacter(
  character: string,
  fonts?: Font[],
): DecomposedCharacter | undefined {
  const parts = Array.from(character.normalize("NFD"));
  if (parts.length < 2) {
    return undefined;
  }
  const [base, ...rest] = parts;
  if (isCombiningMark(base) || !rest.every(isCombiningMark)) {
    return undefined;
  }
  if (isJoiningCharacter(base)) {
    return undefined; // joined forms are per letter (eg أ has its own forms), so they stay whole
  }
  const sideMarks = rest.filter((mark) => sideAttachedMarks.has(mark));
  const marks = rest.filter((mark) => !sideAttachedMarks.has(mark));
  if (marks.length == 0) {
    return undefined;
  }
  const composedBase = (base + sideMarks.join("")).normalize("NFC");
  if (Array.from(composedBase).length != 1) {
    return undefined;
  }
  if (
    fonts &&
    (!fontsHaveCharacter(fonts, composedBase) ||
      !marks.every((mark) => fontsHaveCharacter(fonts, mark)))
  ) {
    return undefined;
  }
  return { base: composedBase, marks };
}
/** where a combining mark goes relative to the default (centered over/under its base, at its font height) */
export type DisplayMarkPlacement = {
  /** raised this many steps (metrics.markRaise each): over tall bases, and stacked over other marks above */
  level: number;
  /** beside the previous mark above instead of over it (Vietnamese tone marks next to a circumflex) */
  side?: "left" | "right";
};
/** tone marks that go beside a circumflex rather than over it (Vietnamese: ấ ầ ẩ) */
const marksBesideCircumflex: Record<string, "left" | "right"> = {
  "\u0301": "right", // acute
  "\u0309": "right", // hook above
  "\u0300": "left", // grave
};
/** the marks above drawn so far over the current base */
export type DisplayMarkCluster = { isTall: boolean; marksAbove: string[] };
/** where the next mark goes in a cluster (and adds it to the cluster) */
export function placeMark(
  cluster: DisplayMarkCluster,
  mark: string,
  isAbove: boolean,
): DisplayMarkPlacement {
  if (!isAbove) {
    return { level: 0 };
  }
  const baseLevel = cluster.isTall ? 1 : 0;
  const previous = cluster.marksAbove.at(-1);
  let placement: DisplayMarkPlacement;
  const side = marksBesideCircumflex[mark];
  if (previous == "\u0302" && side) {
    // at the circumflex's height, beside it
    placement = { level: baseLevel + cluster.marksAbove.length - 1, side };
  } else {
    placement = { level: baseLevel + cluster.marksAbove.length };
  }
  cluster.marksAbove.push(mark);
  return placement;
}
/** the sprite name of a mark's variant, eg "\u0301.raised.right" */
export function getMarkVariantName(mark: string, { level, side }: DisplayMarkPlacement) {
  let name = mark;
  if (level > 0) {
    name += level == 1 ? ".raised" : `.raised${level}`;
  }
  if (side) {
    name += `.${side}`;
  }
  return name;
}
/** how far (px) a mark beside a circumflex is moved from center: its ink starts about where the circumflex ends */
export function getMarkSideOffset(circumflexWidth: number, markWidth: number) {
  return Math.round(circumflexWidth / 2 + markWidth / 2 - markWidth / 8);
}
/** how far (px) a mark beside a circumflex is lifted (like fonts' precomposed ấ ầ ẩ) */
export function getMarkSideLift(markRaise: number) {
  return Math.round(markRaise / 2);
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

  let string = options.characters;
  if (string) {
    string = removeRedundantCharacters(string);
    _console.log("filtered string", string);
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
    _console.warn(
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

  let string = options.characters;
  if (string) {
    string = removeRedundantCharacters(string);
    _console.log("filtered string", string);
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
    _console.log("decomposed string", string, markVariants);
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
          _console.log(`${names.join(",")} path.commands`, path.commands);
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

export function textToSprites(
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
    spriteNames = textToSprites(spriteNames, spriteSheet, requireAll).map(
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

export function textToSpriteLines(
  string: string,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  requireAll = false,
  maxLineBreadth = Infinity,
  separators = [" "],
  /** called for each character no sprite (or base + marks, or joined form) draws */
  onMissingCharacter?: (character: string) => void,
): DisplaySpriteLines {
  return textToSpriteLinesWithRanges(
    string,
    spriteSheets,
    contextState,
    requireAll,
    maxLineBreadth,
    separators,
    onMissingCharacter,
  ).spriteLines;
}

/** the part of the string a sprite line entry came from: string.slice(start, end), like a selection */
export type DisplaySpriteRange = { start: number; end: number };
/** ranges[line][subLine][entry]: the same shape as the sprite lines, each entry's range in the string */
export type DisplaySpriteLinesRanges = DisplaySpriteRange[][][];

/**
 * The original line split into clusters (a character and the combining marks after it), each composed (NFC) on its
 * own: where each cluster starts in the composed line and in the original string. Composing per cluster matches
 * composing the whole line except for rare cases (eg Hangul syllables typed as separate jamo): then the whole line is
 * one cluster
 */
function getComposedLineClusters(line: string, lineStart: number) {
  const composedLine = line.normalize("NFC");
  const clusters: { composedStart: number; start: number; end: number }[] = [];
  let composedStart = 0;
  for (const match of line.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    clusters.push({ composedStart, start: lineStart + match.index!, end: lineStart + match.index! + match[0].length });
    composedStart += match[0].normalize("NFC").length;
  }
  if (composedStart != composedLine.length) {
    return { composedLine, clusters: [{ composedStart: 0, start: lineStart, end: lineStart + line.length }] };
  }
  return { composedLine, clusters };
}

/**
 * textToSpriteLines, and where each sprite line entry came from in the string (by index, like string.slice), eg to
 * highlight part of the text. An accent drawn as its own sprite, a joined form or a kerning op gets the range of the
 * character it belongs to (so a range covers whole characters: "é" as e + ´ is one character)
 */
export function textToSpriteLinesWithRanges(
  string: string,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  requireAll = false,
  maxLineBreadth = Infinity,
  separators = [" "],
  /** called for each character no sprite (or base + marks, or joined form) draws */
  onMissingCharacter?: (character: string) => void,
): { spriteLines: DisplaySpriteLines; ranges: DisplaySpriteLinesRanges } {
  _console.log("textToSpriteLines", string);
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

  // each entry is a sprite, or an op placing the combining sprite after it
  const sprites: {
    sprite?: DisplaySprite;
    op?: DisplaySpriteOp;
    spriteSheet: DisplaySpriteSheet;
    range: DisplaySpriteRange;
  }[][] = [];
  /** the range of what's being pushed (set before each push) */
  let range: DisplaySpriteRange = { start: 0, end: 0 };
  let latestSeparatorIndex = -1;
  let latestSeparator: string | undefined;
  let latestSeparatorLineBreadth: number | undefined;
  let latestSeparatorBreadth: number | undefined;
  const spritesLineIndices: number[][] = [];

  const findSprite = (name: string) => {
    for (const spriteSheetName in spriteSheets) {
      const spriteSheet = spriteSheets[spriteSheetName];
      const sprite = spriteSheet.sprites.find((sprite) => sprite.name == name);
      if (sprite) {
        return { sprite, spriteSheet };
      }
    }
    return undefined;
  };
  const findLongestSprite = (substring: string) => {
    let longest: { sprite: DisplaySprite; spriteSheet: DisplaySpriteSheet } | undefined;
    for (const spriteSheetName in spriteSheets) {
      const spriteSheet = spriteSheets[spriteSheetName];
      spriteSheet.sprites.forEach((sprite) => {
        if (
          substring.startsWith(sprite.name) &&
          (!longest || sprite.name.length > longest.sprite.name.length)
        ) {
          longest = { sprite, spriteSheet };
        }
      });
    }
    return longest;
  };

  // the marks drawn so far over the current base
  let cluster: DisplayMarkCluster = { isTall: false, marksAbove: [] };

  /** adds a combining sprite: its variant for where it goes (raised / beside a circumflex), if the sheet has it */
  const pushMark = (i: number, sprite: DisplaySprite, spriteSheet: DisplaySpriteSheet) => {
    const mark = sprite.name;
    const placement = placeMark(cluster, mark, Boolean(sprite.markAbove));
    if (placement.level == 0 && !placement.side) {
      sprites[i].push({ sprite, spriteSheet, range });
      return;
    }
    const variant = findSprite(getMarkVariantName(mark, placement));
    if (variant) {
      sprites[i].push({ ...variant, range });
      return;
    }
    // no variant in the sheets: the plain mark, moved with an attach op (3-5 bytes)
    const markRaise = spriteSheet.metrics?.markRaise ?? 0;
    const circumflex = findSprite("\u0302");
    const along = placement.side
      ? getMarkSideOffset(circumflex?.sprite.width ?? 0, sprite.width) *
        (placement.side == "left" ? -1 : 1)
      : 0;
    const across =
      -placement.level * markRaise - (placement.side ? getMarkSideLift(markRaise) : 0);
    if (along != 0 || across != 0) {
      sprites[i].push({ op: { attach: { along, across } }, spriteSheet, range });
    }
    sprites[i].push({ sprite, spriteSheet, range });
  };

  // kerning (sheets made with `kerning: true`): the previous sprite, and the kerning so far on this line, so
  // fractions add up instead of being rounded away pair by pair
  let previousSprite: { sprite: DisplaySprite; spriteSheet: DisplaySpriteSheet } | undefined;
  let lineKerning = 0;
  let lineKerningApplied = 0;
  const getKerning = (sprite: DisplaySprite) => {
    if (!previousSprite) {
      return 0;
    }
    const value =
      previousSprite.spriteSheet.kerning?.[previousSprite.sprite.name]?.[sprite.name] ?? 0;
    if (value == 0) {
      return 0;
    }
    lineKerning += value;
    const kerning = Math.round(lineKerning) - lineKerningApplied;
    lineKerningApplied += kerning;
    return kerning;
  };
  const resetKerning = () => {
    previousSprite = undefined;
    lineKerning = 0;
    lineKerningApplied = 0;
  };

  /** adds a sprite that takes up room (wrapping the line if needed) */
  const pushSprite = (i: number, sprite: DisplaySprite, spriteSheet: DisplaySpriteSheet) => {
    cluster = { isTall: Boolean(sprite.tall), marksAbove: [] };

    const isSeparator =
      separators.length > 0 ? separators.includes(sprite.name) : true;

    // a shift op pulling it toward (or away from) the previous sprite
    const kerning = getKerning(sprite);
    previousSprite = { sprite, spriteSheet };
    if (kerning != 0) {
      sprites[i].push({ op: { shift: kerning }, spriteSheet, range });
    }
    sprites[i].push({ sprite, spriteSheet, range });

    let newLineBreadth = lineBreadth + kerning;
    // (its advance: overhangs overlap the sprites next to it)
    const overhangs = getSpriteOverhangs(sprite, contextState);
    const spriteBreadth = isSpritesDirectionHorizontal
      ? sprite.width - overhangs.before - overhangs.after
      : sprite.height;
    newLineBreadth += spriteBreadth;
    newLineBreadth += contextState.spritesSpacing;
    if (newLineBreadth >= maxLineBreadth) {
      if (isSeparator) {
        if (sprite.name.trim().length == 0) {
          sprites[i].pop();
        }
        spritesLineIndices[i].push(sprites[i].length);
        lineBreadth = 0;
      } else {
        if (latestSeparatorIndex != -1) {
          if (latestSeparator!.trim().length == 0) {
            sprites[i].splice(latestSeparatorIndex, 1);
            lineBreadth -= latestSeparatorBreadth!;
          }
          spritesLineIndices[i].push(latestSeparatorIndex);
          lineBreadth = newLineBreadth - latestSeparatorLineBreadth!;
        } else {
          if (kerning != 0) {
            // it starts the next line: no kerning against the previous line's last sprite
            sprites[i].splice(sprites[i].length - 2, 1);
          }
          spritesLineIndices[i].push(sprites[i].length - 1);
          lineBreadth = 0;
        }
      }
      resetKerning();
      previousSprite = { sprite, spriteSheet };
      latestSeparatorIndex = -1;
      latestSeparator = undefined;
    } else {
      lineBreadth = newLineBreadth;

      if (isSeparator) {
        latestSeparator = sprite.name;
        latestSeparatorIndex = sprites[i].length - 1;
        latestSeparatorLineBreadth = lineBreadth;
        latestSeparatorBreadth = spriteBreadth;
      }
    }
  };

  let lineStart = 0;
  lineStrings.forEach((lineString) => {
    const { composedLine, clusters } = getComposedLineClusters(lineString, lineStart);
    lineStart += lineString.length + 1; // (the "\n")
    /** the original string's range for composedLine's [from, to) (whole clusters) */
    const setRange = (from: number, to: number) => {
      let first = clusters[0];
      let last = clusters[0];
      for (const cluster of clusters) {
        if (cluster.composedStart <= from) first = cluster;
        if (cluster.composedStart < to) last = cluster;
      }
      range = first ? { start: first.start, end: last.end } : { start: lineStart, end: lineStart };
    };
    sprites.push([]);
    spritesLineIndices.push([]);
    const i = sprites.length - 1;
    if (areSpritesDirectionsOrthogonal) {
      lineBreadth = 0;
    } else {
      lineBreadth += contextState.spritesLineSpacing;
    }
    cluster = { isTall: false, marksAbove: [] };
    resetKerning();

    // composed (NFC), so precomposed sprites match whichever way the text was typed
    const composedLineString = composedLine;
    // joined forms (Arabic script), by index in composedLineString
    const joiningForms = getJoiningForms(composedLineString);
    let lineSubstring = composedLineString;
    while (lineSubstring.length > 0) {
      const index = composedLineString.length - lineSubstring.length;
      const form = joiningForms.get(index);
      if (form) {
        // lam + alef: one ligature sprite, joined to the previous letter or not (vowel marks on the lam, between
        // them, go over the ligature)
        if (lineSubstring[0] == lamCharacter) {
          let alefIndex = 1;
          while (alefIndex < lineSubstring.length && isCombiningMark(lineSubstring[alefIndex])) {
            alefIndex++;
          }
          const alef = lineSubstring[alefIndex];
          if (alefCharacters.includes(alef)) {
            setRange(index, index + alefIndex + 1);
            const joinsPrevious = form == "fina" || form == "medi";
            const ligature =
              findSprite(getJoinedFormName(lamCharacter + alef, joinsPrevious ? "fina" : "isol")) ??
              findSprite(lamCharacter + alef);
            const marks = Array.from(lineSubstring.substring(1, alefIndex)).map(findSprite);
            if (ligature && marks.every((mark) => mark?.sprite.combining)) {
              pushSprite(i, ligature.sprite, ligature.spriteSheet);
              marks.forEach((mark) => pushMark(i, mark!.sprite, mark!.spriteSheet));
              lineSubstring = lineSubstring.substring(alefIndex + 1);
              continue;
            }
          }
        }
        // the letter's joined form (sheets made with joining), else its isolated sprite below
        const joined =
          form != "isol" ? findSprite(getJoinedFormName(lineSubstring[0], form)) : undefined;
        if (joined) {
          setRange(index, index + 1);
          pushSprite(i, joined.sprite, joined.spriteSheet);
          lineSubstring = lineSubstring.substring(1);
          continue;
        }
      }

      const longest = findLongestSprite(lineSubstring);
      if (longest) {
        // (a mark belongs to the character before it)
        setRange(longest.sprite.combining ? Math.max(0, index - 1) : index, index + longest.sprite.name.length);
        if (longest.sprite.combining) {
          pushMark(i, longest.sprite, longest.spriteSheet);
        } else {
          pushSprite(i, longest.sprite, longest.spriteSheet);
        }
        lineSubstring = lineSubstring.substring(longest.sprite.name.length);
        continue;
      }

      // no sprite for it: try its base + combining marks (diacritics "decomposed" sheets)
      const character = Array.from(lineSubstring)[0];
      const decomposed = decomposeCharacter(character);
      if (decomposed) {
        const marks = decomposed.marks.map(findSprite);
        let base = findSprite(decomposed.base);
        const dotless = dotlessCharacters[decomposed.base];
        if (dotless && marks.some((mark) => mark?.sprite.markAbove)) {
          base = findSprite(dotless) ?? base;
        }
        if (base && marks.every((mark) => mark?.sprite.combining)) {
          setRange(index, index + character.length);
          pushSprite(i, base.sprite, base.spriteSheet);
          if (base.sprite.name == dotless) {
            // dotless letters are x-height: marks above it aren't raised
            cluster.isTall = false;
          }
          marks.forEach((mark) => pushMark(i, mark!.sprite, mark!.spriteSheet));
          lineSubstring = lineSubstring.substring(character.length);
          continue;
        }
      }

      if (requireAll) {
        _console.assertWithError(
          false,
          `couldn't find sprite with name prefixing "${lineSubstring}"`,
        );
      }
      onMissingCharacter?.(character);
      lineSubstring = lineSubstring.substring(character.length);
    }
  });

  const spriteLines: DisplaySpriteLine[] = [];
  const ranges: DisplaySpriteLinesRanges = [];
  sprites.forEach((_sprites, i) => {
    let spriteLine: DisplaySpriteLine = [];
    let lineRanges: DisplaySpriteRange[][] = [];
    spriteLines.push(spriteLine);
    ranges.push(lineRanges);

    let spriteSubLine: DisplaySpriteSubLine | undefined;
    let subLineRanges: DisplaySpriteRange[] = [];

    _sprites.forEach(({ sprite, op, spriteSheet, range }, index) => {
      if (spritesLineIndices[i].includes(index)) {
        spriteLine = [];
        lineRanges = [];
        spriteLines.push(spriteLine);
        ranges.push(lineRanges);
        spriteSubLine = undefined;
      }

      if (!spriteSubLine || spriteSubLine.spriteSheetName != spriteSheet.name) {
        spriteSubLine = {
          spriteSheetName: spriteSheet.name,
          spriteNames: [],
        };
        subLineRanges = [];
        spriteLine.push(spriteSubLine);
        lineRanges.push(subLineRanges);
      }
      spriteSubLine.spriteNames.push(op ?? sprite!.name);
      subLineRanges.push(range);
    });
  });
  _console.log(`spriteLines for "${string}"`, spriteLines);
  return { spriteLines, ranges };
}

/**
 * The characters in `text` these sprite sheets can't draw (each once, in order), eg to make a small sheet with
 * just those, next to a sheet with a whole alphabet. Accented letters count as covered when their letter and accents
 * are (diacritics "decomposed"), and invisible characters (zero-width joiners...) are never missing
 * @example
 * const missing = getMissingSpriteCharacters("Hello 你好", { english: englishSheet }); // "你好"
 */
export function getMissingSpriteCharacters(
  text: string,
  spriteSheets: Record<string, DisplaySpriteSheet> | DisplaySpriteSheet[],
) {
  const sheets = Array.isArray(spriteSheets)
    ? Object.fromEntries(spriteSheets.map((sheet) => [sheet.name, sheet]))
    : spriteSheets;
  const missing = new Set<string>();
  // only which sprites match matters here, not where they go
  const contextState = {
    spritesDirection: "right",
    spritesLineDirection: "down",
    spritesSpacing: 0,
    spritesLineSpacing: 0,
    spriteScaleX: 1,
    spriteScaleY: 1,
  } as DisplayContextState;
  textToSpriteLines(text, sheets, contextState, false, Infinity, [" "], (character) => {
    if (!/^\p{Cf}$/u.test(character)) {
      missing.add(character);
    }
  });
  return [...missing].join("");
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
        if (isSpriteOp(spriteName)) {
          return;
        }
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
export function layoutExpandedSpriteLine(
  entries: DisplayExpandedSpriteLineEntry[],
  contextState: DisplayContextState,
) {
  const isSpritesDirectionHorizontal = isDirectionHorizontal(
    contextState.spritesDirection,
  );
  const placements: DisplaySpritePlacement[] = [];

  let cursor = 0;
  let acrossShift = 0;
  let previous: { along: number; size: number; after: number } | undefined;
  let pendingAttach: DisplayResolvedSpriteOp | undefined;

  entries.forEach((entry) => {
    if (isSpriteOp(entry)) {
      const op = resolveSpriteOp(entry);
      if (op.attach) {
        pendingAttach = op;
      } else {
        cursor += op.along;
        acrossShift += op.across;
      }
      return;
    }
    const sprite = entry;
    const size = isSpritesDirectionHorizontal ? sprite.width : sprite.height;
    const isOverlay = Boolean(sprite.combining) || pendingAttach != undefined;
    if (isOverlay) {
      const baseAlong = previous ? previous.along : cursor;
      const baseSize = previous ? previous.size : 0;
      placements.push({
        sprite,
        // integer division, matching the firmware
        along:
          baseAlong +
          Math.trunc((baseSize - size) / 2) +
          (pendingAttach?.along ?? 0),
        across: acrossShift + (pendingAttach?.across ?? 0),
        isOverlay,
      });
      pendingAttach = undefined;
      return;
    }
    const { before, after } = getSpriteOverhangs(sprite, contextState);
    const overlap = previous ? previous.after + before : 0;
    cursor -= overlap;
    placements.push({ sprite, along: cursor, across: acrossShift, isOverlay, overlapsPrevious: overlap > 0 });
    previous = { along: cursor, size, after };
    cursor += size + contextState.spritesSpacing;
  });
  const breadth = cursor - contextState.spritesSpacing;
  return { placements, breadth };
}

export function getExpandedSpriteLines(
  spriteLines: DisplaySpriteLines,
  spriteSheets: Record<string, DisplaySpriteSheet>,
) {
  const expandedSpritesLines: DisplayExpandedSpriteLineEntry[][] = [];

  spriteLines.forEach((spriteLine) => {
    const _spritesLine: DisplayExpandedSpriteLineEntry[] = [];

    spriteLine.forEach(({ spriteSheetName, spriteNames }) => {
      const spriteSheet = spriteSheets[spriteSheetName];
      _console.assertWithError(
        spriteSheet,
        `no spriteSheet found with name "${spriteSheetName}"`,
      );

      spriteNames.forEach((spriteName) => {
        if (isSpriteOp(spriteName)) {
          _spritesLine.push(spriteName);
          return;
        }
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

/** one entry of a sprite line, with what it came from and where it's drawn */
type DisplaySpriteLineLayoutEntry = {
  spriteSheetName: string;
  entry: DisplaySpriteLineEntry;
  range?: DisplaySpriteRange;
  /** sprites only (ops are placed by the sprites they move) */
  placement?: DisplaySpritePlacement;
};

/**
 * Lays out sprite lines as drawSprites does (see #drawSpritesToCanvas), keeping each entry's range: for each line,
 * its entries, and a function giving the rectangle a span along it covers (in the text block's own coordinates: from
 * its center, unscaled)
 */
function layoutSpriteLinesWithRanges(
  spriteLines: DisplaySpriteLines,
  ranges: DisplaySpriteLinesRanges,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
) {
  const { expandedSpritesLines, lineBreadths, localSize } = getSpriteLinesMetrics(
    spriteLines,
    spriteSheets,
    contextState,
  );
  const isSpritesDirectionHorizontal = isDirectionHorizontal(contextState.spritesDirection);
  const isSpritesLineDirectionHorizontal = isDirectionHorizontal(contextState.spritesLineDirection);
  const areSpritesDirectionsOrthogonal = isSpritesDirectionHorizontal != isSpritesLineDirectionHorizontal;
  const spritesBreadthSign = isDirectionPositive(contextState.spritesDirection) ? 1 : -1;
  const spritesDepthSign = isDirectionPositive(contextState.spritesLineDirection) ? 1 : -1;
  const breadthSizeKey = isSpritesDirectionHorizontal ? "width" : "height";

  // where lines start: from the block's center
  const halfSizeAlong = (direction: string) =>
    direction == "right" ? -localSize.width / 2
    : direction == "left" ? localSize.width / 2
    : direction == "up" ? localSize.height / 2
    : -localSize.height / 2;
  const spritesBreadthStart = halfSizeAlong(contextState.spritesDirection);
  let breadth = spritesBreadthStart;
  let depth = areSpritesDirectionsOrthogonal
    ? halfSizeAlong(contextState.spritesLineDirection)
    : isSpritesDirectionHorizontal
      ? -localSize.height / 2
      : -localSize.width / 2;

  const lines = expandedSpritesLines.map((expandedEntries, lineIndex) => {
    if (areSpritesDirectionsOrthogonal) {
      const free = localSize[breadthSizeKey] - lineBreadths[lineIndex];
      const alignmentOffset =
        contextState.spritesLineAlignment == "center" ? free / 2
        : contextState.spritesLineAlignment == "end" ? free
        : 0;
      breadth = spritesBreadthStart + spritesBreadthSign * alignmentOffset;
    }
    const lineStart = breadth;
    const lineDepth = depth;
    const { placements, breadth: lineBreadth } = layoutExpandedSpriteLine(expandedEntries, contextState);

    // the line's entries in order (as getExpandedSpriteLines flattens them), with their ranges and placements
    const entries: DisplaySpriteLineLayoutEntry[] = [];
    let placementIndex = 0;
    spriteLines[lineIndex].forEach(({ spriteSheetName, spriteNames }, subLineIndex) => {
      spriteNames.forEach((entry, entryIndex) => {
        entries.push({
          spriteSheetName,
          entry,
          range: ranges[lineIndex]?.[subLineIndex]?.[entryIndex],
          placement: isSpriteOp(entry) ? undefined : placements[placementIndex++],
        });
      });
    });

    /** the rectangle from `from` to `to` along this line (sprite pixels from its start), the line's height across */
    const getRect = (from: number, to: number): DisplaySpriteRangeRect => {
      const along1 = lineStart + spritesBreadthSign * from;
      const along2 = lineStart + spritesBreadthSign * to;
      const across1 = lineDepth;
      const across2 = lineDepth + spritesDepthSign * contextState.spritesLineHeight;
      const [x1, x2, y1, y2] = isSpritesDirectionHorizontal
        ? [along1, along2, across1, across2]
        : [across1, across2, along1, along2];
      return {
        line: lineIndex,
        x: Math.min(x1, x2),
        y: Math.min(y1, y2),
        width: Math.abs(x2 - x1),
        height: Math.abs(y2 - y1),
      };
    };

    // the next line
    if (areSpritesDirectionsOrthogonal) {
      depth += spritesDepthSign * (contextState.spritesLineHeight + contextState.spritesLineSpacing);
    } else {
      // (lines continue along the same axis)
      breadth = lineStart + spritesBreadthSign * lineBreadth + spritesDepthSign * contextState.spritesLineSpacing;
    }
    return { entries, getRect, breadth: lineBreadths[lineIndex] };
  });
  return { lines, localSize, areSpritesDirectionsOrthogonal };
}

/** how far along its line a set of entries reaches: from the first sprite's start to the last one's end */
function getEntriesSpan(entries: DisplaySpriteLineLayoutEntry[], isSpritesDirectionHorizontal: boolean) {
  let from = Infinity;
  let to = -Infinity;
  for (const { placement } of entries) {
    if (!placement) continue;
    const size = isSpritesDirectionHorizontal ? placement.sprite.width : placement.sprite.height;
    from = Math.min(from, placement.along);
    to = Math.max(to, placement.along + size);
  }
  return to > from ? { from, to } : undefined;
}

/** whether an entry's range overlaps a range (any part of the character: a range covers whole characters) */
function isInRange(entryRange: DisplaySpriteRange | undefined, range: DisplaySpriteRange) {
  return entryRange != undefined && entryRange.start < range.end && entryRange.end > range.start;
}

/**
 * The rectangles a range of the string covers, one per line it's on: from its first character's start to its last
 * character's end along the line, and the line's height across it. In the text block's own coordinates: from its
 * center, unscaled (as drawn inside a sprite the size of the block), laid out like drawSprites (alignment, direction,
 * spacing, kerning). Ranges are by string index, from textToSpriteLinesWithRanges
 * @example
 * const { spriteLines, ranges } = textToSpriteLinesWithRanges(text, sheets, state);
 * const { rects, localSize } = getSpriteLinesRangeRects(spriteLines, ranges, sheets, state, { start: 4, end: 9 });
 */
export function getSpriteLinesRangeRects(
  spriteLines: DisplaySpriteLines,
  ranges: DisplaySpriteLinesRanges,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  range: DisplaySpriteRange,
) {
  const { lines, localSize } = layoutSpriteLinesWithRanges(spriteLines, ranges, spriteSheets, contextState);
  const isSpritesDirectionHorizontal = isDirectionHorizontal(contextState.spritesDirection);
  const rects: DisplaySpriteRangeRect[] = [];
  lines.forEach(({ entries, getRect }) => {
    const span = getEntriesSpan(
      entries.filter((entry) => isInRange(entry.range, range)),
      isSpritesDirectionHorizontal,
    );
    if (span) rects.push(getRect(span.from, span.to));
  });
  return { rects, localSize };
}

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
export function getSpriteLinesRuns<Key>(
  spriteLines: DisplaySpriteLines,
  ranges: DisplaySpriteLinesRanges,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  getKey: (range: DisplaySpriteRange | undefined) => Key,
) {
  const { lines, localSize, areSpritesDirectionsOrthogonal } = layoutSpriteLinesWithRanges(
    spriteLines,
    ranges,
    spriteSheets,
    contextState,
  );
  const isSpritesDirectionHorizontal = isDirectionHorizontal(contextState.spritesDirection);
  const runs: DisplaySpriteLineRun<Key>[] = [];
  lines.forEach(({ entries, getRect }, lineIndex) => {
    let current: { key: Key; entries: DisplaySpriteLineLayoutEntry[] } | undefined;
    const endRun = () => {
      if (!current) return;
      const span = getEntriesSpan(current.entries, isSpritesDirectionHorizontal);
      if (span) {
        // a shift op before the run's first sprite is already in its position
        let entriesToDraw = current.entries;
        while (entriesToDraw.length && isSpriteOp(entriesToDraw[0].entry) && "shift" in entriesToDraw[0].entry) {
          entriesToDraw = entriesToDraw.slice(1);
        }
        const spriteLine: DisplaySpriteLine = [];
        for (const { spriteSheetName, entry } of entriesToDraw) {
          const subLine = spriteLine.at(-1);
          if (subLine && subLine.spriteSheetName == spriteSheetName) {
            subLine.spriteNames.push(entry);
          } else {
            spriteLine.push({ spriteSheetName, spriteNames: [entry] });
          }
        }
        const first = entriesToDraw.find(({ placement }) => placement && !placement.isOverlay)?.placement;
        runs.push({
          key: current.key,
          spriteLine,
          rect: getRect(span.from, span.to),
          line: lineIndex,
          along: first?.along ?? span.from,
          across: first?.across ?? 0,
        });
      }
      current = undefined;
    };
    entries.forEach((entry) => {
      const key = getKey(entry.range);
      if (!current || current.key !== key) {
        endRun();
        current = { key, entries: [] };
      }
      current.entries.push(entry);
    });
    endRun();
  });
  return {
    runs,
    localSize,
    areSpritesDirectionsOrthogonal,
    lineBreadths: lines.map(({ breadth }) => breadth),
  };
}

/**
 * The runs (getSpriteLinesRuns) with the same key as one sprite lines each, so each key is one drawSprites: each run
 * is moved to where it was with a shift op (along to its start, and across to the line's across offset there).
 * Drawn at the text block's top-left corner (horizontal/vertical alignment "start"), with the same layout state, each
 * sprite lands where drawing the whole text puts it. With `padLines`, every line is there and as long as the text's
 * (a shift op at its end), so the block is the same size and lines align the same (needed unless the sprites go right,
 * lines go down and line alignment is "start"); without it, the empty lines before and after are left out and
 * `firstLine` says which line the sprite lines start at
 */
export function mergeSpriteLineRunsByKey<Key>(
  runs: DisplaySpriteLineRun<Key>[],
  lineBreadths: number[],
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  padLines: boolean,
) {
  const { spritesSpacing } = contextState;
  // lastAfter: the overhang after the line's last sprite so far, which the layout overlaps with the next sprite
  type MergedLine = { spriteLine: DisplaySpriteLine; cursor: number; across: number; lastAfter?: number };
  const byKey = new Map<Key, MergedLine[]>();
  const pushEntry = (spriteLine: DisplaySpriteLine, spriteSheetName: string, entry: DisplaySpriteLineEntry) => {
    const subLine = spriteLine.at(-1);
    if (subLine && subLine.spriteSheetName == spriteSheetName) {
      subLine.spriteNames.push(entry);
    } else {
      spriteLine.push({ spriteSheetName, spriteNames: [entry] });
    }
  };
  // (an op goes in a sub-line: a line with only padding uses a sheet the runs use)
  const defaultSheetName = runs.find(({ spriteLine }) => spriteLine.length > 0)?.spriteLine[0].spriteSheetName;
  const shiftOp = (along: number, across: number): DisplaySpriteShiftOp =>
    across == 0 ? { shift: along } : { shift: { along, across } };

  runs.forEach((run) => {
    let lines = byKey.get(run.key);
    if (!lines) {
      lines = lineBreadths.map(() => ({ spriteLine: [], cursor: 0, across: 0 }));
      byKey.set(run.key, lines);
    }
    const line = lines[run.line];
    const firstSheetName = run.spriteLine[0]?.spriteSheetName;
    if (!firstSheetName) return;
    const expanded = getExpandedSpriteLines([run.spriteLine], spriteSheets)[0];
    // (the sprites that advance: not combining ones, nor the sprite after an attach op)
    const runSprites: DisplaySprite[] = [];
    let isAttachPending = false;
    expanded.forEach((entry) => {
      if (isSpriteOp(entry)) {
        if (resolveSpriteOp(entry).attach) isAttachPending = true;
      } else {
        if (!entry.combining && !isAttachPending) runSprites.push(entry);
        isAttachPending = false;
      }
    });
    // to the run's start (the layout overlaps its first sprite with the line's previous one: undone here, since
    // that sprite isn't its neighbor in the text)
    const overlap =
      line.lastAfter != undefined && runSprites[0]
        ? line.lastAfter + getSpriteOverhangs(runSprites[0], contextState).before
        : 0;
    const along = run.along - line.cursor + overlap;
    const across = run.across - line.across;
    if (along != 0 || across != 0) {
      pushEntry(line.spriteLine, firstSheetName, shiftOp(along, across));
    }
    run.spriteLine.forEach(({ spriteSheetName, spriteNames }) =>
      spriteNames.forEach((entry) => pushEntry(line.spriteLine, spriteSheetName, entry)),
    );
    // where the cursor is after it (as drawn alone from its start), and the across offset its ops added
    line.cursor = run.along + layoutExpandedSpriteLine(expanded, contextState).breadth + spritesSpacing;
    const lastSprite = runSprites.at(-1);
    if (lastSprite) line.lastAfter = getSpriteOverhangs(lastSprite, contextState).after;
    line.across = run.across;
    expanded.forEach((entry) => {
      if (isSpriteOp(entry)) {
        const op = resolveSpriteOp(entry);
        if (!op.attach) line.across += op.across;
      }
    });
  });

  const merged = new Map<Key, { spriteLines: DisplaySpriteLines; firstLine: number }>();
  byKey.forEach((lines, key) => {
    if (padLines) {
      lines.forEach((line, lineIndex) => {
        // as long as the text's line: breadth = cursor - spacing
        const along = lineBreadths[lineIndex] + spritesSpacing - line.cursor;
        if (along != 0) {
          const sheetName = line.spriteLine.at(-1)?.spriteSheetName ?? defaultSheetName!;
          pushEntry(line.spriteLine, sheetName, shiftOp(along, 0));
        }
      });
      merged.set(key, { spriteLines: lines.map(({ spriteLine }) => spriteLine), firstLine: 0 });
    } else {
      const firstLine = lines.findIndex(({ spriteLine }) => spriteLine.length > 0);
      let lastLine = lines.length - 1;
      while (lastLine > firstLine && lines[lastLine].spriteLine.length == 0) lastLine--;
      merged.set(key, {
        spriteLines: lines.slice(firstLine, lastLine + 1).map(({ spriteLine }) => spriteLine),
        firstLine,
      });
    }
  });
  return merged;
}

export function getExpandedSpriteLinesSize(
  expandedSpritesLines: DisplayExpandedSpriteLineEntry[][],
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
    const spritesLineBreadth = layoutExpandedSpriteLine(
      expandedSpriteLine,
      contextState,
    ).breadth;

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

/**
 * The line height drawSprites uses when spritesLineHeight is 0 (the default): the tallest font line height of the
 * sheets drawn from (their metrics), or for other sheets the deepest sprite drawn (its height when lines go up or
 * down, its width when they go left or right)
 */
export function getSpriteLinesLineHeight(
  spriteLines: DisplaySpriteLines,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
) {
  const areLinesVertical = contextState.spritesLineDirection == "up" || contextState.spritesLineDirection == "down";
  let lineHeight = 0;
  for (const line of spriteLines) {
    for (const { spriteSheetName, spriteNames } of line) {
      const spriteSheet = spriteSheets[spriteSheetName];
      if (!spriteSheet) continue;
      if (spriteSheet.metrics && areLinesVertical) {
        lineHeight = Math.max(lineHeight, spriteSheet.metrics.lineHeight);
        continue;
      }
      for (const spriteName of spriteNames) {
        if (typeof spriteName != "string") continue;
        const sprite = spriteSheet.sprites.find((sprite) => sprite.name == spriteName);
        if (sprite) lineHeight = Math.max(lineHeight, areLinesVertical ? sprite.height : sprite.width);
      }
    }
  }
  return Math.round(lineHeight);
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
  expandedSpritesLines: DisplayExpandedSpriteLineEntry[][];
  numberOfLines: number;
};
export function textToSpriteLinesMetrics(
  string: string,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  requireAll?: boolean,
  maxLineBreadth?: number,
  separators?: string[],
): DisplaySpriteLinesMetrics {
  return getSpriteLinesMetrics(
    textToSpriteLines(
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
        if (isSpriteOp(spriteName)) {
          const { attach, along, across } = resolveSpriteOp(spriteName);
          if (attach || along != 0 || across != 0) {
            serializedSubLine.spriteIndices.push(spriteName); // (no-op shifts aren't sent)
          }
          return;
        }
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

/** @deprecated renamed textToSprites */
export const stringToSprites = textToSprites;
/** @deprecated renamed textToSpriteLines */
export const stringToSpriteLines = textToSpriteLines;
/** @deprecated renamed textToSpriteLinesWithRanges */
export const stringToSpriteLinesWithRanges = textToSpriteLinesWithRanges;
/** @deprecated renamed textToSpriteLinesMetrics */
export const stringToSpriteLinesMetrics = textToSpriteLinesMetrics;
