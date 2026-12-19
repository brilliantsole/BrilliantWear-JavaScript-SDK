# Firmware update protocol (the OTA channel)

How an app updates the firmware of a BrilliantWear device that has no bootloader-based update (for example an ESP32).
The channel is separate from the device's main messages (Bluetooth's rx/tx characteristics, and the `message`
WebSocket/UDP message). It doesn't depend on the device's protocol version (its software revision), so an app can update a device whose
main protocol it doesn't understand.

The SDK uses it for the `"ota"` firmware update type (`device.uploadFirmware()`). An app that doesn't use the SDK
only needs this page (see `examples/firmware-standalone` for one in plain JavaScript).

## Transports

### Bluetooth

A characteristic in the device's main service, beside rx and tx: the app writes to it (with or without response) and
the device notifies it. Subscribe to notifications before writing. It works on its own: an app that only updates
firmware doesn't need rx or tx.

| | UUID |
|---|---|
| service (the main service, which the device advertises) | `42720000-696c-6c69-616e-742057656172` |
| characteristic | `42721002-696c-6c69-616e-742057656172` |

Each write and each notification holds whole messages (one or more). A device without the characteristic doesn't
have the OTA channel (e.g. older firmware).

### WebSocket and UDP

The device's WebSocket (`ws://<ip>/ws`, or `wss://` if it has a certificate) and UDP connections carry a list of
messages, each `[type u8][length u16][data]` (little-endian). The OTA channel's messages are the data of the `ota`
type:

| type | WebSocket | UDP |
|---|---|---|
| `ping` | 0 | 0 |
| `pong` | 1 | 1 |
| `ota` | 5 | 6 |

The device closes a connection it hasn't heard from in 30 seconds: send a `ping` (an empty message) every 10 seconds
or so while nothing else is sent. Over UDP, also see the SDK's `UDPConnectionManager` for `setRemoteReceivePort`.

## Messages

Every message is `[type u8][length u16][data]`, little-endian. A write, notification or `ota` message can hold several.
Strings are `[length u8][UTF-8]`.

### App → device

| type | name | data |
|---|---|---|
| 0 | `getInfo` | - |
| 1 | `start` | length `u32`, CRC-32 `u32` of the whole firmware |
| 2 | `data` | offset `u32`, then the block's bytes |
| 3 | `cancel` | - |

### Device → app

| type | name | data |
|---|---|---|
| 0 | `info` | version `u8`, max block length `u16`, max length `u32`, status `u8`, device type `u8`, name, firmware revision, software revision |
| 1 | `status` | status `u8`, error `u8` |
| 2 | `progress` | bytes received `u32` |

- **version**: the channel's version, 1 for this page. It only goes up for changes old apps can't handle: refuse a
  newer one. Fields may be added to the end of `info`: ignore what you don't know.
- **max block length**: the most bytes a `data` message's block can hold over this connection (the write or frame
  size, minus the headers).
- **max length**: the biggest firmware the device takes (0: it can't be updated).
- **device type**: an index into `leftInsole, rightInsole, leftGlove, rightGlove, glasses, generic, leftRing,
  rightRing`.
- **software revision**: the device's protocol version (the SDK's `BW.ProtocolVersion`).

Statuses: 0 `idle`, 1 `receiving`, 2 `restarting` (the firmware was received and verified).

Errors (only added to at the end):

| | | |
|---|---|---|
| 0 | `none` | |
| 1 | `notSupported` | the device can't be updated (no OTA partition) |
| 2 | `tooBig` | bigger than max length |
| 3 | `notAnAppImage` | not an app image (for an ESP32: upload `.pio/build/<env>/firmware.bin`, not a merged or bootloader image) |
| 4 | `wrongChip` | an app for another chip |
| 5 | `writeFailed` | writing to flash failed |
| 6 | `invalidImage` | the complete firmware didn't validate |
| 7 | `checksumMismatch` | the CRC-32 doesn't match what was received |
| 8 | `wrongOffset` | a block that doesn't start where the last one ended |
| 9 | `notUpdating` | a block while no update is in progress |
| 10 | `cancelled` | cancelled by the app (or the connection was lost) |
| 11 | `invalidMessage` | a message the device couldn't read |

A `status` with an error means the update stopped: the device keeps its current firmware, and a new `start` begins
again.

## Updating

1. Send `getInfo`. Check the version, and that the firmware isn't empty or bigger than max length.
2. Send `start` with the firmware's length and CRC-32 (the common one: zlib's, reflected polynomial `0xEDB88320`,
   initial value and final XOR `0xFFFFFFFF`). The device answers `status` (`receiving`) and `progress` (0), or a
   `status` with an error.
3. Send the firmware in blocks of at most max block length, one at a time: send `data` (offset = bytes received so
   far), then wait for `progress` before sending the next block.
4. The device verifies the last block's `progress` (CRC-32, then the image itself) before sending it, then sends
   `status` `restarting`. It restarts into the new firmware about 1.5 seconds later. Reconnect to it.

`cancel` stops an update in progress. A lost connection does too. Give up if the device doesn't answer within a few
seconds.

### ESP32: keeping the new firmware

The new firmware boots "pending verification". It's kept once an app connects to it (Bluetooth, WebSocket or UDP).
If the device resets before that, or nothing connects within 5 minutes, it rolls back to the previous firmware. So
reconnect after an update.
