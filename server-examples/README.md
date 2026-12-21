# Server examples

Small servers that connect to Brilliant Wear devices and share them with other things: web pages, Max and Pure Data,
VRChat (plus a converter for models trained in web pages). They're examples to read and copy, and quick ways to test
devices. Each one is a single file (`server.js`, or `main.js` for the Electron app) plus a small setup page, built from
the few helpers in `shared/`.

In every example **Node connects to the devices** (over Bluetooth), and keeps them connected and reconnects them when
they drop. The page at http://localhost:8080 is only a remote control: scan, connect, choose what the sensors send, and
the example's own settings. Closing it changes nothing.

| Example                                  | What it does                                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [`websocket/`](#websocket)               | The simplest: pages and apps use Node's devices with the SDK's own clients, as if they were theirs |
| [`phone/`](#phone)                       | A phone as a device: its motion, orientation, touches and buttons, for the pages you're working on |
| [`osc/`](#osc-max-and-pure-data)         | Sensor data to Max, Pure Data or any OSC app, and commands back (LEDs, vibration, scanning...)     |
| [`vrchat/`](#vrchat)                     | Devices as VRChat controllers: sensor values to inputs and avatar parameters, and haptics back     |
| [`recording/`](#recording)               | Saves camera pictures (`.jpg`) and microphone recordings (`.wav`) to files                         |
| [`electron/`](#electron)                 | A desktop app with the WebSocket, UDP and OSC servers together, and a start for your own app       |
| [`tflite-converter/`](#tflite-converter) | TensorFlow.js models to TensorFlow Lite, for models trained in a page (Python, without the SDK)    |

## Running them

In this repository (after `npm install` and `npm run build`):

```sh
node server-examples/osc/server.js
```

In your own project, copy the example's folder and `shared/` (keeping them side by side), then:

```sh
npm install brilliantwear ws @stoprocent/noble
node server-examples/osc/server.js
```

`@stoprocent/noble` is Node's Bluetooth. The servers say so if it's missing, and the page says when Node can't scan.

- **macOS**: the first time, allow Bluetooth for your terminal app (System Settings > Privacy & Security > Bluetooth).
- **Linux**: let Node use Bluetooth without `sudo`: `sudo setcap cap_net_raw+eip $(eval readlink -f $(which node))`.
  Keep scanning on while connecting (noble connects to a device when it next sees it).

Every `server.js` takes `--name <text>` to connect to the devices whose names include it as soon as it starts (eg
`--name insole`), without opening the page, and `--port` for another page port. Only one server can use a port at a
time.

## websocket

```sh
node server-examples/websocket/server.js [--name <text>] [--port 8080] [--udp-port 3000]
```

The SDK's own servers on top of Node's devices: `BW.WebSocketServer` (on the page's port) and `BW.UDPServer`. Any page
or app can then use the devices through it, with nothing but the SDK:

```js
const client = new BW.WebSocketClient();
client.connect("ws://localhost:8080");
client.addEventListener("discoveredDevice", (event) =>
  client.connectToDevice(event.message.discoveredDevice.bluetoothId),
);
client.toggleScan();
BW.DeviceManager.addEventListener("deviceSensorData", (event) => console.log(event.message));
```

Its page shows the devices' sensor data. When no page is connected, the devices' sensors are turned off (to save
battery).

## phone

```sh
node server-examples/phone/server.js [--port 8080] [--http] [--cert <file> --key <file>]
```

A phone as a device, for the page you're working on: open the `phone:` address it prints on your phone (on the same
network) and tap Start. The phone's page makes a virtual device (`BW.VirtualConnectionManager`) from the phone's
sensors and shares it with the server (`client.shareDevices`), which passes it on to every other page - eg
https://localhost:8080 on your computer, or any page of yours with a `BW.WebSocketClient`, like any other device.

- Motion (`acceleration`, `gravity`, `linearAcceleration`, `gyroscope`) and `orientation`, in the phone's axes: x to
  the right of the screen, y up it, z out of it (upright, facing you, is no rotation).
- A touch pad as 12 pressure sensors: the device works out `pressureTotal`, `pressureCenter`, `pressureContactArea`
  and `pressureContact` from them.
- The phone's microphone: it opens while an app listens (`device.startMicrophone()`; the computer's page has a
  "listen" button), and its samples are pushed to the virtual device (`connection.setMicrophoneData`).
- Two `buttons`, an LED (shown on the page), and vibration (`navigator.vibrate`: not on iPhones).
- Settings, changed while it's connected (name, type, which sensors it has, battery): the other pages see the changes
  right away.

Phone browsers only give a page the phone's motion sensors and microphone over HTTPS, so the pages are served over HTTPS
with a self-signed certificate, made the first time (with `openssl`) and kept in `phone/.certificate/`: each browser
warns about it once ("not private" / "not secure": continue anyway). For no warning, give a certificate the phone trusts
with `--cert` and `--key` (eg from [mkcert](https://github.com/FiloSottile/mkcert)); `--http` serves plain HTTP (no
motion sensors or microphone on the phone, but touches and buttons work). `shared/https.js` has the certificate code.

## OSC: Max and Pure Data

```sh
node server-examples/osc/server.js [--name <text>] [--port 8080] [--send-port 5000] [--receive-port 5001] [--send-host 127.0.0.1]
```

Sends each device's sensor data to port 5000 and takes commands on port 5001. Open a patch, start the server, then
scan and connect from the patch or the page:

- **Max** (8+): `osc/max/brilliantwear.maxpat`
- **Pure Data** (vanilla 0.51+): `osc/puredata/brilliantwear.pd`

Both have the same parts: a scan toggle, connecting to a device, foot pressure on sliders, a slider for an LED, a
vibrate button, and sensor rates. Copy them into your own patches.

Each device has a short name in addresses: its type for insoles, gloves and rings (`leftInsole`, `rightRing`...),
otherwise its name in lowercase (`frame`). Rename it on the page (eg two left insoles), and it's kept in
`osc/settings.json`.

| Sent (to port 5000)                         | Values                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------ |
| `/brilliantwear/<device>/orientation`       | x y z w (a quaternion; `earthOrientation` too: relative to north)        |
| `/brilliantwear/<device>/orientation/euler` | heading pitch roll, in degrees (`earthOrientation/euler` too)            |
| `/brilliantwear/<device>/acceleration`      | x y z (`gravity`, `linearAcceleration`, `gyroscope`, `magnetometer` too) |
| `/brilliantwear/<device>/pressure`          | each pressure sensor's load, 0 to 1 (relative to its recent peak)        |
| `/brilliantwear/<device>/pressureTotal`     | the loads averaged, 0 to 1 (`/autoRanged`: relative to its range)        |
| `/brilliantwear/<device>/pressureCenter`    | x y, 0 to 1, only while the foot is down (`/autoRanged` too)             |
| `/brilliantwear/<device>/pressureContact`   | 1 (down) or 0 (up), when it changes                                      |
| `/brilliantwear/<device>/<sensor>`          | other sensors' single values (eg `barometer`)                            |
| `/brilliantwear/devices`                    | the connected devices' names (on every change)                           |
| `/brilliantwear/scanning`                   | 1 or 0                                                                   |
| `/brilliantwear/discovered`                 | id name type, for each device found while scanning                       |

| Received (on port 5001): leave out `/<device>` for every device  | What it does                                            |
| ---------------------------------------------------------------- | ------------------------------------------------------- |
| `/brilliantwear/scan [1 or 0]`                                   | starts or stops scanning (nothing: toggles)             |
| `/brilliantwear/connect <name or id>`                            | connects to a device found (part of its name is enough) |
| `/brilliantwear[/<device>]/disconnect`                           | disconnects                                             |
| `/brilliantwear/devices`, `/brilliantwear/discovered`            | sends the lists now                                     |
| `/brilliantwear[/<device>]/sensorConfiguration <sensor> <ms>...` | sensor rates, in ms between samples (0: off)            |
| `/brilliantwear[/<device>]/led <index> <brightness>`             | an LED's brightness, 0 to 255                           |
| `/brilliantwear[/<device>]/led <index> <r> <g> <b>`              | an LED's color, 0 to 255 each                           |
| `/brilliantwear[/<device>]/vibrate [<effect>]`                   | a vibration effect, eg `buzz100` (the default)          |
| `/brilliantwear[/<device>]/vibrate <ms> [<intensity>]`           | a plain vibration, intensity 0 to 1 (default 1)         |
| `/brilliantwear[/<device>]/stopVibration`                        | stops vibrating                                         |

A device's sensors are off when it connects: turn on the ones you want on the page ("sensors"), or from the patch with
`sensorConfiguration`. The page also shows every address being sent and every message received.

## VRChat

```sh
node server-examples/vrchat/server.js [--name <text>] [--port 8080] [--send-port 9000] [--receive-port 9001] [--host 127.0.0.1]
```

Turn on OSC in VRChat (Action Menu > Options > OSC > Enabled), start the server, connect your devices on the page, and
turn on the sensors your mappings use (under each device's "sensors": eg `pressureTotal`, `pressureCenter` and
`orientation`).

**Mappings** turn a device's value into a VRChat input or avatar parameter. Each takes a source, like
`leftInsole/pressureTotal/autoRanged`, `leftInsole/pressureCenter/autoRangedY` or `rightInsole/orientation/roll` (the page lists the ones
your devices send), maps it from one range to another, smooths it, applies a deadzone, and sends it as a float, an int
or a bool to an address:

- inputs: `/input/Vertical` (walk), `/input/Horizontal` (strafe), `/input/LookHorizontal` (turn), `/input/Jump`...
  ([VRChat's list](https://docs.vrchat.com/docs/osc-as-input-controller)). They go back to 0 when their values stop (a
  device disconnects, or stops sending) and when the server stops, so you never keep walking.
- avatar parameters: `/avatar/parameters/<name>` ([VRChat's docs](https://docs.vrchat.com/docs/osc-avatar-parameters)),
  for parameters your avatar has.

It starts with foot pressure as two avatar parameters (`LeftFootPressure`, `RightFootPressure`), and walking, strafing,
turning and jumping mappings that are off until you turn them on.

**Feedback** goes the other way: when one of your avatar's parameters turns on (true, or 0.5 and over), devices
vibrate or light an LED. It starts with `BrilliantWearVibrate` making every device vibrate: add a bool parameter with
that name to your avatar (driven by a contact, for example) to feel touches.

Changes are saved to `vrchat/settings.json`.

## recording

```sh
node server-examples/recording/server.js [--name <text>] [--port 8080] [--folder <path>]
```

Saves every camera picture as a `.jpg`, and the microphone, from when it starts streaming to when it stops, as a
`.wav`, in `recording/files/` (named by device and time). The page has a picture button and a microphone button for each
device that has them, but anything that takes a picture or starts the microphone (another page, a script) works too.

## electron

```sh
cd server-examples/electron && npm install && npm start
```

The WebSocket, UDP and OSC servers together in a desktop app (made with Electron), each turned on or off and given a
port in its window, which also shows this computer's addresses with QR codes for phones. It's also a starting point for
a desktop app of your own: replace its page with yours. Its `README.md` has the details.

## tflite-converter

```sh
cd server-examples/tflite-converter
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python server.py
```

Converts TensorFlow.js models to `.tflite` at http://localhost:5050, so pages can train models (with TensorFlow.js or
ml5.js) and upload them to devices: `examples/tflite-training/` records, trains, converts and uploads. It's Python, and
doesn't use the SDK. Its `README.md` has the details.

## shared/

What the examples have in common, to copy as it is or as a starting point:

| File                | What it has                                                                                           |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| `devices.js`        | Node's scanner (`onScanner`), scanning, connecting by name, `autoConnect`, short device names         |
| `hub.js`            | `startHub`: the page (HTTP or HTTPS), the SDK's WebSocket server, and a JSON channel for its messages |
| `https.js`          | `getCertificate` (yours, or a self-signed one made with openssl) and `getNetworkAddresses`            |
| `osc.js`            | OSC without dependencies: `createOscPort` sends and receives over UDP                                 |
| `oscBridge.js`      | `createOscBridge`: devices to OSC and back (the addresses above), used by `osc/` and the Electron app |
| `settings.js`       | settings in a JSON file                                                                               |
| `public/devices.js` | the pages' side: `client` (a `BW.WebSocketClient`), `connectToApp`, and `showDevices` (the panel)     |
| `public/style.css`  | the pages' style                                                                                      |

The page loads the SDK from `/brilliantwear/brilliantwear.js`, which the server serves from the installed package's
browser build.
