// The web side of the server examples: an HTTP server for an example's page, and two WebSocket endpoints on it:
//   "/"     the SDK's own (BW.WebSocketServer): the page's BW.WebSocketClient scans, connects and uses Node's devices
//           through it, as if they were its own
//   "/app"  the example's own messages, as JSON (eg its settings, or what it's sending)
// The page loads the SDK from "/brilliantwear/brilliantwear.js" (the installed package's browser build) and the shared
// page code from "/shared/".

import * as BW from "brilliantwear";
import http from "node:http";
import https from "node:https";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const sdkFolder = path.dirname(fileURLToPath(import.meta.resolve("brilliantwear/browser")));
const sharedFolder = fileURLToPath(new URL("./public/", import.meta.url));

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".map": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".wasm": "application/wasm",
};

/**
 * @param {object} options
 * @param {string | URL} options.publicFolder the example's page (index.html and its files)
 * @param {number} [options.port] (if it's taken: any free port, logged, and in `listening`)
 * @param {string} [options.host] the network address to listen on: leave out for every one (other devices on the network
 * can connect), or "127.0.0.1" for this computer only
 * @param {{ cert: Buffer, key: Buffer }} [options.https] serve the page over HTTPS, with this certificate (see https.js)
 * @param {boolean} [options.clearSensorsWithoutPages] turn devices' sensors off when no page is open (the SDK's default:
 * saves battery when nothing uses the data). false when Node uses the data itself (eg to send it over OSC)
 * @param {(send: (message: object) => void, request: http.IncomingMessage) => void} [options.onAppConnection] a page
 * connected: send it what it needs (request: where it's from, eg request.socket.remoteAddress)
 * @param {(message: any, send: (message: object) => void, request: http.IncomingMessage) => void} [options.onAppMessage] a
 * message from a page
 */
export function startHub({
  publicFolder,
  port = 8080,
  host,
  https: certificate,
  clearSensorsWithoutPages = true,
  onAppConnection,
  onAppMessage,
}) {
  publicFolder = path.resolve(publicFolder instanceof URL ? fileURLToPath(publicFolder) : publicFolder);
  // (url prefix -> folder)
  const folders = [
    ["/brilliantwear/", sdkFolder],
    ["/shared/", sharedFolder],
    ["/", publicFolder],
  ];

  const onRequest = async (request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    const [prefix, folder] = folders.find(([prefix]) => pathname.startsWith(prefix));
    let file = path.join(folder, decodeURIComponent(pathname.slice(prefix.length)));
    if (pathname.endsWith("/")) file = path.join(file, "index.html");
    if (!file.startsWith(folder)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(file);
      response.writeHead(200, {
        "Content-Type": contentTypes[path.extname(file)] ?? "application/octet-stream",
        "Cache-Control": "no-cache",
      });
      response.end(body);
    } catch {
      response.writeHead(404).end("not found");
    }
  };
  const httpServer = certificate ? https.createServer(certificate, onRequest) : http.createServer(onRequest);

  // the SDK's endpoint
  const deviceSockets = new WebSocketServer({ noServer: true });
  const webSocketServer = new BW.WebSocketServer();
  webSocketServer.server = deviceSockets;
  webSocketServer.clearSensorConfigurationsWhenNoClients = clearSensorsWithoutPages;

  // the example's endpoint
  const appSockets = new WebSocketServer({ noServer: true });
  appSockets.on("connection", (socket, request) => {
    const send = (message) => socket.send(JSON.stringify(message));
    onAppConnection?.(send, request);
    socket.on("message", (data) => {
      let message;
      try {
        message = JSON.parse(data.toString());
      } catch {
        return;
      }
      onAppMessage?.(message, send, request);
    });
  });

  httpServer.on("upgrade", (request, socket, head) => {
    const { pathname } = new URL(request.url, "http://localhost");
    const sockets = pathname == "/app" ? appSockets : deviceSockets;
    sockets.handleUpgrade(request, socket, head, (client) => sockets.emit("connection", client, request));
  });

  /** resolves with the port it's listening on */
  const listening = new Promise((resolve) => {
    httpServer.once("error", (error) => {
      if (error.code != "EADDRINUSE") throw error;
      console.log(`port ${port} is taken: using another`);
      httpServer.listen(0, host);
    });
    httpServer.on("listening", () => {
      const { port } = httpServer.address();
      console.log(`page: ${certificate ? "https" : "http"}://localhost:${port}`);
      resolve(port);
    });
  });
  httpServer.listen(port, host);

  return {
    httpServer,
    /** the SDK's WebSocket server (eg for its "clientConnected" and "clientNotConnected" events) */
    webSocketServer,
    listening,
    /**
     * Sends a message to every open page
     * @param {object} message
     */
    broadcast(message) {
      const data = JSON.stringify(message);
      appSockets.clients.forEach((client) => {
        if (client.readyState == client.OPEN) client.send(data);
      });
    },
  };
}
