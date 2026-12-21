/**
 * A phone as a device: the phone's page makes a virtual device from the phone's sensors (motion, orientation, touches
 * as a pressure pad, buttons) and shares it with this server, which passes it on to every other page - eg the page you're
 * working on, on your computer, while you hold the phone.
 *
 *   node server-examples/phone/server.js [--port 8080] [--http] [--cert <file> --key <file>]
 *
 * Open the "phone" address it prints on the phone (on the same network), and http(s)://localhost:8080 on the computer.
 * Any page of yours gets the phone the same way as any of the server's devices:
 *
 *   const client = new BW.WebSocketClient();
 *   client.connect("wss://localhost:8080");
 *   BW.DeviceManager.addEventListener("deviceConnected", (event) => console.log(event.message.device.name));
 *
 * Phone browsers only give a page the phone's motion sensors over HTTPS, so the page is served over HTTPS, with a
 * self-signed certificate made the first time: the browser warns about it once on each device ("not private" / "not
 * secure": continue anyway). Pass your own certificate with --cert and --key (eg from mkcert, which the phone can
 * trust), or --http for plain HTTP (the phone then has no motion sensors: touches and buttons still work).
 */

import { parseArgs } from "node:util";
import { startHub } from "../shared/hub.js";
import { getCertificate, getNetworkAddresses } from "../shared/https.js";

const { values: options } = parseArgs({
  options: {
    port: { type: "string", default: "8080" },
    http: { type: "boolean", default: false },
    cert: { type: "string" },
    key: { type: "string" },
  },
});

const certificate = options.http
  ? undefined
  : getCertificate({
      folder: new URL("./.certificate/", import.meta.url).pathname,
      certFile: options.cert,
      keyFile: options.key,
    });

const { webSocketServer, listening } = startHub({
  publicFolder: new URL("./public/", import.meta.url),
  port: Number(options.port),
  https: certificate,
});
// (the phone's page shares its device with the server: see client.shareDevices on the page)
webSocketServer.acceptsSharedDevices = true;

const port = await listening;
const protocol = certificate ? "https" : "http";
getNetworkAddresses().forEach((address) => console.log(`phone: ${protocol}://${address}:${port}/phone/`));
