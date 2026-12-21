// Color quantization in OKLab (a perceptual color space: equal distances look about equally different), for
// reducing images to a display's few colors. Plain JS on RGBA arrays: no canvas, works anywhere.

export type RGB = [number, number, number];

// sRGB (0-255) <-> OKLab (https://bottosson.github.io/posts/oklab/)
const srgbToLinearTable = new Float32Array(256).map((_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
function linearToSrgb(c: number) {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(v * 255)));
}
/** writes OKLab of an sRGB color into out[offset..offset+2] */
function srgbToOklab(r: number, g: number, b: number, out: Float32Array, offset: number) {
  const lr = srgbToLinearTable[r];
  const lg = srgbToLinearTable[g];
  const lb = srgbToLinearTable[b];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  out[offset] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  out[offset + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  out[offset + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
}
function oklabToSrgb(L: number, a: number, b: number): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** the distinct colors of RGBA pixels (alpha ignored), with how often each appears */
function getColorHistogram(rgba: Uint8ClampedArray | Uint8Array) {
  const counts = new Map<number, number>();
  for (let i = 0; i < rgba.length; i += 4) {
    const key = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const keys = [...counts.keys()];
  const weights = new Float64Array(keys.length);
  const lab = new Float32Array(keys.length * 3);
  keys.forEach((key, i) => {
    weights[i] = counts.get(key)!;
    srgbToOklab((key >> 16) & 0xff, (key >> 8) & 0xff, key & 0xff, lab, i * 3);
  });
  return { keys, weights, lab };
}

function distanceSquared(a: Float32Array, ai: number, b: Float32Array, bi: number) {
  const dL = a[ai] - b[bi];
  const da = a[ai + 1] - b[bi + 1];
  const db = a[ai + 2] - b[bi + 2];
  return dL * dL + da * da + db * db;
}
function nearest(lab: Float32Array, li: number, palette: Float32Array, numberOfColors: number) {
  let best = 0;
  let bestDistance = Infinity;
  for (let p = 0; p < numberOfColors; p++) {
    const d = distanceSquared(lab, li, palette, p * 3);
    if (d < bestDistance) {
      // (ties keep the first: duplicate palette colors map to the earlier one)
      bestDistance = d;
      best = p;
    }
  }
  return best;
}

/**
 * Up to numberOfColors colors that best represent these weighted OKLab colors: k-means (seeded with k-means++,
 * deterministically), so the same image always gives the same palette
 */
function buildPalette(
  lab: Float32Array,
  weights: Float64Array,
  numberOfColors: number,
  iterations = 16,
) {
  const count = weights.length;
  const palette = new Float32Array(numberOfColors * 3);
  // a small deterministic random generator (same palette for the same image)
  let seed = 0x2545f491;
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0x100000000;
  };

  // k-means++: the first center is the most common color, then each next one is picked with probability
  // proportional to (weight x distance² to the nearest center so far), favoring colors not yet covered
  let first = 0;
  for (let i = 1; i < count; i++) if (weights[i] > weights[first]) first = i;
  palette.set(lab.subarray(first * 3, first * 3 + 3), 0);
  const nearestDistance = new Float64Array(count).fill(Infinity);
  for (let p = 1; p < numberOfColors; p++) {
    let total = 0;
    for (let i = 0; i < count; i++) {
      const d = distanceSquared(lab, i * 3, palette, (p - 1) * 3);
      if (d < nearestDistance[i]) nearestDistance[i] = d;
      total += nearestDistance[i] * weights[i];
    }
    let target = random() * total;
    let chosen = count - 1;
    for (let i = 0; i < count; i++) {
      target -= nearestDistance[i] * weights[i];
      if (target <= 0) {
        chosen = i;
        break;
      }
    }
    palette.set(lab.subarray(chosen * 3, chosen * 3 + 3), p * 3);
  }

  // k-means: move each center to the (weighted) mean of the colors nearest it
  const assignment = new Uint16Array(count);
  const sums = new Float64Array(numberOfColors * 4);
  for (let iteration = 0; iteration < iterations; iteration++) {
    sums.fill(0);
    let changed = 0;
    for (let i = 0; i < count; i++) {
      const p = nearest(lab, i * 3, palette, numberOfColors);
      if (p != assignment[i]) changed++;
      assignment[i] = p;
      const w = weights[i];
      sums[p * 4] += lab[i * 3] * w;
      sums[p * 4 + 1] += lab[i * 3 + 1] * w;
      sums[p * 4 + 2] += lab[i * 3 + 2] * w;
      sums[p * 4 + 3] += w;
    }
    for (let p = 0; p < numberOfColors; p++) {
      const w = sums[p * 4 + 3];
      if (w > 0) {
        palette[p * 3] = sums[p * 4] / w;
        palette[p * 3 + 1] = sums[p * 4 + 1] / w;
        palette[p * 3 + 2] = sums[p * 4 + 2] / w;
      }
    }
    if (iteration > 0 && changed == 0) break;
  }
  return palette;
}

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

// 8x8 Bayer matrix (built recursively: M(2n) = [[4M, 4M+2], [4M+3, 4M+1]]), as thresholds in [-0.5, 0.5)
const bayer8 = (() => {
  let matrix = [[0]];
  while (matrix.length < 8) {
    const size = matrix.length;
    const next: number[][] = Array.from({ length: size * 2 }, () => new Array(size * 2));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const value = matrix[y][x] * 4;
        next[y][x] = value;
        next[y][x + size] = value + 2;
        next[y + size][x] = value + 3;
        next[y + size][x + size] = value + 1;
      }
    }
    matrix = next;
  }
  return new Float32Array(matrix.flat().map((value) => (value + 0.5) / 64 - 0.5));
})();

// error diffusion kernels: [dx, dy, share of the error]
// (one division per line: several on a line hang the build's comment stripper, which mistakes them for regexes)
const sixteenth = 1 / 16;
const eighth = 1 / 8;
const floydSteinbergKernel: [number, number, number][] = [
  [1, 0, 7 * sixteenth],
  [-1, 1, 3 * sixteenth],
  [0, 1, 5 * sixteenth],
  [1, 1, sixteenth],
];
const atkinsonKernel: [number, number, number][] = [
  [1, 0, eighth],
  [2, 0, eighth],
  [-1, 1, eighth],
  [0, 1, eighth],
  [1, 1, eighth],
  [0, 2, eighth],
];

/** average distance from each palette color to its nearest other one: how far apart its colors are */
function getPaletteSpacing(paletteLab: Float32Array, numberOfColors: number) {
  if (numberOfColors < 2) return 0;
  let total = 0;
  for (let p = 0; p < numberOfColors; p++) {
    let nearestDistance = Infinity;
    for (let q = 0; q < numberOfColors; q++) {
      if (q != p) nearestDistance = Math.min(nearestDistance, distanceSquared(paletteLab, p * 3, paletteLab, q * 3));
    }
    total += Math.sqrt(nearestDistance);
  }
  return total / numberOfColors;
}

/**
 * Reduces RGBA pixels (alpha ignored) to numberOfColors colors, or maps them to the given palette, matching
 * colors in OKLab. An image with numberOfColors or fewer distinct colors keeps them exactly
 */
export function quantizeRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  numberOfColors: number,
  palette?: RGB[],
  width = rgba.length / 4,
  options: QuantizeOptions = {},
): QuantizeResult {
  const { dither = "none", skip, fixedColors = [] } = options;
  const numberOfPixels = rgba.length / 4;

  // colors to build the palette from: all pixels but skipped ones
  let sampled = rgba;
  if (skip) {
    const kept: number[] = [];
    for (let pixel = 0; pixel < numberOfPixels; pixel++) {
      if (!skip[pixel]) kept.push(pixel);
    }
    sampled = new Uint8ClampedArray(kept.length * 4);
    kept.forEach((pixel, i) => sampled.set(rgba.subarray(pixel * 4, pixel * 4 + 4), i * 4));
  }
  const { keys, weights, lab } = getColorHistogram(sampled);

  let paletteRgb: RGB[];
  let paletteLab: Float32Array;
  const fixedLab = new Float32Array(fixedColors.length * 3);
  fixedColors.forEach(([r, g, b], p) => srgbToOklab(r, g, b, fixedLab, p * 3));
  const numberToBuild = numberOfColors - fixedColors.length;
  if (palette) {
    paletteRgb = palette.map((color) => [...color] as RGB);
    paletteLab = new Float32Array(palette.length * 3);
    palette.forEach(([r, g, b], p) => srgbToOklab(r, g, b, paletteLab, p * 3));
  } else if (keys.length <= numberToBuild) {
    // already few enough colors: keep them, most common first
    const order = keys.map((_, i) => i).sort((a, b) => weights[b] - weights[a]);
    paletteRgb = [
      ...fixedColors,
      ...order.map((i): RGB => [(keys[i] >> 16) & 0xff, (keys[i] >> 8) & 0xff, keys[i] & 0xff]),
    ];
    paletteLab = new Float32Array(paletteRgb.length * 3);
    paletteLab.set(fixedLab, 0);
    order.forEach((i, p) => paletteLab.set(lab.subarray(i * 3, i * 3 + 3), (fixedColors.length + p) * 3));
  } else {
    const built = buildPalette(lab, weights, numberToBuild);
    paletteRgb = [...fixedColors];
    paletteLab = new Float32Array(numberOfColors * 3);
    paletteLab.set(fixedLab, 0);
    paletteLab.set(built, fixedColors.length * 3);
    for (let p = 0; p < numberToBuild; p++) {
      paletteRgb.push(oklabToSrgb(built[p * 3], built[p * 3 + 1], built[p * 3 + 2]));
    }
  }
  const paletteSize = paletteRgb.length;
  // dithering picks among the colors we built (or were given), not fixed ones like a transparent background
  const firstDitherColor = palette ? 0 : Math.min(fixedColors.length, paletteSize - 1);

  const indices = new Uint8Array(numberOfPixels);
  if (dither == "none") {
    // each distinct color's nearest palette color, then each pixel's
    const colorIndex = new Map<number, number>();
    const one = new Float32Array(3);
    for (let i = 0, pixel = 0; i < rgba.length; i += 4, pixel++) {
      if (skip?.[pixel]) continue;
      const key = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
      let index = colorIndex.get(key);
      if (index == undefined) {
        srgbToOklab(rgba[i], rgba[i + 1], rgba[i + 2], one, 0);
        index = firstDitherColor + nearest(one, 0, paletteLab.subarray(firstDitherColor * 3), paletteSize - firstDitherColor);
        colorIndex.set(key, index);
      }
      indices[pixel] = index;
    }
    return { palette: paletteRgb, indices };
  }

  // per-pixel OKLab (each distinct color converted once)
  const pixelLab = new Float32Array(numberOfPixels * 3);
  const labCache = new Map<number, number>();
  for (let i = 0, pixel = 0; i < rgba.length; i += 4, pixel++) {
    const key = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
    const cached = labCache.get(key);
    if (cached != undefined) {
      pixelLab.copyWithin(pixel * 3, cached * 3, cached * 3 + 3);
    } else {
      srgbToOklab(rgba[i], rgba[i + 1], rgba[i + 2], pixelLab, pixel * 3);
      labCache.set(key, pixel);
    }
  }
  const choices = paletteLab.subarray(firstDitherColor * 3);
  const numberOfChoices = paletteSize - firstDitherColor;
  const height = Math.ceil(numberOfPixels / width);

  if (dither == "ordered") {
    // nudge each pixel by its Bayer threshold, scaled to how far apart the palette's colors are
    const spacing = getPaletteSpacing(choices, numberOfChoices);
    const nudged = new Float32Array(3);
    for (let pixel = 0; pixel < numberOfPixels; pixel++) {
      if (skip?.[pixel]) continue;
      const x = pixel % width;
      const y = (pixel - x) / width;
      const t = bayer8[(y & 7) * 8 + (x & 7)] * spacing;
      nudged[0] = pixelLab[pixel * 3] + t;
      nudged[1] = pixelLab[pixel * 3 + 1] + t * 0.5;
      nudged[2] = pixelLab[pixel * 3 + 2] + t * 0.5;
      indices[pixel] = firstDitherColor + nearest(nudged, 0, choices, numberOfChoices);
    }
    return { palette: paletteRgb, indices };
  }

  // error diffusion: each pixel's difference from its chosen color is spread to pixels not yet visited
  const kernel = dither == "atkinson" ? atkinsonKernel : floydSteinbergKernel;
  for (let y = 0; y < height; y++) {
    // serpentine: alternate direction each row, so errors don't all drift one way
    const leftToRight = y % 2 == 0;
    for (let step = 0; step < width; step++) {
      const x = leftToRight ? step : width - 1 - step;
      const pixel = y * width + x;
      if (pixel >= numberOfPixels || skip?.[pixel]) continue;
      const choice = nearest(pixelLab, pixel * 3, choices, numberOfChoices);
      indices[pixel] = firstDitherColor + choice;
      const eL = pixelLab[pixel * 3] - choices[choice * 3];
      const eA = pixelLab[pixel * 3 + 1] - choices[choice * 3 + 1];
      const eB = pixelLab[pixel * 3 + 2] - choices[choice * 3 + 2];
      for (const [dx, dy, weight] of kernel) {
        const nx = x + (leftToRight ? dx : -dx);
        const ny = y + dy;
        if (nx < 0 || nx >= width || ny >= height) continue;
        const neighbor = ny * width + nx;
        if (neighbor >= numberOfPixels || skip?.[neighbor]) continue;
        pixelLab[neighbor * 3] += eL * weight;
        pixelLab[neighbor * 3 + 1] += eA * weight;
        pixelLab[neighbor * 3 + 2] += eB * weight;
      }
    }
  }
  return { palette: paletteRgb, indices };
}

/**
 * whether colors are shades of one color, darkest to brightest (eg gray e-ink levels, or greens on green-only
 * glasses): each is the brightest one scaled down, within a little rounding
 */
function areShadesOfOneColor(colors: RGB[]) {
  const brightest = colors.reduce((a, b) => (b[0] + b[1] + b[2] > a[0] + a[1] + a[2] ? b : a));
  const brightestLengthSquared = brightest[0] ** 2 + brightest[1] ** 2 + brightest[2] ** 2;
  if (brightestLengthSquared == 0) {
    return true;
  }
  return colors.every((color) => {
    const k = (color[0] * brightest[0] + color[1] * brightest[1] + color[2] * brightest[2]) / brightestLengthSquared;
    return color.every((channel, index) => Math.abs(channel - k * brightest[index]) <= 16);
  });
}

/**
 * The fixed color a color shows as, on a display that can only show fixedColors (eg e-ink): for shades of one color
 * (gray levels, greens on green-only glasses), the one as bright (so white is the brightest, black the darkest, and
 * red something in between); otherwise the one that looks closest (eg orange is red on black/white/red e-ink)
 */
export function getNearestFixedColor(color: RGB, fixedColors: RGB[]): RGB {
  const lab = new Float32Array(3 * (fixedColors.length + 1));
  srgbToOklab(color[0], color[1], color[2], lab, 0);
  fixedColors.forEach((fixedColor, index) => srgbToOklab(fixedColor[0], fixedColor[1], fixedColor[2], lab, 3 * (index + 1)));
  const byLightness = areShadesOfOneColor(fixedColors);
  let nearestIndex = 0;
  let nearestDistance = Infinity;
  fixedColors.forEach((_, index) => {
    const offset = 3 * (index + 1);
    const distance = byLightness ? Math.abs(lab[offset] - lab[0]) : distanceSquared(lab, 0, lab, offset);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  });
  return fixedColors[nearestIndex];
}
