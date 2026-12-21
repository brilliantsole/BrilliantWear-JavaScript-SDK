import {
  ConnectionStatus,
  ConnectionType,
} from "./connection/BaseConnectionManager.ts";
import { DeviceType } from "./InformationManager.ts";
import { createLogger } from "./utils/Logger.ts";
import { isInBrowser } from "./utils/environment.ts";
import { addEventListeners } from "./utils/EventUtils.ts";
import { wait } from "./utils/Timer.ts";

import Device from "./Device.ts";
import {
  BoundDeviceEventListeners,
  DeviceEventMap,
  DeviceEventMessages,
  DeviceEventType,
  DeviceEventTypes,
} from "./DeviceEvents.ts";
import EventDispatcher, { Listenable, EventDispatcherTypes, WildcardEventType, wildcardEventType } from "./utils/EventDispatcher.ts";
import { capitalizeFirstCharacter } from "./utils/stringUtils.ts";
import EventStream from "./utils/EventStream.ts";
import {
  AddPrefixToInterfaceKeys,
  ExtendInterfaceValues,
  IfAny,
  KeyOf,
  Singleton,
} from "./utils/TypeScriptUtils.ts";
import { WifiAccessPointIpAddress } from "./WifiManager.ts";
import WebBluetoothConnectionManager from "./connection/bluetooth/WebBluetoothConnectionManager.ts";
import VirtualConnectionManager, {
  VirtualDeviceAdapter,
} from "./connection/virtual/VirtualConnectionManager.ts";
import { bluetooth, bluetoothUnavailableError } from "#platform/bluetooth";
// (through index.ts: a direct import changes the order modules load in)
import ScannerManager from "./scanner/ScannerManager.ts";
import type DiscoveredDevice from "./scanner/DiscoveredDevice.ts";

const logger = createLogger("DeviceManager", { log: false });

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

/**
 * one physical device, in DeviceManager.devices: its Device (once there is one) and/or its DiscoveredDevice (while a
 * scanner sees it)
 */
export interface DeviceEntry {
  /** stays the same while the entry is in the list, even when the entry's device or discovered device changes (eg for keyed lists in a UI) */
  readonly key: string;
  /** the device's hardware id: the same over every connection type (known once it has connected) */
  readonly id?: string;
  /** the Device: the connected one, if there's more than one (eg one over Bluetooth and one through a server) */
  readonly device?: Device;
  /** every Device for this physical device */
  readonly devices: readonly Device[];
  /** its DiscoveredDevice, while a scanner sees it */
  readonly discoveredDevice?: DiscoveredDevice;
}

const BaseDeviceManagerEventTypes = [
  "devices",
  "availableDevice",
  "unavailableDevice",
  "availableDevices",
  "connectedDevices",
  "canConnectViaBluetooth",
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
  devices: { devices: DeviceEntry[] };
  availableDevice: { device: Device };
  unavailableDevice: { device: Device };
  availableDevices: { availableDevices: Device[] };
  connectedDevices: { connectedDevices: Device[] };
  canConnectViaBluetooth: { canConnectViaBluetooth: boolean };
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
class DeviceManager extends Listenable<DeviceManager, DeviceManagerEventType, DeviceManagerEventMessages> {
  static readonly shared: DeviceManager;

  constructor() {
    super(DeviceManagerEventTypes);
    // @ts-expect-error
    Device.OnDevice = this._onDevice.bind(this);
    // @ts-expect-error
    Device.OnDeviceConnectionStatusUpdated =
      this._onDeviceConnectionStatusUpdated.bind(this);

    if (isInBrowser && bluetooth) {
      // (eg the computer's Bluetooth adapter is unplugged)
      bluetooth.addEventListener?.("availabilitychanged", () =>
        this.#updateCanConnectViaBluetooth(),
      );
      this.#updateCanConnectViaBluetooth();
    }

    // (after every module has loaded: the ScannerManager is created after this)
    queueMicrotask(() => {
      ScannerManager.addEventListener("discoveredDevices", () =>
        this.#updateDevices(),
      );
      this.#updateDevices();
    });
  }

  // DEVICES
  #devices: DeviceEntry[] = [];
  /**
   * every device the SDK knows about, one entry per physical device: its Device and/or its DiscoveredDevice.
   *
   * A device is the same entry over every connection type once it has connected (they're matched by their hardware
   * id), and before that by its bluetoothId. Updated with the "devices" event. (a copy: changing it doesn't change the
   * SDK's list)
   */
  get devices() {
    return this.#devices.slice();
  }
  #updateDevices() {
    const discoveredDevices = Object.values(ScannerManager.discoveredDevices);
    // (and a discovered device's Device while it's connecting: it's available once it has connected)
    const devices = [...this.#availableDevices];
    discoveredDevices.forEach((discoveredDevice) => {
      const { device } = discoveredDevice;
      if (device && !devices.includes(device)) {
        devices.push(device);
      }
    });
    const items: (Device | DiscoveredDevice)[] = [...devices, ...discoveredDevices];

    // (groups: the items that are the same physical device)
    const parents = items.map((_, index) => index);
    const find = (index: number): number =>
      parents[index] == index ? index : (parents[index] = find(parents[index]));
    const union = (a: number, b: number) => {
      parents[find(a)] = find(b);
    };
    const indexByKey = new Map<string, number>();
    const link = (key: string | undefined, index: number) => {
      if (!key) {
        return;
      }
      const otherIndex = indexByKey.get(key);
      if (otherIndex == undefined) {
        indexByKey.set(key, index);
      } else {
        union(index, otherIndex);
      }
    };
    items.forEach((item, index) => {
      if (item instanceof Device) {
        link(item.id && `id:${item.id}`, index);
        link(item.bluetoothId && `bluetoothId:${item.bluetoothId}`, index);
      } else {
        link(item.bluetoothId && `bluetoothId:${item.bluetoothId}`, index);
        if (item.device) {
          link(item.device.id && `id:${item.device.id}`, index);
          const deviceIndex = items.indexOf(item.device);
          if (deviceIndex != -1) {
            union(index, deviceIndex);
          }
        }
      }
    });
    const groups = new Map<number, (Device | DiscoveredDevice)[]>();
    items.forEach((item, index) => {
      const root = find(index);
      groups.set(root, [...(groups.get(root) ?? []), item]);
    });

    const previousDevices = this.#devices;
    const usedKeys = new Set<string>();
    let newDevices: DeviceEntry[] = [];
    groups.forEach((group) => {
      const groupDevices = group.filter((item) => item instanceof Device) as Device[];
      const groupDiscoveredDevices = group.filter(
        (item) => !(item instanceof Device),
      ) as DiscoveredDevice[];
      const device =
        groupDevices.find((device) => device.isConnected) ?? groupDevices[0];
      const discoveredDevice =
        groupDiscoveredDevices.find((discoveredDevice) => !discoveredDevice.expired) ??
        groupDiscoveredDevices[0];
      const id = groupDevices.find((device) => device.id)?.id;

      const previous = previousDevices.find(
        (entry) =>
          !usedKeys.has(entry.key) &&
          (entry.devices.some((device) => groupDevices.includes(device)) ||
            (entry.discoveredDevice &&
              groupDiscoveredDevices.includes(entry.discoveredDevice))),
      );
      let key = previous?.key ?? id ?? device?.bluetoothId ?? discoveredDevice!.bluetoothId;
      while (usedKeys.has(key)) {
        key += "+";
      }
      usedKeys.add(key);

      const isSame =
        previous &&
        previous.key == key &&
        previous.id == id &&
        previous.device == device &&
        previous.discoveredDevice == discoveredDevice &&
        previous.devices.length == groupDevices.length &&
        previous.devices.every((device, index) => device == groupDevices[index]);
      newDevices.push(
        isSame
          ? previous
          : Object.freeze({
              key,
              id,
              device,
              devices: Object.freeze(groupDevices),
              discoveredDevice,
            }),
      );
    });

    // (in the order they first appeared)
    const previousKeys = previousDevices.map((entry) => entry.key);
    newDevices.sort((a, b) => {
      const aIndex = previousKeys.indexOf(a.key);
      const bIndex = previousKeys.indexOf(b.key);
      return (aIndex == -1 ? Infinity : aIndex) - (bIndex == -1 ? Infinity : bIndex);
    });

    const didChange =
      newDevices.length != previousDevices.length ||
      newDevices.some((entry, index) => entry != previousDevices[index]);
    if (!didChange) {
      return;
    }
    this.#devices = newDevices;
    logger.log({ devices: this.#devices });
    this.dispatchEvent("devices", { devices: this.devices });
  }

  // DEVICE LISTENERS
  #boundDeviceEventListeners: BoundDeviceEventListeners = {
    id: () => this.#updateDevices(),
    connectionStatus: () => this.#updateDevices(),
    notConnected: this.#onDeviceNotConnected.bind(this),
    connected: this.#onDeviceConnected.bind(this),
    incompatible: this.#onDeviceIncompatible.bind(this),
    [wildcardEventType]: this.#onDeviceEvent.bind(this),
  };
  private _onDevice(device: Device) {
    addEventListeners(device, this.#boundDeviceEventListeners);
  }

  // CONNECTION STATUS
  /** @internal (for the SDK's own classes) */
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
    // (a copy: changing it doesn't change the SDK's list)
    return this.#connectedDevices.slice();
  }

  /**
   * A stream from each connected device - the ones connected now and the ones that connect later - with the device
   * each value came from. Each device's stream ends when it disconnects (and starts again if it reconnects).
   * @param streamOf the stream to follow for each device
   * @example
   * BW.DeviceManager.forEachDevice((device) => device.stream("batteryLevel", { immediate: true }))
   *   .subscribe(({ device, value }) => console.log(device.name, value.batteryLevel));
   */
  forEachDevice<T>(
    streamOf: (device: Device) => EventStream<T, any>,
  ): EventStream<{ device: Device; value: T }, DeviceManagerEventType> {
    return new EventStream<{ device: Device; value: T }, DeviceManagerEventType>(
      (emit, _end, signal) => {
        const following = new Set<Device>();
        const follow = (device: Device) => {
          if (following.has(device) || !device.isConnected) {
            return;
          }
          following.add(device);
          streamOf(device)
            .until(device.stream("notConnected"))
            .subscribe((value) => emit({ device, value }), {
              signal,
              onEnd: () => following.delete(device),
            });
        };
        this.addEventListener("deviceConnected", (event) => follow(event.message.device), { signal });
        this.connectedDevices.forEach(follow);
      },
      (type) => this.stream(type),
    );
  }

  // WI-FI HOSTNAMES
  // (the devices with Wi-Fi this browser has connected to, for wifiAddresses: an advertisement doesn't have them)
  #wifiHostnamesKey = "BW.wifiHostnames";
  get #storage() {
    try {
      // (throws in a sandboxed iframe without "allow-same-origin", and when the user blocks storage)
      return isInBrowser ? (globalThis.localStorage as Storage | undefined) : undefined;
    } catch {
      return undefined;
    }
  }
  #loadWifiHostnames(): string[] {
    try {
      const hostnames = JSON.parse(this.#storage?.getItem(this.#wifiHostnamesKey) ?? "[]");
      return Array.isArray(hostnames) ? hostnames.filter((hostname) => typeof hostname == "string") : [];
    } catch {
      return [];
    }
  }
  #rememberWifiHostname(device: Device) {
    const { wifiHostname } = device;
    if (!wifiHostname || !this.#storage) {
      return;
    }
    // (most recent last)
    const hostnames = this.#loadWifiHostnames().filter((hostname) => hostname != wifiHostname);
    hostnames.push(wifiHostname);
    try {
      this.#storage.setItem(this.#wifiHostnamesKey, JSON.stringify(hostnames));
    } catch (error) {
      logger.warn("couldn't remember the device's Wi-Fi hostname", error);
    }
  }

  // WI-FI
  /**
   * the addresses connectViaWifi tries by default: the hostnames of the devices with Wi-Fi this browser has connected
   * to (most recent first), then the access point address (192.168.4.1)
   */
  get wifiAddresses() {
    const hostnames = this.#loadWifiHostnames().reverse();
    return [...new Set([...hostnames, WifiAccessPointIpAddress])];
  }
  /**
   * connects over Wi-Fi to the device at the first of `addresses` (IP addresses or ".local" hostnames) that answers,
   * trying them one at a time, and resolves to that device - or to undefined when none answers (each gets `timeout` ms).
   * A device on other firmware resolves too, with connectionStatus "incompatible" (only its firmware can be updated).
   *
   * With no addresses, it tries wifiAddresses: the devices with Wi-Fi this browser has connected to, then the access
   * point address.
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

      logger.log(`trying "${address}"...`);
      const device = new Device();
      const abortController = new AbortController();
      const { signal } = abortController;
      const didReach = await Promise.race([
        device
          .connect({ type: "webSocket", ipAddress: address })
          .then(() => device.connectionStatus == "connected" || device.connectionStatus == "incompatible")
          .catch(() => false),
        device
          .waitForEvent("notConnected", { signal })
          .then(() => false)
          .catch(() => false), // (rejects when aborted below)
        wait(timeout, signal).then(() => false),
      ]);
      abortController.abort();
      if (didReach) {
        logger.log(`found a device at "${address}"`);
        return device;
      }
      logger.log(`no device at "${address}"`);
      try {
        await device.disconnect();
      } catch (error) {
        logger.log(error);
      }
    }
    return undefined;
  }

  // BLUETOOTH
  #canConnectViaBluetooth = isInBrowser && Boolean(bluetooth);
  /**
   * Whether connectViaBluetooth can open the browser's device chooser: the browser has Web Bluetooth (not eg Firefox
   * or Safari), and a Bluetooth adapter (it becomes false when the browser says it has none, and follows it if that
   * changes - see the "canConnectViaBluetooth" event).
   *
   * Without it, devices are found by scanning (ScannerManager), eg in Node or a Capacitor app.
   *
   * It's also false in a page that isn't allowed to use Bluetooth: a cross-origin iframe without allow="bluetooth", or a
   * sandboxed one (its client can ask the page around it instead: see client.canConnectViaBluetooth). It starts as
   * whether the browser has Web Bluetooth, and is corrected once the browser says (right after loading): follow its
   * event rather than reading it once
   */
  get canConnectViaBluetooth() {
    return this.#canConnectViaBluetooth;
  }
  async #updateCanConnectViaBluetooth() {
    let canConnectViaBluetooth = false;
    try {
      canConnectViaBluetooth = Boolean(await bluetooth?.getAvailability());
    } catch (error) {
      logger.log("couldn't get the Bluetooth availability", error);
    }
    if (canConnectViaBluetooth == this.#canConnectViaBluetooth) {
      return;
    }
    this.#canConnectViaBluetooth = canConnectViaBluetooth;
    logger.log({ canConnectViaBluetooth });
    this.dispatchEvent("canConnectViaBluetooth", { canConnectViaBluetooth });
  }

  /**
   * Opens the browser's Bluetooth device chooser, and connects to the device the user picks (call it from a user
   * gesture, eg an "Add Device" button's click). Resolves to that device once it's connected - or to undefined when
   * the user cancels the chooser, or it couldn't connect. A device on other firmware resolves too, with
   * connectionStatus "incompatible" (only its firmware can be updated).
   *
   * Picking a device the app already has resolves to that Device (reconnecting it if it isn't connected).
   *
   * The device reaches the rest of the app the same way as any other: DeviceManager's events (eg "deviceConnected")
   * and lists. `signal` cancels connecting. See canConnectViaBluetooth (throws without it: in Node, or a browser
   * without Web Bluetooth, devices are found by scanning - see ScannerManager)
   */
  async connectViaBluetooth({
    signal,
  }: { signal?: AbortSignal } = {}): Promise<Device | undefined> {
    if (!bluetooth) {
      const error = bluetoothUnavailableError();
      error.message += ": find devices by scanning instead (see ScannerManager)";
      throw error;
    }
    const isConnectedOrIncompatible = (device: Device) =>
      device.isConnected || device.connectionStatus == "incompatible";

    const device = new Device();
    const connectionManager = new WebBluetoothConnectionManager();
    device.connectionManager = connectionManager;
    await device.connect({ type: "bluetooth", signal });
    if (isConnectedOrIncompatible(device)) {
      return device;
    }

    // a device the app already has
    const pickedConnectionManager = connectionManager._pickedConnectionManager;
    const existingDevice =
      pickedConnectionManager &&
      Device._getDeviceByConnectionManager(pickedConnectionManager);
    if (!existingDevice) {
      return undefined;
    }
    logger.log("picked a device the app already has", existingDevice);
    if (existingDevice.connectionStatus == "connecting") {
      const abortController = new AbortController();
      const options = { signal: abortController.signal };
      await Promise.race([
        existingDevice.waitForEvent("isConnected", options),
        existingDevice.waitForEvent("incompatible", options),
        existingDevice.waitForEvent("notConnected", options),
      ]).catch(() => {});
      abortController.abort();
    } else if (!isConnectedOrIncompatible(existingDevice)) {
      await existingDevice.connect({ type: "bluetooth", reconnect: true });
    }
    return isConnectedOrIncompatible(existingDevice) ? existingDevice : undefined;
  }

  // VIRTUAL DEVICES
  /**
   * Connects a virtual device: a device made in code (a phone's sensors, a prototype, recorded data played back, a
   * test...), which the app - and servers, which pass it on to their clients - use like any other. The adapter says
   * what it is and gives its sensors' values (see VirtualDeviceAdapter). Resolves to the device once it's connected.
   *
   * To push values, change it while it's connected, or answer messages, pass a VirtualConnectionManager made from the
   * adapter, and keep it (see VirtualConnectionManager). Passing one again connects the same device again.
   *
   * ```js
   * const device = await DeviceManager.connectVirtualDevice({
   *   name: "Virtual Insole",
   *   type: "leftInsole",
   *   sensorTypes: ["pressure"],
   *   numberOfPressureSensors: 2,
   *   getSensorData: (sensorType) => [Math.random(), Math.random()],
   * });
   * ```
   */
  async connectVirtualDevice(
    adapterOrConnection: VirtualDeviceAdapter | VirtualConnectionManager,
    { signal }: { signal?: AbortSignal } = {},
  ): Promise<Device> {
    const connectionManager =
      adapterOrConnection instanceof VirtualConnectionManager
        ? adapterOrConnection
        : new VirtualConnectionManager(adapterOrConnection);
    let device = Device._getDeviceByConnectionManager(connectionManager);
    if (!device) {
      device = new Device();
      device.connectionManager = connectionManager;
    }
    await device.connect({ type: "virtual", signal });
    return device;
  }

  // AVAILABLE DEVICES
  #availableDevices: Device[] = [];
  get availableDevices() {
    // (a copy: changing it doesn't change the SDK's list)
    return this.#availableDevices.slice();
  }
  getAvailableDeviceByBluetoothId(
    bluetoothId: string,
    connectionType?: ConnectionType,
  ) {
    return this.availableDevices.find((device) => {
      // (a device with a connection of that type, in use or not)
      if (connectionType && !device._getConnectionManager(connectionType)) {
        return false;
      }
      return device.bluetoothId == bluetoothId;
    });
  }


  // STATIC EVENTLISTENERS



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
      this.dispatchEvent("availableDevice", { device });
      this.#dispatchAvailableDevices();
    } else {
      this.#pushAvailableDevice(device);
    }
  }
  #onDeviceIsConnected(device: Device) {
    if (device.isConnected) {
      if (!this.#connectedDevices.includes(device)) {
        logger.log("adding device", device);
        this.#connectedDevices.push(device);
        this.#rememberWifiHostname(device);
        this.#dispatchConnectedDevices();
      } else {
        logger.log("device already included");
      }
    } else {
      if (this.#connectedDevices.includes(device)) {
        this.#removeConnectedDevice(device);
      } else {
        logger.log("device already not included");
      }
    }
    if (device.isConnected && !this.availableDevices.includes(device)) {
      const existingAvailableDevice = this.availableDevices.find(
        (_device) => _device.bluetoothId == device.bluetoothId,
      );
      logger.log({ existingAvailableDevice });
      if (existingAvailableDevice) {
        this.#availableDevices[
          this.#availableDevices.indexOf(existingAvailableDevice)
        ] = device;
        this.dispatchEvent("availableDevice", { device });
      } else {
        this.#pushAvailableDevice(device, false);
      }
      this.#dispatchAvailableDevices();
    }
    this._checkDeviceAvailability(device);
  }
  #onDeviceEvent(deviceEvent: DeviceEventMap[WildcardEventType]) {
    const { type: deviceEventType, target: device, message } = deviceEvent;

    this.dispatchEvent(wildcardDeviceEventType, {
      ...message,
      device,
      deviceEventType,
    });

    getDeviceManagerDeviceEventTypes(
      deviceEventType as DeviceEventType,
    ).forEach((eventType) => {
      this.dispatchEvent(eventType, {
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
    logger.log("#pushAvailableDevice", device);
    this.#availableDevices.push(device);
    this.dispatchEvent("availableDevice", { device });
    if (dispatchAvailableDevices) {
      this.#dispatchAvailableDevices();
    }
  }
  #removeAvailableDevice(device: Device, dispatchAvailableDevices = true) {
    if (!this.#availableDevices.includes(device)) {
      return;
    }
    logger.log("#removeAvailableDevice", device);
    const deviceIndex = this.#availableDevices.indexOf(device);
    this.#availableDevices.splice(deviceIndex, 1);
    this.dispatchEvent("unavailableDevice", { device });
    if (dispatchAvailableDevices) {
      this.#dispatchAvailableDevices();
    }
  }
  #dispatchAvailableDevices() {
    logger.log({ availableDevices: this.availableDevices });
    this.dispatchEvent("availableDevices", {
      availableDevices: this.availableDevices,
    });
    this.#updateDevices();
  }

  #pushConnectedDevice(device: Device, dispatchConnectedDevices = true) {
    if (this.#connectedDevices.includes(device)) {
      return;
    }
    logger.log("#pushConnectedDevice", device);
    this.#connectedDevices.push(device);
    if (dispatchConnectedDevices) {
      this.#dispatchConnectedDevices();
    }
  }
  #removeConnectedDevice(device: Device, dispatchConnectedDevices = true) {
    if (!this.#connectedDevices.includes(device)) {
      return;
    }
    logger.log("#removeConnectedDevice", device);
    this.#connectedDevices.splice(this.#connectedDevices.indexOf(device), 1);
    if (dispatchConnectedDevices) {
      this.#dispatchConnectedDevices();
    }
  }
  #dispatchConnectedDevices() {
    logger.log({ connectedDevices: this.connectedDevices });
    this.dispatchEvent("connectedDevices", {
      connectedDevices: this.connectedDevices,
    });
  }
}

export default DeviceManager.shared;
