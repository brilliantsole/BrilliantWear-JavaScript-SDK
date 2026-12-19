import type { DfuTransport, DfuType } from "../../firmware/dfu/DfuTypes.ts";
import WebBluetoothDfuTransport from "../../firmware/dfu/WebBluetoothDfuTransport.ts";
import { isInBrowser } from "../../utils/environment.ts";

/** how a firmware update reaches the device's bootloader (Web Bluetooth) */
export function createDfuTransport(type: DfuType): DfuTransport | undefined {
  if (!isInBrowser) {
    return;
  }
  if (type == "legacyDfu") {
    throw Error(
      "Legacy DFU isn't available in the browser (Web Bluetooth blocklists it) - use Node.js",
    );
  }
  return new WebBluetoothDfuTransport({
    type,
    bluetooth: navigator.bluetooth,
  });
}
