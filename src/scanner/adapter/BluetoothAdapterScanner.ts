import BaseScanner from "../BaseScanner.ts";
import Device from "../../Device.ts";
import { createLogger } from "../../utils/Logger.ts";
import { serviceUUIDs } from "../../connection/bluetooth/bluetoothUUIDs.ts";
import BluetoothAdapterConnectionManager from "../../connection/bluetooth/BluetoothAdapterConnectionManager.ts";
import type { BluetoothAdapter, BluetoothAdapterScanResult } from "./BluetoothAdapter.ts";

const logger = createLogger("BluetoothAdapterScanner", { log: false });

// how often Bluetooth being on is checked, for adapters without onEnabledChange
const enabledCheckInterval = 3000;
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

  /** @param start whether to start the adapter now (otherwise when it's first used: see Node's scanner) */
  constructor(adapter: BluetoothAdapter, { start = true } = {}) {
    super();
    this.#adapter = adapter;
    if (start) {
      this.#start();
    }
  }

  // set up (initialized, and whether Bluetooth is on): the adapter starts when it's first used
  #ready?: Promise<void>;
  get ready() {
    return this.#start();
  }
  #start() {
    this.#ready ??= this.#initialize();
    return this.#ready;
  }
  /** @internal whether the adapter has started */
  get _isStarted() {
    return Boolean(this.#ready);
  }
  /** @internal another adapter, before this one has started (see useBluetoothAdapter) */
  _setAdapter(adapter: BluetoothAdapter) {
    logger.assertWithError(!this._isStarted, "the Bluetooth adapter has already started");
    this.#adapter = adapter;
  }
  get isScanningAvailable() {
    this.#start();
    return super.isScanningAvailable;
  }
  /** whether it's started: initialized, and knows whether Bluetooth is on */
  #isReady = false;
  async #initialize() {
    try {
      await this.#adapter.initialize?.();
    } catch (error) {
      logger.error(`couldn't initialize the "${this.#adapter.name ?? "Bluetooth"}" adapter`, error);
      this.#isReady = true;
      return;
    }
    if (this.#adapter.onEnabledChange) {
      await this.#adapter.onEnabledChange((enabled) => this.#onEnabled(enabled));
    } else {
      setInterval(() => this.#checkEnabled(), enabledCheckInterval);
    }
    await this.#checkEnabled();
    this.#isReady = true;
  }
  async #checkEnabled() {
    try {
      this.#onEnabled(await this.#adapter.isEnabled());
    } catch (error) {
      logger.warn("couldn't check whether Bluetooth is on", error);
      this.#onEnabled(false);
    }
  }
  #onEnabled(enabled: boolean) {
    logger.log({ enabled });
    if (!enabled) {
      this._isScanning = false;
    }
    this._isScanningAvailable = enabled;
  }

  // ONE CALL AT A TIME

  #lastOperation: Promise<unknown> = Promise.resolve();
  /** @internal runs `operation` once the ones before it are done (some libraries fail on overlapping calls) */
  _queue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.#lastOperation.then(operation, operation);
    this.#lastOperation = result.catch(() => {});
    return result;
  }

  // SCANNING

  startScan() {
    this.#start();
    // (eg a package that isn't installed: the error says what to install)
    const unavailableError = this.#adapter.unavailableError?.();
    if (unavailableError) {
      throw unavailableError;
    }
    if (!this.#isReady) {
      // (still starting, eg just after loading the SDK: it scans once it knows Bluetooth is on)
      logger.log("scanning once the adapter has started");
      this.#ready!.then(() => {
        if (this.isScanningAvailable && !this.isScanning) {
          this.startScan();
        }
      });
      return true;
    }
    if (!super.startScan()) {
      return false;
    }
    // (scanning from now: back to not scanning if the adapter couldn't)
    this._isScanning = true;
    this._queue(() =>
      this.#adapter.startScan(serviceUUIDs as string[], (result) => this.#onScanResult(result)),
    ).catch((error) => {
      logger.error("couldn't start scanning", error);
      this._isScanning = false;
    });
    return true;
  }
  stopScan() {
    if (!super.stopScan()) {
      return false;
    }
    this._isScanning = false;
    this._queue(() => this.#adapter.stopScan()).catch((error) => logger.warn("couldn't stop scanning", error));
    return true;
  }

  // RESET
  get canReset() {
    return Boolean(this.#adapter.reset);
  }
  reset() {
    super.reset();
    this.#adapter.reset?.();
  }

  #advertisedNames: Map<string, string> = new Map();
  /** @internal */
  _getAdvertisedName(deviceId: string) {
    return this.#advertisedNames.get(deviceId);
  }
  #onScanResult(result: BluetoothAdapterScanResult) {
    logger.log("scan result", result);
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

  /** @internal (for the SDK's own classes) */
  _createConnectionManager(bluetoothId: string) {
    this.#start();
    return new BluetoothAdapterConnectionManager(this, bluetoothId);
  }
}

let scanner: BluetoothAdapterScanner | undefined;
/** whether the scanner is the platform's own (Node's noble), so useBluetoothAdapter can choose another adapter */
let isPlatformScanner = false;
/**
 * @internal the platform's Bluetooth scanner (Node: noble), started when it's first used: until then,
 * useBluetoothAdapter can give it another adapter
 */
function _usePlatformBluetoothAdapter(adapter: BluetoothAdapter) {
  scanner = new BluetoothAdapterScanner(adapter, { start: false });
  isPlatformScanner = true;
  return scanner;
}
/**
 * Scans for and connects to devices with a Bluetooth library the SDK doesn't use directly, e.g. in a Capacitor app:
 *
 *     BW.useBluetoothAdapter(BW.capacitorCommunityAdapter(BleClient));
 *
 * Creates the scanner (BluetoothAdapterScanner) once, and returns it. It's one of ScannerManager's scanners, like the
 * others: scan with it, and connect to its discovered devices. Calling it again with another adapter throws.
 *
 * In Node, it's Node's Bluetooth scanner (with noble: see nobleAdapter) that gets the adapter, eg noble with other
 * bindings - before Bluetooth is first used
 */
function useBluetoothAdapter(adapter: BluetoothAdapter) {
  if (scanner && isPlatformScanner && scanner.adapter != adapter) {
    logger.assertWithError(
      !scanner._isStarted,
      `Bluetooth has already started with the "${scanner.adapter.name ?? "default"}" adapter: call useBluetoothAdapter before using Bluetooth (eg right after loading the SDK)`,
    );
    scanner._setAdapter(adapter);
    isPlatformScanner = false;
    return scanner;
  }
  if (scanner) {
    logger.assertWithError(
      scanner.adapter == adapter,
      `already using the "${scanner.adapter.name ?? "other"}" Bluetooth adapter`,
    );
    return scanner;
  }
  scanner = new BluetoothAdapterScanner(adapter);
  return scanner;
}

// (a device that switches to Bluetooth without having had a Bluetooth connection gets one through the adapter)
Device._createAdapterConnectionManager = (bluetoothId) => scanner?._createConnectionManager(bluetoothId);

export { BluetoothAdapterScanner, useBluetoothAdapter, _usePlatformBluetoothAdapter };
