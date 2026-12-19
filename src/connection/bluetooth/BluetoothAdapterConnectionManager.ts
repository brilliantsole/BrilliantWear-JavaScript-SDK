import { createConsole } from "../../utils/Console.ts";
import BluetoothConnectionManager from "./BluetoothConnectionManager.ts";
import {
  BluetoothCharacteristicName,
  getCharacteristicNameFromUUID,
  getCharacteristicProperties,
  getServiceNameFromUUID,
  ignoredServiceNames,
} from "./bluetoothUUIDs.ts";
import { ConnectionManagerConnectOptions } from "../BaseConnectionManager.ts";
import { FirmwareUpdateType } from "../../firmware/dfu/DfuTypes.ts";
import type { BluetoothAdapter, BluetoothAdapterCharacteristic } from "../../scanner/adapter/BluetoothAdapter.ts";

const _console = createConsole("BluetoothAdapterConnectionManager", { log: false });

/** what the connection manager needs from its scanner (BluetoothAdapterScanner) */
export interface BluetoothAdapterConnectionManagerScanner {
  readonly adapter: BluetoothAdapter;
  /** runs `operation` once the ones before it are done (one Bluetooth call at a time) */
  _queue<T>(operation: () => Promise<T>): Promise<T>;
  /** the device was connected to: remembered for next time */
  _onConnected(connectionManager: BluetoothAdapterConnectionManager): void;
  /** the name the device advertised, if it was discovered */
  _getAdvertisedName(deviceId: string): string | undefined;
}

// the MTU asked for after connecting (where the adapter can): the largest BLE allows
const requestedMtu = 517;
// the characteristics a device needs (the rest are optional, e.g. OTA or the firmware's own update characteristics)
const requiredCharacteristicNames: BluetoothCharacteristicName[] = ["rx", "tx"];

interface FoundCharacteristic {
  service: string;
  uuid: string;
  properties: NonNullable<BluetoothAdapterCharacteristic["properties"]>;
}

/** A device connected to through a BluetoothAdapter (see BluetoothAdapterScanner) */
class BluetoothAdapterConnectionManager extends BluetoothConnectionManager {
  #scanner: BluetoothAdapterConnectionManagerScanner;
  #deviceId: string;
  get bluetoothId() {
    return this.#deviceId;
  }
  get #adapter() {
    return this.#scanner.adapter;
  }
  #queue<T>(operation: () => Promise<T>) {
    return this.#scanner._queue(operation);
  }

  constructor(scanner: BluetoothAdapterConnectionManagerScanner, deviceId: string) {
    super();
    this.#scanner = scanner;
    this.#deviceId = deviceId;
  }

  get advertisedName() {
    return this.#scanner._getAdvertisedName(this.#deviceId);
  }

  #characteristics: Map<BluetoothCharacteristicName, FoundCharacteristic> = new Map();
  protected hasCharacteristic(characteristicName: BluetoothCharacteristicName) {
    return this.#characteristics.has(characteristicName);
  }

  // Nordic DFU needs a connection to the bootloader (another device): not done through an adapter (yet)
  get firmwareUpdateTypes() {
    return super.firmwareUpdateTypes.filter(
      (firmwareUpdateType: FirmwareUpdateType) => firmwareUpdateType != "dfu" && firmwareUpdateType != "legacyDfu",
    );
  }

  // whether the link is up (the status is "connecting" while the characteristics are set up)
  #isLinked = false;
  #onDisconnect = () => {
    _console.log("disconnected", this.#deviceId);
    this.#isLinked = false;
    this.#characteristics.clear();
    if (this.status != "notConnected") {
      this.status = "notConnected";
    }
  };

  async connect(options?: ConnectionManagerConnectOptions) {
    const canConnect = await super.connect(options);
    if (!canConnect) {
      return false;
    }
    return this.#connect();
  }

  // ever connected (so it can reconnect without scanning first)
  #didConnect = false;
  get canReconnect() {
    return this.#didConnect && !this.#isLinked;
  }
  async reconnect() {
    const canContinue = await super.reconnect();
    if (!canContinue) {
      return false;
    }
    return this.#connect();
  }

  async #connect() {
    const deviceId = this.#deviceId;
    try {
      await this.#queue(() => this.#adapter.connect(deviceId, this.#onDisconnect));
      this.#isLinked = true;
      if (this._checkSignalIfAborted()) {
        return false;
      }
      if (this.#adapter.requestMtu) {
        try {
          const mtu = await this.#queue(() => this.#adapter.requestMtu!(deviceId, requestedMtu));
          _console.log("mtu", mtu);
        } catch (error) {
          // (e.g. iOS: negotiated by the system)
          _console.log("couldn't request the mtu", error);
        }
        if (this._checkSignalIfAborted()) {
          return false;
        }
      }
      if (!(await this.#setUpCharacteristics())) {
        return false;
      }
      this.#didConnect = true;
      this.isInRange = true;
      this.status = "connected";
      this.#scanner._onConnected(this);
      return true;
    } catch (error) {
      _console.error(`couldn't connect to "${deviceId}"`, error);
      this.isInRange = false;
      await this.#disconnectLink();
      if (this.status != "notConnected") {
        this.status = "notConnected";
      }
      return false;
    }
  }

  /** finds the device's characteristics, starts their notifications and reads them: false if it couldn't */
  async #setUpCharacteristics() {
    const deviceId = this.#deviceId;
    this.#characteristics.clear();
    const services = await this.#queue(() => this.#adapter.getServices(deviceId));
    if (this._checkSignalIfAborted()) {
      return false;
    }
    for (const service of services) {
      const serviceName = getServiceNameFromUUID(service.uuid);
      if (!serviceName || ignoredServiceNames.includes(serviceName)) {
        continue;
      }
      for (const characteristic of service.characteristics) {
        const characteristicName = getCharacteristicNameFromUUID(characteristic.uuid);
        if (!characteristicName) {
          _console.log(`skipping unknown characteristic "${characteristic.uuid}" in "${serviceName}" service`);
          continue;
        }
        const properties = characteristic.properties ?? getCharacteristicProperties(characteristicName);
        this.#characteristics.set(characteristicName, { service: service.uuid, uuid: characteristic.uuid, properties });

        if (properties.notify || properties.indicate) {
          await this.#queue(() =>
            this.#adapter.startNotifications(deviceId, service.uuid, characteristic.uuid, (value) =>
              this.#onValue(characteristicName, value),
            ),
          );
          if (this._checkSignalIfAborted()) {
            return false;
          }
        }
        if (properties.read) {
          const value = await this.#queue(() => this.#adapter.read(deviceId, service.uuid, characteristic.uuid));
          if (this._checkSignalIfAborted()) {
            return false;
          }
          this.#onValue(characteristicName, value);
        }
      }
    }

    const missing = requiredCharacteristicNames.filter((name) => !this.#characteristics.has(name));
    if (missing.length > 0) {
      throw Error(`missing characteristics: ${missing.join(", ")}`);
    }
    return true;
  }

  #onValue(characteristicName: BluetoothCharacteristicName, value: DataView) {
    // (a copy of just its bytes: some libraries reuse or offset their buffers)
    const dataView = new DataView(
      value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength),
    ) as DataView<ArrayBuffer>;
    try {
      this.onCharacteristicValueChanged(characteristicName, dataView);
    } catch (error) {
      _console.error(error);
    }
  }

  async writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer) {
    super.writeCharacteristic(characteristicName, data);
    const characteristic = this.#characteristics.get(characteristicName);
    _console.assertWithError(characteristic, `no "${characteristicName}" characteristic`);
    const { service, uuid, properties } = characteristic!;
    const deviceId = this.#deviceId;
    await this.#queue(() =>
      this.#adapter.write(deviceId, service, uuid, new DataView(data), !properties.writeWithoutResponse),
    );
    // (a characteristic that's read but not notified: its new value)
    if (properties.read && !properties.notify && !properties.indicate) {
      const value = await this.#queue(() => this.#adapter.read(deviceId, service, uuid));
      this.#onValue(characteristicName, value);
    }
  }

  async disconnect() {
    const canContinue = await super.disconnect();
    if (!canContinue) {
      return false;
    }
    await this.#disconnectLink();
    this.#onDisconnect();
    return true;
  }
  async #disconnectLink() {
    if (!this.#isLinked) {
      return;
    }
    try {
      await this.#queue(() => this.#adapter.disconnect(this.#deviceId));
    } catch (error) {
      _console.warn(`couldn't disconnect from "${this.#deviceId}"`, error);
    }
    this.#isLinked = false;
  }
}

export default BluetoothAdapterConnectionManager;
