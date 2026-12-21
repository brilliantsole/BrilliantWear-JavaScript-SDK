import * as BW from "brilliantwear";

window.BW = BW;

/*
  RING WRITE
  ----------
  Thumb handwriting on the ring's trackpad.

  Pipeline:
    1. Stream trackpad touches + positions (+ heatmap) from the ring.
    2. Group samples into strokes (touch down -> up) and strokes into a
       "glyph" (ends after the thumb has been lifted for `letterTimeout` ms).
    3. Featurize a glyph: smooth, resample to a fixed number of points spread
       over the strokes by length, normalize position/scale (keeping aspect),
       add the local writing direction and a pen-down flag.
    4. Recognize with k-nearest-neighbours using dynamic time warping (DTW)
       against every saved sample. Works with a handful of samples per label
       and needs no training step, so you can add samples and test right away.

  Each sample stores the raw position stream, the touch events and the raw
  heatmap frames, so the exported dataset can later train a neural model
  (1D CNN / GRU) on any of the input types.
*/

const $ = (selector) => document.querySelector(selector);
const now = () => performance.now();
const round = (value, factor = 1000) => Math.round(value * factor) / factor;
const makeId = () =>
  crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// SETTINGS

const SETTINGS_KEY = "ring-write-settings";
const defaultSettings = {
  labels: "a b c d e f g h i j k l m n o p q r s t u v w x y z space backspace",
  samplesPerLabel: 5,
  sensorRate: 20,
  source: "position",
  streamHeatmap: true,
  letterTimeout: 450,
  // the pad is narrow (~6 x 25 mm) and thumb letters end up ~3 mm wide, so
  // stretch the pad's x axis before featurizing (also widens the live view)
  xStretch: 3,
  heatmapThreshold: 0.12,
  k: 3,
  rejectDistance: 0,
  rotation: 0,
  flipX: false,
  flipY: false,
  learnFromCorrections: true,
  showGuides: true,
};
const safeParse = (string) => {
  try {
    return JSON.parse(string) ?? {};
  } catch {
    return {};
  }
};
const settings = {
  ...defaultSettings,
  ...safeParse(localStorage.getItem(SETTINGS_KEY)),
};
const saveSettings = () => {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
};

const getLabels = () => [
  ...new Set(settings.labels.split(/[\s,]+/).filter(Boolean)),
];
const displayLabel = (label) =>
  ({ space: "␣", backspace: "⌫", enter: "⏎" })[label] ?? label;

/**
 * @param {string} id
 * @param {keyof typeof defaultSettings} key
 * @param {() => void} [onChange]
 */
function bindSetting(id, key, onChange) {
  const element = document.getElementById(id);
  const isCheckbox = element.type == "checkbox";
  const isNumber = typeof defaultSettings[key] == "number";
  if (isCheckbox) element.checked = settings[key];
  else element.value = settings[key];
  element.addEventListener("change", () => {
    let value = isCheckbox ? element.checked : element.value;
    if (isNumber) value = Number(value);
    settings[key] = value;
    saveSettings();
    onChange?.();
  });
}

// STORAGE (IndexedDB, since heatmap frames make samples too big for localStorage)

const database = await new Promise((resolve, reject) => {
  const request = indexedDB.open("ring-write", 1);
  request.onupgradeneeded = () =>
    request.result.createObjectStore("samples", { keyPath: "id" });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const getStore = (mode) =>
  database.transaction("samples", mode).objectStore("samples");
const promisify = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** @type {{id: string, label: string, createdAt: number, raw: any}[]} */
let samples = await promisify(getStore("readonly").getAll());
samples.sort((a, b) => a.createdAt - b.createdAt);

async function addSample(sample) {
  samples.push(sample);
  await promisify(getStore("readwrite").put(sample));
  onDatasetChanged();
}
async function deleteSample(id) {
  samples = samples.filter((sample) => sample.id != id);
  featureCache.delete(id);
  await promisify(getStore("readwrite").delete(id));
  onDatasetChanged();
}
async function clearSamples() {
  samples = [];
  featureCache.clear();
  await promisify(getStore("readwrite").clear());
  onDatasetChanged();
}

// GEOMETRY

/** pad size in millimeters (from the ring's trackpad information) */
let padSize = { width: 10, height: 20 };

const isRotatedSideways = () => settings.rotation == 90 || settings.rotation == 270;
/** pad size with the x stretch applied (what features and drawing use) */
const getStretchedSize = (size = padSize) => ({
  width: size.width * (Number(settings.xStretch) || 1),
  height: size.height,
});
const getDisplaySize = () => {
  const size = getStretchedSize();
  return isRotatedSideways()
    ? { width: size.height, height: size.width }
    : size;
};

/**
 * normalized pad coordinates [0, 1] (y up) -> millimeters centered on the pad,
 * with the user's rotation/flip applied
 */
function toPad({ x, y }, rawSize = padSize) {
  const size = getStretchedSize(rawSize);
  let px = (x - 0.5) * size.width;
  let py = (y - 0.5) * size.height;
  if (settings.flipX) px = -px;
  if (settings.flipY) py = -py;
  switch (Number(settings.rotation)) {
    case 90:
      [px, py] = [-py, px];
      break;
    case 180:
      [px, py] = [-px, -py];
      break;
    case 270:
      [px, py] = [py, -px];
      break;
  }
  return { x: px, y: py };
}

/** small noise floor so an untouched pad doesn't pull the centroid around */
const HEATMAP_NOISE_FLOOR = 0.01;
/**
 * weighted centroid of the positive (touch) part of a heatmap frame
 * @returns {{x: number, y: number, mass: number} | null}
 */
function heatmapCentroid(values, size, threshold = settings.heatmapThreshold) {
  const { width, height } = size;
  let mass = 0;
  let sumX = 0;
  let sumY = 0;
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const weight = Math.max(
        0,
        values[row * width + column] - HEATMAP_NOISE_FLOOR,
      );
      mass += weight;
      sumX += weight * ((column + 0.5) / width);
      // row 0 is drawn at the top (same as the /ring example), so flip to y-up
      sumY += weight * (1 - (row + 0.5) / height);
    }
  }
  if (mass < threshold) return null;
  return { x: sumX / mass, y: sumY / mass, mass };
}

/**
 * raw glyph -> strokes (arrays of points in millimeters) for a given source
 * @returns {{x: number, y: number}[][]}
 */
function getStrokes(raw, source = settings.source) {
  /** @type {{x: number, y: number}[][]} */
  const groups = [];
  if (source == "heatmap") {
    if (!raw.heatmapSize) return [];
    let current = null;
    for (const frame of raw.heatmaps) {
      const centroid = heatmapCentroid(frame.v, raw.heatmapSize);
      if (centroid) {
        if (!current) {
          current = [];
          groups.push(current);
        }
        current.push(centroid);
      } else {
        current = null;
      }
    }
  } else {
    const byStroke = new Map();
    for (const point of raw.positions) {
      if (!byStroke.has(point.s)) {
        const group = [];
        byStroke.set(point.s, group);
        groups.push(group);
      }
      byStroke.get(point.s).push(point);
    }
  }
  return groups
    .filter((group) => group.length)
    .map((group) => group.map((point) => toPad(point, raw.padSize)));
}

// FEATURES

/** points per glyph after resampling */
const RESAMPLE_COUNT = 40;
/** minimum normalization scale (mm), so a tap stays a dot instead of blowing up */
const MIN_SCALE_MM = 2;
/** weight of the direction features relative to position */
const DIRECTION_WEIGHT = 0.5;
const PEN_WEIGHT = 0.5;
const FEATURE_SIZE = 5; // x, y, dx, dy, pen

const pathLength = (points) => {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y,
    );
  }
  return length;
};

const smooth = (points) =>
  points.map((point, i) => {
    if (i == 0 || i == points.length - 1) return point;
    const a = points[i - 1];
    const b = points[i + 1];
    return {
      x: (a.x + 2 * point.x + b.x) / 4,
      y: (a.y + 2 * point.y + b.y) / 4,
    };
  });

/** resample a polyline to `count` evenly spaced points */
function resample(points, count, length = pathLength(points)) {
  if (points.length == 1 || length < 1e-6) {
    return Array.from({ length: count }, () => ({ ...points[0] }));
  }
  const interval = length / (count - 1);
  const result = [{ ...points[0] }];
  let accumulated = 0;
  let previous = points[0];
  for (let i = 1; i < points.length && result.length < count; i++) {
    let current = points[i];
    let segment = Math.hypot(current.x - previous.x, current.y - previous.y);
    while (accumulated + segment >= interval && result.length < count) {
      const t = (interval - accumulated) / segment;
      const point = {
        x: previous.x + t * (current.x - previous.x),
        y: previous.y + t * (current.y - previous.y),
      };
      result.push(point);
      previous = point;
      segment = Math.hypot(current.x - previous.x, current.y - previous.y);
      accumulated = 0;
    }
    accumulated += segment;
    previous = current;
  }
  while (result.length < count) result.push({ ...points[points.length - 1] });
  return result;
}

/**
 * @param {{x: number, y: number}[][]} strokes
 * @returns {{f: Float32Array, n: number, strokes: number, points: {x:number,y:number,start:boolean}[]} | null}
 */
function featurize(strokes) {
  strokes = strokes.filter((stroke) => stroke.length).map(smooth);
  if (!strokes.length) return null;

  const lengths = strokes.map((stroke) => pathLength(stroke));
  const total = lengths.reduce((sum, length) => sum + length, 0);

  /** @type {{x:number,y:number,start:boolean}[]} */
  const points = [];
  strokes.forEach((stroke, strokeIndex) => {
    const share =
      total > 1e-6 ? lengths[strokeIndex] / total : 1 / strokes.length;
    const count = Math.max(2, Math.round(RESAMPLE_COUNT * share));
    resample(stroke, count, lengths[strokeIndex]).forEach((point, i) =>
      points.push({ ...point, start: i == 0 && strokeIndex > 0 }),
    );
  });

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const { x, y } of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const scale = Math.max(maxX - minX, maxY - minY, MIN_SCALE_MM);

  const normalized = points.map((point) => ({
    x: (point.x - centerX) / scale,
    y: (point.y - centerY) / scale,
    start: point.start,
  }));

  const features = new Float32Array(normalized.length * FEATURE_SIZE);
  normalized.forEach((point, i) => {
    // direction from neighbours within the same stroke
    const isStrokeStart = i == 0 || point.start;
    const isStrokeEnd =
      i == normalized.length - 1 || normalized[i + 1].start;
    const a = isStrokeStart ? point : normalized[i - 1];
    const b = isStrokeEnd ? point : normalized[i + 1];
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const magnitude = Math.hypot(dx, dy);
    if (magnitude > 1e-6) {
      dx /= magnitude;
      dy /= magnitude;
    } else {
      dx = dy = 0;
    }
    const offset = i * FEATURE_SIZE;
    features[offset] = point.x;
    features[offset + 1] = point.y;
    features[offset + 2] = dx * DIRECTION_WEIGHT;
    features[offset + 3] = dy * DIRECTION_WEIGHT;
    features[offset + 4] = point.start ? PEN_WEIGHT : 0;
  });

  return {
    f: features,
    n: normalized.length,
    strokes: strokes.length,
    points: normalized,
  };
}

/** DTW distance with a Sakoe-Chiba band, normalized by path length */
function dtw(a, b) {
  const n = a.n;
  const m = b.n;
  const band = Math.max(Math.abs(n - m), Math.ceil(Math.max(n, m) * 0.3));
  let previous = new Float64Array(m + 1).fill(Infinity);
  let current = new Float64Array(m + 1);
  previous[0] = 0;
  for (let i = 1; i <= n; i++) {
    current.fill(Infinity);
    const center = Math.round((i * m) / n);
    const start = Math.max(1, center - band);
    const end = Math.min(m, center + band);
    const aOffset = (i - 1) * FEATURE_SIZE;
    for (let j = start; j <= end; j++) {
      const bOffset = (j - 1) * FEATURE_SIZE;
      let sum = 0;
      for (let k = 0; k < FEATURE_SIZE; k++) {
        const d = a.f[aOffset + k] - b.f[bOffset + k];
        sum += d * d;
      }
      const cost = Math.sqrt(sum);
      current[j] =
        cost + Math.min(previous[j], current[j - 1], previous[j - 1]);
    }
    [previous, current] = [current, previous];
  }
  return previous[m] / (n + m);
}

const STROKE_COUNT_PENALTY = 0.1;
const glyphDistance = (a, b) =>
  dtw(a, b) + STROKE_COUNT_PENALTY * Math.abs(a.strokes - b.strokes);

// feature cache (invalidated when settings that change features change)
const featureCache = new Map();
let featureCacheKey = "";
function getSampleFeatures(sample) {
  const key = [
    settings.source,
    settings.rotation,
    settings.flipX,
    settings.flipY,
    settings.heatmapThreshold,
    settings.xStretch,
  ].join("|");
  if (key != featureCacheKey) {
    featureCache.clear();
    featureCacheKey = key;
  }
  if (!featureCache.has(sample.id)) {
    featureCache.set(sample.id, featurize(getStrokes(sample.raw)));
  }
  return featureCache.get(sample.id);
}

/**
 * k-NN over all saved samples of the active labels
 * @returns {{label: string, distance: number, score: number}[]}
 */
function classify(features, excludeId) {
  if (!features) return [];
  const activeLabels = new Set(getLabels());
  const neighbours = [];
  for (const sample of samples) {
    if (sample.id == excludeId || !activeLabels.has(sample.label)) continue;
    const sampleFeatures = getSampleFeatures(sample);
    if (!sampleFeatures) continue;
    neighbours.push({
      label: sample.label,
      distance: glyphDistance(features, sampleFeatures),
    });
  }
  neighbours.sort((a, b) => a.distance - b.distance);

  /** @type {Map<string, {label: string, distance: number, score: number}>} */
  const byLabel = new Map();
  for (const { label, distance } of neighbours) {
    if (!byLabel.has(label)) byLabel.set(label, { label, distance, score: 0 });
  }
  neighbours
    .slice(0, Math.max(1, settings.k))
    .forEach(({ label, distance }) => {
      byLabel.get(label).score += 1 / (distance + 1e-3);
    });
  return [...byLabel.values()].sort(
    (a, b) => b.score - a.score || a.distance - b.distance,
  );
}

// LIVE CAPTURE

const live = {
  isDown: false,
  sawTouchEvents: false,
  lastUpTime: -Infinity,
  lastPositionTime: -Infinity,
  lastActivity: -Infinity,
  position: null,
  heatmap: null, // {width, height, v}
  heatmapDown: false,
  heatmapBuffer: [], // last few frames, prepended when a glyph starts
  stats: { positions: 0, heatmaps: 0, since: now() },
};

/** @type {{start: number, positions: any[], heatmaps: any[], touches: any[], stroke: number, heatmapSize: any} | null} */
let glyph = null;
/** last finished glyph (for drawing) */
let lastGlyph = null;

function ensureGlyph(time) {
  if (glyph) return glyph;
  glyph = {
    start: time,
    positions: [],
    heatmaps: [...live.heatmapBuffer],
    touches: [],
    stroke: -1,
    heatmapSize: live.heatmap
      ? { width: live.heatmap.width, height: live.heatmap.height }
      : null,
  };
  return glyph;
}

const isAnyDown = () =>
  live.isDown || (settings.source == "heatmap" && live.heatmapDown);

function startStroke(time) {
  ensureGlyph(time);
  glyph.stroke++;
  live.isDown = true;
  live.lastActivity = time;
}

function onTouch(message) {
  if (message.trackpadIndex != 0 || message.touchIndex != 0) return;
  live.sawTouchEvents = true;
  const time = now();
  if (message.isDown && !live.isDown) {
    startStroke(time);
    glyph.touches.push({ t: time, down: true });
  } else if (!message.isDown && live.isDown) {
    live.isDown = false;
    live.lastUpTime = time;
    live.lastActivity = time;
    glyph?.touches.push({ t: time, down: false });
  }
  requestDraw();
}

function onPosition(message) {
  if (message.trackpadIndex != 0 || message.touchIndex != 0) return;
  const time = now();
  // (0 to 1 of the pad, like the heatmap's centroid: toPad turns both into mm)
  const { x, y } = message.normalizedPosition;
  live.stats.positions++;

  if (!live.isDown) {
    if (live.sawTouchEvents && glyph && time - live.lastUpTime < 60) {
      // trailing position right after a touch up: keep it in the last stroke
    } else if (!live.sawTouchEvents && time - live.lastPositionTime < 150) {
      live.isDown = true; // fallback mode, still the same stroke
    } else {
      startStroke(time);
    }
  }

  ensureGlyph(time);
  if (glyph.stroke < 0) glyph.stroke = 0;
  glyph.positions.push({ t: time, x, y, s: glyph.stroke });
  live.position = { x, y };
  live.lastPositionTime = time;
  live.lastActivity = time;
  requestDraw();
}

function onHeatmap(message) {
  if (message.trackpadIndex != 0) return;
  const time = now();
  const { width, height, rows } = message.heatmap;
  const values = rows.flat().map((value) => round(value));
  live.stats.heatmaps++;
  live.heatmap = { width, height, v: values };
  live.heatmapDown = Boolean(heatmapCentroid(values, { width, height }));

  const frame = { t: time, v: values };
  live.heatmapBuffer.push(frame);
  if (live.heatmapBuffer.length > 4) live.heatmapBuffer.shift();

  if (settings.source == "heatmap" && live.heatmapDown) {
    ensureGlyph(time);
    live.lastActivity = time;
  }
  if (glyph) {
    glyph.heatmapSize = { width, height };
    if (glyph.heatmaps[glyph.heatmaps.length - 1] !== frame) {
      glyph.heatmaps.push(frame);
    }
  }
  requestDraw();
}

const MAX_GLYPH_DURATION = 6000;
setInterval(() => {
  const time = now();
  // without touch events, treat a gap in positions as a lift
  if (!live.sawTouchEvents && live.isDown && time - live.lastPositionTime > 120) {
    live.isDown = false;
    live.lastUpTime = time;
  }
  if (!glyph) return;
  const isIdle =
    !isAnyDown() && time - live.lastActivity > settings.letterTimeout;
  const isTooLong = time - glyph.start > MAX_GLYPH_DURATION;
  if (isIdle || isTooLong) finalizeGlyph();
}, 25);

function finalizeGlyph() {
  const g = glyph;
  glyph = null;
  if (!g) return;

  const raw = {
    version: 1,
    padSize: { ...padSize },
    sensorRate: settings.sensorRate,
    positions: g.positions.map((p) => ({
      t: round(p.t - g.start, 1),
      x: round(p.x, 10000),
      y: round(p.y, 10000),
      s: p.s,
    })),
    touches: g.touches.map((touch) => ({
      t: round(touch.t - g.start, 1),
      down: touch.down,
    })),
    heatmapSize: g.heatmapSize,
    heatmaps: g.heatmaps.map((frame) => ({
      t: round(frame.t - g.start, 1),
      v: frame.v,
    })),
  };

  const strokes = getStrokes(raw);
  if (!strokes.length) return; // e.g. heatmap noise with no real touch
  lastGlyph = { raw, strokes, time: now() };
  requestDraw();
  handleGlyph(raw, strokes);
}

// DEVICE

let device = null;
const connectButton = $("#connect");
const connectionStatus = $("#connectionStatus");
const dataStatus = $("#dataStatus");
connectButton.disabled = !(BW.DeviceManager.canConnectViaBluetooth);

connectButton.addEventListener("click", async () => {
  if (device) {
    connectButton.disabled = true;
    connectButton.textContent = "disconnecting...";
    await device.disconnect();
    return;
  }
  connectButton.disabled = true;
  connectButton.textContent = "connecting...";
  try {
    await BW.DeviceManager.connectViaBluetooth();
  } catch (error) {
    console.error(error);
  }
  if (!device) {
    connectButton.textContent = "connect ring";
    connectButton.disabled = false;
  }
});

BW.DeviceManager.addEventListener("deviceConnected", (event) => {
  if (device) return;
  onConnected(event.message.device);
});
BW.DeviceManager.addEventListener("deviceNotConnected", (event) => {
  if (event.message.device != device) return;
  device = null;
  live.isDown = false;
  connectButton.textContent = "connect ring";
  connectButton.disabled = false;
  connectionStatus.textContent = "not connected";
  dataStatus.textContent = "";
  updateDemoConnect();
});

const TRACKPAD_SENSOR_TYPES = [
  "trackpadTouches",
  "trackpadTouchPositions",
  "trackpadHeatmaps",
];

function onConnected(newDevice) {
  device = newDevice;
  connectButton.textContent = "disconnect";
  connectButton.disabled = false;
  connectionStatus.textContent = `connected: ${device.name ?? "ring"}`;
  updateDemoConnect();

  // (the size in mm of trackpad 0)
  const trackpadSize = device.sensorSizes.get("trackpadTouches")?.[0];
  if (trackpadSize) padSize = { ...trackpadSize };
  resizePad();

  const signal = device.connectionAbortSignalObject;
  device.addEventListener("trackpadTouch", (e) => onTouch(e.message), signal);
  device.addEventListener(
    "trackpadTouchPosition",
    (e) => onPosition(e.message),
    signal,
  );
  device.addEventListener(
    "trackpadHeatmap",
    (e) => onHeatmap(e.message),
    signal,
  );
  applySensorConfiguration();
}

function applySensorConfiguration() {
  if (!device?.isConnected) return;
  const rate = Number(settings.sensorRate);
  const useHeatmap = settings.streamHeatmap || settings.source == "heatmap";
  /** @type {Record<string, number>} */
  const configuration = {};
  TRACKPAD_SENSOR_TYPES.forEach((type) => {
    if (!device.hasSensorType(type)) return;
    configuration[type] = type == "trackpadHeatmaps" && !useHeatmap ? 0 : rate;
  });
  if (!device.hasSensorType("trackpadTouches")) live.sawTouchEvents = false;
  device.setSensorConfiguration(configuration);
}

// data-rate readout
setInterval(() => {
  if (!device) return;
  const seconds = (now() - live.stats.since) / 1000;
  dataStatus.textContent = `position ${Math.round(live.stats.positions / seconds)} Hz · heatmap ${Math.round(live.stats.heatmaps / seconds)} Hz`;
  live.stats = { positions: 0, heatmaps: 0, since: now() };
}, 1000);

// DRAWING

const padCanvas = $("#pad");
const padContext = padCanvas.getContext("2d");
const PAD_CSS_HEIGHT = 340;
const DEMO_FADE_MS = 1200;

const isDemo = () => document.body.classList.contains("demo");
/** demo mode can be light; everything else draws on a dark pad */
const isLightPad = () => isDemo() && settings.demoTheme == "light";

function resizePad() {
  const size = getDisplaySize();
  const aspect = size.width / size.height;
  let cssHeight = PAD_CSS_HEIGHT;
  let maxWidth = 600;
  if (isDemo()) {
    const isPortrait = window.innerHeight > window.innerWidth;
    cssHeight = window.innerHeight * (isPortrait ? 0.45 : 0.68);
    maxWidth = window.innerWidth * (isPortrait ? 0.85 : 0.42);
  }
  // keep the pad's aspect ratio so letters aren't distorted
  let cssWidth = cssHeight * aspect;
  if (cssWidth > maxWidth) {
    cssWidth = maxWidth;
    cssHeight = cssWidth / aspect;
  }
  const ratio = window.devicePixelRatio || 1;
  padCanvas.style.width = `${cssWidth}px`;
  padCanvas.style.height = `${cssHeight}px`;
  padCanvas.width = Math.round(cssWidth * ratio);
  padCanvas.height = Math.round(cssHeight * ratio);
  requestDraw();
}

let drawRequested = false;
function requestDraw() {
  if (drawRequested) return;
  drawRequested = true;
  requestAnimationFrame(() => {
    drawRequested = false;
    drawPad();
  });
}

function mmToCanvas({ x, y }) {
  const size = getDisplaySize();
  return [
    (x / size.width + 0.5) * padCanvas.width,
    (0.5 - y / size.height) * padCanvas.height,
  ];
}

function drawStrokes(strokes, color, lineWidth) {
  padContext.strokeStyle = color;
  padContext.fillStyle = color;
  padContext.lineWidth = lineWidth;
  padContext.lineCap = "round";
  padContext.lineJoin = "round";
  for (const stroke of strokes) {
    padContext.beginPath();
    stroke.forEach((point, i) => {
      const [cx, cy] = mmToCanvas(point);
      if (i == 0) padContext.moveTo(cx, cy);
      else padContext.lineTo(cx, cy);
    });
    padContext.stroke();
    // start marker
    const [sx, sy] = mmToCanvas(stroke[0]);
    padContext.beginPath();
    padContext.arc(sx, sy, lineWidth * 1.3, 0, Math.PI * 2);
    padContext.fill();
  }
}

function drawDot(point, color) {
  const [cx, cy] = mmToCanvas(point);
  padContext.fillStyle = color;
  padContext.beginPath();
  padContext.arc(cx, cy, 6 * (window.devicePixelRatio || 1), 0, Math.PI * 2);
  padContext.fill();
}

function drawPad() {
  const { width, height } = padCanvas;
  const ratio = window.devicePixelRatio || 1;
  padContext.clearRect(0, 0, width, height);
  /** stroke color (rgb triplet) for the current pad background */
  const ink = isLightPad() ? "20,20,28" : "255,255,255";

  // heatmap cells
  const heatmap = live.heatmap;
  if (heatmap) {
    const stretchedSize = getStretchedSize();
    const cellWidth = stretchedSize.width / heatmap.width;
    const cellHeight = stretchedSize.height / heatmap.height;
    const [drawWidth, drawHeight] = isRotatedSideways()
      ? [cellHeight, cellWidth]
      : [cellWidth, cellHeight];
    const size = getDisplaySize();
    const pixelWidth = (drawWidth / size.width) * width;
    const pixelHeight = (drawHeight / size.height) * height;
    for (let row = 0; row < heatmap.height; row++) {
      for (let column = 0; column < heatmap.width; column++) {
        const value = heatmap.v[row * heatmap.width + column];
        const center = toPad({
          x: (column + 0.5) / heatmap.width,
          y: 1 - (row + 0.5) / heatmap.height,
        });
        const [cx, cy] = mmToCanvas(center);
        const amount = Math.min(1, Math.max(0, value) * 4);
        padContext.fillStyle = `rgba(255, 90, 40, ${amount * 0.55})`;
        padContext.strokeStyle = `rgba(${ink},0.08)`;
        padContext.lineWidth = 1;
        padContext.fillRect(
          cx - pixelWidth / 2,
          cy - pixelHeight / 2,
          pixelWidth,
          pixelHeight,
        );
        padContext.strokeRect(
          cx - pixelWidth / 2,
          cy - pixelHeight / 2,
          pixelWidth,
          pixelHeight,
        );
      }
    }
  }

  const otherSource = settings.source == "heatmap" ? "position" : "heatmap";

  if (glyph) {
    const pending = {
      padSize,
      positions: glyph.positions,
      heatmaps: glyph.heatmaps,
      heatmapSize: glyph.heatmapSize,
    };
    if (!isDemo()) {
      drawStrokes(getStrokes(pending, otherSource), "rgba(80, 200, 255, 0.35)", 2 * ratio);
    }
    drawStrokes(getStrokes(pending), `rgb(${ink})`, (isDemo() ? 6 : 4) * ratio);
  } else if (lastGlyph) {
    if (isDemo()) {
      // finished letters fade out so the pad is clean for the next one
      const fade = 1 - (now() - lastGlyph.time) / DEMO_FADE_MS;
      if (fade > 0) {
        drawStrokes(lastGlyph.strokes, `rgba(${ink},${0.9 * fade})`, 6 * ratio);
        requestDraw();
      }
    } else {
      drawStrokes(lastGlyph.strokes, `rgba(${ink},0.3)`, 4 * ratio);
    }
  }

  if (live.isDown && live.position) drawDot(toPad(live.position), "#ff4d4d");
  if (heatmap && !isDemo()) {
    const centroid = heatmapCentroid(heatmap.v, heatmap);
    if (centroid) drawDot(toPad(centroid), "#ffd24d");
  }
}

/** split featurized points back into strokes */
const featureStrokes = (features) => {
  const strokes = [];
  features?.points.forEach((point, i) => {
    if (i == 0 || point.start) strokes.push([]);
    strokes[strokes.length - 1].push(point);
  });
  return strokes;
};

/**
 * draw strokes (y up) fitted to a canvas, with a red dot at each stroke start
 * and optionally an arrowhead at each stroke end
 */
function drawGlyph(canvas, strokes, { color = "white", arrows = false } = {}) {
  const context = canvas.getContext("2d");
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);
  const points = strokes.flat();
  if (!points.length) return;

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const { x, y } of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const scale =
    (Math.min(width, height) * 0.75) /
    Math.max(maxX - minX, maxY - minY, 0.2);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const toCanvas = (p) => [
    width / 2 + (p.x - centerX) * scale,
    height / 2 - (p.y - centerY) * scale,
  ];
  const lineWidth = Math.max(2, width / 40);

  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = lineWidth;
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const stroke of strokes) {
    context.beginPath();
    stroke.forEach((point, i) => {
      const [x, y] = toCanvas(point);
      if (i == 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();

    if (arrows && stroke.length > 1) {
      const [ex, ey] = toCanvas(stroke[stroke.length - 1]);
      // direction from a point a little before the end
      let k = stroke.length - 2;
      let [px, py] = toCanvas(stroke[k]);
      while (k > 0 && Math.hypot(ex - px, ey - py) < lineWidth * 2) {
        [px, py] = toCanvas(stroke[--k]);
      }
      const angle = Math.atan2(ey - py, ex - px);
      const size = lineWidth * 3;
      context.beginPath();
      context.moveTo(ex, ey);
      context.lineTo(
        ex - size * Math.cos(angle - 0.5),
        ey - size * Math.sin(angle - 0.5),
      );
      context.lineTo(
        ex - size * Math.cos(angle + 0.5),
        ey - size * Math.sin(angle + 0.5),
      );
      context.closePath();
      context.fill();
    }
  }
  context.fillStyle = "#ff4d4d";
  for (const stroke of strokes) {
    const [x, y] = toCanvas(stroke[0]);
    context.beginPath();
    context.arc(x, y, lineWidth * 1.4, 0, Math.PI * 2);
    context.fill();
  }
}

/** small preview of a featurized glyph */
const drawThumbnail = (canvas, features) =>
  drawGlyph(canvas, featureStrokes(features));

// SUGGESTED FORMS
// Reference shapes (y up) for letters that are easy to confuse when written
// with a thumb. They differ in stroke *shape* (tails, hooks, open/closed),
// since the recognizer normalizes away size and position.

const arc = (cx, cy, r, from, to, steps = 24) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
  });
const line = (x0, y0, x1, y1, steps = 6) =>
  Array.from({ length: steps + 1 }, (_, i) => ({
    x: x0 + ((x1 - x0) * i) / steps,
    y: y0 + ((y1 - y0) * i) / steps,
  }));
const join = (...parts) => parts.flat();
/** counter-clockwise loop starting and ending on its right side at (0.17, 0.12) */
const bowl = () => arc(-0.05, 0.12, 0.22, 0, 360);
const dot = (x, y) => line(x, y + 0.03, x, y - 0.03, 1);

const GUIDES = {
  a: {
    tip: "loop, then a short straight tail (no hook)",
    strokes: [join(bowl(), line(0.17, 0.12, 0.17, -0.15))],
  },
  q: {
    tip: "loop, then a long tail that hooks right",
    strokes: [
      join(bowl(), line(0.17, 0.12, 0.17, -0.38), arc(0.3, -0.38, 0.13, 180, 330, 10)),
    ],
  },
  g: {
    tip: "loop, then a long tail that hooks left",
    strokes: [
      join(bowl(), line(0.17, 0.12, 0.17, -0.38), arc(0.04, -0.38, 0.13, 0, -200, 10)),
    ],
  },
  d: {
    tip: "loop, then a stem going well above the loop",
    strokes: [
      join(bowl(), line(0.17, 0.12, 0.19, 0.6), line(0.19, 0.6, 0.19, -0.12)),
    ],
  },
  s: {
    tip: "start top-right and sweep left; don't close a loop",
    strokes: [join(arc(0, 0.2, 0.2, 20, 270), arc(0, -0.2, 0.2, 90, -160))],
  },
  u: {
    tip: "finish at the top of the cup (no tail down)",
    strokes: [
      join(line(-0.2, 0.4, -0.2, 0), arc(0, 0, 0.2, 180, 360), line(0.2, 0, 0.2, 0.4)),
    ],
  },
  h: {
    tip: "stem clearly taller than the hump",
    strokes: [
      join(
        line(-0.2, 0.55, -0.2, -0.4),
        line(-0.2, -0.4, -0.2, 0),
        arc(0, 0, 0.2, 180, 0),
        line(0.2, 0, 0.2, -0.4),
      ),
    ],
  },
  n: {
    tip: "short stem (only as tall as the hump), then over and down",
    strokes: [
      join(
        line(-0.2, 0.2, -0.2, -0.4),
        line(-0.2, -0.4, -0.2, 0),
        arc(0, 0, 0.2, 180, 0),
        line(0.2, 0, 0.2, -0.4),
      ),
    ],
  },
  i: {
    tip: "perfectly straight, dot after",
    strokes: [line(0, 0.2, 0, -0.4), dot(0, 0.42)],
  },
  j: {
    tip: "exaggerate the hook at the bottom, dot after",
    strokes: [
      join(line(0.1, 0.2, 0.1, -0.2), arc(-0.1, -0.2, 0.2, 0, -180)),
      dot(0.1, 0.42),
    ],
  },
  c: {
    tip: "leave it clearly open",
    strokes: [arc(0, 0, 0.35, 40, 320)],
  },
  o: {
    tip: "close it past where you started",
    strokes: [arc(0, 0, 0.35, 60, 450, 32)],
  },
};

/** the sample closest to all others of its label ("your usual") */
const medoidCache = new Map();
function getMedoid(label) {
  const labelSamples = samples.filter((sample) => sample.label == label);
  if (!labelSamples.length) return null;
  getSampleFeatures(labelSamples[0]); // refreshes featureCacheKey
  const key =`${featureCacheKey}|${labelSamples.map((s) => s.id).join(",")}`;
  const cached = medoidCache.get(label);
  if (cached?.key == key) return cached.sample;
  let best = labelSamples[0];
  let bestSum = Infinity;
  for (const a of labelSamples) {
    const fa = getSampleFeatures(a);
    if (!fa) continue;
    let sum = 0;
    for (const b of labelSamples) {
      const fb = getSampleFeatures(b);
      if (a != b && fb) sum += glyphDistance(fa, fb);
    }
    if (sum < bestSum) {
      bestSum = sum;
      best = a;
    }
  }
  medoidCache.set(label, { key, sample: best });
  return best;
}

const guideCanvas = $("#guide");
const guideCaption = $("#guideCaption");
const guideTip = $("#guideTip");
function updateGuide(label) {
  const ratio = window.devicePixelRatio || 1;
  guideCanvas.width = 110 * ratio;
  guideCanvas.height = 110 * ratio;
  const guide = label && settings.showGuides ? GUIDES[label] : null;
  if (guide) {
    drawGlyph(guideCanvas, guide.strokes, { color: "#9fd3ff", arrows: true });
    guideCaption.textContent = "suggested form";
    guideTip.textContent = guide.tip;
    return;
  }
  guideTip.textContent = "";
  const medoid = label ? getMedoid(label) : null;
  if (medoid) {
    drawGlyph(guideCanvas, featureStrokes(getSampleFeatures(medoid)), {
      arrows: true,
    });
    guideCaption.textContent = "your usual";
  } else {
    drawGlyph(guideCanvas, []);
    guideCaption.textContent = label ? "your own way" : "";
  }
}

// MODES

let mode = "collect";
let modeBeforeDemo = "test";
const collectTab = $("#collectTab");
const testTab = $("#testTab");
function setMode(newMode) {
  const wasDemo = mode == "demo";
  if (newMode == "demo" && !wasDemo) modeBeforeDemo = mode;
  mode = newMode;
  collectTab.classList.toggle("active", mode == "collect");
  testTab.classList.toggle("active", mode == "test");
  $("#collectView").classList.toggle("hidden", mode != "collect");
  $("#testView").classList.toggle("hidden", mode != "test");
  if (mode == "demo") enterDemo();
  else if (wasDemo) exitDemo();
}
collectTab.addEventListener("click", () => setMode("collect"));
testTab.addEventListener("click", () => setMode("test"));
$("#demoTab").addEventListener("click", () => setMode("demo"));

function handleGlyph(raw, strokes) {
  if (mode == "collect") {
    onCollectGlyph(raw, strokes);
    return;
  }
  onTestGlyph(raw, strokes);
  if (mode == "demo") {
    renderDemoText();
    // only pop if this glyph was actually recognized (not "no samples yet")
    if (lastPrediction?.raw === raw) showDemoPop(lastPrediction.label);
  }
}

// DEMO
// Full-window view for recording: live trackpad on one side, written text on
// the other. Recognition works like test mode and shares its text.

const demoView = $("#demoView");
const demoText = $("#demoText");
const demoPop = $("#demoPop");
const demoHint = $("#demoHint");
const demoTitle = $("#demoTitle");
const demoControls = demoView.querySelector(".demo-controls");
const demoConnect = $("#demoConnect");
/** where the pad canvas lives outside demo mode, to put it back */
const padHome = { parent: padCanvas.parentElement, next: padCanvas.nextSibling };
let demoTextLength = 0;
let demoHintTimeout;

demoTitle.textContent = settings.demoTitle ?? "";

const demoThemeButton = $("#demoTheme");
function applyDemoTheme() {
  const isLight = settings.demoTheme == "light";
  demoView.classList.toggle("light", isLight);
  demoThemeButton.textContent = isLight ? "dark mode" : "light mode";
  requestDraw();
}
function toggleDemoTheme() {
  settings.demoTheme = settings.demoTheme == "light" ? "dark" : "light";
  saveSettings();
  applyDemoTheme();
}
demoThemeButton.addEventListener("click", toggleDemoTheme);
applyDemoTheme();
demoTitle.addEventListener("input", () => {
  settings.demoTitle = demoTitle.textContent;
  saveSettings();
});
demoTitle.addEventListener("keydown", (event) => {
  if (event.key == "Enter" || event.key == "Escape") {
    event.preventDefault();
    demoTitle.blur();
  }
  event.stopPropagation();
});

function enterDemo() {
  document.body.classList.add("demo");
  demoView.classList.remove("hidden");
  $("#demoPadSlot").append(padCanvas);
  demoTextLength = outputElement.value.length;
  renderDemoText();
  updateDemoConnect();
  resizePad();
  demoHint.classList.remove("faded");
  clearTimeout(demoHintTimeout);
  demoHintTimeout = setTimeout(() => demoHint.classList.add("faded"), 5000);
  // show the controls briefly so it's clear where they are
  demoControls.classList.add("visible");
  setTimeout(() => demoControls.classList.remove("visible"), 2500);
}

function exitDemo() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  document.body.classList.remove("demo");
  demoView.classList.add("hidden");
  padHome.parent.insertBefore(padCanvas, padHome.next);
  resizePad();
}

/** render the shared output text, animating a newly added letter */
function renderDemoText() {
  const text = outputElement.value;
  if (text.length > demoTextLength && text.length) {
    const last = document.createElement("span");
    last.className = "new";
    last.textContent = text.slice(-1);
    demoText.replaceChildren(text.slice(0, -1), last);
  } else {
    demoText.textContent = text;
  }
  demoTextLength = text.length;
}

function showDemoPop(label) {
  if (!label || label == "?") return;
  demoPop.textContent = displayLabel(label);
  demoPop.classList.remove("show");
  void demoPop.offsetWidth; // restart the animation
  demoPop.classList.add("show");
}

function clearDemoText() {
  $("#clearOutput").click();
  renderDemoText();
}

function updateDemoConnect() {
  demoConnect.classList.toggle("hidden", Boolean(device));
}

demoConnect.addEventListener("click", () => connectButton.click());
$("#demoClear").addEventListener("click", clearDemoText);
$("#demoExit").addEventListener("click", () => setMode(modeBeforeDemo));
$("#demoFullscreen").addEventListener("click", () => {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else demoView.requestFullscreen?.();
});

document.addEventListener("keydown", (event) => {
  if (mode != "demo") return;
  switch (event.key) {
    case "Escape":
      setMode(modeBeforeDemo);
      break;
    case "Delete":
      clearDemoText();
      break;
    case "Backspace":
      event.preventDefault();
      outputElement.value = outputElement.value.slice(0, -1);
      renderDemoText();
      break;
    case "f":
      $("#demoFullscreen").click();
      break;
    case "t":
      toggleDemoTheme();
      break;
  }
});
window.addEventListener("resize", () => {
  if (mode == "demo") resizePad();
});
// re-fit when entering/leaving fullscreen
document.addEventListener("fullscreenchange", () => {
  if (mode == "demo") setTimeout(resizePad, 50);
});

// COLLECT

const collect = {
  current: null,
  pinned: null,
  lastSampleId: null,
  previous: null,
};
const promptElement = $("#prompt");
const collectStatus = $("#collectStatus");
const undoButton = $("#undo");

const countByLabel = () => {
  const counts = new Map(getLabels().map((label) => [label, 0]));
  samples.forEach((sample) => {
    if (counts.has(sample.label)) counts.set(sample.label, counts.get(sample.label) + 1);
  });
  return counts;
};

function nextPrompt() {
  if (collect.pinned) {
    collect.current = collect.pinned;
    collect.pinned = null;
  } else {
    const counts = countByLabel();
    const target = settings.samplesPerLabel;
    const remaining = [...counts].filter(([, count]) => count < target);
    if (!remaining.length) {
      collect.current = null;
    } else {
      // round-robin: pick among the labels with the fewest samples
      const fewest = Math.min(...remaining.map(([, count]) => count));
      let candidates = remaining
        .filter(([, count]) => count == fewest)
        .map(([label]) => label);
      if (candidates.length > 1) {
        candidates = candidates.filter((label) => label != collect.previous);
      }
      collect.current =
        candidates[Math.floor(Math.random() * candidates.length)];
    }
  }
  promptElement.textContent = collect.current
    ? displayLabel(collect.current)
    : "✓";
  updateGuide(collect.current);
  if (!collect.current) {
    collectStatus.textContent = `All labels have ${settings.samplesPerLabel} samples. Raise "samples per label" or click a label to add more.`;
  }
}

async function onCollectGlyph(raw, strokes) {
  if ($("#collectPaused").checked) {
    collectStatus.textContent = "paused (glyph not saved)";
    return;
  }
  const label = collect.current;
  if (!label) return;

  const features = featurize(strokes);
  const ranking = classify(features);
  const prediction = ranking[0];

  // ambiguity: is the closest other letter (almost) as close as this letter?
  const own = ranking.find((r) => r.label == label);
  const other = ranking.find((r) => r.label != label);
  let warning = null;
  if (prediction && prediction.label != label) {
    warning = `This "${displayLabel(label)}" would have been read as "${displayLabel(prediction.label)}".`;
  } else if (own && other && other.distance < own.distance * AMBIGUITY_RATIO) {
    warning = `This "${displayLabel(label)}" is almost as close to "${displayLabel(other.label)}" (${(own.distance / other.distance).toFixed(2)}).`;
  }

  const sample = { id: makeId(), label, createdAt: Date.now(), raw };
  await addSample(sample);
  collect.lastSampleId = sample.id;
  collect.previous = label;
  undoButton.disabled = false;

  let status = `saved "${displayLabel(label)}"`;
  if (prediction && !warning) status += " · recognized ✓";
  nextPrompt();
  collectStatus.textContent = status;
  showCollectWarning(warning);
}

/** other letter within this factor of the sample's own-letter distance = ambiguous */
const AMBIGUITY_RATIO = 1.1;
const collectWarning = $("#collectWarning");
function showCollectWarning(text) {
  collectWarning.classList.toggle("hidden", !text);
  if (!text) return;
  const guide = GUIDES[collect.previous];
  $("#collectWarningText").textContent =
    text + (guide ? ` Tip: ${guide.tip}.` : "");
}
$("#keepAmbiguous").addEventListener("click", () => showCollectWarning(null));
$("#redo").addEventListener("click", () => undoButton.click());

$("#skip").addEventListener("click", () => {
  collect.previous = collect.current;
  nextPrompt();
});
undoButton.addEventListener("click", async () => {
  const sample = samples.find((s) => s.id == collect.lastSampleId);
  if (!sample) return;
  await deleteSample(sample.id);
  collect.lastSampleId = null;
  undoButton.disabled = true;
  collect.current = sample.label;
  promptElement.textContent = displayLabel(sample.label);
  updateGuide(sample.label);
  showCollectWarning(null);
  collectStatus.textContent = `removed last "${displayLabel(sample.label)}" — write it again`;
});

// label grid + gallery
let selectedLabel = null;
const labelGrid = $("#labelGrid");
const gallery = $("#gallery");

function renderLabelGrid() {
  const counts = countByLabel();
  labelGrid.replaceChildren(
    ...[...counts].map(([label, count]) => {
      const button = document.createElement("button");
      button.textContent = `${displayLabel(label)} ${count}`;
      button.title = label;
      button.classList.toggle("done", count >= settings.samplesPerLabel);
      button.classList.toggle("selected", label == selectedLabel);
      button.addEventListener("click", () => selectLabel(label));
      return button;
    }),
  );
}

/** show a label's samples and collect it next */
function selectLabel(label) {
  selectedLabel = label;
  collect.pinned = label;
  if (mode == "collect") nextPrompt();
  renderLabelGrid();
  renderGallery();
}

function renderGallery() {
  if (!selectedLabel) {
    gallery.replaceChildren();
    return;
  }
  const labelSamples = samples.filter((s) => s.label == selectedLabel);
  $("#galleryTitle").textContent = `"${selectedLabel}": ${labelSamples.length} samples (red dot = stroke start)`;
  gallery.replaceChildren(
    ...labelSamples.map((sample) => {
      const wrapper = document.createElement("div");
      wrapper.className = "thumb";
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 64;
      drawThumbnail(canvas, getSampleFeatures(sample));
      const risk = sampleRisk.get(sample.id);
      if (risk) {
        wrapper.classList.toggle("wrong", risk.ratio > 1);
        wrapper.classList.toggle("risky", risk.ratio > RISKY_RATIO && risk.ratio <= 1);
        wrapper.title = `closest other letter: "${risk.partner}" (ratio ${risk.ratio.toFixed(2)})`;
      }
      const remove = document.createElement("button");
      remove.textContent = "×";
      remove.title = "delete sample";
      remove.addEventListener("click", () => deleteSample(sample.id));
      wrapper.append(canvas, remove);
      return wrapper;
    }),
  );
}

// CONFUSABLE PAIRS

const RISKY_RATIO = 0.85;
/** @type {Map<string, {ratio: number, partner: string}>} worst ratio per sample */
let sampleRisk = new Map();
const pairsStatus = $("#pairsStatus");
const pairsElement = $("#pairs");

async function findConfusablePairs() {
  const button = $("#findPairs");
  const labels = new Set(getLabels());
  const items = samples
    .filter((sample) => labels.has(sample.label))
    .map((sample) => ({ sample, features: getSampleFeatures(sample) }))
    .filter((item) => item.features);
  const n = items.length;
  if (n < 2) {
    pairsStatus.textContent = "need more samples";
    return;
  }
  button.disabled = true;

  const distances = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = glyphDistance(items[i].features, items[j].features);
      distances[i * n + j] = d;
      distances[j * n + i] = d;
    }
    if (i % 10 == 0) {
      pairsStatus.textContent = `comparing ${i + 1}/${n}...`;
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  sampleRisk = new Map();
  /** @type {Map<string, {a: string, b: string, worst: number, risky: number}>} */
  const pairs = new Map();
  for (let i = 0; i < n; i++) {
    const label = items[i].sample.label;
    let own = Infinity;
    const nearestOther = new Map();
    for (let j = 0; j < n; j++) {
      if (i == j) continue;
      const d = distances[i * n + j];
      const otherLabel = items[j].sample.label;
      if (otherLabel == label) own = Math.min(own, d);
      else nearestOther.set(otherLabel, Math.min(nearestOther.get(otherLabel) ?? Infinity, d));
    }
    if (own == Infinity) continue; // only sample of its label

    let worst = { ratio: 0, partner: "" };
    for (const [otherLabel, d] of nearestOther) {
      const ratio = own / Math.max(d, 1e-6);
      const [a, b] = [label, otherLabel].sort();
      const key = `${a}|${b}`;
      const pair = pairs.get(key) ?? { a, b, worst: 0, risky: 0 };
      pair.worst = Math.max(pair.worst, ratio);
      if (ratio > RISKY_RATIO) pair.risky++;
      pairs.set(key, pair);
      if (ratio > worst.ratio) worst = { ratio, partner: otherLabel };
    }
    sampleRisk.set(items[i].sample.id, worst);
  }

  const ranked = [...pairs.values()]
    .sort((a, b) => b.worst - a.worst)
    .slice(0, 10);
  const riskyPairs = ranked.filter((pair) => pair.worst > RISKY_RATIO);
  pairsStatus.textContent = riskyPairs.length
    ? `${riskyPairs.length} pair${riskyPairs.length == 1 ? "" : "s"} need attention`
    : "no pairs are close ✓ (closest shown)";

  pairsElement.replaceChildren(
    ...ranked.slice(0, Math.max(riskyPairs.length, 5)).map((pair) => {
      const row = document.createElement("div");
      row.className = "pair";
      const makeButton = (label) => {
        const button = document.createElement("button");
        button.textContent = displayLabel(label);
        button.title = `show "${label}" samples and collect it next`;
        button.addEventListener("click", () => selectLabel(label));
        return button;
      };
      const ratio = document.createElement("span");
      ratio.className = "ratio";
      ratio.textContent = pair.worst.toFixed(2);
      ratio.style.color =
        pair.worst > 1 ? "var(--accent)" : pair.worst > RISKY_RATIO ? "orange" : "#3a3";
      const detail = document.createElement("span");
      detail.className = "hint";
      detail.textContent = pair.risky
        ? `${pair.risky} borderline sample${pair.risky == 1 ? "" : "s"}`
        : "fine";
      row.append(makeButton(pair.a), "↔", makeButton(pair.b), ratio, detail);
      return row;
    }),
  );
  button.disabled = false;
  renderGallery();
}
$("#findPairs").addEventListener("click", findConfusablePairs);

function onDatasetChanged() {
  if (sampleRisk.size && !pairsStatus.textContent.includes("out of date")) {
    pairsStatus.textContent += " (out of date, run again)";
  }
  const labels = new Set(getLabels());
  const active = samples.filter((s) => labels.has(s.label)).length;
  $("#datasetStats").textContent = `${samples.length} samples (${active} in active labels)`;
  renderLabelGrid();
  renderGallery();
  updateGuide(collect.current);
}

// TEST

const predictionsElement = $("#predictions");
const outputElement = $("#output");
const testStatus = $("#testStatus");
/** @type {{raw: any, textBefore: string, label: string, sampleId?: string} | null} */
let lastPrediction = null;

function applyLabel(text, label) {
  switch (label) {
    case "space":
      return text + " ";
    case "backspace":
      return text.slice(0, -1);
    case "enter":
      return text + "\n";
    case "?":
      return text;
    default:
      return text + label;
  }
}

function onTestGlyph(raw, strokes) {
  const features = featurize(strokes);
  const ranking = classify(features);
  if (!ranking.length) {
    testStatus.textContent = "No samples yet. Collect some first.";
    return;
  }
  const best = ranking[0];
  const rejected =
    settings.rejectDistance > 0 && best.distance > settings.rejectDistance;
  const label = rejected ? "?" : best.label;

  const textBefore = outputElement.value;
  outputElement.value = applyLabel(textBefore, label);
  lastPrediction = { raw, textBefore, label };

  testStatus.textContent = rejected
    ? `not sure (closest "${displayLabel(best.label)}" at ${best.distance.toFixed(3)})`
    : `"${displayLabel(best.label)}" · distance ${best.distance.toFixed(3)}`;

  predictionsElement.replaceChildren(
    ...ranking.slice(0, 6).map((candidate) => {
      const button = document.createElement("button");
      button.innerHTML = `${displayLabel(candidate.label)}<small>${candidate.distance.toFixed(2)}</small>`;
      button.addEventListener("click", () => correctLastPrediction(candidate.label));
      return button;
    }),
  );
}

async function correctLastPrediction(label) {
  if (!lastPrediction) return;
  outputElement.value = applyLabel(lastPrediction.textBefore, label);
  if (settings.learnFromCorrections && label != lastPrediction.label) {
    if (lastPrediction.sampleId) await deleteSample(lastPrediction.sampleId);
    const sample = {
      id: makeId(),
      label,
      createdAt: Date.now(),
      raw: lastPrediction.raw,
    };
    await addSample(sample);
    lastPrediction.sampleId = sample.id;
    testStatus.textContent = `corrected to "${displayLabel(label)}" and saved as a sample`;
  } else {
    testStatus.textContent = `corrected to "${displayLabel(label)}"`;
  }
  lastPrediction.label = label;
}

$("#clearOutput").addEventListener("click", () => {
  outputElement.value = "";
  lastPrediction = null;
  predictionsElement.replaceChildren();
});

// leave-one-out evaluation
$("#evaluate").addEventListener("click", async () => {
  const button = $("#evaluate");
  const evalStatus = $("#evalStatus");
  const evalResult = $("#evalResult");
  const labels = new Set(getLabels());
  const testSamples = samples.filter((s) => labels.has(s.label));
  if (testSamples.length < 2) {
    evalStatus.textContent = "need at least 2 samples";
    return;
  }
  button.disabled = true;
  let correct = 0;
  let top3 = 0;
  const confusions = new Map();
  const perLabel = new Map();
  for (let i = 0; i < testSamples.length; i++) {
    const sample = testSamples[i];
    const ranking = classify(getSampleFeatures(sample), sample.id);
    const predicted = ranking[0]?.label;
    const stats = perLabel.get(sample.label) ?? { correct: 0, total: 0 };
    stats.total++;
    if (predicted == sample.label) {
      correct++;
      stats.correct++;
    } else if (predicted) {
      const key = `${displayLabel(sample.label)} → ${displayLabel(predicted)}`;
      confusions.set(key, (confusions.get(key) ?? 0) + 1);
    }
    if (ranking.slice(0, 3).some((r) => r.label == sample.label)) top3++;
    perLabel.set(sample.label, stats);
    if (i % 10 == 0) {
      evalStatus.textContent = `testing ${i + 1}/${testSamples.length}...`;
      await new Promise((resolve) => setTimeout(resolve));
    }
  }
  const percent = (value) => `${((100 * value) / testSamples.length).toFixed(1)}%`;
  const worstLabels = [...perLabel]
    .filter(([, s]) => s.correct < s.total)
    .sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total)
    .slice(0, 8)
    .map(([label, s]) => `${displayLabel(label)} ${s.correct}/${s.total}`);
  const topConfusions = [...confusions]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([key, count]) => `${key} ×${count}`);
  evalStatus.textContent = `source: ${settings.source}`;
  evalResult.textContent = [
    `top-1 accuracy: ${percent(correct)} (${correct}/${testSamples.length})`,
    `top-3 accuracy: ${percent(top3)}`,
    worstLabels.length ? `weakest labels: ${worstLabels.join(", ")}` : "",
    topConfusions.length ? `confusions: ${topConfusions.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  button.disabled = false;
});

// SETTINGS UI

const labelsInput = $("#labelsInput");
labelsInput.value = settings.labels;
labelsInput.addEventListener("change", () => {
  settings.labels = labelsInput.value;
  saveSettings();
  onDatasetChanged();
  nextPrompt();
});

const onFeatureSettingChanged = () => {
  resizePad();
  renderGallery();
  updateGuide(collect.current);
};

bindSetting("samplesPerLabel", "samplesPerLabel", () => {
  onDatasetChanged();
  if (!collect.current) nextPrompt();
});
bindSetting("sensorRate", "sensorRate", applySensorConfiguration);
bindSetting("source", "source", () => {
  applySensorConfiguration();
  onFeatureSettingChanged();
});
bindSetting("streamHeatmap", "streamHeatmap", applySensorConfiguration);
bindSetting("letterTimeout", "letterTimeout");
bindSetting("xStretch", "xStretch", onFeatureSettingChanged);
bindSetting("heatmapThreshold", "heatmapThreshold", onFeatureSettingChanged);
bindSetting("k", "k");
bindSetting("rejectDistance", "rejectDistance");
bindSetting("rotation", "rotation", onFeatureSettingChanged);
bindSetting("flipX", "flipX", onFeatureSettingChanged);
bindSetting("flipY", "flipY", onFeatureSettingChanged);
bindSetting("learnFromCorrections", "learnFromCorrections", () => {
  $("#learnHint").classList.toggle("hidden", !settings.learnFromCorrections);
});
$("#learnHint").classList.toggle("hidden", !settings.learnFromCorrections);
bindSetting("showGuides", "showGuides", () => updateGuide(collect.current));

// export / import
$("#export").addEventListener("click", () => {
  const data = {
    format: "ring-write-dataset",
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    samples,
  };
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `ring-write-dataset-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

const importInput = $("#import");
$("#importButton").addEventListener("click", () => importInput.click());
importInput.addEventListener("change", async () => {
  const file = importInput.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const existing = new Set(samples.map((s) => s.id));
    const incoming = (data.samples ?? []).filter(
      (s) => s?.id && s.label && s.raw && !existing.has(s.id),
    );
    const store = getStore("readwrite");
    await Promise.all(incoming.map((s) => promisify(store.put(s))));
    samples.push(...incoming);
    samples.sort((a, b) => a.createdAt - b.createdAt);
    onDatasetChanged();
    window.alert(`imported ${incoming.length} samples`);
  } catch (error) {
    console.error(error);
    window.alert("couldn't import that file");
  }
  importInput.value = "";
});

$("#clearAll").addEventListener("click", async () => {
  if (!window.confirm(`Delete all ${samples.length} samples?`)) return;
  await clearSamples();
  nextPrompt();
});

// INIT
resizePad();
onDatasetChanged();
nextPrompt();
setMode("collect");
