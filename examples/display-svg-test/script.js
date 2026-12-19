import * as BW from "brilliantwear";
import { sections } from "./cases.js";
window.BW = BW;

// Draws each test SVG twice: by the browser (the reference) and by the display preview after svgToSpriteSheet, and
// measures how much they differ. Everything runs here: no device needed

// DISPLAY

const display = new BW.DisplayCanvas();
display.canvas = document.getElementById("display");
display.simulatedLatency = "none";

const center = { x: display.width / 2, y: display.height / 2 };

/** draws the sheet's sprite in the middle of the display, with the sheet's palette, and waits for the frame */
const drawOnDisplay = async (spriteSheet) => {
  await display.uploadSpriteSheet(spriteSheet);
  display.setDrawCallback(async (display) => {
    spriteSheet.palettes[0].colors.forEach((color, index) => {
      display.setColor(index, color);
      display.selectSpriteColor(index, index);
    });
    await display.selectSpriteSheet(spriteSheet.name);
    await display.drawSprite(center.x, center.y, spriteSheet.sprites[0].name);
  });
  const ready = new Promise((resolve) => display.addEventListener("ready", resolve, { once: true }));
  await display.draw();
  await ready;
};

// REFERENCE

/** the area of a canvas that isn't transparent */
const getOpaqueBounds = (canvas) => {
  const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -1, -1];
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (data[(y * canvas.width + x) * 4 + 3] > 0) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }
  return maxX < 0 ? undefined : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
};

/**
 * The SVG as the browser draws it at the sprite's size, over the display's black. With a palette (`colors`), as the
 * display would show it: everything drawn in color 1, on color 0. With `fit`, cropped to what's drawn, like the sprite.
 * Then like the display preview shows it (see DisplayCanvas.snapToPalette): each pixel the color at its center,
 * snapped to the nearest of `paletteColors` - so the two are compared pixel for pixel, not against the browser's
 * smoothed edges
 */
const drawReference = async (svgText, width, height, colors, fit, paletteColors) => {
  // a background on the root <svg> (CSS) is the page's, not a shape: the display has its own
  svgText = svgText.replace(/<svg\b[^>]*>/i, (tag) =>
    tag.replace(/(style\s*=\s*["'][^"']*?)background(-color)?\s*:[^;"']*;?/i, "$1"),
  );
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml" }));
  image.src = url;
  await image.decode();
  URL.revokeObjectURL(url);

  // the image at the sprite's size, or with fit, at the same scale and cropped to what's drawn
  let source = image;
  let sourceBox = { x: 0, y: 0, width: image.naturalWidth || width, height: image.naturalHeight || height };
  if (fit) {
    const scale = settings.width / sourceBox.width;
    const full = document.createElement("canvas");
    full.width = Math.ceil(sourceBox.width * scale);
    full.height = Math.ceil(sourceBox.height * scale);
    full.getContext("2d").drawImage(image, 0, 0, full.width, full.height);
    source = full;
    sourceBox = getOpaqueBounds(full) ?? { x: 0, y: 0, width: full.width, height: full.height };
  }
  // drawn this many times larger, so each pixel can take the color at its center
  const scale = 4;
  const [sampleWidth, sampleHeight] = [width * scale, height * scale];
  const drawSource = (ctx) =>
    ctx.drawImage(source, sourceBox.x, sourceBox.y, sourceBox.width, sourceBox.height, 0, 0, sampleWidth, sampleHeight);

  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = sampleWidth;
  sampleCanvas.height = sampleHeight;
  const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });
  if (colors) {
    drawSource(sampleCtx);
    sampleCtx.globalCompositeOperation = "source-in";
    sampleCtx.fillStyle = colors[1];
    sampleCtx.fillRect(0, 0, sampleWidth, sampleHeight);
    sampleCtx.globalCompositeOperation = "destination-over";
  }
  sampleCtx.fillStyle = colors?.[0] ?? "black";
  sampleCtx.fillRect(0, 0, sampleWidth, sampleHeight);
  if (!colors) {
    drawSource(sampleCtx);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const samples = sampleCtx.getImageData(0, 0, sampleWidth, sampleHeight).data;
  const imageData = ctx.createImageData(width, height);
  // (any CSS color, e.g. "white": the canvas gives it as #rrggbb)
  const palette = (paletteColors ?? []).map((cssColor) => {
    ctx.fillStyle = cssColor;
    const value = parseInt(ctx.fillStyle.slice(1, 7), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  });
  // like the display (see DisplayCanvas): pixel x is what's at point x, in sample pixel x * scale
  const offset = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const s = ((y * scale + offset) * sampleWidth + x * scale + offset) * 4;
      const sample = [samples[s], samples[s + 1], samples[s + 2]];
      let color = sample;
      let closestDistance = Infinity;
      for (const paletteColor of palette) {
        const distance = paletteColor.reduce((sum, value, i) => sum + (value - sample[i]) ** 2, 0);
        if (distance < closestDistance) {
          closestDistance = distance;
          color = paletteColor;
        }
      }
      const i = (y * width + x) * 4;
      imageData.data.set([...color, 255], i);
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
};

// COMPARISON

/** the share of pixels whose colors differ by more than a quarter of the range (summed over r, g, b) */
const getDifference = (a, b) => {
  const pixelsA = a.getContext("2d").getImageData(0, 0, a.width, a.height).data;
  const pixelsB = b.getContext("2d").getImageData(0, 0, b.width, b.height).data;
  let different = 0;
  for (let i = 0; i < pixelsA.length; i += 4) {
    const distance =
      Math.abs(pixelsA[i] - pixelsB[i]) + Math.abs(pixelsA[i + 1] - pixelsB[i + 1]) + Math.abs(pixelsA[i + 2] - pixelsB[i + 2]);
    if (distance > 192) different++;
  }
  return different / (pixelsA.length / 4);
};

// PAGE

const settings = { width: 180, numberOfColors: 16, zoom: 1, render: "vector" };
const sectionsElement = document.getElementById("sections");
const summaryElement = document.getElementById("summary");
/** SVGs added from files: [{ name, svg, numberOfColors }] */
const addedCases = [];

const getSvgText = async (testCase) => testCase.svg ?? (await (await fetch(testCase.url)).text());

/** one test: converts, draws both, and shows them with the stats */
const runCase = async (testCase) => {
  const element = document.createElement("div");
  element.className = "case";
  const info = document.createElement("div");
  info.className = "info";
  info.innerHTML = `<h3></h3>`;
  info.querySelector("h3").innerText = testCase.name;
  element.append(info);

  try {
    const svgText = await getSvgText(testCase);
    const start = performance.now();
    const spriteSheet = await BW.svgToSpriteSheet(svgText, {
      name: "test",
      numberOfColors: testCase.numberOfColors,
      colors: testCase.colors,
      width: settings.width,
      render: settings.render,
      ...testCase.options,
    });
    const time = performance.now() - start;
    const sprite = spriteSheet.sprites[0];
    const isBitmap = sprite.commands.some((command) => command.type == "drawBitmap");
    const { width, height } = sprite;

    await drawOnDisplay(spriteSheet);
    // the sprite's area of the display
    const displayCrop = document.createElement("canvas");
    displayCrop.width = width;
    displayCrop.height = height;
    displayCrop
      .getContext("2d")
      .drawImage(display.canvas, center.x - width / 2, center.y - height / 2, width, height, 0, 0, width, height);
    const reference = await drawReference(
      svgText,
      width,
      height,
      testCase.colors,
      testCase.options?.fit,
      display.snapToPalette ? spriteSheet.palettes[0].colors : undefined,
    );

    const difference = getDifference(reference, displayCrop);
    const bytes = display.serializeSpriteSheet(spriteSheet).byteLength;
    const differenceClass = difference < 0.05 ? "ok" : difference < 0.15 ? "warn" : "bad";
    const swatches = spriteSheet.palettes[0].colors
      .map((color, index) => `<span class="swatch" title="${index}: ${color}" style="background:${color}"></span>`)
      .join("");
    info.insertAdjacentHTML(
      "beforeend",
      `<div>${isBitmap ? "bitmap" : "vector"} · ${width}×${height}px · ${bytes} bytes · ${sprite.commands.length} commands · ${time.toFixed(0)}ms</div>
      <div>differs: <b class="${differenceClass}">${(difference * 100).toFixed(1)}%</b></div>
      <div>palette: ${swatches}</div>
      <details><summary>commands</summary><pre></pre></details>`,
    );
    info.querySelector("pre").innerText = sprite.commands.map((command) => JSON.stringify(command)).join("\n");

    for (const [canvas, caption] of [
      [reference, testCase.colors ? `browser (in the palette's color 1)` : "browser"],
      [displayCrop, "display"],
    ]) {
      const figure = document.createElement("figure");
      canvas.style.width = `${canvas.width * settings.zoom}px`;
      figure.append(canvas);
      figure.insertAdjacentHTML("beforeend", `<figcaption>${caption}</figcaption>`);
      element.insertBefore(figure, info);
    }
    return { element, difference, bytes, isBitmap };
  } catch (error) {
    console.error(testCase.name, error);
    info.insertAdjacentHTML("beforeend", `<div class="bad"></div>`);
    info.querySelector(".bad").innerText = String(error);
    return { element, error };
  }
};

let runId = 0;
const runAll = async () => {
  const id = ++runId;
  sectionsElement.innerHTML = "";
  const allSections = addedCases.length > 0 ? [{ name: "Your SVGs", cases: addedCases }, ...sections] : sections;
  const results = [];
  for (const section of allSections) {
    const heading = document.createElement("h2");
    heading.innerText = section.name;
    sectionsElement.append(heading);
    for (const testCase of section.cases) {
      const result = await runCase(testCase);
      if (id != runId) return; // settings changed: a newer run took over
      sectionsElement.append(result.element);
      results.push(result);
      summaryElement.innerText = `${results.length} SVGs…`;
    }
  }
  const errors = results.filter((result) => result.error).length;
  const totalBytes = results.reduce((sum, result) => sum + (result.bytes ?? 0), 0);
  const differing = results.filter((result) => result.difference >= 0.15).length;
  summaryElement.innerText =
    `${results.length} SVGs: ${errors} errors, ${differing} differing by 15% or more` +
    (results.length ? `, average difference ${((results.reduce((sum, r) => sum + (r.difference ?? 0), 0) / results.length) * 100).toFixed(1)}%` : "") +
    `, ${totalBytes} bytes in all`;
  window.results = results.map(({ difference, error, bytes, isBitmap }) => ({
    difference,
    bytes,
    render: isBitmap ? "bitmap" : "vector",
    error: error && String(error),
  }));
};

// CONTROLS

const bindRange = (key, onChange) => {
  const input = document.getElementById(key);
  const valueElement = document.getElementById(`${key}Value`);
  const update = () => {
    settings[key] = Number(input.value);
    valueElement.innerText = input.value;
  };
  update();
  input.addEventListener("change", () => {
    update();
    onChange();
  });
  input.addEventListener("input", update);
};
bindRange("width", runAll);
bindRange("zoom", () => {
  document.querySelectorAll(".case canvas").forEach((canvas) => {
    canvas.style.width = `${canvas.width * settings.zoom}px`;
  });
});
const renderSelect = document.getElementById("render");
renderSelect.addEventListener("input", () => {
  settings.render = renderSelect.value;
  runAll();
});
const numberOfColorsSelect = document.getElementById("numberOfColors");
numberOfColorsSelect.addEventListener("input", () => {
  settings.numberOfColors = Number(numberOfColorsSelect.value);
  addedCases.forEach((testCase) => (testCase.numberOfColors = settings.numberOfColors));
  if (addedCases.length > 0) runAll();
});

const addFiles = async (files) => {
  for (const file of files) {
    if (!file.name.toLowerCase().endsWith(".svg") && file.type != "image/svg+xml") continue;
    addedCases.push({ name: file.name, svg: await file.text(), numberOfColors: settings.numberOfColors });
  }
  runAll();
};
document.getElementById("file").addEventListener("input", (event) => addFiles([...event.target.files]));
window.addEventListener("dragover", (event) => {
  event.preventDefault();
  document.body.classList.add("dragging");
});
window.addEventListener("dragleave", () => document.body.classList.remove("dragging"));
window.addEventListener("drop", (event) => {
  event.preventDefault();
  document.body.classList.remove("dragging");
  addFiles([...event.dataTransfer.files]);
});

runAll();
