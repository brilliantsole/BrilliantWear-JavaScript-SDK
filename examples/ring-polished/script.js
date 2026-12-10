import * as BW from "../../build/brilliantwear.module.js";

window.BW = BW;

/** @type {import("three")} */
const THREE = window.THREE;
const has3D = Boolean(window.THREE && window.AFRAME);

const $ = (id) => document.getElementById(id);

// =====================================================================================================
// DEVICE HELPERS
// =====================================================================================================

/** @param {BW.Device} device */
const isDeviceRing = (device) => true || device.isRing;
const getRingDevice = () =>
  BW.DeviceManager.connectedDevices.find((device) => isDeviceRing(device));

/** @param {(device: BW.Device) => void} callback */
const onRingDeviceConnected = (callback) => {
  BW.DeviceManager.addEventListener("deviceConnected", (event) => {
    const { device } = event.message;
    if (isDeviceRing(device)) callback(device);
  });
};
/** @param {(device: BW.Device) => void} callback */
const onRingDeviceNotConnected = (callback) => {
  BW.DeviceManager.addEventListener("deviceNotConnected", (event) => {
    const { device } = event.message;
    if (isDeviceRing(device) && !getRingDevice()) callback(device);
  });
};
/** @param {(device: BW.Device, isConnected: boolean) => void} callback */
const onRingDeviceIsConnected = (callback) => {
  onRingDeviceConnected((device) => callback(device, true));
  onRingDeviceNotConnected((device) => callback(device, false));
};

// The page reads sensor state from the connected ring, or from the demo simulator when it runs.
/** @type {Sim | null} */
let sim = null;
const getSource = () => getRingDevice() ?? sim;

const toast = (text) => {
  const el = $("toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2600);
};

// =====================================================================================================
// PLOTS
// =====================================================================================================

/** All plots redraw in one animation loop, only when they have new data or changed size. */
const plots = new Set();

const paintCache = new Map();
/** @param {string} color a CSS colour or "var(--name)" */
const paint = (color) => {
  const match = /^var\((--[\w-]+)\)$/.exec(color);
  if (!match) return color;
  if (!paintCache.has(match[1])) {
    paintCache.set(
      match[1],
      getComputedStyle(document.documentElement)
        .getPropertyValue(match[1])
        .trim(),
    );
  }
  return paintCache.get(match[1]);
};

class Plot {
  /**
   * @param {object} options
   * @param {HTMLCanvasElement} options.canvas
   * @param {HTMLElement} [options.container]   element that gets the "live" class once data arrives
   * @param {HTMLElement} [options.legend]
   * @param {{label: string, color: string}[]} [options.series]
   * @param {number} [options.capacity]          samples kept on screen
   * @param {boolean} [options.independent]      each series scaled to its own range
   * @param {boolean} [options.bars]
   * @param {boolean} [options.grid]
   * @param {(v: number) => string} [options.format]
   * @param {number} [options.minSpan]           smallest vertical range shown
   */
  constructor({
    canvas,
    container,
    legend,
    series = [],
    capacity = 250,
    independent = false,
    bars = false,
    grid = true,
    format = (v) => v.toFixed(2),
    minSpan = 0,
  }) {
    Object.assign(this, {
      canvas,
      container,
      legend,
      capacity,
      independent,
      bars,
      grid,
      format,
      minSpan,
    });
    this.context = canvas.getContext("2d");
    this.invert = false;
    /** @type {[number, number] | null} fixed vertical range (e.g. [-180, 180] for angles), labelled grid */
    this.fixedRange = null;
    this.fixedUnit = "°";
    this.pulseOnly = false; // draw value minus a slow baseline (the BLE dashboard's "pulse only")
    this.setSeries(series);
    this.dirty = true;
    new ResizeObserver(() => (this.dirty = true)).observe(canvas);
    plots.add(this);
  }
  setSeries(series) {
    this.series = series.map((s) => ({
      ...s,
      data: new Float32Array(this.capacity),
      pulse: new Float32Array(this.capacity),
      base: null,
      lo: 0,
      hi: 1,
    }));
    this.count = 0;
    this.head = 0;
    this.lastTime = null;
    this.dirty = true;
    if (this.legend) {
      this.legend.innerHTML = "";
      this.series.forEach((s) => {
        const span = document.createElement("span");
        span.style.setProperty("--c", s.color);
        span.innerHTML = `${s.label} <em></em>`;
        s.legendValue = span.querySelector("em");
        this.legend.appendChild(span);
      });
    }
    this.container?.classList.remove("live");
  }
  clear() {
    this.setSeries(this.series);
  }
  /**
   * @param {number[]} values one per series
   * @param {number} [time] sample time in ms (the message timestamp); arrival time if missing
   */
  push(values, time) {
    if (values.length !== this.series.length) {
      // the number of signals is only known once data arrives (e.g. 2 green photodiodes)
      this.setSeries(
        values.map(
          (_, i) =>
            this.seriesFor?.(i, values.length) ?? {
              label: `${i + 1}`,
              color: "#fff",
            },
        ),
      );
    }
    // baseline for "pulse only": exponential moving average over ~0.8 s, restarted after a gap of over 1 s
    time = Number.isFinite(time) ? time : performance.now();
    const dt = this.lastTime == null ? null : (time - this.lastTime) / 1000;
    this.lastTime = time;
    values.forEach((v, i) => {
      const s = this.series[i];
      if (!Number.isFinite(v)) {
        s.data[this.head] = s.pulse[this.head] = NaN;
        return;
      }
      if (s.base == null || dt == null || dt > 1 || dt < -1) s.base = v;
      // samples sharing a timestamp (one BLE packet) count as one 40 ms frame each
      else s.base += Math.min(1, (dt > 0 ? dt : 0.04) / 0.8) * (v - s.base);
      s.data[this.head] = v;
      s.pulse[this.head] = v - s.base;
    });
    this.head = (this.head + 1) % this.capacity;
    this.count = Math.min(this.count + 1, this.capacity);
    this.dirty = true;
    this.container?.classList.add("live");
    this.series.forEach(
      (s, i) =>
        s.legendValue && (s.legendValue.textContent = this.format(values[i])),
    );
  }
  /** value i samples after the oldest visible one */
  at(s, i) {
    return (this.pulseOnly ? s.pulse : s.data)[
      (this.head - this.count + i + this.capacity) % this.capacity
    ];
  }
  draw() {
    if (!this.dirty) return;
    this.dirty = false;
    const { canvas, context: ctx } = this;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.clearRect(0, 0, w, h);

    const top = this.legend ? 26 * dpr : 4 * dpr;
    const bottom = 6 * dpr;
    const plotH = h - top - bottom;

    if (this.grid) {
      ctx.strokeStyle = paint("var(--grid)");
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const y = Math.round(top + (plotH * i) / 4) + 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      if (this.fixedRange) {
        // label the grid lines (e.g. 180 / 90 / 0 / -90 / -180)
        const [lo, hi] = this.fixedRange;
        ctx.fillStyle = paint("var(--faint)");
        ctx.font = `${10 * dpr}px ui-monospace, Menlo, monospace`;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        for (let i = 0; i <= 4; i++) {
          const value = hi - ((hi - lo) * i) / 4;
          const y = top + (plotH * i) / 4;
          ctx.fillText(
            `${Math.round(value)}${this.fixedUnit}`,
            w - 6 * dpr,
            Math.min(h - bottom - 6 * dpr, Math.max(top + 6 * dpr, y)),
          );
        }
      }
    }
    if (this.count < 2) return;

    // ranges: shared or per series, eased so the trace doesn't jump
    const ranges = this.series.map((s) => {
      let lo = Infinity,
        hi = -Infinity;
      for (let i = 0; i < this.count; i++) {
        const v = this.at(s, i);
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      return [lo, hi];
    });
    if (!this.independent) {
      const lo = Math.min(...ranges.map((r) => r[0]));
      const hi = Math.max(...ranges.map((r) => r[1]));
      ranges.forEach((r) => ((r[0] = lo), (r[1] = hi)));
    }
    let settling = false;
    this.series.forEach((s, k) => {
      if (this.fixedRange) {
        [s.lo, s.hi] = this.fixedRange;
        return;
      }
      let [lo, hi] = ranges[k];
      if (!Number.isFinite(lo)) return;
      const span = Math.max(hi - lo, this.minSpan, Math.abs(hi) * 1e-6, 1e-9);
      const mid = (hi + lo) / 2;
      lo = mid - span * 0.55;
      hi = mid + span * 0.55;
      if (s.hi <= s.lo || this.count < 4) {
        s.lo = lo;
        s.hi = hi;
      } else {
        s.lo += (lo - s.lo) * 0.15;
        s.hi += (hi - s.hi) * 0.15;
        if (Math.abs(lo - s.lo) + Math.abs(hi - s.hi) > span * 0.01)
          settling = true;
      }
    });
    if (settling) this.dirty = true;

    const step = w / (this.capacity - 1);
    const x0 = w - (this.count - 1) * step;
    this.series.forEach((s) => {
      const y = (v) => {
        const n = (v - s.lo) / (s.hi - s.lo);
        return top + plotH * (this.invert ? n : 1 - n);
      };
      if (this.bars) {
        const bw = Math.max(1, step * 0.7);
        ctx.fillStyle = paint(s.color);
        for (let i = 0; i < this.count; i++) {
          const v = this.at(s, i);
          if (!Number.isFinite(v)) continue;
          const yy = y(v);
          ctx.globalAlpha = 0.35 + 0.65 * (i / this.count);
          ctx.fillRect(x0 + i * step - bw / 2, yy, bw, h - bottom - yy);
        }
        ctx.globalAlpha = 1;
        return;
      }
      // line with a soft glow
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i < this.count; i++) {
        const v = this.at(s, i);
        if (!Number.isFinite(v)) {
          pen = false;
          continue;
        }
        const px = x0 + i * step,
          py = y(v);
        // with a fixed angle range, a jump of more than half the range is a wrap (179° -> -179°): break the line
        const prev = i > 0 ? this.at(s, i - 1) : NaN;
        const wrapped =
          this.fixedRange &&
          Math.abs(v - prev) > (this.fixedRange[1] - this.fixedRange[0]) / 2;
        pen && !wrapped ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        pen = true;
      }
      ctx.strokeStyle = paint(s.color);
      ctx.lineWidth = 1.6 * dpr;
      ctx.lineJoin = "round";
      ctx.shadowColor = paint(s.color);
      ctx.shadowBlur =
        document.documentElement.dataset.theme == "light" ? 0 : 6 * dpr; // glow only on dark
      ctx.stroke();
      ctx.shadowBlur = 0;
    });
  }
}

/** @param {string} id plot container id */
const makePlot = (id, options) => {
  const container = $(id);
  return new Plot({
    canvas: container.querySelector("canvas"),
    container,
    legend: container.querySelector(".legend"),
    ...options,
  });
};

// Colours are CSS variables, so they follow the theme. DOM styles use them as-is; canvases resolve them
// through paint(), which caches the computed values until the theme changes.
const COLORS = {
  green: "var(--green)",
  green2: "var(--green-2)",
  red: "var(--red)",
  ir: "var(--ir)",
  blue: "var(--blue)",
  amber: "var(--amber)",
  cyan: "var(--cyan)",
  x: "var(--axis-x)",
  y: "var(--axis-y)",
  z: "var(--axis-z)",
  w: "var(--axis-w)",
};

const lightFormat = (v) => (Math.abs(v) >= 1000 ? v.toFixed(0) : v.toFixed(1));
const ppgPlots = {
  ppgGreen: makePlot("greenPlot", { independent: true, format: lightFormat }),
  ppgRed: makePlot("redPlot", { format: lightFormat }),
  ppgIr: makePlot("irPlot", { format: lightFormat }),
};
ppgPlots.ppgGreen.seriesFor = (i, n) => ({
  label: n > 1 ? `PD ${i + 1}` : "green",
  color: i ? COLORS.green2 : COLORS.green,
});
ppgPlots.ppgRed.seriesFor = (i, n) => ({
  label: n > 1 ? `PD ${i + 1}` : "red",
  color: COLORS.red,
});
ppgPlots.ppgIr.seriesFor = (i, n) => ({
  label: n > 1 ? `PD ${i + 1}` : "IR",
  color: COLORS.ir,
});

const invertPpgCheckbox = $("invertPpg");
const pulseOnlyCheckbox = $("pulseOnly");
const applyPpgView = () =>
  Object.values(ppgPlots).forEach((p) => {
    p.invert = invertPpgCheckbox.checked;
    p.pulseOnly = pulseOnlyCheckbox.checked;
    p.series.forEach((s) => (s.hi = s.lo)); // rescale at once instead of easing from the other view
    p.dirty = true;
  });
invertPpgCheckbox.addEventListener("input", applyPpgView);
pulseOnlyCheckbox.addEventListener("input", applyPpgView);
applyPpgView();

const rotationPlot = makePlot("rotationPlot", {
  capacity: 200,
  format: (v) => v.toFixed(2),
});
const positionPlot = makePlot("positionPlot", {
  capacity: 200,
  format: (v) => v.toFixed(2),
  minSpan: 0.05,
});
const temperaturePlot = makePlot("temperaturePlot", {
  capacity: 120,
  series: [{ label: "", color: COLORS.amber }],
  format: (v) => `${v.toFixed(2)} °C · ${((v * 9) / 5 + 32).toFixed(2)} °F`,
  minSpan: 0.5,
});
const hrTrend = new Plot({
  canvas: $("hrTrend"),
  capacity: 90,
  grid: false,
  minSpan: 6,
  series: [{ label: "bpm", color: COLORS.red }],
});
const ppiBars = new Plot({
  canvas: $("ppiBars"),
  capacity: 30,
  grid: false,
  bars: true,
  minSpan: 120,
  series: [{ label: "ms", color: COLORS.red }],
});

const xyz = [
  { label: "x", color: COLORS.x },
  { label: "y", color: COLORS.y },
  { label: "z", color: COLORS.z },
];

// =====================================================================================================
// 3D RING
// =====================================================================================================

const scene = document.querySelector("a-scene");
const targetEntity = scene.querySelector(".target");
const targetPositionEntity = targetEntity.querySelector(".position");
const touchpadEntity = targetEntity.querySelector(".touchpad");
const ledEntity = targetEntity.querySelector(".led");
const micEntity = targetEntity.querySelector(".mic");

if (!has3D) {
  scene.remove();
  $("viewerFallback").hidden = false;
  $("viewerHint").hidden = true;
}

const hud = $("viewerHud");
const hudItems = {};
const setHud = (key, text) => {
  if (!text) {
    hudItems[key]?.remove();
    delete hudItems[key];
    return;
  }
  if (!hudItems[key]) {
    hudItems[key] = document.createElement("span");
    hud.appendChild(hudItems[key]);
  }
  hudItems[key].textContent = text;
};

/** @param {HTMLCanvasElement} canvas */
const getTexture = (canvas) => {
  if (!has3D) return null;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.center.set(0.5, 0.5);
  texture.rotation = -Math.PI / 2;
  return texture;
};
const applyTouchpadTexture = (texture) => {
  if (!texture) return;
  const mesh = touchpadEntity.getObject3D("mesh");
  if (!mesh || !mesh.material) return;
  if (mesh.material.map !== texture) {
    mesh.material.map = texture;
    mesh.material.color.set("white");
    mesh.material.needsUpdate = true;
  }
  texture.needsUpdate = true;
};

/** @param {BW.Vector3?} acceleration */
const updateTargetPosition = (acceleration) => {
  if (!has3D) return;
  const { x, y, z } = acceleration ?? { x: 0, y: 0, z: 0 };
  targetPositionEntity.object3D.position.set(x, y, z).multiplyScalar(0.05);
};
/** @param {BW.Euler?} orientation */
const updateTargetEuler = (orientation) => {
  if (!has3D) return;
  const { pitch, heading, roll } = orientation ?? {
    pitch: 0,
    heading: 0,
    roll: 0,
  };
  targetPositionEntity.object3D.rotation.set(
    THREE.MathUtils.degToRad(pitch),
    THREE.MathUtils.degToRad(heading),
    THREE.MathUtils.degToRad(roll),
    "YXZ",
  );
};
/** @param {BW.Quaternion} quaternion */
const updateTargetQuaternion = (quaternion) => {
  if (!has3D) return;
  const { x, y, z, w } = quaternion;
  targetPositionEntity.object3D.quaternion.set(x, y, z, w);
};
const updateLedEntity = (index, color) => {
  if (!has3D || index != 0) return;
  const material = ledEntity.components.material?.material;
  if (!material) return;
  material.color.set(color);
  material.emissive?.set(color);
};
const setMicEntity = (active) =>
  has3D && micEntity.setAttribute("color", active ? "orange" : "black");

// =====================================================================================================
// SENSOR CONTROLS
// =====================================================================================================

const orientationTypes = ["gameRotation", "orientation", "gyroscope"];
const positionTypes = ["linearAcceleration", "acceleration", "gravity"];

const chips = Array.from(document.querySelectorAll(".chip[data-sensor]"));
chips.forEach((chip) => {
  chip.dataset.label =
    chip.textContent.trim() === "off" ? "" : chip.textContent.trim();
  chip.addEventListener("click", () => {
    const source = getSource();
    if (!source) return;
    const type = chip.dataset.sensor;
    const turningOn = !(source.sensorConfiguration[type] > 0);
    if (turningOn) ppgPlots[type]?.clear();
    source.toggleSensor(type, Number(chip.dataset.rate ?? 20));
  });
});

/** @param {HTMLElement} container @param {string[]} types */
const setupSegmented = (container, types) => {
  const buttons = Array.from(container.querySelectorAll("button"));
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const source = getSource();
      if (!source) return;
      const configuration = {};
      types.forEach(
        (type) => (configuration[type] = button.dataset.value == type ? 20 : 0),
      );
      source.setSensorConfiguration(configuration);
    });
  });
  return buttons;
};
const orientationButtons = setupSegmented(
  $("orientationSegmented"),
  orientationTypes,
);
const positionButtons = setupSegmented($("positionSegmented"), positionTypes);

let lastRotationType = "none";

/** angle in degrees wrapped to [-180, 180) */
const wrap180 = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;
/** value wrapped to [-360, 360) */
const wrap360 = (degrees) => ((((degrees + 360) % 720) + 720) % 720) - 360;
const wrapEuler = (e) => ({
  heading: wrap180(e.heading),
  pitch: wrap180(e.pitch),
  roll: wrap180(e.roll),
});

const eulerSeries = [
  { label: "heading", color: COLORS.x },
  { label: "pitch", color: COLORS.y },
  { label: "roll", color: COLORS.z },
];
// game rotation can be plotted as Euler angles (gameRotationEuler) or as the quaternion
let gameRotationView = "euler";
const isEulerView = (type) =>
  type == "orientation" ||
  (type == "gameRotation" && gameRotationView == "euler");
const setRotationSeries = (type) => {
  // angles keep a fixed [-180, 180] scale, the gyroscope [-360, 360]; the quaternion view auto-scales
  rotationPlot.fixedRange =
    type == "gyroscope" ? [-360, 360] : isEulerView(type) ? [-180, 180] : null;
  rotationPlot.fixedUnit = type == "gyroscope" ? "°/s" : "°";
  rotationPlot.setSeries(rotationSeries(type));
};
const rotationSeries = (type) =>
  type == "gameRotation"
    ? gameRotationView == "euler"
      ? eulerSeries
      : [...xyz, { label: "w", color: COLORS.w }]
    : type == "orientation"
      ? eulerSeries
      : type == "gyroscope"
        ? xyz
        : [];
const gameRotationViewButtons = Array.from(
  $("gameRotationView").querySelectorAll("button"),
);
gameRotationViewButtons.forEach((button) =>
  button.addEventListener("click", () => {
    gameRotationView = button.dataset.value;
    gameRotationViewButtons.forEach((b) =>
      b.setAttribute("aria-pressed", String(b == button)),
    );
    if (lastRotationType == "gameRotation") setRotationSeries("gameRotation");
  }),
);
let lastPositionType = "none";

const refreshControls = () => {
  const source = getSource();
  const config = source?.sensorConfiguration ?? {};

  chips.forEach((chip) => {
    const type = chip.dataset.sensor;
    const rate = config[type] ?? 0;
    const available = Boolean(source?.hasSensorType(type));
    chip.disabled = !available;
    chip.setAttribute("aria-pressed", String(rate > 0));
    const label = chip.dataset.label;
    chip.innerHTML =
      rate > 0
        ? `${label ? label + " " : "on "}<span class="rate">${rate} ms</span>`
        : label || "off";
    chip.title = available
      ? `${type}: ${rate > 0 ? `every ${rate} ms` : "off"}`
      : `${type} isn't available`;
  });

  const updateSegmented = (buttons, types, plot, kind) => {
    const active = types.find((type) => config[type] > 0) ?? "none";
    buttons.forEach((button) => {
      const value = button.dataset.value;
      button.disabled =
        !source || (value != "none" && !source.hasSensorType(value));
      button.setAttribute("aria-pressed", String(value == active));
    });
    return active;
  };
  const rotationType = updateSegmented(orientationButtons, orientationTypes);
  const positionType = updateSegmented(positionButtons, positionTypes);

  if (rotationType != lastRotationType) {
    lastRotationType = rotationType;
    updateTargetEuler();
    setHud("rotation", null);
    setRotationSeries(rotationType);
    $("gameRotationView").hidden = rotationType != "gameRotation";
    rotationPlot.container.querySelector(".empty").textContent =
      rotationType == "none" ? "Pick a rotation sensor" : "Waiting for data…";
  }
  if (positionType != lastPositionType) {
    lastPositionType = positionType;
    updateTargetPosition();
    setHud("position", null);
    positionPlot.setSeries(positionType == "none" ? [] : xyz);
    positionPlot.container.querySelector(".empty").textContent =
      positionType == "none" ? "Pick a position sensor" : "Waiting for data…";
  }
};

// =====================================================================================================
// DATA HANDLERS (shared by the ring and the demo)
// =====================================================================================================

const qualityLevel = (q) =>
  q == null || q <= 0 ? "none" : q < 50 ? "low" : "ok";
const qualityColor = (q) =>
  q >= 75 ? COLORS.green : q >= 40 ? COLORS.amber : COLORS.red;
const setQuality = (barId, textId, tileId, quality) => {
  const bar = $(barId);
  bar.style.width = `${Math.max(0, Math.min(100, quality ?? 0))}%`;
  bar.style.background = qualityColor(quality ?? 0);
  $(textId).textContent = quality == null ? "–" : `${Math.round(quality)}`;
  if (tileId) $(tileId).dataset.quality = qualityLevel(quality);
};

const recentIntervals = [];
const rmssd = () => {
  const good = recentIntervals.filter((x) => x.quality >= 80).slice(-30);
  if (good.length < 5) return null;
  let sum = 0;
  for (let i = 1; i < good.length; i++)
    sum += (good[i].ppi - good[i - 1].ppi) ** 2;
  return Math.sqrt(sum / (good.length - 1));
};

const perfusion = {}; // key -> { label, color, value }
const renderPerfusion = () => {
  const rows = $("perfRows");
  rows.innerHTML = "";
  Object.values(perfusion).forEach(({ label, color, value }) => {
    const row = document.createElement("div");
    row.className = "perf-row";
    // sqrt scale: 0.1 % still shows, 4 % fills the bar
    const width = Math.min(100, Math.sqrt(Math.max(0, value) / 4) * 100);
    row.innerHTML = `<span>${label}</span><span class="bar"><i style="width:${width}%;background:${color}"></i></span><b>${value.toFixed(2)}%</b>`;
    rows.appendChild(row);
  });
  if (!rows.children.length)
    rows.innerHTML = `<div class="faint">Turn on a perfusion index above.</div>`;
};
renderPerfusion();
const setPerfusion = (kind, values, color, color2) => {
  (values ?? []).forEach((value, i) => {
    const label = values.length > 1 ? `${kind} ${i + 1}` : kind;
    perfusion[`${kind}${i}`] = {
      label,
      color: i && color2 ? color2 : color,
      value,
    };
  });
  renderPerfusion();
};

const flash = (el) => {
  el.classList.add("flash");
  clearTimeout(el.flashTimer);
  el.flashTimer = setTimeout(() => el.classList.remove("flash"), 220);
};
const time = () =>
  new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
const compact = (value) =>
  JSON.stringify(value, (k, v) =>
    typeof v == "number" ? Math.round(v * 1000) / 1000 : v,
  );
let tapCount = 0;

// activity recognition tiles (outline icons, 24x24)
const ACTIVITIES = [
  {
    key: "still",
    label: "Still",
    icon: '<circle cx="12" cy="5" r="2"/><path d="M12 7v7M9 10h6M10 21l2-7 2 7"/>',
  },
  {
    key: "walking",
    label: "Walking",
    icon: '<circle cx="13" cy="4" r="2"/><path d="M11 21l2-6-2-3 1-5 3 3 3 1M12 7l-3 2-1 4M13 15l3 6"/>',
  },
  {
    key: "running",
    label: "Running",
    icon: '<circle cx="15" cy="4" r="2"/><path d="M7 21l3-5 4 2-1-6 3 2 3-1M10 9l3-2 3 3M3 12h4M2 16h4"/>',
  },
  {
    key: "bicycle",
    label: "Cycling",
    icon: '<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-7h5l3 7M10 9l3 7h-3M14 5h3"/>',
  },
  {
    key: "vehicle",
    label: "Vehicle",
    icon: '<path d="M4 16v-4l2-5h12l2 5v4z"/><path d="M4 12h16"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>',
  },
  {
    key: "tilting",
    label: "Tilting",
    icon: '<path d="M4 19h16"/><path d="M6 19L16 7"/><path d="M11 19a6 6 0 0 0-1.6-4"/>',
  },
];
const ACTIVITY_LABELS = Object.fromEntries(
  ACTIVITIES.map(({ key, label }) => [key, label.toLowerCase()]),
);
const activityTiles = {};
ACTIVITIES.forEach(({ key, label, icon }) => {
  const tile = document.createElement("div");
  tile.className = "activity";
  tile.dataset.on = "false";
  tile.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>${label}`;
  $("activities").appendChild(tile);
  activityTiles[key] = tile;
});
let activityState = { active: [], since: null };

// trackpad drawing state
const trackpad = {
  canvas: $("trackpadCanvas"),
  aspect: 2,
  bitmap: null,
  position: null,
  trail: [],
  delta: null,
  deltaTime: 0,
  isDown: false,
  // latest strength (0–1) and area of the first touch; area is normalised by the largest seen so far
  strength: null,
  area: null,
  maxArea: 0,
  /** @type {{gesture: string, position?: BW.Vector2, t: number} | null} */
  gestureEffect: null,
  dirty: true,
};
trackpad.context = trackpad.canvas.getContext("2d");
trackpad.texture = getTexture(trackpad.canvas);

const showGesture = (text) => {
  const badge = $("gestureBadge");
  badge.textContent = text;
  badge.classList.add("show");
  clearTimeout(showGesture.timer);
  showGesture.timer = setTimeout(() => badge.classList.remove("show"), 900);
};
const gestureLabels = {
  tap: "Tap",
  swipeLeft: "Swipe ←",
  swipeRight: "Swipe →",
  swipeUp: "Swipe ↑",
  swipeDown: "Swipe ↓",
};
// swipe directions in trackpad coordinates (y up)
const swipeDirections = {
  swipeLeft: [-1, 0],
  swipeRight: [1, 0],
  swipeUp: [0, 1],
  swipeDown: [0, -1],
};
const fmt2 = (v) => (v ?? 0).toFixed(2);
/** @param {{gesture: string, position?: BW.Vector2, delta?: BW.Vector2}} g */
const describeGesture = (g) => {
  const label = gestureLabels[g.gesture] ?? g.gesture;
  if (g.position)
    return `${label} at (${fmt2(g.position.x)}, ${fmt2(g.position.y)})`;
  if (g.delta) return `${label} Δ(${fmt2(g.delta.x)}, ${fmt2(g.delta.y)})`;
  return label;
};
/** "#0 612 · #1 540": one value per touch (trackpad index shown only when there are several trackpads) */
const perTouch = (items, key) =>
  items
    .map((item) => {
      const value = item[key];
      const text =
        typeof value == "string" || Number.isInteger(value)
          ? value
          : fmt2(value);
      return `${item.trackpadIndex ? `pad ${item.trackpadIndex} ` : ""}#${item.touchIndex} ${text}`;
    })
    .join(" · ");
const firstTouch = (items) =>
  items.find((item) => !item.trackpadIndex && item.touchIndex == 0) ?? items[0];

const handlers = {
  // ---- PPG waveforms: number[] per wavelength, one per photodiode
  ppgGreen: ({ ppgGreen, timestamp }) =>
    ppgPlots.ppgGreen.push(ppgGreen, timestamp),
  ppgRed: ({ ppgRed, timestamp }) => ppgPlots.ppgRed.push(ppgRed, timestamp),
  ppgIr: ({ ppgIr, timestamp }) => ppgPlots.ppgIr.push(ppgIr, timestamp),

  // ---- PPG derived
  ppgHeartRate: ({ ppgHeartRate: { bpm, quality } }) => {
    $("hrValue").textContent = quality > 0 ? Math.round(bpm) : "--";
    setQuality("hrQuality", "hrQualityText", "hrTile", quality);
    hrTrend.push([quality > 0 ? bpm : NaN]);
  },
  ppgPulseInterval: ({ ppgPulseInterval: { ppi, quality } }) => {
    $("ppiValue").textContent = Math.round(ppi);
    setQuality("ppiQuality", "ppiQualityText", "ppiTile", quality);
    ppiBars.series[0].color = qualityColor(quality);
    ppiBars.push([ppi]);
    recentIntervals.push({ ppi, quality });
    if (recentIntervals.length > 60) recentIntervals.shift();
    const r = rmssd();
    $("rmssd").textContent = r == null ? "" : `· RMSSD ${r.toFixed(0)} ms`;
    if (quality > 0) {
      const heart = $("heart");
      heart.classList.remove("beat");
      void heart.offsetWidth; // restart the animation
      heart.classList.add("beat");
    }
  },
  ppgSpo2: ({ ppgSpo2: { spo2, quality } }) => {
    $("spo2Value").textContent = quality > 0 ? spo2.toFixed(1) : "--";
    setQuality("spo2Quality", "spo2QualityText", "spo2Tile", quality);
  },
  ppgSpo2R: ({ ppgSpo2R: { r, quality } }) => {
    $("rValue").textContent = quality > 0 ? r.toFixed(3) : "--";
    // R sits in the SpO2 tile, so it gets its own colour rather than the tile's
    $("rValue").style.color =
      quality <= 0
        ? "var(--line-2)"
        : quality < 50
          ? "var(--faint)"
          : "var(--text)";
    setQuality("rQuality", "rQualityText", null, quality);
  },
  ppgGreenPerfusion: ({ ppgGreenPerfusion }) =>
    setPerfusion("green", ppgGreenPerfusion, COLORS.green, COLORS.green2),
  ppgRedPerfusion: ({ ppgRedPerfusion }) =>
    setPerfusion("red", ppgRedPerfusion, COLORS.red),
  ppgIrPerfusion: ({ ppgIrPerfusion }) =>
    setPerfusion("IR", ppgIrPerfusion, COLORS.ir),

  // ---- temperature
  temperature: ({ temperature }) => {
    $("temperatureValue").textContent = temperature.toFixed(1);
    $("temperatureFValue").textContent = ((temperature * 9) / 5 + 32).toFixed(
      1,
    );
    temperaturePlot.push([temperature]);
  },

  // ---- rotation
  // gameRotationEuler is { heading, pitch, roll } in degrees, alongside the quaternion
  gameRotation: ({ gameRotation: q, gameRotationEuler }) => {
    const e = gameRotationEuler && wrapEuler(gameRotationEuler);
    if (gameRotationView == "euler" && e)
      rotationPlot.push([e.heading, e.pitch, e.roll]);
    else if (gameRotationView == "quaternion")
      rotationPlot.push([q.x, q.y, q.z, q.w]);
    updateTargetQuaternion(q);
    setHud(
      "rotation",
      e
        ? `hdg ${e.heading.toFixed(0)}° pitch ${e.pitch.toFixed(0)}° roll ${e.roll.toFixed(0)}°`
        : `q ${q.x.toFixed(2)} ${q.y.toFixed(2)} ${q.z.toFixed(2)} ${q.w.toFixed(2)}`,
    );
  },
  orientation: ({ orientation }) => {
    const o = wrapEuler(orientation);
    rotationPlot.push([o.heading, o.pitch, o.roll]);
    updateTargetEuler(o);
    setHud(
      "rotation",
      `hdg ${o.heading.toFixed(0)}° pitch ${o.pitch.toFixed(0)}° roll ${o.roll.toFixed(0)}°`,
    );
  },
  gyroscope: ({ gyroscope }) => {
    // wrapped to [-360, 360] °/s (a faster turn wraps around)
    const g = {
      x: wrap360(gyroscope.x),
      y: wrap360(gyroscope.y),
      z: wrap360(gyroscope.z),
    };
    rotationPlot.push([g.x, g.y, g.z]);
    updateTargetEuler({ pitch: g.x, heading: g.y, roll: g.z });
    setHud(
      "rotation",
      `gyro ${g.x.toFixed(0)} ${g.y.toFixed(0)} ${g.z.toFixed(0)} °/s`,
    );
  },

  // ---- position
  ...Object.fromEntries(
    positionTypes.map((type) => [
      type,
      (message) => {
        const v = message[type];
        positionPlot.push([v.x, v.y, v.z]);
        updateTargetPosition(v);
        setHud(
          "position",
          `${type == "linearAcceleration" ? "lin" : type == "gravity" ? "grav" : "acc"} ${v.x.toFixed(2)} ${v.y.toFixed(2)} ${v.z.toFixed(2)}`,
        );
      },
    ]),
  ),

  // ---- motion events
  tapDetector: () => {
    $("tapCount").textContent = ++tapCount;
    $("tapSub").textContent = `last at ${time()}`;
    flash($("tapEvent"));
  },
  stepDetector: () => {
    $("stepSub").textContent = ` step at ${time()}`;
    flash($("stepEvent"));
  },
  stepCounter: ({ stepCounter }) => {
    $("stepCount").textContent = stepCounter.toLocaleString();
  },
  // { still, walking, running, bicycle, vehicle, tilting }: booleans, several can be true at once
  activity: ({ activity }) => {
    const active = ACTIVITIES.filter(({ key }) => activity?.[key]).map(
      ({ key }) => key,
    );
    const changed = active.join() != activityState.active.join();
    if (changed) {
      activityState = { active, since: time() };
      flash($("activityEvent"));
    }
    ACTIVITIES.forEach(
      ({ key }) =>
        (activityTiles[key].dataset.on = String(Boolean(activity?.[key]))),
    );
    $("activityValue").textContent = active.length
      ? `· ${active.map((k) => ACTIVITY_LABELS[k]).join(" + ")}`
      : "· none";
    $("activitySub").textContent = `since ${activityState.since}`;
  },

  // ---- trackpad
  // [{ trackpadIndex, touchIndex, value, isDown }]
  trackpadTouches: ({ trackpadTouches }) => {
    $("touchesValue").textContent = trackpadTouches.length
      ? trackpadTouches
          .map(
            (t) =>
              `${t.trackpadIndex ? `pad ${t.trackpadIndex} ` : ""}#${t.touchIndex} ${t.isDown ? "down" : "up"} ${Number.isInteger(t.value) ? t.value : fmt2(t.value)}`,
          )
          .join(" · ")
      : "none";
    // the indicator lights while any touch on the first trackpad is down
    const down = trackpadTouches.some((t) => !t.trackpadIndex && t.isDown);
    $("touchIndicator").dataset.down = String(down);
  },
  // each item is {x, y} or {trackpadIndex, touchIndex, position: {x, y}}
  trackpadTouchPositions: ({ trackpadTouchPositions }) =>
    ($("positionValue").textContent = trackpadTouchPositions
      .map((item, i) => {
        const p = item.position ?? item;
        return `#${item.touchIndex ?? i} (${fmt2(p.x)}, ${fmt2(p.y)})`;
      })
      .join(" · ")),
  // [{ trackpadIndex, touchIndex, strength }]
  trackpadTouchStrengths: ({ trackpadTouchStrengths }) => {
    // strength is 0–1: show it as a percentage
    $("strengthValue").textContent = perTouch(
      trackpadTouchStrengths.map((item) => ({
        ...item,
        strength: `${Math.round(item.strength * 100)}%`,
      })),
      "strength",
    );
    const touch = firstTouch(trackpadTouchStrengths);
    trackpad.strength = touch ? Math.max(0, Math.min(1, touch.strength)) : null;
    trackpad.dirty = true;
  },
  // [{ trackpadIndex, touchIndex, area }]
  trackpadTouchAreas: ({ trackpadTouchAreas }) => {
    $("areaValue").textContent = perTouch(trackpadTouchAreas, "area");
    const touch = firstTouch(trackpadTouchAreas);
    trackpad.area = touch?.area ?? null;
    trackpad.maxArea = Math.max(trackpad.maxArea, trackpad.area ?? 0);
    trackpad.dirty = true;
  },
  // [{ trackpadIndex, gesture: "tap", position } | { trackpadIndex, gesture: "swipe…", delta }]
  trackpadGestures: ({ trackpadGestures }) => {
    if (trackpadGestures.length)
      $("gestureValue").textContent = trackpadGestures
        .map(describeGesture)
        .join(" · ");
  },
  trackpadTouchPosition: ({ position }) => {
    trackpad.position = position;
    trackpad.trail.push({ ...position, t: performance.now() });
    if (trackpad.trail.length > 40) trackpad.trail.shift();
    trackpad.dirty = true;
  },
  trackpadTouchMovement: ({ delta }) => {
    trackpad.delta = delta;
    trackpad.deltaTime = performance.now();
    trackpad.dirty = true;
  },
  trackpadGesture: (message) => {
    showGesture(gestureLabels[message.gesture] ?? message.gesture);
    $("gestureValue").textContent = describeGesture(message);
    if ((message.trackpadIndex ?? 0) == 0) {
      trackpad.gestureEffect = {
        gesture: message.gesture,
        position: message.position,
        delta: message.delta,
        t: performance.now(),
      };
      trackpad.dirty = true;
    }
  },
  trackpadBitmap: ({ bitmap }) => {
    trackpad.bitmap = bitmap;
    trackpad.dirty = true;
  },
  trackpadTouch: ({ isDown }) => {
    trackpad.isDown = isDown;
    $("touchIndicator").dataset.down = String(Boolean(isDown));
    if (!isDown) trackpad.trail.length = 0;
    trackpad.dirty = true;
  },
};

const drawTrackpad = () => {
  if (!trackpad.dirty) return;
  const { canvas, context: ctx } = trackpad;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const now = performance.now();
  trackpad.dirty = false;
  ctx.clearRect(0, 0, w, h);

  // bitmap cells
  const { bitmap } = trackpad;
  if (bitmap?.rows) {
    const cw = w / bitmap.width,
      ch = h / bitmap.height;
    bitmap.rows.forEach((row, r) =>
      row.forEach((value, c) => {
        if (!value) return;
        const alpha =
          typeof value == "number" && value <= 1 ? 0.25 + 0.6 * value : 0.7;
        ctx.fillStyle = `rgba(77,163,255,${alpha})`;
        ctx.beginPath();
        ctx.roundRect(c * cw + 1.5, r * ch + 1.5, cw - 3, ch - 3, 3 * dpr);
        ctx.fill();
      }),
    );
  }

  // crosshair
  ctx.strokeStyle = paint("var(--grid-strong)");
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  // trail + position
  const trail = trackpad.trail.filter((p) => now - p.t < 1200);
  trackpad.trail = trail;
  if (trail.length > 1) {
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1],
        b = trail[i];
      ctx.strokeStyle = `rgba(255,181,71,${(i / trail.length) * 0.8})`;
      ctx.lineWidth = (1 + (3 * i) / trail.length) * dpr;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(a.x * w, (1 - a.y) * h);
      ctx.lineTo(b.x * w, (1 - b.y) * h);
      ctx.stroke();
    }
    trackpad.dirty = true; // keep fading
  }
  if (trackpad.position && (trackpad.isDown || trail.length)) {
    const { x, y } = trackpad.position;
    const px = x * w,
      py = (1 - y) * h;
    // area sets the dot size (relative to the largest seen), strength (0–1) the glow
    const area =
      trackpad.area != null && trackpad.maxArea > 0
        ? trackpad.area / trackpad.maxArea
        : 0.4;
    const strength = trackpad.strength ?? 0.6;
    const dot = (3 + 4 * Math.sqrt(area)) * dpr;
    const halo = dot + (5 + 9 * strength) * dpr;
    const glow = ctx.createRadialGradient(px, py, 0, px, py, halo);
    glow.addColorStop(0, `rgba(255,181,71,${0.25 + 0.5 * strength})`);
    glow.addColorStop(1, "rgba(255,181,71,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, halo, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffb547";
    ctx.beginPath();
    ctx.arc(px, py, dot, 0, Math.PI * 2);
    ctx.fill();
  }

  // movement vector (fades out)
  const age = now - trackpad.deltaTime;
  if (trackpad.delta && age < 600) {
    const scalar = 2;
    const x = trackpad.delta.x * scalar + 0.5;
    const y = 1 - trackpad.delta.y * scalar - 0.5;
    ctx.globalAlpha = 1 - age / 600;
    ctx.strokeStyle = paint("var(--text)");
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2);
    ctx.lineTo(x * w, y * h);
    ctx.stroke();
    ctx.fillStyle = "#ff5d6c";
    ctx.beginPath();
    ctx.arc(x * w, y * h, 4 * dpr, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    trackpad.dirty = true;
  }

  // gesture effect: a ripple where a tap landed, a streak across the pad for a swipe
  const effect = trackpad.gestureEffect;
  if (effect) {
    const k = (now - effect.t) / 700;
    if (k >= 1) {
      trackpad.gestureEffect = null;
    } else {
      const ease = 1 - (1 - k) ** 3;
      ctx.globalAlpha = 1 - k;
      if (effect.gesture == "tap") {
        const px = (effect.position?.x ?? 0.5) * w,
          py = (1 - (effect.position?.y ?? 0.5)) * h;
        ctx.strokeStyle = "#ffb547";
        ctx.lineWidth = 2.5 * dpr;
        [0, 0.25].forEach((lag) => {
          const r = Math.max(0, ease - lag) * Math.min(w, h) * 0.35;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.stroke();
        });
      } else if (effect.delta || swipeDirections[effect.gesture]) {
        // the arrow follows delta (trackpad units, y up, as a fraction of the pad); the gesture name is only
        // a fallback when there is no delta
        let ddx = effect.delta?.x ?? 0,
          ddy = effect.delta?.y ?? 0;
        if (!ddx && !ddy)
          [ddx, ddy] = (swipeDirections[effect.gesture] ?? [1, 0]).map(
            (v) => v * 0.7,
          );
        // pixels, screen y down; at least a quarter of the pad so short swipes stay visible
        let vx = ddx * w,
          vy = -ddy * h;
        const len = Math.hypot(vx, vy);
        const minLen = Math.min(w, h) * 0.25;
        if (len < minLen) {
          vx *= minLen / len;
          vy *= minLen / len;
        }
        const ux = vx / Math.hypot(vx, vy),
          uy = vy / Math.hypot(vx, vy);
        // the head travels from the start of the swipe to its end, centred on the pad
        const sx = w / 2 - vx / 2,
          sy = h / 2 - vy / 2;
        const hx = sx + vx * ease,
          hy = sy + vy * ease;
        const gradient = ctx.createLinearGradient(sx, sy, hx, hy);
        gradient.addColorStop(0, "rgba(255,181,71,0)");
        gradient.addColorStop(1, "rgba(255,181,71,0.9)");
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 10 * dpr;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        // arrow head pointing along the delta
        const a = 12 * dpr;
        ctx.fillStyle = "#ffb547";
        ctx.beginPath();
        ctx.moveTo(hx + ux * a, hy + uy * a);
        ctx.lineTo(hx - ux * a * 0.2 - uy * a, hy - uy * a * 0.2 + ux * a);
        ctx.lineTo(hx - ux * a * 0.2 + uy * a, hy - uy * a * 0.2 - ux * a);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      trackpad.dirty = true;
    }
  }

  applyTouchpadTexture(trackpad.texture);
};

const setTrackpadAspect = (source) => {
  const size = source?.trackpadsInformation?.[0]?.actualSize;
  trackpad.aspect = size ? size.width / size.height : 2;
  $("trackpadCell").style.setProperty("--aspect", String(trackpad.aspect));
  trackpad.dirty = true;
};

// animation loop
const frame = () => {
  plots.forEach((plot) => plot.draw());
  drawTrackpad();
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
window.addEventListener("resize", () => (trackpad.dirty = true));

// =====================================================================================================
// THEME
// =====================================================================================================

const themeToggle = $("themeToggle");
const applyTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  paintCache.clear();
  plots.forEach((plot) => (plot.dirty = true));
  trackpad.dirty = true;
  themeToggle.title =
    theme == "dark" ? "Switch to light mode" : "Switch to dark mode";
  if (has3D)
    scene.setAttribute("background", `color: ${paint("var(--scene-bg)")}`);
};
themeToggle.addEventListener("click", () => {
  const theme =
    document.documentElement.dataset.theme == "dark" ? "light" : "dark";
  try {
    localStorage.setItem("ringDemoTheme", theme);
  } catch {}
  applyTheme(theme);
});
// follow the system setting until a choice is saved
matchMedia("(prefers-color-scheme: light)").addEventListener(
  "change",
  (event) => {
    let saved = null;
    try {
      saved = localStorage.getItem("ringDemoTheme");
    } catch {}
    if (!saved) applyTheme(event.matches ? "light" : "dark");
  },
);
applyTheme(document.documentElement.dataset.theme ?? "dark");

// =====================================================================================================
// LEDS
// =====================================================================================================

const setLedInterval = 20;
const ledsContainer = $("leds");
/** @type {{swatch: HTMLElement, range?: HTMLInputElement, colorInput?: HTMLInputElement, checkbox?: HTMLInputElement, rgb?: HTMLInputElement[]}[]} */
let ledControls = [];

const trackChanging = (input) => {
  input.addEventListener("focusin", () => (input.isChanging = true));
  input.addEventListener("focusout", () => (input.isChanging = false));
  input.addEventListener("pointerdown", () => (input.isChanging = true));
  if (input.type != "color")
    input.addEventListener("change", () => (input.isChanging = false));
};
const switchHtml = (cls = "") =>
  `<label class="switch"><input type="checkbox" class="${cls}" /><span></span></label>`;

const paintSwatch = (swatch, led) => {
  const color = BW.rgbToHex(led.color);
  const on = BW.projectColor(led.color, led.maxColor) > 0.01;
  swatch.style.background = on ? color : "var(--swatch-off)";
  swatch.style.boxShadow = on ? `0 0 14px ${color}, 0 0 4px ${color}` : "none";
};

/** @param {BW.Device | Sim} source */
const buildLeds = (source) => {
  ledsContainer.innerHTML = "";
  ledControls = [];
  const leds = source?.leds ?? [];
  if (!leds.length) {
    ledsContainer.innerHTML = `<div class="faint">${source ? "This device has no LEDs." : "Connect a ring to control its LED."}</div>`;
    return;
  }
  leds.forEach((led, index) => {
    const item = document.createElement("div");
    item.className = "led-item";
    const typeName =
      {
        analogSingle: "dimmable",
        digitalSingle: "on / off",
        digitalRGB: "RGB on / off",
        analogRGB: "RGB",
      }[led.type] ?? led.type;
    let controls = "";
    if (led.type == "analogSingle")
      controls = `<input type="range" min="0" max="255" step="1" value="0" />`;
    else if (led.type == "digitalSingle") controls = switchHtml();
    else if (led.type == "digitalRGB")
      controls = ["r", "g", "b"]
        .map((c) => `<span class="faint">${c}</span>${switchHtml(c)}`)
        .join("");
    else if (led.type == "analogRGB") controls = `<input type="color" />`;
    item.innerHTML = `<div class="led-swatch"></div><div style="display:flex;flex-direction:column;gap:2px;min-width:64px"><span>LED ${index + 1}</span><span class="meta">${typeName}</span></div><div class="row" style="flex:1;justify-content:flex-end">${controls}</div>`;
    ledsContainer.appendChild(item);

    const control = { swatch: item.querySelector(".led-swatch") };
    const throttle = (fn) =>
      BW.ThrottleUtils.throttle(fn, setLedInterval, true);

    const range = item.querySelector('input[type="range"]');
    if (range) {
      control.range = range;
      range.style.accentColor = BW.rgbToHex(led.maxColor);
      const send = throttle(
        () =>
          range.isChanging &&
          source.setLed({ index, brightness: +range.value }),
      );
      range.addEventListener("input", () => send());
    }
    const colorInput = item.querySelector('input[type="color"]');
    if (colorInput) {
      control.colorInput = colorInput;
      const send = throttle(
        () =>
          colorInput.isChanging &&
          source.setLed({ index, color: colorInput.value }),
      );
      colorInput.addEventListener("input", () => send());
    }
    if (led.type == "digitalSingle") {
      const checkbox = item.querySelector('input[type="checkbox"]');
      control.checkbox = checkbox;
      const send = throttle(
        () =>
          checkbox.isChanging &&
          source.setLed({ index, brightness: checkbox.checked ? 255 : 0 }),
      );
      checkbox.addEventListener("input", () => send());
    }
    if (led.type == "digitalRGB") {
      control.rgb = ["r", "g", "b"].map((c) =>
        item.querySelector(`input.${c}`),
      );
      const send = throttle(() => {
        if (!control.rgb.some((input) => input.isChanging)) return;
        const hex = control.rgb
          .map((input) => (input.checked ? "ff" : "00"))
          .join("");
        source.setLed({ index, color: `#${hex}` });
      });
      control.rgb.forEach((input) =>
        input.addEventListener("input", () => send()),
      );
    }
    item.querySelectorAll("input").forEach(trackChanging);
    paintSwatch(control.swatch, led);
    ledControls[index] = control;
  });
};

const onSetLed = ({ ledIndex, led }) => {
  updateLedEntity(ledIndex, BW.rgbToHex(led.color));
  const control = ledControls[ledIndex];
  if (!control) return;
  paintSwatch(control.swatch, led);
  const level = BW.projectColor(led.color, led.maxColor);
  if (control.range && !control.range.isChanging)
    control.range.value = level * 255;
  if (control.checkbox && !control.checkbox.isChanging)
    control.checkbox.checked = level > 0;
  if (control.colorInput && !control.colorInput.isChanging)
    control.colorInput.value = BW.rgbToHex(led.color);
  if (control.rgb && !control.rgb.some((input) => input.isChanging)) {
    ["r", "g", "b"].forEach(
      (c, i) => (control.rgb[i].checked = (led.color?.[c] ?? 0) > 0),
    );
  }
};

// =====================================================================================================
// HEADER: connection, battery
// =====================================================================================================

const addDeviceButton = $("addDevice");
const demoButton = $("demoButton");
let canConnect = false;
try {
  canConnect = await BW.Device.CanConnect;
} catch (error) {
  console.error(error);
}
addDeviceButton.disabled = !canConnect;
if (!canConnect)
  addDeviceButton.title = "Web Bluetooth isn't available in this browser";

addDeviceButton.addEventListener("click", async () => {
  let device = getRingDevice();
  if (device) {
    addDeviceButton.disabled = true;
    addDeviceButton.innerText = "Disconnecting…";
    await device.disconnect();
    return;
  }
  addDeviceButton.disabled = true;
  addDeviceButton.innerText = "Connecting…";
  try {
    device = await BW.Device.Connect();
  } catch (error) {
    console.error(error);
  }
  if (device && !isDeviceRing(device)) {
    toast("That device isn't a ring — disconnecting");
    await device.disconnect();
    device = null;
  }
  if (!device) addDeviceButton.innerText = "Connect ring";
  addDeviceButton.disabled = false;
});

const setStatus = (state, text) => {
  $("status").dataset.state = state;
  $("statusText").textContent = text;
};
const setBattery = (level, isCharging) => {
  $("batteryLevel").textContent = level == null ? "–" : `${Math.round(level)}%`;
  const fill = $("batteryFill");
  fill.style.width = `${level ?? 0}%`;
  fill.style.background =
    level <= 15 ? COLORS.red : level <= 30 ? COLORS.amber : COLORS.green;
  $("battery").dataset.charging = String(Boolean(isCharging));
};

const resetReadouts = () => {
  Object.values(ppgPlots).forEach((p) => p.clear());
  [hrTrend, ppiBars, temperaturePlot].forEach((p) => p.clear());
  for (const key in perfusion) delete perfusion[key];
  renderPerfusion();
  recentIntervals.length = 0;
  tapCount = 0;
  $("tapCount").textContent = "0";
  [
    "hrValue",
    "ppiValue",
    "spo2Value",
    "rValue",
    "temperatureValue",
    "temperatureFValue",
  ].forEach((id) => ($(id).textContent = "--"));
  $("stepCount").textContent = "–";
  $("activityValue").textContent = "";
  Object.values(activityTiles).forEach((tile) => (tile.dataset.on = "false"));
  activityState = { active: [], since: null };
  [
    "tapSub",
    "stepSub",
    "activitySub",
    "rmssd",
    "touchesValue",
    "positionValue",
    "strengthValue",
    "areaValue",
    "gestureValue",
  ].forEach((id) => ($(id).textContent = ""));
  setQuality("hrQuality", "hrQualityText", "hrTile", null);
  setQuality("ppiQuality", "ppiQualityText", "ppiTile", null);
  setQuality("spo2Quality", "spo2QualityText", "spo2Tile", null);
  setQuality("rQuality", "rQualityText", null, null);
  $("rValue").style.color = "";
  Object.assign(trackpad, {
    bitmap: null,
    position: null,
    trail: [],
    delta: null,
    isDown: false,
    strength: null,
    area: null,
    maxArea: 0,
    gestureEffect: null,
    dirty: true,
  });
  lastRotationType = lastPositionType = null;
  $("ppgCounts").textContent = "";
};

/** @param {BW.Device | Sim} source */
const showPpgCounts = (source) => {
  const parts = [
    [source.numberOfGreenPPGSensors, "green"],
    [source.numberOfRedPPGSensors, "red"],
    [source.numberOfIrPPGSensors, "IR"],
  ]
    .filter(([n]) => n > 0)
    .map(([n, name]) => `${n} ${name}`);
  $("ppgCounts").textContent = parts.length
    ? `photodiodes: ${parts.join(" · ")}`
    : "";
};

// =====================================================================================================
// RING CONNECTION
// =====================================================================================================

onRingDeviceIsConnected((device, isConnected) => {
  addDeviceButton.innerText = getRingDevice() ? "Disconnect" : "Connect ring";
  addDeviceButton.disabled = !canConnect && !getRingDevice();
  demoButton.disabled = Boolean(getRingDevice());

  if (!isConnected) {
    setStatus("disconnected", "Not connected");
    setBattery(null, false);
    buildLeds(null);
    resetReadouts();
    refreshControls();
    $("toggleMicrophoneRecording").disabled = true;
    setMicEntity(false);
    return;
  }

  stopDemo();
  resetReadouts();
  setStatus(
    "connected",
    device.name ? `Connected · ${device.name}` : "Connected",
  );
  const signal = device.connectionAbortSignalObject;

  device.addEventListener(
    "batteryLevel",
    () => setBattery(device.batteryLevel, device.isCharging),
    { immediate: true, ...signal },
  );
  device.addEventListener(
    "isCharging",
    () => setBattery(device.batteryLevel, device.isCharging),
    { immediate: true, ...signal },
  );
  device.addEventListener(
    "getSensorConfiguration",
    () => refreshControls(),
    signal,
  );

  Object.entries(handlers).forEach(([type, handler]) => {
    device.addEventListener(type, (event) => handler(event.message), signal);
  });

  setTrackpadAspect(device);
  showPpgCounts(device);
  buildLeds(device);
  device.addEventListener("setLed", (event) => onSetLed(event.message), signal);
  setupMicrophone(device);
  refreshControls();
});

// =====================================================================================================
// MICROPHONE
// =====================================================================================================

const micButton = $("toggleMicrophoneRecording");
const micOnTouch = $("toggleMicrophoneRecordingOnTouch");
/** @type {HTMLAudioElement} */
const microphoneRecordingAudio = $("microphoneRecording");

micButton.addEventListener("click", () => getRingDevice()?.toggleMicrophone());

/** @param {BW.Device} device */
function setupMicrophone(device) {
  const signal = device.connectionAbortSignalObject;
  micButton.disabled = false;
  device.setMicrophoneConfiguration({ sampleRate: "16000", bitDepth: "4" });

  device.addEventListener(
    "microphoneRecording",
    (event) => {
      if (microphoneRecordingAudio.src)
        URL.revokeObjectURL(microphoneRecordingAudio.src);
      microphoneRecordingAudio.src = event.message.url;
    },
    signal,
  );
  device.addEventListener(
    "isRecordingMicrophone",
    () => {
      micButton.dataset.recording = String(
        Boolean(device.isRecordingMicrophone),
      );
      $("micLabel").textContent = device.isRecordingMicrophone
        ? "Stop recording"
        : "Record";
    },
    signal,
  );
  // hold the trackpad to record
  device.addEventListener(
    "trackpadTouch",
    async (event) => {
      if (!micOnTouch.checked) return;
      if (event.message.isDown) await device.startMicrophone();
      else await device.stopMicrophone();
    },
    signal,
  );
  device.addEventListener(
    "microphoneStatus",
    () => {
      const streaming = device.microphoneStatus == "streaming";
      setMicEntity(streaming);
      if (streaming) {
        device.startRecordingMicrophone();
        device.setLed({ index: 0, brightness: 100 });
      } else {
        device.stopRecordingMicrophone();
        device.setLed({ index: 0, brightness: 0 });
      }
    },
    signal,
  );
}

// =====================================================================================================
// DEMO (simulated ring, no Bluetooth)
// =====================================================================================================

class Sim {
  constructor() {
    this.types = new Set([
      "ppgGreen",
      "ppgRed",
      "ppgIr",
      "ppgHeartRate",
      "ppgPulseInterval",
      "ppgSpo2",
      "ppgSpo2R",
      "ppgGreenPerfusion",
      "ppgRedPerfusion",
      "ppgIrPerfusion",
      "temperature",
      ...orientationTypes,
      ...positionTypes,
      "tapDetector",
      "stepDetector",
      "stepCounter",
      "activity",
      "trackpadBitmaps",
      "trackpadTouches",
      "trackpadTouchPositions",
      "trackpadTouchMovements",
      "trackpadGestures",
      "trackpadTouchStrengths",
      "trackpadTouchAreas",
    ]);
    this.sensorConfiguration = Object.fromEntries(
      [...this.types].map((t) => [t, 0]),
    );
    this.numberOfGreenPPGSensors = 2;
    this.numberOfRedPPGSensors = 1;
    this.numberOfIrPPGSensors = 1;
    this.trackpadsInformation = [{ actualSize: { width: 2, height: 1 } }];
    this.leds = [
      {
        type: "analogSingle",
        color: { r: 0, g: 0, b: 0 },
        maxColor: { r: 255, g: 0, b: 0 },
      },
    ];
    this.next = {};
    this.t = 0;
    this.phase = 0;
    this.rr = 0.88;
    this.beats = [];
    this.steps = 1240;
    this.touch = { down: false, until: 1.5, angle: 0 };
  }
  hasSensorType(type) {
    return this.types.has(type);
  }
  toggleSensor(type, rate) {
    this.setSensorConfiguration({
      [type]: this.sensorConfiguration[type] > 0 ? 0 : rate,
    });
  }
  setSensorConfiguration(configuration) {
    Object.entries(configuration).forEach(([type, rate]) => {
      if (!this.types.has(type)) return;
      this.sensorConfiguration[type] = rate;
      this.next[type] = this.t;
    });
    refreshControls();
  }
  setLed({ index, brightness, color }) {
    const led = this.leds[index];
    if (!led) return;
    if (brightness != null) {
      const k = brightness / 255;
      led.color = {
        r: led.maxColor.r * k,
        g: led.maxColor.g * k,
        b: led.maxColor.b * k,
      };
    }
    onSetLed({ ledIndex: index, led });
  }
  start() {
    this.last = performance.now();
    this.timer = setInterval(() => this.tick(), 20);
    this.setSensorConfiguration({
      ppgGreen: 40,
      ppgRed: 40,
      ppgIr: 40,
      ppgHeartRate: 20,
      ppgPulseInterval: 20,
      ppgSpo2R: 20,
      ppgGreenPerfusion: 20,
      ppgRedPerfusion: 20,
      ppgIrPerfusion: 20,
      gameRotation: 20,
      acceleration: 20,
      temperature: 20,
      trackpadTouches: 20,
      trackpadTouchPositions: 20,
      trackpadTouchMovements: 20,
      trackpadBitmaps: 20,
      trackpadGestures: 5,
      trackpadTouchStrengths: 20,
      trackpadTouchAreas: 20,
      tapDetector: 5,
      stepCounter: 20,
      activity: 20,
    });
  }
  stop() {
    clearInterval(this.timer);
  }
  on(type) {
    return this.sensorConfiguration[type] > 0;
  }
  /** true when a sensor of this type is due (at its rate, or at `every` seconds for event-like ones) */
  due(type, every) {
    if (!this.on(type)) return false;
    const period = every ?? this.sensorConfiguration[type] / 1000;
    if (this.t + 1e-9 < (this.next[type] ?? 0)) return false;
    this.next[type] = Math.max((this.next[type] ?? 0) + period, this.t);
    return true;
  }
  emit(type, message) {
    handlers[type]?.(message);
  }
  pulse(phase) {
    // systolic upstroke, then a dicrotic bump
    const g = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
    return g(phase, 0.18, 0.09) + 0.35 * g(phase, 0.45, 0.07);
  }
  tick() {
    const now = performance.now();
    let dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    while (dt > 0) {
      const step = Math.min(dt, 0.01);
      dt -= step;
      this.t += step;
      this.step(step);
    }
  }
  step(dt) {
    const t = this.t;
    // heart: RR with breathing variability
    this.phase += dt / this.rr;
    if (this.phase >= 1) {
      this.phase -= 1;
      this.beats.push(this.rr);
      if (this.beats.length > 8) this.beats.shift();
      if (this.on("ppgPulseInterval"))
        this.emit("ppgPulseInterval", {
          ppgPulseInterval: {
            ppi: this.rr * 1000 + (Math.random() - 0.5) * 12,
            quality: 85 + Math.random() * 15,
          },
        });
      this.rr =
        0.88 +
        0.05 * Math.sin(t * 2 * Math.PI * 0.25) +
        (Math.random() - 0.5) * 0.02;
    }
    const p = this.pulse(this.phase);
    const n = () => Math.random() - 0.5;

    if (this.due("ppgGreen", 0.04))
      this.emit("ppgGreen", {
        timestamp: t * 1000,
        ppgGreen: [
          2550 * (1 - 0.006 * p) + n() * 0.8,
          2380 * (1 - 0.0052 * p) + n() * 0.8,
        ],
      });
    if (this.due("ppgRed", 0.04))
      this.emit("ppgRed", {
        timestamp: t * 1000,
        ppgRed: [636 * (1 - 0.0028 * p) + n() * 0.25],
      });
    if (this.due("ppgIr", 0.04))
      this.emit("ppgIr", {
        timestamp: t * 1000,
        ppgIr: [1018 * (1 - 0.0052 * p) + n() * 0.3],
      });
    if (this.due("ppgHeartRate", 1) && this.beats.length >= 3) {
      const mean = this.beats.reduce((a, b) => a + b) / this.beats.length;
      this.emit("ppgHeartRate", {
        ppgHeartRate: { bpm: 60 / mean, quality: 82 + Math.random() * 10 },
      });
    }
    if (this.due("ppgSpo2", 1))
      this.emit("ppgSpo2", { ppgSpo2: { spo2: 97 + n() * 0.6, quality: 0 } });
    if (this.due("ppgSpo2R", 4))
      this.emit("ppgSpo2R", {
        ppgSpo2R: { r: 0.53 + n() * 0.02, quality: 80 },
      });
    if (this.due("ppgGreenPerfusion", 4))
      this.emit("ppgGreenPerfusion", {
        ppgGreenPerfusion: [0.58 + n() * 0.04, 0.5 + n() * 0.04],
      });
    if (this.due("ppgRedPerfusion", 4))
      this.emit("ppgRedPerfusion", { ppgRedPerfusion: [0.27 + n() * 0.02] });
    if (this.due("ppgIrPerfusion", 4))
      this.emit("ppgIrPerfusion", { ppgIrPerfusion: [0.51 + n() * 0.03] });
    if (this.due("temperature", 1))
      this.emit("temperature", {
        temperature: 33.4 + 0.3 * Math.sin(t / 40) + n() * 0.04,
      });

    // motion: a slow wobble of the hand
    const yaw = 0.6 * Math.sin(t * 0.5) + 0.35 * t,
      pitch = 0.35 * Math.sin(t * 0.8 + 1),
      roll = 0.3 * Math.sin(t * 0.65 + 2);
    if (this.due("gameRotation")) {
      const cy = Math.cos(yaw / 2),
        sy = Math.sin(yaw / 2),
        cp = Math.cos(pitch / 2),
        sp = Math.sin(pitch / 2),
        cr = Math.cos(roll / 2),
        sr = Math.sin(roll / 2);
      this.emit("gameRotation", {
        gameRotation: {
          w: cy * cp * cr + sy * sp * sr,
          x: cy * sp * cr + sy * cp * sr,
          y: sy * cp * cr - cy * sp * sr,
          z: cy * cp * sr - sy * sp * cr,
        },
        gameRotationEuler: {
          heading: (yaw * 180) / Math.PI,
          pitch: (pitch * 180) / Math.PI,
          roll: (roll * 180) / Math.PI,
        },
      });
    }
    const deg = (r) => (r * 180) / Math.PI;
    if (this.due("orientation"))
      this.emit("orientation", {
        orientation: { heading: deg(yaw), pitch: deg(pitch), roll: deg(roll) },
      });
    if (this.due("gyroscope"))
      this.emit("gyroscope", {
        gyroscope: {
          x: deg(0.35 * 0.8 * Math.cos(t * 0.8 + 1)),
          y: deg(0.6 * 0.5 * Math.cos(t * 0.5) + 0.35),
          z: deg(0.3 * 0.65 * Math.cos(t * 0.65 + 2)),
        },
      });
    const gravity = {
      x: Math.sin(roll),
      y: -Math.sin(pitch),
      z: Math.cos(pitch) * Math.cos(roll),
    };
    const linear = {
      x: 0.05 * Math.sin(t * 3.1) + n() * 0.01,
      y: 0.04 * Math.sin(t * 2.3) + n() * 0.01,
      z: n() * 0.01,
    };
    if (this.due("gravity")) this.emit("gravity", { gravity });
    if (this.due("linearAcceleration"))
      this.emit("linearAcceleration", { linearAcceleration: linear });
    if (this.due("acceleration"))
      this.emit("acceleration", {
        acceleration: {
          x: gravity.x + linear.x,
          y: gravity.y + linear.y,
          z: gravity.z + linear.z,
        },
      });
    if (this.on("tapDetector") && Math.random() < dt / 5)
      this.emit("tapDetector", {});
    if (this.on("stepDetector") && Math.random() < dt / 2)
      this.emit("stepDetector", {});
    if (this.due("stepCounter", 3))
      this.emit("stepCounter", {
        stepCounter: (this.steps += Math.floor(Math.random() * 4)),
      });
    if (this.due("activity", 1)) {
      // a little routine: still, walking, running, cycling, in a vehicle; tilting comes and goes with the wobble
      const phase = ["still", "walking", "running", "bicycle", "vehicle"][
        Math.floor(t / 8) % 5
      ];
      const activity = {
        still: false,
        walking: false,
        running: false,
        bicycle: false,
        vehicle: false,
        tilting: Math.abs(roll) > 0.25,
      };
      activity[phase] = true;
      this.emit("activity", { activity });
    }

    // trackpad: a finger drawing loops now and then
    const touch = this.touch;
    if (t >= touch.until) {
      touch.down = !touch.down;
      touch.until = t + (touch.down ? 2.2 : 1.4);
      touch.angle = Math.random() * Math.PI * 2;
      this.emit("trackpadTouch", { isDown: touch.down });
      if (this.on("trackpadTouches"))
        this.emit("trackpadTouches", {
          trackpadTouches: [
            {
              trackpadIndex: 0,
              touchIndex: 0,
              value: touch.down ? 40 : 0,
              isDown: touch.down,
            },
          ],
        });
      if (!touch.down && this.on("trackpadGestures")) {
        // alternate taps and swipes
        touch.gestures = (touch.gestures ?? 0) + 1;
        let gesture;
        if (touch.gestures % 2) {
          gesture = {
            trackpadIndex: 0,
            gesture: "tap",
            position: {
              x: 0.25 + Math.random() * 0.5,
              y: 0.25 + Math.random() * 0.5,
            },
          };
        } else {
          const name = ["swipeLeft", "swipeRight", "swipeUp", "swipeDown"][
            Math.floor(Math.random() * 4)
          ];
          const [dx, dy] = swipeDirections[name];
          const length = 0.4 + Math.random() * 0.5;
          const drift = (Math.random() - 0.5) * 0.3;
          gesture = {
            trackpadIndex: 0,
            gesture: name,
            delta: { x: dx * length + dy * drift, y: dy * length + dx * drift },
          };
        }
        this.emit("trackpadGesture", gesture);
        this.emit("trackpadGestures", { trackpadGestures: [gesture] });
      }
    }
    if (touch.down) {
      touch.angle += dt * 3;
      const pos = {
        x: 0.5 + 0.3 * Math.cos(touch.angle),
        y: 0.5 + 0.32 * Math.sin(touch.angle * 1.5),
      };
      if (this.due("trackpadTouchPositions")) {
        this.emit("trackpadTouchPosition", { position: pos });
        this.emit("trackpadTouchPositions", { trackpadTouchPositions: [pos] });
      }
      if (this.due("trackpadTouchMovements"))
        this.emit("trackpadTouchMovement", {
          delta: {
            x: -0.3 * Math.sin(touch.angle) * 0.4,
            y: 0.48 * Math.cos(touch.angle * 1.5) * 0.4,
          },
        });
      if (this.due("trackpadBitmaps")) {
        const width = 12,
          height = 6;
        const rows = Array.from({ length: height }, (_, r) =>
          Array.from({ length: width }, (_, c) => {
            const dx = (c + 0.5) / width - pos.x,
              dy = (r + 0.5) / height - (1 - pos.y);
            return Math.hypot(dx * 2, dy) < 0.22 ? 1 : 0;
          }),
        );
        this.emit("trackpadBitmap", { bitmap: { width, height, rows } });
      }
      if (this.due("trackpadTouchStrengths"))
        this.emit("trackpadTouchStrengths", {
          trackpadTouchStrengths: [
            {
              trackpadIndex: 0,
              touchIndex: 0,
              strength: 0.6 + 0.3 * Math.sin(t * 4),
            },
          ],
        });
      if (this.due("trackpadTouchAreas"))
        this.emit("trackpadTouchAreas", {
          trackpadTouchAreas: [
            {
              trackpadIndex: 0,
              touchIndex: 0,
              area: Math.round(9 + 4 * Math.sin(t * 2)),
            },
          ],
        });
      if (this.due("trackpadTouches"))
        this.emit("trackpadTouches", {
          trackpadTouches: [
            {
              trackpadIndex: 0,
              touchIndex: 0,
              value: Math.round(40 + 20 * Math.sin(t * 3)),
              isDown: true,
            },
          ],
        });
    } else if (this.due("trackpadBitmaps")) {
      this.emit("trackpadBitmap", {
        bitmap: {
          width: 12,
          height: 6,
          rows: Array.from({ length: 6 }, () => Array(12).fill(0)),
        },
      });
    }
  }
}

function startDemo() {
  if (sim || getRingDevice()) return;
  resetReadouts();
  sim = new Sim();
  setStatus("demo", "Demo data");
  demoButton.textContent = "Stop demo";
  setBattery(82, false);
  setTrackpadAspect(sim);
  showPpgCounts(sim);
  buildLeds(sim);
  sim.start();
  refreshControls();
}
function stopDemo() {
  if (!sim) return;
  sim.stop();
  sim = null;
  demoButton.textContent = "Demo data";
  if (!getRingDevice()) {
    setStatus("disconnected", "Not connected");
    setBattery(null, false);
    buildLeds(null);
    resetReadouts();
    refreshControls();
  }
}
demoButton.addEventListener("click", () => (sim ? stopDemo() : startDemo()));

refreshControls();
if (new URLSearchParams(location.search).has("demo")) startDemo();
