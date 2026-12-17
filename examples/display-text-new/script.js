import * as BS from "../../build/brilliantwear.module.js";
window.BS = BS;

// A minimal text example: turn a font into a sprite sheet holding just the characters you're drawing, upload it,
// and draw the text in a drawCallback. Works the same with a device connected or with only the canvas preview.

// DEVICE

const device = new BS.Device();
window.device = device;

const toggleConnectionButton = document.getElementById("toggleConnection");
toggleConnectionButton.addEventListener("click", () => device.toggleConnection());
device.addEventListener("connectionStatus", () => {
  toggleConnectionButton.innerText =
    device.connectionStatus == "connected"
      ? "disconnect"
      : device.connectionStatus == "notConnected"
        ? "connect"
        : device.connectionStatus;
});

// DISPLAY
// The canvas helper previews the display on a <canvas> and forwards everything to the device once connected.

const display = new BS.DisplayCanvasHelper();
display.canvas = document.getElementById("display");
display.simulatedLatency = "frame"; // without a device, behave roughly like one
window.display = display;

BS.DeviceManager.addEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  if (device.isDisplayAvailable) {
    display.device = device;
  }
});

// STATUS
// What's happening (loading a font, building or uploading the sprite sheet), with a progress bar when there's one

const statusElement = document.getElementById("status");
const progressElement = document.getElementById("progress");
/** @param {string} text @param {number} [progress] 0-1, or undefined for no bar */
const setStatus = (text, progress) => {
  statusElement.innerText = text;
  progressElement.hidden = progress == undefined;
  if (progress != undefined) {
    progressElement.value = progress;
  }
};
// let the page repaint before blocking work (parsing a big font, building a sheet)
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

// sprite sheet uploads to the device (no events without a device: nothing to upload)
display.addEventListener("deviceSpriteSheetUploadStart", () =>
  setStatus("uploading sprite sheet", 0),
);
display.addEventListener("deviceSpriteSheetUploadProgress", (event) =>
  setStatus("uploading sprite sheet", event.message.progress),
);
display.addEventListener("deviceSpriteSheetUploadComplete", () => setStatus(""));

// SETTINGS

const settings = {
  text: "",
  language: "English",
  fontName: "",
  fontSize: 36,
  render: "vector",
  spacing: "font",
  monospace: false,
  color: "#ffffff",
  x: 20,
  y: 20,
  wrapWidth: 600,
  rotation: 0,
  letterSpacing: 0, // px between characters, like CSS letter-spacing
  lineHeight: 1, // × the font's line height, like a unitless CSS line-height
  align: "start",
};

/** @type {Record<string, BS.Font>} */
const fonts = {};

// LANGUAGES
// Sample text per language, and a Google Font that has its characters. The font is fetched with just the
// characters in the text (Google Fonts' `text=` option), so even Chinese is a few KB instead of 10+ MB.
// Sprites are one per character: scripts whose letters change shape or order with their neighbors
// (Arabic joining, Devanagari conjuncts, Thai marks) draw their characters unjoined for now.

const languages = {
  English: { text: "Hello world!\nThe quick brown fox jumps over the lazy dog." },
  Vietnamese: { text: "Xin chào thế giới!\nTiếng Việt: ặ ằ ẵ ố ữ", family: "Noto Sans" },
  Greek: { text: "Γειά σου κόσμε!", family: "Noto Sans" },
  Russian: { text: "Привет, мир!", family: "Noto Sans" },
  Chinese: { text: "你好，世界！\n今天天气很好。", family: "Noto Sans SC" },
  Japanese: { text: "こんにちは世界！\nひらがなとカタカナと漢字", family: "Noto Sans JP" },
  Korean: { text: "안녕하세요, 세계!", family: "Noto Sans KR" },
  Arabic: { text: "مرحبا بالعالم", family: "Noto Sans Arabic", rtl: true },
  Hebrew: { text: "שלום עולם", family: "Noto Sans Hebrew", rtl: true },
  Hindi: { text: "नमस्ते दुनिया", family: "Noto Sans Devanagari" },
  Thai: { text: "สวัสดีชาวโลก", family: "Noto Sans Thai" },
  Emoji: { text: "😀 🎉 🚀 ❤ ✨", family: "Noto Emoji" },
};

/** @type {Map<string, BS.Font[]>} family + characters -> fonts */
const googleFontCache = new Map();
/** fetches a Google Font containing just these characters */
const loadGoogleFont = async (family, characters) => {
  const key = `${family}|${characters}`;
  if (googleFontCache.has(key)) {
    return googleFontCache.get(key);
  }
  setStatus(`downloading ${family}`);
  const cssUrl = `https://fonts.googleapis.com/css2?family=${family.replaceAll(" ", "+")}&text=${encodeURIComponent(characters)}`;
  const css = await (await fetch(cssUrl)).text();
  const fontUrls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map((match) => match[1]);
  const loadedFonts = [];
  for (const url of fontUrls) {
    loadedFonts.push(await BS.parseFont(await (await fetch(url)).arrayBuffer()));
  }
  googleFontCache.set(key, loadedFonts);
  return loadedFonts;
};

// SPRITE SHEET
// A sprite sheet with only the characters in the text, so any language works (a whole CJK font wouldn't fit on
// the device). It's rebuilt when the text, font, size or render mode changes.

const spriteSheetName = "text";
const textColorIndex = 1;

/** @type {BS.DisplaySpriteSheet | undefined} */
let spriteSheet;
let missingCharacters = [];

const updateSpriteSheet = async () => {
  const font = fonts[settings.fontName];
  if (!font) {
    return;
  }
  // every character in the text (newlines are line breaks, not sprites), plus a space for word wrapping
  const characters = [...new Set(settings.text.replace(/\n/g, "") + " ")].join("");

  // the selected font first, then the language's font, then any other added fonts, as fallbacks for characters
  // the earlier ones don't have (like CSS font-family)
  const { family } = languages[settings.language];
  let languageFonts = [];
  if (family) {
    try {
      languageFonts = await loadGoogleFont(family, characters);
    } catch (error) {
      console.error(`couldn't load ${family}`, error);
    }
  }
  const fontList = [
    font,
    ...languageFonts,
    ...Object.values(fonts).filter((other) => other != font),
  ];
  // characters none of the fonts have: they're left out
  missingCharacters = [...characters].filter(
    (character) => !/\s/.test(character) && fontList.every((f) => f.charToGlyph(character).index == 0),
  );
  setStatus("building sprite sheet");
  await nextFrame();

  const newSpriteSheet = await BS.fontToSpriteSheet(fontList, {
    fontSize: settings.fontSize,
    name: spriteSheetName,
    characterSet: "all", // any language...
    characters, // ...but only what we're drawing
    render: settings.render, // "vector" or "bitmap"
    spacing: settings.spacing, // "font": glyphs spaced like ctx.fillText, "centered": centered in their width
    monospace: settings.monospace, // every character as wide as the widest (clocks, counters)
    // verticalMetrics "font" (the default): same height/baseline whatever the characters, so nothing jumps as you type
  });

  await display.uploadSpriteSheet(newSpriteSheet); // resolves once the device has it (progress shown above)
  setStatus("");
  // only draw with it once it's uploaded
  spriteSheet = newSpriteSheet;
  updateStats();
  display.draw();
};

// debounced, since rebuilding and uploading on every keystroke is wasteful
let updateSpriteSheetTimeout;
const scheduleSpriteSheetUpdate = () => {
  clearTimeout(updateSpriteSheetTimeout);
  updateSpriteSheetTimeout = setTimeout(updateSpriteSheet, 250);
};

// DRAW

display.setDrawCallback(async (display) => {
  if (!spriteSheet) {
    return;
  }
  // set every frame: cheap (unchanged state isn't resent) and survives a device connecting with its own state
  await display.selectSpriteSheet(spriteSheetName);
  // the sheet's line height: at 1x, lines touch without overlapping
  await display.setSpritesLineHeight(Math.round(spriteSheet.metrics.lineHeight * settings.lineHeight));
  display.setSpritesSpacing(settings.letterSpacing);

  display.setColor(textColorIndex, settings.color);
  display.selectSpriteColor(1, textColorIndex); // the glyphs' color 1 -> our text color

  // place the block of text by its top-left corner, and align its lines with each other
  display.setHorizontalAlignment("start");
  display.setVerticalAlignment("start");
  display.setSpritesLineAlignment(settings.align);
  // right-to-left scripts: characters run leftwards
  display.setSpritesDirection(languages[settings.language].rtl ? "left" : "right");
  display.setRotation(settings.rotation); // degrees, around (x, y)

  display.drawSpritesString(settings.x, settings.y, settings.text, false, settings.wrapWidth);
});

// STATS

const statsElement = document.getElementById("stats");
let lastReady;
display.addEventListener("ready", (event) => {
  lastReady = event.message;
  updateStats();
});
const updateStats = () => {
  const parts = [];
  if (spriteSheet) {
    const bytes = display.serializeSpriteSheet(spriteSheet).byteLength;
    parts.push(`${spriteSheet.sprites.length} sprites, ${bytes} bytes`);
  }
  if (lastReady) {
    const { drawTime, isSimulated } = lastReady;
    parts.push(
      `draw ${drawTime.toFixed(0)}ms${isSimulated ? " (simulated)" : ""}`,
      `weight ${display.lastFrameDrawWeight.toFixed(1)}`,
    );
  }
  if (missingCharacters.length > 0) {
    parts.push(`no glyphs for: ${missingCharacters.join("")}`);
  }
  statsElement.innerText = parts.join(" · ");
};

// FONTS

const fontSelect = document.getElementById("font");

/** @param {ArrayBuffer} arrayBuffer @param {string} label */
const addFont = async (arrayBuffer, label) => {
  setStatus(`parsing ${label}`);
  await nextFrame();
  const font = await BS.parseFont(arrayBuffer);
  const name = font.getEnglishName("fullName");
  if (!fonts[name]) {
    fontSelect.appendChild(new Option(name));
  }
  fonts[name] = font;
  fontSelect.value = name;
  settings.fontName = name;
  await updateSpriteSheet();
};
fontSelect.addEventListener("input", () => {
  settings.fontName = fontSelect.value;
  updateSpriteSheet();
});
document.getElementById("addFont").addEventListener("input", async (event) => {
  for (const file of event.target.files) {
    setStatus(`reading ${file.name}`);
    await addFont(await file.arrayBuffer(), file.name);
  }
  event.target.value = "";
});

// LANGUAGE PICKER

const languageSelect = document.getElementById("language");
Object.keys(languages).forEach((name) => languageSelect.appendChild(new Option(name)));
const textInput = document.getElementById("text");
languageSelect.addEventListener("input", () => {
  settings.language = languageSelect.value;
  textInput.value = languages[settings.language].text;
  textInput.dispatchEvent(new Event("input")); // updates settings.text and rebuilds the sheet
});
textInput.value = languages[settings.language].text;

// CONTROLS

/** binds an input to settings[key]; onChange runs after the setting updates */
const bindInput = (key, onChange) => {
  const input = document.getElementById(key);
  const valueSpan = document.getElementById(`${key}Value`);
  const update = () => {
    settings[key] =
      input.type == "range" ? Number(input.value) : input.type == "checkbox" ? input.checked : input.value;
    if (valueSpan) {
      valueSpan.innerText = input.value;
    }
  };
  update();
  input.addEventListener("input", () => {
    update();
    onChange();
  });
};

const redraw = () => display.draw();
bindInput("text", scheduleSpriteSheetUpdate);
bindInput("fontSize", scheduleSpriteSheetUpdate);
bindInput("render", updateSpriteSheet);
bindInput("spacing", updateSpriteSheet);
bindInput("monospace", updateSpriteSheet);
bindInput("color", redraw);
bindInput("x", redraw);
bindInput("y", redraw);
bindInput("wrapWidth", redraw);
bindInput("rotation", redraw);
bindInput("letterSpacing", redraw);
bindInput("lineHeight", redraw);
bindInput("align", redraw);
bindInput("latency", () => {
  display.simulatedLatency = settings.latency;
});
display.simulatedLatency = settings.latency;

/** fetch with download progress (fonts can be big, eg 10+ MB for Chinese/Japanese) */
const fetchWithProgress = async (url) => {
  const name = url.split("/").pop();
  const response = await fetch(url);
  const total = Number(response.headers.get("content-length")) || 0;
  const reader = response.body.getReader();
  const chunks = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    setStatus(`downloading ${name} (${(received / 1e6).toFixed(1)} MB)`, total ? received / total : undefined);
  }
  return { arrayBuffer: await new Blob(chunks).arrayBuffer(), name };
};

// a font to start with
const { arrayBuffer, name } = await fetchWithProgress("../../assets/font/roboto.ttf");
await addFont(arrayBuffer, name);
