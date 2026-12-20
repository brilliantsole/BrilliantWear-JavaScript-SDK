# Brilliant Wear desktop app (Electron)

A small desktop app that connects to your devices over Bluetooth and shares them through local servers, so web pages and
apps can use them without Bluetooth of their own. It's also sample code: the starting point for a desktop app of your
own made with the SDK.

```sh
# in the repository: npm install and npm run build first, then
cd server-examples/electron
npm install
npm start
```

Its window scans and connects devices, sets their sensors, turns each server on or off (and sets its port), shows this
computer's addresses with QR codes for phones, and lists the pages and apps connected. Settings are kept in the app's
data folder ("show the settings file" opens it).

| Server    | For                                                         | Default                              |
| --------- | ----------------------------------------------------------- | ------------------------------------ |
| WebSocket | web pages, with `BW.WebSocketClient` (and the app's window) | port 8080                            |
| UDP       | apps with the SDK's UDP protocol                            | port 3000                            |
| OSC       | Max, Pure Data, TouchDesigner...                            | off: sends to 5000, receives on 5001 |

The OSC addresses are the same as the OSC server example's (`../README.md`), so its Max and Pure Data
patches work with the app.

Changes to the WebSocket port, or to "other devices on the network can connect", take effect when the app restarts (its
window has a button). Other settings change right away. Settings can only be changed from this computer: other devices
that open the app's address can watch, but not change them.

Bluetooth: on macOS, allow it when asked. On Linux, let Electron use it without `sudo`:
`sudo setcap cap_net_raw+eip $(readlink -f node_modules/electron/dist/electron)`.

## Using it from your pages

```js
const client = new BW.WebSocketClient();
client.connect("ws://localhost:8080"); // or this computer's address, eg ws://192.168.1.20:8080
client.addEventListener("discoveredDevice", (event) =>
  client.connectToDevice(event.message.discoveredDevice.bluetoothId),
);
client.toggleScan();
BW.DeviceManager.addEventListener("deviceSensorData", (event) => console.log(event.message));
```

Devices the app is already connected to show up on their own (in `BW.DeviceManager.connectedDevices`).

Where a page can connect from:

- **This computer**: any page, including `https://` ones (eg on GitHub Pages), can use `ws://localhost:8080`. Recent
  Chrome versions may ask the user first whether a website can reach devices on the local network.
- **Other devices on the network**: pages on `http://` can use `ws://<this computer's address>:8080`. Pages on
  `https://` can't (browsers block `ws://` from secure pages), so either serve your page on `http://` - the app serves
  its own `public/` folder, see below - or use a tunnel.
- **Anywhere (a tunnel)**: a tunnel gives the app an `https://` address, and pages use `wss://` with it. For example,
  with [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/):
  `cloudflared tunnel --url http://localhost:8080` prints an address like `https://example.trycloudflare.com`: use
  `client.connect("wss://example.trycloudflare.com")`. Anyone with that address can use your devices while it runs.

## Making your own app

The app is two parts:

- **`main.js`**, Electron's main process: Node. It connects to the devices and runs the servers (with the helpers in
  `../shared/`). It's also where things a page can't do go: files, other apps, hardware.
- **`public/`**, the window: a web page served by the app's WebSocket server, that uses the devices with
  `BW.WebSocketClient`. Since it's an ordinary page, it works the same in a browser (open http://localhost:8080).

To make your own app, replace `public/index.html` and its files with your page. Keep `main.js` as it is, or trim it to
the servers you need. For something only Node can do, send a message from the page to `main.js` and handle it there:
the "show the settings file" button does this (`app.send({ type: "showSettingsFile" })` in `public/script.js`, and its
case in `main.js`'s `onAppMessage`), with `connectToApp` from `/shared/devices.js`.

Outside this repository: copy `electron/` and `shared/` side by side (or change the `../shared/` imports in
`main.js`), and in `package.json` replace `"brilliantwear": "file:../.."` with the SDK's version, then:

```sh
npm install brilliantwear ws @stoprocent/noble qrcode
npm install --save-dev electron
```

The app runs from source with `npm start`. To give it to people who don't have Node, package it with
[Electron Forge](https://www.electronforge.io) or [electron-builder](https://www.electron.build) (on macOS, add a
Bluetooth usage description to its `Info.plist`: `NSBluetoothAlwaysUsageDescription`).
