import * as BW from "brilliantwear";
import { Capacitor } from "@capacitor/core";

/**
 * Where the app runs: in a browser (the SDK uses Web Bluetooth), or in a Capacitor app (the SDK scans and connects
 * through its Bluetooth plugin: @capacitor-community/bluetooth-le or @capgo/capacitor-bluetooth-low-energy, whichever
 * the app has)
 */
export const isNative = Capacitor.isNativePlatform();
// (the styles show web-only things with it)
document.documentElement.toggleAttribute("data-web", !isNative);

/** sets up the native Bluetooth plugin (only in a Capacitor app: on the web, nothing to do) */
export async function setupBluetooth() {
  if (!isNative) {
    return;
  }
  if (Capacitor.isPluginAvailable("BluetoothLe")) {
    const { BleClient } = await import("@capacitor-community/bluetooth-le");
    BW.useBluetoothAdapter(BW.capacitorCommunityAdapter(BleClient));
  } else if (Capacitor.isPluginAvailable("BluetoothLowEnergy")) {
    const { BluetoothLowEnergy } = await import("@capgo/capacitor-bluetooth-low-energy");
    BW.useBluetoothAdapter(BW.capgoAdapter(BluetoothLowEnergy));
  } else {
    console.warn(
      "no Bluetooth plugin in this app: add @capacitor-community/bluetooth-le or @capgo/capacitor-bluetooth-low-energy",
    );
  }
}
