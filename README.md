# Brilliant Wear JavaScript SDK

Web SDK for Brilliant Wear devices

## License

This project is source-available under the [Business Source License 1.1](./LICENSE) starting with version 0.1.0.

**Free to use, modify, and ship:**
- on BrilliantWear devices and any device on the [authorized devices list](https://brilliantwear.com/authorized-devices), including with your own modified firmware;
- in apps, services, and tools that talk to those devices, on any phone, computer, or server;
- for personal, academic, and non-profit purposes on any hardware;
- for development, testing, evaluation, and prototyping on any hardware.

**Needs a commercial license:** running this code in a shipping product on hardware that is not an authorized device. Email licensing@brilliantwear.com.

Each version converts to GPL v2 or later four years after it is published. Releases before 0.1.0 remain under the MIT License. The `examples` directory remains MIT (see `examples/LICENSE`). Plain-language summary: https://brilliantwear.com/license


## Installation

With npm (bundlers, TypeScript, and Node.js: the same name picks the right build):

```sh
npm install brilliantwear
```

```js
import * as BW from "brilliantwear"; // or in Node.js: const BW = require("brilliantwear");
```

In a web page, with no build tools, by an import map:

```html
<script type="importmap">
  { "imports": { "brilliantwear": "https://cdn.jsdelivr.net/npm/brilliantwear/build/browser/brilliantwear.js" } }
</script>
<script type="module">
  import * as BW from "brilliantwear";
</script>
```

Or with one script tag, which sets a global `BW`:

```html
<script src="https://cdn.jsdelivr.net/npm/brilliantwear"></script>
```

See [Getting Started](guides/getting-started.md) for more (copying the files, Node.js, a bookmarklet), and the
[examples](https://brilliantsole.github.io/BrilliantWear-JavaScript-SDK/) to try and copy. To work on the SDK itself:
[Developing the SDK](guides/development.md).

## Version

To check which version of the SDK you're using:

```javascript
console.log(BW.Version); // package.json's version when it was built, e.g. "0.0.11"
console.log(BW.BuildTime); // when it was built, e.g. "2026-12-14T16:21:00.000Z"
```
