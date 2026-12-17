import * as BW from "../../build/brilliantwear.module.js";
import {
  createSequenceEditor,
  commandsToBlocks,
  getBlockCommandTypes,
} from "../utils/display-editor/editor.js";
window.BW = BW;

// Make, edit and preview sprite sheets: from a font (with the font options: kerning, accents as separate sprites,
// joined letters, monospace, vector or bitmap...) or blank, editing each sprite's commands with the display editor
// (../utils/display-editor, shared with display-playground), and previewing text or every sprite on the display (and
// the connected device).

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
  updateSheetStats();
});

const statusElement = document.getElementById("status");
let statusTimeout;
const setStatus = (text, { keep = false } = {}) => {
  statusElement.innerText = text;
  clearTimeout(statusTimeout);
  if (text && !keep) statusTimeout = setTimeout(() => (statusElement.innerText = ""), 4000);
};
/** lets the page repaint before blocking work (parsing a font, building a sheet) */
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

// STATE
// The sheet, the palette its sprites are previewed with, how it was made, and the preview settings. Saved in
// localStorage as you go.

const storageKey = "brilliantwear-display-spritesheet-new";
const defaultColors = [
  "#000000",
  "#ffffff",
  "#8a8a8a",
  "#e8414b",
  "#f29fc5",
  "#6b3e26",
  "#a86b3c",
  "#f39c33",
  "#f5d33f",
  "#1f6f3a",
  "#3cb55b",
  "#a5e3a0",
  "#1b2a5e",
  "#2f7cf6",
  "#6ec6f5",
  "#d9ecff",
];
const state = {
  /** @type {BW.DisplaySpriteSheet} */
  sheet: undefined,
  /** "font" or "blank": a font sheet can get missing characters added */
  source: "font",
  /** edited since it was made (so remaking it asks first) */
  isEdited: false,
  colors: [...defaultColors],
  opacities: defaultColors.map(() => 1),
  selectedSprite: undefined,
};
let saveTimeout;
const save = () => {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ ...state, font: getFontSettings(), preview: getPreviewSettings() }),
      );
    } catch (error) {
      console.warn("couldn't save", error);
    }
  }, 500);
};

// CHARACTERS
// Presets: what goes in the sheet, a Google Font that has them, and text to preview

const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
/** every Vietnamese letter: the vowels with each tone mark (composed), plus đ */
const vietnamese = (() => {
  const vowels = "aăâeêioôơuưyAĂÂEÊIOÔƠUƯY";
  const tones = ["", "\u0300", "\u0301", "\u0303", "\u0309", "\u0323"];
  return [...vowels].flatMap((vowel) => tones.map((tone) => (vowel + tone).normalize("NFC"))).join("") + "đĐ";
})();
const characterPresets = {
  ascii: {
    label: "English (ASCII)",
    characters: "",
    family: "Roboto",
    sample: "The quick brown fox jumps over the lazy dog. AVATAR, Tokyo, WAVE",
  },
  latin: {
    label: "Western European accents",
    characters: ascii + "àâäáãåçéèêëíìîïñóòôöõøúùûüýÿœæßÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕØÚÙÛÜÝŸŒÆ¿¡«»€",
    family: "Roboto",
    sample: "Ça va? Él está en el café. Grüße aus Köln! Ærø og Øresund.",
  },
  vietnamese: {
    label: "Vietnamese",
    characters: ascii + vietnamese,
    family: "Roboto",
    sample: "Tiếng Việt có dấu: Xin chào thế giới! Người ta nói rằng: Ổn định.",
  },
  greek: {
    label: "Greek",
    characters: ascii + "αβγδεζηθικλμνξοπρσςτυφχψωάέήίόύώΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ",
    family: "Roboto",
    sample: "Γειά σου κόσμε! Καλημέρα.",
  },
  cyrillic: {
    label: "Cyrillic",
    characters: ascii + "абвгдеёжзийклмнопрстуфхцчшщъыьэюяАБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ",
    family: "Roboto",
    sample: "Привет, мир! Съешь же ещё этих мягких булок.",
  },
  arabic: {
    label: "Arabic (joined letters)",
    characters: "ابتثجحخدذرزسشصضطظعغفقكلمنهوي ءآأؤإئةى٠١٢٣٤٥٦٧٨٩.،؟!",
    family: "Noto Sans Arabic",
    sample: "مرحبا بالعالم",
    rtl: true,
  },
  japanese: {
    label: "Japanese (kana)",
    characters:
      "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゃゅょっー、。！？アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポャュョッ",
    family: "Noto Sans JP",
    sample: "こんにちは、せかい！カタカナもあります。",
  },
  clock: {
    label: "Clock digits (monospace)",
    characters: "0123456789:",
    family: "Roboto Mono",
    sample: "12:34:56",
    monospace: true,
  },
};

const characterPresetSelect = document.getElementById("characterPreset");
const charactersInput = document.getElementById("characters");
const fontFamilyInput = document.getElementById("fontFamily");
const fontFileInput = document.getElementById("fontFile");
const fontFamiliesList = document.getElementById("fontFamilies");
for (const [key, { label }] of Object.entries(characterPresets)) characterPresetSelect.add(new Option(label, key));
characterPresetSelect.add(new Option("custom", "custom"));
for (const family of new Set(Object.values(characterPresets).map(({ family }) => family).concat("Press Start 2P", "Lobster", "Noto Sans"))) {
  fontFamiliesList.append(new Option(family));
}
characterPresetSelect.addEventListener("input", () => {
  const preset = characterPresets[characterPresetSelect.value];
  if (!preset) return;
  charactersInput.value = preset.characters;
  fontFamilyInput.value = preset.family;
  fontFile = undefined;
  fontFileInput.value = "";
  document.getElementById("monospace").checked = Boolean(preset.monospace);
  sampleSelect.value = characterPresetSelect.value;
  textInput.value = preset.sample;
  setPreviewDirection(preset);
  save();
});
charactersInput.addEventListener("input", () => (characterPresetSelect.value = "custom"));

// FONTS
// A Google Font with just the characters needed (its css `text=` option), or a font file

/** @type {Map<string, BW.Font[]>} */
const googleFontCache = new Map();
const loadGoogleFont = async (family, characters) => {
  const key = `${family}|${characters}`;
  if (!googleFontCache.has(key)) {
    const cssUrl = `https://fonts.googleapis.com/css2?family=${family.replaceAll(" ", "+")}${
      characters ? `&text=${encodeURIComponent(characters)}` : ""
    }`;
    const css = await (await fetch(cssUrl)).text();
    const fontUrls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map((match) => match[1]);
    if (!fontUrls.length) throw new Error(`no Google Font named "${family}"`);
    const fonts = [];
    for (const url of fontUrls) fonts.push(await BW.parseFont(await (await fetch(url)).arrayBuffer()));
    googleFontCache.set(key, fonts);
  }
  return googleFontCache.get(key);
};
/** @type {BW.Font | undefined} a font file, instead of the Google Font */
let fontFile;
fontFileInput.addEventListener("input", async () => {
  const file = fontFileInput.files[0];
  if (!file) return;
  try {
    fontFile = await BW.parseFont(await file.arrayBuffer());
    fontFamilyInput.value = "";
    setStatus(`loaded ${file.name}`);
  } catch (error) {
    setStatus(`couldn't read ${file.name}: ${error.message}`);
  }
});
fontFamilyInput.addEventListener("input", () => {
  fontFile = undefined;
  fontFileInput.value = "";
});

const fontOptionIds = ["fontSize", "render", "style", "lineWidth", "spacing", "diacritics", "verticalMetrics", "monospace", "kerning", "joining"];
const getFontSettings = () => ({
  preset: characterPresetSelect.value,
  characters: charactersInput.value,
  family: fontFamilyInput.value,
  ...Object.fromEntries(
    fontOptionIds.map((id) => {
      const input = document.getElementById(id);
      return [id, input.type == "checkbox" ? input.checked : input.type == "number" ? input.valueAsNumber : input.value];
    }),
  ),
});
const setFontSettings = (settings) => {
  if (!settings) return;
  characterPresetSelect.value = settings.preset ?? "ascii";
  charactersInput.value = settings.characters ?? "";
  fontFamilyInput.value = settings.family ?? "Roboto";
  for (const id of fontOptionIds) {
    const input = document.getElementById(id);
    if (settings[id] == undefined) continue;
    if (input.type == "checkbox") input.checked = settings[id];
    else input.value = settings[id];
  }
};

/** a sheet from the font settings */
const buildFontSheet = async () => {
  const settings = getFontSettings();
  const characters = settings.characters;
  setStatus(`loading ${fontFile ? "the font file" : settings.family}…`, { keep: true });
  const fonts = fontFile ? [fontFile] : await loadGoogleFont(settings.family, characters || ascii);
  setStatus("building the sheet…", { keep: true });
  await nextFrame();
  const startTime = performance.now();
  const sheet = await BW.fontToSpriteSheet(fonts, {
    fontSize: settings.fontSize,
    name: sheetNameInput.value || "font",
    // the ASCII set, or exactly these characters (any language)
    ...(characters ? { characterSet: "all", characters } : { characterSet: "ascii" }),
    render: settings.render, // "vector": outlines (polygons) or "bitmap": pixels
    style: settings.style, // "fill", or "stroke" (outlines, lineWidth wide)
    lineWidth: settings.lineWidth,
    spacing: settings.spacing, // "font": placed like canvas text, "centered" in their width
    // "decomposed": accented letters as letter + accent sprites drawn over it (far fewer sprites)
    diacritics: settings.diacritics,
    verticalMetrics: settings.verticalMetrics, // "font": every sheet from this font lines up
    monospace: settings.monospace, // every sprite as wide (clocks, counters)
    kerning: settings.kerning, // pairs like "AV" pulled closer: a small op between those sprites
    joining: settings.joining, // Arabic etc: a sprite per joined form, picked when drawing
  });
  const buildTime = performance.now() - startTime;
  setStatus("");
  const combining = sheet.sprites.filter((sprite) => sprite.combining).length;
  const kerningPairs = sheet.kerning ? Object.values(sheet.kerning).reduce((sum, pairs) => sum + Object.keys(pairs).length, 0) : 0;
  document.getElementById("fontHint").innerText =
    `${sheet.sprites.length} sprites` +
    (combining ? ` (${combining} of them accents, drawn over letters)` : "") +
    (kerningPairs ? `, ${kerningPairs} kerning pairs` : "") +
    `, line height ${sheet.metrics?.lineHeight ?? "-"}px · built in ${Math.round(buildTime)}ms`;
  return sheet;
};

const confirmReplace = () =>
  !state.isEdited || confirm("Replace the sheet? Your edits to its sprites will be lost.");
document.getElementById("newFromFont").addEventListener("click", async () => {
  if (!confirmReplace()) return;
  try {
    setSheet(await buildFontSheet(), "font");
  } catch (error) {
    console.error(error);
    setStatus(`couldn't make the sheet: ${error.message}`);
  }
});
document.getElementById("newBlank").addEventListener("click", () => {
  if (!confirmReplace()) return;
  setSheet(createBlankSheet(), "blank");
});
const createBlankSheet = () => ({
  name: sheetNameInput.value && sheetNameInput.value != "font" ? sheetNameInput.value : "custom",
  sprites: [createBlankSprite("sprite1")],
});
const createBlankSprite = (name) => ({
  name,
  width: 64,
  height: 64,
  commands: [
    { type: "selectFillColor", fillColorIndex: 13 },
    { type: "drawCircle", offsetX: 0, offsetY: 0, radius: 24 },
  ],
});

// THE SHEET

const sheetNameInput = document.getElementById("sheetName");
sheetNameInput.addEventListener("change", () => {
  if (!state.sheet || !sheetNameInput.value) return;
  state.sheet.name = sheetNameInput.value;
  onSheetChange();
});

/** a new sheet: from a font, or blank */
const setSheet = (sheet, source) => {
  state.sheet = sheet;
  state.source = source;
  state.isEdited = false;
  sheetNameInput.value = sheet.name;
  // select the first sprite that draws something
  selectSprite((sheet.sprites.find((sprite) => sprite.commands.length) ?? sheet.sprites[0])?.name);
  renderSpriteList();
  onSheetChange();
  textInput.dispatchEvent(new Event("input"));
};
/** the sheet changed: thumbnails, stats, the preview and the device */
const onSheetChange = () => {
  updateSheetStats();
  scheduleThumbnails();
  uploadToPreview();
  save();
};
const getSprite = (name) => state.sheet?.sprites.find((sprite) => sprite.name == name);

// STATS: the sheet's size as sent to the device (and compressed, as it's sent to devices that accept it)

const sheetStatsElement = document.getElementById("sheetStats");
const updateSheetStats = () => {
  if (!state.sheet) return;
  try {
    const bytes = new Uint8Array(preview.serializeSpriteSheet(state.sheet));
    const compressed = BW.compressLz4Frame(bytes).byteLength;
    const maxFileLength = device.isConnected ? device.maxFileLength : undefined;
    sheetStatsElement.innerText =
      `${state.sheet.sprites.length} sprites · ${(bytes.byteLength / 1024).toFixed(1)} KB` +
      ` (${(compressed / 1024).toFixed(1)} KB compressed)` +
      (maxFileLength ? ` · max ${(maxFileLength / 1024).toFixed(0)} KB` : "");
    sheetStatsElement.title =
      "The sheet as uploaded. Devices that accept compressed sprite sheets (eg the Frame) are sent it LZ4-compressed " +
      "when that's at least 10% smaller, and the size limit applies to what's sent.";
  } catch (error) {
    sheetStatsElement.innerText = `can't serialize the sheet: ${error.message}`;
  }
};

// SPRITE LIST
// Thumbnails: every sprite drawn once on a hidden display (the SDK's own drawing), then copied into its tile

const spritesElement = document.getElementById("sprites");
const spriteCountElement = document.getElementById("spriteCount");
const spriteFilterInput = document.getElementById("spriteFilter");
/** what a sprite's name looks like in a list: a space, an accent on its own... */
const displayName = (name) =>
  name == " "
    ? "space"
    : /^\p{M}+$/u.test(name)
      ? `◌${name}`
      : name.length == 1 && /\p{C}/u.test(name)
        ? `U+${name.codePointAt(0).toString(16).toUpperCase()}`
        : name;
/** @type {Map<string, HTMLCanvasElement>} */
const thumbnailCanvases = new Map();
const renderSpriteList = () => {
  spritesElement.innerHTML = "";
  thumbnailCanvases.clear();
  const sprites = state.sheet?.sprites ?? [];
  spriteCountElement.innerText = `${sprites.length}`;
  const filter = spriteFilterInput.value.trim().toLowerCase();
  for (const sprite of sprites) {
    if (filter && !sprite.name.toLowerCase().includes(filter) && !displayName(sprite.name).toLowerCase().includes(filter)) {
      continue;
    }
    const tile = document.createElement("div");
    tile.className = "spriteTile";
    tile.classList.toggle("selected", sprite.name == state.selectedSprite);
    tile.classList.toggle("combining", Boolean(sprite.combining));
    tile.dataset.name = sprite.name;
    tile.title = `${displayName(sprite.name)} · ${sprite.width}×${sprite.height} · ${sprite.commands.length} commands${
      sprite.combining ? " · combining (drawn over the previous sprite)" : ""
    }`;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    thumbnailCanvases.set(sprite.name, canvas);
    const label = document.createElement("span");
    label.innerText = displayName(sprite.name);
    tile.append(canvas, label);
    tile.addEventListener("click", () => selectSprite(sprite.name));
    spritesElement.append(tile);
  }
  scheduleThumbnails();
};
spriteFilterInput.addEventListener("input", renderSpriteList);

const thumbnailDisplay = new BW.DisplayCanvasHelper();
thumbnailDisplay.canvas = document.createElement("canvas");
let thumbnailTimeout;
let isRenderingThumbnails = false;
const scheduleThumbnails = () => {
  clearTimeout(thumbnailTimeout);
  thumbnailTimeout = setTimeout(renderThumbnails, 250);
};
const renderThumbnails = async () => {
  const sheet = state.sheet;
  if (!sheet || !sheet.sprites.length) return;
  if (isRenderingThumbnails) return scheduleThumbnails();
  isRenderingThumbnails = true;
  try {
    // every sprite in a grid cell, on one canvas, drawn in one frame
    const cell = Math.ceil(Math.max(...sheet.sprites.map((sprite) => Math.max(sprite.width, sprite.height)), 8)) + 2;
    const columns = Math.max(1, Math.floor(2048 / cell));
    const rows = Math.ceil(sheet.sprites.length / columns);
    const canvas = thumbnailDisplay.canvas;
    canvas.width = columns * cell;
    canvas.height = rows * cell;
    await thumbnailDisplay.uploadSpriteSheet(sheet);
    thumbnailDisplay.setDrawCallback(async (display) => {
      state.colors.forEach((color, index) => display.setColor(index, color));
      display.selectSpriteSheet(sheet.name);
      display.selectSpriteColors(spriteColorsAsPalette(display));
      display.selectFillColor(1);
      sheet.sprites.forEach((sprite, index) => {
        const x = (index % columns) * cell + cell / 2;
        const y = Math.floor(index / columns) * cell + cell / 2;
        display.drawSprite(x, y, sprite.name);
      });
    });
    await thumbnailDisplay.draw();
    sheet.sprites.forEach((sprite, index) => {
      const thumbnail = thumbnailCanvases.get(sprite.name);
      if (!thumbnail) return;
      thumbnail.width = Math.max(1, Math.ceil(sprite.width));
      thumbnail.height = Math.max(1, Math.ceil(sprite.height));
      const x = (index % columns) * cell + (cell - thumbnail.width) / 2;
      const y = Math.floor(index / columns) * cell + (cell - thumbnail.height) / 2;
      thumbnail.getContext("2d").drawImage(canvas, x, y, thumbnail.width, thumbnail.height, 0, 0, thumbnail.width, thumbnail.height);
    });
  } catch (error) {
    console.warn("thumbnails", error);
  } finally {
    isRenderingThumbnails = false;
  }
};
/** sprite color i -> color i: a sprite's colors as the palette's */
const spriteColorsAsPalette = (display) =>
  Array.from({ length: display.numberOfColors }, (_, index) => ({ spriteColorIndex: index, colorIndex: index }));

// ADD, DUPLICATE, DELETE

const uniqueName = (base) => {
  let index = 1;
  while (getSprite(`${base}${index}`)) index++;
  return `${base}${index}`;
};
document.getElementById("addSprite").addEventListener("click", () => {
  if (!state.sheet) setSheet(createBlankSheet(), "blank");
  else {
    const sprite = createBlankSprite(uniqueName("sprite"));
    state.sheet.sprites.push(sprite);
    markEdited();
    renderSpriteList();
    selectSprite(sprite.name);
    onSheetChange();
  }
});
document.getElementById("duplicateSprite").addEventListener("click", () => {
  const sprite = getSprite(state.selectedSprite);
  if (!sprite) return;
  commitEditor();
  const copy = { ...structuredClone(sprite), name: uniqueName(`${sprite.name}-`) };
  state.sheet.sprites.splice(state.sheet.sprites.indexOf(sprite) + 1, 0, copy);
  markEdited();
  renderSpriteList();
  selectSprite(copy.name);
  onSheetChange();
});
document.getElementById("deleteSprite").addEventListener("click", () => {
  const sprite = getSprite(state.selectedSprite);
  if (!sprite || state.sheet.sprites.length <= 1) return;
  const index = state.sheet.sprites.indexOf(sprite);
  state.sheet.sprites.splice(index, 1);
  markEdited();
  state.selectedSprite = undefined;
  renderSpriteList();
  selectSprite(state.sheet.sprites[Math.min(index, state.sheet.sprites.length - 1)].name);
  onSheetChange();
});
const markEdited = () => (state.isEdited = true);

// THE SPRITE EDITOR
// The selected sprite's commands as blocks, drawn inside the sprite (enlarged): 0, 0 is the sprite's center, and the
// blocks are the ones whose commands a sprite can have (BW.DisplaySpriteContextCommandTypes)

const allowedInSprite = (type) =>
  getBlockCommandTypes(type).every((commandType) => BW.DisplaySpriteContextCommandTypes.includes(commandType));
const getZoom = (sprite) => {
  const zoom = Math.min(560 / sprite.width, 340 / sprite.height, 12);
  return zoom >= 1 ? Math.floor(zoom * 4) / 4 : zoom;
};

const editorDisplay = new BW.DisplayCanvasHelper();
const undoButton = document.getElementById("undo");
const redoButton = document.getElementById("redo");
const editor = createSequenceEditor({
  container: document.getElementById("editor"),
  display: editorDisplay,
  blockFilter: allowedInSprite,
  wrap: () => {
    const sprite = getSprite(state.selectedSprite);
    if (!sprite) return {};
    const zoom = getZoom(sprite);
    return {
      before: [
        { type: "spriteScale", params: { x: zoom, y: zoom } },
        { type: "startSprite", params: { x: 320, y: 200, width: sprite.width, height: sprite.height } },
      ],
      after: [{ type: "endSprite", params: {} }],
    };
  },
  // new blocks around the sprite's center, sized to fit in it
  newBlockPlacement: () => {
    const sprite = getSprite(state.selectedSprite);
    return sprite && { center: { x: 0, y: 0 }, scale: Math.min(sprite.width / 400, sprite.height / 300) };
  },
  onChange: () => commitEditor(),
  onHistoryChange: ({ canUndo, canRedo }) => {
    undoButton.disabled = !canUndo;
    redoButton.disabled = !canRedo;
  },
  setStatus,
  sequenceHint: "the sprite's commands: 0, 0 is its center",
  layerHint:
    "Inside a sprite, shapes draw over each other. Colors go through the sprite colors when it's drawn (here, as the " +
    "palette's). The sprite inherits the fill and line colors it's drawn with: font glyphs draw in the fill color.",
});
window.editor = editor;
undoButton.addEventListener("click", editor.undo);
redoButton.addEventListener("click", editor.redo);

/** the editor's blocks (and palette) back into the selected sprite */
const commitEditor = () => {
  const sprite = getSprite(state.selectedSprite);
  if (!sprite) return;
  const commands = editor.getCommands();
  const colorsChanged =
    JSON.stringify(editor.doc.colors) != JSON.stringify(state.colors) ||
    JSON.stringify(editor.doc.opacities) != JSON.stringify(state.opacities);
  if (colorsChanged) {
    state.colors = [...editor.doc.colors];
    state.opacities = [...editor.doc.opacities];
  }
  if (JSON.stringify(commands) != JSON.stringify(sprite.commands)) {
    sprite.commands = commands;
    markEdited();
    onSheetChange();
  } else if (colorsChanged) {
    onSheetChange();
  }
};

const spriteNameInput = document.getElementById("spriteName");
const spriteWidthInput = document.getElementById("spriteWidth");
const spriteHeightInput = document.getElementById("spriteHeight");
const spriteCombiningInput = document.getElementById("spriteCombining");
const spriteInfoElement = document.getElementById("spriteInfo");
const selectSprite = (name) => {
  if (name != state.selectedSprite) commitEditor();
  state.selectedSprite = name;
  const sprite = getSprite(name);
  for (const tile of spritesElement.children) tile.classList.toggle("selected", tile.dataset.name == name);
  spritesElement.querySelector(".spriteTile.selected")?.scrollIntoView({ block: "nearest" });
  spriteNameInput.value = sprite?.name ?? "";
  spriteWidthInput.value = sprite?.width ?? "";
  spriteHeightInput.value = sprite?.height ?? "";
  spriteCombiningInput.checked = Boolean(sprite?.combining);
  updateSpriteInfo();
  editor.load(
    {
      colors: state.colors,
      opacities: state.opacities,
      blocks: sprite ? commandsToBlocks(sprite.commands, editor.createBlock) : [],
    },
    { resetHistory: true },
  );
  save();
};
const updateSpriteInfo = () => {
  const sprite = getSprite(state.selectedSprite);
  if (!sprite) return (spriteInfoElement.innerText = "");
  const zoom = getZoom(sprite);
  spriteInfoElement.innerText = `shown at ${Number(zoom.toFixed(2))}×` + (sprite.combining ? " · drawn over the previous sprite" : "");
};
spriteNameInput.addEventListener("change", () => {
  const sprite = getSprite(state.selectedSprite);
  const name = spriteNameInput.value;
  if (!sprite || !name || name == sprite.name) return;
  if (getSprite(name)) {
    setStatus(`there's already a sprite named "${name}"`);
    spriteNameInput.value = sprite.name;
    return;
  }
  sprite.name = name;
  state.selectedSprite = name;
  markEdited();
  renderSpriteList();
  onSheetChange();
});
for (const [input, key] of [
  [spriteWidthInput, "width"],
  [spriteHeightInput, "height"],
]) {
  input.addEventListener("change", () => {
    const sprite = getSprite(state.selectedSprite);
    if (!sprite || !(input.valueAsNumber > 0)) return;
    sprite[key] = Math.round(input.valueAsNumber);
    markEdited();
    updateSpriteInfo();
    editor.changed(); // (the sprite it's drawn in changed)
    renderSpriteList();
    onSheetChange();
  });
}
spriteCombiningInput.addEventListener("input", () => {
  const sprite = getSprite(state.selectedSprite);
  if (!sprite) return;
  if (spriteCombiningInput.checked) sprite.combining = true;
  else delete sprite.combining;
  markEdited();
  updateSpriteInfo();
  renderSpriteList();
  onSheetChange();
});

// PREVIEW
// Text drawn with the sheet (or every sprite), on a display that forwards to the connected device

const preview = new BW.DisplayCanvasHelper();
preview.canvas = document.getElementById("preview");
window.preview = preview;

BW.DeviceManager.addEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  if (device.isDisplayAvailable) {
    preview.device = device;
    uploadToPreview(true);
    updateSheetStats();
  }
});

const uploadButton = document.getElementById("upload");
const uploadProgress = document.getElementById("uploadProgress");
const autoUploadInput = document.getElementById("autoUpload");
preview.addEventListener("deviceSpriteSheetUploadStart", () => {
  uploadProgress.hidden = false;
  uploadProgress.value = 0;
});
preview.addEventListener("deviceSpriteSheetUploadProgress", (event) => (uploadProgress.value = event.message.progress));
preview.addEventListener("deviceSpriteSheetUploadComplete", () => (uploadProgress.hidden = true));

/** the sheet as last uploaded to the preview: what it draws with (the device may not have the latest edits yet) */
let previewSheet;
let uploadTimeout;
let isUploading = false;
let uploadAgain = false;
/**
 * the sheet to the preview display: kept there to draw with, and sent to the device if one's connected (after a pause
 * when editing, since an upload takes a moment)
 */
const uploadToPreview = (now = false) => {
  clearTimeout(uploadTimeout);
  const toDevice = preview.device?.isConnected;
  if (toDevice && !autoUploadInput.checked && !now) {
    uploadButton.classList.add("pending");
    return;
  }
  uploadTimeout = setTimeout(upload, toDevice && !now ? 1000 : 0);
};
const upload = async () => {
  if (!state.sheet) return;
  if (isUploading) {
    uploadAgain = true;
    return;
  }
  isUploading = true;
  try {
    do {
      uploadAgain = false;
      const sheet = structuredClone(state.sheet);
      await preview.uploadSpriteSheet(sheet);
      previewSheet = sheet;
    } while (uploadAgain);
    uploadButton.classList.remove("pending");
    requestPreview();
  } catch (error) {
    console.error(error);
    setStatus(`couldn't upload: ${error.message}`);
  } finally {
    isUploading = false;
  }
};
uploadButton.addEventListener("click", () => uploadToPreview(true));

// PREVIEW SETTINGS

const textInput = document.getElementById("text");
const sampleSelect = document.getElementById("sample");
for (const [key, { label }] of Object.entries(characterPresets)) sampleSelect.add(new Option(label, key));
sampleSelect.addEventListener("input", () => {
  const preset = characterPresets[sampleSelect.value];
  textInput.value = preset.sample;
  setPreviewDirection(preset);
  requestPreview();
  save();
});
/** right-to-left scripts: characters run leftwards, lines aligned to the right */
const setPreviewDirection = (preset) => {
  document.getElementById("direction").value = preset.rtl ? "left" : "right";
  document.getElementById("lineAlignment").value = preset.rtl ? "end" : "start";
};

const previewSettingIds = [
  "textColor",
  "textScale",
  "textRotation",
  "wrapWidth",
  "lineHeight",
  "letterSpacing",
  "lineSpacing",
  "direction",
  "lineDirection",
  "lineAlignment",
  "placement",
  "useKerning",
];
const getPreviewSettings = () => ({
  mode: document.querySelector('[name="previewMode"]:checked').value,
  text: textInput.value,
  sample: sampleSelect.value,
  ...Object.fromEntries(
    previewSettingIds.map((id) => {
      const input = document.getElementById(id);
      return [id, input.type == "checkbox" ? input.checked : input.type == "number" ? input.valueAsNumber : input.value];
    }),
  ),
});
const setPreviewSettings = (settings) => {
  if (!settings) return;
  document.querySelector(`[name="previewMode"][value="${settings.mode ?? "text"}"]`).checked = true;
  textInput.value = settings.text ?? textInput.value;
  sampleSelect.value = settings.sample ?? "ascii";
  for (const id of previewSettingIds) {
    const input = document.getElementById(id);
    if (settings[id] == undefined || Number.isNaN(settings[id])) continue;
    if (input.type == "checkbox") input.checked = settings[id];
    else input.value = settings[id];
  }
};
for (const element of document.querySelectorAll(".previewControls input, .previewControls select, .previewControls textarea")) {
  element.addEventListener("input", () => {
    requestPreview();
    save();
  });
}

// DRAWING THE PREVIEW

const textStatsElement = document.getElementById("textStats");
const previewStatsElement = document.getElementById("previewStats");
/** the text color: drawn as palette color 1 in the preview (the glyphs' fill color, through sprite color 1) */
const textColorIndex = 1;
let missingCharacters = new Set();

preview.setDrawCallback(async (display) => {
  try {
    await drawPreview(display);
  } catch (error) {
    console.error(error);
    setStatus(`couldn't draw the preview: ${error.message}`);
  }
});
const drawPreview = async (display) => {
  const sheet = previewSheet;
  if (!sheet || !display.spriteSheets[sheet.name]) return;
  const settings = getPreviewSettings();
  state.colors.forEach((color, index) => display.setColor(index, color));
  state.opacities.forEach((opacity, index) => display.setColorOpacity(index, opacity));
  if (settings.mode == "text") display.setColor(textColorIndex, settings.textColor);

  const lineHeight = sheet.metrics?.lineHeight ?? Math.max(...sheet.sprites.map((sprite) => sprite.height));
  display.setSpritesLineHeight(Math.max(1, Math.round(lineHeight * settings.lineHeight)));
  display.setSpritesSpacing(settings.letterSpacing);
  display.setSpritesLineSpacing(settings.lineSpacing);
  display.setSpritesDirection(settings.direction);
  display.setSpritesLineDirection(settings.lineDirection);
  display.setSpritesLineAlignment(settings.lineAlignment);
  // placed by its top-left corner, or its center
  const centered = settings.placement == "center";
  display.setHorizontalAlignment(centered ? "center" : "start");
  display.setVerticalAlignment(centered ? "center" : "start");
  display.setRotation(settings.textRotation);
  display.setSpriteScale(settings.textScale);
  // the sprites' colors as the palette's: a glyph's fill color 1 is color 1 (the text color)
  display.selectSpriteColors(spriteColorsAsPalette(display));
  display.selectFillColor(textColorIndex);

  const x = centered ? display.width / 2 : 16;
  const y = centered ? display.height / 2 : 16;
  const maxLineBreadth = settings.wrapWidth > 0 ? settings.wrapWidth : Infinity;
  let spriteLines;
  if (settings.mode == "text") {
    // kerning comes from the sheet: without it, the same sheet minus its kerning table
    const sheets = { [sheet.name]: settings.useKerning ? sheet : { ...sheet, kerning: undefined } };
    const missing = new Set();
    spriteLines = BW.stringToSpriteLines(settings.text, sheets, display.contextState, false, maxLineBreadth, undefined, (character) =>
      missing.add(character),
    );
    missingCharacters = missing;
    updateTextStats(spriteLines);
  } else {
    // every sprite (but accents, which draw over the one before), wrapped
    const names = sheet.sprites.filter((sprite) => !sprite.combining).map((sprite) => sprite.name);
    spriteLines = wrapSpriteNames(sheet, names, maxLineBreadth / settings.textScale, settings.letterSpacing);
    missingCharacters = new Set();
    textStatsElement.innerText = `${names.length} sprites` + (names.length < sheet.sprites.length ? ` (accents left out)` : "");
  }
  if (spriteLines.length && spriteLines.some((line) => line.some((subLine) => subLine.spriteNames.length))) {
    await display.drawSprites(x, y, spriteLines);
  }
};
/** sprite names in lines no wider than maxBreadth */
const wrapSpriteNames = (sheet, names, maxBreadth, spacing) => {
  const lines = [];
  let line = [];
  let breadth = 0;
  for (const name of names) {
    const width = sheet.sprites.find((sprite) => sprite.name == name).width + spacing;
    if (line.length && breadth + width > maxBreadth) {
      lines.push(line);
      line = [];
      breadth = 0;
    }
    line.push(name);
    breadth += width;
  }
  if (line.length) lines.push(line);
  return lines.map((spriteNames) => [{ spriteSheetName: sheet.name, spriteNames }]);
};
/** how many sprites the text took, the positioning ops (kerning, accents), and what's missing */
const updateTextStats = (spriteLines) => {
  const entries = spriteLines.flat().flatMap((subLine) => subLine.spriteNames);
  const ops = entries.filter((entry) => typeof entry != "string").length;
  const characters = [...textInput.value.replace(/\n/g, "")].length;
  const parts = [
    `${characters} characters → ${entries.length - ops} sprites${ops ? ` + ${ops} positioning ops (kerning, accents)` : ""}`,
    `${spriteLines.length} line${spriteLines.length == 1 ? "" : "s"}`,
  ];
  textStatsElement.innerText = parts.join(" · ");
  if (missingCharacters.size) {
    const missing = document.createElement("span");
    missing.className = "missing";
    missing.innerText = ` · not in the sheet: ${[...missingCharacters].map(displayName).join(" ")} `;
    textStatsElement.append(missing);
    if (state.source == "font") {
      const addButton = document.createElement("button");
      addButton.innerText = "add them";
      addButton.title = "make the sheet again from the font, with these characters too";
      addButton.addEventListener("click", addMissingCharacters);
      textStatsElement.append(addButton);
    }
  }
};
const addMissingCharacters = async () => {
  if (!confirmReplace()) return;
  const characters = charactersInput.value || ascii;
  charactersInput.value = characters + [...missingCharacters].filter((character) => !characters.includes(character)).join("");
  characterPresetSelect.value = "custom";
  try {
    setSheet(await buildFontSheet(), "font");
  } catch (error) {
    setStatus(`couldn't make the sheet: ${error.message}`);
  }
};
preview.addEventListener("ready", (event) => {
  const { drawTime, isSimulated } = event.message;
  previewStatsElement.innerText = `${isSimulated ? "~" : ""}${Math.round(drawTime)}ms to draw${isSimulated ? " (estimated)" : " on the device"}`;
});

let previewRequested = false;
const requestPreview = () => {
  if (previewRequested) return;
  previewRequested = true;
  requestAnimationFrame(() => {
    previewRequested = false;
    preview.draw();
  });
};

// KEEP THE PREVIEW IN STEP WITH THE EDITOR
// (the editor tells the page about changes at most every 300ms: commitEditor)

// START
// The last session, or a sheet from Roboto's ASCII characters

const start = async () => {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch {}
  setFontSettings(saved?.font ?? { preset: "ascii", family: "Roboto" });
  if (!saved?.font) characterPresetSelect.dispatchEvent(new Event("input"));
  setPreviewSettings(saved?.preview);
  if (!textInput.value) textInput.value = characterPresets[sampleSelect.value]?.sample ?? characterPresets.ascii.sample;
  if (saved?.colors) state.colors = saved.colors;
  if (saved?.opacities) state.opacities = saved.opacities;
  if (saved?.sheet) {
    state.sheet = saved.sheet;
    state.source = saved.source ?? "blank";
    sheetNameInput.value = saved.sheet.name;
    renderSpriteList();
    selectSprite(getSprite(saved.selectedSprite) ? saved.selectedSprite : saved.sheet.sprites[0]?.name);
    state.isEdited = saved.isEdited ?? false;
    onSheetChange();
    return;
  }
  try {
    sheetNameInput.value = "font";
    setSheet(await buildFontSheet(), "font");
  } catch (error) {
    console.error(error);
    setStatus(`couldn't load the font (${error.message}): starting with a blank sheet`);
    setSheet(createBlankSheet(), "blank");
  }
};
start();

window.spritesheet = { state, editor, preview, selectSprite, setSheet, buildFontSheet };
