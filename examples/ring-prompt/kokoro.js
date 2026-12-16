/*
  Kokoro TTS, using the split ONNX export from pink-trombone-demos/kokoro
  (https://huggingface.co/zakaton/kokoro-onnx):

    kokoro_prosody(.int8).onnx  text tokens + voice -> per-phoneme durations, f0, energy (CPU)
    kokoro_decoder.onnx         tokens + durations + f0 + energy -> 24kHz waveform (WebGPU, CPU fallback)

  Because the prosody model reports how many frames each phoneme lasts, every
  word's start and end time comes straight out of the synthesis - no alignment
  pass needed.

  Phonemization is eSpeak NG (the `phonemizer` package) plus Kokoro's own
  post-processing, ported from that demo.
*/

const ORT_VERSION = "1.20.1";
const ORT_BASE = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
const PHONEMIZER_URLS = [
  "https://cdn.jsdelivr.net/npm/phonemizer@1.2.1/+esm",
  "https://cdn.jsdelivr.net/npm/phonemizer@1/+esm",
];

/** where the model files live - override with ?kokoroBase=<url ending in /> */
export const KOKORO_BASE =
  new URLSearchParams(location.search).get("kokoroBase") ??
  "https://huggingface.co/zakaton/kokoro-onnx/resolve/main/";
// same cache name as the pink-trombone demo
const MODEL_CACHE = "onnx-model-files-v1";

const STYLE_DIM = 256;

// ONNX RUNTIME

/** @returns {Promise<typeof import("onnxruntime-web")>} */
const loadOrt = async () => {
  if (!globalThis.ort) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `${ORT_BASE}ort.webgpu.min.js`;
      script.crossOrigin = "anonymous";
      script.onload = resolve;
      script.onerror = () => reject(new Error("failed to load onnxruntime-web"));
      document.head.appendChild(script);
    });
  }
  const { ort } = globalThis;
  ort.env.wasm.wasmPaths = ORT_BASE;
  ort.env.wasm.numThreads = self.crossOriginIsolated
    ? Math.min(8, navigator.hardwareConcurrency || 2)
    : 1;
  try {
    ort.env.webgpu.powerPreference = "high-performance";
  } catch {}
  return ort;
};

const hasWebGPU = async () => {
  try {
    return Boolean(navigator.gpu && (await navigator.gpu.requestAdapter()));
  } catch {
    return false;
  }
};

// MODEL FILES

const isUsableResponse = (response) =>
  response.ok &&
  // dev servers may answer a missing file with an HTML page
  !/text\/html/i.test(response.headers.get("content-type") || "");

/**
 * Fetches a model file, from Cache Storage when it's there.
 * @param {string} name
 * @param {(loaded: number, total?: number) => void} [onBytes]
 * @returns {Promise<ArrayBuffer>}
 */
const fetchModelFile = async (name, onBytes) => {
  const url = new URL(name, KOKORO_BASE).href;
  let cache;
  try {
    cache = await caches.open(MODEL_CACHE);
    const hit = await cache.match(url);
    if (hit) {
      const buffer = await hit.arrayBuffer();
      onBytes?.(buffer.byteLength, buffer.byteLength);
      return buffer;
    }
  } catch {}

  const response = await fetch(url);
  if (!isUsableResponse(response)) {
    throw new Error(`couldn't fetch ${url} (HTTP ${response.status})`);
  }
  const total = Number(response.headers.get("content-length")) || undefined;
  let buffer;
  if (response.body && onBytes) {
    const reader = response.body.getReader();
    const chunks = [];
    let loaded = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.length;
      onBytes(loaded, total);
    }
    const bytes = new Uint8Array(loaded);
    let offset = 0;
    chunks.forEach((chunk) => {
      bytes.set(chunk, offset);
      offset += chunk.length;
    });
    buffer = bytes.buffer;
  } else {
    buffer = await response.arrayBuffer();
  }
  cache?.put(url, new Response(buffer.slice(0))).catch(() => {});
  return buffer;
};

// PHONEMIZER (eSpeak NG + Kokoro's post-processing, from the pink-trombone demo)

let phonemizePromise;
const getPhonemizer = () => {
  phonemizePromise ??= (async () => {
    for (const url of PHONEMIZER_URLS) {
      try {
        const { phonemize } = await import(url);
        if (phonemize) return phonemize;
      } catch (error) {
        console.warn(url, error);
      }
    }
    throw new Error("couldn't load the phonemizer");
  })();
  return phonemizePromise;
};

const PUNCTUATION = ';:,.!?¡¿—…"«»“”(){}[]';
const PUNCTUATION_REGEX = new RegExp(
  `(\\s*[${PUNCTUATION.replace(/[\]\[\\^-]/g, "\\$&")}]+\\s*)+`,
  "g",
);

/** @param {string} text */
export const normalizeText = (text) =>
  text
    .replace(/[‘’]/g, "'")
    .replace(/«/g, "“")
    .replace(/»/g, "”")
    .replace(/\bD[Rr]\.(?= [A-Z])/g, "Doctor")
    .replace(/\b(?:Mr\.|MR\.(?= [A-Z]))/g, "Mister")
    .replace(/\b(?:Ms\.|MS\.(?= [A-Z]))/g, "Miss")
    .replace(/\b(?:Mrs\.|MRS\.(?= [A-Z]))/g, "Mrs")
    .replace(/\betc\.(?! [A-Z])/gi, "etcetera")
    .replace(
      /\$(\d+)(?:\.(\d\d))?\b/g,
      (_, dollars, cents) =>
        `${dollars} dollar${dollars === "1" ? "" : "s"}${cents && +cents ? ` and ${+cents} cent${+cents === 1 ? "" : "s"}` : ""}`,
    )
    .replace(/£(\d+)/g, (_, pounds) => `${pounds} pound${pounds === "1" ? "" : "s"}`)
    .replace(/(\d)\s*-\s*(\d)/g, "$1 to $2")
    // Numbers. phonemize() splits text at punctuation, so "30.1" would be read
    // as "30" "." "1" ("thirty, one") and "1,234" as "one, two hundred…".
    .replace(/(\d),(?=\d{3}\b)/g, "$1") // thousands separators
    .replace(
      /(\d+)\.(\d+)/g,
      (_, whole, fraction) => `${whole} point ${fraction.split("").join(" ")}`,
    )
    .replace(/°\s*C\b/g, " degrees Celsius")
    .replace(/°\s*F\b/g, " degrees Fahrenheit")
    .replace(/°/g, " degrees")
    .replace(/(\d)\s*%/g, "$1 percent")
    .replace(/\s+/g, " ")
    .trim();

/**
 * @param {string} text
 * @param {"a"|"b"} lang a = American, b = British
 */
const phonemize = async (text, lang) => {
  const espeak = await getPhonemizer();
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(PUNCTUATION_REGEX)) {
    if (match.index > last) parts.push([false, text.slice(last, match.index)]);
    parts.push([true, match[0]]);
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push([false, text.slice(last)]);
  const voice = lang === "a" ? "en-us" : "en";
  let phonemes = (
    await Promise.all(
      parts.map(async ([isPunctuation, part]) =>
        isPunctuation ? part : (await espeak(part, voice)).join(" "),
      ),
    )
  ).join("");
  phonemes = phonemes
    .replace(/kəkˈoːɹoʊ/g, "kˈoʊkəɹoʊ")
    .replace(/kəkˈɔːɹəʊ/g, "kˈəʊkəɹəʊ")
    .replace(/ʲ/g, "j")
    .replace(/r/g, "ɹ")
    .replace(/x/g, "k")
    .replace(/ɬ/g, "l")
    .replace(/(?<=[a-zɹː])(?=hˈʌndɹɪd)/g, " ")
    .replace(/ z(?=[;:,.!?¡¿—…"«»“” ]|$)/g, "z");
  if (lang === "a") phonemes = phonemes.replace(/(?<=nˈaɪn)ti(?!ː)/g, "di");
  return phonemes.trim();
};

// PROSODY SHAPING (same math as the pink-trombone demo's sliders)

/**
 * @typedef {object} SynthesisOptions
 * @property {number} [speed] 1 = normal, higher = faster
 * @property {number} [energy] energy offset in standard deviations (-2..2); negative = less effort
 * @property {number} [pitchRange] 1 = normal intonation, < 1 = flatter
 * @property {number} [pitchShift] semitones
 * @property {number} [pitchFall] semitones the pitch drops from the first voiced sound to the last (positive = falling)
 * @property {number} [energyFall] standard deviations the energy drops over the same span
 */

const VOICED_HZ = 10; // Kokoro's sine source treats lower f0 as unvoiced

/** 0 at the first voiced f0 frame, 1 at the last, for an index into an array of `length` */
const voicedProgress = (f0) => {
  let first = f0.findIndex((hz) => hz > VOICED_HZ);
  let last = f0.findLastIndex((hz) => hz > VOICED_HZ);
  if (first < 0 || last <= first) {
    first = 0;
    last = Math.max(1, f0.length - 1);
  }
  return (index, length) => {
    const f0Index = (index / Math.max(1, length - 1)) * (f0.length - 1);
    return Math.max(0, Math.min(1, (f0Index - first) / (last - first)));
  };
};

/** edits f0 / energy in place */
const shapeProsody = (
  f0,
  energy,
  { energyOffset, pitchRange, pitchShift, pitchFall = 0, energyFall = 0 },
) => {
  const progress = voicedProgress(f0);
  if (pitchRange !== 1 || pitchShift !== 0) {
    let logSum = 0;
    let voiced = 0;
    for (const hz of f0) {
      if (hz > VOICED_HZ) {
        logSum += Math.log(hz);
        voiced++;
      }
    }
    const logMean = voiced ? logSum / voiced : Math.log(150);
    for (let i = 0; i < f0.length; i++) {
      if (f0[i] > VOICED_HZ) {
        f0[i] = Math.exp(
          logMean +
            (Math.log(f0[i]) - logMean) * pitchRange +
            (pitchShift * Math.LN2) / 12,
        );
      }
    }
  }
  // after the range change, so flattening doesn't also flatten the fall
  if (pitchFall) {
    for (let i = 0; i < f0.length; i++) {
      if (f0[i] > VOICED_HZ) {
        f0[i] *= 2 ** ((-pitchFall * progress(i, f0.length)) / 12);
      }
    }
  }
  if (energyOffset || energyFall) {
    let mean = 0;
    for (const value of energy) mean += value;
    mean /= energy.length;
    let variance = 0;
    for (const value of energy) variance += (value - mean) ** 2;
    const std = Math.sqrt(variance / energy.length) || 1;
    for (let i = 0; i < energy.length; i++) {
      energy[i] +=
        (energyOffset - energyFall * progress(i, energy.length)) * std;
    }
  }
};

// KOKORO

/**
 * @typedef {object} KokoroResult
 * @property {Float32Array} audio
 * @property {number} sampleRate
 * @property {{text: string, start: number, end: number}[]} words seconds into `audio`
 */

export class Kokoro {
  /** @type {any} */ manifest;
  /** @type {Record<string, number>} */ vocab;
  /** @type {any} */ #ort;
  /** @type {any} */ #prosodySession;
  /** @type {any} */ #decoderSession;
  /** "webgpu" | "wasm" */ decoderBackend = "wasm";
  /** @type {Record<string, Promise<Float32Array>>} */ #voices = {};
  /** serializes model runs - a session can't run twice at once */
  #chain = Promise.resolve();

  /** @returns {{name: string, lang: "a"|"b", gender: "f"|"m"}[]} */
  get voices() {
    return (this.manifest?.voices ?? []).filter((voice) =>
      "ab".includes(voice.lang),
    );
  }
  get sampleRate() {
    return this.manifest?.sample_rate ?? 24000;
  }

  /**
   * @param {object} [options]
   * @param {(fraction: number, label: string) => void} [options.onProgress]
   * @param {"auto"|"webgpu"|"wasm"} [options.decoderBackend]
   */
  async load({ onProgress, decoderBackend = "auto" } = {}) {
    const ort = (this.#ort = await loadOrt());
    const decode = (buffer) => new TextDecoder().decode(buffer);

    this.manifest = JSON.parse(decode(await fetchModelFile("manifest.json")));
    this.vocab = JSON.parse(
      decode(await fetchModelFile(this.manifest.vocab_file || "vocab.json")),
    );
    getPhonemizer(); // start loading in parallel

    const variants = this.manifest.variants || {};
    const prosodyFile =
      variants.prosody_int8?.file || this.manifest.models.prosody.file;
    const decoderFile = this.manifest.models.decoder.file;
    // weight the progress bar by file size (manifest lists MB)
    const sizes = {
      [prosodyFile]:
        (variants.prosody_int8?.file === prosodyFile
          ? variants.prosody_int8?.mb
          : variants.prosody?.mb) || 67,
      [decoderFile]: variants.decoder?.mb || 236,
    };
    const totalSize = sizes[prosodyFile] + sizes[decoderFile];
    const loadedFractions = { [prosodyFile]: 0, [decoderFile]: 0 };
    const fileProgress = (name) => (loaded, total) => {
      loadedFractions[name] = total ? loaded / total : 0;
      const fraction =
        (loadedFractions[prosodyFile] * sizes[prosodyFile] +
          loadedFractions[decoderFile] * sizes[decoderFile]) /
        totalSize;
      onProgress?.(Math.min(1, fraction), name);
    };

    const [prosodyBuffer, decoderBuffer] = await Promise.all([
      fetchModelFile(prosodyFile, fileProgress(prosodyFile)),
      fetchModelFile(decoderFile, fileProgress(decoderFile)),
    ]);

    onProgress?.(1, "creating sessions");
    this.#prosodySession = await ort.InferenceSession.create(
      new Uint8Array(prosodyBuffer),
      { executionProviders: ["wasm"], graphOptimizationLevel: "all" },
    );

    let backend = decoderBackend === "auto" ? "webgpu" : decoderBackend;
    if (backend === "webgpu" && !(await hasWebGPU())) backend = "wasm";
    const decoderBytes = new Uint8Array(decoderBuffer);
    try {
      this.#decoderSession = await ort.InferenceSession.create(
        decoderBytes,
        backend === "webgpu"
          ? {
              executionProviders: ["webgpu", "wasm"],
              graphOptimizationLevel: "all",
              preferredOutputLocation: "cpu",
            }
          : { executionProviders: ["wasm"], graphOptimizationLevel: "all" },
      );
    } catch (error) {
      if (backend !== "webgpu") throw error;
      console.warn("Kokoro decoder failed on WebGPU, using CPU", error);
      backend = "wasm";
      this.#decoderSession = await ort.InferenceSession.create(decoderBytes, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });
    }
    this.decoderBackend = backend;

    await getPhonemizer();
    return this;
  }

  /** the voice's style vector for a sentence of `numberOfTokens` phonemes */
  async #styleFor(voiceName, numberOfTokens) {
    this.#voices[voiceName] ??= fetchModelFile(`voices/${voiceName}.bin`).then(
      (buffer) => new Float32Array(buffer),
    );
    const all = await this.#voices[voiceName];
    const rows = all.length / STYLE_DIM;
    const row = Math.min(Math.max(numberOfTokens - 1, 0), rows - 1);
    return all.slice(row * STYLE_DIM, (row + 1) * STYLE_DIM);
  }

  /**
   * @param {string} text one sentence or so (up to ~500 phonemes)
   * @param {string} voiceName e.g. "af_heart"
   * @param {SynthesisOptions} [options]
   * @returns {Promise<KokoroResult>}
   */
  synthesize(text, voiceName, options = {}) {
    const run = () => this.#synthesize(text, voiceName, options);
    const result = this.#chain.then(run, run);
    this.#chain = result.catch(() => {});
    return result;
  }

  async #synthesize(
    text,
    voiceName,
    {
      speed = 1,
      energy: energyOffset = 0,
      pitchRange = 1,
      pitchShift = 0,
      pitchFall = 0,
      energyFall = 0,
    },
  ) {
    const ort = this.#ort;
    const lang = voiceName[0] === "b" ? "b" : "a";
    const vocab = this.vocab;
    const pad = this.manifest.pad_id ?? 0;
    const maxTokens = (this.manifest.context_length || 512) - 2;

    // Phonemize the whole sentence, so eSpeak keeps natural stress ("to" ->
    // "tə", not "tˈuː"), then work out which phoneme-words belong to which
    // written word: each word is also phonemized alone, only to count how
    // many phoneme-words it turns into ("42" -> "fˈɔːɹɾi tˈuː" is 2). If the
    // counts don't add up, fall back to the per-word phonemes themselves.
    const words = normalizeText(text).split(" ").filter(Boolean);
    const [sentencePhonemes, wordPhonemes] = await Promise.all([
      phonemize(words.join(" "), lang),
      Promise.all(words.map((word) => phonemize(word, lang))),
    ]);
    const chunksOf = (phonemes) => phonemes.split(" ").filter(Boolean);
    const sentenceChunks = chunksOf(sentencePhonemes);
    const chunkCounts = wordPhonemes.map((phonemes) => chunksOf(phonemes).length);
    /** @type {string[][]} phoneme-words for each written word */
    let phonemesPerWord;
    if (chunkCounts.reduce((sum, count) => sum + count, 0) === sentenceChunks.length) {
      let index = 0;
      phonemesPerWord = chunkCounts.map((count) =>
        sentenceChunks.slice(index, (index += count)),
      );
    } else {
      phonemesPerWord = wordPhonemes.map(chunksOf);
    }

    /** @type {string[]} */
    const tokens = [];
    /** @type {{text: string, from: number, to: number}[]} token ranges per word */
    const wordRanges = [];
    for (let i = 0; i < words.length; i++) {
      const wordTokens = [...phonemesPerWord[i].join(" ")].filter((c) => c in vocab);
      const separator = tokens.length && wordTokens.length ? 1 : 0;
      if (tokens.length + separator + wordTokens.length > maxTokens) break;
      if (separator) tokens.push(" ");
      wordRanges.push({
        text: words[i],
        from: tokens.length,
        to: tokens.length + wordTokens.length,
      });
      tokens.push(...wordTokens);
    }
    if (!tokens.length) {
      return { audio: new Float32Array(0), sampleRate: this.sampleRate, words: [] };
    }

    const ids = [pad, ...tokens.map((token) => vocab[token]), pad];
    const T = ids.length;
    const style = await this.#styleFor(voiceName, tokens.length);
    const int64 = (values) =>
      new ort.Tensor(
        "int64",
        BigInt64Array.from(values, (value) => BigInt(Math.round(value))),
        [1, values.length],
      );
    const float32 = (values, dims) =>
      new ort.Tensor(
        "float32",
        values instanceof Float32Array ? values : Float32Array.from(values),
        dims,
      );

    const prosody = await this.#prosodySession.run({
      input_ids: int64(ids),
      style: float32(style, [1, STYLE_DIM]),
      speed: float32([speed], [1]),
      duration_scale: float32(new Float32Array(T).fill(1), [1, T]),
      duration_override: float32(new Float32Array(T).fill(NaN), [1, T]),
    });
    const durations = Array.from(prosody.durations.data, Number);
    const f0 = Float32Array.from(prosody.f0.data);
    const energy = Float32Array.from(prosody.energy.data);
    shapeProsody(f0, energy, {
      energyOffset,
      pitchRange,
      pitchShift,
      pitchFall,
      energyFall,
    });

    const decoded = await this.#decoderSession.run({
      input_ids: int64(ids),
      style: float32(style, [1, STYLE_DIM]),
      durations: int64(durations),
      f0: float32(f0, [1, f0.length]),
      energy: float32(energy, [1, energy.length]),
    });
    const audio = Float32Array.from(decoded.waveform.data, (value) =>
      Math.max(-1, Math.min(1, value)),
    );

    // frame index where each token starts (token i of `tokens` is ids[i + 1])
    const starts = [];
    let frames = 0;
    for (const duration of durations) {
      starts.push(frames);
      frames += duration;
    }
    const samplesPerFrame = this.manifest.samples_per_frame ?? 600;
    // seconds per frame, nudged so the frames span exactly the audio we got
    const secondsPerFrame =
      frames > 0
        ? audio.length / this.sampleRate / frames
        : samplesPerFrame / this.sampleRate;

    const timedWords = wordRanges.map(({ text, from, to }) => {
      if (to <= from) {
        // nothing pronounceable (e.g. "—"): pin to where it sits
        const at = starts[from + 1] ?? frames;
        return { text, start: at * secondsPerFrame, end: at * secondsPerFrame };
      }
      const startFrame = starts[from + 1];
      const endFrame = starts[to] + durations[to];
      return {
        text,
        start: startFrame * secondsPerFrame,
        end: endFrame * secondsPerFrame,
      };
    });

    return { audio, sampleRate: this.sampleRate, words: timedWords };
  }
}
