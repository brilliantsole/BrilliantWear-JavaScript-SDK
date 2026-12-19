---
title: Getting Started
---

# Getting Started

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
          "brilliantwear": "https://cdn.jsdelivr.net/npm/brilliantwear/build/brilliantwear.module.js"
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
  device.setSensorConfiguration({ gameRotation: 20 });
});
device.addEventListener("gameRotation", (event) => {
  console.log(event.message.gameRotationEuler);
});
```

- The page needs to be served over `https://` (or from `localhost`): browsers only allow Bluetooth there.
- To keep a version, put it in the address: `https://cdn.jsdelivr.net/npm/brilliantwear@0.0.11/build/brilliantwear.module.js`.
- The SDK loads a few libraries only when they're needed (fonts, SVG, outlines): they're files next to
  `brilliantwear.module.js` (`brilliantwear-opentype.js`...), found automatically.

## With npm

```sh
npm install brilliantwear
```

```js
import * as BW from "brilliantwear";
```

Bundlers (Vite, webpack, esbuild...) pick the browser build. The package has its type declarations, so editors
know every type, also in plain JavaScript.

## Without modules

A single file that sets a global `BW`:

```html
<script src="https://cdn.jsdelivr.net/npm/brilliantwear/build/brilliantwear.min.js"></script>
<script>
  const device = new BW.Device();
</script>
```

## In Node.js

```js
import * as BW from "brilliantwear/node";
// or: const BW = require("brilliantwear/node");
```

The Node build has a few extras ([labelled "Node Only"](bwapi:WebSocketServer)), like the servers that share
devices with web pages. Some features need a package you install yourself, only if you use them (the SDK says which
one when it's missing):

| Package             | For                                                                |
| ------------------- | ------------------------------------------------------------------ |
| `@stoprocent/noble` | finding and connecting to devices over Bluetooth                   |
| `webbluetooth`      | Bluetooth through the Web Bluetooth API, instead of noble           |
| `@napi-rs/canvas`   | drawing: images, fonts and text turned into sprites for displays   |
| `harfbuzzjs`        | text shaping, for scripts whose letters change shape (e.g. Arabic) |
| `sharp`             | saving camera recordings                                           |

`examples/firmware/node.js` is a complete Node example (updating a device's firmware).

## Checking the version

```js
console.log(BW.Version); // e.g. "0.0.11"
console.log(BW.BuildTime); // when that version was built, e.g. "2026-12-14T16:21:00.000Z"
```
