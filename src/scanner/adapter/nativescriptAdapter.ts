import type { BluetoothAdapter, BluetoothAdapterService } from "./BluetoothAdapter.ts";
import { manufacturerDataToDataView } from "./BluetoothAdapter.ts";
import { createConsole } from "../../utils/Console.ts";

const _console = createConsole("nativescriptAdapter", { log: false });

// An adapter for @nativescript-community/ble. It takes the app's Bluetooth object (the app installs the plugin, so the
// SDK doesn't depend on it, and the app picks its version), and only calls it: see BluetoothAdapter.
// The plugin's types are described here as far as they're used (3.x)

interface NativeScriptCharacteristic {
  UUID: string;
  properties?: Partial<{
    read: boolean;
    write: boolean;
    writeWithoutResponse: boolean;
    notify: boolean;
    indicate: boolean;
  }>;
}
interface NativeScriptService {
  UUID: string;
  characteristics?: NativeScriptCharacteristic[];
}
interface NativeScriptPeripheral {
  UUID: string;
  name?: string;
  localName?: string;
  RSSI?: number | string;
  manufacturerId?: number;
  advertismentData?: { localName?: string; manufacturerData?: ArrayBuffer; manufacturerId?: number };
  services?: NativeScriptService[];
}
interface NativeScriptCharacteristicOptions {
  peripheralUUID: string;
  serviceUUID: string;
  characteristicUUID: string;
}
interface NativeScriptBluetooth {
  isBluetoothEnabled(): Promise<boolean>;
  startScanning(options: {
    filters?: { serviceUUID?: string }[];
    avoidDuplicates?: boolean;
    onDiscovered?: (peripheral: NativeScriptPeripheral) => void;
  }): Promise<void>;
  stopScanning(): Promise<void>;
  connect(options: {
    UUID: string;
    onDisconnected?: (peripheral: { UUID: string; name?: string }) => void;
    autoDiscoverAll?: boolean;
  }): Promise<{ services?: NativeScriptService[] } | void>;
  disconnect(options: { UUID: string }): Promise<void>;
  startNotifying(
    options: NativeScriptCharacteristicOptions & { onNotify: (result: { value: ArrayBuffer }) => void },
  ): Promise<unknown>;
  read(options: NativeScriptCharacteristicOptions): Promise<{ value: ArrayBuffer } | unknown>;
  write(options: NativeScriptCharacteristicOptions & { value: number[] }): Promise<unknown>;
  writeWithoutResponse(options: NativeScriptCharacteristicOptions & { value: number[] }): Promise<unknown>;
  requestMtu?(options: { peripheralUUID: string; value: number }): Promise<number>;
}

const toDataView = (value: ArrayBuffer | ArrayBufferView) =>
  ArrayBuffer.isView(value)
    ? new DataView(value.buffer, value.byteOffset, value.byteLength)
    : new DataView(value);

/**
 * An adapter for @nativescript-community/ble, from its Bluetooth object:
 *
 *     import { Bluetooth } from "@nativescript-community/ble";
 *     BW.useBluetoothAdapter(BW.nativescriptAdapter(new Bluetooth()));
 *
 * (Connecting discovers the device's services, so getServices returns them. Bluetooth being on is checked every few
 * seconds.)
 */
export function nativescriptAdapter(bluetooth: NativeScriptBluetooth): BluetoothAdapter {
  // the services found when connecting, by device
  const services: Map<string, BluetoothAdapterService[]> = new Map();
  const characteristic = (deviceId: string, service: string, characteristic: string) => ({
    peripheralUUID: deviceId,
    serviceUUID: service,
    characteristicUUID: characteristic,
  });

  return {
    name: "@nativescript-community/ble",
    isEnabled: () => bluetooth.isBluetoothEnabled(),
    startScan: async (serviceUUIDs, onResult) => {
      // (startScanning resolves when the scan ends - never, without "seconds" - so it isn't waited for. Its filters
      // must all match, and the SDK scans for one service)
      bluetooth
        .startScanning({
          filters: serviceUUIDs.map((serviceUUID) => ({ serviceUUID })),
          avoidDuplicates: false,
          onDiscovered: (peripheral) => {
            const advertisement = peripheral.advertismentData;
            const data = advertisement?.manufacturerData;
            const companyId = advertisement?.manufacturerId ?? peripheral.manufacturerId;
            onResult({
              deviceId: peripheral.UUID,
              name: advertisement?.localName ?? peripheral.localName ?? peripheral.name,
              rssi: peripheral.RSSI == undefined ? undefined : Number(peripheral.RSSI),
              // (with the company id split off, or still at its start)
              manufacturerData: data
                ? companyId == undefined
                  ? toDataView(data)
                  : manufacturerDataToDataView(companyId, data)
                : undefined,
            });
          },
        })
        .catch((error) => _console.error("scanning stopped", error));
    },
    stopScan: () => bluetooth.stopScanning(),
    connect: async (deviceId, onDisconnect) => {
      const peripheral = await bluetooth.connect({
        UUID: deviceId,
        autoDiscoverAll: true,
        onDisconnected: () => {
          services.delete(deviceId);
          onDisconnect();
        },
      });
      services.set(
        deviceId,
        (peripheral?.services ?? []).map((service) => ({
          uuid: service.UUID,
          characteristics: (service.characteristics ?? []).map((characteristic) => ({
            uuid: characteristic.UUID,
            properties: characteristic.properties,
          })),
        })),
      );
    },
    disconnect: async (deviceId) => {
      services.delete(deviceId);
      await bluetooth.disconnect({ UUID: deviceId });
    },
    getServices: async (deviceId) => services.get(deviceId) ?? [],
    startNotifications: async (deviceId, service, uuid, onValue) => {
      await bluetooth.startNotifying({
        ...characteristic(deviceId, service, uuid),
        onNotify: (result) => onValue(toDataView(result.value)),
      });
    },
    read: async (deviceId, service, uuid) => {
      const result = (await bluetooth.read(characteristic(deviceId, service, uuid))) as { value: ArrayBuffer };
      return toDataView(result.value);
    },
    write: async (deviceId, service, uuid, value, withResponse) => {
      // (the plugin takes an array of bytes)
      const bytes = Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
      const options = { ...characteristic(deviceId, service, uuid), value: bytes };
      if (withResponse) {
        await bluetooth.write(options);
      } else {
        await bluetooth.writeWithoutResponse(options);
      }
    },
    // (Android: iOS negotiates it, and the plugin rejects there - the SDK carries on)
    requestMtu: bluetooth.requestMtu
      ? (deviceId, mtu) => bluetooth.requestMtu!({ peripheralUUID: deviceId, value: mtu })
      : undefined,
  };
}
