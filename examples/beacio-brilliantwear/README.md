# Tap to record

A tap on the board starts recording, and the next tap stops it. Every stretch you record is added to one
recording, which the page plays, keeps in this browser across a reload and saves as a WAV file. After the person
approves the website's rule for the device, beacio answers that device with Safari closed and the iPhone locked.
beacio stays connected to that device and reconnects by itself.

[Open the page](https://wklm.github.io/beacio-sdk/tap-to-record/) in Safari on an iPhone with
[beacio](https://beacio.com), and follow its three steps.

## What you need

- A Seeed XIAO nRF52840 Sense board with beacio's demo firmware. The firmware is not published.
- iOS 26 or iPadOS 26, a beacio release with background rules, and a
  [website pass](https://beacio.com/docs#registered-websites) for the site. An unregistered website can try it for
  30 days from the first request for its pass.

For another device with one notify and one write characteristic, replace [`device.js`](device.js): everything the
page knows about the board's wire format is in that one file.

## What keeps running

- **The rule starts** when the person approves it, once, in beacio.
- **Each connection** begins with the set-up writes: beacio sends them again each time it starts listening.
- **Only the page's own script pauses** while Safari is in the background, as every web page's does on iOS. beacio
  keeps the values it receives, the board's audio included, up to a limit per tab, and the page gets them in order,
  one event each, when it runs again. The page adds that audio to the recording.
- **Missed taps** reach the page when it is shown again, each with the time beacio received it. The page skips
  them: beacio has answered them, or, without an active rule, they are too old to act on.
- **Without the rule**, the page answers taps only while it is open.

## The rule this page offers

After a tap on the button, `record.js` offers one rule for the board the person chose:

```js
const sync = window.beacioIOS?.backgroundSync;
const registration = await sync.requestBackgroundConnection({
  deviceId: device.id,
  rule: {
    // Which notification is a tap.
    when: { characteristic: notify, dataPrefix: Device.tapFilter.dataPrefix, mask: Device.tapFilter.mask },
    // What beacio's app writes for it: the next of these values per tap, starting with the first.
    send: { characteristic: write, values: [START, STOP] },
    // What beacio's app writes first, in order, each time it starts listening to the board.
    setup: [
      { characteristic: write, value: Device.writes.tapOn() },
      { characteristic: write, value: Device.writes.coding(chosen) },
    ],
    name: 'Tap to record',
  },
});
```

`record.js` makes the call only when `sync?.requestBackgroundConnection` is a function. `notify` and `write` are
the board's two characteristics, `START` and `STOP` are the start and stop writes from [`device.js`](device.js),
with the LED red and green, and `chosen` is the audio coding. The offer needs a fresh tap on the button: on
`SecurityError` the page waits for another tap on the button (its log says so) and never offers again by itself.

## How the code is laid out

[`index.html`](index.html) loads four classic scripts in order. No build or library is required.

- [`device.js`](device.js) holds the board's service, its two characteristics and its messages: the bytes the page
  writes, and how it reads a notification, one cut short included.
- [`voice-decoder.js`](voice-decoder.js) turns the board's audio messages into stretches of 16-bit audio, fills in
  what the link cut or lost, joins the stretches and writes the WAV file.
- [`record.js`](record.js) is standard Web Bluetooth plus beacio's `requestBackgroundConnection` and
  `getRegistrations`, and its `beacio:overflow` event: it connects, sends the set-up writes, offers the rule,
  follows the rule's state and answers a tap itself only while no rule is active.
- [`app.js`](app.js) draws the page: the board's state, the rule's line, the list of stretches kept in IndexedDB,
  the player and the buttons.
- [`test/`](test) holds the tests: see [Test](#test).

## Limits

- beacio keeps the values it receives up to a limit per tab. If beacio had to drop values, the characteristic
  fires a `beacio:overflow` event, and the page marks that stretch "beacio reported values it could not keep".
- One background connection per site: this page and the [LED example](../led-continuity), which share the Pages
  address, cannot both hold one for the same person at once.
- A rule needs the board to itself: this page and another website's page cannot both hold one for the same board.
  While another website's is registered, the offer rejects with `InvalidStateError`, and the page's rule line shows
  beacio's answer.
- This copy talks to a BrilliantWear device (the SDK's UUIDs) and defaults to 16 kHz, 4-bit IMA ADPCM (the SDK's
  `bitDepth: "4"`). With 8-bit mu-law at 16 kHz, some samples can be cut on the link and filled in.
- Each audio message starts with the index of its first sample (uint32 LE, as in the SDK's `MicrophoneManager`):
  audio lost on the way is put back as silence at the right place.

## Test

The `node:test` tests in [`test/`](test) run against a made-up board. They cover the wire format, the decoder, how
stretches are added, what `record.js` writes and asks beacio for, and the rule's line `app.js` draws around an
offer, and they run `node --check` on each script. They do not reach the radio: verify radio behavior and
background timing with the board and an iPhone.

From the repository's root, with no packages to install (Node 22 or later):

```sh
cd examples/tap-to-record
node --test
```
