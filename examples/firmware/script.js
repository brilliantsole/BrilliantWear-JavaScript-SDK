/**
 * Firmware update example (browser)
 *
 * Shows every part of the firmware API, and doubles as a test page for it:
 *   - device.firmwareUpdateTypes / firmwareUpdateType   how this device can be updated ("smp", "dfu", "legacyDfu", "ota")
 *   - device.uploadFirmware(file)                         upload a .bin (smp, or an ESP32 app image for ota) or .zip (dfu/legacyDfu)
 *   - device.connectToBootloader()                        browser fallback if the chooser couldn't open (status "waitingForBootloader")
 *   - device.abortFirmwareUpload()                        stop a dfu upload
 *   - device.getFirmwareImages() / testFirmwareImage() / confirmFirmwareImage() / eraseFirmwareImage() / reset()   smp (MCUboot) only
 *   - BW.parseDfuPackage(arrayBuffer)                     inspect a .zip before uploading
 *   - BW.extractEspAppImage(arrayBuffer)                  find the ESP32 app in a .bin or merged image before uploading ("ota")
 *   - BW.uploadDfuFirmware(file)                          recover a device that's stuck in its bootloader
 *
 * Events: "firmwareStatus", "firmwareUploadProgress", "firmwareUploadComplete", "firmwareImages"
 *
 * Browser notes:
 *   - uploadFirmware() for dfu devices must be called from a user gesture (a click): the device reboots into its
 *     bootloader ("DfuTarg", a different Bluetooth address) and the chooser opens so you can select it.
 *   - legacyDfu (Adafruit nRF52 bootloader, e.g. XIAO nRF52840) is blocklisted by Web Bluetooth - use node.js
 */

import * as BW from "brilliantwear";

// handy for experimenting in the devtools console
window.BW = BW;

const device = new BW.Device();
window.device = device;

// ============================================================================
// LOG
// ============================================================================

const logDiv = document.getElementById("log");
/**
 * @param {string} message
 * @param {"info" | "success" | "warning" | "error"} level
 */
function log(message, level = "info") {
  const line = document.createElement("div");
  line.className = level;
  line.textContent = `${new Date().toLocaleTimeString()}  ${message}`;
  logDiv.appendChild(line);
  logDiv.scrollTop = logDiv.scrollHeight;
  (level == "error" ? console.error : console.log)(`[firmware] ${message}`);
}
document.getElementById("clearLog").addEventListener("click", () => {
  logDiv.innerHTML = "";
});
document.getElementById("copyLog").addEventListener("click", async () => {
  await navigator.clipboard.writeText(logDiv.innerText);
  log("log copied to clipboard");
});

/** SDK console output for the firmware code paths, for debugging */
const verboseConsoleTypes = [
  "FirmwareManager",
  "SecureDfu",
  "LegacyDfu",
  "DfuPackage",
  "DfuUtils",
  "WebBluetoothDfuTransport",
  "uploadDfuFirmware",
];
document.getElementById("verbose").addEventListener("input", (event) => {
  const enabled = event.target.checked;
  verboseConsoleTypes.forEach((type) =>
    BW.setConsoleLevelFlagsForType(type, { log: enabled }),
  );
  log(`verbose SDK logging ${enabled ? "on" : "off"}`);
});

// ============================================================================
// 1. CONNECTION
// ============================================================================

const toggleConnectionButton = document.getElementById("toggleConnection");
toggleConnectionButton.addEventListener("click", () => {
  device.toggleConnection();
});

// The device reboots during an update, so it has to reconnect by itself afterwards
const reconnectCheckbox = document.getElementById("reconnectOnDisconnection");
device.reconnectOnDisconnection = reconnectCheckbox.checked;
reconnectCheckbox.addEventListener("input", () => {
  device.reconnectOnDisconnection = reconnectCheckbox.checked;
});

const connectionStatusDd = document.getElementById("connectionStatus");
device.addEventListener("connectionStatus", () => {
  const { connectionStatus } = device;
  connectionStatusDd.innerText = connectionStatus;
  toggleConnectionButton.innerText =
    connectionStatus == "notConnected"
      ? "connect"
      : connectionStatus == "connected" || connectionStatus == "incompatible"
        ? "disconnect"
        : connectionStatus;
  log(`connection: ${connectionStatus}`);
  updateUI();
});

const deviceNameDd = document.getElementById("deviceName");
const deviceTypeDd = document.getElementById("deviceType");
const firmwareRevisionDd = document.getElementById("firmwareRevision");
const firmwareUpdateTypesDd = document.getElementById("firmwareUpdateTypes");
const updateTypeHint = document.getElementById("updateTypeHint");
const protocolDd = document.getElementById("protocol");

/**
 * whether the firmware can be updated: connected, or "incompatible" - reached, but using another protocol version, so
 * only firmware updates work (see device.outdated)
 */
function isReachable() {
  return device.isConnected || device.connectionStatus == "incompatible";
}

device.addEventListener("connected", onDevice);
device.addEventListener("incompatible", () => {
  const update =
    device.outdated == "firmware"
      ? "update its firmware - only firmware updates work until then"
      : "it's newer than this SDK: use a newer SDK, or upload older firmware";
  log(
    `"${device.name}" uses protocol version ${device.protocolVersion} and this SDK uses ${BW.ProtocolVersion}: ${update}`,
    "warning",
  );
  if (device.firmwareUpdateTypes.length == 0) {
    // (eg an ESP32 from before protocol 2, which had no OTA channel)
    log(
      "this SDK can't update its firmware over this connection: update it another way (e.g. PlatformIO)",
      "warning",
    );
  }
  onDevice();
});
function onDevice() {
  protocolDd.innerText = `${device.protocolVersion ?? "-"} (this SDK: ${BW.ProtocolVersion})${device.outdated ? ` - incompatible, update the ${device.outdated}` : ""}`;
  deviceNameDd.innerText = device.name;
  deviceTypeDd.innerText = device.type;
  firmwareRevisionDd.innerText =
    device.deviceInformation.firmwareRevision ?? "-";

  // how this device's firmware can be updated over this connection
  const { firmwareUpdateTypes, firmwareUpdateType } = device;
  firmwareUpdateTypesDd.innerText = firmwareUpdateTypes.length
    ? `${firmwareUpdateTypes.join(", ")} (preferred: ${firmwareUpdateType})`
    : "none";
  updateTypeHint.innerText =
    {
      smp: "smp: upload an MCUboot .bin to slot 1, then test, reset and confirm it (section 4).",
      dfu: "dfu: upload an nrfutil .zip. The device reboots into its bootloader - choose \"DfuTarg\" in the Bluetooth chooser.",
      legacyDfu:
        "legacyDfu: upload an adafruit-nrfutil .zip (PlatformIO's firmware.zip). Only works in Node.js.",
      ota:
        "ota (ESP32): upload .pio/build/<env>/firmware.bin, or a merged image (only its app is sent). The device writes it to its spare OTA partition, verifies it and restarts into it. It keeps the new firmware once it reconnects - if it resets before that, or nothing connects within 5 minutes, it rolls back.",
    }[firmwareUpdateType] ??
    "This device doesn't expose a firmware update service over this connection (legacy DFU is hidden from Web Bluetooth - try node.js).";
  log(
    `${device.isConnected ? "connected to" : "reached (incompatible)"} "${device.name}" (${device.type}), firmware "${device.deviceInformation.firmwareRevision}", update types: [${firmwareUpdateTypes.join(", ")}]`,
    "success",
  );

  if (firmwareUpdateTypes.includes("smp")) {
    device.getFirmwareImages();
  }
  checkUpdateResult();
  updateCompatibility();
  updateUI();
}

device.addEventListener("firmwareRevision", (event) => {
  firmwareRevisionDd.innerText = event.message.firmwareRevision;
});

// ============================================================================
// 2. FIRMWARE FILE
// ============================================================================

/** @type {File | undefined} */
let firmwareFile;
/** @type {BW.DfuPackage | undefined} */
let dfuPackage;
/** "smp" for a .bin, or the package's type for a .zip */
let fileUpdateType;
let fileError;

const firmwareInput = document.getElementById("firmwareInput");
firmwareInput.addEventListener("input", () => {
  setFirmwareFile(firmwareInput.files[0]);
});

const dropZone = document.getElementById("dropZone");
dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("dragging");
});
dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragging");
});
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragging");
  const file = event.dataTransfer.files[0];
  if (file) {
    setFirmwareFile(file);
  }
});

/** inspect the file before uploading: a .zip is a Nordic DFU package, anything else is treated as an smp .bin */
async function setFirmwareFile(file) {
  firmwareFile = file;
  dfuPackage = undefined;
  fileUpdateType = undefined;
  fileError = undefined;

  document.getElementById("fileName").innerText = file?.name ?? "-";
  document.getElementById("fileSize").innerText = file
    ? `${file.size.toLocaleString()} bytes`
    : "-";

  let format = "-";
  let images = "-";
  if (file) {
    const arrayBuffer = await file.arrayBuffer();
    if (BW.isZip(arrayBuffer)) {
      try {
        dfuPackage = BW.parseDfuPackage(arrayBuffer);
        fileUpdateType = dfuPackage.type;
        format =
          dfuPackage.type == "dfu"
            ? "Nordic Secure DFU package (dfu)"
            : "Nordic Legacy DFU package (legacyDfu)";
        images = dfuPackage.images
          .map(
            (image) =>
              `${image.type}: ${image.bin.length.toLocaleString()} bytes (+ ${image.dat.length} byte init packet)`,
          )
          .join("\n");
        if (dfuPackage.images.length > 1) {
          fileError =
            "packages with more than 1 image aren't supported yet - make one package per image";
        }
      } catch (error) {
        fileError = `not a valid DFU package: ${error.message}`;
        format = "invalid .zip";
      }
    } else if (BW.extractEspAppImage(arrayBuffer)) {
      // an ESP32 app image, or a merged image (only its app is sent) - sent over the OTA channel
      const { info, image, offset, isMerged } = BW.extractEspAppImage(arrayBuffer);
      fileUpdateType = "ota";
      format = isMerged
        ? "ESP32 merged image (ota)"
        : "ESP32 app image (ota)";
      images = `${info.chip} app, ${image.byteLength.toLocaleString()} bytes, ESP-IDF ${info.idfVersion}`;
      if (isMerged) {
        images += `\n(the app at 0x${offset.toString(16)} is sent - its bootloader and partition table are ignored)`;
      }
    } else {
      fileUpdateType = "smp";
      format = "binary image (smp)";
    }
    log(`selected "${file.name}" (${format})`);
    if (fileError) {
      log(fileError, "error");
    }
  }
  document.getElementById("fileFormat").innerText = format;
  document.getElementById("fileImages").innerText = images;

  updateCompatibility();
  updateUI();
}

const compatibilityP = document.getElementById("compatibility");
/** is the file the right kind for this device? (uploadFirmware() also checks, and throws a descriptive error) */
function getCompatibility() {
  if (!firmwareFile) {
    return { ok: false, message: "" };
  }
  if (fileError) {
    return { ok: false, message: fileError, level: "error" };
  }
  if (!isReachable()) {
    return { ok: false, message: "connect to a device to check compatibility" };
  }
  const { firmwareUpdateTypes } = device;
  if (firmwareUpdateTypes.includes(fileUpdateType)) {
    return {
      ok: true,
      message: `✓ this device supports "${fileUpdateType}" updates`,
      level: "success",
    };
  }
  if (fileUpdateType == "legacyDfu") {
    return {
      ok: false,
      level: "error",
      message:
        "✗ legacy DFU packages can't be uploaded from the browser (Web Bluetooth blocklists the service) - use node.js",
    };
  }
  return {
    ok: false,
    level: "error",
    message: `✗ this is a "${fileUpdateType}" file, but this device supports [${firmwareUpdateTypes.join(", ") || "nothing"}]`,
  };
}
function updateCompatibility() {
  const { message, level } = getCompatibility();
  compatibilityP.innerText = message;
  compatibilityP.className = level ?? "hint";
}

// ============================================================================
// 3. UPLOAD
// ============================================================================

const uploadButton = document.getElementById("upload");
const connectToBootloaderButton = document.getElementById(
  "connectToBootloader",
);
const abortButton = document.getElementById("abort");
const progressElement = document.getElementById("progress");
const progressText = document.getElementById("progressText");
const speedDd = document.getElementById("speed");
const timingDd = document.getElementById("timing");
const uploadHint = document.getElementById("uploadHint");

/** used to check the update actually took (the firmware revision should change) */
let revisionBeforeUpdate;
let isAwaitingUpdateResult = false;

let uploadStartTime;
let lastLoggedProgress = 0;

/** dfu tuning (see "dfu settings") - the defaults match nRF Connect */
const prnInput = document.getElementById("prn");
const preparationDelayInput = document.getElementById("preparationDelay");
function getDfuOptions() {
  return {
    packetReceiptNotificationInterval: Number(prnInput.value),
    dataObjectPreparationDelay: Number(preparationDelayInput.value),
  };
}

uploadButton.addEventListener("click", async () => {
  revisionBeforeUpdate = device.deviceInformation.firmwareRevision;
  uploadStartTime = undefined;
  lastLoggedProgress = 0;
  progressElement.value = 0;
  log(
    `uploading "${firmwareFile.name}" via "${fileUpdateType}" (current firmware "${revisionBeforeUpdate}")...`,
  );

  try {
    // call this directly in the click handler (no awaits before it): for dfu devices it opens the Bluetooth chooser,
    // which needs the click's user gesture
    await device.uploadFirmware(firmwareFile, getDfuOptions());
    log(
      `upload finished in ${formatDuration(performance.now() - uploadStartTime)}`,
      "success",
    );
    if (fileUpdateType != "smp") {
      // dfu: the bootloader installs the new firmware and boots it - wait for the device to reconnect
      isAwaitingUpdateResult = true;
      log(
        device.reconnectOnDisconnection
          ? "waiting for the device to reboot and reconnect..."
          : 'reconnect to the device to check the new firmware ("reconnect on disconnection" is off)',
      );
    }
  } catch (error) {
    log(`upload failed: ${error.message}`, "error");
  }
  updateUI();
});

connectToBootloaderButton.addEventListener("click", async () => {
  // only needed when the chooser couldn't open by itself (e.g. the click was too long ago) or was cancelled
  try {
    await device.connectToBootloader();
  } catch (error) {
    log(`couldn't select the bootloader: ${error.message}`, "warning");
  }
});

abortButton.addEventListener("click", () => {
  log("aborting...", "warning");
  device.abortFirmwareUpload();
});

device.addEventListener("firmwareStatus", () => {
  const { firmwareStatus } = device;
  document.getElementById("firmwareStatus").innerText = firmwareStatus;
  log(`firmware status: ${firmwareStatus}`);
  if (firmwareStatus == "uploading" && uploadStartTime == undefined) {
    uploadStartTime = performance.now();
  }
  uploadHint.innerText =
    {
      enteringBootloader: "Rebooting the device into its bootloader...",
      connectingToBootloader:
        'Connecting to the bootloader - in the browser, choose "DfuTarg" in the Bluetooth chooser.',
      waitingForBootloader:
        'The Bluetooth chooser couldn\'t open (or was cancelled). Click "select bootloader" and choose "DfuTarg".',
      uploading: "Uploading - keep this tab open and the device nearby.",
      uploaded: 'Uploaded to slot 1. Click "test" in section 4.',
      pending: 'Pending - click "reset" to boot the new image.',
      testing: 'Running the new image - click "confirm" to keep it.',
      erasing: "Erasing slot 1...",
    }[firmwareStatus] ?? "";
  updateUI();
});

/** progress bar, bytes, speed and time remaining */
function showProgress(progress, totalBytes, startTime, logPrefix = "progress") {
  progressElement.value = progress;
  const bytesSent = Math.round(progress * totalBytes);
  progressText.innerText = `${(progress * 100).toFixed(1)}% (${bytesSent.toLocaleString()} / ${totalBytes.toLocaleString()} bytes)`;

  const elapsed = performance.now() - startTime;
  if (elapsed > 500 && progress > 0) {
    speedDd.innerText = `${(bytesSent / 1024 / (elapsed / 1000)).toFixed(1)} KB/s`;
    const remaining = (elapsed / progress) * (1 - progress);
    timingDd.innerText = `${formatDuration(elapsed)} / ${formatDuration(remaining)}`;
  }

  if (progress - lastLoggedProgress >= 0.1 || progress == 1) {
    lastLoggedProgress = progress;
    log(`${logPrefix} ${Math.round(progress * 100)}%`);
  }
}

device.addEventListener("firmwareUploadProgress", (event) => {
  uploadStartTime ??= performance.now();
  // for dfu, progress is over the firmware image (not the whole .zip)
  const totalBytes = dfuPackage?.images[0]?.bin.length ?? firmwareFile?.size;
  showProgress(event.message.progress, totalBytes, uploadStartTime);
});

device.addEventListener("firmwareUploadComplete", () => {
  log("firmwareUploadComplete", "success");
});

/** after a dfu update, the device reconnects running the new firmware */
function checkUpdateResult() {
  if (!isAwaitingUpdateResult) {
    return;
  }
  isAwaitingUpdateResult = false;
  const revision = device.deviceInformation.firmwareRevision;
  if (revision != revisionBeforeUpdate) {
    log(
      `✓ firmware updated: "${revisionBeforeUpdate}" → "${revision}"`,
      "success",
    );
  } else {
    log(
      `firmware revision is still "${revision}" - fine if you uploaded the same version, otherwise the update may not have been applied`,
      "warning",
    );
  }
}

function formatDuration(ms) {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// ============================================================================
// 4. SMP (MCUboot) IMAGES
// ============================================================================

const smpSection = document.getElementById("smpSection");
const getImagesButton = document.getElementById("getImages");
const imageSelect = document.getElementById("imageSelect");
const testImageButton = document.getElementById("testImage");
const confirmImageButton = document.getElementById("confirmImage");
const eraseImageButton = document.getElementById("eraseImage");
const resetButton = document.getElementById("reset");
const imagesTbody = document.getElementById("images");

/** wraps an smp command so errors end up in the log */
const smpCommand = (name, callback) => async () => {
  log(`${name}...`);
  try {
    await callback();
    log(`${name} done`);
  } catch (error) {
    log(`${name} failed: ${error.message}`, "error");
  }
};

getImagesButton.addEventListener(
  "click",
  smpCommand("getting images", () => device.getFirmwareImages()),
);
testImageButton.addEventListener(
  "click",
  smpCommand("testing image", () =>
    device.testFirmwareImage(Number(imageSelect.value)),
  ),
);
confirmImageButton.addEventListener(
  "click",
  smpCommand("confirming image", () =>
    device.confirmFirmwareImage(Number(imageSelect.value)),
  ),
);
eraseImageButton.addEventListener(
  "click",
  smpCommand("erasing image", () => device.eraseFirmwareImage()),
);
resetButton.addEventListener(
  "click",
  smpCommand("resetting", () => device.reset()),
);

device.addEventListener("firmwareImages", () => {
  const images = device.firmwareImages ?? [];
  imagesTbody.innerHTML = "";
  imageSelect.innerHTML = "";
  const yesNo = (value) => (value ? "✓" : "");
  images.forEach((image, index) => {
    const row = imagesTbody.insertRow();
    [
      image.slot,
      image.version,
      yesNo(image.active),
      yesNo(image.confirmed),
      yesNo(image.pending),
      yesNo(image.bootable),
    ].forEach((value) => (row.insertCell().innerText = value));

    const option = new Option(`slot ${index}: ${image.version}`, index);
    option.disabled = Boolean(image.empty);
    imageSelect.appendChild(option);
  });
  // test the uploaded image (slot 1) by default, confirm the running one (slot 0) once it's being tested
  imageSelect.value = device.firmwareStatus == "testing" ? 0 : images.length - 1;
  log(
    `images: ${images.map((image) => `[${image.slot}] ${image.version}${image.active ? " (active)" : ""}${image.pending ? " (pending)" : ""}${image.confirmed ? " (confirmed)" : ""}`).join(", ")}`,
  );
  updateUI();
});

// ============================================================================
// 5. RECOVERY
// ============================================================================

const recoverButton = document.getElementById("recover");
recoverButton.addEventListener("click", async () => {
  // no connected device needed: this opens the chooser for a device that's already in its bootloader
  log(`uploading "${firmwareFile.name}" to a bootloader...`);
  const startTime = performance.now();
  lastLoggedProgress = 0;
  try {
    await BW.uploadDfuFirmware(firmwareFile, {
      ...getDfuOptions(),
      onProgress: ({ progress, totalBytes }) => {
        showProgress(progress, totalBytes, startTime, "recovery progress");
      },
    });
    log(
      `recovery upload finished in ${formatDuration(performance.now() - startTime)} - the device should boot the new firmware`,
      "success",
    );
  } catch (error) {
    log(`recovery failed: ${error.message}`, "error");
  }
});

// ============================================================================
// UI STATE
// ============================================================================

function updateUI() {
  const { firmwareStatus } = device;
  const isConnected = isReachable();
  const isDfuBusy = device.isUpdatingFirmwareViaDfu;
  const isBusy =
    isDfuBusy || firmwareStatus == "uploading" || firmwareStatus == "erasing";
  const hasSmp = isConnected && device.firmwareUpdateTypes.includes("smp");

  uploadButton.disabled = !isConnected || !firmwareFile || isBusy;
  connectToBootloaderButton.disabled =
    firmwareStatus != "waitingForBootloader";
  abortButton.disabled = !isDfuBusy;

  smpSection.toggleAttribute("data-disabled", !hasSmp);
  getImagesButton.disabled = !hasSmp || isBusy;
  imageSelect.disabled = !hasSmp || isBusy;
  testImageButton.disabled = !hasSmp || firmwareStatus != "uploaded";
  confirmImageButton.disabled =
    !hasSmp || !(firmwareStatus == "testing" || firmwareStatus == "uploaded");
  eraseImageButton.disabled = !hasSmp || firmwareStatus != "uploaded";
  resetButton.disabled =
    !hasSmp ||
    !device.canReset ||
    !(firmwareStatus == "pending" || firmwareStatus == "testing");

  recoverButton.disabled = !dfuPackage || isBusy;

  if (!isConnected) {
    deviceNameDd.innerText ||= "-";
  }
}

updateUI();
log(
  `ready (SDK v${BW.Version}${BW.BuildTime ? `, built ${new Date(BW.BuildTime).toLocaleString()}` : ""}) - connect to a device and choose a firmware file`,
);
