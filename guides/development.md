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

Rebuilds `build/browser/brilliantwear.js` (what the examples load) and `build/node/brilliantwear.js` when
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

| Folder (in `build/`) | Files                                                    | For                                                     |
| -------------------- | -------------------------------------------------------- | ------------------------------------------------------- |
| `browser/`           | `brilliantwear.js` (+ `.d.ts`), `brilliantwear.min.js`   | browsers and bundlers, as an ES module                  |
|                      | `brilliantwear-<library>[.min].js`                       | libraries it loads when needed (fonts, SVG, outlines)   |
| `umd/`               | `brilliantwear.js`, `brilliantwear.min.js` (+ `.d.ts`)   | a `<script>` tag: one file that sets `window.BW`        |
| `node/`              | `brilliantwear.js` (+ `.d.ts`), `brilliantwear.cjs` (+ `.d.cts`) | Node, with `import` and with `require`          |

`package.json`'s `"exports"` picks the build: `"brilliantwear"` is the Node build in Node (and Bun, Deno, and
server-side rendering), the browser build everywhere else. Source maps are only made for the ES modules and the Node
builds (not the minified files, nor the UMD file, which is readable already), to keep the npm package small.
`scripts/finish-build.js` adds the CommonJS and UMD type declarations after tsdown.

The browser and Node builds share `src/index.ts`. What only one of them has is in `src/index.browser.ts` or
`src/index.node.ts`, and code that differs between them is in `src/platform/` (see its README).

## Examples

Each example in `examples/` is a folder with an `index.html`. Its import map gives the SDK its name:

```html
<script type="importmap">
  {
    "imports": {
      "brilliantwear": "../../build/browser/brilliantwear.js"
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

## Releases

`.github/workflows/release.yml` makes a GitHub release when a version tag is pushed, with the build attached: a zip
(`build/`, `README.md`, `LICENSE` and `package.json`) and the `<script>` build as one versioned file
(`brilliantwear-v1.2.3.js` and `.min.js`). The release notes list the changes since the last release.

```sh
npm version patch   # or minor, major: updates package.json and makes the tag (eg v1.2.3)
git push --follow-tags
```

The tag has to match `package.json`'s version, or the release stops. A tag with a `-` (eg `v1.2.3-beta.1`) makes a
pre-release. Publishing to npm is separate (`npm publish`).
