import type * as Noble from "@stoprocent/noble";
import type NobleInstance from "@stoprocent/noble";
import os from "os";
import { createLogger } from "../../utils/Logger.ts";
import { missingOptionalPackageError, tryLoadOptionalPackage } from "../../utils/optionalPackages.ts";
import { allServiceUUIDs, serviceUUIDs as mainServiceUUIDs } from "../../connection/bluetooth/bluetoothUUIDs.ts";
import NobleDfuTransport from "../../firmware/dfu/NobleDfuTransport.ts";
import { incrementBluetoothAddress } from "../../firmware/dfu/DfuUtils.ts";
import type { BluetoothAdapter, BluetoothAdapterService } from "./BluetoothAdapter.ts";

const logger = createLogger("nobleAdapter", { log: false });

const isLinux = os.platform() == "linux";

/** noble's uuids: lowercase without dashes, 16-bit ones as 4 characters */
function toNobleUUID(uuid: string) {
  uuid = uuid.toLowerCase().replaceAll("-", "");
  if (/^0000[0-9a-f]{4}00001000800000805f9b34fb$/.test(uuid)) {
    return uuid.slice(4, 8);
  }
  return uuid;
}
/** a Buffer's bytes (a Buffer can be a slice of a larger, shared ArrayBuffer) */
function toDataView(buffer: Buffer) {
  return new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
}

/** how long noble's state can stay "unknown" after it starts (before it says whether Bluetooth is on) */
const initialStateTimeout = 3_000;
/** on Linux, how long a connection waits for the device's next advertisement before connecting anyway */
const linuxAdvertisementTimeout = 5_000;

/** noble's bindings ("default": the platform's) and their options, as for noble's withBindings() */
export type NobleAdapterOptions = { bindings?: Noble.BindingType } & Noble.WithBindingsOptions;

/**
 * Node's Bluetooth: the "@stoprocent/noble" package, as a BluetoothAdapter (so Node uses the same scanner and
 * connections as the other Bluetooth libraries). The SDK uses it automatically in Node, with noble's default instance.
 *
 * For other bindings or options (another HCI adapter, a UART dongle, the HCI user channel, BLE 5 extended mode...),
 * create one with them, before Bluetooth is first used (eg right after loading the SDK):
 *
 *     BW.useBluetoothAdapter(BW.nobleAdapter({ bindings: "hci", deviceId: 1 }));
 *
 * (noble's environment variables, eg NOBLE_HCI_DEVICE_ID, work too.)
 *
 * Linux (noble's HCI socket bindings): scanning isn't filtered by service (it then misses devices), so the
 * advertisements are filtered here, and a device is connected to when its next advertisement arrives while scanning
 */
export function nobleAdapter(options?: NobleAdapterOptions): BluetoothAdapter {
  const nobleModule = tryLoadOptionalPackage<typeof NobleInstance & typeof Noble>("@stoprocent/noble");
  // (noble's default instance unless it's given options: the one firmware updates use by default, too)
  let noble: typeof NobleInstance | undefined;
  if (nobleModule) {
    if (options) {
      const { bindings = "default", ...bindingsOptions } = options;
      noble = nobleModule.withBindings(bindings, bindingsOptions);
    } else {
      noble = nobleModule;
    }
  }

  const peripherals = new Map<string, Noble.Peripheral>();
  /** each connected device's characteristics, by `${service}/${characteristic}` (noble uuids) */
  const characteristics = new Map<string, Map<string, Noble.Characteristic>>();
  /** the notification listeners, to remove them when the device disconnects or notifications start again */
  const notificationListeners = new Map<Noble.Characteristic, (data: Buffer, isNotification: boolean) => void>();

  /** called at a peripheral's next advertisement (for the Linux connection: see connect) */
  const advertisementWaiters = new Map<string, () => void>();

  let isScanning = false;
  let onScanResult: Parameters<BluetoothAdapter["startScan"]>[1] | undefined;
  const mainServiceUUID = toNobleUUID(mainServiceUUIDs[0] as string);

  function getNoble() {
    if (!noble) {
      throw missingOptionalPackageError("@stoprocent/noble", "Bluetooth");
    }
    return noble;
  }
  function getPeripheral(deviceId: string) {
    const peripheral = peripherals.get(deviceId);
    if (!peripheral) {
      throw Error(`no Bluetooth device "${deviceId}" (it has to be discovered first)`);
    }
    return peripheral;
  }
  function getCharacteristic(deviceId: string, service: string, characteristic: string) {
    const found = characteristics.get(deviceId)?.get(`${toNobleUUID(service)}/${toNobleUUID(characteristic)}`);
    if (!found) {
      throw Error(`no characteristic "${characteristic}" in service "${service}" of "${deviceId}"`);
    }
    return found;
  }
  /** the device's characteristics and their listeners, once it's disconnected */
  function forget(deviceId: string) {
    characteristics.get(deviceId)?.forEach((characteristic) => {
      const listener = notificationListeners.get(characteristic);
      if (listener) {
        characteristic.removeListener("data", listener);
        notificationListeners.delete(characteristic);
      }
    });
    characteristics.delete(deviceId);
  }

  function onDiscover(peripheral: Noble.Peripheral) {
    // (only the SDK's devices: on Linux the scan isn't filtered, and other scans, eg for a DFU bootloader, find others)
    const serviceUuids = (peripheral.advertisement?.serviceUuids ?? []).map(toNobleUUID);
    if (!serviceUuids.includes(mainServiceUUID)) {
      return;
    }
    peripherals.set(peripheral.id, peripheral);
    advertisementWaiters.get(peripheral.id)?.();
    if (!isScanning) {
      return;
    }
    const { localName, manufacturerData } = peripheral.advertisement;
    onScanResult?.({
      deviceId: peripheral.id,
      name: localName,
      rssi: peripheral.rssi,
      manufacturerData: manufacturerData ? toDataView(manufacturerData) : undefined,
    });
  }

  return {
    name: "noble",

    unavailableError() {
      return noble ? undefined : missingOptionalPackageError("@stoprocent/noble", "Bluetooth scanning");
    },

    async initialize() {
      noble?.on("discover", onDiscover);
    },
    async isEnabled() {
      if (!noble) {
        return false;
      }
      if (noble.state == "unknown") {
        // (just started: its bindings say whether Bluetooth is on soon after)
        await new Promise<void>((resolve) => {
          const timeoutId = setTimeout(done, initialStateTimeout);
          function done() {
            clearTimeout(timeoutId);
            noble!.removeListener("stateChange", done);
            resolve();
          }
          noble!.on("stateChange", done);
        });
      }
      return noble.state == "poweredOn";
    },
    onEnabledChange(callback) {
      noble?.on("stateChange", (state: string) => callback(state == "poweredOn"));
    },

    async startScan(serviceUUIDs, onResult) {
      onScanResult = onResult;
      isScanning = true;
      // (with duplicates: the SDK updates each device's rssi, and expires the ones it stops hearing from)
      await getNoble().startScanningAsync(isLinux ? [] : serviceUUIDs.map(toNobleUUID), true);
    },
    async stopScan() {
      isScanning = false;
      onScanResult = undefined;
      await noble?.stopScanningAsync();
    },

    async connect(deviceId, onDisconnect) {
      const peripheral = getPeripheral(deviceId);
      if (isLinux && isScanning) {
        // (the HCI socket bindings connect more reliably right after an advertisement)
        await new Promise<void>((resolve) => {
          const timeoutId = setTimeout(done, linuxAdvertisementTimeout);
          function done() {
            clearTimeout(timeoutId);
            advertisementWaiters.delete(deviceId);
            resolve();
          }
          advertisementWaiters.set(deviceId, done);
        });
      }
      // https://github.com/stoprocent/noble/pull/75 (the MTU, on Linux)
      // @ts-expect-error
      await peripheral.connectAsync(isLinux ? { mtu: 512 } : undefined);
      peripheral.once("disconnect", () => {
        logger.log("disconnected", deviceId);
        forget(deviceId);
        onDisconnect();
      });
    },
    async disconnect(deviceId) {
      await peripherals.get(deviceId)?.disconnectAsync();
    },

    async getServices(deviceId) {
      const peripheral = getPeripheral(deviceId);
      // the services it has, of the SDK's (some are optional, eg DFU: discoverSomeServicesAndCharacteristics would fail
      // without them). On Linux, services don't show up when they're asked for by uuid
      const services = isLinux
        ? await peripheral.discoverServicesAsync()
        : await peripheral.discoverServicesAsync((allServiceUUIDs as string[]).map(toNobleUUID));
      const serviceCharacteristics: Noble.Characteristic[][] = [];
      for (const service of services) {
        serviceCharacteristics.push(await service.discoverCharacteristicsAsync());
      }
      forget(deviceId);
      const found = new Map<string, Noble.Characteristic>();
      characteristics.set(deviceId, found);
      return services.map(
        (service, index): BluetoothAdapterService => ({
          uuid: service.uuid,
          characteristics: serviceCharacteristics[index].map((characteristic) => {
            found.set(`${toNobleUUID(service.uuid)}/${toNobleUUID(characteristic.uuid)}`, characteristic);
            const properties = characteristic.properties as string[];
            return {
              uuid: characteristic.uuid,
              properties: {
                read: properties.includes("read"),
                write: properties.includes("write"),
                writeWithoutResponse: properties.includes("writeWithoutResponse"),
                notify: properties.includes("notify"),
                indicate: properties.includes("indicate"),
              },
            };
          }),
        }),
      );
    },

    async startNotifications(deviceId, service, characteristic, onValue) {
      const found = getCharacteristic(deviceId, service, characteristic);
      const previousListener = notificationListeners.get(found);
      if (previousListener) {
        found.removeListener("data", previousListener);
      }
      // (only notifications: noble also emits "data" for reads, which read() returns itself)
      const listener = (data: Buffer, isNotification: boolean) => {
        if (isNotification) {
          onValue(toDataView(data));
        }
      };
      notificationListeners.set(found, listener);
      found.on("data", listener);
      await found.subscribeAsync();
    },
    async read(deviceId, service, characteristic) {
      return toDataView(await getCharacteristic(deviceId, service, characteristic).readAsync());
    },
    async write(deviceId, service, characteristic, value, withResponse) {
      const buffer = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
      await getCharacteristic(deviceId, service, characteristic).writeAsync(buffer, !withResponse);
    },

    reset() {
      noble?.reset();
    },

    createDfuTransport(type, deviceId, scanner) {
      const peripheral = getPeripheral(deviceId);
      if (type == "legacyDfu") {
        // the legacy bootloader keeps the app's address (and uses directed advertising): the same peripheral
        return new NobleDfuTransport({ type, peripheral, noble });
      }
      // the secure bootloader advertises as "DfuTarg" at the app's address + 1
      return new NobleDfuTransport({
        type,
        expectedAddress: incrementBluetoothAddress(peripheral.address),
        scanner,
        noble,
      });
    },
  };
}
