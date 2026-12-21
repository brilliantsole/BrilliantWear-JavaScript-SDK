/**
 * VRChat: devices as VRChat controllers, over OSC. Node connects to the devices and turns their sensor values into
 * VRChat's inputs (walking, turning, jumping) and avatar parameters, using mappings set on the page
 * (http://localhost:8080). Avatar parameters VRChat sends back can make devices vibrate or light up.
 *
 *   node server-examples/vrchat/server.js [--name <text>] [--port 8080] [--send-port 9000] [--receive-port 9001] [--host 127.0.0.1]
 *
 * --name connects to devices whose names include the text when it starts (without it, scan and connect on the page).
 * In VRChat, turn on OSC (Action Menu > Options > OSC > Enabled). VRChat receives on port 9000 and sends on 9001.
 *
 * A mapping takes one sensor value - eg "leftInsole/pressureTotal/autoRanged" - and sends it to one VRChat address:
 *   value from [from0, from1] -> [to0, to1] (clamped), smoothed (0: none, 0.9: very smooth), then 0 within
 *   ±deadzone, then sent as a float, an int (rounded) or a bool (true from 0.5)
 * VRChat's addresses: https://docs.vrchat.com/docs/osc-as-input-controller and
 * https://docs.vrchat.com/docs/osc-avatar-parameters. Inputs ("/input/...") go back to 0 when their values stop
 * coming (eg a device disconnects) and when the server stops, so you never keep walking.
 *
 * Mappings are kept in vrchat/settings.json (made on the first change): edit them on the page, or by hand while
 * the server is stopped.
 */

import * as BW from "brilliantwear";
import { parseArgs } from "node:util";
import { autoConnect, getDeviceKey } from "../shared/devices.js";
import { createOscPort } from "../shared/osc.js";
import { startHub } from "../shared/hub.js";
import { loadSettings, saveSettings } from "../shared/settings.js";

const { values: options } = parseArgs({
  options: {
    name: { type: "string" },
    port: { type: "string", default: "8080" },
    "send-port": { type: "string", default: "9000" },
    "receive-port": { type: "string", default: "9001" },
    host: { type: "string", default: "127.0.0.1" },
  },
});

/**
 * @typedef {object} Mapping
 * @property {boolean} enabled
 * @property {string} note what it's for
 * @property {string} source "<device>/<sensor>/<value>", eg "leftInsole/pressureTotal/autoRanged" (the page lists them)
 * @property {string} target a VRChat address, eg "/input/Vertical" or "/avatar/parameters/LeftFootPressure"
 * @property {"float" | "int" | "bool"} type
 * @property {[number, number]} from the source's range
 * @property {[number, number]} to the range sent
 * @property {number} deadzone sends 0 when the result is within ±deadzone
 * @property {number} smoothing 0 (none) to 0.99
 *
 * @typedef {object} Feedback an avatar parameter from VRChat that makes devices do something
 * @property {boolean} enabled
 * @property {string} parameter its name, eg "BrilliantWearVibrate" (without "/avatar/parameters/")
 * @property {string} device a device's name in sources (eg "leftInsole"), or "" for every device
 * @property {"vibrate" | "led"} action vibrate when it turns on, or light an LED while it's on
 * @property {string} effect the vibration, eg "buzz100" (for "vibrate")
 * @property {number} led the LED's index (for "led")
 * @property {string} color the LED's color while on, eg "#ff0000" (for "led")
 */
/** @type {{ mappings: Mapping[], feedback: Feedback[] }} */
const defaultSettings = {
  mappings: [
    {
      enabled: true,
      note: "left foot pressure, for your avatar (add the parameter to it)",
      source: "leftInsole/pressureTotal/autoRanged",
      target: "/avatar/parameters/LeftFootPressure",
      type: "float",
      from: [0, 1],
      to: [0, 1],
      deadzone: 0,
      smoothing: 0.5,
    },
    {
      enabled: true,
      note: "right foot pressure, for your avatar (add the parameter to it)",
      source: "rightInsole/pressureTotal/autoRanged",
      target: "/avatar/parameters/RightFootPressure",
      type: "float",
      from: [0, 1],
      to: [0, 1],
      deadzone: 0,
      smoothing: 0.5,
    },
    {
      enabled: false,
      note: "lean forward or back on your left foot to walk",
      source: "leftInsole/pressureCenter/autoRangedY",
      target: "/input/Vertical",
      type: "float",
      from: [0.3, 0.7],
      to: [-1, 1],
      deadzone: 0.25,
      smoothing: 0.5,
    },
    {
      enabled: false,
      note: "lean left or right on your left foot to strafe",
      source: "leftInsole/pressureCenter/autoRangedX",
      target: "/input/Horizontal",
      type: "float",
      from: [0.3, 0.7],
      to: [-1, 1],
      deadzone: 0.25,
      smoothing: 0.5,
    },
    {
      enabled: false,
      note: "tilt your right foot to turn",
      source: "rightInsole/orientation/roll",
      target: "/input/LookHorizontal",
      type: "float",
      from: [-30, 30],
      to: [-1, 1],
      deadzone: 0.25,
      smoothing: 0.5,
    },
    {
      enabled: false,
      note: "stomp with your right foot to jump",
      source: "rightInsole/pressureTotal/autoRanged",
      target: "/input/Jump",
      type: "int",
      from: [0.7, 0.9],
      to: [0, 1],
      deadzone: 0,
      smoothing: 0,
    },
  ],
  feedback: [
    {
      enabled: true,
      parameter: "BrilliantWearVibrate",
      device: "",
      action: "vibrate",
      effect: "buzz100",
      led: 0,
      color: "#ffffff",
    },
  ],
};

const settingsFile = new URL("./settings.json", import.meta.url);
const settings = loadSettings(settingsFile, defaultSettings);

// OSC with VRChat
const osc = createOscPort({
  sendPort: Number(options["send-port"]),
  sendHost: options.host,
  receivePort: Number(options["receive-port"]),
  onMessage: onVRChatMessage,
});
console.log(
  `OSC: sending to VRChat at ${options.host}:${options["send-port"]}, receiving on ${options["receive-port"]}`,
);

// THE PAGE
const hub = startHub({
  publicFolder: new URL("./public/", import.meta.url),
  port: Number(options.port),
  // (Node uses the sensor data, so it keeps coming when the page is closed)
  clearSensorsWithoutPages: false,
  onAppConnection(send) {
    send({ type: "settings", settings });
  },
  onAppMessage(message) {
    if (message.type == "settings") {
      resetInputs(settings.mappings.filter(isActive));
      settings.mappings = message.settings.mappings;
      settings.feedback = message.settings.feedback;
      mappingStates = new WeakMap();
      saveSettings(settingsFile, settings);
      // (to every page: the one that sent them ignores them by "from")
      hub.broadcast({ type: "settings", settings, from: message.from });
    }
  },
});

// SENSOR DATA -> SOURCES
/** each source's latest value: "<device>/<sensor>/<value>" -> number */
const sources = {};
/** when each source last changed (ms) */
const sourceTimes = {};
/**
 * A sensor type's values in a sensor data update, by name: eg pressureTotal -> value, autoRanged; pressure -> sensor0,
 * sensor1...
 * @param {any} message the update
 * @param {string} sensorType
 * @returns {{ [name: string]: number }}
 */
function getSensorValues(message, sensorType) {
  const value = message[sensorType];
  switch (sensorType) {
    case "pressure": {
      const values = {};
      value.sensors.forEach((sensor, index) => (values[`sensor${index}`] = sensor.autoRangedLoad));
      return values;
    }
    case "pressureTotal":
      return { value, autoRanged: message.autoRangedTotal };
    case "pressureCenter":
      // (only while the foot is down: inputs mapped from it go back to 0 when it's lifted)
      // (x, y: 0 to 1 of the layout; autoRanged: relative to the range it's been in)
      return {
        x: value.normalizedPosition.x,
        y: value.normalizedPosition.y,
        autoRangedX: value.autoRangedPosition.x,
        autoRangedY: value.autoRangedPosition.y,
      };
    case "pressureContact":
      return { isDown: value.isDown ? 1 : 0 };
    case "pressureContactArea":
      return { count: value.count, fraction: value.fraction };
    case "orientation":
    case "earthOrientation": {
      // (degrees)
      const { heading, pitch, roll } = value.euler;
      return { heading, pitch, roll };
    }
    default:
      if (typeof value == "number") return { value };
      if (value && typeof value.x == "number") {
        return Object.fromEntries(
          ["x", "y", "z", "w"].filter((key) => typeof value[key] == "number").map((key) => [key, value[key]]),
        );
      }
      return {};
  }
}
// (each update: every sensor type the device sent with the same timestamp)
BW.DeviceManager.addEventListener("deviceSensorData", (event) => {
  const now = Date.now();
  const changed = [];
  event.message.sensorTypes.forEach((sensorType) => {
    const prefix = `${getDeviceKey(event.message.device)}/${sensorType}`;
    Object.entries(getSensorValues(event.message, sensorType)).forEach(([name, value]) => {
      sources[`${prefix}/${name}`] = value;
      sourceTimes[`${prefix}/${name}`] = now;
      changed.push(`${prefix}/${name}`);
    });
  });
  settings.mappings.filter((mapping) => isActive(mapping) && changed.includes(mapping.source)).forEach(applyMapping);
});

// SOURCES -> VRCHAT
/**
 * On, with a source and a whole address (not one still being typed, like "/avatar/parameters/")
 * @param {Mapping} mapping
 */
const isActive = (mapping) => mapping.enabled && mapping.source && /^\/.*[^/]$/.test(mapping.target);
/** @type {WeakMap<Mapping, { smoothed?: number, sent?: number }>} */
let mappingStates = new WeakMap();
const getMappingState = (mapping) => {
  if (!mappingStates.has(mapping)) mappingStates.set(mapping, {});
  return mappingStates.get(mapping);
};
/** @param {Mapping} mapping */
function applyMapping(mapping) {
  const state = getMappingState(mapping);
  const [from0, from1] = mapping.from.map(Number);
  const [to0, to1] = mapping.to.map(Number);
  // range
  const t = Math.min(Math.max((sources[mapping.source] - from0) / (from1 - from0 || 1), 0), 1);
  let value = to0 + t * (to1 - to0);
  // smoothing
  const smoothing = Math.min(Math.max(Number(mapping.smoothing) || 0, 0), 0.99);
  state.smoothed = state.smoothed == undefined ? value : state.smoothed * smoothing + value * (1 - smoothing);
  value = state.smoothed;
  // deadzone
  if (Math.abs(value) <= (Number(mapping.deadzone) || 0)) value = 0;
  send(mapping, value);
}
/**
 * Sends a mapping's value as its type, if it changed
 * @param {Mapping} mapping
 * @param {number} value
 */
function send(mapping, value) {
  const state = getMappingState(mapping);
  if (mapping.type == "int") value = Math.round(value);
  if (mapping.type == "bool") value = value >= 0.5 ? 1 : 0;
  if (state.sent != undefined && Math.abs(state.sent - value) < 0.0005) return;
  state.sent = value;
  switch (mapping.type) {
    case "int":
      osc.send(mapping.target, { type: "i", value });
      break;
    case "bool":
      osc.send(mapping.target, Boolean(value));
      break;
    default:
      osc.send(mapping.target, value);
  }
}

// INPUTS BACK TO 0 when their sources stop (a device disconnected or stopped streaming), when changed, and on exit
/** @param {Mapping[]} mappings */
function resetInputs(mappings) {
  mappings.filter((mapping) => mapping.target.startsWith("/input/")).forEach((mapping) => send(mapping, 0));
}
setInterval(() => {
  const now = Date.now();
  resetInputs(
    settings.mappings.filter((mapping) => isActive(mapping) && !(now - (sourceTimes[mapping.source] ?? 0) < 500)),
  );
}, 100);
process.on("SIGINT", () => {
  resetInputs(settings.mappings.filter(isActive));
  // (time to send)
  setTimeout(() => process.exit(), 100);
});

// THE PAGE'S LIVE VALUES (5 times a second)
setInterval(() => {
  const outputs = settings.mappings.map((mapping) => getMappingState(mapping).sent ?? null);
  hub.broadcast({ type: "values", sources, outputs });
}, 200);

// VRCHAT -> DEVICES
/** each avatar parameter's last value from VRChat, as on (true) or off */
const parameters = {};
/** @param {{ address: string, args: any[] }} message */
function onVRChatMessage({ address, args }) {
  const prefix = "/avatar/parameters/";
  if (!address.startsWith(prefix)) return;
  const parameter = address.slice(prefix.length);
  const isOn = args[0] === true || (typeof args[0] == "number" && args[0] >= 0.5);
  const wasOn = parameters[parameter] ?? false;
  parameters[parameter] = isOn;
  if (isOn == wasOn) return;

  settings.feedback
    .filter((feedback) => feedback.enabled && feedback.parameter == parameter)
    .forEach((feedback) => {
      const devices = BW.DeviceManager.connectedDevices.filter(
        (device) => !feedback.device || getDeviceKey(device) == feedback.device,
      );
      devices.forEach((device) => {
        const onError = (error) => console.error(`"${device.name}": ${parameter}: ${error.message}`);
        if (feedback.action == "vibrate" && isOn && device.hasVibration) {
          device
            .playVibrationEffects([feedback.effect || "buzz100"])
            .catch(onError);
        }
        if (feedback.action == "led" && device.hasLeds) {
          device
            .setLed({ index: Number(feedback.led) || 0, color: isOn ? feedback.color || "#ffffff" : "#000000" })
            .catch(onError);
        }
      });
    });
}

if (options.name != undefined) {
  autoConnect({ name: options.name });
}
