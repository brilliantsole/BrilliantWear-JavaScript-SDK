import { createConsole } from "../../utils/Console.ts";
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

const _console = createConsole("WebBluetoothConnectionManager", { log: false });

type WebBluetoothInterface = webbluetooth.Bluetooth | Bluetooth;
var bluetooth: WebBluetoothInterface | undefined;


import type * as webbluetooth from "webbluetooth";
import type { ConnectionManagerConnectOptions } from "../BaseConnectionManager.ts";
// (navigator.bluetooth in the browser, the optional webbluetooth package in Node)
import {
  bluetooth as platformBluetooth,
  bluetoothUnavailableError,
} from "#platform/bluetooth";
bluetooth = platformBluetooth;

class weirdRollupFix {}

export interface BluetoothService extends BluetoothRemoteGATTService {
  name?: BluetoothServiceName;
}
export interface BluetoothCharacteristic extends BluetoothRemoteGATTCharacteristic {
  name?: BluetoothCharacteristicName;
}

class WebBluetoothConnectionManager extends BluetoothConnectionManager {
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
        _console.log("tried to assign the same BluetoothDevice");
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

    _console.log("set device", newDevice);

    if (this.#device) {
      this.deviceMap.delete(this.#device);
    }
    this.#device = newDevice;
    if (this.#device) {
      this.deviceMap.set(this.#device, this);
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

  async connect(options?: ConnectionManagerConnectOptions) {
    if (!this.device && !bluetooth) {
      throw bluetoothUnavailableError();
    }
    const canContinue = super.connect(options);
    if (!canContinue) {
      return false;
    }

    try {
      let device = this.device;
      if (!device) {
        device = await bluetooth!.requestDevice({
          filters: [{ services: serviceUUIDs }],
          optionalServices: isInBrowser ? optionalServiceUUIDs : [],
        });
        _console.log("got BluetoothDevice", device);

        const existingConnectionManager = this.deviceMap.get(device);
        if (existingConnectionManager) {
          _console.log("existingConnectionManager", existingConnectionManager);
          if (existingConnectionManager.isConnected) {
            _console.log("device is already connected");
            return false;
          }

          if (
            existingConnectionManager.canReconnect &&
            this._useAvailableDevce
          ) {
            _console.log("connecting to existing available device");
            await existingConnectionManager.reconnect();
            return false;
          }
        }
        this.device = device;
      }
      if (this._checkSignalIfAborted()) {
        return false;
      }

      _console.log("connecting to device...");
      const server = await this.server!.connect();
      _console.log(`connected to device? ${server.connected}`);

      if (this._checkSignalIfAborted()) {
        return false;
      }

      await this.#getServicesAndCharacteristics();
      if (this._checkSignalIfAborted()) {
        return false;
      }

      _console.log("fully connected");

      this.deviceMap.set(this.#device!, this);

      this.isInRange = true;
      this.status = "connected";

      return true;
    } catch (error) {
      _console.error(error);
      this.status = "notConnected";
      this.server?.disconnect();
      this.device = undefined;
      return false;
    }
  }
  async #getServicesAndCharacteristics() {
    this.#removeEventListeners();

    _console.log("getting services...");
    const services = await this.server!.getPrimaryServices();
    _console.log("got services", services.length);
    //const service = await this.server!.getPrimaryService("8d53dc1d-1db7-4cd3-868b-8a527460aa84");

    if (this._checkSignalIfAborted()) {
      return;
    }

    _console.log("getting characteristics...");
    for (const serviceIndex in services) {
      const service = services[serviceIndex] as BluetoothService;
      _console.log({ service });
      const serviceName = getServiceNameFromUUID(service.uuid)!;
      if (!serviceName) {
        // a service the SDK doesn't know about - skip it
        _console.log(`no name found for service uuid "${service.uuid}" - skipping`);
        continue;
      }
      _console.log(`got "${serviceName}" service`);
      if (ignoredServiceNames.includes(serviceName)) {
        _console.log(`skipping "${serviceName}" service`);
        continue;
      }
      service.name = serviceName;
      this.#services.set(serviceName, service);
      _console.log(`getting characteristics for "${serviceName}" service`);
      const characteristics = await service.getCharacteristics();
      if (this._checkSignalIfAborted()) {
        return;
      }
      _console.log(`got characteristics for "${serviceName}" service`);
      for (const characteristicIndex in characteristics) {
        const characteristic = characteristics[
          characteristicIndex
        ] as BluetoothCharacteristic;
        _console.log({ characteristic });
        const characteristicName = getCharacteristicNameFromUUID(
          characteristic.uuid,
        )!;
        _console.assertWithError(
          Boolean(characteristicName),
          `no name found for characteristic uuid "${characteristic.uuid}" in "${serviceName}" service`,
        );
        _console.log(
          `got "${characteristicName}" characteristic in "${serviceName}" service`,
        );
        characteristic.name = characteristicName;
        this.#characteristics.set(characteristicName, characteristic);
        addEventListeners(
          characteristic,
          this.#boundBluetoothCharacteristicEventListeners,
        );
        const characteristicProperties =
          characteristic.properties ||
          getCharacteristicProperties(characteristicName);
        if (characteristicProperties.notify || characteristicProperties.indicate) {
          _console.log(
            `starting notifications for "${characteristicName}" characteristic`,
          );
          await characteristic.startNotifications();
          if (this._checkSignalIfAborted()) {
            return;
          }
        }
        if (characteristicProperties.read) {
          _console.log(`reading "${characteristicName}" characteristic...`);
          await characteristic.readValue();
          if (this._checkSignalIfAborted()) {
            return;
          }
          if (isInBluefy || isInWebBLE) {
            this.#onCharacteristicValueChanged(characteristic);
          }
        }
      }
    }
  }
  /**
   * the characteristics' listeners and notifications. (The device's "gattserverdisconnected" listener stays while it's
   * this connection's device - see the device setter - so a disconnection is always noticed)
   */
  async #removeEventListeners() {
    const promises = Array.from(this.#characteristics.keys()).map(
      (characteristicName) => {
        const characteristic = this.#characteristics.get(characteristicName)!;
        removeEventListeners(
          characteristic,
          this.#boundBluetoothCharacteristicEventListeners,
        );
        const characteristicProperties =
          characteristic.properties ||
          getCharacteristicProperties(characteristicName);
        if (characteristicProperties.notify || characteristicProperties.indicate) {
          _console.log(
            `stopping notifications for "${characteristicName}" characteristic`,
          );
          return characteristic.stopNotifications();
        }
      },
    );

    return Promise.allSettled(promises);
  }
  async disconnect() {
    const canContinue = await super.disconnect();
    if (!canContinue) {
      return false;
    }
    await this.#removeEventListeners();
    this.server?.disconnect();
    this.status = "notConnected";
    return true;
  }

  #onCharacteristicvaluechanged(event: Event) {
    _console.log("oncharacteristicvaluechanged");

    const characteristic = event.target as BluetoothCharacteristic;
    this.#onCharacteristicValueChanged(characteristic);
  }

  #onCharacteristicValueChanged(characteristic: BluetoothCharacteristic) {
    _console.log("onCharacteristicValue");

    const characteristicName = characteristic.name!;
    _console.assertWithError(
      Boolean(characteristicName),
      `no name found for characteristic with uuid "${characteristic.uuid}"`,
    );

    _console.log(
      `oncharacteristicvaluechanged for "${characteristicName}" characteristic`,
    );
    const dataView = characteristic.value! as DataView<ArrayBuffer>;
    _console.assertWithError(
      dataView,
      `no data found for "${characteristicName}" characteristic`,
    );
    _console.log(
      `data for "${characteristicName}" characteristic`,
      Array.from(new Uint8Array(dataView.buffer)),
    );

    try {
      this.onCharacteristicValueChanged(characteristicName, dataView);
    } catch (error) {
      _console.error(error);
    }
  }

  async writeCharacteristic(
    characteristicName: BluetoothCharacteristicName,
    data: ArrayBuffer,
  ) {
    super.writeCharacteristic(characteristicName, data);

    const characteristic = this.#characteristics.get(characteristicName)!;
    _console.assertWithError(
      characteristic,
      `${characteristicName} characteristic not found`,
    );
    _console.log("writing characteristic", characteristic, data);
    const characteristicProperties =
      characteristic.properties ||
      getCharacteristicProperties(characteristicName);
    _console.assertWithError(
      characteristicProperties.write ||
        characteristicProperties.writeWithoutResponse,
      `characteristic doesn't have "write" or "writeWithoutResponse" properties`,
    );
    if (characteristicProperties.writeWithoutResponse) {
      _console.log("writing without response");
      await characteristic.writeValueWithoutResponse(data);
    } else {
      _console.log("writing with response");
      await characteristic.writeValueWithResponse(data);
    }
    _console.log("wrote characteristic");

    if (characteristicProperties.read && !characteristicProperties.notify) {
      _console.log("reading value after write...");
      await characteristic.readValue();
      if (isInBluefy || isInWebBLE) {
        this.#onCharacteristicValueChanged(characteristic);
      }
    }
  }

  #onGattserverdisconnected() {
    _console.log("gattserverdisconnected");
    this.status = "notConnected";
  }

  /**
   * a device chosen before, not connected now. Whether it's in range is only known by trying (isInRange: the last
   * attempt's result), so it doesn't stop reconnecting: the device may come back in range
   */
  get canReconnect() {
    return Boolean(this.server && !this.server.connected);
  }
  async reconnect() {
    const canContinue = await super.reconnect();
    if (!canContinue) {
      return false;
    }
    try {
      await this.server!.connect();
    } catch (error) {
      _console.error(error);
      this.isInRange = false;
      this.status = "notConnected";
      return false;
    }

    if (this.isConnected) {
      _console.log("successfully reconnected!");
      this.isInRange = true;
      await this.#getServicesAndCharacteristics();
      this.status = "connected";
      return true;
    } else {
      _console.log("unable to reconnect");
      this.status = "notConnected";
      return false;
    }
  }

  remove() {
    super.remove();
    this.device = undefined;
  }
}

export default WebBluetoothConnectionManager;
