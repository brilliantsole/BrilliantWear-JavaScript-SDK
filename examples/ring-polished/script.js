import * as BW from "../../build/brilliantwear.module.js";

window.BW = BW;

/** @type {import("three")} */
const THREE = window.THREE;

const $ = (id) => document.getElementById(id);

const COLORS = ["#ff5c6c", "#3ad6c5", "#7aa2ff", "#f5c451"];

// DEVICE HELPERS

/** @param {BW.Device} device */
const isDeviceRing = (device) => true || device.isRing;
const getRingDevice = () =>
  BW.DeviceManager.connectedDevices.find((device) => isDeviceRing(device));

/** @param {(device: BW.Device) => void} callback */
const onRingDeviceConnected = (callback) => {
  BW.DeviceManager.addEventListener("deviceConnected", (event) => {
    const { device } = event.message;
    if (isDeviceRing(device)) {
      callback(device);
    }
  });
};
/** @param {(device: BW.Device) => void} callback */
const onRingDeviceNotConnected = (callback) => {
  BW.DeviceManager.addEventListener("deviceNotConnected", (event) => {
    const { device } = event.message;
    if (isDeviceRing(device) && !getRingDevice()) {
      callback(device);
    }
  });
};
/** @param {(device: BW.Device, isConnected: boolean) => void} callback */
const onRingDeviceIsConnected = (callback) => {
  onRingDeviceConnected((device) => callback(device, true));
  onRingDeviceNotConnected((device) => callback(device, false));
};

/**
 * Listen to a device event for the lifetime of the current connection.
 * @param {BW.Device} device
 * @param {string} type
 * @param {(event: any) => void} listener
 * @param {object} [options]
 */
const listen = (device, type, listener, options = {}) =>
  device.addEventListener(type, listener, {
    ...options,
    ...device.connectionAbortSignalObject,
  });

// THEME

const THEME_KEY = "ring-demo-theme";
const SKY_COLORS = { dark: "#10131a", light: "#eef0f4" };
const theme = { gridColor: "#232938" };
const themeToggle = document.getElementById("themeToggle");

/** @param {"dark"|"light"} name */
const applyTheme = (name) => {
  const root = document.documentElement;
  if (name === "light") root.dataset.theme = "light";
  else delete root.dataset.theme;

  const next = name === "light" ? "dark" : "light";
  themeToggle.setAttribute("aria-label", `switch to ${next} mode`);
  themeToggle.title = `switch to ${next} mode`;

  theme.gridColor = getComputedStyle(root).getPropertyValue("--line").trim();
  document.querySelector("a-sky")?.setAttribute("color", SKY_COLORS[name]);
  // sparklines are created further down; redraw them if they exist yet
  window.dispatchEvent(new Event("themechange"));
};
const currentTheme = () =>
  document.documentElement.dataset.theme === "light" ? "light" : "dark";

themeToggle.addEventListener("click", () => {
  const name = currentTheme() === "light" ? "dark" : "light";
  applyTheme(name);
  try {
    localStorage.setItem(THEME_KEY, name);
  } catch {}
});
applyTheme(currentTheme());

// SMALL UTILITIES

const json = (value) => JSON.stringify(value, null, 2);
const timeString = () => new Date().toLocaleTimeString([], { hour12: false });
const formatDuration = (ms) => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
/** Retrigger a one-shot CSS animation */
const pulse = (element) => {
  element.classList.remove("pulse");
  void element.offsetWidth;
  element.classList.add("pulse");
};
/** Find the first number inside an arbitrary payload */
const firstNumber = (value) => {
  if (typeof value === "number") return value;
  if (Array.isArray(value)) {
    for (const item of value) {
      const n = firstNumber(item);
      if (n != undefined) return n;
    }
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      const n = firstNumber(item);
      if (n != undefined) return n;
    }
  }
  return undefined;
};
/** Turn an activity / gesture payload into a short human label */
const describe = (value) => {
  if (value == undefined) return "–";
  if (typeof value === "string" || typeof value === "number")
    return String(value);
  if (Array.isArray(value)) return value.map(describe).join(", ") || "–";
  if (typeof value === "object") {
    for (const key of ["type", "gesture", "name", "activity", "label"]) {
      if (typeof value[key] === "string") return value[key];
    }
    const active = Object.entries(value)
      .filter(([, v]) => v === true || (typeof v === "number" && v > 0))
      .map(([k]) => k);
    if (active.length) return active.join(", ");
  }
  return "–";
};

// EVENT LOG

const eventLog = $("eventLog");
const logEmpty = $("logEmpty");
/**
 * @param {string} tag
 * @param {string} text
 * @param {"red"|"teal"|"blue"|"amber"|""} tone
 */
const logEvent = (tag, text, tone = "") => {
  logEmpty.hidden = true;
  const li = document.createElement("li");
  if (tone) li.className = `tone-${tone}`;
  const time = document.createElement("span");
  time.className = "log-time";
  time.textContent = timeString();
  const tagEl = document.createElement("span");
  tagEl.className = "log-tag";
  tagEl.textContent = tag;
  const textEl = document.createElement("span");
  textEl.textContent = text;
  li.append(time, tagEl, textEl);
  eventLog.prepend(li);
  while (eventLog.children.length > 50) eventLog.lastElementChild.remove();
};

// CONNECTION

const connectionText = $("connectionText");
/** @param {"connected"|"connecting"|"disconnected"} state */
const setConnectionState = (state, label) => {
  document.body.dataset.connection = state;
  connectionText.textContent = label ?? state;
};

/** @type {HTMLButtonElement} */
const addDeviceButton = $("addDevice");
const canConnect = await BW.Device.CanConnect;
addDeviceButton.disabled = !canConnect;
if (!canConnect) setConnectionState("disconnected", "bluetooth unavailable");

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
  setConnectionState("connecting", "connecting…");
  try {
    device = await BW.Device.Connect();
  } catch (error) {
    console.error(error);
    device = undefined;
  }
  if (device) {
    if (!isDeviceRing(device)) {
      window.alert("device isn't a ring - disconnecting now");
      await device.disconnect();
      addDeviceButton.innerText = "Connect ring";
    }
  } else {
    addDeviceButton.innerText = "Connect ring";
    if (!getRingDevice()) setConnectionState("disconnected");
  }
  addDeviceButton.disabled = false;
});

onRingDeviceIsConnected((device, isConnected) => {
  const hasDevice = Boolean(getRingDevice());
  addDeviceButton.innerText = hasDevice ? "Disconnect" : "Connect ring";
  addDeviceButton.disabled = false;
  if (isConnected) {
    setConnectionState("connected", device.name || "connected");
    logEvent("device", `connected to ${device.name || "ring"}`, "teal");
  } else {
    setConnectionState("disconnected");
    logEvent("device", "disconnected", "amber");
  }
});

// A-FRAME

const scene = document.querySelector("a-scene");
const targetEntity = scene.querySelector(".target");
const targetPositionEntity = targetEntity.querySelector(".position");
const touchpadEntity = targetEntity.querySelector(".touchpad");
const ledEntity = targetEntity.querySelector(".led");
const micEntity = targetEntity.querySelector(".mic");

/** @param {HTMLCanvasElement} canvas */
const getTexture = (canvas) => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.center.set(0.5, 0.5);
  texture.rotation = -Math.PI / 2;
  return texture;
};
/** @param {import("three").CanvasTexture<HTMLCanvasElement>} texture */
const applyTouchpadTexture = (texture) => {
  const mesh = touchpadEntity.getObject3D("mesh");
  if (!mesh || !mesh.material) return;
  if (mesh.material.map !== texture) {
    mesh.material.map = texture;
    mesh.material.color.set("white");
    mesh.material.needsUpdate = true;
  }
  texture.needsUpdate = true;
};
const clearTouchpadTexture = () => {
  const mesh = touchpadEntity.getObject3D("mesh");
  if (!mesh || !mesh.material) return;
  mesh.material.map = null;
  mesh.material.color.set("#111");
  mesh.material.needsUpdate = true;
};

/** @param {BW.Vector3?} acceleration */
const updateTargetPosition = (acceleration) => {
  const { x, y, z } = acceleration ?? { x: 0, y: 0, z: 0 };
  targetPositionEntity.object3D.position.set(x, y, z).multiplyScalar(0.05);
};
/** @param {BW.Euler?} orientation */
const updateTargetEuler = (orientation) => {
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
  const { x, y, z, w } = quaternion;
  targetPositionEntity.object3D.quaternion.set(x, y, z, w);
};

// LIVE READOUTS

class VectorReadout {
  /**
   * @param {HTMLElement} container
   * @param {string[]} keys
   * @param {number} range initial full-scale value (grows automatically)
   */
  constructor(container, keys, range = 1) {
    this.keys = keys;
    this.range = range;
    container.replaceChildren();
    this.rows = keys.map((key, i) => {
      const row = document.createElement("div");
      row.className = "axis";
      row.innerHTML = `<span class="axis-key">${key}</span><div class="axis-track"><div class="axis-fill"></div></div><span class="axis-value">0.00</span>`;
      container.appendChild(row);
      const fill = row.querySelector(".axis-fill");
      fill.style.background = COLORS[i % COLORS.length];
      return { fill, value: row.querySelector(".axis-value") };
    });
  }
  /** @param {Record<string, number>} values */
  update(values) {
    this.keys.forEach((key, i) => {
      const v = Number(values?.[key] ?? 0);
      this.range = Math.max(this.range, Math.abs(v));
      const half = (Math.min(1, Math.abs(v) / this.range) || 0) * 50;
      const { fill, value } = this.rows[i];
      fill.style.left = v < 0 ? `${50 - half}%` : "50%";
      fill.style.width = `${half}%`;
      value.textContent = v.toFixed(Math.abs(v) >= 100 ? 1 : 2);
    });
  }
}

class Sparkline {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas, length = 150) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.length = length;
    this.setKeys([]);
  }
  /** @param {string[]} keys */
  setKeys(keys) {
    this.keys = keys;
    this.data = keys.map(() => []);
    this.draw();
  }
  /** @param {Record<string, number>} values */
  push(values) {
    this.keys.forEach((key, i) => {
      const series = this.data[i];
      series.push(Number(values?.[key] ?? 0));
      if (series.length > this.length) series.shift();
    });
    this.dirty = true;
  }
  draw() {
    const { canvas, context } = this;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    context.clearRect(0, 0, w, h);

    context.strokeStyle = theme.gridColor;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, h / 2);
    context.lineTo(w, h / 2);
    context.stroke();

    let max = 1e-6;
    this.data.forEach((s) =>
      s.forEach((v) => (max = Math.max(max, Math.abs(v)))),
    );
    const pad = 6 * dpr;

    this.data.forEach((series, i) => {
      if (series.length < 2) return;
      context.strokeStyle = COLORS[i % COLORS.length];
      context.lineWidth = 1.5 * dpr;
      context.lineJoin = "round";
      context.beginPath();
      series.forEach((v, j) => {
        const x = (j / (this.length - 1)) * w;
        const y = h / 2 - (v / max) * (h / 2 - pad);
        j ? context.lineTo(x, y) : context.moveTo(x, y);
      });
      context.stroke();
    });
    this.dirty = false;
  }
}

const rotationSpark = new Sparkline($("rotationSpark"));
const positionSpark = new Sparkline($("positionSpark"));
window.addEventListener("themechange", () => {
  rotationSpark.draw();
  positionSpark.draw();
});

// MOTION MODES

const ROTATION_MODES = {
  none: { label: "off" },
  gameRotation: {
    label: "game rotation",
    keys: ["x", "y", "z", "w"],
    range: 1,
  },
  orientation: {
    label: "orientation",
    keys: ["heading", "pitch", "roll"],
    range: 180,
  },
  gyroscope: { label: "gyroscope", keys: ["x", "y", "z"], range: 1 },
};
const POSITION_MODES = {
  none: { label: "off" },
  linearAcceleration: {
    label: "linear accel",
    keys: ["x", "y", "z"],
    range: 1,
  },
  acceleration: { label: "acceleration", keys: ["x", "y", "z"], range: 1 },
  gravity: { label: "gravity", keys: ["x", "y", "z"], range: 1 },
};

/**
 * @param {HTMLElement} container
 * @param {(value: string) => void} onSelect
 */
const setupSegmented = (container, onSelect) => {
  const buttons = Array.from(container.querySelectorAll("button"));
  buttons.forEach((button) =>
    button.addEventListener("click", () => onSelect(button.dataset.value)),
  );
  return {
    /** @param {string} value */
    setValue(value) {
      buttons.forEach((b) =>
        b.classList.toggle("active", b.dataset.value === value),
      );
    },
    /** @param {BW.Device?} device */
    setAvailability(device) {
      buttons.forEach((b) => {
        b.disabled =
          !device ||
          (b.dataset.value !== "none" &&
            !device.hasSensorType(b.dataset.value));
      });
    },
  };
};

/**
 * Builds one motion "lane" (rotation or position): segmented control,
 * readout bars, sparkline, HUD badge.
 */
const createMotionLane = ({
  modes,
  segmentId,
  readoutId,
  labelId,
  badgeId,
  spark,
  emptyText,
  reset,
}) => {
  let mode = "none";
  /** @type {VectorReadout?} */
  let readout = null;
  const readoutEl = $(readoutId);

  const segment = setupSegmented($(segmentId), (value) => {
    const device = getRingDevice();
    if (!device) return;
    const configuration = {};
    Object.keys(modes)
      .filter((key) => key !== "none")
      .forEach((key) => {
        if (device.hasSensorType(key))
          configuration[key] = key === value ? 20 : 0;
      });
    device.setSensorConfiguration(configuration);
  });

  const setMode = (next) => {
    segment.setValue(next);
    if (next === mode) return;
    mode = next;
    const { label, keys, range } = modes[mode];
    $(labelId).textContent = label;
    $(badgeId).textContent = label;
    if (keys) {
      readout = new VectorReadout(readoutEl, keys, range);
      spark.setKeys(keys);
    } else {
      readout = null;
      readoutEl.innerHTML = `<span class="readout-empty">${emptyText}</span>`;
      spark.setKeys([]);
    }
    reset();
  };

  return {
    segment,
    setMode,
    /** @param {BW.Device} device */
    syncFromDevice(device) {
      const active = Object.keys(modes).find(
        (key) => key !== "none" && device.sensorConfiguration[key] > 0,
      );
      setMode(active ?? "none");
    },
    /** @param {string} type @param {Record<string, number>} values */
    push(type, values) {
      if (type !== mode || !readout) return;
      readout.update(values);
      spark.push(values);
    },
  };
};

const rotationLane = createMotionLane({
  modes: ROTATION_MODES,
  segmentId: "rotationMode",
  readoutId: "rotationReadout",
  labelId: "rotationLabel",
  badgeId: "rotationBadge",
  spark: rotationSpark,
  emptyText: "No rotation sensor active",
  reset: () => updateTargetEuler(),
});
const positionLane = createMotionLane({
  modes: POSITION_MODES,
  segmentId: "positionMode",
  readoutId: "positionReadout",
  labelId: "positionLabel",
  badgeId: "positionBadge",
  spark: positionSpark,
  emptyText: "No position sensor active",
  reset: () => updateTargetPosition(),
});

onRingDeviceIsConnected((device, isConnected) => {
  rotationLane.segment.setAvailability(isConnected ? device : null);
  positionLane.segment.setAvailability(isConnected ? device : null);
  if (!isConnected) {
    rotationLane.setMode("none");
    positionLane.setMode("none");
    return;
  }
  listen(device, "getSensorConfiguration", () => {
    rotationLane.syncFromDevice(device);
    positionLane.syncFromDevice(device);
  });

  // rotation streams
  listen(device, "gameRotation", (event) => {
    const { gameRotation, timestamp } = event.message;
    $("gameRotationData").textContent = json({ gameRotation, timestamp });
    updateTargetQuaternion(gameRotation);
    rotationLane.push("gameRotation", gameRotation);
  });
  listen(device, "orientation", (event) => {
    const { orientation, timestamp } = event.message;
    $("orientationData").textContent = json({ orientation, timestamp });
    updateTargetEuler(orientation);
    rotationLane.push("orientation", orientation);
  });
  listen(device, "gyroscope", (event) => {
    const { gyroscope, timestamp } = event.message;
    $("gyroscopeData").textContent = json({ gyroscope, timestamp });
    const { x: pitch, y: heading, z: roll } = gyroscope;
    updateTargetEuler({ pitch, heading, roll });
    rotationLane.push("gyroscope", gyroscope);
  });

  // position streams
  ["acceleration", "linearAcceleration", "gravity"].forEach((type) => {
    listen(device, type, (event) => {
      const vector = event.message[type];
      const { timestamp } = event.message;
      $(`${type}Data`).textContent = json({ [type]: vector, timestamp });
      updateTargetPosition(vector);
      positionLane.push(type, vector);
    });
  });
});

// SENSOR CHIPS (generic on/off toggles)

const sensorChips = Array.from(document.querySelectorAll(".chip[data-sensor]"));
sensorChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    getRingDevice()?.toggleSensor(
      chip.dataset.sensor,
      Number(chip.dataset.rate ?? 20),
    );
  });
});
const updateSensorChips = () => {
  const device = getRingDevice();
  const connected = Boolean(device?.isConnected);
  sensorChips.forEach((chip) => {
    const type = chip.dataset.sensor;
    const on = connected && device.sensorConfiguration[type] > 0;
    chip.classList.toggle("on", on);
    chip.setAttribute("aria-pressed", String(on));
    chip.disabled = !connected || !device.hasSensorType(type);
  });
};

onRingDeviceIsConnected((device, isConnected) => {
  updateSensorChips();
  if (!isConnected) return;
  listen(device, "getSensorConfiguration", updateSensorChips);

  // raw data panes for every chip-driven sensor
  sensorChips.forEach((chip) => {
    const type = chip.dataset.sensor;
    const pre = document.querySelector(`pre[data-raw="${type}"]`);
    if (!pre) return;
    listen(device, type, (event) => {
      const { timestamp, [type]: value } = event.message;
      pre.textContent = json(
        value === undefined ? event.message : { [type]: value, timestamp },
      );
    });
  });
});

// BATTERY + CHARGING

const batteryEl = $("battery");
const batteryFill = $("batteryFill");
const batteryLevelSpan = $("batteryLevel");
const renderBattery = (level) => {
  if (level == undefined) {
    batteryLevelSpan.textContent = "--";
    batteryFill.style.width = "0%";
    batteryEl.classList.remove("low", "mid", "charging");
    return;
  }
  batteryLevelSpan.textContent = level;
  batteryFill.style.width = `${level}%`;
  batteryEl.classList.toggle("low", level <= 15);
  batteryEl.classList.toggle("mid", level > 15 && level <= 40);
};
onRingDeviceIsConnected((device, isConnected) => {
  if (!isConnected) return renderBattery(undefined);
  listen(device, "batteryLevel", () => renderBattery(device.batteryLevel), {
    immediate: true,
  });
  listen(
    device,
    "isCharging",
    () => {
      batteryEl.classList.toggle("charging", Boolean(device.isCharging));
      batteryEl.title = device.isCharging ? "charging" : "battery";
    },
    { immediate: true },
  );
});

// TRACKPAD

/** @type {HTMLCanvasElement} */
const trackpadCanvas = $("trackpadCanvas");
const trackpadContext = trackpadCanvas.getContext("2d");
const trackpadTexture = getTexture(trackpadCanvas);

const trackpad = {
  /** @type {BW.Vector2?} */ position: null,
  /** @type {{x:number,y:number,t:number}[]} */ trail: [],
  /** @type {BW.Vector2?} */ delta: null,
  deltaTime: 0,
  bitmap: null,
  isDown: false,
  /** @type {{x:number,y:number,t:number}[]} */ ripples: [],
  gesture: { label: "", t: 0 },
  hasData: false,
  dirty: true,
};

const TRAIL_MS = 600;
const RIPPLE_MS = 600;
const LABEL_MS = 1200;

/** @param {BW.Device} device */
const sizeTrackpadCanvas = (device) => {
  const size = device.trackpadsInformation?.[0]?.actualSize;
  const aspect = size?.width && size?.height ? size.width / size.height : 1;
  const base = 300;
  trackpadCanvas.height = base;
  trackpadCanvas.width = Math.round(base * aspect);
  trackpadTexture.dispose();
  trackpadTexture.needsUpdate = true;
  trackpad.dirty = true;
};

const markTrackpad = () => {
  trackpad.dirty = true;
  trackpad.hasData = true;
};

const drawTrackpad = (now) => {
  const ctx = trackpadContext;
  const { width: w, height: h } = trackpadCanvas;

  ctx.fillStyle = "#07080c";
  ctx.fillRect(0, 0, w, h);

  // grid
  ctx.strokeStyle = "#161a24";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 6; i++) {
    ctx.moveTo((i / 6) * w, 0);
    ctx.lineTo((i / 6) * w, h);
    ctx.moveTo(0, (i / 6) * h);
    ctx.lineTo(w, (i / 6) * h);
  }
  ctx.stroke();
  ctx.strokeStyle = "#232938";
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  // bitmap
  const bitmap = trackpad.bitmap;
  if (bitmap) {
    const cw = w / bitmap.width;
    const ch = h / bitmap.height;
    ctx.fillStyle = "rgba(255, 77, 94, 0.45)";
    bitmap.rows.forEach((row, r) =>
      row.forEach((value, c) => {
        if (value) ctx.fillRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
      }),
    );
  }

  // trail
  trackpad.trail = trackpad.trail.filter((p) => now - p.t < TRAIL_MS);
  if (trackpad.trail.length > 1) {
    ctx.lineCap = "round";
    for (let i = 1; i < trackpad.trail.length; i++) {
      const a = trackpad.trail[i - 1];
      const b = trackpad.trail[i];
      const alpha = 1 - (now - b.t) / TRAIL_MS;
      ctx.strokeStyle = `rgba(255, 92, 108, ${alpha * 0.8})`;
      ctx.lineWidth = 2 + alpha * 4;
      ctx.beginPath();
      ctx.moveTo(a.x * w, (1 - a.y) * h);
      ctx.lineTo(b.x * w, (1 - b.y) * h);
      ctx.stroke();
    }
  }

  // movement vector
  if (trackpad.delta && now - trackpad.deltaTime < 400) {
    const alpha = 1 - (now - trackpad.deltaTime) / 400;
    const scalar = 2;
    const tx = (trackpad.delta.x * scalar + 0.5) * w;
    const ty = (1 - trackpad.delta.y * scalar - 0.5) * h;
    ctx.strokeStyle = `rgba(58, 214, 197, ${alpha})`;
    ctx.fillStyle = `rgba(58, 214, 197, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    const angle = Math.atan2(ty - h / 2, tx - w / 2);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(
      tx - 10 * Math.cos(angle - 0.45),
      ty - 10 * Math.sin(angle - 0.45),
    );
    ctx.lineTo(
      tx - 10 * Math.cos(angle + 0.45),
      ty - 10 * Math.sin(angle + 0.45),
    );
    ctx.closePath();
    ctx.fill();
  }

  // ripples
  trackpad.ripples = trackpad.ripples.filter((r) => now - r.t < RIPPLE_MS);
  trackpad.ripples.forEach((r) => {
    const p = (now - r.t) / RIPPLE_MS;
    ctx.strokeStyle = `rgba(245, 196, 81, ${1 - p})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r.x * w, (1 - r.y) * h, 8 + p * 40, 0, Math.PI * 2);
    ctx.stroke();
  });

  // touch point
  if (
    trackpad.position &&
    (trackpad.isDown || now - (trackpad.trail.at(-1)?.t ?? 0) < TRAIL_MS)
  ) {
    const { x, y } = trackpad.position;
    ctx.save();
    ctx.shadowColor = "#ff4d5e";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#ff4d5e";
    ctx.beginPath();
    ctx.arc(x * w, (1 - y) * h, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(x * w, (1 - y) * h, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // gesture label
  const labelAge = now - trackpad.gesture.t;
  if (trackpad.gesture.label && labelAge < LABEL_MS) {
    const alpha = 1 - labelAge / LABEL_MS;
    ctx.font = `600 ${Math.round(Math.min(w, h) / 11)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = `rgba(232, 235, 242, ${alpha})`;
    ctx.fillText(trackpad.gesture.label, w / 2, 12);
  }

  const animating =
    trackpad.trail.length > 0 ||
    trackpad.ripples.length > 0 ||
    labelAge < LABEL_MS ||
    (trackpad.delta && now - trackpad.deltaTime < 400);
  return animating;
};

// one render loop for trackpad + sparklines
let trackpadAnimating = false;
const frame = (now) => {
  if (trackpad.dirty || trackpadAnimating) {
    trackpadAnimating = drawTrackpad(now);
    if (trackpad.hasData) applyTouchpadTexture(trackpadTexture);
    trackpad.dirty = false;
  }
  if (rotationSpark.dirty) rotationSpark.draw();
  if (positionSpark.dirty) positionSpark.draw();
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// trackpad side stats
const touchState = $("touchState");
const strengthValue = $("strengthValue");
const strengthMeter = $("strengthMeter");
const areaValue = $("areaValue");
const areaMeter = $("areaMeter");
const gestureValue = $("gestureValue");
const meterRanges = { strength: 1, area: 1 };
const setMeter = (key, value, valueEl, meterEl) => {
  if (value == undefined) {
    valueEl.textContent = "–";
    meterEl.style.width = "0%";
    return;
  }
  meterRanges[key] = Math.max(meterRanges[key], Math.abs(value));
  valueEl.textContent = Number.isInteger(value) ? value : value.toFixed(2);
  meterEl.style.width = `${(Math.abs(value) / meterRanges[key]) * 100}%`;
};
const setTouchDown = (isDown) => {
  trackpad.isDown = isDown;
  touchState.classList.toggle("down", isDown);
  touchState.textContent = isDown ? "touching" : "idle";
  trackpad.dirty = true;
};

onRingDeviceIsConnected((device, isConnected) => {
  if (!isConnected) {
    Object.assign(trackpad, {
      position: null,
      trail: [],
      delta: null,
      bitmap: null,
      ripples: [],
      hasData: false,
      dirty: true,
    });
    trackpad.gesture = { label: "", t: 0 };
    setTouchDown(false);
    setMeter("strength", undefined, strengthValue, strengthMeter);
    setMeter("area", undefined, areaValue, areaMeter);
    gestureValue.textContent = "–";
    clearTouchpadTexture();
    return;
  }

  sizeTrackpadCanvas(device);

  listen(device, "trackpadTouchPosition", (event) => {
    const { position } = event.message;
    trackpad.position = position;
    trackpad.trail.push({ x: position.x, y: position.y, t: performance.now() });
    markTrackpad();
  });
  listen(device, "trackpadTouchMovement", (event) => {
    trackpad.delta = event.message.delta;
    trackpad.deltaTime = performance.now();
    markTrackpad();
  });
  listen(device, "trackpadGesture", (event) => {
    const { message } = event;
    const now = performance.now();
    if (message.position) {
      trackpad.ripples.push({
        x: message.position.x,
        y: message.position.y,
        t: now,
      });
    } else if (message.delta) {
      trackpad.delta = message.delta;
      trackpad.deltaTime = now;
    }
    let label = describe(message);
    if (label === "–") label = message.position ? "tap" : "swipe";
    trackpad.gesture = { label, t: now };
    gestureValue.textContent = label;
    logEvent("gesture", label, "blue");
    markTrackpad();
  });
  listen(device, "trackpadBitmap", (event) => {
    trackpad.bitmap = event.message.bitmap;
    markTrackpad();
  });
  listen(device, "trackpadTouch", (event) => {
    const isDown = Boolean(event.message.isDown);
    if (isDown !== trackpad.isDown) {
      logEvent("touch", isDown ? "finger down" : "finger up");
    }
    setTouchDown(isDown);
  });
  listen(device, "trackpadTap", () => {
    const p = trackpad.position ?? { x: 0.5, y: 0.5 };
    trackpad.ripples.push({ x: p.x, y: p.y, t: performance.now() });
    logEvent("tap", "trackpad tap", "amber");
    markTrackpad();
  });
  listen(device, "trackpadTouchStrengths", (event) => {
    setMeter(
      "strength",
      firstNumber(event.message.trackpadTouchStrengths),
      strengthValue,
      strengthMeter,
    );
  });
  listen(device, "trackpadTouchAreas", (event) => {
    setMeter(
      "area",
      firstNumber(event.message.trackpadTouchAreas),
      areaValue,
      areaMeter,
    );
  });
});

// ACTIVITY & SENSORS

const temperatureTile = $("temperatureTile");
const stepsTile = $("stepsTile");
const tapTile = $("tapTile");
const activityTile = $("activityTile");
let tapCount = 0;
let detectedSteps = 0;

onRingDeviceIsConnected((device, isConnected) => {
  if (!isConnected) {
    $("temperatureValue").textContent = "–";
    $("stepCounterValue").textContent = "–";
    $("activityValue").textContent = "–";
    ["temperatureSub", "stepSub", "tapSub", "activitySub"].forEach(
      (id) => ($(id).innerHTML = "&nbsp;"),
    );
    tapCount = 0;
    detectedSteps = 0;
    $("tapCount").textContent = "0";
    return;
  }

  listen(device, "temperature", (event) => {
    const { temperature } = event.message;
    $("temperatureValue").textContent =
      typeof temperature === "number"
        ? temperature.toFixed(1)
        : String(temperature);
    $("temperatureSub").textContent = `updated ${timeString()}`;
  });
  listen(device, "stepCounter", (event) => {
    const { stepCounter } = event.message;
    $("stepCounterValue").textContent = Number(stepCounter).toLocaleString();
    $("stepSub").textContent = `counter · ${timeString()}`;
  });
  listen(device, "stepDetector", () => {
    detectedSteps++;
    if (!(device.sensorConfiguration.stepCounter > 0)) {
      $("stepCounterValue").textContent = detectedSteps.toLocaleString();
    }
    $("stepSub").textContent = `step · ${timeString()}`;
    pulse(stepsTile);
    logEvent("step", "step detected", "teal");
  });
  listen(device, "tapDetector", () => {
    tapCount++;
    $("tapCount").textContent = tapCount;
    $("tapSub").textContent = `last ${timeString()}`;
    pulse(tapTile);
    logEvent("tap", "tap detected", "amber");
  });
  listen(device, "activity", (event) => {
    const label = describe(event.message.activity);
    const previous = $("activityValue").textContent;
    $("activityValue").textContent = label;
    $("activitySub").textContent = timeString();
    if (label !== previous) {
      pulse(activityTile);
      logEvent("activity", label, "blue");
    }
  });
  listen(device, "temperature", () => pulse(temperatureTile));
});

// LED

const ledBulb = $("ledBulb");
const ledMeta = $("ledMeta");
const ledControls = $("ledControls");
const setLedInterval = 20;

/** @param {string} hex */
const isOff = (hex) => /^#?0{6}$/i.test(hex);

/**
 * @param {number} index
 * @param {string} color hex
 */
const updateLed = (index, color) => {
  if (index != 0) {
    console.error(`invalid led index ${index}`);
    return;
  }
  // 3D model
  const material = ledEntity.getObject3D("mesh")?.material;
  if (material) {
    material.color.set(color);
    if (material.emissive) {
      material.emissive.set(color);
      material.emissiveIntensity = isOff(color) ? 0 : 1.5;
    }
  } else {
    ledEntity.setAttribute("color", color);
  }
  // preview bulb
  if (isOff(color)) {
    ledBulb.style.background = "";
    ledBulb.style.boxShadow = "";
    ledMeta.textContent = "off";
  } else {
    ledBulb.style.background = color;
    ledBulb.style.boxShadow = `0 0 24px ${color}, 0 0 6px ${color} inset`;
    ledMeta.textContent = color;
  }
};

/** @type {Record<BW.LedType, HTMLTemplateElement>} */
const setLedTemplates = {
  analogSingle: $("analogSingleLedTemplate"),
  digitalSingle: $("digitalSingleLedTemplate"),
  digitalRGB: $("digitalRGBLedTemplate"),
  analogRGB: $("analogRGBLedTemplate"),
};
/** @type {{range?: HTMLInputElement, colorInput?: HTMLInputElement, checkbox?: HTMLInputElement}[]} */
const setLedContainers = [];

onRingDeviceIsConnected((device, isConnected) => {
  setLedContainers.length = 0;
  ledControls.replaceChildren();

  if (!isConnected) {
    ledControls.innerHTML = `<span class="muted-note">Connect to control the LED.</span>`;
    updateLed(0, "#000000");
    return;
  }

  if (!device.leds?.length) {
    ledControls.innerHTML = `<span class="muted-note">This device reports no LEDs.</span>`;
  }

  device.leds.forEach((led, index) => {
    const template = setLedTemplates[led.type];
    if (!template) return;
    const setLedContainer = template.content
      .cloneNode(true)
      .querySelector(".setLed");
    setLedContainer.querySelector(".led-name").textContent = `LED ${index}`;

    /** @type {HTMLInputElement} */
    const range = setLedContainer.querySelector(`input[type="range"]`);
    const onRangeInput = BW.ThrottleUtils.throttle(
      () => {
        if (!range.isChanging) return;
        device.setLed({ index, brightness: +range.value });
      },
      setLedInterval,
      true,
    );
    range?.addEventListener("input", () => onRangeInput());

    /** @type {HTMLInputElement} */
    const colorInput = setLedContainer.querySelector(`input[type="color"]`);
    const onColorInput = BW.ThrottleUtils.throttle(
      () => {
        if (!colorInput.isChanging) return;
        device.setLed({ index, color: colorInput.value });
      },
      setLedInterval,
      true,
    );
    colorInput?.addEventListener("input", () => onColorInput());
    if (colorInput?.disabled) {
      colorInput.value = BW.rgbToHex(led.maxColor);
    }

    /** @type {HTMLInputElement} */
    const checkbox = setLedContainer.querySelector(`input[type="checkbox"]`);
    const onCheckboxInput = BW.ThrottleUtils.throttle(
      () => {
        if (!checkbox.isChanging) return;
        device.setLed({ index, brightness: checkbox.checked ? 255 : 0 });
      },
      setLedInterval,
      true,
    );
    checkbox?.addEventListener("input", () => onCheckboxInput());

    [range, colorInput, checkbox].forEach((input) => {
      input?.addEventListener("focusin", () => (input.isChanging = true));
      input?.addEventListener("focusout", () => (input.isChanging = false));
      input?.addEventListener("mousedown", () => (input.isChanging = true));
      input?.addEventListener("pointerdown", () => (input.isChanging = true));
      if (input?.type != "color") {
        input?.addEventListener("change", () => (input.isChanging = false));
      }
    });

    setLedContainers[index] = { range, colorInput, checkbox };
    ledControls.appendChild(setLedContainer);
  });

  listen(device, "setLed", (event) => {
    const { ledIndex, led } = event.message;
    const color = BW.rgbToHex(led.color);
    updateLed(ledIndex, color);

    const inputs = setLedContainers[ledIndex];
    if (!inputs) return;
    const { range, checkbox, colorInput } = inputs;
    if (colorInput && !colorInput.disabled && !colorInput.isChanging) {
      colorInput.value = color;
    }
    if (checkbox && !checkbox.isChanging) {
      checkbox.checked = BW.projectColor(led.color, led.maxColor) > 0;
    }
    if (range && !range.isChanging) {
      range.value = BW.projectColor(led.color, led.maxColor) * 255;
    }
  });
});

// MICROPHONE

/** @type {HTMLButtonElement} */
const toggleMicrophoneRecordingButton = $("toggleMicrophoneRecording");
/** @type {HTMLInputElement} */
const toggleMicrophoneRecordingOnTapCheckbox = $(
  "toggleMicrophoneRecordingOnTap",
);
/** @type {HTMLAudioElement} */
const microphoneRecordingAudio = $("microphoneRecording");
const micStatusText = $("micStatusText");
const micTimer = $("micTimer");
const hudTimer = $("hudTimer");

let recordingStartedAt = 0;
let recordingTimerId = 0;
const startTimer = () => {
  recordingStartedAt = performance.now();
  clearInterval(recordingTimerId);
  const tick = () => {
    const text = formatDuration(performance.now() - recordingStartedAt);
    micTimer.textContent = text;
    hudTimer.textContent = text;
  };
  tick();
  recordingTimerId = setInterval(tick, 250);
};
const stopTimer = () => clearInterval(recordingTimerId);

toggleMicrophoneRecordingButton.addEventListener("click", () => {
  getRingDevice()?.toggleMicrophone();
});

// enabling "record on tap" also switches on the tap detector it relies on
toggleMicrophoneRecordingOnTapCheckbox.addEventListener("change", () => {
  const device = getRingDevice();
  if (
    toggleMicrophoneRecordingOnTapCheckbox.checked &&
    device?.hasSensorType("tapDetector") &&
    !(device.sensorConfiguration.tapDetector > 0)
  ) {
    device.toggleSensor("tapDetector", 5);
  }
});

const setMicStreaming = (streaming) => {
  document.body.classList.toggle("mic-streaming", streaming);
  micEntity.setAttribute("color", streaming ? "red" : "black");
};

onRingDeviceIsConnected((device, isConnected) => {
  toggleMicrophoneRecordingButton.disabled = !isConnected;
  if (!isConnected) {
    setMicStreaming(false);
    stopTimer();
    micStatusText.textContent = "idle";
    return;
  }

  device.setMicrophoneConfiguration({ sampleRate: "16000", bitDepth: "4" });

  listen(device, "microphoneRecording", (event) => {
    if (microphoneRecordingAudio.src) {
      URL.revokeObjectURL(microphoneRecordingAudio.src);
    }
    microphoneRecordingAudio.src = event.message.url;
    logEvent("mic", `recording ready (${micTimer.textContent})`, "red");
  });
  listen(device, "isRecordingMicrophone", () => {
    toggleMicrophoneRecordingButton.setAttribute(
      "aria-label",
      device.isRecordingMicrophone
        ? "stop recording microphone"
        : "record microphone",
    );
  });
  listen(device, "tapDetector", async () => {
    if (!toggleMicrophoneRecordingOnTapCheckbox.checked) return;
    await device.toggleMicrophone();
  });
  listen(device, "microphoneStatus", () => {
    const status = device.microphoneStatus;
    const streaming = status == "streaming";
    micStatusText.textContent = streaming ? "recording" : status || "idle";
    setMicStreaming(streaming);
    if (streaming) {
      device.startRecordingMicrophone();
      device.setLed({ index: 0, brightness: 100 });
      startTimer();
      logEvent("mic", "recording started", "red");
    } else {
      device.stopRecordingMicrophone();
      device.setLed({ index: 0, brightness: 0 });
      stopTimer();
    }
  });
});
