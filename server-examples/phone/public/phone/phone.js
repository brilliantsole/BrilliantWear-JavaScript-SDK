// This phone as a device: a virtual device (BW.VirtualConnectionManager) made from the phone's sensors, shared with the
// server (client.shareDevices), which passes it on to its other pages.
//
// The phone's axes: x to the right of the screen, y up the screen, z out of the screen. Upright, facing you, is no
// rotation (orientation), and it then reads 1 g up (acceleration y).

import * as BW from "/brilliantwear/brilliantwear.js";
window.BW = BW;

// SETTINGS (kept on the phone)
const defaultSettings = {
  name: "Phone",
  type: "generic",
  motion: true,
  orientation: true,
  pad: true,
  buttons: true,
  microphone: true,
  batteryLevel: 100,
};
let settings = { ...defaultSettings };
try {
  settings = { ...defaultSettings, ...JSON.parse(localStorage.getItem("phoneDevice") ?? "{}") };
} catch {}
const saveSettings = () => {
  try {
    localStorage.setItem("phoneDevice", JSON.stringify(settings));
  } catch {}
};

// what the phone has (motion sensors: only on pages served over HTTPS)
const hasMotion = window.isSecureContext && "DeviceMotionEvent" in window;
const hasOrientation = window.isSecureContext && "DeviceOrientationEvent" in window;
const canVibrate = "vibrate" in navigator;
const hasMicrophone = window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia);
const notes = [];
if (!window.isSecureContext) notes.push("This page isn't served over HTTPS, so the phone's motion sensors and microphone are off.");
if (!canVibrate) notes.push("This browser can't vibrate (eg on iPhones).");
document.getElementById("notes").innerText = notes.join(" ");

// THE PRESSURE PAD: 3 × 4 sensors (positions from the bottom left, 0 to 1)
const padPositions = [];
for (let row = 0; row < 4; row++) {
  for (let column = 0; column < 3; column++) {
    padPositions.push({ x: (column + 0.5) / 3, y: (row + 0.5) / 4 });
  }
}

/** what the device is, from the settings */
function getProperties() {
  const sensorTypes = [];
  if (settings.motion && hasMotion) sensorTypes.push("acceleration", "gravity", "linearAcceleration", "gyroscope");
  if (settings.orientation && hasOrientation) sensorTypes.push("orientation");
  if (settings.pad) {
    // (the device works out the total, center, contact area and contact from the sensors' loads)
    sensorTypes.push("pressure", "pressureTotal", "pressureCenter", "pressureContactArea", "pressureContact");
  }
  if (settings.buttons) sensorTypes.push("buttons");
  if (settings.microphone && hasMicrophone) sensorTypes.push("microphone");
  return {
    name: settings.name || defaultSettings.name,
    type: settings.type,
    batteryLevel: settings.batteryLevel,
    sensorTypes,
    pressureSensorPositions: settings.pad ? padPositions : undefined,
    numberOfButtons: settings.buttons ? 2 : 0,
  };
}

// THE DEVICE
const touches = new Map();
const connection = new BW.VirtualConnectionManager({
  ...getProperties(),
  vibrationLocations: canVibrate ? ["front"] : [],
  leds: ["analogRGB"],

  // pulled at the rate the app asks for: the pad's sensors' loads, from the touches on it
  getSensorData(sensorType) {
    if (sensorType != "pressure") return;
    return padPositions.map((position) => {
      let load = 0;
      touches.forEach((touch) => {
        const distance = Math.hypot(touch.x - position.x, (touch.y - position.y) * (4 / 3));
        load = Math.max(load, Math.exp(-(distance ** 2) / (2 * 0.15 ** 2)));
      });
      return load;
    });
  },

  onSensorConfiguration(sensorConfiguration) {
    const on = Object.entries(sensorConfiguration).map(([sensorType, rate]) => `${sensorType} ${rate} ms`);
    document.getElementById("sensors").innerText = on.length ? `on: ${on.join(", ")}` : "no sensors on";
  },
  onVibration(vibrations) {
    navigator.vibrate?.(toVibratePattern(vibrations[0]));
  },
  onStopVibration() {
    navigator.vibrate?.(0);
  },
  onLeds([color]) {
    document.getElementById("led").style.background = `rgb(${color.r}, ${color.g}, ${color.b})`;
  },
  // the app started or stopped the microphone: the phone's opens only while it's streaming
  onMicrophoneStatus(status) {
    if (status == "streaming") startMicrophone();
    else stopMicrophone();
  },
  onSetName(name) {
    settings.name = name;
    saveSettings();
    showSettings();
  },
  onSetType(type) {
    settings.type = type;
    saveSettings();
    showSettings();
  },
});
window.connection = connection;

/** a vibration as navigator.vibrate() takes it: on, off, on... (ms) - the phone can't vary the strength */
function toVibratePattern(vibration) {
  if (!vibration) return 0;
  const steps = vibration.steps.map((step) => {
    if ("pause" in step) return [false, step.pause];
    if ("effect" in step) return [true, 60 * step.times];
    return [step.intensity > 0.1, step.duration];
  });
  const pattern = [];
  for (let time = 0; time < vibration.times; time++) {
    steps.forEach(([isOn, duration]) => {
      const isOnStep = pattern.length % 2 == 0;
      if (isOn == isOnStep) {
        pattern.push(duration);
      } else if (pattern.length > 0) {
        pattern[pattern.length - 1] += duration;
      } else {
        pattern.push(0, duration);
      }
    });
  }
  return pattern;
}

/** values only for the sensor types it has now (the others throw) */
function setSensorData(values) {
  const sensorTypes = connection.adapter.sensorTypes ?? [];
  const filtered = Object.fromEntries(Object.entries(values).filter(([sensorType]) => sensorTypes.includes(sensorType)));
  connection.setSensorData(filtered);
}

// MOTION: pushed as they come (the device sends the latest at the rate the app asks for)
const g = 9.80665;
const toG = ({ x, y, z }) => ({ x: x / g, y: y / g, z: z / g });
window.addEventListener("devicemotion", (event) => {
  const values = {};
  const { acceleration, accelerationIncludingGravity, rotationRate } = event;
  if (accelerationIncludingGravity?.x != null) values.acceleration = toG(accelerationIncludingGravity);
  if (acceleration?.x != null) {
    values.linearAcceleration = toG(acceleration);
    if (values.acceleration) {
      const { x, y, z } = values.acceleration;
      values.gravity = { x: x - values.linearAcceleration.x, y: y - values.linearAcceleration.y, z: z - values.linearAcceleration.z };
    }
  }
  // (degrees per second about x, y and z: beta, gamma and alpha)
  if (rotationRate?.alpha != null) values.gyroscope = { x: rotationRate.beta, y: rotationRate.gamma, z: rotationRate.alpha };
  setSensorData(values);
});

// ORIENTATION: the browser's angles (about z, then x, then y, from flat facing up) as a quaternion, turned so y is up
const multiply = (a, b) => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
});
const about = (axis, degrees) => {
  const half = (degrees * Math.PI) / 360;
  return { x: 0, y: 0, z: 0, [axis]: Math.sin(half), w: Math.cos(half) };
};
window.addEventListener("deviceorientation", ({ alpha, beta, gamma }) => {
  if (alpha == null) return;
  const quaternion = [about("z", alpha), about("x", beta), about("y", gamma)].reduce(multiply, about("x", -90));
  setSensorData({ orientation: quaternion });
});

// MICROPHONE: the phone's samples, pushed as they come (resampled to the rate the app picked)
/** (created on Start: phones only let a page play or record audio it started from a tap) */
let audioContext;
let microphone;
const microphoneStatus = document.getElementById("microphone");
async function startMicrophone() {
  if (microphone || !audioContext) return;
  microphone = {};
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
    if (!microphone) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    await audioContext.resume();
    // (an AudioWorklet that passes each block of samples back to the page)
    const workletUrl = URL.createObjectURL(
      new Blob(
        [
          `registerProcessor("samples", class extends AudioWorkletProcessor {
            process([input]) { if (input[0]) this.port.postMessage(input[0].slice()); return true; }
          });`,
        ],
        { type: "application/javascript" },
      ),
    );
    await audioContext.audioWorklet.addModule(workletUrl);
    const source = audioContext.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(audioContext, "samples");
    node.port.onmessage = (event) => connection.setMicrophoneData(event.data, audioContext.sampleRate);
    source.connect(node);
    Object.assign(microphone, { stream, source, node });
    microphoneStatus.innerText = "microphone: on (the app is listening)";
  } catch (error) {
    console.warn("couldn't open the microphone", error);
    microphoneStatus.innerText = `microphone: ${error.message}`;
    microphone = undefined;
  }
}
function stopMicrophone() {
  if (!microphone) return;
  microphone.source?.disconnect();
  microphone.node?.disconnect();
  microphone.stream?.getTracks().forEach((track) => track.stop());
  microphone = undefined;
  microphoneStatus.innerText = "";
}

// THE PAD
const pad = document.getElementById("pad");
padPositions.forEach(({ x, y }) => {
  const dot = document.createElement("div");
  dot.className = "sensor";
  dot.style.left = `${x * 100}%`;
  dot.style.top = `${(1 - y) * 100}%`;
  pad.append(dot);
});
const onPointer = (event) => {
  event.preventDefault();
  if (event.type == "pointerup" || event.type == "pointercancel" || event.type == "pointerleave") {
    touches.delete(event.pointerId);
    return;
  }
  if (event.type == "pointermove" && !touches.has(event.pointerId)) return;
  const rect = pad.getBoundingClientRect();
  touches.set(event.pointerId, {
    x: Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1),
    y: Math.min(Math.max(1 - (event.clientY - rect.top) / rect.height, 0), 1),
  });
};
["pointerdown", "pointermove", "pointerup", "pointercancel", "pointerleave"].forEach((type) =>
  pad.addEventListener(type, onPointer),
);

// BUTTONS: events, sent right away
document.querySelectorAll("#buttons button").forEach((button) => {
  const index = Number(button.dataset.index);
  const set = (isDown) => {
    const buttons = [];
    buttons[index] = isDown;
    setSensorData({ buttons });
  };
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    set(true);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((type) => button.addEventListener(type, () => set(false)));
});

// SETTINGS: changed while it's connected, the app sees it right away
const form = document.getElementById("settings");
form.querySelector("[name=type]").innerHTML = BW.DeviceTypes.map((type) => `<option>${type}</option>`).join("");
form.querySelector("[name=motion]").disabled = !hasMotion;
form.querySelector("[name=orientation]").disabled = !hasOrientation;
form.querySelector("[name=microphone]").disabled = !hasMicrophone;
function showSettings() {
  form.querySelectorAll("[name]").forEach((input) => {
    if (input.type == "checkbox") input.checked = settings[input.name];
    else input.value = settings[input.name];
  });
  pad.hidden = !settings.pad || !started;
  document.getElementById("buttons").hidden = !settings.buttons || !started;
}
form.addEventListener("change", (event) => {
  const input = event.target;
  settings[input.name] = input.type == "checkbox" ? input.checked : input.type == "range" ? Number(input.value) : input.value;
  saveSettings();
  showSettings();
  connection.update(getProperties());
});

// THE SERVER: this page's devices (the phone) are shared with it
const client = new BW.WebSocketClient();
client.shareDevices = true;
client.connect();
window.client = client;

const status = document.getElementById("status");
let device;
const showStatus = () => {
  status.innerText = !client.isConnected
    ? "connecting to the server..."
    : device?.isConnected
      ? `"${device.name}" is shared with the server`
      : "connected to the server";
};
client.addEventListener("isConnected", showStatus);

// START (a tap: the browser asks for the motion sensors then, eg on iPhones)
let started = false;
document.getElementById("start").addEventListener("click", async (event) => {
  event.target.hidden = true;
  for (const EventType of [window.DeviceMotionEvent, window.DeviceOrientationEvent]) {
    try {
      await EventType?.requestPermission?.();
    } catch (error) {
      console.warn(error);
    }
  }
  // (audio, made from this tap: phones block audio a page didn't start from one)
  if (hasMicrophone) {
    audioContext = new AudioContext();
    await audioContext.suspend();
  }
  // (the screen stays on: a phone that locks stops its sensors)
  const keepScreenOn = () => navigator.wakeLock?.request("screen").catch(() => {});
  keepScreenOn();
  document.addEventListener("visibilitychange", () => document.visibilityState == "visible" && keepScreenOn());

  started = true;
  showSettings();
  device = await BW.DeviceManager.connectVirtualDevice(connection);
  device.addEventListener("connectionStatus", showStatus);
  device.addEventListener("name", showStatus);
  showStatus();
});
showSettings();
showStatus();
