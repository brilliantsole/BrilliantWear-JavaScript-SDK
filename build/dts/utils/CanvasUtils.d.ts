/**
 * A canvas with a 2D context (getContext("2d"), getImageData...), in a browser, a worker, or Node (with
 * @napi-rs/canvas installed). Typed as a <canvas> for convenience: only use what all three have
 */
export declare function createCanvas(width?: number, height?: number): Promise<HTMLCanvasElement>;
/**
 * createCanvas without waiting: in browsers and workers, or in Node once @napi-rs/canvas is loaded (any awaited
 * createCanvas or loadImage loads it)
 */
export declare function createCanvasSync(width?: number, height?: number): HTMLCanvasElement;
/**
 * An image to draw on a canvas (eg to turn into a bitmap), from a URL, a file's bytes or a Blob: an ImageBitmap in
 * browsers and workers, an @napi-rs/canvas Image in Node (where a URL can also be a file path)
 */
export declare function loadImage(source: string | URL | ArrayBuffer | Uint8Array | Blob): Promise<CanvasImageSource>;
