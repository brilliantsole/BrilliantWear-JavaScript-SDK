import * as BW from "../../build/brilliantwear.module.js";
import { createSequenceEditor } from "../utils/display-editor/editor.js";
import { examples } from "./examples.js";
window.BW = BW;

// A playground for the display: build a sequence of drawing blocks (one or a few display commands each) and see it
// redrawn whenever a block changes. Shapes can be selected, moved and reshaped right on the display. The editor itself
// is in ../utils/display-editor (shared with display-spritesheet-new)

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
// The canvas helper previews the display on a <canvas> and forwards every command to the device once connected.

const display = new BW.DisplayCanvasHelper();
window.display = display;

BW.DeviceManager.addEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  if (device.isDisplayAvailable) {
    display.device = device;
    editor.refresh(); // the device's size and number of colors
  }
});

// THE EDITOR
// Saved in localStorage as you go

const storageKey = "brilliantwear-display-playground";
const undoButton = document.getElementById("undo");
const redoButton = document.getElementById("redo");
const editor = createSequenceEditor({
  container: document.getElementById("editor"),
  display,
  onChange: (doc) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(doc));
    } catch {}
  },
  onHistoryChange: ({ canUndo, canRedo }) => {
    undoButton.disabled = !canUndo;
    redoButton.disabled = !canRedo;
  },
});
window.editor = editor;
const setStatus = editor.setStatus;
undoButton.addEventListener("click", editor.undo);
redoButton.addEventListener("click", editor.redo);

// EXAMPLES

const examplesSelect = document.getElementById("examples");
for (const name of Object.keys(examples)) examplesSelect.add(new Option(name, name));
examplesSelect.addEventListener("input", () => {
  const example = examples[examplesSelect.value];
  examplesSelect.value = "";
  if (!example) return;
  editor.checkpoint();
  editor.load(example);
});

// CODE

const copyText = async (text, what) => {
  try {
    await navigator.clipboard.writeText(text);
    setStatus(`${what} copied`);
  } catch {
    console.log(text);
    setStatus(`couldn't copy: the ${what} is in the console`);
  }
  setTimeout(() => setStatus(""), 2500);
};
document.getElementById("exportCode").addEventListener("click", () => copyText(editor.toCode(), "code"));
document.getElementById("exportCommands").addEventListener("click", async () => {
  const { code, leftOut } = editor.toCommands();
  await copyText(code, "commands");
  const notes = [];
  if (leftOut) notes.push(`${leftOut} text block${leftOut > 1 ? "s" : ""} left out (text needs its sprite sheet)`);
  if (editor.doc.blocks.some((block) => block.enabled && ["saveContext", "restoreContext"].includes(block.type))) {
    notes.push("runContextCommands skips save/restore style");
  }
  if (notes.length) setStatus(`commands copied: ${notes.join("; ")}`);
});

// SHARING, SAVING AND OPENING

const serialize = () => {
  const { colors, opacities, blocks } = editor.doc;
  return JSON.stringify({
    colors,
    opacities,
    blocks: blocks.map(({ type, enabled, params }) => ({ type, enabled, params })),
  });
};
/** deflated + base64url, for the link's #hash */
const encodeDocument = async () => {
  const stream = new Blob([serialize()]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
};
const decodeDocument = async (string) => {
  const binary = atob(string.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return JSON.parse(await new Response(stream).text());
};
document.getElementById("shareLink").addEventListener("click", async () => {
  const url = new URL(location.href);
  url.hash = await encodeDocument();
  history.replaceState(undefined, "", url);
  copyText(url.href, "link");
});
document.getElementById("exportJson").addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([serialize()], { type: "application/json" }));
  link.download = "display-sequence.json";
  link.click();
  URL.revokeObjectURL(link.href);
});
document.getElementById("importJson").addEventListener("input", async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    const newDoc = JSON.parse(await file.text());
    editor.checkpoint();
    editor.load(newDoc);
  } catch (error) {
    setStatus(`couldn't open ${file.name}: ${error.message}`);
  }
});

// START
// From the link, else from last time, else the first example

const start = async () => {
  let startDoc;
  if (location.hash.length > 1) {
    try {
      startDoc = await decodeDocument(location.hash.slice(1));
    } catch (error) {
      console.warn("couldn't read the link", error);
    }
  }
  if (!startDoc) {
    try {
      startDoc = JSON.parse(localStorage.getItem(storageKey));
    } catch {}
  }
  if (!startDoc?.blocks) startDoc = Object.values(examples)[0];
  editor.load(startDoc);
};
start();

// (for the console, and tests)
window.playground = {
  get doc() {
    return editor.doc;
  },
  get errors() {
    return editor.errors;
  },
  get geometry() {
    return editor.geometry;
  },
  toCode: editor.toCode,
  toCommands: editor.toCommands,
  select: editor.select,
};
