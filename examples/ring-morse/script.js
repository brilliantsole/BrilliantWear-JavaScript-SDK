import * as BW from "brilliantwear";

window.BW = BW;

/*
  RING MORSE
  ----------
  The ring's trackpad as a straight Morse key: only touch down/up is used.

  - A touch shorter than the dot/dash threshold is a dot, longer is a dash.
  - A pause longer than the letter gap ends the letter; in free keying a
    longer pause adds a space between words.
  - Timing starts from the WPM setting (1 dot = 1200 / WPM ms) and, with
    "adapt to my timing", follows the user's own recent dots and dashes.
  - Practice introduces letters one at a time in the Koch order and adds the
    next one once recent accuracy is 90%+.
  - Codes can be played as sound and as vibration on the ring.
*/

const $ = (selector) => document.querySelector(selector);
const now = () => performance.now();

// MORSE

const MORSE = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.",
  H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.",
  O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-",
  V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-",
  5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "/": "-..-.", "=": "-...-",
};
const DECODE = Object.fromEntries(
  Object.entries(MORSE).map(([char, code]) => [code, char]),
);
/** Koch method order: letters are added one at a time, at full speed */
const KOCH_ORDER = [..."KMURESNAPTLWI.JZ=FOY,VG5/Q92H38B?47C1D60X"];
const CHART_ORDER = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,?/="];

// Rhythm mnemonics: one syllable per symbol, CAPITALIZED syllables are dashes.
// Meant as training wheels; by default they fade out once a letter is solid.
const MNEMONICS = {
  A: "a-BOUT", B: "BAR-ba-ri-an", C: "CO-ca CO-la", D: "DOG-did-it",
  E: "eh", F: "fu-ri-OUS-ly", G: "GOOD GRA-vy", H: "hip-pi-ty-hop",
  I: "is it", J: "ju-RAS-SIC PARK", K: "KAN-ga-ROO", L: "a-LUM-i-num",
  M: "MA-MA", N: "NA-vy", O: "OH MY GOSH", P: "be-HAVE YOUR-self",
  Q: "GOD SAVE the QUEEN", R: "ro-TA-tion", S: "sis-ter-ly", T: "TALL",
  U: "u-ni-FORM", V: "da-da-da-DUM", W: "the WORLD WIDE",
  X: "X marks the SPOT", Y: "YEL-low YO-YO", Z: "ZIG ZAG-ging-it",
};
/** digits follow a pattern instead of a phrase */
function digitRule(character) {
  const digit = Number(character);
  if (!/^[0-9]$/.test(character)) return null;
  if (digit == 0) return "all 5 are dashes";
  if (digit <= 5) {
    return `${digit} dot${digit > 1 ? "s" : ""}${digit < 5 ? ", then dashes" : ""}`;
  }
  return `${digit - 5} dash${digit > 6 ? "es" : ""}, then dots`;
}
const mnemonicText = (character) =>
  MNEMONICS[character] ?? digitRule(character) ?? null;

const prettyCode = (code, separator = " ") =>
  [...code].map((symbol) => (symbol == "." ? "·" : "−")).join(separator);

const WORDS = `the and for are but not you all any can her was one our out day get
has him his how man new now old see two way who boy did its let put say she too use
me my an as at be by do go he if in is it no of on or so to up us we am mum mom
ring morse code time work make sun tree rest mark star team test ask ten net ram run
sum sea eat tea ate art rat tan ant sat set sit pin pen pan map nap tap tip top pot
spot stop step rope ripe sure use user must mist rust trust smart start stamp
peak make take rake kept melt salt walls wait water paper super nature`
  .split(/\s+/)
  .filter(Boolean)
  .map((word) => word.toUpperCase());

// SETTINGS + PROGRESS

const SETTINGS_KEY = "ring-morse-settings";
const PROGRESS_KEY = "ring-morse-progress";
const defaultSettings = {
  wpm: 10,
  adaptive: true,
  letterGap: 4,
  practiceKind: "letters",
  showCode: "adaptive",
  sidetone: true,
  toneFrequency: 650,
  volume: 0.3,
  haptics: true,
  feelTarget: false,
  sensorRate: 10,
  testLength: 12,
  testSequences: true,
  revealAfter: 3,
  mnemonics: "auto",
  hideAfter: 3,
  returnAfter: 3,
  settingsVersion: 2,
};
const load = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? {};
  } catch {
    return {};
  }
};
const store = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};
const savedSettings = load(SETTINGS_KEY);
const settings = { ...defaultSettings, ...savedSettings };
// v2 made "until you know it" the default for showing codes
if ((savedSettings.settingsVersion ?? 1) < 2) {
  if (savedSettings.showCode == "always") settings.showCode = "adaptive";
  settings.settingsVersion = 2;
}
const saveSettings = () => store(SETTINGS_KEY, settings);

const defaultProgress = () => ({
  unlocked: 2,
  stats: {},
  recent: [],
  /** spaced repetition per character: { box, due (epoch ms) } */
  memory: {},
  /** per character, for "until you know it": { hidden, streak, recent } */
  codeVisibility: {},
});
let progress = { ...defaultProgress(), ...load(PROGRESS_KEY) };
const saveProgress = () => store(PROGRESS_KEY, progress);

/** "practice" or "free" */
let mode = "practice";

const lessonCharacters = () => KOCH_ORDER.slice(0, progress.unlocked);
const accuracyOf = (results) =>
  results?.length ? results.filter(Boolean).length / results.length : null;

// TIMING

const timing = { dots: [], dashes: [] };
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};
/** dot length from the WPM setting (PARIS standard) */
const baseUnit = () => 1200 / settings.wpm;
function getUnit() {
  if (settings.adaptive && timing.dots.length >= 2) {
    return clamp(median(timing.dots), baseUnit() * 0.5, baseUnit() * 2);
  }
  return baseUnit();
}
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
/** a touch longer than this is a dash */
function getThreshold() {
  const fixed = 2 * baseUnit();
  if (!settings.adaptive) return fixed;
  let threshold = 2 * getUnit();
  if (timing.dots.length >= 2 && timing.dashes.length >= 2) {
    threshold = Math.sqrt(median(timing.dots) * median(timing.dashes));
  }
  // keep adaptation from running away (e.g. if every touch became a dot)
  return clamp(threshold, fixed * 0.5, fixed * 2);
}
const getLetterGap = () => Math.max(220, settings.letterGap * getUnit());
const getWordGap = () => Math.max(getLetterGap() * 2, 7 * getUnit());

function learnTiming(duration, symbol) {
  const list = symbol == "." ? timing.dots : timing.dashes;
  list.push(duration);
  if (list.length > 8) list.shift();
}

// AUDIO

let audio = null;
function getAudio() {
  if (!audio) {
    const context = new AudioContext();
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(context.destination);
    const oscillator = context.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.value = settings.toneFrequency;
    oscillator.connect(gain);
    oscillator.start();
    audio = { context, gain, oscillator };
  }
  if (audio.context.state == "suspended") audio.context.resume();
  return audio;
}
// browsers only allow audio after a user gesture
["pointerdown", "keydown"].forEach((type) =>
  document.addEventListener(type, () => getAudio(), { once: true }),
);

function setTone(isOn) {
  if (!audio || (isOn && !settings.sidetone)) return;
  const { context, gain, oscillator } = audio;
  const time = context.currentTime;
  oscillator.frequency.setValueAtTime(settings.toneFrequency, time);
  gain.gain.cancelScheduledValues(time);
  gain.gain.setTargetAtTime(isOn ? settings.volume : 0, time, 0.004);
}

/** play a code (".-") as sound and/or on the ring; returns its length in ms */
let highlightTimeouts = [];
/**
 * play a code (".-") as sound and/or on the ring; returns its length in ms.
 * `highlight`: an element with mnemonic syllables to light up in time
 */
function playCode(code, { sound = true, vibrate = true, highlight = null } = {}) {
  const unit = baseUnit();
  let total = 0;
  [...code].forEach((symbol, i) => {
    total += (i ? unit : 0) + (symbol == "." ? 1 : 3) * unit;
  });

  highlightTimeouts.forEach(clearTimeout);
  highlightTimeouts = [];
  document.querySelectorAll(".syl.on").forEach((s) => s.classList.remove("on"));
  const syllables = highlight ? [...highlight.querySelectorAll(".syl")] : [];
  if (syllables.length == code.length) {
    let start = 50; // sound starts 50 ms in
    [...code].forEach((symbol, i) => {
      const duration = (symbol == "." ? 1 : 3) * unit;
      highlightTimeouts.push(
        setTimeout(() => syllables[i].classList.add("on"), start),
        setTimeout(() => syllables[i].classList.remove("on"), start + duration),
      );
      start += duration + unit;
    });
  }

  if (sound && settings.sidetone) {
    const { context, gain, oscillator } = getAudio();
    let time = context.currentTime + 0.05;
    gain.gain.cancelScheduledValues(context.currentTime);
    gain.gain.setTargetAtTime(0, context.currentTime, 0.004);
    oscillator.frequency.setValueAtTime(settings.toneFrequency, time);
    for (const symbol of code) {
      const duration = ((symbol == "." ? 1 : 3) * unit) / 1000;
      gain.gain.setTargetAtTime(settings.volume, time, 0.004);
      gain.gain.setTargetAtTime(0, time + duration, 0.004);
      time += duration + unit / 1000;
    }
  }

  if (vibrate && canVibrate()) {
    // motors need a bit longer than a fast dot to be felt clearly
    const vibrationUnit = Math.max(unit, 120);
    const pattern = [];
    [...code].forEach((symbol, i) => {
      if (i) pattern.push(vibrationUnit);
      pattern.push((symbol == "." ? 1 : 3) * vibrationUnit);
    });
    device.vibrate(pattern).catch((error) => console.warn(error));
  }
  return total;
}

const canVibrate = () =>
  settings.haptics && device?.isConnected && device.hasVibration;
function hapticFeedback(isCorrect) {
  if (!canVibrate()) return;
  device
    .playVibrationEffects([isCorrect ? "sharpClick60" : "doubleClick100"])
    .catch((error) => console.warn(error));
}

// KEY

const key = {
  isDown: false,
  downAt: 0,
  downTimestamp: null,
  lastUpAt: -Infinity,
  code: "",
  needsWordSpace: false,
};
/** recent presses and decoded letters, for the timeline */
const presses = [];
const marks = [];
const TIMELINE_MS = 8000;

function keyDown(time = now(), timestamp = null) {
  if (key.isDown) return;
  key.isDown = true;
  key.downAt = time;
  key.downTimestamp = timestamp;
  setTone(true);
  presses.push({ start: time, end: null, symbol: null });
  $("#keyButton").classList.add("down");
}

function keyUp(time = now(), timestamp = null) {
  if (!key.isDown) return;
  key.isDown = false;
  setTone(false);
  $("#keyButton").classList.remove("down");

  // prefer the ring's own timestamps: they aren't affected by Bluetooth delays
  let duration = time - key.downAt;
  if (timestamp != null && key.downTimestamp != null) {
    const deviceDuration = timestamp - key.downTimestamp;
    if (deviceDuration >= 0 && Math.abs(deviceDuration - duration) < 250) {
      duration = deviceDuration;
    }
  }
  const symbol = duration < getThreshold() ? "." : "-";
  learnTiming(duration, symbol);
  key.code += symbol;
  key.lastUpAt = time;
  const press = presses[presses.length - 1];
  if (press) {
    press.end = time;
    press.symbol = symbol;
  }
}

setInterval(() => {
  if (key.isDown) return;
  const silence = now() - key.lastUpAt;
  if (key.code && silence > getLetterGap()) {
    commitLetter(key.code);
  } else if (key.needsWordSpace && silence > getWordGap()) {
    key.needsWordSpace = false;
    onWordGap();
  }
}, 15);

function commitLetter(code) {
  key.code = "";
  const character = DECODE[code] ?? null;
  key.needsWordSpace = true;
  const mark = { time: now(), text: character ?? "?", ok: null };
  marks.push(mark);
  if (mode == "practice") mark.ok = onPracticeLetter(character, code);
  else if (mode == "recall") mark.ok = onRecallLetter(character, code);
  else onFreeLetter(character);
}

// keyboard key (Space) and on-screen key
document.addEventListener("keydown", (event) => {
  if (event.code != "Space" || isTyping(event)) return;
  event.preventDefault();
  if (!event.repeat) keyDown();
});
document.addEventListener("keyup", (event) => {
  if (event.code != "Space" || isTyping(event)) return;
  event.preventDefault();
  keyUp();
});
const isTyping = (event) =>
  ["INPUT", "SELECT", "TEXTAREA"].includes(event.target?.tagName) &&
  event.target.type != "checkbox" &&
  event.target.type != "range";
const keyButton = $("#keyButton");
keyButton.addEventListener("pointerdown", (event) => {
  keyButton.setPointerCapture(event.pointerId);
  keyDown();
});
keyButton.addEventListener("pointerup", () => keyUp());
keyButton.addEventListener("pointercancel", () => keyUp());
// don't let Space "click" a focused button
document.addEventListener("focusin", (event) => {
  if (event.target.tagName == "BUTTON") event.target.blur();
});

// DEVICE

let device = null;
const connectButton = $("#connect");
const connectionStatus = $("#connectionStatus");
connectButton.disabled = !(await BW.Device.CanConnect);

connectButton.addEventListener("click", async () => {
  getAudio();
  if (device) {
    connectButton.disabled = true;
    connectButton.textContent = "disconnecting...";
    await device.disconnect();
    return;
  }
  connectButton.disabled = true;
  connectButton.textContent = "connecting...";
  try {
    await BW.Device.Connect();
  } catch (error) {
    console.error(error);
  }
  if (!device) {
    connectButton.textContent = "connect ring";
    connectButton.disabled = false;
  }
});

BW.DeviceManager.addEventListener("deviceConnected", (event) => {
  if (device) return;
  device = event.message.device;
  connectButton.textContent = "disconnect";
  connectButton.disabled = false;
  connectionStatus.textContent = `connected: ${device.name ?? "ring"}${device.hasVibration ? "" : " (no vibration)"}`;

  device.addEventListener(
    "trackpadTouches",
    (event) => {
      const { trackpadTouches, timestamp } = event.message;
      const touch = trackpadTouches.find(
        (t) => t.trackpadIndex == 0 && t.touchIndex == 0,
      );
      if (!touch) return;
      if (touch.isDown) keyDown(now(), timestamp);
      else keyUp(now(), timestamp);
    },
    device.connectionAbortSignalObject,
  );
  applySensorConfiguration();
});
BW.DeviceManager.addEventListener("deviceNotConnected", (event) => {
  if (event.message.device != device) return;
  device = null;
  keyUp();
  connectButton.textContent = "connect ring";
  connectButton.disabled = false;
  connectionStatus.textContent = "not connected";
});

function applySensorConfiguration() {
  if (!device?.isConnected) return;
  if (!device.hasSensorType("trackpadTouches")) {
    connectionStatus.textContent += " (no trackpad touch sensor)";
    return;
  }
  device.setSensorConfiguration({ trackpadTouches: Number(settings.sensorRate) });
}

// MODES

function setMode(newMode) {
  const previousMode = mode;
  mode = newMode;
  for (const name of ["practice", "recall", "free"]) {
    $(`#${name}Tab`).classList.toggle("active", mode == name);
    $(`#${name}View`).classList.toggle("hidden", mode != name);
  }
  key.code = "";
  if (previousMode == "recall" && mode != "recall") cancelRecall();
  if (mode == "recall" && previousMode != "recall") showRecallPanel("intro");
}
$("#practiceTab").addEventListener("click", () => setMode("practice"));
$("#recallTab").addEventListener("click", () => setMode("recall"));
$("#freeTab").addEventListener("click", () => setMode("free"));

// FREE KEYING

const freeText = $("#freeText");
function onFreeLetter(character) {
  freeText.value += character ?? "?";
  freeText.scrollTop = freeText.scrollHeight;
}
function onWordGap() {
  if (mode == "free" && freeText.value && !freeText.value.endsWith(" ")) {
    freeText.value += " ";
  }
}
$("#clearFree").addEventListener("click", () => (freeText.value = ""));

// PRACTICE

const practice = {
  target: "", // letter or word
  position: 0,
  hadMistake: false,
  previous: null,
  /** wrong tries at the current letter */
  tries: [],
  misses: 0,
  isRevealed: false,
  /** letters to drill next (e.g. ones missed in a recall test) */
  focus: [],
};
const targetElement = $("#target");
const targetCodeElement = $("#targetCode");
const feedbackElement = $("#feedback");
const announceElement = $("#announce");

function pickLetter() {
  const characters = lessonCharacters();
  const newest = characters[characters.length - 1];
  // favour weak and new letters
  const weights = characters.map((character) => {
    if (character == practice.previous && characters.length > 1) return 0;
    const accuracy = accuracyOf(progress.stats[character]);
    let weight = 1 + 3 * (1 - (accuracy ?? 0.5));
    if (character == newest) weight += 1.5;
    return weight;
  });
  let pick = Math.random() * weights.reduce((sum, w) => sum + w, 0);
  for (let i = 0; i < characters.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return characters[i];
  }
  return characters[characters.length - 1];
}

function pickWord() {
  const allowed = new Set(lessonCharacters());
  const words = WORDS.filter(
    (word) => [...word].every((c) => allowed.has(c)) && word != practice.previous,
  );
  if (words.length >= 3) return words[Math.floor(Math.random() * words.length)];
  // not enough real words yet: random groups of lesson letters
  const length = 3 + Math.floor(Math.random() * 3);
  return Array.from({ length }, pickLetter).join("");
}

function nextTarget(target) {
  const fromFocus = !target && practice.focus.length > 0;
  if (fromFocus) target = practice.focus.shift();
  announceElement.classList.toggle("hidden", !fromFocus);
  if (fromFocus) {
    announceElement.textContent = `Practising letters you missed (${practice.focus.length + 1} to go)`;
  }
  practice.target =
    target ?? (settings.practiceKind == "words" ? pickWord() : pickLetter());
  practice.previous = practice.target;
  practice.position = 0;
  practice.hadMistake = false;
  practice.isIntro = false;
  practice.misses = 0;
  practice.isRevealed = false;
  practice.tries = [];
  feedbackElement.textContent = "";
  feedbackElement.className = "";
  targetElement.classList.remove("good", "bad");
  renderTarget();
  if (settings.feelTarget) playCurrent();
}

const currentCharacter = () => practice.target[practice.position];

/** fill an element with a character's mnemonic, one span per syllable */
function renderMnemonic(element, character) {
  const phrase = MNEMONICS[character];
  if (phrase) {
    element.replaceChildren(
      ...phrase.split(/([-\s]+)/).map((part) => {
        if (/^[-\s]+$/.test(part)) return part;
        const span = document.createElement("span");
        const isDash = part == part.toUpperCase();
        span.className = `syl ${isDash ? "dash" : "dot"}`;
        span.textContent = part;
        return span;
      }),
    );
    return true;
  }
  const rule = character ? digitRule(character) : null;
  if (rule) {
    const span = document.createElement("span");
    span.className = "rule";
    span.textContent = rule;
    element.replaceChildren(span);
    return true;
  }
  element.replaceChildren();
  return false;
}

/** practised enough to drop the mnemonic */
const isSolid = (character) => {
  const results = progress.stats[character] ?? [];
  return results.length >= 8 && accuracyOf(results) >= 0.9;
};

const mnemonicElement = $("#mnemonic");
/** is the current target's code shown? */
function isCodeShown(character) {
  if (!character) return false;
  switch (settings.showCode) {
    case "always":
      return true;
    case "never":
      return false;
    case "mistake":
      return practice.isRevealed;
    default: // "adaptive": hidden once you know it, until you run out of tries
      return (
        practice.isIntro ||
        practice.isRevealed ||
        !progress.codeVisibility?.[character]?.hidden
      );
  }
}

/**
 * "until you know it": hide a character's code after `hideAfter` first-try
 * successes in a row; show it again after `returnAfter` misses in the last 5
 * @returns {string | null} a note when the visibility changed
 */
const RETURN_WINDOW = 5;
function updateCodeVisibility(character, isCorrect) {
  if (settings.showCode != "adaptive") return null;
  progress.codeVisibility ??= {};
  const state = (progress.codeVisibility[character] ??= {
    hidden: false,
    streak: 0,
    recent: [],
  });
  if (!state.hidden) {
    state.streak = isCorrect ? state.streak + 1 : 0;
    if (state.streak >= settings.hideAfter) {
      state.hidden = true;
      state.recent = [];
      return `${character}'s code is hidden now: key it from memory`;
    }
  } else {
    state.recent = state.recent.concat(isCorrect).slice(-RETURN_WINDOW);
    const misses = state.recent.filter((result) => !result).length;
    if (misses >= settings.returnAfter) {
      state.hidden = false;
      state.streak = 0;
      state.recent = [];
      return `Showing ${character}'s code again for a while`;
    }
  }
  return null;
}

function shouldShowMnemonic(character) {
  if (!character || settings.mnemonics == "never") return false;
  if (practice.isIntro || practice.isRevealed) return true;
  if (!isCodeShown(character)) return false; // it would give the code away
  return settings.mnemonics == "always" || !isSolid(character);
}
/** play the current target, lighting up its mnemonic */
const playCurrent = () => {
  const character = currentCharacter();
  if (character) playCode(MORSE[character], { highlight: mnemonicElement });
};

function renderTarget() {
  const isWord = practice.target.length > 1;
  targetElement.classList.toggle("word", isWord);
  if (isWord) {
    targetElement.replaceChildren(
      ...[...practice.target].map((character, i) => {
        const span = document.createElement("span");
        span.textContent = character;
        span.className =
          i < practice.position ? "done" : i == practice.position ? "current" : "todo";
        return span;
      }),
    );
  } else {
    targetElement.textContent = practice.target;
  }
  const character = currentCharacter();
  if (isCodeShown(character)) {
    targetCodeElement.textContent = prettyCode(MORSE[character]);
  } else if (character && settings.showCode == "adaptive") {
    const hint = document.createElement("span");
    hint.className = "memory-hint";
    hint.textContent = "from memory";
    targetCodeElement.replaceChildren(hint);
  } else {
    targetCodeElement.textContent = "";
  }
  if (shouldShowMnemonic(character)) renderMnemonic(mnemonicElement, character);
  else mnemonicElement.replaceChildren();
}

/** @returns {boolean} whether it was correct */
function onPracticeLetter(character, code) {
  const expected = currentCharacter();
  if (!expected) return false;
  const isCorrect = character == expected;

  // only the first try at each letter counts toward stats
  let visibilityNote = null;
  if (!practice.hadMistake) {
    recordResult(expected, isCorrect);
    visibilityNote = updateCodeVisibility(expected, isCorrect);
    if (visibilityNote) saveProgress();
  }
  const note = visibilityNote ? ` · ${visibilityNote}` : "";

  if (isCorrect) {
    hapticFeedback(true);
    const retryNote =
      practice.misses && !practice.isRevealed ? ` (on try ${practice.misses + 1})` : "";
    practice.position++;
    practice.hadMistake = false;
    practice.misses = 0;
    practice.isRevealed = false;
    practice.tries = [];
    if (practice.position >= practice.target.length) {
      feedbackElement.textContent = `✓${retryNote}${note}`;
      feedbackElement.className = "good";
      targetElement.classList.add("good");
      renderTarget();
      const unlocked = checkUnlock();
      setTimeout(
        () => (unlocked ? introduceLetter(unlocked) : nextTarget()),
        visibilityNote ? 1400 : 450,
      );
    } else {
      feedbackElement.textContent = visibilityNote ?? "";
      feedbackElement.className = visibilityNote ? "good" : "";
      renderTarget();
    }
  } else {
    const wasCodeShown = isCodeShown(expected);
    practice.hadMistake = true;
    practice.misses++;
    practice.tries.push({ sent: character, sentCode: code });
    hapticFeedback(false);
    // a hidden code gets a few tries before the answer is shown
    const triesLeft = settings.revealAfter - practice.misses;
    if (!wasCodeShown && triesLeft > 0) {
      feedbackElement.className = "retry";
      feedbackElement.textContent = `Not quite: you sent ${describeSent({ sent: character, sentCode: code })}. Try again (${triesLeft} ${triesLeft == 1 ? "try" : "tries"} left)${note}`;
      targetElement.classList.add("bad");
      setTimeout(() => targetElement.classList.remove("bad"), 400);
      renderTarget();
      return false;
    }
    practice.isRevealed = true;
    feedbackElement.className = "bad";
    feedbackElement.textContent = `${expected} is ${prettyCode(MORSE[expected])} (you sent ${describeTries(practice.tries)})${note}`;
    targetElement.classList.add("bad");
    setTimeout(() => targetElement.classList.remove("bad"), 400);
    renderTarget();
    // replay the right code once the error buzz is done
    setTimeout(playCurrent, 450);
  }
  return isCorrect;
}

function recordResult(character, isCorrect) {
  const results = (progress.stats[character] ?? []).concat(isCorrect).slice(-20);
  progress.stats[character] = results;
  progress.recent = progress.recent.concat(isCorrect).slice(-30);
  saveProgress();
  renderChart();
  renderLessonInfo();
}

/** add the next Koch letter once the current set is solid; returns it */
function checkUnlock() {
  if (progress.unlocked >= KOCH_ORDER.length) return null;
  const isPractised = lessonCharacters().every(
    (character) => (progress.stats[character]?.length ?? 0) >= 3,
  );
  if (!isPractised || progress.recent.length < 20) return null;
  if (accuracyOf(progress.recent) < 0.9) return null;
  progress.unlocked++;
  progress.recent = [];
  ensureMemory();
  saveProgress();
  renderChart();
  renderLessonInfo();
  return KOCH_ORDER[progress.unlocked - 1];
}

function introduceLetter(character) {
  nextTarget(character);
  practice.isIntro = true;
  renderTarget();
  announceElement.classList.remove("hidden");
  const mnemonic = mnemonicText(character);
  announceElement.textContent =
    `New letter: ${character}   ${prettyCode(MORSE[character])}` +
    (mnemonic ? `   "${mnemonic}"` : "");
  setTimeout(() => announceElement.classList.add("hidden"), 6000);
  playCurrent();
}

function renderLessonInfo() {
  const accuracy = accuracyOf(progress.recent);
  $("#lessonInfo").textContent =
    `lesson: ${progress.unlocked}/${KOCH_ORDER.length} characters` +
    (accuracy == null
      ? ""
      : ` · recent accuracy ${Math.round(accuracy * 100)}% (${progress.recent.length}/20 to level up)`);
}

$("#playTarget").addEventListener("click", playCurrent);
$("#skipTarget").addEventListener("click", () => nextTarget());
$("#lessonUp").addEventListener("click", () => {
  if (progress.unlocked >= KOCH_ORDER.length) return;
  progress.unlocked++;
  ensureMemory();
  saveProgress();
  renderChart();
  renderLessonInfo();
  introduceLetter(KOCH_ORDER[progress.unlocked - 1]);
});
$("#lessonDown").addEventListener("click", () => {
  if (progress.unlocked <= 2) return;
  progress.unlocked--;
  progress.recent = [];
  saveProgress();
  renderChart();
  renderLessonInfo();
  nextTarget();
});
$("#resetProgress").addEventListener("click", () => {
  if (!window.confirm("Reset your lesson and accuracy stats?")) return;
  progress = defaultProgress();
  ensureMemory();
  saveProgress();
  renderChart();
  renderLessonInfo();
  nextTarget();
});

// RECALL TEST (spaced repetition)
// Each learned character has a Leitner "box": recalling it in a test moves it
// up a box (longer until its next review), missing it sends it back to box 0.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MEMORY_INTERVALS = [10 * MINUTE, HOUR, DAY, 3 * DAY, 7 * DAY, 21 * DAY];

function formatDuration(ms) {
  if (ms < MINUTE) return "less than a minute";
  if (ms < HOUR) return `${Math.round(ms / MINUTE)} min`;
  if (ms < 2 * DAY) return `${Math.round(ms / HOUR)} h`;
  return `${Math.round(ms / DAY)} days`;
}

/** give newly learned characters a review schedule */
function ensureMemory() {
  progress.memory ??= {};
  const time = Date.now();
  for (const character of lessonCharacters()) {
    progress.memory[character] ??= { box: 0, due: time + MEMORY_INTERVALS[0] };
  }
  saveProgress();
}

const dueCharacters = (time = Date.now()) =>
  lessonCharacters().filter(
    (character) => (progress.memory[character]?.due ?? 0) <= time,
  );

/** @param {"right" | "retried" | "missed"} outcome */
function recordRecall(character, outcome) {
  const memory = progress.memory[character] ?? { box: 0 };
  if (outcome == "right") {
    memory.box = Math.min(memory.box + 1, MEMORY_INTERVALS.length - 1);
  } else if (outcome == "missed") {
    memory.box = 0;
  }
  memory.due = Date.now() + MEMORY_INTERVALS[memory.box];
  memory.lastTested = Date.now();
  progress.memory[character] = memory;
}

function updateDue() {
  const due = dueCharacters();
  $("#recallDueCount").textContent = due.length ? `(${due.length} due)` : "";
  $("#dueBanner").classList.toggle("hidden", !due.length);
  $("#dueText").textContent = `Time to check your memory: ${due.join(" ")} ${due.length == 1 ? "is" : "are"} due for a recall test.`;

  const upcoming = lessonCharacters()
    .filter((character) => !due.includes(character))
    .map((character) => progress.memory[character]?.due)
    .filter(Boolean)
    .sort((a, b) => a - b);
  const next = upcoming.length
    ? `next review in ${formatDuration(upcoming[0] - Date.now())}`
    : "";
  $("#recallSchedule").textContent = due.length
    ? `Due now: ${due.join(" ")}${next ? ` · ${next}` : ""}`
    : `Nothing is due${next ? ` (${next})` : ""}, but you can test yourself any time.`;
}

const recall = {
  isRunning: false,
  isWaiting: false,
  items: [],
  index: 0,
  position: 0,
  itemLetters: [],
  /** wrong tries at the current letter */
  tries: [],
  results: [],
  missed: [],
};
const recallTarget = $("#recallTarget");
const recallFeedback = $("#recallFeedback");

const shuffle = (array) => {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
};

/** due characters first, then the least-remembered ones */
function buildRecallItems() {
  const lesson = lessonCharacters();
  const due = new Set(dueCharacters());
  const order = shuffle([...lesson]).sort(
    (a, b) =>
      Number(due.has(b)) - Number(due.has(a)) ||
      (progress.memory[a]?.box ?? 0) - (progress.memory[b]?.box ?? 0),
  );
  // first go through every character once (due ones first), then pick at
  // random, favouring the less-remembered ones
  let cursor = 0;
  const weights = lesson.map(
    (c) => MEMORY_INTERVALS.length - (progress.memory[c]?.box ?? 0),
  );
  const total = weights.reduce((sum, w) => sum + w, 0);
  const next = () => {
    if (cursor < order.length) return order[cursor++];
    let pick = Math.random() * total;
    for (let i = 0; i < lesson.length; i++) {
      pick -= weights[i];
      if (pick <= 0) return lesson[i];
    }
    return lesson[lesson.length - 1];
  };

  const items = [];
  for (let i = 0; i < settings.testLength; i++) {
    const isSequence = settings.testSequences && lesson.length >= 2 && i % 2 == 1;
    if (!isSequence) {
      items.push(next());
      continue;
    }
    const length = 2 + Math.floor(Math.random() * 3);
    let sequence = "";
    while (sequence.length < length) {
      let character = next();
      if (character == sequence.at(-1)) character = next();
      sequence += character;
    }
    items.push(sequence);
  }
  return items;
}

function showRecallPanel(name) {
  $("#recallIntro").classList.toggle("hidden", name != "intro");
  $("#recallRunning").classList.toggle("hidden", name != "running");
  $("#recallResults").classList.toggle("hidden", name != "results");
  if (name == "intro") updateDue();
}

function startRecall() {
  if (mode != "recall") setMode("recall");
  recall.items = buildRecallItems();
  recall.index = 0;
  recall.results = [];
  recall.isRunning = true;
  key.code = "";
  document.body.classList.add("testing");
  showRecallPanel("running");
  showRecallItem();
}

function showRecallItem() {
  recall.position = 0;
  recall.itemLetters = [];
  recall.tries = [];
  recall.isWaiting = false;
  recallFeedback.textContent = "";
  recallFeedback.className = "";
  $("#recallProgress").textContent = `${recall.index + 1} / ${recall.items.length} · key it from memory`;
  renderRecallTarget();
}

function renderRecallTarget() {
  const item = recall.items[recall.index] ?? "";
  recallTarget.classList.toggle("word", item.length > 1);
  recallTarget.replaceChildren(
    ...[...item].map((character, i) => {
      const span = document.createElement("span");
      span.textContent = character;
      const letter = recall.itemLetters[i];
      span.className = letter
        ? letter.outcome == "right"
          ? "ok"
          : letter.outcome == "retried"
            ? "retried"
            : "miss"
        : i == recall.position
          ? `current${recall.tries.length ? " retry" : ""}`
          : "todo";
      return span;
    }),
  );
}

/** what was keyed instead, e.g. "E: ·" (or just the code if it isn't a character) */
function describeSent({ sent, sentCode }) {
  if (sent) return `${sent}: ${prettyCode(sentCode ?? MORSE[sent] ?? "")}`;
  if (sentCode) return `${prettyCode(sentCode)}, which isn't a character`;
  return "?";
}
function describeTries(tries) {
  return tries.map(describeSent).join(", then ");
}

/**
 * A letter gets `revealAfter` tries before its answer is shown.
 * outcome: "right" (first try), "retried" (right on a later try), "missed"
 * @returns {boolean | null} whether it was correct (null if ignored)
 */
function onRecallLetter(character, code) {
  if (!recall.isRunning || recall.isWaiting) return null;
  const item = recall.items[recall.index];
  const expected = item[recall.position];
  const isCorrect = character == expected;
  hapticFeedback(isCorrect);

  if (!isCorrect) {
    recall.tries.push({ sent: character, sentCode: code });
    const triesLeft = settings.revealAfter - recall.tries.length;
    if (triesLeft > 0) {
      recallFeedback.className = "retry";
      recallFeedback.textContent = `Not quite: you sent ${describeSent(recall.tries.at(-1))}. Try again (${triesLeft} ${triesLeft == 1 ? "try" : "tries"} left)`;
      renderRecallTarget();
      return false;
    }
  }

  const outcome = isCorrect ? (recall.tries.length ? "retried" : "right") : "missed";
  recall.itemLetters.push({ character: expected, tries: recall.tries, outcome });
  recall.tries = [];
  recall.position++;
  renderRecallTarget();

  if (outcome == "missed") {
    // out of tries: show the answer, then carry on with the rest of the item
    recallFeedback.className = "bad";
    recallFeedback.textContent = describeAnswer(recall.itemLetters.at(-1));
  } else if (outcome == "retried") {
    recallFeedback.className = "good";
    recallFeedback.textContent = `✓ ${expected} on try ${recall.itemLetters.at(-1).tries.length + 1}`;
  } else {
    recallFeedback.textContent = "";
  }
  if (recall.position >= item.length) finishRecallItem();
  return isCorrect;
}

function describeAnswer({ character, tries }) {
  return (
    `${character} is ${prettyCode(MORSE[character])}` +
    (mnemonicText(character) ? ` "${mnemonicText(character)}"` : "") +
    ` (you sent ${describeTries(tries)})`
  );
}

function finishRecallItem() {
  recall.isWaiting = true;
  recall.results.push({
    item: recall.items[recall.index],
    letters: recall.itemLetters,
  });
  const missed = recall.itemLetters.filter((letter) => letter.outcome == "missed");
  const retried = recall.itemLetters.filter((letter) => letter.outcome == "retried");
  if (missed.length) {
    recallFeedback.className = "bad";
    recallFeedback.textContent = missed.map(describeAnswer).join(" · ");
  } else {
    recallFeedback.className = "good";
    recallFeedback.textContent = retried.length
      ? `✓ (${retried.map((letter) => `${letter.character} on try ${letter.tries.length + 1}`).join(", ")})`
      : "✓";
  }
  setTimeout(
    () => {
      if (!recall.isRunning) return;
      recall.index++;
      if (recall.index >= recall.items.length) finishRecall();
      else showRecallItem();
    },
    missed.length ? 2400 : retried.length ? 1000 : 600,
  );
}

function finishRecall() {
  recall.isRunning = false;
  document.body.classList.remove("testing");

  /** @type {Map<string, {right: number, retried: number, missed: number, sent: Set<string>}>} */
  const byCharacter = new Map();
  let lettersRight = 0;
  let lettersRetried = 0;
  let lettersTotal = 0;
  for (const { letters } of recall.results) {
    for (const { character, tries, outcome } of letters) {
      const entry = byCharacter.get(character) ?? {
        right: 0,
        retried: 0,
        missed: 0,
        sent: new Set(),
      };
      entry[outcome]++;
      tries.forEach((attempt) => entry.sent.add(describeSent(attempt)));
      byCharacter.set(character, entry);
      lettersTotal++;
      if (outcome == "right") lettersRight++;
      if (outcome == "retried") lettersRetried++;
    }
  }
  // up a level only if it was right first time every time it came up;
  // a retry keeps its level; running out of tries starts it over
  for (const [character, entry] of byCharacter) {
    recordRecall(
      character,
      entry.missed ? "missed" : entry.retried ? "retried" : "right",
    );
  }
  saveProgress();
  renderChart();
  updateDue();

  const itemsRight = recall.results.filter(({ letters }) =>
    letters.every((letter) => letter.outcome == "right"),
  ).length;
  $("#recallScore").textContent =
    `${itemsRight}/${recall.results.length} items · ${lettersRight}/${lettersTotal} letters right first time` +
    (lettersRetried ? ` (+${lettersRetried} on a retry)` : "");

  recall.missed = [...byCharacter]
    .filter(([, entry]) => entry.missed || entry.retried)
    .map(([character]) => character);
  const severity = (entry) => entry.missed * 10 + entry.retried;
  const sorted = [...byCharacter].sort(
    (a, b) => severity(b[1]) - severity(a[1]) || a[0].localeCompare(b[0]),
  );
  $("#recallLetters").replaceChildren(
    ...sorted.map(([character, entry]) => {
      const chip = document.createElement("span");
      chip.className = `recall-chip${entry.missed ? " miss" : entry.retried ? " retried" : ""}`;
      const memory = progress.memory[character];
      const total = entry.right + entry.retried + entry.missed;
      chip.textContent = entry.missed
        ? `${character} ${prettyCode(MORSE[character])}`
        : `${character} ✓`;
      const parts = [];
      if (entry.missed) parts.push(`missed ${entry.missed}/${total}`);
      if (entry.retried) parts.push(`${entry.retried}/${total} on a retry`);
      if (entry.sent.size) parts.push(`you sent ${[...entry.sent].join(", ")}`);
      parts.push(`review in ${formatDuration(memory.due - Date.now())}`);
      const note = document.createElement("small");
      note.textContent = parts.join(" · ");
      chip.append(note);
      return chip;
    }),
  );
  $("#practiceMissed").classList.toggle("hidden", !recall.missed.length);
  showRecallPanel("results");
}

function cancelRecall() {
  recall.isRunning = false;
  document.body.classList.remove("testing");
}

$("#startRecall").addEventListener("click", startRecall);
$("#startRecallFromBanner").addEventListener("click", startRecall);
$("#recallAgain").addEventListener("click", startRecall);
$("#endRecall").addEventListener("click", () => {
  if (recall.results.length) finishRecall();
  else {
    cancelRecall();
    showRecallPanel("intro");
  }
});
$("#practiceMissed").addEventListener("click", () => {
  // each missed letter three times, mixed up
  practice.focus = shuffle(recall.missed.flatMap((c) => [c, c, c]));
  setMode("practice");
  nextTarget();
});

// CHART

function renderChart() {
  const lesson = new Set(lessonCharacters());
  const newest = KOCH_ORDER[progress.unlocked - 1];
  $("#chart").replaceChildren(
    ...CHART_ORDER.map((character) => {
      const button = document.createElement("button");
      button.classList.toggle("locked", !lesson.has(character));
      button.classList.toggle("newest", character == newest);
      const accuracy = accuracyOf(progress.stats[character]);
      const color =
        accuracy == null
          ? "transparent"
          : accuracy >= 0.9
            ? "var(--good)"
            : accuracy >= 0.7
              ? "var(--dash)"
              : "var(--accent)";
      button.innerHTML = `<span class="char"></span><span class="code"></span><span class="accuracy"><div style="width:${Math.round((accuracy ?? 0) * 100)}%;background:${color}"></div></span>`;
      button.querySelector(".char").textContent = character;
      button.querySelector(".code").textContent = prettyCode(MORSE[character], "\u2009");
      const memory = progress.memory[character];
      button.title =
        (accuracy == null
          ? character
          : `${character}: ${Math.round(accuracy * 100)}% of last ${progress.stats[character].length}`) +
        (memory && lesson.has(character)
          ? ` · memory level ${memory.box + 1}/${MEMORY_INTERVALS.length}, review ${memory.due <= Date.now() ? "due now" : `in ${formatDuration(memory.due - Date.now())}`}`
          : "");
      if (mnemonicText(character)) button.title += ` · "${mnemonicText(character)}"`;
      if (progress.codeVisibility?.[character]?.hidden && lesson.has(character)) {
        button.title += " · code hidden in practice";
      }
      button.addEventListener("click", () => showChartInfo(character));
      return button;
    }),
  );
}

/** show a chart character with its mnemonic, and play it */
function showChartInfo(character) {
  const info = $("#chartInfo");
  const charSpan = document.createElement("span");
  charSpan.className = "char";
  charSpan.textContent = character;
  const codeSpan = document.createElement("span");
  codeSpan.className = "code";
  codeSpan.textContent = prettyCode(MORSE[character]);
  const mnemonicSpan = document.createElement("span");
  // no mnemonic during a recall test
  if (!document.body.classList.contains("testing")) {
    renderMnemonic(mnemonicSpan, character);
  }
  info.replaceChildren(charSpan, codeSpan, mnemonicSpan);
  if (document.body.classList.contains("testing")) codeSpan.textContent = "";
  playCode(MORSE[character], { highlight: mnemonicSpan });
}

// LIVE DISPLAY

const liveCode = $("#liveCode");
const liveLetter = $("#liveLetter");
const gapBar = $("#gapBar");
const timingInfo = $("#timingInfo");
const timelineCanvas = $("#timeline");
const timelineContext = timelineCanvas.getContext("2d");

function renderLive() {
  const time = now();
  const threshold = getThreshold();

  // current code, with the in-progress press coloured as dot/dash
  let pending = "";
  if (key.isDown) pending = time - key.downAt < threshold ? "." : "-";
  const committed = prettyCode(key.code);
  const pendingText = pending ? (committed ? " " : "") + prettyCode(pending) : "";
  if (liveCode.dataset.text != committed + "|" + pendingText) {
    liveCode.dataset.text = committed + "|" + pendingText;
    const pendingSpan = document.createElement("span");
    pendingSpan.className = pending == "." ? "pending-dot" : "pending-dash";
    pendingSpan.textContent = pendingText;
    liveCode.replaceChildren(committed, pendingSpan);
  }
  const candidate = DECODE[key.code + pending];
  liveLetter.textContent =
    key.code || pending ? `= ${candidate ?? "?"}` : "";

  // pause timer until the letter ends
  const gapProgress =
    key.code && !key.isDown ? Math.min(1, (time - key.lastUpAt) / getLetterGap()) : 0;
  gapBar.style.width = `${gapProgress * 100}%`;

  drawTimeline(time, threshold);
  requestAnimationFrame(renderLive);
}

function drawTimeline(time, threshold) {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(timelineCanvas.clientWidth * ratio);
  const height = Math.round(timelineCanvas.clientHeight * ratio);
  if (timelineCanvas.width != width || timelineCanvas.height != height) {
    timelineCanvas.width = width;
    timelineCanvas.height = height;
  }
  const context = timelineContext;
  context.clearRect(0, 0, width, height);
  const toX = (t) => width - ((time - t) / TIMELINE_MS) * width;
  const barTop = height * 0.5;
  const barHeight = height * 0.3;
  const styles = getComputedStyle(document.documentElement);
  const dotColor = styles.getPropertyValue("--dot").trim();
  const dashColor = styles.getPropertyValue("--dash").trim();

  // drop old entries
  while (presses.length && presses[0].end && time - presses[0].end > TIMELINE_MS) {
    presses.shift();
  }
  while (marks.length && time - marks[0].time > TIMELINE_MS) marks.shift();

  for (const press of presses) {
    const end = press.end ?? time;
    const symbol = press.symbol ?? (end - press.start < threshold ? "." : "-");
    context.fillStyle = symbol == "." ? dotColor : dashColor;
    context.globalAlpha = press.end ? 0.9 : 1;
    const x = toX(press.start);
    context.fillRect(x, barTop, Math.max(2 * ratio, toX(end) - x), barHeight);
  }
  context.globalAlpha = 1;

  // how long a dash has to be, from the start of the current press
  if (key.isDown) {
    const x = toX(key.downAt + threshold);
    context.strokeStyle = "rgba(127,127,127,0.8)";
    context.setLineDash([3 * ratio, 3 * ratio]);
    context.beginPath();
    context.moveTo(x, barTop - 4 * ratio);
    context.lineTo(x, barTop + barHeight + 4 * ratio);
    context.stroke();
    context.setLineDash([]);
  }

  context.font = `${Math.round(18 * ratio)}px ui-monospace, monospace`;
  context.textAlign = "right";
  context.textBaseline = "top";
  for (const mark of marks) {
    context.fillStyle = mark.ok == null ? "#888" : mark.ok ? "#30a46c" : "#e5484d";
    context.fillText(mark.text, toX(mark.time), 8 * ratio);
  }
}

function renderTimingInfo() {
  const unit = getUnit();
  timingInfo.textContent =
    `dot ≈ ${Math.round(unit)} ms · dash if longer than ${Math.round(getThreshold())} ms · ` +
    `letter ends after ${Math.round(getLetterGap())} ms pause` +
    (settings.adaptive && timing.dots.length >= 2 ? " (adapted)" : "");
  $("#wpmHint").textContent =
    `${settings.wpm} WPM a dot is ${Math.round(baseUnit())} ms and a dash ${Math.round(3 * baseUnit())} ms`;
}
setInterval(renderTimingInfo, 500);

// SETTINGS UI

function bindSetting(id, settingKey, onChange) {
  const element = document.getElementById(id);
  const isCheckbox = element.type == "checkbox";
  const isNumber = typeof defaultSettings[settingKey] == "number";
  if (isCheckbox) element.checked = settings[settingKey];
  else element.value = settings[settingKey];
  element.addEventListener(element.type == "range" ? "input" : "change", () => {
    let value = isCheckbox ? element.checked : element.value;
    if (isNumber) value = Number(value);
    settings[settingKey] = value;
    saveSettings();
    onChange?.();
    renderTimingInfo();
  });
}
const resetTiming = () => {
  timing.dots = [];
  timing.dashes = [];
};
bindSetting("wpm", "wpm", resetTiming);
bindSetting("adaptive", "adaptive", resetTiming);
bindSetting("letterGap", "letterGap");
bindSetting("practiceKind", "practiceKind", () => nextTarget());
bindSetting("showCode", "showCode", renderTarget);
bindSetting("sidetone", "sidetone", () => setTone(false));
bindSetting("toneFrequency", "toneFrequency");
bindSetting("volume", "volume");
bindSetting("haptics", "haptics");
bindSetting("feelTarget", "feelTarget");
bindSetting("testLength", "testLength");
bindSetting("testSequences", "testSequences");
bindSetting("mnemonics", "mnemonics", renderTarget);
bindSetting("hideAfter", "hideAfter");
bindSetting("revealAfter", "revealAfter");
bindSetting("returnAfter", "returnAfter");
const updateAdaptiveSettings = () =>
  document
    .querySelectorAll(".adaptive-only")
    .forEach((element) => element.classList.toggle("hidden", settings.showCode != "adaptive"));
$("#showCode").addEventListener("change", updateAdaptiveSettings);
updateAdaptiveSettings();
bindSetting("sensorRate", "sensorRate", applySensorConfiguration);

// INIT
ensureMemory();
updateDue();
setInterval(updateDue, 30 * 1000);
renderChart();
renderLessonInfo();
renderTimingInfo();
nextTarget();
requestAnimationFrame(renderLive);
