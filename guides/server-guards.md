---
title: Server Guards
---

# Server Guards

A server shares its page's devices with its clients (other pages, apps, iframes). Guards decide what goes through, in
both directions: a client taking pictures, getting the pictures another client took, turning sensors on, getting their
data, vibrating, drawing on the display...

A guard is a function that returns `true` to let a message through. Add one to one of `BW.ServerManager`'s guard
managers. A message goes through only if every guard in that manager allows it. Guards apply to every server on the page,
and each one gets the `client` and the `server` (and the `device`, for device messages).

```js
// no pictures for this client: its "take a picture" never reaches the device...
BW.ServerManager.clientToDeviceGuardManager.add(({ client, message }) =>
  !(client == untrustedClient && message?.type == "cameraCommand"),
);
// ...and it doesn't get the pictures other clients take either
BW.ServerManager.deviceToClientGuardManager.add(({ client, message }) =>
  !(client == untrustedClient && message?.type == "cameraData"),
);
```

`add(guard, { signal })` removes the guard when the signal aborts (eg when the client's iframe goes away). `remove(guard)`
and `clear()` remove guards.

## The guard managers

The general ones get each message:

| Guard manager                | What it guards                                         | Eg message types                                         |
| ---------------------------- | ------------------------------------------------------ | -------------------------------------------------------- |
| `clientToServerGuardManager` | server messages from a client                          | `startScan`, `connectToDevice`, `connectViaBluetooth`    |
| `serverToClientGuardManager` | server messages to a client                            | `discoveredDevice`, `isScanning`                         |
| `clientToDeviceGuardManager` | what a client sends a device                           | `cameraCommand`, `microphoneCommand`, `setName`, `setLeds` |
| `deviceToClientGuardManager` | what a device sends a client (whoever asked for it)    | `sensorData`, `cameraData`, `microphoneData`             |

The others get a message's items one at a time. Refusing an item only takes that item out:

| Guard manager                                     | Each item                                                    |
| ------------------------------------------------- | ------------------------------------------------------------ |
| `deviceSensorDataToClientGuardManager`            | each sensor type's data (`sensorType`, `sensorData`)         |
| `clientSensorConfigurationToDeviceGuardManager`   | each sensor's rate a client sets (`sensorType`, `sensorRate`) |
| `clientVibrationToDeviceGuardManager`             | each vibration a client sends (`vibration`)                  |
| `clientDisplayContextCommandToDeviceGuardManager` | each display command a client draws with                     |
| `deviceDisplayContextCommandToClientGuardManager` | each display command clients get, to show the device's display |
| `deviceFileToClientGuardManager`                  | each of the device's files a client gets (`fileConfiguration`) |

The general guards are asked first: sensor data a `deviceToClientGuardManager` guard refuses for a client doesn't
reach the per-sensor-type guards. A refused sensor rate leaves the others in place. If none are left, the client gets
the device's current rates back.

```js
// this client may only use pressure, at 20 ms or slower
BW.ServerManager.clientSensorConfigurationToDeviceGuardManager.add(({ client, sensorType, sensorRate }) =>
  client != limitedClient || (sensorType.startsWith("pressure") && (sensorRate == 0 || sensorRate >= 20)),
);
```

## When there's no message

The general guards are also asked about a client or device as a whole, with `message` undefined: "may this client
send or get anything?", "may it use this device?". So check the message with `message?.type`, and let the client
through when there's none, unless it should get nothing at all. A guard written as `message.type == ...` throws when
there's no message.

## Guards that throw

A guard that throws refuses (the error is logged), so a mistake in one guard doesn't stop messages for everyone. It
can still keep a client from getting anything, so look for these errors in the console.

## Who asked for it

A device's data goes to every client the guards allow, whichever client asked for it. The SDK doesn't keep track of who
asked, because apps want different things: only the client that took a picture gets it, everyone gets it (a shared
viewer), a "host" client gets everyone's... Guards see both directions, so a guard can remember who asked and decide
who gets the answer. Eg pictures only to the client that took them:

```js
const pictureTakers = new Map(); // device -> the client that asked for its last picture
BW.ServerManager.clientToDeviceGuardManager.add(({ client, device, message }) => {
  if (message?.type == "cameraCommand") pictureTakers.set(device, client);
  return true;
});
BW.ServerManager.deviceToClientGuardManager.add(({ client, device, message }) =>
  message?.type != "cameraData" || pictureTakers.get(device) == client,
);
```

The other clients still see the camera's status change (`cameraStatus`) while the picture is taken. Refuse that too if
they shouldn't know. And a client whose command goes through but whose data is refused waits for data that never
comes: refuse its command as well, or tell the user.

## Things to know

- Guards are checked when each message goes through. A client already connected isn't told again about a change, eg
  `client.canConnectViaBluetooth` (see [Server Protocol](./server-protocol.md)): its request is refused instead.
- A client that's refused a command isn't told so: it doesn't happen. Refuse the data too if it shouldn't see what other
  clients do (as in the pictures example above).
