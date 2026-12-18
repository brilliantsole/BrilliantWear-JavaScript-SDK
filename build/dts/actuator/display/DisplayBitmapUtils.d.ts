import { type DitherMode } from "../../utils/ColorQuantization.ts";
import { DisplayBitmap } from "./DisplayManager.ts";
import { DisplaySprite, DisplaySpriteSheet } from "./DisplaySpriteSheetUtils.ts";
export declare const drawBitmapHeaderLength: number;
export declare function getBitmapData(bitmap: DisplayBitmap): DataView<ArrayBuffer>;
export declare function parseBitmap(dataView: DataView, offset: number): {
    bitmap: DisplayBitmap;
    offset: number;
};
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
declare function _quantizePixels(pixels: Uint8ClampedArray | Uint8Array, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): {
    /** the quantized image as a PNG (made the first time it's read) */
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    /** the reduced pixels (RGBA) */
    pixels: Uint8ClampedArray<ArrayBuffer>;
};
/** quantizePixels for a canvas's pixels, which are replaced with the reduced ones */
export declare function quantizeCanvas(canvas: HTMLCanvasElement, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): Promise<{
    /** the quantized image as a PNG (made the first time it's read) */
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    /** the reduced pixels (RGBA) */
    pixels: Uint8ClampedArray<ArrayBuffer>;
}>;
/** RGBA pixels -> a PNG Blob (works anywhere: no canvas) */
export declare function encodePng(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Blob;
declare function _quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): Promise<{
    /** the quantized image as a PNG (made the first time it's read) */
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    /** the reduced pixels (RGBA) */
    pixels: Uint8ClampedArray<ArrayBuffer>;
}>;
export declare function cropCanvas(canvas: HTMLCanvasElement, x: number, y: number, width: number, height: number, targetCanvas?: HTMLCanvasElement): HTMLCanvasElement;
export declare function removeAlphaFromCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement;
export declare function canvasToBlob(canvas: HTMLCanvasElement, type?: "image/png" | "image/jpeg", quality?: number): Promise<Blob>;
declare function _resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): Promise<{
    /** the quantized image as a PNG (made the first time it's read) */
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    /** the reduced pixels (RGBA) */
    pixels: Uint8ClampedArray<ArrayBuffer>;
}>;
export declare function imageToBitmap(image: CanvasImageSource, width: number, height: number, colors: string[], bitmapColorIndices: number[], numberOfColors?: number, options?: DisplayImageOptions): Promise<{
    blob: Blob;
    bitmap: DisplayBitmap;
}>;
declare function _canvasToBitmaps(canvas: HTMLCanvasElement, numberOfColors: number, mtu: number, options?: DisplayImageOptions): Promise<{
    bitmapRows: DisplayBitmap[][];
    colors: string[];
}>;
declare function _imageToBitmaps(image: CanvasImageSource, width: number, height: number, numberOfColors: number, mtu: number, options?: DisplayImageOptions): Promise<{
    bitmapRows: DisplayBitmap[][];
    colors: string[];
}>;
export declare function getBitmapNumberOfBytes(bitmap: DisplayBitmap): number;
export declare function assertValidBitmapPixels(bitmap: DisplayBitmap): void;
declare function _canvasToSprite(canvas: HTMLCanvasElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: DisplayImageOptions): Promise<{
    sprite: DisplaySprite;
    blob: Blob;
}>;
declare function _imageToSprite(image: CanvasImageSource, spriteName: string, width: number, height: number, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: DisplayImageOptions): Promise<{
    sprite: DisplaySprite;
    blob: Blob;
}>;
declare function _canvasToSpriteSheet(canvas: HTMLCanvasElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, maxFileLength?: number, options?: DisplayImageOptions): Promise<DisplaySpriteSheet>;
declare function _imageToSpriteSheet(image: CanvasImageSource, spriteSheetName: string, spriteName: string, width: number, height: number, numberOfColors: number, paletteName: string, maxFileLength?: number, options?: DisplayImageOptions): Promise<DisplaySpriteSheet>;
/** the size to draw an image at (px) */
export type DisplayImageSize = {
    width: number;
    height: number;
};
export type QuantizePixelsOptions = DisplayImageOptions & DisplayImageSize & {
    /** how many colors (2-16) */
    numberOfColors: number;
    /** colors to use (hex), instead of picking the best ones for the image */
    colors?: string[];
};
export type QuantizeImageOptions = QuantizePixelsOptions & {
    /** a canvas to draw on (eg one to show the result); one is made if left out */
    canvas?: HTMLCanvasElement;
};
export type ResizeImageOptions = DisplayImageSize & Pick<DisplayImageOptions, "resize"> & {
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
export declare function quantizePixels(pixels: Uint8ClampedArray | Uint8Array, options: QuantizePixelsOptions): ReturnType<typeof _quantizePixels>;
/** @deprecated use quantizePixels(pixels, { width, height, numberOfColors, colors, ...options }) */
export declare function quantizePixels(pixels: Uint8ClampedArray | Uint8Array, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): ReturnType<typeof _quantizePixels>;
/**
 * Draws an image at a size, on a canvas (made if not given)
 * @example const canvas = resizeImage(image, { width: 160, height: 100, resize: "smooth" });
 */
export declare function resizeImage(image: CanvasImageSource, options: ResizeImageOptions): HTMLCanvasElement;
/** @deprecated use resizeImage(image, { width, height, canvas, resize }) */
export declare function resizeImage(image: CanvasImageSource, width: number, height: number, canvas?: HTMLCanvasElement, options?: Pick<DisplayImageOptions, "resize">): HTMLCanvasElement;
/**
 * Draws an image at a size and reduces it to a few colors: each pixel's color index, the colors, and a PNG preview
 * @example const { colors, colorIndices } = await resizeAndQuantizeImage(image, { width: 160, height: 100, numberOfColors: 4, dither: "floyd-steinberg" });
 */
export declare function resizeAndQuantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): ReturnType<typeof _resizeAndQuantizeImage>;
/** @deprecated use resizeAndQuantizeImage(image, { width, height, numberOfColors, colors, canvas, ...options }) */
export declare function resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): ReturnType<typeof _resizeAndQuantizeImage>;
/** the same as resizeAndQuantizeImage */
export declare function quantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): ReturnType<typeof _quantizeImage>;
/** @deprecated use quantizeImage(image, { width, height, numberOfColors, colors, canvas, ...options }) */
export declare function quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): ReturnType<typeof _quantizeImage>;
/**
 * Reduces a canvas to a few colors, split into bitmaps that each fit in a message of mtu bytes (rows of bitmaps)
 * @example const { bitmapRows, colors } = await canvasToBitmaps(canvas, { numberOfColors: 4, mtu: 247 });
 */
export declare function canvasToBitmaps(canvas: HTMLCanvasElement, options: CanvasToBitmapsOptions): ReturnType<typeof _canvasToBitmaps>;
/** @deprecated use canvasToBitmaps(canvas, { numberOfColors, mtu, ...options }) */
export declare function canvasToBitmaps(canvas: HTMLCanvasElement, numberOfColors: number, mtu: number, options?: DisplayImageOptions): ReturnType<typeof _canvasToBitmaps>;
/** canvasToBitmaps for an image drawn at a size */
export declare function imageToBitmaps(image: CanvasImageSource, options: ImageToBitmapsOptions): ReturnType<typeof _imageToBitmaps>;
/** @deprecated use imageToBitmaps(image, { width, height, numberOfColors, mtu, ...options }) */
export declare function imageToBitmaps(image: CanvasImageSource, width: number, height: number, numberOfColors: number, mtu: number, options?: DisplayImageOptions): ReturnType<typeof _imageToBitmaps>;
/**
 * Adds a canvas to a sprite sheet as a sprite (a bitmap, with its colors in one of the sheet's palettes)
 * @example await canvasToSprite(canvas, { spriteSheet, spriteName: "logo", numberOfColors: 4 });
 */
export declare function canvasToSprite(canvas: HTMLCanvasElement, options: CanvasToSpriteOptions): ReturnType<typeof _canvasToSprite>;
/** @deprecated use canvasToSprite(canvas, { spriteSheet, spriteName, numberOfColors, paletteName, overridePalette, paletteOffset, ...options }) */
export declare function canvasToSprite(canvas: HTMLCanvasElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: DisplayImageOptions): ReturnType<typeof _canvasToSprite>;
/** canvasToSprite for an image drawn at a size */
export declare function imageToSprite(image: CanvasImageSource, options: ImageToSpriteOptions): ReturnType<typeof _imageToSprite>;
/** @deprecated use imageToSprite(image, { spriteSheet, spriteName, width, height, numberOfColors, paletteName, overridePalette, paletteOffset, ...options }) */
export declare function imageToSprite(image: CanvasImageSource, spriteName: string, width: number, height: number, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: DisplayImageOptions): ReturnType<typeof _imageToSprite>;
/**
 * A sprite sheet with a canvas as its sprite (split into strips if it's bigger than maxFileLength)
 * @example const spriteSheet = await canvasToSpriteSheet(canvas, { name: "photo", numberOfColors: 4 });
 */
export declare function canvasToSpriteSheet(canvas: HTMLCanvasElement, options: CanvasToSpriteSheetOptions): ReturnType<typeof _canvasToSpriteSheet>;
/** @deprecated use canvasToSpriteSheet(canvas, { name, spriteName, numberOfColors, paletteName, maxFileLength, ...options }) */
export declare function canvasToSpriteSheet(canvas: HTMLCanvasElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, maxFileLength?: number, options?: DisplayImageOptions): ReturnType<typeof _canvasToSpriteSheet>;
/**
 * A sprite sheet with an image drawn at a size as its sprite (split into strips if it's bigger than maxFileLength)
 * @example const spriteSheet = await imageToSpriteSheet(image, { name: "photo", width: 160, height: 100, numberOfColors: 4, dither: "floyd-steinberg", resize: "smooth" });
 */
export declare function imageToSpriteSheet(image: CanvasImageSource, options: ImageToSpriteSheetOptions): ReturnType<typeof _imageToSpriteSheet>;
/** @deprecated use imageToSpriteSheet(image, { name, spriteName, width, height, numberOfColors, paletteName, maxFileLength, ...options }) */
export declare function imageToSpriteSheet(image: CanvasImageSource, spriteSheetName: string, spriteName: string, width: number, height: number, numberOfColors: number, paletteName: string, maxFileLength?: number, options?: DisplayImageOptions): ReturnType<typeof _imageToSpriteSheet>;
export {};
