# Firmware updates

Update a device's firmware over Bluetooth with the BrilliantWear SDK.

- `index.html` + `script.js`: browser example and test page (every part of the API, with a log)
- `node.js`: command-line updater - the only way to update **legacyDfu** devices

## Update types

A device exposes one (or more) firmware update services. `device.firmwareUpdateTypes` lists the ones available over the current connection; `device.firmwareUpdateType` is the preferred one.

| type        | device / bootloader                                                      | file                                                                                  | browser | Node.js |
| ----------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | ------- | ------- |
| `smp`       | mcumgr / MCUboot (Zephyr)                                                | signed MCUboot `.bin`                                                                 | ✅      | ✅      |
| `dfu`       | Nordic **Secure** DFU (nRF5 SDK 15+, buttonless service `0xFE59`), e.g. bcl603 | `.zip` from `nrfutil pkg generate`                                                    | ✅      | ✅      |
| `legacyDfu` | Nordic **Legacy** DFU / Adafruit nRF52 bootloader, e.g. XIAO nRF52840    | `.zip` from `adafruit-nrfutil dfu genpkg` (PlatformIO's `.pio/build/<env>/firmware.zip`) | ❌ *    | ✅      |
| `fileTransfer` | ESP32 (`esp_ota`), sent as a `"firmware"` file over any connection (Bluetooth, WebSocket, UDP) | `.pio/build/<env>/firmware.bin`, or a merged image (only its app is sent) | ✅ | ✅ |

\* Web Bluetooth blocklists the legacy DFU service, so browsers never see it (`firmwareUpdateTypes` won't include `legacyDfu`).

## Quick start

### Browser

```js
import * as BW from "brilliantwear"; // or "../../build/browser/brilliantwear.js"

const device = new BW.Device();
device.reconnectOnDisconnection = true; // the device reboots during an update

connectButton.onclick = () => device.connect();

device.addEventListener("firmwareUploadProgress", (event) => {
  progressElement.value = event.message.progress; // 0 to 1
});

// must run in a click handler: for dfu devices it opens the Bluetooth chooser for the bootloader ("DfuTarg")
uploadButton.onclick = async () => {
  await device.uploadFirmware(fileInput.files[0]); // .bin for smp, .zip for dfu
};
```

### Node.js

```js
import * as BW from "brilliantwear/node";

// the bluetooth (noble) scanner
const scanner = BW.ScannerManager.scanners.find(
  (scanner) => scanner.connectionType == "bluetooth",
);
scanner.addEventListener("scanningAvailable", () => scanner.startScan());
scanner.addEventListener("discoveredDevice", (event) => {
  scanner.connectToDevice(event.message.discoveredDevice.bluetoothId);
});
BW.DeviceManager.addEventListener("deviceConnected", async (event) => {
  const { device } = event.message;
  scanner.stopScan();
  device.reconnectOnDisconnection = true;
  await device.uploadFirmware(readFileSync("firmware.zip"));
});
```

Or run the example: `node examples/firmware/node.js path/to/firmware.zip [--name <text>] [--bootloader] [--no-confirm] [--prn <n>] [--delay <ms>] [--verbose]`

## What `uploadFirmware(file)` does

The type is picked from the file: a `.zip` uses its package type (`dfu`/`legacyDfu`), anything else is `smp`. Pass `{ type }` to override. It throws a descriptive error if the device doesn't support that type, or the package is for the other DFU flavor.

### dfu / legacyDfu

1. `enteringBootloader`: tells the app to reboot into its bootloader (writes to the buttonless/control characteristic).
2. `connectingToBootloader`: finds the bootloader.
   - **dfu**: it advertises as `DfuTarg` at a _different_ address (app address + 1). In the browser, the Bluetooth chooser opens immediately (that's why it needs a click) and the bootloader appears once the device reboots. In Node.js, it scans for it.
   - **legacyDfu**: it keeps the app's address, so it reconnects to the same peripheral.
   - If the browser chooser couldn't open (the click's user activation expired) or was cancelled, the status becomes `waitingForBootloader`: call `device.connectToBootloader()` from another click.
3. `uploading`: sends the init packet and firmware, verifying CRCs (and retrying lost packets / lowering the packet size if writes fail).
4. `idle`: done. The bootloader boots the new firmware, and the device reconnects (if `reconnectOnDisconnection` is true). Compare `device.deviceInformation.firmwareRevision` before/after to confirm it took.

Flow control matches the nRF Connect app's defaults: the bootloader confirms every 12 packets (`packetReceiptNotificationInterval`), and each 4 KB data object waits 300 ms after it's created (`dataObjectPreparationDelay`), so the bootloader can prepare its flash. Without these, bootloaders drop packets. If packets still get dropped, the SDK confirms more often (4, then every packet) on its own. Both can be passed to `uploadFirmware`/`uploadDfuFirmware`: lower values are faster, higher values are safer.

While this runs, `device.isUpdatingFirmwareViaDfu` is true and the device doesn't try to reconnect to its app. `device.abortFirmwareUpload()` stops it.

### fileTransfer (ESP32)

The app image is sent with the file transfer API as a `"firmware"` file. It works over any connection (WiFi is much faster than Bluetooth). Available when the device's `fileTypes` include `"firmware"`, which it reports when it has a spare OTA partition.

1. `uploading`: the device streams each block straight into its spare OTA partition (no RAM buffer, erasing as it goes). It checks the image header from the first block: an ESP32 app image, for its chip. A wrong file is rejected right away.
2. Once it has the last block, the device checks the CRC32 and the image's own SHA-256 (`esp_ota_end`) and sets it to boot - and only then acknowledges that block. If anything fails, it never acknowledges it, the transfer goes back to idle, `uploadFirmware` rejects, and the old firmware keeps running.
3. `idle`: the device restarts into the new firmware (~1.5 s later) and reconnects (if `reconnectOnDisconnection` is true).

**Failsafe**: the new firmware boots "pending verification". It's confirmed as soon as a client connects. If the device resets before that (a crash, watchdog, power loss), the bootloader boots the previous firmware. If nothing connects within 5 minutes (e.g. the new firmware's Bluetooth is broken), it rolls itself back. So keep the page/script open until it reconnects.

The device needs a partition table with 2 OTA app partitions (`custom_ota_8MB.csv` for the 8MB ESP32-S3 boards, `default_16MB.csv`). Changing the partition table needs one USB upload.

Merged images (bootloader + partition table + app, e.g. from the "Merge binary" task) work too: the SDK finds the app through the image's partition table and sends only that. The bootloader and partition table in it are ignored (changing those still needs USB).

`BW.extractEspAppImage(arrayBuffer)` returns `{ image, info: { chip, idfVersion, ... }, offset, isMerged }` (the app image to send, from an app or merged image), or `undefined`.

### smp (MCUboot)

`uploadFirmware` only writes the image to slot 1 (status `uploaded`). Then:

1. `device.testFirmwareImage(1)` → `pending` (boot it once)
2. `device.reset()` → device reboots into the new image and reconnects → `testing`
3. `device.confirmFirmwareImage(0)` → keep it (otherwise MCUboot reverts on the next reset)

`device.getFirmwareImages()` / `device.firmwareImages` show the slots; `device.eraseFirmwareImage()` clears slot 1. These are smp-only and throw on dfu devices.

## Recovery: device stuck in its bootloader

If an update is interrupted, the device can stay in its bootloader. Upload directly to it (no connected `Device` needed):

```js
// browser: call from a click (opens the chooser). Node.js: scans for the first bootloader.
await BW.uploadDfuFirmware(file, {
  onProgress: ({ progress, bytesSent, totalBytes }) => {},
});
```

Use `node.js --bootloader` for legacy DFU bootloaders.

## Inspecting a package

```js
BW.isZip(arrayBuffer); // true for DFU packages
const dfuPackage = BW.parseDfuPackage(arrayBuffer);
// { type: "dfu" | "legacyDfu", images: [{ type: "application", bin: Uint8Array, dat: Uint8Array }] }
```

Packages with more than one image (e.g. softdevice + application) aren't supported yet - make one package per image.

## Reference

**Device properties/methods**

| name                                                                                                    | description                                                                   |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `canUpdateFirmware`                                                                                     | any update type available                                                     |
| `firmwareUpdateTypes`, `firmwareUpdateType`                                                             | available / preferred update types                                            |
| `uploadFirmware(file, { type?, signal?, packetReceiptNotificationInterval?, dataObjectPreparationDelay? })`                                                              | upload a `File`, `Blob`, `ArrayBuffer`, `Uint8Array`/`Buffer` or URL |
| `firmwareStatus`                                                                                        | see statuses below                                                            |
| `isUpdatingFirmwareViaDfu`                                                                              | a dfu update is in progress                                                   |
| `connectToBootloader()`, `isWaitingForBootloader`                                                       | browser fallback when the status is `waitingForBootloader`                    |
| `abortFirmwareUpload()`                                                                                 | stop a dfu update                                                             |
| `getFirmwareImages()`, `firmwareImages`, `testFirmwareImage(i)`, `confirmFirmwareImage(i)`, `eraseFirmwareImage()`, `reset()`, `canReset` | smp only                                                                      |

**Statuses** (`firmwareStatus` event): `idle`, `uploading`, `uploaded`, `pending`, `testing`, `erasing` (smp), `enteringBootloader`, `connectingToBootloader`, `waitingForBootloader` (dfu)

**Events**: `firmwareStatus`, `firmwareUploadProgress` (`{ progress }`, 0-1), `firmwareUploadComplete`, `firmwareImages`

**Debugging**: `BW.setConsoleLevelFlagsForType(type, { log: true })` for `"FirmwareManager"`, `"SecureDfu"`, `"LegacyDfu"`, `"DfuPackage"`, `"WebBluetoothDfuTransport"`, `"NobleDfuTransport"`, `"uploadDfuFirmware"`.

## Troubleshooting

- **No update types in the browser on an nRF52 Adafruit board**: it uses legacy DFU, which Web Bluetooth hides. Use `node.js`.
- **`DfuTarg` doesn't appear in the chooser**: wait a few seconds for the device to reboot. If you cancelled it, click "select bootloader".
- **"verification failed" / "signature missing"**: the package isn't signed with the key the device's bootloader expects.
- **"firmware version failure"**: the bootloader refuses older versions - bump the application version when generating the package.
- **"checksum mismatch" / "no packet receipt notification"** (retried automatically): the bootloader is dropping packets. Try a lower `packetReceiptNotificationInterval` or a longer `dataObjectPreparationDelay`.
- **ESP32 "the device rejected the firmware"**: wrong chip, too big for the OTA partition, or it failed verification. The device's serial log says which.
- **ESP32 has no `fileTransfer` update type**: its partition table has no second OTA partition (e.g. `huge_app.csv`) - switch to one that does and upload once over USB.
- **Device doesn't reconnect afterwards**: set `device.reconnectOnDisconnection = true`, or reconnect manually.
