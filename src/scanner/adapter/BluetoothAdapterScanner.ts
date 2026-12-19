import BaseScanner from "../BaseScanner.ts";
import { createConsole } from "../../utils/Console.ts";
import { serviceUUIDs } from "../../connection/bluetooth/bluetoothUUIDs.ts";
import BluetoothAdapterConnectionManager from "../../connection/bluetooth/BluetoothAdapterConnectionManager.ts";
import type { BluetoothAdapter, BluetoothAdapterScanResult } from "./BluetoothAdapter.ts";
import type { DeviceType } from "../../InformationManager.ts";

const _console = createConsole("BluetoothAdapterScanner", { log: false });

// how often Bluetooth being on is checked, for adapters without onEnabledChange
const enabledCheckInterval = 3000;
// where the devices connected to are remembered (for getKnownDevices)
const storageKey = "BW.BluetoothAdapterScanner.devices";

interface RememberedDevice {
  bluetoothId: string;
  name?: string;
  type?: DeviceType;
}

/**
 * Scans for and connects to devices through a BluetoothAdapter: a Bluetooth library the SDK doesn't use directly (e.g.
 * a Capacitor plugin). Created with useBluetoothAdapter: there's one, like the other scanners
 */
class BluetoothAdapterScanner extends BaseScanner {
  readonly connectionType = "bluetooth";

  #adapter: BluetoothAdapter;
  get adapter() {
    return this.#adapter;
  }

  constructor(adapter: BluetoothAdapter) {
    super();
    this.#adapter = adapter;
    this.#ready = this.#initialize();
  }

  // set up (initialized, and whether Bluetooth is on)
  #ready: Promise<void>;
  get ready() {
    return this.#ready;
  }
  async #initialize() {
    try {
      await this.#adapter.initialize?.();
    } catch (error) {
      _console.error(`couldn't initialize the "${this.#adapter.name ?? "Bluetooth"}" adapter`, error);
      return;
    }
    if (this.#adapter.onEnabledChange) {
      await this.#adapter.onEnabledChange((enabled) => this.#onEnabled(enabled));
    } else {
      setInterval(() => this.#checkEnabled(), enabledCheckInterval);
    }
    await this.#checkEnabled();
    await this.#loadKnownDevices();
  }
  async #checkEnabled() {
    try {
      this.#onEnabled(await this.#adapter.isEnabled());
    } catch (error) {
      _console.warn("couldn't check whether Bluetooth is on", error);
      this.#onEnabled(false);
    }
  }
  #onEnabled(enabled: boolean) {
    _console.log({ enabled });
    if (!enabled) {
      this._isScanning = false;
    }
    this._isScanningAvailable = enabled;
  }

  // ONE CALL AT A TIME

  #lastOperation: Promise<unknown> = Promise.resolve();
  /** @private runs `operation` once the ones before it are done (some libraries fail on overlapping calls) */
  _queue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.#lastOperation.then(operation, operation);
    this.#lastOperation = result.catch(() => {});
    return result;
  }

  // SCANNING

  startScan() {
    if (!super.startScan()) {
      return false;
    }
    // (scanning from now: back to not scanning if the adapter couldn't)
    this._isScanning = true;
    this._queue(() =>
      this.#adapter.startScan(serviceUUIDs as string[], (result) => this.#onScanResult(result)),
    ).catch((error) => {
      _console.error("couldn't start scanning", error);
      this._isScanning = false;
    });
    return true;
  }
  stopScan() {
    if (!super.stopScan()) {
      return false;
    }
    this._isScanning = false;
    this._queue(() => this.#adapter.stopScan()).catch((error) => _console.warn("couldn't stop scanning", error));
    return true;
  }

  #advertisedNames: Map<string, string> = new Map();
  /** @private */
  _getAdvertisedName(deviceId: string) {
    return this.#advertisedNames.get(deviceId);
  }
  #onScanResult(result: BluetoothAdapterScanResult) {
    _console.log("scan result", result);
    const { deviceId, name, rssi, manufacturerData } = result;
    if (name) {
      this.#advertisedNames.set(deviceId, name);
    }
    if (!manufacturerData) {
      return; // (how the device says what it is)
    }
    // (a copy of just its bytes)
    const dataView = new DataView(
      manufacturerData.buffer.slice(manufacturerData.byteOffset, manufacturerData.byteOffset + manufacturerData.byteLength),
    );
    this._onDiscoveredDevice({
      bluetoothId: deviceId,
      name: name ?? this.#advertisedNames.get(deviceId) ?? "",
      rssi: rssi ?? 0,
      ...this._parseManufacturerData(dataView),
    } as Parameters<BaseScanner["_onDiscoveredDevice"]>[0]);
  }

  _createConnectionManager(bluetoothId: string) {
    return new BluetoothAdapterConnectionManager(this, bluetoothId);
  }

  // DEVICES CONNECTED TO BEFORE
  // (connectable again without scanning, where the adapter has getKnownDevices)

  get #storage() {
    try {
      return globalThis.localStorage as Storage | undefined;
    } catch {
      return undefined;
    }
  }
  #loadRememberedDevices(): RememberedDevice[] {
    try {
      return JSON.parse(this.#storage?.getItem(storageKey) ?? "[]");
    } catch {
      return [];
    }
  }
  /** @private */
  _onConnected(connectionManager: BluetoothAdapterConnectionManager) {
    const { bluetoothId } = connectionManager;
    const discoveredDevice = this.discoveredDevices[bluetoothId];
    const devices = this.#loadRememberedDevices().filter((device) => device.bluetoothId != bluetoothId);
    devices.push({
      bluetoothId,
      name: discoveredDevice?.name ?? connectionManager.advertisedName,
      type: discoveredDevice?.deviceType,
    });
    try {
      this.#storage?.setItem(storageKey, JSON.stringify(devices));
    } catch (error) {
      _console.warn("couldn't remember the device", error);
    }
  }
  async #loadKnownDevices() {
    if (!this.#adapter.getKnownDevices) {
      return;
    }
    const devices = this.#loadRememberedDevices();
    if (devices.length == 0) {
      return;
    }
    try {
      const knownDevices = await this._queue(() =>
        this.#adapter.getKnownDevices!(devices.map((device) => device.bluetoothId)),
      );
      knownDevices.forEach(({ deviceId, name }) => {
        const device = devices.find((device) => device.bluetoothId == deviceId);
        if (!device?.type) {
          return;
        }
        this._onDiscoveredDevice({
          bluetoothId: deviceId,
          name: name ?? device.name ?? "",
          deviceType: device.type,
          rssi: 0,
        });
      });
    } catch (error) {
      _console.warn("couldn't get the devices connected to before", error);
    }
  }
}

let scanner: BluetoothAdapterScanner | undefined;
/**
 * Scans for and connects to devices with a Bluetooth library the SDK doesn't use directly, e.g. in a Capacitor app:
 *
 *     BW.useBluetoothAdapter(BW.capacitorCommunityAdapter(BleClient));
 *
 * Creates the scanner (BluetoothAdapterScanner) once, and returns it. It's one of ScannerManager's scanners, like the
 * others: scan with it, and connect to its discovered devices. Calling it again with another adapter throws
 */
function useBluetoothAdapter(adapter: BluetoothAdapter) {
  if (scanner) {
    _console.assertWithError(
      scanner.adapter == adapter,
      `already using the "${scanner.adapter.name ?? "other"}" Bluetooth adapter`,
    );
    return scanner;
  }
  scanner = new BluetoothAdapterScanner(adapter);
  return scanner;
}

export { BluetoothAdapterScanner, useBluetoothAdapter };
