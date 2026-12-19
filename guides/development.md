---
title: Developing the SDK
---

# Developing the SDK

For working on the SDK itself, in its repository. Needs Node.js 22.18 or newer.

```sh
npm install
npm run dev
```

## Commands

| Command             | What it does                                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run dev`       | rebuilds on changes and serves the repository over HTTPS, reloading open pages (below)         |
| `npm run build`     | builds everything into `build/` (run it before committing)                                     |
| `npm run typecheck` | type-checks the browser and the Node builds                                                    |
| `npm run docs`      | writes this documentation into `docs/`                                                         |

## `npm run dev`

Rebuilds `build/brilliantwear.module.js` (what the examples load) and `build/brilliantwear.node.module.js` when
`src/` changes, as development builds (more logging), and serves the repository:

- `https://localhost`, and this computer's address on your network, with a QR code to open it on a phone.
- Open pages reload when the SDK is rebuilt or an example changes.
- A device hub on the same address: the WebSocket server that `BW.WebSocketClient` connects to, and UDP port 3000.

Options (after `--`):

| Option        | What it does                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `--tunnel`    | a public `https://….trycloudflare.com` link and QR code, for any phone (needs `cloudflared`)      |
| `--port 8443` | another port (the default is 443, or 8443 if 443 is taken)                                       |
| `--no-hub`    | without the device hub                                                                           |
| `--no-reload` | without reloading pages                                                                          |

The HTTPS certificate is made for this computer (in `sec/`), so browsers warn about it once. With
[mkcert](https://github.com/FiloSottile/mkcert) installed (`mkcert -install`), it's one this computer trusts.

## The builds

| File (in `build/`)             | For                                                                        |
| ------------------------------ | -------------------------------------------------------------------------- |
| `brilliantwear.module.js`      | browsers, as an ES module (`import * as BW from "brilliantwear"`)          |
| `brilliantwear.module.min.js`  | the same, minified                                                         |
| `brilliantwear.js`, `.min.js`  | browsers, as one file that sets `window.BW`                                |
| `brilliantwear.node.module.js` | Node, as an ES module (`"brilliantwear/node"`)                             |
| `brilliantwear.cjs`            | Node, with `require`                                                       |
| `brilliantwear-<library>.js`   | libraries the ES modules load when needed (fonts, SVG, outlines)           |

The browser and Node builds share `src/index.ts`. What only one of them has is in `src/index.browser.ts` or
`src/index.node.ts`, and code that differs between them is in `src/platform/` (see its README).

## Examples

Each example in `examples/` is a folder with an `index.html`. Its import map gives the SDK its name:

```html
<script type="importmap">
  {
    "imports": {
      "brilliantwear": "../../build/brilliantwear.module.js"
    }
  }
</script>
```

and its scripts `import * as BW from "brilliantwear"`. `examples/jsconfig.json` points that name at `src/`, so
editors know the SDK's types (as you change them) in the examples.

A new example shows up on the [Examples page](bwapi:examples) by itself, and every SDK item it uses as
`BW.<name>` lists it. To point an item at an example that uses it some other way (e.g. `device.<method>()`), add
`@demo <example folder>` to the item's doc comment.

## The website

`.github/workflows/pages.yml` builds the SDK and publishes the repository's page (`index.html`), the examples and
this documentation on GitHub Pages, on every push to `main`. (Once, in the repository's settings: Pages > Source:
"GitHub Actions".)
