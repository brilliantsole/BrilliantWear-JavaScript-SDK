import { createLogger } from "../../utils/Logger.ts";
import {
  isInNode,
  isInBrowser,
  isInBluefy,
  isInWebBLE,
} from "../../utils/environment.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../../utils/EventUtils.ts";
import {
  serviceUUIDs,
  optionalServiceUUIDs,
  manufacturerIds,
  getServiceNameFromUUID,
  getCharacteristicNameFromUUID,
  ignoredServiceNames,
  getCharacteristicProperties,
  BluetoothCharacteristicName,
  BluetoothServiceName,
} from "./bluetoothUUIDs.ts";
import BluetoothConnectionManager from "./BluetoothConnectionManager.ts";
import WebBluetoothDfuTransport from "../../firmware/dfu/WebBluetoothDfuTransport.ts";
import { DfuType } from "../../firmware/dfu/DfuTypes.ts";

const logger = createLogger("WebBluetoothConnectionManager", { log: false });

import type * as webbluetooth from "webbluetooth";
import type { ConnectionManagerConnectOptions } from "../BaseConnectionManager.ts";
// (navigator.bluetooth in the browser, the optional webbluetooth package in Node)
import {
  bluetooth as platformBluetooth,
  bluetoothUnavailableError,
} from "#platform/bluetooth";
type WebBluetoothInterface = webbluetooth.Bluetooth | Bluetooth;
const bluetooth: WebBluetoothInterface | undefined = platformBluetooth;

/** (thrown inside a connection attempt that's been cancelled, to stop it) */
class ConnectionAttemptCancelled extends Error {}

class weirdRollupFix {}

export interface BluetoothService extends BluetoothRemoteGATTService {
  name?: BluetoothServiceName;
}
export interface BluetoothCharacteristic extends BluetoothRemoteGATTCharacteristic {
  name?: BluetoothCharacteristicName;
}

class WebBluetoothConnectionManager extends BluetoothConnectionManager {
  /** @internal (WebBluetoothScanner watches a device picked while it scans) */
  static OnPickedDevice?: (device: BluetoothDevice) => void;

  get bluetoothId() {
    return this.device?.id ?? "";
  }

  protected hasCharacteristic(characteristicName: BluetoothCharacteristicName) {
    return this.#characteristics.has(characteristicName);
  }

  createDfuTransport(type: DfuType) {
    return new WebBluetoothDfuTransport({
      type,
      bluetooth: bluetooth!,
      // legacy bootloaders keep the app's address; secure ones advertise as "DfuTarg" at another address
      device: type == "legacyDfu" ? this.device : undefined,
    });
  }

  #boundBluetoothCharacteristicEventListeners: {
    [eventType: string]: EventListener;
  } = {
    characteristicvaluechanged: this.#onCharacteristicvaluechanged.bind(this),
  };
  #boundBluetoothDeviceEventListeners: { [eventType: string]: EventListener } =
    {
      gattserverdisconnected: this.#onGattserverdisconnected.bind(this),
    };

  #device?: BluetoothDevice;
  get advertisedName() {
    return this.device?.name ?? undefined;
  }
  get device() {
    return this.#device;
  }
  set device(newDevice) {
    if (this.#device == newDevice) {
      if (this.#device) {
        logger.log("tried to assign the same BluetoothDevice");
      }
      return;
    }
    if (this.#device) {
      removeEventListeners(
        this.#device,
        this.#boundBluetoothDeviceEventListeners,
      );
    }
    if (newDevice) {
      addEventListeners(newDevice, this.#boundBluetoothDeviceEventListeners);
    }

    logger.log("set device", newDevice);

    if (this.#device) {
      this.deviceMap.delete(this.#device);
    }
    this.#device = newDevice;
    if (this.#device) {
      this.deviceMap.set(this.#device, this);
    }
  }

  /** @internal uses the device the browser remembers with this id (so connecting opens no picker), if it does */
  async _useRememberedDevice(bluetoothId: string) {
    if (this.device || !bluetooth?.getDevices) {
      return;
    }
    try {
      const device = (await bluetooth.getDevices()).find(
        (device) => device.id == bluetoothId,
      );
      if (device) {
        logger.log("using the remembered device", device);
        this.device = device as BluetoothDevice;
      }
    } catch (error) {
      logger.warn("couldn't get the remembered devices", error);
    }
  }

  get server(): BluetoothRemoteGATTServer | undefined {
    return this.#device?.gatt;
  }
  get isConnected() {
    return this.server?.connected || false;
  }

  #services: Map<BluetoothServiceName, BluetoothService> = new Map();
  #characteristics: Map<BluetoothCharacteristicName, BluetoothCharacteristic> =
    new Map();

  static #DeviceMap: Map<BluetoothDevice, WebBluetoothConnectionManager> =
    new Map();
  get deviceMap() {
    return WebBluetoothConnectionManager.#DeviceMap;
  }

  /**
   * Each connection attempt's number: disconnect() and a new attempt change it, so an attempt that's no longer the
   * current one stops at its next step (see #check)
   */
  #attempt = 0;

  /**
   * @internal the device picked in the chooser already has another connection (another Device's): this one didn't
   * connect, and the device is that connection's
   */
  _pickedConnectionManager?: WebBluetoothConnectionManager;

  async connect(options?: ConnectionManagerConnectOptions) {
    if (!this.device && !bluetooth) {
      throw bluetoothUnavailableError();
    }
    this._pickedConnectionManager = undefined;
    if (!(await super.connect(options))) {
      return false;
    }
    const attempt = ++this.#attempt;
    let pickedDevice: BluetoothDevice | undefined;
    try {
      if (!this.device) {
        const device = (await bluetooth!
          .requestDevice({
            filters: [{ services: serviceUUIDs }],
            optionalServices: isInBrowser ? optionalServiceUUIDs : [],
            // (so the page sees the device type in its advertisements: see WebBluetoothScanner)
            optionalManufacturerData: isInBrowser ? manufacturerIds : [],
          })
          .catch((error) => {
            // (the user closed the chooser: not an error)
            if ((error as Error)?.name == "NotFoundError") {
              throw new ConnectionAttemptCancelled("cancelled in the chooser");
            }
            throw error;
          })) as BluetoothDevice;
        logger.log("got BluetoothDevice", device);
        WebBluetoothConnectionManager.OnPickedDevice?.(device);
        this.#check(attempt);

        // a device another connection has: not connected again (see _pickedConnectionManager)
        const existingConnectionManager = this.deviceMap.get(device);
        if (existingConnectionManager && existingConnectionManager != this) {
          logger.log("the device has another connection", existingConnectionManager);
          this._pickedConnectionManager = existingConnectionManager;
          this.status = "notConnected";
          return false;
        }
        pickedDevice = device;
        this.device = device;
      }
      return await this.#connectAndDiscover(attempt);
    } catch (error) {
      this.#onAttemptFailed(attempt, error);
      if (pickedDevice && this.device == pickedDevice) {
        // (a device just picked is forgotten; one it already had is kept, to reconnect to later)
        this.device = undefined;
      }
      return false;
    }
  }

  /**
   * a device chosen before, not connected now. Whether it's in range is only known by trying (isInRange: the last
   * attempt's result), so it doesn't stop reconnecting: the device may come back in range
   */
  get canReconnect() {
    return Boolean(this.server && !this.server.connected);
  }
  async reconnect() {
    if (!(await super.reconnect())) {
      return false;
    }
    const attempt = ++this.#attempt;
    try {
      return await this.#connectAndDiscover(attempt);
    } catch (error) {
      this.#onAttemptFailed(attempt, error);
      return false;
    }
  }

  async disconnect() {
    if (!(await super.disconnect())) {
      return false;
    }
    // (an attempt in progress stops at its next step)
    this.#attempt++;
    this.#forgetCharacteristics();
    this.server?.disconnect();
    this.status = "notConnected";
    return true;
  }

  /** connects to the device's GATT server, finds its services and characteristics, and starts notifications */
  async #connectAndDiscover(attempt: number) {
    this.#forgetCharacteristics();
    logger.log("connecting to device...");
    try {
      await this.server!.connect();
    } catch (error) {
      this.isInRange = false;
      throw error;
    }
    this.#check(attempt);
    this.isInRange = true;

    await this.#getServicesAndCharacteristics(attempt);
    this.#check(attempt);
    if (!this.server?.connected) {
      throw new Error("the device disconnected while connecting");
    }

    logger.log("fully connected");
    this.status = "connected";
    return true;
  }
  /** @throws if the attempt was cancelled: by disconnect() or another attempt, or by the connection's abort signal */
  #check(attempt: number) {
    if (attempt != this.#attempt) {
      throw new ConnectionAttemptCancelled("cancelled");
    }
    if (this._checkSignalIfAborted(false)) {
      throw new ConnectionAttemptCancelled("aborted");
    }
  }
  /** an attempt that failed or was cancelled: the link is closed, unless a newer attempt is using it */
  #onAttemptFailed(attempt: number, error: unknown) {
    if (error instanceof ConnectionAttemptCancelled) {
      logger.log(`connection attempt ${error.message}`);
    } else {
      logger.error(error);
    }
    const isCurrent = attempt == this.#attempt;
    if (isCurrent || this.status == "notConnected") {
      this.#forgetCharacteristics();
      this.server?.disconnect();
    }
    if (isCurrent) {
      this.status = "notConnected";
    }
  }

  async #getServicesAndCharacteristics(attempt: number) {
    logger.log("getting services...");
    const services = (await this.server!.getPrimaryServices()) as BluetoothService[];
    this.#check(attempt);
    logger.log("got services", services.length);

    for (const service of services) {
      const serviceName = getServiceNameFromUUID(service.uuid);
      if (!serviceName) {
        // a service the SDK doesn't know about - skip it
        logger.log(`no name found for service uuid "${service.uuid}" - skipping`);
        continue;
      }
      if (ignoredServiceNames.includes(serviceName)) {
        logger.log(`skipping "${serviceName}" service`);
        continue;
      }
      service.name = serviceName;
      this.#services.set(serviceName, service);
      logger.log(`getting characteristics for "${serviceName}" service`);
      const characteristics = (await service.getCharacteristics()) as BluetoothCharacteristic[];
      this.#check(attempt);
      for (const characteristic of characteristics) {
        const characteristicName = getCharacteristicNameFromUUID(characteristic.uuid)!;
        logger.assertWithError(
          Boolean(characteristicName),
          `no name found for characteristic uuid "${characteristic.uuid}" in "${serviceName}" service`,
        );
        logger.log(`got "${characteristicName}" characteristic in "${serviceName}" service`);
        characteristic.name = characteristicName;
        this.#characteristics.set(characteristicName, characteristic);
        addEventListeners(characteristic, this.#boundBluetoothCharacteristicEventListeners);
        const characteristicProperties =
          characteristic.properties || getCharacteristicProperties(characteristicName);
        if (characteristicProperties.notify || characteristicProperties.indicate) {
          logger.log(`starting notifications for "${characteristicName}" characteristic`);
          await characteristic.startNotifications();
          this.#check(attempt);
        }
        if (characteristicProperties.read) {
          logger.log(`reading "${characteristicName}" characteristic...`);
          await characteristic.readValue();
          this.#check(attempt);
          if (isInBluefy || isInWebBLE) {
            this.#onCharacteristicValueChanged(characteristic);
          }
        }
      }
    }
  }
  /**
   * the services and characteristics, and the characteristics' listeners: whenever the connection ends or before
   * finding them again, so they're always the device's current ones (eg after a firmware update). Closing the link
   * ends their notifications. (The device's "gattserverdisconnected" listener stays while it's this connection's
   * device - see the device setter - so a disconnection is always noticed)
   */
  #forgetCharacteristics() {
    this.#characteristics.forEach((characteristic) =>
      removeEventListeners(characteristic, this.#boundBluetoothCharacteristicEventListeners),
    );
    this.#characteristics.clear();
    this.#services.clear();
  }

  #onCharacteristicvaluechanged(event: Event) {
    logger.log("oncharacteristicvaluechanged");

    const characteristic = event.target as BluetoothCharacteristic;
    this.#onCharacteristicValueChanged(characteristic);
  }

  #onCharacteristicValueChanged(characteristic: BluetoothCharacteristic) {
    logger.log("onCharacteristicValue");

    const characteristicName = characteristic.name!;
    logger.assertWithError(
      Boolean(characteristicName),
      `no name found for characteristic with uuid "${characteristic.uuid}"`,
    );

    logger.log(
      `oncharacteristicvaluechanged for "${characteristicName}" characteristic`,
    );
    const dataView = characteristic.value! as DataView<ArrayBuffer>;
    logger.assertWithError(
      dataView,
      `no data found for "${characteristicName}" characteristic`,
    );
    logger.log(
      `data for "${characteristicName}" characteristic`,
      Array.from(new Uint8Array(dataView.buffer)),
    );

    try {
      this.onCharacteristicValueChanged(characteristicName, dataView);
    } catch (error) {
      logger.error(error);
    }
  }

  async writeCharacteristic(
    characteristicName: BluetoothCharacteristicName,
    data: ArrayBuffer,
  ) {
    super.writeCharacteristic(characteristicName, data);

    const characteristic = this.#characteristics.get(characteristicName)!;
    logger.assertWithError(
      characteristic,
      `${characteristicName} characteristic not found`,
    );
    logger.log("writing characteristic", characteristic, data);
    const characteristicProperties =
      characteristic.properties ||
      getCharacteristicProperties(characteristicName);
    logger.assertWithError(
      characteristicProperties.write ||
        characteristicProperties.writeWithoutResponse,
      `characteristic doesn't have "write" or "writeWithoutResponse" properties`,
    );
    if (characteristicProperties.writeWithoutResponse) {
      logger.log("writing without response");
      await characteristic.writeValueWithoutResponse(data);
    } else {
      logger.log("writing with response");
      await characteristic.writeValueWithResponse(data);
    }
    logger.log("wrote characteristic");

    if (characteristicProperties.read && !characteristicProperties.notify) {
      logger.log("reading value after write...");
      await characteristic.readValue();
      if (isInBluefy || isInWebBLE) {
        this.#onCharacteristicValueChanged(characteristic);
      }
    }
  }

  #onGattserverdisconnected() {
    logger.log("gattserverdisconnected");
    this.#forgetCharacteristics();
    this.status = "notConnected";
  }

  remove() {
    super.remove();
    this.device = undefined;
  }
}

export default WebBluetoothConnectionManager;
