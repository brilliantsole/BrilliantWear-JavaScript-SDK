// Tap to record: a tap on the board starts recording, the next tap stops it, also with Safari closed and the
// iPhone locked.
//
// After you approve a website's rule for a device, beacio answers that device with Safari closed and your iPhone
// locked. beacio stays connected to that device and reconnects by itself. This page's rule: when the board sends a
// tap, write "start" (microphone on, LED red), then "stop" (microphone off, LED green), in turn.
//
// Only this page's own script pauses while Safari is in the background. beacio keeps what the board sends meanwhile
// and hands it to the page when it runs again, in order, each value with the time beacio received it
// (event.timeStamp). So the audio recorded in the pocket reaches the page at its return, and each stretch, from a
// tap to the next, is added to one recording, kept in this browser (IndexedDB).
//
// This file is the Bluetooth part: standard Web Bluetooth, plus beacio's requestBackgroundConnection (the rule) and
// getRegistrations (the rule this site already has), and its beacio:overflow event. app.js draws the page. Everything about the board's wire format is in device.js; the audio and the
// stretches are in voice-decoder.js.
'use strict';
(function () {
  const Device = window.VoiceDevice;
  const D = window.VoiceDecoder;

  // The board's LEDs, from its answer to the LED question (device.js); null until then. The LEDs are red while
  // recording and green while idle (device.js turns that into a colour or a brightness per LED).
  let leds = null;
  const START = () => Device.writes.start(leds);
  const STOP = () => Device.writes.stop(leds);

  // The audio coding the page asks the board for (the board stores it).
  let chosen = Device.CODINGS[localStorage.getItem('voice-coding')] ?? Device.DEFAULT_CODING;

  // -------------------------------------------------------------------------------------------------------------
  // State
  // -------------------------------------------------------------------------------------------------------------

  let device = null;
  let notify = null;
  let write = null;
  let attaching = false;
  let board = null; // the board's microphone: true on, false off, null not known yet
  let rule = null; // the rule's status ({ state, active }), when this site has one
  let ruleFrom = '';
  let refused = null; // beacio's refusal of the last offer ({ name, message }), until the next offer or a rule's state
  let taps = 0;
  let pendingTap = null; // the last tap, until the board's state shows whether it changed
  let lastDelivery = 0; // performance.now() when the page last handled a notification
  let lastAudio = 0;
  let lastAsk = 0;
  const recorder = new D.Recorder(chosen);

  const $ = (id) => document.getElementById(id);
  const ruleApi = () => window.beacioIOS?.backgroundSync;
  const ruleActive = () => !!(rule && rule.active);
  const linked = () => !!(device && device.gatt.connected && notify && write);
  const clock = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour12: false });
  // app.js draws the page: it sets page.paint.
  const page = { paint() {} };
  const paint = () => page.paint();

  function log(text) {
    const el = $('log');
    el.textContent = `${clock(Date.now())}  ${text}\n${el.textContent}`.slice(0, 8000);
  }

  // -------------------------------------------------------------------------------------------------------------
  // Connect
  // -------------------------------------------------------------------------------------------------------------

  async function connect() {
    device = await navigator.bluetooth.requestDevice({ filters: [{ services: [Device.SERVICE] }] });
    device.addEventListener('gattserverdisconnected', onDisconnected);
    $('coding').disabled = true;
    await attach();
  }

  // Also reconnects the page's link (no chooser: the board is already granted).
  async function attach() {
    if (attaching) return;
    attaching = true;
    try {
      await device.gatt.connect();
      const service = await device.gatt.getPrimaryService(Device.SERVICE);
      const n = await service.getCharacteristic(Device.NOTIFY);
      const w = await service.getCharacteristic(Device.WRITE);
      n.removeEventListener('characteristicvaluechanged', onValue);
      n.addEventListener('characteristicvaluechanged', onValue); // listen before startNotifications: nothing is missed
      n.removeEventListener('beacio:overflow', onOverflow);
      n.addEventListener('beacio:overflow', onOverflow);
      await n.startNotifications();
      notify = n;
      write = w;
      await send(Device.writes.tapOn());
      await send(Device.writes.coding(chosen)); // a running microphone refuses it, and the board says its own coding
      await ask();
      log(`link connected; asked the board for ${chosen.label}`);
    } finally {
      attaching = false;
      paint();
    }
  }

  async function send(bytes) {
    if (!write) throw new Error('not connected');
    if (write.properties.writeWithoutResponse) await write.writeValueWithoutResponse(bytes);
    else await write.writeValueWithResponse(bytes);
  }

  async function ask() {
    lastAsk = performance.now();
    await send(Device.writes.questions());
  }

  // The page's own link ended. With an active rule, beacio's app keeps its own connection to the board.
  function onDisconnected(event) {
    recorder.close(event.timeStamp, 'link ended');
    notify = null;
    write = null;
    board = null;
    ledShown = null;
    log(`link ended (${Math.round(performance.now() - event.timeStamp)} ms ago)`);
    paint();
    if (document.visibilityState === 'visible') attach().catch(() => paint());
  }

  document.addEventListener('visibilitychange', () => {
    log(`page ${document.visibilityState}`);
    if (document.visibilityState !== 'visible' || !device) return;
    if (!device.gatt.connected) attach().catch(() => paint());
    else if (write) ask().catch(() => {});
  });

  // -------------------------------------------------------------------------------------------------------------
  // The rule: what beacio's app does for this page with Safari closed and the iPhone locked
  // -------------------------------------------------------------------------------------------------------------

  async function offerRule() {
    const sync = ruleApi();
    if (typeof sync?.requestBackgroundConnection !== 'function') return;
    // The rule writes its values in turn, from the first ("start"): have the board not recording when it begins.
    if (board) send(STOP()).catch(() => {});
    refused = null;
    const init = {
      deviceId: device.id,
      rule: {
        // Which notification is a tap.
        when: { characteristic: notify, dataPrefix: Device.tapFilter.dataPrefix, mask: Device.tapFilter.mask },
        // What beacio's app writes for it: the next of these values per tap, starting with the first.
        send: { characteristic: write, values: [START(), STOP()] },
        // What beacio's app writes first, in order, each time it connects to the board: the board forgets the
        // tap reports at every disconnect.
        setup: [
          { characteristic: write, value: Device.writes.tapOn() },
          { characteristic: write, value: Device.writes.coding(chosen) },
        ],
        name: 'Tap to record',
      },
    };
    if (!leds) log("the board has not said which LEDs it has yet: the rule assumes one RGB LED");
    let registration;
    try {
      registration = await sync.requestBackgroundConnection(init);
    } catch (error) {
      // SecurityError: the tap on the button was too long ago. Never offer again by itself: wait for the next tap.
      if (error.name === 'SecurityError') log('the offer needs a fresh tap: tap the button again');
      else {
        // beacio refused the offer, for example InvalidStateError when another website's rule or program is
        // registered for this board: the rule's line shows beacio's answer.
        refused = { name: error.name, message: String(error.message) };
        log(`the rule was not offered: ${error.name} ${error.message}`);
      }
      paint();
      return;
    }
    localStorage.setItem('voice-registration', `${registration.id} ${registration.createdAt}`);
    follow(registration.rule, 'offered by this page');
    log('rule offered: answer "Add a Rule?" in beacio');
    paint();
  }

  // The person answers in beacio. `state` is the answer (prompt, granted, denied); `active` says whether beacio's
  // app runs the rule right now. A rule's state replaces a refusal on the rule's line.
  function follow(status, from) {
    if (!status) return;
    rule = status;
    ruleFrom = from;
    refused = null;
    status.addEventListener('change', () => {
      refused = null;
      log(`rule ${status.state}, ${status.active ? 'active' : 'not active'}`);
      paint();
    });
    log(`rule ${status.state}, ${status.active ? 'active' : 'not active'} (${from})`);
  }

  // A site has one background connection. After a reload, follow the rule it already has.
  ruleApi()?.getRegistrations?.().then((list) => {
    const found = list.find((r) => r.type === 'connection' && r.rule);
    const mine = found && localStorage.getItem('voice-registration') === `${found.id} ${found.createdAt}`;
    if (found && !rule) follow(found.rule, mine ? 'offered by this page' : 'offered earlier on this site, maybe by another page');
    paint();
  }).catch(() => {});

  // -------------------------------------------------------------------------------------------------------------
  // Notifications
  // -------------------------------------------------------------------------------------------------------------

  function onValue(event) {
    const v = event.target.value;
    const bytes = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
    const time = event.timeStamp; // when beacio received it, on this page's clock
    const late = performance.now() - time;
    lastDelivery = performance.now();
    if (pendingTap && time - pendingTap.time > 1500) settleTap();
    const events = Device.parse(bytes);
    recorder.push(time, late, events);
    if (recorder.current && recorder.current.wallStart === undefined) recorder.current.wallStart = Date.now() - late;
    for (const e of events) {
      if (e.kind === 'tap') onTap(time, late);
      else if (e.kind === 'microphone') setBoard(e.streaming, time);
      else if (e.kind === 'leds') setLeds(e.leds);
      else if (e.kind === 'audio') { lastAudio = performance.now(); if (board !== true) setBoard(true, time); }
    }
  }

  function onOverflow(event) {
    const n = event.detail && event.detail.lostCount;
    log(`beacio could not keep ${n === undefined ? 'some (count not reported)' : n} values while the page was paused`);
    if (recorder.current) recorder.current.overflow = true;
  }

  function setLeds(newLeds) {
    const known = JSON.stringify(leds);
    leds = newLeds;
    if (JSON.stringify(leds) !== known) {
      log(`LEDs: ${leds.length ? leds.map((l) => (l.type.endsWith('Single') ? `${l.type} (${l.maxColor.r},${l.maxColor.g},${l.maxColor.b})` : l.type)).join(', ') : 'none'}`);
    }
    syncLeds();
  }

  // Show the board's state on its LEDs: red while recording, green while idle. The start and stop writes set them
  // too; this covers connecting, a state the page learns late, and a rule that was out of step. Waits until a run of
  // changes is over (a backlog handed over at once) and writes only the last state.
  let ledTimer = null;
  let ledShown = null; // the state last written by this page, so the same write is not repeated
  function syncLeds() {
    clearTimeout(ledTimer);
    ledTimer = setTimeout(() => {
      if (!linked() || board === null || !leds || !leds.length) return;
      if (ledShown === board) return;
      ledShown = board;
      send(Device.writes.leds(leds, board)).catch((error) => {
        ledShown = null;
        log(`LEDs: ${error.name} ${error.message}`);
      });
    }, 300);
  }

  function setBoard(streaming, time) {
    if (board === streaming) return;
    board = streaming;
    syncLeds();
    if (pendingTap && time >= pendingTap.time) {
      const ms = Math.round(time - pendingTap.time);
      log(`tap ${pendingTap.n}: the board went ${streaming ? 'Recording' : 'Connected'} ${ms} ms after it${pendingTap.by}`);
      pendingTap = null;
    }
    paint();
  }

  function onTap(time, late) {
    taps += 1;
    if (pendingTap) settleTap();
    const old = late > D.KEPT_AFTER_MS;
    pendingTap = { n: taps, time, before: board, by: ruleActive() ? " (beacio's app answered)" : old ? '' : ' (this page answered)' };
    // 1. While the rule is active, beacio's app has already written start or stop for this tap, whether this page
    //    is open or not. Writing here as well would undo it.
    if (ruleActive()) return;
    // 2. A tap made while the page was paused, with no active rule, reaches the page late: nobody answered it then,
    //    and answering it now would act on an old tap.
    if (old) {
      log(`tap ${taps}: made ${(late / 1000).toFixed(0)} s ago while the page was paused and no rule was active: not answered`);
      pendingTap = null;
      return;
    }
    // 3. A tap made just now, with no active rule: the page writes the same values the rule would.
    send(board ? STOP() : START()).catch((error) => log(`write: ${error.name} ${error.message}`));
  }

  // A tap after which the board's state did not change: say so.
  function settleTap() {
    const t = pendingTap;
    pendingTap = null;
    if (!t) return;
    const state = board === null ? 'unknown' : board ? 'Recording' : 'Connected';
    log(`tap ${t.n}: the board stayed ${state}${ruleActive() ? '. The rule writes start and stop in turn, so it was out of step with the board; the next tap is in step again' : ''}`);
  }

  setInterval(() => {
    const now = performance.now();
    const drained = now - lastDelivery > 1000; // the page is not being handed a backlog right now
    if (pendingTap && drained && now - pendingTap.time > 1500) settleTap();
    // Microphone on but no audio for 3 s: ask the board rather than assume.
    if (linked() && board && drained && now - lastAudio > 3000 && now - lastAsk > 3000 && document.visibilityState === 'visible') ask().catch(() => {});
    paint();
  }, 500);

  // What app.js reads and calls. The getters read this file's state as it is now.
  window.TapToRecord = {
    page,
    recorder,
    connect,
    attach,
    offerRule,
    log,
    clock,
    linked,
    ruleActive,
    ruleApi,
    get device() { return device; },
    get attaching() { return attaching; },
    get board() { return board; },
    get rule() { return rule; },
    get ruleFrom() { return ruleFrom; },
    get refused() { return refused; },
    get chosen() { return chosen; },
    set chosen(c) { chosen = c; },
  };
})();
