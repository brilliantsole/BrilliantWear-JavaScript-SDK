import type * as webbluetooth from "webbluetooth";
import {
  missingOptionalPackageError,
  tryLoadOptionalPackage,
} from "../../utils/optionalPackages.ts";
import { isInNode } from "../../utils/environment.ts";

// (optional: without the webbluetooth package, Bluetooth isn't available in Node)
const webbluetoothPackage = isInNode
  ? tryLoadOptionalPackage<typeof webbluetooth>("webbluetooth")
  : undefined;

/** Web Bluetooth, from the webbluetooth package */
export const bluetooth: webbluetooth.Bluetooth | undefined = webbluetoothPackage?.bluetooth;

/** why there's no bluetooth (when there isn't) */
export const bluetoothUnavailableError = () =>
  isInNode
    ? missingOptionalPackageError("webbluetooth", "Connecting over Bluetooth")
    : new Error("Web Bluetooth isn't available here");

/** webbluetooth's BluetoothUUID (undefined: the SDK's own fallback) */
export const platformBluetoothUUID = webbluetoothPackage?.BluetoothUUID;
