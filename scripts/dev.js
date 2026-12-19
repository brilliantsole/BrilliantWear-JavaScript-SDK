// npm run dev: rebuilds the SDK when its source changes, and hosts this folder over HTTPS, so you can try the examples on
// this computer, on phones and other computers on the same network, or anywhere through a public link (--tunnel).
//
//   npm run dev                  https://localhost, and https://<this computer's address> for your network (with a QR code)
//   npm run dev -- --tunnel      also a public https://<random>.trycloudflare.com link, with a QR code
//                                (needs cloudflared - "brew install cloudflared" - but no Cloudflare account)
//   npm run dev -- --port 8443   another port (default 443, or 8443 if 443 is taken)
//   npm run dev -- --no-hub      without the device hub (see below)
//   npm run dev -- --no-reload   without reloading open pages on changes
// (the options also work without the "--": npm hands them over as its own settings, which are read too)
//
// What it does:
// - Rebuilds build/brilliantwear.module.js (what the examples load) and build/brilliantwear.node.module.js as
//   development builds (more logging) whenever src/ changes. The other build files are made by "npm run build" only.
// - Open pages reload themselves when the SDK is rebuilt, or when a file in examples/ changes.
// - The device hub: the WebSocket server that BW.WebSocketClient (in the 3d, iframe, locomotion and display-canvas
//   examples) connects to, on the same address as the page, plus UDP port 3000 for Wi-Fi devices. It loads the SDK
//   once, when npm run dev starts: restart npm run dev to use your SDK changes in the hub.
// - HTTPS: browsers only allow Bluetooth and the camera/microphone on https:// pages (or localhost). The certificate is
//   made for this computer's names and addresses, in sec/dev-cert.pem (and sec/dev-key.pem). Browsers warn about it
//   once ("not private"), since no authority vouches for it. To avoid that, install mkcert ("brew install mkcert",
//   then "mkcert -install"): npm run dev then makes a certificate this computer trusts. (For phones, the public link of
//   --tunnel has a real certificate.)
// - Private files are never served: config.env, sec/, .git and other dot files, and _to_delete/.
//
// VS Code's "Ports" panel can forward the port too (set its protocol to HTTPS), instead of --tunnel.

import { spawn, execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import * as dgram from "node:dgram";
import fs from "node:fs";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import express from "express";
import { WebSocketServer } from "ws";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const buildFolder = path.join(root, "build");
const browserModulePath = path.join(buildFolder, "brilliantwear.module.js");
const nodeModulePath = path.join(buildFolder, "brilliantwear.node.module.js");

const { values: options, positionals } = parseArgs({
  options: {
    port: { type: "string" },
    tunnel: { type: "boolean", default: false },
    "no-hub": { type: "boolean", default: false },
    "no-reload": { type: "boolean", default: false },
  },
  allowPositionals: true,
});
// "npm run dev --tunnel" (without "--") gives the options to npm, which passes them on as npm_config_* variables:
// --tunnel is "true", --no-hub and --no-reload are "", and "--port 8443" is "true" with 8443 left as an argument
const npmOption = (name) => process.env[`npm_config_${name}`];
const isOff = (value) => value === "" || value === "false";
const isNumber = (value) => /^\d+$/.test(value ?? "");
options.tunnel ||= npmOption("tunnel") == "true";
if (!options.port) {
  if (isNumber(npmOption("port"))) options.port = npmOption("port");
  else if (npmOption("port") == "true" && isNumber(positionals[0])) options.port = positionals[0];
}
const useHub = !options["no-hub"] && !isOff(npmOption("hub"));
/** the device hub's servers, once it's started */
let hub;
const useReload = !options["no-reload"] && !isOff(npmOption("reload"));

const log = (...args) => console.log("[dev]", ...args);
const children = [];
const exit = (code = 0) => {
  children.forEach((child) => child.kill());
  process.exit(code);
};
process.on("SIGINT", () => exit());
process.on("SIGTERM", () => exit());

// ADDRESSES
/** this computer's addresses on its networks (IPv4), e.g. ["192.168.1.20"] */
const networkAddresses = Object.values(os.networkInterfaces())
  .flat()
  .filter((info) => info && info.family == "IPv4" && !info.internal && !info.address.startsWith("169.254."))
  .map((info) => info.address);
const localHostname = `${os.hostname().replace(/\.local$/, "")}.local`;

// CERTIFICATE
const certPath = path.join(root, "sec", "dev-cert.pem");
const keyPath = path.join(root, "sec", "dev-key.pem");
const certificateNames = ["localhost", localHostname];
const certificateAddresses = ["127.0.0.1", "::1", ...networkAddresses];

const hasCommand = (command) => {
  try {
    execFileSync(process.platform == "win32" ? "where" : "which", [command], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};

/** why the certificate in sec/ needs to be made again, if it does */
function certificateProblem() {
  if (!fs.existsSync(certPath) || !fs.existsSync(keyPath)) return "none yet";
  const certificate = new X509Certificate(fs.readFileSync(certPath));
  if (new Date(certificate.validTo).getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000) return "expiring";
  const subjectAltName = certificate.subjectAltName ?? "";
  const missing = [
    ...certificateNames.filter((name) => !subjectAltName.includes(`DNS:${name}`)),
    ...certificateAddresses.filter(
      (address) => !subjectAltName.includes(`IP Address:${address}`) && !(address == "::1" && /IP Address:0:0:0:0:0:0:0:1\b/.test(subjectAltName)),
    ),
  ];
  return missing.length > 0 ? `new address (${missing.join(", ")})` : undefined;
}

function makeCertificate() {
  fs.mkdirSync(path.dirname(certPath), { recursive: true });
  if (hasCommand("mkcert")) {
    execFileSync("mkcert", ["-cert-file", certPath, "-key-file", keyPath, ...certificateNames, ...certificateAddresses], {
      stdio: "ignore",
    });
    return "trusted by this computer (mkcert)";
  }
  // (a config file, not -addext, which older OpenSSL/LibreSSL versions don't have)
  const configPath = path.join(os.tmpdir(), `brilliantwear-dev-cert-${process.pid}.cnf`);
  const subjectAltName = [...certificateNames.map((name) => `DNS:${name}`), ...certificateAddresses.map((address) => `IP:${address}`)];
  fs.writeFileSync(
    configPath,
    [
      "[req]",
      "distinguished_name = dn",
      "x509_extensions = ext",
      "prompt = no",
      "[dn]",
      "CN = Brilliant Wear dev server",
      "[ext]",
      `subjectAltName = ${subjectAltName.join(",")}`,
      "basicConstraints = critical,CA:FALSE",
      "keyUsage = critical,digitalSignature,keyEncipherment",
      "extendedKeyUsage = serverAuth",
    ].join("\n"),
  );
  try {
    // (825 days: the longest Apple's devices accept)
    execFileSync(
      "openssl",
      ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256", "-days", "825", "-keyout", keyPath, "-out", certPath, "-config", configPath],
      { stdio: "ignore" },
    );
  } finally {
    fs.rmSync(configPath, { force: true });
  }
  return "self-signed: browsers warn once";
}

const problem = certificateProblem();
if (problem) {
  log(`making an HTTPS certificate (${problem}): ${makeCertificate()}`);
}

// BUILD
/** the time npm run dev started: build files older than this are from before */
const startTime = Date.now();
const binFolder = path.join(root, "node_modules", ".bin");
const tsdown = spawn("tsdown", ["--watch"], {
  cwd: root,
  env: { ...process.env, PATH: `${binFolder}${path.delimiter}${process.env.PATH}` },
  stdio: ["ignore", "pipe", "pipe"],
  shell: process.platform == "win32",
});
children.push(tsdown);
tsdown.on("error", (error) => {
  log(`couldn't run tsdown (${error.message}): run "npm install" first`);
  exit(1);
});
tsdown.on("exit", (code) => {
  if (code) {
    log(`tsdown stopped (${code})`);
    exit(code);
  }
});
const stripColors = (text) => text.replace(/\x1b\[[0-9;]*m/g, "");
for (const stream of [tsdown.stdout, tsdown.stderr]) {
  let rest = "";
  stream.on("data", (data) => {
    const lines = (rest + data).split("\n");
    rest = lines.pop();
    for (const line of lines) {
      const text = stripColors(line).trim();
      // (not the file list or the "Rebuilt in" lines: "SDK rebuilt" is logged once both files are written)
      if (!text || text.startsWith("ℹ") || text.startsWith("✔")) continue;
      console.log("[build]", line);
    }
  });
}

const isNewerThanStart = (filePath) => fs.existsSync(filePath) && fs.statSync(filePath).mtimeMs >= startTime;
log("building the SDK...");
await new Promise((resolve) => {
  const interval = setInterval(() => {
    if (isNewerThanStart(browserModulePath) && isNewerThanStart(nodeModulePath)) {
      clearInterval(interval);
      // (giving the source maps and chunks a moment to be written too)
      setTimeout(resolve, 500);
    }
  }, 250);
});

// RELOADING
/** the open pages' event streams (/__dev/events) */
const reloadClients = new Set();
let reloadTimeout;
/** reloads the open pages (once, for a burst of changes) */
function reloadPages(reason) {
  clearTimeout(reloadTimeout);
  reloadTimeout = setTimeout(() => {
    log(reason + (useReload && reloadClients.size > 0 ? `: reloading ${reloadClients.size} page(s)` : ""));
    if (!useReload) return;
    reloadClients.forEach((response) => response.write("event: reload\ndata: \n\n"));
  }, 300);
}

let warnedHubIsStale = false;
fs.watch(buildFolder, (_, fileName) => {
  // (the browser's files: brilliantwear.module.js and its chunks, not the Node files or source maps)
  if (!fileName || !/^brilliantwear[\w.-]*\.js$/.test(fileName) || fileName.includes(".node.")) return;
  reloadPages("SDK rebuilt");
  if (useHub && hub && !warnedHubIsStale) {
    warnedHubIsStale = true;
    log("(the device hub still runs the SDK from when npm run dev started: restart npm run dev to use your changes there)");
  }
});
const examplesFolder = path.join(root, "examples");
fs.watch(examplesFolder, { recursive: true }, (_, fileName) => {
  if (!fileName || /(^|[\\/])\.|~$/.test(fileName)) return;
  reloadPages(`changed examples/${fileName.replaceAll("\\", "/")}`);
});

const reloadScript = `<script type="module">
  // (added by npm run dev: reloads this page when the SDK is rebuilt or an example changes)
  new EventSource("/__dev/events").addEventListener("reload", () => location.reload());
</script>`;

// SERVER
const app = express();

const privatePaths = [/^\/config\.env$/i, /^\/sec(\/|$)/i, /^\/_to_delete(\/|$)/i, /(^|\/)\./, /\.pem$/i];
app.use((request, response, next) => {
  let pathname;
  try {
    pathname = decodeURIComponent(request.path);
  } catch {
    return response.sendStatus(400);
  }
  if (privatePaths.some((privatePath) => privatePath.test(pathname))) {
    return response.sendStatus(404);
  }

  // (always the latest files, on every device)
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  // Moonshine's threaded WASM (examples/ring-prompt) needs a cross-origin isolated page
  if (pathname.startsWith("/examples/ring-prompt")) {
    response.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    response.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
  }
  next();
});

app.get("/__dev/events", (request, response) => {
  response.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store",
    Connection: "keep-alive",
  });
  response.write(": connected\n\n");
  reloadClients.add(response);
  // (a comment now and then, so proxies and tunnels keep the stream open)
  const keepAlive = setInterval(() => response.write(": \n\n"), 20000);
  request.on("close", () => {
    clearInterval(keepAlive);
    reloadClients.delete(response);
  });
});

// pages get the reload script
app.use((request, response, next) => {
  if (!useReload || (request.method != "GET" && request.method != "HEAD")) return next();
  const pathname = decodeURIComponent(request.path);
  let filePath = path.resolve(root, "." + pathname);
  if (filePath != root && !filePath.startsWith(root + path.sep)) return next();
  if (pathname.endsWith("/")) filePath = path.join(filePath, "index.html");
  if (!filePath.endsWith(".html") || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return next();
  const html = fs.readFileSync(filePath, "utf8");
  const index = html.lastIndexOf("</body>");
  response.type("html").send(index == -1 ? html + reloadScript : html.slice(0, index) + reloadScript + html.slice(index));
});

app.use(express.static(root, { dotfiles: "ignore" }));

const server = https.createServer({ key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) }, app);
const requestedPort = options.port ? Number(options.port) : undefined;
/** listens on the port, or (without --port) 443, then 8443 and up */
async function listen() {
  const ports = requestedPort ? [requestedPort] : [443, ...Array.from({ length: 20 }, (_, index) => 8443 + index)];
  for (const port of ports) {
    const error = await new Promise((resolve) => {
      server.once("error", resolve);
      server.listen(port, () => {
        server.off("error", resolve);
        resolve(undefined);
      });
    });
    if (!error) return port;
    if (requestedPort || (error.code != "EADDRINUSE" && error.code != "EACCES")) {
      log(`couldn't use port ${port}: ${error.message}`);
      exit(1);
    }
  }
  log("couldn't find a free port: try --port <number>");
  exit(1);
}
const port = await listen();
const toUrl = (host) => `https://${host.includes(":") ? `[${host}]` : host}${port == 443 ? "" : `:${port}`}/`;

// DEVICE HUB
if (useHub) {
  try {
    const BW = await import(pathToFileURL(nodeModulePath).href);
    const webSocketServer = new BW.WebSocketServer();
    webSocketServer.server = new WebSocketServer({ server });
    const udpServer = new BW.UDPServer();
    const udpSocket = dgram.createSocket("udp4");
    udpSocket.on("error", (error) => log(`device hub: no UDP (${error.message}): Wi-Fi devices can't connect through it`));
    udpServer.socket = udpSocket;
    udpSocket.bind(3000);
    hub = { webSocketServer, udpServer };
  } catch (error) {
    log(`device hub: couldn't start (${error.message})`);
  }
}

// ADDRESSES AND QR CODES
let QRCode;
try {
  QRCode = (await import("qrcode")).default;
} catch {}
async function printQrCode(url) {
  if (!QRCode) return console.log('  (run "npm install" for a QR code)');
  console.log(await QRCode.toString(url, { type: "terminal", small: true }));
}

console.log();
log("Brilliant Wear dev server");
console.log(`  this computer:  ${toUrl("localhost")}`);
for (const address of networkAddresses) {
  console.log(`  your network:   ${toUrl(address)}`);
}
console.log(`                  ${toUrl(localHostname)}`);
if (hub) console.log(`  device hub:     wss://<the page's address> and UDP port 3000`);
if (networkAddresses.length > 0) {
  console.log(`\n  Scan to open ${toUrl(networkAddresses[0])} on a phone on this network:`);
  await printQrCode(toUrl(networkAddresses[0]));
}

// TUNNEL
if (options.tunnel) {
  const cloudflared = spawn("cloudflared", ["tunnel", "--url", `https://localhost:${port}`, "--no-tls-verify"], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(cloudflared);
  cloudflared.on("error", () =>
    log('--tunnel needs cloudflared: install it ("brew install cloudflared", or see developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads), then run npm run dev --tunnel again'),
  );
  let tunnelUrl;
  const onOutput = async (data) => {
    const url = String(data).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
    if (!url || tunnelUrl) return;
    tunnelUrl = url + "/";
    console.log(`\n  public link:    ${tunnelUrl}  (anyone with it can open this folder's pages, until npm run dev stops)`);
    console.log("  Scan to open it on any phone:");
    await printQrCode(tunnelUrl);
  };
  cloudflared.stdout.on("data", onOutput);
  cloudflared.stderr.on("data", onOutput);
  cloudflared.on("exit", (code) => {
    if (code) log(`the tunnel stopped (${code})`);
  });
  log("opening a public link (cloudflared)...");
}

log(`watching src/ and examples/${useReload ? ": pages reload on changes" : ""}. Ctrl+C to stop`);
