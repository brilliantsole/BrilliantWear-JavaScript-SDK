import * as BS from "../../build/brilliantwear.module.js";
window.BS = BS;

// Air-mouse style pointer from the tilt-compensated gyroscope:
//   yaw   (y, about the vertical)                     -> horizontal
//   pitch (x, about the level axis across the finger) -> vertical
//   roll  (z, about the finger)                       -> ignored
// Rate-based: the cursor moves by angular velocity x time, so it never drifts back.
// The frame is heading-neutral, so this works the same whichever way you face.

// DEVICE

/** @type {BS.Device?} */
let currentDevice;

/** @param {(device: BS.Device) => void} callback */
const onCurrentDevice = (callback) => {
  BS.DeviceManager.addEventListener("deviceConnected", (event) => {
    if (event.message.device == currentDevice) {
      callback(currentDevice);
    }
  });
};

BS.DeviceManager.addEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  if (!currentDevice?.isConnected) {
    currentDevice = device;
  }
});
BS.DeviceManager.addEventListener("deviceNotConnected", (event) => {
  const { device } = event.message;
  if (currentDevice == device) {
    currentDevice.removeAllEventListeners();
    const nextConnectedDevice = BS.DeviceManager.connectedDevices[0];
    if (nextConnectedDevice) {
      currentDevice = nextConnectedDevice;
    }
  }
});

// CONNECTION

/** @type {HTMLButtonElement} */
const toggleConnectionButton = document.getElementById("toggleConnection");
toggleConnectionButton.addEventListener("click", async () => {
  if (currentDevice) {
    currentDevice.toggleConnection();
  } else {
    toggleConnectionButton.innerText = "connecting...";
    await BS.Device.Connect();
    if (!currentDevice) {
      toggleConnectionButton.innerText = "connect";
    }
  }
});

onCurrentDevice((device) => {
  device.addEventListener(
    "connectionStatus",
    () => {
      switch (device.connectionStatus) {
        case "connected":
        case "notConnected":
          toggleConnectionButton.disabled = false;
          toggleConnectionButton.innerText = device.isConnected
            ? "disconnect"
            : "connect";
          break;
        case "connecting":
        case "disconnecting":
          toggleConnectionButton.disabled = true;
          toggleConnectionButton.innerText = device.connectionStatus;
          break;
      }
    },
    { immediate: true },
  );
});

// CURSOR

const cursorSensorRate = 10; // ms - a pointer feels laggy at 20 ms

/** @type {HTMLButtonElement} */
const toggleCursorButton = document.querySelector(".toggleCursor");
/** @type {HTMLButtonElement} */
const centerCursorButton = document.querySelector(".centerCursor");
/** @type {HTMLSelectElement} */
const cursorModeSelect = document.querySelector(".cursorMode");
/** @type {HTMLButtonElement} */
const calibrateCursorButton = document.querySelector(".calibrateCursor");
/** @type {HTMLButtonElement} */
const resetCalibrationButton = document.querySelector(".resetCalibration");
/** @type {HTMLSpanElement} */
const calibrationStatusSpan = document.querySelector(".calibrationStatus");
/** @type {HTMLInputElement} */
const cursorGainInput = document.querySelector(".cursorGain");
/** @type {HTMLInputElement} */
const cursorAccelerationInput = document.querySelector(".cursorAcceleration");
/** @type {HTMLInputElement} */
const cursorDeadbandInput = document.querySelector(".cursorDeadband");
/** @type {HTMLInputElement} */
const cursorInvertXInput = document.querySelector(".cursorInvertX");
/** @type {HTMLInputElement} */
const cursorInvertYInput = document.querySelector(".cursorInvertY");
/** @type {HTMLInputElement} */
const cursorClutchInput = document.querySelector(".cursorClutch");
/** @type {HTMLDivElement} */
const cursorArea = document.querySelector(".cursorArea");
/** @type {HTMLDivElement} */
const cursorDot = document.querySelector(".cursorDot");
/** @type {HTMLPreElement} */
const cursorDataPre = document.querySelector(".cursorData");

// --- vector / quaternion helpers (SDK frame: y up; gameRotation maps body -> world) ---

/** @typedef {{x: number, y: number, z: number}} Vec */
const vec = {
  add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }),
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }),
  scale: (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s }),
  dot: (a, b) => a.x * b.x + a.y * b.y + a.z * b.z,
  cross: (a, b) => ({
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  }),
  length: (a) => Math.hypot(a.x, a.y, a.z),
  normalize: (a) => vec.scale(a, 1 / (vec.length(a) || 1)),
};
/** rotate vector p by unit quaternion q */
const rotate = (q, p) => {
  const u = { x: q.x, y: q.y, z: q.z };
  const t = vec.scale(vec.cross(u, p), 2);
  return vec.add(vec.add(p, vec.scale(t, q.w)), vec.cross(u, t));
};
const UP = { x: 0, y: 1, z: 0 };

// --- forward axis (the axis the finger rolls about), in the SDK body frame ---

// default: SDK x, the finger axis of the ring model in the 3D demo (sensor y on both IMUs)
const defaultForwardAxis = { x: 1, y: 0, z: 0 };
/** @type {Vec} */
let forwardAxis = defaultForwardAxis;
let isForwardAxisCalibrated = false;

const getCalibrationKey = () =>
  `cursor.forwardAxis.${currentDevice?.type ?? "device"}`;
const loadCalibration = () => {
  forwardAxis = defaultForwardAxis;
  isForwardAxisCalibrated = false;
  try {
    const saved = JSON.parse(localStorage.getItem(getCalibrationKey()));
    if (
      saved &&
      Number.isFinite(saved.x) &&
      Number.isFinite(saved.y) &&
      Number.isFinite(saved.z)
    ) {
      forwardAxis = vec.normalize(saved);
      isForwardAxisCalibrated = true;
    }
  } catch {}
  updateCalibrationStatus();
};
const saveCalibration = () => {
  try {
    localStorage.setItem(getCalibrationKey(), JSON.stringify(forwardAxis));
  } catch {}
};
const updateCalibrationStatus = (message) => {
  const { x, y, z } = forwardAxis;
  calibrationStatusSpan.textContent =
    message ??
    `${isForwardAxisCalibrated ? "calibrated" : "not calibrated (default)"} axis ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`;
};
resetCalibrationButton.addEventListener("click", () => {
  try {
    localStorage.removeItem(getCalibrationKey());
  } catch {}
  loadCalibration();
});

/**
 * dominant rotation axis of a set of gyroscope samples: principal eigenvector of sum(w w^T)
 * (power iteration). quality = share of the rotation about that axis (1 = a pure twist).
 * @param {Vec[]} samples
 */
const getPrincipalAxis = (samples) => {
  const keys = ["x", "y", "z"];
  const M = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (const w of samples) {
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) M[i][j] += w[keys[i]] * w[keys[j]];
  }
  const multiply = (e) => ({
    x: M[0][0] * e.x + M[0][1] * e.y + M[0][2] * e.z,
    y: M[1][0] * e.x + M[1][1] * e.y + M[1][2] * e.z,
    z: M[2][0] * e.x + M[2][1] * e.y + M[2][2] * e.z,
  });
  let axis = vec.normalize({ x: 1, y: 0.5, z: 0.25 });
  for (let k = 0; k < 50; k++) axis = vec.normalize(multiply(axis));
  const trace = M[0][0] + M[1][1] + M[2][2];
  return {
    axis,
    quality: trace > 0 ? vec.dot(axis, multiply(axis)) / trace : 0,
  };
};

const calibrationDuration = 3000; // ms
const calibrationMinRate = 30; // deg/s - only samples where the finger is actually twisting
const calibrationMinQuality = 0.8;
const calibrationTargetSamples = 120; // twisting samples for a full progress bar (~1.2 s of twisting)
/** @type {Vec[] | undefined} */
let calibrationSamples;

calibrateCursorButton.addEventListener("click", async () => {
  if (!currentDevice?.isConnected || calibrationSamples) {
    return;
  }
  const previousConfiguration = {
    gyroscope: currentDevice.sensorConfiguration.gyroscope ?? 0,
  };
  calibrationSamples = [];
  twist.isCalibrating = true;
  twist.estimate = undefined;
  twist.quality = 0;
  twist.progress = 0;
  calibrateCursorButton.disabled = true;
  currentDevice.setSensorConfiguration({ gyroscope: cursorSensorRate });
  for (let remaining = calibrationDuration; remaining > 0; remaining -= 1000) {
    updateCalibrationStatus(
      `point your finger level and twist it back and forth... ${remaining / 1000}`,
    );
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  const samples = calibrationSamples;
  calibrationSamples = undefined;
  twist.isCalibrating = false;
  twist.estimate = undefined;
  calibrateCursorButton.disabled = false;
  if (!isCursorEnabled || cursorModeSelect.value != "calibrated") {
    currentDevice.setSensorConfiguration(previousConfiguration);
  }

  if (samples.length < 20) {
    updateCalibrationStatus(
      `not enough twisting (${samples.length} samples over ${calibrationMinRate}°/s) - try again`,
    );
    return;
  }
  let { axis, quality } = getPrincipalAxis(samples);
  if (quality < calibrationMinQuality) {
    updateCalibrationStatus(
      `twist was mixed with other motion (quality ${quality.toFixed(2)}) - keep the finger in place and only twist`,
    );
    return;
  }
  // a twist can't tell forward from backward: keep the sign closest to the previous axis
  if (vec.dot(axis, forwardAxis) < 0) {
    axis = vec.scale(axis, -1);
  }
  forwardAxis = axis;
  isForwardAxisCalibrated = true;
  saveCalibration();
  updateCalibrationStatus();
  calibrationStatusSpan.textContent += ` (quality ${quality.toFixed(2)})`;
  cursorModeSelect.value = "calibrated";
  applyCursorConfiguration();
});

// TWIST VISUALIZATION
// A dial that turns with the finger's twist (roll), an axis view of the device frame, and
// the calibration progress. While calibrating it shows the twist being recorded; while
// pointing, the roll that's being kept out of the cursor.

const twist = {
  angle: 0, // integrated roll, deg
  rate: 0, // latest roll rate, deg/s
  /** @type {number | undefined} */
  lastTimestamp: undefined,
  isCalibrating: false,
  /** @type {Vec | undefined} */
  estimate: undefined, // live axis estimate while calibrating
  quality: 0,
  progress: 0, // 0..1 while calibrating
};
window.twistVisualization = twist;

/**
 * @param {number} rollRate deg/s
 * @param {number} timestamp ms (16-bit, wraps)
 */
const updateTwist = (rollRate, timestamp) => {
  let dt = 0;
  if (twist.lastTimestamp != undefined) {
    dt = (timestamp - twist.lastTimestamp) / 1000;
    if (dt < 0) {
      dt += 65.536;
    }
    if (dt > 0.1) {
      dt = 0;
    }
  }
  twist.lastTimestamp = timestamp;
  twist.rate = rollRate;
  twist.angle = (twist.angle + rollRate * dt) % 360;
};

/** @param {Vec[]} samples */
const updateTwistEstimate = (samples) => {
  let { axis, quality } = getPrincipalAxis(samples);
  if (vec.dot(axis, forwardAxis) < 0) {
    axis = vec.scale(axis, -1);
  }
  twist.estimate = axis;
  twist.quality = quality;
  twist.progress = Math.min(1, samples.length / calibrationTargetSamples);
};

/** @type {HTMLCanvasElement} */
const twistCanvas = document.querySelector(".twistCanvas");
const twistContext = twistCanvas.getContext("2d");

// simple oblique projection of the SDK body frame (x right, y up, z toward the viewer)
/** @param {Vec} p */
const project = (p) => ({ x: p.x - 0.45 * p.z, y: -p.y + 0.3 * p.z });

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} scale
 * @param {Vec} axis
 * @param {string} color
 * @param {number} width
 * @param {number[]} [dash]
 */
const drawArrow = (ctx, cx, cy, scale, axis, color, width, dash = []) => {
  const end = project(axis);
  const x = cx + end.x * scale;
  const y = cy + end.y * scale;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.setLineDash([]);
  const angle = Math.atan2(y - cy, x - cx);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 9 * Math.cos(angle - 0.4), y - 9 * Math.sin(angle - 0.4));
  ctx.lineTo(x - 9 * Math.cos(angle + 0.4), y - 9 * Math.sin(angle + 0.4));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

const drawTwist = () => {
  const ctx = twistContext;
  if (!ctx) {
    return;
  }
  const dpr = window.devicePixelRatio || 1;
  const width = twistCanvas.clientWidth || 600;
  const height = twistCanvas.clientHeight || 170;
  if (twistCanvas.width != width * dpr || twistCanvas.height != height * dpr) {
    twistCanvas.width = width * dpr;
    twistCanvas.height = height * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.font = "12px system-ui, sans-serif";
  ctx.textAlign = "center";

  const panel = width / 3;
  const cy = height / 2 + 6;

  // 1. twist dial: turns with the roll about the finger
  {
    const cx = panel / 2;
    const r = Math.min(panel, height) * 0.32;
    const isTwisting = Math.abs(twist.rate) > calibrationMinRate;
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#ccc";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    ctx.stroke();
    // rate arc: how fast it's twisting right now
    const rateAngle = Math.max(
      -Math.PI,
      Math.min(Math.PI, (twist.rate / 300) * Math.PI),
    );
    ctx.strokeStyle = isTwisting
      ? twist.isCalibrating
        ? "royalblue"
        : "orange"
      : "#999";
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + rateAngle, rateAngle < 0);
    ctx.stroke();
    // knob marker at the integrated twist angle
    const a = (twist.angle * Math.PI) / 180 - Math.PI / 2;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#333";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + r * 0.8 * Math.cos(a), cy + r * 0.8 * Math.sin(a));
    ctx.stroke();
    ctx.fillStyle = "#333";
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillText("twist (roll)", cx, 16);
    ctx.fillText(
      `${twist.rate.toFixed(0)}°/s · ${twist.isCalibrating ? "recording" : "ignored by cursor"}`,
      cx,
      height - 8,
    );
  }

  // 2. axis view: device frame, default / calibrated / live forward axis
  {
    const cx = panel * 1.5;
    const scale = Math.min(panel, height) * 0.36;
    ctx.fillStyle = "#333";
    ctx.fillText("forward axis (device frame)", cx, 16);
    for (const [label, axis] of [
      ["x", { x: 1, y: 0, z: 0 }],
      ["y", { x: 0, y: 1, z: 0 }],
      ["z", { x: 0, y: 0, z: 1 }],
    ]) {
      drawArrow(ctx, cx, cy, scale * 0.8, axis, "#bbb", 1);
      // labels just past the grey axis tips; x sits below its axis, clear of the default-axis arrow
      const end = project(axis);
      const offset = label == "x" ? { x: 0, y: 14 } : { x: 0, y: 4 };
      ctx.fillStyle = "#999";
      ctx.fillText(
        label,
        cx + end.x * scale * 0.9 + offset.x,
        cy + end.y * scale * 0.9 + offset.y,
      );
    }
    drawArrow(ctx, cx, cy, scale, defaultForwardAxis, "#888", 2, [4, 4]);
    if (isForwardAxisCalibrated) {
      drawArrow(ctx, cx, cy, scale, forwardAxis, "orange", 3);
    }
    if (twist.estimate) {
      drawArrow(ctx, cx, cy, scale, twist.estimate, "royalblue", 3);
    }
    const angle =
      (Math.acos(
        Math.min(
          1,
          Math.abs(vec.dot(twist.estimate ?? forwardAxis, defaultForwardAxis)),
        ),
      ) *
        180) /
      Math.PI;
    ctx.fillStyle = "#333";
    ctx.fillText(`${angle.toFixed(1)}° from default`, cx, height - 8);
  }

  // 3. calibration progress / legend
  {
    const x0 = panel * 2 + 12;
    const barWidth = panel - 24;
    ctx.textAlign = "left";
    ctx.fillStyle = "#333";
    if (twist.isCalibrating) {
      ctx.fillText("calibrating: keep twisting", x0, 16);
      ctx.fillStyle = "#ddd";
      ctx.fillRect(x0, 34, barWidth, 14);
      ctx.fillStyle =
        twist.quality >= calibrationMinQuality || !twist.estimate
          ? "royalblue"
          : "crimson";
      ctx.fillRect(x0, 34, barWidth * twist.progress, 14);
      ctx.fillStyle = "#333";
      ctx.fillText(
        `twist recorded ${(twist.progress * 100).toFixed(0)}%`,
        x0,
        66,
      );
      ctx.fillText(
        twist.estimate
          ? `quality ${twist.quality.toFixed(2)} (need ${calibrationMinQuality})`
          : "quality -",
        x0,
        84,
      );
    } else {
      ctx.fillText(
        isForwardAxisCalibrated ? "calibrated" : "not calibrated",
        x0,
        16,
      );
    }
    const legend = [
      ["#888", "default axis (dashed)"],
      ["orange", "calibrated axis"],
      ["royalblue", "live estimate"],
    ];
    legend.forEach(([color, text], i) => {
      const y = height - 52 + i * 18;
      ctx.fillStyle = color;
      ctx.fillRect(x0, y - 9, 12, 4);
      ctx.fillStyle = "#333";
      ctx.fillText(text, x0 + 18, y - 3);
    });
    ctx.textAlign = "center";
  }
};

const animateTwist = () => {
  drawTwist();
  requestAnimationFrame(animateTwist);
};
requestAnimationFrame(animateTwist);

// --- pointing frame (calibrated mode) ---

/**
 * angular velocity in the pointing frame of the finger:
 *   yaw   = about the axis perpendicular to the finger in the vertical plane
 *   pitch = about the level axis across the finger
 *   roll  = about the finger
 * Pitch and yaw are both unaffected by roll in any pose (the firmware's tilt-compensated
 * frame lets roll into yaw when the finger isn't level).
 * @param {BS.Quaternion} quaternion gameRotation
 * @param {Vec} gyroscope deg/s, body frame
 */
const getPointingRates = (quaternion, gyroscope) => {
  const finger = rotate(quaternion, forwardAxis);
  const rate = rotate(quaternion, gyroscope);
  const fingerLevel = vec.sub(finger, vec.scale(UP, vec.dot(finger, UP)));
  if (vec.length(fingerLevel) < 0.05) {
    return null; // finger pointing straight up/down: yaw and pitch are undefined
  }
  const pitchAxis = vec.normalize(vec.cross(UP, vec.normalize(fingerLevel)));
  const yawAxis = vec.normalize(
    vec.sub(UP, vec.scale(finger, vec.dot(UP, finger))),
  );
  return {
    yaw: vec.dot(rate, yawAxis),
    pitch: vec.dot(rate, pitchAxis),
    roll: vec.dot(rate, vec.normalize(finger)),
  };
};

// --- cursor ---

let isCursorEnabled = false;
const cursor = { x: 0, y: 0 };
const getCursorAreaSize = () => ({
  width: cursorArea.clientWidth || 500,
  height: cursorArea.clientHeight || 300,
});
const drawCursor = () => {
  cursorDot.style.left = `${cursor.x}px`;
  cursorDot.style.top = `${cursor.y}px`;
};
const centerCursor = () => {
  const { width, height } = getCursorAreaSize();
  cursor.x = width / 2;
  cursor.y = height / 2;
  drawCursor();
};
centerCursor();
centerCursorButton.addEventListener("click", () => centerCursor());
window.addEventListener("resize", () => {
  const { width, height } = getCursorAreaSize();
  cursor.x = Math.min(width, cursor.x);
  cursor.y = Math.min(height, cursor.y);
  drawCursor();
});

const getCursorSensorTypes = (mode = cursorModeSelect.value) =>
  mode == "calibrated"
    ? ["gyroscope", "gameRotation"]
    : ["tiltCompensatedGameRotatedGyroscope"];

/** turns the current mode's sensors on (if enabled) and the other mode's off */
const applyCursorConfiguration = (enabled = isCursorEnabled) => {
  if (!currentDevice?.isConnected) {
    return;
  }
  /** @type {BS.SensorConfiguration} */
  const configuration = {};
  for (const mode of ["firmware", "calibrated"]) {
    for (const sensorType of getCursorSensorTypes(mode)) {
      configuration[sensorType] = 0;
    }
  }
  if (enabled) {
    for (const sensorType of getCursorSensorTypes()) {
      configuration[sensorType] = cursorSensorRate;
    }
  }
  if (calibrationSamples) {
    configuration.gyroscope = cursorSensorRate; // calibrating
  }
  if (
    cursorClutchInput.checked &&
    currentDevice.sensorTypes.includes("trackpadTouches")
  ) {
    configuration.trackpadTouches = enabled ? 20 : 0;
  }
  currentDevice.setSensorConfiguration(configuration);
};
toggleCursorButton.addEventListener("click", () => {
  applyCursorConfiguration(!isCursorEnabled);
});
cursorModeSelect.addEventListener("input", () => {
  lastCursorTimestamp = undefined;
  if (isCursorEnabled) {
    applyCursorConfiguration();
  }
  updateCursorButtons();
});

let isTrackpadTouched = false;
const isCursorClutched = () => !cursorClutchInput.checked || isTrackpadTouched;
const updateCursorArea = () => {
  cursorArea.classList.toggle(
    "clutched",
    isCursorEnabled && cursorClutchInput.checked && isTrackpadTouched,
  );
};
cursorClutchInput.addEventListener("input", () => {
  isTrackpadTouched = false;
  if (isCursorEnabled) {
    currentDevice.setSensorConfiguration({
      trackpadTouches: cursorClutchInput.checked ? 20 : 0,
    });
  }
  updateCursorArea();
});

const updateCursorButtons = () => {
  const device = currentDevice;
  const isConnected = Boolean(device?.isConnected);
  const hasSensorTypes = (types) =>
    types.every((type) => device?.sensorTypes.includes(type));
  for (const option of cursorModeSelect.querySelectorAll("option")) {
    option.disabled =
      isConnected && !hasSensorTypes(getCursorSensorTypes(option.value));
  }
  toggleCursorButton.disabled =
    !isConnected || !hasSensorTypes(getCursorSensorTypes());
  calibrateCursorButton.disabled =
    !isConnected ||
    !hasSensorTypes(["gyroscope"]) ||
    Boolean(calibrationSamples);
  cursorClutchInput.disabled =
    !isConnected || !hasSensorTypes(["trackpadTouches"]);
};

/** @type {number | undefined} */
let lastCursorTimestamp;

onCurrentDevice((device) => {
  loadCalibration();
  device.addEventListener(
    "isConnected",
    () => {
      updateCursorButtons();
      if (!device.isConnected) {
        isCursorEnabled = false;
        toggleCursorButton.innerText = "enable cursor";
        updateCursorArea();
      }
    },
    { immediate: true },
  );
  device.addEventListener(
    "getSensorConfiguration",
    () => {
      isCursorEnabled = getCursorSensorTypes().every(
        (type) => device.sensorConfiguration[type] > 0,
      );
      toggleCursorButton.innerText = isCursorEnabled
        ? "disable cursor"
        : "enable cursor";
      lastCursorTimestamp = undefined;
      updateCursorArea();
    },
    { immediate: true },
  );
  device.addEventListener("trackpadTouch", (event) => {
    isTrackpadTouched = Boolean(event.message.isDown);
    lastCursorTimestamp = undefined; // don't integrate the time spent clutched out
    updateCursorArea();
  });
});

/**
 * deadband + acceleration curve: below the deadband nothing moves (tremor, leftover bias);
 * above it the gain grows with speed - slow = precise, fast = covers distance
 * @param {number} rate deg/s
 */
const shapeCursorRate = (rate) => {
  const deadband = +cursorDeadbandInput.value;
  const magnitude = Math.abs(rate) - deadband;
  if (magnitude <= 0) {
    return 0;
  }
  const acceleration = +cursorAccelerationInput.value;
  const speedGain = 1 + acceleration * (magnitude / 100);
  return Math.sign(rate) * magnitude * speedGain;
};

/**
 * @param {{yaw: number, pitch: number, roll: number}} rates deg/s
 * @param {number} timestamp ms (16-bit, wraps)
 */
const moveCursor = (rates, timestamp) => {
  updateTwist(rates.roll, timestamp);
  // dt from the device timestamps; skip gaps (reconnects, clutch) instead of jumping
  let dt = 0;
  if (lastCursorTimestamp != undefined) {
    dt = (timestamp - lastCursorTimestamp) / 1000;
    if (dt < 0) {
      dt += 65.536; // 16-bit ms timestamp wrapped
    }
    if (dt > 0.1) {
      dt = 0;
    }
  }
  lastCursorTimestamp = timestamp;

  if (isCursorClutched() && dt > 0) {
    const gain = +cursorGainInput.value; // px per degree
    const signX = cursorInvertXInput.checked ? 1 : -1; // turning left (+yaw) moves left
    const signY = cursorInvertYInput.checked ? 1 : -1;
    const { width, height } = getCursorAreaSize();
    cursor.x += signX * shapeCursorRate(rates.yaw) * gain * dt;
    cursor.y += signY * shapeCursorRate(rates.pitch) * gain * dt;
    cursor.x = Math.min(width, Math.max(0, cursor.x));
    cursor.y = Math.min(height, Math.max(0, cursor.y));
    drawCursor();
  }

  cursorDataPre.textContent =
    `yaw ${rates.yaw.toFixed(1).padStart(7)}°/s  ` +
    `pitch ${rates.pitch.toFixed(1).padStart(7)}°/s  ` +
    `roll ${rates.roll.toFixed(1).padStart(7)}°/s (ignored)` +
    (cursorClutchInput.checked
      ? `  | trackpad ${isTrackpadTouched ? "touched" : "released"}`
      : "");
};

onCurrentDevice((device) => {
  // firmware mode: x = pitch, y = yaw, z = roll
  device.addEventListener("tiltCompensatedGameRotatedGyroscope", (event) => {
    const { tiltCompensatedGameRotatedGyroscope: rate, timestamp } =
      event.message;
    if (!isCursorEnabled || cursorModeSelect.value != "firmware") {
      return;
    }
    moveCursor({ yaw: rate.y, pitch: rate.x, roll: rate.z }, timestamp);
  });

  // calibrated mode: gyroscope and gameRotation arrive in the same message (gyroscope first),
  // so pair each gameRotation with the gyroscope sample that has the same timestamp
  /** @type {{gyroscope: Vec, timestamp: number} | undefined} */
  let lastGyroscope;
  device.addEventListener("gyroscope", (event) => {
    const { gyroscope, timestamp } = event.message;
    if (calibrationSamples) {
      if (vec.length(gyroscope) > calibrationMinRate) {
        calibrationSamples.push(gyroscope);
        if (calibrationSamples.length % 10 == 0) {
          updateTwistEstimate(calibrationSamples);
        }
      }
      // twist about the live estimate (or the current axis until there is one)
      updateTwist(vec.dot(gyroscope, twist.estimate ?? forwardAxis), timestamp);
    }
    lastGyroscope = { gyroscope, timestamp };
  });
  device.addEventListener("gameRotation", (event) => {
    const { gameRotation, timestamp } = event.message;
    if (
      !isCursorEnabled ||
      cursorModeSelect.value != "calibrated" ||
      calibrationSamples
    ) {
      return;
    }
    if (!lastGyroscope || lastGyroscope.timestamp != timestamp) {
      return; // no matching gyroscope sample
    }
    const rates = getPointingRates(gameRotation, lastGyroscope.gyroscope);
    if (!rates) {
      lastCursorTimestamp = timestamp; // finger vertical: hold the cursor
      return;
    }
    moveCursor(rates, timestamp);
  });
});
