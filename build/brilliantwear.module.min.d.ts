import * as opentype from 'opentype.js';
import { Font } from 'opentype.js';
export { Font, Glyph } from 'opentype.js';
import * as _tensorflow_tfjs_core_dist_io_types from '@tensorflow/tfjs-core/dist/io/types';
import * as _tensorflow_tfjs_layers from '@tensorflow/tfjs-layers';

interface ConsoleLevelFlags {
    log?: boolean;
    warn?: boolean;
    error?: boolean;
    assert?: boolean;
    table?: boolean;
}
interface ConsoleOptions {
    /** local time, eg 13:21:05.123 */
    timestamp?: boolean;
    /** console type (module name), eg [DisplayManager] */
    type?: boolean;
    /** color the prefix per console type (browser devtools only) */
    color?: boolean;
    /** append the calling function, eg [DisplayManager.show] (devtools also link to the calling line) */
    callerFunction?: boolean;
}
declare function setConsoleOptions(options: ConsoleOptions): void;
/** @throws {Error} if no console with type is found */
declare function setConsoleLevelFlagsForType(type: string, levelFlags: ConsoleLevelFlags): void;
declare function setAllConsoleLevelFlags(levelFlags: ConsoleLevelFlags): void;

declare const isInProduction: boolean;
declare const isInDev: boolean;
declare const isInBrowser: boolean;
declare let isInIframe: boolean;
declare const isInWKWebView: boolean;
declare const isInNode: boolean;
declare const isInBluefy: boolean;
declare const isInWebBLE: boolean;
declare const isAndroid: boolean;
declare const isSafari: boolean;
declare const isIOS: boolean;
declare const isMac: boolean;

declare const environment_d_isAndroid: typeof isAndroid;
declare const environment_d_isIOS: typeof isIOS;
declare const environment_d_isInBluefy: typeof isInBluefy;
declare const environment_d_isInBrowser: typeof isInBrowser;
declare const environment_d_isInDev: typeof isInDev;
declare const environment_d_isInIframe: typeof isInIframe;
declare const environment_d_isInNode: typeof isInNode;
declare const environment_d_isInProduction: typeof isInProduction;
declare const environment_d_isInWKWebView: typeof isInWKWebView;
declare const environment_d_isInWebBLE: typeof isInWebBLE;
declare const environment_d_isMac: typeof isMac;
declare const environment_d_isSafari: typeof isSafari;
declare namespace environment_d {
  export {
    environment_d_isAndroid as isAndroid,
    environment_d_isIOS as isIOS,
    environment_d_isInBluefy as isInBluefy,
    environment_d_isInBrowser as isInBrowser,
    environment_d_isInDev as isInDev,
    environment_d_isInIframe as isInIframe,
    environment_d_isInNode as isInNode,
    environment_d_isInProduction as isInProduction,
    environment_d_isInWKWebView as isInWKWebView,
    environment_d_isInWebBLE as isInWebBLE,
    environment_d_isMac as isMac,
    environment_d_isSafari as isSafari,
  };
}

/** The SDK's version - package.json's "version" when it was built, e.g. "0.0.11" ("dev" if running from source) */
declare const Version: string;
/** When this build of the SDK was made (ISO 8601), e.g. "2026-12-14T16:21:00.000Z" ("" if running from source) */
declare const BuildTime: string;

interface Vector2 {
    x: number;
    y: number;
}
interface Vector3 extends Vector2 {
    z: number;
}
interface Quaternion {
    x: number;
    y: number;
    z: number;
    w: number;
}
interface Euler {
    heading: number;
    pitch: number;
    roll: number;
    absolute?: boolean;
}
interface Size2 {
    width: number;
    height: number;
}

type ValueOf<T> = T[keyof T];
type AddProperty<T, Key extends string, Value> = T & {
    [K in Key]: Value;
};
type AddKeysAsPropertyToInterface<Interface, Key extends string> = {
    [Value in keyof Interface]: AddProperty<Interface[Value], Key, Value>;
};
type ExtendInterfaceValues<Interface, T> = {
    [Key in keyof Interface]: [Interface[Key]] extends [undefined] ? T : Interface[Key] & T;
};
type CapitalizeFirstLetter<S extends string> = S extends `${infer First}${infer Rest}` ? `${Uppercase<First>}${Rest}` : S;
type AddPrefix<P extends string, S extends string> = `${P}${CapitalizeFirstLetter<S>}`;
type AddPrefixToInterfaceKeys<Interface, P extends string> = {
    [Key in keyof Interface as `${AddPrefix<P, Key & string>}`]: Interface[Key];
};
type IfAny<T, Y, N> = 0 extends 1 & T ? Y : N;
type OneOrMany<T> = T | T[];

declare const wildcardEventType: "*";
type WildcardEventType = typeof wildcardEventType;
type EventMap<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = {
    [T in keyof EventMessages]: {
        type: T;
        target: Target;
        message: EventMessages[T];
    };
} & {
    [wildcardEventType]: {
        [T in keyof EventMessages]: {
            type: T;
            target: Target;
            message: EventMessages[T];
        };
    }[keyof EventMessages];
};
type EventListenerMap<Target extends any, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = {
    [T in keyof EventMessages]: (event: {
        type: T;
        target: Target;
        message: EventMessages[T];
    }) => void;
} & {
    [wildcardEventType]: (event: Event<Target, EventType, EventMessages>) => void;
};
type Event<Target extends any, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = EventMap<Target, EventType, EventMessages>[keyof EventMessages];
type SpecificEvent<Target extends any, EventType extends string, EventMessages extends Partial<Record<EventType, any>>, SpecificEventType extends EventType> = {
    type: SpecificEventType;
    target: Target;
    message: EventMessages[SpecificEventType];
};
type ListenerEvent<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>, T extends EventType | WildcardEventType> = T extends WildcardEventType ? Event<Target, EventType, EventMessages> : SpecificEvent<Target, EventType, EventMessages, T & EventType>;
type BoundEventListener<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>, K extends EventType | typeof wildcardEventType> = K extends typeof wildcardEventType ? (event: Event<Target, EventType, EventMessages>) => void : (event: SpecificEvent<Target, EventType, EventMessages, K & EventType>) => void;
type BoundEventListeners<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = {
    [K in EventType | typeof wildcardEventType]?: OneOrMany<BoundEventListener<Target, EventType, EventMessages, K>>;
};
type EventDispatcherTypes<Target, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> = {
    Event: Event<Target, EventType, EventMessages>;
    EventMap: EventMap<Target, EventType, EventMessages>;
    EventListenerMap: EventListenerMap<Target, EventType, EventMessages>;
    BoundEventListeners: BoundEventListeners<Target, EventType, EventMessages>;
    EventDispatcher: EventDispatcher<Target, EventType, EventMessages>;
};
type EventDispatcherOptions = {
    once?: boolean;
    immediate?: boolean;
    signal?: AbortSignal;
};
declare class EventDispatcher<Target extends any, EventType extends string, EventMessages extends Partial<Record<EventType, any>>> {
    #private;
    get latestEvents(): Partial<{ [K in EventType]: {
        type: K;
        target: Target;
        message: EventMessages[K];
    }; }>;
    getLatestMessage<K extends EventType>(type: K): EventMessages[K] | undefined;
    constructor(target: Target, validEventTypes: readonly EventType[]);
    addEventListener<T extends EventType | WildcardEventType>(type: T, listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void, options?: EventDispatcherOptions): void;
    removeEventListener<T extends EventType | WildcardEventType>(type: T, listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void): void;
    removeEventListeners<T extends EventType | WildcardEventType>(type: T): void;
    removeAllEventListeners(): void;
    dispatchEvent<T extends EventType>(type: T, message: EventMessages[T]): void;
    waitForEvent<T extends EventType>(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }): Promise<ListenerEvent<Target, EventType, EventMessages, T>>;
}

declare const TrackpadTapGestures: readonly ["tap"];
type TrackpadTapGesture = (typeof TrackpadTapGestures)[number];
declare const TrackpadSwipeGestures: readonly ["swipeLeft", "swipeRight", "swipeUp", "swipeDown"];
type TrackpadSwipeGesture = (typeof TrackpadSwipeGestures)[number];
interface TrackpadInformation {
    index: number;
    /** trackpad size in millimeters */
    actualSize: Size2;
    bitmapSize?: Size2;
}
type TrackpadsInformation = TrackpadInformation[];
interface TrackpadTouch {
    trackpadIndex: number;
    touchIndex: number;
    value: number;
    isDown: boolean;
    position?: Vector2;
    delta?: Vector2;
    area?: number;
    strength?: number;
}
interface TrackpadBitmap {
    width: number;
    height: number;
    rows: Boolean[][];
}
interface TrackpadHeatmap {
    width: number;
    height: number;
    /** per-channel delta from the reference, normalized to [-1, 1] (>0 = touch) */
    rows: number[][];
}
interface TrackpadSensorDataEventMessages {
    trackpadBitmaps: {
        trackpadBitmaps: TrackpadSensorEventMessages["trackpadBitmap"][];
    };
    trackpadTouches: {
        trackpadTouches: TrackpadSensorEventMessages["trackpadTouch"][];
    };
    trackpadTouchMovements: {
        trackpadTouchMovements: TrackpadSensorEventMessages["trackpadTouchMovement"][];
    };
    trackpadTouchPositions: {
        trackpadTouchPositions: TrackpadSensorEventMessages["trackpadTouchPosition"][];
    };
    trackpadGestures: {
        trackpadGestures: TrackpadSensorEventMessages["trackpadGesture"][];
    };
    trackpadTouchStrengths: {
        trackpadTouchStrengths: TrackpadSensorEventMessages["trackpadTouchStrength"][];
    };
    trackpadTouchAreas: {
        trackpadTouchAreas: TrackpadSensorEventMessages["trackpadTouchArea"][];
    };
    trackpadHeatmaps: {
        trackpadHeatmaps: TrackpadSensorEventMessages["trackpadHeatmap"][];
    };
}
interface TrackpadSensorEventMessages {
    trackpadBitmap: {
        trackpadIndex: number;
        bitmap: TrackpadBitmap;
    };
    trackpadTouch: {
        trackpadIndex: number;
        touchIndex: number;
        value: number;
        isDown: boolean;
    };
    trackpadTouchMovement: {
        trackpadIndex: number;
        touchIndex: number;
        delta: Vector2;
    };
    trackpadTouchPosition: {
        trackpadIndex: number;
        touchIndex: number;
        position: Vector2;
    };
    trackpadGesture: {
        trackpadIndex: number;
        gesture: TrackpadTapGesture;
        position: Vector2;
    } | {
        trackpadIndex: number;
        gesture: TrackpadSwipeGesture;
        delta: Vector2;
    };
    trackpadTouchStrength: {
        trackpadIndex: number;
        touchIndex: number;
        strength: number;
    };
    trackpadTouchArea: {
        trackpadIndex: number;
        touchIndex: number;
        area: number;
    };
    trackpadHeatmap: {
        trackpadIndex: number;
        heatmap: TrackpadHeatmap;
    };
    trackpadInformation: {
        trackpadInformation: TrackpadInformation;
    };
    trackpadsInformation: {
        trackpadsInformation: TrackpadsInformation;
    };
    trackpadTouchDown: {
        trackpadIndex: number;
        touchIndex: number;
        position?: Vector2;
    };
    trackpadTouchUp: {
        trackpadIndex: number;
        touchIndex: number;
        position?: Vector2;
    };
    trackpadTap: {
        trackpadIndex: number;
        gesture: TrackpadTapGesture;
        position: Vector2;
    };
    trackpadSwipe: {
        trackpadIndex: number;
        gesture: TrackpadSwipeGesture;
        delta: Vector2;
    };
    trackpadSwipeLeft: {
        trackpadIndex: number;
        gesture: TrackpadSwipeGesture;
        delta: Vector2;
    };
    trackpadSwipeRight: {
        trackpadIndex: number;
        gesture: TrackpadSwipeGesture;
        delta: Vector2;
    };
    trackpadSwipeUp: {
        trackpadIndex: number;
        gesture: TrackpadSwipeGesture;
        delta: Vector2;
    };
    trackpadSwipeDown: {
        trackpadIndex: number;
        gesture: TrackpadSwipeGesture;
        delta: Vector2;
    };
}

interface Range {
    min: number;
    max: number;
    span: number;
}
declare class RangeHelper {
    #private;
    get updatedAtLeastOnce(): boolean;
    get min(): number;
    get max(): number;
    get span(): number;
    get range(): Range;
    set min(newMin: number);
    set max(newMax: number);
    reset(): void;
    update(value: number): void;
    getNormalization(value: number, weightByRange?: boolean, clampValue?: boolean): number;
    updateAndGetNormalization(value: number, weightByRange?: boolean): number;
}

declare const DisplaySegmentCaps: readonly ["flat", "round"];
type DisplaySegmentCap = (typeof DisplaySegmentCaps)[number];
/**
 * How polygons and closed paths decide what's inside (named like canvas's fill rules). "evenodd": inside where an odd
 * number of edges are crossed getting there, so where a shape overlaps itself is a hole. "nonzero": inside unless the
 * edges crossed (counted by direction) cancel out, so overlaps stay filled, as in fonts and canvas's default
 */
declare const DisplayFillRules: readonly ["evenodd", "nonzero"];
type DisplayFillRule = (typeof DisplayFillRules)[number];
declare const DisplayAlignments: readonly ["start", "center", "end"];
type DisplayAlignment = (typeof DisplayAlignments)[number];
declare const DisplayAlignmentDirections: readonly ["horizontal", "vertical"];
type DisplayAlignmentDirection = (typeof DisplayAlignmentDirections)[number];
declare const DisplayDirections: readonly ["right", "left", "up", "down"];
type DisplayDirection = (typeof DisplayDirections)[number];
type DisplayContextState = {
    backgroundColorIndex: number;
    fillColorIndex: number;
    lineColorIndex: number;
    ignoreFill: boolean;
    ignoreLine: boolean;
    fillBackground: boolean;
    fillRule: DisplayFillRule;
    lineWidth: number;
    rotation: number;
    horizontalAlignment: DisplayAlignment;
    verticalAlignment: DisplayAlignment;
    segmentStartCap: DisplaySegmentCap;
    segmentEndCap: DisplaySegmentCap;
    segmentStartRadius: number;
    segmentEndRadius: number;
    cropTop: number;
    cropRight: number;
    cropBottom: number;
    cropLeft: number;
    rotationCropTop: number;
    rotationCropRight: number;
    rotationCropBottom: number;
    rotationCropLeft: number;
    bitmapColorIndices: number[];
    bitmapScaleX: number;
    bitmapScaleY: number;
    spriteColorIndices: number[];
    spriteScaleX: number;
    spriteScaleY: number;
    spriteSheetName?: string;
    spritesLineHeight: number;
    spritesDirection: DisplayDirection;
    spritesLineDirection: DisplayDirection;
    spritesSpacing: number;
    spritesLineSpacing: number;
    spritesAlignment: DisplayAlignment;
    spritesLineAlignment: DisplayAlignment;
};
type DisplayContextStateKey = keyof DisplayContextState;
type PartialDisplayContextState = Partial<DisplayContextState>;

/**
 * How pixels between palette colors are drawn:
 * - "none": each pixel gets its nearest color (crisp: icons, UI, text, pixel art)
 * - "ordered": a fixed 8x8 Bayer pattern mixes neighboring colors (stable between frames, so camera or video frames
 *   don't shimmer)
 * - "floyd-steinberg": each pixel's error spreads to its neighbors (smoothest gradients for still photos)
 * - "atkinson": spreads only 3/4 of the error (higher contrast, cleaner on very few colors, like the original Mac)
 */
type DitherMode = "none" | "ordered" | "floyd-steinberg" | "atkinson";

/** how images become bitmaps (all optional; the defaults match how it's always worked) */
type DisplayImageOptions = {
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
declare function _quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): Promise<{
    /** the quantized image as a PNG (made the first time it's read) */
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    /** the reduced pixels (RGBA) */
    pixels: Uint8ClampedArray<ArrayBuffer>;
}>;
declare function _resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): Promise<{
    /** the quantized image as a PNG (made the first time it's read) */
    readonly blob: Blob;
    colors: string[];
    colorIndices: number[];
    /** the reduced pixels (RGBA) */
    pixels: Uint8ClampedArray<ArrayBuffer>;
}>;
declare function _canvasToBitmaps(canvas: HTMLCanvasElement, numberOfColors: number, mtu: number, options?: DisplayImageOptions): Promise<{
    bitmapRows: DisplayBitmap[][];
    colors: string[];
}>;
declare function _imageToBitmaps(image: CanvasImageSource, width: number, height: number, numberOfColors: number, mtu: number, options?: DisplayImageOptions): Promise<{
    bitmapRows: DisplayBitmap[][];
    colors: string[];
}>;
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
type DisplayImageSize = {
    width: number;
    height: number;
};
type QuantizePixelsOptions = DisplayImageOptions & DisplayImageSize & {
    /** how many colors (2-16) */
    numberOfColors: number;
    /** colors to use (hex), instead of picking the best ones for the image */
    colors?: string[];
};
type QuantizeImageOptions = QuantizePixelsOptions & {
    /** a canvas to draw on (eg one to show the result); one is made if left out */
    canvas?: HTMLCanvasElement;
};
type ResizeImageOptions = DisplayImageSize & Pick<DisplayImageOptions, "resize"> & {
    canvas?: HTMLCanvasElement;
};
type CanvasToBitmapsOptions = DisplayImageOptions & {
    numberOfColors: number;
    /** the largest message (bytes) a bitmap must fit in: the image is split into bitmaps that each fit */
    mtu: number;
};
type ImageToBitmapsOptions = CanvasToBitmapsOptions & DisplayImageSize;
type CanvasToSpriteOptions = DisplayImageOptions & {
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
type ImageToSpriteOptions = CanvasToSpriteOptions & DisplayImageSize;
type CanvasToSpriteSheetOptions = DisplayImageOptions & {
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
type ImageToSpriteSheetOptions = CanvasToSpriteSheetOptions & DisplayImageSize;
/**
 * Reduces RGBA pixels (eg ImageData.data) to a few colors: no canvas needed (works in workers and Node)
 * @example const { colors, colorIndices } = quantizePixels(imageData.data, { width, height, numberOfColors: 4 });
 */
declare function quantizePixels(pixels: Uint8ClampedArray | Uint8Array, options: QuantizePixelsOptions): ReturnType<typeof _quantizePixels>;
/** @deprecated use quantizePixels(pixels, { width, height, numberOfColors, colors, ...options }) */
declare function quantizePixels(pixels: Uint8ClampedArray | Uint8Array, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): ReturnType<typeof _quantizePixels>;
/**
 * Draws an image at a size, on a canvas (made if not given)
 * @example const canvas = resizeImage(image, { width: 160, height: 100, resize: "smooth" });
 */
declare function resizeImage(image: CanvasImageSource, options: ResizeImageOptions): HTMLCanvasElement;
/** @deprecated use resizeImage(image, { width, height, canvas, resize }) */
declare function resizeImage(image: CanvasImageSource, width: number, height: number, canvas?: HTMLCanvasElement, options?: Pick<DisplayImageOptions, "resize">): HTMLCanvasElement;
/**
 * Draws an image at a size and reduces it to a few colors: each pixel's color index, the colors, and a PNG preview
 * @example const { colors, colorIndices } = await resizeAndQuantizeImage(image, { width: 160, height: 100, numberOfColors: 4, dither: "floyd-steinberg" });
 */
declare function resizeAndQuantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): ReturnType<typeof _resizeAndQuantizeImage>;
/** @deprecated use resizeAndQuantizeImage(image, { width, height, numberOfColors, colors, canvas, ...options }) */
declare function resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): ReturnType<typeof _resizeAndQuantizeImage>;
/** the same as resizeAndQuantizeImage */
declare function quantizeImage(image: CanvasImageSource, options: QuantizeImageOptions): ReturnType<typeof _quantizeImage>;
/** @deprecated use quantizeImage(image, { width, height, numberOfColors, colors, canvas, ...options }) */
declare function quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], canvas?: HTMLCanvasElement, options?: DisplayImageOptions): ReturnType<typeof _quantizeImage>;
/**
 * Reduces a canvas to a few colors, split into bitmaps that each fit in a message of mtu bytes (rows of bitmaps)
 * @example const { bitmapRows, colors } = await canvasToBitmaps(canvas, { numberOfColors: 4, mtu: 247 });
 */
declare function canvasToBitmaps(canvas: HTMLCanvasElement, options: CanvasToBitmapsOptions): ReturnType<typeof _canvasToBitmaps>;
/** @deprecated use canvasToBitmaps(canvas, { numberOfColors, mtu, ...options }) */
declare function canvasToBitmaps(canvas: HTMLCanvasElement, numberOfColors: number, mtu: number, options?: DisplayImageOptions): ReturnType<typeof _canvasToBitmaps>;
/** canvasToBitmaps for an image drawn at a size */
declare function imageToBitmaps(image: CanvasImageSource, options: ImageToBitmapsOptions): ReturnType<typeof _imageToBitmaps>;
/** @deprecated use imageToBitmaps(image, { width, height, numberOfColors, mtu, ...options }) */
declare function imageToBitmaps(image: CanvasImageSource, width: number, height: number, numberOfColors: number, mtu: number, options?: DisplayImageOptions): ReturnType<typeof _imageToBitmaps>;
/**
 * Adds a canvas to a sprite sheet as a sprite (a bitmap, with its colors in one of the sheet's palettes)
 * @example await canvasToSprite(canvas, { spriteSheet, spriteName: "logo", numberOfColors: 4 });
 */
declare function canvasToSprite(canvas: HTMLCanvasElement, options: CanvasToSpriteOptions): ReturnType<typeof _canvasToSprite>;
/** @deprecated use canvasToSprite(canvas, { spriteSheet, spriteName, numberOfColors, paletteName, overridePalette, paletteOffset, ...options }) */
declare function canvasToSprite(canvas: HTMLCanvasElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: DisplayImageOptions): ReturnType<typeof _canvasToSprite>;
/** canvasToSprite for an image drawn at a size */
declare function imageToSprite(image: CanvasImageSource, options: ImageToSpriteOptions): ReturnType<typeof _imageToSprite>;
/** @deprecated use imageToSprite(image, { spriteSheet, spriteName, width, height, numberOfColors, paletteName, overridePalette, paletteOffset, ...options }) */
declare function imageToSprite(image: CanvasImageSource, spriteName: string, width: number, height: number, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: DisplayImageOptions): ReturnType<typeof _imageToSprite>;
/**
 * A sprite sheet with a canvas as its sprite (split into strips if it's bigger than maxFileLength)
 * @example const spriteSheet = await canvasToSpriteSheet(canvas, { name: "photo", numberOfColors: 4 });
 */
declare function canvasToSpriteSheet(canvas: HTMLCanvasElement, options: CanvasToSpriteSheetOptions): ReturnType<typeof _canvasToSpriteSheet>;
/** @deprecated use canvasToSpriteSheet(canvas, { name, spriteName, numberOfColors, paletteName, maxFileLength, ...options }) */
declare function canvasToSpriteSheet(canvas: HTMLCanvasElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, maxFileLength?: number, options?: DisplayImageOptions): ReturnType<typeof _canvasToSpriteSheet>;
/**
 * A sprite sheet with an image drawn at a size as its sprite (split into strips if it's bigger than maxFileLength)
 * @example const spriteSheet = await imageToSpriteSheet(image, { name: "photo", width: 160, height: 100, numberOfColors: 4, dither: "floyd-steinberg", resize: "smooth" });
 */
declare function imageToSpriteSheet(image: CanvasImageSource, options: ImageToSpriteSheetOptions): ReturnType<typeof _imageToSpriteSheet>;
/** @deprecated use imageToSpriteSheet(image, { name, spriteName, width, height, numberOfColors, paletteName, maxFileLength, ...options }) */
declare function imageToSpriteSheet(image: CanvasImageSource, spriteSheetName: string, spriteName: string, width: number, height: number, numberOfColors: number, paletteName: string, maxFileLength?: number, options?: DisplayImageOptions): ReturnType<typeof _imageToSpriteSheet>;

type DisplayDrawCallback = (displayManager: DisplayManagerInterface) => Promise<void>;
interface DisplayManagerInterface {
    get isReady(): boolean;
    get device(): Device | undefined;
    get contextState(): DisplayContextState;
    serializeContextState(other?: PartialDisplayContextState): DisplayContextCommand[];
    setContextState(newState: PartialDisplayContextState, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    parseContextCommands(dataView: DataView): Promise<void>;
    flushContextCommands(isSending?: boolean): Promise<void>;
    get brightness(): number;
    setBrightness(newDisplayBrightness: number, sendImmediately?: boolean): Promise<void>;
    setDrawCallback(drawCallback?: DisplayDrawCallback): void;
    get drawCallback(): DisplayDrawCallback | undefined;
    draw(): Promise<void>;
    get isWaitingToDraw(): boolean;
    get isDrawing(): boolean;
    show(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean): Promise<void>;
    clear(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean): Promise<void>;
    get colors(): string[];
    get numberOfColors(): number;
    /**
     * Colors change with the frame: sent before a show, they change when that frame appears (so what's on screen isn't
     * recolored before it's replaced). Sent without a show (eg sendImmediately, to recolor what's on screen without
     * redrawing it), they change right away
     */
    setColor(colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    serializeColors(other?: string[]): DisplayContextCommand[];
    assertValidColorIndex(colorIndex: number): void;
    assertValidLineWidth(lineWidth: number): void;
    assertValidNumberOfColors(numberOfColors: number): void;
    assertValidBitmap(bitmap: DisplayBitmap, checkSize?: boolean): void;
    get opacities(): number[];
    /** changes with the frame, like setColor */
    setColorOpacity(colorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /** changes with the frame, like setColor */
    setOpacity(opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    serializeOpacities(other?: number[]): DisplayContextCommand[];
    saveContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    restoreContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectFillColor(fillColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectBackgroundColor(backgroundColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectLineColor(lineColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setLineWidth(lineWidth: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setIgnoreFill(ignoreFill: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setIgnoreLine(ignoreLine: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setFillBackground(fillBackground: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /** how polygons and closed paths decide what's inside: "evenodd" (the default) or "nonzero" (see DisplayFillRules) */
    setFillRule(fillRule: DisplayFillRule, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setAlignment(alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetAlignment(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotation(rotation: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRotation(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentStartCap(segmentStartCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentEndCap(segmentEndCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentCap(segmentCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentStartRadius(segmentStartRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentEndRadius(segmentEndRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentRadius(segmentRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropTop(cropTop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropRight(cropRight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropBottom(cropBottom: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropLeft(cropLeft: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearCrop(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropTop(rotationCropTop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropRight(rotationCropRight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropBottom(rotationCropBottom: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropLeft(rotationCropLeft: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRotationCrop(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectBitmapColor(bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get bitmapColorIndices(): number[];
    get bitmapColors(): string[];
    selectBitmapColors(bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapColor(bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapColorOpacity(bitmapColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleDirection(direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleX(bitmapScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleY(bitmapScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScale(bitmapScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetBitmapScale(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectSpriteColor(spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get spriteColorIndices(): number[];
    get spriteColors(): string[];
    selectSpriteColors(spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteColors(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteColor(spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteColorOpacity(spriteColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleDirection(direction: DisplayScaleDirection, spriteScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleX(spriteScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleY(spriteScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScale(spriteScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteScale(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineHeight(spritesLineHeight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesDirectionGeneric(direction: DisplayDirection, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesDirection(spritesDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineDirection(spritesLineDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesSpacingGeneric(spacing: number, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesSpacing(spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineSpacing(spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesAlignmentGeneric(alignment: DisplayAlignment, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesAlignment(spritesAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineAlignment(spritesLineAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRect(x: number, y: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawRect(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawRoundRect(offsetX: number, offsetY: number, width: number, height: number, borderRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCircle(offsetX: number, offsetY: number, radius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawRegularPolygon(offsetX: number, offsetY: number, radius: number, numberOfSides: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawPolygon(points: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawWireframe(wireframe: DisplayWireframe, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCurve(curveType: DisplayBezierCurveType, controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCurves(curveType: DisplayBezierCurveType, controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawQuadraticBezierCurve(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawQuadraticBezierCurves(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCubicBezierCurve(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCubicBezierCurves(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    _drawPath(isClosed: boolean, curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawPath(curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawClosedPath(curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSegment(startX: number, startY: number, endX: number, endY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSegments(points: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawArc(offsetX: number, offsetY: number, radius: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawArcEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawBitmap(offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    runContextCommand(command: DisplayContextCommand, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    runContextCommands(commands: DisplayContextCommand[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    imageToBitmap(image: CanvasImageSource, width: number, height: number, numberOfColors?: number, options?: DisplayImageOptions): Promise<{
        blob: Blob;
        bitmap: DisplayBitmap;
    }>;
    quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, options?: DisplayImageOptions): Promise<{
        blob: Blob;
        colors: string[];
        colorIndices: number[];
    }>;
    resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): Promise<{
        blob: Blob;
        colors: string[];
        colorIndices: number[];
    }>;
    uploadSpriteSheet(spriteSheet: DisplaySpriteSheet): Promise<void>;
    uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]): Promise<void>;
    selectSpriteSheet(spriteSheetName: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSprite(offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    textToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLines;
    textToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[]): DisplaySpriteLinesMetrics;
    drawSprites(offsetX: number, offsetY: number, spriteLines: DisplaySpriteLines, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSpriteText(offsetX: number, offsetY: number, string: string, requireAllOrOptions?: boolean | DrawSpriteTextOptions, maxLineBreadth?: number, separators?: string[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /** @deprecated renamed drawSpriteText */
    drawSpritesString(...args: Parameters<DisplayManagerInterface["drawSpriteText"]>): Promise<void>;
    /** @deprecated renamed textToSpriteLines */
    stringToSpriteLines(...args: Parameters<DisplayManagerInterface["textToSpriteLines"]>): DisplaySpriteLines;
    /** @deprecated renamed textToSpriteLinesMetrics */
    stringToSpriteLinesMetrics(...args: Parameters<DisplayManagerInterface["textToSpriteLinesMetrics"]>): DisplaySpriteLinesMetrics;
    assertLoadedSpriteSheet(spriteSheetName: string): void;
    assertSelectedSpriteSheet(spriteSheetName: string, isSending?: boolean): void;
    assertAnySelectedSpriteSheet(isSending?: boolean): void;
    assertSprite(spriteName: string, isSending?: boolean): void;
    getSprite(spriteName: string, isSending?: boolean): DisplaySprite | undefined;
    getSpriteSheetPalette(paletteName: string, isSending?: boolean): DisplaySpriteSheetPalette | undefined;
    drawSpriteFromSpriteSheet(offsetX: number, offsetY: number, spriteName: string, spriteSheet: DisplaySpriteSheet, paletteName?: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    getSelectedSpriteSheet(isSending?: boolean): DisplaySpriteSheet | undefined;
    getSelectedSpriteSheetIndex(isSending?: boolean): number | undefined;
    getSelectedSpriteSheetName(isSending?: boolean): string | undefined;
    spriteSheets: Record<string, DisplaySpriteSheet>;
    spriteSheetIndices: Record<string, number>;
    getSpriteSheetByIndex(index: number): DisplaySpriteSheet | undefined;
    assertSpriteSheetPalette(paletteName: string, isSending?: boolean): void;
    selectSpriteSheetPalette(paletteName: string, offset?: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    serializeSpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean): ArrayBuffer;
    parseSpriteSheet(dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean): DisplaySpriteSheet;
    startSprite(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    endSprite(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
}
/** drawSpriteText's options (its 4th argument, instead of requireAll, maxLineBreadth and separators) */
type DrawSpriteTextOptions = {
    /**
     * The palette slot (a number, 0 to numberOfColors - 1) the glyphs draw in, for this text only: their color 1 is
     * mapped to it while drawing, then the mapping goes back. Left out: whatever selectSpriteColor set. The slot's color is
     * set with setColor (eg setColor(1, "white"), then colorIndex: 1).
     *
     * Applying it and putting it back costs a few bytes per frame (strings in a row with the same colorIndex share it).
     * For text drawn every frame, call selectSpriteColor(1, slot) and setSpritesLineHeight(...) once instead: they stay
     * set, so later frames send nothing extra.
     *
     * Text on a color: glyphs from fontToSpriteSheet draw their holes (the inside of "o", "d") in their color 0, which is
     * the display's background (slot 0) unless mapped. Outside a sprite, each draw also replaces the box it covers, so
     * text over a shape needs setFillBackground(true) with the shape's slot as its background color, and its color 0
     * mapped to that slot too (selectSpriteColor(0, slot)). Inside a sprite (startSprite...endSprite) shapes layer, so
     * just map color 0. Text directly over an image or gradient keeps flat-colored holes
     */
    colorIndex?: number;
    /** throw if a character isn't in any uploaded sheet (default false: it's skipped) */
    requireAll?: boolean;
    /** wrap lines wider than this (px) */
    maxLineBreadth?: number;
    /** where lines may wrap (default: spaces) */
    separators?: string[];
    /**
     * Background colors behind parts of the text, like highlighting text with the mouse: each covers the characters
     * from start to end (string positions, as text.slice(start, end) or a textarea's selection), line by line, tight to
     * them. Later ones are drawn over earlier ones. Drawn inside a sprite the size of the text (so rotation and scale
     * keep it together), so not while defining a sprite. Costs more to send than plain text (eg about 55 bytes more
     * for one highlight on one line), so use it for what's meant to stand out
     * @example highlights: [{ start: 4, end: 9, backgroundColorIndex: 2 }]
     */
    highlights?: DisplaySpritesHighlight[];
};
/** @deprecated renamed DrawSpriteTextOptions */
type DrawSpritesStringOptions = DrawSpriteTextOptions;
/** part of the text with a background color (drawSpriteText's highlights) */
type DisplaySpritesHighlight = {
    /** the first character (a string position, as text.slice(start, end)) */
    start: number;
    /** after the last character */
    end: number;
    /** the palette slot behind these characters (and inside their holes, like the inside of an "o") */
    backgroundColorIndex: number;
    /** the palette slot the characters themselves draw in (default: the rest of the text's) */
    colorIndex?: number;
};

declare const DisplayContextCommandTypes: readonly ["show", "clear", "setColor", "setColorOpacity", "setOpacity", "saveContext", "restoreContext", "selectBackgroundColor", "selectFillColor", "selectLineColor", "setIgnoreFill", "setIgnoreLine", "setFillBackground", "setLineWidth", "setRotation", "clearRotation", "setHorizontalAlignment", "setVerticalAlignment", "resetAlignment", "setSegmentStartCap", "setSegmentEndCap", "setSegmentCap", "setSegmentStartRadius", "setSegmentEndRadius", "setSegmentRadius", "setCropTop", "setCropRight", "setCropBottom", "setCropLeft", "clearCrop", "setRotationCropTop", "setRotationCropRight", "setRotationCropBottom", "setRotationCropLeft", "clearRotationCrop", "selectBitmapColor", "selectBitmapColors", "setBitmapScaleX", "setBitmapScaleY", "setBitmapScale", "resetBitmapScale", "selectSpriteColor", "selectSpriteColors", "resetSpriteColors", "setSpriteScaleX", "setSpriteScaleY", "setSpriteScale", "resetSpriteScale", "setSpritesLineHeight", "setSpritesDirection", "setSpritesLineDirection", "setSpritesSpacing", "setSpritesLineSpacing", "setSpritesAlignment", "setSpritesLineAlignment", "clearRect", "drawRect", "drawRoundRect", "drawCircle", "drawArc", "drawEllipse", "drawArcEllipse", "drawSegment", "drawSegments", "drawRegularPolygon", "drawPolygon", "drawWireframe", "drawQuadraticBezierCurve", "drawQuadraticBezierCurves", "drawCubicBezierCurve", "drawCubicBezierCurves", "drawPath", "drawClosedPath", "drawBitmap", "selectSpriteSheet", "drawSprite", "drawSprites", "startSprite", "endSprite", "clearContext", "setFillRule"];
type DisplayContextCommandType = (typeof DisplayContextCommandTypes)[number];
declare const DisplaySpriteContextCommandTypes: readonly ["selectFillColor", "selectLineColor", "setIgnoreFill", "setIgnoreLine", "setFillRule", "setLineWidth", "setRotation", "clearRotation", "setVerticalAlignment", "setHorizontalAlignment", "resetAlignment", "setSegmentStartCap", "setSegmentEndCap", "setSegmentCap", "setSegmentStartRadius", "setSegmentEndRadius", "setSegmentRadius", "setCropTop", "setCropRight", "setCropBottom", "setCropLeft", "clearCrop", "setRotationCropTop", "setRotationCropRight", "setRotationCropBottom", "setRotationCropLeft", "clearRotationCrop", "selectBitmapColor", "selectBitmapColors", "setBitmapScaleX", "setBitmapScaleY", "setBitmapScale", "resetBitmapScale", "selectSpriteColor", "selectSpriteColors", "resetSpriteColors", "setSpriteScaleX", "setSpriteScaleY", "setSpriteScale", "resetSpriteScale", "clearRect", "drawRect", "drawRoundRect", "drawCircle", "drawEllipse", "drawRegularPolygon", "drawPolygon", "drawWireframe", "drawQuadraticBezierCurve", "drawQuadraticBezierCurves", "drawCubicBezierCurve", "drawCubicBezierCurves", "drawPath", "drawClosedPath", "drawSegment", "drawSegments", "drawArc", "drawArcEllipse", "drawBitmap", "drawSprite"];
type DisplaySpriteContextCommandType = (typeof DisplaySpriteContextCommandTypes)[number];
interface BaseDisplayContextCommand {
    type: DisplayContextCommandType | "runDisplayContextCommands";
    hide?: boolean;
}
interface SimpleDisplayCommand extends BaseDisplayContextCommand {
    type: "show" | "clear" | "saveContext" | "restoreContext" | "clearRotation" | "clearCrop" | "clearRotationCrop" | "resetBitmapScale" | "resetSpriteColors" | "resetSpriteScale" | "resetAlignment" | "endSprite" | "clearContext";
}
interface SetDisplayColorCommand extends BaseDisplayContextCommand {
    type: "setColor";
    colorIndex: number;
    color: DisplayColorRGBOrString;
}
interface SetDisplayColorOpacityCommand extends BaseDisplayContextCommand {
    type: "setColorOpacity";
    colorIndex: number;
    opacity: number;
}
interface SetDisplayOpacityCommand extends BaseDisplayContextCommand {
    type: "setOpacity";
    opacity: number;
}
interface SetDisplayHorizontalAlignmentCommand extends BaseDisplayContextCommand {
    type: "setHorizontalAlignment";
    horizontalAlignment: DisplayAlignment;
}
interface SetDisplayVerticalAlignmentCommand extends BaseDisplayContextCommand {
    type: "setVerticalAlignment";
    verticalAlignment: DisplayAlignment;
}
interface SelectDisplayBackgroundColorCommand extends BaseDisplayContextCommand {
    type: "selectBackgroundColor";
    backgroundColorIndex: number;
}
interface SelectDisplayFillColorCommand extends BaseDisplayContextCommand {
    type: "selectFillColor";
    fillColorIndex: number;
}
interface SelectDisplayLineColorCommand extends BaseDisplayContextCommand {
    type: "selectLineColor";
    lineColorIndex: number;
}
interface SelectDisplayIgnoreFillCommand extends BaseDisplayContextCommand {
    type: "setIgnoreFill";
    ignoreFill: boolean;
}
interface SelectDisplayIgnoreLineCommand extends BaseDisplayContextCommand {
    type: "setIgnoreLine";
    ignoreLine: boolean;
}
interface SelectDisplayFillBackgroundCommand extends BaseDisplayContextCommand {
    type: "setFillBackground";
    fillBackground: boolean;
}
interface SetDisplayFillRuleCommand extends BaseDisplayContextCommand {
    type: "setFillRule";
    fillRule: DisplayFillRule;
}
interface SetDisplayLineWidthCommand extends BaseDisplayContextCommand {
    type: "setLineWidth";
    lineWidth: number;
}
interface SetDisplayRotationCommand extends BaseDisplayContextCommand {
    type: "setRotation";
    rotation: number;
    isRadians?: boolean;
}
interface SetDisplaySegmentStartCapCommand extends BaseDisplayContextCommand {
    type: "setSegmentStartCap";
    segmentStartCap: DisplaySegmentCap;
}
interface SetDisplaySegmentEndCapCommand extends BaseDisplayContextCommand {
    type: "setSegmentEndCap";
    segmentEndCap: DisplaySegmentCap;
}
interface SetDisplaySegmentCapCommand extends BaseDisplayContextCommand {
    type: "setSegmentCap";
    segmentCap: DisplaySegmentCap;
}
interface SetDisplaySegmentStartRadiusCommand extends BaseDisplayContextCommand {
    type: "setSegmentStartRadius";
    segmentStartRadius: number;
}
interface SetDisplaySegmentEndRadiusCommand extends BaseDisplayContextCommand {
    type: "setSegmentEndRadius";
    segmentEndRadius: number;
}
interface SetDisplaySegmentRadiusCommand extends BaseDisplayContextCommand {
    type: "setSegmentRadius";
    segmentRadius: number;
}
interface SetDisplayCropTopCommand extends BaseDisplayContextCommand {
    type: "setCropTop";
    cropTop: number;
}
interface SetDisplayCropRightCommand extends BaseDisplayContextCommand {
    type: "setCropRight";
    cropRight: number;
}
interface SetDisplayCropBottomCommand extends BaseDisplayContextCommand {
    type: "setCropBottom";
    cropBottom: number;
}
interface SetDisplayCropLeftCommand extends BaseDisplayContextCommand {
    type: "setCropLeft";
    cropLeft: number;
}
interface SetDisplayRotationCropTopCommand extends BaseDisplayContextCommand {
    type: "setRotationCropTop";
    rotationCropTop: number;
}
interface SetDisplayRotationCropRightCommand extends BaseDisplayContextCommand {
    type: "setRotationCropRight";
    rotationCropRight: number;
}
interface SetDisplayRotationCropBottomCommand extends BaseDisplayContextCommand {
    type: "setRotationCropBottom";
    rotationCropBottom: number;
}
interface SetDisplayRotationCropLeftCommand extends BaseDisplayContextCommand {
    type: "setRotationCropLeft";
    rotationCropLeft: number;
}
interface SelectDisplayBitmapColorIndexCommand extends BaseDisplayContextCommand {
    type: "selectBitmapColor";
    bitmapColorIndex: number;
    colorIndex: number;
}
interface SelectDisplayBitmapColorIndicesCommand extends BaseDisplayContextCommand {
    type: "selectBitmapColors";
    bitmapColorPairs: DisplayBitmapColorPair[];
}
interface SetDisplayBitmapScaleXCommand extends BaseDisplayContextCommand {
    type: "setBitmapScaleX";
    bitmapScaleX: number;
}
interface SetDisplayBitmapScaleYCommand extends BaseDisplayContextCommand {
    type: "setBitmapScaleY";
    bitmapScaleY: number;
}
interface SetDisplayBitmapScaleCommand extends BaseDisplayContextCommand {
    type: "setBitmapScale";
    bitmapScale: number;
}
interface SelectDisplaySpriteColorIndexCommand extends BaseDisplayContextCommand {
    type: "selectSpriteColor";
    spriteColorIndex: number;
    colorIndex: number;
}
interface SelectDisplaySpriteColorIndicesCommand extends BaseDisplayContextCommand {
    type: "selectSpriteColors";
    spriteColorPairs: DisplaySpriteColorPair[];
}
interface SetDisplaySpriteScaleXCommand extends BaseDisplayContextCommand {
    type: "setSpriteScaleX";
    spriteScaleX: number;
}
interface SetDisplaySpriteScaleYCommand extends BaseDisplayContextCommand {
    type: "setSpriteScaleY";
    spriteScaleY: number;
}
interface SetDisplaySpriteScaleCommand extends BaseDisplayContextCommand {
    type: "setSpriteScale";
    spriteScale: number;
}
interface SetDisplaySpritesLineHeightCommand extends BaseDisplayContextCommand {
    type: "setSpritesLineHeight";
    spritesLineHeight: number;
}
interface SetDisplaySpritesDirectionCommand extends BaseDisplayContextCommand {
    type: "setSpritesDirection";
    spritesDirection: DisplayDirection;
}
interface SetDisplaySpritesLineDirectionCommand extends BaseDisplayContextCommand {
    type: "setSpritesLineDirection";
    spritesLineDirection: DisplayDirection;
}
interface SetDisplaySpritesSpacingCommand extends BaseDisplayContextCommand {
    type: "setSpritesSpacing";
    spritesSpacing: number;
}
interface SetDisplaySpritesLineSpacingCommand extends BaseDisplayContextCommand {
    type: "setSpritesLineSpacing";
    spritesLineSpacing: number;
}
interface SetDisplaySpritesAlignmentCommand extends BaseDisplayContextCommand {
    type: "setSpritesAlignment";
    spritesAlignment: DisplayAlignment;
}
interface SetDisplaySpritesLineAlignmentCommand extends BaseDisplayContextCommand {
    type: "setSpritesLineAlignment";
    spritesLineAlignment: DisplayAlignment;
}
interface BasePositionDisplayContextCommand extends BaseDisplayContextCommand {
    x: number;
    y: number;
}
interface BaseOffsetPositionDisplayContextCommand extends BaseDisplayContextCommand {
    offsetX: number;
    offsetY: number;
}
interface BaseSizeDisplayContextCommand extends BaseDisplayContextCommand {
    width: number;
    height: number;
}
interface BaseDisplayRectCommand extends BasePositionDisplayContextCommand, BaseSizeDisplayContextCommand {
}
interface BaseDisplayCenterRectCommand extends BaseOffsetPositionDisplayContextCommand, BaseSizeDisplayContextCommand {
}
interface ClearDisplayRectCommand extends BaseDisplayRectCommand {
    type: "clearRect";
}
interface DrawDisplayRectCommand extends BaseDisplayCenterRectCommand {
    type: "drawRect";
}
interface DrawDisplayRoundedRectCommand extends BaseOffsetPositionDisplayContextCommand, BaseSizeDisplayContextCommand {
    type: "drawRoundRect";
    borderRadius: number;
}
interface DrawDisplayCircleCommand extends BaseOffsetPositionDisplayContextCommand {
    type: "drawCircle";
    radius: number;
}
interface DrawDisplayEllipseCommand extends BaseOffsetPositionDisplayContextCommand {
    type: "drawEllipse";
    radiusX: number;
    radiusY: number;
}
interface DrawDisplayRegularPolygonCommand extends BaseOffsetPositionDisplayContextCommand {
    type: "drawRegularPolygon";
    radius: number;
    numberOfSides: number;
}
interface DrawDisplayPolygonCommand extends BaseDisplayContextCommand {
    type: "drawPolygon";
    points: Vector2[];
}
interface DrawDisplaySegmentCommand extends BaseDisplayContextCommand {
    type: "drawSegment";
    startX: number;
    startY: number;
    endX: number;
    endY: number;
}
interface DrawDisplaySegmentsCommand extends BaseDisplayContextCommand {
    type: "drawSegments";
    points: Vector2[];
}
interface DrawDisplayBezierCurveCommand extends BaseDisplayContextCommand {
    type: "drawQuadraticBezierCurve" | "drawQuadraticBezierCurves" | "drawCubicBezierCurve" | "drawCubicBezierCurves";
    controlPoints: Vector2[];
}
interface DrawDisplayPathCommand extends BaseDisplayContextCommand {
    type: "drawPath" | "drawClosedPath";
    curves: DisplayBezierCurve[];
}
interface DrawDisplayWireframeCommand extends BaseDisplayContextCommand {
    type: "drawWireframe";
    wireframe: DisplayWireframe;
}
interface DrawDisplayArcCommand extends BaseOffsetPositionDisplayContextCommand {
    type: "drawArc";
    radius: number;
    startAngle: number;
    angleOffset: number;
    isRadians?: boolean;
}
interface DrawDisplayArcEllipseCommand extends BaseOffsetPositionDisplayContextCommand {
    type: "drawArcEllipse";
    radiusX: number;
    radiusY: number;
    startAngle: number;
    angleOffset: number;
    isRadians?: boolean;
}
interface DrawDisplayBitmapCommand extends BaseOffsetPositionDisplayContextCommand {
    type: "drawBitmap";
    bitmap: DisplayBitmap;
}
interface SelectDisplaySpriteSheetCommand extends BaseDisplayContextCommand {
    type: "selectSpriteSheet";
    spriteSheetIndex: number;
}
interface DrawDisplaySpriteCommand extends BaseOffsetPositionDisplayContextCommand {
    type: "drawSprite";
    spriteIndex: number;
}
interface DrawDisplaySpritesCommand extends BaseOffsetPositionDisplayContextCommand {
    type: "drawSprites";
    spriteSerializedLines: DisplaySpriteSerializedLines;
}
interface StartDisplaySpriteCommand extends BaseDisplayCenterRectCommand {
    type: "startSprite";
}
type DisplayContextCommand = SimpleDisplayCommand | SetDisplayFillRuleCommand | SetDisplayColorCommand | SetDisplayColorOpacityCommand | SetDisplayOpacityCommand | SelectDisplayBackgroundColorCommand | SelectDisplayFillColorCommand | SelectDisplayLineColorCommand | SetDisplayLineWidthCommand | SetDisplayRotationCommand | SetDisplaySegmentStartCapCommand | SetDisplaySegmentEndCapCommand | SetDisplaySegmentCapCommand | SetDisplaySegmentStartRadiusCommand | SetDisplaySegmentEndRadiusCommand | SetDisplaySegmentRadiusCommand | SetDisplayCropTopCommand | SetDisplayCropRightCommand | SetDisplayCropBottomCommand | SetDisplayCropLeftCommand | SetDisplayRotationCropTopCommand | SetDisplayRotationCropRightCommand | SetDisplayRotationCropBottomCommand | SetDisplayRotationCropLeftCommand | SelectDisplayBitmapColorIndexCommand | SelectDisplayBitmapColorIndicesCommand | SetDisplayBitmapScaleXCommand | SetDisplayBitmapScaleYCommand | SetDisplayBitmapScaleCommand | SelectDisplaySpriteColorIndexCommand | SelectDisplaySpriteColorIndicesCommand | SetDisplaySpriteScaleXCommand | SetDisplaySpriteScaleYCommand | SetDisplaySpriteScaleCommand | ClearDisplayRectCommand | DrawDisplayRectCommand | DrawDisplayRoundedRectCommand | DrawDisplayCircleCommand | DrawDisplayEllipseCommand | DrawDisplayRegularPolygonCommand | DrawDisplayPolygonCommand | DrawDisplaySegmentCommand | DrawDisplaySegmentsCommand | DrawDisplayArcCommand | DrawDisplayArcEllipseCommand | DrawDisplayBitmapCommand | DrawDisplaySpriteCommand | DrawDisplaySpritesCommand | SelectDisplaySpriteSheetCommand | SetDisplayHorizontalAlignmentCommand | SetDisplayVerticalAlignmentCommand | SetDisplaySpritesDirectionCommand | SetDisplaySpritesLineDirectionCommand | SetDisplaySpritesSpacingCommand | SetDisplaySpritesLineSpacingCommand | SetDisplaySpritesAlignmentCommand | SetDisplaySpritesLineAlignmentCommand | SetDisplaySpritesLineHeightCommand | DrawDisplayWireframeCommand | DrawDisplayBezierCurveCommand | DrawDisplayPathCommand | SelectDisplayIgnoreFillCommand | SelectDisplayIgnoreLineCommand | SelectDisplayFillBackgroundCommand | StartDisplaySpriteCommand;

/** offset in unscaled sprite pixels: `along` the sprites direction, `across` toward the next line */
type DisplaySpriteOffset = {
    along?: number;
    across?: number;
};
/**
 * moves the cursor for the rest of the line (e.g. kerning, or a baseline shift with `across`).
 * A number is an `along` offset: negative pulls the next sprites closer
 */
type DisplaySpriteShiftOp = {
    shift: number | DisplaySpriteOffset;
};
/**
 * draws the next sprite centered over the previous sprite without advancing (like a combining sprite),
 * optionally offset - e.g. to place a diacritic by hand
 */
type DisplaySpriteAttachOp = {
    attach: true | DisplaySpriteOffset;
};
/** a positioning op inside a sprite line (sent as the reserved sprite index 255) */
type DisplaySpriteOp = DisplaySpriteShiftOp | DisplaySpriteAttachOp;
/** a sprite name, or a positioning op */
type DisplaySpriteLineEntry = string | DisplaySpriteOp;
type DisplaySpriteSubLine = {
    spriteSheetName: string;
    /** sprite names, optionally mixed with positioning ops ({shift} / {attach}) */
    spriteNames: DisplaySpriteLineEntry[];
};
type DisplaySpriteLine = DisplaySpriteSubLine[];
type DisplaySpriteLines = DisplaySpriteLine[];
type DisplaySpriteSerializedSubLine = {
    spriteSheetIndex: number;
    /** sprite indices, optionally mixed with positioning ops */
    spriteIndices: (number | DisplaySpriteOp)[];
};
type DisplaySpriteSerializedLine = DisplaySpriteSerializedSubLine[];
type DisplaySpriteSerializedLines = DisplaySpriteSerializedLine[];
type DisplaySprite = {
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
type DisplaySpriteSheetPalette = {
    name: string;
    numberOfColors: number;
    colors: string[];
    opacities?: number[];
};
/** set on sprite sheets made from fonts (fontToSpriteSheet) */
type DisplaySpriteSheetMetrics = {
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
type DisplaySpriteSheetKerning = Record<string, Record<string, number>>;
type DisplaySpriteSheet = {
    name: string;
    metrics?: DisplaySpriteSheetMetrics;
    /** set by fontToSpriteSheet with `kerning: true`: drawing text with the sheet then applies it */
    kerning?: DisplaySpriteSheetKerning;
    palettes?: DisplaySpriteSheetPalette[];
    sprites: DisplaySprite[];
};
type FontToSpriteSheetOptions = {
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
/** what parseFont takes: the font file's bytes, a File or Blob, a fetch Response, or a URL to fetch it from */
type FontSource = ArrayBuffer | ArrayBufferView | Blob | Response | string | URL;
/**
 * Reads a font (TTF, OTF, WOFF or WOFF2) for fontToSpriteSheet.
 * @example await parseFont("fonts/Roboto.ttf") // a URL (fetched)
 * @example await parseFont(fileInput.files[0]) // a File or Blob
 * @example await parseFont(arrayBuffer) // the file's bytes (eg fs.readFileSync(path) in Node)
 */
declare function parseFont(source: FontSource): Promise<opentype.Font>;
declare function getFontUnicodeRange(font: Font): Range | undefined;
declare const englishRegex: RegExp;
type FontMetrics = {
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
declare function getFontMetrics(font: Font | Font[], options: FontToSpriteSheetOptions & {
    fontSize: number;
}): FontMetrics;
declare function getFontMetrics(font: Font | Font[], fontSize: number, options?: FontToSpriteSheetOptions): FontMetrics;
/**
 * Turns a font (or a list of fonts, used like CSS font-family fallbacks) into a sprite sheet, one sprite per character.
 * @example fontToSpriteSheet(font, { fontSize: 32, name: "english" })
 * @example fontToSpriteSheet([latinFont, chineseFont], { fontSize: 24, characterSet: "all", characters: "Hello 你好" })
 */
declare function fontToSpriteSheet(font: Font | Font[], options: FontToSpriteSheetOptions & {
    fontSize: number;
}): Promise<DisplaySpriteSheet>;
/** the original signature: same as fontToSpriteSheet(font, { fontSize, name, ...options }) */
declare function fontToSpriteSheet(font: Font | Font[], fontSize: number, spriteSheetName?: string, options?: FontToSpriteSheetOptions): Promise<DisplaySpriteSheet>;
declare function textToSprites(string: string, spriteSheet: DisplaySpriteSheet, requireAll?: boolean): DisplaySprite[];
declare function textToSpriteLines(string: string, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], 
/** called for each character no sprite (or base + marks, or joined form) draws */
onMissingCharacter?: (character: string) => void): DisplaySpriteLines;
/** the part of the string a sprite line entry came from: string.slice(start, end), like a selection */
type DisplaySpriteRange = {
    start: number;
    end: number;
};
/** ranges[line][subLine][entry]: the same shape as the sprite lines, each entry's range in the string */
type DisplaySpriteLinesRanges = DisplaySpriteRange[][][];
/**
 * textToSpriteLines, and where each sprite line entry came from in the string (by index, like string.slice), eg to
 * highlight part of the text. An accent drawn as its own sprite, a joined form or a kerning op gets the range of the
 * character it belongs to (so a range covers whole characters: "é" as e + ´ is one character)
 */
declare function textToSpriteLinesWithRanges(string: string, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], 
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
declare function getMissingSpriteCharacters(text: string, spriteSheets: Record<string, DisplaySpriteSheet> | DisplaySpriteSheet[]): string;
declare function getFontMaxHeight(font: Font, fontSize: number): number;
declare function getMaxSpriteSheetSize(spriteSheet: DisplaySpriteSheet): DisplaySize;
/** a sprite, or a positioning op */
type DisplayExpandedSpriteLineEntry = DisplaySprite | DisplaySpriteOp;
/** a rectangle a range of the text covers on one line, in the text block's own coordinates */
type DisplaySpriteRangeRect = {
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
declare function getSpriteLinesRangeRects(spriteLines: DisplaySpriteLines, ranges: DisplaySpriteLinesRanges, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, range: DisplaySpriteRange): {
    rects: DisplaySpriteRangeRect[];
    localSize: {
        width: number;
        height: number;
    };
};
/** a run of a line's sprites drawn the same way (eg the highlighted part), and the rectangle it covers */
type DisplaySpriteLineRun<Key> = {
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
declare function getSpriteLinesRuns<Key>(spriteLines: DisplaySpriteLines, ranges: DisplaySpriteLinesRanges, spriteSheets: Record<string, DisplaySpriteSheet>, contextState: DisplayContextState, getKey: (range: DisplaySpriteRange | undefined) => Key): {
    runs: DisplaySpriteLineRun<Key>[];
    localSize: {
        width: number;
        height: number;
    };
    areSpritesDirectionsOrthogonal: boolean;
    lineBreadths: number[];
};
type DisplaySpriteLinesMetrics = {
    localSize: DisplaySize;
    size: DisplaySize;
    lineBreadths: number[];
    expandedSpritesLines: DisplayExpandedSpriteLineEntry[][];
    numberOfLines: number;
};
/** @deprecated renamed textToSprites */
declare const stringToSprites: typeof textToSprites;
/** @deprecated renamed textToSpriteLines */
declare const stringToSpriteLines: typeof textToSpriteLines;
/** @deprecated renamed textToSpriteLinesWithRanges */
declare const stringToSpriteLinesWithRanges: typeof textToSpriteLinesWithRanges;

declare function concatenateArrayBuffers(...arrayBuffers: any[]): ArrayBuffer;
type FileLike = number[] | ArrayBuffer | DataView | Uint8Array | URL | string | File | Buffer | Blob;

/**
 * How a device's firmware can be updated
 * - "smp": mcumgr/SMP (Zephyr, MCUboot)
 * - "dfu": Nordic Secure DFU (nRF5 SDK 15+ secure bootloader, buttonless service 0xFE59)
 * - "legacyDfu": Nordic Legacy DFU (nRF5 SDK 11 / Adafruit nRF52 bootloader). Node.js only - Web Bluetooth blocklists it
 * - "fileTransfer": the app image (.bin) is sent as a "firmware" file over any connection (bluetooth, websocket, udp),
 *   and the device flashes it itself (ESP32: esp_ota). Available when the device's fileTypes include "firmware"
 */
declare const FirmwareUpdateTypes: readonly ["smp", "dfu", "legacyDfu", "fileTransfer"];
type FirmwareUpdateType = (typeof FirmwareUpdateTypes)[number];
declare const DfuTypes: readonly ["dfu", "legacyDfu"];
type DfuType = (typeof DfuTypes)[number];
/** messages exchanged with a running app (before it reboots into its bootloader) */
declare const DfuMessageTypes: readonly ["dfuButtonless", "legacyDfuControl", "legacyDfuVersion"];
type DfuMessageType = (typeof DfuMessageTypes)[number];
declare const DfuImageTypes: readonly ["softdevice_bootloader", "softdevice", "bootloader", "application"];
type DfuImageType = (typeof DfuImageTypes)[number];
interface DfuImage {
    type: DfuImageType;
    /** firmware */
    bin: Uint8Array;
    /** init packet */
    dat: Uint8Array;
    /** only for "softdevice_bootloader" */
    softdeviceSize?: number;
    /** only for "softdevice_bootloader" */
    bootloaderSize?: number;
}
interface DfuPackage {
    /** which DFU protocol the package was made for */
    type: DfuType;
    /** in the order they should be sent */
    images: DfuImage[];
}
interface DfuProgress {
    /** 0 to 1 */
    progress: number;
    bytesSent: number;
    totalBytes: number;
}
type DfuProgressCallback = (progress: DfuProgress) => void;
/**
 * A connection to a device's bootloader (the "DfuTarg"/"AdaDFU" device), with its control point and packet characteristics
 */
interface DfuTransport {
    readonly type: DfuType;
    readonly isConnected: boolean;
    /** bytes per packet write. The protocols may lower it if writes fail */
    packetSize: number;
    /**
     * Find the bootloader (e.g. show the Web Bluetooth chooser, or scan in Node.js) without connecting yet.
     * In the browser this needs a user gesture.
     */
    requestDevice?(): Promise<void>;
    /** has a bootloader been chosen/found, so connect() can be called? */
    readonly hasDevice?: boolean;
    /** true in the browser: requestDevice() must be called from a user gesture (e.g. a click) */
    readonly requestDeviceNeedsUserGesture?: boolean;
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    writeControl(data: Uint8Array): Promise<void>;
    writePacket(data: Uint8Array): Promise<void>;
    onControl?: (dataView: DataView) => void;
    onDisconnect?: () => void;
}

declare const ConnectionTypes: readonly ["none", "bluetooth", "client", "webSocket", "udp"];
type ConnectionType = (typeof ConnectionTypes)[number];
declare const ClientConnectionTypes: readonly ["bluetooth", "webSocket", "udp"];
type ClientConnectionType = (typeof ClientConnectionTypes)[number];
interface BaseConnectOptions {
    type?: ConnectionType;
}
interface BluetoothConnectOptions extends BaseConnectOptions {
    type: "bluetooth";
}
interface BaseWifiConnectOptions extends BaseConnectOptions {
    ipAddress: string;
}
interface ClientConnectOptions extends BaseConnectOptions {
    type: "client";
    subType?: ClientConnectionType;
}
interface WebSocketConnectOptions extends BaseWifiConnectOptions {
    type: "webSocket";
    isWifiSecure?: boolean;
}
interface UDPConnectOptions extends BaseWifiConnectOptions {
    type: "udp";
    receivePort?: number;
}
type ConnectOptions = {
    reconnect?: boolean;
    signal?: AbortSignal;
    useAvailableDevice?: boolean;
} & (BluetoothConnectOptions | WebSocketConnectOptions | UDPConnectOptions | ClientConnectOptions);
type ConnectionManagerConnectOptions = ConnectOptions;
declare const ConnectionStatuses: readonly ["notConnected", "connecting", "connected", "disconnecting"];
type ConnectionStatus = (typeof ConnectionStatuses)[number];
declare const ConnectionEventTypes: readonly ["notConnected", "connecting", "connected", "disconnecting", "connectionStatus", "isConnected"];
type ConnectionEventType = (typeof ConnectionEventTypes)[number];
interface ConnectionStatusEventMessages {
    notConnected: any;
    connecting: any;
    connected: any;
    disconnecting: any;
    connectionStatus: {
        connectionStatus: ConnectionStatus;
    };
    isConnected: {
        isConnected: boolean;
    };
}
interface TxMessage {
    type: TxRxMessageType;
    data?: ArrayBuffer;
}
declare const TxRxMessageTypes: readonly ["isCharging", "getBatteryCurrent", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "getSensorConfiguration", "setSensorConfiguration", "getPressurePositions", "getSensorScalars", "sensorData", "getVibrationLocations", "triggerVibration", "getFileTypes", "maxFileLength", "getFileType", "setFileType", "getFileLength", "setFileLength", "getFileChecksum", "setFileChecksum", "setFileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "getTfliteName", "setTfliteName", "getTfliteTask", "setTfliteTask", "getTfliteSampleRate", "setTfliteSampleRate", "getTfliteSensorTypes", "setTfliteSensorTypes", "tfliteIsReady", "getTfliteCaptureDelay", "setTfliteCaptureDelay", "getTfliteThreshold", "setTfliteThreshold", "getTfliteInferencingEnabled", "setTfliteInferencingEnabled", "tfliteInference", "isWifiAvailable", "getWifiSSID", "setWifiSSID", "getWifiPassword", "setWifiPassword", "getWifiConnectionEnabled", "setWifiConnectionEnabled", "isWifiConnected", "ipAddress", "isWifiSecure", "cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "isDisplayAvailable", "displayStatus", "displayInformation", "displayCommand", "getDisplayBrightness", "setDisplayBrightness", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "getSensorCounts", "getLedInformation", "setLeds", "clearLeds", "trackpadsInformation"];
type TxRxMessageType = (typeof TxRxMessageTypes)[number];
declare const ConnectionMessageTypes: readonly ["batteryLevel", "manufacturerName", "modelNumber", "hardwareRevision", "firmwareRevision", "softwareRevision", "pnpId", "serialNumber", "rx", "tx", "isCharging", "getBatteryCurrent", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "getSensorConfiguration", "setSensorConfiguration", "getPressurePositions", "getSensorScalars", "sensorData", "getVibrationLocations", "triggerVibration", "getFileTypes", "maxFileLength", "getFileType", "setFileType", "getFileLength", "setFileLength", "getFileChecksum", "setFileChecksum", "setFileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "getTfliteName", "setTfliteName", "getTfliteTask", "setTfliteTask", "getTfliteSampleRate", "setTfliteSampleRate", "getTfliteSensorTypes", "setTfliteSensorTypes", "tfliteIsReady", "getTfliteCaptureDelay", "setTfliteCaptureDelay", "getTfliteThreshold", "setTfliteThreshold", "getTfliteInferencingEnabled", "setTfliteInferencingEnabled", "tfliteInference", "isWifiAvailable", "getWifiSSID", "setWifiSSID", "getWifiPassword", "setWifiPassword", "getWifiConnectionEnabled", "setWifiConnectionEnabled", "isWifiConnected", "ipAddress", "isWifiSecure", "cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "isDisplayAvailable", "displayStatus", "displayInformation", "displayCommand", "getDisplayBrightness", "setDisplayBrightness", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "getSensorCounts", "getLedInformation", "setLeds", "clearLeds", "trackpadsInformation", "smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion"];
type ConnectionMessageType = (typeof ConnectionMessageTypes)[number];
type ConnectionStatusCallback = (status: ConnectionStatus) => void;
type MessageReceivedCallback = (messageType: ConnectionMessageType, dataView: DataView<ArrayBuffer>) => void;
type MessagesReceivedCallback = () => void;
type MessageSentCallback = (message: TxMessage, indirectly?: boolean) => void;
type MessagesSentCallback = (messages: TxMessage[], indirectly?: boolean) => void;
declare abstract class BaseConnectionManager {
    #private;
    abstract get bluetoothId(): string;
    onStatusUpdated?: ConnectionStatusCallback;
    onMessageReceived?: MessageReceivedCallback;
    onMessagesReceived?: MessagesReceivedCallback;
    onMessageSent?: MessageSentCallback;
    onMessagesSent?: MessagesSentCallback;
    protected get baseConstructor(): typeof BaseConnectionManager;
    constructor();
    /** how this connection can update the device's firmware (empty if it can't) */
    get firmwareUpdateTypes(): FirmwareUpdateType[];
    get canUpdateFirmware(): boolean;
    /**
     * a connection to the device's bootloader, once the app has rebooted into it.
     * In the browser, call its requestDevice() from a user gesture
     */
    createDfuTransport(type: DfuType): DfuTransport | undefined;
    static type: ConnectionType;
    abstract readonly type: ConnectionType;
    get status(): "notConnected" | "connecting" | "connected" | "disconnecting";
    protected set status(newConnectionStatus: "notConnected" | "connecting" | "connected" | "disconnecting");
    get isConnected(): boolean;
    get isAvailable(): boolean;
    /** @throws {Error} if connected */
    protected assertIsNotConnected(): void;
    /** @throws {Error} if not connected */
    protected assertIsConnected(): void;
    /** @throws {Error} if not connected or is disconnecting */
    assertIsConnectedAndNotDisconnecting(): void;
    private _signal?;
    protected _checkSignalIfAborted(disconnectIfAborted?: boolean): boolean;
    protected _useAvailableDevce?: Boolean;
    connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
    get canReconnect(): boolean;
    reconnect(): Promise<boolean>;
    disconnect(): Promise<boolean>;
    sendSmpMessage(data: ArrayBuffer): Promise<void>;
    sendDfuMessage(messageType: DfuMessageType, data: ArrayBuffer): Promise<void>;
    sendTxMessages(messages: TxMessage[] | undefined, sendImmediately?: boolean, indirectly?: boolean): Promise<void>;
    protected defaultMtu: number;
    mtu?: number;
    sendTxData(data: ArrayBuffer): Promise<void>;
    protected parseRxMessage(dataView: DataView<ArrayBuffer>): void;
    clear(): void;
    remove(): void;
}

type CenterOfPressureModelData = {
    inputs: number[][];
    outputs: number[][];
};
declare class CenterOfPressureModel {
    #private;
    constructor();
    eventDispatcher: PressureSensorEventDispatcher;
    get dispatchEvent(): <T extends "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureMotionAutoRangeEnabled" | "pressureMotionAutoRangeDisabled" | "pressureMotionAutoRange" | "isRecordingPressureCalibrationData" | "pressureCalibrationDataRecordStart" | "pressureCalibrationDataRecordStop" | "pressureCalibrationDataRecordingProgress" | "isTrainingPressureCalibration" | "pressureCalibrationTrainStart" | "pressureCalibrationTrainEnd" | "pressureCalibrationTrainProgress" | "calibratedPressureModel">(type: T, message: PressureSensorEventMessages[T]) => void;
    get model(): tf.Sequential | undefined;
    get numberOfSensors(): number;
    set numberOfSensors(newNumberOfSensors: number);
    get data(): CenterOfPressureModelData;
    clearData(): void;
    onSensorData(pressureData: PressureData, euler: Euler): void;
    get numberOfSamples(): number;
    addData(inputs: number[], outputs: number[]): void;
    get isTrained(): boolean;
    get isTraining(): boolean;
    train(): Promise<void>;
    predict(pressureData: PressureData): {
        x: number;
        y: number;
    } | undefined;
    saveModel(handlerOrURL: tf.io.IOHandler | string, config?: tf.io.SaveConfig): Promise<boolean>;
    loadModel(pathOrIOHandlerOrFileList: string | tf.io.IOHandler | FileList, options?: tf.io.LoadOptions): Promise<boolean>;
}

declare class RangeHelper2 {
    #private;
    get updatedAtLeastOnce(): boolean;
    reset(): void;
    update(vector2: Vector2): void;
    getNormalization(vector2: Vector2, weightByRange?: boolean, clampValue?: boolean): Vector2;
    updateAndGetNormalization(vector2: Vector2, weightByRange?: boolean): Vector2;
}

type CenterOfPressure = Vector2;

/** NODE_START import * as tf from "@tensorflow/tfjs"; NODE_END */

type PressureSensorPosition = Vector2;

interface PressureSensorValue {
    position: PressureSensorPosition;
    rawValue: number;
    scaledValue: number;
    truncatedScaledValue: number;
    normalizedValue: number;
    weightedValue: number;
}
interface PressureData {
    sensors: PressureSensorValue[];
    scaledSum: number;
    normalizedSum: number;
    center?: CenterOfPressure;
    normalizedCenter?: CenterOfPressure;
    motionCenter?: CenterOfPressure;
    calibratedCenter?: CenterOfPressure;
}
interface PressureDataEventMessages {
    pressure: {
        pressure: PressureData;
    };
}
declare const PressureSensorEventTypes: readonly ["pressureAutoRangeEnabled", "pressureAutoRangeDisabled", "pressureAutoRange", "pressureMotionAutoRangeEnabled", "pressureMotionAutoRangeDisabled", "pressureMotionAutoRange", "isRecordingPressureCalibrationData", "pressureCalibrationDataRecordStart", "pressureCalibrationDataRecordStop", "pressureCalibrationDataRecordingProgress", "isTrainingPressureCalibration", "pressureCalibrationTrainStart", "pressureCalibrationTrainEnd", "pressureCalibrationTrainProgress", "calibratedPressureModel"];
type PressureSensorEventType = (typeof PressureSensorEventTypes)[number];
interface PressureSensorEventMessages {
    pressureAutoRangeEnabled: {};
    pressureAutoRangeDisabled: {};
    pressureAutoRange: {
        pressureAutoRange: boolean;
    };
    pressureMotionAutoRangeEnabled: {};
    pressureMotionAutoRangeDisabled: {};
    pressureMotionAutoRange: {
        pressureMotionAutoRange: boolean;
    };
    isRecordingPressureCalibrationData: {
        isRecordingPressureCalibrationData: boolean;
    };
    pressureCalibrationDataRecordStart: {};
    pressureCalibrationDataRecordStop: {};
    pressureCalibrationDataRecordingProgress: {
        numberOfSamples: number;
        data: CenterOfPressureModelData;
    };
    isTrainingPressureCalibration: {
        isTrainingPressureCalibration: boolean;
    };
    pressureCalibrationTrainStart: {};
    pressureCalibrationTrainEnd: {};
    pressureCalibrationTrainProgress: {
        pressureCalibrationTrainProgress: number;
        epoch: number;
        epochs: number;
        batchSize: number;
        loss: number;
    };
    calibratedPressureModel: {
        model: tf.Sequential;
        wasLoaded: boolean;
    };
}
type PressureSensorEventDispatcher = EventDispatcher<Device, PressureSensorEventType, PressureSensorEventMessages>;
declare const DefaultNumberOfPressureSensors = 8;

interface Activity {
    still: boolean;
    walking: boolean;
    running: boolean;
    bicycle: boolean;
    vehicle: boolean;
    tilting: boolean;
}
declare const DeviceOrientations: readonly ["portraitUpright", "landscapeLeft", "portraitUpsideDown", "landscapeRight", "faceUp", "faceDown", "unknown"];
type DeviceOrientation = (typeof DeviceOrientations)[number];
interface MotionSensorDataEventMessages {
    acceleration: {
        acceleration: Vector3;
    };
    gravity: {
        gravity: Vector3;
    };
    linearAcceleration: {
        linearAcceleration: Vector3;
    };
    gyroscope: {
        gyroscope: Vector3;
    };
    magnetometer: {
        magnetometer: Vector3;
    };
    gameRotation: {
        gameRotation: Quaternion;
        gameRotationEuler: Euler;
    };
    rotation: {
        rotation: Quaternion;
        rotationEuler: Euler;
    };
    orientation: {
        orientation: Euler;
    };
    stepDetector: {
        stepDetector: Object;
    };
    stepCounter: {
        stepCounter: number;
    };
    activity: {
        activity: Activity;
    };
    deviceOrientation: {
        deviceOrientation: DeviceOrientation;
    };
    tapDetector: {
        tapDetector: Object;
    };
    gameRotatedLinearAcceleration: {
        gameRotatedLinearAcceleration: Vector3;
    };
    rotatedLinearAcceleration: {
        rotatedLinearAcceleration: Vector3;
    };
    gameRotatedGyroscope: {
        gameRotatedGyroscope: Vector3;
    };
    rotatedGyroscope: {
        rotatedGyroscope: Vector3;
    };
    gameRotatedMagnetometer: {
        gameRotatedMagnetometer: Vector3;
    };
    rotatedMagnetometer: {
        rotatedMagnetometer: Vector3;
    };
    tiltCompensatedGameRotatedGyroscope: {
        tiltCompensatedGameRotatedGyroscope: Vector3;
    };
    tiltCompensatedRotatedGyroscope: {
        tiltCompensatedRotatedGyroscope: Vector3;
    };
    tiltCompensatedGameRotatedLinearAcceleration: {
        tiltCompensatedGameRotatedLinearAcceleration: Vector3;
    };
    tiltCompensatedRotatedLinearAcceleration: {
        tiltCompensatedRotatedLinearAcceleration: Vector3;
    };
    tiltCompensatedGameRotatedMagnetometer: {
        tiltCompensatedGameRotatedMagnetometer: Vector3;
    };
    tiltCompensatedRotatedMagnetometer: {
        tiltCompensatedRotatedMagnetometer: Vector3;
    };
}

interface PpgSensorDataEventMessages {
    ppgGreen: {
        ppgGreen: number[];
    };
    ppgRed: {
        ppgRed: number[];
    };
    ppgIr: {
        ppgIr: number[];
    };
    ppgHeartRate: {
        ppgHeartRate: {
            bpm: number;
            /** [0, 100] */
            quality: number;
        };
    };
    ppgPulseInterval: {
        ppgPulseInterval: {
            /** "Pulse interval (PPI)", ms */
            ppi: number;
            /** [0, 100] */
            quality: number;
        };
    };
    ppgSpo2: {
        ppgSpo2: {
            /** percent */
            spo2: number;
            /** [0, 100] */
            quality: number;
        };
    };
    ppgSpo2R: {
        ppgSpo2R: {
            r: number;
            /** [0, 100] */
            quality: number;
        };
    };
    ppgIsWearing: {
        ppgIsWearing: boolean;
    };
    ppgGreenPerfusion: {
        /** percent % */
        ppgGreenPerfusion: number[];
    };
    ppgRedPerfusion: {
        /** percent % */
        ppgRedPerfusion: number[];
    };
    ppgIrPerfusion: {
        /** percent % */
        ppgIrPerfusion: number[];
    };
}

interface BarometerSensorDataEventMessages {
    barometer: {
        barometer: number;
    };
}

interface Button {
    index: number;
    value: number;
    isDown: boolean;
}
interface ButtonSensorDataEventMessages {
    buttons: {
        buttons: Button[];
    };
}
interface ButtonSensorEventMessages {
    numberOfButtons: {
        numberOfButtons: number;
    };
    button: {
        button: Button;
    };
    buttonDown: {
        button: Button;
    };
    buttonUp: {
        button: Button;
        duration: number;
    };
}

interface Touch {
    index: number;
    value: number;
    isDown: boolean;
}
interface TouchSensorDataEventMessages {
    touches: {
        touches: Touch[];
    };
}
interface TouchSensorEventMessages {
    numberOfTouches: {
        numberOfTouches: number;
    };
    touch: {
        touch: Touch;
    };
    touchDown: {
        touch: Touch;
    };
    touchUp: {
        touch: Touch;
        duration: number;
    };
}

interface Switch {
    index: number;
    value: number;
    isDown: boolean;
}
interface SwitchSensorDataEventMessages {
    switches: {
        switches: Switch[];
    };
}
interface SwitchSensorEventMessages {
    numberOfSwitches: {
        numberOfSwitches: number;
    };
    switch: {
        switch: Switch;
    };
    switchDown: {
        switch: Switch;
    };
    switchUp: {
        switch: Switch;
        duration: number;
    };
}

interface LightSensorDataEventMessages {
    light: {
        /** lux */
        light: number;
    };
}

interface TemperatureSensorDataEventMessages {
    temperature: {
        /** celsius */
        temperature: number;
    };
}

declare const SensorTypes: readonly ["pressure", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation", "activity", "stepCounter", "stepDetector", "deviceOrientation", "tapDetector", "barometer", "camera", "microphone", "buttons", "touches", "light", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "temperature", "switches", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgIsWearing", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion", "gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer"];
type SensorType = (typeof SensorTypes)[number];
declare const ContinuousSensorTypes: readonly ["pressure", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation", "barometer", "light", "temperature", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion", "gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer"];
type ContinuousSensorType = (typeof ContinuousSensorTypes)[number];
interface BaseSensorDataEventMessage {
    timestamp: number;
    isLast: boolean;
}
type BaseSensorDataEventMessages = BarometerSensorDataEventMessages & MotionSensorDataEventMessages & PressureDataEventMessages & ButtonSensorDataEventMessages & TouchSensorDataEventMessages & LightSensorDataEventMessages & TrackpadSensorDataEventMessages & TemperatureSensorDataEventMessages & SwitchSensorDataEventMessages & PpgSensorDataEventMessages;
type _SensorDataEventMessages = ExtendInterfaceValues<AddKeysAsPropertyToInterface<BaseSensorDataEventMessages, "sensorType">, BaseSensorDataEventMessage>;
type SensorDataEventMessage = ValueOf<_SensorDataEventMessages>;
interface AnySensorDataEventMessages {
    sensorData: SensorDataEventMessage;
    isLast: boolean;
}
type SensorDataEventMessages = (_SensorDataEventMessages & AnySensorDataEventMessages) & PressureSensorEventMessages & ButtonSensorEventMessages & TouchSensorEventMessages & TrackpadSensorEventMessages & TemperatureSensorDataEventMessages & SwitchSensorEventMessages & PpgSensorDataEventMessages;
interface SensorMetaDataEventMessages {
}

declare const MicrophoneCommands: readonly ["start", "stop", "vad", "inferencing"];
type MicrophoneCommand = (typeof MicrophoneCommands)[number];
declare const MicrophoneStatuses: readonly ["idle", "streaming", "vad", "inferencing", "disabled"];
type MicrophoneStatus = (typeof MicrophoneStatuses)[number];
declare const MicrophoneConfigurationTypes: readonly ["sampleRate", "bitDepth"];
type MicrophoneConfigurationType = (typeof MicrophoneConfigurationTypes)[number];
declare const MicrophoneSampleRates: readonly ["8000", "16000"];
type MicrophoneSampleRate = (typeof MicrophoneSampleRates)[number];
declare const MicrophoneBitDepths: readonly ["8", "16", "4"];
type MicrophoneBitDepth = (typeof MicrophoneBitDepths)[number];
type MicrophoneConfiguration = {
    sampleRate?: MicrophoneSampleRate;
    bitDepth?: MicrophoneBitDepth;
};
declare const MicrophoneConfigurationValues: {
    sampleRate: readonly ["8000", "16000"];
    bitDepth: readonly ["8", "16", "4"];
};
interface MicrophoneEventMessages {
    microphoneStatus: {
        microphoneStatus: MicrophoneStatus;
        previousMicrophoneStatus: MicrophoneStatus;
    };
    getMicrophoneConfiguration: {
        microphoneConfiguration: MicrophoneConfiguration;
    };
    microphoneData: {
        samples: Float32Array;
        sampleRate: MicrophoneSampleRate;
        bitDepth: MicrophoneBitDepth;
        /** samples missing right before this packet (lost packets, fifo overruns, or VAD silence) */
        skippedSamples: number;
    };
    isRecordingMicrophone: {
        isRecordingMicrophone: boolean;
    };
    microphoneRecording: {
        samples: Float32Array;
        configuration: MicrophoneConfiguration;
        blob: Blob;
        url: string;
        _url?: string;
    };
    startRecordingMicrophone: {};
    stopRecordingMicrophone: {};
}

declare const TflitePreprocessingTypes: readonly ["rawData", "image", "spectrogram", "mfe", "mfcc"];
type TflitePreprocessingType = (typeof TflitePreprocessingTypes)[number];
/** Sensor types the firmware's config parser knows (tflite.cpp parseSensorTypeTable) */
declare const TfliteModelConfigSensorTypeKeys: {
    readonly pressure: "p";
    readonly acceleration: "a";
    readonly linearAcceleration: "la";
    readonly gyroscope: "g";
    readonly magnetometer: "mg";
    readonly gravity: "gr";
    readonly tiltCompensatedGameRotatedGyroscope: "tg";
    readonly tiltCompensatedGameRotatedLinearAcceleration: "tla";
    readonly camera: "c";
    readonly microphone: "m";
};
type TfliteModelConfigSensorType = keyof typeof TfliteModelConfigSensorTypeKeys;
/** Microphone feature settings. Anything left out keeps the firmware's default (shown in brackets). */
interface TfliteModelMicrophoneConfig {
    /** microphone rate while inferencing, as in MicrophoneManager ["16000"] */
    sampleRate?: MicrophoneSampleRate;
    /** power of 2; 32-4096 on nRF (CMSIS) builds [256] */
    fftLength?: number;
    /** ms [25] */
    frameDuration?: number;
    /** ms, at most frameDuration [10] */
    frameStride?: number;
    /** Hz [80] */
    lowFrequency?: number;
    /** Hz, 0 = half the sample rate [0] */
    highFrequency?: number;
    /** for MFCC a power of 2 [40] */
    numberOfMelBins?: number;
    /** 0-1, stored as whole hundredths [0.98] */
    preEmphasis?: number;
    /** at most numberOfMelBins [13] */
    numberOfMfccCoefficients?: number;
    /** frames, 0 turns normalization off [151] */
    mfccNormalizationWindowSize?: number;
    /** dB, 0 or below [-100] */
    noiseFloor?: number;
}
interface TfliteModelConfig {
    sensorTypes?: TfliteModelConfigSensorType[];
    /** defaults to spectrogram for the microphone, image for the camera, raw data otherwise */
    preprocessing?: TflitePreprocessingType;
    /** 0-1 like TfliteManager.threshold; stored as a whole percent */
    threshold?: number;
    /**
     * ms from the start of one inference to the next once the window is full; 0 (the default) is automatic: the
     * window's length / TfliteInferenceSlicesPerWindow, or as often as capture + inference allow for camera models.
     * The device stretches it when inference takes longer than about 2/3 of it.
     */
    inferenceInterval?: number;
    microphone?: TfliteModelMicrophoneConfig;
    /** keys this SDK doesn't know, kept as is */
    extra?: Record<string, string>;
}

declare const TfliteTasks: readonly ["classification", "regression"];
type TfliteTask = (typeof TfliteTasks)[number];
interface TfliteEventMessages {
    getTfliteName: {
        tfliteName: string;
    };
    getTfliteTask: {
        tfliteTask: TfliteTask;
    };
    getTfliteSampleRate: {
        tfliteSampleRate: number;
    };
    getTfliteSensorTypes: {
        tfliteSensorTypes: SensorType[];
    };
    tfliteIsReady: {
        tfliteIsReady: boolean;
    };
    getTfliteCaptureDelay: {
        tfliteCaptureDelay: number;
    };
    getTfliteThreshold: {
        tfliteThreshold: number;
    };
    getTfliteInferencingEnabled: {
        tfliteInferencingEnabled: boolean;
    };
    tfliteInference: {
        tfliteInference: TfliteInference;
    };
}
interface TfliteInference {
    timestamp: number;
    values: number[];
    maxValue?: number;
    maxIndex?: number;
    maxClass?: string;
    classValues?: {
        [key: string]: number;
    };
}
declare const TfliteSensorTypes: readonly ["pressure", "acceleration", "linearAcceleration", "gyroscope", "magnetometer", "microphone", "camera", "gravity", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration"];
type TfliteSensorType = (typeof TfliteSensorTypes)[number];
interface BaseTfliteFileConfiguration {
    fileType: "tflite";
    name: string;
    sensorTypes: TfliteSensorType[];
    task: TfliteTask;
    sampleRate: number;
    captureDelay?: number;
    threshold?: number;
    classes?: string[];
    /**
     * Settings embedded in the model as its "bw_config" metadata before uploading (sensor types, preprocessing,
     * threshold, microphone feature settings). The firmware applies them when the model loads, and they take priority
     * over keys in the model name and over sensorTypes/threshold sent separately.
     */
    modelConfig?: TfliteModelConfig | string;
}
type TfliteFileConfiguration = BaseFileConfiguration & BaseTfliteFileConfiguration;
type ExtendedTfliteFileConfiguration = BaseExtendedFileConfiguration & BaseTfliteFileConfiguration;

declare const CameraCommands: readonly ["focus", "takePicture", "stop", "sleep", "wake"];
type CameraCommand = (typeof CameraCommands)[number];
declare const CameraStatuses: readonly ["idle", "focusing", "takingPicture", "asleep", "disabled"];
type CameraStatus = (typeof CameraStatuses)[number];
declare const CameraDataTypes: readonly ["headerSize", "header", "imageSize", "image", "footerSize", "footer"];
type CameraDataType = (typeof CameraDataTypes)[number];
declare const CameraConfigurationTypes: readonly ["resolution", "qualityFactor", "shutter", "gain", "redGain", "greenGain", "blueGain", "autoWhiteBalanceEnabled", "autoGainEnabled", "exposure", "autoExposureEnabled", "autoExposureLevel", "brightness", "saturation", "contrast", "sharpness"];
type CameraConfigurationType = (typeof CameraConfigurationTypes)[number];
type CameraConfiguration = {
    [cameraConfigurationType in CameraConfigurationType]?: number;
};
type CameraConfigurationRanges = {
    [cameraConfigurationType in CameraConfigurationType]: {
        min: number;
        max: number;
    };
};
interface CameraImage {
    blob: Blob;
    url: string;
    _url?: string;
    arrayBuffer: ArrayBuffer;
    timestamp: number;
    latency: number;
    isFile?: boolean;
}
/**
 * A streamed picture that stopped arriving before it was complete. No (corrupt) image is built for it; with
 * `autoPicture` on, the next picture is requested right away.
 * - `"timeout"`: no camera data for `incompleteImageTimeout` ms (or 4 x the camera sensor rate, if longer)
 * - `"stopped"`: the camera stopped taking the picture (e.g. a `stop` command) before all of it arrived
 * - `"file"`: a picture received as a file transfer (camera sensor rate 0) didn't contain the whole picture
 */
interface CameraImageIncomplete {
    reason: "timeout" | "stopped" | "file";
    headerProgress: number;
    imageProgress: number;
    footerProgress: number;
    timestamp: number;
}
/**
 * How long a streamed picture may go without new data before it's given up on. The firmware retries a chunk it
 * can't send for up to 1 s and then resends the whole picture, so this leaves room for that.
 */
declare const DefaultIncompleteImageTimeout = 2000;
interface CameraImageFrame extends CameraImage {
    duration: number;
    timeOffset: number;
}
interface CameraEventMessages {
    cameraStatus: {
        cameraStatus: CameraStatus;
        previousCameraStatus: CameraStatus;
    };
    getCameraConfiguration: {
        cameraConfiguration: CameraConfiguration;
    };
    cameraImageProgress: {
        progress: number;
        type: CameraDataType;
    };
    cameraImage: CameraImage;
    cameraImageIncomplete: CameraImageIncomplete;
    isRecordingCamera: {
        isRecordingCamera: boolean;
    };
    cameraRecording: {
        imageFrames: CameraImageFrame[];
        configuration: CameraConfiguration;
        blob: Blob;
        url: string;
        _url?: string;
    };
    autoPicture: {
        autoPicture: boolean;
    };
    startRecordingCamera: {};
    stopRecordingCamera: {};
}
interface BaseCameraImageFileConfiguration extends BaseFileConfiguration {
    fileType: "cameraImage";
    cameraImage: CameraImage;
}
type CameraImageFileConfiguration = BaseFileConfiguration & BaseCameraImageFileConfiguration;
type ExtendedCameraImageFileConfiguration = BaseExtendedFileConfiguration & BaseCameraImageFileConfiguration;

interface BaseWifiServerKeyFileConfiguration {
    fileType: "wifiServerKey";
}
type WifiServerKeyFileConfiguration = BaseFileConfiguration & BaseWifiServerKeyFileConfiguration;
type ExtendedWifiServerKeyFileConfiguration = BaseExtendedFileConfiguration & BaseWifiServerKeyFileConfiguration;
interface BaseWifiServerCertFileConfiguration {
    fileType: "wifiServerCert";
}
type WifiServerCertFileConfiguration = BaseFileConfiguration & BaseWifiServerCertFileConfiguration;
type ExtendedWifiServerCertFileConfiguration = BaseExtendedFileConfiguration & BaseWifiServerCertFileConfiguration;
declare const MinWifiSSIDLength = 1;
declare const MaxWifiSSIDLength = 32;
declare const MinWifiPasswordLength = 8;
declare const MaxWifiPasswordLength = 64;
interface WifiEventMessages {
    isWifiAvailable: {
        isWifiAvailable: boolean;
    };
    getWifiSSID: {
        wifiSSID: string;
    };
    getWifiPassword: {
        wifiPassword: string;
    };
    getEnableWifiConnection: {
        wifiConnectionEnabled: boolean;
    };
    isWifiConnected: {
        isWifiConnected: boolean;
    };
    ipAddress: {
        ipAddress?: string;
    };
}

declare const FileTransferMessageTypes: readonly ["getFileTypes", "maxFileLength", "getFileType", "setFileType", "getFileLength", "setFileLength", "getFileChecksum", "setFileChecksum", "setFileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred"];
type FileTransferMessageType = (typeof FileTransferMessageTypes)[number];
declare const FileTypes: readonly ["tflite", "wifiServerCert", "wifiServerKey", "spriteSheet", "cameraImage", "firmware"];
type FileType = (typeof FileTypes)[number];
type FileOrBlob = File | Blob;
declare const FileTransferStatuses: readonly ["idle", "sending", "receiving"];
type FileTransferStatus = (typeof FileTransferStatuses)[number];
declare const FileTransferDirections: readonly ["sending", "receiving"];
type FileTransferDirection = (typeof FileTransferDirections)[number];
declare const FileTransferEventTypes: readonly ["getFileTypes", "maxFileLength", "getFileType", "setFileType", "getFileLength", "setFileLength", "getFileChecksum", "setFileChecksum", "setFileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "fileTransferProgress", "fileTransferComplete", "fileReceived", "fileSent"];
type FileTransferEventType = (typeof FileTransferEventTypes)[number];
interface BaseFileConfiguration {
    readonly fileType: FileType;
    file: FileLike;
}
interface BaseExtendedFileConfiguration extends BaseFileConfiguration {
    checksum: number;
    length: number;
    indirectly?: boolean;
    buffer: ArrayBuffer;
    file: FileOrBlob;
    direction: FileTransferDirection;
    removed?: boolean;
}
type FileConfiguration = TfliteFileConfiguration | DisplaySpriteSheetFileConfiguration | CameraImageFileConfiguration | WifiServerCertFileConfiguration | WifiServerKeyFileConfiguration;
type ExtendedFileConfiguration = ExtendedTfliteFileConfiguration | ExtendedDisplaySpriteSheetFileConfiguration | ExtendedCameraImageFileConfiguration | ExtendedWifiServerCertFileConfiguration | ExtendedWifiServerKeyFileConfiguration;
interface FileTransferEventMessages {
    getFileTypes: {
        fileTypes: FileType[];
    };
    maxFileLength: {
        maxFileLength: number;
    };
    getFileType: {
        fileType: FileType;
    };
    getFileLength: {
        fileLength: number;
    };
    getFileChecksum: {
        fileChecksum: number;
    };
    fileTransferStatus: {
        fileType: FileType;
        fileTransferStatus: FileTransferStatus;
    };
    getFileBlock: {
        fileTransferBlock: DataView;
    };
    fileTransferProgress: {
        fileType: FileType;
        progress: number;
        direction: FileTransferDirection;
        bytesTransferred: number;
        file?: FileOrBlob;
        fileConfiguration?: ExtendedFileConfiguration;
        indirectly?: boolean;
        isComplete: boolean;
    };
    fileTransferComplete: {
        fileType: FileType;
        direction: FileTransferDirection;
        file: FileOrBlob;
        indirectly?: boolean;
        fileConfiguration: ExtendedFileConfiguration;
    };
    fileReceived: {
        fileType: FileType;
        file: FileOrBlob;
        indirectly?: boolean;
        fileConfiguration: ExtendedFileConfiguration;
    };
    fileSent: {
        fileType: FileType;
        file: FileOrBlob;
        indirectly?: boolean;
        fileConfiguration: ExtendedFileConfiguration;
    };
    fileBytesTransferred: {
        bytesTransferred: number;
    };
}
type FileTransferEventDispatcher = EventDispatcher<Device, FileTransferEventType, FileTransferEventMessages>;
type SendFileTransferMessagesCallback = SendMessagesCallback<FileTransferMessageType>;
type SendFileCallback = (fileType: FileType, file: FileLike, includesHeader?: boolean) => Promise<boolean>;
type OnParseFileCallback = (fileConfiguration: Partial<FileConfiguration>) => Promise<void>;
type OnFileConfigurationCallback = (fileConfiguration: ExtendedFileConfiguration) => Promise<void>;
declare class FileTransferManager {
    #private;
    constructor();
    sendMessages: SendFileTransferMessagesCallback;
    eventDispatcher: FileTransferEventDispatcher;
    get addEventListener(): <T extends "*" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent">(type: T, listener: (event: ListenerEvent<Device, "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent", FileTransferEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent">(type: T, listener: (event: ListenerEvent<Device, "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent", FileTransferEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<Device, "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent", FileTransferEventMessages, T>>;
    get fileTypes(): ("cameraImage" | "tflite" | "wifiServerCert" | "wifiServerKey" | "spriteSheet" | "firmware")[];
    /** the file types the device can receive compressed (sent compressed when that saves enough, if compressFiles) */
    get compressibleFileTypes(): ("cameraImage" | "tflite" | "wifiServerCert" | "wifiServerKey" | "spriteSheet" | "firmware")[];
    /** compress files the device can receive compressed (default true) */
    compressFiles: boolean;
    static get MaxLength(): number;
    /** kB */
    get maxLength(): number;
    get type(): "cameraImage" | "tflite" | "wifiServerCert" | "wifiServerKey" | "spriteSheet" | "firmware" | undefined;
    /** whether the current file transfer is of a compressed file */
    get isCompressed(): boolean;
    get length(): number;
    get checksum(): number;
    get status(): "idle" | "sending" | "receiving";
    parseMessage(messageType: FileTransferMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
    send(type: FileType, file: FileLike, includesHeader?: boolean): Promise<boolean | undefined>;
    /**
     * Send a firmware image (e.g. an ESP32 app .bin) as a "firmware" file. The device writes it straight to its OTA
     * partition, and only acknowledges the last block once it has verified the image and set it to boot - so the
     * transfer going back to "idle" before it completes means the device rejected it. Resolves once it's accepted
     * (the device then restarts into it). Pass a signal that aborts on disconnection.
     */
    sendFirmware(file: FileLike, options?: {
        onProgress?: (progress: number) => void;
        signal?: AbortSignal;
    }): Promise<void>;
    get pendingBufferWithHeader(): ArrayBuffer | undefined;
    onFileConfiguration: OnFileConfigurationCallback;
    onParseFile<T extends FileConfiguration>(partialFileConfiguration: Partial<T>): Promise<void>;
    get bytesTransferred(): number;
    mtu: number;
    get indirectSentBlocks(): DataView<ArrayBuffer>[];
    fileConfigurations: ExtendedFileConfiguration[];
    getCurrentFileConfiguration(): ExtendedFileConfiguration | undefined;
    get headerLength(): number | undefined;
    receive(type: FileType): Promise<boolean>;
    cancel(): Promise<void>;
    requestRequiredInformation(): void;
    clear(): void;
    connectionType?: ConnectionType;
    get isClientConnectionType(): boolean;
}

declare const DisplayCanvasHelperEventTypes: readonly ["contextState", "numberOfColors", "brightness", "color", "colorOpacity", "resize", "update", "ready", "device", "deviceIsConnected", "deviceConnected", "deviceNotConnected", "deviceSpriteSheetUploadStart", "deviceSpriteSheetUploadProgress", "deviceSpriteSheetUploadComplete", "deviceUpdated", "draw"];
type DisplayCanvasHelperEventType = (typeof DisplayCanvasHelperEventTypes)[number];
interface DisplayCanvasHelperEventMessages {
    contextState: {
        contextState: DisplayContextState;
        differences: DisplayContextStateKey[];
    };
    numberOfColors: {
        numberOfColors: number;
    };
    brightness: {
        brightness: number;
    };
    color: {
        colorIndex: number;
        color: DisplayColorRGB;
        colorHex: string;
    };
    colorOpacity: {
        opacity: number;
        colorIndex: number;
    };
    resize: {
        width: number;
        height: number;
    };
    update: {};
    ready: {
        /**
         * ms from show()/clear() to this frame being ready: the device's own latency when one is connected
         * (from its displayReady), otherwise the simulated latency
         */
        drawTime: number;
        /** ms since the previous ready (eg 1000 / frameInterval = frames per second) */
        frameInterval: number;
        /** true when no device is connected and the latency was simulated */
        isSimulated: boolean;
    };
    device: {
        device?: Device;
    };
    deviceIsConnected: {
        device: Device;
        isConnected: boolean;
    };
    deviceConnected: {
        device: Device;
    };
    deviceNotConnected: {
        device: Device;
    };
    deviceSpriteSheetUploadStart: {
        device: Device;
        spriteSheet: DisplaySpriteSheet;
        spriteSheetName: string;
    };
    deviceSpriteSheetUploadProgress: {
        device: Device;
        spriteSheet: DisplaySpriteSheet;
        spriteSheetName: string;
        progress: number;
    };
    deviceSpriteSheetUploadComplete: {
        device: Device;
        spriteSheet: DisplaySpriteSheet;
        spriteSheetName: string;
        success: boolean;
    };
    deviceUpdated: {
        device: Device;
    };
    draw: {};
}
type DisplayCanvasHelperEventDispatcherTypes = EventDispatcherTypes<DisplayCanvasHelper, DisplayCanvasHelperEventType, DisplayCanvasHelperEventMessages>;
type DisplayCanvasHelperEvent = DisplayCanvasHelperEventDispatcherTypes["Event"];
type DisplayCanvasHelperEventMap = DisplayCanvasHelperEventDispatcherTypes["EventMap"];
type DisplayCanvasHelperEventListenerMap = DisplayCanvasHelperEventDispatcherTypes["EventListenerMap"];
/** Latency of show()/clear() when no device is connected (see DisplayCanvasHelper.simulatedLatency) */
type DisplaySimulatedLatency = {
    /** per frame, whatever is drawn: sending the commands, the device parsing them, the "ready" reply */
    baseMs?: number;
    /**
     * per unit of draw weight at processorSpeed 1: 1 ≈ a 32x32 rectangle with an outline. Bigger and more complex draws
     * (curves, bitmaps, rotated shapes, many sprites) weigh more (see DisplayDrawWeight.ts)
     */
    perDrawMs?: number;
    /** divides perDrawMs: 2 = twice as fast a processor, 0.5 = half as fast */
    processorSpeed?: number;
    /** random extra delay, 0 to jitterMs (radio timing, retries) */
    jitterMs?: number;
    /** display refresh rate in Hz: the frame is only ready on the next refresh. 0 = don't wait for a refresh */
    refreshRate?: number;
};
/**
 * Starting points, not measurements: tune them against a real device
 * (time from show() to the "ready" event in the SDK's logs).
 */
declare const DisplaySimulatedLatencyPresets: {
    /** ready immediately */
    readonly none: {
        readonly baseMs: 0;
        readonly perDrawMs: 0;
        readonly processorSpeed: 1;
        readonly jitterMs: 0;
        readonly refreshRate: 0;
    };
    /** the previous fixed 50 ms */
    readonly legacy: {
        readonly baseMs: 50;
        readonly perDrawMs: 0;
        readonly processorSpeed: 1;
        readonly jitterMs: 0;
        readonly refreshRate: 0;
    };
    /** fast processor and link, eg ESP32-S3 over WiFi */
    readonly fast: {
        readonly baseMs: 8;
        readonly perDrawMs: 0.2;
        readonly processorSpeed: 1;
        readonly jitterMs: 2;
        readonly refreshRate: 60;
    };
    /** nRF52 + FPGA over Bluetooth, like Frame */
    readonly frame: {
        readonly baseMs: 45;
        readonly perDrawMs: 0.8;
        readonly processorSpeed: 1;
        readonly jitterMs: 8;
        readonly refreshRate: 60;
    };
    /** slow processor and link */
    readonly slow: {
        readonly baseMs: 60;
        readonly perDrawMs: 4;
        readonly processorSpeed: 1;
        readonly jitterMs: 15;
        readonly refreshRate: 30;
    };
};
type DisplaySimulatedLatencyPreset = keyof typeof DisplaySimulatedLatencyPresets;
declare class DisplayCanvasHelper implements DisplayManagerInterface {
    #private;
    private static OnDisplayCanvasHelper;
    constructor();
    get addEventListener(): <T extends "color" | "*" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T, listener: (event: ListenerEvent<DisplayCanvasHelper, "color" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw", DisplayCanvasHelperEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "color" | "*" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T, listener: (event: ListenerEvent<DisplayCanvasHelper, "color" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw", DisplayCanvasHelperEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "color" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<DisplayCanvasHelper, "color" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw", DisplayCanvasHelperEventMessages, T>>;
    get removeEventListeners(): <T extends "color" | "*" | "brightness" | "contextState" | "numberOfColors" | "colorOpacity" | "resize" | "update" | "ready" | "device" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceSpriteSheetUploadStart" | "deviceSpriteSheetUploadProgress" | "deviceSpriteSheetUploadComplete" | "deviceUpdated" | "draw">(type: T) => void;
    removeAllEventListeners(): void;
    get canvas(): HTMLCanvasElement | undefined;
    set canvas(newCanvas: HTMLCanvasElement | undefined);
    get context(): CanvasRenderingContext2D;
    setContextState(newState: PartialDisplayContextState, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get width(): number;
    get height(): number;
    get aspectRatio(): number;
    /**
     * The connected device trims and merges the commands queued for it before sending them (default true): what's drawn
     * is the same, with fewer bytes to send. Turn it off to send every command exactly as it was called (eg to compare
     * them with what's sent). See trimContextCommands
     */
    get trimsContextCommands(): boolean;
    set trimsContextCommands(trimsContextCommands: boolean);
    get applyTransparency(): boolean;
    set applyTransparency(newValue: boolean);
    get device(): Device | undefined;
    get deviceDisplayManager(): DisplayManager | undefined;
    get isDeviceClientConnectionType(): boolean | undefined;
    get isSettingDevice(): boolean;
    set device(newDevice: Device | undefined);
    flushContextCommands(isSending?: boolean): Promise<void>;
    get numberOfColors(): number;
    set numberOfColors(newNumberOfColors: number);
    assertValidColorIndex(colorIndex: number): void;
    get colors(): string[];
    get opacities(): number[];
    get contextState(): DisplayContextState;
    serializeContextState(other?: PartialDisplayContextState): DisplayContextCommand[];
    show(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean): Promise<void>;
    /**
     * How long show()/clear() take to become ready when no device is connected, to mimic a real device.
     * A preset name ("none", "fast", "frame", "slow") or your own values; set processorSpeed to make the
     * per-draw cost faster (2 = twice as fast) or slower (0.5 = half as fast).
     */
    get simulatedLatency(): Required<DisplaySimulatedLatency>;
    set simulatedLatency(newSimulatedLatency: DisplaySimulatedLatencyPreset | DisplaySimulatedLatency);
    /** shortcut for simulatedLatency.processorSpeed */
    get processorSpeed(): number;
    set processorSpeed(newProcessorSpeed: number);
    /** @deprecated use simulatedLatency = { baseMs } */
    get interval(): number;
    /** @deprecated use simulatedLatency = { baseMs } */
    set interval(newInterval: number);
    /** the summed weight of the draws in the last frame shown (1 ≈ a 32x32 rectangle with an outline) */
    get lastFrameDrawWeight(): number;
    /** the latency of the last show()/clear() without a device, in ms */
    get lastSimulatedLatency(): number;
    get isReady(): boolean;
    /** ms from the last show()/clear() to it being ready (the device's latency, or the simulated one) */
    get lastDrawTime(): number;
    waitUntilReady(): Promise<void>;
    clear(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean): Promise<void>;
    setColor(colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    serializeColors(other?: string[]): DisplayContextCommand[];
    setColorOpacity(colorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setOpacity(opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    serializeOpacities(other?: number[]): DisplayContextCommand[];
    saveContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    restoreContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearContext(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectBackgroundColor(backgroundColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectFillColor(fillColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectLineColor(lineColorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setIgnoreFill(ignoreFill: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setIgnoreLine(ignoreLine: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /**
     * Fill each shape's box with the background color (selectBackgroundColor) before drawing it. For text (drawSprites,
     * drawSpriteText) the box is the whole text block: as wide as its widest line, as tall as its lines, eg a highlight
     * or label behind it. Not inside a sprite (startSprite...endSprite): there, draw a rectangle behind the text instead.
     *
     * Text on a color: glyphs from fontToSpriteSheet draw their holes (the inside of "o", "d") in their color 0, which is
     * the display's background (slot 0) unless mapped. Outside a sprite, each draw also replaces the box it covers, so
     * text over a shape needs setFillBackground(true) with the shape's slot as its background color, and its color 0
     * mapped to that slot too (selectSpriteColor(0, slot)). Inside a sprite (startSprite...endSprite) shapes layer, so
     * just map color 0. Text directly over an image or gradient keeps flat-colored holes
     * @example setColor(2, "#2050c0"); selectBackgroundColor(2); setFillBackground(true); selectSpriteColor(0, 2)
     */
    setFillBackground(fillBackground: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setFillRule(fillRule: DisplayFillRule, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    assertValidLineWidth(lineWidth: number): void;
    setLineWidth(lineWidth: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setAlignment(alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetAlignment(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotation(rotation: number, isRadians: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRotation(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentStartCap(segmentStartCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentEndCap(segmentEndCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentCap(segmentCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentStartRadius(segmentStartRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentEndRadius(segmentEndRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSegmentRadius(segmentRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropTop(cropTop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropRight(cropRight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropBottom(cropBottom: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropLeft(cropLeft: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearCrop(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropTop(rotationCropTop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropRight(rotationCropRight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropBottom(rotationCropBottom: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropLeft(rotationCropLeft: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRotationCrop(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get bitmapColorIndices(): number[];
    get bitmapColors(): string[];
    selectBitmapColor(bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectBitmapColors(bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapColor(bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapColorOpacity(bitmapColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleDirection(direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleX(bitmapScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleY(bitmapScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScale(bitmapScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetBitmapScale(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get spriteColorIndices(): number[];
    get spriteColors(): string[];
    get spriteBitmapColorIndices(): number[];
    get spriteBitmapColors(): string[];
    selectSpriteColor(spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    selectSpriteColors(spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteColor(spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteColorOpacity(spriteColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteColors(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleDirection(direction: DisplayScaleDirection, spriteScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleX(spriteScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleY(spriteScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScale(spriteScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteScale(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /**
     * The distance between lines of sprites (px). 0 (the default): each drawSprites uses its sheets' own line height,
     * applied and put back for that draw (a few bytes per frame). Set it once to avoid that for text drawn every frame
     */
    setSpritesLineHeight(spritesLineHeight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesDirectionGeneric(direction: DisplayDirection, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesDirection(spritesDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineDirection(spritesLineDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesSpacingGeneric(spacing: number, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesSpacing(spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineSpacing(spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesAlignmentGeneric(alignment: DisplayAlignment, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesAlignment(spritesAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineAlignment(spritesLineAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRect(x: number, y: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawRect(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawRoundRect(offsetX: number, offsetY: number, width: number, height: number, borderRadius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCircle(offsetX: number, offsetY: number, radius: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawRegularPolygon(offsetX: number, offsetY: number, radius: number, numberOfSides: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /** bytes a context command takes in a message (its type included), or undefined if it sends nothing */
    getContextCommandLength(command: DisplayContextCommand): number | undefined;
    /** the largest context command the connected device takes in one message (undefined with no device connected) */
    get maxContextCommandLength(): number | undefined;
    drawPolygon(points: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawWireframe(wireframe: DisplayWireframe, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCurve(curveType: DisplayBezierCurveType, controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCurves(curveType: DisplayBezierCurveType, controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawQuadraticBezierCurve(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawQuadraticBezierCurves(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCubicBezierCurve(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawCubicBezierCurves(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    _drawPath(isClosed: boolean, curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawPath(curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawClosedPath(curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSegment(startX: number, startY: number, endX: number, endY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSegments(points: Vector2[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawArc(offsetX: number, offsetY: number, radius: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawArcEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    assertValidNumberOfColors(numberOfColors: number): void;
    assertValidBitmap(bitmap: DisplayBitmap): void;
    drawBitmap(offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get spriteSheets(): Record<string, DisplaySpriteSheet>;
    get spriteSheetIndices(): Record<string, number>;
    getSpriteSheetByIndex(index: number): DisplaySpriteSheet | undefined;
    uploadSpriteSheet(spriteSheet: DisplaySpriteSheet): Promise<void>;
    uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]): Promise<void>;
    assertLoadedSpriteSheet(spriteSheetName: string): void;
    assertSelectedSpriteSheet(spriteSheetName: string, isSending?: boolean): void;
    assertAnySelectedSpriteSheet(isSending?: boolean): void;
    assertSprite(spriteName: string, isSending?: boolean): void;
    getSprite(spriteName: string, isSending?: boolean): DisplaySprite | undefined;
    getSpriteSheetPalette(paletteName: string, isSending?: boolean): DisplaySpriteSheetPalette | undefined;
    getSelectedSpriteSheet(isSending?: boolean): DisplaySpriteSheet | undefined;
    getSelectedSpriteSheetIndex(isSending?: boolean): number;
    getSelectedSpriteSheetName(isSending?: boolean): string | undefined;
    selectSpriteSheet(spriteSheetName: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSprite(offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSprites(offsetX: number, offsetY: number, spriteLines: DisplaySpriteLines, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    drawSpriteFromSpriteSheet(offsetX: number, offsetY: number, spriteName: string, spriteSheet: DisplaySpriteSheet, paletteName?: string, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    /**
     * Draws text with the uploaded sprite sheets, at (offsetX, offsetY) by the current alignment.
     * @example drawSpriteText(320, 200, "Hello", { colorIndex: 1, maxLineBreadth: 600 })
     * The 4th argument is an options object (DrawSpriteTextOptions), or the original requireAll (then maxLineBreadth
     * and separators).
     *
     * Line height: the sheets' own unless setSpritesLineHeight set one, and colorIndex: for this text only. Both are
     * applied and put back, a few bytes per frame. For text drawn every frame, set them once by hand
     * (setSpritesLineHeight, selectSpriteColor): they stay set, so later frames send nothing extra
     */
    drawSpriteText(offsetX: number, offsetY: number, string: string, requireAllOrOptions?: boolean | DrawSpriteTextOptions, maxLineBreadth?: number, separators?: string[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    textToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], isSending?: boolean): DisplaySpriteLines;
    textToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], isSending?: boolean): DisplaySpriteLinesMetrics;
    /** @deprecated renamed drawSpriteText */
    drawSpritesString(...args: Parameters<DisplayCanvasHelper["drawSpriteText"]>): Promise<void>;
    /** @deprecated renamed textToSpriteLines */
    stringToSpriteLines(...args: Parameters<DisplayCanvasHelper["textToSpriteLines"]>): DisplaySpriteLines;
    /** @deprecated renamed textToSpriteLinesMetrics */
    stringToSpriteLinesMetrics(...args: Parameters<DisplayCanvasHelper["textToSpriteLinesMetrics"]>): DisplaySpriteLinesMetrics;
    get brightness(): number;
    setBrightness(newBrightness: number, sendImmediately?: boolean): Promise<void>;
    runContextCommand(command: DisplayContextCommand, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    runContextCommands(commands: DisplayContextCommand[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    parseContextCommands(dataView: DataView, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get ignoreDevice(): boolean;
    previewSprite(offsetX: number, offsetY: number, sprite: DisplaySprite, spriteSheet: DisplaySpriteSheet): void;
    previewSpriteCommands(commands: DisplayContextCommand[]): void;
    assertSpriteSheetPalette(paletteName: string, isSending?: boolean): void;
    selectSpriteSheetPalette(paletteName: string, offset?: number, indicesOnly?: boolean, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    imageToBitmap(image: CanvasImageSource, width: number, height: number, numberOfColors?: number, options?: DisplayImageOptions): Promise<{
        blob: Blob;
        bitmap: DisplayBitmap;
    }>;
    quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, options?: DisplayImageOptions): Promise<{
        readonly blob: Blob;
        colors: string[];
        colorIndices: number[];
        pixels: Uint8ClampedArray<ArrayBuffer>;
    }>;
    resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): Promise<{
        readonly blob: Blob;
        colors: string[];
        colorIndices: number[];
        pixels: Uint8ClampedArray<ArrayBuffer>;
    }>;
    serializeSpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean): ArrayBuffer;
    parseSpriteSheet(dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean): DisplaySpriteSheet;
    startSprite(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    endSprite(sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get isDrawing(): boolean;
    get isWaitingToDraw(): boolean;
    get drawCallback(): DisplayDrawCallback | undefined;
    setDrawCallback(drawCallback?: DisplayDrawCallback): void;
    draw(): Promise<void>;
}

declare const DefaultNumberOfDisplayColors = 16;
declare const DisplayStatuses: readonly ["awake", "asleep"];
type DisplayStatus = (typeof DisplayStatuses)[number];
declare const DisplayTypes: readonly ["none", "generic", "monocularLeft", "monocularRight", "binocular"];
type DisplayType = (typeof DisplayTypes)[number];
declare const DisplayPixelDepths: readonly ["1", "2", "4"];
type DisplayPixelDepth = (typeof DisplayPixelDepths)[number];
declare const DisplayMessageTypes: readonly ["isDisplayAvailable", "displayStatus", "displayInformation", "displayCommand", "getDisplayBrightness", "setDisplayBrightness", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex"];
type DisplayMessageType = (typeof DisplayMessageTypes)[number];
type DisplaySize = {
    width: number;
    height: number;
};
type DisplayInformation = {
    type: DisplayType;
    width: number;
    height: number;
    pixelDepth: DisplayPixelDepth;
};
type DisplayBitmapColorPair = {
    bitmapColorIndex: number;
    colorIndex: number;
};
type DisplaySpriteColorPair = {
    spriteColorIndex: number;
    colorIndex: number;
};
type DisplayWireframeEdge = {
    startIndex: number;
    endIndex: number;
};
type DisplayWireframe = {
    points: Vector2[];
    edges: DisplayWireframeEdge[];
};
declare const DisplayBezierCurveTypes: readonly ["segment", "quadratic", "cubic"];
type DisplayBezierCurveType = (typeof DisplayBezierCurveTypes)[number];
type DisplayBezierCurve = {
    type: DisplayBezierCurveType;
    controlPoints: Vector2[];
};
declare const DisplayEventTypes: readonly ["isDisplayAvailable", "displayStatus", "displayInformation", "displayCommand", "getDisplayBrightness", "setDisplayBrightness", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "displayContextState", "displayColor", "displayColorOpacity", "displayOpacity", "displaySpriteSheetUploadStart", "displaySpriteSheetUploadProgress", "displaySpriteSheetUploadComplete", "displayDraw"];
type DisplayEventType = (typeof DisplayEventTypes)[number];
interface DisplayEventMessages {
    isDisplayAvailable: {
        isDisplayAvailable: boolean;
    };
    displayStatus: {
        displayStatus: DisplayStatus;
        previousDisplayStatus: DisplayStatus;
    };
    displayInformation: {
        displayInformation: DisplayInformation;
    };
    getDisplayBrightness: {
        displayBrightness: number;
    };
    displayContextState: {
        displayContextState: DisplayContextState;
        differences: DisplayContextStateKey[];
    };
    displayColor: {
        colorIndex: number;
        color: DisplayColorRGB;
        colorHex: string;
    };
    displayColorOpacity: {
        opacity: number;
        colorIndex: number;
    };
    displayOpacity: {
        opacity: number;
    };
    displayReady: {
        /** ms from show()/clear() to the device reporting that the frame is on screen */
        drawTime: number;
        /** ms since the previous displayReady (eg 1000 / frameInterval = frames per second) */
        frameInterval: number;
    };
    getDisplaySpriteSheetName: {
        spriteSheetName: string;
    };
    displaySpriteSheetUploadStart: {
        spriteSheetName: string;
        spriteSheet: DisplaySpriteSheet;
    };
    displaySpriteSheetUploadProgress: {
        spriteSheetName: string;
        spriteSheet: DisplaySpriteSheet;
        progress: number;
    };
    displaySpriteSheetUploadComplete: {
        spriteSheetName: string;
        spriteSheet: DisplaySpriteSheet;
        /** false if the device couldn't load it (eg not enough memory) */
        success: boolean;
    };
    displayDraw: {};
    displayContextCommands: {
        displayContextCommands: DisplayContextCommand[];
    };
}
type DisplayEventDispatcher = EventDispatcher<Device, DisplayEventType, DisplayEventMessages>;
type SendDisplayMessagesCallback = SendMessagesCallback<DisplayMessageType>;
declare const MinSpriteSheetNameLength = 1;
declare const MaxSpriteSheetNameLength = 30;
type DisplayBitmap = {
    width: number;
    height: number;
    numberOfColors: number;
    pixels: number[];
};
interface BaseDisplaySpriteSheetFileConfiguration {
    fileType: "spriteSheet";
    spriteSheetIndex?: number;
    spriteSheet: DisplaySpriteSheet;
}
type DisplaySpriteSheetFileConfiguration = BaseFileConfiguration & BaseDisplaySpriteSheetFileConfiguration;
type ExtendedDisplaySpriteSheetFileConfiguration = BaseExtendedFileConfiguration & BaseDisplaySpriteSheetFileConfiguration;
declare class DisplayManager implements DisplayManagerInterface {
    #private;
    constructor(device: Device);
    get device(): Device;
    sendMessages: SendDisplayMessagesCallback;
    eventDispatcher: DisplayEventDispatcher;
    get waitForEvent(): <T extends "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<Device, "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw", DisplayEventMessages, T>>;
    requestRequiredInformation(): void;
    get isAvailable(): boolean;
    get contextState(): DisplayContextState;
    get pendingContextState(): DisplayContextState;
    serializeContextState(other?: PartialDisplayContextState): DisplayContextCommand[];
    setContextState(newState: PartialDisplayContextState, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    get displayStatus(): "asleep" | "awake";
    get isDisplayAwake(): boolean;
    wake(): Promise<void>;
    sleep(): Promise<void>;
    toggle(): Promise<void>;
    get numberOfColors(): number;
    get displayInformation(): DisplayInformation;
    get pixelDepth(): "1" | "2" | "4";
    get width(): number;
    get height(): number;
    get size(): {
        width: number;
        height: number;
    };
    get type(): "none" | "generic" | "monocularLeft" | "monocularRight" | "binocular";
    get brightness(): number;
    setBrightness(newDisplayBrightness: number, sendImmediately?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    getMaxCommandDataLength(single?: boolean): number;
    /**
     * throws if a context command this long (in bytes, its type included) can't be sent in one message. Commands that
     * can be split (drawSegments, drawSprites) are split before this; the others (eg a polygon with too many points) can't
     */
    assertFitsInOneMessage(byteLength: number, commandType: DisplayContextCommandType): void;
    /**
     * Fewer bytes to send: the queued commands, trimmed and merged (trimContextCommands: eg the rotation set twice before
     * anything is drawn, or setSpriteScaleX(2) + setSpriteScaleY(2) -> setSpriteScale(2)), keeping the state they end
     * with for what's sent after. Only while the commands reported as sent are the queued ones (as they are unless
     * relaying through a server), so the report stays true. Commands that are the same object keep their bytes
     */
    /**
     * Trim and merge queued commands before sending them (default true): what's drawn is the same, with fewer bytes to
     * send. Turn it off to send every command exactly as it was called (eg to compare them with what's sent)
     */
    trimsContextCommands: boolean;
    flushContextCommands(isSending?: boolean): Promise<void>;
    show(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    clear(sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    assertValidColorIndex(colorIndex: number): void;
    get colors(): string[];
    setColor(colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    serializeColors(other?: string[]): DisplayContextCommand[];
    get opacities(): number[];
    serializeOpacities(other?: number[]): DisplayContextCommand[];
    setColorOpacity(colorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setOpacity(opacity: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    saveContext(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    restoreContext(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    clearContext(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    selectFillColor(fillColorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    selectBackgroundColor(backgroundColorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    selectLineColor(lineColorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setIgnoreFill(ignoreFill: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setIgnoreLine(ignoreLine: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setFillBackground(fillBackground: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setFillRule(fillRule: DisplayFillRule, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    assertValidLineWidth(lineWidth: number): void;
    setLineWidth(lineWidth: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setAlignment(alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetAlignment(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setRotation(rotation: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    clearRotation(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentStartCap(segmentStartCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentEndCap(segmentEndCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentCap(segmentCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentStartRadius(segmentStartRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentEndRadius(segmentEndRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSegmentRadius(segmentRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setCropTop(cropTop: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropRight(cropRight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropBottom(cropBottom: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setCropLeft(cropLeft: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearCrop(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setRotationCrop(cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setRotationCropTop(rotationCropTop: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setRotationCropRight(rotationCropRight: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropBottom(rotationCropBottom: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setRotationCropLeft(rotationCropLeft: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRotationCrop(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    selectBitmapColor(bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    get bitmapColorIndices(): number[];
    get bitmapColors(): string[];
    selectBitmapColors(bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setBitmapColor(bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapColorOpacity(bitmapColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleDirection(direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setBitmapScaleX(bitmapScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScaleY(bitmapScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setBitmapScale(bitmapScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetBitmapScale(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    selectSpriteColor(spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    get spriteColorIndices(): number[];
    get spriteColors(): string[];
    selectSpriteColors(spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpriteColor(spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteColorOpacity(spriteColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteColors(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpriteScaleDirection(direction: DisplayScaleDirection, spriteScale: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpriteScaleX(spriteScaleX: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScaleY(spriteScaleY: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpriteScale(spriteScale: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    resetSpriteScale(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpritesLineHeight(spritesLineHeight: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpritesDirectionGeneric(direction: DisplayDirection, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpritesDirection(spritesDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineDirection(spritesLineDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesSpacingGeneric(spacing: number, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpritesSpacing(spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineSpacing(spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesAlignmentGeneric(alignment: DisplayAlignment, isOrthogonal: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    setSpritesAlignment(spritesAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    setSpritesLineAlignment(spritesLineAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    clearRect(x: number, y: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawRect(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawRoundRect(offsetX: number, offsetY: number, width: number, height: number, borderRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawCircle(offsetX: number, offsetY: number, radius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawRegularPolygon(offsetX: number, offsetY: number, radius: number, numberOfSides: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawPolygon(points: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawWireframe(wireframe: DisplayWireframe, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawCurve(curveType: DisplayBezierCurveType, controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawCurves(curveType: DisplayBezierCurveType, controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawQuadraticBezierCurve(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawQuadraticBezierCurves(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawCubicBezierCurve(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawCubicBezierCurves(controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    _drawPath(isClosed: boolean, curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawPath(curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawClosedPath(curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawSegment(startX: number, startY: number, endX: number, endY: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawSegments(points: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawArc(offsetX: number, offsetY: number, radius: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawArcEllipse(offsetX: number, offsetY: number, radiusX: number, radiusY: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    assertValidNumberOfColors(numberOfColors: number): void;
    assertValidBitmap(bitmap: DisplayBitmap, checkSize?: boolean): void;
    drawBitmap(offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    imageToBitmap(image: CanvasImageSource, width: number, height: number, numberOfColors?: number, options?: DisplayImageOptions): Promise<{
        blob: Blob;
        bitmap: DisplayBitmap;
    }>;
    quantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, options?: DisplayImageOptions): Promise<{
        readonly blob: Blob;
        colors: string[];
        colorIndices: number[];
        pixels: Uint8ClampedArray<ArrayBuffer>;
    }>;
    resizeAndQuantizeImage(image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions): Promise<{
        readonly blob: Blob;
        colors: string[];
        colorIndices: number[];
        pixels: Uint8ClampedArray<ArrayBuffer>;
    }>;
    runContextCommand(command: DisplayContextCommand, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    runContextCommands(commands: DisplayContextCommand[], sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    parseContextCommands(dataView: DataView, sendImmediately?: boolean, isSending?: boolean): Promise<void>;
    get isReady(): boolean;
    get minReadyInterval(): number;
    set minReadyInterval(newMinReadyInterval: number);
    /** ms from the last show()/clear() to the device reporting the frame was on screen */
    get lastDrawTime(): number;
    get spriteSheets(): Record<string, DisplaySpriteSheet>;
    get spriteSheetIndices(): Record<string, number>;
    getSpriteSheetByIndex(index: number): DisplaySpriteSheet | undefined;
    get pendingSpriteSheet(): DisplaySpriteSheet | undefined;
    set pendingSpriteSheet(newPendingSpriteSheet: DisplaySpriteSheet | undefined);
    get pendingSpriteSheetName(): string | undefined;
    get pendingSpriteSheetIndex(): number | undefined;
    private _pendingSelectedSpriteSheetIndex?;
    sendFile: SendFileCallback;
    onParseFile: OnParseFileCallback;
    serializeSpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean, displayCanvasHelper?: DisplayCanvasHelper): ArrayBuffer;
    parseSpriteSheet(dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean, displayCanvasHelper?: DisplayCanvasHelper): DisplaySpriteSheet;
    uploadSpriteSheet(spriteSheet: DisplaySpriteSheet, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    connectionType?: ConnectionType;
    get isClientConnectionType(): boolean;
    clientMtu?: number;
    uploadSpriteSheets(spriteSheets: DisplaySpriteSheet[]): Promise<void>;
    assertLoadedSpriteSheet(spriteSheetName: string): void;
    assertSelectedSpriteSheet(spriteSheetName: string, isSending?: boolean): void;
    assertAnySelectedSpriteSheet(isSending?: boolean): void;
    assertSprite(spriteName: string, isSending?: boolean): void;
    getSprite(spriteName: string, isSending?: boolean): DisplaySprite | undefined;
    getSpriteSheetPalette(paletteName: string, isSending?: boolean): DisplaySpriteSheetPalette | undefined;
    getSelectedSpriteSheet(isSending?: boolean): DisplaySpriteSheet | undefined;
    getSelectedSpriteSheetIndex(isSending?: boolean): number;
    getSelectedSpriteSheetName(isSending?: boolean): string | undefined;
    get pendingSelectedSpriteSheet(): DisplaySpriteSheet | undefined;
    selectSpriteSheet(spriteSheetName: string, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawSprite(offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    drawSprites(offsetX: number, offsetY: number, spriteLines: DisplaySpriteLines, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    /** see DisplayCanvasHelper.drawSpriteText */
    drawSpriteText(offsetX: number, offsetY: number, string: string, requireAllOrOptions?: boolean | DrawSpriteTextOptions, maxLineBreadth?: number, separators?: string[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    textToSpriteLines(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], isSending?: boolean): DisplaySpriteLines;
    textToSpriteLinesMetrics(string: string, requireAll?: boolean, maxLineBreadth?: number, separators?: string[], isSending?: boolean): DisplaySpriteLinesMetrics;
    /** @deprecated renamed drawSpriteText */
    drawSpritesString(...args: Parameters<DisplayManager["drawSpriteText"]>): Promise<void>;
    /** @deprecated renamed textToSpriteLines */
    stringToSpriteLines(...args: Parameters<DisplayManager["textToSpriteLines"]>): DisplaySpriteLines;
    /** @deprecated renamed textToSpriteLinesMetrics */
    stringToSpriteLinesMetrics(...args: Parameters<DisplayManager["textToSpriteLinesMetrics"]>): DisplaySpriteLinesMetrics;
    drawSpriteFromSpriteSheet(offsetX: number, offsetY: number, spriteName: string, spriteSheet: DisplaySpriteSheet, paletteName?: string, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    parseMessage(messageType: DisplayMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
    assertSpriteSheetPalette(paletteName: string, isSending?: boolean): void;
    selectSpriteSheetPalette(paletteName: string, offset?: number, indicesOnly?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    startSprite(offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    endSprite(sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
    get displayCanvasHelper(): DisplayCanvasHelper | undefined;
    set displayCanvasHelper(displayCanvasHelper: DisplayCanvasHelper | undefined);
    reset(): void;
    get mtu(): number;
    set mtu(newMtu: number);
    get isDrawing(): boolean;
    get isWaitingToDraw(): boolean;
    get drawCallback(): DisplayDrawCallback | undefined;
    setDrawCallback(drawCallback?: DisplayDrawCallback, displayCanvasHelper?: DisplayCanvasHelper): void;
    draw(displayCanvasHelper?: DisplayCanvasHelper): Promise<void>;
}

declare const maxDisplayScale = 50;
declare const DisplayCropDirections: readonly ["top", "right", "bottom", "left"];
type DisplayCropDirection = (typeof DisplayCropDirections)[number];
declare function pixelDepthToNumberOfColors(pixelDepth: DisplayPixelDepth): number;
declare const DisplayScaleDirections: readonly ["x", "y", "all"];
type DisplayScaleDirection = (typeof DisplayScaleDirections)[number];
type DisplayColorRGB = {
    r: number;
    g: number;
    b: number;
};
type DisplayColorRGBOrString = DisplayColorRGB | string;
declare const displayCurveTypeToNumberOfControlPoints: Record<DisplayBezierCurveType, number>;
declare function isWireframePolygon({ points, edges, }: DisplayWireframe): Vector2[] | undefined;
declare function mergeWireframes(a: DisplayWireframe, b: DisplayWireframe): DisplayWireframe;
declare function intersectWireframes(a: DisplayWireframe, b: DisplayWireframe, ignoreDirection?: boolean): DisplayWireframe;

interface PnpId {
    source: "Bluetooth" | "USB";
    vendorId: number;
    productId: number;
    productVersion: number;
}
interface DeviceInformation {
    manufacturerName: string;
    modelNumber: string;
    softwareRevision: string;
    hardwareRevision: string;
    firmwareRevision: string;
    pnpId: PnpId;
    serialNumber: string;
}
declare const DeviceInformationTypes: readonly ["manufacturerName", "modelNumber", "hardwareRevision", "firmwareRevision", "softwareRevision", "pnpId", "serialNumber"];
type DeviceInformationType = (typeof DeviceInformationTypes)[number];
interface DeviceInformationEventMessages {
    manufacturerName: {
        manufacturerName: string;
    };
    modelNumber: {
        modelNumber: string;
    };
    softwareRevision: {
        softwareRevision: string;
    };
    hardwareRevision: {
        hardwareRevision: string;
    };
    firmwareRevision: {
        firmwareRevision: string;
    };
    pnpId: {
        pnpId: PnpId;
    };
    serialNumber: {
        serialNumber: string;
    };
    deviceInformation: {
        deviceInformation: DeviceInformation;
    };
}

declare const ServerMessageTypes: readonly ["isScanningAvailable", "isScanning", "startScan", "stopScan", "discoveredDevice", "discoveredDevices", "expiredDiscoveredDevice", "connectToDevice", "disconnectFromDevice", "connectedDevices", "deviceMessage", "requiredDeviceInformation", "pubSub"];
type ServerMessageType = (typeof ServerMessageTypes)[number];
type MessageLike = number | number[] | ArrayBufferLike | DataView<ArrayBuffer> | boolean | string | any;
interface Message<MessageType extends string> {
    type: MessageType;
    data?: MessageLike | MessageLike[];
}
type MessageOrMessageType<MessageType extends string> = Message<MessageType> | MessageType;
type ServerMessage = Message<ServerMessageType>;
type ServerMessageOrMessageType = MessageOrMessageType<ServerMessageType>;
type DeviceMessage = Message<DeviceEventType>;
type ClientDeviceMessage = Message<ConnectionMessageType>;

declare const DeviceTypes: readonly ["leftInsole", "rightInsole", "leftGlove", "rightGlove", "glasses", "generic", "leftRing", "rightRing"];
type DeviceType = (typeof DeviceTypes)[number];
declare const Sides: readonly ["left", "right"];
type Side = (typeof Sides)[number];
/**
 * What the device says about charging (the "isCharging" message's byte):
 * - "notCharging" (0), "charging" (1)
 * - "notSupported" (2): the device can't tell whether it's charging (eg no charger chip it can ask)
 * - "unknown" (3): it can tell, but doesn't know yet (eg its charger chip hasn't answered). Also the value before the
 *   device has said anything
 */
declare const ChargingStatuses: readonly ["notCharging", "charging", "notSupported", "unknown"];
type ChargingStatus = (typeof ChargingStatuses)[number];
declare const MinNameLength = 2;
declare const MaxNameLength = 30;
interface InformationEventMessages {
    isCharging: {
        isCharging: boolean;
        chargingStatus: ChargingStatus;
    };
    getBatteryCurrent: {
        batteryCurrent: number;
    };
    getMtu: {
        mtu: number;
    };
    getId: {
        id: string;
    };
    getName: {
        name: string;
    };
    getType: {
        type: DeviceType;
    };
    getCurrentTime: {
        currentTime: number;
    };
}

declare class NullScanner extends BaseScanner {
    #private;
    static readonly shared: NullScanner;
    readonly connectionType = "none";
    get isScanning(): boolean;
    get isScanningAvailable(): boolean;
    get canReset(): boolean;
    get devices(): {
        [bluetoothId: string]: Device;
    };
}
declare const _default$d: NullScanner;

/** NODE_START import { default as NobleScanner } from "./NobleScanner.ts"; NODE_END */
type ScannerLike = BaseScanner | Client;

interface DiscoveredDeviceMetadata {
    bluetoothId: string;
    name: string;
    deviceType: DeviceType;
    rssi: number;
    ipAddress?: string;
    isWifiSecure?: boolean;
}
type DiscoveredDeviceMetadataKeys = (keyof DiscoveredDeviceMetadata)[];
interface DiscoveredDeviceEventMessages {
    expired: {};
    rssi: {
        rssi: number;
    };
    name: {
        name: string;
    };
    deviceType: {
        deviceType: DeviceType;
    };
    ipAddress: {
        ipAddress: string;
    };
    isWifiSecure: {
        isWifiSecure: boolean;
    };
    device: {
        device: Device;
    };
    update: {
        keys: DiscoveredDeviceMetadataKeys;
    };
    connectionStatus: {
        connectionStatus: ConnectionStatus;
        device: Device;
    };
    connected: {
        device: Device;
    };
    notConnected: {
        device: Device;
    };
    connecting: {
        device: Device;
    };
    disconnecting: {
        device: Device;
    };
}
declare class DiscoveredDevice {
    #private;
    scanner: ScannerLike;
    get bluetoothId(): string;
    get name(): string | undefined;
    get deviceType(): "generic" | "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "leftRing" | "rightRing" | undefined;
    get rssi(): number | undefined;
    get ipAddress(): string | undefined;
    get isWifiSecure(): boolean | undefined;
    get device(): Device | undefined;
    private set _device(value);
    get expired(): boolean;
    constructor(scanner: ScannerLike, metadata: DiscoveredDeviceMetadata, device?: Device);
    get isConnected(): boolean;
    get connectionStatus(): "notConnected" | "connecting" | "connected" | "disconnecting";
    connect(connectionType?: ConnectionType): Promise<void>;
    _expire(): void;
    update(metadata: DiscoveredDeviceMetadata): DiscoveredDeviceMetadataKeys;
    get addEventListener(): <T extends "*" | "name" | "update" | "device" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "ipAddress" | "isWifiSecure" | "expired" | "deviceType" | "rssi">(type: T, listener: (event: ListenerEvent<DiscoveredDevice, "name" | "update" | "device" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "ipAddress" | "isWifiSecure" | "expired" | "deviceType" | "rssi", DiscoveredDeviceEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "name" | "update" | "device" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "ipAddress" | "isWifiSecure" | "expired" | "deviceType" | "rssi">(type: T, listener: (event: ListenerEvent<DiscoveredDevice, "name" | "update" | "device" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "ipAddress" | "isWifiSecure" | "expired" | "deviceType" | "rssi", DiscoveredDeviceEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "name" | "update" | "device" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "ipAddress" | "isWifiSecure" | "expired" | "deviceType" | "rssi">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<DiscoveredDevice, "name" | "update" | "device" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "ipAddress" | "isWifiSecure" | "expired" | "deviceType" | "rssi", DiscoveredDeviceEventMessages, T>>;
    toJSON(): {
        bluetoothId: string;
        name: string | undefined;
        deviceType: "generic" | "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "leftRing" | "rightRing" | undefined;
        rssi: number | undefined;
        ipAddress: string | undefined;
        isWifiSecure: boolean | undefined;
    };
}
type DiscoveredDevicesMap = {
    [bluetoothId: string]: DiscoveredDevice;
};

declare const ScannerEventTypes: readonly ["isScanningAvailable", "isScanning", "discoveredDevice", "discoveredDeviceUpdate", "expiredDiscoveredDevice", "discoveredDevices", "scanningAvailable", "scanningNotAvailable", "scanning", "notScanning"];
type ScannerEventType = (typeof ScannerEventTypes)[number];
interface ScannerEventMessages {
    discoveredDevice: {
        discoveredDevice: DiscoveredDevice;
    };
    discoveredDeviceUpdate: {
        discoveredDevice: DiscoveredDevice;
        keys: DiscoveredDeviceMetadataKeys;
    };
    expiredDiscoveredDevice: {
        discoveredDevice: DiscoveredDevice;
    };
    discoveredDevices: {
        discoveredDevices: DiscoveredDevicesMap;
    };
    isScanningAvailable: {
        isScanningAvailable: boolean;
    };
    isScanning: {
        isScanning: boolean;
    };
    scanning: {};
    notScanning: {};
    scanningAvailable: {};
    scanningNotAvailable: {};
}
declare abstract class BaseScanner {
    #private;
    private static OnScanner;
    protected get baseConstructor(): typeof BaseScanner;
    readonly connectionType: ConnectionType;
    readonly isClient = false;
    constructor();
    get addEventListener(): <T extends "*" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, listener: (event: ListenerEvent<BaseScanner, "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ScannerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, listener: (event: ListenerEvent<BaseScanner, "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ScannerEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<BaseScanner, "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ScannerEventMessages, T>>;
    get isScanningAvailable(): boolean;
    protected set _isScanningAvailable(newIsScanningAvailable: boolean);
    get isScanning(): boolean;
    protected set _isScanning(newIsScanning: boolean);
    startScan(): boolean;
    stopScan(): boolean;
    toggleScan(): boolean;
    get discoveredDevices(): Readonly<DiscoveredDevicesMap>;
    get discoveredDevicesArray(): DiscoveredDevice[];
    protected _parseManufacturerData(dataView: DataView | string): {
        deviceType: "generic" | "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "leftRing" | "rightRing" | undefined;
        ipAddress: string | undefined;
        isWifiSecure: boolean | undefined;
    };
    protected _onDiscoveredDevice(discoveredDeviceMetadata: DiscoveredDeviceMetadata): void;
    static get DiscoveredDeviceExpirationTimeout(): number;
    connectToDevice(bluetoothId: string, connectionType?: ConnectionType): Promise<void>;
    disconnectFromDevice(bluetoothId: string): Promise<void>;
    abstract _createConnectionManager(bluetoothId: string): ConnectionManager;
    get canReset(): boolean;
    reset(): void;
}

declare const ClientTypes: readonly ["window", "webSocket", "udp", "broadcast"];
type ClientType = (typeof ClientTypes)[number];
declare const ClientConnectionStatuses: readonly ["notConnected", "connecting", "connected", "disconnecting"];
type ClientConnectionStatus$1 = (typeof ClientConnectionStatuses)[number];
declare const ClientEventTypes: readonly ["notConnected", "connecting", "connected", "disconnecting", "connectionStatus", "isConnected", "isScanningAvailable", "isScanning", "discoveredDevice", "discoveredDeviceUpdate", "expiredDiscoveredDevice", "discoveredDevices", "scanningAvailable", "scanningNotAvailable", "scanning", "notScanning"];
type ClientEventType = (typeof ClientEventTypes)[number];
interface ClientConnectionEventMessages {
    notConnected: any;
    connecting: any;
    connected: any;
    disconnecting: any;
    connectionStatus: {
        connectionStatus: ClientConnectionStatus$1;
    };
    isConnected: {
        isConnected: boolean;
    };
}
type ClientEventMessages = ClientConnectionEventMessages & ScannerEventMessages;
type ServerURL = string | URL;
declare abstract class BaseClient {
    #private;
    static type: ClientType;
    abstract readonly type: ClientType;
    protected get baseConstructor(): typeof BaseClient;
    private static OnClient;
    constructor();
    readonly isClient = true;
    static get clientMtu(): number;
    get clientMtu(): number;
    get devices(): {
        [bluetoothId: string]: Device;
    };
    get addEventListener(): <T extends "*" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, listener: (event: ListenerEvent<BaseClient, "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ClientEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, listener: (event: ListenerEvent<BaseClient, "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ClientEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<BaseClient, "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ClientEventMessages, T>>;
    abstract isConnected: boolean;
    protected assertConnection(): void;
    abstract isDisconnected: boolean;
    protected assertDisconnection(): void;
    abstract connect(): void;
    abstract disconnect(): void;
    abstract reconnect(): void;
    abstract toggleConnection(url?: ServerURL): void;
    private static _defaultReconnectOnDisconnection;
    static get DefaultReconnectOnDisconnection(): boolean;
    static set DefaultReconnectOnDisconnection(newDefaultReconnectOnDisconnection: boolean);
    protected get _isWaitingToReattemptConnection(): boolean;
    protected set _isWaitingToReattemptConnection(newIsWaitingToReattemptConnection: boolean);
    get isWaitingToReattemptConnection(): boolean;
    protected _reconnectOnDisconnection: boolean;
    get reconnectOnDisconnection(): boolean;
    set reconnectOnDisconnection(newReconnectOnDisconnection: boolean);
    abstract sendToServer(...messages: ServerMessageOrMessageType[]): void;
    get hasConnectedOnce(): boolean;
    protected get _connectionStatus(): "notConnected" | "connecting" | "connected" | "disconnecting";
    protected set _connectionStatus(newConnectionStatus: "notConnected" | "connecting" | "connected" | "disconnecting");
    get connectionStatus(): ConnectionStatus;
    static RequiredMessageTypes: ServerMessageOrMessageType[];
    protected _sendRequiredMessages(): void;
    protected parseMessage(dataView: DataView<ArrayBuffer>): void;
    get isScanningAvailable(): boolean;
    protected requestIsScanningAvailable(): void;
    get isScanning(): boolean;
    startScan(): void;
    stopScan(): void;
    toggleScan(): void;
    get discoveredDevices(): Readonly<DiscoveredDevicesMap>;
    requestDiscoveredDevices(): void;
    connectToDevice(bluetoothId: string, connectionType?: ClientConnectionType): Device;
    protected sendConnectToDeviceMessage(bluetoothId: string, connectionType?: ClientConnectionType): void;
    protected onConnectedBluetoothDeviceIds(bluetoothIds: string[]): Device[];
    disconnectFromDevice(bluetoothId: string): void;
    protected requestDisconnectionFromDevice(bluetoothId: string): Device;
    protected sendDisconnectFromDeviceMessage(bluetoothId: string): void;
    protected sendDeviceMessage(bluetoothId: string, ...messages: ClientDeviceMessage[]): void;
    protected sendRequiredDeviceInformationMessage(bluetoothId: string): void;
}

declare class WindowClient extends BaseClient {
    #private;
    static type: "window";
    readonly type: "window";
    static readonly shared: WindowClient;
    constructor();
    get isConnected(): boolean;
    get isDisconnected(): boolean;
    connect(): void;
    disconnect(): void;
    reconnect(): void;
    toggleConnection(): void;
    sendToServer(...messages: ServerMessageOrMessageType[]): void;
}

declare const _default$c: WindowClient;

/**
 * A client of the broadcast server (another page of this origin), while this page is a broadcast client (see
 * BroadcastManager): its devices appear here as client devices. Connecting is automatic
 */
declare class BroadcastClient extends BaseClient {
    #private;
    static type: "broadcast";
    readonly type: "broadcast";
    static readonly shared: BroadcastClient;
    constructor();
    get isConnected(): boolean;
    get isDisconnected(): boolean;
    connect(): void;
    disconnect(): void;
    reconnect(): void;
    toggleConnection(): void;
    sendToServer(...messages: ServerMessageOrMessageType[]): void;
}

declare const _default$b: BroadcastClient;

declare class WebSocketClient extends BaseClient {
    #private;
    static type: "webSocket";
    readonly type: "webSocket";
    get webSocket(): WebSocket | undefined;
    set webSocket(newWebSocket: WebSocket | undefined);
    get isConnected(): boolean;
    get isDisconnected(): boolean;
    url: URL | undefined;
    connect(url?: string | URL): void;
    disconnect(): void;
    reconnect(): void;
    toggleConnection(url?: ServerURL): void;
    sendToServer(...messages: ServerMessageOrMessageType[]): void;
}

/** NODE_START
NODE_END */



declare const Clients: readonly [typeof WindowClient, typeof WebSocketClient, typeof BroadcastClient];
type Client = InstanceType<(typeof Clients)[number]>;

type SendClientMessageCallback = (...messages: ClientDeviceMessage[]) => void;
type SendClientConnectMessageCallback = (connectionType?: ClientConnectionType) => void;
declare class ClientConnectionManager extends BaseConnectionManager {
    #private;
    static type: "client";
    readonly type: "client";
    subType?: ClientConnectionType;
    get canUpdateFirmware(): boolean;
    client: Client;
    discoveredDevice: DiscoveredDevice;
    get bluetoothId(): string;
    set bluetoothId(newBluetoothId: string);
    get isConnected(): boolean;
    set isConnected(newIsConnected: boolean);
    get isAvailable(): boolean;
    connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
    disconnect(): Promise<boolean>;
    get canReconnect(): boolean;
    reconnect(): Promise<boolean>;
    sendClientMessage: SendClientMessageCallback;
    sendClientConnectMessage: SendClientConnectMessageCallback;
    sendClientDisconnectMessage: Function;
    sendRequiredDeviceInformationMessage: Function;
    sendSmpMessage(data: ArrayBuffer): Promise<void>;
    sendTxData(data: ArrayBuffer): Promise<void>;
    onClientMessage(dataView: DataView<ArrayBuffer>): void;
}

type BluetoothServiceName = "genericAccess" | "genericAttribute" | "deviceInformation" | "battery" | "main" | "smp" | "dfu" | "legacyDfu";

type BluetoothCharacteristicName = DeviceInformationType | "batteryLevel" | "rx" | "tx" | "smp" | "dfuButtonless" | "dfuControl" | "dfuPacket" | "legacyDfuControl" | "legacyDfuPacket" | "legacyDfuVersion";
declare const dfuBluetoothUUIDs: {
    dfu: {
        service: string;
        control: string;
        packet: string;
    };
    legacyDfu: {
        service: string;
        control: string;
        packet: string;
    };
};
/** services that are recognized but skipped (their characteristics aren't discovered, read or subscribed to) */
declare const ignoredServiceNames: BluetoothServiceName[];
/** characteristics that are optional (a device doesn't need them to be considered connected) */
declare const optionalCharacteristicNames: BluetoothCharacteristicName[];
declare const serviceUUIDs: BluetoothServiceUUID[];
/** used by Web Bluetooth's requestDevice (legacy dfu is blocklisted by Web Bluetooth, so it isn't requested) */
declare const optionalServiceUUIDs: BluetoothServiceUUID[];
declare const allServiceUUIDs: BluetoothServiceUUID[];
declare function getServiceNameFromUUID(serviceUUID: BluetoothServiceUUID): BluetoothServiceName | undefined;
declare const characteristicUUIDs: BluetoothCharacteristicUUID[];
declare const allCharacteristicUUIDs: BluetoothCharacteristicUUID[];
declare const characteristicNames: BluetoothCharacteristicName[];
declare const allCharacteristicNames: BluetoothCharacteristicName[];
declare function getCharacteristicNameFromUUID(characteristicUUID: BluetoothCharacteristicUUID): BluetoothCharacteristicName | undefined;
declare function getCharacteristicProperties(characteristicName: BluetoothCharacteristicName): BluetoothCharacteristicProperties;
declare const serviceDataUUID = "0000";

type bluetoothUUIDs_d_BluetoothCharacteristicName = BluetoothCharacteristicName;
type bluetoothUUIDs_d_BluetoothServiceName = BluetoothServiceName;
declare const bluetoothUUIDs_d_allCharacteristicNames: typeof allCharacteristicNames;
declare const bluetoothUUIDs_d_allCharacteristicUUIDs: typeof allCharacteristicUUIDs;
declare const bluetoothUUIDs_d_allServiceUUIDs: typeof allServiceUUIDs;
declare const bluetoothUUIDs_d_characteristicNames: typeof characteristicNames;
declare const bluetoothUUIDs_d_characteristicUUIDs: typeof characteristicUUIDs;
declare const bluetoothUUIDs_d_dfuBluetoothUUIDs: typeof dfuBluetoothUUIDs;
declare const bluetoothUUIDs_d_getCharacteristicNameFromUUID: typeof getCharacteristicNameFromUUID;
declare const bluetoothUUIDs_d_getCharacteristicProperties: typeof getCharacteristicProperties;
declare const bluetoothUUIDs_d_getServiceNameFromUUID: typeof getServiceNameFromUUID;
declare const bluetoothUUIDs_d_ignoredServiceNames: typeof ignoredServiceNames;
declare const bluetoothUUIDs_d_optionalCharacteristicNames: typeof optionalCharacteristicNames;
declare const bluetoothUUIDs_d_optionalServiceUUIDs: typeof optionalServiceUUIDs;
declare const bluetoothUUIDs_d_serviceDataUUID: typeof serviceDataUUID;
declare const bluetoothUUIDs_d_serviceUUIDs: typeof serviceUUIDs;
declare namespace bluetoothUUIDs_d {
  export { bluetoothUUIDs_d_allCharacteristicNames as allCharacteristicNames, bluetoothUUIDs_d_allCharacteristicUUIDs as allCharacteristicUUIDs, bluetoothUUIDs_d_allServiceUUIDs as allServiceUUIDs, bluetoothUUIDs_d_characteristicNames as characteristicNames, bluetoothUUIDs_d_characteristicUUIDs as characteristicUUIDs, bluetoothUUIDs_d_dfuBluetoothUUIDs as dfuBluetoothUUIDs, bluetoothUUIDs_d_getCharacteristicNameFromUUID as getCharacteristicNameFromUUID, bluetoothUUIDs_d_getCharacteristicProperties as getCharacteristicProperties, bluetoothUUIDs_d_getServiceNameFromUUID as getServiceNameFromUUID, bluetoothUUIDs_d_ignoredServiceNames as ignoredServiceNames, bluetoothUUIDs_d_optionalCharacteristicNames as optionalCharacteristicNames, bluetoothUUIDs_d_optionalServiceUUIDs as optionalServiceUUIDs, bluetoothUUIDs_d_serviceDataUUID as serviceDataUUID, bluetoothUUIDs_d_serviceUUIDs as serviceUUIDs };
  export type { bluetoothUUIDs_d_BluetoothCharacteristicName as BluetoothCharacteristicName, bluetoothUUIDs_d_BluetoothServiceName as BluetoothServiceName };
}

declare abstract class BluetoothConnectionManager extends BaseConnectionManager {
    get isAvailable(): boolean;
    isInRange: boolean;
    static type: "bluetooth";
    readonly type: "bluetooth";
    protected onCharacteristicValueChanged(characteristicName: BluetoothCharacteristicName, dataView: DataView<ArrayBuffer>): void;
    protected abstract hasCharacteristic(characteristicName: BluetoothCharacteristicName): boolean;
    get firmwareUpdateTypes(): ("smp" | "dfu" | "legacyDfu" | "fileTransfer")[];
    protected writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer): Promise<void>;
    sendSmpMessage(data: ArrayBuffer): Promise<void>;
    sendDfuMessage(messageType: DfuMessageType, data: ArrayBuffer): Promise<void>;
    sendTxData(data: ArrayBuffer): Promise<void>;
}

type WebBluetoothLike = {
    requestDevice(options: RequestDeviceOptions): Promise<BluetoothDevice>;
};
interface WebBluetoothDfuTransportOptions {
    type: DfuType;
    /** navigator.bluetooth (or the "webbluetooth" package's bluetooth in Node.js) */
    bluetooth: WebBluetoothLike;
    /**
     * the bootloader's BluetoothDevice, if already known.
     * Legacy DFU bootloaders keep the app's address, so this can be the app's device.
     * Secure DFU bootloaders use a different address, so it's chosen with requestDevice()
     */
    device?: BluetoothDevice;
    /** extra requestDevice filters */
    filters?: BluetoothLEScanFilter[];
    packetSize?: number;
}
declare class WebBluetoothDfuTransport implements DfuTransport {
    #private;
    readonly type: DfuType;
    packetSize: number;
    onControl?: (dataView: DataView) => void;
    onDisconnect?: () => void;
    constructor(options: WebBluetoothDfuTransportOptions);
    get device(): BluetoothDevice | undefined;
    get hasDevice(): boolean;
    get requestDeviceNeedsUserGesture(): boolean;
    get isConnected(): boolean;
    /** Shows the chooser. Needs a user gesture in the browser. The bootloader can show up in the chooser after it opens. */
    requestDevice(): Promise<void>;
    connect(attempts?: number): Promise<void>;
    disconnect(): Promise<void>;
    writeControl(data: Uint8Array): Promise<void>;
    writePacket(data: Uint8Array): Promise<void>;
}

declare class WebBluetoothConnectionManager extends BluetoothConnectionManager {
    #private;
    get bluetoothId(): string;
    protected hasCharacteristic(characteristicName: BluetoothCharacteristicName): boolean;
    createDfuTransport(type: DfuType): WebBluetoothDfuTransport;
    get device(): BluetoothDevice | undefined;
    set device(newDevice: BluetoothDevice | undefined);
    get server(): BluetoothRemoteGATTServer | undefined;
    get isConnected(): boolean;
    get deviceMap(): Map<BluetoothDevice, WebBluetoothConnectionManager>;
    connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
    disconnect(): Promise<boolean>;
    writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer): Promise<void>;
    /**
     * a device chosen before, not connected now. Whether it's in range is only known by trying (isInRange: the last
     * attempt's result), so it doesn't stop reconnecting: the device may come back in range
     */
    get canReconnect(): boolean;
    reconnect(): Promise<boolean>;
    remove(): void;
}

declare class WebSocketConnectionManager extends BaseConnectionManager {
    #private;
    get bluetoothId(): string;
    defaultMtu: number;
    constructor(ipAddress?: string, isSecure?: boolean, bluetoothId?: string);
    get isAvailable(): boolean;
    static type: "webSocket";
    readonly type: "webSocket";
    get webSocket(): WebSocket | undefined;
    set webSocket(newWebSocket: WebSocket | undefined);
    get ipAddress(): string;
    set ipAddress(newIpAddress: string);
    get isSecure(): boolean;
    set isSecure(newIsSecure: boolean);
    get url(): string;
    connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
    disconnect(): Promise<boolean>;
    get canReconnect(): boolean;
    reconnect(): Promise<boolean>;
    sendSmpMessage(data: ArrayBuffer): Promise<void>;
    sendTxData(data: ArrayBuffer): Promise<void>;
    remove(): void;
}

/** NODE_START
import UDPConnectionManager from "./udp/UDPConnectionManager.ts";
import NobleConnectionManager from "./bluetooth/NobleConnectionManager.ts";
NODE_END */

declare const ConnectionManagers: readonly [typeof BluetoothConnectionManager, typeof WebBluetoothConnectionManager, typeof WebSocketConnectionManager, typeof ClientConnectionManager, ];
type ConnectionManager = InstanceType<NonNullable<(typeof ConnectionManagers)[number]>>;

type SensorConfiguration = {
    [sensorType in SensorType]?: number;
};
declare const MaxSensorRate: number;
declare const SensorRateStep = 5;
interface SensorConfigurationEventMessages {
    getSensorConfiguration: {
        sensorConfiguration: SensorConfiguration;
    };
}

declare const VibrationWaveformEffects: readonly ["none", "strongClick100", "strongClick60", "strongClick30", "sharpClick100", "sharpClick60", "sharpClick30", "softBump100", "softBump60", "softBump30", "doubleClick100", "doubleClick60", "tripleClick100", "softFuzz60", "strongBuzz100", "alert750ms", "alert1000ms", "strongClick1_100", "strongClick2_80", "strongClick3_60", "strongClick4_30", "mediumClick100", "mediumClick80", "mediumClick60", "sharpTick100", "sharpTick80", "sharpTick60", "shortDoubleClickStrong100", "shortDoubleClickStrong80", "shortDoubleClickStrong60", "shortDoubleClickStrong30", "shortDoubleClickMedium100", "shortDoubleClickMedium80", "shortDoubleClickMedium60", "shortDoubleSharpTick100", "shortDoubleSharpTick80", "shortDoubleSharpTick60", "longDoubleSharpClickStrong100", "longDoubleSharpClickStrong80", "longDoubleSharpClickStrong60", "longDoubleSharpClickStrong30", "longDoubleSharpClickMedium100", "longDoubleSharpClickMedium80", "longDoubleSharpClickMedium60", "longDoubleSharpTick100", "longDoubleSharpTick80", "longDoubleSharpTick60", "buzz100", "buzz80", "buzz60", "buzz40", "buzz20", "pulsingStrong100", "pulsingStrong60", "pulsingMedium100", "pulsingMedium60", "pulsingSharp100", "pulsingSharp60", "transitionClick100", "transitionClick80", "transitionClick60", "transitionClick40", "transitionClick20", "transitionClick10", "transitionHum100", "transitionHum80", "transitionHum60", "transitionHum40", "transitionHum20", "transitionHum10", "transitionRampDownLongSmooth2_100", "transitionRampDownLongSmooth1_100", "transitionRampDownMediumSmooth1_100", "transitionRampDownMediumSmooth2_100", "transitionRampDownShortSmooth1_100", "transitionRampDownShortSmooth2_100", "transitionRampDownLongSharp1_100", "transitionRampDownLongSharp2_100", "transitionRampDownMediumSharp1_100", "transitionRampDownMediumSharp2_100", "transitionRampDownShortSharp1_100", "transitionRampDownShortSharp2_100", "transitionRampUpLongSmooth1_100", "transitionRampUpLongSmooth2_100", "transitionRampUpMediumSmooth1_100", "transitionRampUpMediumSmooth2_100", "transitionRampUpShortSmooth1_100", "transitionRampUpShortSmooth2_100", "transitionRampUpLongSharp1_100", "transitionRampUpLongSharp2_100", "transitionRampUpMediumSharp1_100", "transitionRampUpMediumSharp2_100", "transitionRampUpShortSharp1_100", "transitionRampUpShortSharp2_100", "transitionRampDownLongSmooth1_50", "transitionRampDownLongSmooth2_50", "transitionRampDownMediumSmooth1_50", "transitionRampDownMediumSmooth2_50", "transitionRampDownShortSmooth1_50", "transitionRampDownShortSmooth2_50", "transitionRampDownLongSharp1_50", "transitionRampDownLongSharp2_50", "transitionRampDownMediumSharp1_50", "transitionRampDownMediumSharp2_50", "transitionRampDownShortSharp1_50", "transitionRampDownShortSharp2_50", "transitionRampUpLongSmooth1_50", "transitionRampUpLongSmooth2_50", "transitionRampUpMediumSmooth1_50", "transitionRampUpMediumSmooth2_50", "transitionRampUpShortSmooth1_50", "transitionRampUpShortSmooth2_50", "transitionRampUpLongSharp1_50", "transitionRampUpLongSharp2_50", "transitionRampUpMediumSharp1_50", "transitionRampUpMediumSharp2_50", "transitionRampUpShortSharp1_50", "transitionRampUpShortSharp2_50", "longBuzz100", "smoothHum50", "smoothHum40", "smoothHum30", "smoothHum20", "smoothHum10"];
type VibrationWaveformEffect = (typeof VibrationWaveformEffects)[number];

declare const VibrationLocations: readonly ["front", "rear", "left", "right"];
type VibrationLocation = (typeof VibrationLocations)[number];
declare const VibrationTypes: readonly ["waveformEffect", "waveform"];
type VibrationType = (typeof VibrationTypes)[number];
interface VibrationWaveformEffectSegment {
    effect?: VibrationWaveformEffect;
    delay?: number;
    loopCount?: number;
}
interface VibrationWaveformSegment {
    /** in ms */
    duration: number;
    /** [0, 1] */
    amplitude: number;
}
declare const MaxNumberOfVibrationWaveformEffectSegments = 8;
declare const MaxVibrationWaveformSegmentDuration = 2550;
declare const MaxVibrationWaveformEffectSegmentDelay = 1270;
declare const MaxVibrationWaveformEffectSegmentLoopCount = 3;
declare const MaxNumberOfVibrationWaveformSegments = 20;
declare const MaxVibrationWaveformEffectSequenceLoopCount = 6;
interface BaseVibrationConfiguration {
    type: VibrationType;
    locations?: VibrationLocation[];
}
interface VibrationWaveformEffectConfiguration extends BaseVibrationConfiguration {
    type: "waveformEffect";
    segments: VibrationWaveformEffectSegment[];
    loopCount?: number;
}
interface VibrationWaveformConfiguration extends BaseVibrationConfiguration {
    type: "waveform";
    segments: VibrationWaveformSegment[];
}
type VibrationConfiguration = VibrationWaveformEffectConfiguration | VibrationWaveformConfiguration;

declare const FirmwareStatuses: readonly ["idle", "uploading", "uploaded", "pending", "testing", "erasing", "enteringBootloader", "waitingForBootloader", "connectingToBootloader"];
type FirmwareStatus = (typeof FirmwareStatuses)[number];
interface FirmwareImage {
    slot: number;
    active: boolean;
    confirmed: boolean;
    pending: boolean;
    permanent: boolean;
    bootable: boolean;
    version: string;
    hash?: Uint8Array;
    empty?: boolean;
}
interface FirmwareEventMessages {
    smp: {
        dataView: DataView<ArrayBuffer>;
    };
    dfuButtonless: {
        dataView: DataView<ArrayBuffer>;
    };
    legacyDfuControl: {
        dataView: DataView<ArrayBuffer>;
    };
    legacyDfuVersion: {
        legacyDfuVersion: number;
    };
    firmwareImages: {
        firmwareImages: FirmwareImage[];
    };
    firmwareUploadProgress: {
        progress: number;
    };
    firmwareStatus: {
        firmwareStatus: FirmwareStatus;
    };
}
interface FirmwareUploadOptions {
    /** defaults to the package's type (.zip) or "smp" (.bin) */
    type?: FirmwareUpdateType;
    signal?: AbortSignal;
    /**
     * dfu/legacyDfu flow control: the bootloader confirms every this many packets
     * (default 12 for dfu like nRF Connect, 10 for legacyDfu). Lowered automatically if packets get dropped
     */
    packetReceiptNotificationInterval?: number;
    /** dfu only: milliseconds to wait after creating each data object before sending it (default 300, like nRF Connect) */
    dataObjectPreparationDelay?: number;
}

declare const LedTypes: readonly ["digitalSingle", "analogSingle", "digitalRGB", "analogRGB"];
type LedType = (typeof LedTypes)[number];
declare const LedValueTypes: readonly ["color", "brightness"];
type LedValueType = (typeof LedValueTypes)[number];
type LedValue = DisplayColorRGB | number;
type Led = {
    index: number;
    type: LedType;
    color: DisplayColorRGB;
    maxColor: DisplayColorRGB;
    isSingle: boolean;
    isRGB: boolean;
    isAnalog: boolean;
    isDigital: boolean;
};
interface LedEventMessages {
    getLedInformation: {
        leds: Led[];
    };
    setLed: {
        ledIndex: number;
        led: Led;
    };
}
interface LedColorConfiguration {
    index: number;
    color: DisplayColorRGBOrString;
}
interface LedBrightnessConfiguration {
    index: number;
    brightness: number;
}
type LedConfiguration = LedColorConfiguration | LedBrightnessConfiguration;

declare const DeviceEventTypes: readonly ["connectionMessage", "notConnected", "connecting", "connected", "disconnecting", "connectionStatus", "isConnected", "rx", "tx", "batteryLevel", "isCharging", "getBatteryCurrent", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "manufacturerName", "modelNumber", "hardwareRevision", "firmwareRevision", "softwareRevision", "pnpId", "serialNumber", "deviceInformation", "getSensorConfiguration", "setSensorConfiguration", "getPressurePositions", "getSensorScalars", "sensorData", "pressure", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation", "activity", "stepCounter", "stepDetector", "deviceOrientation", "tapDetector", "barometer", "camera", "microphone", "buttons", "touches", "light", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "temperature", "switches", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgIsWearing", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion", "gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer", "pressureAutoRangeEnabled", "pressureAutoRangeDisabled", "pressureAutoRange", "pressureMotionAutoRangeEnabled", "pressureMotionAutoRangeDisabled", "pressureMotionAutoRange", "isRecordingPressureCalibrationData", "pressureCalibrationDataRecordStart", "pressureCalibrationDataRecordStop", "pressureCalibrationDataRecordingProgress", "isTrainingPressureCalibration", "pressureCalibrationTrainStart", "pressureCalibrationTrainEnd", "pressureCalibrationTrainProgress", "calibratedPressureModel", "numberOfButtons", "button", "buttonDown", "buttonUp", "numberOfTouches", "touch", "touchDown", "touchUp", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "trackpadsInformation", "trackpadInformation", "trackpadBitmap", "trackpadTouch", "trackpadTouchMovement", "trackpadTouchPosition", "trackpadGesture", "trackpadTouchStrength", "trackpadTouchArea", "trackpadHeatmap", "trackpadTouchDown", "trackpadTouchUp", "trackpadTap", "trackpadSwipe", "trackpadSwipeLeft", "trackpadSwipeRight", "trackpadSwipeUp", "trackpadSwipeDown", "numberOfSwitches", "switch", "switchDown", "switchUp", "ppgWearing", "ppgNotWearing", "getVibrationLocations", "triggerVibration", "getFileTypes", "maxFileLength", "getFileType", "setFileType", "getFileLength", "setFileLength", "getFileChecksum", "setFileChecksum", "setFileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "fileTransferProgress", "fileTransferComplete", "fileReceived", "fileSent", "getTfliteName", "setTfliteName", "getTfliteTask", "setTfliteTask", "getTfliteSampleRate", "setTfliteSampleRate", "getTfliteSensorTypes", "setTfliteSensorTypes", "tfliteIsReady", "getTfliteCaptureDelay", "setTfliteCaptureDelay", "getTfliteThreshold", "setTfliteThreshold", "getTfliteInferencingEnabled", "setTfliteInferencingEnabled", "tfliteInference", "isWifiAvailable", "getWifiSSID", "setWifiSSID", "getWifiPassword", "setWifiPassword", "getWifiConnectionEnabled", "setWifiConnectionEnabled", "isWifiConnected", "ipAddress", "isWifiSecure", "cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "cameraImageProgress", "cameraImage", "cameraImageIncomplete", "isRecordingCamera", "startRecordingCamera", "stopRecordingCamera", "cameraRecording", "autoPicture", "microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "isRecordingMicrophone", "startRecordingMicrophone", "stopRecordingMicrophone", "microphoneRecording", "isDisplayAvailable", "displayStatus", "displayInformation", "displayCommand", "getDisplayBrightness", "setDisplayBrightness", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "displayContextState", "displayColor", "displayColorOpacity", "displayOpacity", "displaySpriteSheetUploadStart", "displaySpriteSheetUploadProgress", "displaySpriteSheetUploadComplete", "displayDraw", "getSensorCounts", "getLedInformation", "setLeds", "clearLeds", "setLed", "smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion", "firmwareImages", "firmwareUploadProgress", "firmwareStatus", "firmwareUploadComplete"];
type DeviceEventType = (typeof DeviceEventTypes)[number];
interface DeviceEventMessages extends ConnectionStatusEventMessages, DeviceInformationEventMessages, InformationEventMessages, SensorDataEventMessages, SensorConfigurationEventMessages, TfliteEventMessages, FileTransferEventMessages, WifiEventMessages, CameraEventMessages, MicrophoneEventMessages, DisplayEventMessages, SensorMetaDataEventMessages, LedEventMessages, FirmwareEventMessages {
    batteryLevel: {
        batteryLevel: number;
    };
    connectionMessage: {
        messageType: ConnectionMessageType;
        dataView: DataView<ArrayBuffer>;
    };
}
type SendMessagesCallback<MessageType extends string> = (messages?: {
    type: MessageType;
    data?: ArrayBuffer;
}[], sendImmediately?: boolean) => Promise<void>;
type DeviceEventDispatcherTypes = EventDispatcherTypes<Device, DeviceEventType, DeviceEventMessages>;
type DeviceEvent = DeviceEventDispatcherTypes["Event"];
type DeviceEventMap = DeviceEventDispatcherTypes["EventMap"];
type DeviceEventListenerMap = DeviceEventDispatcherTypes["EventListenerMap"];
type BoundDeviceEventListeners = DeviceEventDispatcherTypes["BoundEventListeners"];
declare class Device {
    #private;
    private static OnDevice;
    private static OnDeviceConnectionStatusUpdated;
    get bluetoothId(): string | undefined;
    get isAvailable(): boolean | undefined;
    constructor();
    get addEventListener(): <T extends "*" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureMotionAutoRangeEnabled" | "pressureMotionAutoRangeDisabled" | "pressureMotionAutoRange" | "isRecordingPressureCalibrationData" | "pressureCalibrationDataRecordStart" | "pressureCalibrationDataRecordStop" | "pressureCalibrationDataRecordingProgress" | "isTrainingPressureCalibration" | "pressureCalibrationTrainStart" | "pressureCalibrationTrainEnd" | "pressureCalibrationTrainProgress" | "calibratedPressureModel" | "pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "ppgWearing" | "ppgNotWearing" | "barometer" | "buttons" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "touches" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "switches" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "camera" | "cameraStatus" | "cameraCommand" | "getCameraConfiguration" | "setCameraConfiguration" | "cameraData" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture" | "microphone" | "microphoneStatus" | "microphoneCommand" | "getMicrophoneConfiguration" | "setMicrophoneConfiguration" | "microphoneData" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "trackpadsInformation" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "getPressurePositions" | "getSensorScalars" | "sensorData" | "getSensorCounts" | "getSensorConfiguration" | "setSensorConfiguration" | "getTfliteName" | "setTfliteName" | "getTfliteTask" | "setTfliteTask" | "getTfliteSampleRate" | "setTfliteSampleRate" | "getTfliteSensorTypes" | "setTfliteSensorTypes" | "tfliteIsReady" | "getTfliteCaptureDelay" | "setTfliteCaptureDelay" | "getTfliteThreshold" | "setTfliteThreshold" | "getTfliteInferencingEnabled" | "setTfliteInferencingEnabled" | "tfliteInference" | "isConnected" | "connectionMessage" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "rx" | "tx" | "batteryLevel" | "isCharging" | "getBatteryCurrent" | "getMtu" | "getId" | "getName" | "setName" | "getType" | "setType" | "getCurrentTime" | "setCurrentTime" | "manufacturerName" | "modelNumber" | "hardwareRevision" | "firmwareRevision" | "softwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "getVibrationLocations" | "triggerVibration" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "isWifiAvailable" | "getWifiSSID" | "setWifiSSID" | "getWifiPassword" | "setWifiPassword" | "getWifiConnectionEnabled" | "setWifiConnectionEnabled" | "isWifiConnected" | "ipAddress" | "isWifiSecure" | "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "getLedInformation" | "setLeds" | "clearLeds" | "setLed" | "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete">(type: T, listener: (event: ListenerEvent<Device, "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureMotionAutoRangeEnabled" | "pressureMotionAutoRangeDisabled" | "pressureMotionAutoRange" | "isRecordingPressureCalibrationData" | "pressureCalibrationDataRecordStart" | "pressureCalibrationDataRecordStop" | "pressureCalibrationDataRecordingProgress" | "isTrainingPressureCalibration" | "pressureCalibrationTrainStart" | "pressureCalibrationTrainEnd" | "pressureCalibrationTrainProgress" | "calibratedPressureModel" | "pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "ppgWearing" | "ppgNotWearing" | "barometer" | "buttons" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "touches" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "switches" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "camera" | "cameraStatus" | "cameraCommand" | "getCameraConfiguration" | "setCameraConfiguration" | "cameraData" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture" | "microphone" | "microphoneStatus" | "microphoneCommand" | "getMicrophoneConfiguration" | "setMicrophoneConfiguration" | "microphoneData" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "trackpadsInformation" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "getPressurePositions" | "getSensorScalars" | "sensorData" | "getSensorCounts" | "getSensorConfiguration" | "setSensorConfiguration" | "getTfliteName" | "setTfliteName" | "getTfliteTask" | "setTfliteTask" | "getTfliteSampleRate" | "setTfliteSampleRate" | "getTfliteSensorTypes" | "setTfliteSensorTypes" | "tfliteIsReady" | "getTfliteCaptureDelay" | "setTfliteCaptureDelay" | "getTfliteThreshold" | "setTfliteThreshold" | "getTfliteInferencingEnabled" | "setTfliteInferencingEnabled" | "tfliteInference" | "isConnected" | "connectionMessage" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "rx" | "tx" | "batteryLevel" | "isCharging" | "getBatteryCurrent" | "getMtu" | "getId" | "getName" | "setName" | "getType" | "setType" | "getCurrentTime" | "setCurrentTime" | "manufacturerName" | "modelNumber" | "hardwareRevision" | "firmwareRevision" | "softwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "getVibrationLocations" | "triggerVibration" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "isWifiAvailable" | "getWifiSSID" | "setWifiSSID" | "getWifiPassword" | "setWifiPassword" | "getWifiConnectionEnabled" | "setWifiConnectionEnabled" | "isWifiConnected" | "ipAddress" | "isWifiSecure" | "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "getLedInformation" | "setLeds" | "clearLeds" | "setLed" | "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete", DeviceEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureMotionAutoRangeEnabled" | "pressureMotionAutoRangeDisabled" | "pressureMotionAutoRange" | "isRecordingPressureCalibrationData" | "pressureCalibrationDataRecordStart" | "pressureCalibrationDataRecordStop" | "pressureCalibrationDataRecordingProgress" | "isTrainingPressureCalibration" | "pressureCalibrationTrainStart" | "pressureCalibrationTrainEnd" | "pressureCalibrationTrainProgress" | "calibratedPressureModel" | "pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "ppgWearing" | "ppgNotWearing" | "barometer" | "buttons" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "touches" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "switches" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "camera" | "cameraStatus" | "cameraCommand" | "getCameraConfiguration" | "setCameraConfiguration" | "cameraData" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture" | "microphone" | "microphoneStatus" | "microphoneCommand" | "getMicrophoneConfiguration" | "setMicrophoneConfiguration" | "microphoneData" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "trackpadsInformation" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "getPressurePositions" | "getSensorScalars" | "sensorData" | "getSensorCounts" | "getSensorConfiguration" | "setSensorConfiguration" | "getTfliteName" | "setTfliteName" | "getTfliteTask" | "setTfliteTask" | "getTfliteSampleRate" | "setTfliteSampleRate" | "getTfliteSensorTypes" | "setTfliteSensorTypes" | "tfliteIsReady" | "getTfliteCaptureDelay" | "setTfliteCaptureDelay" | "getTfliteThreshold" | "setTfliteThreshold" | "getTfliteInferencingEnabled" | "setTfliteInferencingEnabled" | "tfliteInference" | "isConnected" | "connectionMessage" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "rx" | "tx" | "batteryLevel" | "isCharging" | "getBatteryCurrent" | "getMtu" | "getId" | "getName" | "setName" | "getType" | "setType" | "getCurrentTime" | "setCurrentTime" | "manufacturerName" | "modelNumber" | "hardwareRevision" | "firmwareRevision" | "softwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "getVibrationLocations" | "triggerVibration" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "isWifiAvailable" | "getWifiSSID" | "setWifiSSID" | "getWifiPassword" | "setWifiPassword" | "getWifiConnectionEnabled" | "setWifiConnectionEnabled" | "isWifiConnected" | "ipAddress" | "isWifiSecure" | "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "getLedInformation" | "setLeds" | "clearLeds" | "setLed" | "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete">(type: T, listener: (event: ListenerEvent<Device, "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureMotionAutoRangeEnabled" | "pressureMotionAutoRangeDisabled" | "pressureMotionAutoRange" | "isRecordingPressureCalibrationData" | "pressureCalibrationDataRecordStart" | "pressureCalibrationDataRecordStop" | "pressureCalibrationDataRecordingProgress" | "isTrainingPressureCalibration" | "pressureCalibrationTrainStart" | "pressureCalibrationTrainEnd" | "pressureCalibrationTrainProgress" | "calibratedPressureModel" | "pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "ppgWearing" | "ppgNotWearing" | "barometer" | "buttons" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "touches" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "switches" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "camera" | "cameraStatus" | "cameraCommand" | "getCameraConfiguration" | "setCameraConfiguration" | "cameraData" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture" | "microphone" | "microphoneStatus" | "microphoneCommand" | "getMicrophoneConfiguration" | "setMicrophoneConfiguration" | "microphoneData" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "trackpadsInformation" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "getPressurePositions" | "getSensorScalars" | "sensorData" | "getSensorCounts" | "getSensorConfiguration" | "setSensorConfiguration" | "getTfliteName" | "setTfliteName" | "getTfliteTask" | "setTfliteTask" | "getTfliteSampleRate" | "setTfliteSampleRate" | "getTfliteSensorTypes" | "setTfliteSensorTypes" | "tfliteIsReady" | "getTfliteCaptureDelay" | "setTfliteCaptureDelay" | "getTfliteThreshold" | "setTfliteThreshold" | "getTfliteInferencingEnabled" | "setTfliteInferencingEnabled" | "tfliteInference" | "isConnected" | "connectionMessage" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "rx" | "tx" | "batteryLevel" | "isCharging" | "getBatteryCurrent" | "getMtu" | "getId" | "getName" | "setName" | "getType" | "setType" | "getCurrentTime" | "setCurrentTime" | "manufacturerName" | "modelNumber" | "hardwareRevision" | "firmwareRevision" | "softwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "getVibrationLocations" | "triggerVibration" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "isWifiAvailable" | "getWifiSSID" | "setWifiSSID" | "getWifiPassword" | "setWifiPassword" | "getWifiConnectionEnabled" | "setWifiConnectionEnabled" | "isWifiConnected" | "ipAddress" | "isWifiSecure" | "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "getLedInformation" | "setLeds" | "clearLeds" | "setLed" | "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete", DeviceEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureMotionAutoRangeEnabled" | "pressureMotionAutoRangeDisabled" | "pressureMotionAutoRange" | "isRecordingPressureCalibrationData" | "pressureCalibrationDataRecordStart" | "pressureCalibrationDataRecordStop" | "pressureCalibrationDataRecordingProgress" | "isTrainingPressureCalibration" | "pressureCalibrationTrainStart" | "pressureCalibrationTrainEnd" | "pressureCalibrationTrainProgress" | "calibratedPressureModel" | "pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "ppgWearing" | "ppgNotWearing" | "barometer" | "buttons" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "touches" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "switches" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "camera" | "cameraStatus" | "cameraCommand" | "getCameraConfiguration" | "setCameraConfiguration" | "cameraData" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture" | "microphone" | "microphoneStatus" | "microphoneCommand" | "getMicrophoneConfiguration" | "setMicrophoneConfiguration" | "microphoneData" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "trackpadsInformation" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "getPressurePositions" | "getSensorScalars" | "sensorData" | "getSensorCounts" | "getSensorConfiguration" | "setSensorConfiguration" | "getTfliteName" | "setTfliteName" | "getTfliteTask" | "setTfliteTask" | "getTfliteSampleRate" | "setTfliteSampleRate" | "getTfliteSensorTypes" | "setTfliteSensorTypes" | "tfliteIsReady" | "getTfliteCaptureDelay" | "setTfliteCaptureDelay" | "getTfliteThreshold" | "setTfliteThreshold" | "getTfliteInferencingEnabled" | "setTfliteInferencingEnabled" | "tfliteInference" | "isConnected" | "connectionMessage" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "rx" | "tx" | "batteryLevel" | "isCharging" | "getBatteryCurrent" | "getMtu" | "getId" | "getName" | "setName" | "getType" | "setType" | "getCurrentTime" | "setCurrentTime" | "manufacturerName" | "modelNumber" | "hardwareRevision" | "firmwareRevision" | "softwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "getVibrationLocations" | "triggerVibration" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "isWifiAvailable" | "getWifiSSID" | "setWifiSSID" | "getWifiPassword" | "setWifiPassword" | "getWifiConnectionEnabled" | "setWifiConnectionEnabled" | "isWifiConnected" | "ipAddress" | "isWifiSecure" | "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "getLedInformation" | "setLeds" | "clearLeds" | "setLed" | "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<Device, "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureMotionAutoRangeEnabled" | "pressureMotionAutoRangeDisabled" | "pressureMotionAutoRange" | "isRecordingPressureCalibrationData" | "pressureCalibrationDataRecordStart" | "pressureCalibrationDataRecordStop" | "pressureCalibrationDataRecordingProgress" | "isTrainingPressureCalibration" | "pressureCalibrationTrainStart" | "pressureCalibrationTrainEnd" | "pressureCalibrationTrainProgress" | "calibratedPressureModel" | "pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "ppgWearing" | "ppgNotWearing" | "barometer" | "buttons" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "touches" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "switches" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "camera" | "cameraStatus" | "cameraCommand" | "getCameraConfiguration" | "setCameraConfiguration" | "cameraData" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture" | "microphone" | "microphoneStatus" | "microphoneCommand" | "getMicrophoneConfiguration" | "setMicrophoneConfiguration" | "microphoneData" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "trackpadsInformation" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "getPressurePositions" | "getSensorScalars" | "sensorData" | "getSensorCounts" | "getSensorConfiguration" | "setSensorConfiguration" | "getTfliteName" | "setTfliteName" | "getTfliteTask" | "setTfliteTask" | "getTfliteSampleRate" | "setTfliteSampleRate" | "getTfliteSensorTypes" | "setTfliteSensorTypes" | "tfliteIsReady" | "getTfliteCaptureDelay" | "setTfliteCaptureDelay" | "getTfliteThreshold" | "setTfliteThreshold" | "getTfliteInferencingEnabled" | "setTfliteInferencingEnabled" | "tfliteInference" | "isConnected" | "connectionMessage" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "rx" | "tx" | "batteryLevel" | "isCharging" | "getBatteryCurrent" | "getMtu" | "getId" | "getName" | "setName" | "getType" | "setType" | "getCurrentTime" | "setCurrentTime" | "manufacturerName" | "modelNumber" | "hardwareRevision" | "firmwareRevision" | "softwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "getVibrationLocations" | "triggerVibration" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "isWifiAvailable" | "getWifiSSID" | "setWifiSSID" | "getWifiPassword" | "setWifiPassword" | "getWifiConnectionEnabled" | "setWifiConnectionEnabled" | "isWifiConnected" | "ipAddress" | "isWifiSecure" | "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "getLedInformation" | "setLeds" | "clearLeds" | "setLed" | "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete", DeviceEventMessages, T>>;
    get removeEventListeners(): <T extends "*" | "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureMotionAutoRangeEnabled" | "pressureMotionAutoRangeDisabled" | "pressureMotionAutoRange" | "isRecordingPressureCalibrationData" | "pressureCalibrationDataRecordStart" | "pressureCalibrationDataRecordStop" | "pressureCalibrationDataRecordingProgress" | "isTrainingPressureCalibration" | "pressureCalibrationTrainStart" | "pressureCalibrationTrainEnd" | "pressureCalibrationTrainProgress" | "calibratedPressureModel" | "pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "ppgWearing" | "ppgNotWearing" | "barometer" | "buttons" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "touches" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "switches" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "camera" | "cameraStatus" | "cameraCommand" | "getCameraConfiguration" | "setCameraConfiguration" | "cameraData" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture" | "microphone" | "microphoneStatus" | "microphoneCommand" | "getMicrophoneConfiguration" | "setMicrophoneConfiguration" | "microphoneData" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "trackpadsInformation" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "getPressurePositions" | "getSensorScalars" | "sensorData" | "getSensorCounts" | "getSensorConfiguration" | "setSensorConfiguration" | "getTfliteName" | "setTfliteName" | "getTfliteTask" | "setTfliteTask" | "getTfliteSampleRate" | "setTfliteSampleRate" | "getTfliteSensorTypes" | "setTfliteSensorTypes" | "tfliteIsReady" | "getTfliteCaptureDelay" | "setTfliteCaptureDelay" | "getTfliteThreshold" | "setTfliteThreshold" | "getTfliteInferencingEnabled" | "setTfliteInferencingEnabled" | "tfliteInference" | "isConnected" | "connectionMessage" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "rx" | "tx" | "batteryLevel" | "isCharging" | "getBatteryCurrent" | "getMtu" | "getId" | "getName" | "setName" | "getType" | "setType" | "getCurrentTime" | "setCurrentTime" | "manufacturerName" | "modelNumber" | "hardwareRevision" | "firmwareRevision" | "softwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "getVibrationLocations" | "triggerVibration" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "isWifiAvailable" | "getWifiSSID" | "setWifiSSID" | "getWifiPassword" | "setWifiPassword" | "getWifiConnectionEnabled" | "setWifiConnectionEnabled" | "isWifiConnected" | "ipAddress" | "isWifiSecure" | "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "getLedInformation" | "setLeds" | "clearLeds" | "setLed" | "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete">(type: T) => void;
    removeAllEventListeners(): void;
    get connectionManager(): ConnectionManager | undefined;
    set connectionManager(newConnectionManager: ConnectionManager | undefined);
    private sendTxMessages;
    connect(options?: ConnectOptions): Promise<boolean | undefined>;
    get isConnected(): boolean;
    /** the default connectionTimeout (ms) for new devices */
    static get DefaultConnectionTimeout(): number;
    static set DefaultConnectionTimeout(newDefaultConnectionTimeout: number);
    /**
     * How long (ms) setting up a connection may take once the device is reached (not counting the time in the
     * browser's device chooser): the device's information has to arrive. If it doesn't (eg firmware that doesn't answer
     * one of the messages), the connection is closed with a warning naming what didn't arrive, and connect() resolves
     * false - instead of staying "connecting" forever. 0: no limit
     */
    connectionTimeout: number;
    get canReconnect(): boolean | undefined;
    reconnect(): Promise<boolean | undefined>;
    static CanConnect(): Promise<boolean>;
    static Connect(options?: ConnectOptions): Promise<Device | undefined>;
    static get ReconnectOnDisconnection(): boolean;
    static set ReconnectOnDisconnection(newReconnectOnDisconnection: boolean);
    get reconnectOnDisconnection(): boolean;
    set reconnectOnDisconnection(newReconnectOnDisconnection: boolean);
    get connectionType(): "none" | "bluetooth" | "client" | "webSocket" | "udp";
    disconnect(): Promise<void>;
    toggleConnection(options: ConnectOptions): Promise<void>;
    toggleConnection(reconnect?: boolean): Promise<void>;
    get connectionStatus(): ConnectionStatus;
    get isConnectionBusy(): boolean;
    get connectionAbortSignal(): AbortSignal;
    get connectionAbortSignalObject(): EventDispatcherOptions;
    _onRemoteConnectionMessageSent(messageType: ConnectionMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
    latestConnectionMessages: Map<ConnectionMessageType, DataView>;
    get deviceInformation(): DeviceInformation;
    get batteryLevel(): number;
    private _informationManager;
    get id(): string;
    /** true only while it's charging (false if the device can't tell: see chargingStatus) */
    get isCharging(): boolean;
    /**
     * "charging", "notCharging", "notSupported" (the device can't tell, eg no charger chip it can ask) or "unknown" (it
     * doesn't know yet). Updated with the "isCharging" event
     */
    get chargingStatus(): "unknown" | "notCharging" | "charging" | "notSupported";
    get batteryCurrent(): number;
    get getBatteryCurrent(): () => Promise<void>;
    get name(): string;
    get setName(): (newName: string) => Promise<void>;
    get type(): "generic" | "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "leftRing" | "rightRing";
    get setType(): (newType: DeviceType) => Promise<void>;
    get isInsole(): boolean;
    get isGlove(): boolean;
    get isRing(): boolean;
    get isGlasses(): boolean;
    get isGeneric(): boolean;
    get side(): "right" | "left";
    get mtu(): number;
    get sensorTypes(): SensorType[];
    get continuousSensorTypes(): ("pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "barometer" | "light" | "temperature")[];
    get sensorScalars(): Map<"pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "barometer" | "buttons" | "touches" | "switches" | "camera" | "microphone" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps", number>;
    get sensorCounts(): Map<"pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "barometer" | "buttons" | "touches" | "switches" | "camera" | "microphone" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps", number>;
    get sensorConfiguration(): SensorConfiguration;
    get setSensorConfiguration(): (newSensorConfiguration: SensorConfiguration, clearRest?: boolean, sendImmediately?: boolean) => Promise<void>;
    get toggleSensor(): (sensorType: SensorType, sensorRate: number, clearRest?: boolean, sendImmediately?: boolean) => Promise<void>;
    get availableSensorTypes(): ("pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "barometer" | "buttons" | "touches" | "switches" | "camera" | "microphone" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps")[];
    get hasSensorType(): (sensorType: SensorType) => boolean;
    get hasSensorTypes(): (sensorTypes: SensorType[]) => boolean;
    get getLatestMessage(): <K extends "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureMotionAutoRangeEnabled" | "pressureMotionAutoRangeDisabled" | "pressureMotionAutoRange" | "isRecordingPressureCalibrationData" | "pressureCalibrationDataRecordStart" | "pressureCalibrationDataRecordStop" | "pressureCalibrationDataRecordingProgress" | "isTrainingPressureCalibration" | "pressureCalibrationTrainStart" | "pressureCalibrationTrainEnd" | "pressureCalibrationTrainProgress" | "calibratedPressureModel" | "pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "ppgWearing" | "ppgNotWearing" | "barometer" | "buttons" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "touches" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "switches" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "camera" | "cameraStatus" | "cameraCommand" | "getCameraConfiguration" | "setCameraConfiguration" | "cameraData" | "cameraImageProgress" | "cameraImage" | "cameraImageIncomplete" | "isRecordingCamera" | "startRecordingCamera" | "stopRecordingCamera" | "cameraRecording" | "autoPicture" | "microphone" | "microphoneStatus" | "microphoneCommand" | "getMicrophoneConfiguration" | "setMicrophoneConfiguration" | "microphoneData" | "isRecordingMicrophone" | "startRecordingMicrophone" | "stopRecordingMicrophone" | "microphoneRecording" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "trackpadsInformation" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "getPressurePositions" | "getSensorScalars" | "sensorData" | "getSensorCounts" | "getSensorConfiguration" | "setSensorConfiguration" | "getTfliteName" | "setTfliteName" | "getTfliteTask" | "setTfliteTask" | "getTfliteSampleRate" | "setTfliteSampleRate" | "getTfliteSensorTypes" | "setTfliteSensorTypes" | "tfliteIsReady" | "getTfliteCaptureDelay" | "setTfliteCaptureDelay" | "getTfliteThreshold" | "setTfliteThreshold" | "getTfliteInferencingEnabled" | "setTfliteInferencingEnabled" | "tfliteInference" | "isConnected" | "connectionMessage" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "rx" | "tx" | "batteryLevel" | "isCharging" | "getBatteryCurrent" | "getMtu" | "getId" | "getName" | "setName" | "getType" | "setType" | "getCurrentTime" | "setCurrentTime" | "manufacturerName" | "modelNumber" | "hardwareRevision" | "firmwareRevision" | "softwareRevision" | "pnpId" | "serialNumber" | "deviceInformation" | "getVibrationLocations" | "triggerVibration" | "getFileTypes" | "maxFileLength" | "getFileType" | "setFileType" | "getFileLength" | "setFileLength" | "getFileChecksum" | "setFileChecksum" | "setFileTransferCommand" | "fileTransferStatus" | "getFileBlock" | "setFileBlock" | "fileBytesTransferred" | "fileTransferProgress" | "fileTransferComplete" | "fileReceived" | "fileSent" | "isWifiAvailable" | "getWifiSSID" | "setWifiSSID" | "getWifiPassword" | "setWifiPassword" | "getWifiConnectionEnabled" | "setWifiConnectionEnabled" | "isWifiConnected" | "ipAddress" | "isWifiSecure" | "isDisplayAvailable" | "displayStatus" | "displayInformation" | "displayCommand" | "getDisplayBrightness" | "setDisplayBrightness" | "displayContextCommands" | "displayReady" | "getDisplaySpriteSheetName" | "setDisplaySpriteSheetName" | "displaySpriteSheetIndex" | "displayContextState" | "displayColor" | "displayColorOpacity" | "displayOpacity" | "displaySpriteSheetUploadStart" | "displaySpriteSheetUploadProgress" | "displaySpriteSheetUploadComplete" | "displayDraw" | "getLedInformation" | "setLeds" | "clearLeds" | "setLed" | "smp" | "dfuButtonless" | "legacyDfuControl" | "legacyDfuVersion" | "firmwareImages" | "firmwareUploadProgress" | "firmwareStatus" | "firmwareUploadComplete">(type: K) => DeviceEventMessages[K] | undefined;
    clearSensorConfiguration(): Promise<void>;
    static get ClearSensorConfigurationOnLeave(): boolean;
    static set ClearSensorConfigurationOnLeave(newClearSensorConfigurationOnLeave: boolean);
    get clearSensorConfigurationOnLeave(): boolean;
    set clearSensorConfigurationOnLeave(newClearSensorConfigurationOnLeave: boolean);
    get numberOfPressureSensors(): number;
    get pressureSensorPositions(): Vector2[];
    get autoPressureRange(): boolean;
    get setPressureAutoRange(): (newAutoRange: boolean) => void;
    get togglePressureAutoRange(): () => void;
    get autoPressureMotionRange(): boolean;
    get setPressureMotionAutoRange(): (newMotionAutoRange: boolean) => void;
    get togglePressureMotionAutoRange(): () => void;
    get resetPressureRange(): () => void;
    get canCalibratePressure(): boolean;
    get isRecordingPressureCalibrationData(): boolean;
    get isTrainingPressureCalibrationModel(): boolean;
    get startRecordingPressureCalibrationData(): () => void;
    get stopRecordingPressureCalibrationData(): () => void;
    toggleRecordingPressureCalibrationData(): void;
    get pressureCalibrationModel(): _tensorflow_tfjs_layers.Sequential | undefined;
    get isPressureCalibrationModelTrained(): boolean;
    trainPressureCalibrationModel(): Promise<void>;
    get savePressureCalibrationModel(): (handlerOrURL: _tensorflow_tfjs_core_dist_io_types.IOHandler | string, config?: _tensorflow_tfjs_core_dist_io_types.SaveConfig) => Promise<boolean>;
    get loadPressureCalibrationModel(): (pathOrIOHandlerOrFileList: string | _tensorflow_tfjs_core_dist_io_types.IOHandler | FileList, options?: _tensorflow_tfjs_core_dist_io_types.LoadOptions) => Promise<boolean>;
    get addPressureCalibrationModelData(): (inputs: number[], outputs: number[]) => void;
    get clearPressureCalibrationModelData(): () => void;
    get pressureCalibrationModelData(): CenterOfPressureModelData;
    get hasButtons(): boolean;
    get numberOfButtons(): number;
    get hasTouches(): boolean;
    get numberOfTouches(): number;
    get hasSwitches(): boolean;
    get numberOfSwitches(): number;
    get numberOfGreenPPGSensors(): number;
    get numberOfRedPPGSensors(): number;
    get numberOfIrPPGSensors(): number;
    get vibrationLocations(): ("right" | "left" | "front" | "rear")[];
    get hasVibration(): boolean;
    get triggerVibration(): {
        (vibrationConfiguration: VibrationConfiguration, sendImmediately?: boolean): Promise<void>;
        (vibrationConfigurations: VibrationConfiguration[], sendImmediately?: boolean): Promise<void>;
    };
    get _fileTransferManager(): FileTransferManager;
    get fileTypes(): ("cameraImage" | "tflite" | "wifiServerCert" | "wifiServerKey" | "spriteSheet" | "firmware")[];
    get maxFileLength(): number;
    /** send files LZ4-compressed when the device accepts their type compressed and it saves at least 10% (default true) */
    get compressFiles(): boolean;
    set compressFiles(compressFiles: boolean);
    /** the file types the device accepts compressed */
    get compressibleFileTypes(): ("cameraImage" | "tflite" | "wifiServerCert" | "wifiServerKey" | "spriteSheet" | "firmware")[];
    /** whether the current (or last) file transfer is of a compressed file */
    get isFileTransferCompressed(): boolean;
    get validFileTypes(): ("cameraImage" | "tflite" | "wifiServerCert" | "wifiServerKey" | "spriteSheet" | "firmware")[];
    sendFile(fileType: FileType, file: FileLike): Promise<boolean>;
    receiveFile(fileType: FileType): Promise<boolean>;
    get fileTransferStatus(): "idle" | "sending" | "receiving";
    cancelFileTransfer(): void;
    private get _tfliteManager();
    get isTfliteAvailable(): boolean;
    get tfliteName(): string;
    get setTfliteName(): (newName: string, sendImmediately?: boolean) => Promise<void>;
    get uploadTfliteModel(): (configuration: TfliteFileConfiguration) => Promise<void>;
    get tfliteClasses(): string[] | undefined;
    get setTfliteClasses(): (newClasses?: string[]) => void;
    get tfliteTask(): "classification" | "regression";
    get setTfliteTask(): (newTask: TfliteTask, sendImmediately?: boolean) => Promise<void>;
    get tfliteSampleRate(): number;
    get setTfliteSampleRate(): (newSampleRate: number, sendImmediately?: boolean) => Promise<void>;
    get tfliteSensorTypes(): ("pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "camera" | "microphone")[];
    get allowedTfliteSensorTypes(): TfliteSensorType[];
    get setTfliteSensorTypes(): (newSensorTypes: SensorType[], sendImmediately?: boolean) => Promise<void>;
    get tfliteIsReady(): boolean;
    get tfliteInferencingEnabled(): boolean;
    get setTfliteInferencingEnabled(): (newInferencingEnabled: boolean, sendImmediately?: boolean) => Promise<void>;
    enableTfliteInferencing(): Promise<void>;
    disableTfliteInferencing(): Promise<void>;
    get toggleTfliteInferencing(): () => Promise<void>;
    get tfliteCaptureDelay(): number;
    get setTfliteCaptureDelay(): (newCaptureDelay: number, sendImmediately: boolean) => Promise<void>;
    get tfliteThreshold(): number;
    get setTfliteThreshold(): (newThreshold: number, sendImmediately: boolean) => Promise<void>;
    get canUpdateFirmware(): boolean;
    private sendSmpMessage;
    /** how this device's firmware can be updated over the current connection ("smp", "dfu", "legacyDfu") */
    get firmwareUpdateTypes(): ("smp" | "dfu" | "legacyDfu" | "fileTransfer")[];
    /** the preferred firmware update type, if any */
    get firmwareUpdateType(): "smp" | "dfu" | "legacyDfu" | "fileTransfer" | undefined;
    /** true while a DFU update is in progress (the device has rebooted into its bootloader) */
    get isUpdatingFirmwareViaDfu(): boolean;
    /**
     * - "smp": a .bin image
     * - "dfu"/"legacyDfu": a Nordic DFU package (.zip). In the browser, call it from a user gesture (it opens the Bluetooth chooser for the bootloader)
     */
    get uploadFirmware(): (file: FileLike, options?: FirmwareUploadOptions) => Promise<void>;
    /** browser only: if firmwareStatus is "waitingForBootloader", call this from a user gesture to choose the bootloader */
    get connectToBootloader(): () => Promise<void>;
    get isWaitingForBootloader(): boolean;
    get abortFirmwareUpload(): () => void;
    get canReset(): boolean;
    reset(): Promise<boolean>;
    get firmwareStatus(): "idle" | "uploading" | "uploaded" | "pending" | "testing" | "erasing" | "enteringBootloader" | "waitingForBootloader" | "connectingToBootloader";
    get getFirmwareImages(): () => Promise<void>;
    get firmwareImages(): FirmwareImage[];
    get eraseFirmwareImage(): () => Promise<void>;
    get confirmFirmwareImage(): (imageIndex?: number) => Promise<void>;
    get testFirmwareImage(): (imageIndex?: number) => Promise<void>;
    get isWifiAvailable(): boolean;
    get wifiSSID(): string;
    setWifiSSID(newWifiSSID: string): Promise<void>;
    get wifiPassword(): string;
    setWifiPassword(newWifiPassword: string): Promise<void>;
    get isWifiConnected(): boolean;
    get ipAddress(): string | undefined;
    get wifiConnectionEnabled(): boolean;
    get enableWifiConnection(): () => Promise<void>;
    get setWifiConnectionEnabled(): (newWifiConnectionEnabled: boolean, sendImmediately?: boolean) => Promise<void>;
    get disableWifiConnection(): () => Promise<void>;
    get toggleWifiConnection(): () => Promise<void>;
    get isWifiSecure(): boolean;
    reconnectViaWebSockets(): Promise<void>;
    reconnectViaUDP(): Promise<void>;
    private get _cameraManager();
    get hasCamera(): boolean;
    get isCameraDisabled(): boolean;
    get cameraStatus(): "idle" | "focusing" | "takingPicture" | "asleep" | "disabled";
    takePicture(sensorRate?: number, sendImmediately?: boolean): Promise<void>;
    get autoPicture(): boolean;
    set autoPicture(newAutoPicture: boolean);
    focusCamera(sensorRate?: number, sendImmediately?: boolean): Promise<void>;
    stopCamera(sendImmediately?: boolean): Promise<void>;
    wakeCamera(sendImmediately?: boolean): Promise<void>;
    sleepCamera(sendImmediately?: boolean): Promise<void>;
    get cameraConfiguration(): CameraConfiguration;
    get availableCameraConfigurationTypes(): ("resolution" | "qualityFactor" | "shutter" | "gain" | "redGain" | "greenGain" | "blueGain" | "autoWhiteBalanceEnabled" | "autoGainEnabled" | "exposure" | "autoExposureEnabled" | "autoExposureLevel" | "brightness" | "saturation" | "contrast" | "sharpness")[];
    get cameraConfigurationRanges(): CameraConfigurationRanges;
    get setCameraConfiguration(): (newCameraConfiguration: CameraConfiguration, sendImmediately?: boolean) => Promise<void>;
    get isRecordingCamera(): boolean;
    get startRecordingCamera(): (audioStream?: MediaStream) => void;
    get stopRecordingCamera(): () => Promise<void>;
    get toggleCameraRecording(): (audioStream?: MediaStream) => void;
    get hasMicrophone(): boolean;
    get isMicrophoneDisabled(): boolean;
    get microphoneStatus(): "idle" | "disabled" | "vad" | "inferencing" | "streaming";
    startMicrophone(sensorRate?: number, sendImmediately?: boolean): Promise<void>;
    stopMicrophone(sendImmediately?: boolean): Promise<void>;
    enableMicrophoneVad(sensorRate?: number, sendImmediately?: boolean): Promise<void>;
    toggleMicrophone(sensorRate?: number, sendImmediately?: boolean): Promise<void>;
    get microphoneConfiguration(): MicrophoneConfiguration;
    get availableMicrophoneConfigurationTypes(): ("sampleRate" | "bitDepth")[];
    get setMicrophoneConfiguration(): (newMicrophoneConfiguration: MicrophoneConfiguration) => Promise<void>;
    get audioContext(): AudioContext | undefined;
    set audioContext(newAudioContext: AudioContext | undefined);
    get microphoneMediaStreamDestination(): MediaStreamAudioDestinationNode;
    /**
     * Playback only: how loud the microphone plays through the audioContext (it needs one). The samples themselves
     * don't change (see microphoneGain)
     */
    get microphoneGainNode(): GainNode;
    /**
     * Multiplies every microphone sample as it's received (default 1, eg 4 for a quiet microphone), so the
     * microphoneData event, recordings and playback all get it. Samples stay in [-1, 1], so loud parts clip. Done here in
     * the SDK (the device's own gain is set in its firmware). Multiplies with microphoneGainNode for playback
     */
    get microphoneGain(): number;
    set microphoneGain(newMicrophoneGain: number);
    get isRecordingMicrophone(): boolean;
    startRecordingMicrophone(): void;
    stopRecordingMicrophone(): void;
    toggleMicrophoneRecording(): void;
    get isDisplayAvailable(): boolean;
    get isDisplayReady(): boolean;
    get displayContextState(): DisplayContextState;
    get displayColors(): string[];
    get displayBitmapColors(): string[];
    get displayBitmapColorIndices(): number[];
    get displayColorOpacities(): number[];
    get displayStatus(): "asleep" | "awake";
    get displayBrightness(): number;
    get setDisplayBrightness(): (newDisplayBrightness: number, sendImmediately?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get pendingDisplaySpriteSheetName(): string | undefined;
    get parseDisplaySpriteSheet(): (dataView: DataView<ArrayBuffer>, name?: string, includesHeader?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => DisplaySpriteSheet;
    get displayInformation(): DisplayInformation;
    get numberOfDisplayColors(): number;
    get wakeDisplay(): () => Promise<void>;
    get sleepDisplay(): () => Promise<void>;
    get toggleDisplay(): () => Promise<void>;
    get isDisplayAwake(): boolean;
    get showDisplay(): (sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get clearDisplay(): (sendImmediately?: boolean, waitUntilReady?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get isWaitingToDrawDisplay(): boolean;
    get isDrawingDisplay(): boolean;
    get drawDisplay(): (displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDrawDisplayCallback(): (drawCallback?: DisplayDrawCallback, displayCanvasHelper?: DisplayCanvasHelper) => void;
    get drawDisplayCallback(): DisplayDrawCallback | undefined;
    get setDisplayColor(): (colorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayColorOpacity(): (colorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayOpacity(): (opacity: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get saveDisplayContext(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get restoreDisplayContext(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get clearDisplayRect(): (x: number, y: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get selectDisplayBackgroundColor(): (backgroundColorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get selectDisplayFillColor(): (fillColorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get selectDisplayLineColor(): (lineColorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayIgnoreFill(): (ignoreFill: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayIgnoreLine(): (ignoreLine: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayFillBackground(): (fillBackground: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayFillRule(): (fillRule: DisplayFillRule, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayLineWidth(): (lineWidth: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayRotation(): (rotation: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get clearDisplayRotation(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplaySegmentStartCap(): (segmentStartCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplaySegmentEndCap(): (segmentEndCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplaySegmentCap(): (segmentCap: DisplaySegmentCap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplaySegmentStartRadius(): (segmentStartRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplaySegmentEndRadius(): (segmentEndRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplaySegmentRadius(): (segmentRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayCropTop(): (cropTop: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayCropRight(): (cropRight: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayCropBottom(): (cropBottom: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayCropLeft(): (cropLeft: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayCrop(): (cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get clearDisplayCrop(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get clearDisplayContext(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayRotationCropTop(): (rotationCropTop: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayRotationCropRight(): (rotationCropRight: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayRotationCropBottom(): (rotationCropBottom: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayRotationCropLeft(): (rotationCropLeft: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayRotationCrop(): (cropDirection: DisplayCropDirection, crop: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get clearDisplayRotationCrop(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get flushDisplayContextCommands(): (isSending?: boolean) => Promise<void>;
    get drawDisplayRect(): (offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayCircle(): (offsetX: number, offsetY: number, radius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayEllipse(): (offsetX: number, offsetY: number, radiusX: number, radiusY: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayRoundRect(): (offsetX: number, offsetY: number, width: number, height: number, borderRadius: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayRegularPolygon(): (offsetX: number, offsetY: number, radius: number, numberOfSides: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayPolygon(): (points: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayWireframe(): (wireframe: DisplayWireframe, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplaySegment(): (startX: number, startY: number, endX: number, endY: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplaySegments(): (points: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayArc(): (offsetX: number, offsetY: number, radius: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayArcEllipse(): (offsetX: number, offsetY: number, radiusX: number, radiusY: number, startAngle: number, angleOffset: number, isRadians?: boolean, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayBitmap(): (offsetX: number, offsetY: number, bitmap: DisplayBitmap, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get imageToDisplayBitmap(): (image: CanvasImageSource, width: number, height: number, numberOfColors?: number, options?: DisplayImageOptions) => Promise<{
        blob: Blob;
        bitmap: DisplayBitmap;
    }>;
    get quantizeDisplayImage(): (image: CanvasImageSource, width: number, height: number, numberOfColors: number, options?: DisplayImageOptions) => Promise<{
        readonly blob: Blob;
        colors: string[];
        colorIndices: number[];
        pixels: Uint8ClampedArray<ArrayBuffer>;
    }>;
    get resizeAndQuantizeDisplayImage(): (image: CanvasImageSource, width: number, height: number, numberOfColors: number, colors?: string[], options?: DisplayImageOptions) => Promise<{
        readonly blob: Blob;
        colors: string[];
        colorIndices: number[];
        pixels: Uint8ClampedArray<ArrayBuffer>;
    }>;
    get setDisplayContextState(): (newState: PartialDisplayContextState, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get selectDisplayBitmapColor(): (bitmapColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get selectDisplayBitmapColors(): (bitmapColorPairs: DisplayBitmapColorPair[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayBitmapColor(): (bitmapColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayBitmapColorOpacity(): (bitmapColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayBitmapScaleDirection(): (direction: DisplayScaleDirection, bitmapScale: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayBitmapScaleX(): (bitmapScaleX: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayBitmapScaleY(): (bitmapScaleY: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayBitmapScale(): (bitmapScale: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get resetDisplayBitmapScale(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get selectDisplaySpriteColor(): (spriteColorIndex: number, colorIndex: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get selectDisplaySpriteColors(): (spriteColorPairs: DisplaySpriteColorPair[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplaySpriteColor(): (spriteColorIndex: number, color: DisplayColorRGBOrString, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplaySpriteColorOpacity(): (spriteColorIndex: number, opacity: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get resetDisplaySpriteColors(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplaySpriteScaleDirection(): (direction: DisplayScaleDirection, spriteScale: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplaySpriteScaleX(): (spriteScaleX: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplaySpriteScaleY(): (spriteScaleY: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplaySpriteScale(): (spriteScale: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get resetDisplaySpriteScale(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get displayManager(): DisplayManager;
    get displayCanvasHelper(): DisplayCanvasHelper | undefined;
    get uploadDisplaySpriteSheet(): (spriteSheet: DisplaySpriteSheet, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get uploadDisplaySpriteSheets(): (spriteSheets: DisplaySpriteSheet[]) => Promise<void>;
    get selectDisplaySpriteSheet(): (spriteSheetName: string, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplaySprite(): (offsetX: number, offsetY: number, spriteName: string, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get startDisplaySprite(): (offsetX: number, offsetY: number, width: number, height: number, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get endDisplaySprite(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get displaySpriteSheets(): Record<string, DisplaySpriteSheet>;
    get serializeDisplaySpriteSheet(): (spriteSheet: DisplaySpriteSheet, includeHeader?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => ArrayBuffer;
    get setDisplayAlignment(): (alignmentDirection: DisplayAlignmentDirection, alignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplayVerticalAlignment(): (verticalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplayHorizontalAlignment(): (horizontalAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get resetDisplayAlignment(): (sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get setDisplaySpritesDirection(): (spritesDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplaySpritesLineDirection(): (spritesLineDirection: DisplayDirection, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplaySpritesSpacing(): (spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplaySpritesLineSpacing(): (spritesSpacing: number, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get setDisplaySpritesAlignment(): (spritesAlignment: DisplayAlignment, sendImmediately?: boolean, isSending?: boolean) => Promise<void>;
    get drawDisplayQuadraticBezierCurve(): (controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayQuadraticBezierCurves(): (controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayCubicBezierCurve(): (controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayCubicBezierCurves(): (controlPoints: Vector2[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayPath(): (curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get drawDisplayClosedPath(): (curves: DisplayBezierCurve[], sendImmediately?: boolean, isSending?: boolean, displayCanvasHelper?: DisplayCanvasHelper) => Promise<void>;
    get leds(): Led[];
    get hasLeds(): boolean;
    get setLed(): (ledConfiguration: LedConfiguration, sendImmediately?: boolean) => Promise<void>;
    get setLeds(): (ledConfigurations: LedConfiguration[], sendImmediately?: boolean) => Promise<void>;
    get clearLeds(): (sendImmediately?: boolean) => Promise<void>;
    get hasTrackpad(): boolean;
    get trackpadsInformation(): TrackpadsInformation;
    get trackpadTouches(): TrackpadTouch[][];
}

/** NODE_START import * as tf from "@tensorflow/tfjs"; NODE_END */
declare function isTensorFlowAvailable(): boolean;
declare function listTensorflowModels(): Promise<{
    [url: string]: tf.io.ModelArtifactsInfo;
}>;
declare function getTensorFlowModel(url: string): Promise<tf.io.ModelArtifactsInfo | undefined>;
declare function isTensorFlowModelAvailable(url: string): Promise<boolean>;

interface LocalStorageDeviceInformation {
    type: DeviceType;
    id: string;
    name: string;
    bluetoothId: string;
    ipAddress?: string;
    isWifiSecure?: boolean;
}
interface BaseDeviceManagerDeviceEventMessage {
    device: Device;
}
type DeviceManagerDeviceEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<DeviceEventMessages, "device">, BaseDeviceManagerDeviceEventMessage>;
declare const wildcardDeviceEventType: "device*";
type WildcardDeviceEventMessage<BaseMessage> = {
    [K in DeviceEventType]: BaseMessage & (K extends keyof DeviceEventMessages ? IfAny<DeviceEventMessages[K], {}, DeviceEventMessages[K]> : {}) & {
        deviceEventType: K;
        device: Device;
    };
}[DeviceEventType];
interface BaseDeviceManagerEventMessages {
    availableDevice: {
        device: Device;
    };
    unavailableDevice: {
        device: Device;
    };
    availableDevices: {
        availableDevices: Device[];
    };
    connectedDevices: {
        connectedDevices: Device[];
    };
    [wildcardDeviceEventType]: WildcardDeviceEventMessage<BaseDeviceManagerDeviceEventMessage>;
}
declare const DeviceManagerEventTypes: readonly [...("deviceOrientation" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection")[], "availableDevice", "unavailableDevice", "availableDevices", "connectedDevices", "device*"];
type DeviceManagerEventType = (typeof DeviceManagerEventTypes)[number];
type DeviceManagerEventMessages = DeviceManagerDeviceEventMessages & BaseDeviceManagerEventMessages;
type DeviceManagerEventDisptcherTypes = EventDispatcherTypes<DeviceManager, DeviceManagerEventType, DeviceManagerEventMessages>;
type DeviceManagerEvent = DeviceManagerEventDisptcherTypes["Event"];
type DeviceManagerEventMap = DeviceManagerEventDisptcherTypes["EventMap"];
type DeviceManagerEventListenerMap = DeviceManagerEventDisptcherTypes["EventListenerMap"];
type BoundDeviceManagerEventListeners = DeviceManagerEventDisptcherTypes["BoundEventListeners"];
declare class DeviceManager {
    #private;
    static readonly shared: DeviceManager;
    constructor();
    private _onDevice;
    _onDeviceConnectionStatusUpdated(device: Device, connectionStatus: ConnectionStatus): void;
    get connectedDevices(): Device[];
    get useLocalStorage(): boolean;
    set useLocalStorage(newUseLocalStorage: boolean);
    get canUseLocalStorage(): boolean;
    get availableDevices(): Device[];
    getAvailableDeviceByBluetoothId(bluetoothId: string, connectionType?: ConnectionType): Device | undefined;
    bluetoothDeviceMap: Record<string, Device>;
    get canGetDevices(): false | (() => Promise<BluetoothDevice[]>);
    /**
     * retrieves devices already connected via web bluetooth in other tabs/windows
     *
     * _only available on web-bluetooth enabled browsers_
     */
    getDevices(): Promise<Device[] | undefined>;
    get addEventListener(): <T extends "*" | "deviceOrientation" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "connectedDevices" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "availableDevice" | "unavailableDevice" | "availableDevices">(type: T, listener: (event: ListenerEvent<DeviceManager, "deviceOrientation" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "connectedDevices" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "availableDevice" | "unavailableDevice" | "availableDevices", DeviceManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "deviceOrientation" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "connectedDevices" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "availableDevice" | "unavailableDevice" | "availableDevices">(type: T, listener: (event: ListenerEvent<DeviceManager, "deviceOrientation" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "connectedDevices" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "availableDevice" | "unavailableDevice" | "availableDevices", DeviceManagerEventMessages, T>) => void) => void;
    get removeEventListeners(): <T extends "*" | "deviceOrientation" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "connectedDevices" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "availableDevice" | "unavailableDevice" | "availableDevices">(type: T) => void;
    get waitForEvent(): <T extends "deviceOrientation" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "connectedDevices" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "availableDevice" | "unavailableDevice" | "availableDevices">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<DeviceManager, "deviceOrientation" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "connectedDevices" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "availableDevice" | "unavailableDevice" | "availableDevices", DeviceManagerEventMessages, T>>;
    private _checkDeviceAvailability;
}
declare const _default$a: DeviceManager;

declare const ServerTypes: readonly ["window", "webSocket", "udp", "broadcast"];
type ServerType = (typeof ServerTypes)[number];
interface BaseServerClient {
    readonly type: ServerType;
}
declare const ServerEventTypes: readonly ["clientConnected", "clientNotConnected"];
type ServerEventType = (typeof ServerEventTypes)[number];
interface BaseServerEventMessages<ServerClient extends BaseServerClient> {
    clientConnected: {
        client: ServerClient;
    };
    clientNotConnected: {
        client: ServerClient;
    };
}
type BaseServerEventDispatcherTypes<ServerClient extends BaseServerClient> = EventDispatcherTypes<BaseServer<ServerClient>, ServerEventType, BaseServerEventMessages<ServerClient>>;
interface BaseServerClientContext<ServerClient extends BaseServerClient> {
    client: ServerClient;
    responseMessages: (ArrayBuffer | undefined)[];
    localBroadcastMessages: (ArrayBuffer | undefined)[];
    broadcastMessages: (ArrayBuffer | undefined)[];
}
declare abstract class BaseServer<ServerClient extends BaseServerClient> {
    #private;
    get scanner(): BaseScanner;
    set scanner(newScanner: BaseScanner);
    static type: ServerType;
    abstract readonly type: ServerType;
    protected get baseConstructor(): typeof BaseServer;
    static get clientMtu(): number;
    get clientMtu(): number;
    get addEventListener(): <T extends "*" | "clientNotConnected" | "clientConnected">(type: T, listener: (event: ListenerEvent<BaseServer<ServerClient>, "clientNotConnected" | "clientConnected", BaseServerEventMessages<ServerClient>, T>) => void, options?: EventDispatcherOptions) => void;
    protected get dispatchEvent(): <T extends "clientNotConnected" | "clientConnected">(type: T, message: BaseServerEventMessages<ServerClient>[T]) => void;
    get removeEventListener(): <T extends "*" | "clientNotConnected" | "clientConnected">(type: T, listener: (event: ListenerEvent<BaseServer<ServerClient>, "clientNotConnected" | "clientConnected", BaseServerEventMessages<ServerClient>, T>) => void) => void;
    get waitForEvent(): <T extends "clientNotConnected" | "clientConnected">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<BaseServer<ServerClient>, "clientNotConnected" | "clientConnected", BaseServerEventMessages<ServerClient>, T>>;
    private static OnServer;
    constructor();
    clients: ServerClient[];
    static get ClearSensorConfigurationsWhenNoClients(): boolean;
    static set ClearSensorConfigurationsWhenNoClients(newValue: boolean);
    get clearSensorConfigurationsWhenNoClients(): boolean;
    set clearSensorConfigurationsWhenNoClients(newValue: boolean);
    protected _onClientConnected(client: ServerClient): void;
    protected _onClientNotConnected(client: ServerClient): void;
    _sendToClient(client: ServerClient, arrayBuffer: ArrayBuffer, isWrapped?: boolean): boolean;
    protected _onSendToClient(client: ServerClient): void;
    broadcast(arrayBuffer: ArrayBuffer, clients?: ServerClient[], excludeClients?: ServerClient[], isWrapped?: boolean): void;
    protected parseClientMessage(client: ServerClient, dataView: DataView<ArrayBuffer>): BaseServerClientContext<BaseServerClient> | undefined;
    protected sendClientContext(clientContext: BaseServerClientContext<ServerClient>): void;
}

interface WindowManagerServerClient {
    type: "window";
    iframe: HTMLIFrameElement;
    messageChannel?: MessageChannel;
    didSendMessagePort?: boolean;
    didLoad?: boolean;
    transfer?: Transferable[];
}
interface WindowManagerServerEventMessages {
    clientConnected: {
        client: WindowManagerServerClient;
    };
    clientNotConnected: {
        client: WindowManagerServerClient;
    };
}
declare class WindowManagerServer {
    #private;
    get addEventListener(): <T extends "*" | "clientNotConnected" | "clientConnected">(type: T, listener: (event: ListenerEvent<WindowManagerServer, "clientNotConnected" | "clientConnected", WindowManagerServerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "clientNotConnected" | "clientConnected">(type: T, listener: (event: ListenerEvent<WindowManagerServer, "clientNotConnected" | "clientConnected", WindowManagerServerEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "clientNotConnected" | "clientConnected">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<WindowManagerServer, "clientNotConnected" | "clientConnected", WindowManagerServerEventMessages, T>>;
    get removeEventListeners(): <T extends "*" | "clientNotConnected" | "clientConnected">(type: T) => void;
    removeAllEventListeners(): void;
    static readonly shared: WindowManagerServer;
    constructor();
    get clients(): WindowManagerServerClient[];
    sendToClient(client: WindowManagerServerClient, arrayBuffer: ArrayBuffer): boolean;
    addIframe(iframe: HTMLIFrameElement): void;
}
declare const _default$9: WindowManagerServer;

interface WindowServerClient extends BaseServerClient, WindowManagerServerClient {
    type: "window";
}
declare class WindowServer extends BaseServer<WindowServerClient> {
    #private;
    static type: "window";
    readonly type: "window";
    static readonly shared: WindowServer;
    protected _init(): void;
    constructor();
    _sendToClient(client: WindowServerClient, arrayBuffer: ArrayBuffer, isWrapped?: boolean): boolean;
}

declare const _default$8: WindowServer;

declare const BroadcastRoles: readonly ["none", "server", "client"];
type BroadcastRole = (typeof BroadcastRoles)[number];
declare const BroadcastManagerConnectionStatuses: readonly ["notConnected", "connecting", "connected"];
type BroadcastManagerConnectionStatus = (typeof BroadcastManagerConnectionStatuses)[number];
/** a client page, as the server sees it */
interface BroadcastManagerClient {
    type: "broadcast";
    /** the client page's id */
    id: string;
}
interface BroadcastManagerEventMessages {
    role: {
        role: BroadcastRole;
        previousRole: BroadcastRole;
    };
    connectionStatus: {
        connectionStatus: BroadcastManagerConnectionStatus;
    };
    isConnected: {
        isConnected: boolean;
    };
    clientConnected: {
        client: BroadcastManagerClient;
    };
    clientNotConnected: {
        client: BroadcastManagerClient;
    };
    clientMessage: {
        client: BroadcastManagerClient;
        dataView: DataView<ArrayBuffer>;
    };
    serverMessage: {
        dataView: DataView<ArrayBuffer>;
    };
}
declare class BroadcastManager {
    #private;
    static readonly shared: BroadcastManager;
    get addEventListener(): <T extends "*" | "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage">(type: T, listener: (event: ListenerEvent<BroadcastManager, "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage", BroadcastManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage">(type: T, listener: (event: ListenerEvent<BroadcastManager, "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage", BroadcastManagerEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<BroadcastManager, "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage", BroadcastManagerEventMessages, T>>;
    /** join other pages automatically when the SDK loads (off by default: call start() to join) */
    autoStart: boolean;
    /** when the server page goes away, another page takes over as the server (off by default: its clients just disconnect) */
    takeOver: boolean;
    /** join in iframes too (by default they don't: their parent page serves them, through the window client) */
    joinInIframes: boolean;
    /** a page that takes over as the server reconnects to the devices the old server had (if the browser allows: see DeviceManager.getDevices()) */
    reconnectDevicesOnTakeOver: boolean;
    /** BroadcastChannel and Web Locks (secure contexts: https or localhost) */
    get isSupported(): boolean;
    constructor();
    /** this page's id */
    readonly id: string;
    get role(): "none" | "client" | "server";
    get isServer(): boolean;
    get isClient(): boolean;
    get serverId(): string | undefined;
    get isStarted(): boolean;
    /** joins the other pages: as their server if there's none, else as a client */
    start(): Promise<void>;
    /** leaves the other pages (a server page's clients then go to the next server, if they take over) */
    stop(): void;
    get clients(): BroadcastManagerClient[];
    /** (as the server) sends a wrapped message to a client */
    sendToClient(client: BroadcastManagerClient, arrayBuffer: ArrayBuffer): boolean;
    get connectionStatus(): "notConnected" | "connecting" | "connected";
    get isConnected(): boolean;
    /** how often a client that isn't connected yet says hello again (eg the server page is busy loading) */
    helloInterval: number;
    /** (as a client) sends a wrapped message to the server */
    sendToServer(arrayBuffer: ArrayBuffer): boolean;
}

declare const _default$7: BroadcastManager;

interface BroadcastServerClient extends BaseServerClient, BroadcastManagerClient {
    type: "broadcast";
}
/**
 * The server of the other pages of this origin, while this page is the broadcast server (see BroadcastManager).
 * Messages are wrapped like the window server's (WindowManagerUtils), so broadcasts between the two pass as they are
 */
declare class BroadcastServer extends BaseServer<BroadcastServerClient> {
    #private;
    static type: "broadcast";
    readonly type: "broadcast";
    static readonly shared: BroadcastServer;
    constructor();
    _sendToClient(client: BroadcastServerClient, arrayBuffer: ArrayBuffer, isWrapped?: boolean): boolean;
}

declare const _default$6: BroadcastServer;

declare const Servers: readonly [typeof WindowServer, typeof BroadcastServer, ];
type Server = InstanceType<NonNullable<(typeof Servers)[number]>>;
type ServerClient = 

WindowServerClient | BroadcastServerClient

/** NODE_START
 | WebSocketServerClient | UDPServerClient
NODE_END */
 | never;
type ServerEventMessages = BaseServerEventMessages<ServerClient>;
type ServerEventDispatcherTypes = BaseServerEventDispatcherTypes<ServerClient>;
type ServerEvent = ServerEventDispatcherTypes["Event"];
type ServerEventMap = ServerEventDispatcherTypes["EventMap"];
type ServerEventListenerMap = ServerEventDispatcherTypes["EventListenerMap"];
type ServerEventDispatcher = ServerEventDispatcherTypes["EventDispatcher"];
type BoundServerEventListeners = ServerEventDispatcherTypes["BoundEventListeners"];

type Guard<TArgs extends unknown[]> = (...args: TArgs) => boolean;
type GuardManagerOptions = {
    signal?: AbortSignal;
};
declare const DefaultGuardManagerOptions: GuardManagerOptions;
type GuardManagerObject<TArgs extends unknown[]> = {
    guard: Guard<TArgs>;
    signalAbortController?: AbortController;
} & GuardManagerOptions;
declare class GuardManager<TArgs extends unknown[]> {
    #private;
    add(guard: Guard<TArgs>, options?: GuardManagerOptions): void;
    remove(guard: Guard<TArgs>): void;
    evaluate(...args: TArgs): boolean;
    clear(): void;
    get length(): number;
    get isEmpty(): boolean;
}

interface BaseServerManagerServerEventMessage {
    server: Server;
}
type ServerManagerServerEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<ServerEventMessages, "server">, BaseServerManagerServerEventMessage>;
declare const wildcardServerEventType: "server*";
type WildcardServerEventMessage<BaseMessage> = {
    [K in ServerEventType]: BaseMessage & (K extends keyof ServerEventMessages ? IfAny<ServerEventMessages[K], {}, ServerEventMessages[K]> : {}) & {
        serverEventType: K;
        server: Server;
    };
}[ServerEventType];
interface BaseServerManagerEventMessages {
    server: {
        server: Server;
    };
    servers: {
        servers: Server[];
    };
    [wildcardServerEventType]: WildcardServerEventMessage<BaseServerManagerServerEventMessage>;
}
type ServerManagerEventMessages = ServerManagerServerEventMessages & BaseServerManagerEventMessages;
interface BaseServerClientGuardManagerArg {
    client: ServerClient;
    message?: ServerMessage;
    server: Server;
}
interface BaseServerClientDeviceGuardManagerArg {
    device: Device;
    client: ServerClient;
    message?: DeviceMessage;
    server: Server;
}
interface BaseServerClientDeviceSensorDataGuardManagerArg {
    device: Device;
    client: ServerClient;
    sensorType: SensorType;
    sensorData: DataView;
    server: Server;
}
interface BaseServerClientDeviceSensorConfigurationGuardManagerArg {
    device: Device;
    client: ServerClient;
    sensorType: SensorType;
    sensorRate: number;
    server: Server;
}
interface BaseServerClientDeviceDisplayContextCommandGuardManagerArg {
    device: Device;
    client: ServerClient;
    displayContextCommand: DisplayContextCommand;
    server: Server;
}
interface BaseServerClientDeviceVibrationConfigurationGuardManagerArg {
    device: Device;
    client: ServerClient;
    vibrationConfiguration: VibrationConfiguration;
    server: Server;
}
interface BaseServerClientDeviceFileGuardManagerArg {
    device: Device;
    client: ServerClient;
    fileConfiguration: ExtendedFileConfiguration;
    server: Server;
}
declare class ServerManager {
    #private;
    static readonly shared: ServerManager;
    constructor();
    get servers(): Server[];
    getServerByClient(client: ServerClient): Server | undefined;
    get addEventListener(): <T extends "*" | "server" | "serverClientNotConnected" | "serverClientConnected" | "servers" | "server*">(type: T, listener: (event: ListenerEvent<ServerManager, "server" | "serverClientNotConnected" | "serverClientConnected" | "servers" | "server*", ServerManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "server" | "serverClientNotConnected" | "serverClientConnected" | "servers" | "server*">(type: T, listener: (event: ListenerEvent<ServerManager, "server" | "serverClientNotConnected" | "serverClientConnected" | "servers" | "server*", ServerManagerEventMessages, T>) => void) => void;
    get removeEventListeners(): <T extends "*" | "server" | "serverClientNotConnected" | "serverClientConnected" | "servers" | "server*">(type: T) => void;
    private broadcast;
    clientToServerGuardManager: GuardManager<[BaseServerClientGuardManagerArg]>;
    serverToClientGuardManager: GuardManager<[BaseServerClientGuardManagerArg]>;
    clientToDeviceGuardManager: GuardManager<[BaseServerClientDeviceGuardManagerArg]>;
    deviceToClientGuardManager: GuardManager<[BaseServerClientDeviceGuardManagerArg]>;
    deviceSensorDataToClientGuardManager: GuardManager<[BaseServerClientDeviceSensorDataGuardManagerArg]>;
    clientSensorConfigurationToDeviceGuardManager: GuardManager<[BaseServerClientDeviceSensorConfigurationGuardManagerArg]>;
    clientDisplayContextCommandToDeviceGuardManager: GuardManager<[BaseServerClientDeviceDisplayContextCommandGuardManagerArg]>;
    deviceDisplayContextCommandToClientGuardManager: GuardManager<[BaseServerClientDeviceDisplayContextCommandGuardManagerArg]>;
    clientVibrationConfigurationToDeviceGuardManager: GuardManager<[BaseServerClientDeviceVibrationConfigurationGuardManagerArg]>;
    deviceFileToClientGuardManager: GuardManager<[BaseServerClientDeviceFileGuardManagerArg]>;
}
declare const _default$5: ServerManager;

interface BaseClientManagerClientEventMessage {
    client: Client;
}
type ClientManagerClientEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<ClientEventMessages, "client">, BaseClientManagerClientEventMessage>;
declare const wildcardClientEventType: "client*";
type WildcardClientEventMessage<BaseMessage> = {
    [K in ClientEventType]: BaseMessage & (K extends keyof ClientEventMessages ? IfAny<ClientEventMessages[K], {}, ClientEventMessages[K]> : {}) & {
        clientEventType: K;
        client: Client;
    };
}[ClientEventType];
interface BaseClientManagerEventMessages {
    client: {
        client: Client;
    };
    clients: {
        clients: Client[];
    };
    [wildcardClientEventType]: WildcardClientEventMessage<BaseClientManagerClientEventMessage>;
}
type ClientManagerEventMessages = ClientManagerClientEventMessages & BaseClientManagerEventMessages;
declare class ClientManager {
    #private;
    static readonly shared: ClientManager;
    constructor();
    get clients(): Client[];
    get addEventListener(): <T extends "*" | "client" | "clientIsConnected" | "clientNotConnected" | "clientConnecting" | "clientConnected" | "clientDisconnecting" | "clientConnectionStatus" | "clientIsScanningAvailable" | "clientIsScanning" | "clientDiscoveredDevice" | "clientDiscoveredDevices" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDeviceUpdate" | "clientScanning" | "clientNotScanning" | "clientScanningAvailable" | "clientScanningNotAvailable" | "client*" | "clients">(type: T, listener: (event: ListenerEvent<ClientManager, "client" | "clientIsConnected" | "clientNotConnected" | "clientConnecting" | "clientConnected" | "clientDisconnecting" | "clientConnectionStatus" | "clientIsScanningAvailable" | "clientIsScanning" | "clientDiscoveredDevice" | "clientDiscoveredDevices" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDeviceUpdate" | "clientScanning" | "clientNotScanning" | "clientScanningAvailable" | "clientScanningNotAvailable" | "client*" | "clients", ClientManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "client" | "clientIsConnected" | "clientNotConnected" | "clientConnecting" | "clientConnected" | "clientDisconnecting" | "clientConnectionStatus" | "clientIsScanningAvailable" | "clientIsScanning" | "clientDiscoveredDevice" | "clientDiscoveredDevices" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDeviceUpdate" | "clientScanning" | "clientNotScanning" | "clientScanningAvailable" | "clientScanningNotAvailable" | "client*" | "clients">(type: T, listener: (event: ListenerEvent<ClientManager, "client" | "clientIsConnected" | "clientNotConnected" | "clientConnecting" | "clientConnected" | "clientDisconnecting" | "clientConnectionStatus" | "clientIsScanningAvailable" | "clientIsScanning" | "clientDiscoveredDevice" | "clientDiscoveredDevices" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDeviceUpdate" | "clientScanning" | "clientNotScanning" | "clientScanningAvailable" | "clientScanningNotAvailable" | "client*" | "clients", ClientManagerEventMessages, T>) => void) => void;
    get removeEventListeners(): <T extends "*" | "client" | "clientIsConnected" | "clientNotConnected" | "clientConnecting" | "clientConnected" | "clientDisconnecting" | "clientConnectionStatus" | "clientIsScanningAvailable" | "clientIsScanning" | "clientDiscoveredDevice" | "clientDiscoveredDevices" | "clientExpiredDiscoveredDevice" | "clientDiscoveredDeviceUpdate" | "clientScanning" | "clientNotScanning" | "clientScanningAvailable" | "clientScanningNotAvailable" | "client*" | "clients">(type: T) => void;
}
declare const _default$4: ClientManager;

type PubSubPeer = ServerClient | Client;
interface PubSubManagerEventMessages {
    peerConnected: {
        peer: PubSubPeer;
    };
    peerNotConnected: {
        peer: PubSubPeer;
    };
    subscribed: {
        peer: PubSubPeer;
        type: string;
    };
    unsubscribed: {
        peer: PubSubPeer;
        type: string;
    };
    peerSubscribed: {
        peer: PubSubPeer;
        type: string;
    };
    peerUnsubscribed: {
        peer: PubSubPeer;
        type: string;
    };
    published: {
        peers: PubSubPeer[];
        type: string;
        data: DataView;
    };
    peerPublished: {
        peer: PubSubPeer;
        type: string;
        data: DataView;
    };
}
type PubSubEvent = {
    type: string;
    target: PubSubManager;
    message: PubSubEventMessage;
};
type PubSubEventMessage = {
    /** the peer (another window, an iframe, a server...) it came from. Undefined when isLocal */
    peer?: PubSubPeer;
    /** published in this page (by a channel, or by the manager for a channel's listeners), not received from a peer */
    isLocal: boolean;
    /** the channel that published it, when isLocal and it came from one (undefined: published on the manager) */
    channel?: PubSubChannel;
    /** this listener's own copy */
    data: DataView;
};
type PubSubListener = (event: PubSubEvent) => void;
/**
 * "local": the others in this page: its channels (see PubSubManager.createChannel), and the manager's own listeners
 * when a channel publishes
 */
type PubSubPeerOrType = PubSubPeer | ServerType | "local";
type BasePubSubManagerOptions = {
    /**
     * Usually left out: messages are matched by type, whoever sent them. Peers can be peer objects (one connection),
     * peer types (eg "broadcast", "window"), and/or "local" (the others in this page).
     *
     * When publishing: only send to these (eg ["local"]: only this page, no peers). Left out: every peer that
     * subscribed, and everyone in this page but the publisher.
     *
     * When subscribing: only ask these peers, out of the ones connected right now, to send this type. It doesn't filter
     * what the listener gets (it gets this type from any peer that sends it), and peers that connect
     * later are asked too. ["local"]: ask no peers.
     */
    peers?: PubSubPeerOrType[];
    /** the opposite of peers: skip these (when publishing, don't send to them; when subscribing, don't ask them) */
    ignorePeers?: PubSubPeerOrType[];
};
type PubSubManagerPublishOptions = BasePubSubManagerOptions;
type PubSubManagerListenerOptions = BasePubSubManagerOptions & EventDispatcherOptions;
interface PubSubManagerPeerSubscriptionGuardManagerArg {
    peer: PubSubPeer;
    type: string;
    data: DataView;
    sendingPeer?: PubSubPeer;
}
declare class PubSubManager {
    #private;
    get addEventListener(): <T extends "*" | "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T, listener: (event: ListenerEvent<PubSubManager, "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished", PubSubManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T, listener: (event: ListenerEvent<PubSubManager, "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished", PubSubManagerEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<PubSubManager, "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished", PubSubManagerEventMessages, T>>;
    get removeEventListeners(): <T extends "*" | "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T) => void;
    get removeAllEventListeners(): () => void;
    static readonly shared: PubSubManager;
    protected _init(): void;
    get peers(): PubSubPeer[];
    /**
     * Listen for a type from peers (other windows, iframes, the parent page, servers) and from this page's channels.
     * Never from the manager's own publish: like everyone here, the manager doesn't hear itself
     */
    subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions): void;
    /** @internal (a channel's subscribe) */
    _subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions, channel?: PubSubChannel): void;
    /** removes a listener added with subscribe (a channel's are removed with its own unsubscribe or close) */
    unsubscribe(type: string, listener: PubSubListener): void;
    /** @internal (a channel's unsubscribe) */
    _unsubscribe(type: string, listener: PubSubListener, channel?: PubSubChannel): void;
    /**
     * Send a type to every peer that subscribed to it, and to this page's channels (a moment later, as messages from
     * peers arrive). Not to the manager's own listeners: nobody hears itself. Returns the peers it was sent to
     */
    publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions): PubSubPeer[];
    /** @internal (a channel's publish: its own listeners don't get it) */
    _publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions, channel?: PubSubChannel): PubSubPeer[];
    /** the channels that are open */
    get channels(): PubSubChannel[];
    /**
     * Optional: a module's own handle, so it can talk to the rest of this page too. Everyone hears everyone else and
     * nobody hears itself: its listeners get messages from peers, other channels and the manager's publish, and what it
     * publishes goes to peers, other channels and the manager's listeners, never back to itself. close() removes all of
     * its listeners. Each call gives a new channel
     */
    createChannel(): PubSubChannel;
    /** @internal (PubSubChannel.close) */
    _closeChannel(channel: PubSubChannel): void;
    private _parsePeerMessage;
    peerSubscriptionGuardManager: GuardManager<[PubSubManagerPeerSubscriptionGuardManagerArg]>;
}
/**
 * A module's own handle on the PubSubManager (PubSubManager.createChannel): same types, peers and options, plus the
 * other modules in this page. What it publishes never comes back to its own listeners, and close() removes all of them
 */
declare class PubSubChannel {
    #private;
    constructor(manager: PubSubManager);
    get isClosed(): boolean;
    /** listen for a type: from peers, other channels and the manager's publish (not from this channel's own publish) */
    subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions): void;
    unsubscribe(type: string, listener: PubSubListener): void;
    /** send a type to peers that subscribed, the other channels and the manager's listeners (not this channel's own) */
    publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions): PubSubPeer[];
    /** removes all of this channel's listeners: it can't be used after */
    close(): void;
}
declare const _default$3: PubSubManager;

interface BaseScannerManagerScannerEventMessage {
    scanner: ScannerLike;
}
type ScannerManagerScannerEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<ScannerEventMessages, "scanner">, BaseScannerManagerScannerEventMessage>;
declare const wildcardScannerEventType: "scanner*";
type WildcardScannerEventMessage<BaseMessage> = {
    [K in ScannerEventType]: BaseMessage & (K extends keyof ScannerEventMessages ? IfAny<ScannerEventMessages[K], {}, ScannerEventMessages[K]> : {}) & {
        scannerEventType: K;
        scanner: ScannerLike;
    };
}[ScannerEventType];
interface BaseScannerManagerEventMessages {
    scanner: {
        scanner: ScannerLike;
    };
    scanners: {
        scanners: ScannerLike[];
    };
    discoveredDevices: {
        discoveredDevices: DiscoveredDevicesMap;
    };
    [wildcardScannerEventType]: WildcardScannerEventMessage<BaseScannerManagerScannerEventMessage>;
}
type ScannerManagerEventMessages = ScannerManagerScannerEventMessages & BaseScannerManagerEventMessages;
declare class ScannerManager {
    #private;
    static readonly shared: ScannerManager;
    constructor();
    get scanners(): ScannerLike[];
    get discoveredDevices(): DiscoveredDevicesMap;
    private _onScanner;
    get addEventListener(): <T extends "*" | "discoveredDevices" | "scanner" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDeviceUpdate" | "scannerScanning" | "scannerNotScanning" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scanners" | "scanner*">(type: T, listener: (event: ListenerEvent<ScannerManager, "discoveredDevices" | "scanner" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDeviceUpdate" | "scannerScanning" | "scannerNotScanning" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scanners" | "scanner*", ScannerManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "discoveredDevices" | "scanner" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDeviceUpdate" | "scannerScanning" | "scannerNotScanning" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scanners" | "scanner*">(type: T, listener: (event: ListenerEvent<ScannerManager, "discoveredDevices" | "scanner" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDeviceUpdate" | "scannerScanning" | "scannerNotScanning" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scanners" | "scanner*", ScannerManagerEventMessages, T>) => void) => void;
    get removeEventListeners(): <T extends "*" | "discoveredDevices" | "scanner" | "scannerIsScanningAvailable" | "scannerIsScanning" | "scannerDiscoveredDevice" | "scannerDiscoveredDevices" | "scannerExpiredDiscoveredDevice" | "scannerDiscoveredDeviceUpdate" | "scannerScanning" | "scannerNotScanning" | "scannerScanningAvailable" | "scannerScanningNotAvailable" | "scanners" | "scanner*">(type: T) => void;
}
declare const _default$2: ScannerManager;

declare const WindowManagerMessageTypes: readonly ["ping", "pong", "serverMessage"];
type WindowManagerMessageType = (typeof WindowManagerMessageTypes)[number];
type WindowManagerMessage = Message<WindowManagerMessageType>;

declare const WindowManagerClientConnectionStatuses: readonly ["notConnected", "connecting", "connected", "disconnecting"];
type ClientConnectionStatus = (typeof WindowManagerClientConnectionStatuses)[number];
interface WindowManagerClientEventMessages {
    connectionStatus: {
        connectionStatus: ClientConnectionStatus;
    };
    isConnected: {
        isConnected: boolean;
    };
    serverMessage: {
        dataView: DataView<ArrayBuffer>;
    };
}
declare class WindowManagerClient {
    #private;
    get addEventListener(): <T extends "*" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "serverMessage">(type: T, listener: (event: ListenerEvent<WindowManagerClient, "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "serverMessage", WindowManagerClientEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "serverMessage">(type: T, listener: (event: ListenerEvent<WindowManagerClient, "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "serverMessage", WindowManagerClientEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "serverMessage">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<WindowManagerClient, "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "serverMessage", WindowManagerClientEventMessages, T>>;
    get removeEventListeners(): <T extends "*" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "serverMessage">(type: T) => void;
    get removeAllEventListeners(): () => void;
    static readonly shared: WindowManagerClient;
    constructor();
    get connectionStatus(): "notConnected" | "connecting" | "connected" | "disconnecting";
    protected set connectionStatus(newConnectionStatus: "notConnected" | "connecting" | "connected" | "disconnecting");
    get isConnected(): boolean;
    get isDisconnected(): boolean;
    connect(): void;
    disconnect(): void;
    reconnect(): void;
    toggleConnection(): void;
    sendMessage(...messages: WindowManagerMessage[]): void;
}
declare const _default$1: WindowManagerClient;

/** data as an LZ4 frame (independent blocks, content size, no checksums) */
declare function compressLz4Frame(data: Uint8Array): Uint8Array;
/** whether the bytes start like an LZ4 frame */
declare function isLz4Frame(data: Uint8Array): boolean;
/** an LZ4 frame's data (any block options; checksums are skipped, not checked) */
declare function decompressLz4Frame(frame: Uint8Array): Uint8Array;

declare function wait(delay: number, signal?: AbortSignal): Promise<void>;
declare class Timer {
    #private;
    get callback(): Function;
    set callback(newCallback: Function);
    get interval(): number;
    set interval(newInterval: number);
    constructor(callback: Function, interval: number);
    get isRunning(): boolean;
    start(immediately?: boolean): void;
    stop(): void;
    restart(startImmediately?: boolean): void;
}

/** how an SVG is sized and placed */
type ParseSvgOptions = {
    /** crop to the shapes (removes empty space around them). Default false */
    fit?: boolean;
    /** scale to this width (px). With height too, the SVG is stretched to both */
    width?: number;
    /** scale to this height (px) */
    height?: number;
    /** width / height, used if only one of width and height is given */
    aspectRatio?: number;
    offsetX?: number;
    offsetY?: number;
    /** around (0, 0), as sprites are drawn (default true), or from (0, 0) */
    centered?: boolean;
    /** the display the commands are for (to measure them in its message sizes) */
    displayManager?: DisplayManagerInterface;
    /**
     * draw <text> (default true): each as a bitmap of how the browser renders it (its own fonts, at the size it's
     * converted at), in its fill color. Not where nothing can render it (eg a worker, or Node without @napi-rs/canvas)
     */
    includeText?: boolean;
};
type SvgToDisplayContextCommandsOptions = ParseSvgOptions & {
    /** how many colors (2-16), including color 0, the background */
    numberOfColors: number;
    /** where the SVG's color indices start (default 0) */
    paletteOffset?: number;
    /** draw with these colors (matched to the SVG's, index 0 is the background) instead of the SVG's own */
    colors?: string[];
};
/**
 * How an SVG becomes a sprite:
 * - "vector" (default): shapes, drawn by the display. Small, scales sharply, but within the display's limits (curves
 *   flattened to 2px, strokes at least 2px wide, 200 points per shape). Text is a bitmap of the browser's rendering
 * - "bitmap": pixels, drawn by the browser (main thread, not workers) or @napi-rs/canvas (Node). What the browser
 *   shows (gradients, text, small curves), and quick for the display to draw, but bigger, and fixed at its size.
 *   Lines much thinner than a pixel at that size (eg a 1px line in an SVG drawn at a quarter of its size) can vanish
 * - "auto": the bitmap if it's smaller than the vector shapes, or if the shapes would lose detail (simplified to fit,
 *   or text dropped); else the shapes. Shapes where bitmaps can't be drawn (eg in a worker)
 */
type SvgRenderMode = "vector" | "bitmap" | "auto";
type SvgRenderOptions = {
    /** default "vector" */
    render?: SvgRenderMode;
    /** for bitmaps: how in-between colors are drawn (default "none": crisp, as fits most SVGs) */
    dither?: DitherMode;
};
type SvgToSpriteOptions = ParseSvgOptions & SvgRenderOptions & {
    /** the sheet to add the sprite to (a sprite with the same name is replaced) */
    spriteSheet: DisplaySpriteSheet;
    spriteName: string;
    numberOfColors: number;
    /** the sheet's palette to use (made if missing). Default: the sheet's name */
    paletteName?: string;
    /** set the palette's colors from the SVG (default true), or draw it with the palette's current colors */
    overridePalette?: boolean;
    /** where in the palette the SVG's colors start (default 0) */
    paletteOffset?: number;
};
type SvgToSpriteSheetOptions = ParseSvgOptions & SvgRenderOptions & {
    /** for bitmaps: the largest sheet (bytes). Bigger bitmaps are split into strips, sprites "svg0", "svg1"... */
    maxFileLength?: number;
    /** the sprite sheet's name */
    name: string;
    /** the sprite's name (default "svg") */
    spriteName?: string;
    numberOfColors: number;
    /** default: the sheet's name */
    paletteName?: string;
    /**
     * the palette's colors (index 0 is the background): the SVG is drawn with the nearest of them, eg
     * ["black", "white"] for white shapes on the display's black. Default: the SVG's own colors
     */
    colors?: string[];
};
declare function _svgToDisplayContextCommands(svgString: string | SVGSVGElement, numberOfColors: number, paletteOffset: number, colors?: string[], options?: ParseSvgOptions): Promise<{
    commands: DisplayContextCommand[];
    colors: string[];
    width: number;
    height: number;
    approximations: Set<"text" | "simplified">;
}>;
declare function _svgToSprite(svgString: string | SVGSVGElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: ParseSvgOptions, renderOptions?: SvgRenderOptions): Promise<DisplaySprite>;
declare function _svgToSpriteSheet(svgString: string | SVGSVGElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, options?: ParseSvgOptions, colors?: string[], renderOptions?: SvgRenderOptions & {
    maxFileLength?: number;
}): Promise<DisplaySpriteSheet>;
/**
 * An SVG as display commands (eg a sprite's), with the colors they use (index 0 is the background)
 * @example const { commands, colors, width, height } = await svgToDisplayContextCommands(svg, { numberOfColors: 4, height: 100 });
 */
declare function svgToDisplayContextCommands(svg: string | SVGSVGElement, options: SvgToDisplayContextCommandsOptions): ReturnType<typeof _svgToDisplayContextCommands>;
/** @deprecated use svgToDisplayContextCommands(svg, { numberOfColors, paletteOffset, colors, ...options }) */
declare function svgToDisplayContextCommands(svg: string | SVGSVGElement, numberOfColors: number, paletteOffset: number, colors?: string[], options?: ParseSvgOptions): ReturnType<typeof _svgToDisplayContextCommands>;
/**
 * Adds an SVG to a sprite sheet as a sprite (its colors in the sheet's palette, unless overridePalette is false)
 * @example await svgToSprite(svg, { spriteSheet, spriteName: "icon", numberOfColors: 4, height: 50 });
 */
declare function svgToSprite(svg: string | SVGSVGElement, options: SvgToSpriteOptions): ReturnType<typeof _svgToSprite>;
/** @deprecated use svgToSprite(svg, { spriteSheet, spriteName, numberOfColors, paletteName, overridePalette }) */
declare function svgToSprite(svg: string | SVGSVGElement, spriteName: string, numberOfColors: number, paletteName: string, overridePalette: boolean, spriteSheet: DisplaySpriteSheet, paletteOffset?: number, options?: ParseSvgOptions): ReturnType<typeof _svgToSprite>;
/**
 * An SVG as a sprite sheet with one sprite
 * @example const spriteSheet = await svgToSpriteSheet(svg, { name: "logo", numberOfColors: 4, height: 100 });
 * @example // white on the display's black, whatever the SVG's colors
 * const spriteSheet = await svgToSpriteSheet(svg, { name: "music", numberOfColors: 2, colors: ["black", "white"] });
 */
declare function svgToSpriteSheet(svg: string | SVGSVGElement, options: SvgToSpriteSheetOptions): ReturnType<typeof _svgToSpriteSheet>;
/** @deprecated use svgToSpriteSheet(svg, { name, spriteName, numberOfColors, paletteName, ...options }) */
declare function svgToSpriteSheet(svg: string | SVGSVGElement, spriteSheetName: string, spriteName: string, numberOfColors: number, paletteName: string, options?: ParseSvgOptions): ReturnType<typeof _svgToSpriteSheet>;
declare function getSvgStringFromDataUrl(string: string): string;
/** whether the string parses as SVG markup (no DOM needed) */
declare function isValidSVG(svgString: string): boolean;

/**
 * Fewer points along the same line: every dropped point is within `tolerance` (px) of the result (Douglas-Peucker).
 * `closed`: the points are a ring (a polygon), whose start point is no more special than any other: the result may
 * start at another point of the ring
 */
declare function simplifyPoints(points: Vector2[], tolerance?: number, closed?: boolean): Vector2[];
/** points -> a smooth run of cubic curves near them (least-squares fitting, Schneider's algorithm): the control points */
declare function simplifyPointsAsCubicCurveControlPoints(points: Vector2[], error?: number): Vector2[];
/**
 * The same path in fewer, simpler curves, within `epsilon` px:
 * - curves that stay within epsilon of the straight line between their ends become segments (worked out exactly,
 *   from where the curve is farthest from it)
 * - cubic curves within epsilon of a quadratic one become that quadratic: a control point less to send, and the display
 *   flattens a quadratic into fewer edges (it allows a quadratic's edges up to its curve tolerance from the curve, about
 *   twice what it allows a cubic's), so it fills faster. Large arcs look more faceted: speed over smoothness
 * - runs of segments lose the points that keep them within epsilon / 2 of where they were (Douglas-Peucker), so straight
 *   runs drawn as many short segments become a few, and nearly straight joins merge
 * - zero-length curves are dropped
 * - `closed`: the path is filled as a closed shape, so a last segment back to the start point is dropped (the display
 *   closes it)
 * Returns the curves unchanged if nothing would be left
 */
declare function simplifyCurves(curves: DisplayBezierCurve[], epsilon?: number, closed?: boolean): DisplayBezierCurve[];

/**
 * Where the browser loads HarfBuzz from: harfbuzzjs's dist/index.mjs, with harfbuzz.js and harfbuzz.wasm next to
 * it (eg to self-host it). Node uses the "harfbuzzjs" package instead
 */
declare function setHarfBuzzUrl(url: string): void;

interface BaseDisplayCanvasHelperManagerDisplayCanvasHelperEventMessage {
    displayCanvasHelper: DisplayCanvasHelper;
}
type DisplayCanvasHelperManagerDisplayCanvasHelperEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<DisplayCanvasHelperEventMessages, "displayCanvasHelper">, BaseDisplayCanvasHelperManagerDisplayCanvasHelperEventMessage>;
declare const wildcardDisplayCanvasHelperEventType: "displayCanvasHelper*";
type WildcardDisplayCanvasHelperEventMessage<BaseMessage> = {
    [K in DisplayCanvasHelperEventType]: BaseMessage & (K extends keyof DisplayCanvasHelperEventMessages ? IfAny<DisplayCanvasHelperEventMessages[K], {}, DisplayCanvasHelperEventMessages[K]> : {}) & {
        displayCanvasHelperEventType: K;
        displayCanvasHelper: DisplayCanvasHelper;
    };
}[DisplayCanvasHelperEventType];
interface BaseDisplayCanvasHelperManagerEventMessages {
    displayCanvasHelper: {
        displayCanvasHelper: DisplayCanvasHelper;
    };
    displayCanvasHelpers: {
        displayCanvasHelpers: DisplayCanvasHelper[];
    };
    [wildcardDisplayCanvasHelperEventType]: WildcardDisplayCanvasHelperEventMessage<BaseDisplayCanvasHelperManagerDisplayCanvasHelperEventMessage>;
}
declare const DisplayCanvasHelperManagerEventTypes: readonly [...("displayCanvasHelperDraw" | "displayCanvasHelperColor" | "displayCanvasHelperBrightness" | "displayCanvasHelperContextState" | "displayCanvasHelperNumberOfColors" | "displayCanvasHelperColorOpacity" | "displayCanvasHelperResize" | "displayCanvasHelperUpdate" | "displayCanvasHelperReady" | "displayCanvasHelperDevice" | "displayCanvasHelperDeviceIsConnected" | "displayCanvasHelperDeviceConnected" | "displayCanvasHelperDeviceNotConnected" | "displayCanvasHelperDeviceSpriteSheetUploadStart" | "displayCanvasHelperDeviceSpriteSheetUploadProgress" | "displayCanvasHelperDeviceSpriteSheetUploadComplete" | "displayCanvasHelperDeviceUpdated")[], "displayCanvasHelper", "displayCanvasHelpers", "displayCanvasHelper*"];
type DisplayCanvasHelperManagerEventType = (typeof DisplayCanvasHelperManagerEventTypes)[number];
type DisplayCanvasHelperManagerEventMessages = DisplayCanvasHelperManagerDisplayCanvasHelperEventMessages & BaseDisplayCanvasHelperManagerEventMessages;
type DisplayCanvasHelperManagerEventDisptcherTypes = EventDispatcherTypes<DisplayCanvasHelperManager, DisplayCanvasHelperManagerEventType, DisplayCanvasHelperManagerEventMessages>;
type DisplayCanvasHelperManagerEvent = DisplayCanvasHelperManagerEventDisptcherTypes["Event"];
type DisplayCanvasHelperManagerEventMap = DisplayCanvasHelperManagerEventDisptcherTypes["EventMap"];
type DisplayCanvasHelperManagerEventListenerMap = DisplayCanvasHelperManagerEventDisptcherTypes["EventListenerMap"];
declare class DisplayCanvasHelperManager {
    #private;
    static readonly shared: DisplayCanvasHelperManager;
    constructor();
    get displayCanvasHelpers(): DisplayCanvasHelper[];
    findDisplayCanvasHelpersByDevice(device: Device): DisplayCanvasHelper | undefined;
    findDisplayCanvasHelpersByDisplayManager(displayManager: DisplayManager): DisplayCanvasHelper | undefined;
    get addEventListener(): <T extends "*" | "displayCanvasHelper" | "displayCanvasHelperDraw" | "displayCanvasHelperColor" | "displayCanvasHelperBrightness" | "displayCanvasHelperContextState" | "displayCanvasHelperNumberOfColors" | "displayCanvasHelperColorOpacity" | "displayCanvasHelperResize" | "displayCanvasHelperUpdate" | "displayCanvasHelperReady" | "displayCanvasHelperDevice" | "displayCanvasHelperDeviceIsConnected" | "displayCanvasHelperDeviceConnected" | "displayCanvasHelperDeviceNotConnected" | "displayCanvasHelperDeviceSpriteSheetUploadStart" | "displayCanvasHelperDeviceSpriteSheetUploadProgress" | "displayCanvasHelperDeviceSpriteSheetUploadComplete" | "displayCanvasHelperDeviceUpdated" | "displayCanvasHelper*" | "displayCanvasHelpers">(type: T, listener: (event: ListenerEvent<DisplayCanvasHelperManager, "displayCanvasHelper" | "displayCanvasHelperDraw" | "displayCanvasHelperColor" | "displayCanvasHelperBrightness" | "displayCanvasHelperContextState" | "displayCanvasHelperNumberOfColors" | "displayCanvasHelperColorOpacity" | "displayCanvasHelperResize" | "displayCanvasHelperUpdate" | "displayCanvasHelperReady" | "displayCanvasHelperDevice" | "displayCanvasHelperDeviceIsConnected" | "displayCanvasHelperDeviceConnected" | "displayCanvasHelperDeviceNotConnected" | "displayCanvasHelperDeviceSpriteSheetUploadStart" | "displayCanvasHelperDeviceSpriteSheetUploadProgress" | "displayCanvasHelperDeviceSpriteSheetUploadComplete" | "displayCanvasHelperDeviceUpdated" | "displayCanvasHelper*" | "displayCanvasHelpers", DisplayCanvasHelperManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "displayCanvasHelper" | "displayCanvasHelperDraw" | "displayCanvasHelperColor" | "displayCanvasHelperBrightness" | "displayCanvasHelperContextState" | "displayCanvasHelperNumberOfColors" | "displayCanvasHelperColorOpacity" | "displayCanvasHelperResize" | "displayCanvasHelperUpdate" | "displayCanvasHelperReady" | "displayCanvasHelperDevice" | "displayCanvasHelperDeviceIsConnected" | "displayCanvasHelperDeviceConnected" | "displayCanvasHelperDeviceNotConnected" | "displayCanvasHelperDeviceSpriteSheetUploadStart" | "displayCanvasHelperDeviceSpriteSheetUploadProgress" | "displayCanvasHelperDeviceSpriteSheetUploadComplete" | "displayCanvasHelperDeviceUpdated" | "displayCanvasHelper*" | "displayCanvasHelpers">(type: T, listener: (event: ListenerEvent<DisplayCanvasHelperManager, "displayCanvasHelper" | "displayCanvasHelperDraw" | "displayCanvasHelperColor" | "displayCanvasHelperBrightness" | "displayCanvasHelperContextState" | "displayCanvasHelperNumberOfColors" | "displayCanvasHelperColorOpacity" | "displayCanvasHelperResize" | "displayCanvasHelperUpdate" | "displayCanvasHelperReady" | "displayCanvasHelperDevice" | "displayCanvasHelperDeviceIsConnected" | "displayCanvasHelperDeviceConnected" | "displayCanvasHelperDeviceNotConnected" | "displayCanvasHelperDeviceSpriteSheetUploadStart" | "displayCanvasHelperDeviceSpriteSheetUploadProgress" | "displayCanvasHelperDeviceSpriteSheetUploadComplete" | "displayCanvasHelperDeviceUpdated" | "displayCanvasHelper*" | "displayCanvasHelpers", DisplayCanvasHelperManagerEventMessages, T>) => void) => void;
    get removeEventListeners(): <T extends "*" | "displayCanvasHelper" | "displayCanvasHelperDraw" | "displayCanvasHelperColor" | "displayCanvasHelperBrightness" | "displayCanvasHelperContextState" | "displayCanvasHelperNumberOfColors" | "displayCanvasHelperColorOpacity" | "displayCanvasHelperResize" | "displayCanvasHelperUpdate" | "displayCanvasHelperReady" | "displayCanvasHelperDevice" | "displayCanvasHelperDeviceIsConnected" | "displayCanvasHelperDeviceConnected" | "displayCanvasHelperDeviceNotConnected" | "displayCanvasHelperDeviceSpriteSheetUploadStart" | "displayCanvasHelperDeviceSpriteSheetUploadProgress" | "displayCanvasHelperDeviceSpriteSheetUploadComplete" | "displayCanvasHelperDeviceUpdated" | "displayCanvasHelper*" | "displayCanvasHelpers">(type: T) => void;
}
declare const _default: DisplayCanvasHelperManager;

/**
 * A canvas with a 2D context (getContext("2d"), getImageData...), in a browser, a worker, or Node (with
 * @napi-rs/canvas installed). Typed as a <canvas> for convenience: only use what all three have
 */
declare function createCanvas(width?: number, height?: number): Promise<HTMLCanvasElement>;
/**
 * An image to draw on a canvas (eg to turn into a bitmap), from a URL, a file's bytes or a Blob: an ImageBitmap in
 * browsers and workers, an @napi-rs/canvas Image in Node (where a URL can also be a file path)
 */
declare function loadImage(source: string | URL | ArrayBuffer | Uint8Array | Blob): Promise<CanvasImageSource>;

declare function hexToRGB(hex: string): DisplayColorRGB;
declare function projectColor(color: DisplayColorRGB, maxColor: DisplayColorRGB): number;
declare function rgbToHex({ r, g, b }: DisplayColorRGB): string;

interface DevicePairPressureData {
    sides: {
        [key in Side]: PressureData;
    };
    sensors: {
        [key in Side]: PressureSensorValue[];
    };
    scaledSum: number;
    normalizedSum: number;
    center?: CenterOfPressure;
    normalizedCenter?: CenterOfPressure;
}
interface DevicePairPressureDataEventMessage {
    pressure: DevicePairPressureData;
}
interface DevicePairPressureDataEventMessages {
    pressure: DevicePairPressureDataEventMessage;
}

type DevicePairSensorDataTimestamps = {
    [side in Side]: number;
};
interface BaseDevicePairSensorDataEventMessage {
    timestamps: DevicePairSensorDataTimestamps;
}
type BaseDevicePairSensorDataEventMessages = DevicePairPressureDataEventMessages;
type _DevicePairSensorDataEventMessages = ExtendInterfaceValues<AddKeysAsPropertyToInterface<BaseDevicePairSensorDataEventMessages, "sensorType">, BaseDevicePairSensorDataEventMessage>;
type DevicePairSensorDataEventMessage = ValueOf<_DevicePairSensorDataEventMessages>;
interface AnyDevicePairSensorDataEventMessages {
    sensorData: DevicePairSensorDataEventMessage;
}
type DevicePairSensorDataEventMessages = _DevicePairSensorDataEventMessages & AnyDevicePairSensorDataEventMessages;

interface BaseDevicePairDeviceEventMessage {
    device: Device;
    side: Side;
}
type DevicePairDeviceEventMessages = ExtendInterfaceValues<AddPrefixToInterfaceKeys<DeviceEventMessages, "device" | Side>, BaseDevicePairDeviceEventMessage>;
interface BaseDevicePairEventMessages {
    isConnected: {
        isConnected: boolean;
    };
    [wildcardDeviceEventType]: WildcardDeviceEventMessage<BaseDevicePairDeviceEventMessage>;
}
declare const DevicePairEventTypes: readonly ["isConnected", "device*", "pressure", "sensorData", ...("deviceOrientation" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "rightDisplayContextState" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightPressureMotionAutoRangeEnabled" | "rightPressureMotionAutoRangeDisabled" | "rightPressureMotionAutoRange" | "rightIsRecordingPressureCalibrationData" | "rightPressureCalibrationDataRecordStart" | "rightPressureCalibrationDataRecordStop" | "rightPressureCalibrationDataRecordingProgress" | "rightIsTrainingPressureCalibration" | "rightPressureCalibrationTrainStart" | "rightPressureCalibrationTrainEnd" | "rightPressureCalibrationTrainProgress" | "rightCalibratedPressureModel" | "rightPressure" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightActivity" | "rightStepCounter" | "rightStepDetector" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBarometer" | "rightButtons" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightTouches" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightSwitches" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightMicrophoneRecording" | "rightLight" | "rightTemperature" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTrackpadsInformation" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightSensorData" | "rightIsLast" | "rightGetSensorConfiguration" | "rightGetTfliteName" | "rightGetTfliteTask" | "rightGetTfliteSampleRate" | "rightGetTfliteSensorTypes" | "rightTfliteIsReady" | "rightGetTfliteCaptureDelay" | "rightGetTfliteThreshold" | "rightGetTfliteInferencingEnabled" | "rightTfliteInference" | "rightIsConnected" | "rightConnectionMessage" | "rightNotConnected" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightConnectionStatus" | "rightBatteryLevel" | "rightIsCharging" | "rightGetBatteryCurrent" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightManufacturerName" | "rightModelNumber" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightSoftwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightGetFileTypes" | "rightMaxFileLength" | "rightGetFileType" | "rightGetFileLength" | "rightGetFileChecksum" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileBytesTransferred" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightIsWifiAvailable" | "rightGetWifiSSID" | "rightGetWifiPassword" | "rightIsWifiConnected" | "rightIpAddress" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightDisplayInformation" | "rightGetDisplayBrightness" | "rightDisplayContextCommands" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightGetLedInformation" | "rightSetLed" | "rightSmp" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus" | "rightGetEnableWifiConnection" | "leftDisplayContextState" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftPressureMotionAutoRangeEnabled" | "leftPressureMotionAutoRangeDisabled" | "leftPressureMotionAutoRange" | "leftIsRecordingPressureCalibrationData" | "leftPressureCalibrationDataRecordStart" | "leftPressureCalibrationDataRecordStop" | "leftPressureCalibrationDataRecordingProgress" | "leftIsTrainingPressureCalibration" | "leftPressureCalibrationTrainStart" | "leftPressureCalibrationTrainEnd" | "leftPressureCalibrationTrainProgress" | "leftCalibratedPressureModel" | "leftPressure" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftActivity" | "leftStepCounter" | "leftStepDetector" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBarometer" | "leftButtons" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftTouches" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftSwitches" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftMicrophoneRecording" | "leftLight" | "leftTemperature" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTrackpadsInformation" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftSensorData" | "leftIsLast" | "leftGetSensorConfiguration" | "leftGetTfliteName" | "leftGetTfliteTask" | "leftGetTfliteSampleRate" | "leftGetTfliteSensorTypes" | "leftTfliteIsReady" | "leftGetTfliteCaptureDelay" | "leftGetTfliteThreshold" | "leftGetTfliteInferencingEnabled" | "leftTfliteInference" | "leftIsConnected" | "leftConnectionMessage" | "leftNotConnected" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftConnectionStatus" | "leftBatteryLevel" | "leftIsCharging" | "leftGetBatteryCurrent" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftManufacturerName" | "leftModelNumber" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftSoftwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftGetFileTypes" | "leftMaxFileLength" | "leftGetFileType" | "leftGetFileLength" | "leftGetFileChecksum" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileBytesTransferred" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftIsWifiAvailable" | "leftGetWifiSSID" | "leftGetWifiPassword" | "leftIsWifiConnected" | "leftIpAddress" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftDisplayInformation" | "leftGetDisplayBrightness" | "leftDisplayContextCommands" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftGetLedInformation" | "leftSetLed" | "leftSmp" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "leftGetEnableWifiConnection")[]];
type DevicePairEventType = (typeof DevicePairEventTypes)[number];
type DevicePairEventMessages = BaseDevicePairEventMessages & DevicePairSensorDataEventMessages & DevicePairDeviceEventMessages;
type DevicePairEventDispatcherTypes = EventDispatcherTypes<DevicePair, DevicePairEventType, DevicePairEventMessages>;
type DevicePairEvent = DevicePairEventDispatcherTypes["Event"];
type DevicePairEventMap = DevicePairEventDispatcherTypes["EventMap"];
type DevicePairEventListenerMap = DevicePairEventDispatcherTypes["EventListenerMap"];
type BoundDevicePairEventListeners = DevicePairEventDispatcherTypes["BoundEventListeners"];
declare const DevicePairTypes: readonly ["insoles", "gloves", "rings"];
type DevicePairType = (typeof DevicePairTypes)[number];
declare class DevicePair {
    #private;
    constructor(type: DevicePairType);
    get sides(): readonly ["left", "right"];
    get type(): "insoles" | "gloves" | "rings";
    get addEventListener(): <T extends "*" | "pressure" | "deviceOrientation" | "sensorData" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "isConnected" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "rightDisplayContextState" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightPressureMotionAutoRangeEnabled" | "rightPressureMotionAutoRangeDisabled" | "rightPressureMotionAutoRange" | "rightIsRecordingPressureCalibrationData" | "rightPressureCalibrationDataRecordStart" | "rightPressureCalibrationDataRecordStop" | "rightPressureCalibrationDataRecordingProgress" | "rightIsTrainingPressureCalibration" | "rightPressureCalibrationTrainStart" | "rightPressureCalibrationTrainEnd" | "rightPressureCalibrationTrainProgress" | "rightCalibratedPressureModel" | "rightPressure" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightActivity" | "rightStepCounter" | "rightStepDetector" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBarometer" | "rightButtons" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightTouches" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightSwitches" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightMicrophoneRecording" | "rightLight" | "rightTemperature" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTrackpadsInformation" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightSensorData" | "rightIsLast" | "rightGetSensorConfiguration" | "rightGetTfliteName" | "rightGetTfliteTask" | "rightGetTfliteSampleRate" | "rightGetTfliteSensorTypes" | "rightTfliteIsReady" | "rightGetTfliteCaptureDelay" | "rightGetTfliteThreshold" | "rightGetTfliteInferencingEnabled" | "rightTfliteInference" | "rightIsConnected" | "rightConnectionMessage" | "rightNotConnected" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightConnectionStatus" | "rightBatteryLevel" | "rightIsCharging" | "rightGetBatteryCurrent" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightManufacturerName" | "rightModelNumber" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightSoftwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightGetFileTypes" | "rightMaxFileLength" | "rightGetFileType" | "rightGetFileLength" | "rightGetFileChecksum" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileBytesTransferred" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightIsWifiAvailable" | "rightGetWifiSSID" | "rightGetWifiPassword" | "rightIsWifiConnected" | "rightIpAddress" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightDisplayInformation" | "rightGetDisplayBrightness" | "rightDisplayContextCommands" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightGetLedInformation" | "rightSetLed" | "rightSmp" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus" | "rightGetEnableWifiConnection" | "leftDisplayContextState" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftPressureMotionAutoRangeEnabled" | "leftPressureMotionAutoRangeDisabled" | "leftPressureMotionAutoRange" | "leftIsRecordingPressureCalibrationData" | "leftPressureCalibrationDataRecordStart" | "leftPressureCalibrationDataRecordStop" | "leftPressureCalibrationDataRecordingProgress" | "leftIsTrainingPressureCalibration" | "leftPressureCalibrationTrainStart" | "leftPressureCalibrationTrainEnd" | "leftPressureCalibrationTrainProgress" | "leftCalibratedPressureModel" | "leftPressure" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftActivity" | "leftStepCounter" | "leftStepDetector" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBarometer" | "leftButtons" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftTouches" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftSwitches" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftMicrophoneRecording" | "leftLight" | "leftTemperature" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTrackpadsInformation" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftSensorData" | "leftIsLast" | "leftGetSensorConfiguration" | "leftGetTfliteName" | "leftGetTfliteTask" | "leftGetTfliteSampleRate" | "leftGetTfliteSensorTypes" | "leftTfliteIsReady" | "leftGetTfliteCaptureDelay" | "leftGetTfliteThreshold" | "leftGetTfliteInferencingEnabled" | "leftTfliteInference" | "leftIsConnected" | "leftConnectionMessage" | "leftNotConnected" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftConnectionStatus" | "leftBatteryLevel" | "leftIsCharging" | "leftGetBatteryCurrent" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftManufacturerName" | "leftModelNumber" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftSoftwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftGetFileTypes" | "leftMaxFileLength" | "leftGetFileType" | "leftGetFileLength" | "leftGetFileChecksum" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileBytesTransferred" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftIsWifiAvailable" | "leftGetWifiSSID" | "leftGetWifiPassword" | "leftIsWifiConnected" | "leftIpAddress" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftDisplayInformation" | "leftGetDisplayBrightness" | "leftDisplayContextCommands" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftGetLedInformation" | "leftSetLed" | "leftSmp" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "leftGetEnableWifiConnection">(type: T, listener: (event: ListenerEvent<DevicePair, "pressure" | "deviceOrientation" | "sensorData" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "isConnected" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "rightDisplayContextState" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightPressureMotionAutoRangeEnabled" | "rightPressureMotionAutoRangeDisabled" | "rightPressureMotionAutoRange" | "rightIsRecordingPressureCalibrationData" | "rightPressureCalibrationDataRecordStart" | "rightPressureCalibrationDataRecordStop" | "rightPressureCalibrationDataRecordingProgress" | "rightIsTrainingPressureCalibration" | "rightPressureCalibrationTrainStart" | "rightPressureCalibrationTrainEnd" | "rightPressureCalibrationTrainProgress" | "rightCalibratedPressureModel" | "rightPressure" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightActivity" | "rightStepCounter" | "rightStepDetector" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBarometer" | "rightButtons" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightTouches" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightSwitches" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightMicrophoneRecording" | "rightLight" | "rightTemperature" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTrackpadsInformation" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightSensorData" | "rightIsLast" | "rightGetSensorConfiguration" | "rightGetTfliteName" | "rightGetTfliteTask" | "rightGetTfliteSampleRate" | "rightGetTfliteSensorTypes" | "rightTfliteIsReady" | "rightGetTfliteCaptureDelay" | "rightGetTfliteThreshold" | "rightGetTfliteInferencingEnabled" | "rightTfliteInference" | "rightIsConnected" | "rightConnectionMessage" | "rightNotConnected" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightConnectionStatus" | "rightBatteryLevel" | "rightIsCharging" | "rightGetBatteryCurrent" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightManufacturerName" | "rightModelNumber" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightSoftwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightGetFileTypes" | "rightMaxFileLength" | "rightGetFileType" | "rightGetFileLength" | "rightGetFileChecksum" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileBytesTransferred" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightIsWifiAvailable" | "rightGetWifiSSID" | "rightGetWifiPassword" | "rightIsWifiConnected" | "rightIpAddress" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightDisplayInformation" | "rightGetDisplayBrightness" | "rightDisplayContextCommands" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightGetLedInformation" | "rightSetLed" | "rightSmp" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus" | "rightGetEnableWifiConnection" | "leftDisplayContextState" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftPressureMotionAutoRangeEnabled" | "leftPressureMotionAutoRangeDisabled" | "leftPressureMotionAutoRange" | "leftIsRecordingPressureCalibrationData" | "leftPressureCalibrationDataRecordStart" | "leftPressureCalibrationDataRecordStop" | "leftPressureCalibrationDataRecordingProgress" | "leftIsTrainingPressureCalibration" | "leftPressureCalibrationTrainStart" | "leftPressureCalibrationTrainEnd" | "leftPressureCalibrationTrainProgress" | "leftCalibratedPressureModel" | "leftPressure" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftActivity" | "leftStepCounter" | "leftStepDetector" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBarometer" | "leftButtons" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftTouches" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftSwitches" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftMicrophoneRecording" | "leftLight" | "leftTemperature" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTrackpadsInformation" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftSensorData" | "leftIsLast" | "leftGetSensorConfiguration" | "leftGetTfliteName" | "leftGetTfliteTask" | "leftGetTfliteSampleRate" | "leftGetTfliteSensorTypes" | "leftTfliteIsReady" | "leftGetTfliteCaptureDelay" | "leftGetTfliteThreshold" | "leftGetTfliteInferencingEnabled" | "leftTfliteInference" | "leftIsConnected" | "leftConnectionMessage" | "leftNotConnected" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftConnectionStatus" | "leftBatteryLevel" | "leftIsCharging" | "leftGetBatteryCurrent" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftManufacturerName" | "leftModelNumber" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftSoftwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftGetFileTypes" | "leftMaxFileLength" | "leftGetFileType" | "leftGetFileLength" | "leftGetFileChecksum" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileBytesTransferred" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftIsWifiAvailable" | "leftGetWifiSSID" | "leftGetWifiPassword" | "leftIsWifiConnected" | "leftIpAddress" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftDisplayInformation" | "leftGetDisplayBrightness" | "leftDisplayContextCommands" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftGetLedInformation" | "leftSetLed" | "leftSmp" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "leftGetEnableWifiConnection", DevicePairEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "pressure" | "deviceOrientation" | "sensorData" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "isConnected" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "rightDisplayContextState" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightPressureMotionAutoRangeEnabled" | "rightPressureMotionAutoRangeDisabled" | "rightPressureMotionAutoRange" | "rightIsRecordingPressureCalibrationData" | "rightPressureCalibrationDataRecordStart" | "rightPressureCalibrationDataRecordStop" | "rightPressureCalibrationDataRecordingProgress" | "rightIsTrainingPressureCalibration" | "rightPressureCalibrationTrainStart" | "rightPressureCalibrationTrainEnd" | "rightPressureCalibrationTrainProgress" | "rightCalibratedPressureModel" | "rightPressure" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightActivity" | "rightStepCounter" | "rightStepDetector" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBarometer" | "rightButtons" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightTouches" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightSwitches" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightMicrophoneRecording" | "rightLight" | "rightTemperature" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTrackpadsInformation" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightSensorData" | "rightIsLast" | "rightGetSensorConfiguration" | "rightGetTfliteName" | "rightGetTfliteTask" | "rightGetTfliteSampleRate" | "rightGetTfliteSensorTypes" | "rightTfliteIsReady" | "rightGetTfliteCaptureDelay" | "rightGetTfliteThreshold" | "rightGetTfliteInferencingEnabled" | "rightTfliteInference" | "rightIsConnected" | "rightConnectionMessage" | "rightNotConnected" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightConnectionStatus" | "rightBatteryLevel" | "rightIsCharging" | "rightGetBatteryCurrent" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightManufacturerName" | "rightModelNumber" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightSoftwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightGetFileTypes" | "rightMaxFileLength" | "rightGetFileType" | "rightGetFileLength" | "rightGetFileChecksum" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileBytesTransferred" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightIsWifiAvailable" | "rightGetWifiSSID" | "rightGetWifiPassword" | "rightIsWifiConnected" | "rightIpAddress" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightDisplayInformation" | "rightGetDisplayBrightness" | "rightDisplayContextCommands" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightGetLedInformation" | "rightSetLed" | "rightSmp" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus" | "rightGetEnableWifiConnection" | "leftDisplayContextState" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftPressureMotionAutoRangeEnabled" | "leftPressureMotionAutoRangeDisabled" | "leftPressureMotionAutoRange" | "leftIsRecordingPressureCalibrationData" | "leftPressureCalibrationDataRecordStart" | "leftPressureCalibrationDataRecordStop" | "leftPressureCalibrationDataRecordingProgress" | "leftIsTrainingPressureCalibration" | "leftPressureCalibrationTrainStart" | "leftPressureCalibrationTrainEnd" | "leftPressureCalibrationTrainProgress" | "leftCalibratedPressureModel" | "leftPressure" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftActivity" | "leftStepCounter" | "leftStepDetector" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBarometer" | "leftButtons" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftTouches" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftSwitches" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftMicrophoneRecording" | "leftLight" | "leftTemperature" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTrackpadsInformation" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftSensorData" | "leftIsLast" | "leftGetSensorConfiguration" | "leftGetTfliteName" | "leftGetTfliteTask" | "leftGetTfliteSampleRate" | "leftGetTfliteSensorTypes" | "leftTfliteIsReady" | "leftGetTfliteCaptureDelay" | "leftGetTfliteThreshold" | "leftGetTfliteInferencingEnabled" | "leftTfliteInference" | "leftIsConnected" | "leftConnectionMessage" | "leftNotConnected" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftConnectionStatus" | "leftBatteryLevel" | "leftIsCharging" | "leftGetBatteryCurrent" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftManufacturerName" | "leftModelNumber" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftSoftwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftGetFileTypes" | "leftMaxFileLength" | "leftGetFileType" | "leftGetFileLength" | "leftGetFileChecksum" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileBytesTransferred" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftIsWifiAvailable" | "leftGetWifiSSID" | "leftGetWifiPassword" | "leftIsWifiConnected" | "leftIpAddress" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftDisplayInformation" | "leftGetDisplayBrightness" | "leftDisplayContextCommands" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftGetLedInformation" | "leftSetLed" | "leftSmp" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "leftGetEnableWifiConnection">(type: T, listener: (event: ListenerEvent<DevicePair, "pressure" | "deviceOrientation" | "sensorData" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "isConnected" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "rightDisplayContextState" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightPressureMotionAutoRangeEnabled" | "rightPressureMotionAutoRangeDisabled" | "rightPressureMotionAutoRange" | "rightIsRecordingPressureCalibrationData" | "rightPressureCalibrationDataRecordStart" | "rightPressureCalibrationDataRecordStop" | "rightPressureCalibrationDataRecordingProgress" | "rightIsTrainingPressureCalibration" | "rightPressureCalibrationTrainStart" | "rightPressureCalibrationTrainEnd" | "rightPressureCalibrationTrainProgress" | "rightCalibratedPressureModel" | "rightPressure" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightActivity" | "rightStepCounter" | "rightStepDetector" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBarometer" | "rightButtons" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightTouches" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightSwitches" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightMicrophoneRecording" | "rightLight" | "rightTemperature" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTrackpadsInformation" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightSensorData" | "rightIsLast" | "rightGetSensorConfiguration" | "rightGetTfliteName" | "rightGetTfliteTask" | "rightGetTfliteSampleRate" | "rightGetTfliteSensorTypes" | "rightTfliteIsReady" | "rightGetTfliteCaptureDelay" | "rightGetTfliteThreshold" | "rightGetTfliteInferencingEnabled" | "rightTfliteInference" | "rightIsConnected" | "rightConnectionMessage" | "rightNotConnected" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightConnectionStatus" | "rightBatteryLevel" | "rightIsCharging" | "rightGetBatteryCurrent" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightManufacturerName" | "rightModelNumber" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightSoftwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightGetFileTypes" | "rightMaxFileLength" | "rightGetFileType" | "rightGetFileLength" | "rightGetFileChecksum" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileBytesTransferred" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightIsWifiAvailable" | "rightGetWifiSSID" | "rightGetWifiPassword" | "rightIsWifiConnected" | "rightIpAddress" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightDisplayInformation" | "rightGetDisplayBrightness" | "rightDisplayContextCommands" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightGetLedInformation" | "rightSetLed" | "rightSmp" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus" | "rightGetEnableWifiConnection" | "leftDisplayContextState" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftPressureMotionAutoRangeEnabled" | "leftPressureMotionAutoRangeDisabled" | "leftPressureMotionAutoRange" | "leftIsRecordingPressureCalibrationData" | "leftPressureCalibrationDataRecordStart" | "leftPressureCalibrationDataRecordStop" | "leftPressureCalibrationDataRecordingProgress" | "leftIsTrainingPressureCalibration" | "leftPressureCalibrationTrainStart" | "leftPressureCalibrationTrainEnd" | "leftPressureCalibrationTrainProgress" | "leftCalibratedPressureModel" | "leftPressure" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftActivity" | "leftStepCounter" | "leftStepDetector" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBarometer" | "leftButtons" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftTouches" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftSwitches" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftMicrophoneRecording" | "leftLight" | "leftTemperature" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTrackpadsInformation" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftSensorData" | "leftIsLast" | "leftGetSensorConfiguration" | "leftGetTfliteName" | "leftGetTfliteTask" | "leftGetTfliteSampleRate" | "leftGetTfliteSensorTypes" | "leftTfliteIsReady" | "leftGetTfliteCaptureDelay" | "leftGetTfliteThreshold" | "leftGetTfliteInferencingEnabled" | "leftTfliteInference" | "leftIsConnected" | "leftConnectionMessage" | "leftNotConnected" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftConnectionStatus" | "leftBatteryLevel" | "leftIsCharging" | "leftGetBatteryCurrent" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftManufacturerName" | "leftModelNumber" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftSoftwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftGetFileTypes" | "leftMaxFileLength" | "leftGetFileType" | "leftGetFileLength" | "leftGetFileChecksum" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileBytesTransferred" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftIsWifiAvailable" | "leftGetWifiSSID" | "leftGetWifiPassword" | "leftIsWifiConnected" | "leftIpAddress" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftDisplayInformation" | "leftGetDisplayBrightness" | "leftDisplayContextCommands" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftGetLedInformation" | "leftSetLed" | "leftSmp" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "leftGetEnableWifiConnection", DevicePairEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "pressure" | "deviceOrientation" | "sensorData" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "isConnected" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "rightDisplayContextState" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightPressureMotionAutoRangeEnabled" | "rightPressureMotionAutoRangeDisabled" | "rightPressureMotionAutoRange" | "rightIsRecordingPressureCalibrationData" | "rightPressureCalibrationDataRecordStart" | "rightPressureCalibrationDataRecordStop" | "rightPressureCalibrationDataRecordingProgress" | "rightIsTrainingPressureCalibration" | "rightPressureCalibrationTrainStart" | "rightPressureCalibrationTrainEnd" | "rightPressureCalibrationTrainProgress" | "rightCalibratedPressureModel" | "rightPressure" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightActivity" | "rightStepCounter" | "rightStepDetector" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBarometer" | "rightButtons" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightTouches" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightSwitches" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightMicrophoneRecording" | "rightLight" | "rightTemperature" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTrackpadsInformation" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightSensorData" | "rightIsLast" | "rightGetSensorConfiguration" | "rightGetTfliteName" | "rightGetTfliteTask" | "rightGetTfliteSampleRate" | "rightGetTfliteSensorTypes" | "rightTfliteIsReady" | "rightGetTfliteCaptureDelay" | "rightGetTfliteThreshold" | "rightGetTfliteInferencingEnabled" | "rightTfliteInference" | "rightIsConnected" | "rightConnectionMessage" | "rightNotConnected" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightConnectionStatus" | "rightBatteryLevel" | "rightIsCharging" | "rightGetBatteryCurrent" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightManufacturerName" | "rightModelNumber" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightSoftwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightGetFileTypes" | "rightMaxFileLength" | "rightGetFileType" | "rightGetFileLength" | "rightGetFileChecksum" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileBytesTransferred" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightIsWifiAvailable" | "rightGetWifiSSID" | "rightGetWifiPassword" | "rightIsWifiConnected" | "rightIpAddress" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightDisplayInformation" | "rightGetDisplayBrightness" | "rightDisplayContextCommands" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightGetLedInformation" | "rightSetLed" | "rightSmp" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus" | "rightGetEnableWifiConnection" | "leftDisplayContextState" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftPressureMotionAutoRangeEnabled" | "leftPressureMotionAutoRangeDisabled" | "leftPressureMotionAutoRange" | "leftIsRecordingPressureCalibrationData" | "leftPressureCalibrationDataRecordStart" | "leftPressureCalibrationDataRecordStop" | "leftPressureCalibrationDataRecordingProgress" | "leftIsTrainingPressureCalibration" | "leftPressureCalibrationTrainStart" | "leftPressureCalibrationTrainEnd" | "leftPressureCalibrationTrainProgress" | "leftCalibratedPressureModel" | "leftPressure" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftActivity" | "leftStepCounter" | "leftStepDetector" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBarometer" | "leftButtons" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftTouches" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftSwitches" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftMicrophoneRecording" | "leftLight" | "leftTemperature" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTrackpadsInformation" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftSensorData" | "leftIsLast" | "leftGetSensorConfiguration" | "leftGetTfliteName" | "leftGetTfliteTask" | "leftGetTfliteSampleRate" | "leftGetTfliteSensorTypes" | "leftTfliteIsReady" | "leftGetTfliteCaptureDelay" | "leftGetTfliteThreshold" | "leftGetTfliteInferencingEnabled" | "leftTfliteInference" | "leftIsConnected" | "leftConnectionMessage" | "leftNotConnected" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftConnectionStatus" | "leftBatteryLevel" | "leftIsCharging" | "leftGetBatteryCurrent" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftManufacturerName" | "leftModelNumber" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftSoftwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftGetFileTypes" | "leftMaxFileLength" | "leftGetFileType" | "leftGetFileLength" | "leftGetFileChecksum" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileBytesTransferred" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftIsWifiAvailable" | "leftGetWifiSSID" | "leftGetWifiPassword" | "leftIsWifiConnected" | "leftIpAddress" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftDisplayInformation" | "leftGetDisplayBrightness" | "leftDisplayContextCommands" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftGetLedInformation" | "leftSetLed" | "leftSmp" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "leftGetEnableWifiConnection">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<ListenerEvent<DevicePair, "pressure" | "deviceOrientation" | "sensorData" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "isConnected" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "rightDisplayContextState" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightPressureMotionAutoRangeEnabled" | "rightPressureMotionAutoRangeDisabled" | "rightPressureMotionAutoRange" | "rightIsRecordingPressureCalibrationData" | "rightPressureCalibrationDataRecordStart" | "rightPressureCalibrationDataRecordStop" | "rightPressureCalibrationDataRecordingProgress" | "rightIsTrainingPressureCalibration" | "rightPressureCalibrationTrainStart" | "rightPressureCalibrationTrainEnd" | "rightPressureCalibrationTrainProgress" | "rightCalibratedPressureModel" | "rightPressure" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightActivity" | "rightStepCounter" | "rightStepDetector" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBarometer" | "rightButtons" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightTouches" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightSwitches" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightMicrophoneRecording" | "rightLight" | "rightTemperature" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTrackpadsInformation" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightSensorData" | "rightIsLast" | "rightGetSensorConfiguration" | "rightGetTfliteName" | "rightGetTfliteTask" | "rightGetTfliteSampleRate" | "rightGetTfliteSensorTypes" | "rightTfliteIsReady" | "rightGetTfliteCaptureDelay" | "rightGetTfliteThreshold" | "rightGetTfliteInferencingEnabled" | "rightTfliteInference" | "rightIsConnected" | "rightConnectionMessage" | "rightNotConnected" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightConnectionStatus" | "rightBatteryLevel" | "rightIsCharging" | "rightGetBatteryCurrent" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightManufacturerName" | "rightModelNumber" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightSoftwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightGetFileTypes" | "rightMaxFileLength" | "rightGetFileType" | "rightGetFileLength" | "rightGetFileChecksum" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileBytesTransferred" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightIsWifiAvailable" | "rightGetWifiSSID" | "rightGetWifiPassword" | "rightIsWifiConnected" | "rightIpAddress" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightDisplayInformation" | "rightGetDisplayBrightness" | "rightDisplayContextCommands" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightGetLedInformation" | "rightSetLed" | "rightSmp" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus" | "rightGetEnableWifiConnection" | "leftDisplayContextState" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftPressureMotionAutoRangeEnabled" | "leftPressureMotionAutoRangeDisabled" | "leftPressureMotionAutoRange" | "leftIsRecordingPressureCalibrationData" | "leftPressureCalibrationDataRecordStart" | "leftPressureCalibrationDataRecordStop" | "leftPressureCalibrationDataRecordingProgress" | "leftIsTrainingPressureCalibration" | "leftPressureCalibrationTrainStart" | "leftPressureCalibrationTrainEnd" | "leftPressureCalibrationTrainProgress" | "leftCalibratedPressureModel" | "leftPressure" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftActivity" | "leftStepCounter" | "leftStepDetector" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBarometer" | "leftButtons" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftTouches" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftSwitches" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftMicrophoneRecording" | "leftLight" | "leftTemperature" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTrackpadsInformation" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftSensorData" | "leftIsLast" | "leftGetSensorConfiguration" | "leftGetTfliteName" | "leftGetTfliteTask" | "leftGetTfliteSampleRate" | "leftGetTfliteSensorTypes" | "leftTfliteIsReady" | "leftGetTfliteCaptureDelay" | "leftGetTfliteThreshold" | "leftGetTfliteInferencingEnabled" | "leftTfliteInference" | "leftIsConnected" | "leftConnectionMessage" | "leftNotConnected" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftConnectionStatus" | "leftBatteryLevel" | "leftIsCharging" | "leftGetBatteryCurrent" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftManufacturerName" | "leftModelNumber" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftSoftwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftGetFileTypes" | "leftMaxFileLength" | "leftGetFileType" | "leftGetFileLength" | "leftGetFileChecksum" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileBytesTransferred" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftIsWifiAvailable" | "leftGetWifiSSID" | "leftGetWifiPassword" | "leftIsWifiConnected" | "leftIpAddress" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftDisplayInformation" | "leftGetDisplayBrightness" | "leftDisplayContextCommands" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftGetLedInformation" | "leftSetLed" | "leftSmp" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "leftGetEnableWifiConnection", DevicePairEventMessages, T>>;
    get removeEventListeners(): <T extends "*" | "pressure" | "deviceOrientation" | "sensorData" | "deviceIsConnected" | "deviceConnected" | "deviceNotConnected" | "isConnected" | "deviceDisplayContextState" | "devicePressureAutoRangeEnabled" | "devicePressureAutoRangeDisabled" | "devicePressureAutoRange" | "devicePressureMotionAutoRangeEnabled" | "devicePressureMotionAutoRangeDisabled" | "devicePressureMotionAutoRange" | "deviceIsRecordingPressureCalibrationData" | "devicePressureCalibrationDataRecordStart" | "devicePressureCalibrationDataRecordStop" | "devicePressureCalibrationDataRecordingProgress" | "deviceIsTrainingPressureCalibration" | "devicePressureCalibrationTrainStart" | "devicePressureCalibrationTrainEnd" | "devicePressureCalibrationTrainProgress" | "deviceCalibratedPressureModel" | "devicePressure" | "deviceAcceleration" | "deviceGravity" | "deviceLinearAcceleration" | "deviceGyroscope" | "deviceMagnetometer" | "deviceGameRotation" | "deviceRotation" | "deviceActivity" | "deviceStepCounter" | "deviceStepDetector" | "deviceDeviceOrientation" | "deviceTapDetector" | "deviceGameRotatedLinearAcceleration" | "deviceRotatedLinearAcceleration" | "deviceGameRotatedGyroscope" | "deviceRotatedGyroscope" | "deviceGameRotatedMagnetometer" | "deviceRotatedMagnetometer" | "deviceTiltCompensatedGameRotatedGyroscope" | "deviceTiltCompensatedRotatedGyroscope" | "deviceTiltCompensatedGameRotatedLinearAcceleration" | "deviceTiltCompensatedRotatedLinearAcceleration" | "deviceTiltCompensatedGameRotatedMagnetometer" | "deviceTiltCompensatedRotatedMagnetometer" | "devicePpgGreen" | "devicePpgRed" | "devicePpgIr" | "devicePpgHeartRate" | "devicePpgPulseInterval" | "devicePpgSpo2" | "devicePpgSpo2R" | "devicePpgIsWearing" | "devicePpgGreenPerfusion" | "devicePpgRedPerfusion" | "devicePpgIrPerfusion" | "deviceBarometer" | "deviceButtons" | "deviceNumberOfButtons" | "deviceButton" | "deviceButtonDown" | "deviceButtonUp" | "deviceTouches" | "deviceNumberOfTouches" | "deviceTouch" | "deviceTouchDown" | "deviceTouchUp" | "deviceSwitches" | "deviceNumberOfSwitches" | "deviceSwitch" | "deviceSwitchDown" | "deviceSwitchUp" | "deviceCameraStatus" | "deviceGetCameraConfiguration" | "deviceCameraImageProgress" | "deviceCameraImage" | "deviceCameraImageIncomplete" | "deviceIsRecordingCamera" | "deviceStartRecordingCamera" | "deviceStopRecordingCamera" | "deviceCameraRecording" | "deviceAutoPicture" | "deviceMicrophoneStatus" | "deviceGetMicrophoneConfiguration" | "deviceMicrophoneData" | "deviceIsRecordingMicrophone" | "deviceStartRecordingMicrophone" | "deviceStopRecordingMicrophone" | "deviceMicrophoneRecording" | "deviceLight" | "deviceTemperature" | "deviceTrackpadBitmaps" | "deviceTrackpadTouches" | "deviceTrackpadTouchMovements" | "deviceTrackpadTouchPositions" | "deviceTrackpadGestures" | "deviceTrackpadTouchStrengths" | "deviceTrackpadTouchAreas" | "deviceTrackpadHeatmaps" | "deviceTrackpadsInformation" | "deviceTrackpadBitmap" | "deviceTrackpadTouch" | "deviceTrackpadTouchMovement" | "deviceTrackpadTouchPosition" | "deviceTrackpadGesture" | "deviceTrackpadTouchStrength" | "deviceTrackpadTouchArea" | "deviceTrackpadHeatmap" | "deviceTrackpadInformation" | "deviceTrackpadTouchDown" | "deviceTrackpadTouchUp" | "deviceTrackpadTap" | "deviceTrackpadSwipe" | "deviceTrackpadSwipeLeft" | "deviceTrackpadSwipeRight" | "deviceTrackpadSwipeUp" | "deviceTrackpadSwipeDown" | "deviceSensorData" | "deviceIsLast" | "deviceGetSensorConfiguration" | "deviceGetTfliteName" | "deviceGetTfliteTask" | "deviceGetTfliteSampleRate" | "deviceGetTfliteSensorTypes" | "deviceTfliteIsReady" | "deviceGetTfliteCaptureDelay" | "deviceGetTfliteThreshold" | "deviceGetTfliteInferencingEnabled" | "deviceTfliteInference" | "deviceConnectionMessage" | "deviceConnecting" | "deviceDisconnecting" | "deviceConnectionStatus" | "deviceBatteryLevel" | "deviceIsCharging" | "deviceGetBatteryCurrent" | "deviceGetMtu" | "deviceGetId" | "deviceGetName" | "deviceGetType" | "deviceGetCurrentTime" | "deviceManufacturerName" | "deviceModelNumber" | "deviceHardwareRevision" | "deviceFirmwareRevision" | "deviceSoftwareRevision" | "devicePnpId" | "deviceSerialNumber" | "deviceDeviceInformation" | "deviceGetFileTypes" | "deviceMaxFileLength" | "deviceGetFileType" | "deviceGetFileLength" | "deviceGetFileChecksum" | "deviceFileTransferStatus" | "deviceGetFileBlock" | "deviceFileBytesTransferred" | "deviceFileTransferProgress" | "deviceFileTransferComplete" | "deviceFileReceived" | "deviceFileSent" | "deviceIsWifiAvailable" | "deviceGetWifiSSID" | "deviceGetWifiPassword" | "deviceIsWifiConnected" | "deviceIpAddress" | "deviceIsDisplayAvailable" | "deviceDisplayStatus" | "deviceDisplayInformation" | "deviceGetDisplayBrightness" | "deviceDisplayContextCommands" | "deviceDisplayReady" | "deviceGetDisplaySpriteSheetName" | "deviceDisplayColor" | "deviceDisplayColorOpacity" | "deviceDisplayOpacity" | "deviceDisplaySpriteSheetUploadStart" | "deviceDisplaySpriteSheetUploadProgress" | "deviceDisplaySpriteSheetUploadComplete" | "deviceDisplayDraw" | "deviceGetLedInformation" | "deviceSetLed" | "deviceSmp" | "deviceDfuButtonless" | "deviceLegacyDfuControl" | "deviceLegacyDfuVersion" | "deviceFirmwareImages" | "deviceFirmwareUploadProgress" | "deviceFirmwareStatus" | "deviceGetEnableWifiConnection" | "device*" | "rightDisplayContextState" | "rightPressureAutoRangeEnabled" | "rightPressureAutoRangeDisabled" | "rightPressureAutoRange" | "rightPressureMotionAutoRangeEnabled" | "rightPressureMotionAutoRangeDisabled" | "rightPressureMotionAutoRange" | "rightIsRecordingPressureCalibrationData" | "rightPressureCalibrationDataRecordStart" | "rightPressureCalibrationDataRecordStop" | "rightPressureCalibrationDataRecordingProgress" | "rightIsTrainingPressureCalibration" | "rightPressureCalibrationTrainStart" | "rightPressureCalibrationTrainEnd" | "rightPressureCalibrationTrainProgress" | "rightCalibratedPressureModel" | "rightPressure" | "rightAcceleration" | "rightGravity" | "rightLinearAcceleration" | "rightGyroscope" | "rightMagnetometer" | "rightGameRotation" | "rightRotation" | "rightOrientation" | "rightActivity" | "rightStepCounter" | "rightStepDetector" | "rightDeviceOrientation" | "rightTapDetector" | "rightGameRotatedLinearAcceleration" | "rightRotatedLinearAcceleration" | "rightGameRotatedGyroscope" | "rightRotatedGyroscope" | "rightGameRotatedMagnetometer" | "rightRotatedMagnetometer" | "rightTiltCompensatedGameRotatedGyroscope" | "rightTiltCompensatedRotatedGyroscope" | "rightTiltCompensatedGameRotatedLinearAcceleration" | "rightTiltCompensatedRotatedLinearAcceleration" | "rightTiltCompensatedGameRotatedMagnetometer" | "rightTiltCompensatedRotatedMagnetometer" | "rightPpgGreen" | "rightPpgRed" | "rightPpgIr" | "rightPpgHeartRate" | "rightPpgPulseInterval" | "rightPpgSpo2" | "rightPpgSpo2R" | "rightPpgIsWearing" | "rightPpgGreenPerfusion" | "rightPpgRedPerfusion" | "rightPpgIrPerfusion" | "rightBarometer" | "rightButtons" | "rightNumberOfButtons" | "rightButton" | "rightButtonDown" | "rightButtonUp" | "rightTouches" | "rightNumberOfTouches" | "rightTouch" | "rightTouchDown" | "rightTouchUp" | "rightSwitches" | "rightNumberOfSwitches" | "rightSwitch" | "rightSwitchDown" | "rightSwitchUp" | "rightCameraStatus" | "rightGetCameraConfiguration" | "rightCameraImageProgress" | "rightCameraImage" | "rightCameraImageIncomplete" | "rightIsRecordingCamera" | "rightStartRecordingCamera" | "rightStopRecordingCamera" | "rightCameraRecording" | "rightAutoPicture" | "rightMicrophoneStatus" | "rightGetMicrophoneConfiguration" | "rightMicrophoneData" | "rightIsRecordingMicrophone" | "rightStartRecordingMicrophone" | "rightStopRecordingMicrophone" | "rightMicrophoneRecording" | "rightLight" | "rightTemperature" | "rightTrackpadBitmaps" | "rightTrackpadTouches" | "rightTrackpadTouchMovements" | "rightTrackpadTouchPositions" | "rightTrackpadGestures" | "rightTrackpadTouchStrengths" | "rightTrackpadTouchAreas" | "rightTrackpadHeatmaps" | "rightTrackpadsInformation" | "rightTrackpadBitmap" | "rightTrackpadTouch" | "rightTrackpadTouchMovement" | "rightTrackpadTouchPosition" | "rightTrackpadGesture" | "rightTrackpadTouchStrength" | "rightTrackpadTouchArea" | "rightTrackpadHeatmap" | "rightTrackpadInformation" | "rightTrackpadTouchDown" | "rightTrackpadTouchUp" | "rightTrackpadTap" | "rightTrackpadSwipe" | "rightTrackpadSwipeLeft" | "rightTrackpadSwipeRight" | "rightTrackpadSwipeUp" | "rightTrackpadSwipeDown" | "rightSensorData" | "rightIsLast" | "rightGetSensorConfiguration" | "rightGetTfliteName" | "rightGetTfliteTask" | "rightGetTfliteSampleRate" | "rightGetTfliteSensorTypes" | "rightTfliteIsReady" | "rightGetTfliteCaptureDelay" | "rightGetTfliteThreshold" | "rightGetTfliteInferencingEnabled" | "rightTfliteInference" | "rightIsConnected" | "rightConnectionMessage" | "rightNotConnected" | "rightConnecting" | "rightConnected" | "rightDisconnecting" | "rightConnectionStatus" | "rightBatteryLevel" | "rightIsCharging" | "rightGetBatteryCurrent" | "rightGetMtu" | "rightGetId" | "rightGetName" | "rightGetType" | "rightGetCurrentTime" | "rightManufacturerName" | "rightModelNumber" | "rightHardwareRevision" | "rightFirmwareRevision" | "rightSoftwareRevision" | "rightPnpId" | "rightSerialNumber" | "rightDeviceInformation" | "rightGetFileTypes" | "rightMaxFileLength" | "rightGetFileType" | "rightGetFileLength" | "rightGetFileChecksum" | "rightFileTransferStatus" | "rightGetFileBlock" | "rightFileBytesTransferred" | "rightFileTransferProgress" | "rightFileTransferComplete" | "rightFileReceived" | "rightFileSent" | "rightIsWifiAvailable" | "rightGetWifiSSID" | "rightGetWifiPassword" | "rightIsWifiConnected" | "rightIpAddress" | "rightIsDisplayAvailable" | "rightDisplayStatus" | "rightDisplayInformation" | "rightGetDisplayBrightness" | "rightDisplayContextCommands" | "rightDisplayReady" | "rightGetDisplaySpriteSheetName" | "rightDisplayColor" | "rightDisplayColorOpacity" | "rightDisplayOpacity" | "rightDisplaySpriteSheetUploadStart" | "rightDisplaySpriteSheetUploadProgress" | "rightDisplaySpriteSheetUploadComplete" | "rightDisplayDraw" | "rightGetLedInformation" | "rightSetLed" | "rightSmp" | "rightDfuButtonless" | "rightLegacyDfuControl" | "rightLegacyDfuVersion" | "rightFirmwareImages" | "rightFirmwareUploadProgress" | "rightFirmwareStatus" | "rightGetEnableWifiConnection" | "leftDisplayContextState" | "leftPressureAutoRangeEnabled" | "leftPressureAutoRangeDisabled" | "leftPressureAutoRange" | "leftPressureMotionAutoRangeEnabled" | "leftPressureMotionAutoRangeDisabled" | "leftPressureMotionAutoRange" | "leftIsRecordingPressureCalibrationData" | "leftPressureCalibrationDataRecordStart" | "leftPressureCalibrationDataRecordStop" | "leftPressureCalibrationDataRecordingProgress" | "leftIsTrainingPressureCalibration" | "leftPressureCalibrationTrainStart" | "leftPressureCalibrationTrainEnd" | "leftPressureCalibrationTrainProgress" | "leftCalibratedPressureModel" | "leftPressure" | "leftAcceleration" | "leftGravity" | "leftLinearAcceleration" | "leftGyroscope" | "leftMagnetometer" | "leftGameRotation" | "leftRotation" | "leftOrientation" | "leftActivity" | "leftStepCounter" | "leftStepDetector" | "leftDeviceOrientation" | "leftTapDetector" | "leftGameRotatedLinearAcceleration" | "leftRotatedLinearAcceleration" | "leftGameRotatedGyroscope" | "leftRotatedGyroscope" | "leftGameRotatedMagnetometer" | "leftRotatedMagnetometer" | "leftTiltCompensatedGameRotatedGyroscope" | "leftTiltCompensatedRotatedGyroscope" | "leftTiltCompensatedGameRotatedLinearAcceleration" | "leftTiltCompensatedRotatedLinearAcceleration" | "leftTiltCompensatedGameRotatedMagnetometer" | "leftTiltCompensatedRotatedMagnetometer" | "leftPpgGreen" | "leftPpgRed" | "leftPpgIr" | "leftPpgHeartRate" | "leftPpgPulseInterval" | "leftPpgSpo2" | "leftPpgSpo2R" | "leftPpgIsWearing" | "leftPpgGreenPerfusion" | "leftPpgRedPerfusion" | "leftPpgIrPerfusion" | "leftBarometer" | "leftButtons" | "leftNumberOfButtons" | "leftButton" | "leftButtonDown" | "leftButtonUp" | "leftTouches" | "leftNumberOfTouches" | "leftTouch" | "leftTouchDown" | "leftTouchUp" | "leftSwitches" | "leftNumberOfSwitches" | "leftSwitch" | "leftSwitchDown" | "leftSwitchUp" | "leftCameraStatus" | "leftGetCameraConfiguration" | "leftCameraImageProgress" | "leftCameraImage" | "leftCameraImageIncomplete" | "leftIsRecordingCamera" | "leftStartRecordingCamera" | "leftStopRecordingCamera" | "leftCameraRecording" | "leftAutoPicture" | "leftMicrophoneStatus" | "leftGetMicrophoneConfiguration" | "leftMicrophoneData" | "leftIsRecordingMicrophone" | "leftStartRecordingMicrophone" | "leftStopRecordingMicrophone" | "leftMicrophoneRecording" | "leftLight" | "leftTemperature" | "leftTrackpadBitmaps" | "leftTrackpadTouches" | "leftTrackpadTouchMovements" | "leftTrackpadTouchPositions" | "leftTrackpadGestures" | "leftTrackpadTouchStrengths" | "leftTrackpadTouchAreas" | "leftTrackpadHeatmaps" | "leftTrackpadsInformation" | "leftTrackpadBitmap" | "leftTrackpadTouch" | "leftTrackpadTouchMovement" | "leftTrackpadTouchPosition" | "leftTrackpadGesture" | "leftTrackpadTouchStrength" | "leftTrackpadTouchArea" | "leftTrackpadHeatmap" | "leftTrackpadInformation" | "leftTrackpadTouchDown" | "leftTrackpadTouchUp" | "leftTrackpadTap" | "leftTrackpadSwipe" | "leftTrackpadSwipeLeft" | "leftTrackpadSwipeRight" | "leftTrackpadSwipeUp" | "leftTrackpadSwipeDown" | "leftSensorData" | "leftIsLast" | "leftGetSensorConfiguration" | "leftGetTfliteName" | "leftGetTfliteTask" | "leftGetTfliteSampleRate" | "leftGetTfliteSensorTypes" | "leftTfliteIsReady" | "leftGetTfliteCaptureDelay" | "leftGetTfliteThreshold" | "leftGetTfliteInferencingEnabled" | "leftTfliteInference" | "leftIsConnected" | "leftConnectionMessage" | "leftNotConnected" | "leftConnecting" | "leftConnected" | "leftDisconnecting" | "leftConnectionStatus" | "leftBatteryLevel" | "leftIsCharging" | "leftGetBatteryCurrent" | "leftGetMtu" | "leftGetId" | "leftGetName" | "leftGetType" | "leftGetCurrentTime" | "leftManufacturerName" | "leftModelNumber" | "leftHardwareRevision" | "leftFirmwareRevision" | "leftSoftwareRevision" | "leftPnpId" | "leftSerialNumber" | "leftDeviceInformation" | "leftGetFileTypes" | "leftMaxFileLength" | "leftGetFileType" | "leftGetFileLength" | "leftGetFileChecksum" | "leftFileTransferStatus" | "leftGetFileBlock" | "leftFileBytesTransferred" | "leftFileTransferProgress" | "leftFileTransferComplete" | "leftFileReceived" | "leftFileSent" | "leftIsWifiAvailable" | "leftGetWifiSSID" | "leftGetWifiPassword" | "leftIsWifiConnected" | "leftIpAddress" | "leftIsDisplayAvailable" | "leftDisplayStatus" | "leftDisplayInformation" | "leftGetDisplayBrightness" | "leftDisplayContextCommands" | "leftDisplayReady" | "leftGetDisplaySpriteSheetName" | "leftDisplayColor" | "leftDisplayColorOpacity" | "leftDisplayOpacity" | "leftDisplaySpriteSheetUploadStart" | "leftDisplaySpriteSheetUploadProgress" | "leftDisplaySpriteSheetUploadComplete" | "leftDisplayDraw" | "leftGetLedInformation" | "leftSetLed" | "leftSmp" | "leftDfuButtonless" | "leftLegacyDfuControl" | "leftLegacyDfuVersion" | "leftFirmwareImages" | "leftFirmwareUploadProgress" | "leftFirmwareStatus" | "leftGetEnableWifiConnection">(type: T) => void;
    get removeAllEventListeners(): () => void;
    get left(): Device | undefined;
    get right(): Device | undefined;
    get isConnected(): boolean;
    get isPartiallyConnected(): boolean;
    get isHalfConnected(): boolean;
    assignDevice(device: Device): Device | undefined;
    setSensorConfiguration(sensorConfiguration: SensorConfiguration): Promise<void>;
    resetPressureRange(resetSides?: boolean): void;
    setPressureAutoRange(newPressureAutoRange: boolean): void;
    togglePressureAutoRange(): void;
    setPressureMotionAutoRange(newPressureMotionAutoRange: boolean): void;
    togglePressureMotionAutoRange(): void;
    triggerVibration(vibrationConfigurations: VibrationConfiguration[], sendImmediately?: boolean): Promise<PromiseSettledResult<void | undefined>[]>;
    static get insoles(): DevicePair;
    static get gloves(): DevicePair;
    static get rings(): DevicePair;
}

type BoundGenericEventListeners = {
    [eventType: string]: Function | Function[];
};
declare function addEventListeners(target: any, boundEventListeners: BoundGenericEventListeners, options?: AddEventListenerOptions): void;
declare function removeEventListeners(target: any, boundEventListeners: BoundGenericEventListeners): void;

declare function throttle<T extends (...args: any[]) => void>(fn: T, interval: number, trailing?: boolean): (...args: Parameters<T>) => void;
declare function debounce<T extends (...args: any[]) => void>(fn: T, interval: number, callImmediately?: boolean): (...args: Parameters<T>) => void;

/** zip files start with "PK\x03\x04" */
declare function isZip(data: ArrayBuffer | Uint8Array): boolean;
/**
 * Parse a Nordic DFU package (.zip with a manifest.json, .bin and .dat files), as made by
 * - nrfutil pkg generate (Secure DFU), e.g. tools/bcl603/izefia_dfu.py
 * - adafruit-nrfutil dfu genpkg (Legacy DFU), e.g. PlatformIO's firmware.zip for Adafruit nRF52 boards
 */
declare function parseDfuPackage(data: ArrayBuffer | Uint8Array): DfuPackage;

interface DfuTransferOptions {
    onProgress?: DfuProgressCallback;
    signal?: AbortSignal;
    /**
     * flow control: the bootloader confirms every this many packets (default 12 for dfu, 10 for legacyDfu).
     * Lowered automatically if packets get dropped
     */
    packetReceiptNotificationInterval?: number;
    /** dfu only: milliseconds to wait after creating each data object before sending it (default 300) */
    dataObjectPreparationDelay?: number;
}
interface UploadDfuFirmwareOptions extends DfuTransferOptions {
    /** defaults to Web Bluetooth in the browser, noble in Node.js */
    transport?: DfuTransport;
}
/**
 * Upload a DFU package (.zip) to a device that's already in its bootloader (e.g. "DfuTarg"),
 * like after an interrupted update.
 * In the browser, call this from a user gesture (it shows the Bluetooth chooser).
 * In Node.js, it scans for the first bootloader it finds.
 */
declare function uploadDfuFirmware(file: FileLike | DfuPackage, options?: UploadDfuFirmwareOptions): Promise<void>;

interface EspAppImageInfo {
    chipId: number;
    /** e.g. "ESP32-S3" */
    chip: string;
    version: string;
    projectName: string;
    /**
     * time and date from the app description, e.g. "14:02:03 Dec 14 2026".
     * Arduino builds embed when the Arduino core was built, not the sketch
     */
    buildTime: string;
    idfVersion: string;
}
/** returns undefined if it isn't an ESP32 app image (e.g. a merged or bootloader image, or a .zip) */
declare function parseEspAppImage(data: ArrayBuffer | Uint8Array): EspAppImageInfo | undefined;
declare function isEspAppImage(data: ArrayBuffer | Uint8Array): boolean;
interface ExtractedEspAppImage {
    /** the app image to send */
    image: Uint8Array;
    info: EspAppImageInfo;
    /** where the app was in the file (0 unless it's a merged image) */
    offset: number;
    isMerged: boolean;
}
/**
 * Get the app image from an app .bin (returned as is) or a merged image (bootloader + partition table + app).
 * Returns undefined if there's no app image in it.
 */
declare function extractEspAppImage(data: ArrayBuffer | Uint8Array): ExtractedEspAppImage | undefined;

declare const EventUtils: {
    addEventListeners: typeof addEventListeners;
    removeEventListeners: typeof removeEventListeners;
};

declare const ThrottleUtils: {
    throttle: typeof throttle;
    debounce: typeof debounce;
};

export { BaseScanner, BluetoothConnectionManager, bluetoothUUIDs_d as BluetoothUUIDs, _default$b as BroadcastClient, _default$7 as BroadcastManager, _default$6 as BroadcastServer, BuildTime, CameraCommands, CameraConfigurationTypes, CenterOfPressureModel, ChargingStatuses, _default$4 as ClientManager, Clients, ConnectionEventTypes, ConnectionManagers, ConnectionMessageTypes, ConnectionStatuses, ContinuousSensorTypes, DefaultGuardManagerOptions, DefaultIncompleteImageTimeout, DefaultNumberOfDisplayColors, DefaultNumberOfPressureSensors, Device, DeviceEventTypes, _default$a as DeviceManager, DevicePair, DevicePairTypes, DeviceTypes, DfuTypes, DiscoveredDevice, DisplayAlignments, DisplayBezierCurveTypes, DisplayCanvasHelper, _default as DisplayCanvasHelperManager, DisplayContextCommandTypes, DisplayDirections, DisplayFillRules, DisplayPixelDepths, DisplaySegmentCaps, DisplaySimulatedLatencyPresets, DisplaySpriteContextCommandTypes, environment_d as Environment, EventUtils, FileTransferDirections, FileTypes, FirmwareStatuses, FirmwareUpdateTypes, GuardManager, LedTypes, LedValueTypes, MaxNameLength, MaxNumberOfVibrationWaveformEffectSegments, MaxNumberOfVibrationWaveformSegments, MaxSensorRate, MaxSpriteSheetNameLength, MaxVibrationWaveformEffectSegmentDelay, MaxVibrationWaveformEffectSegmentLoopCount, MaxVibrationWaveformEffectSequenceLoopCount, MaxVibrationWaveformSegmentDuration, MaxWifiPasswordLength, MaxWifiSSIDLength, MicrophoneBitDepths, MicrophoneCommands, MicrophoneConfigurationTypes, MicrophoneConfigurationValues, MicrophoneSampleRates, MinNameLength, MinSpriteSheetNameLength, MinWifiPasswordLength, MinWifiSSIDLength, _default$d as NullScanner, PubSubChannel, _default$3 as PubSubManager, RangeHelper, RangeHelper2, _default$2 as ScannerManager, SensorRateStep, SensorTypes, _default$5 as ServerManager, Servers, Sides, TfliteSensorTypes, TfliteTasks, ThrottleUtils, Timer, TxRxMessageTypes, Version, VibrationLocations, VibrationTypes, VibrationWaveformEffects, WebBluetoothDfuTransport, WebSocketClient, _default$c as WindowClient, _default$1 as WindowManagerClient, _default$9 as WindowManagerServer, _default$8 as WindowServer, canvasToBitmaps, canvasToSprite, canvasToSpriteSheet, compressLz4Frame, concatenateArrayBuffers, createCanvas, decompressLz4Frame, displayCurveTypeToNumberOfControlPoints, englishRegex, extractEspAppImage, fontToSpriteSheet, getFontMaxHeight, getFontMetrics, getFontUnicodeRange, getMaxSpriteSheetSize, getMissingSpriteCharacters, getSpriteLinesRangeRects, getSpriteLinesRuns, getSvgStringFromDataUrl, getTensorFlowModel, hexToRGB, imageToBitmaps, imageToSprite, imageToSpriteSheet, intersectWireframes, isEspAppImage, isLz4Frame, isTensorFlowAvailable, isTensorFlowModelAvailable, isValidSVG, isWireframePolygon, isZip, listTensorflowModels, loadImage, maxDisplayScale, mergeWireframes, parseDfuPackage, parseEspAppImage, parseFont, pixelDepthToNumberOfColors, projectColor, quantizeImage, quantizePixels, resizeAndQuantizeImage, resizeImage, rgbToHex, setAllConsoleLevelFlags, setConsoleLevelFlagsForType, setConsoleOptions, setHarfBuzzUrl, simplifyCurves, simplifyPoints, simplifyPointsAsCubicCurveControlPoints, stringToSpriteLines, stringToSpriteLinesWithRanges, stringToSprites, svgToDisplayContextCommands, svgToSprite, svgToSpriteSheet, textToSpriteLines, textToSpriteLinesWithRanges, textToSprites, uploadDfuFirmware, wait, wildcardEventType };
export type { BoundDeviceEventListeners, BoundDeviceManagerEventListeners, BoundDevicePairEventListeners, BoundServerEventListeners, BroadcastManagerClient, BroadcastRole, CameraCommand, CameraConfiguration, CameraConfigurationType, CameraImageIncomplete, CanvasToBitmapsOptions, CanvasToSpriteOptions, CanvasToSpriteSheetOptions, CenterOfPressure, ChargingStatus, Client, ConnectionEventType, ConnectionManager, ConnectionManagerConnectOptions, ConnectionMessageType, ConnectionStatus, ConsoleOptions, ContinuousSensorType, DeviceEvent, DeviceEventListenerMap, DeviceEventMap, DeviceEventType, DeviceInformation, DeviceManagerEvent, DeviceManagerEventListenerMap, DeviceManagerEventMap, DevicePairEvent, DevicePairEventListenerMap, DevicePairEventMap, DevicePairType, DeviceType, DfuImage, DfuImageType, DfuPackage, DfuProgress, DfuTransport, DfuType, DiscoveredDeviceMetadata, DisplayAlignment, DisplayBezierCurveType, DisplayBitmap, DisplayBitmapColorPair, DisplayCanvasHelperEvent, DisplayCanvasHelperEventListenerMap, DisplayCanvasHelperEventMap, DisplayCanvasHelperManagerEvent, DisplayCanvasHelperManagerEventListenerMap, DisplayCanvasHelperManagerEventMap, DisplayColorRGB, DisplayColorRGBOrString, DisplayContextCommand, DisplayContextCommandType, DisplayDirection, DisplayFillRule, DisplayImageOptions, DisplayImageSize, DisplayManagerInterface, DisplaySegmentCap, DisplaySimulatedLatency, DisplaySimulatedLatencyPreset, DisplaySize, DisplaySprite, DisplaySpriteAttachOp, DisplaySpriteColorPair, DisplaySpriteContextCommandType, DisplaySpriteLine, DisplaySpriteLineEntry, DisplaySpriteLineRun, DisplaySpriteLines, DisplaySpriteLinesRanges, DisplaySpriteOffset, DisplaySpriteOp, DisplaySpriteRange, DisplaySpriteRangeRect, DisplaySpriteSheet, DisplaySpriteSheetKerning, DisplaySpriteSheetMetrics, DisplaySpriteSheetPalette, DisplaySpriteShiftOp, DisplaySpriteSubLine, DisplaySpritesHighlight, DisplayWireframe, DisplayWireframeEdge, DitherMode, DrawSpriteTextOptions, DrawSpritesStringOptions, EspAppImageInfo, Euler, EventDispatcherOptions, ExtractedEspAppImage, FileTransferDirection, FileType, FirmwareImage, FirmwareStatus, FirmwareUpdateType, FirmwareUploadOptions, FontMetrics, FontSource, FontToSpriteSheetOptions, Guard, GuardManagerObject, GuardManagerOptions, ImageToBitmapsOptions, ImageToSpriteOptions, ImageToSpriteSheetOptions, Led, LedBrightnessConfiguration, LedColorConfiguration, LedConfiguration, LedType, LedValue, LedValueType, LocalStorageDeviceInformation, MicrophoneBitDepth, MicrophoneCommand, MicrophoneConfiguration, MicrophoneConfigurationType, MicrophoneSampleRate, ParseSvgOptions, PressureData, PressureSensorPosition, PressureSensorValue, PubSubEvent, PubSubEventMessage, PubSubListener, PubSubPeerOrType, QuantizeImageOptions, QuantizePixelsOptions, Quaternion, Range, ResizeImageOptions, ScannerLike, SensorConfiguration, SensorType, Server, ServerClient, ServerEvent, ServerEventDispatcher, ServerEventDispatcherTypes, ServerEventListenerMap, ServerEventMap, Side, SvgRenderMode, SvgRenderOptions, SvgToDisplayContextCommandsOptions, SvgToSpriteOptions, SvgToSpriteSheetOptions, TfliteFileConfiguration, TfliteSensorType, TfliteTask, TxRxMessageType, UploadDfuFirmwareOptions, Vector2, Vector3, VibrationConfiguration, VibrationLocation, VibrationType, VibrationWaveformConfiguration, VibrationWaveformEffect, VibrationWaveformEffectConfiguration, VibrationWaveformEffectSegment, VibrationWaveformSegment, WildcardEventType, WindowManagerServerClient };
