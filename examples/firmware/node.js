/**
 * Firmware update example (Node.js)
 *
 * Node.js is the only way to update "legacyDfu" devices (Adafruit nRF52 bootloader, e.g. the XIAO nRF52840 Sense),
 * since Web Bluetooth blocklists that service. It also works for "dfu", "smp" and "ota" (ESP32) devices.
 *
 * Usage (from the SDK root, after `npm run build`):
 *   node examples/firmware/node.js <firmware.zip|firmware.bin> [options]
 *
 * Options:
 *   --name <text>     only connect to a device whose name includes <text>
 *   --bootloader      the device is already in its bootloader (e.g. "DfuTarg" after an interrupted update):
 *                     upload straight to the first bootloader found
 *   --no-confirm      smp only: test the new image but don't confirm it (it reverts on the next reset)
 *   --prn <n>         flow control: the bootloader confirms every <n> packets (default 12 for dfu, 10 for legacyDfu)
 *   --delay <ms>      dfu only: wait after creating each data object (default 300)
 *   --verbose         log the SDK's firmware internals
 *
 * Examples:
 *   node examples/firmware/node.js ../brilliantsole-ukaton-firmware/.pio/build/seeed_xiao_nrf52840_sense/firmware.zip
 *   node examples/firmware/node.js my_dfu.zip --name ring
 *   node examples/firmware/node.js my_dfu.zip --bootloader
 *   node examples/firmware/node.js ../brilliantsole-ukaton-firmware/.pio/build/seeed_xiao_esp32s3/firmware.bin
 */

// (in your own project, after "npm i brilliantwear": the same line)
import * as BW from "brilliantwear/node";
import { readFileSync } from "fs";
import { basename } from "path";

// ARGUMENTS

const args = process.argv.slice(2);
// the file is the first argument that isn't an option or an option's value
const valueOptions = ["--name", "--prn", "--delay"];
const filePath = args.find(
  (arg, index) =>
    !arg.startsWith("--") && !valueOptions.includes(args[index - 1]),
);
const getOption = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const nameFilter = getOption("--name");
const isInBootloader = args.includes("--bootloader");
const shouldConfirm = !args.includes("--no-confirm");
const isVerbose = args.includes("--verbose");
const dfuOptions = {
  packetReceiptNotificationInterval:
    getOption("--prn") != undefined ? Number(getOption("--prn")) : undefined,
  dataObjectPreparationDelay:
    getOption("--delay") != undefined ? Number(getOption("--delay")) : undefined,
};

if (!filePath) {
  console.log(
    "usage: node examples/firmware/node.js <firmware.zip|firmware.bin> [--name <text>] [--bootloader] [--no-confirm] [--prn <n>] [--delay <ms>] [--verbose]",
  );
  process.exit(1);
}

if (isVerbose) {
  [
    "FirmwareManager",
    "SecureDfu",
    "LegacyDfu",
    "DfuPackage",
    "NobleDfuTransport",
    "uploadDfuFirmware",
  ].forEach((type) => BW.setConsoleLevelFlagsForType(type, { log: true }));
}

console.log(`BrilliantWear SDK v${BW.Version} (built ${BW.BuildTime})`);

// FILE

const firmware = readFileSync(filePath);
let fileUpdateType = "smp";
let totalBytes = firmware.length;
if (BW.isZip(firmware)) {
  const dfuPackage = BW.parseDfuPackage(firmware);
  fileUpdateType = dfuPackage.type;
  totalBytes = dfuPackage.images[0].bin.length;
  console.log(
    `${basename(filePath)}: "${dfuPackage.type}" package with ${dfuPackage.images
      .map((image) => `${image.type} (${image.bin.length} bytes)`)
      .join(", ")}`,
  );
} else if (BW.extractEspAppImage(firmware)) {
  // an ESP32 app image, or a merged image (only its app is sent)
  const { info, image, offset, isMerged } = BW.extractEspAppImage(firmware);
  fileUpdateType = "ota";
  totalBytes = image.byteLength;
  console.log(
    `${basename(filePath)}: ${info.chip} ${isMerged ? `merged image (sending its ${image.byteLength} byte app at 0x${offset.toString(16)})` : `app image (${image.byteLength} bytes)`}`,
  );
} else {
  console.log(`${basename(filePath)}: smp image (${firmware.length} bytes)`);
}

// PROGRESS

let startTime;
let lastPrintedPercent = -1;
function printProgress(progress) {
  startTime ??= Date.now();
  const percent = Math.floor(progress * 100);
  if (percent == lastPrintedPercent) {
    return;
  }
  lastPrintedPercent = percent;
  const seconds = (Date.now() - startTime) / 1000;
  const speed = seconds > 0 ? (progress * totalBytes) / 1024 / seconds : 0;
  process.stdout.write(
    `\r  ${String(percent).padStart(3)}%  ${speed.toFixed(1)} KB/s  ${seconds.toFixed(0)}s   `,
  );
  if (progress == 1) {
    process.stdout.write("\n");
  }
}

function exit(code, message) {
  if (message) {
    (code ? console.error : console.log)(message);
  }
  process.exit(code);
}

// give up eventually (bluetooth problems, device out of range...)
setTimeout(() => exit(1, "timed out"), 15 * 60 * 1000);

// RECOVERY: upload straight to a bootloader

if (isInBootloader) {
  console.log("scanning for a bootloader...");
  try {
    await BW.uploadDfuFirmware(firmware, {
      ...dfuOptions,
      onProgress: ({ progress }) => printProgress(progress),
    });
    exit(0, "done - the device should boot the new firmware");
  } catch (error) {
    exit(1, `failed: ${error.message}`);
  }
}

// NORMAL: scan, connect, upload

/** resolves with the next connected device, or the next time `device` reconnects */
function waitForConnection(device, timeout = 60_000) {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(
      () => reject(Error("device didn't reconnect")),
      timeout,
    );
    // (or "incompatible": the new firmware uses another protocol version than this SDK)
    const onConnected = () => {
      clearTimeout(timeoutId);
      device.removeEventListener("connected", onConnected);
      device.removeEventListener("incompatible", onConnected);
      resolve();
    };
    device.addEventListener("connected", onConnected);
    device.addEventListener("incompatible", onConnected);
  });
}

/** the bluetooth (noble) scanner, once the SDK has created it */
let scanner;
let isConnecting = false;
function onScanner() {
  if (scanner) {
    return;
  }
  scanner = BW.ScannerManager.scanners.find(
    (scanner) => scanner.connectionType == "bluetooth" && !scanner.isClient,
  );
  if (!scanner) {
    return;
  }

  const startScan = () => {
    console.log(
      `scanning for ${nameFilter ? `a device named "*${nameFilter}*"` : "a device"}...`,
    );
    scanner.startScan();
  };
  if (scanner.isScanningAvailable) {
    startScan();
  } else {
    // bluetooth isn't powered on yet
    scanner.addEventListener("scanningAvailable", startScan, { once: true });
  }

  scanner.addEventListener("discoveredDevice", (event) => {
    const { discoveredDevice } = event.message;
    if (isConnecting) {
      return;
    }
    if (nameFilter && !discoveredDevice.name?.includes(nameFilter)) {
      return;
    }
    isConnecting = true;
    console.log(`connecting to "${discoveredDevice.name}"...`);
    scanner.connectToDevice(discoveredDevice.bluetoothId);
  });
}
BW.ScannerManager.addEventListener("scanner", onScanner, { immediate: true });
onScanner();

// a connected device, or an "incompatible" one (using another protocol version: only its firmware can be updated)
let didStart = false;
async function onDevice(event) {
  // (once: the device reconnects after the update)
  if (didStart) {
    return;
  }
  didStart = true;
  const { device } = event.message;
  scanner?.stopScan();
  if (device.outdated) {
    console.log(
      `"${device.name}" uses protocol version ${device.protocolVersion} and this SDK uses ${BW.ProtocolVersion} (incompatible: only its firmware can be updated)`,
    );
  }
  // the device reboots during an update - reconnect afterwards
  device.reconnectOnDisconnection = true;

  const revisionBefore = device.deviceInformation.firmwareRevision;
  const { firmwareUpdateTypes } = device;
  console.log(
    `${device.isConnected ? "connected to" : "reached (incompatible)"} "${device.name}" (firmware "${revisionBefore}", update types: [${firmwareUpdateTypes.join(", ")}])`,
  );
  if (!firmwareUpdateTypes.includes(fileUpdateType)) {
    exit(
      1,
      `this device can't be updated with a "${fileUpdateType}" file (it supports [${firmwareUpdateTypes.join(", ")}])`,
    );
  }

  device.addEventListener("firmwareStatus", () => {
    if (device.firmwareStatus != "uploading") {
      console.log(`  status: ${device.firmwareStatus}`);
    }
  });
  device.addEventListener("firmwareUploadProgress", (event) =>
    printProgress(event.message.progress),
  );

  try {
    console.log(`uploading via "${fileUpdateType}"...`);
    await device.uploadFirmware(firmware, dfuOptions);

    if (fileUpdateType == "smp") {
      // MCUboot: the image is in slot 1. Test it (pending), reset to boot it, then confirm it
      console.log("testing image in slot 1...");
      await device.testFirmwareImage(1);
      console.log("resetting...");
      const reconnected = waitForConnection(device);
      await device.reset();
      await reconnected;
      await device.getFirmwareImages();
      if (shouldConfirm) {
        console.log("confirming image...");
        await device.confirmFirmwareImage(0);
      } else {
        console.log(
          "not confirming (--no-confirm) - it reverts on the next reset",
        );
      }
    } else {
      // dfu: the bootloader boots the new firmware. ota: the device restarts into it.
      // Either way it reconnects (and an ESP32 keeps the new firmware once it does)
      console.log("waiting for the device to reboot and reconnect...");
      if (!device.isConnected) {
        await waitForConnection(device);
      }
    }

    const revisionAfter = device.deviceInformation.firmwareRevision;
    exit(
      0,
      revisionAfter != revisionBefore
        ? `✓ updated: "${revisionBefore}" → "${revisionAfter}"`
        : `done - firmware revision is still "${revisionAfter}" (fine if it's the same version)`,
    );
  } catch (error) {
    exit(1, `\nfailed: ${error.message}`);
  }
}
BW.DeviceManager.addEventListener("deviceConnected", onDevice);
BW.DeviceManager.addEventListener("deviceIncompatible", onDevice);
