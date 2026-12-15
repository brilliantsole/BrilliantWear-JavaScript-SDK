// Recordings from a device's audio messages, as a page receives them: in order, each with the time beacio received
// it (event.timeStamp, on the page's clock) and how late the page was handed it. Knows nothing of the device's wire
// format: it takes the events device.js makes of each notification ({ kind: 'microphone' | 'coding' | 'audio' }) and
// a coding ({ sampleRate, depth: 'mulaw' | 'pcm16' | 'adpcm4', bytesPerSample, bufferMs, label }).
// Plain JavaScript with no dependency. In a page it defines window.VoiceDecoder; in node, module.exports.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VoiceDecoder = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // A stretch ends when the device says idle, or when its audio stops for this long by the events' own times.
  const SPLIT_GAP_MS = 1500;
  // Audio lost on the way is measured over this many following messages (about 2 s): see Recording.toPcm.
  const FLOOR_WINDOW = 128;
  // An event handed to the page later than this was received by beacio while the page's script was paused.
  const KEPT_AFTER_MS = 2000;

  /** For each i, the smallest of values[i .. i + window - 1]. */
  function windowMinimum(values, window) {
    const n = values.length;
    const out = new Float64Array(n);
    const queue = new Int32Array(n);
    let head = 0;
    let tail = 0;
    for (let i = n - 1; i >= 0; i--) {
      while (tail > head && values[queue[tail - 1]] >= values[i]) tail -= 1;
      queue[tail++] = i;
      while (queue[head] >= i + window) head += 1;
      out[i] = values[queue[head]];
    }
    return out;
  }

  // G.711 mu-law (bias 132, all bits inverted).
  const MULAW = new Int16Array(256);
  for (let code = 0; code < 256; code++) {
    const u = ~code & 0xff;
    const exponent = (u >> 4) & 7;
    const magnitude = ((((u & 0x0f) << 3) + 132) << exponent) - 132;
    MULAW[code] = u & 0x80 ? -magnitude : magnitude;
  }

  // IMA ADPCM (4-bit), as in the SDK's utils/imaAdpcm.ts. Every frame is self-contained:
  // [predictor i16 LE][step index u8][reserved u8][nibbles, low nibble first].
  const ADPCM_HEADER = 4;
  const ADPCM_MAX_STEP_INDEX = 88;
  const ADPCM_STEPS = new Int16Array([
    7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107,
    118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963,
    1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894,
    6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794,
    32767,
  ]);
  const ADPCM_INDEX = new Int8Array([-1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8]);

  /** Decodes the nibbles that arrived of one IMA ADPCM frame; returns how many samples it wrote. */
  function decodeAdpcm(payload, out, at, limit = Infinity) {
    if (payload.length <= ADPCM_HEADER) return 0;
    let predictor = (payload[0] | (payload[1] << 8)) << 16 >> 16;
    let stepIndex = payload[2];
    if (stepIndex > ADPCM_MAX_STEP_INDEX) return 0; // not a valid frame
    const nibble = (n) => {
      const step = ADPCM_STEPS[stepIndex];
      let delta = step >> 3;
      if (n & 4) delta += step;
      if (n & 2) delta += step >> 1;
      if (n & 1) delta += step >> 2;
      predictor += n & 8 ? -delta : delta;
      if (predictor > 32767) predictor = 32767;
      else if (predictor < -32768) predictor = -32768;
      stepIndex += ADPCM_INDEX[n];
      if (stepIndex < 0) stepIndex = 0;
      else if (stepIndex > ADPCM_MAX_STEP_INDEX) stepIndex = ADPCM_MAX_STEP_INDEX;
      return predictor;
    };
    const n = Math.min((payload.length - ADPCM_HEADER) * 2, limit);
    for (let i = 0; i < n; i++) {
      const byte = payload[ADPCM_HEADER + (i >> 1)];
      out[at + i] = nibble(i & 1 ? byte >> 4 : byte & 0x0f);
    }
    return n;
  }

  /** How many samples a message of this many audio bytes carries in this coding. */
  function sampleCount(c, bytes) {
    if (c.depth === 'adpcm4') return bytes > ADPCM_HEADER ? (bytes - ADPCM_HEADER) * 2 : 0;
    return Math.floor(bytes / c.bytesPerSample);
  }

  /** The first sample of a message, or null when too little of it arrived. */
  function firstSample(c, payload) {
    const one = new Int16Array(1);
    if (c.depth === 'adpcm4') return decodeAdpcm(payload, one, 0, 1) ? one[0] : null;
    if (payload.length < c.bytesPerSample) return null;
    decodeSamples(c, payload.subarray(0, c.bytesPerSample), one, 0);
    return one[0];
  }

  function decodeSamples(c, payload, out, at) {
    if (c.depth === 'adpcm4') return decodeAdpcm(payload, out, at);
    if (c.depth === 'mulaw') {
      for (let i = 0; i < payload.length; i++) out[at + i] = MULAW[payload[i]];
      return payload.length;
    }
    const n = payload.length >> 1;
    for (let i = 0; i < n; i++) {
      const v = payload[2 * i] | (payload[2 * i + 1] << 8);
      out[at + i] = v & 0x8000 ? v - 0x10000 : v;
    }
    return n;
  }

  /**
   * One stretch of audio: the audio messages between a start and an end, as received.
   * Each message keeps its event time (when beacio received it, on the page's clock) and how late the page got it.
   */
  class Recording {
    constructor(c, time) {
      this.coding = c;
      this.startTime = time;
      this.endTime = null;
      this.endReason = null;
      this.chunks = [];
      this.bytes = 0;
      this.declaredSamples = 0;
      this.liveSamples = 0;
      this.keptSamples = 0;
      this.lastAudioTime = null;
    }

    addAudio(time, late, declared, payload, sampleIndex) {
      const kept = late > KEPT_AFTER_MS;
      const samples = sampleCount(this.coding, declared);
      this.chunks.push({ time, kept, samples, sampleIndex, payload: payload.slice() });
      this.bytes += payload.length;
      this.declaredSamples += samples;
      if (kept) this.keptSamples += samples;
      else this.liveSamples += samples;
      this.lastAudioTime = time;
    }

    get open() {
      return this.endTime === null;
    }

    /** Seconds of audio the board sent (whole messages lost on the way not counted). */
    get seconds() {
      return this.declaredSamples / this.coding.sampleRate;
    }

    get keptSeconds() {
      return this.keptSamples / this.coding.sampleRate;
    }

    /** The audio of one microphone buffer: the device sends one message per buffer when the link keeps up. */
    get messageMs() {
      return this.coding.bufferMs;
    }

    /** 'live', 'kept' (all recorded while the page was paused) or 'both'. */
    get delivery() {
      if (this.keptSamples === 0) return 'live';
      if (this.liveSamples === 0) return 'kept';
      return 'both';
    }

    /**
     * Where each message starts, in samples, from the sample index the device puts at the start of every message:
     * a jump in the index is audio lost on the way, filled with silence. As in the SDK's MicrophoneManager, a
     * difference of one sample is allowed (resampling on the device), and an index that goes back is not a loss.
     * Null when a message has no index.
     */
    placeByIndex() {
      const n = this.chunks.length;
      if (!this.chunks.every((chunk) => typeof chunk.sampleIndex === 'number')) return null;
      const place = new Array(n);
      let at = 0;
      let lostSamples = 0;
      let gaps = 0;
      for (let i = 0; i < n; i++) {
        if (i > 0) {
          const previous = this.chunks[i - 1];
          const expected = (previous.sampleIndex + previous.samples) >>> 0;
          const skipped = (this.chunks[i].sampleIndex - expected) | 0; // signed, so wrapping past 2^32 works
          if (skipped > 1) {
            at += skipped;
            lostSamples += skipped;
            gaps += 1;
          }
        }
        place[i] = at;
        at += this.chunks[i].samples;
      }
      return { place, total: at, lostSamples, gaps };
    }

    /**
     * The recording as 16-bit PCM at its coding's rate.
     * - Cut messages: the samples a message lost at its end are filled by a straight line to the next message's
     *   first sample, so the timing stays true.
     * - Lost messages: the device sends at a fixed pace, so each message's arrival time minus its place in the audio
     *   (its lead) is the link's delay plus the audio lost before it. A delay passes; a loss raises every later
     *   lead. So the lowest lead over the next FLOOR_WINDOW messages rises by the audio lost, and that much
     *   silence is put in, in whole microphone buffers.
     */
    toPcm() {
      const c = this.coding;
      const n = this.chunks.length;
      const byIndex = this.placeByIndex();
      if (byIndex) return this.decode(byIndex.place, byIndex.total, byIndex.lostSamples, byIndex.gaps);
      // Without sample indices: estimate lost audio from the arrival times.
      const bufferMs = c.bufferMs;
      const bufferSamples = (bufferMs * c.sampleRate) / 1000;
      const lead = new Float64Array(n);
      let at = 0;
      const t0 = n ? this.chunks[0].time : 0;
      for (let i = 0; i < n; i++) {
        lead[i] = this.chunks[i].time - t0 - (at * 1000) / c.sampleRate;
        at += this.chunks[i].samples;
      }
      const floor = windowMinimum(lead, FLOOR_WINDOW);
      // Second pass: where each message starts, in samples, with the lost audio put in.
      const place = new Array(n);
      let lostMs = 0;
      let risen = 0;
      let gaps = 0;
      at = 0;
      for (let i = 0; i < n; i++) {
        if (i > 0) {
          risen = Math.max(risen, floor[i] - floor[0]);
          const buffers = Math.round((risen - lostMs) / bufferMs);
          if (buffers >= 1) {
            lostMs += buffers * bufferMs;
            at += buffers * bufferSamples;
            gaps += 1;
          }
        }
        place[i] = at;
        at += this.chunks[i].samples;
      }
      return this.decode(place, at, (lostMs * c.sampleRate) / 1000, gaps);
    }

    /** Decodes the messages at their places; samples a message lost at its end are filled in. */
    decode(place, total, lostSamples, gaps) {
      const c = this.coding;
      const samples = new Int16Array(total);
      let cutSamples = 0;
      for (let i = 0; i < this.chunks.length; i++) {
        const chunk = this.chunks[i];
        const got = decodeSamples(c, chunk.payload, samples, place[i]);
        const missing = Math.max(0, chunk.samples - got);
        if (missing === 0) continue;
        cutSamples += missing;
        const from = got > 0 ? samples[place[i] + got - 1] : 0;
        const next = this.chunks[i + 1];
        let to = 0;
        if (next && place[i + 1] === place[i] + chunk.samples) to = firstSample(c, next.payload) ?? 0;
        for (let k = 1; k <= missing; k++) samples[place[i] + got + k - 1] = Math.round(from + ((to - from) * k) / (missing + 1));
      }
      return { samples, sampleRate: c.sampleRate, cutSamples, lostSamples, gaps, messages: this.chunks.length };
    }
  }

  /**
   * Turns a device's events, in the order the page gets them, into stretches of audio.
   * Start: a "streaming" status, or audio while no stretch is open (the status can be lost).
   * End: an "idle" status, a gap in the audio's event times of SPLIT_GAP_MS or more, the end of the link, or close().
   */
  class Recorder {
    constructor(initialCoding) {
      this.coding = initialCoding;
      this.current = null;
      this.finished = [];
      this.streaming = false;
      this.onFinish = null;
    }

    setCoding(c) {
      this.coding = c;
    }

    /** Feed the events of one notification, with its event time and how late the page got it. */
    push(time, late, events) {
      for (const e of events) {
        if (e.kind === 'microphone') this.status(e.streaming, time);
        else if (e.kind === 'audio') this.audio(time, late, e.declaredBytes, e.payload, e.sampleIndex);
        else if (e.kind === 'coding') this.coding = e.coding;
      }
    }

    // "Streaming" comes both as a change and as the answer to the page's status question, so it never splits an
    // open stretch; a restart whose "idle" was lost shows as a gap in the audio instead.
    status(streaming, time) {
      this.streaming = streaming;
      if (streaming) {
        if (!this.current) this.current = new Recording(this.coding, time);
      } else if (this.current) {
        this.close(time, 'board idle');
      }
    }

    audio(time, late, declared, payload, sampleIndex) {
      if (this.current && this.current.lastAudioTime !== null && time - this.current.lastAudioTime >= SPLIT_GAP_MS) {
        this.close(this.current.lastAudioTime + this.current.messageMs, 'audio stopped');
      }
      if (!this.current) this.current = new Recording(this.coding, time);
      this.streaming = true;
      this.current.addAudio(time, late, declared, payload, sampleIndex);
    }

    /** End the open recording, if any. A recording with no audio is dropped. */
    close(time, reason) {
      const r = this.current;
      if (!r) return null;
      this.current = null;
      if (!r.chunks.length) return null;
      r.endTime = Math.max(time, r.lastAudioTime);
      r.endReason = reason;
      this.finished.push(r);
      if (this.onFinish) this.onFinish(r);
      return r;
    }
  }

  /** Stretches of PCM ({ samples, sampleRate }) joined in order into one, at the highest rate among them. */
  function join(stretches) {
    const sampleRate = stretches.reduce((rate, s) => Math.max(rate, s.sampleRate), 8000);
    const parts = stretches.map((s) => (s.sampleRate === sampleRate ? s.samples : resample(s.samples, s.sampleRate, sampleRate)));
    const samples = new Int16Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
      samples.set(p, at);
      at += p.length;
    }
    return { samples, sampleRate };
  }

  /** Straight-line resampling: enough for speech going from 8 kHz up to 16 kHz. */
  function resample(samples, from, to) {
    const out = new Int16Array(Math.round((samples.length * to) / from));
    for (let i = 0; i < out.length; i++) {
      const x = (i * from) / to;
      const k = Math.floor(x);
      const a = samples[Math.min(k, samples.length - 1)];
      const b = samples[Math.min(k + 1, samples.length - 1)];
      out[i] = Math.round(a + (b - a) * (x - k));
    }
    return out;
  }

  /** A WAV file (RIFF, PCM 16-bit mono) of the samples. */
  function wav(samples, sampleRate) {
    const out = new Uint8Array(44 + samples.length * 2);
    const view = new DataView(out.buffer);
    const text = (at, s) => { for (let i = 0; i < s.length; i++) out[at + i] = s.charCodeAt(i); };
    text(0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    text(8, 'WAVE');
    text(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    text(36, 'data');
    view.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) view.setInt16(44 + 2 * i, samples[i], true);
    return out;
  }

  return {
    SPLIT_GAP_MS,
    KEPT_AFTER_MS,
    MULAW,
    sampleCount,
    decodeAdpcm,
    Recording,
    Recorder,
    join,
    resample,
    wav,
  };
});
