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

**To insall via npm:**

```javascript
npm install brilliantwear
```

**to add in a webpage:**

```html
<script src="https://unpkg.com/brilliantwear@latest/build/brilliantwear.js"></script>
```

## Version

To check which version of the SDK you're using:

```javascript
console.log(BW.Version); // package.json's version when it was built, e.g. "0.0.11"
console.log(BW.BuildTime); // when it was built, e.g. "2026-12-14T16:21:00.000Z"
```
