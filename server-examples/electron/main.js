/**
 * A desktop app for Brilliant Wear devices, made with Electron. Its main process (this file) is Node: it connects to the
 * devices over Bluetooth and runs servers that pages and apps can use them through:
 *   - WebSocket: web pages, with BW.WebSocketClient (on this computer, or others on the network)
 *   - UDP: apps with the SDK's UDP protocol (eg game engines)
 *   - OSC: Max, Pure Data, TouchDesigner... (the addresses are in ../shared/oscBridge.js)
 * Its window is a web page (public/) served by the WebSocket server, that uses the devices with BW.WebSocketClient - so it
 * works the same in any browser. Replace it with your own page to make your own app (see README.md).
 *
 *   cd server-examples/electron && npm install && npm start
 */

import { app, BrowserWindow, shell } from "electron";
import * as BW from "brilliantwear";
import dgram from "node:dgram";
import os from "node:os";
import path from "node:path";
import QRCode from "qrcode";
import { startHub } from "../shared/hub.js";
import { createOscBridge } from "../shared/oscBridge.js";
import { loadSettings, saveSettings } from "../shared/settings.js";

// SETTINGS (in the app's data folder: the page's "show the settings file" button opens it)
const settingsFile = path.join(app.getPath("userData"), "settings.json");
const defaultSettings = {
  /** the WebSocket server (and the window's page): its port, and whether other devices on the network can connect */
  webSocket: { port: 8080, network: true },
  udp: { enabled: true, port: 3000 },
  osc: { enabled: false, sendHost: "127.0.0.1", sendPort: 5000, receivePort: 5001 },
};
const settings = loadSettings(settingsFile, defaultSettings);
/** each server's state, shown on the page: eg "listening on port 3000", or an error */
const status = { webSocket: "", udp: "", osc: "" };

// WEBSOCKET (and the window's page). Its port and network setting take effect when the app restarts
const hub = startHub({
  publicFolder: new URL("./public/", import.meta.url),
  port: settings.webSocket.port,
  host: settings.webSocket.network ? undefined : "127.0.0.1",
  // (OSC and UDP apps use the sensor data too, so it keeps coming without pages)
  clearSensorsWithoutPages: false,
  onAppConnection(send, request) {
    send(getState(request));
  },
  onAppMessage(message, send, request) {
    // (settings only from this computer: other devices on the network can watch, but not change them)
    if (!isLocal(request)) return;
    switch (message.type) {
      case "settings":
        Object.assign(settings, message.settings);
        saveSettings(settingsFile, settings);
        startUdp();
        startOsc();
        broadcastState();
        break;
      case "restart":
        app.relaunch();
        app.exit();
        break;
      case "showSettingsFile":
        // (an example of the page asking Node for something a page can't do)
        saveSettings(settingsFile, settings);
        shell.showItemInFolder(settingsFile);
        break;
    }
  },
});
/** the port the WebSocket server got (another one if the one in the settings was taken) */
let port = settings.webSocket.port;
/** what the WebSocket server started with (changes take effect when the app restarts) */
const startedWith = { ...settings.webSocket };
/** a QR code (SVG) for each network address, for phones */
const qrCodes = {};
hub.listening.then(async (listeningPort) => {
  port = listeningPort;
  for (const address of getNetworkAddresses()) {
    const url = `http://${address}:${port}`;
    qrCodes[url] = await QRCode.toString(url, { type: "svg", margin: 1 });
  }
  status.webSocket = `listening on port ${port}${port != settings.webSocket.port ? ` (${settings.webSocket.port} was taken)` : ""}`;
  broadcastState();
});
/**
 * From this computer? (Not through a tunnel or proxy, which is on this computer but passes on others' requests)
 * @param {import("node:http").IncomingMessage} request
 */
const isLocal = (request) =>
  ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(request.socket.remoteAddress) &&
  !request.headers["x-forwarded-for"] &&
  !request.headers["cf-connecting-ip"];

// UDP (restarted when its settings change)
const udpServer = new BW.UDPServer();
/** @type {dgram.Socket | undefined} */
let udpSocket;
function startUdp() {
  udpSocket?.close();
  udpSocket = undefined;
  status.udp = "off";
  if (!settings.udp.enabled) return;
  const socket = dgram.createSocket("udp4");
  socket.on("error", (error) => {
    status.udp = error.message;
    broadcastState();
  });
  socket.bind(settings.udp.port, () => {
    status.udp = `listening on port ${settings.udp.port}`;
    broadcastState();
  });
  udpServer.socket = socket;
  udpSocket = socket;
}
startUdp();

// OSC (restarted when its settings change)
/** @type {ReturnType<typeof createOscBridge> | undefined} */
let oscBridge;
function startOsc() {
  oscBridge?.close();
  oscBridge = undefined;
  status.osc = "off";
  if (!settings.osc.enabled) return;
  const { sendHost, sendPort, receivePort } = settings.osc;
  status.osc = `sending to ${sendHost}:${sendPort}, receiving on port ${receivePort}`;
  oscBridge = createOscBridge({
    sendHost,
    sendPort: Number(sendPort),
    receivePort: Number(receivePort),
    onError(error) {
      status.osc = error.message;
      broadcastState();
    },
  });
}
startOsc();

// CLIENTS: the pages and apps using the servers
/** @type {Map<object, { type: string, address: string }>} */
const clients = new Map();
for (const server of [hub.webSocketServer, udpServer]) {
  server.addEventListener("clientConnected", (event) => {
    const { client } = event.message;
    // (a WebSocket's address is its socket's; a UDP client's is its own)
    const address = client._socket?.remoteAddress ?? client.address ?? "";
    clients.set(client, { type: server.type, address: address.replace("::ffff:", "") });
    broadcastState();
  });
  server.addEventListener("clientNotConnected", (event) => {
    clients.delete(event.message.client);
    broadcastState();
  });
}

// THE PAGE'S VIEW OF ALL THIS
/** this computer's addresses on its networks, for other devices */
function getNetworkAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((networkInterface) => networkInterface.family == "IPv4" && !networkInterface.internal)
    .map((networkInterface) => networkInterface.address);
}
/** @param {import("node:http").IncomingMessage} [request] */
function getState(request) {
  return {
    type: "state",
    settings,
    status,
    port,
    startedWith,
    // (where other devices open the page, with QR codes)
    addresses: startedWith.network ? Object.entries(qrCodes).map(([url, qrCode]) => ({ url, qrCode })) : [],
    clients: [...clients.values()],
    ...(request && { isLocal: isLocal(request) }),
  };
}
function broadcastState() {
  hub.broadcast(getState());
}
// THE WINDOW
app.whenReady().then(async () => {
  await hub.listening;
  const window = new BrowserWindow({ width: 1100, height: 850, title: "Brilliant Wear" });
  // (links to other sites open in the browser)
  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
  window.loadURL(`http://localhost:${port}/`);
});
// (closing the window quits the app, and the servers with it)
app.on("window-all-closed", () => app.quit());

console.log(`settings: ${settingsFile}`);
