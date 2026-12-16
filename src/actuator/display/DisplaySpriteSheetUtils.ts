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
export type DisplaySpriteSheet = {
  name: string;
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
  stroke?: boolean;
  strokeWidth?: number;
  unicodeOnly?: boolean;
  englishOnly?: boolean;
  usePath?: boolean;
  script?: string;
  string?: string;
  minSpriteY?: number;
  maxSpriteY?: number;
  maxSpriteHeight?: number;
  overrideMaxSpriteHeight?: boolean;
};
export const defaultFontToSpriteSheetOptions: FontToSpriteSheetOptions = {
  stroke: false,
  strokeWidth: 1,
  unicodeOnly: true,
  englishOnly: true,
  usePath: true,
  overrideMaxSpriteHeight: true,
};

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

export function contourArea(points: Vector2[]) {
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    area += (points[j].x - points[i].x) * (points[j].y + points[i].y);
  }
  return area;
}

export type FontMetrics = {
  maxSpriteHeight: number;
  maxSpriteY: number;
  minSpriteY: number;
};
export function getFontMetrics(
  font: Font | Font[],
  fontSize: number,
  options?: FontToSpriteSheetOptions,
): FontMetrics {
  _console.assertTypeWithError(fontSize, "number");

  options = options
    ? { ...defaultFontToSpriteSheetOptions, ...options }
    : defaultFontToSpriteSheetOptions;

  const fonts = Array.isArray(font) ? font : [font];

  let minSpriteY = Infinity;
  let maxSpriteY = -Infinity;

  const strokeWidth = options.stroke ? options.strokeWidth || 1 : 0;

  let string = options.string;
  if (string) {
    string = removeRedundantCharacters(string);
    _console.log("filtered string", string);
  }

  for (let font of fonts) {
    const fontScale = (1 / font.unitsPerEm) * fontSize;

    const glyphs: Glyph[] = [];
    let filteredGlyphs: Glyph[] | undefined;
    if (string != undefined) {
      try {
        filteredGlyphs = font
          .stringToGlyphs(string)
          .filter((glyph) => glyph.unicode != undefined);
        string = removeSubstrings(
          string,
          filteredGlyphs.map((glyph) => String.fromCharCode(glyph.unicode!)),
        );
      } catch (error) {
        _console.error(error);
      }
    }

    for (let index = 0; index < font.glyphs.length; index++) {
      const glyph = font.glyphs.get(index);
      const hasUnicode = glyph.unicode != undefined;
      if (hasUnicode) {
        //_console.log(String.fromCharCode(glyph.unicode!), glyph);
      } else {
        //_console.log("no unicode", glyph);
      }

      if (filteredGlyphs) {
        if (!filteredGlyphs.includes(glyph)) {
          continue;
        }
      }

      if (options.unicodeOnly || options.englishOnly) {
        if (!hasUnicode) {
          continue;
        }
      }
      if (options.script && hasUnicode) {
        const regex = new RegExp(`\\p{Script=${options.script}}`, "u");
        if (!regex.test(String.fromCharCode(glyph.unicode!))) {
          continue;
        }
      }
      if (options.englishOnly) {
        if (!englishRegex.test(String.fromCharCode(glyph.unicode!))) {
          continue;
        }
      }

      const bbox = glyph.getBoundingBox();
      minSpriteY = Math.min(minSpriteY, bbox.y1 * fontScale);
      maxSpriteY = Math.max(maxSpriteY, bbox.y2 * fontScale);

      glyphs.push(glyph);
    }

    _console.log({
      fontName: font.getEnglishName("fullName"),
      minSpriteY,
      maxSpriteY,
    });
  }

  minSpriteY = options.minSpriteY ?? minSpriteY;
  maxSpriteY = options.maxSpriteY ?? maxSpriteY;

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
  return { maxSpriteHeight, maxSpriteY, minSpriteY };
}

export async function fontToSpriteSheet(
  font: Font | Font[],
  fontSize: number,
  spriteSheetName?: string,
  options?: FontToSpriteSheetOptions,
) {
  _console.assertTypeWithError(fontSize, "number");

  options = options
    ? { ...defaultFontToSpriteSheetOptions, ...options }
    : defaultFontToSpriteSheetOptions;

  const fonts = Array.isArray(font) ? font : [font];
  font = fonts[0];
  spriteSheetName = spriteSheetName || font.getEnglishName("fullName");
  const spriteSheet: DisplaySpriteSheet = {
    name: spriteSheetName,
    sprites: [],
  };
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  const { maxSpriteHeight, maxSpriteY, minSpriteY } = getFontMetrics(
    fonts,
    fontSize,
    options,
  );
  // _console.log({ maxSpriteHeight, maxSpriteY, minSpriteY });
  const strokeWidth = options.stroke ? options.strokeWidth || 1 : 0;

  let string = options.string;
  if (string) {
    string = removeRedundantCharacters(string);
    _console.log("filtered string", string);
  }

  for (let font of fonts) {
    const fontScale = (1 / font.unitsPerEm) * fontSize;

    const glyphs: Glyph[] = [];
    let filteredGlyphs: Glyph[] | undefined;
    if (string != undefined) {
      filteredGlyphs = font
        .stringToGlyphs(string)
        .filter((glyph) => glyph.unicode != undefined);
      string = removeSubstrings(
        string,
        filteredGlyphs.map((glyph) => String.fromCharCode(glyph.unicode!)),
      );
      //_console.log("filteredString", string);
      //_console.log("filteredGlyphs", filteredGlyphs);
    }

    for (let index = 0; index < font.glyphs.length; index++) {
      const glyph = font.glyphs.get(index);
      const hasUnicode = glyph.unicode != undefined;
      if (hasUnicode) {
        //_console.log(String.fromCharCode(glyph.unicode!), glyph);
      } else {
        //_console.log("no unicode", glyph);
      }

      if (filteredGlyphs) {
        if (!filteredGlyphs.includes(glyph)) {
          continue;
        }
      }

      if (options.unicodeOnly || options.englishOnly) {
        if (!hasUnicode) {
          continue;
        }
      }
      if (options.script && hasUnicode) {
        const regex = new RegExp(`\\p{Script=${options.script}}`, "u");
        if (!regex.test(String.fromCharCode(glyph.unicode!))) {
          continue;
        }
      }
      if (options.englishOnly) {
        if (!englishRegex.test(String.fromCharCode(glyph.unicode!))) {
          continue;
        }
      }

      glyphs.push(glyph);
    }

    for (let i = 0; i < glyphs.length; i++) {
      const glyph = glyphs[i];

      let name = glyph.name;
      if (glyph.unicode != undefined) {
        name = String.fromCharCode(glyph.unicode);
      }
      // _console.log(name, glyph);
      if (typeof name != "string") {
        continue;
      }

      const bbox = glyph.getBoundingBox();

      const spriteWidth =
        Math.max(
          Math.max(bbox.x2, bbox.x2 - bbox.x1),
          glyph.advanceWidth ?? 0,
        ) *
          fontScale +
        strokeWidth;
      const spriteHeight = maxSpriteHeight;

      const commands: DisplayContextCommand[] = [];

      const path = glyph.getPath(
        -bbox.x1 * fontScale,
        bbox.y2 * fontScale,
        fontSize,
      );
      if (options.stroke) {
        path.stroke = "white";
        path.strokeWidth = strokeWidth;
        commands.push({ type: "setLineWidth", lineWidth: strokeWidth });
        commands.push({ type: "setIgnoreFill", ignoreFill: true });
      } else {
        path.fill = "white";
      }

      const bitmapWidth = (bbox.x2 - bbox.x1) * fontScale + strokeWidth;
      const bitmapHeight = (bbox.y2 - bbox.y1) * fontScale + strokeWidth;

      const bitmapX = (spriteWidth - bitmapWidth) / 2;
      const bitmapY =
        (spriteHeight - bitmapHeight) / 2 - (bbox.y1 * fontScale - minSpriteY);
      if (options.usePath) {
        const pathOffset: Vector2 = {
          x: -bitmapWidth / 2 + bitmapX,
          y: -bitmapHeight / 2 + bitmapY,
        };
        _console.log(`${name} path.commands`, path.commands);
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

          canvas.width = _bitmapWidth;
          canvas.height = _bitmapHeight;

          ctx.imageSmoothingEnabled = false;

          ctx.fillStyle = "black";
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          path.draw(ctx);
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

      const sprite: DisplaySprite = {
        name,
        commands,
        width: Math.ceil(spriteWidth),
        height: Math.ceil(spriteHeight),
      };

      spriteSheet.sprites.push(sprite);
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
