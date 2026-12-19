import express from "express";
import https, { Server } from "https";
import http from "http";
const app = express();
import fs from "fs";
import os from "os";

/** this computer's address on its network (IPv4), e.g. "192.168.1.20" */
function getLocalAddress() {
  const address = Object.values(os.networkInterfaces())
    .flat()
    .find((info) => info && info.family == "IPv4" && !info.internal && !info.address.startsWith("169.254."));
  return address?.address ?? "127.0.0.1";
}
import path from "path";
import * as BW from "./build/brilliantwear.node.module.js";
import { WebSocketServer } from "ws";
import * as dgram from "dgram";
import dotenv from "dotenv";

dotenv.config({ path: "./config.env" });

process.on("warning", (e) => console.warn(e.stack));

// BW.setAllConsoleLevelFlags({ log: true });
// BW.setConsoleLevelFlagsForType("EventDispatcher", { log: false });
// BW.setConsoleLevelFlagsForType("BaseScanner", { log: true });
// BW.setConsoleLevelFlagsForType("NobleScanner", { log: true });
// BW.setConsoleLevelFlagsForType("NobleConnectionManager", { log: true });

// HTTPS SERVER
app.use(function (req, res, next) {
  //res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  //res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  // Moonshine's threaded WASM (examples/ring-prompt) needs a cross-origin isolated page
  if (req.path.startsWith("/examples/ring-prompt")) {
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
  }
  //res.setHeader("X-Frame-Options", "SAMEORIGIN");

  // Add CORS headers
  res.header("Access-Control-Allow-Origin", "http://localhost"); // Adjust this to your allowed origin
  res.header("Access-Control-Allow-Origin", "https://localhost"); // Adjust this to your allowed origin
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS"); // Allowed HTTP methods
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization"); // Allowed headers
  res.setHeader("Access-Control-Allow-Credentials", "true"); // Allow cookies or other credentials if needed

  // Handle preflight requests (OPTIONS)
  if (req.method === "OPTIONS") {
    return res.sendStatus(204); // No Content
  }

  next();
});

const useHttps = process.env.USE_HTTPS == "true";
const redirectToHttps = useHttps && process.env.REDIRECT_TO_HTTPS == "true";
app.use((req, res, next) => {
  const host = req.headers.host;
  if (redirectToHttps && req.protocol !== "https") {
    return res.redirect(301, "https://" + req.headers.host + req.url); // Always redirect to HTTPS
  }
  next();
});
app.use(express.static("./"));
app.use(express.json());

const httpServer = http.createServer(app);
httpServer.listen(80, () => {
  console.log(
    `server listening on http://localhost and http://${getLocalAddress()}`,
  );
});

/** @type {Server?} */
let httpsServer;
if (useHttps) {
  const serverOptions = {
    key: fs.readFileSync("./sec/key.pem"),
    cert: fs.readFileSync("./sec/cert.pem"),
  };
  httpsServer = https.createServer(serverOptions, app);
  httpsServer.listen(443, () => {
    console.log(
      `server listening on  https://localhost and https://${getLocalAddress()}`,
    );
  });
}

// WEBSOCKET
const ws = new WebSocketServer({ server: httpsServer ?? httpServer });
const webSocketServer = new BW.WebSocketServer();
webSocketServer.server = ws;

// UDP
const udpSocket = dgram.createSocket("udp4");
const udpServer = new BW.UDPServer();
udpServer.socket = udpSocket;
udpSocket.bind(3000);

// BLOB

async function saveBlobUrlContent(folderPath, blob, filename) {
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const filePath = path.join(folderPath, filename);
    fs.writeFileSync(filePath, buffer);
    console.log(`File '${filename}' saved successfully in '${folderPath}'.`);
  } catch (err) {
    console.error(`Error saving blob URL content: ${err}`);
  }
}

// MICROPHONE

const saveMicrophoneRecordingsToFolder =
  process.env.SAVE_MICROPHONE_RECORDINGS_TO_FOLDER == "true";
/** @param {BW.DeviceEventMap["microphoneRecording"]} event */
function onMicrophoneRecording(event) {
  if (!saveMicrophoneRecordingsToFolder) {
    return;
  }
  saveBlobUrlContent(
    microphoneFolderPath,
    event.message.blob,
    `${new Date().toLocaleString().replaceAll("/", "-")}.wav`,
  );
}

const microphoneFolderName = "microphoneRecordings";
const microphoneFolderPath = `./${microphoneFolderName}`;
if (saveMicrophoneRecordingsToFolder) {
  if (!fs.existsSync(microphoneFolderPath)) {
    fs.mkdirSync(microphoneFolderPath);
    console.log(`Folder '${microphoneFolderName}' created successfully.`);
  } else {
    console.log(`Folder '${microphoneFolderName}' already exists.`);
  }
}

const autoRecordMicrophone = process.env.AUTO_RECORD_MICROPHONE == "true";
/** @param {BW.DeviceEventMap["microphoneStatus"]} event */
function onMicrophoneStatus(event) {
  if (!autoRecordMicrophone) {
    return;
  }
  const device = event.target;
  const { microphoneStatus } = event.message;
  if (microphoneStatus == "streaming") {
    device.startRecordingMicrophone();
  } else {
    if (device.isRecordingMicrophone) {
      device.stopRecordingMicrophone();
    }
  }
}

// CAMERA

const saveCameraImagesToFolder =
  process.env.SAVE_CAMERA_IMAGES_TO_FOLDER == "true";

const cameraFolderName = "cameraImages";
const cameraFolderPath = `./${cameraFolderName}`;
if (saveCameraImagesToFolder) {
  if (!fs.existsSync(cameraFolderPath)) {
    fs.mkdirSync(cameraFolderPath);
    console.log(`Folder '${cameraFolderPath}' created successfully.`);
  } else {
    console.log(`Folder '${cameraFolderPath}' already exists.`);
  }
}

/** @param {BW.DeviceEventMap["cameraImage"]} event */
function onCameraImage(event) {
  if (!saveCameraImagesToFolder) {
    return;
  }
  saveBlobUrlContent(
    cameraFolderPath,
    event.message.blob,
    `${new Date().toLocaleString().replaceAll("/", "-")}.jpg`,
  );
}

// CAMERA RECORDING

const autoRecordCamera = process.env.AUTO_RECORD_CAMERA == "true";
const saveCameraRecordingsToFolder =
  process.env.SAVE_CAMERA_RECORDINGS_TO_FOLDER == "true";

const cameraRecordingsFolderName = "cameraRecordings";
const cameraRecordingsFolderPath = `./${cameraRecordingsFolderName}`;
if (saveCameraRecordingsToFolder) {
  if (!fs.existsSync(cameraRecordingsFolderPath)) {
    fs.mkdirSync(cameraRecordingsFolderPath);
    console.log(`Folder '${cameraRecordingsFolderPath}' created successfully.`);
  } else {
    console.log(`Folder '${cameraRecordingsFolderPath}' already exists.`);
  }
}

/** @param {BW.DeviceEventMap["isRecordingCamera"]} event */
function onIsRecordingCamera(event) {
  console.log(`isRecordingCamera? ${event.message.isRecordingCamera}`);
}

/** @param {BW.DeviceEventMap["cameraRecording"]} event */
function onCameraRecording(event) {
  console.log({
    saveCameraRecordingsToFolder,
  });
  if (!saveCameraRecordingsToFolder) {
    return;
  }
  saveBlobUrlContent(
    cameraRecordingsFolderPath,
    event.message.blob,
    `${new Date().toLocaleString().replaceAll("/", "-")}.mp4`,
  );
}

// DEVICE LISTENERS

/** @param {BW.DeviceEventMap["acceleration"]} event */
function onAcceleration(event) {
  const device = event.target;
  const { acceleration, timestamp } = event.message;
  console.log(
    `[${timestamp}] received acceleration data from "${device.name}"`,
    acceleration,
  );
}

/** @param {BW.DeviceEventMap["microphoneData"]} event */
function onMicrophoneData(event) {
  //console.log(event.message.samples);
}

/** @type {BW.BoundDeviceEventListeners} */
const boundDeviceEventListeners = {
  acceleration: onAcceleration,

  microphoneData: onMicrophoneData,
  microphoneRecording: onMicrophoneRecording,
  microphoneStatus: onMicrophoneStatus,

  cameraImage: onCameraImage,

  isRecordingCamera: onIsRecordingCamera,
  cameraRecording: onCameraRecording,

  fileTransferStatus: onFileTransferStatus,
  fileTransferProgress: onFileTransferProgress,
  fileTransferComplete: onFileTransferComplete,

  tfliteIsReady: onTfliteIsReady,
  getTfliteInferencingEnabled: onTfliteInferencingEnabled,
  tfliteInference: onTfliteInference,
};

BW.DeviceManager.AddEventListener("deviceIsConnected", (event) => {
  const { device } = event.message;
  console.log(
    `device "${device.name}" ${
      device.isConnected ? "connected" : "disconnected"
    }`,
  );
  if (device.isConnected) {
    BW.EventUtils.addEventListeners(device, boundDeviceEventListeners);
  } else {
    BW.EventUtils.removeEventListeners(device, boundDeviceEventListeners);
  }
});

// TFLITE
const sendTfliteModel = process.env.SEND_TFLITE_MODEL == "true";
if (sendTfliteModel) {
  try {
    const file = fs.readFileSync(process.env.TFLITE_MODEL_PATH);
    const fileName =
      process.env.TFLITE_MODEL_PATH.split("/").pop().split(".")[0] ?? "model";

    /** @type {BW.TfliteFileConfiguration} */
    const tfliteConfiguration = {
      type: "tflite",
      name: fileName,
      sensorTypes: ["gyroscope", "linearAcceleration"],
      task: "classification",
      sampleRate: 20,
      captureDelay: 500,
      threshold: 0.7,
      classes: ["idle", "kick", "stomp", "tap"],
      file,
    };

    BW.DeviceManager.AddEventListener("deviceConnected", async (event) => {
      const { device } = event.message;
      if (
        tfliteConfiguration.sensorTypes.every(
          (sensorType) => sensorType in device.sensorConfiguration,
        )
      ) {
        console.log(
          `sending tfliteConfiguration "${tfliteConfiguration.name}" to "${device.name}"...`,
        );
        try {
          await device.sendTfliteConfiguration(tfliteConfiguration);
        } catch (error) {
          console.error(
            `error sending tfliteConfiguration "${tfliteConfiguration.name}" to "${device.name}"`,
            error,
          );
        }
      } else {
        console.log(
          `device "${
            device.name
          }" doesn't contain all required sensorTypes ${tfliteConfiguration.sensorTypes.join(
            ",",
          )} for tflite model "${tfliteConfiguration.name}"`,
        );
      }
    });
  } catch (error) {
    console.error(
      `failed to get tflite model file at "${process.env.TFLITE_MODEL_PATH}"`,
    );
  }
}

// FILE TRANSFER LISTENERS

/** @param {BW.DeviceEventMap["fileTransferStatus"]} event */
function onFileTransferStatus(event) {
  const device = event.target;
  const { fileTransferStatus } = event.message;
  console.log(`fileTransferStatus for "${device.name}": ${fileTransferStatus}`);
}

/** @param {BW.DeviceEventMap["fileTransferProgress"]} event */
function onFileTransferProgress(event) {
  const device = event.target;
  const { progress } = event.message;
  console.log(`fileTransferProgress for "${device.name}": ${progress}%`);
}

/** @param {BW.DeviceEventMap["fileTransferComplete"]} event */
function onFileTransferComplete(event) {
  const device = event.target;
  console.log(`fileTransferComplete for "${device.name}"`);
}

// TFLITE LISTENERS

/** @param {BW.DeviceEventMap["tfliteIsReady"]} event */
async function onTfliteIsReady(event) {
  const device = event.target;
  const { tfliteIsReady } = event.message;
  console.log(`tfliteIsReady for "${device.name}"? ${tfliteIsReady}`);
  if (tfliteIsReady) {
    console.log(`enabling tfliteInferencing for "${device.name}"...`);
    await device.enableTfliteInferencing();
  }
}

/** @param {BW.DeviceEventMap["getTfliteInferencingEnabled"]} event */
function onTfliteInferencingEnabled(event) {
  const device = event.target;
  const { tfliteInferencingEnabled } = event.message;
  console.log(
    `tfliteInferencingEnabled for "${device.name}"? ${tfliteInferencingEnabled}`,
  );
}

/** @param {BW.DeviceEventMap["tfliteInference"]} event */
function onTfliteInference(event) {
  const device = event.target;
  const { tfliteInference } = event.message;
  console.log(`tfliteInference for "${device.name}"`, tfliteInference);
}

// AUTO SCAN

const autoScan = process.env.AUTO_SCAN == "true";
const autoEnableSensorData = process.env.AUTO_ENABLE_SENSOR_DATA == "true";
if (autoScan) {
  BW.Scanner.addEventListener("scanningAvailable", (event) => {
    console.log("scanningAvailable");
    // automatically scan when available
    BW.Scanner.startScan();
  });
  BW.Scanner.addEventListener("isScanning", (event) => {
    const { isScanning } = event.message;
    console.log(`isScanning? ${isScanning}`);
  });
  BW.Scanner.addEventListener("discoveredDevice", (event) => {
    const { discoveredDevice } = event.message;
    // connect to first available device
    BW.Scanner.connectToDevice(discoveredDevice.bluetoothId);
    console.log("connecting to discoveredDevice...", discoveredDevice);
  });
  BW.DeviceManager.AddEventListener("deviceConnected", (event) => {
    console.log("device connected - stopping scan...");
    BW.Scanner.stopScan();
  });
  BW.DeviceManager.AddEventListener("deviceDisconnected", (event) => {
    console.log("device disconnected - restarting scan...");
    BW.Scanner.startScan();
  });
}

BW.DeviceManager.AddEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  console.log(`connected to "${device.name}"`);
  if (autoEnableSensorData) {
    console.log("setting configuration...");
    device.setSensorConfiguration({ acceleration: 20 });
  }
  if (autoRecordCamera) {
    console.log("recording camera...");
    device.startRecordingCamera();
  }
});
