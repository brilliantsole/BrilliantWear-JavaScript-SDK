import { waitForGlobals } from "../../utils/cross-origin-storage-utils.js";

const { BW } = await waitForGlobals();

import { Capacitor } from "@capacitor/core";
const isWeb = Capacitor.getPlatform() == "web";
document.documentElement.toggleAttribute("data-web", isWeb);

// In the native app, Bluetooth goes through a Capacitor plugin (the SDK's adapter for it: see BW.useBluetoothAdapter).
// On the web, the SDK uses Web Bluetooth itself
import { BleClient } from "@capacitor-community/bluetooth-le";
// import { BluetoothLowEnergy } from "@capgo/capacitor-bluetooth-low-energy";

let scanner;
if (!isWeb) {
  scanner = BW.useBluetoothAdapter(BW.capacitorCommunityAdapter(BleClient));
  // scanner = BW.useBluetoothAdapter(BW.capgoAdapter(BluetoothLowEnergy));
}
console.log("scanner", scanner);

// BW.setConsoleLevelFlagsForType("Device", { log: true });
