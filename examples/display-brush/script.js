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
/** @type {HTMLCanvasElement} */
const canvasElement = document.getElementById("display");
const displayCanvas = new BW.DisplayCanvas();
displayCanvas.canvas = canvasElement;
window.displayCanvas = displayCanvas;

BW.DeviceManager.addEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  if (device.isGlasses && device.isDisplayAvailable) {
    displayCanvas.device = device;
  }
});

// (color 1: the brush, filling the strokes; color 0: the background)
const brushColorIndex = 1;
const setupColors = async () => {
  await displayCanvas.setColor(brushColorIndex, document.getElementById("color").value);
  await displayCanvas.selectFillColor(brushColorIndex);
  await displayCanvas.selectLineColor(brushColorIndex);
  await displayCanvas.setSegmentCap("round");
};
// (once glasses are connected and set up, the canvas has their colors: the brush's is set again, and the strokes
// drawn on them)
displayCanvas.addEventListener("deviceConnected", async () => {
  await setupColors();
  draw();
});
document.getElementById("color").addEventListener("input", async () => {
  await setupColors();
  draw();
});

// BRUSH SETTINGS
const minRadiusInput = document.getElementById("minRadius");
const maxRadiusInput = document.getElementById("maxRadius");
const updateRadiusLabels = () => {
  document.getElementById("minRadiusValue").innerText = minRadiusInput.value;
  document.getElementById("maxRadiusValue").innerText = maxRadiusInput.value;
};
minRadiusInput.addEventListener("input", updateRadiusLabels);
maxRadiusInput.addEventListener("input", updateRadiusLabels);
updateRadiusLabels();

// STROKES
/** @typedef {{x: number, y: number, radius: number}} BrushPoint */
/** @type {BrushPoint[][]} */
const strokes = [];
/** @type {WeakMap<BrushPoint[], BrushPoint[]>} finished strokes, simplified (once) */
const simplifiedStrokes = new WeakMap();

// SIMPLIFYING: fewer points to send and draw (each point is a segment and a round joint on the glasses)
/** px: a point can be left out if the line without it passes within this of it */
const maxPositionError = 1;
/** px: ...and if the width there without it (in between its neighbors') is within this of its own */
const maxRadiusError = 0.5;
/**
 * The stroke with the points it doesn't need left out (Ramer-Douglas-Peucker, also keeping points where the width
 * changes): straight runs become one segment, gentle curves a few
 */
const simplifyStroke = (stroke) => {
  if (stroke.length <= 2) {
    return stroke;
  }
  const keep = new Uint8Array(stroke.length);
  keep[0] = keep[stroke.length - 1] = 1;
  const stack = [[0, stroke.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop();
    const a = stroke[first];
    const b = stroke[last];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    let worst = -1;
    let worstError = 0;
    for (let i = first + 1; i < last; i++) {
      const p = stroke[i];
      // where along the line it is (0 to 1), and how far from it
      const t = lengthSquared > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared)) : 0;
      const positionError = Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)) / maxPositionError;
      const radiusError = Math.abs(p.radius - (a.radius + (b.radius - a.radius) * t)) / maxRadiusError;
      const error = Math.max(positionError, radiusError);
      if (error > worstError) {
        worstError = error;
        worst = i;
      }
    }
    if (worstError > 1) {
      keep[worst] = 1;
      stack.push([first, worst], [worst, last]);
    }
  }
  return stroke.filter((_, i) => keep[i]);
};
/** the points a stroke is drawn with: finished ones simplified once, the one being drawn every time */
const getDrawnStroke = (stroke) => {
  if (stroke == currentStroke) {
    return simplifyStroke(stroke);
  }
  let simplified = simplifiedStrokes.get(stroke);
  if (!simplified) {
    simplified = simplifyStroke(stroke);
    simplifiedStrokes.set(stroke, simplified);
  }
  return simplified;
};
/** @type {BrushPoint[] | undefined} */
let currentStroke;
let lastTime = 0;
let smoothedRadius = 0;

/** the pointer's position, in the display's pixels */
const toDisplayPoint = (event) => {
  const rect = canvasElement.getBoundingClientRect();
  return {
    x: Math.round(((event.clientX - rect.left) / rect.width) * displayCanvas.width),
    y: Math.round(((event.clientY - rect.top) / rect.height) * displayCanvas.height),
  };
};
/**
 * the radius for this point: the pen's (or finger's) pressure if it has one; with a mouse (no pressure), its speed -
 * thinner when faster, like ink
 */
const getRadius = (event, distance, duration) => {
  const minRadius = Number(minRadiusInput.value);
  const maxRadius = Math.max(minRadius, Number(maxRadiusInput.value));
  const hasPressure = event.pointerType != "mouse" && event.pressure > 0 && event.pressure != 0.5;
  document.getElementById("widthSource").innerText = hasPressure ? `${event.pointerType} pressure` : "speed";
  let amount;
  if (hasPressure) {
    amount = event.pressure;
  } else {
    const speed = duration > 0 ? distance / duration : 0; // (px per ms)
    amount = 1 - Math.min(1, speed / 2);
  }
  const radius = minRadius + (maxRadius - minRadius) * amount;
  // (smoothed, so the width doesn't jump between points)
  smoothedRadius = smoothedRadius ? smoothedRadius + (radius - smoothedRadius) * 0.35 : radius;
  return Math.round(smoothedRadius * 4) / 4;
};

canvasElement.addEventListener("pointerdown", (event) => {
  canvasElement.setPointerCapture(event.pointerId);
  smoothedRadius = 0;
  lastTime = event.timeStamp;
  const point = toDisplayPoint(event);
  currentStroke = [{ ...point, radius: getRadius(event, 0, 0) }];
  strokes.push(currentStroke);
  draw();
});
canvasElement.addEventListener("pointermove", (event) => {
  if (!currentStroke) {
    return;
  }
  // (every pointer update since the last event: pens report more often than the page draws)
  const coalescedEvents = event.getCoalescedEvents?.() ?? [];
  for (const _event of coalescedEvents.length > 0 ? coalescedEvents : [event]) {
    const point = toDisplayPoint(_event);
    const last = currentStroke.at(-1);
    const distance = Math.hypot(point.x - last.x, point.y - last.y);
    // (a point every few pixels is plenty, and keeps the strokes small)
    if (distance < 3) {
      continue;
    }
    currentStroke.push({ ...point, radius: getRadius(_event, distance, _event.timeStamp - lastTime) });
    lastTime = _event.timeStamp;
  }
  draw();
});
const endStroke = () => {
  currentStroke = undefined;
  draw();
};
canvasElement.addEventListener("pointerup", endStroke);
canvasElement.addEventListener("pointercancel", endStroke);

document.getElementById("undo").addEventListener("click", () => {
  strokes.pop();
  draw();
});
document.getElementById("clear").addEventListener("click", () => {
  strokes.length = 0;
  draw();
});

// DRAWING
let isDrawing = false;
let isWaitingToRedraw = false;
/** draws every stroke (once the previous frame is done: the glasses take a moment to show one) */
const draw = async () => {
  if (isDrawing) {
    isWaitingToRedraw = true;
    return;
  }
  isDrawing = true;
  let numberOfPoints = 0;
  let numberOfDrawnPoints = 0;
  for (const _stroke of strokes) {
    numberOfPoints += _stroke.length;
    const stroke = getDrawnStroke(_stroke);
    numberOfDrawnPoints += stroke.length;
    if (stroke.length == 1) {
      // (a dot)
      const [{ x, y, radius }] = stroke;
      await displayCanvas.drawCircle(x, y, radius);
      continue;
    }
    // (a drawSegments has at most 255 points: longer strokes are drawn in parts that share their ends)
    for (let start = 0; start < stroke.length - 1; start += 254) {
      await displayCanvas.drawSegments(stroke.slice(start, start + 255));
    }
  }
  document.getElementById("stats").innerText =
    `${strokes.length} strokes, ${numberOfPoints} points (${numberOfDrawnPoints} drawn after simplifying)`;
  await displayCanvas.show();
};
displayCanvas.addEventListener("ready", () => {
  isDrawing = false;
  if (isWaitingToRedraw) {
    isWaitingToRedraw = false;
    draw();
  }
});

await setupColors();
draw();
