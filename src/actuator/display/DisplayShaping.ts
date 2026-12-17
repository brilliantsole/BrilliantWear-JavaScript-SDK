// Text shaping with HarfBuzz (harfbuzzjs), used when building sprite sheets for scripts whose letters change
// shape with their neighbors (Arabic joining). It's loaded only when a sheet needs it: in the browser from a CDN
// (or setHarfBuzzUrl), in Node from the "harfbuzzjs" package. Without it, opentype.js does what it can.

import { createConsole } from "../../utils/Console.ts";
import { isInNode } from "../../utils/environment.ts";
import type { Font } from "opentype.js";

const _console = createConsole("DisplayShaping", { log: false });

// LOADING

export const defaultHarfBuzzUrl =
  "https://cdn.jsdelivr.net/npm/harfbuzzjs@1.6.4/dist/index.mjs";
let harfBuzzUrl = defaultHarfBuzzUrl;
let harfBuzzPromise: Promise<any | undefined> | undefined;

/**
 * Where the browser loads HarfBuzz from: harfbuzzjs's dist/index.mjs, with harfbuzz.js and harfbuzz.wasm next to
 * it (eg to self-host it). Node uses the "harfbuzzjs" package instead
 */
export function setHarfBuzzUrl(url: string) {
  harfBuzzUrl = url;
  harfBuzzPromise = undefined;
}
export function getHarfBuzzUrl() {
  return harfBuzzUrl;
}

/** harfbuzzjs's module, loaded once (undefined if it can't be loaded) */
export function loadHarfBuzz(): Promise<any | undefined> {
  harfBuzzPromise ??= (async () => {
    const specifier = isInNode ? "harfbuzzjs" : harfBuzzUrl;
    try {
      // a variable, so bundlers leave it as a runtime import
      const hb = await import(/* @vite-ignore */ /* webpackIgnore: true */ specifier);
      _console.log("loaded HarfBuzz", specifier);
      return hb;
    } catch (error) {
      _console.warn(
        `couldn't load HarfBuzz from "${specifier}" (${(error as Error).message}): letters that join (Arabic) may be drawn separately` +
          (isInNode ? ` - install it with "npm i harfbuzzjs"` : ""),
      );
      return undefined;
    }
  })();
  return harfBuzzPromise;
}

// FONT DATA
// HarfBuzz reads the font file itself, so parseFont keeps each font's bytes

const fontData = new WeakMap<Font, ArrayBuffer>();
/** the font file a Font was parsed from (parseFont does this) */
export function setFontData(font: Font, arrayBuffer: ArrayBuffer) {
  fontData.set(font, arrayBuffer);
}
export function getFontData(font: Font) {
  return fontData.get(font);
}

/** WOFF (1) -> TrueType/OpenType bytes: HarfBuzz doesn't read WOFF */
async function woffToSfnt(arrayBuffer: ArrayBuffer) {
  const view = new DataView(arrayBuffer);
  const flavor = view.getUint32(4);
  const numberOfTables = view.getUint16(12);
  const tables: { tag: number; checksum: number; data: Uint8Array }[] = [];
  for (let i = 0; i < numberOfTables; i++) {
    const entry = 44 + i * 20;
    const tag = view.getUint32(entry);
    const offset = view.getUint32(entry + 4);
    const compressedLength = view.getUint32(entry + 8);
    const length = view.getUint32(entry + 12);
    const checksum = view.getUint32(entry + 16);
    let data = new Uint8Array(arrayBuffer, offset, compressedLength);
    if (compressedLength < length) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate"));
      data = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    tables.push({ tag, checksum, data });
  }
  const headerLength = 12 + 16 * numberOfTables;
  const padded = (length: number) => (length + 3) & ~3;
  const totalLength = tables.reduce((sum, { data }) => sum + padded(data.length), headerLength);
  const output = new Uint8Array(totalLength);
  const outputView = new DataView(output.buffer);
  outputView.setUint32(0, flavor);
  outputView.setUint16(4, numberOfTables);
  let tableOffset = headerLength;
  tables.forEach(({ tag, checksum, data }, i) => {
    const entry = 12 + i * 16;
    outputView.setUint32(entry, tag);
    outputView.setUint32(entry + 4, checksum);
    outputView.setUint32(entry + 8, tableOffset);
    outputView.setUint32(entry + 12, data.length);
    output.set(data, tableOffset);
    tableOffset += padded(data.length);
  });
  return output.buffer;
}

const hbFonts = new WeakMap<Font, Promise<any | undefined>>();
/** a HarfBuzz font for an opentype.js Font (undefined without its bytes or HarfBuzz) */
function getHarfBuzzFont(font: Font) {
  let promise = hbFonts.get(font);
  if (!promise) {
    promise = (async () => {
      let data = getFontData(font);
      if (!data) {
        return undefined;
      }
      const hb = await loadHarfBuzz();
      if (!hb) {
        return undefined;
      }
      const signature = new DataView(data).getUint32(0);
      if (signature == 0x774f4646) {
        data = await woffToSfnt(data); // "wOFF"
      }
      try {
        return new hb.Font(new hb.Face(new hb.Blob(data)));
      } catch (error) {
        _console.warn("HarfBuzz couldn't read the font", error);
        return undefined;
      }
    })();
    hbFonts.set(font, promise);
  }
  return promise;
}

// SHAPING

/** a glyph placed in a shaped run, in font units (y up), from the run's left edge */
export type DisplayShapedGlyph = { glyphIndex: number; x: number; y: number };
export type DisplayShapedRun = {
  glyphs: DisplayShapedGlyph[];
  /** font units */
  advance: number;
};

/** whether HarfBuzz can shape this font (it was parsed with parseFont, and HarfBuzz loads) */
export async function canShapeFont(font: Font) {
  return (await getHarfBuzzFont(font)) != undefined;
}

/**
 * Shapes `text` like a browser would (contextual forms, ligatures, marks) and returns the glyphs of the characters
 * from `start` to `end` (UTF-16 indices), eg a letter's medial form from "ـبـ". Undefined without HarfBuzz
 */
export async function shapeRange(
  font: Font,
  text: string,
  start: number,
  end: number,
): Promise<DisplayShapedRun | undefined> {
  const hbFont = await getHarfBuzzFont(font);
  if (!hbFont) {
    return undefined;
  }
  const hb = (await loadHarfBuzz())!;
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  hb.shape(hbFont, buffer);
  const infos: { codepoint: number; cluster: number }[] = buffer.getGlyphInfos();
  const positions: {
    xAdvance: number;
    xOffset: number;
    yOffset: number;
  }[] = buffer.getGlyphPositions();

  // glyphs come in visual order (left to right): pen positions add up from the left
  let penX = 0;
  let left: number | undefined;
  let advance = 0;
  const glyphs: DisplayShapedGlyph[] = [];
  infos.forEach(({ codepoint, cluster }, i) => {
    const { xAdvance, xOffset, yOffset } = positions[i];
    if (cluster >= start && cluster < end) {
      left ??= penX;
      glyphs.push({ glyphIndex: codepoint, x: penX + xOffset, y: yOffset });
      advance += xAdvance;
    }
    penX += xAdvance;
  });
  if (glyphs.length == 0 || glyphs.some(({ glyphIndex }) => glyphIndex == 0)) {
    return undefined; // the font doesn't have it
  }
  glyphs.forEach((glyph) => (glyph.x -= left!));
  return { glyphs, advance };
}
