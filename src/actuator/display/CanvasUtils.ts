// A 2D canvas wherever the SDK runs: a <canvas> in browsers, an OffscreenCanvas in workers (and Deno), and
// @napi-rs/canvas in Node (an optional dependency, loaded only when a canvas is needed there, eg to build a bitmap
// sprite sheet).

import { createLogger } from "../../utils/Logger.ts";
import { isInNode } from "../../utils/environment.ts";

const logger = createLogger("CanvasUtils", { log: false });

const nodeCanvasPackage = "@napi-rs/canvas";
let nodeCanvasModulePromise: Promise<any> | undefined;
/** @napi-rs/canvas, once loaded (so createCanvasSync can use it) */
let nodeCanvasModule: any;
function loadNodeCanvas() {
  nodeCanvasModulePromise ??= (async () => {
    try {
      // a variable, so bundlers leave it as a runtime import
      const specifier = nodeCanvasPackage;
      nodeCanvasModule = await import(/* @vite-ignore */ /* webpackIgnore: true */ specifier);
      return nodeCanvasModule;
    } catch (error) {
      nodeCanvasModulePromise = undefined; // try again (eg after installing it)
      throw new Error(
        `a canvas is needed for this in Node (eg render: "bitmap" sprite sheets): install it with "npm i ${nodeCanvasPackage}" (${(error as Error).message})`,
      );
    }
  })();
  return nodeCanvasModulePromise;
}

/**
 * A canvas with a 2D context (getContext("2d"), getImageData...), in a browser, a worker, or Node (with
 * @napi-rs/canvas installed). Typed as a <canvas> for convenience: only use what all three have
 */
export async function createCanvas(width = 300, height = 150): Promise<HTMLCanvasElement> {
  if (typeof document != "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas != "undefined") {
    return new OffscreenCanvas(width, height) as unknown as HTMLCanvasElement;
  }
  if (isInNode) {
    const { createCanvas } = await loadNodeCanvas();
    logger.log("using @napi-rs/canvas");
    return createCanvas(width, height);
  }
  throw new Error("no canvas available in this environment");
}

/**
 * createCanvas without waiting: in browsers and workers, or in Node once @napi-rs/canvas is loaded (any awaited
 * createCanvas or loadImage loads it)
 */
export function createCanvasSync(width = 300, height = 150): HTMLCanvasElement {
  if (typeof document != "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas != "undefined") {
    return new OffscreenCanvas(width, height) as unknown as HTMLCanvasElement;
  }
  if (nodeCanvasModule) {
    return nodeCanvasModule.createCanvas(width, height);
  }
  throw new Error(
    isInNode
      ? `pass a canvas (eg from "await BW.createCanvas()"), or install ${nodeCanvasPackage} and await BW.createCanvas() once first`
      : "no canvas available in this environment",
  );
}

/**
 * An image to draw on a canvas (eg to turn into a bitmap), from a URL, a file's bytes or a Blob: an ImageBitmap in
 * browsers and workers, an @napi-rs/canvas Image in Node (where a URL can also be a file path)
 */
export async function loadImage(source: string | URL | ArrayBuffer | Uint8Array | Blob): Promise<CanvasImageSource> {
  if (isInNode && typeof createImageBitmap == "undefined") {
    const { loadImage } = await loadNodeCanvas();
    if (source instanceof Blob) {
      source = new Uint8Array(await source.arrayBuffer());
    }
    if (source instanceof ArrayBuffer) {
      source = new Uint8Array(source);
    }
    return loadImage(source instanceof URL ? source.href : source);
  }
  let blob: Blob;
  if (source instanceof Blob) {
    blob = source;
  } else if (typeof source == "string" || source instanceof URL) {
    blob = await (await fetch(source)).blob();
  } else {
    blob = new Blob([source as BlobPart]);
  }
  return createImageBitmap(blob);
}
