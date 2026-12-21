// The page side of the server examples: Node's devices through the server, and a small panel to scan, connect, and
// set each device's sensors. Node keeps the devices connected when the page is closed.

import * as BW from "/brilliantwear/brilliantwear.js";
export { BW };

/** the SDK's WebSocket client: scans, connects and uses Node's devices through the server (as if they were the page's) */
export const client = new BW.WebSocketClient();
client.connect(); // (to this page's server)

/**
 * The example's own messages with the server, as JSON (reconnects if the server restarts)
 * @param {(message: any) => void} onMessage
 */
export function connectToApp(onMessage) {
  let socket;
  const open = () => {
    socket = new WebSocket(`${location.protocol == "https:" ? "wss" : "ws"}://${location.host}/app`);
    socket.addEventListener("message", (event) => onMessage(JSON.parse(event.data)));
    socket.addEventListener("close", () => setTimeout(open, 1000));
  };
  open();
  return {
    /** @param {object} message */
    send(message) {
      if (socket.readyState == WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
  };
}

/** sensor rates to pick from (ms between samples; 0: off) */
const sensorRates = [0, 10, 20, 40, 100];

/**
 * Shows the scan button, the devices found, and the connected devices (with their sensors) in `element`.
 * @param {HTMLElement} element
 * @param {object} [options]
 * @param {(device: BW.Device, element: HTMLElement) => void} [options.onDevice] adds an example's own controls for a
 * connected device to its element
 * @param {boolean} [options.scan] false: no scan button (a server that doesn't use Bluetooth)
 */
export function showDevices(element, { onDevice, scan = true } = {}) {
  element.innerHTML = `
    <h2>Devices</h2>
    <p><button class="scan" disabled>scan</button> <span class="status">connecting to the server...</span></p>
    <ul class="discovered"></ul>
    <div class="connected"></div>`;
  const scanButton = element.querySelector(".scan");
  const status = element.querySelector(".status");
  const discoveredList = element.querySelector(".discovered");
  const connectedElement = element.querySelector(".connected");
  scanButton.hidden = !scan;

  // SCANNING
  const updateStatus = () => {
    scanButton.disabled = !client.isConnected || !client.isScanningAvailable;
    scanButton.innerText = client.isScanning ? "stop scanning" : "scan";
    if (!client.isConnected) {
      status.innerText = "connecting to the server...";
    } else if (!scan) {
      status.innerText = "";
    } else if (!client.isScanningAvailable) {
      status.innerText = "Node can't scan: is Bluetooth on, and is @stoprocent/noble installed?";
    } else {
      status.innerText = client.isScanning ? "scanning..." : "";
    }
  };
  ["isConnected", "isScanningAvailable", "isScanning"].forEach((type) => client.addEventListener(type, updateStatus));
  updateStatus();
  scanButton.addEventListener("click", () => client.toggleScan());

  // DISCOVERED DEVICES
  /** @type {Map<string, HTMLElement>} (by Bluetooth id) */
  const discoveredItems = new Map();
  client.addEventListener("discoveredDevice", (event) => {
    const { discoveredDevice } = event.message;
    if (discoveredItems.has(discoveredDevice.bluetoothId)) return;
    if (BW.DeviceManager.connectedDevices.some((device) => device.bluetoothId == discoveredDevice.bluetoothId)) return;
    const item = document.createElement("li");
    item.innerHTML = `<b></b> <span></span> <button>connect</button>`;
    item.querySelector("b").innerText = discoveredDevice.name;
    item.querySelector("span").innerText = discoveredDevice.type ?? "";
    // (it stays in the list while connecting, then moves to the connected devices - or shows "connect" again if it fails)
    const button = item.querySelector("button");
    button.addEventListener("click", () => {
      const device = client.connectToDevice(discoveredDevice.bluetoothId);
      const update = () => {
        const isConnecting = device.connectionStatus != "notConnected";
        button.disabled = isConnecting;
        button.innerText = isConnecting ? "connecting..." : "connect";
      };
      button.disabled = true;
      button.innerText = "connecting...";
      device.addEventListener("connectionStatus", update);
    });
    discoveredList.append(item);
    discoveredItems.set(discoveredDevice.bluetoothId, item);
  });
  client.addEventListener("expiredDiscoveredDevice", (event) => {
    const { bluetoothId } = event.message.discoveredDevice;
    discoveredItems.get(bluetoothId)?.remove();
    discoveredItems.delete(bluetoothId);
  });

  // CONNECTED DEVICES
  BW.DeviceManager.addEventListener("connectedDevices", (event) => {
    connectedElement.innerHTML = "";
    event.message.connectedDevices.forEach((device) => {
      discoveredItems.get(device.bluetoothId)?.remove();
      discoveredItems.delete(device.bluetoothId);

      const deviceElement = document.createElement("div");
      deviceElement.className = "device";
      deviceElement.innerHTML = `
        <h3><span class="name"></span> <small class="type"></small> <button class="disconnect">disconnect</button></h3>
        <details><summary>sensors</summary><div class="sensors"></div></details>`;
      deviceElement.querySelector(".name").innerText = device.name;
      deviceElement.querySelector(".type").innerText = device.type;
      deviceElement.querySelector(".disconnect").addEventListener("click", () => device.disconnect());

      // (one rate for each sensor it streams)
      const sensorsElement = deviceElement.querySelector(".sensors");
      const showSensors = () => {
        sensorsElement.innerHTML = "";
        device.continuousSensorTypes.forEach((sensorType) => {
          const label = document.createElement("label");
          label.innerHTML = `<span></span> <select>${sensorRates
            .map((rate) => `<option value="${rate}">${rate ? `${rate} ms` : "off"}</option>`)
            .join("")}</select>`;
          label.querySelector("span").innerText = sensorType;
          const select = label.querySelector("select");
          const update = () => (select.value = String(device.sensorConfiguration[sensorType] ?? 0));
          update();
          device.addEventListener("sensorConfiguration", update);
          select.addEventListener("input", () => {
            device.setSensorConfiguration({ [sensorType]: Number(select.value) });
          });
          sensorsElement.append(label);
        });
      };
      showSensors();
      // (a device can change its sensors while it's connected, eg a virtual one)
      device.addEventListener("availableSensorTypes", () => sensorsElement.isConnected && showSensors());

      onDevice?.(device, deviceElement);
      connectedElement.append(deviceElement);
    });
  });
}
