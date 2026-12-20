/**
 * Saving devices' pictures and microphone recordings to files. Node connects to the devices; the page (or any
 * BW.WebSocketClient) takes pictures and starts and stops the microphone, and Node saves:
 *   - each camera picture, as recording/files/<device>-<time>.jpg
 *   - each time the microphone streams, from start to stop, as recording/files/<device>-<time>.wav
 *
 *   node server-examples/recording/server.js [--name <text>] [--port 8080] [--folder <path>]
 */

import * as BW from "brilliantwear";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { autoConnect, getDeviceKey } from "../shared/devices.js";
import { startHub } from "../shared/hub.js";

const { values: options } = parseArgs({
  options: {
    name: { type: "string" },
    port: { type: "string", default: "8080" },
    folder: { type: "string", default: fileURLToPath(new URL("./files/", import.meta.url)) },
  },
});
mkdirSync(options.folder, { recursive: true });
console.log(`saving to ${options.folder}`);

/**
 * @param {BW.Device} device
 * @param {string} extension
 * @param {Blob} blob
 */
async function save(device, extension, blob) {
  const time = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(options.folder, `${getDeviceKey(device)}-${time}.${extension}`);
  writeFileSync(file, Buffer.from(await blob.arrayBuffer()));
  console.log(`saved ${file}`);
}

// CAMERA: every picture
BW.DeviceManager.addEventListener("deviceCameraImage", (event) => {
  save(event.message.device, "jpg", event.message.blob);
});

// MICROPHONE: records while it streams, and saves when it stops
BW.DeviceManager.addEventListener("deviceMicrophoneStatus", (event) => {
  const { device, microphoneStatus } = event.message;
  if (microphoneStatus == "streaming") {
    if (!device.isRecordingMicrophone) device.startRecordingMicrophone();
  } else if (device.isRecordingMicrophone) {
    device.stopRecordingMicrophone();
  }
});
BW.DeviceManager.addEventListener("deviceMicrophoneRecording", (event) => {
  save(event.message.device, "wav", event.message.blob);
});

startHub({ publicFolder: new URL("./public/", import.meta.url), port: Number(options.port) });

if (options.name != undefined) {
  autoConnect({ name: options.name });
}
