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
window.displayCanvas = displayCanvas;

const deviceNameElement = document.getElementById("deviceName");
const isTimingDevice = () => Boolean(displayCanvas.device?.isConnected);
const updateDeviceName = () => {
  deviceNameElement.innerText = isTimingDevice()
    ? `timing ${displayCanvas.device.name}`
    : `no glasses: timing the simulated latency ("${simulatedPresetSelect.value}")`;
};
BW.DeviceManager.addEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  if (device.isGlasses && device.isDisplayAvailable) {
    displayCanvas.device = device;
  }
});
displayCanvas.addEventListener("deviceConnected", updateDeviceName);
displayCanvas.addEventListener("deviceNotConnected", updateDeviceName);

// without glasses: which simulated latency to time (to check the page: the fit should find it again)
const simulatedPresetSelect = document.getElementById("simulatedPreset");
Object.keys(BW.DisplaySimulatedLatencyPresets).forEach((name) => simulatedPresetSelect.appendChild(new Option(name)));
simulatedPresetSelect.value = "frame";
const applySimulatedPreset = () => {
  displayCanvas.simulatedLatency = simulatedPresetSelect.value;
  updateDeviceName();
};
simulatedPresetSelect.addEventListener("input", applySimulatedPreset);
applySimulatedPreset();

// COMMANDS TO TIME
// colors: 0 background, 1 fill, 2 outline, 3 another bitmap color
const setupColors = async () => {
  await displayCanvas.clearContext();
  await displayCanvas.setColor(1, "#ffffff");
  await displayCanvas.setColor(2, "#40a0ff");
  await displayCanvas.setColor(3, "#ff8040");
  await displayCanvas.selectFillColor(1);
  await displayCanvas.selectLineColor(2);
};
/** a spot for the i-th copy of a command, spread over the screen (so copies don't all land on the same pixels) */
const spot = (i) => ({ x: 70 + ((i * 97) % 500), y: 70 + ((i * 61) % 260) });

const wave = (numberOfPoints, x, y, radius) =>
  Array.from({ length: numberOfPoints }, (_, i) => ({
    x: Math.round(x - 60 + (i * 120) / (numberOfPoints - 1)),
    y: Math.round(y + 25 * Math.sin(i / 3)),
    ...(radius ? { radius: radius(i / (numberOfPoints - 1)) } : {}),
  }));
const makeBitmap = (size, numberOfColors) => ({
  width: size,
  height: size,
  numberOfColors,
  pixels: Array.from({ length: size * size }, (_, i) => ((i % size) + Math.floor(i / size)) % numberOfColors),
});
// (a bitmap is sent in one message, at most about 226 bytes over Bluetooth: 32×32 at 1 bit per pixel is 128 bytes,
// 24×24 at 2 bits 144, 16×16 at 4 bits 128)
const bitmap2 = makeBitmap(32, 2);
const bitmap4 = makeBitmap(24, 4);
const bitmap16 = makeBitmap(16, 16);

let spriteSheet;
let isSpriteSheetUploaded = false;
/** ms to wait for the glasses to take the sprite sheet */
const spriteSheetUploadTimeout = 30_000;
/**
 * a small sprite sheet from the SDK's Roboto, uploaded at the start (before any frames, like display-text-new), so a
 * slow or failed upload shows on its own instead of in the timings
 */
const uploadSpriteSheet = async () => {
  if (!spriteSheet) {
    const font = await BW.parseFont("../../assets/font/roboto.ttf");
    spriteSheet = await BW.fontToSpriteSheet(font, { fontSize: 24, characters: "Hello", name: "calibration" });
  }
  setStatus("uploading the sprite sheet");
  let timeout;
  try {
    await Promise.race([
      displayCanvas.uploadSpriteSheet(spriteSheet),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error(`no reply after ${spriteSheetUploadTimeout / 1000} s`)), spriteSheetUploadTimeout);
      }),
    ]);
    isSpriteSheetUploaded = true;
  } catch (error) {
    console.error("sprite sheet upload", error);
    setStatus(`couldn't upload the sprite sheet (${error.message}): skipping sprite text`);
  } finally {
    clearTimeout(timeout);
  }
};
displayCanvas.addEventListener("deviceSpriteSheetUploadProgress", (event) =>
  setStatus(`uploading the sprite sheet: ${Math.round(event.message.progress * 100)}%`),
);
const setupSprites = async () => {
  await displayCanvas.selectSpriteSheet("calibration");
  await displayCanvas.selectSpriteColor(1, 1);
};

/**
 * name, what to set first (after the colors), and how to draw copy i. Each is drawn 1, n/2 and n times per frame, with n
 * enough copies to add about targetFrameWeight (so small commands aren't lost in the frames' own variation)
 */
const tests = [
  ["rect 32×32", null, (i) => displayCanvas.drawRect(spot(i).x, spot(i).y, 32, 32)],
  ["rect 200×120", null, (i) => displayCanvas.drawRect(spot(i).x, spot(i).y, 200, 120)],
  ["rect 32×32, outlined", () => displayCanvas.setLineWidth(2), (i) => displayCanvas.drawRect(spot(i).x, spot(i).y, 32, 32)],
  ["rect 32×32, rotated 30°", () => displayCanvas.setRotation(30, false), (i) => displayCanvas.drawRect(spot(i).x, spot(i).y, 32, 32)],
  ["round rect 64×40", null, (i) => displayCanvas.drawRoundRect(spot(i).x, spot(i).y, 64, 40, 10)],
  ["circle r16", null, (i) => displayCanvas.drawCircle(spot(i).x, spot(i).y, 16)],
  ["circle r60", null, (i) => displayCanvas.drawCircle(spot(i).x, spot(i).y, 60)],
  ["ellipse 60×30", null, (i) => displayCanvas.drawEllipse(spot(i).x, spot(i).y, 60, 30)],
  ["arc r40, half", null, (i) => displayCanvas.drawArc(spot(i).x, spot(i).y, 40, 0, 180, false)],
  ["regular polygon r40, 6 sides", null, (i) => displayCanvas.drawRegularPolygon(spot(i).x, spot(i).y, 40, 6)],
  [
    "polygon, 10 points",
    null,
    (i) => {
      const { x, y } = spot(i);
      const points = Array.from({ length: 10 }, (_, k) => {
        const radius = k % 2 ? 18 : 40;
        const angle = (k / 10) * Math.PI * 2;
        return { x: Math.round(x + radius * Math.cos(angle)), y: Math.round(y + radius * Math.sin(angle)) };
      });
      return displayCanvas.drawPolygon(points);
    },
  ],
  ["segment 100px, flat", () => displayCanvas.setSegmentRadius(2), (i) => displayCanvas.drawSegment(spot(i).x - 50, spot(i).y, spot(i).x + 50, spot(i).y + 30)],
  [
    "segment 100px, round caps",
    async () => {
      await displayCanvas.setSegmentRadius(2);
      await displayCanvas.setSegmentCap("round");
    },
    (i) => displayCanvas.drawSegment(spot(i).x - 50, spot(i).y, spot(i).x + 50, spot(i).y + 30),
  ],
  ["line, 40 points, flat (1px radius)", () => displayCanvas.setSegmentRadius(1), (i) => displayCanvas.drawSegments(wave(40, spot(i).x, spot(i).y))],
  [
    "line, 40 points, round (2px radius)",
    async () => {
      await displayCanvas.setSegmentRadius(2);
      await displayCanvas.setSegmentCap("round");
    },
    (i) => displayCanvas.drawSegments(wave(40, spot(i).x, spot(i).y)),
  ],
  [
    "line, 40 points, a radius at each",
    () => displayCanvas.setSegmentCap("round"),
    (i) => displayCanvas.drawSegments(wave(40, spot(i).x, spot(i).y, (t) => 1 + 5 * Math.sin(Math.PI * t))),
  ],
  [
    "cubic curves, 4, open",
    () => displayCanvas.setSegmentRadius(2),
    (i) => {
      const { x, y } = spot(i);
      const points = [{ x: x - 60, y }];
      for (let k = 0; k < 4; k++) {
        const x0 = x - 60 + k * 30;
        points.push({ x: x0 + 10, y: y - 30 }, { x: x0 + 20, y: y + 30 }, { x: x0 + 30, y });
      }
      return displayCanvas.drawCubicBezierCurves(points);
    },
  ],
  [
    "closed path, filled",
    null,
    (i) => {
      const { x, y } = spot(i);
      return displayCanvas.drawClosedPath([
        { type: "cubic", controlPoints: [{ x: x - 40, y }, { x: x - 40, y: y - 40 }, { x: x + 40, y: y - 40 }, { x: x + 40, y }] },
        { type: "cubic", controlPoints: [{ x: x + 40, y: y + 40 }, { x: x - 40, y: y + 40 }, { x: x - 40, y }] },
      ]);
    },
  ],
  [
    "bitmap 32×32, 2 colors",
    async () => {
      await displayCanvas.selectBitmapColor(0, 0);
      await displayCanvas.selectBitmapColor(1, 1);
    },
    (i) => displayCanvas.drawBitmap(spot(i).x, spot(i).y, bitmap2),
  ],
  [
    "bitmap 24×24, 4 colors",
    async () => {
      for (let k = 0; k < 4; k++) await displayCanvas.selectBitmapColor(k, k);
    },
    (i) => displayCanvas.drawBitmap(spot(i).x, spot(i).y, bitmap4),
  ],
  [
    "bitmap 16×16, 16 colors",
    async () => {
      for (let k = 0; k < 16; k++) await displayCanvas.selectBitmapColor(k, k % 4);
    },
    (i) => displayCanvas.drawBitmap(spot(i).x, spot(i).y, bitmap16),
  ],
  [
    'sprite text "Hello" (24px Roboto)',
    setupSprites,
    (i) => displayCanvas.drawSpriteText(spot(i).x, spot(i).y, "Hello"),
    () => isSpriteSheetUploaded,
  ],
].map(([name, setup, draw, isAvailable = () => true]) => ({ name, setup, draw, isAvailable }));
/** the draw weight the most copies of a command add to a frame (about 60 ms on Frame) */
const targetFrameWeight = 80;
const maxCopies = 40;

// TIMING
let isStopping = false;
/** draws a frame and times it: show() to the glasses' "ready" (or the simulated latency's) */
const timeFrame = async (draw, count) => {
  await displayCanvas.waitUntilReady();
  for (let i = 0; i < count; i++) {
    await draw(i);
  }
  const ready = displayCanvas.waitForEvent("ready");
  await displayCanvas.show();
  const { message } = await ready;
  return { time: message.drawTime, weight: displayCanvas.lastFrameDrawWeight };
};

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
/** least squares y = a + b x */
const fitLine = (points) => {
  const n = points.length;
  const meanX = points.reduce((sum, { x }) => sum + x, 0) / n;
  const meanY = points.reduce((sum, { y }) => sum + y, 0) / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  points.forEach(({ x, y }) => {
    sxx += (x - meanX) ** 2;
    sxy += (x - meanX) * (y - meanY);
    syy += (y - meanY) ** 2;
  });
  const b = sxx > 0 ? sxy / sxx : 0;
  const a = meanY - b * meanX;
  const r2 = sxx > 0 && syy > 0 ? (sxy * sxy) / (sxx * syy) : 0;
  // (the slope's standard error: how sure the fit is of b)
  const residuals = points.reduce((sum, { x, y }) => sum + (y - (a + b * x)) ** 2, 0);
  const bError = n > 2 && sxx > 0 ? Math.sqrt(residuals / (n - 2) / sxx) : Infinity;
  return { a, b, r2, bError };
};
const round = (value, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

/** @type {{ name: string, frames: { count: number, time: number, weight: number }[] }[]} */
let results = [];
let emptyFrames = [];
let preset;

const statusElement = document.getElementById("status");
const setStatus = (text) => (statusElement.innerText = text);

const run = async () => {
  isStopping = false;
  results = [];
  emptyFrames = [];
  setButtons(true);
  const trials = Math.max(1, Number(document.getElementById("trials").value) || 3);
  try {
    isSpriteSheetUploaded = false;
    await uploadSpriteSheet();
    // the frame's own cost: nothing drawn
    await setupColors();
    await timeFrame(() => {}, 0); // (sends the colors)
    for (let trial = 0; trial < trials * 6 && !isStopping; trial++) {
      setStatus(`empty frame ${trial + 1}/${trials * 6}`);
      emptyFrames.push(await timeFrame(() => {}, 0));
    }
    for (const [index, test] of tests.entries()) {
      if (isStopping) break;
      if (!test.isAvailable()) {
        console.warn(`skipped ${test.name}`);
        continue;
      }
      setStatus(`${index + 1}/${tests.length}: ${test.name} (setting up)`);
      await setupColors();
      await test.setup?.();
      // (a frame first, so the setup's messages aren't timed with the command: also gives the weight of one)
      const { weight } = await timeFrame(test.draw, 1);
      const most = Math.max(2, Math.min(maxCopies, Math.round(targetFrameWeight / Math.max(weight, 0.1))));
      const counts = [...new Set([1, Math.round(most / 2), most])];
      const result = { name: test.name, frames: [] };
      results.push(result);
      for (const count of counts) {
        for (let trial = 0; trial < trials && !isStopping; trial++) {
          setStatus(`${index + 1}/${tests.length}: ${test.name} ×${count} (${trial + 1}/${trials})`);
          result.frames.push({ count, ...(await timeFrame(test.draw, count)) });
        }
      }
      analyze();
    }
    setStatus(isStopping ? "stopped" : isSpriteSheetUploaded ? "done" : "done (without sprite text: the sprite sheet didn't upload)");
  } catch (error) {
    console.error(error);
    setStatus(`stopped: ${error.message}`);
  }
  await setupColors();
  setButtons(false);
  analyze();
};

// RESULTS
const analyze = () => {
  const frames = [...emptyFrames.map((frame) => ({ ...frame, count: 0 })), ...results.flatMap(({ frames }) => frames)];
  if (frames.length < 3) {
    return;
  }
  const refreshRate = Math.max(0, Number(document.getElementById("refreshRate").value) || 0);
  // time = base + perDraw × weight, fitted to the medians of each (command, count), so a few slow frames don't pull it
  const medianPoints = [
    { x: 0, y: median(emptyFrames.map(({ time }) => time)) },
    ...results.flatMap(({ frames }) =>
      [...new Set(frames.map(({ count }) => count))].map((count) => {
        const same = frames.filter((frame) => frame.count == count);
        return { x: median(same.map(({ weight }) => weight)), y: median(same.map(({ time }) => time)) };
      }),
    ),
  ];
  const fit = fitLine(medianPoints);
  const emptyTimes = emptyFrames.map(({ time }) => time);
  // empty frames take about the same time, or a refresh period longer (when they just miss a refresh): folded by the
  // period, they bunch up, and their spread there is the jitter (a random 0 to jitterMs has a standard deviation of
  // jitterMs / √12). Without a refresh rate, their spread is all jitter
  const period = refreshRate > 0 ? 1000 / refreshRate : 0;
  let spread;
  if (period > 0) {
    // (the circular mean of the times' phases in the period, then each one's distance from it)
    const angles = emptyTimes.map((time) => ((time % period) / period) * 2 * Math.PI);
    const meanAngle = Math.atan2(
      angles.reduce((sum, angle) => sum + Math.sin(angle), 0),
      angles.reduce((sum, angle) => sum + Math.cos(angle), 0),
    );
    const offsets = angles.map((angle) => (Math.atan2(Math.sin(angle - meanAngle), Math.cos(angle - meanAngle)) / (2 * Math.PI)) * period);
    spread = Math.sqrt(offsets.reduce((sum, offset) => sum + offset ** 2, 0) / Math.max(1, offsets.length - 1));
  } else {
    const mean = emptyTimes.reduce((sum, time) => sum + time, 0) / emptyTimes.length;
    spread = Math.sqrt(emptyTimes.reduce((sum, time) => sum + (time - mean) ** 2, 0) / Math.max(1, emptyTimes.length - 1));
  }
  const jitterMs = Math.min(period || Infinity, spread * Math.sqrt(12));
  const halfPeriod = period / 2;
  preset = {
    baseMs: round(Math.max(0, fit.a - jitterMs / 2 - halfPeriod), 1),
    perDrawMs: round(Math.max(0, fit.b), 3),
    processorSpeed: 1,
    jitterMs: round(jitterMs, 1),
    refreshRate,
  };
  const source = isTimingDevice() ? displayCanvas.device.name : `simulated "${simulatedPresetSelect.value}"`;
  document.getElementById("fitSummary").innerText =
    `${frames.length} frames from ${source}. Empty frame: ${round(median(emptyTimes), 1)} ms (median). ` +
    `Fit: ${round(fit.a, 1)} ms + ${round(fit.b, 3)} ms per weight, R² ${round(fit.r2, 3)}` +
    (fit.r2 < 0.8 ? " (low: the weights don't predict these frames well - see the commands below)" : "");
  document.getElementById("preset").innerText =
    `// measured ${new Date().toLocaleDateString()} on ${source}\n` +
    `displayCanvas.simulatedLatency = ${JSON.stringify(preset, null, 2).replace(/"(\w+)":/g, "$1:")};`;
  document.getElementById("applyPreset").disabled = false;
  document.getElementById("copyPreset").disabled = false;
  document.getElementById("download").disabled = false;

  // each command: ms per copy (time vs count), weight per copy (weight vs count)
  const tbody = document.querySelector("#results tbody");
  tbody.innerHTML = "";
  results.forEach(({ name, frames }) => {
    if (frames.length < 2) return;
    const timeFit = fitLine(frames.map(({ count, time }) => ({ x: count, y: time })));
    const weightFit = fitLine(frames.map(({ count, weight }) => ({ x: count, y: weight })));
    const msPerWeight = weightFit.b > 0 ? timeFit.b / weightFit.b : NaN;
    const ratio = preset.perDrawMs > 0 ? msPerWeight / preset.perDrawMs : NaN;
    // (only flagged when the cost is clear of the frames' variation: two standard errors)
    const isClear = Math.abs(timeFit.b) > 2 * timeFit.bError;
    // the weight that would make this command's time match the preset
    const suggestedWeight = preset.perDrawMs > 0 ? timeFit.b / preset.perDrawMs : NaN;
    const row = tbody.insertRow();
    [
      name,
      [...new Set(frames.map(({ count }) => count))].join(", "),
      `${round(timeFit.b, 2)} ± ${round(timeFit.bError, 2)}`,
      round(weightFit.b, 2),
      round(msPerWeight, 2),
      Number.isFinite(ratio) ? `${round(ratio, 2)}×` : "-",
      isClear && Number.isFinite(suggestedWeight) ? round(suggestedWeight, 2) : "-",
    ].forEach((value) => (row.insertCell().innerText = value));
    if (!isClear) row.title = "too small to measure against the frames' variation: try more frames per count";
    else if (ratio > 3 || ratio < 1 / 3) row.className = "veryOff";
    else if (ratio > 1.5 || ratio < 1 / 1.5) row.className = "off";
  });
  drawChart(frames, fit);
};

const chart = document.getElementById("chart");
const drawChart = (frames, fit) => {
  const context = chart.getContext("2d");
  const { width, height } = chart;
  const margin = 40;
  context.clearRect(0, 0, width, height);
  const maxWeight = Math.max(1, ...frames.map(({ weight }) => weight)) * 1.05;
  const maxTime = Math.max(1, ...frames.map(({ time }) => time)) * 1.05;
  const toX = (weight) => margin + (weight / maxWeight) * (width - margin * 1.5);
  const toY = (time) => height - margin - (time / maxTime) * (height - margin * 1.5);
  context.strokeStyle = "#999";
  context.fillStyle = "#333";
  context.font = "12px system-ui";
  context.beginPath();
  context.moveTo(margin, margin / 2);
  context.lineTo(margin, height - margin);
  context.lineTo(width - margin / 2, height - margin);
  context.stroke();
  context.fillText("draw weight →", width - 110, height - margin + 28);
  context.fillText("ms ↑", margin + 6, margin / 2 + 4);
  for (let i = 0; i <= 4; i++) {
    context.fillText(String(Math.round((maxTime * i) / 4)), 4, toY((maxTime * i) / 4) + 4);
    context.fillText(String(Math.round((maxWeight * i) / 4)), toX((maxWeight * i) / 4) - 6, height - margin + 14);
  }
  frames.forEach(({ weight, time, count }) => {
    context.fillStyle = count == 0 ? "#888" : "#2a6fdb";
    context.beginPath();
    context.arc(toX(weight), toY(time), 3, 0, Math.PI * 2);
    context.fill();
  });
  context.strokeStyle = "#e0402a";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(toX(0), toY(fit.a));
  context.lineTo(toX(maxWeight), toY(fit.a + fit.b * maxWeight));
  context.stroke();
  context.lineWidth = 1;
};

// BUTTONS
const runButton = document.getElementById("run");
const stopButton = document.getElementById("stop");
const setButtons = (isRunning) => {
  runButton.disabled = isRunning;
  stopButton.disabled = !isRunning;
  toggleConnectionButton.disabled = isRunning;
  simulatedPresetSelect.disabled = isRunning;
};
runButton.addEventListener("click", run);
stopButton.addEventListener("click", () => {
  isStopping = true;
  setStatus("stopping after this frame...");
});
document.getElementById("refreshRate").addEventListener("input", analyze);
document.getElementById("applyPreset").addEventListener("click", () => {
  displayCanvas.simulatedLatency = preset;
  setStatus("the simulated latency is now the fitted preset (used without glasses)");
});
document.getElementById("copyPreset").addEventListener("click", async () => {
  await navigator.clipboard.writeText(document.getElementById("preset").innerText);
  setStatus("copied");
});
document.getElementById("download").addEventListener("click", () => {
  const json = JSON.stringify(
    {
      device: isTimingDevice() ? displayCanvas.device.name : `simulated ${simulatedPresetSelect.value}`,
      date: new Date().toISOString(),
      preset,
      emptyFrames,
      results,
    },
    null,
    2,
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  link.download = "display-calibration.json";
  link.click();
});
