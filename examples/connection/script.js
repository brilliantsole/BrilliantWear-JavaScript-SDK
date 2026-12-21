import * as BW from "brilliantwear";
window.BW = BW;

// A page for testing connections: Bluetooth, Wi-Fi (WebSocket), switching between them, dropping and reconnecting.
// Everything that happens goes to the log, with timings.

// LOG

const logElement = document.getElementById("log");
const logVerboseCheckbox = document.getElementById("logVerbose");
const startTime = performance.now();
const timeString = () => {
  const now = new Date();
  return `${now.toLocaleTimeString([], { hour12: false })}.${String(now.getMilliseconds()).padStart(3, "0")}`;
};
/** @param {"info" | "good" | "warn" | "error"} level */
function log(text, level = "info") {
  const line = document.createElement("div");
  line.className = level;
  line.textContent = `${timeString()}  ${text}`;
  const isAtBottom = logElement.scrollTop + logElement.clientHeight >= logElement.scrollHeight - 4;
  logElement.append(line);
  if (isAtBottom) {
    logElement.scrollTop = logElement.scrollHeight;
  }
}
document.getElementById("clearLog").addEventListener("click", () => (logElement.innerHTML = ""));
document.getElementById("copyLog").addEventListener("click", async () => {
  await navigator.clipboard.writeText(logElement.innerText);
  log("log copied");
});

// the SDK's own warnings and errors (eg a connection timing out, a reconnect attempt failing) go to the log too
const cleanConsoleArguments = (args) =>
  args
    .filter((arg) => !(typeof arg == "string" && arg.startsWith("color:")))
    .map((arg) => {
      if (typeof arg == "string") return arg.replaceAll("%c", "");
      if (arg instanceof Error) return arg.message;
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(" ");
for (const level of ["warn", "error"]) {
  const original = console[level].bind(console);
  console[level] = (...args) => {
    original(...args);
    log(`[console.${level}] ${cleanConsoleArguments(args)}`, level);
  };
}
window.addEventListener("error", (event) => log(`[page error] ${event.message}`, "error"));
window.addEventListener("unhandledrejection", (event) =>
  log(`[unhandled rejection] ${event.reason?.message ?? event.reason}`, "error"),
);

const deviceLabel = (device) => `"${device.name || device.bluetoothId || "device"}"`;

// TIMING
// what a device was last asked to do, and when: logged with how long it took once it's connected (or fails)

/** @type {Map<BW.Device, {label: string, start: number}>} */
const pendingActions = new Map();
function startAction(device, label) {
  pendingActions.set(device, { label, start: performance.now() });
  log(`${deviceLabel(device)}: ${label}...`);
}
function endAction(device, didSucceed, detail = "") {
  const action = pendingActions.get(device);
  if (!action) return;
  pendingActions.delete(device);
  const ms = Math.round(performance.now() - action.start);
  log(
    `${deviceLabel(device)}: ${action.label} ${didSucceed ? "done" : "failed"} in ${ms} ms${detail ? ` (${detail})` : ""}`,
    didSucceed ? "good" : "warn",
  );
}
/** runs a connection action, logging how long it took (connect() resolves when connected, or false/undefined) */
async function runAction(device, label, action) {
  startAction(device, label);
  try {
    const result = await action();
    endAction(device, device.isConnected, device.isConnected ? `over ${device.connectionType}` : String(result));
  } catch (error) {
    endAction(device, false, error?.message ?? String(error));
  }
  render(device);
}

// DEFAULTS

const defaultReconnectCheckbox = document.getElementById("defaultReconnect");
defaultReconnectCheckbox.checked = BW.Device.ReconnectOnDisconnection;
defaultReconnectCheckbox.addEventListener("input", () => {
  BW.Device.ReconnectOnDisconnection = defaultReconnectCheckbox.checked;
  log(`new devices: reconnect on disconnection ${defaultReconnectCheckbox.checked ? "on" : "off"}`);
});
const defaultTimeoutInput = document.getElementById("defaultTimeout");
const hasConnectionTimeout = "DefaultConnectionTimeout" in BW.Device;
defaultTimeoutInput.value = hasConnectionTimeout ? BW.Device.DefaultConnectionTimeout : "";
defaultTimeoutInput.disabled = !hasConnectionTimeout;
defaultTimeoutInput.addEventListener("change", () => {
  BW.Device.DefaultConnectionTimeout = Number(defaultTimeoutInput.value);
  log(`new devices: connection timeout ${defaultTimeoutInput.value} ms`);
});

// ADDING DEVICES

/** devices this page created (a device that never connected isn't in DeviceManager.availableDevices) */
const devices = new Set();
const getDevices = () => [...new Set([...BW.DeviceManager.availableDevices, ...devices])];

if (location.protocol == "https:") {
  document.getElementById("httpsNote").hidden = false;
}
const bluetoothAvailability = document.getElementById("bluetoothAvailability");
(async () => {
  const isAvailable = await navigator.bluetooth?.getAvailability?.();
  bluetoothAvailability.textContent = navigator.bluetooth
    ? isAvailable
      ? ""
      : "Bluetooth is off or unavailable"
    : "Web Bluetooth isn't supported in this browser";
})();

document.getElementById("addBluetooth").addEventListener("click", async () => {
  const device = new BW.Device();
  devices.add(device);
  await runAction(device, "connect over Bluetooth", () => device.connect({ type: "bluetooth" }));
  if (!device.isConnected && !BW.DeviceManager.availableDevices.includes(device)) {
    devices.delete(device); // (eg the chooser was cancelled)
  }
  renderDevices();
});

// (the devices this browser remembers, found by their advertisements: no picker to connect. Needs Chrome's
// #enable-experimental-web-platform-features and #enable-web-bluetooth-new-permissions-backend flags)
const scanner = BW.WebBluetoothScanner;
const scanButton = document.getElementById("scanRemembered");
const rememberedList = document.getElementById("rememberedDevices");
const updateScanButton = () => {
  scanButton.disabled = !scanner.isScanningAvailable;
  scanButton.textContent = scanner.isScanning ? "Stop scanning" : "Scan for devices used before";
  scanButton.title = scanner.isScanningAvailable ? "" : "needs Web Bluetooth's getDevices() and watchAdvertisements()";
};
updateScanButton();
scanner.addEventListener("change", updateScanButton);
scanButton.addEventListener("click", () => {
  log(scanner.isScanning ? "stopped scanning" : "scanning for devices used before...");
  scanner.toggleScan();
});
const renderRemembered = () => {
  rememberedList.innerHTML = "";
  for (const discoveredDevice of Object.values(scanner.discoveredDevices)) {
    const item = document.createElement("li");
    item.textContent = `${discoveredDevice.name} (${discoveredDevice.type}, ${discoveredDevice.rssi} dBm) `;
    const button = document.createElement("button");
    button.textContent = "connect";
    button.addEventListener("click", async () => {
      log(`connecting to ${discoveredDevice.name} (no picker)...`);
      await discoveredDevice.connect();
      renderDevices();
    });
    item.append(button);
    rememberedList.append(item);
  }
};
scanner.addEventListener("discoveredDevices", renderRemembered);
scanner.addEventListener("expiredDiscoveredDevice", renderRemembered);
scanner.addEventListener("discoveredDevice", (event) => log(`found ${event.message.discoveredDevice.name} nearby`));

const ipAddressInput = document.getElementById("ipAddress");
ipAddressInput.value = localStorage.getItem("connection.ipAddress") ?? "";
document.getElementById("addWifi").addEventListener("click", async () => {
  const ipAddress = ipAddressInput.value.trim();
  if (!ipAddress) {
    log("enter the device's IP address first", "warn");
    return;
  }
  localStorage.setItem("connection.ipAddress", ipAddress);
  const device = new BW.Device();
  devices.add(device);
  renderDevices();
  const options = { type: "webSocket", ipAddress };
  await runAction(device, `connect over Wi-Fi to ${webSocketUrl(options)}`, () => device.connect(options));
  renderDevices();
});

document.getElementById("findWifi").addEventListener("click", async (event) => {
  const button = event.target;
  button.disabled = true;
  const addresses = BW.DeviceManager.wifiAddresses;
  log(`looking on Wi-Fi at ${addresses.join(", ")}…`);
  const start = performance.now();
  const device = await BW.DeviceManager.connectViaWifi(addresses);
  const ms = Math.round(performance.now() - start);
  if (device) {
    devices.add(device);
    log(`found ${deviceLabel(device)} at ${device.connectionManager.ipAddress} in ${ms} ms (${device.connectionStatus})`);
  } else {
    log(`no device answered on Wi-Fi (${ms} ms)`, "warn");
  }
  button.disabled = false;
  renderDevices();
});

// DEVICE CARDS

const devicesContainer = document.getElementById("devices");
const deviceTemplate = document.getElementById("deviceTemplate");
/** @type {Map<BW.Device, HTMLElement>} */
const cards = new Map();

function renderDevices() {
  const list = getDevices();
  for (const [device, card] of cards) {
    if (!list.includes(device)) {
      card.remove();
      cards.delete(device);
    }
  }
  for (const device of list) {
    if (!cards.has(device)) {
      cards.set(device, createCard(device));
    }
    render(device);
  }
  devicesContainer.querySelector(".empty")?.remove();
  if (list.length == 0) {
    devicesContainer.innerHTML = '<p class="empty">No devices yet.</p>';
  } else {
    for (const device of list) devicesContainer.append(cards.get(device));
  }
}

/** the URL WebSocketConnectionManager will use (devices serve plain WebSockets, so this page must be loaded over http) */
const webSocketUrl = ({ ipAddress }) => `ws://${ipAddress}/ws`;
function wifiOptions(device, card) {
  const ipAddress = card.querySelector("[data-ip]").value.trim() || device.ipAddress;
  return { type: "webSocket", ipAddress };
}

function createCard(device) {
  const card = deviceTemplate.content.firstElementChild.cloneNode(true);
  const $ = (selector) => card.querySelector(selector);

  $("[data-connect-bluetooth]").addEventListener("click", () =>
    runAction(device, "connect over Bluetooth", () => device.connect({ type: "bluetooth" })),
  );
  $("[data-connect-wifi]").addEventListener("click", () => {
    const options = wifiOptions(device, card);
    if (!options.ipAddress) return log(`${deviceLabel(device)}: no IP address (the device reports it once on Wi-Fi)`, "warn");
    runAction(device, `connect over Wi-Fi to ${webSocketUrl(options)}`, () => device.connect(options));
  });
  $("[data-reconnect]").addEventListener("click", () => runAction(device, "reconnect", () => device.reconnect()));
  $("[data-disconnect]").addEventListener("click", async () => {
    startAction(device, "disconnect");
    await device.disconnect();
    const action = pendingActions.get(device);
    if (action) {
      pendingActions.delete(device);
      log(`${deviceLabel(device)}: disconnect done in ${Math.round(performance.now() - action.start)} ms`, "good");
    }
    render(device);
  });
  // switching: disconnect (if connected), then connect the other way
  const switchTo = (label, getOptions) =>
    runAction(device, label, async () => {
      const options = getOptions();
      if (device.connectionStatus != "notConnected") {
        log(`${deviceLabel(device)}: disconnecting from ${device.connectionType} first`);
        await device.disconnect();
      }
      return device.connect(options);
    });
  $("[data-switch-wifi]").addEventListener("click", () => {
    const options = wifiOptions(device, card);
    if (!options.ipAddress) return log(`${deviceLabel(device)}: no IP address to switch to`, "warn");
    switchTo(`switch to Wi-Fi (${webSocketUrl(options)})`, () => options);
  });
  $("[data-switch-bluetooth]").addEventListener("click", () =>
    // (if the browser has to show its device chooser, it needs this click: a slow disconnect can make it refuse)
    switchTo("switch to Bluetooth", () => ({ type: "bluetooth" })),
  );

  // (the Wi-Fi buttons depend on having an IP address)
  $("[data-ip]").addEventListener("input", () => render(device));

  const reconnectCheckbox = $("[data-reconnect-on-disconnection]");
  reconnectCheckbox.addEventListener("input", () => {
    device.reconnectOnDisconnection = reconnectCheckbox.checked;
    log(`${deviceLabel(device)}: reconnect on disconnection ${reconnectCheckbox.checked ? "on" : "off"}`);
  });
  const timeoutInput = $("[data-timeout]");
  timeoutInput.disabled = !("connectionTimeout" in device);
  timeoutInput.addEventListener("change", () => {
    device.connectionTimeout = Number(timeoutInput.value);
    log(`${deviceLabel(device)}: connection timeout ${timeoutInput.value} ms`);
  });

  // Wi-Fi settings
  $("[data-save-wifi]").addEventListener("click", async () => {
    const ssid = $("[data-ssid]").value;
    const password = $("[data-password]").value;
    try {
      // (together, so the device reconnects once)
      await device.setWifiConfiguration({ ...(ssid && { ssid }), ...(password && { password }) });
      log(`${deviceLabel(device)}: Wi-Fi settings saved${ssid ? ` (SSID "${ssid}")` : ""}`, "good");
    } catch (error) {
      log(`${deviceLabel(device)}: couldn't save the Wi-Fi settings: ${error.message}`, "error");
    }
  });
  $("[data-wifi-enabled]").addEventListener("input", async (event) => {
    try {
      await device.setWifiConnectionEnabled(event.target.checked);
      log(`${deviceLabel(device)}: Wi-Fi ${event.target.checked ? "on" : "off"}`);
    } catch (error) {
      log(`${deviceLabel(device)}: couldn't change Wi-Fi: ${error.message}`, "error");
    }
  });

  setupStreamTest(device, card);
  return card;
}

const formatValue = (value) => (value == undefined || value === "" ? "–" : String(value));
function render(device) {
  const card = cards.get(device);
  if (!card) return;
  const $ = (selector) => card.querySelector(selector);
  $("[data-name]").textContent = device.name || "(unnamed)";
  const status = $("[data-status]");
  status.textContent = device.connectionStatus;
  status.dataset.status = device.connectionStatus;

  const info = {
    type: device.type,
    "connected via": device.connectionType,
    "WebSocket URL": device.connectionType == "webSocket" ? device.connectionManager?.url : undefined,
    "is connected": device.isConnected,
    "can reconnect": device.canReconnect,
    id: device.id,
    "bluetooth id": device.bluetoothId,
    mtu: device.mtu,
    battery: device.batteryLevel != undefined ? `${device.batteryLevel}%${device.isCharging ? " (charging)" : ""}` : undefined,
    "has Wi-Fi": device.isWifiAvailable,
    // the device's protocol version, against this SDK's: which one to update if they differ
    protocol:
      device.protocolVersion == undefined
        ? undefined
        : `${device.protocolVersion} (SDK ${BW.ProtocolVersion})` +
          (device.outdated ? `: update the ${device.outdated == "sdk" ? "SDK" : "firmware"}` : ""),
  };
  if (device.isWifiAvailable) {
    Object.assign(info, {
      "Wi-Fi SSID": device.wifiSSID,
      "Wi-Fi on": device.wifiConnectionEnabled,
      "Wi-Fi mode": device.wifiMode,
      "Wi-Fi status": device.wifiStatus,
      "IP address": device.ipAddress,
      "Wi-Fi hostname": device.wifiHostname,
    });
  }
  const dl = $("[data-info]");
  dl.replaceChildren(
    ...Object.entries(info).flatMap(([key, value]) => {
      const dt = document.createElement("dt");
      dt.textContent = key;
      const dd = document.createElement("dd");
      dd.textContent = formatValue(value);
      return [dt, dd];
    }),
  );

  const isConnected = device.isConnected;
  const isBusy = device.connectionStatus == "connecting" || device.connectionStatus == "disconnecting";
  const ipInput = $("[data-ip]");
  if (!ipInput.value && device.ipAddress && document.activeElement != ipInput) {
    ipInput.placeholder = device.ipAddress;
  }
  const hasIp = Boolean(ipInput.value.trim() || device.ipAddress);
  $("[data-connect-bluetooth]").disabled = isConnected || isBusy;
  $("[data-connect-wifi]").disabled = isConnected || isBusy || !hasIp;
  $("[data-reconnect]").disabled = isConnected || isBusy || !device.canReconnect;
  $("[data-disconnect]").disabled = device.connectionStatus == "notConnected";
  $("[data-switch-wifi]").disabled = isBusy || !hasIp || (isConnected && device.connectionType == "webSocket");
  $("[data-switch-bluetooth]").disabled = isBusy || (isConnected && device.connectionType == "bluetooth");

  const reconnectCheckbox = $("[data-reconnect-on-disconnection]");
  if (document.activeElement != reconnectCheckbox) reconnectCheckbox.checked = device.reconnectOnDisconnection;
  const timeoutInput = $("[data-timeout]");
  if (document.activeElement != timeoutInput && "connectionTimeout" in device) timeoutInput.value = device.connectionTimeout;

  for (const selector of ["[data-ssid]", "[data-password]", "[data-save-wifi]", "[data-wifi-enabled]"]) {
    $(selector).disabled = !isConnected || !device.isWifiAvailable;
  }
  const ssidInput = $("[data-ssid]");
  if (!ssidInput.value && document.activeElement != ssidInput) ssidInput.placeholder = device.wifiSSID || "SSID";
  if (document.activeElement != $("[data-wifi-enabled]")) $("[data-wifi-enabled]").checked = Boolean(device.wifiConnectionEnabled);

  renderStreamControls(device, card);
}
// STREAM TEST
// streams one sensor and measures what arrives: messages per second against the rate asked for, and the gaps.
// the camera is different: setting its rate only says how fast a picture's chunks are sent, so pictures are
// requested with takePicture() (autoPicture asks for the next one as soon as one arrives)

/**
 * @typedef {Object} Stream
 * @property {string} sensorType
 * @property {number} rate
 * @property {boolean} isCamera
 * @property {AbortController} abortController
 * @property {number[]} times arrival times (messages, or pictures for the camera), for the last 5 s
 * @property {number} count
 * @property {number} maxGap longest gap between messages (camera: between chunks of a picture)
 * @property {number} lateCount
 * @property {number} start
 * @property {number} [last]
 * @property {number} [lastChunk]
 * @property {number} bytes camera: total bytes of the pictures
 * @property {number} latencyTotal camera: summed time from takePicture to the finished picture
 * @property {number} incompleteCount camera: pictures that stopped arriving before they were complete
 * @property {string} [pictureUrl]
 */
/** @type {Map<BW.Device, Stream>} */
const streams = new Map();
function setupStreamTest(device, card) {
  const button = card.querySelector("[data-stream]");
  card.querySelector("[data-sensor]").addEventListener("input", () => render(device));
  button.addEventListener("click", async () => {
    if (streams.has(device)) {
      await stopStream(device, "stopped");
      return;
    }
    const sensorType = card.querySelector("[data-sensor]").value;
    const rate = Number(card.querySelector("[data-rate]").value);
    if (!sensorType) return;
    const isCamera = sensorType == "camera";
    if (!isCamera && !(rate > 0)) {
      log(`${deviceLabel(device)}: a rate of 0 turns ${sensorType} off: pick a rate above 0`, "warn");
      return;
    }
    const abortController = new AbortController();
    /** @type {Stream} */
    const stream = {
      sensorType,
      rate,
      isCamera,
      abortController,
      times: [],
      count: 0,
      maxGap: 0,
      lateCount: 0,
      start: performance.now(),
      bytes: 0,
      latencyTotal: 0,
      incompleteCount: 0,
    };
    streams.set(device, stream);
    const { signal } = abortController;

    if (isCamera) {
      // gaps between chunks of a picture (a long one means the link stalled)
      device.addEventListener(
        "cameraImageProgress",
        () => {
          const now = performance.now();
          if (stream.lastChunk != undefined) {
            const gap = now - stream.lastChunk;
            stream.maxGap = Math.max(stream.maxGap, gap);
            if (gap > 3 * Math.max(stream.rate, 20) + 50) stream.lateCount++;
          }
          stream.lastChunk = now;
        },
        { signal },
      );
      device.addEventListener(
        "cameraImage",
        (event) => {
          const { arrayBuffer, latency, url } = event.message;
          const now = performance.now();
          stream.last = now;
          stream.lastChunk = undefined; // (the time between pictures isn't a gap in the stream)
          stream.count++;
          stream.times.push(now);
          stream.bytes += arrayBuffer.byteLength;
          stream.latencyTotal += latency;
          stream.pictureUrl = url;
        },
        { signal },
      );
      device.addEventListener(
        "cameraImageIncomplete",
        (event) => {
          stream.incompleteCount++;
          stream.lastChunk = undefined;
          const { reason, imageProgress } = event.message;
          log(`${deviceLabel(device)}: picture incomplete (${reason}, ${Math.round(imageProgress * 100)}% of the image)`, "warn");
        },
        { signal },
      );
      try {
        if (device.cameraStatus == "asleep") {
          log(`${deviceLabel(device)}: waking the camera first`);
          await device.wakeCamera();
        }
        device.autoPicture = true;
        await device.takePicture(rate);
        log(
          `${deviceLabel(device)}: taking pictures one after another, ${rate == 0 ? "sent as a file transfer" : `a chunk every ${rate} ms`}, over ${device.connectionType}`,
        );
      } catch (error) {
        log(`${deviceLabel(device)}: couldn't take a picture: ${error.message}`, "error");
        stopStream(device);
      }
    } else {
      device.addEventListener(
        sensorType,
        () => {
          const now = performance.now();
          if (stream.last != undefined) {
            const gap = now - stream.last;
            stream.maxGap = Math.max(stream.maxGap, gap);
            if (gap > 3 * stream.rate + 50) stream.lateCount++;
          }
          stream.last = now;
          stream.count++;
          stream.times.push(now);
        },
        { signal },
      );
      try {
        await device.setSensorConfiguration({ [sensorType]: rate });
        log(`${deviceLabel(device)}: streaming ${sensorType} every ${rate} ms over ${device.connectionType}`);
      } catch (error) {
        log(`${deviceLabel(device)}: couldn't start ${sensorType}: ${error.message}`, "error");
        stopStream(device);
      }
    }
    render(device);
  });
}
async function stopStream(device, reason) {
  const stream = streams.get(device);
  if (!stream) return;
  streams.delete(device);
  stream.abortController.abort();
  const seconds = (performance.now() - stream.start) / 1000;
  if (reason) {
    if (stream.isCamera) {
      log(
        `${deviceLabel(device)}: picture stream ${reason}: ${stream.count} pictures in ${seconds.toFixed(1)} s (${(stream.count / seconds).toFixed(2)}/s, ${(stream.bytes / 1024 / seconds).toFixed(1)} KB/s)` +
          `, average ${stream.count ? Math.round(stream.latencyTotal / stream.count) : "–"} ms per picture, ${stream.count ? (stream.bytes / 1024 / stream.count).toFixed(1) : "–"} KB each` +
          `, ${stream.incompleteCount} incomplete, longest gap between chunks ${Math.round(stream.maxGap)} ms`,
      );
    } else {
      log(
        `${deviceLabel(device)}: ${stream.sensorType} stream ${reason}: ${stream.count} messages in ${seconds.toFixed(1)} s (${(stream.count / seconds).toFixed(1)}/s, expected ${(1000 / stream.rate).toFixed(1)}/s), longest gap ${Math.round(stream.maxGap)} ms, ${stream.lateCount} long gaps`,
      );
    }
  }
  if (stream.isCamera) {
    device.autoPicture = false;
    if (device.isConnected && device.cameraStatus == "takingPicture") {
      try {
        await device.stopCamera();
      } catch {}
    }
  } else if (device.isConnected) {
    try {
      await device.setSensorConfiguration({ [stream.sensorType]: 0 });
    } catch {}
  }
  render(device);
}
function renderStreamControls(device, card) {
  const select = card.querySelector("[data-sensor]");
  const sensorTypes = device.sensorTypes ?? [];
  if (select.dataset.types != sensorTypes.join()) {
    select.dataset.types = sensorTypes.join();
    const previous = select.value;
    select.replaceChildren(
      ...sensorTypes.map((sensorType) => {
        const option = document.createElement("option");
        option.value = option.textContent = sensorType;
        return option;
      }),
    );
    // a sensor that streams steadily, if there is one
    const preferred = ["acceleration", "orientation", "linearAcceleration", "gyroscope", "earthOrientation"].find((type) =>
      sensorTypes.includes(type),
    );
    select.value = sensorTypes.includes(previous) ? previous : (preferred ?? sensorTypes[0] ?? "");
  }
  const stream = streams.get(device);
  const button = card.querySelector("[data-stream]");
  button.textContent = stream ? "Stop" : "Start";
  button.disabled = !stream && (!device.isConnected || sensorTypes.length == 0);
  select.disabled = Boolean(stream);
  card.querySelector("[data-rate]").disabled = Boolean(stream);
  const isCamera = (stream?.sensorType ?? select.value) == "camera";
  card.querySelector("[data-camera-hint]").hidden = !isCamera;
  card.querySelector("[data-picture]").hidden = !isCamera || !card.querySelector("[data-picture]").src;
}
// stream stats, once a second: the last 5 s
setInterval(() => {
  for (const [device, stream] of streams) {
    const card = cards.get(device);
    if (!card) continue;
    const now = performance.now();
    stream.times = stream.times.filter((time) => now - time <= 5000);
    const windowSeconds = Math.min(5, (now - stream.start) / 1000);
    const perSecond = windowSeconds > 0 ? stream.times.length / windowSeconds : 0;
    const sinceLast = stream.last != undefined ? Math.round(now - stream.last) : undefined;
    const lastText = `last ${sinceLast == undefined ? "–" : `${sinceLast} ms ago`}`;
    if (stream.isCamera) {
      const seconds = (now - stream.start) / 1000;
      card.querySelector("[data-stats]").textContent =
        `camera: ${perSecond.toFixed(2)} pictures/s · ${stream.count} total · ${(stream.bytes / 1024 / seconds).toFixed(1)} KB/s · ` +
        `${stream.count ? Math.round(stream.latencyTotal / stream.count) : "–"} ms per picture · ` +
        `${stream.incompleteCount} incomplete · longest gap between chunks ${Math.round(stream.maxGap)} ms · ` +
        `camera ${device.cameraStatus} · ${lastText}`;
      const picture = card.querySelector("[data-picture]");
      if (stream.pictureUrl && picture.src != stream.pictureUrl) {
        const previousUrl = picture.src;
        picture.src = stream.pictureUrl;
        picture.hidden = false;
        if (previousUrl.startsWith("blob:")) URL.revokeObjectURL(previousUrl);
      }
    } else {
      card.querySelector("[data-stats]").textContent =
        `${stream.sensorType}: ${perSecond.toFixed(1)}/s (expected ${(1000 / stream.rate).toFixed(1)}/s) · ` +
        `${stream.count} total · longest gap ${Math.round(stream.maxGap)} ms · ${stream.lateCount} long gaps · ${lastText}`;
    }
  }
}, 1000);

// EVENTS

BW.DeviceManager.addEventListener("availableDevices", (event) => {
  log(`available devices: ${event.message.availableDevices.map(deviceLabel).join(", ") || "none"}`);
  renderDevices();
});
BW.DeviceManager.addEventListener("connectedDevices", (event) => {
  log(`connected devices: ${event.message.connectedDevices.map(deviceLabel).join(", ") || "none"}`);
});
BW.DeviceManager.addEventListener("deviceConnectionStatus", (event) => {
  const { device } = event.message;
  log(
    `${deviceLabel(device)}: ${device.connectionStatus} (${device.connectionType})`,
    device.connectionStatus == "notConnected" ? "warn" : "info",
  );
});
BW.DeviceManager.addEventListener("deviceIsConnected", (event) => {
  const { device } = event.message;
  if (device.isConnected) {
    const url = device.connectionType == "webSocket" ? ` to ${device.connectionManager?.url}` : "";
    log(`${deviceLabel(device)}: connected over ${device.connectionType}${url} (mtu ${device.mtu})`, "good");
  } else {
    // a drop (nothing asked for it) shows up here without a pending action
    if (!pendingActions.has(device)) log(`${deviceLabel(device)}: not connected`, "warn");
    if (streams.has(device)) stopStream(device, "ended by the disconnection");
  }
});
for (const type of ["deviceIpAddress", "deviceIsWifiConnected", "deviceWifiStatus", "deviceWifiConfiguration"]) {
  BW.DeviceManager.addEventListener(type, (event) => {
    const { device, ...message } = event.message;
    log(`${deviceLabel(device)}: ${type.replace(/^device/, "")} ${JSON.stringify(message)}`);
  });
}
// every device event (for the cards), and logged with "every event" on (except streaming data)
const quietEventTypes = new Set([
  "connectionMessage",
  "sensorData",
  "batteryLevel",
  "getCurrentTime",
  "setCurrentTime",
  "cameraData",
  "cameraImageProgress",
]);
const frames = new Map();
BW.DeviceManager.addEventListener("device*", (event) => {
  const { device, deviceEventType } = event.message;
  if (logVerboseCheckbox.checked && !quietEventTypes.has(deviceEventType) && !device.sensorTypes?.includes(deviceEventType)) {
    log(`${deviceLabel(device)}: event "${deviceEventType}"`);
  }
  if (!frames.has(device)) {
    frames.set(
      device,
      requestAnimationFrame(() => {
        frames.delete(device);
        if (!cards.has(device)) renderDevices();
        else render(device);
      }),
    );
  }
});

renderDevices();
log("ready");
