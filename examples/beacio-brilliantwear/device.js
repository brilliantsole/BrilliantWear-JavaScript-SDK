// The board's Bluetooth layout and messages: everything this example knows about the device's wire format.
// The page and the recorder see only what this file exports, so another device with one notify and one write
// characteristic (or new firmware with that layout) means a new version of this one file. Plain JavaScript; in a
// page it defines window.VoiceDevice, in node module.exports.
//
// The board (a Seeed XIAO nRF52840 Sense board with beacio's demo firmware):
//   - one service with a notify characteristic (board to phone) and a write characteristic (phone to board);
//   - every message is [type u8][length u16 little-endian][payload]; one write or one notification can hold several;
//   - the board packs its notifications for 512 bytes and sends what fits the link (ATT MTU - 3 bytes), so the last
//     message of a notification can arrive cut short: it is read as far as it goes, never joined to the next;
//   - a tap is a sensor report (SENSOR_VALUES) from the tap sensor (TAP), alone in its notification;
//   - the microphone sensor (MIC) sends one AUDIO message per microphone buffer of 16 ms, coded as chosen;
//     its state (MIC_STATE) is [1] on or [0] off, sent on each change and as the answer to an empty MIC_STATE;
//   - the coding is [0, rate, 1, depth] (rate 0 = 8 kHz, 1 = 16 kHz; depth 0 = 8-bit mu-law, 1 = 16-bit PCM,
//     2 = 4-bit IMA ADPCM: the SDK's MicrophoneConfigurationValues.bitDepth is ["8", "16", "4"]),
//     written with CODING_SET, echoed by CODING_SET, read with CODING_GET. The board refuses other values and keeps
//     its setting, which it stores (it survives a restart of the board). While the microphone runs it refuses
//     changes and echoes its own.
//   - every audio message starts with a uint32 (little-endian): the index of its first sample, counted at the
//     coding's rate since the microphone was turned on (the SDK's MicrophoneManager), so audio lost on the way
//     shows as a jump in the index;
//   - a 4-bit audio message is one self-contained IMA ADPCM frame (the SDK's utils/imaAdpcm.ts):
//     [predictor i16 LE][step index u8][0][nibbles, low nibble first], (bytes - 4) * 2 samples.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VoiceDevice = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // BrilliantWear SDK UUIDs (the original page used 98690000/98691000/98691001-f97f-49e9-adde-89e8ac6bc74c)
  const SERVICE = '42720000-696c-6c69-616e-742057656172';
  const NOTIFY = '42721000-696c-6c69-616e-742057656172'; // "rx" in the SDK
  const WRITE = '42721001-696c-6c69-616e-742057656172'; // "tx" in the SDK

  // Message types.
  const SENSOR_RATE = 11; // [sensor][period ms u16 LE]: the sensor reports at this period
  const SENSOR_VALUES = 14; // [time u16 LE][sensor][value]: one report of a sensor
  const MIC_STATE = 61; // [1] on, [0] off; empty: a question
  const MIC_SWITCH = 62; // [0] on, [1] off
  const CODING_GET = 63; // empty: a question; the answer carries the coding
  const CODING_SET = 64; // the coding, written and echoed
  const AUDIO = 65; // audio samples, coded as chosen
  const LED_INFO = 78; // empty: a question; the answer lists the LEDs (the SDK's getLedInformation)
  const LED = 79; // per LED: [index][0 = colour][red][green][blue] or [index][1 = brightness][value] (setLeds)

  // Sensors.
  const TAP = 13;
  const MIC = 16;
  const PERIOD_MS = 5;

  // The microphone fills a buffer of 256 samples at 16 kHz (16 ms) and sends one message per buffer while the link
  // keeps up (a backlog leaves in messages of up to 320 samples).
  const BUFFER_MS = 16;
  // Every audio message starts with the index of its first sample (uint32 LE).
  const SAMPLE_INDEX_BYTES = 4;

  const frame = (type, payload) => Uint8Array.of(type, payload.length & 255, payload.length >> 8, ...payload);
  const join = (...frames) => Uint8Array.from(frames.flatMap((f) => Array.from(f)));
  const sensorPeriod = (sensor, ms) => frame(SENSOR_RATE, [sensor, ms & 255, ms >> 8]);
  // LEDs, as in the SDK's led/LEDManager.ts. The answer to LED_INFO is, per LED, [type] and, for a single-colour
  // LED, its colour at full brightness [red][green][blue] (0..255). RGB LEDs take a colour (a digital one is only on
  // or off per channel); single-colour LEDs take a brightness (digital: 0 or 1, analog: 0..255).
  const LED_TYPES = ['digitalSingle', 'analogSingle', 'digitalRGB', 'analogRGB'];
  const WHITE = { r: 255, g: 255, b: 255 };

  function parseLeds(payload) {
    const leds = [];
    for (let offset = 0; offset < payload.length; ) {
      const type = LED_TYPES[payload[offset++]];
      if (!type) break;
      let maxColor = WHITE;
      if (type.endsWith('Single')) {
        if (offset + 3 > payload.length) break;
        maxColor = { r: payload[offset], g: payload[offset + 1], b: payload[offset + 2] };
        offset += 3;
      }
      leds.push({ index: leds.length, type, maxColor });
    }
    return leds;
  }

  // Until the board answers LED_INFO: one digital RGB LED, the layout of the board this page was written for.
  const DEFAULT_LEDS = [{ index: 0, type: 'digitalRGB', maxColor: WHITE }];

  // How much of a single-colour LED's own colour is in a colour (0..1): the SDK's projectColor.
  function project(color, max) {
    const total = max.r + max.g + max.b;
    if (!total) return 0;
    return (Math.min(color.r, max.r) + Math.min(color.g, max.g) + Math.min(color.b, max.b)) / total;
  }

  /**
   * One setLeds message that shows `color` on every LED. `other` is the colour of the other state: a single-colour
   * LED is lit in whichever of the two colours it matches more (one that matches neither better, such as a white
   * LED, is lit for `color` only when `litForTies`).
   */
  function ledMessage(leds, color, other, litForTies) {
    const payload = [];
    for (const led of leds && leds.length ? leds : DEFAULT_LEDS) {
      if (led.type.endsWith('RGB')) {
        let { r, g, b } = color;
        if (led.type === 'digitalRGB') {
          r = r ? 255 : 0;
          g = g ? 255 : 0;
          b = b ? 255 : 0;
        }
        payload.push(led.index, 0, r, g, b);
      } else {
        const mine = project(color, led.maxColor);
        const theirs = project(other, led.maxColor);
        const lit = mine > theirs || (mine === theirs && litForTies);
        payload.push(led.index, 1, lit ? (led.type === 'digitalSingle' ? 1 : 255) : 0);
      }
    }
    return frame(LED, payload);
  }

  const RECORDING = { r: 255, g: 0, b: 0 };
  const IDLE = { r: 0, g: 255, b: 0 };
  /** The LEDs for the microphone's state: red while recording, green while idle. */
  const led = (leds, recording) =>
    recording ? ledMessage(leds, RECORDING, IDLE, true) : ledMessage(leds, IDLE, RECORDING, false);

  /** An audio coding: what the recorder needs to turn the board's audio messages into samples. */
  const DEPTHS = ['mulaw', 'pcm16', 'adpcm4']; // the order of the SDK's bitDepth values: "8", "16", "4"
  const DEPTH_LABELS = { mulaw: '8-bit mu-law', pcm16: '16-bit PCM', adpcm4: '4-bit IMA ADPCM' };
  function coding(sampleRate, depth) {
    return {
      key: `${sampleRate / 1000}-${depth}`,
      sampleRate,
      depth, // 'mulaw', 'pcm16' or 'adpcm4'
      bytesPerSample: depth === 'pcm16' ? 2 : depth === 'adpcm4' ? 0.5 : 1,
      bufferMs: BUFFER_MS,
      label: `${sampleRate / 1000} kHz, ${DEPTH_LABELS[depth]}`,
    };
  }

  /** The codings a page can offer, by key. 16 kHz 4-bit is about half the bytes of 8 kHz 8-bit. */
  const CODINGS = Object.fromEntries(
    [coding(16000, 'adpcm4'), coding(8000, 'mulaw'), coding(16000, 'mulaw')].map((c) => [c.key, c]),
  );
  const DEFAULT_CODING = CODINGS['16-adpcm4'];

  function codingFromConfiguration(payload) {
    let rate = null;
    let depth = null;
    for (let i = 0; i + 1 < payload.length; i += 2) {
      if (payload[i] === 0) rate = payload[i + 1];
      else if (payload[i] === 1) depth = payload[i + 1];
    }
    if ((rate !== 0 && rate !== 1) || !DEPTHS[depth]) return null;
    return coding(rate === 1 ? 16000 : 8000, DEPTHS[depth]);
  }

  const writes = {
    /** Turn the tap reports on. The board forgets them when the connection ends. */
    tapOn: () => sensorPeriod(TAP, PERIOD_MS),
    /** Select an audio coding. */
    coding: (c) => frame(CODING_SET, [0, c.sampleRate === 16000 ? 1 : 0, 1, DEPTHS.indexOf(c.depth)]),
    /** Start the microphone and turn the LEDs red, in one write. */
    start: (leds) => join(sensorPeriod(MIC, PERIOD_MS), frame(MIC_SWITCH, [0]), led(leds, true)),
    /** Stop the microphone and turn the LEDs green, in one write. */
    stop: (leds) => join(frame(MIC_SWITCH, [1]), led(leds, false)),
    /** Only the LEDs: red while recording, green while idle. */
    leds: (leds, recording) => led(leds, recording),
    /** Ask the board for its microphone state, its coding and its LEDs. */
    questions: () => join(frame(MIC_STATE, []), frame(CODING_GET, []), frame(LED_INFO, [])),
  };

  /** A tap notification, as a Web Bluetooth data filter: type 14, length 4, two time bytes (any), sensor 13, 0. */
  const tapFilter = {
    dataPrefix: Uint8Array.of(SENSOR_VALUES, 4, 0, 0, 0, TAP, 0),
    mask: Uint8Array.of(0xff, 0xff, 0xff, 0x00, 0x00, 0xff, 0xff),
  };

  /** Every message in one notification: { type, declared, payload } (payload: what arrived of `declared` bytes). */
  function messages(bytes) {
    const out = [];
    for (let offset = 0; offset + 3 <= bytes.length; ) {
      const type = bytes[offset];
      const declared = bytes[offset + 1] | (bytes[offset + 2] << 8);
      const start = offset + 3;
      out.push({ type, declared, payload: bytes.subarray(start, Math.min(bytes.length, start + declared)) });
      offset = start + declared;
    }
    return out;
  }

  /**
   * One notification as events, in order:
   *   { kind: 'tap' }
   *   { kind: 'microphone', streaming }               the microphone's state, on a change or as an answer
   *   { kind: 'coding', coding }                      the coding, as an answer or an echo
   *   { kind: 'leds', leds }                          the board's LEDs ({ index, type, maxColor }), as an answer
   *   { kind: 'audio', sampleIndex, declaredBytes, payload }
   *                                                   the first sample's index, then the audio bytes the board
   *                                                   sent (after the index) and those that arrived
   */
  function parse(bytes) {
    const events = [];
    let c = null;
    for (const m of messages(bytes)) {
      if (m.type === SENSOR_VALUES && m.payload[2] === TAP) {
        events.push({ kind: 'tap' });
      } else if (m.type === MIC_STATE && m.payload.length >= 1) {
        events.push({ kind: 'microphone', streaming: m.payload[0] === 1 });
      } else if ((m.type === CODING_GET || m.type === CODING_SET) && m.payload.length >= 4) {
        c = codingFromConfiguration(m.payload);
        if (c) events.push({ kind: 'coding', coding: c });
      } else if (m.type === LED_INFO && m.payload.length === m.declared) {
        events.push({ kind: 'leds', leds: parseLeds(m.payload) });
      } else if (m.type === AUDIO && m.payload.length > SAMPLE_INDEX_BYTES) {
        const p = m.payload;
        const sampleIndex = (p[0] | (p[1] << 8) | (p[2] << 16) | (p[3] << 24)) >>> 0;
        events.push({
          kind: 'audio',
          sampleIndex,
          declaredBytes: m.declared - SAMPLE_INDEX_BYTES,
          payload: p.subarray(SAMPLE_INDEX_BYTES),
        });
      }
    }
    return events;
  }

  return { SERVICE, NOTIFY, WRITE, CODINGS, DEFAULT_CODING, LED_TYPES, parseLeds, coding, codingFromConfiguration, writes, tapFilter, messages, parse };
});
