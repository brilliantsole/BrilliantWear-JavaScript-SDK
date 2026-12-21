// finding devices: scanners, discovered devices, and Bluetooth adapters for other Bluetooth libraries

// the platform's own scanners, created as the SDK loads (Node: its Bluetooth scanner, through noble)
import "#platform/scanners";

export { default as ScannerManager } from "./ScannerManager.ts";
export { default as BaseScanner, ScannerChangeKeys } from "./BaseScanner.ts";
export type { ScannerChangeKey } from "./BaseScanner.ts";
export type { ScannerLike } from "./Scanner.ts";

// scanning and connecting with a Bluetooth library the SDK doesn't use directly (e.g. a Capacitor plugin)
export { manufacturerDataToDataView } from "./adapter/BluetoothAdapter.ts";
export type {
  BluetoothAdapter,
  BluetoothAdapterScanResult,
  BluetoothAdapterService,
  BluetoothAdapterCharacteristic,
} from "./adapter/BluetoothAdapter.ts";
export { BluetoothAdapterScanner, useBluetoothAdapter } from "./adapter/BluetoothAdapterScanner.ts";
export { capacitorCommunityAdapter, capgoAdapter } from "./adapter/capacitorAdapters.ts";
export { nativescriptAdapter } from "./adapter/nativescriptAdapter.ts";
export { default as DiscoveredDevice, DiscoveredDeviceChangeKeys } from "./DiscoveredDevice.ts";
export type { DiscoveredDeviceMetadata, DiscoveredDeviceChangeKey } from "./DiscoveredDevice.ts";
