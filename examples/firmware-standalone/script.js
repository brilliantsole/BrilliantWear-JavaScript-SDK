// Updates a BrilliantWear device's firmware over its OTA channel, without the SDK (see firmware-update-protocol.md).
// Everything the page needs is here: the transports (Bluetooth or WebSocket), the message format, CRC-32 and the
// upload loop.

const MAIN_SERVICE = "42720000-696c-6c69-616e-742057656172";
// (in the main service, beside rx and tx)
const OTA_CHARACTERISTIC = "42721002-696c-6c69-616e-742057656172";
const WEBSOCKET_TYPES = { ping: 0, pong: 1, ota: 5 };

const REQUESTS = { getInfo: 0, start: 1, data: 2, cancel: 3 };
const RESPONSES = ["info", "status", "progress"];
const STATUSES = ["idle", "receiving", "restarting"];
const ERRORS = ["none", "notSupported", "tooBig", "notAnAppImage", "wrongChip", "writeFailed", "invalidImage", "checksumMismatch", "wrongOffset", "notUpdating", "cancelled", "invalidMessage"];
const DEVICE_TYPES = ["leftInsole", "rightInsole", "leftGlove", "rightGlove", "glasses", "generic", "leftRing", "rightRing", "leftWristband", "rightWristband"];
const CHANNEL_VERSION = 1;

const $ = (id) => document.getElementById(id);
function log(text, className) {
  const line = document.createElement("div");
  line.textContent = `${new Date().toLocaleTimeString()}  ${text}`;
  if (className) line.className = className;
  $("log").append(line);
  $("log").scrollTop = $("log").scrollHeight;
}

// MESSAGES: [type u8][length u16][data], little-endian

function message(type, data = new Uint8Array(0)) {
  const bytes = new Uint8Array(3 + data.length);
  bytes[0] = type;
  bytes[1] = data.length & 0xff;
  bytes[2] = data.length >> 8;
  bytes.set(data, 3);
  return bytes;
}
function forEachMessage(bytes, callback) {
  for (let offset = 0; offset + 3 <= bytes.length; ) {
    const type = bytes[offset], length = bytes[offset + 1] | (bytes[offset + 2] << 8);
    callback(type, bytes.subarray(offset + 3, offset + 3 + length));
    offset += 3 + length;
  }
}
function parseResponse(type, data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  switch (RESPONSES[type]) {
    case "info": {
      let offset = 9;
      const string = () => {
        const length = data[offset++] ?? 0;
        const value = new TextDecoder().decode(data.subarray(offset, offset + length));
        offset += length;
        return value;
      };
      return {
        type: "info",
        version: view.getUint8(0),
        maxBlockLength: view.getUint16(1, true),
        maxLength: view.getUint32(3, true),
        status: STATUSES[view.getUint8(7)],
        deviceType: DEVICE_TYPES[view.getUint8(8)] ?? view.getUint8(8),
        name: string(),
        firmwareRevision: string(),
        softwareRevision: string(),
      };
    }
    case "status":
      return { type: "status", status: STATUSES[data[0]], error: ERRORS[data[1]] ?? `error ${data[1]}` };
    case "progress":
      return { type: "progress", bytesReceived: view.getUint32(0, true) };
  }
}

// CRC-32 (zlib's)
const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// TRANSPORTS: send(bytes) and onMessages(bytes)

let connection; // { send(bytes), close(), name }
let responseWaiters = [];
let responses = [];
function onResponses(bytes) {
  forEachMessage(bytes, (type, data) => {
    const response = parseResponse(type, data);
    if (!response) return;
    if (response.type == "info") showInfo(response);
    const waiter = responseWaiters.shift();
    if (waiter) waiter(response);
    else responses.push(response);
  });
}
function nextResponse(timeout = 10_000) {
  if (responses.length) return Promise.resolve(responses.shift());
  return new Promise((resolve, reject) => {
    const waiter = (response) => {
      clearTimeout(timeoutId);
      resolve(response);
    };
    const timeoutId = setTimeout(() => {
      responseWaiters = responseWaiters.filter((w) => w != waiter);
      reject(Error("the device stopped responding"));
    }, timeout);
    responseWaiters.push(waiter);
  });
}

async function connectBluetooth() {
  const device = await navigator.bluetooth.requestDevice({ filters: [{ services: [MAIN_SERVICE] }] });
  const server = await device.gatt.connect();
  let characteristic;
  try {
    const service = await server.getPrimaryService(MAIN_SERVICE);
    characteristic = await service.getCharacteristic(OTA_CHARACTERISTIC);
  } catch {
    server.disconnect();
    throw Error(`"${device.name}" has no OTA channel (its firmware may be too old - update it another way, e.g. PlatformIO)`);
  }
  characteristic.addEventListener("characteristicvaluechanged", () => {
    const { buffer, byteOffset, byteLength } = characteristic.value;
    onResponses(new Uint8Array(buffer, byteOffset, byteLength));
  });
  await characteristic.startNotifications();
  device.addEventListener("gattserverdisconnected", onDisconnected, { once: true });
  const canWriteWithoutResponse = characteristic.properties.writeWithoutResponse;
  onConnected({
    name: device.name,
    send: (bytes) => (canWriteWithoutResponse ? characteristic.writeValueWithoutResponse(bytes) : characteristic.writeValueWithResponse(bytes)),
    close: () => device.gatt.disconnect(),
  });
}

function connectWebSocket() {
  const ipAddress = $("ipAddress").value.trim();
  if (!ipAddress) return log("enter the device's IP address", "error");
  localStorage.setItem("firmwareStandalone.ipAddress", ipAddress);
  // (devices serve plain WebSockets, so this page must be loaded over http to use Wi-Fi)
  const url = `ws://${ipAddress}/ws`;
  log(`connecting to ${url}...`);
  const webSocket = new WebSocket(url);
  webSocket.binaryType = "arraybuffer";
  // the device closes a connection it hasn't heard from in 30 s
  let pingInterval;
  webSocket.addEventListener("open", () => {
    pingInterval = setInterval(() => webSocket.send(message(WEBSOCKET_TYPES.ping)), 10_000);
    onConnected({
      name: ipAddress,
      send: (bytes) => webSocket.send(message(WEBSOCKET_TYPES.ota, bytes)),
      close: () => webSocket.close(),
    });
  });
  webSocket.addEventListener("message", (event) => {
    forEachMessage(new Uint8Array(event.data), (type, data) => {
      if (type == WEBSOCKET_TYPES.ota) onResponses(data);
    });
  });
  webSocket.addEventListener("close", () => {
    clearInterval(pingInterval);
    onDisconnected();
  });
  webSocket.addEventListener("error", () => log(`couldn't connect to ${url}`, "error"));
}

// CONNECTION

let info;
function showInfo(newInfo) {
  info = newInfo;
  const rows = {
    connection: `connected (${connection?.name ?? ""})`,
    name: info.name,
    type: info.deviceType,
    firmware: info.firmwareRevision,
    "protocol version": info.softwareRevision,
    "max firmware size": `${(info.maxLength / 1024).toFixed(0)} KB`,
    "block size": `${info.maxBlockLength} bytes`,
    "channel version": info.version,
  };
  $("info").innerHTML = "";
  for (const [key, value] of Object.entries(rows)) {
    $("info").insertAdjacentHTML("beforeend", "<dt></dt><dd></dd>");
    $("info").lastElementChild.previousElementSibling.textContent = key;
    $("info").lastElementChild.textContent = value;
  }
  updateUI();
}
async function onConnected(newConnection) {
  connection = newConnection;
  responses = [];
  log(`connected to "${connection.name}" - asking for its info...`);
  updateUI();
  try {
    await connection.send(message(REQUESTS.getInfo));
    const response = await nextResponse(5000);
    if (response.type != "info") throw Error(`unexpected "${response.type}"`);
    log(`"${response.name}" (${response.deviceType}), firmware ${response.firmwareRevision}, protocol ${response.softwareRevision}`);
  } catch (error) {
    log(`no answer on the OTA channel: ${error.message}`, "error");
  }
}
function onDisconnected() {
  if (!connection) return;
  connection = undefined;
  info = undefined;
  responseWaiters.forEach((waiter) => waiter({ type: "status", status: "idle", error: "disconnected" }));
  responseWaiters = [];
  log("disconnected");
  $("info").innerHTML = "<dt>connection</dt><dd>not connected</dd>";
  updateUI();
}

// UPLOAD

let isUploading = false;
let shouldCancel = false;
async function upload() {
  const file = $("file").files[0];
  const firmware = new Uint8Array(await file.arrayBuffer());
  if (info.version > CHANNEL_VERSION) return log(`the device's OTA channel (version ${info.version}) is newer than this page's`, "error");
  if (firmware.length == 0 || firmware.length > info.maxLength) return log(`the firmware (${firmware.length} bytes) doesn't fit (max ${info.maxLength})`, "error");
  isUploading = true;
  shouldCancel = false;
  updateUI();
  const startTime = performance.now();
  /** the next status/progress (an error status throws) */
  const next = async () => {
    while (true) {
      const response = await nextResponse();
      if (response.type == "status" && response.error != "none") throw Error(response.error);
      if (response.type != "info") return response;
    }
  };
  try {
    responses = [];
    const start = new DataView(new ArrayBuffer(8));
    start.setUint32(0, firmware.length, true);
    start.setUint32(4, crc32(firmware), true);
    log(`uploading "${file.name}" (${firmware.length} bytes)...`);
    await connection.send(message(REQUESTS.start, new Uint8Array(start.buffer)));
    let bytesReceived = -1;
    while (bytesReceived != 0) {
      const response = await next();
      if (response.type == "progress") bytesReceived = response.bytesReceived;
    }
    // one block at a time: the next once the device says it wrote the last
    while (bytesReceived < firmware.length) {
      if (shouldCancel) throw Error("cancelled");
      const block = firmware.subarray(bytesReceived, bytesReceived + info.maxBlockLength);
      const data = new Uint8Array(4 + block.length);
      new DataView(data.buffer).setUint32(0, bytesReceived, true);
      data.set(block, 4);
      await connection.send(message(REQUESTS.data, data));
      const response = await next();
      if (response.type == "progress") bytesReceived = response.bytesReceived;
      const progress = bytesReceived / firmware.length;
      $("progress").value = progress;
      const seconds = (performance.now() - startTime) / 1000;
      $("progressText").textContent = `${(progress * 100).toFixed(0)}% - ${(bytesReceived / 1024 / seconds).toFixed(1)} KB/s`;
    }
    // verified: it restarts into the new firmware
    while ((await next()).status != "restarting");
    log(`✓ uploaded in ${((performance.now() - startTime) / 1000).toFixed(1)} s - the device is restarting into the new firmware. Reconnect to it to keep it (otherwise it rolls back within 5 minutes)`);
  } catch (error) {
    log(`upload failed: ${error.message}`, "error");
    try {
      await connection?.send(message(REQUESTS.cancel));
    } catch {}
  }
  isUploading = false;
  updateUI();
}

// UI

function updateUI() {
  $("connectBluetooth").disabled = Boolean(connection) || !navigator.bluetooth;
  $("connectWebSocket").disabled = Boolean(connection);
  $("disconnect").disabled = !connection;
  $("upload").disabled = !connection || !info || !$("file").files[0] || isUploading;
  $("cancel").disabled = !isUploading;
}
$("connectBluetooth").addEventListener("click", () => connectBluetooth().catch((error) => log(error.message, "error")));
$("connectWebSocket").addEventListener("click", connectWebSocket);
$("disconnect").addEventListener("click", () => connection?.close());
$("upload").addEventListener("click", upload);
$("cancel").addEventListener("click", () => (shouldCancel = true));
$("file").addEventListener("input", updateUI);
$("ipAddress").value = localStorage.getItem("firmwareStandalone.ipAddress") ?? "";
if (!navigator.bluetooth) log("Web Bluetooth isn't available in this browser - use Wi-Fi");
updateUI();
