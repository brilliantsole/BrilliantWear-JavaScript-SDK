import type { DfuTransport, DfuType } from "../../firmware/dfu/DfuTypes.ts";

/**
 * A Bluetooth library (e.g. a Capacitor or React Native Bluetooth plugin, or noble in Node), as the SDK uses it: plain calls into the
 * library, with no SDK logic. BluetoothAdapterScanner and its connection manager do the rest (finding the device's
 * characteristics, connecting, messages, firmware updates), so an adapter only needs to change when the library does.
 *
 * Data is DataView in both directions, and UUIDs are strings (any case; full or 16-bit). Calls are made one at a time
 * (each waits for the last to finish), so the library doesn't need to queue them.
 *
 * See capacitorCommunityAdapter and capgoAdapter for adapters of 2 Capacitor plugins, and nobleAdapter (Node).
 */
export interface BluetoothAdapter {
  /** for logs */
  readonly name?: string;

  /** called once, before anything else (e.g. the library's initialize, or asking for permissions) */
  initialize?(): Promise<void>;

  /** whether Bluetooth is on */
  isEnabled(): Promise<boolean>;
  /** calls `callback` when Bluetooth is turned on or off. Without it, isEnabled is checked every few seconds */
  onEnabledChange?(callback: (enabled: boolean) => void): Promise<void> | void;

  /**
   * scans for devices advertising one of `serviceUUIDs`, calling `onResult` for each advertisement (repeats included:
   * the SDK updates the device's rssi and expires devices it stops hearing from)
   */
  startScan(serviceUUIDs: string[], onResult: (result: BluetoothAdapterScanResult) => void): Promise<void>;
  stopScan(): Promise<void>;

  /** connects (without discovering services), calling `onDisconnect` whenever the connection is lost or closed */
  connect(deviceId: string, onDisconnect: () => void): Promise<void>;
  disconnect(deviceId: string): Promise<void>;

  /** discovers the device's services and characteristics (once connected) */
  getServices(deviceId: string): Promise<BluetoothAdapterService[]>;

  /** calls `onValue` with each notification (or indication) of the characteristic */
  startNotifications(
    deviceId: string,
    service: string,
    characteristic: string,
    onValue: (value: DataView) => void,
  ): Promise<void>;
  read(deviceId: string, service: string, characteristic: string): Promise<DataView>;
  write(
    deviceId: string,
    service: string,
    characteristic: string,
    value: DataView,
    withResponse: boolean,
  ): Promise<void>;

  /**
   * asks for a larger MTU after connecting (Android needs it: otherwise messages are 20 bytes). Returns the MTU, if
   * known. Leave it out where the library or platform negotiates it (e.g. iOS)
   */
  requestMtu?(deviceId: string, mtu: number): Promise<number | void>;

  /** why Bluetooth can't be used at all, if it can't (e.g. a package that isn't installed): startScan throws it */
  unavailableError?(): Error | undefined;
  /** resets the Bluetooth library (see BaseScanner.reset) */
  reset?(): void;
  /**
   * a connection to the device's bootloader, for a Nordic DFU firmware update (`type` "dfu" or "legacyDfu"), once the
   * app has rebooted into it. `scanner` is paused while the bootloader is scanned for. Leave it out if the library
   * can't: the device then only offers its other firmware updates
   */
  createDfuTransport?(
    type: DfuType,
    deviceId: string,
    scanner: { readonly isScanning: boolean; startScan(): unknown; stopScan(): unknown },
  ): DfuTransport | undefined;

}

export interface BluetoothAdapterScanResult {
  deviceId: string;
  name?: string;
  rssi?: number;
  /** the first manufacturer data, as [company id u16 (little-endian)][data] - how the device says what it is */
  manufacturerData?: DataView;
}

export interface BluetoothAdapterService {
  uuid: string;
  characteristics: BluetoothAdapterCharacteristic[];
}
export interface BluetoothAdapterCharacteristic {
  uuid: string;
  /** what it supports (the SDK knows its own characteristics' properties, so this is optional) */
  properties?: Partial<{
    read: boolean;
    write: boolean;
    writeWithoutResponse: boolean;
    notify: boolean;
    indicate: boolean;
  }>;
}

/** [company id u16 (little-endian)][data], as BluetoothAdapterScanResult.manufacturerData */
export function manufacturerDataToDataView(companyId: number, data: DataView | ArrayBuffer | ArrayLike<number>) {
  const bytes =
    data instanceof DataView
      ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      : data instanceof ArrayBuffer
        ? new Uint8Array(data)
        : Uint8Array.from(data);
  const manufacturerData = new Uint8Array(2 + bytes.length);
  manufacturerData[0] = companyId & 0xff;
  manufacturerData[1] = (companyId >> 8) & 0xff;
  manufacturerData.set(bytes, 2);
  return new DataView(manufacturerData.buffer);
}
