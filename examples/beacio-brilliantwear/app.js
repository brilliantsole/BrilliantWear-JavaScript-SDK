// The page: the state, the rule's line, the recording and the buttons. record.js does the Bluetooth part.
//
// The page shows one of three states, from the board's own answers: Disconnected (the page's link is down),
// Connected (linked, microphone off), Recording (microphone on).
'use strict';
(function () {
  const Device = window.VoiceDevice;
  const D = window.VoiceDecoder;
  const link = window.TapToRecord;
  const { recorder, connect, attach, offerRule, log, clock, linked, ruleActive, ruleApi } = link;

  const stretches = []; // finished stretches, in order: { meta, samples, sampleRate }

  const $ = (id) => document.getElementById(id);
  const length = (s) => (s < 60 ? `${s.toFixed(1)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);

  // -------------------------------------------------------------------------------------------------------------
  // The recording: every finished stretch is added at the end, and kept in IndexedDB
  // -------------------------------------------------------------------------------------------------------------

  const store = (() => {
    let opened = null;
    const db = () => (opened ??= new Promise((resolve, reject) => {
      const q = indexedDB.open('voice-demo', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('stretches', { keyPath: 'id', autoIncrement: true });
      q.onsuccess = () => resolve(q.result);
      q.onerror = () => reject(q.error);
    }));
    const run = (mode, act) => db().then((d) => new Promise((resolve, reject) => {
      const t = d.transaction('stretches', mode);
      const q = act(t.objectStore('stretches'));
      t.oncomplete = () => resolve(q && q.result);
      t.onerror = () => reject(t.error);
    }));
    return {
      add: (s) => run('readwrite', (o) => o.add(s)),
      all: () => run('readonly', (o) => o.getAll()),
      clear: () => run('readwrite', (o) => o.clear()),
    };
  })();
  let storeWorks = true; // false when this browser does not keep data for the page

  recorder.onFinish = (r) => {
    const pcm = r.toPcm();
    const meta = {
      wallStart: r.wallStart ?? Date.now(),
      seconds: pcm.samples.length / pcm.sampleRate,
      keptSeconds: r.keptSeconds,
      delivery: r.delivery,
      coding: r.coding.label,
      bytes: r.bytes,
      cutSamples: pcm.cutSamples,
      declaredSamples: r.declaredSamples,
      lostSeconds: pcm.lostSamples / pcm.sampleRate,
      overflow: !!r.overflow,
      endReason: r.endReason,
    };
    const stretch = { meta, samples: pcm.samples, sampleRate: pcm.sampleRate };
    stretches.push(stretch);
    store.add({ meta, sampleRate: pcm.sampleRate, pcm: pcm.samples.buffer }).catch(() => { storeWorks = false; paint(); });
    log(`stretch ${stretches.length}: ${describe(meta)}; ${meta.bytes} bytes; ended: ${meta.endReason}`);
    showStretch(stretch, stretches.length);
    paint();
  };

  store.all().then((rows) => {
    // Kept stretches come before any recorded since the page loaded.
    const kept = rows.map((row) => ({ meta: row.meta, samples: new Int16Array(row.pcm), sampleRate: row.sampleRate }));
    stretches.unshift(...kept);
    if (rows.length) log(`kept from before: ${rows.length} stretches`);
    showAll();
  }).catch(() => { storeWorks = false; paint(); });

  function describe(m) {
    const how = m.delivery === 'live' ? 'reached the page live'
      : m.delivery === 'kept' ? 'recorded while this page was in the background'
        : `started live, ${length(m.keptSeconds)} recorded while this page was in the background`;
    return `${clock(m.wallStart)}, ${length(m.seconds)}, ${how}`;
  }

  function detail(m) {
    const parts = [m.coding, `${(m.bytes / 1024).toFixed(0)} kB received`];
    if (m.cutSamples) parts.push(`${Math.round((m.cutSamples / m.declaredSamples) * 100)} % of samples cut on the link, filled in`);
    if (m.lostSeconds >= 0.016) parts.push(`${m.lostSeconds.toFixed(2)} s lost, filled with silence`);
    if (m.overflow) parts.push('beacio reported values it could not keep');
    return parts.join(' · ');
  }

  // Each stretch is its own recording, with its own player and file, newest first. A new one is put at the top
  // without touching the others, so one that is playing goes on playing.
  const fileName = (m, number) => {
    const d = new Date(m.wallStart);
    const two = (n) => String(n).padStart(2, '0');
    return `tap-to-record ${number} ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}-${two(d.getMinutes())}-${two(d.getSeconds())}.wav`;
  };

  function showStretch(stretch, number) {
    const url = URL.createObjectURL(new Blob([D.wav(stretch.samples, stretch.sampleRate)], { type: 'audio/wav' }));
    stretch.url = url;
    const li = document.createElement('li');
    const title = document.createElement('span');
    title.textContent = `${number}. ${describe(stretch.meta)}`;
    const small = document.createElement('small');
    small.textContent = detail(stretch.meta);
    const audio = document.createElement('audio');
    audio.controls = true;
    audio.preload = 'metadata';
    audio.src = url;
    const save = document.createElement('a');
    save.href = url;
    save.download = fileName(stretch.meta, number);
    save.textContent = 'Save as a file';
    li.append(title, small, audio, save);
    $('stretches').prepend(li);
  }

  function showAll() {
    for (const s of stretches) if (s.url) URL.revokeObjectURL(s.url);
    $('stretches').replaceChildren();
    stretches.forEach((s, i) => showStretch(s, i + 1));
    paint();
  }

  // -------------------------------------------------------------------------------------------------------------
  // What the page shows
  // -------------------------------------------------------------------------------------------------------------

  // beacio refused the offer: its own answer, without a leading "rule: " label. What to do next is said only for
  // InvalidStateError, chosen by the error's name.
  function refusedLine({ name, message }) {
    const label = 'rule: ';
    const line = `Rule: not added. beacio answered: "${message.startsWith(label) ? message.slice(label.length) : message}".`;
    if (name !== 'InvalidStateError') return line;
    return `${line} If another website has a rule for this board, remove it in beacio's Settings, then tap the button again.`;
  }

  function ruleLine() {
    const rule = link.rule;
    if (typeof ruleApi()?.requestBackgroundConnection !== 'function') return "beacio's rules are not available in this browser. This page answers the taps while it is open.";
    if (link.refused) return refusedLine(link.refused);
    if (!rule) return 'Rule: not offered yet. This page answers the taps while it is open.';
    if (rule.active) return `Rule: active (${link.ruleFrom}). beacio answers the taps, also with Safari closed and your iPhone locked.`;
    if (rule.state === 'prompt') return 'Rule: waiting for your answer in beacio ("Add a Rule?").';
    if (rule.state === 'denied') return 'Rule: declined in beacio. This page answers the taps while it is open.';
    return 'Rule: approved, but not running now (stopped in beacio). This page answers the taps while it is open.';
  }

  function paint() {
    const { device, board, attaching, rule, ruleFrom } = link;
    const state = !linked() ? 'Disconnected' : board ? 'Recording' : 'Connected';
    const el = $('state');
    el.textContent = state;
    el.className = `state ${state.toLowerCase()}`;
    let sub;
    if (state === 'Disconnected') {
      sub = device ? "This page's own link to the board is down." : 'Tap Connect and choose the board.';
      if (ruleActive()) sub += " beacio's app keeps its own connection to the board and still answers taps.";
    } else if (board === null) {
      sub = 'Waiting for the board to say whether its microphone is on.';
    } else if (state === 'Recording') {
      sub = recorder.current ? `This stretch: ${length(recorder.current.seconds)} so far, ${recorder.current.coding.label}.` : 'The microphone is on.';
    } else {
      sub = 'The microphone is off. Tap the board to record.';
    }
    $('state-detail').textContent = sub;
    $('rule').textContent = ruleLine();
    $('connect').hidden = linked() || attaching;
    $('connect').textContent = device ? 'Reconnect' : 'Connect';
    // Shown until this page's own rule runs: another page's rule on this site does not set the LED.
    $('offer').hidden = !linked() || typeof ruleApi()?.requestBackgroundConnection !== 'function' || (ruleActive() && ruleFrom === 'offered by this page');
    $('offer').textContent = rule ? "Offer this page's rule" : "Let beacio's app answer the taps";

    const total = stretches.reduce((s, x) => s + x.samples.length / x.sampleRate, 0);
    $('total').textContent = stretches.length
      ? `${stretches.length} recording${stretches.length > 1 ? 's' : ''}, ${length(total)} in all`
      : 'Nothing recorded yet.';
    $('clear').hidden = !stretches.length;
    $('kept').textContent = storeWorks ? 'Kept in this browser across a reload.' : 'This browser does not keep it: a reload clears it.';
    const now = recorder.current && recorder.current.chunks.length;
    $('recording-now').hidden = !now;
    if (now) $('recording-now').textContent = `${stretches.length + 1}. recording now, ${length(recorder.current.seconds)} so far`;
  }
  link.page.paint = paint;

  // -------------------------------------------------------------------------------------------------------------
  // Buttons
  // -------------------------------------------------------------------------------------------------------------

  $('coding').value = link.chosen.key;
  $('coding').addEventListener('change', () => {
    link.chosen = Device.CODINGS[$('coding').value] ?? Device.DEFAULT_CODING;
    recorder.setCoding(link.chosen);
    localStorage.setItem('voice-coding', $('coding').value);
  });
  $('connect').addEventListener('click', () => {
    (link.device ? attach() : connect()).catch((error) => { log(`connect: ${error.name} ${error.message}`); paint(); });
  });
  $('offer').addEventListener('click', () => {
    offerRule().catch((error) => log(`offer: ${error.name} ${error.message}`));
  });
  $('clear').addEventListener('click', () => {
    if (!confirm('Clear all recordings?')) return;
    for (const s of stretches) if (s.url) URL.revokeObjectURL(s.url);
    stretches.length = 0;
    store.clear().catch(() => {});
    log('recordings cleared');
    showAll();
  });
  window.addEventListener('error', (e) => log(`error: ${e.message}`));
  window.addEventListener('unhandledrejection', (e) => log(`error: ${(e.reason && e.reason.name) || ''} ${(e.reason && e.reason.message) || e.reason}`));

  log('loaded');
  paint();
})();
