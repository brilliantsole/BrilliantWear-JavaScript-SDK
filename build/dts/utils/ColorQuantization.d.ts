export type RGB = [number, number, number];
export type QuantizeResult = {
    /** the colors (sRGB 0-255) */
    palette: RGB[];
    /** each pixel's index in palette */
    indices: Uint8Array;
};
/**
 * How pixels between palette colors are drawn:
 * - "none": each pixel gets its nearest color (crisp: icons, UI, text, pixel art)
 * - "ordered": a fixed 8x8 Bayer pattern mixes neighboring colors (stable between frames, so camera or video frames
 *   don't shimmer)
 * - "floyd-steinberg": each pixel's error spreads to its neighbors (smoothest gradients for still photos)
 * - "atkinson": spreads only 3/4 of the error (higher contrast, cleaner on very few colors, like the original Mac)
 */
export type DitherMode = "none" | "ordered" | "floyd-steinberg" | "atkinson";
export type QuantizeOptions = {
    /** default "none" */
    dither?: DitherMode;
    /** pixels left out (eg transparent ones): they get index 0, and don't count toward the palette */
    skip?: Uint8Array;
    /** colors to put first in a palette we build (eg a background at index 0) */
    fixedColors?: RGB[];
};
/**
 * Reduces RGBA pixels (alpha ignored) to numberOfColors colors, or maps them to the given palette, matching
 * colors in OKLab. An image with numberOfColors or fewer distinct colors keeps them exactly
 */
export declare function quantizeRgba(rgba: Uint8ClampedArray | Uint8Array, numberOfColors: number, palette?: RGB[], width?: number, options?: QuantizeOptions): QuantizeResult;
