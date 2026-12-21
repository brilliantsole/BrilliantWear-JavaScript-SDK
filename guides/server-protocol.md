---
title: Server Protocol
---

# Server Protocol

How a client talks to a server that shares its devices (`WebSocketServer`, `UDPServer`, or another page through the
window and broadcast servers). This is what an SDK on another platform (Swift, Kotlin, Unity, Unreal...) implements to
use those devices. The SDK's own clients (`WebSocketClient`, `WindowClient`, `BroadcastClient`) are built the same
way: `BaseClient` does everything below the transport.

Everything is binary and little-endian unless it says otherwise. Strings are UTF-8 with a `u8` length in front.

## Three layers

A packet is wrapped in up to three layers, each a list of `[type][length][data]` entries:

| Layer                                          | Entry                                    | Says                                                   |
| ---------------------------------------------- | ---------------------------------------- | ------------------------------------------------------ |
| **Transport frame** (`TransportMessageTypes`)  | `[type u8][length u16][data]`            | keep-alive, and "here are server messages"             |
| **Server message** (`ServerMessageTypes`)      | `[type u8][length u16][data]`            | scanning, discovered and connected devices, ...        |
| **Device message** (in a `deviceMessage`)      | `[group u8][type u8][length u16][data]`  | a device's own messages (the device protocol)          |

Only the transport frame depends on how the bytes travel. Everything inside a `serverMessage` frame is the same over
every transport. Skip any entry whose type you don't know, by its length: newer versions only add types at the end.

## Transport frames

| Type | Name                   | Data                                                         |
| ---- | ---------------------- | ------------------------------------------------------------ |
| 0    | `ping`                 | none: answer with a `pong`                                   |
| 1    | `pong`                 | none                                                         |
| 2    | `serverMessage`        | one or more server messages                                  |
| 3    | `setRemoteReceivePort` | UDP only: `[port u16, big-endian]` (see below)               |
| 4    | `sharedDevicesMessage` | server messages the other way round (see "Sharing a client's devices") |

One packet can hold several frames, for example a `pong` and a `serverMessage`.

### Keep-alive

- **WebSocket**: one binary message is one packet. The server pings a client it hasn't heard from in 30 seconds, and
  closes the connection if the client is still silent 30 seconds later. A client pings when it hasn't sent anything in
  30 seconds.
- **UDP**: one datagram is one packet. First send `setRemoteReceivePort` with the port you're listening on: the server
  replies with the same frame, then sends everything to that port. The server forgets a client it hasn't heard from in
  4 seconds, so send a `ping` about once a second when there's nothing else to send.
- **Window** (an iframe and its parent page): the packet is posted as `{ BrilliantWear: arrayBuffer }`. The iframe
  pings until its parent answers; the parent's `pong` carries a `MessagePort`, and everything after that goes through
  the port.
- **Broadcast** (other pages of the same site): `BroadcastManager` handles joining and leaving (with Web Locks), so
  there's no ping.

## Server messages

| Type | Name                        | From the client                 | From the server                                    |
| ---- | --------------------------- | ------------------------------- | -------------------------------------------------- |
| 0    | `protocol`                  | its protocol (below)            | the server's protocol                              |
| 1    | `isScanningAvailable`       | asks                            | `[u8 boolean]`                                     |
| 2    | `isScanning`                | asks                            | `[u8 boolean]`                                     |
| 3    | `startScan`                 | starts scanning                 |                                                    |
| 4    | `stopScan`                  | stops scanning                  |                                                    |
| 5    | `discoveredDevice`          |                                 | a discovered device (below)                        |
| 6    | `discoveredDevices`         | asks for all of them            | each one, as `discoveredDevice` messages           |
| 7    | `expiredDiscoveredDevice`   |                                 | `[key u16]`                                        |
| 8    | `connectToDevice`           | `[key u16]`, optionally `[connection type u8]` |                                     |
| 9    | `disconnectFromDevice`      | `[key u16]`                     |                                                    |
| 10   | `connectedDevices`          | asks                            | `([key u16][bluetoothId string])...`               |
| 11   | `deviceMessage`             | `[key u16][device messages]`    | the same                                           |
| 12   | `requiredDeviceInformation` | `[key u16]`                     |                                                    |
| 13   | `pubSub`                    | see `PubSubManager`             |                                                    |
| 14   | `canConnectViaBluetooth`    | asks                            | `[u8 boolean]` (again whenever it changes)         |
| 15   | `connectViaBluetooth`       | `[request id u8]`               | `[request id u8]`, then `[key u16]` (none: no device) |

Each message is `[type u8][length u16][data]`. A type you don't know (from a newer version) is skipped by its length:
new types only go at the end.

`protocol` is always type 0: `[serverProtocolVersion u16][protocolVersion u16][SDK version string]`. If either number
differs from yours, the client and server can't understand each other: say which side to update instead of going on.

### Device keys

The server refers to each device it tells a client about, discovered or connected, by a **key**: a `u16` it assigns,
unique on that server while it runs (it may give the key of a device that's gone to another later). Every message about
a device starts with it. A device keeps its key when it goes from discovered to connected. To recognize the same device
over time or over different servers, use its hardware id (`device.id`), not its key.

Before a client gets a message about a connected device it doesn't know, the server sends its `connectedDevices` entry:
`[key u16][bluetoothId string]`, the bluetoothId being the id the server's Bluetooth knows it by (empty for none, eg a
device it reached over Wi-Fi).

A discovered device is `[key u16]` followed by the fields it has, each `[field u8][length u8][value]`:
0 `name` (UTF-8), 1 `deviceType` (`u8`, an index in `DeviceTypes`), 2 `rssi` (`i8`, dBm), 3 `ipAddress` (UTF-8, empty
for none), 4 `bluetoothId` (UTF-8, empty for none). The first message about a device has every field; later ones only
the fields that changed.

### Connecting

1. Open the transport (for UDP, `setRemoteReceivePort`).
2. Send `protocol`, `isScanningAvailable`, `discoveredDevices` and `connectedDevices` in one `serverMessage` frame
   (and `canConnectViaBluetooth`, if you use it).
3. You're connected once the server has answered all of them (`canConnectViaBluetooth` isn't needed for this).

### Adding a device with the server's Bluetooth chooser

A page that can't open the browser's Bluetooth device chooser itself (eg a cross-origin iframe without
`allow="bluetooth"`) can ask its server's page to open its own: `client.connectViaBluetooth()` in the SDK. The device
the user picks is one of the server's, so every client gets it.

- `canConnectViaBluetooth`: whether the server opens it for this client: its page can
  (`DeviceManager.canConnectViaBluetooth`), and `ServerManager.clientToServerGuardManager` lets this client send
  `connectViaBluetooth` (a guard returning false for that message refuses it, for some clients or all).
- `connectViaBluetooth`: the server opens the chooser and answers with the same request id, followed by the picked
  device's key once it's connected (its `connectedDevices` entry comes first), or by nothing when the chooser was
  cancelled, the device couldn't connect, or it's refused. Request ids are the client's own (eg counting up), so two
  requests at once each get their own answer.

Browsers open the chooser only right after a user gesture. A click in an iframe counts for the pages around it, so a
`WindowServer`'s page can open it when its client asks from a click. Other servers' pages usually can't (eg another
tab's `BroadcastServer`), and Node can't open one at all: their `canConnectViaBluetooth` is false, or their requests
come back with no device.

## Device messages

A `deviceMessage`'s device messages are the device protocol: `[group u8][type u8][length u16][data]`, with the groups
the devices use (`TxRxMessageGroups` in `src/connection/BaseConnectionManager.ts`), plus two groups only between a server and its clients:

- 254: the device's information (`DeviceInformationTypes`, as the Bluetooth device information service gives it)
- 255: the connection: `isConnected` and the battery level, then the SMP, DFU and OTA channels (see
  `ConnectionMessageGroupTypes`)

So a client that can talk to a device directly mostly reuses that code: the server only adds the device's key in front.

## Sharing a client's devices

A client can share the devices it connected itself (over Bluetooth, Wi-Fi, an emulated connection...: not the ones it
got from a server) with its server, if the server takes them (`client.shareDevices`, `server.acceptsSharedDevices`: both
off by default). The server and its other clients then use them like the server's own devices.

It's this same protocol the other way round, over the same connection, in `sharedDevicesMessage` frames: in those, the
client sends the server messages a server sends, and the server those a client sends. So:

1. The client sends an empty `sharedDevicesMessage` frame (when it starts sharing, and each time it connects).
2. The server, if it takes shared devices, connects to the client the way a client connects to a server (step 2 of
   "Connecting" above): `protocol`, `isScanningAvailable`, `discoveredDevices` and `connectedDevices`, all in
   `sharedDevicesMessage` frames. The sharing client answers like a server with no scanner, and with the keys of its own
   devices.
3. From then on, the device messages go back and forth as above, in `sharedDevicesMessage` frames. When the client stops
   sharing, its devices are no longer connected (`isConnected` false); when it leaves, they're gone.

The server doesn't send a client the devices that client shares. A server that's a client of another server too
doesn't pass on the devices it got from either: only the ones it connected itself.
