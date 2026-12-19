import {
  quantizeRgba,
  type RGB,
  type DitherMode,
} from "../../utils/ColorQuantization.ts";
import { zlibSync } from "fflate";
import { createCanvas, createCanvasSync } from "../../utils/CanvasUtils.ts";
import { createConsole } from "../../utils/Console.ts";
import { hexToRGB, rgbToHex } from "../../utils/ColorUtils.ts";
import { getVector3Length, Vector3 } from "../../utils/MathUtils.ts";
import {
  DisplayColorRGB,
  numberOfColorsToPixelDepth,
  pixelDepthToNumberOfColors,
  pixelDepthToPixelBitWidth,
  pixelDepthToPixelsPerByte,
} from "./DisplayUtils.ts";
import { DisplayBitmap, DisplayPixelDepths } from "./DisplayManager.ts";
import {
  calculateSpriteSheetHeaderLength,
  DisplaySprite,
  DisplaySpriteSheet,
} from "./DisplaySpriteSheetUtils.ts";

const _console = createConsole("DisplayBitmapUtils", { log: false });

export const drawBitmapHeaderLength = 2 + 2 + 2 + 4 + 1 + 2; // x, y, width, numberOfPixels, numberOfColors, dataLength

export function getBitmapData(bitmap: DisplayBitmap) {
  const pixelDataLength = getBitmapNumberOfBytes(bitmap);
  const dataView = new DataView(new ArrayBuffer(pixelDataLength));
  const pixelDepth = numberOfColorsToPixelDepth(bitmap.numberOfColors)!;
  const pixelsPerByte = pixelDepthToPixelsPerByte(pixelDepth);
  const pixelBitWidth = pixelDepthToPixelBitWidth(pixelDepth);
  bitmap.pixels.forEach((bitmapColorIndex, pixelIndex) => {
    const byteIndex = Math.floor(pixelIndex / pixelsPerByte);
    const byteSlot = pixelIndex % pixelsPerByte;
    const bitOffset = pixelBitWidth * byteSlot;
    const shift = 8 - pixelBitWidth - bitOffset;
    let value = dataView.getUint8(byteIndex);
    value |= bitmapColorIndex << shift;
    dataView.setUint8(byteIndex, value);
  });
  _console.log("getBitmapData", bitmap, dataView);
  return dataView;
}

export function parseBitmap(dataView: DataView, offset: number) {
  const width = dataView.getUint16(offset, true);
  offset += 2;
  const numberOfPixels = dataView.getUint32(offset, true);
  offset += 4;
  const numberOfColors = dataView.getUint8(offset++);
  const pixelDataLength = dataView.getUint16(offset, true);
  offset += 2;

  const height = Math.round(numberOfPixels / width);

  const pixelDepth = numberOfColorsToPixelDepth(numberOfColors)!;
  const pixelsPerByte = pixelDepthToPixelsPerByte(pixelDepth);
  const pixelBitWidth = pixelDepthToPixelBitWidth(pixelDepth);
  _console.log({
    width,
    numberOfPixels,
    numberOfColors,
    pixelDataLength,
    height,
    pixelDepth,
    pixelsPerByte,
    pixelBitWidth,
  });
  const pixels: number[] = [];
  let pixelIndex = 0;
  for (let byteIndex = 0; byteIndex < pixelDataLength; byteIndex++) {
    const value = dataView.getUint8(offset++);
    for (let byteSlot = 0; byteSlot < pixelsPerByte; byteSlot++) {
      const bitOffset = pixelBitWidth * byteSlot;
      const shift = 8 - pixelBitWidth - bitOffset;
      const bitmapColorIndex = (value >> shift) & ((1 << pixelBitWidth) - 1);
      pixels[pixelIndex++] = bitmapColorIndex;
    }
  }
  pixels.length = numberOfPixels;

  const bitmap: DisplayBitmap = {
    width,
    height,
    numberOfColors,
    pixels,
  };
  return { bitmap, offset };
}

/** how images become bitmaps (all optional; the defaults match how it's always worked) */
export type DisplayImageOptions = {
  /**
   * How pixels between the palette's colors are drawn. Sprite sheets are compressed when they're uploaded (if the device
   * accepts that), and dithering makes them compress less: "ordered" (a repeating pattern) compresses well,
   * "floyd-steinberg" and "atkinson" (noise-like) much less (eg a photo's 6 KB bitmap: 0.6 KB vs 2.4 KB compressed).
   * - "none" (default): each pixel gets its nearest color (crisp: icons, UI, text, pixel art)
   * - "ordered": a fixed pattern mixes neighboring colors (stable between frames: camera or video frames don't shimmer)
   * - "floyd-steinberg": each pixel's error spreads to its neighbors (smoothest gradients for still photos)
   * - "atkinson": spreads 3/4 of the error (higher contrast, cleaner with very few colors)
   */
  dither?: DitherMode;
  /**
   * How images are scaled to the bitmap's size:
   * "pixelated" (default): nearest pixel, keeps hard edges (pixel art, icons).
   * "smooth": averages pixels, like a browser shows a resized photo (no jagged or shimmering edges)
   */
  resize?: "pixelated" | "smooth";
  /** what semi-transparent pixels are blended over (default "#000000", the display's off) */
  background?: string;
  /**
   * Mostly transparent pixels (alpha < 128) get color index 0, the background (left out of the palette), eg for
   * sprites drawn over other things. Default false: they're blended over the background like any pixel
   */
  transparent?: boolean;
  /** draw with these colors (hex) instead of building a palette: each pixel gets the nearest (eg to keep a stream's) */
  colors?: string[];
  /**
   * Keep the palette's colors in the same slots as these (hex, eg the previous frame's colors): each color goes in the
   * slot of the nearest of them, so a stream of frames doesn't reshuffle its palette (which would show as the colors of
   * what's on screen changing for a moment). Color 0 is still the one closest to black (the background)
   */
  matchColors?: string[];
};

/**
 * Reduces RGBA pixels (eg ImageData.data) to numberOfColors colors, or to the given colors: each pixel's index in
 * the returned colors, plus the reduced pixels. No canvas needed (works in workers and Node). Pixels that aren't
 * fully opaque count as black
 */
function _quantizePixels(
  pixels: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  numberOfColors: number,
  colors?: string[],
  options: DisplayImageOptions = {},
) {
  _console.assertWithError(
    numberOfColors > 1,
    "numberOfColors must be greater than 1",
  );
  const { dither = "none", transparent = false, matchColors } = options;
  colors ??= options.colors;
  const background = hexToRGB(options.background ?? "#000000") ?? { r: 0, g: 0, b: 0 };
  // a copy (the caller's pixels stay as they are), semi-transparent pixels blended over the background
  const rgba = new Uint8ClampedArray(pixels);
  const transparentPixels = transparent ? new Uint8Array(width * height) : undefined;
  blendOverBackground(rgba, background, transparentPixels);

  const givenPalette = colors?.map((color): RGB => {
    const rgb = hexToRGB(color);
    if (!rgb) {
      _console.error(`invalid rgb hex "${color}"`);
      return [0, 0, 0];
    }
    return [rgb.r, rgb.g, rgb.b];
  });
  // colors matched in OKLab (perceptual), the palette built with k-means there
  const { palette, indices } = quantizeRgba(rgba, numberOfColors, givenPalette, width, {
    dither,
    // transparent pixels: index 0, which (in a palette we build) is the background
    skip: transparentPixels,
    fixedColors: transparentPixels && !givenPalette ? [[background.r, background.g, background.b]] : [],
  });

  const paletteColors: DisplayColorRGB[] = palette.map(([r, g, b]) => ({ r, g, b }));
  // a palette we built: the color closest to black goes first (index 0, the background)
  // (a given palette keeps its order: the indices refer to it)
  const order = paletteColors.map((_, index) => index);
  if (!givenPalette && !transparent) {
    let closestToBlack = 0;
    let closestDistance = Infinity;
    const vector3: Vector3 = { x: 0, y: 0, z: 0 };
    paletteColors.forEach(({ r, g, b }, index) => {
      vector3.x = r;
      vector3.y = g;
      vector3.z = b;
      const distance = getVector3Length(vector3);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestToBlack = index;
      }
    });
    [order[0], order[closestToBlack]] = [order[closestToBlack], order[0]];
  }
  // the other slots: each color in the slot of the nearest of matchColors (nearest pairs first), the rest after
  if (!givenPalette && matchColors?.length) {
    const targets = matchColors.map((color) => hexToRGB(color));
    const free = order.slice(1);
    const slots: (number | undefined)[] = new Array(order.length).fill(undefined);
    const pairs: { paletteIndex: number; slot: number; distance: number }[] = [];
    free.forEach((paletteIndex) => {
      const { r, g, b } = paletteColors[paletteIndex];
      for (let slot = 1; slot < order.length && slot < targets.length; slot++) {
        const target = targets[slot];
        if (!target) continue;
        pairs.push({ paletteIndex, slot, distance: (r - target.r) ** 2 + (g - target.g) ** 2 + (b - target.b) ** 2 });
      }
    });
    pairs.sort((a, b) => a.distance - b.distance);
    const placed = new Set<number>();
    for (const { paletteIndex, slot, distance } of pairs) {
      if (placed.has(paletteIndex) || slots[slot] != undefined) continue;
      slots[slot] = paletteIndex;
      placed.add(paletteIndex);
    }
    const unplaced = free.filter((paletteIndex) => !placed.has(paletteIndex));
    for (let slot = 1; slot < order.length; slot++) {
      if (slots[slot] == undefined) slots[slot] = unplaced.shift();
      order[slot] = slots[slot]!;
    }
  }
  const quantizedColors = order.map((index) => rgbToHex(paletteColors[index]));
  // each palette entry's final index (identical colors share the first one's)
  const finalIndex = new Array(paletteColors.length);
  order.forEach((paletteIndex, position) => {
    finalIndex[paletteIndex] = quantizedColors.indexOf(quantizedColors[position]);
  });

  const quantizedColorIndices: number[] = new Array(indices.length);
  const quantizedPixels = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < indices.length; i++) {
    const paletteIndex = indices[i];
    quantizedColorIndices[i] = finalIndex[paletteIndex];
    const [r, g, b] = palette[paletteIndex];
    quantizedPixels[i * 4] = r;
    quantizedPixels[i * 4 + 1] = g;
    quantizedPixels[i * 4 + 2] = b;
    // (transparent pixels stay transparent in the preview)
    quantizedPixels[i * 4 + 3] = transparentPixels?.[i] ? 0 : 255;
  }

  let blob: Blob | undefined;
  return {
    /** the quantized image as a PNG (made the first time it's read) */
    get blob() {
      blob ??= encodePng(quantizedPixels, width, height);
      return blob;
    },
    colors: quantizedColors,
    colorIndices: quantizedColorIndices,
    /** the reduced pixels (RGBA) */
    pixels: quantizedPixels,
  };
}

/** quantizePixels for a canvas's pixels, which are replaced with the reduced ones */
export async function quantizeCanvas(
  canvas: HTMLCanvasElement,
  numberOfColors: number,
  colors?: string[],
  options?: DisplayImageOptions,
) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const { width, height } = canvas;
  const result = _quantizePixels(
    ctx.getImageData(0, 0, width, height).data,
    width,
    height,
    numberOfColors,
    colors,
    options,
  );
  const imageData = ctx.createImageData(width, height);
  imageData.data.set(result.pixels);
  ctx.putImageData(imageData, 0, 0);
  return result;
}

/**
 * semi-transparent pixels -> blended over the background (opaque). With transparentPixels, mostly transparent ones
 * (alpha < 128) are marked there instead
 */
function blendOverBackground(
  data: Uint8ClampedArray,
  background: DisplayColorRGB,
  transparentPixels?: Uint8Array,
) {
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha == 255) continue;
    if (transparentPixels && alpha < 128) {
      transparentPixels[i / 4] = 1;
    }
    const a = alpha / 255;
    data[i] = Math.round(data[i] * a + background.r * (1 - a));
    data[i + 1] = Math.round(data[i + 1] * a + background.g * (1 - a));
    data[i + 2] = Math.round(data[i + 2] * a + background.b * (1 - a));
    data[i + 3] = 255;
  }
}

// PNG without a canvas: CRC-32 for the chunks, zlib (fflate) for the pixels
const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
/** RGBA pixels -> a PNG Blob (works anywhere: no canvas) */
export function encodePng(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
) {
  const chunk = (type: string, data: Uint8Array) => {
    const bytes = new Uint8Array(12 + data.length);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) bytes[4 + i] = type.charCodeAt(i);
    bytes.set(data, 8);
    view.setUint32(8 + data.length, crc32(bytes.subarray(4, 8 + data.length)));
    return bytes;
  };
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  // each row: filter type 0 (none), then its pixels
  const rowLength = 1 + width * 4;
  const raw = new Uint8Array(height * rowLength);
  for (let y = 0; y < height; y++) {
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * rowLength + 1);
  }
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [
    signature,
    chunk("IHDR", header),
    chunk("IDAT", zlibSync(raw)),
    chunk("IEND", new Uint8Array()),
  ];
  return new Blob(parts as BlobPart[], { type: "image/png" });
}

/** the pixels of a rectangle of an image's color indices */
function sliceColorIndices(
  colorIndices: number[],
  imageWidth: number,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const slice: number[] = new Array(width * height);
  for (let row = 0; row < height; row++) {
    const start = (y + row) * imageWidth + x;
    for (let column = 0; column < width; column++) {
      slice[row * width + column] = colorIndices[start + column];
    }
  }
  return slice;
}

async function _quantizeImage(
  image: CanvasImageSource,
  width: number,
  height: number,
  numberOfColors: number,
  colors?: string[],
  canvas?: HTMLCanvasElement,
  options?: DisplayImageOptions,
) {
  canvas = canvas || (await createCanvas(width, height));
  _resizeImage(image, width, height, canvas, options);
  return quantizeCanvas(canvas, numberOfColors, colors, options);
}

function _resizeImage(
  image: CanvasImageSource,
  width: number,
  height: number,
  canvas?: HTMLCanvasElement,
  options?: Pick<DisplayImageOptions, "resize">,
) {
  canvas = canvas || createCanvasSync(width, height);

  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  canvas.width = width;
  canvas.height = height;

  if (options?.resize == "smooth") {
    // averaged, like a browser shows a resized photo
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
  } else {
    // nearest pixel
    ctx.imageSmoothingEnabled = false;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);

  return canvas;
}
export function cropCanvas(
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  width: number,
  height: number,
  targetCanvas?: HTMLCanvasElement,
) {
  targetCanvas = targetCanvas || createCanvasSync(width, height);
  const ctx = targetCanvas.getContext("2d", { willReadFrequently: true })!;

  targetCanvas.width = width;
  targetCanvas.height = height;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, x, y, width, height, 0, 0, width, height);

  return targetCanvas;
}
export function removeAlphaFromCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // turn any non-opaque pixel to black
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];

    if (alpha < 255) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: "image/png" | "image/jpeg" = "image/jpeg",
  quality: number = 1,
) {
  const anyCanvas = canvas as any;
  if (typeof anyCanvas.toBlob == "function") {
    // <canvas>
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject()),
        type,
        quality,
      );
    });
  }
  if (typeof anyCanvas.convertToBlob == "function") {
    // OffscreenCanvas (workers)
    return anyCanvas.convertToBlob({ type, quality }) as Promise<Blob>;
  }
  if (typeof anyCanvas.encode == "function") {
    // @napi-rs/canvas (Node)
    const bytes: Uint8Array = await anyCanvas.encode(
      type == "image/png" ? "png" : "jpeg",
      Math.round(quality * 100),
    );
    return new Blob([bytes as BlobPart], { type });
  }
  // anything else with getImageData: a PNG
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
  return encodePng(data, width, height);
}

async function _resizeAndQuantizeImage(
  image: CanvasImageSource,
  width: number,
  height: number,
  numberOfColors: number,
  colors?: string[],
  canvas?: HTMLCanvasElement,
  options?: DisplayImageOptions,
) {
  canvas = canvas || (await createCanvas(width, height));
  _resizeImage(image, width, height, canvas, options);
  return quantizeCanvas(canvas, numberOfColors, colors, options);
}

export async function imageToBitmap(
  image: CanvasImageSource,
  width: number,
  height: number,
  colors: string[],
  bitmapColorIndices: number[],
  numberOfColors?: number,
  options?: DisplayImageOptions,
) {
  if (numberOfColors == undefined) {
    numberOfColors = colors.length;
  }
  const bitmapColors = bitmapColorIndices
    .map((bitmapColorIndex) => colors[bitmapColorIndex])
    .slice(0, numberOfColors);
  const { blob, colorIndices } = await _resizeAndQuantizeImage(
    image,
    width,
    height,
    numberOfColors,
    bitmapColors,
    undefined,
    options,
  );
  const bitmap: DisplayBitmap = {
    numberOfColors,
    pixels: colorIndices,
    width,
    height,
  };
  return { blob, bitmap };
}

const drawSpriteBitmapCommandHeaderLength = 1 + 2 + 2 + 2 + 2 + 1 + 2; // command, offetXY, width, numberOfPixels, numberOfColors, pixelDataLength
async function _canvasToBitmaps(
  canvas: HTMLCanvasElement,
  numberOfColors: number,
  mtu: number,
  options?: DisplayImageOptions,
) {
  const { blob, colors, colorIndices } = await quantizeCanvas(
    canvas,
    numberOfColors,
    undefined,
    options,
  );
  const bitmapRows: DisplayBitmap[][] = [];

  const { width, height } = canvas;

  const numberOfPixels = width * height;
  const pixelDepth = DisplayPixelDepths.find(
    (pixelDepth) => pixelDepthToNumberOfColors(pixelDepth) >= numberOfColors,
  )!;
  _console.assertWithError(
    pixelDepth,
    `no pixelDepth found that covers ${numberOfColors} colors`,
  );
  const pixelsPerByte = pixelDepthToPixelsPerByte(pixelDepth);
  const numberOfBytes = Math.ceil(numberOfPixels / pixelsPerByte);
  _console.log({
    width,
    height,
    numberOfPixels,
    pixelDepth,
    pixelsPerByte,
    numberOfBytes,
    mtu,
  });

  const maxPixelDataLength = mtu - (drawSpriteBitmapCommandHeaderLength + 6);
  const maxPixels = Math.floor(maxPixelDataLength / pixelsPerByte);
  const maxBitmapWidth = Math.min(maxPixels, width);
  let maxBitmapHeight = 1;
  if (maxBitmapWidth == width) {
    const bitmapRowPixelDataLength = Math.ceil(width / pixelsPerByte);
    maxBitmapHeight = Math.floor(maxPixelDataLength / bitmapRowPixelDataLength);
  }
  _console.log({
    maxPixelDataLength,
    maxPixels,
    maxBitmapHeight,
    maxBitmapWidth,
  });

  if (maxBitmapHeight >= height) {
    _console.log("image is small enough for a single bitmap");

    const bitmap: DisplayBitmap = {
      numberOfColors,
      pixels: colorIndices,
      width,
      height,
    };
    bitmapRows.push([bitmap]);
  } else {
    let offsetX = 0;
    let offsetY = 0;
    // each tile's pixels are a slice of the image's (quantized once, so every tile shares its colors)
    while (offsetY < height) {
      const bitmapHeight = Math.min(maxBitmapHeight, height - offsetY);
      offsetX = 0;
      const bitmapRow: DisplayBitmap[] = [];
      bitmapRows.push(bitmapRow);

      while (offsetX < width) {
        const bitmapWidth = Math.min(maxBitmapWidth, width - offsetX);
        const bitmap: DisplayBitmap = {
          numberOfColors,
          pixels: sliceColorIndices(
            colorIndices,
            width,
            offsetX,
            offsetY,
            bitmapWidth,
            bitmapHeight,
          ),
          width: bitmapWidth,
          height: bitmapHeight,
        };
        bitmapRow.push(bitmap);
        offsetX += bitmapWidth;
      }
      offsetY += bitmapHeight;
    }
  }

  return { bitmapRows, colors };
}
async function _imageToBitmaps(
  image: CanvasImageSource,
  width: number,
  height: number,
  numberOfColors: number,
  mtu: number,
  options?: DisplayImageOptions,
) {
  const canvas = _resizeImage(image, width, height, await createCanvas(width, height), options);
  return _canvasToBitmaps(canvas, numberOfColors, mtu, options);
}

export function getBitmapNumberOfBytes(bitmap: DisplayBitmap) {
  const pixelDepth = numberOfColorsToPixelDepth(bitmap.numberOfColors)!;
  const pixelsPerByte = pixelDepthToPixelsPerByte(pixelDepth);
  const numberOfPixels = bitmap.pixels.length;
  const pixelDataLength = Math.ceil(numberOfPixels / pixelsPerByte);
  _console.log({
    pixelDepth,
    pixelsPerByte,
    numberOfPixels,
    pixelDataLength,
  });
  return pixelDataLength;
}
export function assertValidBitmapPixels(bitmap: DisplayBitmap) {
  _console.log("assertValidBitmapPixels", bitmap);
  _console.assertRangeWithError(
    "bitmap.pixels.length",
    bitmap.pixels.length,
    bitmap.width * (bitmap.height - 1) + 1,
    bitmap.width * bitmap.height,
  );
  bitmap.pixels.forEach((pixel, index) => {
    _console.assertRangeWithError(
      `bitmap.pixels[${index}]`,
      pixel,
      0,
      bitmap.numberOfColors - 1,
    );
  });
}

async function _canvasToSprite(
  canvas: HTMLCanvasElement,
  spriteName: string,
  numberOfColors: number,
  paletteName: string,
  overridePalette: boolean,
  spriteSheet: DisplaySpriteSheet,
  paletteOffset = 0,
  options?: DisplayImageOptions,
) {
  const { width, height } = canvas;

  let palette = spriteSheet.palettes?.find(
    (palette) => palette.name == paletteName,
  );
  if (!palette) {
    palette = {
      name: paletteName,
      numberOfColors,
      colors: new Array(numberOfColors).fill("#000000"),
    };
    spriteSheet.palettes = spriteSheet.palettes || [];
    spriteSheet.palettes?.push(palette);
  }
  _console.log("pallete", palette);

  // _console.assertWithError(
  //   numberOfColors + paletteOffset <= palette.numberOfColors,
  //   `invalid numberOfColors ${numberOfColors} + offset ${paletteOffset} (max ${palette.numberOfColors})`
  // );

  const results = await quantizeCanvas(
    canvas,
    numberOfColors,
    !overridePalette ? palette.colors : undefined,
    options,
  );
  const blob = results.blob;
  const colorIndices = results.colorIndices;
  if (overridePalette) {
    results.colors.forEach((color, index) => {
      palette.colors[index + paletteOffset] = color;
    });
  }

  const sprite = addBitmapSprite(
    spriteSheet,
    spriteName,
    width,
    height,
    numberOfColors,
    colorIndices,
    paletteOffset,
  );
  return { sprite, blob };
}

/** adds (or replaces) a sprite drawing these color indices as a bitmap, colors mapped to the palette from paletteOffset */
function addBitmapSprite(
  spriteSheet: DisplaySpriteSheet,
  spriteName: string,
  width: number,
  height: number,
  numberOfColors: number,
  colorIndices: number[],
  paletteOffset = 0,
) {
  const sprite: DisplaySprite = {
    name: spriteName,
    width,
    height,
    commands: [],
  };
  sprite.commands.push({
    type: "selectBitmapColors",
    bitmapColorPairs: new Array(numberOfColors).fill(0).map((_, index) => ({
      bitmapColorIndex: index,
      colorIndex: index + paletteOffset,
    })),
  });
  const bitmap: DisplayBitmap = {
    numberOfColors,
    pixels: colorIndices,
    width,
    height,
  };
  sprite.commands.push({ type: "drawBitmap", offsetX: 0, offsetY: 0, bitmap });

  const spriteIndex = spriteSheet.sprites.findIndex(
    (sprite) => sprite.name == spriteName,
  );
  if (spriteIndex == -1) {
    spriteSheet.sprites.push(sprite);
  } else {
    _console.log(`overwriting spriteIndex ${spriteIndex}`);
    spriteSheet.sprites[spriteIndex] = sprite;
  }
  return sprite;
}
async function _imageToSprite(
  image: CanvasImageSource,
  spriteName: string,
  width: number,
  height: number,
  numberOfColors: number,
  paletteName: string,
  overridePalette: boolean,
  spriteSheet: DisplaySpriteSheet,
  paletteOffset = 0,
  options?: DisplayImageOptions,
) {
  const canvas = _resizeImage(image, width, height, await createCanvas(width, height), options);
  return _canvasToSprite(
    canvas,
    spriteName,
    numberOfColors,
    paletteName,
    overridePalette,
    spriteSheet,
    paletteOffset,
    options,
  );
}

const spriteSheetWithSingleBitmapCommandLength =
  calculateSpriteSheetHeaderLength(1) + drawSpriteBitmapCommandHeaderLength;
function spriteSheetWithBitmapCommandAndSelectBitmapColorsLength(
  numberOfColors: number,
) {
  return (
    spriteSheetWithSingleBitmapCommandLength + (1 + 1 + numberOfColors * 2)
  ); // command, numberOfPairs, ...pairs
}

async function _canvasToSpriteSheet(
  canvas: HTMLCanvasElement,
  spriteSheetName: string,
  spriteName: string,
  numberOfColors: number,
  paletteName: string,
  maxFileLength?: number,
  options?: DisplayImageOptions,
) {
  const spriteSheet: DisplaySpriteSheet = {
    name: spriteSheetName,
    palettes: [],
    sprites: [],
  };

  if (maxFileLength == undefined) {
    await _canvasToSprite(
      canvas,
      spriteName,
      numberOfColors,
      paletteName,
      true,
      spriteSheet,
      0,
      options,
    );
  } else {
    const { width, height } = canvas;
    const numberOfPixels = width * height;
    const pixelDepth = DisplayPixelDepths.find(
      (pixelDepth) => pixelDepthToNumberOfColors(pixelDepth) >= numberOfColors,
    )!;
    _console.assertWithError(
      pixelDepth,
      `no pixelDepth found that covers ${numberOfColors} colors`,
    );
    const pixelsPerByte = pixelDepthToPixelsPerByte(pixelDepth);
    const numberOfBytes = Math.ceil(numberOfPixels / pixelsPerByte);
    _console.log({
      width,
      height,
      numberOfPixels,
      pixelDepth,
      pixelsPerByte,
      numberOfBytes,
      maxFileLength,
    });

    const maxPixelDataLength =
      maxFileLength -
      (spriteSheetWithBitmapCommandAndSelectBitmapColorsLength(numberOfColors) +
        5);
    const imageRowPixelDataLength = Math.ceil(width / pixelsPerByte);
    const maxSpriteHeight = Math.floor(
      maxPixelDataLength / imageRowPixelDataLength,
    );
    // _console.log({
    //   maxPixelDataLength,
    //   imageRowPixelDataLength,
    //   maxSpriteHeight,
    // });

    if (maxSpriteHeight >= height) {
      _console.log("image is small enough for a single sprite");
      await _canvasToSprite(
        canvas,
        spriteName,
        numberOfColors,
        paletteName,
        true,
        spriteSheet,
        0,
        options,
      );
    } else {
      const { colors, colorIndices } = await quantizeCanvas(
        canvas,
        numberOfColors,
        undefined,
        options,
      );
      spriteSheet.palettes?.push({ name: paletteName, numberOfColors, colors });

      // a sprite per strip: slices of the image quantized once (so every strip shares its colors)
      let offsetY = 0;
      let imageIndex = 0;
      while (offsetY < height) {
        const spriteHeight = Math.min(maxSpriteHeight, height - offsetY);
        addBitmapSprite(
          spriteSheet,
          `image${imageIndex}`,
          width,
          spriteHeight,
          numberOfColors,
          sliceColorIndices(colorIndices, width, 0, offsetY, width, spriteHeight),
        );
        offsetY += spriteHeight;
        imageIndex++;
      }
    }
  }

  return spriteSheet;
}

async function _imageToSpriteSheet(
  image: CanvasImageSource,
  spriteSheetName: string,
  spriteName: string,
  width: number,
  height: number,
  numberOfColors: number,
  paletteName: string,
  maxFileLength?: number,
  options?: DisplayImageOptions,
) {
  const canvas = _resizeImage(image, width, height, await createCanvas(width, height), options);
  return _canvasToSpriteSheet(
    canvas,
    spriteSheetName,
    spriteName,
    numberOfColors,
    paletteName,
    maxFileLength,
    options,
  );
}

// PUBLIC API: each function takes an options object. The old positional arguments still work (with a one-time
// warning), and map onto the same options.

const warnedDeprecatedSignatures = new Set<string>();
function warnDeprecatedSignature(name: string, example: string) {
  if (warnedDeprecatedSignatures.has(name)) return;
  warnedDeprecatedSignatures.add(name);
  _console.warn(`${name}(...) with positional arguments is deprecated: use ${example}`);
}
const isOptionsObject = (value: unknown): value is object =>
  typeof value == "object" && value != null && !Array.isArray(value);

/** the size to draw an image at (px) */
export type DisplayImageSize = { width: number; height: number };
export type QuantizePixelsOptions = DisplayImageOptions &
  DisplayImageSize & {
    /** how many colors (2-16) */
    numberOfColors: number;
    /** colors to use (hex), instead of picking the best ones for the image */
    colors?: string[];
  };
export type QuantizeImageOptions = QuantizePixelsOptions & {
  /** a canvas to draw on (eg one to show the result); one is made if left out */
  canvas?: HTMLCanvasElement;
};
export type ResizeImageOptions = DisplayImageSize &
  Pick<DisplayImageOptions, "resize"> & {
    canvas?: HTMLCanvasElement;
  };
export type CanvasToBitmapsOptions = DisplayImageOptions & {
  numberOfColors: number;
  /** the largest message (bytes) a bitmap must fit in: the image is split into bitmaps that each fit */
  mtu: number;
};
export type ImageToBitmapsOptions = CanvasToBitmapsOptions & DisplayImageSize;
export type CanvasToSpriteOptions = DisplayImageOptions & {
  /** the sheet to add the sprite to (a sprite with the same name is replaced) */
  spriteSheet: DisplaySpriteSheet;
  spriteName: string;
  numberOfColors: number;
  /** the sheet's palette to use (made if missing). Default: the sheet's name */
  paletteName?: string;
  /** set the palette's colors from this image (default true), or draw it with the palette's current colors */
  overridePalette?: boolean;
  /** where in the palette this image's colors start (default 0) */
  paletteOffset?: number;
};
export type ImageToSpriteOptions = CanvasToSpriteOptions & DisplayImageSize;
export type CanvasToSpriteSheetOptions = DisplayImageOptions & {
  /** the sprite sheet's name */
  name: string;
  /** the sprite's name (default "image"). An image split to fit maxFileLength is sprites "image0", "image1"... */
  spriteName?: string;
  numberOfColors: number;
  /** default: the sheet's name */
  paletteName?: string;
  /** the largest sheet (bytes): bigger images are split into horizontal strips, one sprite each */
  maxFileLength?: number;
};
export type ImageToSpriteSheetOptions = CanvasToSpriteSheetOptions & DisplayImageSize;

/**
 * Reduces RGBA pixels (eg ImageData.data) to a few colors: no canvas needed (works in workers and Node)
 * @example const { colors, colorIndices } = quantizePixels(imageData.data, { width, height, numberOfColors: 4 });
 */
export function quantizePixels(
  pixels: Uint8ClampedArray | Uint8Array,
  options: QuantizePixelsOptions,
): ReturnType<typeof _quantizePixels>;
/** @deprecated use quantizePixels(pixels, { width, height, numberOfColors, colors, ...options }) */
export function quantizePixels(
  pixels: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  numberOfColors: number,
  colors?: string[],
  options?: DisplayImageOptions,
): ReturnType<typeof _quantizePixels>;
export function quantizePixels(pixels: Uint8ClampedArray | Uint8Array, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const { width, height, numberOfColors, colors, ...options } = args[0] as QuantizePixelsOptions;
    return _quantizePixels(pixels, width, height, numberOfColors, colors, options);
  }
  warnDeprecatedSignature("quantizePixels", "quantizePixels(pixels, { width, height, numberOfColors, colors })");
  const [width, height, numberOfColors, colors, options] = args;
  return _quantizePixels(pixels, width, height, numberOfColors, colors, options);
}

/**
 * Draws an image at a size, on a canvas (made if not given)
 * @example const canvas = resizeImage(image, { width: 160, height: 100, resize: "smooth" });
 */
export function resizeImage(image: CanvasImageSource, options: ResizeImageOptions): HTMLCanvasElement;
/** @deprecated use resizeImage(image, { width, height, canvas, resize }) */
export function resizeImage(
  image: CanvasImageSource,
  width: number,
  height: number,
  canvas?: HTMLCanvasElement,
  options?: Pick<DisplayImageOptions, "resize">,
): HTMLCanvasElement;
export function resizeImage(image: CanvasImageSource, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const { width, height, canvas, ...options } = args[0] as ResizeImageOptions;
    return _resizeImage(image, width, height, canvas, options);
  }
  warnDeprecatedSignature("resizeImage", "resizeImage(image, { width, height, canvas })");
  const [width, height, canvas, options] = args;
  return _resizeImage(image, width, height, canvas, options);
}

/**
 * Draws an image at a size and reduces it to a few colors: each pixel's color index, the colors, and a PNG preview
 * @example const { colors, colorIndices } = await resizeAndQuantizeImage(image, { width: 160, height: 100, numberOfColors: 4, dither: "floyd-steinberg" });
 */
export async function resizeAndQuantizeImage(
  image: CanvasImageSource,
  options: QuantizeImageOptions,
): ReturnType<typeof _resizeAndQuantizeImage>;
/** @deprecated use resizeAndQuantizeImage(image, { width, height, numberOfColors, colors, canvas, ...options }) */
export async function resizeAndQuantizeImage(
  image: CanvasImageSource,
  width: number,
  height: number,
  numberOfColors: number,
  colors?: string[],
  canvas?: HTMLCanvasElement,
  options?: DisplayImageOptions,
): ReturnType<typeof _resizeAndQuantizeImage>;
export async function resizeAndQuantizeImage(image: CanvasImageSource, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const { width, height, numberOfColors, colors, canvas, ...options } = args[0] as QuantizeImageOptions;
    return _resizeAndQuantizeImage(image, width, height, numberOfColors, colors, canvas, options);
  }
  warnDeprecatedSignature(
    "resizeAndQuantizeImage",
    "resizeAndQuantizeImage(image, { width, height, numberOfColors, colors })",
  );
  const [width, height, numberOfColors, colors, canvas, options] = args;
  return _resizeAndQuantizeImage(image, width, height, numberOfColors, colors, canvas, options);
}

/** the same as resizeAndQuantizeImage */
export async function quantizeImage(
  image: CanvasImageSource,
  options: QuantizeImageOptions,
): ReturnType<typeof _quantizeImage>;
/** @deprecated use quantizeImage(image, { width, height, numberOfColors, colors, canvas, ...options }) */
export async function quantizeImage(
  image: CanvasImageSource,
  width: number,
  height: number,
  numberOfColors: number,
  colors?: string[],
  canvas?: HTMLCanvasElement,
  options?: DisplayImageOptions,
): ReturnType<typeof _quantizeImage>;
export async function quantizeImage(image: CanvasImageSource, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const { width, height, numberOfColors, colors, canvas, ...options } = args[0] as QuantizeImageOptions;
    return _quantizeImage(image, width, height, numberOfColors, colors, canvas, options);
  }
  warnDeprecatedSignature("quantizeImage", "quantizeImage(image, { width, height, numberOfColors, colors })");
  const [width, height, numberOfColors, colors, canvas, options] = args;
  return _quantizeImage(image, width, height, numberOfColors, colors, canvas, options);
}

/**
 * Reduces a canvas to a few colors, split into bitmaps that each fit in a message of mtu bytes (rows of bitmaps)
 * @example const { bitmapRows, colors } = await canvasToBitmaps(canvas, { numberOfColors: 4, mtu: 247 });
 */
export async function canvasToBitmaps(
  canvas: HTMLCanvasElement,
  options: CanvasToBitmapsOptions,
): ReturnType<typeof _canvasToBitmaps>;
/** @deprecated use canvasToBitmaps(canvas, { numberOfColors, mtu, ...options }) */
export async function canvasToBitmaps(
  canvas: HTMLCanvasElement,
  numberOfColors: number,
  mtu: number,
  options?: DisplayImageOptions,
): ReturnType<typeof _canvasToBitmaps>;
export async function canvasToBitmaps(canvas: HTMLCanvasElement, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const { numberOfColors, mtu, ...options } = args[0] as CanvasToBitmapsOptions;
    return _canvasToBitmaps(canvas, numberOfColors, mtu, options);
  }
  warnDeprecatedSignature("canvasToBitmaps", "canvasToBitmaps(canvas, { numberOfColors, mtu })");
  const [numberOfColors, mtu, options] = args;
  return _canvasToBitmaps(canvas, numberOfColors, mtu, options);
}

/** canvasToBitmaps for an image drawn at a size */
export async function imageToBitmaps(
  image: CanvasImageSource,
  options: ImageToBitmapsOptions,
): ReturnType<typeof _imageToBitmaps>;
/** @deprecated use imageToBitmaps(image, { width, height, numberOfColors, mtu, ...options }) */
export async function imageToBitmaps(
  image: CanvasImageSource,
  width: number,
  height: number,
  numberOfColors: number,
  mtu: number,
  options?: DisplayImageOptions,
): ReturnType<typeof _imageToBitmaps>;
export async function imageToBitmaps(image: CanvasImageSource, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const { width, height, numberOfColors, mtu, ...options } = args[0] as ImageToBitmapsOptions;
    return _imageToBitmaps(image, width, height, numberOfColors, mtu, options);
  }
  warnDeprecatedSignature("imageToBitmaps", "imageToBitmaps(image, { width, height, numberOfColors, mtu })");
  const [width, height, numberOfColors, mtu, options] = args;
  return _imageToBitmaps(image, width, height, numberOfColors, mtu, options);
}

/**
 * Adds a canvas to a sprite sheet as a sprite (a bitmap, with its colors in one of the sheet's palettes)
 * @example await canvasToSprite(canvas, { spriteSheet, spriteName: "logo", numberOfColors: 4 });
 */
export async function canvasToSprite(
  canvas: HTMLCanvasElement,
  options: CanvasToSpriteOptions,
): ReturnType<typeof _canvasToSprite>;
/** @deprecated use canvasToSprite(canvas, { spriteSheet, spriteName, numberOfColors, paletteName, overridePalette, paletteOffset, ...options }) */
export async function canvasToSprite(
  canvas: HTMLCanvasElement,
  spriteName: string,
  numberOfColors: number,
  paletteName: string,
  overridePalette: boolean,
  spriteSheet: DisplaySpriteSheet,
  paletteOffset?: number,
  options?: DisplayImageOptions,
): ReturnType<typeof _canvasToSprite>;
export async function canvasToSprite(canvas: HTMLCanvasElement, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const {
      spriteSheet,
      spriteName,
      numberOfColors,
      paletteName = spriteSheet.name,
      overridePalette = true,
      paletteOffset = 0,
      ...options
    } = args[0] as CanvasToSpriteOptions;
    return _canvasToSprite(
      canvas,
      spriteName,
      numberOfColors,
      paletteName,
      overridePalette,
      spriteSheet,
      paletteOffset,
      options,
    );
  }
  warnDeprecatedSignature("canvasToSprite", "canvasToSprite(canvas, { spriteSheet, spriteName, numberOfColors })");
  const [spriteName, numberOfColors, paletteName, overridePalette, spriteSheet, paletteOffset, options] = args;
  return _canvasToSprite(
    canvas,
    spriteName,
    numberOfColors,
    paletteName,
    overridePalette,
    spriteSheet,
    paletteOffset,
    options,
  );
}

/** canvasToSprite for an image drawn at a size */
export async function imageToSprite(
  image: CanvasImageSource,
  options: ImageToSpriteOptions,
): ReturnType<typeof _imageToSprite>;
/** @deprecated use imageToSprite(image, { spriteSheet, spriteName, width, height, numberOfColors, paletteName, overridePalette, paletteOffset, ...options }) */
export async function imageToSprite(
  image: CanvasImageSource,
  spriteName: string,
  width: number,
  height: number,
  numberOfColors: number,
  paletteName: string,
  overridePalette: boolean,
  spriteSheet: DisplaySpriteSheet,
  paletteOffset?: number,
  options?: DisplayImageOptions,
): ReturnType<typeof _imageToSprite>;
export async function imageToSprite(image: CanvasImageSource, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const {
      spriteSheet,
      spriteName,
      width,
      height,
      numberOfColors,
      paletteName = spriteSheet.name,
      overridePalette = true,
      paletteOffset = 0,
      ...options
    } = args[0] as ImageToSpriteOptions;
    return _imageToSprite(
      image,
      spriteName,
      width,
      height,
      numberOfColors,
      paletteName,
      overridePalette,
      spriteSheet,
      paletteOffset,
      options,
    );
  }
  warnDeprecatedSignature(
    "imageToSprite",
    "imageToSprite(image, { spriteSheet, spriteName, width, height, numberOfColors })",
  );
  const [spriteName, width, height, numberOfColors, paletteName, overridePalette, spriteSheet, paletteOffset, options] =
    args;
  return _imageToSprite(
    image,
    spriteName,
    width,
    height,
    numberOfColors,
    paletteName,
    overridePalette,
    spriteSheet,
    paletteOffset,
    options,
  );
}

/**
 * A sprite sheet with a canvas as its sprite (split into strips if it's bigger than maxFileLength)
 * @example const spriteSheet = await canvasToSpriteSheet(canvas, { name: "photo", numberOfColors: 4 });
 */
export async function canvasToSpriteSheet(
  canvas: HTMLCanvasElement,
  options: CanvasToSpriteSheetOptions,
): ReturnType<typeof _canvasToSpriteSheet>;
/** @deprecated use canvasToSpriteSheet(canvas, { name, spriteName, numberOfColors, paletteName, maxFileLength, ...options }) */
export async function canvasToSpriteSheet(
  canvas: HTMLCanvasElement,
  spriteSheetName: string,
  spriteName: string,
  numberOfColors: number,
  paletteName: string,
  maxFileLength?: number,
  options?: DisplayImageOptions,
): ReturnType<typeof _canvasToSpriteSheet>;
export async function canvasToSpriteSheet(canvas: HTMLCanvasElement, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const {
      name,
      spriteName = "image",
      numberOfColors,
      paletteName = name,
      maxFileLength,
      ...options
    } = args[0] as CanvasToSpriteSheetOptions;
    return _canvasToSpriteSheet(canvas, name, spriteName, numberOfColors, paletteName, maxFileLength, options);
  }
  warnDeprecatedSignature("canvasToSpriteSheet", "canvasToSpriteSheet(canvas, { name, numberOfColors })");
  const [spriteSheetName, spriteName, numberOfColors, paletteName, maxFileLength, options] = args;
  return _canvasToSpriteSheet(canvas, spriteSheetName, spriteName, numberOfColors, paletteName, maxFileLength, options);
}

/**
 * A sprite sheet with an image drawn at a size as its sprite (split into strips if it's bigger than maxFileLength)
 * @example const spriteSheet = await imageToSpriteSheet(image, { name: "photo", width: 160, height: 100, numberOfColors: 4, dither: "floyd-steinberg", resize: "smooth" });
 */
export async function imageToSpriteSheet(
  image: CanvasImageSource,
  options: ImageToSpriteSheetOptions,
): ReturnType<typeof _imageToSpriteSheet>;
/** @deprecated use imageToSpriteSheet(image, { name, spriteName, width, height, numberOfColors, paletteName, maxFileLength, ...options }) */
export async function imageToSpriteSheet(
  image: CanvasImageSource,
  spriteSheetName: string,
  spriteName: string,
  width: number,
  height: number,
  numberOfColors: number,
  paletteName: string,
  maxFileLength?: number,
  options?: DisplayImageOptions,
): ReturnType<typeof _imageToSpriteSheet>;
export async function imageToSpriteSheet(image: CanvasImageSource, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const {
      name,
      spriteName = "image",
      width,
      height,
      numberOfColors,
      paletteName = name,
      maxFileLength,
      ...options
    } = args[0] as ImageToSpriteSheetOptions;
    return _imageToSpriteSheet(
      image,
      name,
      spriteName,
      width,
      height,
      numberOfColors,
      paletteName,
      maxFileLength,
      options,
    );
  }
  warnDeprecatedSignature(
    "imageToSpriteSheet",
    "imageToSpriteSheet(image, { name, width, height, numberOfColors })",
  );
  const [spriteSheetName, spriteName, width, height, numberOfColors, paletteName, maxFileLength, options] = args;
  return _imageToSpriteSheet(
    image,
    spriteSheetName,
    spriteName,
    width,
    height,
    numberOfColors,
    paletteName,
    maxFileLength,
    options,
  );
}
