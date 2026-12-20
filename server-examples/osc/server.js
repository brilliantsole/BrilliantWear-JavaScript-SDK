/**
 * OSC: devices in Max, Pure Data, TouchDesigner... Node connects to the devices; patches receive their sensor data and
 * send commands (LEDs, vibration, sensors, scanning and connecting); the page does the same with buttons.
 *
 *   node server-examples/osc/server.js [--name <text>] [--port 8080] [--send-port 5000] [--receive-port 5001] [--send-host 127.0.0.1]
 *
 * --name connects to devices whose names include the text when it starts (without it, scan and connect from the page
 * at http://localhost:8080 or from a patch). The patches in max/ and puredata/ show every message.
 *
 * The addresses are in shared/oscBridge.js and the README.
 */

import { parseArgs } from "node:util";
import { autoConnect, getDeviceKey } from "../shared/devices.js";
import { createOscBridge } from "../shared/oscBridge.js";
import { startHub } from "../shared/hub.js";
import { loadSettings, saveSettings } from "../shared/settings.js";

const { values: options } = parseArgs({
  options: {
    name: { type: "string" },
    port: { type: "string", default: "8080" },
    "send-port": { type: "string", default: "5000" },
    "receive-port": { type: "string", default: "5001" },
    "send-host": { type: "string", default: "127.0.0.1" },
  },
});

// SETTINGS: the names devices have in addresses, by Bluetooth id (changed on the page)
const settingsFile = new URL("./settings.json", import.meta.url);
const settings = loadSettings(settingsFile, { names: {} });
const deviceKey = (device) => getDeviceKey(device, settings.names);

// OSC
/** what was sent since the page's last update: address -> arguments */
let sent = {};
const bridge = createOscBridge({
  sendPort: Number(options["send-port"]),
  sendHost: options["send-host"],
  receivePort: Number(options["receive-port"]),
  deviceKey,
  onSend: (address, args) => (sent[address] = args),
  onReceive: (address, args) => hub.broadcast({ type: "received", address, args }),
});
console.log(`OSC: sending to ${options["send-host"]}:${options["send-port"]}, receiving on ${options["receive-port"]}`);

// THE PAGE (http://localhost:8080): devices, their names in addresses, and what's being sent and received
const hub = startHub({
  publicFolder: new URL("./public/", import.meta.url),
  port: Number(options.port),
  // (Node uses the sensor data, so it keeps coming when the page is closed)
  clearSensorsWithoutPages: false,
  onAppConnection(sendToPage) {
    sendToPage({ type: "settings", settings, ports: { send: options["send-port"], receive: options["receive-port"] } });
  },
  onAppMessage(message) {
    if (message.type == "name") {
      // (letters and digits only, so they're one part of an address. empty: the default name)
      const name = String(message.name ?? "").replace(/[^a-zA-Z0-9_-]/g, "");
      if (name) {
        settings.names[message.bluetoothId] = name;
      } else {
        delete settings.names[message.bluetoothId];
      }
      saveSettings(settingsFile, settings);
      hub.broadcast({ type: "settings", settings });
      bridge.sendDevices();
    }
  },
});
setInterval(() => {
  if (Object.keys(sent).length == 0) return;
  hub.broadcast({ type: "sent", sent });
  sent = {};
}, 200);

if (options.name != undefined) {
  autoConnect({ name: options.name });
}
