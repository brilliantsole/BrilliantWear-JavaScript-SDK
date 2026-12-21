---
title: Events and Streams
---

# Events and Streams

Devices, `DeviceManager`, `DevicePair`, the scanners, clients and servers all have events. Each event has a `type`, its
`target` (the object) and a `message`. Events are named after the values they update: `device.name` changes with the
`"name"` event.

## Listening

```js
device.addEventListener("pressure", (event) => console.log(event.message.pressure));

// stop with a signal (or removeEventListener)
const controller = new AbortController();
device.addEventListener("pressure", onPressure, { signal: controller.signal });
controller.abort();

// the next one
const { message } = await device.waitForEvent("connected");

// the current value too: `immediate` calls the listener now with the latest event, if there's been one
device.addEventListener("batteryLevel", onBatteryLevel, { immediate: true });
```

## Streams

`stream(type)` gives the same events' messages as an `EventStream`: filter, transform and stop it, then subscribe to
it, await it or loop over it. Nothing listens until you subscribe, and subscribing doesn't change the device (turn a
sensor on with `setSensorConfiguration` as usual).

```js
// 100 samples of the pressure total
const totals = await device.stream("pressureTotal").map(({ pressureTotal }) => pressureTotal).take(100).toArray();

// stop on another event of the same object
device.stream("batteryLevel", { immediate: true })
  .until("notConnected")
  .subscribe(({ batteryLevel }) => showBattery(batteryLevel));

// at most once per animation frame (the latest value), eg to draw a chart
device.stream("linearAcceleration").perFrame().subscribe(drawChart);

// the next 50 samples after each tap (eg to record training data)
device.stream("linearAcceleration").after("tapDetector", 50).subscribe(saveExample);

// the last 20 samples, every 5 samples (eg to smooth)
device.stream("pressure").window({ count: 20, step: 5 }).subscribe(smooth);

// in a loop (the loop's `break` stops listening)
for await (const { orientation } of device.stream("orientation")) {
  if (orientation.euler.pitch > 45) break;
}
```

| Method | What you get |
| --- | --- |
| `filter`, `map`, `take` | like arrays' methods |
| `first()`, `toArray()` | a promise: the first value, or every value once the stream ends |
| `until(stop)` | ends on another event of the same object (`"notConnected"`), another stream's first value, or a signal |
| `throttle(ms)`, `perFrame()` | at most one value per `ms` or per animation frame: the first right away, then the latest |
| `window({ count, step })`, `window({ ms })` | arrays of values: every `count` values (or the last `count`, every `step`), or each period |
| `after(trigger, count)` | after each trigger, an array of the next `count` values |
| `subscribe(next, { signal, onEnd })` | calls `next` with each value; returns a function that stops it |
| `for await` / `values({ bufferSize })` | loops over the values (keeping the newest `bufferSize`, 100, while the loop is busy) |

Every method returns a new stream, so one stream can be the start of several:

```js
const pressure = device.stream("pressure");
pressure.perFrame().subscribe(draw);
const calibration = await pressure.take(100).toArray();
```

### Every device

`DeviceManager.forEachDevice` follows a stream from each connected device, now and as more connect. Each device's
stream ends when it disconnects, and starts again if it reconnects:

```js
BW.DeviceManager.forEachDevice((device) => device.stream("batteryLevel", { immediate: true }))
  .subscribe(({ device, value }) => console.log(device.name, value.batteryLevel));
```

### Both sides of a pair

`devicePair.streamSides(type)` matches the left and right devices' messages: `{ left, right }` once each side has a new
one (with the latest of the side that sends more often). For pressure, the pair's own `"pressure"` event also combines
the two sides.

```js
BW.DevicePair.insoles.streamSides("linearAcceleration").subscribe(({ left, right }) => {
  console.log(left.linearAcceleration.x - right.linearAcceleration.x);
});
```
