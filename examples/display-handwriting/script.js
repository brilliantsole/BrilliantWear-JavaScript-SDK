import * as BW from "brilliantwear";

// DEVICE
const device = new BW.Device();
window.device = device;
window.BW = BW;

const toggleConnectionButton = document.getElementById("toggleConnection");
toggleConnectionButton.addEventListener("click", () => device.toggleConnection());
device.addEventListener("connectionStatus", () => {
  switch (device.connectionStatus) {
    case "notConnected":
      toggleConnectionButton.innerText = "connect";
      break;
    case "connected":
      toggleConnectionButton.innerText = "disconnect";
      break;
    default:
      toggleConnectionButton.innerText = device.connectionStatus;
  }
});

// DISPLAY CANVAS
const displayCanvas = new BW.DisplayCanvas();
displayCanvas.canvas = document.getElementById("display");
// (without glasses: about as fast as Frame draws)
displayCanvas.simulatedLatency = "frame";
window.displayCanvas = displayCanvas;

BW.DeviceManager.addEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  if (device.isGlasses && device.isDisplayAvailable) {
    displayCanvas.device = device;
  }
});

// (color 1: the ink, color 0: the background. The strokes are drawn in a sprite, where color 1 is the sprite's color 1)
const setupColors = async () => {
  await displayCanvas.setColor(1, document.getElementById("color").value);
  await displayCanvas.selectSpriteColor(1, 1);
};
displayCanvas.addEventListener("deviceConnected", async () => {
  await setupColors();
  write();
});

// SETTINGS
const settings = {};
const bindInput = (id, onChange) => {
  const input = document.getElementById(id);
  const valueSpan = document.getElementById(`${id}Value`);
  const update = () => {
    settings[id] = input.type == "range" ? Number(input.value) : input.value;
    if (valueSpan) valueSpan.innerText = input.value;
  };
  update();
  input.addEventListener("input", () => {
    update();
    onChange?.();
  });
};

// FONTS
// single-line (pen) SVG fonts, from a mirror of Evil Mad Scientist's collection (the Hershey fonts, and EMS fonts made
// from open-licensed fonts) and Relief SingleLine
const fontsUrl =
  "https://cdn.jsdelivr.net/gh/golanlevin/p5-single-line-font-resources@main/p5_single_line_svg_fonts/single_line_svg_fonts/";
const fonts = new Map();
const loadFont = async (path) => {
  if (!fonts.has(path)) {
    setStats(`loading ${path.split("/").pop()}`);
    fonts.set(path, await BW.parseFont(fontsUrl + path));
  }
  return fonts.get(path);
};

// STROKES
/** @typedef {{x: number, y: number}} Point */
/** @typedef {{points: Point[], lengths: number[], length: number}} Stroke  (lengths: distance along it at each point) */

/** px between the points a curve is split into */
const curveStep = 3;
/** a curve's points (without its start), about curveStep apart */
const flattenCurve = (start, controls, end) => {
  const estimate = Math.hypot(controls[0].x - start.x, controls[0].y - start.y) + Math.hypot(end.x - controls.at(-1).x, end.y - controls.at(-1).y) + (controls.length == 2 ? Math.hypot(controls[1].x - controls[0].x, controls[1].y - controls[0].y) : 0);
  const steps = Math.max(1, Math.ceil(estimate / curveStep));
  const points = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    if (controls.length == 1) {
      const [c] = controls;
      points.push({ x: u * u * start.x + 2 * u * t * c.x + t * t * end.x, y: u * u * start.y + 2 * u * t * c.y + t * t * end.y });
    } else {
      const [c1, c2] = controls;
      points.push({
        x: u * u * u * start.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * end.x,
        y: u * u * u * start.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * end.y,
      });
    }
  }
  return points;
};
/** px: points within this of the line between their neighbors are left out (fewer to draw) */
const simplifyTolerance = 0.6;
const simplify = (points) => {
  if (points.length <= 2) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    const a = points[first];
    const b = points[last];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    let worst = -1;
    let worstDistance = simplifyTolerance;
    for (let i = first + 1; i < last; i++) {
      const p = points[i];
      const distance = length > 0 ? Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / length : Math.hypot(p.x - a.x, p.y - a.y);
      if (distance > worstDistance) {
        worstDistance = distance;
        worst = i;
      }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      stack.push([first, worst], [worst, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
};

/**
 * The text's strokes, in writing order (glyph by glyph, each glyph's strokes in the font's order), laid out at
 * fontSize (smaller if the text wouldn't fit) and centered on the display
 */
const getStrokes = (font, text, requestedFontSize) => {
  // (a glyph per character: pen fonts have no ligatures)
  const glyphs = Array.from(text).map((character) => font.charToGlyph(character));
  const advance = (fontSize) => {
    const scale = fontSize / font.unitsPerEm;
    let width = 0;
    glyphs.forEach((glyph, i) => {
      width += (glyph.advanceWidth ?? 0) * scale;
      if (i + 1 < glyphs.length) width += font.getKerningValue(glyph, glyphs[i + 1]) * scale;
    });
    return width;
  };
  const margin = 20 + settings.lineWidth;
  const fontSize = Math.min(requestedFontSize, (requestedFontSize * (displayCanvas.width - 2 * margin)) / Math.max(1, advance(requestedFontSize)));
  const scale = fontSize / font.unitsPerEm;
  let x = (displayCanvas.width - advance(fontSize)) / 2;
  // (the baseline: x-height-ish letters centered vertically)
  const baseline = displayCanvas.height / 2 + fontSize * 0.2;

  const strokes = [];
  glyphs.forEach((glyph, i) => {
    let points;
    let start;
    let cursor;
    const finish = () => {
      if (points && points.length > 1) {
        const simplified = simplify(points);
        const lengths = [0];
        for (let k = 1; k < simplified.length; k++) {
          lengths.push(lengths[k - 1] + Math.hypot(simplified[k].x - simplified[k - 1].x, simplified[k].y - simplified[k - 1].y));
        }
        strokes.push({ points: simplified, lengths, length: lengths.at(-1) });
      }
      points = undefined;
    };
    for (const command of glyph.getPath(x, baseline, fontSize).commands) {
      switch (command.type) {
        case "M":
          finish();
          cursor = start = { x: command.x, y: command.y };
          points = [cursor];
          break;
        case "L":
          cursor = { x: command.x, y: command.y };
          points?.push(cursor);
          break;
        case "Q":
          points?.push(...flattenCurve(cursor, [{ x: command.x1, y: command.y1 }], { x: command.x, y: command.y }));
          cursor = { x: command.x, y: command.y };
          break;
        case "C":
          points?.push(...flattenCurve(cursor, [{ x: command.x1, y: command.y1 }, { x: command.x2, y: command.y2 }], { x: command.x, y: command.y }));
          cursor = { x: command.x, y: command.y };
          break;
        case "Z":
          if (start) points?.push({ ...start });
          finish();
          break;
      }
    }
    finish();
    x += (glyph.advanceWidth ?? 0) * scale;
    if (i + 1 < glyphs.length) x += font.getKerningValue(glyph, glyphs[i + 1]) * scale;
  });
  return { strokes, fontSize };
};

// DRAWING
/**
 * The radius `along` px into a stroke `length` long: thinner toward its start, and toward its end once the pen has
 * left it (taper: 0 none, 1 to a point)
 */
const getRadius = (along, length, isFinished) => {
  const radius = settings.lineWidth / 2;
  const taperLength = Math.min(length / 2, settings.lineWidth * 6);
  if (taperLength <= 0 || settings.taper <= 0) return radius;
  const ease = (t) => t * t * (3 - 2 * t);
  let factor = ease(Math.min(1, along / taperLength));
  if (isFinished) factor = Math.min(factor, ease(Math.min(1, (length - along) / taperLength)));
  // (in 1/4 px, what's sent)
  return Math.max(0.5, Math.round(radius * (1 - settings.taper + settings.taper * factor) * 4) / 4);
};

/**
 * The box around the strokes' ink (and the pen's width): the sprite they're drawn in. Inside a sprite (startSprite ...
 * endSprite) shapes layer: outside one, each shape replaces what's in its box, so a stroke crossing earlier ink would
 * erase some of it
 */
const getInkBox = (strokes) => {
  const points = strokes.flatMap(({ points }) => points);
  const margin = settings.lineWidth + 2;
  const left = Math.floor(Math.min(...points.map(({ x }) => x)) - margin);
  const right = Math.ceil(Math.max(...points.map(({ x }) => x)) + margin);
  const top = Math.floor(Math.min(...points.map(({ y }) => y)) - margin);
  const bottom = Math.ceil(Math.max(...points.map(({ y }) => y)) + margin);
  const width = right - left;
  const height = bottom - top;
  return { width, height, centerX: left + Math.round(width / 2), centerY: top + Math.round(height / 2) };
};

/**
 * draws the strokes up to `distance` px of pen travel, in one sprite (`box`): a sprite's shapes are placed from its
 * center, and start with the default context (so the caps and colors are set in it)
 */
const drawUpTo = async (strokes, distance, box) => {
  await displayCanvas.startSprite(box.centerX, box.centerY, box.width, box.height);
  await displayCanvas.selectLineColor(1);
  await displayCanvas.selectFillColor(1);
  await displayCanvas.setSegmentCap("round");
  let remaining = distance;
  let numberOfPoints = 0;
  for (const stroke of strokes) {
    if (remaining <= 0) break;
    const isFinished = remaining >= stroke.length;
    const drawnLength = Math.min(remaining, stroke.length);
    remaining -= stroke.length;
    // the points it's reached, and where the pen is between the last of those and the next
    const points = [];
    for (let k = 0; k < stroke.points.length && stroke.lengths[k] <= drawnLength; k++) {
      points.push({ ...stroke.points[k], radius: getRadius(stroke.lengths[k], stroke.length, isFinished) });
    }
    if (!isFinished) {
      const k = points.length;
      const t = (drawnLength - stroke.lengths[k - 1]) / (stroke.lengths[k] - stroke.lengths[k - 1] || 1);
      points.push({
        x: stroke.points[k - 1].x + (stroke.points[k].x - stroke.points[k - 1].x) * t,
        y: stroke.points[k - 1].y + (stroke.points[k].y - stroke.points[k - 1].y) * t,
        radius: getRadius(drawnLength, stroke.length, false),
      });
    }
    // (from the sprite's center, in whole pixels: smaller to send)
    points.forEach((point) => {
      point.x = Math.round(point.x - box.centerX);
      point.y = Math.round(point.y - box.centerY);
    });
    numberOfPoints += points.length;
    if (points.length == 1 || points.every((point) => point.x == points[0].x && point.y == points[0].y)) {
      // (a dot, or a stroke just started)
      await displayCanvas.drawCircle(points[0].x, points[0].y, Math.max(1, Math.round(points[0].radius)));
      continue;
    }
    // (at most 255 points a line: longer strokes in parts that share their ends)
    for (let start = 0; start < points.length - 1; start += 254) {
      await displayCanvas.drawSegments(points.slice(start, start + 255));
    }
  }
  await displayCanvas.endSprite();
  return numberOfPoints;
};

// WRITING
let writing = 0; // (each write() gets a number: an older one stops when a newer one starts)
const statsElement = document.getElementById("stats");
const setStats = (text) => (statsElement.innerText = text);

/** writes the text from the start, a frame at a time, at the pen speed (whatever the frame rate) */
const write = async () => {
  const id = ++writing;
  let font;
  try {
    font = await loadFont(document.getElementById("font").value);
  } catch (error) {
    setStats(`couldn't load the font: ${error.message}`);
    return;
  }
  if (id != writing) return;
  const { strokes, fontSize } = getStrokes(font, settings.text, settings.fontSize);
  const totalLength = strokes.reduce((sum, stroke) => sum + stroke.length, 0);
  const box = getInkBox(strokes);
  await setupColors();

  const startTime = performance.now();
  let frames = 0;
  let distance = 0;
  while (id == writing) {
    await displayCanvas.waitUntilReady();
    if (id != writing) return;
    // (where the pen is by now, so slower frames take bigger steps)
    distance = Math.min(totalLength, ((performance.now() - startTime) / 1000) * settings.speed);
    const numberOfPoints = await drawUpTo(strokes, distance, box);
    await displayCanvas.show();
    frames++;
    const seconds = (performance.now() - startTime) / 1000;
    setStats(
      `${strokes.length} strokes, ${Math.round(totalLength)} px of ink at ${Math.round(fontSize)}px · ` +
        `${numberOfPoints} points this frame · ${frames} frames in ${seconds.toFixed(1)} s (${(frames / Math.max(seconds, 0.001)).toFixed(1)} fps)`,
    );
    if (distance >= totalLength) break;
  }
};

bindInput("text", write);
bindInput("fontSize", write);
bindInput("speed");
bindInput("lineWidth", write);
bindInput("taper", write);
document.getElementById("font").addEventListener("input", write);
document.getElementById("color").addEventListener("input", write);
document.getElementById("write").addEventListener("click", write);

write();
