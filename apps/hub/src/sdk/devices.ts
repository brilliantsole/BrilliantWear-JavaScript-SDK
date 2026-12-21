import { Signal } from "@lit-labs/signals";
import * as BW from "brilliantwear";
import { fromEvents, value, sameItems } from "./signals.ts";

/*
 * The SDK's devices, scanner and clients, as signals: components read these instead of adding event listeners (they
 * only listen to the SDK while something on screen reads them). For one value of a device, discovered device, scanner
 * or client, use `value(target, key)` (eg `value(device, "batteryLevel")`).
 */

/** one entry per physical device (its Device and/or DiscoveredDevice), in the order they appeared */
export const devices = fromEvents(BW.DeviceManager, ["devices"], () => BW.DeviceManager.devices, {
  equals: sameItems,
});
/** the entries' keys (stay the same while a device is in the list) */
export const deviceKeys = new Signal.Computed(() => devices.get().map((entry) => entry.key), {
  equals: sameItems,
});
/** a device's entry by its key */
export const deviceEntry = (key: string) => devices.get().find((entry) => entry.key == key);

export const connectedDevices = fromEvents(
  BW.DeviceManager,
  ["connectedDevices"],
  () => BW.DeviceManager.connectedDevices,
  { equals: sameItems },
);

/**
 * the app's own scanner (Bluetooth, not a client's): one that can scan here - eg a Capacitor app's plugin, or the
 * browser's remembered devices (BW.WebBluetoothScanner)
 */
export const scanner = fromEvents(BW.ScannerManager, ["scanner", "scanners", "scannerIsScanningAvailable"], () => {
  const scanners = BW.ScannerManager.scanners.filter(
    (scanner) => !scanner.isClient && (scanner as BW.BaseScanner).connectionType != "none",
  );
  return scanners.find((scanner) => scanner.isScanningAvailable) ?? scanners[0];
});
export const isScanning = new Signal.Computed(() => {
  const _scanner = scanner.get();
  return _scanner ? value(_scanner, "isScanning").get() : false;
});
export const isScanningAvailable = new Signal.Computed(() => {
  const _scanner = scanner.get();
  return _scanner ? value(_scanner, "isScanningAvailable").get() : false;
});

/** WebSocket clients that have connected at least once */
export const webSocketClients = fromEvents(
  BW.ClientManager,
  ["clientIsConnected"],
  () =>
    BW.ClientManager.clients.filter(
      (client) => client.type == "webSocket" && client.hasConnectedOnce,
    ) as BW.WebSocketClient[],
  { equals: sameItems },
);
