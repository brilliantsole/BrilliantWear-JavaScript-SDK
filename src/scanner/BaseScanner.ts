import EventDispatcher, { Listenable, EventDispatcherTypes } from "../utils/EventDispatcher.ts";
import { createLogger } from "../utils/Logger.ts";
import { Timer } from "../utils/Timer.ts";
import { ConnectionType } from "../connection/BaseConnectionManager.ts";
import DiscoveredDevice, {
  DiscoveredDeviceMetadata,
  DiscoveredDeviceMetadataKeys,
  DiscoveredDevicesMap,
} from "./DiscoveredDevice.ts";
import { default as DeviceManager } from "../DeviceManager.ts";
import { DeviceType, DeviceTypes } from "../InformationManager.ts";
import { default as Device } from "../Device.ts";
import { ConnectionManager } from "../connection/ConnectionManager.ts";

const logger = createLogger("BaseScanner", { log: false });

export const ScannerEventTypes = [
  "change",
  "isScanningAvailable",
  "isScanning",
  "discoveredDevice",
  "discoveredDeviceUpdate",
  "expiredDiscoveredDevice",
  "discoveredDevices",
  "scanningAvailable",
  "scanningNotAvailable",
  "scanning",
  "notScanning",
] as const;
export type ScannerEventType = (typeof ScannerEventTypes)[number];

/** the scanner's values that have an event of the same name: each also dispatches a "change" event */
export const ScannerChangeKeys = [
  "isScanningAvailable",
  "isScanning",
  "discoveredDevices",
] as const;
export type ScannerChangeKey = (typeof ScannerChangeKeys)[number];

export interface ScannerEventMessages {
  /** one of its values changed (see ScannerChangeKeys): read it as `scanner[key]` */
  change: { key: ScannerChangeKey };
  discoveredDevice: { discoveredDevice: DiscoveredDevice };
  discoveredDeviceUpdate: {
    discoveredDevice: DiscoveredDevice;
    keys: DiscoveredDeviceMetadataKeys;
  };
  expiredDiscoveredDevice: { discoveredDevice: DiscoveredDevice };
  discoveredDevices: { discoveredDevices: DiscoveredDevicesMap };
  isScanningAvailable: { isScanningAvailable: boolean };
  isScanning: { isScanning: boolean };
  scanning: {};
  notScanning: {};
  scanningAvailable: {};
  scanningNotAvailable: {};
}

export type ScannerEventDispatcherTypes = EventDispatcherTypes<
  BaseScanner,
  ScannerEventType,
  ScannerEventMessages
>;
export type ScannerEvent = ScannerEventDispatcherTypes["Event"];
export type ScannerEventMap = ScannerEventDispatcherTypes["EventMap"];
export type ScannerEventListenerMap =
  ScannerEventDispatcherTypes["EventListenerMap"];
export type ScannerEventDispatcher =
  ScannerEventDispatcherTypes["EventDispatcher"];
export type BoundScannerEventListeners =
  ScannerEventDispatcherTypes["BoundEventListeners"];

abstract class BaseScanner extends Listenable<BaseScanner, ScannerEventType, ScannerEventMessages> {
  // SCANNER MANAGER
  private static OnScanner?: (scanner: BaseScanner) => void;
  /** scanners created before the ScannerManager (eg the platform's, as the SDK loads): it adds them when it's created */
  private static EarlyScanners: BaseScanner[] = [];

  // IS SUPPORTED
  protected get baseConstructor() {
    return this.constructor as typeof BaseScanner;
  }

  readonly connectionType: ConnectionType = "bluetooth";

  readonly isClient = false;

  // CONSTRUCTOR
  #assertIsSubclass() {
    logger.assertWithError(
      this.constructor != BaseScanner,
      `${this.constructor.name} must be subclassed`,
    );
  }
  /** @param isListed whether the ScannerManager lists it (not NullScanner, a server's scanner when it has none) */
  constructor(isListed = true) {
    super(ScannerEventTypes, ScannerChangeKeys);
    this.#assertIsSubclass();

    logger.log("BaseScanner", this);

    if (!isListed) {
      return;
    }
    if (BaseScanner.OnScanner) {
      BaseScanner.OnScanner(this);
    } else {
      BaseScanner.EarlyScanners.push(this);
    }
  }

  // AVAILABILITY
  #isScanningAvailable = false;
  get isScanningAvailable() {
    return this.#isScanningAvailable;
  }
  protected set _isScanningAvailable(newIsScanningAvailable: boolean) {
    logger.assertTypeWithError(newIsScanningAvailable, "boolean");
    if (this.#isScanningAvailable == newIsScanningAvailable) {
      return;
    }

    this.#isScanningAvailable = newIsScanningAvailable;
    logger.log("isScanningAvailable", this.isScanningAvailable);

    this.dispatchEvent("isScanningAvailable", {
      isScanningAvailable: this.isScanningAvailable,
    });
    if (this.isScanningAvailable) {
      this.eventDispatcher.dispatchEvent("scanningAvailable", {});
    } else {
      this.eventDispatcher.dispatchEvent("scanningNotAvailable", {});
    }
  }
  #assertIsAvailable() {
    logger.assertWithError(this.isScanningAvailable, "scanner not available");
  }

  // SCANNING
  #onExpiredDiscoveredDevice(bluetoothId: string) {
    logger.log({ expiredBluetoothDeviceId: bluetoothId });
    const discoveredDevice = this.#discoveredDevices[bluetoothId];
    if (!discoveredDevice) {
      logger.warn(`no discoveredDevice found with id "${bluetoothId}"`);
      return;
    }
    if (discoveredDevice.isConnected) {
      return;
    }
    logger.log({ expiredDiscoveredDevice: discoveredDevice });
    delete this.#discoveredDevices[bluetoothId];
    delete this.#discoveredDeviceTimestamps[bluetoothId];
    discoveredDevice._expire();
    this.dispatchEvent("expiredDiscoveredDevice", { discoveredDevice });
  }

  #isScanning = false;
  get isScanning() {
    return this.#isScanning;
  }
  protected set _isScanning(newIsScanning: boolean) {
    logger.assertTypeWithError(newIsScanning, "boolean");
    if (this.#isScanning == newIsScanning) {
      return;
    }

    this.#isScanning = newIsScanning;
    logger.log("isScanning", this.isScanning);

    if (this.isScanning) {
      for (const bluetoothId in this.#discoveredDevices) {
        this.#onExpiredDiscoveredDevice(bluetoothId);
      }
    } else {
      this.#checkDiscoveredDevicesExpirationTimer.stop();
    }

    if (this.isScanning) {
      this.eventDispatcher.dispatchEvent("scanning", {});
    } else {
      this.eventDispatcher.dispatchEvent("notScanning", {});
    }
    this.dispatchEvent("isScanning", { isScanning: this.isScanning });
  }
  #assertIsScanning() {
    logger.assertWithError(this.isScanning, "not scanning");
  }
  #assertIsNotScanning() {
    logger.assertWithError(!this.isScanning, "already scanning");
  }

  startScan() {
    if (!this.isScanningAvailable) {
      logger.warn("scanning is not available");
      return false;
    }
    if (this.isScanning) {
      logger.log("already scanning");
      return false;
    }
    logger.log("startScan");
    return true;
    // this.#assertIsAvailable();
    // this.#assertIsNotScanning();
  }
  stopScan() {
    if (!this.isScanning) {
      logger.log("already not scanning");
      return false;
    }
    logger.log("stopScan");
    return true;
    //this.#assertIsScanning();
  }

  toggleScan() {
    if (this.isScanning) {
      return this.stopScan();
    } else {
      return this.startScan();
    }
  }

  // DISCOVERED DEVICES
  #discoveredDevices: DiscoveredDevicesMap = {};
  get discoveredDevices(): Readonly<DiscoveredDevicesMap> {
    // (a copy: changing it doesn't change the SDK's list)
    return { ...this.#discoveredDevices };
  }
  get discoveredDevicesArray() {
    return Object.values(this.#discoveredDevices).sort((a, b) => {
      return (
        this.#discoveredDeviceTimestamps[a.bluetoothId] -
        this.#discoveredDeviceTimestamps[b.bluetoothId]
      );
    });
  }
  #assertValidDiscoveredDeviceId(discoveredDeviceId: string) {
    logger.assertWithError(
      this.#discoveredDevices[discoveredDeviceId],
      `no discovered device with id "${discoveredDeviceId}"`,
    );
  }

  protected _parseManufacturerData(dataView: DataView | string) {
    if (typeof dataView == "string") {
      const array = dataView
        .match(/.{1,2}/g)!
        .map((byte) => parseInt(byte, 16));
      dataView = new DataView(Uint8Array.from(array).buffer);
    }

    let deviceType: DeviceType | undefined;
    let ipAddress: string | undefined;

    logger.log("_parseAdvertisement", dataView);
    if (dataView.byteLength >= 3) {
      const deviceTypeEnum = dataView.getUint8(2);
      deviceType = DeviceTypes[deviceTypeEnum];
      logger.log({ deviceType });
    }
    if (dataView.byteLength >= 3 + 4) {
      ipAddress = new Uint8Array(dataView.buffer.slice(3, 3 + 4)).join(".");
      logger.log({ ipAddress });
    }
    return { deviceType, ipAddress };
  }
  protected _onDiscoveredDevice(
    discoveredDeviceMetadata: DiscoveredDeviceMetadata,
  ) {
    logger.log("_onDiscoveredDevice", discoveredDeviceMetadata);

    if (discoveredDeviceMetadata.deviceType == undefined) {
      logger.log("skipping device - no deviceType");
      return;
    }

    let discoveredDevice =
      this.#discoveredDevices[discoveredDeviceMetadata.bluetoothId];
    let exists = Boolean(discoveredDevice);
    if (discoveredDevice) {
      const keys = discoveredDevice.update(discoveredDeviceMetadata);
      if (keys.length > 0) {
        this.dispatchEvent("discoveredDeviceUpdate", {
          discoveredDevice,
          keys,
        });
      }
    } else {
      discoveredDevice = new DiscoveredDevice(
        this,
        discoveredDeviceMetadata,
        DeviceManager.availableDevices.find(
          (device) =>
            device.bluetoothId == discoveredDeviceMetadata.bluetoothId,
        ),
      );
      this.#discoveredDevices[discoveredDevice.bluetoothId] = discoveredDevice;
    }

    this.#discoveredDeviceTimestamps[discoveredDevice.bluetoothId] = Date.now();
    if (this.isScanning) {
      this.#checkDiscoveredDevicesExpirationTimer.start();
    }

    if (!exists) {
      this.dispatchEvent("discoveredDevice", {
        discoveredDevice,
      });
      this.dispatchEvent("discoveredDevices", {
        discoveredDevices: { ...this.#discoveredDevices },
      });
    }
  }

  #discoveredDeviceTimestamps: { [id: string]: number } = {};

  static #DiscoveredDeviceExpirationTimeout = 5000;
  static get DiscoveredDeviceExpirationTimeout() {
    return this.#DiscoveredDeviceExpirationTimeout;
  }
  get #discoveredDeviceExpirationTimeout() {
    return BaseScanner.DiscoveredDeviceExpirationTimeout;
  }
  #checkDiscoveredDevicesExpirationTimer = new Timer(
    this.#checkDiscoveredDevicesExpiration.bind(this),
    1000,
  );
  #checkDiscoveredDevicesExpiration() {
    const entries = Object.entries(this.#discoveredDevices);
    if (entries.length == 0) {
      this.#checkDiscoveredDevicesExpirationTimer.stop();
      return;
    }
    const now = Date.now();

    entries.forEach(([bluetoothId, discoveredDevice]) => {
      const timestamp = this.#discoveredDeviceTimestamps[bluetoothId];
      if (
        now - timestamp > this.#discoveredDeviceExpirationTimeout &&
        !discoveredDevice.isConnected
      ) {
        logger.log("discovered device timeout");
        this.#onExpiredDiscoveredDevice(bluetoothId);
      }
    });
  }

  // DEVICE CONNECTION
  async connectToDevice(bluetoothId: string, connectionType?: ConnectionType) {
    this.#assertIsAvailable();

    if (connectionType == "none") {
      return;
    }

    logger.log("connecting to discoveredDevice...", bluetoothId);
    let device = DeviceManager.getAvailableDeviceByBluetoothId(
      bluetoothId,
      this.connectionType,
    );
    if (!device) {
      logger.log("creating device for discoveredDevice...", bluetoothId);
      device = new Device();

      const discoveredDevice = this.discoveredDevices[bluetoothId];
      // @ts-expect-error
      discoveredDevice._device = device;
    }

    // (the device keeps a connection of this scanner's type, to switch back to)
    if (!device._getConnectionManager(this.connectionType)) {
      logger.log("creating connectionManager for device...", bluetoothId);
      device._addConnectionManager(this._createConnectionManager(bluetoothId));
    }

    const { ipAddress } = this.discoveredDevices[bluetoothId];
    if (connectionType && connectionType != this.connectionType && ipAddress) {
      await device.connect({
        type: connectionType,
        ipAddress,
        reconnect: true,
      });
    } else {
      // @ts-ignore
      await device.connect({ type: this.connectionType, reconnect: true });
    }
  }
  async disconnectFromDevice(bluetoothId: string) {
    this.#assertIsAvailable();

    const device = DeviceManager.getAvailableDeviceByBluetoothId(
      bluetoothId,
      this.connectionType,
    );

    if (device) {
      await device.disconnect();
    }
  }

  /** @internal (for the SDK's own classes) */
  abstract _createConnectionManager(bluetoothId: string): ConnectionManager;

  // RESET
  get canReset() {
    return false;
  }
  reset() {
    logger.assertWithError(
      this.canReset,
      `${this.constructor.name} does not support reset`,
    );
    logger.log("resetting...");
  }
}

export default BaseScanner;
