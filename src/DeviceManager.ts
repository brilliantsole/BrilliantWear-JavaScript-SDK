import {
  ConnectionStatus,
  ConnectionType,
} from "./connection/BaseConnectionManager.ts";
import WebBluetoothConnectionManager from "./connection/bluetooth/WebBluetoothConnectionManager.ts";
import { DeviceType } from "./InformationManager.ts";
import { createConsole } from "./utils/Console.ts";
import { isInBluefy, isInBrowser } from "./utils/environment.ts";
import { addEventListeners } from "./utils/EventUtils.ts";
import { wait } from "./utils/Timer.ts";

import Device, {
  BoundDeviceEventListeners,
  DeviceEventMap,
  DeviceEventMessages,
  DeviceEventType,
  DeviceEventTypes,
} from "./Device.ts";
import EventDispatcher, {
  EventDispatcherTypes,
  WildcardEventType,
  wildcardEventType,
} from "./utils/EventDispatcher.ts";
import { capitalizeFirstCharacter } from "./utils/stringUtils.ts";
import {
  AddPrefixToInterfaceKeys,
  ExtendInterfaceValues,
  IfAny,
  KeyOf,
  Singleton,
} from "./utils/TypeScriptUtils.ts";
import { serviceUUIDs } from "./connection/bluetooth/bluetoothUUIDs.ts";
import { WifiAccessPointIpAddress } from "./WifiManager.ts";

const _console = createConsole("DeviceManager", { log: false });

export interface LocalStorageDeviceInformation {
  type: DeviceType;
  id: string;
  name: string;
  bluetoothId: string;
  ipAddress?: string;
  /** when the device has Wi-Fi (see device.wifiHostname) */
  wifiHostname?: string;
}

export interface LocalStorageConfiguration {
  devices: LocalStorageDeviceInformation[];
}

interface BaseDeviceManagerDeviceEventMessage {
  device: Device;
}
type DeviceManagerDeviceEventMessages = ExtendInterfaceValues<
  AddPrefixToInterfaceKeys<DeviceEventMessages, "device">,
  BaseDeviceManagerDeviceEventMessage
>;
type DeviceManagerDeviceEventType = KeyOf<DeviceManagerDeviceEventMessages>;
function getDeviceManagerDeviceEventTypes(deviceEventType: DeviceEventType) {
  return ["device"].map(
    (prefix) =>
      `${prefix}${capitalizeFirstCharacter(
        deviceEventType,
      )}` as DeviceManagerDeviceEventType,
  );
}
const DeviceManagerDeviceEventTypes = DeviceEventTypes.flatMap((eventType) =>
  getDeviceManagerDeviceEventTypes(eventType),
) as DeviceManagerDeviceEventType[];

export const wildcardDeviceEventType = "device*" as const;
export type WildcardDeviceEventType = typeof wildcardDeviceEventType;

const BaseDeviceManagerEventTypes = [
  "availableDevice",
  "unavailableDevice",
  "availableDevices",
  "connectedDevices",
  wildcardDeviceEventType,
] as const;
type BaseDeviceManagerEventType = (typeof BaseDeviceManagerEventTypes)[number];

export type WildcardDeviceEventMessage<BaseMessage> = {
  [K in DeviceEventType]: BaseMessage &
    (K extends keyof DeviceEventMessages
      ? IfAny<DeviceEventMessages[K], {}, DeviceEventMessages[K]>
      : {}) & {
      deviceEventType: K;
      device: Device;
    };
}[DeviceEventType];

interface BaseDeviceManagerEventMessages {
  availableDevice: { device: Device };
  unavailableDevice: { device: Device };
  availableDevices: { availableDevices: Device[] };
  connectedDevices: { connectedDevices: Device[] };
  [wildcardDeviceEventType]: WildcardDeviceEventMessage<BaseDeviceManagerDeviceEventMessage>;
}

export const DeviceManagerEventTypes = [
  ...DeviceManagerDeviceEventTypes,
  ...BaseDeviceManagerEventTypes,
] as const;
export type DeviceManagerEventType = (typeof DeviceManagerEventTypes)[number];

export type DeviceManagerEventMessages = DeviceManagerDeviceEventMessages &
  BaseDeviceManagerEventMessages;

export type DeviceManagerEventDisptcherTypes = EventDispatcherTypes<
  DeviceManager,
  DeviceManagerEventType,
  DeviceManagerEventMessages
>;
export type DeviceManagerEvent = DeviceManagerEventDisptcherTypes["Event"];
export type DeviceManagerEventMap =
  DeviceManagerEventDisptcherTypes["EventMap"];
export type DeviceManagerEventListenerMap =
  DeviceManagerEventDisptcherTypes["EventListenerMap"];
export type DeviceManagerEventDispatcher =
  DeviceManagerEventDisptcherTypes["EventDispatcher"];
export type BoundDeviceManagerEventListeners =
  DeviceManagerEventDisptcherTypes["BoundEventListeners"];

@Singleton
class DeviceManager {
  static readonly shared: DeviceManager;

  constructor() {
    // @ts-expect-error
    Device.OnDevice = this._onDevice.bind(this);
    // @ts-expect-error
    Device.OnDeviceConnectionStatusUpdated =
      this._onDeviceConnectionStatusUpdated.bind(this);

    if (this.canUseLocalStorage) {
      this.useLocalStorage = true;
    }
  }

  // DEVICE LISTENERS
  #boundDeviceEventListeners: BoundDeviceEventListeners = {
    getType: this.#onDeviceType.bind(this),
    getName: this.#onDeviceName.bind(this),
    notConnected: this.#onDeviceNotConnected.bind(this),
    connected: this.#onDeviceConnected.bind(this),
    incompatible: this.#onDeviceIncompatible.bind(this),
    [wildcardEventType]: this.#onDeviceEvent.bind(this),
  };
  private _onDevice(device: Device) {
    addEventListeners(device, this.#boundDeviceEventListeners);
  }

  #onDeviceType(deviceEvent: DeviceEventMap["getType"]) {
    if (this.#useLocalStorage) {
      this.#updateLocalStorageConfigurationForDevice(deviceEvent.target);
    }
  }
  #onDeviceName(deviceEvent: DeviceEventMap["getName"]) {
    if (this.#useLocalStorage) {
      this.#updateLocalStorageConfigurationForDevice(deviceEvent.target);
    }
  }

  // CONNECTION STATUS
  _onDeviceConnectionStatusUpdated(
    device: Device,
    connectionStatus: ConnectionStatus,
  ) {
    if (
      connectionStatus == "notConnected" &&
      !device.canReconnect &&
      this.#availableDevices.includes(device)
    ) {
      this.#removeAvailableDevice(device);
    }
  }

  // CONNECTED DEVICES

  #connectedDevices: Device[] = [];
  get connectedDevices() {
    return this.#connectedDevices;
  }

  #useLocalStorage = false;
  get useLocalStorage() {
    return this.#useLocalStorage;
  }
  set useLocalStorage(newUseLocalStorage) {
    this.#assertLocalStorage();
    _console.assertTypeWithError(newUseLocalStorage, "boolean");
    this.#useLocalStorage = newUseLocalStorage;
    if (this.#useLocalStorage && !this.#localStorageConfiguration) {
      this.#loadFromLocalStorage();
    }
  }

  #defaultLocalStorageConfiguration: LocalStorageConfiguration = {
    devices: [],
  };
  #localStorageConfiguration?: LocalStorageConfiguration;

  get canUseLocalStorage() {
    if (!isInBrowser) {
      return false;
    }
    try {
      // (throws in a sandboxed iframe without "allow-same-origin", and when the user blocks storage)
      return Boolean(window.localStorage);
    } catch {
      return false;
    }
  }

  #assertLocalStorage() {
    _console.assertWithError(
      isInBrowser,
      "localStorage is only available in the browser",
    );
    _console.assertWithError(window.localStorage, "localStorage not found");
  }
  #localStorageKey = "BW.Device";
  #SaveToLocalStorage() {
    this.#assertLocalStorage();
    localStorage.setItem(
      this.#localStorageKey,
      JSON.stringify(this.#localStorageConfiguration),
    );
  }
  async #loadFromLocalStorage() {
    this.#assertLocalStorage();
    let localStorageString = localStorage.getItem(this.#localStorageKey);
    if (typeof localStorageString != "string") {
      _console.log("no info found in localStorage");
      this.#localStorageConfiguration = Object.assign(
        {},
        this.#defaultLocalStorageConfiguration,
      );
      this.#SaveToLocalStorage();
      return;
    }
    try {
      const configuration = JSON.parse(localStorageString);
      _console.log({ configuration });
      this.#localStorageConfiguration = configuration;
      if (this.canGetDevices) {
        await this.getDevices(); // redundant?
      }
    } catch (error) {
      _console.warn(error);
    }
  }

  #updateLocalStorageConfigurationForDevice(device: Device) {
    if (device.connectionType != "bluetooth" && isInBrowser) {
      _console.log("localStorage is only for bluetooth devices");
      return;
    }
    this.#assertLocalStorage();
    const deviceInformationIndex =
      this.#localStorageConfiguration!.devices.findIndex(
        (deviceInformation) => {
          return deviceInformation.bluetoothId == device.bluetoothId;
        },
      );
    if (deviceInformationIndex == -1) {
      return;
    }
    this.#localStorageConfiguration!.devices[deviceInformationIndex].type =
      device.type;
    this.#localStorageConfiguration!.devices[deviceInformationIndex].name =
      device.name;
    this.#SaveToLocalStorage();
  }

  // WI-FI
  /**
   * the addresses connectViaWifi tries by default: the hostnames of the devices with Wi-Fi this browser has connected
   * to over Bluetooth (most recent last), then the access point address (192.168.4.1)
   */
  get wifiAddresses() {
    const hostnames =
      this.#localStorageConfiguration?.devices
        .map((deviceInformation) => deviceInformation.wifiHostname)
        .filter((hostname) => typeof hostname == "string")
        .reverse() ?? [];
    return [...new Set([...hostnames, WifiAccessPointIpAddress])];
  }
  /**
   * connects over Wi-Fi to the device at the first of `addresses` (IP addresses or ".local" hostnames) that answers,
   * trying them one at a time, and resolves to that device - or to undefined when none answers (each gets `timeout` ms).
   * A device on other firmware resolves too, with connectionStatus "incompatible" (only its firmware can be updated).
   *
   * With no addresses, it tries wifiAddresses: the devices this browser has connected to over Bluetooth, then the
   * access point address.
   *
   * _Browsers can't search the network, so only these addresses are tried. From a page served over https, Chrome asks
   * for local network access first; other browsers only allow it from pages served over http, or from localhost_
   */
  async connectViaWifi(
    addresses: string | string[] = this.wifiAddresses,
    { timeout = 3000 }: { timeout?: number } = {},
  ): Promise<Device | undefined> {
    if (typeof addresses == "string") {
      addresses = [addresses];
    }
    for (const address of addresses) {
      const existingDevice = this.connectedDevices.find(
        (device) =>
          device.connectionType == "webSocket" &&
          (device.connectionManager as { ipAddress?: string } | undefined)
            ?.ipAddress == address,
      );
      if (existingDevice) {
        return existingDevice;
      }

      _console.log(`trying "${address}"...`);
      const device = new Device();
      const abortController = new AbortController();
      const { signal } = abortController;
      const didReach = await Promise.race([
        device
          .connect({ type: "webSocket", ipAddress: address })
          .then(() => device.connectionStatus == "connected" || device.connectionStatus == "incompatible")
          .catch(() => false),
        device.waitForEvent("notConnected", { signal }).then(() => false),
        wait(timeout, signal).then(() => false),
      ]);
      abortController.abort();
      if (didReach) {
        _console.log(`found a device at "${address}"`);
        return device;
      }
      _console.log(`no device at "${address}"`);
      try {
        await device.disconnect();
      } catch (error) {
        _console.log(error);
      }
    }
    return undefined;
  }

  // AVAILABLE DEVICES
  #availableDevices: Device[] = [];
  get availableDevices() {
    return this.#availableDevices;
  }
  getAvailableDeviceByBluetoothId(
    bluetoothId: string,
    connectionType?: ConnectionType,
  ) {
    return this.availableDevices.find((device) => {
      if (connectionType && device.connectionType != connectionType) {
        return false;
      }
      return device.bluetoothId == bluetoothId;
    });
  }

  bluetoothDeviceMap: Record<string, Device> = {};
  get canGetDevices() {
    return isInBrowser && navigator.bluetooth?.getDevices;
  }
  #getDevicesTimeout = 1500;
  /**
   * retrieves devices already connected via web bluetooth in other tabs/windows
   *
   * _only available on web-bluetooth enabled browsers_
   */
  async getDevices(): Promise<Device[] | undefined> {
    if (!isInBrowser) {
      _console.warn("GetDevices is only available in the browser");
      return;
    }

    if (!navigator.bluetooth) {
      _console.warn("bluetooth is not available in this browser");
      return;
    }

    if (isInBluefy) {
      _console.warn("bluefy lists too many devices...");
      return;
    }

    if (!navigator.bluetooth.getDevices) {
      _console.warn("bluetooth.getDevices() is not available in this browser");
      return;
    }

    if (!this.canGetDevices) {
      _console.log("CanGetDevices is false");
      return;
    }

    if (!this.#localStorageConfiguration) {
      this.#loadFromLocalStorage();
    }

    const configuration = this.#localStorageConfiguration!;
    if (!configuration.devices || configuration.devices.length == 0) {
      _console.log("no devices found in configuration");
      return;
    }

    let bluetoothDevices: BluetoothDevice[] = [];
    try {
      bluetoothDevices = await navigator.bluetooth.getDevices();
    } catch (error) {
      _console.warn(error);
    }

    _console.log({ bluetoothDevices });

    if (
      bluetoothDevices[0] &&
      typeof bluetoothDevices[0].watchAdvertisements == "function"
    ) {
      const waitAbortController = new AbortController();
      const bluetoothDeviceAdvertisementEvents: Map<
        BluetoothDevice,
        BluetoothAdvertisingEvent
      > = new Map();
      const bluetoothDeviceAdvertisementAbortController = new AbortController();
      bluetoothDevices.forEach(async (bluetoothDevice) => {
        bluetoothDevice.addEventListener(
          "advertisementreceived",
          (event) => {
            const isDevice = event.uuids.includes(serviceUUIDs[0]);
            _console.log("advertisement received", bluetoothDevice, event, {
              isDevice,
            });

            bluetoothDeviceAdvertisementEvents.set(bluetoothDevice, event);
            if (
              bluetoothDeviceAdvertisementEvents.size == bluetoothDevices.length
            ) {
              _console.log("all devices found - aborting early");
              waitAbortController.abort();
            }
          },
          {
            once: true,
            signal: bluetoothDeviceAdvertisementAbortController.signal,
          },
        );
        await bluetoothDevice.watchAdvertisements({
          signal: bluetoothDeviceAdvertisementAbortController.signal,
        });
      });

      _console.log(
        `waiting for advertisements for ${this.#getDevicesTimeout}ms`,
      );
      await wait(this.#getDevicesTimeout, waitAbortController.signal);
      _console.log(`done waiting for advertisements`);
      bluetoothDeviceAdvertisementAbortController.abort();

      bluetoothDevices = bluetoothDevices.filter((bluetoothDevice) => {
        return bluetoothDeviceAdvertisementEvents.has(bluetoothDevice);
      });
    }

    let didUpdateAvailableDevices = false;

    bluetoothDevices.forEach((bluetoothDevice) => {
      if (!bluetoothDevice.gatt) {
        return;
      }
      if (this.bluetoothDeviceMap[bluetoothDevice.id]) {
        return;
      }

      let deviceInformation = configuration.devices.find(
        (deviceInformation) =>
          bluetoothDevice.id == deviceInformation.bluetoothId,
      );
      if (!deviceInformation) {
        return;
      }

      let existingConnectedDevice = this.connectedDevices
        .filter((device) => device.connectionType == "bluetooth")
        .find((device) => device.bluetoothId == bluetoothDevice.id);

      const existingAvailableDevice = this.availableDevices
        .filter((device) => device.connectionType == "bluetooth")
        .find((device) => device.bluetoothId == bluetoothDevice.id);
      if (existingAvailableDevice) {
        if (
          existingConnectedDevice &&
          existingConnectedDevice?.bluetoothId ==
            existingAvailableDevice.bluetoothId &&
          existingConnectedDevice != existingAvailableDevice
        ) {
          _console.log("replacing available device with connected device", {
            existingAvailableDevice,
            existingConnectedDevice,
          });
          this.availableDevices[
            this.#availableDevices.indexOf(existingAvailableDevice)
          ] = existingConnectedDevice;
          didUpdateAvailableDevices = true;
        }
        return;
      }

      if (existingConnectedDevice) {
        this.#pushAvailableDevice(existingConnectedDevice, false);
        didUpdateAvailableDevices = true;
        return;
      }

      const device = new Device();
      const connectionManager = new WebBluetoothConnectionManager();
      connectionManager.device = bluetoothDevice;
      if (bluetoothDevice.name) {
        // @ts-expect-error
        device._informationManager.updateName(
          deviceInformation.name ?? bluetoothDevice.name,
        );
      }
      // @ts-expect-error
      device._informationManager.updateType(deviceInformation.type);
      device.connectionManager = connectionManager;
      this.#pushAvailableDevice(device, false);
      didUpdateAvailableDevices = true;
    });
    if (didUpdateAvailableDevices) {
      this.#dispatchAvailableDevices();
    }
    return this.availableDevices;
  }

  // STATIC EVENTLISTENERS

  #eventDispatcher: DeviceManagerEventDispatcher = new EventDispatcher(
    this as DeviceManager,
    DeviceManagerEventTypes,
  );

  get addEventListener() {
    return this.#eventDispatcher.addEventListener;
  }
  get #dispatchEvent() {
    return this.#eventDispatcher.dispatchEvent;
  }
  get removeEventListener() {
    return this.#eventDispatcher.removeEventListener;
  }
  get removeEventListeners() {
    return this.#eventDispatcher.removeEventListeners;
  }
  get waitForEvent() {
    return this.#eventDispatcher.waitForEvent;
  }
  // removeAllEventListeners() {
  //   this.#eventDispatcher.removeAllEventListeners();
  // }

  #onDeviceConnected(deviceEvent: DeviceEventMap["connected"]) {
    const { target: device } = deviceEvent;
    this.#onDeviceIsConnected(device);
  }
  #onDeviceNotConnected(deviceEvent: DeviceEventMap["notConnected"]) {
    const { target: device } = deviceEvent;
    this.#onDeviceIsConnected(device);
  }
  /** (an incompatible device isn't connected, but is available, so its firmware can be updated) */
  #onDeviceIncompatible(deviceEvent: DeviceEventMap["incompatible"]) {
    const { target: device } = deviceEvent;
    const existingAvailableDevice = this.availableDevices.find(
      (_device) =>
        _device != device && _device.bluetoothId == device.bluetoothId,
    );
    if (existingAvailableDevice) {
      this.#availableDevices[
        this.#availableDevices.indexOf(existingAvailableDevice)
      ] = device;
      this.#dispatchEvent("availableDevice", { device });
      this.#dispatchAvailableDevices();
    } else {
      this.#pushAvailableDevice(device);
    }
  }
  #onDeviceIsConnected(device: Device) {
    if (device.isConnected) {
      if (!this.#connectedDevices.includes(device)) {
        _console.log("adding device", device);
        this.#connectedDevices.push(device);
        if (
          this.useLocalStorage &&
          device.connectionType == "bluetooth" &&
          isInBrowser
        ) {
          const deviceInformation: LocalStorageDeviceInformation = {
            name: device.name,
            type: device.type,
            bluetoothId: device.bluetoothId!,
            id: device.id,
            ipAddress: device.ipAddress,
            wifiHostname: device.wifiHostname,
          };
          const deviceInformationIndex =
            this.#localStorageConfiguration!.devices.findIndex(
              (_deviceInformation) =>
                _deviceInformation.bluetoothId ==
                  deviceInformation.bluetoothId ||
                _deviceInformation.id == deviceInformation.id,
            );
          if (deviceInformationIndex == -1) {
            this.#localStorageConfiguration!.devices.push(deviceInformation);
          } else {
            this.#localStorageConfiguration!.devices[deviceInformationIndex] =
              deviceInformation;
          }
          this.#SaveToLocalStorage();
        }
        this.#dispatchConnectedDevices();
      } else {
        _console.log("device already included");
      }
    } else {
      if (this.#connectedDevices.includes(device)) {
        this.#removeConnectedDevice(device);
      } else {
        _console.log("device already not included");
      }
    }
    if (this.canGetDevices) {
      this.getDevices();
    }
    if (device.isConnected && !this.availableDevices.includes(device)) {
      const existingAvailableDevice = this.availableDevices.find(
        (_device) => _device.bluetoothId == device.bluetoothId,
      );
      _console.log({ existingAvailableDevice });
      if (existingAvailableDevice) {
        this.#availableDevices[
          this.#availableDevices.indexOf(existingAvailableDevice)
        ] = device;
        this.#dispatchEvent("availableDevice", { device });
      } else {
        this.#pushAvailableDevice(device, false);
      }
      this.#dispatchAvailableDevices();
    }
    this._checkDeviceAvailability(device);
  }
  #onDeviceEvent(deviceEvent: DeviceEventMap[WildcardEventType]) {
    const { type: deviceEventType, target: device, message } = deviceEvent;

    this.#dispatchEvent(wildcardDeviceEventType, {
      ...message,
      device,
      deviceEventType,
    });

    getDeviceManagerDeviceEventTypes(
      deviceEventType as DeviceEventType,
    ).forEach((eventType) => {
      this.#dispatchEvent(eventType, {
        ...message,
        device,
      });
    });
  }

  private _checkDeviceAvailability(device: Device) {
    if (
      !device.isConnected &&
      !device.isAvailable &&
      this.#availableDevices.includes(device)
    ) {
      this.#removeAvailableDevice(device);
    }
  }

  #pushAvailableDevice(device: Device, dispatchAvailableDevices = true) {
    if (this.#availableDevices.includes(device)) {
      return;
    }
    if (device.bluetoothId) {
      this.bluetoothDeviceMap[device.bluetoothId] = device;
    }
    _console.log("#pushAvailableDevice", device);
    this.#availableDevices.push(device);
    this.#dispatchEvent("availableDevice", { device });
    if (dispatchAvailableDevices) {
      this.#dispatchAvailableDevices();
    }
  }
  #removeAvailableDevice(device: Device, dispatchAvailableDevices = true) {
    if (!this.#availableDevices.includes(device)) {
      return;
    }
    _console.log("#removeAvailableDevice", device);
    const deviceIndex = this.#availableDevices.indexOf(device);
    this.#availableDevices.splice(deviceIndex, 1);
    this.#dispatchEvent("unavailableDevice", { device });
    if (dispatchAvailableDevices) {
      this.#dispatchAvailableDevices();
    }
  }
  #dispatchAvailableDevices() {
    _console.log({ availableDevices: this.availableDevices });
    this.#dispatchEvent("availableDevices", {
      availableDevices: this.availableDevices,
    });
  }

  #pushConnectedDevice(device: Device, dispatchConnectedDevices = true) {
    if (this.#connectedDevices.includes(device)) {
      return;
    }
    _console.log("#pushConnectedDevice", device);
    this.#connectedDevices.push(device);
    if (dispatchConnectedDevices) {
      this.#dispatchConnectedDevices();
    }
  }
  #removeConnectedDevice(device: Device, dispatchConnectedDevices = true) {
    if (!this.#connectedDevices.includes(device)) {
      return;
    }
    _console.log("#removeConnectedDevice", device);
    this.#connectedDevices.splice(this.#connectedDevices.indexOf(device), 1);
    if (dispatchConnectedDevices) {
      this.#dispatchConnectedDevices();
    }
  }
  #dispatchConnectedDevices() {
    _console.log({ connectedDevices: this.connectedDevices });
    this.#dispatchEvent("connectedDevices", {
      connectedDevices: this.connectedDevices,
    });
  }
}

export default DeviceManager.shared;
