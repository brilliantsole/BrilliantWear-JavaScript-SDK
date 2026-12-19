import * as BW from "brilliantwear";
import {
  blockTypes,
  categories,
  walkSequence,
  getDepths,
  hitTest,
  childFrame,
  blocksToCommands,
  commandsToBlocks,
} from "./blocks.js";
export { blockTypes, categories, blocksToCommands, commandsToBlocks, getBlockCommandTypes } from "./blocks.js";

// A sequence editor for the display: a palette of blocks (one or a few display context commands each), the sequence
// they make (reorder, hide, edit inline), the display drawing it (redrawn on every change), with shapes selected, moved
// and reshaped on the canvas, and the SDK's context state after each block. Used by display-playground (a whole
// frame) and display-spritesheet-new (a sprite's commands, drawn inside the sprite).

const template = `
  <section class="palettePanel">
    <h2>Blocks</h2>
    <p class="hint">Click or drag a block into the sequence.</p>
    <div data-part="blockPalette"></div>
  </section>
  <section class="sequencePanel">
    <h2>Sequence <span class="hint" data-part="sequenceHint">runs top to bottom, every frame</span></h2>
    <div data-part="sequence" class="sequence"></div>
    <p data-part="emptyHint" class="hint" hidden>Empty: add a block from the palette.</p>
  </section>
  <section class="displayPanel">
    <div data-part="before"></div>
    <div class="stage" data-part="stage">
      <canvas data-part="display" width="640" height="400"></canvas>
      <canvas data-part="overlay" class="overlay" width="640" height="400"></canvas>
    </div>
    <div class="stageInfo">
      <span data-part="cursor"></span>
      <span data-part="stats"></span>
    </div>
    <p class="hint">
      Click a shape to select it, drag it to move it, and drag its handles to resize or reshape it. Arrow keys nudge
      (Shift: 10px), Delete removes, Ctrl/Cmd+D duplicates, H hides.
    </p>
    <p class="hint" data-part="layerHint">
      Like on the device, each shape is drawn as a rectangle (dotted, when selected) that replaces what was under it:
      with color 0, or the background color with "fill background" on. To layer shapes over each other, put them
      between "start sprite" and "end sprite".
    </p>
    <div data-part="middle"></div>
    <div data-part="colorsSection">
      <h2>Colors <span class="hint">color 0 is the background · sliders: opacity</span></h2>
      <div data-part="colors" class="colors"></div>
    </div>
    <p data-part="status" class="hint"></p>
    <h2>Style <span class="hint" data-part="styleTitle"></span></h2>
    <label class="hint"><input type="checkbox" data-part="showAllStyle" /> also show what's still the default</label>
    <table data-part="style" class="style"></table>
  </section>
  <div data-part="colorPopover" class="colorPopover" hidden></div>
`;

/**
 * @param {object} options
 * @param {HTMLElement} options.container where the editor builds itself
 * @param {BW.DisplayCanvas} options.display draws the sequence (the editor sets its canvas and draw callback)
 * @param {(type: string) => boolean} [options.blockFilter] which blocks are offered (default: all)
 * @param {() => { before?: {type, params}[], after?: {type, params}[] }} [options.wrap] blocks run around the
 * sequence, not shown or edited (eg the sprite a sprite's commands are drawn in)
 * @param {(doc) => void} [options.onChange] after changes (at most every 300ms), eg to save
 * @param {({ canUndo, canRedo }) => void} [options.onHistoryChange]
 * @param {(text: string) => void} [options.setStatus]
 * @param {boolean} [options.showColors] the colors panel (default true)
 * @param {string} [options.sequenceHint] under the sequence's title
 */
export function createSequenceEditor(options) {
  const root = options.container;
  root.classList.add("displayEditor");
  root.innerHTML = template;
  const part = (name) => root.querySelector(`[data-part="${name}"]`);
  const display = options.display;
  display.canvas = part("display");
  if (options.showColors === false) part("colorsSection").hidden = true;
  if (options.sequenceHint) part("sequenceHint").innerText = options.sequenceHint;
  if (options.layerHint !== undefined) part("layerHint").innerText = options.layerHint;
  const setStatus = options.setStatus ?? ((text) => (part("status").innerText = text));

  // THE DOCUMENT
  // { colors: ["#rrggbb", ...16], opacities: [0-1, ...16], blocks: [{ id, type, enabled, params }] }

  let nextId = 1;
  const createBlock = (type, params) => ({
    id: `b${nextId++}`,
    type,
    enabled: true,
    params: { ...Object.fromEntries(blockTypes[type].params.map((param) => [param.name, structuredClone(param.value)])), ...params },
  });
  /** ids are only unique within the page: reassign them on load */
  const loadDocument = (newDoc, { resetHistory = false } = {}) => {
    if (resetHistory) {
      undoStack.length = 0;
      redoStack.length = 0;
    }
    doc = {
      colors: [...newDoc.colors],
      opacities: newDoc.colors.map((_, index) => newDoc.opacities?.[index] ?? 1),
      blocks: newDoc.blocks
        .filter((block) => blockTypes[block.type])
        .map((block) => ({
          ...createBlock(block.type, structuredClone(block.params)),
          enabled: block.enabled ?? true,
        })),
    };
    selectedId = undefined;
    onStructureChange();
    if (doc.blocks.some((block) => block.type == "text")) loadFont();
  };

  let doc;
  /** @type {string | undefined} */
  let selectedId;
  const getBlock = (id) => doc.blocks.find((block) => block.id == id);
  /**
   * Blocks run around the sequence without being part of it (options.wrap), eg a sprite the sequence draws inside of.
   * Their ids start with "wrap"
   */
  const getWrapBlocks = () => {
    const { before = [], after = [] } = options.wrap?.() ?? {};
    const toBlock = ({ type, params }, index, where) => ({
      id: `wrap-${where}-${index}`,
      type,
      enabled: true,
      params: {
        ...Object.fromEntries(blockTypes[type].params.map((param) => [param.name, structuredClone(param.value)])),
        ...params,
      },
    });
    return {
      before: before.map((block, index) => toBlock(block, index, "before")),
      after: after.map((block, index) => toBlock(block, index, "after")),
    };
  };
  /** the wrap blocks and the sequence's, in the order they run */
  const getAllBlocks = () => {
    const { before, after } = getWrapBlocks();
    return [...before, ...doc.blocks, ...after];
  };
  const isWrapBlock = (id) => String(id).startsWith("wrap-");
  const getIndex = (id) => doc.blocks.findIndex((block) => block.id == id);

  // UNDO
  // A snapshot before each change. Repeated changes to the same thing (typing, dragging) share one snapshot.

  const undoStack = [];
  const redoStack = [];
  let lastCheckpoint = { key: undefined, time: 0 };
  /** call before changing the document. `key`: changes with the same key within a second are one undo step */
  const checkpoint = (key) => {
    const now = Date.now();
    if (key && key == lastCheckpoint.key && now - lastCheckpoint.time < 1000) {
      lastCheckpoint.time = now;
      return;
    }
    undoStack.push(JSON.stringify(doc));
    if (undoStack.length > 300) undoStack.shift();
    redoStack.length = 0;
    lastCheckpoint = { key, time: now };
    updateUndoButtons();
  };
  const restoreSnapshot = (from, to) => {
    if (!from.length) return;
    to.push(JSON.stringify(doc));
    const selectedIndex = getIndex(selectedId);
    loadDocument(JSON.parse(from.pop()));
    selectedId = doc.blocks[selectedIndex]?.id;
    lastCheckpoint = { key: undefined, time: 0 };
    onStructureChange();
  };
  const undo = () => restoreSnapshot(undoStack, redoStack);
  const redo = () => restoreSnapshot(redoStack, undoStack);
  const updateUndoButtons = () => {
    options.onHistoryChange?.({ canUndo: undoStack.length > 0, canRedo: redoStack.length > 0 });
  };

  // CHANGES

  let saveTimeout;
  /** tells the page (eg to save it), at most every 300ms */
  const save = () => {
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => options.onChange?.(doc), 300);
  };
  /** a value changed: redraw, update the canvas overlay */
  const onValueChange = () => {
    save();
    updateGeometry();
    requestDraw();
  };
  /** blocks were added, removed, reordered or enabled/disabled: also rebuild the list */
  const onStructureChange = () => {
    renderSequence();
    renderColors();
    onValueChange();
    updateUndoButtons();
  };

  // TEXT
  // Text blocks draw with one font, turned into a sprite sheet (ASCII at 32px) and uploaded once. The scale param scales
  // it on the display.

  const fontSize = 32;
  let fontSheet;
  let fontLoading;
  const loadFont = () => {
    fontLoading ??= (async () => {
      setStatus("loading font for text blocks");
      try {
        // just the characters the sheet holds (printable ASCII): Google then sends one font file with all of them.
        // Without text=, its CSS lists a file per subset (Cyrillic first, Latin last), so the first URL has no ASCII
        const characters = String.fromCharCode(...Array.from({ length: 95 }, (_, i) => 32 + i));
        const css = await (
          await fetch(`https://fonts.googleapis.com/css2?family=Roboto:wght@500&text=${encodeURIComponent(characters)}`)
        ).text();
        const fontUrl = css.match(/url\((https:[^)]+)\)/)?.[1];
        if (!fontUrl) throw new Error("no font in Google Fonts' reply");
        const font = await BW.parseFont(fontUrl);
        const sheet = await BW.fontToSpriteSheet(font, { fontSize, name: "font" });
        await display.uploadSpriteSheet(sheet);
        await shadowDisplay.uploadSpriteSheet(sheet);
        fontSheet = sheet;
        setStatus("");
        updateGeometry();
        requestDraw();
      } catch (error) {
        console.error(error);
        setStatus(`couldn't load the font for text blocks (${error.message})`);
        fontLoading = undefined;
      }
    })();
    return fontLoading;
  };
  const measureText = (string, scale) => {
    const lines = String(string).split("\n");
    const lineHeight = fontSheet?.metrics?.lineHeight ?? fontSize * 1.2;
    const widthOf = (line) =>
      [...line].reduce(
        (width, character) =>
          width + (fontSheet?.sprites.find((sprite) => sprite.name == character)?.width ?? fontSize * 0.55),
        0,
      );
    return {
      width: Math.max(1, ...lines.map(widthOf)) * scale,
      height: lineHeight * lines.length * scale,
    };
  };

  // DRAWING
  // Every frame runs the whole sequence: a fresh style, the colors, then each enabled block.

  /** @type {Map<string, string>} block id -> error */
  let errors = new Map();
  let numberOfCalls = 0;

  const clampColor = (index) => Math.max(0, Math.min(display.numberOfColors - 1, index));
  /** the context commands a block makes, with color params kept to the display's colors */
  const getCommands = (block) => {
    const type = blockTypes[block.type];
    const params = { ...block.params };
    for (const param of type.params) {
      if (param.kind == "color") params[param.name] = clampColor(params[param.name]);
    }
    return { params, commands: type.commands(params, { numberOfColors: display.numberOfColors }) };
  };

  /**
   * Runs the whole sequence on a display (the real one, or the hidden one used to record the style around each block).
   * Each frame starts from the default style; a sprite or saved style left open at the end is closed.
   * @param {(block, before) => void} [onBlock] called after each block with its outcome
   */
  const runSequence = async (target, onBlock) => {
    const newErrors = new Map();
    let numberOfCommands = 0;
    // the default style. ("reset style" alone keeps the fill, line and background colors, here and on the device)
    for (const command of frameStartCommands()) await runCommand(target, command);
    const openSprites = [];
    const openSaves = [];
    for (const block of getAllBlocks()) {
      const before = onBlock && structuredClone(target.contextState);
      let ok = true;
      if (block.enabled) {
        try {
          numberOfCommands += await runBlock(target, block);
        } catch (error) {
          ok = false;
          newErrors.set(block.id, error.message);
        }
        if (block.type == "startSprite" && ok) openSprites.push(block);
        if (block.type == "endSprite" && ok) openSprites.pop();
        if (block.type == "saveContext" && ok) openSaves.push(block);
        if (block.type == "restoreContext" && ok) openSaves.pop();
      }
      onBlock?.(block, { before, after: structuredClone(target.contextState), ok });
    }
    for (const block of openSprites.reverse()) {
      newErrors.set(block.id, `no "end sprite" after it: ended at the end of the sequence`);
      try {
        await target.endSprite();
      } catch {}
    }
    for (const block of openSaves.reverse()) {
      newErrors.set(block.id, `no "restore style" after it: restored at the end of the sequence`);
      await target.restoreContext();
    }
    return { errors: newErrors, numberOfCommands };
  };
  // Commands that can't be split (a polygon, a curve) have to fit in one Bluetooth message. With a device connected the
  // SDK throws (shown as the block's error); without one, warn with the Frame's limit
  const frameMaxCommandLength = 237; // the Frame's 247-byte MTU, less the message headers
  /** @type {Map<string, string>} block id -> warning */
  let warnings = new Map();
  const unsplittableCommandTypes = ["drawPolygon", "drawQuadraticBezierCurve", "drawCubicBezierCurve"];
  const getSizeWarnings = () => {
    const newWarnings = new Map();
    if (display.maxContextCommandLength != undefined) return newWarnings; // (connected: errors instead)
    for (const block of doc.blocks) {
      if (!block.enabled) continue;
      for (const command of getCommands(block).commands) {
        if (!unsplittableCommandTypes.includes(command.type)) continue;
        const length = display.getContextCommandLength(command);
        if (length > frameMaxCommandLength) {
          newWarnings.set(
            block.id,
            `too large to send to the Frame (${length} bytes, max ${frameMaxCommandLength}): use fewer points, or keep ` +
              `them within -128 to 127 (inside a sprite) so they take half the space`,
          );
        }
      }
    }
    return newWarnings;
  };
  /** what each frame starts with */
  const frameStartCommands = () => [
    { type: "clearContext" },
    { type: "selectFillColor", fillColorIndex: defaultStyle.fillColorIndex },
    { type: "selectLineColor", lineColorIndex: defaultStyle.lineColorIndex },
    { type: "selectBackgroundColor", backgroundColorIndex: defaultStyle.backgroundColorIndex },
  ];
  /**
   * runs a context command with the SDK's runContextCommand. Save and restore style aren't context commands (there's
   * no such command: the SDK keeps saved styles itself, and restoring one sends what changed): they're called directly
   */
  const runCommand = async (target, command) => {
    if (command.type == "saveContext" || command.type == "restoreContext") {
      await target[command.type]();
    } else {
      await target.runContextCommand(command);
    }
  };
  /** runs one block, returning how many display commands it made */
  const runBlock = async (target, block) => {
    const { params, commands } = getCommands(block);
    if (block.type == "text") {
      await drawText(target, params);
    } else {
      for (const command of commands) await runCommand(target, command);
    }
    return commands.length;
  };

  display.setDrawCallback(async (display) => {
    doc.colors.slice(0, display.numberOfColors).forEach((color, index) => {
      display.setColor(index, color);
      display.setColorOpacity(index, doc.opacities[index]);
    });
    const result = await runSequence(display);
    numberOfCalls = result.numberOfCommands;
    errors = result.errors;
    warnings = getSizeWarnings();
    showErrors();
  });
  /** text, between save and restore style so its sprite color, scale and line height don't leak to later blocks */
  const drawText = async (display, params) => {
    if (!fontSheet || !display.spriteSheets[fontSheet.name]) {
      loadFont();
      return;
    }
    await display.saveContext();
    try {
      if (display.contextState.spritesLineHeight == 0) {
        await display.setSpritesLineHeight(fontSheet.metrics.lineHeight); // (0, the default: the font's)
      }
      // the glyphs draw with the fill color (sprites keep the fill, line and background colors), which goes through
      // the sprite colors: fill color 1, and sprite color 1 -> the text color
      await display.selectFillColor(1);
      await display.selectSpriteColor(1, params.color);
      // the glyphs' holes (their color 0) draw in the background color, and with highlight it fills the text's box
      await display.selectSpriteColor(0, params.background ?? 0);
      if (params.highlight) {
        await display.selectBackgroundColor(params.background ?? 0);
        await display.setFillBackground(true);
      }
      await display.setSpriteScale(params.scale);
      const spriteLines = BW.textToSpriteLines(String(params.text), { [fontSheet.name]: fontSheet }, display.contextState);
      await display.drawSprites(params.x, params.y, spriteLines);
    } finally {
      await display.restoreContext();
    }
  };

  // THE STYLE AROUND EACH BLOCK
  // The sequence also runs on a hidden display, recording the SDK's context state before and after each block. The canvas
  // overlay places shapes with it, and the style panel shows it.

  const shadowDisplay = new BW.DisplayCanvas();
  /** the SDK's default context state (a new display's) */
  const defaultStyle = structuredClone(shadowDisplay.contextState);
  shadowDisplay.canvas = Object.assign(document.createElement("canvas"), { width: 640, height: 400 });
  /** @type {Map<string, { before, after, ok }>} */
  let states = new Map();
  let isSimulating = false;
  let simulateAgain = false;
  const simulate = async () => {
    if (isSimulating) {
      simulateAgain = true;
      return;
    }
    isSimulating = true;
    do {
      simulateAgain = false;
      if (shadowDisplay.numberOfColors != display.numberOfColors) {
        shadowDisplay.numberOfColors = display.numberOfColors;
      }
      if (shadowDisplay.canvas.width != display.width || shadowDisplay.canvas.height != display.height) {
        shadowDisplay.canvas.width = display.width;
        shadowDisplay.canvas.height = display.height;
      }
      await shadowDisplay.clear();
      const newStates = new Map();
      try {
        await runSequence(shadowDisplay, (block, state) => newStates.set(block.id, state));
      } catch (error) {
        console.warn("simulating", error);
      }
      states = newStates;
    } while (simulateAgain);
    isSimulating = false;
  };

  let drawRequested = false;
  const requestDraw = () => {
    if (drawRequested) return;
    drawRequested = true;
    requestAnimationFrame(() => {
      drawRequested = false;
      display.draw(); // (if a frame is still drawing, the display draws again once it's done)
    });
  };

  // STATS

  const statsElement = part("stats");
  display.addEventListener("ready", (event) => {
    const { drawTime, isSimulated } = event.message;
    statsElement.innerText = `${doc.blocks.length} blocks · ${numberOfCalls} commands · ${
      isSimulated ? "~" : ""
    }${Math.round(drawTime)}ms to draw${isSimulated ? " (estimated)" : ""}`;
  });

  // BLOCK PALETTE

  const blockPaletteElement = part("blockPalette");
  /** the blocks offered: not hidden ones, and only those options.blockFilter allows (eg commands allowed in a sprite) */
  const isOffered = (type) => !blockTypes[type].hidden && (options.blockFilter?.(type) ?? true);
  for (const [category, title] of Object.entries(categories)) {
    const offered = Object.keys(blockTypes).filter((type) => blockTypes[type].category == category && isOffered(type));
    if (!offered.length) continue;
    const heading = document.createElement("h3");
    heading.innerText = title;
    blockPaletteElement.append(heading);
    for (const [type, { label }] of Object.entries(blockTypes)) {
      if (!offered.includes(type)) continue;
      // (a div, not a <button>: buttons can't be dragged in every browser)
      const button = document.createElement("div");
      button.className = `paletteBlock cat-${category}`;
      button.innerText = label;
      button.role = "button";
      button.tabIndex = 0;
      button.draggable = true;
      button.addEventListener("click", () => addBlock(type));
      button.addEventListener("keydown", (event) => {
        if (event.key == "Enter" || event.key == " ") {
          event.preventDefault();
          addBlock(type);
        }
      });
      button.addEventListener("dragstart", (event) => {
        event.dataTransfer.setData("application/x-block-type", type);
        event.dataTransfer.effectAllowed = "copy";
      });
      blockPaletteElement.append(button);
    }
  }

  /** a new block after the selected one (or at the end), nudged so it doesn't sit exactly on the last one */
  const addBlock = (type, index) => {
    checkpoint();
    const block = createBlock(type);
    const nudge = (doc.blocks.filter((other) => other.type == type).length * 20) % 160;
    for (const key of ["x", "y"]) if (key in block.params) block.params[key] += nudge;
    if (block.params.points) block.params.points = block.params.points.map(({ x, y }) => ({ x: x + nudge, y: y + nudge }));
    placeNewBlock(block);
    if (index == undefined) {
      const selectedIndex = getIndex(selectedId);
      index = selectedIndex >= 0 ? selectedIndex + 1 : doc.blocks.length;
    }
    doc.blocks.splice(index, 0, block);
    selectedId = block.id;
    if (type == "text") loadFont();
    onStructureChange();
    scrollToSelected();
  };
  /**
   * The blocks' defaults are made for the 640×400 display: options.newBlockPlacement() ({ center, scale }) moves and
   * scales a new block's position, sizes and points there instead (eg around a sprite's center, to fit in it)
   */
  const placeNewBlock = (block) => {
    const placement = options.newBlockPlacement?.();
    if (!placement) return;
    const { center, scale } = placement;
    const place = (value, axis) => Math.round((value - (axis == "x" ? 320 : 200)) * scale + center[axis]);
    for (const param of blockTypes[block.type].params) {
      const value = block.params[param.name];
      if (param.axis) block.params[param.name] = place(value, param.axis);
      else if (param.isSize) block.params[param.name] = Math.max(1, Math.round(value * scale));
      else if (param.kind == "points") {
        block.params[param.name] = value.map(({ x, y }) => ({ x: place(x, "x"), y: place(y, "y") }));
      }
    }
  };
  const removeBlock = (id) => {
    const index = getIndex(id);
    if (index < 0) return;
    checkpoint();
    doc.blocks.splice(index, 1);
    if (selectedId == id) selectedId = doc.blocks[Math.min(index, doc.blocks.length - 1)]?.id;
    onStructureChange();
  };
  const duplicateBlock = (id) => {
    const index = getIndex(id);
    if (index < 0) return;
    checkpoint();
    const original = doc.blocks[index];
    const copy = { ...createBlock(original.type, structuredClone(original.params)), enabled: original.enabled };
    doc.blocks.splice(index + 1, 0, copy);
    selectedId = copy.id;
    onStructureChange();
  };
  const toggleBlock = (id) => {
    const block = getBlock(id);
    if (!block) return;
    checkpoint();
    block.enabled = !block.enabled;
    onStructureChange();
  };
  const moveBlock = (id, toIndex) => {
    const fromIndex = getIndex(id);
    if (fromIndex < 0) return;
    if (toIndex > fromIndex) toIndex--;
    if (toIndex == fromIndex) return;
    checkpoint();
    const [block] = doc.blocks.splice(fromIndex, 1);
    doc.blocks.splice(toIndex, 0, block);
    onStructureChange();
  };
  const select = (id) => {
    if (selectedId == id) return;
    selectedId = id;
    for (const element of sequenceElement.children) {
      element.classList.toggle("selected", element.dataset.id == id);
    }
    drawOverlay();
    renderStylePanel();
  };
  const scrollToSelected = () =>
    sequenceElement.querySelector(".block.selected")?.scrollIntoView({ block: "nearest", behavior: "smooth" });

  // THE SEQUENCE

  const sequenceElement = part("sequence");
  const emptyHintElement = part("emptyHint");
  /** @type {Map<string, Record<string, (value) => void>>} block id -> param name -> show a new value in its input */
  const inputSetters = new Map();

  const renderSequence = () => {
    sequenceElement.innerHTML = "";
    inputSetters.clear();
    const depths = getDepths(doc.blocks);
    for (const block of doc.blocks) {
      sequenceElement.append(renderBlock(block, depths.get(block.id) ?? 0));
    }
    emptyHintElement.hidden = doc.blocks.length > 0;
    showErrors();
  };

  const renderBlock = (block, depth) => {
    const type = blockTypes[block.type];
    const element = document.createElement("div");
    element.className = `block cat-${type.category}`;
    element.classList.toggle("selected", block.id == selectedId);
    element.classList.toggle("disabled", !block.enabled);
    element.dataset.id = block.id;
    element.style.marginLeft = `${depth * 18}px`;

    const grip = document.createElement("span");
    grip.className = "grip";
    grip.innerText = "⋮⋮";
    grip.title = "drag to reorder";
    grip.addEventListener("pointerdown", () => (element.draggable = true));
    element.addEventListener("dragstart", (event) => {
      event.dataTransfer.setData("application/x-block-id", block.id);
      event.dataTransfer.effectAllowed = "move";
      element.classList.add("dragging");
    });
    element.addEventListener("dragend", () => {
      element.draggable = false;
      element.classList.remove("dragging");
      removeDropIndicator();
    });

    const eye = document.createElement("button");
    eye.className = "eye";
    eye.innerText = block.enabled ? "👁" : "◌";
    eye.title = block.enabled ? "hide (H)" : "show (H)";
    eye.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleBlock(block.id);
    });

    const body = document.createElement("div");
    body.className = "body";
    const title = document.createElement("span");
    title.className = "title";
    // ("command" blocks: the command's type)
    title.innerText = block.type == "command" ? block.params.command.type : type.label;
    body.append(title);
    const setters = {};
    for (const param of type.params) {
      const { element: paramElement, setValue } = renderParam(block, param);
      body.append(paramElement);
      setters[param.name] = setValue;
    }
    inputSetters.set(block.id, setters);

    const actions = document.createElement("div");
    actions.className = "actions";
    for (const [label, titleText, action] of [
      ["⧉", "duplicate (Ctrl/Cmd+D)", duplicateBlock],
      ["✕", "remove (Delete)", removeBlock],
    ]) {
      const button = document.createElement("button");
      button.innerText = label;
      button.title = titleText;
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        action(block.id);
      });
      actions.append(button);
    }

    element.append(grip, eye, body, actions);
    element.addEventListener("pointerdown", () => select(block.id));
    return element;
  };

  const showErrors = () => {
    for (const element of sequenceElement.children) {
      const error = errors.get(element.dataset.id);
      const warning = !error && warnings.get(element.dataset.id);
      element.classList.toggle("error", Boolean(error));
      element.classList.toggle("warning", Boolean(warning));
      let message = element.querySelector(".errorMessage");
      if (error || warning) {
        if (!message) {
          message = document.createElement("span");
          message.className = "errorMessage";
          element.querySelector(".body").append(message);
        }
        message.innerText = error || `⚠ ${warning}`;
      } else {
        message?.remove();
      }
    }
  };

  // PARAMS

  /** sets a param from an input (one undo step per param while typing or scrubbing) */
  const setParam = (block, name, value) => {
    if (block.params[name] === value) return;
    checkpoint(`${block.id}.${name}`);
    block.params[name] = value;
    onValueChange();
  };
  const clampNumber = (param, value) => {
    value = Math.round(value / param.step) * param.step;
    value = Math.min(param.max ?? Infinity, Math.max(param.min ?? -Infinity, value));
    return Number(value.toFixed(4));
  };

  const renderParam = (block, param) => {
    // composite blocks can leave a setting unset (null): it makes no command
    const optional = blockTypes[block.type].optionalParams && param.name != "rotated";
    const element = document.createElement("label");
    element.className = "param";
    const name = document.createElement("span");
    name.className = "name";
    name.innerText = param.name;
    element.append(name);
    let setValue = () => {};

    switch (param.kind) {
      case "number": {
        const input = document.createElement("input");
        input.type = "number";
        input.step = param.step;
        if (param.min != undefined) input.min = param.min;
        if (param.max != undefined) input.max = param.max;
        if (optional) input.placeholder = "–";
        input.value = block.params[param.name] ?? "";
        input.addEventListener("input", () => {
          if (input.value === "" && optional) {
            setParam(block, param.name, null);
            return;
          }
          if (input.value === "" || isNaN(input.valueAsNumber)) return;
          setParam(block, param.name, clampNumber(param, input.valueAsNumber));
        });
        input.addEventListener("change", () => (input.value = block.params[param.name] ?? ""));
        setValue = (value) => (input.value = value ?? "");
        element.append(input);

        // drag the name left or right to change the value
        name.classList.add("scrub");
        name.title = "drag to change";
        name.addEventListener("pointerdown", (event) => {
          event.preventDefault();
          name.setPointerCapture(event.pointerId);
          const startX = event.clientX;
          const startValue = block.params[param.name] ?? param.value;
          const perPixel = param.step < 1 ? param.step : param.max - param.min > 100 ? 1 : 0.25;
          const onMove = (event) => {
            const value = clampNumber(param, startValue + (event.clientX - startX) * perPixel * (event.shiftKey ? 10 : 1));
            setParam(block, param.name, value);
            input.value = value;
          };
          const onUp = () => {
            name.removeEventListener("pointermove", onMove);
            name.removeEventListener("pointerup", onUp);
          };
          name.addEventListener("pointermove", onMove);
          name.addEventListener("pointerup", onUp);
        });
        break;
      }
      case "color": {
        const swatch = document.createElement("button");
        swatch.className = "swatch";
        setValue = (value) => {
          swatch.style.background = value == null ? "" : doc.colors[value];
          swatch.innerText = value ?? "–";
        };
        setValue(block.params[param.name]);
        swatch.addEventListener("click", (event) => {
          event.preventDefault();
          openColorPopover(swatch, block.params[param.name], (value) => {
            setParam(block, param.name, value);
            setValue(value);
          });
        });
        element.append(swatch);
        break;
      }
      case "choice": {
        const select = document.createElement("select");
        if (optional) select.add(new Option("–", ""));
        for (const option of param.options) select.add(new Option(option, option));
        select.value = block.params[param.name] ?? "";
        select.addEventListener("input", () => setParam(block, param.name, select.value === "" ? null : select.value));
        setValue = (value) => (select.value = value ?? "");
        element.append(select);
        break;
      }
      case "bool": {
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        // (unset: shown as indeterminate, until clicked)
        setValue = (value) => {
          checkbox.checked = Boolean(value);
          checkbox.indeterminate = value == null;
        };
        setValue(block.params[param.name]);
        checkbox.addEventListener("input", () => setParam(block, param.name, checkbox.checked));
        element.append(checkbox);
        break;
      }
      case "text": {
        const input = document.createElement("input");
        input.type = "text";
        input.value = block.params[param.name];
        input.addEventListener("input", () => setParam(block, param.name, input.value));
        setValue = (value) => (input.value = value);
        element.append(input);
        break;
      }
      case "bitmap": {
        // a preview of its pixels (each pixel's value as a palette color, as with the default bitmap colors)
        const canvas = document.createElement("canvas");
        canvas.className = "bitmapPreview";
        const size = document.createElement("span");
        setValue = (bitmap) => {
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const context = canvas.getContext("2d");
          const image = context.createImageData(bitmap.width, bitmap.height);
          bitmap.pixels.forEach((value, index) => {
            const hex = doc.colors[value] ?? "#000000";
            image.data.set([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(255), index * 4);
          });
          context.putImageData(image, 0, 0);
          canvas.style.width = `${Math.min(64, bitmap.width * 2)}px`;
          size.innerText = `${bitmap.width}×${bitmap.height}, ${bitmap.numberOfColors} colors`;
        };
        setValue(block.params[param.name]);
        element.append(canvas, size);
        break;
      }
      case "command": {
        // any command's fields, as JSON
        name.innerText = "fields";
        const input = document.createElement("input");
        input.type = "text";
        input.className = "commandFields";
        setValue = ({ type, ...fields }) => {
          if (document.activeElement != input) input.value = JSON.stringify(fields);
        };
        setValue(block.params[param.name]);
        input.addEventListener("input", () => {
          try {
            const fields = JSON.parse(input.value);
            input.classList.remove("invalid");
            setParam(block, param.name, { type: block.params[param.name].type, ...fields });
          } catch {
            input.classList.add("invalid");
          }
        });
        element.append(input);
        break;
      }
      case "points": {
        element.classList.add("points");
        const count = document.createElement("span");
        setValue = (value) => (count.innerText = value.length);
        setValue(block.params[param.name]);
        element.insertBefore(count, name);
        if (!param.fixed) {
          const addButton = document.createElement("button");
          addButton.innerText = "+";
          addButton.title = "add a point (or double-click the shape)";
          addButton.addEventListener("click", (event) => {
            event.preventDefault();
            addPoint(block, param);
          });
          const removeButton = document.createElement("button");
          removeButton.innerText = "−";
          removeButton.title = "remove the last point (or alt-click a point)";
          removeButton.addEventListener("click", (event) => {
            event.preventDefault();
            removePoint(block, param, block.params[param.name].length - 1);
          });
          element.append(addButton, removeButton);
        }
        break;
      }
    }
    return { element, setValue };
  };
  /** shows the block's current values in its inputs (after a change on the canvas) */
  const syncInputs = (block) => {
    const setters = inputSetters.get(block.id);
    if (!setters) return;
    for (const [name, setValue] of Object.entries(setters)) setValue(block.params[name]);
  };

  /** a point after the last one: between it and the first (closed shapes), or continuing the line */
  const addPoint = (block, param, index, point) => {
    const points = block.params[param.name];
    if (points.length >= param.max) return;
    checkpoint();
    if (!point) {
      const last = points.at(-1);
      const other = param.closed ? points[0] : points.at(-2);
      point = param.closed
        ? { x: Math.round((last.x + other.x) / 2), y: Math.round((last.y + other.y) / 2) }
        : { x: last.x + (last.x - other.x), y: last.y + (last.y - other.y) };
    }
    points.splice(index ?? points.length, 0, point);
    syncInputs(block);
    onValueChange();
  };
  const removePoint = (block, param, index) => {
    const points = block.params[param.name];
    if (points.length <= param.min) return;
    checkpoint();
    points.splice(index, 1);
    syncInputs(block);
    onValueChange();
  };

  // COLOR POPOVER

  const colorPopover = part("colorPopover");
  let onColorPicked;
  const openColorPopover = (anchor, current, onPick) => {
    onColorPicked = onPick;
    colorPopover.innerHTML = "";
    for (let index = 0; index < display.numberOfColors; index++) {
      const swatch = document.createElement("button");
      swatch.className = "swatch";
      swatch.classList.toggle("current", index == current);
      swatch.style.background = doc.colors[index];
      swatch.innerText = index;
      swatch.title = `color ${index}: ${doc.colors[index]}`;
      swatch.addEventListener("click", () => {
        onColorPicked(index);
        closeColorPopover();
      });
      colorPopover.append(swatch);
    }
    const rect = anchor.getBoundingClientRect();
    colorPopover.style.left = `${rect.left + window.scrollX}px`;
    colorPopover.style.top = `${rect.bottom + window.scrollY + 4}px`;
    colorPopover.hidden = false;
  };
  const closeColorPopover = () => (colorPopover.hidden = true);
  document.addEventListener("pointerdown", (event) => {
    if (!colorPopover.hidden && !colorPopover.contains(event.target) && !event.target.classList.contains("swatch")) {
      closeColorPopover();
    }
  });

  // REORDERING AND DROPPING BLOCKS

  let dropIndicator;
  const removeDropIndicator = () => {
    dropIndicator?.remove();
    dropIndicator = undefined;
  };
  /** the index a drop at this height goes to */
  const getDropIndex = (clientY) => {
    const elements = [...sequenceElement.children];
    const index = elements.findIndex((element) => {
      const rect = element.getBoundingClientRect();
      return clientY < rect.top + rect.height / 2;
    });
    return index < 0 ? elements.length : index;
  };
  sequenceElement.addEventListener("dragover", (event) => {
    const types = event.dataTransfer.types;
    if (!types.includes("application/x-block-id") && !types.includes("application/x-block-type")) return;
    event.preventDefault();
    const index = getDropIndex(event.clientY);
    dropIndicator ??= Object.assign(document.createElement("div"), { className: "dropIndicator" });
    const before = sequenceElement.children[index];
    if (before != dropIndicator) {
      sequenceElement.insertBefore(dropIndicator, before ?? null);
    }
  });
  sequenceElement.addEventListener("dragleave", (event) => {
    if (!sequenceElement.contains(event.relatedTarget)) removeDropIndicator();
  });
  sequenceElement.addEventListener("drop", (event) => {
    event.preventDefault();
    removeDropIndicator();
    const index = getDropIndex(event.clientY);
    const type = event.dataTransfer.getData("application/x-block-type");
    const id = event.dataTransfer.getData("application/x-block-id");
    if (type) addBlock(type, index);
    else if (id) moveBlock(id, index);
  });

  // COLORS

  const colorsElement = part("colors");
  const renderColors = () => {
    colorsElement.innerHTML = "";
    doc.colors.forEach((color, index) => {
      const label = document.createElement("label");
      label.title = index < display.numberOfColors ? `color ${index}` : `color ${index}: the display has ${display.numberOfColors} colors`;
      label.classList.toggle("unavailable", index >= display.numberOfColors);
      const input = document.createElement("input");
      input.type = "color";
      input.value = color;
      input.addEventListener("input", () => {
        checkpoint(`color${index}`);
        doc.colors[index] = input.value;
        for (const block of doc.blocks) syncInputs(block); // swatches
        onValueChange();
      });
      const number = document.createElement("span");
      number.innerText = index;
      const opacity = document.createElement("input");
      opacity.type = "range";
      opacity.min = 0;
      opacity.max = 1;
      opacity.step = 0.05;
      opacity.value = doc.opacities[index];
      opacity.title = `color ${index} opacity: ${doc.opacities[index]}`;
      opacity.addEventListener("input", () => {
        checkpoint(`opacity${index}`);
        doc.opacities[index] = opacity.valueAsNumber;
        opacity.title = `color ${index} opacity: ${doc.opacities[index]}`;
        onValueChange();
      });
      label.append(input, number, opacity);
      colorsElement.append(label);
    });
  };

  // STYLE PANEL
  // The SDK's context state after the selected block (or at the end): what it changed, what differs from the default,
  // and (optionally) everything else.

  const styleElement = part("style");
  const styleTitleElement = part("styleTitle");
  const showAllStyleCheckbox = part("showAllStyle");
  showAllStyleCheckbox.addEventListener("input", () => renderStylePanel());
  const isEqual = (a, b) => JSON.stringify(a) == JSON.stringify(b);
  const formatStyleValue = (key, value) => {
    if (key == "rotation") return `${Number(((value * 180) / Math.PI).toFixed(2))}°`;
    if (Array.isArray(value)) {
      // color index arrays: "1→3" for the ones that aren't 0
      const pairs = value.map((colorIndex, index) => (colorIndex ? `${index}→${colorIndex}` : "")).filter(Boolean);
      return pairs.length ? pairs.join(" ") : "all 0";
    }
    if (value === undefined) return "none";
    return typeof value == "number" ? String(Number(value.toFixed(4))) : String(value);
  };
  const renderStylePanel = () => {
    const index = getIndex(selectedId);
    const block = doc.blocks[index];
    const last = doc.blocks.at(-1);
    const state = states.get(block?.id ?? last?.id);
    styleElement.innerHTML = "";
    if (!state) {
      styleTitleElement.innerText = "";
      return;
    }
    // inside a sprite? (its blocks start from the default style, keeping the colors and sprite colors)
    let spriteDepth = 0;
    for (const other of doc.blocks.slice(0, (index >= 0 ? index : doc.blocks.length - 1) + 1)) {
      if (!other.enabled || !states.get(other.id)?.ok) continue;
      if (other.type == "startSprite") spriteDepth++;
      if (other.type == "endSprite") spriteDepth = Math.max(0, spriteDepth - 1);
    }
    styleTitleElement.innerText =
      (block ? `after "${blockTypes[block.type].label}"` : "at the end") +
      (block?.type == "startSprite"
        ? " (inside the sprite: the default style, keeping the colors and sprite colors)"
        : spriteDepth
          ? " (inside a sprite)"
          : "");
    for (const [key, value] of Object.entries(state.after)) {
      const changed = block && !isEqual(value, state.before[key]);
      const isDefault = isEqual(value, defaultStyle[key]);
      if (!changed && isDefault && !showAllStyleCheckbox.checked) continue;
      const row = styleElement.insertRow();
      row.className = changed ? "changed" : isDefault ? "default" : "";
      row.insertCell().innerText = key;
      row.insertCell().innerText =
        (changed ? `${formatStyleValue(key, state.before[key])} → ` : "") + formatStyleValue(key, value);
    }
    if (!styleElement.rows.length) {
      styleElement.insertRow().insertCell().innerText = "the default style";
    }
  };

  // THE CANVAS
  // Every block with a shape knows where it is (blocks.js). Click selects the topmost shape under the cursor, dragging
  // moves it, and the selected shape's handles reshape it.

  const overlay = part("overlay");
  const overlayContext = overlay.getContext("2d");
  const cursorElement = part("cursor");
  let geometry = new Map();
  let hoveredId;
  let drag;

  const resizeOverlay = () => {
    overlay.width = display.width || 640;
    overlay.height = display.height || 400;
    part("stage").style.aspectRatio = `${overlay.width} / ${overlay.height}`;
    drawOverlay();
  };
  const updateGeometry = async () => {
    await simulate();
    geometry = walkSequence(getAllBlocks(), states, { measureText });
    drawOverlay();
    renderStylePanel();
  };
  /** display pixels per screen pixel */
  const getScale = () => overlay.width / overlay.getBoundingClientRect().width;
  const toDisplayPoint = (event) => {
    const rect = overlay.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * overlay.width,
      y: ((event.clientY - rect.top) / rect.height) * overlay.height,
    };
  };

  const getHandles = (id) => {
    const entry = geometry.get(id);
    if (!entry) return [];
    return entry.handles.map((handle) => ({ ...handle, world: entry.frame.toWorld(handle.point) }));
  };
  const findHandle = (point) => {
    const tolerance = 8 * getScale();
    return getHandles(selectedId).find((handle) => Math.hypot(handle.world.x - point.x, handle.world.y - point.y) <= tolerance);
  };
  /** the topmost visible block drawn at this point (the selected one first, so it's easy to keep dragging) */
  const findBlockAt = (point) => {
    const tolerance = 4 * getScale();
    const selected = geometry.get(selectedId);
    if (selected && getBlock(selectedId)?.enabled && hitTest(selected, point, tolerance)) return selectedId;
    for (let index = doc.blocks.length - 1; index >= 0; index--) {
      const block = doc.blocks[index];
      const entry = geometry.get(block.id);
      if (block.enabled && entry && hitTest(entry, point, tolerance)) return block.id;
    }
  };

  overlay.addEventListener("pointerdown", (event) => {
    closeColorPopover();
    const point = toDisplayPoint(event);
    const handle = findHandle(point);
    if (handle && event.altKey && handle.index != undefined) {
      // alt-click a point to remove it
      const block = getBlock(selectedId);
      const param = blockTypes[block.type].params.find((param) => param.kind == "points");
      if (!param.fixed) removePoint(block, param, handle.index);
      return;
    }
    const id = handle ? selectedId : findBlockAt(point);
    if (!id) {
      select(undefined);
      return;
    }
    if (id != selectedId) {
      select(id);
      scrollToSelected();
    }
    const block = getBlock(id);
    const entry = geometry.get(id);
    overlay.setPointerCapture(event.pointerId);
    checkpoint();
    drag = { block, entry, handle, start: point, startParams: structuredClone(block.params) };
  });

  overlay.addEventListener("pointermove", (event) => {
    const point = toDisplayPoint(event);
    // (inside a wrap sprite: in the sprite's coordinates, which its blocks use)
    const local = getWrapContentFrame()?.toLocal(point) ?? point;
    cursorElement.innerText = `${Math.round(local.x)}, ${Math.round(local.y)}`;
    if (drag) {
      const snap = (value) => (event.shiftKey ? Math.round(value / 10) * 10 : value);
      const params = structuredClone(drag.startParams);
      const { entry } = drag;
      if (drag.handle) {
        const local = entry.frame.toLocal({ x: snap(point.x), y: snap(point.y) });
        drag.handle.apply(params, local);
      } else {
        const difference = (frame) => {
          const from = frame.toLocal(drag.start);
          const to = frame.toLocal(point);
          return { x: snap(to.x - from.x), y: snap(to.y - from.y) };
        };
        entry.move(params, { parent: difference(entry.parentFrame), local: difference(entry.frame) });
      }
      Object.assign(drag.block.params, params);
      syncInputs(drag.block);
      onValueChange();
      return;
    }
    const handle = findHandle(point);
    const id = handle ? selectedId : findBlockAt(point);
    overlay.style.cursor = handle ? "crosshair" : id ? "move" : "default";
    if (id != hoveredId) {
      hoveredId = id;
      drawOverlay();
    }
  });
  const endDrag = () => (drag = undefined);
  overlay.addEventListener("pointerup", endDrag);
  overlay.addEventListener("pointercancel", endDrag);
  overlay.addEventListener("pointerleave", () => {
    cursorElement.innerText = "";
    if (hoveredId) {
      hoveredId = undefined;
      drawOverlay();
    }
  });
  // double-click a polygon or polyline to add a point there
  overlay.addEventListener("dblclick", (event) => {
    const block = getBlock(selectedId);
    const entry = geometry.get(selectedId);
    const param = block && blockTypes[block.type].params.find((param) => param.kind == "points" && !param.fixed);
    if (!param) return;
    const points = block.params[param.name];
    const world = (entry.outline ?? entry.line).map(entry.frame.toWorld);
    const point = toDisplayPoint(event);
    let best = { distance: Infinity, index: points.length };
    const count = param.closed ? world.length : world.length - 1;
    for (let i = 0; i < count; i++) {
      const a = world[i];
      const b = world[(i + 1) % world.length];
      const along = distanceToSegment(point, a, b);
      if (along < best.distance) best = { distance: along, index: i + 1 };
    }
    // the new point in the points' own coordinates: the same offset from its neighbor as on the display
    const previous = points[best.index - 1];
    const from = entry.frame.toLocal(world[best.index - 1]);
    const to = entry.frame.toLocal(point);
    addPoint(block, param, best.index, {
      x: Math.round(previous.x + to.x - from.x),
      y: Math.round(previous.y + to.y - from.y),
    });
  });
  const distanceToSegment = (point, a, b) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared)) : 0;
    return Math.hypot(point.x - (a.x + dx * t), point.y - (a.y + dy * t));
  };

  /** the coordinates inside the last wrap sprite (eg the sprite being edited), if any */
  const getWrapContentFrame = () => {
    const { before } = getWrapBlocks();
    const sprite = before.findLast((block) => block.type == "startSprite");
    const entry = sprite && geometry.get(sprite.id);
    return entry?.spriteContent && childFrame(entry.frame, entry.spriteContent.center, 0, entry.spriteContent.scale);
  };
  const drawOverlay = () => {
    const context = overlayContext;
    context.clearRect(0, 0, overlay.width, overlay.height);
    const scale = getScale() || 1;
    // the wrap's shapes (eg the sprite being edited), faintly
    for (const [id, entry] of geometry) {
      if (!isWrapBlock(id) || !entry.outline) continue;
      context.save();
      context.strokeStyle = "rgba(255, 255, 255, 0.3)";
      context.lineWidth = 1 * scale;
      context.setLineDash([4 * scale, 4 * scale]);
      context.beginPath();
      entry.outline.map(entry.frame.toWorld).forEach((point, index) => (index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)));
      context.closePath();
      context.stroke();
      context.restore();
    }
    const tracePath = (entry) => {
      const points = (entry.outline ?? entry.line ?? []).map(entry.frame.toWorld);
      context.beginPath();
      points.forEach((point, index) => (index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)));
      if (entry.outline) context.closePath();
    };
    const outlineBlock = (id, style) => {
      const entry = geometry.get(id);
      if (!entry) return;
      context.save();
      context.lineWidth = 1.5 * scale;
      context.strokeStyle = style;
      if (id == selectedId) context.setLineDash([5 * scale, 4 * scale]);
      tracePath(entry);
      context.stroke();
      context.restore();
    };

    if (hoveredId && hoveredId != selectedId) outlineBlock(hoveredId, "rgba(47, 124, 246, 0.6)");
    if (!selectedId) return;
    outlineBlock(selectedId, "#2f7cf6");

    const entry = geometry.get(selectedId);
    if (!entry) return;
    // outside a sprite, a shape is drawn as a rectangle that replaces what was there: show that rectangle
    if (!entry.inSprite && (entry.outline || entry.line)) {
      const points = (entry.outline ?? entry.line).map(entry.frame.toWorld);
      const padding = entry.line ? (entry.lineRadius ?? 1) : (entry.lineWidth ?? 0) / 2;
      const xs = points.map((point) => point.x);
      const ys = points.map((point) => point.y);
      context.save();
      context.strokeStyle = "rgba(255, 255, 255, 0.35)";
      context.lineWidth = 1 * scale;
      context.setLineDash([2 * scale, 3 * scale]);
      context.strokeRect(
        Math.min(...xs) - padding,
        Math.min(...ys) - padding,
        Math.max(...xs) - Math.min(...xs) + padding * 2,
        Math.max(...ys) - Math.min(...ys) + padding * 2,
      );
      context.restore();
    }
    if (entry.controlLine) {
      context.save();
      context.lineWidth = 1 * scale;
      context.strokeStyle = "rgba(255, 255, 255, 0.5)";
      context.beginPath();
      entry.controlLine.map(entry.frame.toWorld).forEach((point, index) =>
        index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y),
      );
      context.stroke();
      context.restore();
    }
    // where it's drawn from (its x, y)
    if (entry.pivot && (entry.pivot.x || entry.pivot.y || entry.outline)) {
      const pivot = entry.parentFrame.toWorld(entry.pivot);
      context.save();
      context.strokeStyle = "#2f7cf6";
      context.lineWidth = 1.5 * scale;
      context.beginPath();
      context.moveTo(pivot.x - 6 * scale, pivot.y);
      context.lineTo(pivot.x + 6 * scale, pivot.y);
      context.moveTo(pivot.x, pivot.y - 6 * scale);
      context.lineTo(pivot.x, pivot.y + 6 * scale);
      context.stroke();
      context.restore();
    }
    for (const handle of getHandles(selectedId)) {
      context.save();
      context.fillStyle = "white";
      context.strokeStyle = "#2f7cf6";
      context.lineWidth = 1.5 * scale;
      const size = 5 * scale;
      context.beginPath();
      if (handle.shape == "round") context.arc(handle.world.x, handle.world.y, size, 0, Math.PI * 2);
      else context.rect(handle.world.x - size, handle.world.y - size, size * 2, size * 2);
      context.fill();
      context.stroke();
      context.restore();
    }
  };
  new ResizeObserver(drawOverlay).observe(overlay);

  // KEYBOARD

  const isTyping = () => ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName) &&
    !["checkbox", "color"].includes(document.activeElement.type);
  document.addEventListener("keydown", (event) => {
    const command = event.metaKey || event.ctrlKey;
    if (command && event.key.toLowerCase() == "z") {
      if (isTyping()) return; // the input's own undo
      event.preventDefault();
      event.shiftKey ? redo() : undo();
      return;
    }
    if (command && event.key.toLowerCase() == "y") {
      event.preventDefault();
      redo();
      return;
    }
    if (isTyping() || !selectedId) return;
    const block = getBlock(selectedId);
    if (command && event.key.toLowerCase() == "d") {
      event.preventDefault();
      duplicateBlock(selectedId);
    } else if (event.key == "Delete" || event.key == "Backspace") {
      event.preventDefault();
      removeBlock(selectedId);
    } else if (event.key.toLowerCase() == "h" && !command) {
      toggleBlock(selectedId);
    } else if (event.key == "Escape") {
      select(undefined);
    } else if (event.key.startsWith("Arrow")) {
      const entry = geometry.get(selectedId);
      if (!entry) return;
      event.preventDefault();
      // nudge in display pixels, whatever the shape's rotation
      const amount = event.shiftKey ? 10 : 1;
      const world = {
        ArrowLeft: { x: -amount, y: 0 },
        ArrowRight: { x: amount, y: 0 },
        ArrowUp: { x: 0, y: -amount },
        ArrowDown: { x: 0, y: amount },
      }[event.key];
      const difference = (frame) => {
        const from = frame.toLocal({ x: 0, y: 0 });
        const to = frame.toLocal(world);
        return { x: to.x - from.x, y: to.y - from.y };
      };
      checkpoint(`nudge${selectedId}`);
      entry.move(block.params, { parent: difference(entry.parentFrame), local: difference(entry.frame) });
      syncInputs(block);
      onValueChange();
    }
  });

  // CODE
  // The sequence as SDK code: each context command as the display method it runs (its fields are the method's arguments,
  // in order), in a draw callback. Or as the commands themselves, for display.runContextCommands or a sprite's commands.

  const toCode = () => {
    const depths = getDepths(doc.blocks);
    const lines = [];
    const hasText = doc.blocks.some((block) => block.type == "text" && block.enabled);
    if (hasText) {
      lines.push(
        `// text: upload a font as a sprite sheet first, e.g.`,
        `// const font = await BW.parseFont("Roboto.ttf"); // a URL, a File, or the file's bytes`,
        `// await display.uploadSpriteSheet(await BW.fontToSpriteSheet(font, { fontSize: ${fontSize}, name: "font" }));`,
        `// (line height: the font's, unless a "text layout" block sets one)`,
        "",
      );
    }
    doc.colors.slice(0, display.numberOfColors).forEach((color, index) => {
      lines.push(`display.setColor(${index}, "${color}");`);
      if (doc.opacities[index] != 1) lines.push(`display.setColorOpacity(${index}, ${doc.opacities[index]});`);
    });
    lines.push("", "display.setDrawCallback(async (display) => {");
    lines.push(`  // start from the default style ("reset style" alone keeps the colors)`);
    for (const command of frameStartCommands()) lines.push(`  ${commandToCode(command)}`);
    lines.push("");
    for (const block of doc.blocks) {
      const indent = "  ".repeat(1 + (depths.get(block.id) ?? 0));
      const { commands } = getCommands(block);
      for (const command of commands) {
        lines.push(`${indent}${block.enabled ? "" : "// "}${commandToCode(command)}`);
      }
    }
    lines.push("});", "display.draw();");
    return lines.join("\n");
  };
  const commandToCode = ({ type, hide, ...fields }) => {
    const args = Object.entries(fields).map(([key, value]) =>
      // every color selected as itself: shorter as the expression that makes it
      key == "spriteColorPairs" && value.every((pair, index) => pair.spriteColorIndex == index && pair.colorIndex == index)
        ? `Array.from({ length: ${value.length} }, (_, i) => ({ spriteColorIndex: i, colorIndex: i }))`
        : formatArg(value),
    );
    return `await display.${type}(${args.join(", ")});`;
  };
  /**
   * the sequence as DisplayContextCommands (hidden blocks get the SDK's `hide: true`). Not text (see toCode), or save
   * and restore style, which aren't context commands (see runCommand): leftOut and leftOutSaves count them
   */
  const toCommands = () => {
    const commands = [...frameStartCommands()];
    let leftOut = 0;
    let leftOutSaves = 0;
    for (const block of doc.blocks) {
      if (block.type == "text") {
        leftOut++;
        continue;
      }
      for (const command of getCommands(block).commands) {
        if (command.type == "saveContext" || command.type == "restoreContext") {
          if (block.enabled) leftOutSaves++;
          continue;
        }
        commands.push(block.enabled ? command : { ...command, hide: true });
      }
    }
    const lines = commands.map((command) => `  ${formatArg(command)},`);
    return { code: `[\n${lines.join("\n")}\n]`, leftOut, leftOutSaves };
  };
  /** an argument as JavaScript: { x: 1, y: 2 } rather than JSON's {"x":1,"y":2} */
  const formatArg = (arg) => {
    if (Array.isArray(arg)) return `[${arg.map(formatArg).join(", ")}]`;
    if (arg && typeof arg == "object") {
      return `{ ${Object.entries(arg).map(([key, value]) => `${key}: ${formatArg(value)}`).join(", ")} }`;
    }
    return JSON.stringify(arg);
  };

  resizeOverlay();

  return {
    /** the document: { colors, opacities, blocks } */
    get doc() {
      return doc;
    },
    /** replaces the document (resetHistory: a different document, eg another sprite, rather than an undo step) */
    load: (newDoc, { resetHistory = false } = {}) => loadDocument(newDoc, { resetHistory }),
    /** a new block of this type (with these params): for documents made outside the editor */
    createBlock,
    /** call before changing the document from outside the editor, so it's one undo step */
    checkpoint,
    /** after changing the document from outside the editor */
    changed: onStructureChange,
    undo,
    redo,
    select,
    get selectedId() {
      return selectedId;
    },
    get errors() {
      return errors;
    },
    get states() {
      return states;
    },
    get geometry() {
      return geometry;
    },
    /** the sequence's commands (without the wrap), hidden blocks with `hide: true` */
    getCommands: () => blocksToCommands(doc.blocks, { numberOfColors: display.numberOfColors }),
    /** the sequence as SDK code, in a draw callback */
    toCode,
    /** the sequence as DisplayContextCommands, as code */
    toCommands,
    /** after the display changes (eg a device connected): its size and number of colors */
    refresh: () => {
      renderColors();
      resizeOverlay();
      if (fontSheet) display.uploadSpriteSheet(fontSheet);
      onValueChange();
    },
    requestDraw,
    setStatus,
    /** an element under the display (eg settings for what's being edited) */
    get slots() {
      return { before: part("before"), middle: part("middle") };
    },
    element: root,
  };
}
