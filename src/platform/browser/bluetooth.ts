import { isInBrowser } from "../../utils/environment.ts";

/** Web Bluetooth (navigator.bluetooth), where the browser has it */
export const bluetooth: Bluetooth | undefined = isInBrowser
  ? window.navigator.bluetooth
  : undefined;

/** why there's no bluetooth (when there isn't) */
export const bluetoothUnavailableError = () =>
  new Error("Web Bluetooth isn't available here (eg Firefox and Safari don't have it)");

/** the browser's BluetoothUUID (undefined: the SDK's own fallback) */
export const platformBluetoothUUID = isInBrowser ? window.BluetoothUUID : undefined;
