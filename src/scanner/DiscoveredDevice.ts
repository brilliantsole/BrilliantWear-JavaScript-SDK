import { DeviceType } from "../InformationManager.ts";
import { createLogger } from "../utils/Logger.ts";
import { default as Device } from "../Device.ts";
import { BoundDeviceEventListeners } from "../DeviceEvents.ts";
import EventDispatcher, { Listenable, EventDispatcherTypes } from "../utils/EventDispatcher.ts";
import { ScannerLike } from "./Scanner.ts";
import {
  DeviceConnectionEventTypes,
  DeviceConnectionStatus,
  ConnectionType,
} from "../connection/BaseConnectionManager.ts";
import ClientConnectionManager from "../connection/ClientConnectionManager.ts";
import { addEventListeners } from "../utils/EventUtils.ts";

const logger = createLogger("DiscoveredDevice", { log: false });

export interface DiscoveredDeviceMetadata {
  bluetoothId: string;
  name: string;
  deviceType: DeviceType;
  rssi: number;
  ipAddress?: string;
}
export type DiscoveredDeviceMetadataKeys = (keyof DiscoveredDeviceMetadata)[];

export const DiscoveredDeviceEventTypes = [
  "change",
  "expired",
  "rssi",
  "name",
  "type",
  "ipAddress",
  "update",
  "device",
  ...DeviceConnectionEventTypes,
] as const;
export type DiscoveredDeviceEventType =
  (typeof DiscoveredDeviceEventTypes)[number];

/** the discovered device's values that have an event of the same name: each also dispatches a "change" event */
export const DiscoveredDeviceChangeKeys = [
  "name",
  "type",
  "rssi",
  "ipAddress",
  "device",
  "connectionStatus",
  "isConnected",
] as const satisfies readonly (DiscoveredDeviceEventType & keyof DiscoveredDevice)[];
export type DiscoveredDeviceChangeKey = (typeof DiscoveredDeviceChangeKeys)[number];

export interface DiscoveredDeviceEventMessages {
  /** one of its values changed (see DiscoveredDeviceChangeKeys): read it as `discoveredDevice[key]` */
  change: { key: DiscoveredDeviceChangeKey };
  expired: {};
  rssi: { rssi: number };
  name: { name: string };
  type: { type: DeviceType };
  ipAddress: { ipAddress: string };
  device: { device: Device };
  update: { keys: DiscoveredDeviceMetadataKeys };
  connectionStatus: { connectionStatus: DeviceConnectionStatus; device: Device };
  isConnected: { isConnected: boolean; device: Device };
  connected: { device: Device };
  notConnected: { device: Device };
  connecting: { device: Device };
  disconnecting: { device: Device };
  incompatible: { device: Device };
}

export type DiscoveredDeviceEventDispatcherTypes = EventDispatcherTypes<
  DiscoveredDevice,
  DiscoveredDeviceEventType,
  DiscoveredDeviceEventMessages
>;
export type DiscoveredDeviceEvent =
  DiscoveredDeviceEventDispatcherTypes["Event"];
export type DiscoveredDeviceEventMap =
  DiscoveredDeviceEventDispatcherTypes["EventMap"];
export type DiscoveredDeviceEventListenerMap =
  DiscoveredDeviceEventDispatcherTypes["EventListenerMap"];
export type DiscoveredDeviceEventDispatcher =
  DiscoveredDeviceEventDispatcherTypes["EventDispatcher"];
export type BoundDiscoveredDeviceEventListeners =
  DiscoveredDeviceEventDispatcherTypes["BoundEventListeners"];

class DiscoveredDevice extends Listenable<DiscoveredDevice, DiscoveredDeviceEventType, DiscoveredDeviceEventMessages> {
  scanner: ScannerLike;
  #bluetoothId!: string;
  get bluetoothId() {
    return this.#bluetoothId;
  }

  #_name?: string;
  get name() {
    return this.#_name;
  }
  set #name(newName: string) {
    if (this.name == newName) {
      return;
    }
    if (newName) {
      this.#_name = newName;
      this.dispatchEvent("name", { name: this.#_name });
    }
  }

  #_type?: DeviceType;
  /** its device type, as it advertises it (like `device.type`) */
  get type() {
    return this.#_type;
  }
  set #type(newType: DeviceType) {
    if (this.type == newType) {
      return;
    }
    if (newType) {
      this.#_type = newType;
      this.dispatchEvent("type", { type: this.#_type });
    }
  }

  #_rssi?: number;
  get rssi() {
    return this.#_rssi;
  }
  #lastTimeRssiUpdated = Date.now();
  set #rssi(newRssi: number) {
    // if (this.rssi == newRssi) {
    //   return;
    // }
    const oldRssi = this.#_rssi;
    this.#_rssi = newRssi;

    const now = Date.now();
    if (this.#lastTimeRssiUpdated != undefined) {
      const rssiInterval = now - this.#lastTimeRssiUpdated;
      this.#lastTimeRssiUpdated = now;
      logger.log({ oldRssi, newRssi, rssiInterval });
      if (oldRssi == newRssi && rssiInterval < 6) {
        logger.log("skipping rssi event - redundant");
        return;
      }
    }

    if (this.rssi != undefined) {
      this.dispatchEvent("rssi", { rssi: this.rssi });
    }
  }

  #_ipAddress?: string;
  get ipAddress() {
    return this.#_ipAddress;
  }
  set #ipAddress(newIpAddress: string | undefined) {
    if (this.ipAddress == newIpAddress) {
      return;
    }
    this.#_ipAddress = newIpAddress;
    if (this.ipAddress) {
      this.dispatchEvent("ipAddress", { ipAddress: this.ipAddress });
    }
  }

  #deviceAbortController?: AbortController;
  #device?: Device;
  get device() {
    return this.#device;
  }
  private set _device(newDevice: Device | undefined) {
    this.#device = newDevice;
    if (this.device) {
      if (this.device.connectionManager?.type == "client") {
        const connectionManager = this.device
          .connectionManager as ClientConnectionManager;
        connectionManager.discoveredDevice = this;
      }
      if (this.#deviceAbortController) {
        this.#deviceAbortController.abort();
      }
      this.#deviceAbortController = new AbortController();
      addEventListeners(this.#device, this.#boundDeviceEventListeners, {
        signal: this.#deviceAbortController.signal,
      });
      this.dispatchEvent("device", { device: this.device });
      this.#onDeviceConnectionStatus();
    }
  }
  #boundDeviceEventListeners: BoundDeviceEventListeners = {
    connectionStatus: this.#onDeviceConnectionStatus.bind(this),
  };
  #onDeviceConnectionStatus() {
    const { device } = this;
    if (!device) {
      return;
    }
    const { connectionStatus } = device;

    this.dispatchEvent("connectionStatus", {
      device,
      connectionStatus,
    });
    this.dispatchEvent(connectionStatus, { device });

    const { isConnected } = device;
    if (isConnected != this.#lastIsConnected) {
      this.#lastIsConnected = isConnected;
      this.dispatchEvent("isConnected", { device, isConnected });
    }
  }
  #lastIsConnected = false;

  #expired = false;
  get expired() {
    return this.#expired;
  }

  constructor(
    scanner: ScannerLike,
    metadata: DiscoveredDeviceMetadata,
    device?: Device,
  ) {
    super(DiscoveredDeviceEventTypes, DiscoveredDeviceChangeKeys);
    this.scanner = scanner;
    this.#device = device;
    this.update(metadata);
  }

  get isConnected() {
    return this.device?.isConnected ?? false;
  }
  get connectionStatus() {
    return this.device?.connectionStatus ?? "notConnected";
  }

  async connect(connectionType?: ConnectionType) {
    if (this.connectionStatus != "notConnected") {
      return;
    }

    const device = await this.scanner.connectToDevice(
      this.bluetoothId,
      // @ts-expect-error
      connectionType,
    );
    if (device) {
      this._device = device;
    }
  }

  /** @internal (for the SDK's own classes) */
  _expire() {
    logger.assertWithError(!this.#expired, "already expired");
    logger.log("discoveredDevice expired", this);
    this.#expired = true;
    this.dispatchEvent("expired", {});
    if (this.#deviceAbortController) {
      this.#deviceAbortController.abort();
    }
  }

  /** updates the values in metadata (a server's updates only have the ones that changed); returns those that did */
  update(metadata: Partial<DiscoveredDeviceMetadata> & { bluetoothId: string }) {
    logger.log("update discoveredDevice", metadata);

    const keys: DiscoveredDeviceMetadataKeys = [];
    const _keys = Object.keys(metadata) as DiscoveredDeviceMetadataKeys;
    _keys.forEach((key) => {
      const value = metadata[key];
      const currentValue = key == "deviceType" ? this.type : this[key];
      if (currentValue != value || key == "rssi") {
        keys.push(key);
      }
    });

    this.#bluetoothId = metadata.bluetoothId;
    if ("deviceType" in metadata) {
      this.#type = metadata.deviceType!;
    }
    if ("ipAddress" in metadata) {
      this.#ipAddress = metadata.ipAddress;
    }
    if ("name" in metadata) {
      this.#name = metadata.name!;
    }
    if ("rssi" in metadata) {
      this.#rssi = metadata.rssi!;
    }

    logger.log("keys", keys);
    this.dispatchEvent("update", { keys });

    return keys;
  }

  toJSON() {
    const { bluetoothId, name, type, rssi, ipAddress } = this;
    return {
      bluetoothId,
      name,
      // (deviceType: the name servers and clients use for it)
      deviceType: type,
      rssi,
      ipAddress,
    };
  }
}

export type DiscoveredDevicesMap = { [bluetoothId: string]: DiscoveredDevice };

export default DiscoveredDevice;
