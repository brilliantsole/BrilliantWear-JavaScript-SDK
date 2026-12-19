import type { BluetoothAdapter, BluetoothAdapterService } from "./BluetoothAdapter.ts";
import { manufacturerDataToDataView } from "./BluetoothAdapter.ts";

// Adapters for 2 Capacitor Bluetooth plugins. Each takes the plugin's object (the app imports the plugin, so the SDK
// doesn't depend on it, and the app picks its version), and only calls it: see BluetoothAdapter.
// The plugins' types are described here as far as they're used (any version with these calls works)

// @capacitor-community/bluetooth-le: its BleClient (not the BluetoothLe plugin object)

interface CommunityBleClient {
  initialize(options?: object): Promise<void>;
  isEnabled(): Promise<boolean>;
  startEnabledNotifications(callback: (enabled: boolean) => void): Promise<void>;
  requestLEScan(
    options: { services?: string[]; allowDuplicates?: boolean },
    callback: (result: {
      device: { deviceId: string; name?: string };
      localName?: string;
      rssi?: number;
      manufacturerData?: { [companyId: string]: DataView };
    }) => void,
  ): Promise<void>;
  stopLEScan(): Promise<void>;
  connect(deviceId: string, onDisconnect?: (deviceId: string) => void, options?: object): Promise<void>;
  disconnect(deviceId: string): Promise<void>;
  discoverServices(deviceId: string): Promise<void>;
  getServices(deviceId: string): Promise<BluetoothAdapterService[]>;
  startNotifications(
    deviceId: string,
    service: string,
    characteristic: string,
    callback: (value: DataView) => void,
  ): Promise<void>;
  read(deviceId: string, service: string, characteristic: string): Promise<DataView>;
  write(deviceId: string, service: string, characteristic: string, value: DataView): Promise<void>;
  writeWithoutResponse(deviceId: string, service: string, characteristic: string, value: DataView): Promise<void>;
  getDevices(deviceIds: string[]): Promise<{ deviceId: string; name?: string }[]>;
}

/**
 * An adapter for @capacitor-community/bluetooth-le, from its BleClient:
 *
 *     import { BleClient } from "@capacitor-community/bluetooth-le";
 *     BW.useBluetoothAdapter(BW.capacitorCommunityAdapter(BleClient));
 *
 * (The plugin has no call to ask for a larger MTU, so there's no requestMtu.)
 */
export function capacitorCommunityAdapter(BleClient: CommunityBleClient): BluetoothAdapter {
  return {
    name: "@capacitor-community/bluetooth-le",
    initialize: () => BleClient.initialize(),
    isEnabled: () => BleClient.isEnabled(),
    onEnabledChange: (callback) => BleClient.startEnabledNotifications(callback),
    startScan: (services, onResult) =>
      BleClient.requestLEScan({ services, allowDuplicates: true }, (result) => {
        const [companyId, data] = Object.entries(result.manufacturerData ?? {})[0] ?? [];
        onResult({
          deviceId: result.device.deviceId,
          name: result.localName ?? result.device.name,
          rssi: result.rssi,
          manufacturerData: data ? manufacturerDataToDataView(Number(companyId), data) : undefined,
        });
      }),
    stopScan: () => BleClient.stopLEScan(),
    connect: (deviceId, onDisconnect) =>
      BleClient.connect(deviceId, () => onDisconnect(), { skipDescriptorDiscovery: true }),
    disconnect: (deviceId) => BleClient.disconnect(deviceId),
    getServices: async (deviceId) => {
      await BleClient.discoverServices(deviceId);
      return BleClient.getServices(deviceId);
    },
    startNotifications: (deviceId, service, characteristic, onValue) =>
      BleClient.startNotifications(deviceId, service, characteristic, onValue),
    read: (deviceId, service, characteristic) => BleClient.read(deviceId, service, characteristic),
    write: (deviceId, service, characteristic, value, withResponse) =>
      withResponse
        ? BleClient.write(deviceId, service, characteristic, value)
        : BleClient.writeWithoutResponse(deviceId, service, characteristic, value),
    getKnownDevices: (deviceIds) => BleClient.getDevices(deviceIds),
  };
}

// @capgo/capacitor-bluetooth-low-energy: its BluetoothLowEnergy plugin object

interface CapgoBluetoothLowEnergy {
  initialize(options: { mode: "central" }): Promise<void>;
  isEnabled(): Promise<{ enabled: boolean }>;
  startScan(options: { services?: string[]; timeout?: number; allowDuplicates?: boolean }): Promise<void>;
  stopScan(): Promise<void>;
  connect(options: { deviceId: string }): Promise<void>;
  disconnect(options: { deviceId: string }): Promise<void>;
  discoverServices(options: { deviceId: string }): Promise<void>;
  getServices(options: { deviceId: string }): Promise<{ services: BluetoothAdapterService[] }>;
  startCharacteristicNotifications(options: { deviceId: string; service: string; characteristic: string }): Promise<void>;
  readCharacteristic(options: { deviceId: string; service: string; characteristic: string }): Promise<{
    value: number[];
  }>;
  writeCharacteristic(options: {
    deviceId: string;
    service: string;
    characteristic: string;
    value: number[];
    type: "withResponse" | "withoutResponse";
  }): Promise<void>;
  requestMtu?(options: { deviceId: string; mtu: number }): Promise<{ mtu: number }>;
  addListener(eventName: string, listener: (event: any) => void): Promise<unknown>;
}

/** a hex string ("4c0006...") as a DataView */
function hexToDataView(hex: string) {
  const bytes = (hex.replace(/[^0-9a-f]/gi, "").match(/.{2}/g) ?? []).map((byte) => parseInt(byte, 16));
  return new DataView(Uint8Array.from(bytes).buffer);
}

/**
 * An adapter for @capgo/capacitor-bluetooth-low-energy, from its BluetoothLowEnergy plugin object:
 *
 *     import { BluetoothLowEnergy } from "@capgo/capacitor-bluetooth-low-energy";
 *     BW.useBluetoothAdapter(BW.capgoAdapter(BluetoothLowEnergy));
 *
 * (Bluetooth being on is checked every few seconds: not every version of the plugin has an event for it.)
 */
export function capgoAdapter(BluetoothLowEnergy: CapgoBluetoothLowEnergy): BluetoothAdapter {
  // the plugin's events are for every device: each goes to the callback for its device (and characteristic)
  let onScanResult: Parameters<BluetoothAdapter["startScan"]>[1] | undefined;
  const onDisconnects = new Map<string, () => void>();
  const onValues = new Map<string, (value: DataView) => void>();
  const valueKey = (deviceId: string, characteristic: string) => `${deviceId}/${characteristic.toLowerCase()}`;
  let addedListeners: Promise<unknown> | undefined;
  const addListeners = () =>
    (addedListeners ??= Promise.all([
      BluetoothLowEnergy.addListener("deviceScanned", ({ device }) =>
        onScanResult?.({
          deviceId: device.deviceId,
          name: device.name ?? undefined,
          rssi: device.rssi,
          // (as a hex string: the company id, then the data)
          manufacturerData: device.manufacturerData ? hexToDataView(device.manufacturerData) : undefined,
        }),
      ),
      BluetoothLowEnergy.addListener("deviceDisconnected", ({ deviceId }) => {
        const onDisconnect = onDisconnects.get(deviceId);
        onDisconnects.delete(deviceId);
        onDisconnect?.();
      }),
      BluetoothLowEnergy.addListener("characteristicChanged", ({ deviceId, characteristic, value }) =>
        onValues.get(valueKey(deviceId, characteristic))?.(new DataView(Uint8Array.from(value).buffer)),
      ),
    ]));

  return {
    name: "@capgo/capacitor-bluetooth-low-energy",
    initialize: async () => {
      await BluetoothLowEnergy.initialize({ mode: "central" });
      await addListeners();
    },
    isEnabled: async () => (await BluetoothLowEnergy.isEnabled()).enabled,
    startScan: (services, onResult) => {
      onScanResult = onResult;
      return BluetoothLowEnergy.startScan({ services, timeout: 0, allowDuplicates: true });
    },
    stopScan: async () => {
      onScanResult = undefined;
      await BluetoothLowEnergy.stopScan();
    },
    connect: async (deviceId, onDisconnect) => {
      onDisconnects.set(deviceId, onDisconnect);
      try {
        await BluetoothLowEnergy.connect({ deviceId });
      } catch (error) {
        onDisconnects.delete(deviceId);
        throw error;
      }
    },
    disconnect: (deviceId) => BluetoothLowEnergy.disconnect({ deviceId }),
    getServices: async (deviceId) => {
      await BluetoothLowEnergy.discoverServices({ deviceId });
      return (await BluetoothLowEnergy.getServices({ deviceId })).services;
    },
    startNotifications: async (deviceId, service, characteristic, onValue) => {
      onValues.set(valueKey(deviceId, characteristic), onValue);
      await BluetoothLowEnergy.startCharacteristicNotifications({ deviceId, service, characteristic });
    },
    read: async (deviceId, service, characteristic) => {
      const { value } = await BluetoothLowEnergy.readCharacteristic({ deviceId, service, characteristic });
      return new DataView(Uint8Array.from(value).buffer);
    },
    write: (deviceId, service, characteristic, value, withResponse) =>
      BluetoothLowEnergy.writeCharacteristic({
        deviceId,
        service,
        characteristic,
        value: Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)),
        type: withResponse ? "withResponse" : "withoutResponse",
      }),
    ...(BluetoothLowEnergy.requestMtu && {
      requestMtu: async (deviceId: string, mtu: number) =>
        (await BluetoothLowEnergy.requestMtu!({ deviceId, mtu })).mtu,
    }),
  };
}
