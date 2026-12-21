/**
 * The OSC side of the devices, for Max, Pure Data, TouchDesigner...: sends their sensor data, and takes commands (LEDs,
 * vibration, sensors, scanning and connecting). Used by osc/server.js and electron/main.js.
 *
 * SENT (to sendPort), <device>: eg leftInsole, rightInsole, frame (see deviceKey):
 *   /brilliantwear/<device>/<sensor> <values...>
 *     orientation, earthOrientation       x y z w            (a quaternion; earthOrientation: relative to north)
 *     orientation/euler, earthOrientation/euler   heading pitch roll (degrees)
 *     acceleration, gravity, linearAcceleration, gyroscope, magnetometer   x y z
 *     pressure                            each sensor's load, 0 to 1 (relative to its recent peak)
 *     pressureTotal                       the loads averaged, 0 to 1 (pressureTotal/autoRanged: relative to its range)
 *     pressureCenter                      x y, 0 to 1 of the layout (only while the foot is down; pressureCenter/autoRanged too)
 *     pressureContact                     1 (down) or 0 (up), when it changes
 *     pressureContactArea                 count fraction
 *     barometer... (single values)        the value
 *   /brilliantwear/devices <device...>               the connected devices (on each change)
 *   /brilliantwear/scanning <0|1>
 *   /brilliantwear/discovered <id> <name> <type>     each device found while scanning
 *
 * RECEIVED (on receivePort). Leave out "/<device>" for every device:
 *   /brilliantwear/scan [0|1]                         start/stop scanning (nothing: toggle)
 *   /brilliantwear/connect <name or id>               connect to a discovered device (part of its name is enough)
 *   /brilliantwear[/<device>]/disconnect
 *   /brilliantwear/devices                            send the device list now
 *   /brilliantwear/discovered                         send the discovered devices now
 *   /brilliantwear[/<device>]/sensorConfiguration <sensor> <ms> [<sensor> <ms>...]     (0 ms: off)
 *   /brilliantwear[/<device>]/led <index> <brightness>       0 to 255
 *   /brilliantwear[/<device>]/led <index> <r> <g> <b>        0 to 255 each
 *   /brilliantwear[/<device>]/vibrate [<effect>]             eg buzz100 (the default), strongClick100
 *   /brilliantwear[/<device>]/vibrate <ms> [<intensity>]     a plain buzz, intensity 0 to 1 (default 1)
 *   /brilliantwear[/<device>]/stopVibration
 */

import * as BW from "brilliantwear";
import { connectToDevice, getDeviceKey, onScanner, setScanning } from "./devices.js";
import { createOscPort } from "./osc.js";

/**
 * @param {object} options
 * @param {number} options.sendPort
 * @param {string} [options.sendHost]
 * @param {number} options.receivePort
 * @param {(device: BW.Device) => string} [options.deviceKey] a device's name in addresses (getDeviceKey by default)
 * @param {(address: string, args: any[]) => void} [options.onSend] after each message sent
 * @param {(address: string, args: any[]) => void} [options.onReceive] each message received
 * @param {(error: Error) => void} [options.onError] eg the receive port is taken
 */
export function createOscBridge({
  sendPort,
  sendHost = "127.0.0.1",
  receivePort,
  deviceKey = getDeviceKey,
  onSend,
  onReceive,
  onError,
}) {
  const osc = createOscPort({ sendPort, sendHost, receivePort, onMessage, onError });
  /**
   * @param {string} address
   * @param {...any} args
   */
  const send = (address, ...args) => {
    osc.send(address, ...args);
    onSend?.(address, args);
  };
  /** the listeners added to the SDK, removed on close: [target, type, listener] */
  const listeners = [];
  const listen = (target, type, listener) => {
    target.addEventListener(type, listener);
    listeners.push([target, type, listener]);
  };
  let isClosed = false;

  // SENSOR DATA -> OSC
  listen(BW.DeviceManager, "deviceSensorData", (event) => {
    // (one update: each of its sensor types)
    event.message.sensorTypes.forEach((sensorType) => {
      const { device } = event.message;
      const address = `/brilliantwear/${deviceKey(device)}/${sensorType}`;
      const value = event.message[sensorType];

      switch (sensorType) {
        case "orientation":
        case "earthOrientation": {
          const { x, y, z, w } = value.quaternion;
          send(address, x, y, z, w);
          const { heading, pitch, roll } = value.euler;
          send(`${address}/euler`, heading, pitch, roll);
          break;
        }
        case "pressure":
          send(address, ...value.sensors.map((sensor) => sensor.autoRangedLoad));
          break;
        case "pressureTotal":
          send(address, value);
          send(`${address}/autoRanged`, event.message.autoRangedTotal);
          break;
        case "pressureCenter":
          send(address, value.normalizedPosition.x, value.normalizedPosition.y);
          send(`${address}/autoRanged`, value.autoRangedPosition.x, value.autoRangedPosition.y);
          break;
        case "pressureContactArea":
          send(address, value.count, value.fraction);
          break;
        case "pressureContact":
          send(address, value.isDown ? 1 : 0);
          break;
        default:
          // (vectors as x y z, single values as they are; others - eg images or audio - aren't sent)
          if (typeof value == "number") {
            send(address, value);
          } else if (value && typeof value.x == "number" && typeof value.y == "number") {
            send(address, value.x, value.y, ...(typeof value.z == "number" ? [value.z] : []));
          }
          break;
      }
    });
  });

  // DEVICES AND SCANNING -> OSC
  const sendDevices = () => send("/brilliantwear/devices", ...BW.DeviceManager.connectedDevices.map(deviceKey));
  listen(BW.DeviceManager, "connectedDevices", sendDevices);

  /** @type {BW.BaseScanner | undefined} */
  let scanner;
  /** @param {{ bluetoothId: string, name: string, deviceType?: string }} discoveredDevice */
  const sendDiscoveredDevice = (discoveredDevice) =>
    send(
      "/brilliantwear/discovered",
      discoveredDevice.bluetoothId,
      discoveredDevice.name ?? "",
      discoveredDevice.type ?? "",
    );
  onScanner((newScanner) => {
    if (isClosed) return;
    scanner = newScanner;
    listen(scanner, "isScanning", () =>
      send("/brilliantwear/scanning", { type: "i", value: scanner.isScanning ? 1 : 0 }),
    );
    listen(scanner, "discoveredDevice", (event) => sendDiscoveredDevice(event.message.discoveredDevice));
  });

  // OSC -> DEVICES
  /** @param {{ address: string, args: any[] }} message */
  function onMessage({ address, args }) {
    const parts = address.split("/").filter(Boolean);
    if (parts[0] != "brilliantwear" || parts.length < 2) return;
    onReceive?.(address, args);
    const command = parts.at(-1);
    // ("/brilliantwear/<device>/<command>": just that device)
    const devices =
      parts.length == 3
        ? BW.DeviceManager.connectedDevices.filter((device) => deviceKey(device) == parts[1])
        : BW.DeviceManager.connectedDevices;
    /** logs a device command's error (eg a sensor or LED it doesn't have) instead of stopping */
    const tryCommand = (device, promise) =>
      promise?.catch?.((error) => console.error(`"${device.name}": ${address}: ${error.message}`));

    switch (command) {
      case "scan":
        if (!scanner) {
          console.log("can't scan: is Bluetooth on, and is @stoprocent/noble installed?");
          break;
        }
        setScanning(scanner, args.length ? Boolean(Number(args[0])) : undefined);
        break;
      case "connect":
        if (scanner && args.length) connectToDevice(scanner, args.join(" "));
        break;
      case "disconnect":
        devices.forEach((device) => tryCommand(device, device.disconnect()));
        break;
      case "devices":
        sendDevices();
        break;
      case "discovered":
        scanner?.discoveredDevicesArray.forEach(sendDiscoveredDevice);
        break;
      case "sensorConfiguration": {
        // (pairs: sensor, ms)
        /** @type {BW.SensorConfiguration} */
        const sensorConfiguration = {};
        for (let i = 0; i + 1 < args.length; i += 2) {
          sensorConfiguration[args[i]] = Number(args[i + 1]);
        }
        devices.forEach((device) => {
          // (only the sensors it has)
          const configuration = Object.fromEntries(
            Object.entries(sensorConfiguration).filter(([sensorType]) => device.hasSensorType(sensorType)),
          );
          tryCommand(device, device.setSensorConfiguration(configuration));
        });
        break;
      }
      case "led": {
        const [index, ...values] = args.map((arg) => Math.round(Number(arg)));
        /** @type {BW.LedConfiguration} */
        const ledConfiguration =
          values.length >= 3
            ? { index, color: { r: values[0], g: values[1], b: values[2] } }
            : { index, brightness: values[0] };
        devices
          .filter((device) => device.hasLeds)
          .forEach((device) => tryCommand(device, device.setLed(ledConfiguration)));
        break;
      }
      case "vibrate": {
        // a duration (ms) and intensity (0-1, default 1), or an effect (default "buzz100")
        devices
          .filter((device) => device.hasVibration)
          .forEach((device) =>
            tryCommand(
              device,
              typeof args[0] == "number"
                ? device.vibrate([{ duration: args[0], intensity: Number(args[1] ?? 1) }])
                : device.playVibrationEffects([args[0] ?? "buzz100"]),
            ),
          );
        break;
      }
      case "stopVibration": {
        devices.filter((device) => device.hasVibration).forEach((device) => tryCommand(device, device.stopVibration()));
        break;
      }
      default:
        console.log(`OSC: unknown message ${address}`, args);
    }
  }

  return {
    /** sends the connected devices now (eg after a device's name changed) */
    sendDevices,
    /** stops sending and receiving */
    close() {
      isClosed = true;
      listeners.forEach(([target, type, listener]) => target.removeEventListener(type, listener));
      osc.close();
    },
  };
}
