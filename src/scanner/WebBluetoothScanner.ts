import BaseScanner from "./BaseScanner.ts";
import { createLogger } from "../utils/Logger.ts";
import { Singleton } from "../utils/TypeScriptUtils.ts";
import { isInBluefy } from "../utils/environment.ts";
import { bluetooth } from "#platform/bluetooth";
import { serviceUUIDs } from "../connection/bluetooth/bluetoothUUIDs.ts";
import { manufacturerDataToDataView } from "./adapter/BluetoothAdapter.ts";
import WebBluetoothConnectionManager from "../connection/bluetooth/WebBluetoothConnectionManager.ts";
import type { ConnectionType } from "../connection/BaseConnectionManager.ts";
import { default as DeviceManager } from "../DeviceManager.ts";
import Device from "../Device.ts";

const logger = createLogger("WebBluetoothScanner", { log: false });

/** (the browser's BluetoothDevice class, where it has one) */
const BluetoothDeviceClass = (globalThis as { BluetoothDevice?: { prototype: object } }).BluetoothDevice;

/**
 * The devices this browser remembers (ones picked with `DeviceManager.connectViaBluetooth()` before), found by watching their
 * advertisements - Web Bluetooth can't scan for new ones: those are picked with `DeviceManager.connectViaBluetooth()`. While scanning,
 * each one in range is a discovered device (with its type, name, signal strength and IP address), and connecting to it
 * opens no picker. A device picked before the SDK asked to see its advertisement's data (the device type) isn't listed
 * until it's picked once more (a warning says so).
 *
 * _Chrome: needs chrome://flags/#enable-experimental-web-platform-features and
 * chrome://flags/#enable-web-bluetooth-new-permissions-backend (for getDevices() and watchAdvertisements())_
 */
@Singleton
class WebBluetoothScanner extends BaseScanner {
  static readonly shared: WebBluetoothScanner;

  constructor() {
    super();
    // (bluefy lists every device it has seen, not just the ones this page was allowed)
    this._isScanningAvailable = Boolean(
      bluetooth?.getDevices &&
        BluetoothDeviceClass &&
        "watchAdvertisements" in BluetoothDeviceClass.prototype &&
        !isInBluefy,
    );
    WebBluetoothConnectionManager.OnPickedDevice = this._onPickedDevice.bind(this);
  }

  // SCANNING
  #abortController?: AbortController;
  /** the remembered devices, by id */
  #bluetoothDevices: Map<string, BluetoothDevice> = new Map();
  /** (warned once each: devices picked before the SDK asked to see their advertisement's data) */
  #devicesWithoutData: Set<string> = new Set();

  startScan() {
    if (!super.startScan()) {
      return false;
    }
    this.#abortController = new AbortController();
    this._isScanning = true;
    this.#watchRememberedDevices(this.#abortController.signal);
    return true;
  }
  stopScan() {
    if (!super.stopScan()) {
      return false;
    }
    this.#abortController?.abort();
    this.#abortController = undefined;
    this._isScanning = false;
    return true;
  }

  async #watchRememberedDevices(signal: AbortSignal) {
    let bluetoothDevices: BluetoothDevice[] = [];
    try {
      bluetoothDevices = await bluetooth!.getDevices();
    } catch (error) {
      logger.warn("couldn't get the remembered devices", error);
    }
    if (signal.aborted) {
      return;
    }
    logger.log("remembered devices", bluetoothDevices);
    bluetoothDevices.forEach((bluetoothDevice) => this.#watch(bluetoothDevice, signal));
  }
  #watchedDevices: WeakSet<BluetoothDevice> = new WeakSet();
  #watch(bluetoothDevice: BluetoothDevice, signal: AbortSignal) {
    if (this.#watchedDevices.has(bluetoothDevice)) {
      return;
    }
    this.#watchedDevices.add(bluetoothDevice);
    signal.addEventListener("abort", () => this.#watchedDevices.delete(bluetoothDevice), { once: true });
    this.#bluetoothDevices.set(bluetoothDevice.id, bluetoothDevice);
    bluetoothDevice.addEventListener(
      "advertisementreceived",
      (event) => this.#onAdvertisement(bluetoothDevice, event as BluetoothAdvertisingEvent),
      { signal },
    );
    bluetoothDevice.watchAdvertisements({ signal }).catch((error) => {
      if (!signal.aborted) {
        logger.warn(`couldn't watch "${bluetoothDevice.name}"'s advertisements`, error);
      }
    });
  }
  /** @internal a device was just picked (DeviceManager.connectViaBluetooth()): watch it too, while scanning */
  _onPickedDevice(bluetoothDevice: BluetoothDevice) {
    this.#bluetoothDevices.set(bluetoothDevice.id, bluetoothDevice);
    if (this.#abortController && this._isWatchable(bluetoothDevice)) {
      this.#watch(bluetoothDevice, this.#abortController.signal);
    }
  }
  /** (a page's fake Bluetooth may not have it) */
  protected _isWatchable(bluetoothDevice: BluetoothDevice) {
    return typeof bluetoothDevice.watchAdvertisements == "function";
  }

  #onAdvertisement(bluetoothDevice: BluetoothDevice, event: BluetoothAdvertisingEvent) {
    logger.log("advertisement", bluetoothDevice, event);
    // (the type is in the manufacturer data: its first entry, whichever company id the firmware uses)
    let manufacturerData: DataView | undefined;
    event.manufacturerData?.forEach((data, companyId) => {
      manufacturerData ??= manufacturerDataToDataView(companyId, data);
    });
    const advertisesService = event.uuids?.some((uuid) => serviceUUIDs.some((serviceUUID) => String(serviceUUID).toLowerCase() == String(uuid).toLowerCase()));
    if (!manufacturerData) {
      // (connected devices advertise without it; so do ones picked before the SDK asked for it)
      if (advertisesService && !this.#devicesWithoutData.has(bluetoothDevice.id)) {
        this.#devicesWithoutData.add(bluetoothDevice.id);
        // (always shown: otherwise a remembered device just never appears)
        console.warn(
          `"${bluetoothDevice.name}" doesn't share its advertisement's data with this page, so WebBluetoothScanner can't list it: pick it again (DeviceManager.connectViaBluetooth()) once`,
        );
      }
      return;
    }
    const { deviceType, ipAddress } = this._parseManufacturerData(manufacturerData);
    this._onDiscoveredDevice({
      bluetoothId: bluetoothDevice.id,
      name: event.name ?? bluetoothDevice.name ?? "",
      deviceType: deviceType!,
      rssi: event.rssi ?? 0,
      ipAddress,
    });
  }

  // DEVICES
  /** @internal a remembered device, to connect to without a picker (eg BroadcastServer taking over) */
  async _getBluetoothDevice(bluetoothId: string) {
    if (!this.#bluetoothDevices.has(bluetoothId) && bluetooth?.getDevices) {
      try {
        (await bluetooth.getDevices()).forEach((device) => this.#bluetoothDevices.set(device.id, device));
      } catch (error) {
        logger.warn("couldn't get the remembered devices", error);
      }
    }
    return this.#bluetoothDevices.get(bluetoothId);
  }

  /** @internal (for the SDK's own classes) */
  _createConnectionManager(bluetoothId: string) {
    const connectionManager = new WebBluetoothConnectionManager();
    connectionManager.device = this.#bluetoothDevices.get(bluetoothId);
    return connectionManager;
  }

  async connectToDevice(bluetoothId: string, connectionType?: ConnectionType) {
    // (always the remembered device: a failed connection forgets it, and the picker would open instead)
    const device = DeviceManager.getAvailableDeviceByBluetoothId(bluetoothId, this.connectionType);
    const bluetoothDevice = this.#bluetoothDevices.get(bluetoothId);
    const connectionManager = device?._getConnectionManager(this.connectionType);
    if (
      bluetoothDevice &&
      (!connectionType || connectionType == this.connectionType) &&
      connectionManager instanceof WebBluetoothConnectionManager &&
      !connectionManager.device
    ) {
      connectionManager.device = bluetoothDevice;
    }
    return super.connectToDevice(bluetoothId, connectionType);
  }

  /**
   * @internal a Device for a remembered device, connected to without a picker (undefined if the browser doesn't
   * remember it)
   */
  async _createDevice(bluetoothId: string) {
    const bluetoothDevice = await this._getBluetoothDevice(bluetoothId);
    if (!bluetoothDevice) {
      return;
    }
    const device = new Device();
    const connectionManager = new WebBluetoothConnectionManager();
    connectionManager.device = bluetoothDevice;
    device.connectionManager = connectionManager;
    return device;
  }
}

export default WebBluetoothScanner.shared;
