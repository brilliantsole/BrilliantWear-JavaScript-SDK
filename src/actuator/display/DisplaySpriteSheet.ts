// The sprite sheet format: sprites and sprite sheets, their lines of sprites (and ops), and how they're serialized
// for the device (see DisplayContextCommand.ts for the commands that draw them)

import { DisplayBezierCurve } from "./DisplayManager.ts";
import { concatenateArrayBuffers } from "../../utils/ArrayBufferUtils.ts";
import { stringToRGB, rgbToHex } from "../../utils/ColorUtils.ts";
import {
  DisplayContextCommand,
  parseDisplayContextCommands,
  serializeDisplayContextCommands,
} from "./DisplayContextCommand.ts";
import { DisplayManagerInterface } from "./DisplayManagerInterface.ts";
import { Vector2 } from "../../utils/MathUtils.ts";
import {
  DisplayContextState,
  isDirectionHorizontal,
  isDirectionPositive,
} from "./DisplayContextState.ts";
import { textDecoder, textEncoder } from "../../utils/Text.ts";
import { createLogger } from "../../utils/Logger.ts";

const logger = createLogger("DisplaySpriteSheet", { log: false });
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
  logger.assertWithError(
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
  logger.log(`serializing ${name} spriteSheet`, spriteSheet, {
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
    logger.assertWithError(
      sprite.width <= spriteWidthMask,
      `sprite "${sprite.name}" width ${sprite.width} exceeds ${spriteWidthMask}`,
    );
    logger.assertWithError(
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
    logger.log("serializedSprite", sprite, serializedSprite, { spriteIndex });
    return serializedSprite;
  });
  const spriteOffsetsDataView = new DataView(
    new ArrayBuffer(sprites.length * 2),
  );
  let spriteOffset =
    numberOfSpritesDataView.byteLength + spriteOffsetsDataView.byteLength;
  spritePayloads.forEach((spritePayload, spriteIndex) => {
    logger.log("spriteOffsets", { spriteIndex, spriteOffset }, spritePayload);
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
  logger.log("serializedSpriteSheet", serializedSpriteSheet);

  return serializedSpriteSheet;
}

export function parseSpriteSheet(
  displayManager: DisplayManagerInterface,
  dataView: DataView<ArrayBuffer>,
  name?: string,
  includesHeader = true,
): DisplaySpriteSheet {
  logger.assertWithError(
    includesHeader || name != undefined,
    "name not defined and header is not included",
  );

  logger.log("parseSpriteSheet", dataView, { name, includesHeader });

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
  logger.log({ numberOfSprites, offset });

  for (let spriteIndex = 0; spriteIndex < numberOfSprites; spriteIndex++) {
    const isLast = spriteIndex == numberOfSprites - 1;

    logger.log("parsing", { spriteIndex, offset, isLast });
    const spriteOffset = dataView.getUint16(offset, true) + baseOffset;
    logger.log({ spriteOffset });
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
    logger.log({
      width,
      height,
    });

    const nextSpriteOffset = isLast
      ? dataView.byteLength
      : dataView.getUint16(offset, true) + baseOffset;
    const commandsDataByteLength =
      nextSpriteOffset - spriteOffset - spriteDataViewOffset;
    logger.log({ nextSpriteOffset, commandsDataByteLength });

    const commandsDataView = new DataView(
      dataView.buffer.slice(
        spriteOffset + spriteDataViewOffset,
        spriteOffset + spriteDataViewOffset + commandsDataByteLength,
      ),
    );
    logger.log("commandsDataView", commandsDataView);

    const commands = parseDisplayContextCommands(
      displayManager,
      commandsDataView,
    );
    logger.log("commands", commands);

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

  logger.assertTypeWithError(name, "string");
  name = name!;

  const spriteSheet: DisplaySpriteSheet = {
    name,
    sprites,
  };
  if (header) {
    applySpriteSheetHeader(spriteSheet, header);
  }
  logger.log("parsedSpriteSheet", spriteSheet);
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
  logger.assertRangeWithError("numberOfSprites", sprites.length, 0, 255);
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
    logger.assertRangeWithError("kerning pairs", kerningPairs.length, 0, 0xffff);
    u16(kerningPairs.length);
    for (const [leftIndex, rightIndex, value] of kerningPairs) {
      u8(leftIndex);
      u8(rightIndex);
      int16(value);
    }
  }
  if (palettes?.length) {
    logger.assertRangeWithError("palettes", palettes.length, 0, 255);
    u8(palettes.length);
    for (const palette of palettes) {
      const encodedPaletteName = text(palette.name);
      logger.assertRangeWithError("palette name length", encodedPaletteName.length, 0, 255);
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

  logger.assertWithError(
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
    logger.log("spriteSheet doesn't contain any metadata");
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
  logger.log("parsed spriteSheet header", header);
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

export function verifySpriteSheet(spriteSheet: DisplaySpriteSheet) {
  logger.assertRangeWithError(
    "spriteSheet.sprites.length",
    spriteSheet.sprites.length,
    1,
    255,
  );
}
