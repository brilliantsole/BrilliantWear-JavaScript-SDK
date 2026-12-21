---
title: Getting Started
---

# Getting Started

Pick how you'll use the SDK. Each way below is complete on its own.

| You have                          | Use                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------- |
| a web page, no build tools        | [an import map](#in-a-web-page) (or [one script tag](#with-one-script-tag))            |
| a project with npm (Vite, TS...)  | [`npm install brilliantwear`](#with-npm)                                               |
| Node.js (a script, a server)      | [`npm install brilliantwear`](#in-nodejs): the same name picks the Node build          |
| no internet, or your own hosting  | [copy the files](#copying-the-files)                                                   |
| any web page you're looking at    | [a bookmarklet](#as-a-bookmarklet)                                                     |

## In a web page

No build tools needed: an [import map](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/script/type/importmap)
gives the SDK its name, `brilliantwear`, and your script imports it by that name. This is how every
[example](bwapi:examples) is written, so you can copy one and change only the import map's address.

```html
<!doctype html>
<html>
  <head>
    <script type="importmap">
      {
        "imports": {
          "brilliantwear": "https://cdn.jsdelivr.net/npm/brilliantwear/build/browser/brilliantwear.js"
        }
      }
    </script>
    <script type="module" src="./script.js"></script>
  </head>
  <body>
    <button id="toggleConnection">connect</button>
  </body>
</html>
```

```js
// script.js
import * as BW from "brilliantwear";

const device = new BW.Device();

// (browsers only open the Bluetooth device picker from a click or tap)
document.getElementById("toggleConnection").addEventListener("click", () => {
  device.toggleConnection();
});

device.addEventListener("connected", () => {
  device.setSensorConfiguration({ orientation: 20 });
});
device.addEventListener("orientation", (event) => {
  // the quaternion, and the same as Euler angles: { heading, pitch, roll } in degrees
  const { quaternion, euler } = event.message.orientation;
  console.log(euler);
});
```

- The page needs to be served over `https://` (or from `localhost`), in a browser with Web Bluetooth (Chrome, Edge,
  Opera, Samsung Internet; not Safari or Firefox).
- To connect again later without the picker, scan for the devices the browser remembers with
  `BW.WebBluetoothScanner` (each one in range is a discovered device: `discoveredDevice.connect()`). Chrome has this
  behind two flags: `chrome://flags/#enable-experimental-web-platform-features` and
  `chrome://flags/#enable-web-bluetooth-new-permissions-backend`.
- To keep a version, put it in the address: `https://cdn.jsdelivr.net/npm/brilliantwear@0.0.11/build/browser/brilliantwear.js`.
- `brilliantwear.min.js` next to it is the same, minified.
- A few libraries load only when they're needed (fonts, SVG, outlines): they're files next to `brilliantwear.js`
  (`brilliantwear-opentype.js`...), found automatically.

## With one script tag

The quickest way to try it: one file that sets a global `BW`, with everything inside (so it's bigger: about 1.3 MB,
against 0.7 MB for the import map's, whose extras load only when used).

```html
<script src="https://cdn.jsdelivr.net/npm/brilliantwear"></script>
<script>
  const device = new BW.Device();
</script>
```

(`https://cdn.jsdelivr.net/npm/brilliantwear` is `build/umd/brilliantwear.min.js`; put a version after the name to
keep one: `brilliantwear@0.0.11`.)

For editor types with a script tag, `npm install brilliantwear` (only for its types) and start your script with
`/// <reference types="brilliantwear/umd" />`: the global `BW` then has every type.

## With npm

```sh
npm install brilliantwear
```

```js
import * as BW from "brilliantwear";
```

Bundlers (Vite, webpack, esbuild, Rollup...) pick the browser build, and server-side code (eg Next.js, SvelteKit or
Vite's SSR) the Node build. The package has its type declarations, so editors know every type, also in plain
JavaScript.

The SDK is about 640 kB minified (180 kB compressed), so Vite warns that your bundle has a chunk over 500 kB: that's
expected (its font and SVG libraries are separate chunks, loaded only when used). To quiet it, raise
`build.chunkSizeWarningLimit` in `vite.config.js`.

## In Node.js

```sh
npm install brilliantwear
```

```js
import * as BW from "brilliantwear";
// or: const BW = require("brilliantwear");
```

In Node 20 or newer (and Bun, Deno) `"brilliantwear"` is the Node build. (`"brilliantwear/node"` and `"brilliantwear/browser"`
name one build explicitly.) It has a few extras ([labelled "Node Only"](bwapi:WebSocketServer)), like the servers
that share devices with web pages. Some features need a package you install yourself, only if you use them (the SDK
says which one when it's missing):

| Package             | For                                                                |
| ------------------- | ------------------------------------------------------------------ |
| `@stoprocent/noble` | finding and connecting to devices over Bluetooth                   |
| `webbluetooth`      | Bluetooth through the Web Bluetooth API, instead of noble           |
| `@napi-rs/canvas`   | drawing: images, fonts and text turned into sprites for displays   |
| `harfbuzzjs`        | text shaping, for scripts whose letters change shape (e.g. Arabic) |
| `sharp`             | saving camera recordings                                           |

`examples/firmware/node.js` is a complete Node example (updating a device's firmware).

`server-examples/` has small Node servers to read, copy and test with, each with a setup page: sharing devices with web
pages and apps, OSC for Max and Pure Data (with patches), devices as VRChat controllers, and saving pictures and
microphone recordings. Its `README.md` says how to run them.

`server-examples/electron/` is a desktop app made with Electron: it shares your devices through local WebSocket, UDP
and OSC servers (so pages and apps can use them without Bluetooth of their own), and it's a starting point for a desktop
app of your own. Its `README.md` says how to run it.

## Copying the files

To host the SDK yourself (or use it offline), copy a folder from `build/`: in each
[release](https://github.com/brilliantsole/BrilliantWear-JavaScript-SDK/releases)'s zip, in the
[npm package](https://www.npmjs.com/package/brilliantwear), or from `npm run build` in this repository. Each release
also has the `<script>` build as one file with the version in its name (eg `brilliantwear-v1.2.3.min.js`).

| Folder           | For                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------- |
| `build/browser/` | an import map or `import` (copy the **whole folder**: the extras are files in it)    |
| `build/umd/`     | a `<script>` tag (`brilliantwear.min.js` is the only file you need)                  |
| `build/node/`    | Node, without npm (its dependencies need to be installed: see `package.json`)        |

```html
<script type="importmap">
  { "imports": { "brilliantwear": "./brilliantwear/brilliantwear.js" } }
</script>
```

## As a bookmarklet

To try the SDK on whatever page you're on: make a bookmark with this as its address. Clicking it loads the SDK and
adds a "connect" button (browsers only open the Bluetooth picker from a click, and loading the SDK takes longer than
a click counts for); the device is then `window.device` in the console.

```js
javascript:(async()=>{const BW=await import("https://cdn.jsdelivr.net/npm/brilliantwear/build/browser/brilliantwear.min.js");window.BW=BW;const device=window.device=new BW.Device();const button=document.createElement("button");button.textContent="connect";button.style="position:fixed;top:12px;right:12px;z-index:2147483647;padding:8px 14px;font:16px sans-serif";button.onclick=()=>device.toggleConnection();device.addEventListener("connectionStatus",()=>button.textContent=device.connectionStatus=="connected"?"disconnect":device.connectionStatus=="notConnected"?"connect":device.connectionStatus);document.body.appendChild(button);})();
```

It works on pages served over `https://` that allow scripts from other sites: some (eg GitHub) block it with their
Content Security Policy.

## Checking the version

```js
console.log(BW.Version); // e.g. "0.0.11"
console.log(BW.BuildTime); // when that version was built, e.g. "2026-12-14T16:21:00.000Z"
```
