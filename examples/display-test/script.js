import * as BW from "brilliantwear";

// Display Test: test frames for a device's display, each timed from its show to the device's "ready"

// DEVICE
const device = new BW.Device();
window.device = device;
window.BW = BW;

const toggleConnectionButton = document.getElementById("toggleConnection");
toggleConnectionButton.addEventListener("click", () =>
  device.toggleConnection(),
);
device.addEventListener("connectionStatus", () => {
  let innerText = device.connectionStatus;
  switch (device.connectionStatus) {
    case "notConnected":
      innerText = "connect";
      break;
    case "connected":
      innerText = "disconnect";
      break;
  }
  toggleConnectionButton.innerText = innerText;
  updateInformation();
});

// LOG
const logElement = document.getElementById("log");
const log = (...strings) => {
  const time = new Date().toLocaleTimeString();
  logElement.textContent += `${time} ${strings.join(" ")}\n`;
  logElement.scrollTop = logElement.scrollHeight;
  console.log(...strings);
};
document.getElementById("clearLog").addEventListener("click", () => {
  logElement.textContent = "";
});

// DISPLAY CANVAS (draws the preview, and sends the same drawing to the device)
const displayCanvas = new BW.DisplayCanvas();
displayCanvas.canvas = document.getElementById("display");
window.displayCanvas = displayCanvas;

device.addEventListener("connected", async () => {
  if (!device.isDisplayAvailable) {
    log("this device has no display");
    return;
  }
  displayCanvas.device = device;
  log(
    `display: ${device.displayInformation.width}x${device.displayInformation.height},`,
    `${device.numberOfDisplayColors} colors`,
  );
  updateRefreshModes();
  updateInformation();
  await uploadFont();
});

// INFORMATION
const informationBody = document.querySelector("#information tbody");
const swatches = (colors) =>
  colors
    .map(
      (color) =>
        `<span class="swatch" style="background:${color}" title="${color}"></span>`,
    )
    .join(" ");
const updateInformation = () => {
  const rows = [];
  rows.push(["connection", device.connectionStatus]);
  if (device.isConnected) {
    rows.push(["name", device.name ?? ""]);
    rows.push([
      "battery",
      device.batteryLevel == undefined ? "?" : `${device.batteryLevel}%`,
    ]);
    rows.push(["charging", device.chargingStatus ?? "?"]);
  }
  const information = device.isConnected
    ? device.displayInformation
    : undefined;
  if (information) {
    rows.push(["size", `${information.width} x ${information.height}`]);
    rows.push([
      "colors",
      `${device.numberOfDisplayColors} (pixel depth ${information.pixelDepth})`,
    ]);
    rows.push([
      "fixed colors",
      information.fixedColors
        ? swatches(information.fixedColors)
        : "none (full color)",
    ]);
    rows.push(["see-through", information.isSeeThrough]);
    rows.push(["round", information.isRound]);
    rows.push([
      "refresh modes",
      information.refreshModes?.join(", ") ?? "none to choose",
    ]);
    rows.push(["palette now", swatches(displayCanvas.colors)]);
  }
  informationBody.innerHTML = rows
    .map(([name, value]) => `<tr><td>${name}</td><td>${value}</td></tr>`)
    .join("");
};
device.addEventListener("batteryLevel", () => updateInformation());
device.addEventListener("isCharging", () => {
  log(`charging: ${device.chargingStatus}`);
  updateInformation();
});
displayCanvas.addEventListener("color", () => updateInformation());
updateInformation();

// REFRESH MODE
const refreshModeSelect = document.getElementById("refreshMode");
const updateRefreshModes = () => {
  const refreshModes = device.displayInformation?.refreshModes;
  refreshModeSelect.innerHTML = "";
  refreshModeSelect.disabled = !refreshModes;
  if (!refreshModes) {
    return;
  }
  refreshModes.forEach((refreshMode) =>
    refreshModeSelect.appendChild(new Option(refreshMode)),
  );
  refreshModeSelect.value = device.displayRefreshMode;
};
refreshModeSelect.addEventListener("input", async () => {
  await device.setDisplayRefreshMode(refreshModeSelect.value);
});
device.addEventListener("displayConfiguration", () => {
  if (device.displayRefreshMode) {
    refreshModeSelect.value = device.displayRefreshMode;
    log(`refresh mode: ${device.displayRefreshMode}`);
  }
});

// FONT (for the text test: a sprite sheet uploaded to the device)
const fontSize = 48;
let fontSpriteSheet;
let fontLineHeight = 0;
const loadFont = async () => {
  if (fontSpriteSheet) {
    return;
  }
  // (a font in this repo, so it works offline)
  const response = await fetch(
    "../8thwall/external/xrextras-shared-resources/fonts/Nunito-Regular.ttf",
  );
  const font = await BW.parseFont(await response.arrayBuffer());
  fontSpriteSheet = await BW.fontToSpriteSheet(font, {
    fontSize,
    name: "test",
    render: "vector",
    characterSet: "ascii",
  });
  fontLineHeight = Math.ceil(BW.getFontMaxHeight(font, fontSize));
};
const uploadFont = async () => {
  try {
    await loadFont();
    log("uploading the font...");
    const startTime = performance.now();
    await displayCanvas.uploadSpriteSheet(fontSpriteSheet);
    await displayCanvas.selectSpriteSheet(fontSpriteSheet.name);
    await displayCanvas.setSpritesLineHeight(fontLineHeight);
    log(`font uploaded (${Math.round(performance.now() - startTime)} ms)`);
  } catch (error) {
    log(`font: ${error.message} (the text test won't work)`);
  }
};

// TESTS
// Each draws one frame (top-left aligned, color 0 = background, 1 = ink, ...) and shows it
const width = () => displayCanvas.width;
const height = () => displayCanvas.height;
// sizes are for the badge's 960 x 672, scaled to fit other displays
const scale = () => Math.min(width() / 960, height() / 672);
const setup = async () => {
  await displayCanvas.setHorizontalAlignment("start");
  await displayCanvas.setVerticalAlignment("start");
  await displayCanvas.setRotation(0, false);
  await displayCanvas.setLineWidth(0);
  await displayCanvas.selectFillColor(1);
  await displayCanvas.selectLineColor(1);
};
const rect = (x, y, w, h) => displayCanvas.drawRect(x, y, w, h);
let counter = 0;

const tests = {
  blank: async () => {},

  ink: async () => {
    await rect(0, 0, width(), height());
  },

  edges: async () => {
    // a 1 px frame, corner squares, a center cross: what's at the very edges, and if it lines up
    const w = width(),
      h = height();
    await rect(0, 0, w, 1);
    await rect(0, h - 1, w, 1);
    await rect(0, 0, 1, h);
    await rect(w - 1, 0, 1, h);
    const s = Math.round(40 * scale());
    await rect(0, 0, s, s);
    await rect(w - s, 0, s, s);
    await rect(0, h - s, s, s);
    await rect(w - s, h - s, s, s);
    await rect(w / 2 - 1, h / 2 - 60, 2, 120);
    await rect(w / 2 - 60, h / 2 - 1, 120, 2);
  },

  shapes: async () => {
    await displayCanvas.setHorizontalAlignment("center");
    await displayCanvas.setVerticalAlignment("center");
    // (apart: each drawing replaces its whole box on the device)
    const s = scale();
    const x = (i) => (width() * (2 * i + 1)) / 8;
    const y = height() / 4;
    await displayCanvas.drawCircle(x(0), y, 90 * s);
    await displayCanvas.drawEllipse(x(1), y, 110 * s, 60 * s);
    await displayCanvas.drawRoundRect(x(2), y, 200 * s, 150 * s, 30 * s);
    await displayCanvas.drawRegularPolygon(x(3), y, 90 * s, 6);
    // outlines: a line width, no fill
    await displayCanvas.setLineWidth(Math.max(1, Math.round(6 * s)));
    await displayCanvas.setIgnoreFill(true);
    const y2 = (height() * 3) / 4;
    await displayCanvas.drawCircle(x(0), y2, 90 * s);
    await displayCanvas.drawRect(x(1), y2, 200 * s, 150 * s);
    await displayCanvas.drawRegularPolygon(x(2), y2, 90 * s, 3);
    await displayCanvas.drawArc(x(3), y2, 80 * s, 0, 270, false);
    await displayCanvas.setIgnoreFill(false);
  },

  lines: async () => {
    // line widths 1..12, then round caps
    for (let i = 0; i < 12; i++) {
      const x = 40 + i * ((width() - 80) / 11);
      await displayCanvas.setSegmentRadius((i + 1) / 2);
      await displayCanvas.drawSegment(x, 40, x + 40, height() / 2 - 20);
    }
    await displayCanvas.setSegmentCap("round");
    const spacing = (height() / 2 - 40) / 6;
    for (let i = 0; i < 6; i++) {
      const y = height() / 2 + 20 + spacing * (i + 0.5);
      await displayCanvas.setSegmentRadius(
        Math.min(2 + i * 3, spacing / 2 - 2),
      );
      await displayCanvas.drawSegment(80, y, width() - 80, y);
    }
    await displayCanvas.setSegmentCap("flat");
    await displayCanvas.setSegmentRadius(1);
  },

  checkerboard: async () => {
    const size = Math.round(48 * scale());
    for (let y = 0; y < height(); y += size) {
      for (let x = (y / size) % 2 ? size : 0; x < width(); x += size * 2) {
        await rect(x, y, size, size);
      }
    }
  },

  text: async () => {
    if (!fontSpriteSheet) {
      log("text: no font (yet)");
      return;
    }
    await displayCanvas.drawSpriteText(
      40,
      40,
      "Hello, badge!\nThe quick brown fox\njumps over the lazy dog.\n0123456789 !?#&%",
      {
        colorIndex: 1,
      },
    );
  },

  colors: async () => {
    // a bar in each color slot, with its number: on fixed-color displays, each shows as the nearest fixed color
    const n = displayCanvas.numberOfColors;
    const barWidth = width() / n;
    for (let i = 0; i < n; i++) {
      await displayCanvas.selectFillColor(i);
      await rect(i * barWidth, 0, barWidth, height());
    }
    log(`colors: ${displayCanvas.colors.join(", ")}`);
  },

  counter: async () => {
    // a growing bar and a moving box: for timing frame after frame (try the "partial" refresh mode)
    counter++;
    const progress = (counter % 20) / 20;
    await rect(40, height() / 2 - 40, (width() - 80) * progress, 80);
    await rect(
      40 + ((counter * 37) % (width() - 160)),
      height() / 2 + 100,
      80,
      80,
    );
    await displayCanvas.setLineWidth(2);
    await displayCanvas.setIgnoreFill(true);
    await rect(40, height() / 2 - 40, width() - 80, 80);
    await displayCanvas.setIgnoreFill(false);
    await displayCanvas.setLineWidth(0);
  },
};

let selectedTest = "blank";
let isDrawing = false;
const runTest = async (name) => {
  selectedTest = name;
  if (!device.isConnected || !device.isDisplayAvailable) {
    log("connect a device with a display first");
    return;
  }
  if (isDrawing || !displayCanvas.isReady) {
    log(`${name}: still drawing the previous frame`);
    return;
  }
  isDrawing = true;
  try {
    await setup();
    await tests[name]();
    log(`${name}: show`);
    await displayCanvas.show();
  } catch (error) {
    isDrawing = false;
    log(`${name}: ${error.message}`);
  }
};
displayCanvas.addEventListener("ready", (event) => {
  if (!isDrawing) {
    return;
  }
  isDrawing = false;
  const { drawTime, frameInterval } = event.message;
  log(
    `${selectedTest}: on screen after ${Math.round(drawTime)} ms`,
    frameInterval
      ? `(${Math.round(frameInterval)} ms since the last frame)`
      : "",
  );
  if (loopCheckbox.checked) {
    setTimeout(() => runTest(selectedTest));
  }
});

const testsContainer = document.getElementById("tests");
Object.keys(tests).forEach((name) => {
  const button = document.createElement("button");
  button.innerText = name;
  button.addEventListener("click", () => runTest(name));
  testsContainer.appendChild(button);
});
const loopCheckbox = document.getElementById("loop");
