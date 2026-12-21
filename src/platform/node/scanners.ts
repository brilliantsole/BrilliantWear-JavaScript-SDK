// scanners only one platform has (Node: Bluetooth through noble, with the same scanner as the other Bluetooth libraries)
import { _usePlatformBluetoothAdapter } from "../../scanner/adapter/BluetoothAdapterScanner.ts";
import { nobleAdapter } from "../../scanner/adapter/nobleAdapter.ts";

/**
 * Node's Bluetooth scanner (noble, with its default instance: see nobleAdapter), created when the SDK loads like the
 * browser's. It starts when it's first used: until then, useBluetoothAdapter can give it another adapter
 */
export const NodeBluetoothScanner = _usePlatformBluetoothAdapter(nobleAdapter());
