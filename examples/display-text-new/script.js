import * as BW from "brilliantwear";
window.BW = BW;

// A minimal text example: turn a font into sprite sheets, upload them, and draw text in a drawCallback. Works the
// same with a device connected or with only the canvas preview.
// Two sheets: a "base" sheet with the language's whole alphabet (built and uploaded once, so typing doesn't
// rebuild anything), and a small "extra" sheet for characters outside it (eg Chinese, emoji), which only grows.

// DEVICE

const device = new BW.Device();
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
// The display canvas previews the display on a <canvas> and forwards everything to the device once connected.

const display = new BW.DisplayCanvas();
display.canvas = document.getElementById("display");
display.simulatedLatency = "frame"; // without a device, behave roughly like one
window.display = display;

BW.DeviceManager.addEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  if (device.isDisplayAvailable) {
    display.device = device;
    device.compressFiles = compressUploadsCheckbox.checked;
    try {
      renderUploads();
    } catch (error) {
      console.error(error);
    }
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
  style: "fill", // "fill" or "stroke" (outlines), like ctx.fillText / ctx.strokeText
  lineWidth: 1, // px, the outline's width for style "stroke", like ctx.lineWidth (and single-line fonts' lines)
  taper: 0, // single-line fonts: 0 to 1, how much thinner strokes get toward their ends
  nibAngle: "", // single-line fonts: "" (a round pen) or a broad nib's angle in degrees
  spacing: "font",
  monospace: false,
  kerning: false,
  joining: true,
  diacritics: "decomposed",
  color: "#ffffff",
  background: "#000000",
  highlight: "off", // "off", "block" (the whole text block's box) or "selection" (the text selected in the textarea)
  highlightColor: "#2050c0",
  x: 20,
  y: 20,
  wrapWidth: 600,
  rotation: 0,
  scale: 1, // sprite scale: the same sheet drawn bigger or smaller (blockier above 1x than a bigger fontSize)
  letterSpacing: 0, // px between characters, like CSS letter-spacing
  lineHeight: 1, // × the font's line height, like a unitless CSS line-height
  lineSpacing: 0, // px added between lines (after the line height), like letterSpacing between characters
  align: "start",
};

/** @type {Record<string, BW.Font>} */
const fonts = {};

// LANGUAGES
// Sample text per language, its alphabet (what goes in the base sheet: small scripts fit whole), and a Google Font
// that has its characters. Fonts are fetched with just the characters a sheet needs (Google Fonts' `text=` option),
// so even Chinese is a few KB instead of 10+ MB.
// Sprites are one per character, plus joined forms for connecting scripts (Arabic): scripts whose letters
// combine in other ways (Devanagari conjuncts, Thai marks) draw their characters separately for now.

/** characters from one code point to another */
const range = (from, to) =>
  Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i)).join("");
const ascii = range(0x20, 0x7e);
// Vietnamese: every vowel with every tone (decomposed into letters + accents, so it's ~120 sprites, not ~230)
const vietnamese =
  "đĐ" +
  [..."aăâeêioôơuưyAĂÂEÊIOÔƠUƯY"]
    .flatMap((vowel) => ["", "\u0300", "\u0301", "\u0309", "\u0303", "\u0323"].map((tone) => (vowel + tone).normalize("NFC")))
    .join("");

const languages = {
  English: { text: "Hello world!\nThe quick brown fox jumps over the lazy dog.", alphabet: ascii },
  Vietnamese: { text: "Xin chào thế giới!\nTiếng Việt: ặ ằ ẵ ố ữ", alphabet: ascii + vietnamese, family: "Noto Sans" },
  Greek: { text: "Γειά σου κόσμε!", alphabet: ascii + range(0x391, 0x3a9) + range(0x3b1, 0x3c9) + "άέήίόύώΆΈΉΊΌΎΏϊϋΐΰ", family: "Noto Sans" },
  Russian: { text: "Привет, мир!", alphabet: ascii + range(0x410, 0x44f) + "Ёё", family: "Noto Sans" },
  // Arabic: letters, their joined forms and vowel marks (~170 sprites) leave no room for all of ASCII
  Arabic: { text: "مرحبا بالعالم\nالسَّلَامُ عَلَيْكُمْ", alphabet: " !.:()0123456789،؛؟" + range(0x621, 0x63a) + range(0x641, 0x652), family: "Noto Sans Arabic", rtl: true },
  Hebrew: { text: "שלום עולם", alphabet: ascii + range(0x5d0, 0x5ea), family: "Noto Sans Hebrew", rtl: true },
  // too many characters for one sheet: ASCII in the base sheet, and just the characters you type in the extra one
  Chinese: { text: "你好，世界！\n今天天气很好。", alphabet: ascii, family: "Noto Sans SC" },
  Japanese: { text: "こんにちは世界！\nひらがなとカタカナと漢字", alphabet: ascii, family: "Noto Sans JP" },
  Korean: { text: "안녕하세요, 세계!", alphabet: ascii, family: "Noto Sans KR" },
  Hindi: { text: "नमस्ते दुनिया", alphabet: ascii, family: "Noto Sans Devanagari" },
  Thai: { text: "สวัสดีชาวโลก", alphabet: ascii, family: "Noto Sans Thai" },
  Emoji: { text: "😀 🎉 🚀 ❤ ✨", alphabet: ascii, family: "Noto Emoji" },
};

/** @type {Map<string, BW.Font[]>} family + characters -> fonts */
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
    loadedFonts.push(await BW.parseFont(url));
  }
  googleFontCache.set(key, loadedFonts);
  return loadedFonts;
};

// SPRITE SHEETS

// palette slots: 0 is the display's background, then the text and its highlight
const textColorIndex = 1;
const highlightColorIndex = 2;

/** @type {BW.DisplaySpriteSheet | undefined} the language's alphabet */
let baseSheet;
/** @type {BW.DisplaySpriteSheet | undefined} characters in the text that aren't in the alphabet */
let extraSheet;
let extraCharacters = "";
/** characters none of the fonts have (left out, and not looked for again) */
let unavailableCharacters = "";
let numberOfUploads = 0;

/** the sheets text is drawn with (only these, even if the device has others) */
const getSheets = () => Object.fromEntries([baseSheet, extraSheet].filter(Boolean).map((sheet) => [sheet.name, sheet]));

/** whether a font has every letter of the language's sample text */
const hasLanguageLetters = (font, language) =>
  [...languages[language].text.matchAll(/\p{L}/gu)].every(([letter]) => font.charToGlyphIndex(letter) > 0);

/**
 * The selected font first, then the language's font, then any other added fonts (like CSS font-family). If the
 * selected font doesn't have the language's letters (eg a cursive Latin font with Korean), the language's font goes
 * first, so the text's punctuation and spaces match its letters instead of coming from the selected font
 */
const getFontList = async (characters) => {
  const font = fonts[settings.fontName];
  const { family } = languages[settings.language];
  let languageFonts = [];
  if (family) {
    try {
      // also the letters and accents accented characters are made of (diacritics "decomposed"), dotless i/j (drawn
      // under accents), and the tatweel (used to find Arabic letters' joined forms)
      const fontCharacters = [...new Set(characters + characters.normalize("NFD") + "ıȷـ")].join("");
      languageFonts = await loadGoogleFont(family, fontCharacters);
    } catch (error) {
      console.error(`couldn't load ${family}`, error);
    }
  }
  const otherFonts = Object.values(fonts).filter((other) => other != font);
  return font && hasLanguageLetters(font, settings.language)
    ? [font, ...languageFonts, ...otherFonts]
    : [...languageFonts, font, ...otherFonts].filter(Boolean);
};

/** builds a sheet from the fonts with these settings */
const buildSheet = async (name, characters) => {
  const fontList = await getFontList(characters);
  setStatus(`building ${name} sprite sheet`);
  await nextFrame();
  const sheet = await BW.fontToSpriteSheet(fontList, {
    fontSize: settings.fontSize,
    name,
    characterSet: "all", // any language...
    characters, // ...but only these characters
    render: settings.render, // "vector" or "bitmap"
    style: settings.style, // "fill" or "stroke": a sheet is one or the other
    lineWidth: settings.lineWidth, // (style "stroke", or single-line fonts) wider lines make wider sprites
    // single-line (pen) fonts: strokes thinner toward their ends, and/or a calligraphy pen's widths by direction
    taper: settings.taper,
    nibAngle: settings.nibAngle === "" ? undefined : Number(settings.nibAngle),
    spacing: settings.spacing, // "font": glyphs spaced like ctx.fillText, "centered": centered in their width
    monospace: settings.monospace, // every character as wide as the widest (clocks, counters)
    // "decomposed" (the default): accented letters as letter + accent sprites, drawn over each other on the device,
    // so e.g. Vietnamese needs ~120 sprites instead of ~230. "precomposed": a sprite per accented letter
    diacritics: settings.diacritics,
    // the font's kerning pairs (eg "AV", "To" pulled closer), sent as small shift ops between those sprites
    kerning: settings.kerning,
    // connected letters (Arabic): a sprite per joined form the letters need, picked when drawing
    joining: settings.joining,
    // verticalMetrics "font" (the default): every sheet from these fonts shares a height and baseline, so the base and
    // extra sheets line up
  });
  setStatus("");
  return sheet;
};
/** the device keeps a sheet per name: uploading "extra" again replaces the old one */
const uploadSheet = async (sheet) => {
  const device = display.device?.isConnected ? display.device : undefined;
  const start = performance.now();
  await display.uploadSpriteSheet(sheet); // resolves once the device has it (progress shown above)
  numberOfUploads++;
  if (device) {
    // timed from sending it to the device having loaded it (so decompressing on the device counts too)
    try {
      recordUpload(sheet, performance.now() - start, device.fileTransferConfiguration?.compression == "lz4");
    } catch (error) {
      console.error("couldn't record the upload", error); // (the upload itself went fine: carry on)
    }
  }
};

/** the extra sheet: characters in the text that the base sheet can't draw. It only grows (so typing more of them
 * doesn't re-upload what's there), until it nears a sheet's 255 sprites */
const updateExtraSheet = async () => {
  if (!baseSheet) {
    return;
  }
  const missing = [...BW.getMissingSpriteCharacters(settings.text.replace(/\n/g, ""), getSheets())].filter(
    (character) => !unavailableCharacters.includes(character),
  );
  if (missing.length == 0) {
    display.draw(); // nothing new: no rebuild, no upload
    updateStats();
    return;
  }
  extraCharacters += missing.join("");
  if (extraSheet && extraSheet.sprites.length + missing.length > 200) {
    // full: start over with just what this text needs
    extraCharacters = BW.getMissingSpriteCharacters(settings.text.replace(/\n/g, ""), [baseSheet]);
  }
  const newExtraSheet = await buildSheet("extra", extraCharacters);
  const spriteNames = (sheet) => sheet?.sprites.map((sprite) => sprite.name).join("\n");
  if (spriteNames(newExtraSheet) != spriteNames(extraSheet)) {
    await uploadSheet(newExtraSheet); // (no new sprites, eg for characters no font has: nothing to send)
    extraSheet = newExtraSheet;
  }
  // whatever still can't be drawn isn't in any of the fonts
  for (const character of BW.getMissingSpriteCharacters(settings.text.replace(/\n/g, ""), getSheets())) {
    if (!unavailableCharacters.includes(character)) {
      unavailableCharacters += character;
    }
  }
  updateStats();
  display.draw();
};

/** the base sheet, for the language, font and sheet settings (and a fresh extra sheet) */
const rebuildSheets = async () => {
  if (!fonts[settings.fontName]) {
    return;
  }
  const { alphabet } = languages[settings.language];
  baseSheet = await buildSheet("base", alphabet);
  await uploadSheet(baseSheet);
  extraSheet = undefined;
  extraCharacters = "";
  unavailableCharacters = "";
  await updateExtraSheet();
};

// debounced, since rebuilding on every keystroke is wasteful
let updateExtraSheetTimeout;
const scheduleExtraSheetUpdate = () => {
  clearTimeout(updateExtraSheetTimeout);
  updateExtraSheetTimeout = setTimeout(updateExtraSheet, 250);
};
let rebuildSheetsTimeout;
const scheduleRebuildSheets = () => {
  clearTimeout(rebuildSheetsTimeout);
  rebuildSheetsTimeout = setTimeout(rebuildSheets, 250);
};

// DRAW

display.setDrawCallback(async (display) => {
  if (!baseSheet) {
    return;
  }
  // set every frame: cheap (unchanged state isn't resent) and survives a device connecting with its own state
  // the sheets' line height (they share it): at 1x, lines touch without overlapping
  const lineHeight = Math.max(...Object.values(getSheets()).map((sheet) => sheet.metrics.lineHeight));
  await display.setSpritesLineHeight(Math.round(lineHeight * settings.lineHeight));
  display.setSpritesSpacing(settings.letterSpacing);
  display.setSpritesLineSpacing(settings.lineSpacing);

  display.setColor(0, settings.background); // slot 0: the whole display's background
  display.setColor(textColorIndex, settings.color);
  display.selectSpriteColor(1, textColorIndex); // the glyphs' color 1 -> our text color

  // highlight "block": fillBackground fills the text block's box (as wide as its widest line, as tall as its lines)
  // with the background color before drawing the text. Glyphs draw their holes (the inside of "o", "d") in their color
  // 0, so that's mapped to the highlight too: otherwise the holes would show the display's background through it
  const isBlockHighlighted = settings.highlight == "block";
  display.setColor(highlightColorIndex, settings.highlightColor);
  display.selectBackgroundColor(highlightColorIndex);
  display.setFillBackground(isBlockHighlighted);
  display.selectSpriteColor(0, isBlockHighlighted ? highlightColorIndex : 0);

  // place the block of text by its top-left corner, and align its lines with each other
  display.setHorizontalAlignment("start");
  display.setVerticalAlignment("start");
  display.setSpritesLineAlignment(settings.align);
  // right-to-left scripts: characters run leftwards
  display.setSpritesDirection(languages[settings.language].rtl ? "left" : "right");
  display.setRotation(settings.rotation); // degrees, around (x, y)
  display.setSpriteScale(settings.scale); // scales the sprites (and their spacing and line height) on the device

  // highlight "selection": the textarea's selected text gets a background, like selecting text with the mouse.
  // drawSpriteText's highlights take string positions, which is what selectionStart / selectionEnd are
  if (settings.highlight == "selection" && selection.end > selection.start) {
    display.drawSpriteText(settings.x, settings.y, settings.text, {
      maxLineBreadth: settings.wrapWidth,
      highlights: [{ start: selection.start, end: selection.end, backgroundColorIndex: highlightColorIndex }],
    });
    return;
  }

  // the text as sprites from our two sheets (drawSpriteText would use every sheet the display has), wrapped at
  // wrapWidth. Characters the sheets don't have yet are skipped until the extra sheet arrives
  const spriteLines = BW.textToSpriteLines(settings.text, getSheets(), display.contextState, false, settings.wrapWidth);
  display.drawSprites(settings.x, settings.y, spriteLines);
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
  for (const sheet of [baseSheet, extraSheet].filter(Boolean)) {
    const { bytes, compressedBytes } = getSheetSizes(sheet);
    const numberOfAccents = sheet.sprites.filter((sprite) => sprite.combining).length;
    parts.push(
      `${sheet.name}: ${sheet.sprites.length} sprites${numberOfAccents ? ` (${numberOfAccents} accents)` : ""}, ` +
        `${bytes} bytes (${compressedBytes} compressed, ${percent(compressedBytes / bytes)})`,
    );
  }
  parts.push(`${numberOfUploads} uploads`);
  if (baseSheet) {
    // what drawing the text sends: a byte per sprite, plus a few per positioning op (eg kerning)
    const entries = BW.textToSpriteLines(settings.text, getSheets(), display.contextState)
      .flat()
      .flatMap((subLine) => subLine.spriteNames);
    const numberOfOps = entries.filter((entry) => typeof entry != "string").length;
    parts.push(
      `text: ${[...settings.text.replace(/\n/g, "")].length} characters → ${entries.length - numberOfOps} sprites` +
        (numberOfOps ? ` + ${numberOfOps} ops` : ""),
    );
  }
  if (lastReady) {
    const { drawTime, isSimulated } = lastReady;
    parts.push(
      `draw ${drawTime.toFixed(0)}ms${isSimulated ? " (simulated)" : ""}`,
      `weight ${display.lastFrameDrawWeight.toFixed(1)}`,
    );
  }
  if (unavailableCharacters.length > 0) {
    parts.push(`no glyphs for: ${unavailableCharacters}`);
  }
  statsElement.innerText = parts.join(" · ");
};

// FONTS

const fontSelect = document.getElementById("font");

/** @param {ArrayBuffer} arrayBuffer @param {string} label */
const addFont = async (arrayBuffer, label) => {
  setStatus(`parsing ${label}`);
  await nextFrame();
  let font;
  try {
    font = await BW.parseFont(arrayBuffer);
  } catch (error) {
    console.error(`couldn't parse ${label}`, error);
    setStatus(`couldn't parse ${label}: ${error.message}`);
    return;
  }
  const name = font.getEnglishName("fullName");
  if (!fonts[name]) {
    fontSelect.appendChild(new Option(name));
  }
  fonts[name] = font;
  fontSelect.value = name;
  settings.fontName = name;
  if (BW.isSingleLineFont(font) && settings.lineWidth == 1) {
    // (pen fonts: a line a bit wider than the outline default)
    settings.lineWidth = 2;
    document.getElementById("lineWidth").value = 2;
    document.getElementById("lineWidth").dispatchEvent(new Event("input"));
  }
  updateLineWidthInput();
  await rebuildSheets();
};
fontSelect.addEventListener("input", () => {
  settings.fontName = fontSelect.value;
  updateLineWidthInput();
  rebuildSheets();
});
document.getElementById("addFont").addEventListener("input", async (event) => {
  for (const file of event.target.files) {
    setStatus(`reading ${file.name}`);
    await addFont(await file.arrayBuffer(), file.name);
  }
  event.target.value = "";
});
// script (cursive) fonts from Google Fonts, to see how joined letters come out: the font's Latin file
document.getElementById("scriptFont").addEventListener("input", async (event) => {
  const family = event.target.value;
  event.target.value = "";
  if (!family) return;
  setStatus(`loading ${family}`);
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replaceAll(" ", "+")}`)).text();
    // one @font-face per set of characters, each after a comment naming it ("/* latin */")
    const latin = css.split("/* ").find((block) => block.startsWith("latin */"));
    const url = latin?.match(/url\((https:[^)]+)\)/)?.[1];
    if (!url) throw new Error("no Latin font file");
    await addFont(await (await fetch(url)).arrayBuffer(), family);
  } catch (error) {
    setStatus(`couldn't load ${family}: ${error.message}`);
  }
});

// single-line (pen) fonts: SVG fonts whose glyphs are lines, from a mirror of Evil Mad Scientist's SVG font collection
// (the Hershey fonts, EMS fonts made from open-licensed fonts) and Relief SingleLine
const singleLineFontsUrl =
  "https://cdn.jsdelivr.net/gh/golanlevin/p5-single-line-font-resources@main/p5_single_line_svg_fonts/single_line_svg_fonts/";
document.getElementById("singleLineFont").addEventListener("input", async (event) => {
  const path = event.target.value;
  const label = event.target.selectedOptions[0].text;
  event.target.value = "";
  if (!path) return;
  setStatus(`loading ${label}`);
  try {
    const response = await fetch(singleLineFontsUrl + path);
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    await addFont(await response.arrayBuffer(), label);
  } catch (error) {
    setStatus(`couldn't load ${label}: ${error.message}`);
  }
});

// LANGUAGE PICKER

const languageSelect = document.getElementById("language");
Object.keys(languages).forEach((name) => languageSelect.appendChild(new Option(name)));
const textInput = document.getElementById("text");
languageSelect.addEventListener("input", () => {
  settings.language = languageSelect.value;
  textInput.value = languages[settings.language].text;
  settings.text = textInput.value;
  rebuildSheets(); // the new language's alphabet
});
textInput.value = languages[settings.language].text;

// the textarea's selection (kept when it loses focus, as the textarea keeps it): highlighted with "selection"
const selection = { start: 0, end: 0 };
const updateSelection = () => {
  const { selectionStart: start, selectionEnd: end } = textInput;
  if (start == selection.start && end == selection.end) return;
  Object.assign(selection, { start, end });
  if (settings.highlight == "selection") display.draw();
};
document.addEventListener("selectionchange", updateSelection);
textInput.addEventListener("select", updateSelection);
textInput.addEventListener("input", updateSelection);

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
// the line width applies to outlines, and to single-line (pen) fonts' lines
const updateLineWidthInput = () => {
  const isSingleLine = fonts[settings.fontName] && BW.isSingleLineFont(fonts[settings.fontName]);
  document.getElementById("lineWidth").disabled = settings.style != "stroke" && !isSingleLine;
  document.getElementById("taper").disabled = !isSingleLine;
  document.getElementById("nibAngle").disabled = !isSingleLine;
};
updateLineWidthInput();
// typing: draw right away with the sheets there are, and add any new characters to the extra sheet
bindInput("text", () => {
  redraw();
  scheduleExtraSheetUpdate();
});
// anything that changes how glyphs look: new sheets
bindInput("fontSize", scheduleRebuildSheets);
bindInput("render", rebuildSheets);
bindInput("style", () => {
  updateLineWidthInput();
  rebuildSheets();
});
bindInput("lineWidth", scheduleRebuildSheets);
bindInput("taper", scheduleRebuildSheets);
bindInput("nibAngle", rebuildSheets);
bindInput("spacing", rebuildSheets);
bindInput("monospace", rebuildSheets);
bindInput("diacritics", rebuildSheets);
bindInput("kerning", rebuildSheets);
bindInput("joining", rebuildSheets);
bindInput("color", redraw);
bindInput("background", redraw);
bindInput("highlight", redraw);
bindInput("highlightColor", redraw);
bindInput("x", redraw);
bindInput("y", redraw);
bindInput("wrapWidth", redraw);
bindInput("rotation", redraw);
bindInput("scale", redraw);
bindInput("letterSpacing", redraw);
bindInput("lineHeight", redraw);
bindInput("lineSpacing", redraw);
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

// UPLOADS
// Each upload to the device is timed, from sending the sheet to the device having it, so compressed and uncompressed
// uploads can be compared. A sheet is sent compressed when the device accepts compressed sprite sheets, compression is
// on (device.compressFiles), and it saves at least 10%

const percent = (fraction) => `${Math.round(fraction * 100)}%`;
const formatBytes = (bytes) => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`);
const formatTime = (ms) => (ms < 1000 ? `${ms.toFixed(0)} ms` : `${(ms / 1000).toFixed(2)} s`);

/** a sheet's size as uploaded, and LZ4-compressed */
const sheetSizes = new WeakMap();
const getSheetSizes = (sheet) => {
  if (!sheetSizes.has(sheet)) {
    const serialized = new Uint8Array(display.serializeSpriteSheet(sheet));
    sheetSizes.set(sheet, {
      bytes: serialized.byteLength,
      compressedBytes: BW.compressLz4Frame(serialized).byteLength,
    });
  }
  return sheetSizes.get(sheet);
};

const compressUploadsCheckbox = document.getElementById("compressUploads");
const reuploadButton = document.getElementById("reupload");
const compareButton = document.getElementById("compareUploads");
const compareCountInput = document.getElementById("compareCount");
const clearUploadsButton = document.getElementById("clearUploads");
const uploadsNote = document.getElementById("uploadsNote");
const uploadsSummary = document.getElementById("uploadsSummary");
const uploadsTableBody = document.querySelector("#uploadsTable tbody");

/** @type {{name: string, sprites: number, bytes: number, compressedBytes: number, isCompressed: boolean, ms: number}[]} */
const uploads = [];
let isComparing = false;

const recordUpload = (sheet, ms, isCompressed) => {
  const { bytes, compressedBytes } = getSheetSizes(sheet);
  uploads.push({ name: sheet.name, sprites: sheet.sprites.length, bytes, compressedBytes, isCompressed, ms });
  renderUploads();
};

const renderUploads = () => {
  const device = display.device?.isConnected ? display.device : undefined;
  // (an SDK build from before compressFiles was on Device can't turn compression on and off)
  const canToggleCompression = device && "fileTypeCompressions" in device;
  const acceptsCompressed = canToggleCompression && Boolean(device.fileTypeCompressions.spriteSheet?.includes("lz4"));
  uploadsNote.innerText = !device
    ? "Connect a device to time uploads."
    : !canToggleCompression
      ? "This SDK build is too old to turn compression on and off: run npm run build."
      : !acceptsCompressed
      ? "This device doesn't accept compressed sprite sheets, so every upload is sent uncompressed."
      : "";
  const isBusy = isComparing || !device || !baseSheet;
  reuploadButton.disabled = isBusy;
  compareButton.disabled = isBusy || !acceptsCompressed;
  compareCountInput.disabled = isComparing;
  compressUploadsCheckbox.disabled = isComparing || (device && !canToggleCompression);

  uploadsTableBody.replaceChildren(
    ...uploads
      .map((upload) => {
        const row = document.createElement("tr");
        const sent = upload.isCompressed ? upload.compressedBytes : upload.bytes;
        const sentText =
          upload.isCompressed == undefined
            ? "?"
            : `${formatBytes(sent)} ${upload.isCompressed ? "compressed" : "uncompressed"}`;
        const cells = [
          upload.name,
          `${upload.sprites}`,
          formatBytes(upload.bytes),
          sentText,
          formatTime(upload.ms),
          `${(upload.bytes / 1024 / (upload.ms / 1000)).toFixed(1)} KB/s`,
        ];
        row.append(
          ...cells.map((text) => {
            const cell = document.createElement("td");
            cell.innerText = text;
            return cell;
          }),
        );
        row.classList.toggle("compressed", upload.isCompressed);
        return row;
      })
      .reverse(),
  );

  // per sheet (same name and size), the average time each way
  const groups = new Map();
  for (const upload of uploads) {
    if (upload.isCompressed == undefined) continue;
    const key = `${upload.name} (${formatBytes(upload.bytes)})`;
    if (!groups.has(key)) groups.set(key, { compressed: [], uncompressed: [] });
    groups.get(key)[upload.isCompressed ? "compressed" : "uncompressed"].push(upload.ms);
  }
  const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  uploadsSummary.innerText = [...groups]
    .map(([key, { compressed, uncompressed }]) => {
      const parts = [];
      if (compressed.length) parts.push(`compressed ${formatTime(average(compressed))} (×${compressed.length})`);
      if (uncompressed.length) parts.push(`uncompressed ${formatTime(average(uncompressed))} (×${uncompressed.length})`);
      if (compressed.length && uncompressed.length) {
        const ratio = average(uncompressed) / average(compressed);
        parts.push(ratio >= 1 ? `compressed is ${ratio.toFixed(2)}× faster` : `compressed is ${(1 / ratio).toFixed(2)}× slower`);
      }
      return `${key}: ${parts.join(", ")}`;
    })
    .join("\n");
};

compressUploadsCheckbox.addEventListener("input", () => {
  if (display.device) {
    display.device.compressFiles = compressUploadsCheckbox.checked;
  }
});
reuploadButton.addEventListener("click", async () => {
  reuploadButton.disabled = true;
  try {
    await uploadSheet(baseSheet);
  } finally {
    renderUploads();
  }
});
// alternates compressed and uncompressed uploads of the base sheet (so a slow patch of the connection affects both)
compareButton.addEventListener("click", async () => {
  const device = display.device;
  const count = Math.max(1, Number(compareCountInput.value) || 1);
  isComparing = true;
  renderUploads();
  const wasCompressing = device.compressFiles;
  try {
    for (let i = 0; i < count; i++) {
      for (const compress of [true, false]) {
        device.compressFiles = compress;
        setStatus(`comparing: upload ${i * 2 + (compress ? 1 : 2)} of ${count * 2} (${compress ? "compressed" : "uncompressed"})`);
        await uploadSheet(baseSheet);
      }
    }
  } catch (error) {
    console.error(error);
    setStatus(`comparing failed: ${error.message ?? error}`);
  } finally {
    device.compressFiles = wasCompressing;
    isComparing = false;
    renderUploads();
  }
  setStatus("");
});
clearUploadsButton.addEventListener("click", () => {
  uploads.length = 0;
  renderUploads();
});
renderUploads();

// a font to start with
const { arrayBuffer, name } = await fetchWithProgress("../../assets/font/roboto.ttf");
await addFont(arrayBuffer, name);
