/**
 * The simplest server: Node connects to the devices, and pages, apps and other programs use them through it with the
 * SDK's own clients - BW.WebSocketClient on a WebSocket, or the SDK's UDP protocol - as if they were their own.
 *
 *   node server-examples/websocket/server.js [--name <text>] [--port 8080] [--udp-port 3000]
 *
 * Open http://localhost:8080 to scan, connect, and see the devices' sensor data. Any page of yours can do the same:
 *
 *   const client = new BW.WebSocketClient();
 *   client.connect("ws://localhost:8080");
 *   client.toggleScan(); // then client.connectToDevice(discoveredDevice.bluetoothId) for each "discoveredDevice" event
 *   BW.DeviceManager.addEventListener("deviceSensorData", (event) => console.log(event.message));
 */

import * as BW from "brilliantwear";
import dgram from "node:dgram";
import { parseArgs } from "node:util";
import { autoConnect } from "../shared/devices.js";
import { startHub } from "../shared/hub.js";

const { values: options } = parseArgs({
  options: {
    name: { type: "string" },
    port: { type: "string", default: "8080" },
    "udp-port": { type: "string", default: "3000" },
  },
});

// WEBSOCKET (and the page)
startHub({ publicFolder: new URL("./public/", import.meta.url), port: Number(options.port) });

// UDP
const udpSocket = dgram.createSocket("udp4");
const udpServer = new BW.UDPServer();
udpServer.socket = udpSocket;
udpSocket.bind(Number(options["udp-port"]), () => console.log(`UDP: port ${options["udp-port"]}`));

if (options.name != undefined) {
  autoConnect({ name: options.name });
}
