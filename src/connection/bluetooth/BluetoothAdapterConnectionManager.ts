import { createLogger } from "../../utils/Logger.ts";
import BluetoothConnectionManager from "./BluetoothConnectionManager.ts";
import {
  BluetoothCharacteristicName,
  getCharacteristicNameFromUUID,
  getCharacteristicProperties,
  getServiceNameFromUUID,
  ignoredServiceNames,
} from "./bluetoothUUIDs.ts";
import { ConnectionManagerConnectOptions } from "../BaseConnectionManager.ts";
import { DfuType, FirmwareUpdateType } from "../../firmware/dfu/DfuTypes.ts";
import type { BluetoothAdapter, BluetoothAdapterCharacteristic } from "../../scanner/adapter/BluetoothAdapter.ts";

const logger = createLogger("BluetoothAdapterConnectionManager", { log: false });

/** (thrown inside a connection attempt that's been cancelled, to stop it) */
class ConnectionAttemptCancelled extends Error {}

/** what the connection manager needs from its scanner (BluetoothAdapterScanner) */
export interface BluetoothAdapterConnectionManagerScanner {
  readonly adapter: BluetoothAdapter;
  readonly isScanning: boolean;
  startScan(): unknown;
  stopScan(): unknown;
  /** @internal runs `operation` once the ones before it are done (one Bluetooth call at a time) */
  _queue<T>(operation: () => Promise<T>): Promise<T>;
  /** @internal the name the device advertised, if it was discovered */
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

  // Nordic DFU needs a connection to the bootloader (another device): only through adapters that can make one
  get firmwareUpdateTypes() {
    if (this.#adapter.createDfuTransport) {
      return super.firmwareUpdateTypes;
    }
    return super.firmwareUpdateTypes.filter(
      (firmwareUpdateType: FirmwareUpdateType) => firmwareUpdateType != "dfu" && firmwareUpdateType != "legacyDfu",
    );
  }
  createDfuTransport(type: DfuType) {
    return this.#adapter.createDfuTransport?.(type, this.#deviceId, this.#scanner);
  }

  // whether the link is up (the status is "connecting" while the characteristics are set up)
  #isLinked = false;
  #onDisconnect = () => {
    logger.log("disconnected", this.#deviceId);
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

  /**
   * Each connection attempt's number: disconnect() and a new attempt change it, so an attempt that's no longer the
   * current one stops at its next step (see #check)
   */
  #attempt = 0;
  /** @throws if the attempt was cancelled: by disconnect() or another attempt, or by the connection's abort signal */
  #check(attempt: number) {
    if (attempt != this.#attempt) {
      throw new ConnectionAttemptCancelled("cancelled");
    }
    if (this._checkSignalIfAborted(false)) {
      throw new ConnectionAttemptCancelled("aborted");
    }
  }

  async #connect() {
    const deviceId = this.#deviceId;
    const attempt = ++this.#attempt;
    try {
      try {
        await this.#queue(() => this.#adapter.connect(deviceId, this.#onDisconnect));
      } catch (error) {
        this.isInRange = false;
        throw error;
      }
      this.#isLinked = true;
      this.isInRange = true;
      this.#check(attempt);
      if (this.#adapter.requestMtu) {
        try {
          const mtu = await this.#queue(() => this.#adapter.requestMtu!(deviceId, requestedMtu));
          logger.log("mtu", mtu);
        } catch (error) {
          // (e.g. iOS: negotiated by the system)
          logger.log("couldn't request the mtu", error);
        }
        this.#check(attempt);
      }
      await this.#setUpCharacteristics(attempt);
      this.#check(attempt);
      this.#didConnect = true;
      this.status = "connected";
      return true;
    } catch (error) {
      if (error instanceof ConnectionAttemptCancelled) {
        logger.log(`connection attempt ${error.message}`);
      } else {
        logger.error(`couldn't connect to "${deviceId}"`, error);
      }
      // (the link is closed, unless a newer attempt is using it)
      const isCurrent = attempt == this.#attempt;
      if (isCurrent || this.status == "notConnected") {
        await this.#disconnectLink();
      }
      if (isCurrent && this.status != "notConnected") {
        this.status = "notConnected";
      }
      return false;
    }
  }

  /** finds the device's characteristics, starts their notifications and reads them */
  async #setUpCharacteristics(attempt: number) {
    const deviceId = this.#deviceId;
    this.#characteristics.clear();
    const services = await this.#queue(() => this.#adapter.getServices(deviceId));
    this.#check(attempt);
    for (const service of services) {
      const serviceName = getServiceNameFromUUID(service.uuid);
      if (!serviceName || ignoredServiceNames.includes(serviceName)) {
        continue;
      }
      for (const characteristic of service.characteristics) {
        const characteristicName = getCharacteristicNameFromUUID(characteristic.uuid);
        if (!characteristicName) {
          logger.log(`skipping unknown characteristic "${characteristic.uuid}" in "${serviceName}" service`);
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
          this.#check(attempt);
        }
        if (properties.read) {
          const value = await this.#queue(() => this.#adapter.read(deviceId, service.uuid, characteristic.uuid));
          this.#check(attempt);
          this.#onValue(characteristicName, value);
        }
      }
    }

    const missing = requiredCharacteristicNames.filter((name) => !this.#characteristics.has(name));
    if (missing.length > 0) {
      throw Error(`missing characteristics: ${missing.join(", ")}`);
    }
  }

  #onValue(characteristicName: BluetoothCharacteristicName, value: DataView) {
    // (a copy of just its bytes: some libraries reuse or offset their buffers)
    const dataView = new DataView(
      value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength),
    ) as DataView<ArrayBuffer>;
    try {
      this.onCharacteristicValueChanged(characteristicName, dataView);
    } catch (error) {
      logger.error(error);
    }
  }

  async writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer) {
    super.writeCharacteristic(characteristicName, data);
    const characteristic = this.#characteristics.get(characteristicName);
    logger.assertWithError(characteristic, `no "${characteristicName}" characteristic`);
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
    // (an attempt in progress stops at its next step)
    this.#attempt++;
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
      logger.warn(`couldn't disconnect from "${this.#deviceId}"`, error);
    }
    this.#isLinked = false;
  }
}

export default BluetoothAdapterConnectionManager;
