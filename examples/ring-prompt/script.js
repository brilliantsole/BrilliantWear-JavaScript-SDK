import * as BW from "brilliantwear";
import { Kokoro } from "./kokoro.js";

window.BW = BW;

/*
  Ring Prompt - a local voice assistant on a ring.

  hold trackpad -> ring mic streams 16kHz / 4-bit audio, LED on
               -> Moonshine streaming STT shows a live transcript
  release      -> final transcript goes to Chrome's Prompt API (Gemini Nano)
               -> the streamed reply is spoken sentence by sentence with
                  Kokoro (the fast split ONNX export from
                  pink-trombone-demos/kokoro), with each word's timestamp
                  shown and highlighted as it's spoken

  Kokoro's prosody model says how many frames each phoneme lasts, so word
  timestamps come straight from synthesis (see kokoro.js).
*/

// Pinned so a new release can't change the API under this example.
const MOONSHINE_URL =
  "https://cdn.jsdelivr.net/npm/@moonshine-ai/moonshine-wasm@0.1.6/dist/index.js";

const MICROPHONE_SAMPLE_RATE = 16000;
// The first clause of a reply is spoken on its own once it's at least this
// long, so speech starts before the first sentence is finished.
const FIRST_CLAUSE_MIN_LENGTH = 30;
// Said (in the current voice) when you start talking over the assistant.
// Pre-rendered after Kokoro loads so they play instantly; edit freely.
const INTERJECTIONS = ["Ah sorry", "right yea", "sorry sorry"];
// How interjections are delivered: quick, low-effort and a little sad - "out
// of character", trailing off. Same controls as the pink-trombone Kokoro
// demo's sliders, plus a falling pitch and energy.
const INTERJECTION_STYLE = {
  speed: 1.8, // faster
  energy: -1, // less effort (in standard deviations of the voice's energy)
  energyFall: 1, // ...and less still by the end
  pitchRange: 0.3, // flatter intonation
  pitchShift: -1, // semitones lower overall
  pitchFall: 8, // semitones the pitch sinks from first sound to last
};
const INTERJECTION_VOLUME = 0.8;
// volume at the end of the clip, relative to the start - trailing off
const INTERJECTION_END_VOLUME = 0.6;
// fade-out when speech is cut off (avoids a click), then a short beat before the interjection
const CUT_OFF_FADE_SECONDS = 0.03;
const INTERJECTION_GAP_SECONDS = 0.05;
// Ignore accidental taps.
const MIN_UTTERANCE_SECONDS = 0.3;
// Fill gaps the ring reports (lost packets / VAD silence), but cap how much.
const MAX_SKIPPED_SECONDS_TO_FILL = 1;

const DEFAULT_PERSONA =
  "You are a helpful voice assistant that runs entirely on the user's own device.";
// Always added after the persona, so any persona still gets replies that work
// when read aloud.
const VOICE_RULES = [
  "The user talks to you through a smart ring, and your replies are read aloud.",
  "Answer in one to three short, conversational sentences of plain text.",
  "Never use markdown, bullet points, headings, emoji, tables or code blocks.",
  "The user's words come from speech recognition and may contain small errors; infer what they meant.",
].join(" ");
const SYSTEM_PROMPT_STORAGE_KEY = "ring-prompt-system-prompt";

// DOM

/** @param {string} id */
const $ = (id) => document.getElementById(id);

const addDeviceButton = $("addDevice");
const batteryLevelSpan = $("batteryLevel");
const ledSpan = $("led");
const microphoneStatusSpan = $("microphoneStatus");
const stateSpan = $("state");
/** @type {HTMLInputElement} */
const monitorMicrophoneCheckbox = $("monitorMicrophone");
/** @type {HTMLInputElement} */
const useSensorsCheckbox = $("useSensors");

const sttProgress = $("sttProgress");
const sttStatus = $("sttStatus");
/** @type {HTMLSelectElement} */
const sttModelSelect = $("sttModel");
const ttsProgress = $("ttsProgress");
const ttsStatus = $("ttsStatus");
/** @type {HTMLSelectElement} */
const ttsVoiceSelect = $("ttsVoice");
const llmProgress = $("llmProgress");
const llmStatus = $("llmStatus");
const loadLanguageModelButton = $("loadLanguageModel");

/** @type {HTMLCanvasElement} */
const visualizationCanvas = $("audioVisualization");
/** @type {HTMLTextAreaElement} */
const systemPromptInput = $("systemPrompt");
const applySystemPromptButton = $("applySystemPrompt");
const clearSystemPromptButton = $("clearSystemPrompt");
const systemPromptStatus = $("systemPromptStatus");
const conversationDiv = $("conversation");
/** @type {HTMLTemplateElement} */
const turnTemplate = $("turnTemplate");

/** @param {"idle"|"listening"|"transcribing"|"thinking"|"speaking"} state */
const setState = (state) => {
  stateSpan.textContent = state;
};

/** @param {HTMLProgressElement} progress @param {number} loaded @param {number} [total] */
const setProgress = (progress, loaded, total) => {
  if (total) {
    progress.value = Math.min(1, loaded / total);
  } else {
    progress.removeAttribute("value"); // indeterminate
  }
};

// AUDIO CONTEXT
// One context for TTS playback + the visualizer. Browsers only let it start
// after a page gesture (a ring touch doesn't count), so it's resumed on any
// click / key press.

const audioContext = new AudioContext();
const outputAnalyser = audioContext.createAnalyser();
outputAnalyser.fftSize = 1024;
outputAnalyser.connect(audioContext.destination);
const resumeAudioContext = () => {
  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
};
["pointerdown", "keydown"].forEach((type) =>
  document.addEventListener(type, resumeAudioContext, { capture: true }),
);

// AUDIO VISUALIZATION
// Scrolling level history (red = your voice from the ring, blue = assistant)
// plus the latest waveform on top.

const visualizationContext = visualizationCanvas.getContext("2d");
const LEVEL_BLOCK_SECONDS = 0.02;
const LEVEL_HISTORY_LENGTH = 250; // 5 seconds of 20ms blocks
/** @type {{level: number, source: "mic"|"tts"}[]} */
const levelHistory = [];
/** @type {Float32Array} */
let latestWaveform = new Float32Array(0);
let latestWaveformSource = "mic";

/** @param {Float32Array} samples @param {"mic"|"tts"} source */
const pushLevels = (samples, sampleRate, source) => {
  const blockSize = Math.max(1, Math.round(sampleRate * LEVEL_BLOCK_SECONDS));
  for (let offset = 0; offset < samples.length; offset += blockSize) {
    let sum = 0;
    const end = Math.min(samples.length, offset + blockSize);
    for (let i = offset; i < end; i++) {
      sum += samples[i] * samples[i];
    }
    levelHistory.push({ level: Math.sqrt(sum / (end - offset)), source });
  }
  if (levelHistory.length > LEVEL_HISTORY_LENGTH) {
    levelHistory.splice(0, levelHistory.length - LEVEL_HISTORY_LENGTH);
  }
};

const ttsWaveform = new Float32Array(outputAnalyser.fftSize);
let lastTtsLevelTime = 0;

const drawVisualization = () => {
  const dpr = window.devicePixelRatio || 1;
  const width = Math.round(visualizationCanvas.clientWidth * dpr);
  const height = Math.round(visualizationCanvas.clientHeight * dpr);
  if (visualizationCanvas.width !== width) visualizationCanvas.width = width;
  if (visualizationCanvas.height !== height)
    visualizationCanvas.height = height;

  // feed assistant audio into the same history while it's playing
  if (speaker.isSpeaking) {
    outputAnalyser.getFloatTimeDomainData(ttsWaveform);
    const now = performance.now();
    if (now - lastTtsLevelTime >= LEVEL_BLOCK_SECONDS * 1000) {
      lastTtsLevelTime = now;
      let sum = 0;
      for (const sample of ttsWaveform) sum += sample * sample;
      levelHistory.push({
        level: Math.sqrt(sum / ttsWaveform.length),
        source: "tts",
      });
      if (levelHistory.length > LEVEL_HISTORY_LENGTH) levelHistory.shift();
    }
    latestWaveform = ttsWaveform;
    latestWaveformSource = "tts";
  }

  const context = visualizationContext;
  context.clearRect(0, 0, width, height);

  // level bars, newest on the right
  const barWidth = width / LEVEL_HISTORY_LENGTH;
  const mid = height / 2;
  levelHistory.forEach(({ level, source }, index) => {
    const x = width - (levelHistory.length - index) * barWidth;
    // perceptual-ish scaling so quiet speech is still visible
    const amount = Math.min(1, Math.sqrt(level) * 1.6);
    const barHeight = Math.max(1, amount * (height - 4));
    context.fillStyle =
      source === "mic" ? "rgba(231, 76, 60, 0.85)" : "rgba(46, 134, 222, 0.85)";
    context.fillRect(
      x,
      mid - barHeight / 2,
      Math.max(1, barWidth - 1),
      barHeight,
    );
  });

  // waveform
  if (latestWaveform.length) {
    context.strokeStyle =
      latestWaveformSource === "mic"
        ? "rgba(255, 220, 210, 0.9)"
        : "rgba(210, 230, 255, 0.9)";
    context.lineWidth = 1.5 * dpr;
    context.beginPath();
    const step = width / latestWaveform.length;
    latestWaveform.forEach((sample, index) => {
      const y = mid - Math.max(-1, Math.min(1, sample * 2)) * (mid - 2);
      if (index === 0) context.moveTo(0, y);
      else context.lineTo(index * step, y);
    });
    context.stroke();
  }

  requestAnimationFrame(drawVisualization);
};

// DEVICE HELPERS (same pattern as the /ring example)

/** @param {BW.Device} device */
const isDeviceRing = (device) => true || device.isRing;
const getRingDevice = () =>
  BW.DeviceManager.connectedDevices.find((device) => isDeviceRing(device));

/** @param {(device: BW.Device) => void} callback */
const onRingDeviceConnected = (callback) => {
  BW.DeviceManager.addEventListener("deviceConnected", (event) => {
    const { device } = event.message;
    if (isDeviceRing(device)) {
      callback(device);
    }
  });
};
/** @param {(device: BW.Device) => void} callback */
const onRingDeviceNotConnected = (callback) => {
  BW.DeviceManager.addEventListener("deviceNotConnected", (event) => {
    const { device } = event.message;
    if (isDeviceRing(device) && !getRingDevice()) {
      callback(device);
    }
  });
};
/** @param {(device: BW.Device, isConnected: boolean) => void} callback */
const onRingDeviceIsConnected = (callback) => {
  onRingDeviceConnected((device) => callback(device, true));
  onRingDeviceNotConnected((device) => callback(device, false));
};

// CONNECTION

addDeviceButton.disabled = !(BW.DeviceManager.canConnectViaBluetooth);
addDeviceButton.addEventListener("click", async () => {
  let device = getRingDevice();
  if (device) {
    addDeviceButton.disabled = true;
    addDeviceButton.innerText = "disconnecting";
    await device.disconnect();
    return;
  }

  addDeviceButton.disabled = true;
  addDeviceButton.innerText = "adding device...";
  device = await BW.DeviceManager.connectViaBluetooth();
  if (device) {
    if (!isDeviceRing(device)) {
      window.alert("device isn't a ring - disconnecting now");
      await device.disconnect();
      addDeviceButton.innerText = "add device";
    }
  } else {
    addDeviceButton.innerText = "add device";
  }
  addDeviceButton.disabled = false;
});

onRingDeviceIsConnected((device, isConnected) => {
  const hasDevice = Boolean(getRingDevice());
  addDeviceButton.innerText = hasDevice ? "disconnect" : "add device";
  addDeviceButton.disabled = false;
  if (!isConnected) {
    microphoneStatusSpan.textContent = "-";
    batteryLevelSpan.textContent = "-";
    setLedIndicator(false);
    touchesDown.clear();
    wantsToRecord = false;
  }
});

onRingDeviceConnected((device) => {
  device.addEventListener(
    "batteryLevel",
    () => {
      batteryLevelSpan.textContent = device.batteryLevel ?? "";
    },
    { immediate: true, ...device.connectionAbortSignalObject },
  );
});

// LED

/** @param {boolean} isOn */
const setLedIndicator = (isOn) => {
  ledSpan.classList.toggle("on", isOn);
};
/** bumped whenever the LED is set directly, so a running blink gives way */
let ledToken = 0;
/** @param {boolean} isOn */
const setRingLed = (isOn) => {
  ledToken++;
  setLedIndicator(isOn);
  const device = getRingDevice();
  if (device?.leds?.length) {
    device.setLed({ index: 0, brightness: isOn ? 255 : 0 });
  }
};

const BLINK_ON_MS = 150;
const BLINK_OFF_MS = 150;
/**
 * Blinks the ring's LED (and the on-page one). Stops early if the LED is
 * needed for something else, like recording.
 * @param {BW.Device} device
 * @param {number} times
 */
const blinkRingLed = async (device, times) => {
  if (!device.leds?.length) return;
  const token = ++ledToken;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const set = async (isOn) => {
    if (token !== ledToken || !device.isConnected) return false;
    setLedIndicator(isOn);
    await device.setLed({ index: 0, brightness: isOn ? 255 : 0 });
    return true;
  };
  for (let i = 0; i < times; i++) {
    if (!(await set(true))) return;
    await wait(BLINK_ON_MS);
    if (!(await set(false))) return;
    if (i < times - 1) await wait(BLINK_OFF_MS);
  }
};

// HEAR MY MIC
// The SDK can play the ring's mic stream itself (with a small jitter buffer)
// once it's given an AudioContext; its gain node is connected to the speakers
// only while this is checked.

const MONITOR_STORAGE_KEY = "ring-prompt-monitor-microphone";
try {
  monitorMicrophoneCheckbox.checked =
    localStorage.getItem(MONITOR_STORAGE_KEY) === "true";
} catch {}

/** @param {BW.Device} device */
const updateMicrophoneMonitor = (device) => {
  if (!device?.isConnected) return;
  const gainNode = device.microphoneGainNode;
  try {
    gainNode.disconnect(audioContext.destination);
  } catch {} // wasn't connected
  if (monitorMicrophoneCheckbox.checked) {
    resumeAudioContext();
    gainNode.connect(audioContext.destination);
  }
};

monitorMicrophoneCheckbox.addEventListener("input", () => {
  try {
    localStorage.setItem(
      MONITOR_STORAGE_KEY,
      String(monitorMicrophoneCheckbox.checked),
    );
  } catch {}
  updateMicrophoneMonitor(getRingDevice());
});

onRingDeviceConnected((device) => {
  device.audioContext = audioContext;
  updateMicrophoneMonitor(device);
});

// PUSH TO TALK
// The ring's microphone streams while the trackpad is held. Starting and
// stopping the mic are both async, so the touch state is kept separately and
// reconciled whenever the mic status changes.

let wantsToRecord = false;
/** set by the "taps" sensor tool while it's counting */
let isCountingTaps = false;
/** set by the "drawing" sensor tool while it's watching the trackpad */
let isWatchingDrawing = false;
/** set by the "trackpadGestures" sensor tool while it's watching */
let isWatchingGestures = false;
/** touches currently down, keyed by trackpad + touch index */
const touchesDown = new Set();

const startTalking = async () => {
  if (wantsToRecord) return;
  wantsToRecord = true;
  // talking over the assistant cuts it off, with an "oh, okay"
  interruptAssistant({ interject: true });
  const device = getRingDevice();
  if (device && device.microphoneStatus === "idle") {
    try {
      await device.startMicrophone();
    } catch (error) {
      console.error("failed to start microphone", error);
    }
  }
};
const stopTalking = async () => {
  if (!wantsToRecord) return;
  wantsToRecord = false;
  const device = getRingDevice();
  if (device && device.microphoneStatus === "streaming") {
    try {
      await device.stopMicrophone();
    } catch (error) {
      console.error("failed to stop microphone", error);
    }
  }
};

onRingDeviceConnected((device) => {
  if (device.hasMicrophone === false) {
    console.error("device doesn't have a microphone");
  }
  // two quick blinks to say "connected"
  blinkRingLed(device, 2).catch((error) => console.warn("blink failed", error));

  // 16kHz is what Moonshine wants; 4-bit keeps the BLE stream small
  device.setMicrophoneConfiguration({ sampleRate: 16000, compression: "adpcm" });

  // trackpad touch events need the trackpad touch sensor running
  if (device.hasSensorType("trackpadTouches")) {
    device.setSensorConfiguration({ trackpadTouches: 20 });
  } else {
    console.warn("device has no trackpad - use the hold to talk button");
  }

  device.addEventListener(
    "trackpadTouch",
    (event) => {
      const { trackpadIndex, touchIndex, isDown } = event.message;
      const key = `${trackpadIndex ?? 0}-${touchIndex ?? 0}`;
      const wasDown = touchesDown.size > 0;
      if (isDown) touchesDown.add(key);
      else touchesDown.delete(key);
      const isNowDown = touchesDown.size > 0;
      // while counting taps or watching a drawing, the trackpad isn't "push to talk"
      if (isCountingTaps || isWatchingDrawing || isWatchingGestures) return;
      if (!wasDown && isNowDown) startTalking();
      else if (wasDown && !isNowDown) stopTalking();
    },
    device.connectionAbortSignalObject,
  );

  device.addEventListener(
    "microphoneStatus",
    async (event) => {
      const { microphoneStatus, previousMicrophoneStatus } = event.message;
      microphoneStatusSpan.textContent = microphoneStatus;

      if (microphoneStatus === "streaming") {
        if (!wantsToRecord) {
          // released before the mic finished starting
          device.stopMicrophone();
          return;
        }
        setRingLed(true);
        beginUtterance();
      } else if (previousMicrophoneStatus === "streaming") {
        setRingLed(false);
        endUtterance();
        // touched again while the mic was stopping
        if (wantsToRecord && microphoneStatus === "idle") {
          device.startMicrophone();
        }
      }
    },
    device.connectionAbortSignalObject,
  );

  device.addEventListener(
    "microphoneData",
    (event) => {
      const { samples, sampleRate, skippedSamples } = event.message;
      onMicrophoneSamples(samples, Number(sampleRate), skippedSamples ?? 0);
    },
    device.connectionAbortSignalObject,
  );
});

// holding the space bar works like holding the trackpad (still uses the ring's mic)
const isTyping = (target) =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
document.addEventListener("keydown", (event) => {
  if (event.code !== "Space" || event.repeat || isTyping(event.target)) return;
  if (!getRingDevice()) return;
  event.preventDefault();
  startTalking();
});
document.addEventListener("keyup", (event) => {
  if (event.code !== "Space" || isTyping(event.target)) return;
  stopTalking();
});

// MOONSHINE

/** @type {typeof import("@moonshine-ai/moonshine-wasm")} */
let Moonshine;
try {
  Moonshine = await import(MOONSHINE_URL);
} catch (error) {
  console.error(error);
  sttStatus.textContent = "failed to load Moonshine";
}

const STT_MODEL_ARCHS = {
  tiny: () => Moonshine.ModelArch.TinyStreaming,
  small: () => Moonshine.ModelArch.SmallStreaming,
  medium: () => Moonshine.ModelArch.MediumStreaming,
};
const TRANSCRIBER_ID = "main";

// STT
// Runs on Moonshine's STT worker so transcription never blocks the page.

const stt = {
  /** @type {import("@moonshine-ai/moonshine-wasm").SttWorkerHost | undefined} */
  host: undefined,
  isReady: false,
  /** @type {Promise<void> | undefined} */
  ready: undefined,
  streamCount: 0,

  /** @param {keyof typeof STT_MODEL_ARCHS} modelName */
  load(modelName) {
    this.isReady = false;
    this.host?.close();
    const host = new Moonshine.SttWorkerHost();
    this.host = host;
    sttStatus.textContent = "loading…";
    sttModelSelect.disabled = true;
    sttProgress.value = 0;
    host.onProgress = (transcriberId, loaded, total) =>
      setProgress(sttProgress, loaded, total);

    this.ready = host
      .loadTranscriber({
        transcriberId: TRANSCRIBER_ID,
        modelArch: STT_MODEL_ARCHS[modelName](),
        source: { kind: "catalog", language: "en" },
      })
      .then(() => {
        if (this.host !== host) return;
        this.isReady = true;
        sttProgress.value = 1;
        sttStatus.textContent = "ready";
      })
      .catch((error) => {
        console.error(error);
        sttStatus.textContent = `failed: ${error.message}`;
        throw error;
      })
      .finally(() => {
        sttModelSelect.disabled = false;
      });
    this.ready.catch(() => {});
    return this.ready;
  },

  /**
   * @param {string} prefix
   * @param {import("@moonshine-ai/moonshine-wasm").TranscriptEventListener} listener
   */
  async openStream(prefix, listener) {
    await this.ready;
    const host = this.host;
    const streamId = `${prefix}-${++this.streamCount}`;
    await host.createStream(TRANSCRIBER_ID, streamId, { updateInterval: 0.3 });
    host.setListener(streamId, listener);
    await host.start(streamId);
    return {
      streamId,
      /** @param {Float32Array} samples */
      addAudio: (samples, sampleRate) =>
        host.addAudio(streamId, samples, sampleRate),
      /** flushes a final pass, then frees the stream */
      finish: async () => {
        try {
          await host.stop(streamId);
        } finally {
          await host.closeStream(streamId).catch(() => {});
        }
      },
    };
  },
};

sttModelSelect.addEventListener("input", () => {
  stt.load(sttModelSelect.value);
});

// LIVE TRANSCRIPTION

/**
 * @typedef {object} Utterance
 * @property {Float32Array[]} samples
 * @property {number} sampleCount
 * @property {Map<string, {text: string, isComplete: boolean, startTime: number}>} lines
 * @property {Promise<Awaited<ReturnType<typeof stt.openStream>>> | undefined} streamPromise
 * @property {Awaited<ReturnType<typeof stt.openStream>> | undefined} stream
 * @property {boolean} ended
 * @property {ReturnType<typeof addTurn>} bubble the chat bubble the transcript goes into
 */

/** @type {Utterance | undefined} */
let utterance;

/** shows the transcript so far in the utterance's (pending) chat bubble @param {Utterance} target */
const renderLiveTranscript = (target) => {
  const { textElement } = target.bubble;
  textElement.textContent = "";
  [...target.lines.values()]
    .sort((a, b) => a.startTime - b.startTime)
    .forEach((line) => {
      const span = document.createElement("span");
      span.textContent = line.text + " ";
      if (!line.isComplete) span.classList.add("partial");
      textElement.appendChild(span);
    });
};

/** @param {Utterance} target */
const transcriptListenerFor = (target) => {
  /** @param {{line: import("@moonshine-ai/moonshine-wasm").TranscriptLine}} event */
  const update = ({ line }) => {
    target.lines.set(line.id, {
      text: line.text,
      isComplete: line.isComplete,
      startTime: line.startTime,
    });
    if (!target.ended) renderLiveTranscript(target);
  };
  return {
    onLineStarted: update,
    onLineTextChanged: update,
    onLineUpdated: update,
    onLineCompleted: update,
    onError: ({ error }) => console.error("transcription error", error),
  };
};

/** @param {Utterance} target */
const openUtteranceStream = (target) => {
  target.streamPromise = stt
    .openStream("mic", transcriptListenerFor(target))
    .then((stream) => {
      // catch up on audio that arrived while the stream was opening
      target.samples.forEach((chunk) =>
        stream.addAudio(chunk, MICROPHONE_SAMPLE_RATE),
      );
      target.stream = stream;
      return stream;
    });
  return target.streamPromise;
};

const beginUtterance = () => {
  setState("listening");
  levelHistory.length = 0;
  const bubble = addTurn("user", "");
  bubble.turn.classList.add("pending");
  utterance = {
    bubble,
    samples: [],
    sampleCount: 0,
    lines: new Map(),
    streamPromise: undefined,
    stream: undefined,
    ended: false,
  };
  // if the model is still downloading, the audio is kept and transcribed once
  // it's ready (see endUtterance)
  if (stt.isReady) {
    openUtteranceStream(utterance).catch((error) => console.error(error));
  }
};

/**
 * @param {Float32Array} samples
 * @param {number} sampleRate
 * @param {number} skippedSamples
 */
const onMicrophoneSamples = (samples, sampleRate, skippedSamples) => {
  if (sampleRate !== MICROPHONE_SAMPLE_RATE) {
    console.warn(`expected ${MICROPHONE_SAMPLE_RATE}Hz, got ${sampleRate}Hz`);
  }
  latestWaveform = samples;
  latestWaveformSource = "mic";
  pushLevels(samples, sampleRate, "mic");

  if (!utterance || utterance.ended) return;
  const chunks = [];
  const gap = Math.min(
    skippedSamples,
    Math.round(MAX_SKIPPED_SECONDS_TO_FILL * sampleRate),
  );
  if (gap > 0 && utterance.sampleCount > 0) {
    chunks.push(new Float32Array(gap));
  }
  chunks.push(samples);
  chunks.forEach((chunk) => {
    utterance.samples.push(chunk);
    utterance.sampleCount += chunk.length;
    utterance.stream?.addAudio(chunk, MICROPHONE_SAMPLE_RATE);
  });
};

const endUtterance = async () => {
  const finished = utterance;
  if (!finished || finished.ended) return;
  finished.ended = true;
  const { bubble } = finished;
  bubble.turn.classList.remove("pending");

  const seconds = finished.sampleCount / MICROPHONE_SAMPLE_RATE;
  if (seconds < MIN_UTTERANCE_SECONDS) {
    if (utterance === finished) utterance = undefined;
    finished.streamPromise?.then((stream) => stream.finish()).catch(() => {});
    bubble.turn.remove();
    setState("idle");
    return;
  }

  setState("transcribing");
  try {
    if (!finished.streamPromise) {
      if (!stt.ready) throw new Error("speech to text isn't loaded");
      bubble.textElement.textContent = "waiting for the speech model…";
      openUtteranceStream(finished);
    }
    const stream = await finished.streamPromise;
    await stream.finish();
  } catch (error) {
    console.error(error);
    setState("idle");
    bubble.turn.remove();
    addTurn("error", `transcription failed: ${error.message}`);
    return;
  }
  if (utterance === finished) utterance = undefined;

  const text = [...finished.lines.values()]
    .sort((a, b) => a.startTime - b.startTime)
    .map((line) => line.text.trim())
    .filter(Boolean)
    .join(" ")
    .trim();
  if (!text) {
    bubble.textElement.textContent = "(didn't catch that)";
    bubble.turn.classList.add("missed");
    setTimeout(() => bubble.turn.remove(), 2000);
    setState("idle");
    return;
  }
  bubble.textElement.textContent = text;
  askAssistant(text, bubble);
};

// TTS (Kokoro)

const kokoro = new Kokoro();
let isKokoroReady = false;
let kokoroFailed = false;
/** @type {Promise<void> | undefined} */
let kokoroReady;

const loadKokoro = () => {
  ttsStatus.textContent = "loading…";
  kokoroReady = kokoro
    .load({
      onProgress: (fraction, file) => {
        ttsProgress.value = fraction;
        ttsStatus.textContent =
          fraction < 1
            ? `downloading ${Math.round(fraction * 100)}%`
            : "starting…";
      },
    })
    .then(() => {
      // voices come from the model's manifest
      const savedVoice = ttsVoiceSelect.value;
      ttsVoiceSelect.textContent = "";
      kokoro.voices.forEach(({ name, lang, gender }) => {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = `${name.slice(3)} · ${lang === "a" ? "American" : "British"} ${gender === "f" ? "female" : "male"}`;
        ttsVoiceSelect.appendChild(option);
      });
      const storedVoice = localStorage.getItem("ring-prompt-voice");
      ttsVoiceSelect.value =
        [storedVoice, savedVoice, "af_heart"].find(
          (name) => name && kokoro.voices.some((voice) => voice.name === name),
        ) ?? kokoro.voices[0]?.name;
      ttsVoiceSelect.disabled = false;
    })
    .then(async () => {
      // The first run on WebGPU compiles shaders and is several times slower
      // than the rest, so pay that cost now rather than on the first reply.
      ttsStatus.textContent = "warming up…";
      const started = performance.now();
      await kokoro.synthesize("Hello there.", ttsVoiceSelect.value);
      console.log(
        `Kokoro warm-up took ${Math.round(performance.now() - started)}ms`,
      );
      isKokoroReady = true;
      ttsProgress.value = 1;
      ttsStatus.textContent = `ready · ${kokoro.decoderBackend === "webgpu" ? "WebGPU" : "CPU"}`;
      interjections.render(ttsVoiceSelect.value);
    })
    .catch((error) => {
      console.error(error);
      kokoroFailed = true;
      ttsStatus.textContent = `failed: ${error.message}`;
    });
  return kokoroReady;
};
ttsVoiceSelect.addEventListener("input", () => {
  if (isKokoroReady) interjections.render(ttsVoiceSelect.value);
  try {
    localStorage.setItem("ring-prompt-voice", ttsVoiceSelect.value);
  } catch {}
});

/**
 * Kokoro handles a sentence at a time (its context is ~500 phonemes).
 * @param {string} text
 * @returns {string[]}
 */
const splitIntoSentences = (text) =>
  text
    .split(/(?<=[.!?…]["'”’)\]]*)\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

// INTERJECTIONS

/**
 * Kokoro pads clips with ~0.3s of silence before the first word - fine
 * mid-reply, but an interjection should start the instant it's played.
 * @param {Awaited<ReturnType<Kokoro["synthesize"]>>} clip
 */
const trimSilence = ({ audio, sampleRate, words }) => {
  if (!words.length) return { audio, sampleRate, words };
  const from = Math.max(0, words[0].start - 0.02);
  const to = Math.min(
    audio.length / sampleRate,
    words[words.length - 1].end + 0.06,
  );
  return {
    audio: audio.slice(
      Math.round(from * sampleRate),
      Math.round(to * sampleRate),
    ),
    sampleRate,
    words: words.map((word) => ({
      ...word,
      start: word.start - from,
      end: word.end - from,
    })),
  };
};

/**
 * Lets the loudness sag across the clip: full volume until the first word
 * starts, then down to INTERJECTION_END_VOLUME by the end (ease-in, so it
 * fades more toward the end, like trailing off).
 * @param {Awaited<ReturnType<Kokoro["synthesize"]>>} clip
 */
const fadeOut = ({ audio, sampleRate, words }) => {
  const faded = new Float32Array(audio.length);
  const from = Math.round((words[0]?.start ?? 0) * sampleRate);
  const span = Math.max(1, audio.length - from);
  for (let i = 0; i < audio.length; i++) {
    const progress = Math.max(0, (i - from) / span);
    faded[i] = audio[i] * (1 - (1 - INTERJECTION_END_VOLUME) * progress ** 1.5);
  }
  return { audio: faded, sampleRate, words };
};

const interjections = {
  /** @type {(Awaited<ReturnType<Kokoro["synthesize"]>> & {text: string})[]} */
  clips: [],
  voice: undefined,
  nextIndex: 0,

  /** renders INTERJECTIONS in `voice`, one at a time, never ahead of a reply */
  async render(voice) {
    this.voice = voice;
    this.clips = [];
    // shuffled, then cycled through, so the same one doesn't come up twice in a row
    const texts = [...INTERJECTIONS].sort(() => Math.random() - 0.5);
    for (const text of texts) {
      // replies come first - wait while one is being synthesized
      while (speaker.running) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      if (this.voice !== voice) return;
      try {
        const clip = await kokoro.synthesize(text, voice, INTERJECTION_STYLE);
        if (this.voice !== voice) return;
        this.clips.push({ ...fadeOut(trimSilence(clip)), text });
      } catch (error) {
        console.warn(`couldn't pre-render "${text}"`, error);
      }
    }
  },

  next() {
    if (!this.clips.length) return undefined;
    const clip = this.clips[this.nextIndex % this.clips.length];
    this.nextIndex++;
    return clip;
  },
};

/**
 * Speaks text as it arrives: each sentence is synthesized and timed while the
 * previous one plays, then scheduled right after it so playback is gapless.
 */
const speaker = {
  generation: 0,
  /** @type {string[]} */
  queue: [],
  /** @type {Promise<void> | undefined} */
  running: undefined,
  /** @type {Set<AudioBufferSourceNode>} */
  sources: new Set(),
  playbackTail: 0,
  /** audio-clock time the current response started speaking */
  responseStart: undefined,
  /** @type {HTMLElement | undefined} */
  wordsContainer: undefined,
  /** @type {{element: HTMLElement, text: string, start: number, end: number}[]} */
  timeline: [],
  /** @type {(() => void) | undefined} */
  onIdle: undefined,
  /** called once, when the reply's first audio is scheduled @type {((startAt: number) => void) | undefined} */
  onFirstAudio: undefined,

  get isSpeaking() {
    return this.sources.size > 0;
  },
  get isBusy() {
    return this.isSpeaking || Boolean(this.running) || this.queue.length > 0;
  },

  /** @param {HTMLElement} wordsContainer */
  begin(wordsContainer) {
    this.stop();
    this.wordsContainer = wordsContainer;
    this.responseStart = undefined;
    this.timeline = [];
    this.onFirstAudio = undefined;
  },

  /** @param {string} text */
  enqueue(text) {
    const cleaned = cleanForSpeech(text);
    if (!cleaned) return;
    this.queue.push(...splitIntoSentences(cleaned));
    this.running ??= this.run(this.generation);
  },

  async run(generation) {
    try {
      await kokoroReady;
      if (!isKokoroReady) return;
      while (generation === this.generation && this.queue.length) {
        const sentence = this.queue.shift();
        let prepared;
        try {
          prepared = await this.prepare(sentence);
        } catch (error) {
          console.error(`failed to speak "${sentence}"`, error);
          continue;
        }
        if (generation !== this.generation) return;
        this.schedule(prepared);
      }
    } finally {
      if (generation === this.generation) {
        this.running = undefined;
        this.checkIdle();
      }
    }
  },

  /** @param {string} sentence */
  async prepare(sentence) {
    // words come back already timed, from the phoneme durations
    const { audio, sampleRate, words } = await kokoro.synthesize(
      sentence,
      ttsVoiceSelect.value || "af_heart",
    );
    return { sentence, audio, sampleRate, words };
  },

  /**
   * @param {Awaited<ReturnType<typeof speaker.prepare>>} prepared
   * @param {{startAt?: number, className?: string, isInterjection?: boolean, volume?: number}} [options]
   */
  schedule({ audio, sampleRate, words }, options = {}) {
    if (!audio.length) return;
    resumeAudioContext();
    const buffer = audioContext.createBuffer(1, audio.length, sampleRate);
    buffer.copyToChannel(audio, 0);
    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    // per-clip gain so it can be faded out when cut off
    const gain = audioContext.createGain();
    gain.gain.value = options.volume ?? 1;
    source.connect(gain);
    gain.connect(outputAnalyser);

    const startAt =
      options.startAt ??
      Math.max(audioContext.currentTime + 0.05, this.playbackTail);
    this.playbackTail = startAt + buffer.duration;
    this.responseStart ??= startAt;
    source.startAt = startAt;
    source.gainNode = gain;

    // timestamped words, relative to the start of the whole reply
    words.forEach(({ text, start, end }) => {
      const element = document.createElement("span");
      element.className = `word ${options.className ?? ""}`;
      const wordSpan = document.createElement("span");
      wordSpan.className = "w";
      wordSpan.textContent = text;
      const timeSpan = document.createElement("span");
      timeSpan.className = "t";
      timeSpan.textContent = `${(startAt - this.responseStart + start).toFixed(2)}s`;
      timeSpan.title = `${(startAt - this.responseStart + start).toFixed(3)}s – ${(startAt - this.responseStart + end).toFixed(3)}s`;
      element.append(wordSpan, timeSpan);
      this.wordsContainer?.appendChild(element);
      this.timeline.push({
        element,
        text,
        start: startAt + start,
        end: startAt + end,
      });
    });

    if (!options.isInterjection) {
      this.onFirstAudio?.(startAt);
      this.onFirstAudio = undefined;
    }

    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      this.checkIdle();
    };
    source.start(startAt);
    if (!options.isInterjection) {
      setState("speaking");
    }
  },

  checkIdle() {
    if (!this.isBusy) this.onIdle?.();
  },

  /** highlight the word being spoken (called every frame) */
  updateHighlight() {
    if (!this.timeline.length) return;
    const now = audioContext.currentTime;
    this.timeline.forEach(({ element, start, end }) => {
      const isSpeaking = now >= start && now < end;
      element.classList.toggle("speaking", isSpeaking);
      element.classList.toggle("spoken-word", now >= start);
    });
  },

  /**
   * Cuts the reply off where it is - mid-word if need be - and answers with a
   * pre-rendered interjection ("the answer is fi— Oh, okay.").
   * Returns what was heard, or undefined if nothing was being said.
   */
  interrupt() {
    const now = audioContext.currentTime;
    // what's coming out of the speakers lags the audio clock a little
    const heardUntil = now - (audioContext.outputLatency || 0);
    const heard = this.timeline.filter((word) => word.end <= heardUntil);
    const cut = this.timeline.find(
      (word) => word.start <= heardUntil && heardUntil < word.end,
    );
    if (!this.sources.size || (!heard.length && !cut)) {
      this.stop();
      return undefined;
    }

    // stop everything after a tiny fade
    this.generation++;
    this.queue.length = 0;
    this.running = undefined;
    this.onIdle = undefined;
    this.onFirstAudio = undefined;
    this.sources.forEach((source) => {
      source.onended = null;
      try {
        if (source.startAt <= now) {
          const { gain } = source.gainNode;
          gain.setValueAtTime(gain.value, now);
          gain.linearRampToValueAtTime(0, now + CUT_OFF_FADE_SECONDS);
          source.stop(now + CUT_OFF_FADE_SECONDS);
          setTimeout(() => source.disconnect(), 200);
        } else {
          source.stop();
          source.disconnect();
        }
      } catch {}
    });
    this.sources.clear();
    this.playbackTail = 0;

    // words: keep what was heard, mark the cut-off one, drop the rest
    this.timeline.forEach((word) => {
      word.element.classList.remove("speaking");
      if (word === cut) word.element.classList.add("cut", "spoken-word");
      else if (word.start > heardUntil) word.element.remove();
    });
    this.timeline = [];

    const clip = interjections.next();
    if (clip) {
      const dash = document.createElement("span");
      dash.className = "word dash";
      dash.textContent = "—";
      this.wordsContainer?.appendChild(dash);
      this.schedule(clip, {
        startAt: now + CUT_OFF_FADE_SECONDS + INTERJECTION_GAP_SECONDS,
        className: "interjection",
        isInterjection: true,
        volume: INTERJECTION_VOLUME,
      });
    }

    return {
      heardText: heard.map((word) => word.text).join(" "),
      cutWord: cut?.text,
      interjectionText: clip?.text,
    };
  },

  stop() {
    this.generation++;
    this.queue.length = 0;
    this.running = undefined;
    this.sources.forEach((source) => {
      source.onended = null;
      try {
        source.stop();
      } catch {}
      source.disconnect();
    });
    this.sources.clear();
    this.playbackTail = 0;
    // leave already-spoken words visible, drop the unspoken highlight
    this.timeline.forEach(({ element }) =>
      element.classList.remove("speaking"),
    );
    this.timeline = [];
  },
};

const highlightLoop = () => {
  speaker.updateHighlight();
  requestAnimationFrame(highlightLoop);
};

/** strips markdown etc. that shouldn't be read aloud */
const cleanForSpeech = (text) =>
  text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s*(#+|[-*•]|\d+\.)\s+/gm, "")
    .replace(/[*_`#>~|]/g, "")
    .replace(/\s+/g, " ")
    .trim();

// SENSOR TOOLS
// Questions like "what's my temperature?" are answered with a live reading.
// Gemini Nano's tool calling isn't reliable yet, so it's done in two steps:
//   1. a quick prompt with a JSON Schema (responseConstraint) asks which
//      readings, if any, the question needs - only when the question mentions
//      something a tool covers, so ordinary questions pay nothing extra
//   2. the SDK takes those readings, and they're handed to the normal spoken
//      reply as context

/**
 * @typedef {object} SensorTool
 * @property {string} name what the model picks
 * @property {string} description what the model reads to decide
 * @property {RegExp} keywords a question must match one to consider tools at all
 * @property {string} checking shown in the bubble while reading
 * @property {string} [announce] said aloud first, for slow readings
 * @property {(device: BW.Device) => boolean} isAvailable
 * @property {(device: BW.Device, signal: AbortSignal, bubble: HTMLElement) => Promise<string | {text: string, image?: HTMLCanvasElement}>} read bubble = the assistant's chat bubble, for live visuals; an image is shown to the model if it accepts images
 */

const TEMPERATURE_MEASURE_MS = 3000;

/**
 * A live line graph drawn inside a chat bubble while a sensor is measured.
 * @param {HTMLElement} bubble
 * @param {{unit: string, minSpan: number, durationMs: number, format: (value: number) => string}} options
 */
const createLiveGraph = (bubble, { unit, minSpan, durationMs, format }) => {
  const container = document.createElement("div");
  container.className = "sensor-graph measuring";
  const valueElement = document.createElement("div");
  valueElement.className = "sensor-value";
  valueElement.textContent = `-- ${unit}`;
  const canvas = document.createElement("canvas");
  container.append(valueElement, canvas);
  bubble.querySelector(".spoken").before(container);
  const context = canvas.getContext("2d");

  /** @type {{time: number, value: number}[]} */
  const points = [];
  const startedAt = performance.now();
  let frame;

  const draw = () => {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.clearRect(0, 0, width, height);
    const pad = 6 * dpr;
    // vertical room for the min / max labels, outside the plot
    const padY = 20 * dpr;

    // time axis covers the whole measurement, so the line grows left to right
    const elapsed = performance.now() - startedAt;
    const progress = Math.min(1, elapsed / durationMs);
    context.fillStyle = "rgba(46, 134, 222, 0.08)";
    context.fillRect(0, 0, width * progress, height);

    if (points.length) {
      const values = points.map((point) => point.value);
      let low = Math.min(...values);
      let high = Math.max(...values);
      if (high - low < minSpan) {
        const middle = (high + low) / 2;
        low = middle - minSpan / 2;
        high = middle + minSpan / 2;
      }
      const x = (time) => pad + (time / durationMs) * (width - 2 * pad);
      const y = (value) =>
        height - padY - ((value - low) / (high - low)) * (height - 2 * padY);

      // min / max guides
      context.strokeStyle = "rgba(0, 0, 0, 0.12)";
      context.lineWidth = dpr;
      context.font = `${14 * dpr}px system-ui, sans-serif`;
      context.fillStyle = "rgba(0, 0, 0, 0.45)";
      [high, low].forEach((value) => {
        context.beginPath();
        context.moveTo(pad, y(value));
        context.lineTo(width - pad, y(value));
        context.stroke();
        // max label above its line, min label below
        context.fillText(
          format(value),
          pad + 2 * dpr,
          y(value) + (value === high ? -5 : 15) * dpr,
        );
      });

      context.strokeStyle = "#c0392b";
      context.lineWidth = 3 * dpr;
      context.lineJoin = "round";
      context.beginPath();
      points.forEach(({ time, value }, index) => {
        if (index === 0) context.moveTo(x(time), y(value));
        else context.lineTo(x(time), y(value));
      });
      context.stroke();
      const last = points[points.length - 1];
      context.fillStyle = "#c0392b";
      context.beginPath();
      context.arc(x(last.time), y(last.value), 5 * dpr, 0, 2 * Math.PI);
      context.fill();
    }
    if (progress < 1) frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  return {
    /** @param {number} value */
    add(value) {
      points.push({ time: performance.now() - startedAt, value });
      valueElement.textContent = `${format(value)} ${unit}`;
    },
    get values() {
      return points.map((point) => point.value);
    },
    finish() {
      cancelAnimationFrame(frame);
      draw();
      container.classList.remove("measuring");
    },
  };
};

/**
 * Turns a sensor on (if it was off), waits for a good reading, then puts the
 * sensor back how it was.
 * @param {BW.Device} device
 * @param {BW.SensorType} sensorType
 * @param {object} options
 * @param {AbortSignal} options.signal
 * @param {number} [options.rate] sensor rate to use while reading
 * @param {number} [options.timeoutMs] give up (returning the best so far) after this
 * @param {(message: any) => number} [options.score] higher is better; a reading scoring >= 1 is used straight away
 * @param {(message: any) => void} [options.onMessage] every reading, as it arrives
 * @param {() => boolean} [options.isDone] checked ~10x a second; true ends the reading early
 */
const readSensor = (
  device,
  sensorType,
  { signal, rate = 20, timeoutMs = 3000, score = () => 1, onMessage, isDone },
) => {
  const previousRate = device.sensorConfiguration[sensorType] ?? 0;
  const listening = new AbortController();
  return new Promise((resolve, reject) => {
    let best;
    let bestScore = -Infinity;
    const finish = () => {
      listening.abort();
      clearTimeout(timer);
      clearInterval(doneCheck);
      resolve(best);
    };
    const timer = setTimeout(finish, timeoutMs);
    const doneCheck = isDone
      ? setInterval(() => isDone() && finish(), 100)
      : undefined;
    signal.addEventListener(
      "abort",
      () => {
        listening.abort();
        clearTimeout(timer);
        clearInterval(doneCheck);
        reject(new DOMException("interrupted", "AbortError"));
      },
      { once: true, signal: listening.signal },
    );
    device.addEventListener(
      sensorType,
      (event) => {
        onMessage?.(event.message);
        const messageScore = score(event.message);
        if (messageScore > bestScore) {
          best = event.message;
          bestScore = messageScore;
        }
        if (messageScore >= 1) finish();
      },
      { signal: listening.signal },
    );
    if (!(previousRate > 0)) {
      device.setSensorConfiguration({ [sensorType]: rate });
    }
  }).finally(() => {
    if (!(previousRate > 0) && device.isConnected) {
      device.setSensorConfiguration({ [sensorType]: 0 });
    }
  });
};

/**
 * Live tap counter inside a chat bubble: a big count, and a tick on a
 * timeline for every tap.
 * @param {HTMLElement} bubble
 * @param {number} minWindowMs the timeline starts this wide, and stretches as time goes on
 */
const createTapDisplay = (bubble, minWindowMs) => {
  const container = document.createElement("div");
  container.className = "sensor-graph measuring";
  const valueElement = document.createElement("div");
  valueElement.className = "sensor-value";
  valueElement.textContent = "0 taps";
  const canvas = document.createElement("canvas");
  canvas.className = "taps";
  container.append(valueElement, canvas);
  bubble.querySelector(".spoken").before(container);
  const context = canvas.getContext("2d");
  /** @type {number[]} ms since start */
  const taps = [];
  const startedAt = performance.now();
  let frame;
  let isFinished = false;
  let finishedAt = 0;

  const draw = () => {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.clearRect(0, 0, width, height);
    const elapsed = isFinished ? finishedAt : performance.now() - startedAt;
    const windowMs = Math.max(minWindowMs, elapsed);
    const pad = 12 * dpr;
    const x = (time) => pad + (time / windowMs) * (width - 2 * pad);
    context.fillStyle = "rgba(46, 134, 222, 0.08)";
    context.fillRect(0, 0, x(elapsed), height);
    taps.forEach((time, index) => {
      // newest tap pops a little larger
      const age = elapsed - time;
      const radius = (index === taps.length - 1 && age < 250 ? 10 : 7) * dpr;
      context.fillStyle = "#c0392b";
      context.fillRect(
        x(time) - 1.5 * dpr,
        height * 0.2,
        3 * dpr,
        height * 0.6,
      );
      context.beginPath();
      context.arc(x(time), height / 2, radius, 0, 2 * Math.PI);
      context.fill();
    });
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  return {
    tap() {
      taps.push(performance.now() - startedAt);
      valueElement.textContent = `${taps.length} tap${taps.length === 1 ? "" : "s"}`;
    },
    get taps() {
      return taps;
    },
    finish() {
      cancelAnimationFrame(frame);
      isFinished = true;
      finishedAt = performance.now() - startedAt;
      draw();
      cancelAnimationFrame(frame);
      container.classList.remove("measuring");
    },
  };
};

const MOVEMENT_MEASURE_MS = 4000;
// tap counting: wait this long for a first tap, stop this long after the last
// one, and never go past the maximum
const TAP_FIRST_WAIT_MS = 3000;
const TAP_DONE_AFTER_MS = 2000;
const TAP_MAX_MS = 10000;

/** @param {number[]} values */
const average = (values) =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

// HEART RATE (display modelled on the ring-polished example)

const HEART_RATE_GOOD_QUALITY = 75; // ring-polished shows 75+ as green
const HEART_RATE_GOOD_READINGS = 3; // good readings in a row before answering
const HEART_RATE_TIMEOUT_MS = 30000;
const PPG_WINDOW_MS = 3000; // waveform shown: the last 3 seconds
const PPG_BASELINE_SECONDS = 0.8; // "pulse only": subtract a slow moving average

/**
 * Turns on any of `rates` that are off, runs `run`, then turns them back off.
 * @param {BW.Device} device
 * @param {Partial<Record<BW.SensorType, number>>} rates
 * @param {() => Promise<T>} run
 * @template T
 */
const withSensors = async (device, rates, run) => {
  const enabled = {};
  for (const [type, rate] of Object.entries(rates)) {
    if (!device.hasSensorType(type)) continue;
    if (!(device.sensorConfiguration[type] > 0)) enabled[type] = rate;
  }
  if (Object.keys(enabled).length) device.setSensorConfiguration(enabled);
  try {
    return await run();
  } finally {
    const restore = Object.fromEntries(
      Object.keys(enabled).map((type) => [type, 0]),
    );
    if (Object.keys(restore).length && device.isConnected) {
      device.setSensorConfiguration(restore);
    }
  }
};

const qualityColor = (quality) =>
  quality >= HEART_RATE_GOOD_QUALITY
    ? "#27ae60"
    : quality >= 40
      ? "#e67e22"
      : "#c0392b";

const HEART_SVG = `<svg class="heart" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-10-9.3C.3 8.4 2.2 4.5 6 4.1c2.2-.2 4 1 6 3.2 2-2.2 3.8-3.4 6-3.2 3.8.4 5.7 4.3 4 7.6C19.5 16.4 12 21 12 21z"/></svg>`;

/** colors per photodiode, for each PPG wavelength */
const PPG_CHANNELS = {
  green: { label: "green", colors: ["#27ae60", "#16a085"] },
  red: { label: "red", colors: ["#c0392b", "#e74c3c"] },
  ir: { label: "IR", colors: ["#8e44ad", "#9b59b6"] },
};

/**
 * One waveform row (green, red or IR): the last few seconds of light from
 * each photodiode, with the slow baseline removed and flipped so beats are
 * peaks (as ring-polished's "pulse only" + "invert").
 * @param {HTMLElement} parent
 * @param {{label: string, colors: string[]}} channel
 */
const createPpgLane = (parent, { label, colors }) => {
  const row = document.createElement("div");
  row.className = "ppg-lane";
  row.hidden = true; // until data arrives (not every ring has every color)
  row.innerHTML = `<span class="ppg-label">${label}</span><canvas></canvas>`;
  parent.appendChild(row);
  const canvas = row.querySelector("canvas");
  const context = canvas.getContext("2d");

  /** @type {{time: number, pulses: number[]}[]} one entry per sample, newest last */
  const samples = [];
  /** @type {number[]} slow baseline per photodiode */
  let baselines = [];
  let lastTimestamp;
  let lastTime;

  return {
    /**
     * @param {number[]} values raw light, one per photodiode
     * @param {number} [timestamp] ms; samples in one BLE packet share it
     */
    addSamples(values, timestamp) {
      row.hidden = false;
      // spread samples sharing a timestamp 40ms apart (the sensor's frame time)
      let time;
      if (!Number.isFinite(timestamp)) time = (lastTime ?? 0) + 40;
      else if (timestamp === lastTimestamp) time = lastTime + 40;
      else time = timestamp;
      const gap = lastTime === undefined ? Infinity : (time - lastTime) / 1000;
      if (gap > 1 || gap < -1 || baselines.length !== values.length) {
        baselines = [...values]; // (re)start the baseline after a gap
        samples.length = 0;
      }
      lastTimestamp = timestamp;
      lastTime = time;
      const step = Math.min(
        1,
        (gap > 0 && gap <= 1 ? gap : 0.04) / PPG_BASELINE_SECONDS,
      );
      const pulses = values.map((value, index) => {
        baselines[index] += step * (value - baselines[index]);
        // more blood = less light reflected, so flip it to draw beats as peaks
        return -(value - baselines[index]);
      });
      samples.push({ time, pulses });
      while (samples.length && samples[0].time < time - PPG_WINDOW_MS - 500) {
        samples.shift();
      }
    },
    draw() {
      if (row.hidden) return;
      const dpr = window.devicePixelRatio || 1;
      const width = Math.round(canvas.clientWidth * dpr);
      const height = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      context.clearRect(0, 0, width, height);
      if (samples.length < 2) return;
      const end = samples[samples.length - 1].time;
      const start = end - PPG_WINDOW_MS;
      const visible = samples.filter((sample) => sample.time >= start);
      const pad = 6 * dpr;
      const x = (time) =>
        pad + ((time - start) / PPG_WINDOW_MS) * (width - 2 * pad);
      visible[0].pulses.forEach((_, series) => {
        // each photodiode scaled to its own range
        const values = visible.map((sample) => sample.pulses[series]);
        let low = Math.min(...values);
        let high = Math.max(...values);
        const span = Math.max(high - low, 1e-6);
        low -= span * 0.1;
        high += span * 0.1;
        const y = (value) =>
          height - pad - ((value - low) / (high - low)) * (height - 2 * pad);
        context.strokeStyle = colors[series % colors.length];
        context.lineWidth = 2.5 * dpr;
        context.lineJoin = "round";
        context.beginPath();
        visible.forEach((sample, index) => {
          const px = x(sample.time);
          const py = y(sample.pulses[series]);
          if (index === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        });
        context.stroke();
      });
    },
  };
};

/**
 * Heart rate readout inside a chat bubble: a beating heart and bpm, a signal
 * quality bar, and the last few seconds of the green, red and IR PPG
 * waveforms.
 * @param {HTMLElement} bubble
 */
const createHeartRateDisplay = (bubble) => {
  const container = document.createElement("div");
  container.className = "sensor-graph heart-rate measuring";
  container.innerHTML = `
    <div class="sensor-value">${HEART_SVG} <span class="bpm">--</span> bpm</div>
    <div class="quality">
      <div class="quality-bar"><span></span></div>
      <span class="quality-text">waiting for a pulse…</span>
    </div>
    <div class="ppg-lanes"></div>`;
  bubble.querySelector(".spoken").before(container);
  const heart = container.querySelector(".heart");
  const bpmElement = container.querySelector(".bpm");
  const qualityFill = container.querySelector(".quality-bar span");
  const qualityText = container.querySelector(".quality-text");
  const lanesElement = container.querySelector(".ppg-lanes");
  /** @type {Record<keyof typeof PPG_CHANNELS, ReturnType<typeof createPpgLane>>} */
  const lanes = Object.fromEntries(
    Object.entries(PPG_CHANNELS).map(([key, channel]) => [
      key,
      createPpgLane(lanesElement, channel),
    ]),
  );

  let frame;
  const draw = () => {
    Object.values(lanes).forEach((lane) => lane.draw());
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  return {
    /**
     * @param {keyof typeof PPG_CHANNELS} channel
     * @param {number[]} values raw light, one per photodiode
     * @param {number} [timestamp]
     */
    addSamples(channel, values, timestamp) {
      lanes[channel].addSamples(values, timestamp);
    },
    /** a detected beat */
    beat() {
      heart.classList.remove("beat");
      void heart.offsetWidth; // restart the animation
      heart.classList.add("beat");
    },
    /**
     * @param {number} bpm
     * @param {number} quality 0-100
     * @param {number} goodCount good readings so far
     */
    update(bpm, quality, goodCount) {
      if (quality > 0) bpmElement.textContent = Math.round(bpm);
      qualityFill.style.width = `${Math.max(0, Math.min(100, quality))}%`;
      qualityFill.style.background = qualityColor(quality);
      qualityText.textContent =
        quality <= 0
          ? "no pulse yet - keep still"
          : quality < HEART_RATE_GOOD_QUALITY
            ? `signal ${Math.round(quality)} - keep still`
            : `good signal ${Math.round(quality)} (${goodCount}/${HEART_RATE_GOOD_READINGS})`;
    },
    /** @param {number | undefined} bpm final answer @param {string} note */
    finish(bpm, note) {
      cancelAnimationFrame(frame);
      if (bpm) bpmElement.textContent = Math.round(bpm);
      qualityText.textContent = note;
      container.classList.remove("measuring");
    },
  };
};

/**
 * Streams the green PPG, heart rate and beat-to-beat intervals until there
 * are a few good-quality heart rate readings (or it times out).
 * @param {BW.Device} device
 * @param {AbortSignal} signal
 * @param {HTMLElement} bubble
 */
const measureHeartRate = async (device, signal, bubble) => {
  const display = createHeartRateDisplay(bubble);
  /** @type {number[]} */
  const goodReadings = [];
  /** @type {{bpm: number, quality: number} | undefined} */
  let best;
  try {
    await withSensors(
      device,
      // rates as in ring-polished
      {
        ppgGreen: 40,
        ppgRed: 40,
        ppgIr: 40,
        ppgHeartRate: 20,
        ppgPulseInterval: 20,
      },
      () =>
        new Promise((resolve, reject) => {
          const listening = new AbortController();
          const options = { signal: listening.signal };
          const done = () => {
            listening.abort();
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(done, HEART_RATE_TIMEOUT_MS);
          signal.addEventListener(
            "abort",
            () => {
              listening.abort();
              clearTimeout(timer);
              reject(new DOMException("interrupted", "AbortError"));
            },
            { once: true, signal: listening.signal },
          );
          // waveforms: green, red and IR light
          [
            ["ppgGreen", "green"],
            ["ppgRed", "red"],
            ["ppgIr", "ir"],
          ].forEach(([sensorType, channel]) =>
            device.addEventListener(
              sensorType,
              ({ message }) =>
                display.addSamples(
                  channel,
                  message[sensorType],
                  message.timestamp,
                ),
              options,
            ),
          );
          device.addEventListener(
            "ppgPulseInterval",
            ({ message }) => {
              if (message.ppgPulseInterval.quality > 0) display.beat();
            },
            options,
          );
          device.addEventListener(
            "ppgHeartRate",
            ({ message }) => {
              const { bpm, quality } = message.ppgHeartRate;
              if (quality > 0 && (!best || quality >= best.quality))
                best = { bpm, quality };
              // only consecutive good readings count
              if (quality >= HEART_RATE_GOOD_QUALITY) goodReadings.push(bpm);
              else goodReadings.length = 0;
              display.update(bpm, quality, goodReadings.length);
              if (goodReadings.length >= HEART_RATE_GOOD_READINGS) done();
            },
            options,
          );
        }),
    );
  } catch (error) {
    display.finish(undefined, "stopped");
    throw error;
  }

  if (goodReadings.length >= HEART_RATE_GOOD_READINGS) {
    const sorted = [...goodReadings].sort((a, b) => a - b);
    const bpm = sorted[Math.floor(sorted.length / 2)];
    display.finish(bpm, "good signal ✓");
    return `heart rate: ${Math.round(bpm)} bpm (${goodReadings.length} consecutive readings with good signal quality)`;
  }
  if (best) {
    display.finish(
      best.bpm,
      `best signal was ${Math.round(best.quality)} - may be off`,
    );
    return `heart rate: about ${Math.round(best.bpm)} bpm, but the signal quality was only ${Math.round(best.quality)}/100 after ${HEART_RATE_TIMEOUT_MS / 1000} seconds, so it may be inaccurate (the ring may be loose, or the hand was moving)`;
  }
  display.finish(undefined, "no pulse found");
  return `heart rate: no reading after ${HEART_RATE_TIMEOUT_MS / 1000} seconds (the ring may be loose)`;
};

// DRAWING ON THE TRACKPAD

const DRAW_FIRST_WAIT_MS = 8000; // give up if nothing's drawn by then
const DRAW_DONE_AFTER_MS = 1000; // finger up this long = finished
const DRAW_MAX_MS = 20000;

/**
 * @typedef {{x: number, y: number, t: number}} DrawPoint x/y in mm (y up), t in ms
 * @typedef {DrawPoint[]} Stroke
 */

/** where on the pad a point is, in words */
const describePlace = ({ x, y }, size) => {
  const column =
    x < size.width / 3 ? "left" : x > (size.width * 2) / 3 ? "right" : "center";
  const row =
    y < size.height / 3
      ? "bottom"
      : y > (size.height * 2) / 3
        ? "top"
        : "middle";
  return row === "middle" && column === "center"
    ? "center"
    : `${row}-${column}`.replace("middle-", "");
};

/** compass-ish direction of a vector (y up) */
const describeDirection = (dx, dy) => {
  const names = [
    "right",
    "up-right",
    "up",
    "up-left",
    "left",
    "down-left",
    "down",
    "down-right",
  ];
  const angle = Math.atan2(dy, dx);
  return names[(Math.round(angle / (Math.PI / 4)) + 8) % 8];
};

/**
 * Turns strokes into a description the language model can reason about.
 * @param {Stroke[]} strokes
 * @param {{width: number, height: number}} size trackpad size in mm
 */
const describeDrawing = (strokes, size) => {
  const all = strokes.flat();
  const duration = (all[all.length - 1].t - all[0].t) / 1000;
  const lines = [
    `drawing on the ring's trackpad (${size.width.toFixed(0)} x ${size.height.toFixed(0)} mm, y is up): ` +
      `${strokes.length} stroke${strokes.length === 1 ? "" : "s"} over ${duration.toFixed(1)} s`,
  ];

  strokes.forEach((stroke, index) => {
    const first = stroke[0];
    const last = stroke[stroke.length - 1];
    let length = 0;
    let signedArea = 0;
    for (let i = 1; i < stroke.length; i++) {
      length += Math.hypot(
        stroke[i].x - stroke[i - 1].x,
        stroke[i].y - stroke[i - 1].y,
      );
      signedArea +=
        stroke[i - 1].x * stroke[i].y - stroke[i].x * stroke[i - 1].y;
    }
    const xs = stroke.map((point) => point.x);
    const ys = stroke.map((point) => point.y);
    const boxWidth = Math.max(...xs) - Math.min(...xs);
    const boxHeight = Math.max(...ys) - Math.min(...ys);
    const extent = Math.max(boxWidth, boxHeight, 0.5);
    const chord = Math.hypot(last.x - first.x, last.y - first.y);
    const seconds = Math.max(0.05, (last.t - first.t) / 1000);

    // corners: resample evenly along the path, then count sharp turns
    const spacing = extent / 12;
    const resampled = [first];
    let carried = 0;
    for (let i = 1; i < stroke.length; i++) {
      carried += Math.hypot(
        stroke[i].x - stroke[i - 1].x,
        stroke[i].y - stroke[i - 1].y,
      );
      if (carried >= spacing) {
        resampled.push(stroke[i]);
        carried = 0;
      }
    }
    // compare the direction coming in (over 2 samples) with the one going
    // out; a run of sharp turns next to each other is one corner
    let corners = 0;
    let inCorner = false;
    for (let i = 2; i < resampled.length - 2; i++) {
      const [a, b, c] = [resampled[i - 2], resampled[i], resampled[i + 2]];
      const turn = Math.abs(
        Math.atan2(
          (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x),
          (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y),
        ),
      );
      const isSharp = turn > (60 * Math.PI) / 180;
      if (isSharp && !inCorner) corners++;
      inCorner = isSharp;
    }

    // speed over ~100ms windows
    let peakSpeed = 0;
    for (let i = 1, j = 0; i < stroke.length; i++) {
      while (stroke[i].t - stroke[j].t > 100) j++;
      if (i > j && stroke[i].t > stroke[j].t) {
        let windowLength = 0;
        for (let k = j + 1; k <= i; k++) {
          windowLength += Math.hypot(
            stroke[k].x - stroke[k - 1].x,
            stroke[k].y - stroke[k - 1].y,
          );
        }
        peakSpeed = Math.max(
          peakSpeed,
          windowLength / ((stroke[i].t - stroke[j].t) / 1000),
        );
      }
    }

    const isTap = length < 1.5;
    const isClosed = !isTap && chord < extent * 0.25 && length > extent * 2;
    const straightness = length > 0 ? chord / length : 0;
    let shape;
    if (isTap) shape = `a tap/dot at the ${describePlace(first, size)}`;
    else if (straightness > 0.9)
      shape = `a nearly straight line going ${describeDirection(last.x - first.x, last.y - first.y)}`;
    else if (isClosed)
      shape = `a closed loop drawn ${signedArea > 0 ? "counterclockwise" : "clockwise"}`;
    else
      shape = `an open curve, overall heading ${describeDirection(last.x - first.x, last.y - first.y)}, curving ${signedArea > 0 ? "counterclockwise" : "clockwise"}`;

    if (isTap) {
      lines.push(`stroke ${index + 1}: ${shape}`);
      return;
    }
    lines.push(
      `stroke ${index + 1}: ${shape}; from ${describePlace(first, size)} to ${describePlace(last, size)}; ` +
        `${corners} sharp corner${corners === 1 ? "" : "s"}; ` +
        `${length.toFixed(0)} mm long, spanning ${boxWidth.toFixed(0)} x ${boxHeight.toFixed(0)} mm; ` +
        `${seconds.toFixed(1)} s, average ${(length / seconds).toFixed(0)} mm/s, peak ${peakSpeed.toFixed(0)} mm/s`,
    );
  });

  // rough sketch: stroke numbers on a character grid, top row first
  const columns = 24;
  const rows = Math.max(
    6,
    Math.round((columns * size.height) / size.width / 2),
  ); // characters are ~2x tall
  const grid = Array.from({ length: rows }, () => Array(columns).fill("."));
  strokes.forEach((stroke, index) => {
    for (let i = 0; i < stroke.length; i++) {
      const from = stroke[Math.max(0, i - 1)];
      const to = stroke[i];
      for (let step = 0; step <= 4; step++) {
        const x = from.x + ((to.x - from.x) * step) / 4;
        const y = from.y + ((to.y - from.y) * step) / 4;
        const column = Math.min(
          columns - 1,
          Math.max(0, Math.floor((x / size.width) * columns)),
        );
        const row = Math.min(
          rows - 1,
          Math.max(0, Math.floor((1 - y / size.height) * rows)),
        );
        grid[row][column] = String((index + 1) % 10);
      }
    }
  });
  lines.push(
    `sketch (digits = stroke number):\n${grid.map((row) => row.join("")).join("\n")}`,
  );
  return (
    lines.join("\n") +
    "\n(Say what the drawing most likely is, and comment on how it was drawn: its path, direction and speed.)"
  );
};

/**
 * Live view of what's being drawn on the trackpad, inside a chat bubble.
 * Colour runs from teal (start) to purple (end) so the order shows.
 * @param {HTMLElement} bubble
 * @param {{width: number, height: number}} size trackpad size in mm
 */
const createDrawingDisplay = (bubble, size) => {
  const container = document.createElement("div");
  container.className = "sensor-graph drawing measuring";
  container.innerHTML = `
    <div class="sensor-value">draw on the trackpad</div>
    <canvas></canvas>`;
  bubble.querySelector(".spoken").before(container);
  const valueElement = container.querySelector(".sensor-value");
  const canvas = container.querySelector("canvas");
  canvas.style.aspectRatio = `${size.width} / ${size.height}`;
  const context = canvas.getContext("2d");
  /** @type {Stroke[]} */
  const strokes = [];
  let isDown = false;
  let frame;

  /**
   * @param {CanvasRenderingContext2D} target
   * @param {number} width
   * @param {number} height
   * @param {boolean} plain black on white, for the model
   */
  const render = (target, width, height, plain) => {
    const all = strokes.flat();
    const scale = Math.min(width / size.width, height / size.height);
    const x = (point) => point.x * scale + (width - size.width * scale) / 2;
    const y = (point) =>
      height - (point.y * scale + (height - size.height * scale) / 2);
    target.lineCap = "round";
    target.lineJoin = "round";
    const lineWidth = Math.max(2, width / 70);
    const startTime = all[0]?.t ?? 0;
    const span = Math.max(1, (all[all.length - 1]?.t ?? 0) - startTime);
    strokes.forEach((stroke) => {
      for (let i = 1; i < stroke.length; i++) {
        const progress = (stroke[i].t - startTime) / span;
        target.strokeStyle = plain
          ? "black"
          : `hsl(${170 + progress * 110}, 70%, 42%)`;
        target.lineWidth = lineWidth;
        target.beginPath();
        target.moveTo(x(stroke[i - 1]), y(stroke[i - 1]));
        target.lineTo(x(stroke[i]), y(stroke[i]));
        target.stroke();
      }
      if (!plain && stroke.length) {
        // open circle where the stroke started
        target.strokeStyle = "hsl(170, 70%, 42%)";
        target.lineWidth = lineWidth / 2;
        target.beginPath();
        target.arc(x(stroke[0]), y(stroke[0]), lineWidth * 1.2, 0, 2 * Math.PI);
        target.stroke();
      }
    });
    // the finger, while it's down
    const lastStroke = strokes[strokes.length - 1];
    if (!plain && isDown && lastStroke?.length) {
      const tip = lastStroke[lastStroke.length - 1];
      target.fillStyle = "rgba(192, 57, 43, 0.85)";
      target.beginPath();
      target.arc(x(tip), y(tip), lineWidth * 1.6, 0, 2 * Math.PI);
      target.fill();
    }
  };

  const draw = () => {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.clearRect(0, 0, width, height);
    render(context, width, height, false);
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  const updateLabel = () => {
    const all = strokes.flat();
    if (!all.length) return;
    const seconds = (all[all.length - 1].t - all[0].t) / 1000;
    valueElement.textContent = `${strokes.length} stroke${strokes.length === 1 ? "" : "s"} · ${seconds.toFixed(1)} s`;
  };

  return {
    strokes,
    get isDown() {
      return isDown;
    },
    down() {
      isDown = true;
      strokes.push([]);
    },
    up() {
      isDown = false;
      if (strokes.length && !strokes[strokes.length - 1].length) strokes.pop();
    },
    /** @param {DrawPoint} point */
    add(point) {
      if (!isDown || !strokes.length) this.down(); // a position before the touch event
      strokes[strokes.length - 1].push(point);
      updateLabel();
    },
    /** a clean black-on-white copy for the model to look at */
    toImage() {
      const image = document.createElement("canvas");
      image.width = 384;
      image.height = Math.round((384 * size.height) / size.width);
      const imageContext = image.getContext("2d");
      imageContext.fillStyle = "white";
      imageContext.fillRect(0, 0, image.width, image.height);
      render(imageContext, image.width, image.height, true);
      return image;
    },
    finish() {
      cancelAnimationFrame(frame);
      isDown = false;
      draw();
      cancelAnimationFrame(frame);
      container.classList.remove("measuring");
      if (!strokes.length) valueElement.textContent = "nothing drawn";
    },
  };
};

/**
 * Watches the trackpad until the user stops drawing.
 * @param {BW.Device} device
 * @param {AbortSignal} signal
 * @param {HTMLElement} bubble
 */
const watchDrawing = async (device, signal, bubble) => {
  const size = device.sensorSizes.get("trackpadTouches")?.[0] ?? {
    width: 20,
    height: 12,
  };
  const display = createDrawingDisplay(bubble, size);
  const startedAt = performance.now();
  let lastUpAt;
  isWatchingDrawing = true;
  try {
    await withSensors(
      device,
      { trackpadTouchPositions: 20 },
      () =>
        new Promise((resolve, reject) => {
          const listening = new AbortController();
          const options = { signal: listening.signal };
          const done = () => {
            listening.abort();
            clearInterval(check);
            resolve();
          };
          const check = setInterval(() => {
            const now = performance.now();
            if (now - startedAt > DRAW_MAX_MS) done();
            else if (
              !display.strokes.length &&
              now - startedAt > DRAW_FIRST_WAIT_MS
            )
              done();
            else if (
              display.strokes.length &&
              !display.isDown &&
              lastUpAt &&
              now - lastUpAt > DRAW_DONE_AFTER_MS
            )
              done();
          }, 100);
          signal.addEventListener(
            "abort",
            () => {
              listening.abort();
              clearInterval(check);
              reject(new DOMException("interrupted", "AbortError"));
            },
            { once: true, signal: listening.signal },
          );
          device.addEventListener(
            "trackpadTouch",
            ({ message }) => {
              if ((message.touchIndex ?? 0) !== 0) return; // first finger only
              if (message.isDown && !display.isDown) display.down();
              else if (!message.isDown && display.isDown) {
                display.up();
                lastUpAt = performance.now();
              }
            },
            options,
          );
          device.addEventListener(
            "trackpadTouchPosition",
            ({ message }) => {
              if ((message.touchIndex ?? 0) !== 0) return;
              // (in mm: the device's, or the fallback size's if the device doesn't send its pad's size)
              const { x, y } = message.position ?? {
                x: message.normalizedPosition.x * size.width,
                y: message.normalizedPosition.y * size.height,
              };
              display.add({ x, y, t: performance.now() - startedAt });
            },
            options,
          );
        }),
    );
  } finally {
    isWatchingDrawing = false;
    touchesDown.clear();
    display.finish();
  }
  const strokes = display.strokes.filter((stroke) => stroke.length);
  if (!strokes.length) {
    return `drawing: nothing was drawn on the trackpad in ${DRAW_FIRST_WAIT_MS / 1000} seconds`;
  }
  return { text: describeDrawing(strokes, size), image: display.toImage() };
};

// TRACKPAD GESTURES (taps and swipes on the trackpad)

const GESTURE_FIRST_WAIT_MS = 6000; // give up if there's no gesture by then
const GESTURE_DONE_AFTER_MS = 2000; // this long after the last gesture = finished
const GESTURE_MAX_MS = 20000;

const GESTURE_SYMBOLS = {
  tap: "●",
  swipeLeft: "←",
  swipeRight: "→",
  swipeUp: "↑",
  swipeDown: "↓",
};

/**
 * @typedef {{gesture: string, t: number, x?: number, y?: number}} GestureEvent
 * x/y in mm (y up) for taps, t in ms since watching started
 */

/**
 * Live view of trackpad gestures in a chat bubble: numbered dots where you
 * tapped (newest ripples), arrows for swipes, and the sequence underneath.
 * @param {HTMLElement} bubble
 * @param {{width: number, height: number}} size trackpad size in mm
 */
const createGestureDisplay = (bubble, size) => {
  const container = document.createElement("div");
  container.className = "sensor-graph drawing gestures measuring";
  container.innerHTML = `
    <div class="sensor-value">tap or swipe the trackpad</div>
    <canvas></canvas>
    <div class="gesture-sequence"></div>`;
  bubble.querySelector(".spoken").before(container);
  const valueElement = container.querySelector(".sensor-value");
  const sequenceElement = container.querySelector(".gesture-sequence");
  const canvas = container.querySelector("canvas");
  canvas.style.aspectRatio = `${size.width} / ${size.height}`;
  const context = canvas.getContext("2d");
  /** @type {GestureEvent[]} */
  const events = [];
  const startedAt = performance.now();
  let frame;

  const draw = () => {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.clearRect(0, 0, width, height);
    const scale = Math.min(width / size.width, height / size.height);
    const x = (mm) => mm * scale + (width - size.width * scale) / 2;
    const y = (mm) =>
      height - (mm * scale + (height - size.height * scale) / 2);
    const now = performance.now() - startedAt;
    const radius = Math.max(7, width / 20);

    // swipes: arrows through the middle, older ones fainter
    const swipes = events.filter((event) => event.gesture !== "tap");
    swipes.forEach((event, index) => {
      const direction = {
        swipeLeft: [-1, 0],
        swipeRight: [1, 0],
        swipeUp: [0, 1],
        swipeDown: [0, -1],
      }[event.gesture];
      if (!direction) return;
      const age = swipes.length - 1 - index;
      context.globalAlpha = Math.max(0.12, 1 - age * 0.3);
      const length = Math.min(width, height) * 0.32;
      const [cx, cy] = [width / 2, height / 2];
      const [ex, ey] = [cx + direction[0] * length, cy - direction[1] * length];
      const [sx, sy] = [cx - direction[0] * length, cy + direction[1] * length];
      context.strokeStyle = context.fillStyle = "#8e44ad";
      context.lineWidth = radius * 0.5;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(sx, sy);
      context.lineTo(ex, ey);
      context.stroke();
      const head = radius * 1.4;
      const angle = Math.atan2(ey - sy, ex - sx);
      context.beginPath();
      context.moveTo(
        ex + Math.cos(angle) * head * 0.5,
        ey + Math.sin(angle) * head * 0.5,
      );
      context.lineTo(
        ex + Math.cos(angle + 2.5) * head,
        ey + Math.sin(angle + 2.5) * head,
      );
      context.lineTo(
        ex + Math.cos(angle - 2.5) * head,
        ey + Math.sin(angle - 2.5) * head,
      );
      context.fill();
    });
    context.globalAlpha = 1;

    // taps: numbered dots, the newest with a ripple
    const taps = events.filter(
      (event) => event.gesture === "tap" && event.x !== undefined,
    );
    taps.forEach((event, index) => {
      const isNewest = index === taps.length - 1;
      const age = now - event.t;
      if (isNewest && age < 500) {
        context.strokeStyle = `rgba(192, 57, 43, ${1 - age / 500})`;
        context.lineWidth = 2 * dpr;
        context.beginPath();
        context.arc(
          x(event.x),
          y(event.y),
          radius * (1 + (age / 500) * 1.5),
          0,
          2 * Math.PI,
        );
        context.stroke();
      }
      context.fillStyle = isNewest ? "#c0392b" : "rgba(192, 57, 43, 0.55)";
      context.beginPath();
      context.arc(x(event.x), y(event.y), radius, 0, 2 * Math.PI);
      context.fill();
      context.fillStyle = "white";
      context.font = `bold ${radius * 1.1}px system-ui, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(
        String(index + 1),
        x(event.x),
        y(event.y) + radius * 0.05,
      );
    });
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  const updateLabels = () => {
    const tapCount = events.filter((event) => event.gesture === "tap").length;
    const swipeCount = events.length - tapCount;
    valueElement.textContent = [
      tapCount && `${tapCount} tap${tapCount === 1 ? "" : "s"}`,
      swipeCount && `${swipeCount} swipe${swipeCount === 1 ? "" : "s"}`,
    ]
      .filter(Boolean)
      .join(" · ");
    sequenceElement.textContent = events
      .map((event) => GESTURE_SYMBOLS[event.gesture] ?? "?")
      .join(" ");
  };

  return {
    events,
    /** @param {Omit<GestureEvent, "t">} event */
    add(event) {
      events.push({ ...event, t: performance.now() - startedAt });
      updateLabels();
    },
    finish() {
      cancelAnimationFrame(frame);
      draw();
      cancelAnimationFrame(frame);
      container.classList.remove("measuring");
      if (!events.length) valueElement.textContent = "no gestures";
    },
  };
};

/**
 * Turns the gestures into something the language model can talk about.
 * @param {GestureEvent[]} events
 * @param {{width: number, height: number}} size
 */
const describeGestures = (events, size) => {
  const taps = events.filter((event) => event.gesture === "tap");
  const swipes = events.filter((event) => event.gesture !== "tap");
  const seconds = (events[events.length - 1].t - events[0].t) / 1000;
  const lines = [
    `trackpad gestures: ${taps.length} tap${taps.length === 1 ? "" : "s"} and ` +
      `${swipes.length} swipe${swipes.length === 1 ? "" : "s"} over ${seconds.toFixed(1)} s`,
    `sequence: ${events
      .map((event) => event.gesture)
      .slice(0, 40)
      .join(", ")}${events.length > 40 ? ", …" : ""}`,
  ];
  if (taps.length >= 2) {
    const intervals = taps.slice(1).map((tap, index) => tap.t - taps[index].t);
    const meanInterval = average(intervals);
    const spread = Math.sqrt(
      average(intervals.map((interval) => (interval - meanInterval) ** 2)),
    );
    const tapSeconds = (taps[taps.length - 1].t - taps[0].t) / 1000;
    lines.push(
      `tapping speed: ${((taps.length - 1) / Math.max(0.05, tapSeconds)).toFixed(1)} taps per second, ` +
        `about ${Math.round(meanInterval)} ms apart, rhythm ${spread / meanInterval < 0.2 ? "even" : spread / meanInterval < 0.4 ? "fairly even" : "uneven"}`,
    );
  }
  const placed = taps.filter((tap) => tap.x !== undefined);
  if (placed.length) {
    const places = {};
    placed.forEach((tap) => {
      const place = describePlace(tap, size);
      places[place] = (places[place] ?? 0) + 1;
    });
    const centerX = average(placed.map((tap) => tap.x));
    const centerY = average(placed.map((tap) => tap.y));
    const scatter = Math.sqrt(
      average(
        placed.map((tap) => (tap.x - centerX) ** 2 + (tap.y - centerY) ** 2),
      ),
    );
    lines.push(
      `where the taps landed on the ${size.width.toFixed(0)} x ${size.height.toFixed(0)} mm trackpad: ` +
        Object.entries(places)
          .sort((a, b) => b[1] - a[1])
          .map(([place, count]) => `${count} ${place}`)
          .join(", ") +
        `; scattered about ${scatter.toFixed(1)} mm around their average spot`,
    );
  }
  if (swipes.length) {
    const directions = {};
    swipes.forEach((swipe) => {
      const name = swipe.gesture.replace("swipe", "").toLowerCase();
      directions[name] = (directions[name] ?? 0) + 1;
    });
    lines.push(
      `swipes: ${Object.entries(directions)
        .map(([direction, count]) => `${count} ${direction}`)
        .join(", ")}`,
    );
  }
  return lines.join("; ");
};

/**
 * Watches trackpad taps and swipes until they stop.
 * @param {BW.Device} device
 * @param {AbortSignal} signal
 * @param {HTMLElement} bubble
 */
const watchGestures = async (device, signal, bubble) => {
  const size = device.sensorSizes.get("trackpadTouches")?.[0] ?? {
    width: 20,
    height: 12,
  };
  const display = createGestureDisplay(bubble, size);
  const startedAt = performance.now();
  let lastGestureAt;
  isWatchingGestures = true;
  try {
    await withSensors(
      device,
      { trackpadGestures: 5 },
      () =>
        new Promise((resolve, reject) => {
          const listening = new AbortController();
          const done = () => {
            listening.abort();
            clearInterval(check);
            resolve();
          };
          const check = setInterval(() => {
            const now = performance.now();
            if (now - startedAt > GESTURE_MAX_MS) done();
            else if (
              lastGestureAt === undefined &&
              now - startedAt > GESTURE_FIRST_WAIT_MS
            )
              done();
            else if (
              lastGestureAt !== undefined &&
              now - lastGestureAt > GESTURE_DONE_AFTER_MS
            )
              done();
          }, 100);
          signal.addEventListener(
            "abort",
            () => {
              listening.abort();
              clearInterval(check);
              reject(new DOMException("interrupted", "AbortError"));
            },
            { once: true, signal: listening.signal },
          );
          device.addEventListener(
            "trackpadGesture",
            ({ message }) => {
              lastGestureAt = performance.now();
              display.add({
                gesture: message.gesture,
                // (a tap's position in mm: the device's, or the fallback size's)
                ...(message.normalizedPosition &&
                  (message.position ?? {
                    x: message.normalizedPosition.x * size.width,
                    y: message.normalizedPosition.y * size.height,
                  })),
              });
            },
            { signal: listening.signal },
          );
        }),
    );
  } finally {
    isWatchingGestures = false;
    touchesDown.clear();
    display.finish();
  }
  if (!display.events.length) {
    return `trackpad gestures: none in ${GESTURE_FIRST_WAIT_MS / 1000} seconds`;
  }
  return describeGestures(display.events, size);
};

// WEARING THE RING

/**
 * A badge in the chat bubble: checking → on your finger / not on your finger.
 * @param {HTMLElement} bubble
 */
const createWearingDisplay = (bubble) => {
  const container = document.createElement("div");
  container.className = "sensor-graph wearing measuring";
  container.innerHTML = `
    <span class="wearing-ring" aria-hidden="true"></span>
    <span class="sensor-value">checking…</span>`;
  bubble.querySelector(".spoken").before(container);
  const valueElement = container.querySelector(".sensor-value");
  return {
    /** @param {boolean | undefined} isWearing @param {string} label */
    finish(isWearing, label) {
      container.classList.remove("measuring");
      container.dataset.wearing =
        isWearing === undefined ? "unknown" : String(isWearing);
      valueElement.textContent = label;
    },
  };
};

const WEAR_LISTEN_MS = 2000;

/**
 * Whether the ring is on a finger, from the ring's optical wear detection
 * (ppgIsWearing) alone.
 *
 * The green PPG runs alongside it so the optical sensor is actually shining
 * light, and since its first report after switching on can be a stale "no",
 * a "yes" is believed straight away but a "no" only if it's still "no" after
 * a few seconds.
 * @param {BW.Device} device
 * @param {AbortSignal} signal
 * @param {HTMLElement} bubble
 */
const checkWearing = async (device, signal, bubble) => {
  const display = createWearingDisplay(bubble);
  try {
    /** @type {boolean[]} every wear report, in order */
    const wearReports = [];
    await withSensors(device, { ppgGreen: 40 }, () =>
      readSensor(device, "ppgIsWearing", {
        signal,
        rate: 100,
        timeoutMs: WEAR_LISTEN_MS,
        onMessage: ({ ppgIsWearing }) =>
          wearReports.push(Boolean(ppgIsWearing)),
        score: ({ ppgIsWearing }) => (ppgIsWearing ? 1 : 0), // "yes" ends it early
      }),
    );
    console.log("wear check", { wearReports });

    if (wearReports.includes(true)) {
      display.finish(true, "on your finger");
      return "ring worn: yes (the ring's optical wear detection)";
    }
    if (wearReports.length) {
      display.finish(false, "not on your finger");
      return "ring worn: no (the ring's optical wear detection)";
    }
    display.finish(undefined, "couldn't tell");
    return `ring worn: unknown (no reading from the ring's wear detection in ${WEAR_LISTEN_MS / 1000} seconds)`;
  } catch (error) {
    display.finish(undefined, "stopped");
    throw error;
  }
};

// BATTERY

const BATTERY_LIVE_MS = 2 * 60 * 1000; // keep the bubble's battery live this long
const BATTERY_FILL_MS = 900; // fill-up animation

/** @param {number} level 0-100 */
const batteryColor = (level) =>
  level <= 20 ? "#c0392b" : level <= 50 ? "#e67e22" : "#27ae60";

/**
 * A big battery in a chat bubble that fills up to the ring's level, with a
 * bolt while charging, and stays live for a couple of minutes.
 * @param {HTMLElement} bubble
 * @param {BW.Device} device
 */
const createBatteryDisplay = (bubble, device) => {
  const container = document.createElement("div");
  container.className = "sensor-graph battery";
  container.innerHTML = `
    <div class="battery-body">
      <div class="battery-fill"></div>
      <svg class="battery-bolt" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>
    </div>
    <div class="battery-cap"></div>
    <div class="battery-text">
      <span class="sensor-value"><span class="battery-level">0</span>%</span>
      <span class="battery-state"></span>
    </div>`;
  bubble.querySelector(".spoken").before(container);
  const fill = container.querySelector(".battery-fill");
  const levelElement = container.querySelector(".battery-level");
  const stateElement = container.querySelector(".battery-state");

  let shown = 0;
  let animation;
  /** count up / down to the level while the fill slides */
  const showLevel = (level) => {
    cancelAnimationFrame(animation);
    const from = shown;
    const startedAt = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - startedAt) / BATTERY_FILL_MS);
      const eased = 1 - (1 - t) ** 3;
      shown = from + (level - from) * eased;
      levelElement.textContent = Math.round(shown);
      fill.style.width = `${shown}%`;
      fill.style.background = batteryColor(shown);
      if (t < 1) animation = requestAnimationFrame(step);
    };
    animation = requestAnimationFrame(step);
  };
  const showCharging = () => {
    container.classList.toggle("charging", Boolean(device.isCharging));
    const level = device.batteryLevel ?? 0;
    stateElement.textContent = device.isCharging
      ? level >= 100
        ? "charged"
        : "charging"
      : level <= 20
        ? "low"
        : "";
  };

  showLevel(device.batteryLevel ?? 0);
  showCharging();

  // stay live for a while (plugging it in shows up straight away)
  const live = new AbortController();
  setTimeout(() => live.abort(), BATTERY_LIVE_MS);
  device.addEventListener("notConnected", () => live.abort(), {
    signal: live.signal,
  });
  device.addEventListener(
    "batteryLevel",
    () => {
      showLevel(device.batteryLevel ?? 0);
      showCharging();
    },
    { signal: live.signal },
  );
  device.addEventListener("isCharging", showCharging, { signal: live.signal });
};

/** PPG readings come with a 0-100 quality; wait for a decent one */
const ppgScore =
  (key, goodQuality = 60) =>
  (message) =>
    (message[key]?.quality ?? 0) / goodQuality;

/** @type {SensorTool[]} */
const SENSOR_TOOLS = [
  {
    name: "temperature",
    description:
      "the user's skin temperature, measured by the ring (for questions about temperature, feeling hot or cold, fever)",
    keywords: /\b(temp|temperature|hot|cold|warm|chilly|fever|feverish)\b/i,
    checking: "measuring your temperature…",
    announce: "One sec, checking your temperature.",
    isAvailable: (device) => device.hasSensorType("temperature"),
    read: async (device, signal, bubble) => {
      // measure for a few seconds, graphing every reading as it comes in
      const graph = createLiveGraph(bubble, {
        unit: "°C",
        minSpan: 0.5,
        durationMs: TEMPERATURE_MEASURE_MS,
        format: (value) => value.toFixed(1),
      });
      try {
        await readSensor(device, "temperature", {
          signal,
          timeoutMs: TEMPERATURE_MEASURE_MS,
          score: () => 0, // keep going until the time is up
          onMessage: ({ temperature }) => graph.add(temperature),
        });
      } finally {
        graph.finish();
      }
      const values = graph.values;
      if (!values.length) return "skin temperature: no reading";
      // the last second or so settles best (the sensor warms to the skin)
      const recent = values.slice(-Math.max(1, Math.ceil(values.length / 5)));
      const celsius =
        recent.reduce((sum, value) => sum + value, 0) / recent.length;
      const change = values[values.length - 1] - values[0];
      return (
        `skin temperature: ${celsius.toFixed(1)} °C (${((celsius * 9) / 5 + 32).toFixed(1)} °F), ` +
        `${change > 0.2 ? "rising" : change < -0.2 ? "falling" : "steady"} over ${TEMPERATURE_MEASURE_MS / 1000} seconds - ` +
        "skin temperature runs a few degrees below core body temperature"
      );
    },
  },
  {
    name: "heartRate",
    description: "the user's current heart rate / pulse in beats per minute",
    keywords: /\b(heart|pulse|bpm|heartbeat|heart rate)\b/i,
    checking: "measuring your heart rate…",
    announce: "Okay, measuring your heart rate. Keep your hand still.",
    isAvailable: (device) => device.hasSensorType("ppgHeartRate"),
    read: (device, signal, bubble) => measureHeartRate(device, signal, bubble),
  },

  {
    name: "bloodOxygen",
    description: "the user's blood oxygen saturation (SpO2) percentage",
    keywords: /\b(oxygen|spo2|sp ?o2|o2|saturation|breathing)\b/i,
    checking: "measuring your blood oxygen…",
    announce: "One sec, measuring your blood oxygen.",
    isAvailable: (device) => device.hasSensorType("ppgSpo2"),
    read: async (device, signal) => {
      const message = await readSensor(device, "ppgSpo2", {
        signal,
        timeoutMs: 20000,
        score: ppgScore("ppgSpo2"),
      });
      const reading = message?.ppgSpo2;
      if (!reading?.spo2)
        return "blood oxygen: no reading (the ring may be loose)";
      return `blood oxygen (SpO2): ${Math.round(reading.spo2)}% (signal quality ${Math.round(reading.quality)}/100)`;
    },
  },
  {
    name: "steps",
    description: "how many steps the ring's step counter has counted",
    keywords: /\b(steps?|walked|walking|pedometer)\b/i,
    checking: "checking your steps…",
    isAvailable: (device) => device.hasSensorType("stepCounter"),
    read: async (device, signal) => {
      const message = await readSensor(device, "stepCounter", { signal });
      return message
        ? `step counter: ${message.stepCounter} steps`
        : "step counter: no reading";
    },
  },
  {
    name: "activity",
    description:
      "what the user is physically doing right now (still, walking, running, cycling, in a vehicle)",
    keywords:
      /\b(doing|moving|activity|running|walking|still|sitting|driving|cycling|biking)\b/i,
    checking: "checking what you're doing…",
    isAvailable: (device) => device.hasSensorType("activity"),
    read: async (device, signal) => {
      const message = await readSensor(device, "activity", { signal });
      const active = Object.entries(message?.activity ?? {})
        .filter(([, isActive]) => isActive)
        .map(([name]) => name);
      return `activity: ${active.join(", ") || "unknown"}`;
    },
  },
  {
    name: "movement",
    description:
      "measures the user's hand movement over the next few seconds: how still or steady it is, how shaky, or how fast it moves",
    keywords:
      /\b(still|stillness|steady|steadiness|shaky|shake|shaking|tremor|jitter|move|moving|movement|motion|speed|speedy|fast|faster|quick|quickly)\b/i,
    checking: "measuring your movement…",
    announce: "Okay, measuring your movement for a few seconds.",
    isAvailable: (device) => device.hasSensorType("linearAcceleration"),
    read: async (device, signal, bubble) => {
      // live graph of how hard the hand is accelerating (gravity removed)
      const graph = createLiveGraph(bubble, {
        unit: "m/s²",
        minSpan: 0.3,
        durationMs: MOVEMENT_MEASURE_MS,
        format: (value) => value.toFixed(2),
      });
      try {
        await readSensor(device, "linearAcceleration", {
          signal,
          timeoutMs: MOVEMENT_MEASURE_MS,
          score: () => 0,
          onMessage: ({ linearAcceleration: { x, y, z } }) =>
            graph.add(Math.hypot(x, y, z)),
        });
      } finally {
        graph.finish();
      }
      const values = graph.values;
      if (!values.length) return "movement: no reading";
      const rms = Math.sqrt(average(values.map((value) => value * value)));
      const peak = Math.max(...values);
      // 100 = perfectly still; a calm resting hand is usually 80+
      const stillness = Math.round(100 * Math.exp(-rms / 0.25));
      const label =
        rms < 0.08
          ? "very still"
          : rms < 0.25
            ? "fairly still, slight movement"
            : rms < 1.5
              ? "moving"
              : rms < 5
                ? "moving quickly"
                : "moving very fast";
      return (
        `hand movement over ${MOVEMENT_MEASURE_MS / 1000} seconds (acceleration with gravity removed): ` +
        `${label}; stillness score ${stillness}/100; average ${rms.toFixed(2)} m/s², peak ${peak.toFixed(2)} m/s²`
      );
    },
  },
  {
    name: "taps",
    description:
      "counts taps on the ring's body (anywhere on the ring, felt by its motion sensor) over the next few seconds, and how fast and evenly they tap - not taps on the trackpad",
    keywords: /\b(tap|taps|tapping|tapped|knock|knocks|knocking|count)\b/i,
    checking: "counting your taps…",
    announce: "Go ahead, tap the ring.",
    isAvailable: (device) => device.hasSensorType("tapDetector"),
    read: async (device, signal, bubble) => {
      const display = createTapDisplay(bubble, TAP_FIRST_WAIT_MS);
      const startedAt = performance.now();
      /** @type {number[]} device timestamps (ms) when available, for accurate spacing */
      const tapTimes = [];
      let lastTapAt;
      isCountingTaps = true;
      try {
        await readSensor(device, "tapDetector", {
          signal,
          rate: 5,
          timeoutMs: TAP_MAX_MS,
          score: () => 0,
          onMessage: (message) => {
            lastTapAt = performance.now();
            tapTimes.push(
              typeof message.timestamp === "number"
                ? message.timestamp
                : lastTapAt,
            );
            display.tap();
          },
          isDone: () => {
            const now = performance.now();
            return lastTapAt === undefined
              ? now - startedAt > TAP_FIRST_WAIT_MS
              : now - lastTapAt > TAP_DONE_AFTER_MS;
          },
        });
      } finally {
        isCountingTaps = false;
        touchesDown.clear();
        display.finish();
      }
      if (!tapTimes.length) {
        return `taps: none in ${TAP_FIRST_WAIT_MS / 1000} seconds of listening`;
      }
      if (tapTimes.length === 1) return "taps: 1 tap";
      const intervals = tapTimes
        .slice(1)
        .map((time, index) => time - tapTimes[index]);
      const span = (tapTimes[tapTimes.length - 1] - tapTimes[0]) / 1000;
      const meanInterval = average(intervals);
      const spread = Math.sqrt(
        average(intervals.map((interval) => (interval - meanInterval) ** 2)),
      );
      const evenness =
        spread / meanInterval < 0.15
          ? "very even"
          : spread / meanInterval < 0.35
            ? "fairly even"
            : "uneven";
      return (
        `taps: ${tapTimes.length} taps over ${span.toFixed(1)} seconds, ` +
        `${((tapTimes.length - 1) / span).toFixed(1)} taps per second, ` +
        `about ${Math.round(meanInterval)} ms apart, rhythm ${evenness}`
      );
    },
  },
  {
    name: "trackpadGestures",
    description:
      "watches the user tap and swipe on the ring's trackpad for a few seconds: counts taps and swipes, how fast, and where on the trackpad",
    keywords:
      /\b(tap|taps|tapping|tapped|swipe|swipes|swiping|swiped|gesture|gestures|trackpad|touchpad)\b/i,
    checking: "watching the trackpad…",
    announce: "Okay, go ahead and tap the trackpad.",
    isAvailable: (device) => device.hasSensorType("trackpadGestures"),
    read: (device, signal, bubble) => watchGestures(device, signal, bubble),
  },
  {
    name: "drawing",
    description:
      "watches the user draw something with their finger on the ring's trackpad, and describes the path (shape, direction, speed)",
    keywords:
      /\b(draw|drawing|drew|sketch|doodle|trace|write|writing|shape|trackpad|touchpad|cursor|trajectory|path)\b/i,
    checking: "watching the trackpad…",
    announce: "Okay, go ahead and draw on the trackpad.",
    isAvailable: (device) => device.hasSensorType("trackpadTouchPositions"),
    read: (device, signal, bubble) => watchDrawing(device, signal, bubble),
  },
  {
    name: "wearing",
    description:
      "whether the user is wearing the ring on their finger right now (the ring's own on-finger detection)",
    keywords:
      /\b(wear|wearing|worn|on my finger|on my hand|put it on|put on|take it off|taken off|took off|removed?)\b/i,
    checking: "checking if you're wearing the ring…",
    isAvailable: (device) => device.hasSensorType("ppgIsWearing"),
    read: (device, signal, bubble) => checkWearing(device, signal, bubble),
  },
  {
    name: "battery",
    description: "the ring's own battery level and whether it's charging",
    keywords: /\b(battery|charge|charging|charged|power)\b/i,
    checking: "checking the battery…",
    isAvailable: () => true,
    read: async (device, signal, bubble) => {
      createBatteryDisplay(bubble, device);
      return device.batteryLevel == undefined
        ? "ring battery: unknown"
        : `ring battery: ${device.batteryLevel}%${device.isCharging ? ", charging" : ""}`;
    },
  },
];

const SENSORS_STORAGE_KEY = "ring-prompt-use-sensors";
try {
  useSensorsCheckbox.checked =
    localStorage.getItem(SENSORS_STORAGE_KEY) !== "false";
} catch {}
useSensorsCheckbox.addEventListener("input", () => {
  try {
    localStorage.setItem(
      SENSORS_STORAGE_KEY,
      String(useSensorsCheckbox.checked),
    );
  } catch {}
});

/**
 * Step 1: which readings does this question need? (empty for most questions)
 * @param {string} prompt
 * @param {AbortSignal} signal
 * @returns {Promise<SensorTool[]>}
 */
const chooseSensorTools = async (prompt, signal) => {
  const device = getRingDevice();
  if (!useSensorsCheckbox.checked || !device) return [];
  const tools = SENSOR_TOOLS.filter((tool) => tool.isAvailable(device));
  // cheap filter first, so most questions skip the extra model call
  if (!tools.some((tool) => tool.keywords.test(prompt))) return [];

  const session = await createLanguageModelSession();
  // a clone knows the conversation (for "and now?") without adding to it
  const router = await session.clone({ signal });
  try {
    const schema = {
      type: "object",
      properties: {
        readings: {
          type: "array",
          items: { type: "string", enum: tools.map((tool) => tool.name) },
          maxItems: 3,
        },
      },
      required: ["readings"],
    };
    const raw = await router.prompt(
      [
        "Don't answer the user yet. Their smart ring can take these live readings:",
        ...tools.map((tool) => `- ${tool.name}: ${tool.description}`),
        "",
        "List the readings needed to answer their latest message - only ones it actually asks about.",
        "Use an empty list if none are needed.",
        "",
        `Their message: "${prompt}"`,
      ].join("\n"),
      { responseConstraint: schema, signal },
    );
    const names = new Set(JSON.parse(raw).readings ?? []);
    return tools.filter((tool) => names.has(tool.name));
  } catch (error) {
    if (error.name === "AbortError") throw error;
    console.warn("couldn't choose sensor readings", error);
    return [];
  } finally {
    router.destroy();
  }
};

/**
 * Step 2: take the readings and phrase them as context for the reply.
 * @param {SensorTool[]} tools
 * @param {AbortSignal} signal
 * @param {(text: string) => void} onChecking
 * @param {HTMLElement} bubble the assistant's chat bubble
 */
const takeSensorReadings = async (tools, signal, onChecking, bubble) => {
  const device = getRingDevice();
  if (!tools.length || !device) return undefined;
  onChecking(tools.map((tool) => tool.checking).join(" "));
  const announcement = tools.find((tool) => tool.announce)?.announce;
  if (announcement) speaker.enqueue(announcement);
  const readings = await Promise.all(
    tools.map((tool) =>
      tool.read(device, signal, bubble).catch((error) => {
        if (error.name === "AbortError") throw error;
        console.warn(`couldn't read ${tool.name}`, error);
        return `${tool.name}: no reading`;
      }),
    ),
  );
  console.log("sensor readings", readings);
  const texts = readings.map((reading) =>
    typeof reading === "string" ? reading : reading.text,
  );
  const images = readings
    .map((reading) => (typeof reading === "string" ? undefined : reading.image))
    .filter(Boolean);
  return {
    text:
      `(Live readings from the user's ring, taken just now: ${texts.join("; ")}. ` +
      "Answer using these numbers.)",
    images,
  };
};

// PROMPT API

const LANGUAGE_MODEL_OPTIONS = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
};

/** @type {any} */
let languageModelSession;
/** whether the session was created to take images too (for drawings) */
let languageModelAcceptsImages = false;
/** @type {Promise<any> | undefined} */
let languageModelSessionPromise;

// SYSTEM PROMPT
// Optional persona ("you are a physics professor"), saved between visits.
// The Prompt API fixes the system prompt when a session is created, so
// applying a new one starts a new conversation.

/** the persona the current session was created with */
let activePersona = "";
const getSavedPersona = () => {
  try {
    return localStorage.getItem(SYSTEM_PROMPT_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
};
/** @param {string} persona */
const buildSystemPrompt = (persona) =>
  `${persona.trim() || DEFAULT_PERSONA} ${VOICE_RULES}`;

const updateSystemPromptStatus = () => {
  const typed = systemPromptInput.value.trim();
  const changed = typed !== activePersona;
  applySystemPromptButton.disabled = !changed;
  clearSystemPromptButton.disabled = !typed && !activePersona;
  systemPromptStatus.textContent = changed
    ? "not applied yet - applying starts a new conversation"
    : activePersona
      ? "in use"
      : "using the default assistant";
};

systemPromptInput.value = activePersona = getSavedPersona();
systemPromptInput.addEventListener("input", updateSystemPromptStatus);
systemPromptInput.addEventListener("keydown", (event) => {
  // cmd/ctrl + enter applies
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    applySystemPrompt();
  }
});
const applySystemPrompt = () => {
  const persona = systemPromptInput.value.trim();
  try {
    if (persona) localStorage.setItem(SYSTEM_PROMPT_STORAGE_KEY, persona);
    else localStorage.removeItem(SYSTEM_PROMPT_STORAGE_KEY);
  } catch {}
  startNewConversation();
};
applySystemPromptButton.addEventListener("click", applySystemPrompt);
clearSystemPromptButton.addEventListener("click", () => {
  systemPromptInput.value = "";
  applySystemPrompt();
});

const createLanguageModelSession = () => {
  languageModelSessionPromise ??= (async () => {
    llmStatus.textContent = "loading…";
    loadLanguageModelButton.hidden = true;
    const persona = getSavedPersona();
    // take images too (so it can see drawings) if that's ready on this device
    const withImages = {
      ...LANGUAGE_MODEL_OPTIONS,
      expectedInputs: [
        ...LANGUAGE_MODEL_OPTIONS.expectedInputs,
        { type: "image" },
      ],
    };
    const acceptsImages = await LanguageModel.availability(withImages)
      .then((availability) => availability === "available")
      .catch(() => false);
    const session = await LanguageModel.create({
      ...(acceptsImages ? withImages : LANGUAGE_MODEL_OPTIONS),
      initialPrompts: [{ role: "system", content: buildSystemPrompt(persona) }],
      monitor(monitor) {
        monitor.addEventListener("downloadprogress", (event) => {
          llmProgress.value = event.loaded;
          llmStatus.textContent = `downloading ${Math.round(event.loaded * 100)}%`;
        });
      },
    });
    languageModelSession = session;
    languageModelAcceptsImages = acceptsImages;
    activePersona = persona;
    updateSystemPromptStatus();
    llmProgress.value = 1;
    updateLanguageModelStatus();
    return session;
  })().catch((error) => {
    languageModelSessionPromise = undefined;
    console.error(error);
    llmStatus.textContent = `failed: ${error.message}`;
    loadLanguageModelButton.hidden = false;
    throw error;
  });
  return languageModelSessionPromise;
};

const updateLanguageModelStatus = () => {
  const session = languageModelSession;
  if (!session) return;
  const used = session.contextUsage ?? session.inputUsage;
  const total = session.contextWindow ?? session.inputQuota;
  llmStatus.textContent =
    used != undefined && total ? `ready · context ${used}/${total}` : "ready";
};

const setupLanguageModel = async () => {
  if (!("LanguageModel" in self)) {
    llmStatus.textContent =
      "Prompt API isn't available in this browser (needs a recent desktop Chrome)";
    return;
  }
  const availability = await LanguageModel.availability(LANGUAGE_MODEL_OPTIONS);
  switch (availability) {
    case "available":
      createLanguageModelSession().catch(() => {});
      break;
    case "downloadable":
    case "downloading":
      // downloading the model needs a click
      llmStatus.textContent =
        availability === "downloading" ? "downloading…" : "needs download";
      loadLanguageModelButton.hidden = false;
      break;
    default:
      llmStatus.textContent = `unavailable on this device (${availability})`;
  }
};
loadLanguageModelButton.addEventListener("click", () => {
  createLanguageModelSession().catch(() => {});
});

const startNewConversation = async () => {
  interruptAssistant();
  conversationDiv.textContent = "";
  const previous = languageModelSessionPromise;
  if (!previous) {
    // no session yet (model not downloaded) - the saved prompt is used when it is
    activePersona = getSavedPersona();
    updateSystemPromptStatus();
    return;
  }
  languageModelSession = undefined;
  languageModelSessionPromise = undefined;
  previous.then((session) => session.destroy()).catch(() => {});
  createLanguageModelSession().catch(() => {});
};

// CONVERSATION

/**
 * @param {"user"|"assistant"|"error"} role
 * @param {string} text
 */
const addTurn = (role, text = "") => {
  const turn = turnTemplate.content.cloneNode(true).querySelector(".turn");
  turn.classList.add(role);
  turn.querySelector(".text").textContent = text;
  // newest on top
  conversationDiv.prepend(turn);
  turn.scrollIntoView({ block: "nearest", behavior: "smooth" });
  return {
    turn,
    textElement: turn.querySelector(".text"),
    spokenElement: turn.querySelector(".spoken"),
  };
};

/** @type {AbortController | undefined} */
let promptAbortController;

/** the assistant reply on screen, so an interruption can rewrite it */
/** @type {{textElement: HTMLElement} | undefined} */
let currentReply;
/** told to the model with the next prompt, so it knows what you actually heard */
/** @type {string | undefined} */
let pendingInterruptionNote;

/** @param {{interject?: boolean}} [options] interject when you talk over it */
const interruptAssistant = ({ interject = false } = {}) => {
  promptAbortController?.abort();
  promptAbortController = undefined;
  if (!interject) {
    speaker.stop();
    return;
  }
  const interruption = speaker.interrupt();
  if (!interruption || !currentReply) return;
  const { heardText, cutWord, interjectionText } = interruption;
  const { textElement } = currentReply;
  textElement.dataset.interrupted = "true";
  textElement.textContent =
    [heardText, cutWord && `${cutWord.replace(/[.,!?;:]+$/, "")}—`]
      .filter(Boolean)
      .join(" ") +
    (cutWord ? "" : "—") +
    (interjectionText ? ` ${interjectionText}` : "");
  pendingInterruptionNote =
    `(You were interrupted while answering. The user only heard: "${heardText}${cutWord ? ` ${cutWord}…` : "…"}". ` +
    "Don't repeat the rest of that answer unless they ask; respond to what they say now.)";
};

/**
 * Splits streamed text into the part that ends in a complete sentence (safe to
 * speak now) and the rest. Very short pieces are held back so "Dr." or "1."
 * don't get spoken on their own.
 * @param {string} text
 * @returns {[string, string]}
 */
const takeCompleteSentences = (text, isFirstPiece = false) => {
  const boundary = /([.!?…]+["'”’)\]]*\s+|\n+)/g;
  let end = 0;
  for (const match of text.matchAll(boundary)) {
    const candidate = match.index + match[0].length;
    if (text.slice(0, candidate).trim().length >= 12) end = candidate;
  }
  // Nothing spoken yet and the first sentence is running long: start talking
  // at the first clause break instead of waiting for the full stop.
  if (!end && isFirstPiece) {
    const clause = /[,;:—]\s+/g;
    for (const match of text.matchAll(clause)) {
      const candidate = match.index + match[0].length;
      if (text.slice(0, candidate).trim().length >= FIRST_CLAUSE_MIN_LENGTH) {
        end = candidate;
        break;
      }
    }
  }
  return [text.slice(0, end), text.slice(end)];
};

/**
 * @param {string} prompt
 * @param {ReturnType<typeof addTurn>} [userBubble] the bubble the spoken prompt was transcribed into
 */
const askAssistant = async (prompt, userBubble) => {
  const askedAt = performance.now();
  interruptAssistant();
  if (!userBubble) addTurn("user", prompt);

  if (!("LanguageModel" in self)) {
    addTurn("error", "the Prompt API isn't available in this browser");
    setState("idle");
    return;
  }

  setState("thinking");
  const controller = new AbortController();
  promptAbortController = controller;
  const { textElement, spokenElement } = addTurn("assistant", "…");
  currentReply = { textElement };
  const note = pendingInterruptionNote;
  pendingInterruptionNote = undefined;
  const promptWithContext = note ? `${note}\n\n${prompt}` : prompt;
  /** @type {number | undefined} */
  let firstTextMs;

  if (controller.signal.aborted) return;
  speaker.begin(spokenElement);
  speaker.onIdle = () => {
    // the reply may still be streaming in; askAssistant's finally covers that
    if (promptAbortController) return;
    setState("idle");
  };
  speaker.onFirstAudio = (startAt) => {
    // when the first word will actually be heard, measured from the prompt
    const firstAudioMs =
      performance.now() -
      askedAt +
      Math.max(0, startAt - audioContext.currentTime) * 1000;
    console.log(
      `latency: first text ${Math.round(firstTextMs ?? 0)}ms, ` +
        `first word heard ${Math.round(firstAudioMs)}ms`,
    );
  };

  let reply = "";
  let unspoken = "";
  let hasSpokenAnything = false;
  try {
    // sensor questions: pick readings with a schema-constrained prompt, take them
    const tools = await chooseSensorTools(prompt, controller.signal);
    const readingsNote = await takeSensorReadings(
      tools,
      controller.signal,
      (checking) => {
        if (!textElement.dataset.interrupted)
          textElement.textContent = checking;
      },
      textElement.closest(".turn"),
    );
    if (readingsNote) hasSpokenAnything = speaker.isBusy;

    const session = await createLanguageModelSession();
    const promptText = readingsNote
      ? `${promptWithContext}\n\n${readingsNote.text}`
      : promptWithContext;
    // a drawing is also shown as a picture, when the model takes images
    const images = languageModelAcceptsImages
      ? (readingsNote?.images ?? [])
      : [];
    const stream = session.promptStreaming(
      images.length
        ? [
            {
              role: "user",
              content: [
                { type: "text", value: promptText },
                ...images.map((image) => ({ type: "image", value: image })),
              ],
            },
          ]
        : promptText,
      { signal: controller.signal },
    );
    for await (const chunk of stream) {
      // chunks are deltas in current Chrome; older builds sent the whole text so far
      const delta =
        reply && chunk.startsWith(reply) ? chunk.slice(reply.length) : chunk;
      reply += delta;
      unspoken += delta;
      firstTextMs ??= performance.now() - askedAt;
      // The bubble fills in with the spoken words as they're said; the raw
      // text is only shown if there's no voice to say it.
      if (kokoroFailed) textElement.textContent = reply;

      const [ready, rest] = takeCompleteSentences(unspoken, !hasSpokenAnything);
      if (ready) {
        hasSpokenAnything = true;
        speaker.enqueue(ready);
        unspoken = rest;
      }
    }
    speaker.enqueue(unspoken);
    if (kokoroFailed) textElement.textContent = reply;
    updateLanguageModelStatus();
  } catch (error) {
    if (error.name === "AbortError") {
      if (!textElement.dataset.interrupted) {
        textElement.textContent = kokoroFailed
          ? reply + " [interrupted]"
          : "(interrupted)";
      }
      return;
    }
    console.error(error);
    textElement.textContent = reply || "";
    addTurn("error", error.message);
  } finally {
    if (promptAbortController === controller) {
      promptAbortController = undefined;
      if (!speaker.isBusy) {
        setState("idle");
      }
    }
  }
  if (kokoroFailed) {
    addTurn("error", "Kokoro failed to load, so the reply wasn't spoken");
  }
};

// START

updateSystemPromptStatus();

requestAnimationFrame(drawVisualization);
requestAnimationFrame(highlightLoop);

if (Moonshine) {
  if (!window.crossOriginIsolated) {
    console.warn(
      "page isn't cross-origin isolated - Moonshine's threaded build needs COOP/COEP headers",
    );
  }
  stt.load(sttModelSelect.value);
}
loadKokoro();
setupLanguageModel();
