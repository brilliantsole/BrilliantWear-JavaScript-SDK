// Node's side of the devices, for the server examples: Node scans and connects over Bluetooth (with the optional
// package "@stoprocent/noble": "npm install @stoprocent/noble"), and the examples' pages, patches and apps ask it to.
//
// Every device's events also come through BW.DeviceManager as "device" + the event's name, with the device in the
// message: eg "deviceSensorData", "deviceConnected", "deviceNotConnected".

import * as BW from "brilliantwear";
import { createRequire } from "node:module";

try {
  createRequire(import.meta.url).resolve("@stoprocent/noble");
} catch {
  console.log(`Node needs "@stoprocent/noble" for Bluetooth: "npm install @stoprocent/noble", then run this again`);
}

/**
 * Calls `callback` with Node's Bluetooth scanner, once the SDK has made it (it loads noble first). Never called without
 * noble: the SDK logs how to install it.
 * @param {(scanner: BW.BaseScanner) => void} callback
 */
export function onScanner(callback) {
  const find = () =>
    BW.ScannerManager.scanners.find((scanner) => scanner.connectionType == "bluetooth" && !scanner.isClient);
  const scanner = find();
  if (scanner) {
    callback(scanner);
    return;
  }
  const onScannerAdded = () => {
    const scanner = find();
    if (!scanner) return;
    BW.ScannerManager.removeEventListener("scanner", onScannerAdded);
    callback(scanner);
  };
  BW.ScannerManager.addEventListener("scanner", onScannerAdded);
}

/**
 * Starts or stops scanning (once Bluetooth is on, if it isn't yet).
 * @param {BW.BaseScanner} scanner
 * @param {boolean} [scan] leave out to toggle
 */
export function setScanning(scanner, scan = !scanner.isScanning) {
  if (scan == scanner.isScanning) return;
  if (!scan) {
    scanner.stopScan();
  } else if (scanner.isScanningAvailable) {
    scanner.startScan();
  } else {
    console.log("waiting for Bluetooth to be on...");
    scanner.addEventListener("scanningAvailable", () => scanner.startScan(), { once: true });
  }
}

/**
 * Connects to a discovered device by its Bluetooth id or (part of) its name, in any case. eg "frame", "Brilliant Sole"
 * @param {BW.BaseScanner} scanner
 * @param {string} text
 */
export async function connectToDevice(scanner, text) {
  const discoveredDevices = scanner.discoveredDevicesArray;
  const discoveredDevice =
    discoveredDevices.find((discoveredDevice) => discoveredDevice.bluetoothId == text) ??
    discoveredDevices.find((discoveredDevice) => discoveredDevice.name?.toLowerCase().includes(text.toLowerCase()));
  if (!discoveredDevice) {
    console.log(`no discovered device matches "${text}" (scan first)`);
    return;
  }
  console.log(`connecting to "${discoveredDevice.name}"...`);
  try {
    await scanner.connectToDevice(discoveredDevice.bluetoothId);
  } catch (error) {
    console.error(`couldn't connect to "${discoveredDevice.name}": ${error.message}`);
  }
}

/**
 * Scans and connects to every device found whose name includes `name` (any device without one). For starting a
 * server already connected (eg "--name frame"), without opening its page.
 * @param {{ name?: string }} [options]
 */
export function autoConnect({ name = "" } = {}) {
  onScanner((scanner) => {
    console.log(`scanning for ${name ? `devices named "*${name}*"` : "devices"}...`);
    setScanning(scanner, true);
    scanner.addEventListener("discoveredDevice", (event) => {
      const { discoveredDevice } = event.message;
      if (!discoveredDevice.name?.toLowerCase().includes(name.toLowerCase())) return;
      connectToDevice(scanner, discoveredDevice.bluetoothId);
    });
  });
}

// every device Node connects to (from a page, a patch or autoConnect) reconnects by itself if it drops
BW.DeviceManager.addEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  device.reconnectOnDisconnection = true;
  console.log(`connected to "${device.name}" (${device.type})`);
});
BW.DeviceManager.addEventListener("deviceNotConnected", (event) => {
  console.log(`"${event.message.device.name}" disconnected`);
});

/** device types that come in left/right pairs: their type names them (eg "leftInsole") */
const sidedDeviceTypes = ["leftInsole", "rightInsole", "leftGlove", "rightGlove", "leftRing", "rightRing", "leftWristband", "rightWristband"];
/**
 * A short name for a device in addresses: one given in `names` (by Bluetooth id), else its type for paired devices
 * ("leftInsole", "rightRing"...), else its name in lowercase letters and digits (eg "frame")
 * @param {BW.Device} device
 * @param {{ [bluetoothId: string]: string }} [names]
 */
export function getDeviceKey(device, names = {}) {
  if (names[device.bluetoothId]) {
    return names[device.bluetoothId];
  }
  if (sidedDeviceTypes.includes(device.type)) {
    return device.type;
  }
  return (device.name || device.type || "device").toLowerCase().replace(/[^a-z0-9]+/g, "");
}
