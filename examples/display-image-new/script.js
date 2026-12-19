import * as BW from "brilliantwear";
window.BW = BW;

// A minimal image example: reduce an image to a few colors as a sprite sheet, upload it, and draw it in a
// drawCallback. Works the same with a device connected or with only the canvas preview.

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
window.display = display;

BW.DeviceManager.addEventListener("deviceConnected", (event) => {
  const { device } = event.message;
  if (device.isDisplayAvailable) {
    display.device = device;
    if ("compressFiles" in device) device.compressFiles = compressUploadsCheckbox.checked;
    renderUploads();
    updateSpriteSheet(); // the device's file size limit may differ
  }
});

// STATUS

const statusElement = document.getElementById("status");
const progressElement = document.getElementById("progress");
/** @param {string} text @param {number} [progress] 0-1, or undefined for no bar */
const setStatusText = (text, progress) => {
  statusElement.innerText = text;
  progressElement.hidden = progress == undefined;
  if (progress != undefined) {
    progressElement.value = progress;
  }
};
const setStatus = setStatusText;
display.addEventListener("deviceSpriteSheetUploadStart", () => !isStreaming && setStatus("uploading image", 0));
display.addEventListener("deviceSpriteSheetUploadProgress", (event) =>
  !isStreaming && setStatus("uploading image", event.message.progress),
);

// SETTINGS

const settings = {
  width: 200,
  numberOfColors: 4,
  dither: "floyd-steinberg",
  resize: "smooth",
  transparent: false,
  background: "#000000",
  blackBackground: true,
  x: 20,
  rotation: 0,
  y: 20,
  scale: 1,
  latency: "frame",
};

// IMAGE
// Any image the browser can decode: a file, a dropped or pasted image, or the generated sample.

/** @type {CanvasImageSource & { width: number, height: number } | undefined} */
let image;

/** loads an image (BW.loadImage: a URL, a file's bytes or a Blob -> something to draw) */
const setImage = async (source) => {
  stopStream();
  setStatus("loading image");
  replaceImage(await BW.loadImage(source));
  await updateSpriteSheet();
};
/** the new image (an ImageBitmap from the camera is freed once it's replaced) */
const replaceImage = (newImage) => {
  const oldImage = image;
  image = newImage;
  if (oldImage && oldImage != image && oldImage instanceof ImageBitmap && oldImage.isCamera) {
    oldImage.close();
  }
};

document.getElementById("file").addEventListener("input", (event) => {
  const file = event.target.files[0];
  if (file) setImage(file);
});
window.addEventListener("dragover", (event) => {
  event.preventDefault();
  document.body.classList.add("dragging");
});
window.addEventListener("dragleave", () => document.body.classList.remove("dragging"));
window.addEventListener("drop", (event) => {
  event.preventDefault();
  document.body.classList.remove("dragging");
  const file = [...event.dataTransfer.files].find((file) => file.type.startsWith("image/"));
  if (file) setImage(file);
});
window.addEventListener("paste", (event) => {
  const file = [...event.clipboardData.files].find((file) => file.type.startsWith("image/"));
  if (file) setImage(file);
});

/** a sunset with gradients (to show dithering), hard shapes and a semi-transparent sun glow */
const makeSampleImage = async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 400;
  const ctx = canvas.getContext("2d");
  const sky = ctx.createLinearGradient(0, 0, 0, 280);
  sky.addColorStop(0, "#1b2a6b");
  sky.addColorStop(0.6, "#e0607e");
  sky.addColorStop(1, "#ffc46b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 640, 400);
  const glow = ctx.createRadialGradient(320, 250, 10, 320, 250, 160);
  glow.addColorStop(0, "rgba(255, 240, 180, 0.9)");
  glow.addColorStop(1, "rgba(255, 240, 180, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 640, 400);
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath();
  ctx.arc(320, 250, 55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2b1d3a";
  ctx.beginPath();
  ctx.moveTo(0, 400);
  [[0, 290], [120, 210], [210, 280], [330, 190], [450, 270], [540, 220], [640, 300], [640, 400]].forEach(
    ([x, y]) => ctx.lineTo(x, y),
  );
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 48px system-ui, sans-serif";
  ctx.fillText("BrilliantWear", 24, 70);
  return createImageBitmap(canvas);
};
document.getElementById("sample").addEventListener("click", async () => {
  stopStream();
  replaceImage(await makeSampleImage());
  updateSpriteSheet();
});

// CAMERA
// The computer's camera (getUserMedia: https or localhost): take a picture, or stream. Streaming sends a frame, waits
// for the display to have drawn it, then sends the next, so it goes as fast as the connection allows. Each frame is a
// new sprite sheet uploaded to the device (compressed when the device accepts that), so a smaller width, fewer colors
// and "ordered" dither (no shimmering between frames) make it faster and steadier

const video = document.getElementById("video");
const cameraFigure = document.getElementById("cameraFigure");
const toggleCameraButton = document.getElementById("toggleCamera");
const cameraChoice = document.getElementById("cameraChoice");
const cameraSelect = document.getElementById("cameraSelect");
const mirrorCheckbox = document.getElementById("mirror");
const takePictureButton = document.getElementById("takePicture");
const toggleStreamButton = document.getElementById("toggleStream");
const lockColorsCheckbox = document.getElementById("lockColors");

/** @type {MediaStream | undefined} */
let cameraStream;
let isStreaming = false;

const renderCamera = () => {
  toggleCameraButton.innerText = cameraStream ? "stop camera" : "start camera";
  cameraFigure.hidden = !cameraStream;
  cameraChoice.hidden = !cameraStream || cameraSelect.options.length < 2;
  takePictureButton.disabled = !cameraStream || isStreaming;
  toggleStreamButton.disabled = !cameraStream;
  toggleStreamButton.innerText = isStreaming ? "stop stream" : "stream";
  lockColorsCheckbox.disabled = !cameraStream;
  video.classList.toggle("mirrored", mirrorCheckbox.checked);
};

const startCamera = async (deviceId) => {
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus("no camera access here (it needs https or localhost)");
    return;
  }
  stopCamera();
  try {
    setStatus("starting camera");
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: deviceId ? { deviceId: { exact: deviceId } } : { width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
  } catch (error) {
    setStatus(`couldn't start the camera: ${error.message ?? error}`);
    return;
  }
  video.srcObject = cameraStream;
  await video.play().catch(() => {});
  // the cameras (their names are only shown once the page may use one)
  const currentId = cameraStream.getVideoTracks()[0]?.getSettings().deviceId;
  const cameras = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind == "videoinput");
  cameraSelect.replaceChildren(
    ...cameras.map((camera, index) => new Option(camera.label || `camera ${index + 1}`, camera.deviceId)),
  );
  if (currentId) cameraSelect.value = currentId;
  setStatus("");
  renderCamera();
};
const stopCamera = () => {
  stopStream();
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = undefined;
  video.srcObject = null;
  renderCamera();
};
toggleCameraButton.addEventListener("click", () => (cameraStream ? stopCamera() : startCamera()));
cameraSelect.addEventListener("input", () => startCamera(cameraSelect.value));
mirrorCheckbox.addEventListener("input", renderCamera);

/** the camera's current frame, as an image (mirrored if "mirror" is on, like the preview) */
const frameCanvas = document.createElement("canvas");
const grabFrame = async () => {
  if (!video.videoWidth) {
    await new Promise((resolve) => video.addEventListener("loadeddata", resolve, { once: true }));
  }
  frameCanvas.width = video.videoWidth;
  frameCanvas.height = video.videoHeight;
  const ctx = frameCanvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (mirrorCheckbox.checked) {
    ctx.translate(frameCanvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0);
  const frame = await createImageBitmap(frameCanvas);
  frame.isCamera = true;
  return frame;
};

takePictureButton.addEventListener("click", async () => {
  replaceImage(await grabFrame());
  updateSpriteSheet();
});

// Each frame gets its own palette. Its colors are kept in the slots of the nearest of the last frame's (matchColors),
// so the palette doesn't reshuffle between frames. "lock colors" goes further: every frame is drawn with the colors
// the stream had when it was checked (colors), so the palette never changes (steadiest, but a new scene keeps old colors)
/** @type {string[] | undefined} */
let lockedColors;
lockColorsCheckbox.addEventListener("input", () => {
  lockedColors = lockColorsCheckbox.checked ? spriteSheet?.palettes[0]?.colors.slice() : undefined;
});
/** the palette options for the next stream frame */
const getStreamColorOptions = () => {
  if (!isStreaming) return {};
  const previousColors = spriteSheet?.palettes[0]?.colors;
  if (lockColorsCheckbox.checked) {
    if (lockedColors?.length != settings.numberOfColors) {
      lockedColors = previousColors?.length == settings.numberOfColors ? previousColors.slice() : undefined;
    }
    if (lockedColors) return { colors: lockedColors };
  }
  return previousColors ? { matchColors: previousColors } : {};
};

let streamFrames = 0;
let streamStartTime = 0;
const stream = async () => {
  isStreaming = true;
  streamFrames = 0;
  streamStartTime = performance.now();
  renderCamera();
  setStatus("streaming");
  while (isStreaming && cameraStream) {
    replaceImage(await grabFrame());
    await updateSpriteSheet().catch(() => {}); // (shown in the status by updateSpriteSheet)
    streamFrames++;
    const seconds = (performance.now() - streamStartTime) / 1000;
    if (isStreaming) setStatus(`streaming: ${(streamFrames / seconds).toFixed(1)} frames per second`);
  }
};
const stopStream = () => {
  if (!isStreaming) return;
  isStreaming = false;
  setStatus("");
  renderCamera();
};
toggleStreamButton.addEventListener("click", () => (isStreaming ? stopStream() : stream()));
renderCamera();

// SPRITE SHEET
// The image as a sprite sheet: a bitmap sprite with its colors in the sheet's palette. Images that fit the device's
// file size limit are uploaded once; bigger ones are split into strips that each fit, sent one at a time when drawing.

/** @type {BW.DisplaySpriteSheet | undefined} */
let spriteSheet;
/** uploaded once (true), or sent strip by strip each time it's drawn (false) */
let isUploaded = false;
let buildTime = 0;
const defaultMaxFileLength = 14 * 1024; // without a device

const getMaxFileLength = () =>
  display.device?.isConnected ? display.device.maxFileLength : defaultMaxFileLength;

// one at a time: a slider change, a picture and a stream's frames each build after the last one finished
let updateChain = Promise.resolve();
/** builds and uploads the sprite sheet for the image, then draws it (resolves once the frame is drawn) */
const updateSpriteSheet = () => {
  const update = updateChain.then(buildAndDraw);
  updateChain = update.catch((error) => {
    console.error(error);
    setStatus(`couldn't show the image: ${error.message ?? error}`);
  });
  return update;
};
const buildAndDraw = async () => {
  if (!image) {
    return;
  }
  // (no status while streaming: it would flicker every frame)
  const setStatus = isStreaming ? () => {} : setStatusText;
  const width = settings.width;
  const height = Math.max(1, Math.round((width * image.height) / image.width));
  drawOriginal(width, height);

  setStatus("reducing colors");
  const start = performance.now();
  const maxFileLength = getMaxFileLength();
  const newSpriteSheet = await BW.imageToSpriteSheet(image, {
    name: "image",
    width,
    height,
    numberOfColors: settings.numberOfColors, // 2, 4 or 16: 1, 2 or 4 bits per pixel
    dither: settings.dither, // how in-between colors are drawn
    resize: settings.resize, // "smooth" for photos, "pixelated" for pixel art
    transparent: settings.transparent, // mostly transparent pixels -> color 0 (the display's background)
    background: settings.background, // what semi-transparent pixels blend over
    maxFileLength, // bigger images are split into strips (sprites "image0", "image1"...) that each fit
    ...getStreamColorOptions(), // while streaming: keep the colors in their slots (or locked)
  });
  buildTime = performance.now() - start;

  // one file the device can hold: upload it now, and just draw it from then on
  isUploaded = display.serializeSpriteSheet(newSpriteSheet).byteLength <= maxFileLength;
  if (isUploaded) {
    await timeUpload("sheet", newSpriteSheet, () => display.uploadSpriteSheet(newSpriteSheet));
  }
  setStatus("");
  spriteSheet = newSpriteSheet;
  updateStats();
  // (resolves once the frame is drawn: on the device, when it's ready for the next). Strips are uploaded while drawing
  await (isUploaded ? display.draw() : timeUpload("strips", newSpriteSheet, () => display.draw()));
};

// debounced, since rebuilding on every slider step is wasteful
let updateTimeout;
const scheduleUpdate = () => {
  clearTimeout(updateTimeout);
  updateTimeout = setTimeout(updateSpriteSheet, 150);
};

// the original at the same size, to compare with the display
const originalCanvas = document.getElementById("original");
const drawOriginal = (width, height) => {
  originalCanvas.width = width;
  originalCanvas.height = height;
  const ctx = originalCanvas.getContext("2d");
  ctx.imageSmoothingEnabled = settings.resize == "smooth";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);
  originalCanvas.style.width = `${width * settings.scale}px`;
};

// DRAW

// the image's size in pixels (its strips stacked)
const getImageSize = () => ({
  width: spriteSheet.sprites[0].width,
  height: spriteSheet.sprites.reduce((sum, sprite) => sum + sprite.height, 0),
});

// Frame draws a sprite into one buffer of 640 * 400 / 4 bytes (a quarter of the display at 4 bits per pixel), then
// shows it. The image fits as one sprite if its box on the display (turned, scaled, cut to the screen) fits that
// buffer at the bits per pixel its colors need: always with 2 or 4 colors, up to 128,000 pixels with 16
const maxSpriteBufferLength = (640 * 400) / 4;
const fitsInOneSprite = () => {
  const { width, height } = getImageSize();
  const angle = (settings.rotation * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  const [scaledWidth, scaledHeight] = [width * settings.scale, height * settings.scale];
  const [boxWidth, boxHeight] = [scaledWidth * cos + scaledHeight * sin, scaledWidth * sin + scaledHeight * cos];
  // the box around the image's center, cut to the display
  const centerX = settings.x + scaledWidth / 2;
  const centerY = settings.y + scaledHeight / 2;
  const visibleWidth = Math.min(display.width, centerX + boxWidth / 2) - Math.max(0, centerX - boxWidth / 2);
  const visibleHeight = Math.min(display.height, centerY + boxHeight / 2) - Math.max(0, centerY - boxHeight / 2);
  const numberOfColors = spriteSheet.palettes[0].colors.length;
  const bitsPerPixel = numberOfColors <= 2 ? 1 : numberOfColors <= 4 ? 2 : 4;
  const length = (Math.max(0, Math.ceil(visibleWidth)) * Math.max(0, Math.ceil(visibleHeight)) * bitsPerPixel) / 8;
  return length <= maxSpriteBufferLength;
};

// Color 0 is also the display's background, which fills the whole screen. The image's color 0 is its darkest, so on
// the glasses that would light up the whole display faintly: blackBackground draws it as black instead
const getDisplayColors = () =>
  spriteSheet.palettes[0].colors.map((color, index) =>
    index == 0 && settings.blackBackground ? "#000000" : color,
  );

display.setDrawCallback(async (display) => {
  if (!spriteSheet) {
    return;
  }
  // place each sprite by its top-left corner
  display.setHorizontalAlignment("start");
  display.setVerticalAlignment("start");
  display.setSpriteScale(settings.scale);
  display.setRotation(settings.rotation); // degrees, around the corner the sprite is placed by

  // the image's palette -> the display's colors, and the sprite's color i -> display color i. Set before drawing,
  // since sprites are drawn with the color mapping in effect when they're drawn. Unused sprite colors -> 0, so the
  // device's buffer uses only as many bits per pixel as the image needs
  const colors = getDisplayColors();
  colors.forEach((color, index) => display.setColor(index, color));
  for (let index = 0; index < display.numberOfColors; index++) {
    display.selectSpriteColor(index, index < colors.length ? index : 0);
  }

  // the image turns around its center: find where its top-left corner lands, and place it by that corner
  const { width, height } = getImageSize();
  const angle = (settings.rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [halfWidth, halfHeight] = [(width * settings.scale) / 2, (height * settings.scale) / 2];
  const x = Math.round(settings.x + halfWidth - halfWidth * cos + halfHeight * sin);
  const y = Math.round(settings.y + halfHeight - halfWidth * sin - halfHeight * cos);

  if (isUploaded) {
    // one sprite, already on the device
    await display.selectSpriteSheet(spriteSheet.name);
    await display.drawSprite(x, y, spriteSheet.sprites[0].name);
  } else if (fitsInOneSprite()) {
    // strips, sent one at a time, but drawn into one sprite: the device fills one buffer and shows it at the end,
    // so the strips line up exactly at any scale or angle (each strip on its own would be written to the display as
    // an upright rectangle, covering parts of its neighbours when rotated)
    await display.startSprite(x, y, width, height);
    // inside a sprite: unscaled, unrotated pixels of the image, with (0, 0) at its center. The strips are placed
    // by their top-left corners, starting from the image's
    display.setHorizontalAlignment("start");
    display.setVerticalAlignment("start");
    const left = -Math.ceil(width / 2);
    let stripY = -Math.ceil(height / 2);
    for (const sprite of spriteSheet.sprites) {
      // uploads just this strip, then draws it. sendImmediately: the draw must reach the device before the next
      // strip's upload replaces this one
      await display.drawSpriteFromSpriteSheet(left, stripY, sprite.name, spriteSheet, undefined, true);
      stripY += sprite.height;
    }
    await display.endSprite();
  } else {
    // too big for the device's buffer as one sprite: each strip on its own. A strip scaled to a fraction of a pixel
    // is drawn a whole number of pixels tall (71px at 0.5x -> 35px), so each goes right under the last one's drawn
    // height to leave no gaps. Not rotated, since rotated strips would cover parts of each other
    display.setRotation(0);
    let stripY = settings.y;
    for (const sprite of spriteSheet.sprites) {
      await display.drawSpriteFromSpriteSheet(settings.x, stripY, sprite.name, spriteSheet, undefined, true);
      stripY += Math.max(1, Math.floor(sprite.height * settings.scale));
    }
  }
});

// STATS

const statsElement = document.getElementById("stats");
const paletteElement = document.getElementById("palette");
let lastReady;
display.addEventListener("ready", (event) => {
  lastReady = event.message;
  updateStats();
});
const updateStats = () => {
  const parts = [];
  if (spriteSheet) {
    const bytes = display.serializeSpriteSheet(spriteSheet).byteLength;
    const { width, height } = spriteSheet.sprites[0];
    const totalHeight = spriteSheet.sprites.reduce((sum, sprite) => sum + sprite.height, 0);
    const { compressedBytes } = getUploadSizes(spriteSheet, isUploaded ? "sheet" : "strips");
    parts.push(
      `${width}×${totalHeight}px`,
      `${(bytes / 1024).toFixed(1)} KB (max ${(getMaxFileLength() / 1024).toFixed(0)} KB), ` +
        `${(compressedBytes / 1024).toFixed(1)} KB compressed (${Math.round((compressedBytes / bytes) * 100)}%)`,
      isUploaded
        ? "uploaded once"
        : `${spriteSheet.sprites.length} strips of ≤${height}px, sent each draw`,
      ...(!isUploaded && !fitsInOneSprite()
        ? ["⚠ too big to draw as one sprite on the device: strips drawn separately, without rotation"]
        : []),
      `built in ${buildTime.toFixed(0)}ms`,
    );
    paletteElement.innerHTML =
      "palette: " +
      getDisplayColors()
        .map((color, index) => `<span title="${index}: ${color}" style="background:${color}"></span>`)
        .join("");
  }
  if (lastReady) {
    const { drawTime, isSimulated } = lastReady;
    parts.push(`draw ${drawTime.toFixed(0)}ms${isSimulated ? " (simulated)" : ""}`);
  }
  statsElement.innerText = parts.join(" · ");
};

// CONTROLS

/** binds an input to settings[key]; onChange runs after the setting updates */
const bindInput = (key, onChange) => {
  const input = document.getElementById(key);
  const valueSpan = document.getElementById(`${key}Value`);
  const update = () => {
    settings[key] =
      input.type == "range" || key == "numberOfColors"
        ? Number(input.value)
        : input.type == "checkbox"
          ? input.checked
          : input.value;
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

// (the stats too: whether the image fits as one sprite depends on where it's drawn)
const redraw = () => {
  updateStats();
  display.draw();
};
// how the image is reduced: a new sprite sheet
bindInput("width", scheduleUpdate);
bindInput("numberOfColors", updateSpriteSheet);
bindInput("dither", updateSpriteSheet);
bindInput("resize", updateSpriteSheet);
bindInput("transparent", updateSpriteSheet);
bindInput("background", scheduleUpdate);
// where it's drawn: just a redraw
bindInput("blackBackground", redraw);
bindInput("x", redraw);
bindInput("y", redraw);
bindInput("rotation", redraw);
bindInput("scale", () => {
  if (image) originalCanvas.style.width = `${originalCanvas.width * settings.scale}px`;
  redraw();
});
bindInput("latency", () => {
  display.simulatedLatency = settings.latency;
});
display.simulatedLatency = settings.latency;

// UPLOADS
// Each time the image goes to the device it's timed, from sending it to the device having it, so compressed and
// uncompressed uploads can be compared. An image that fits the device's file size is uploaded as one sprite sheet; a
// bigger one as strips (a sheet each) while drawing, so then the draw is timed. A sheet is sent compressed when the
// device accepts compressed sprite sheets, compression is on (device.compressFiles), and it saves at least 10%

const formatBytes = (bytes) => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`);
const formatTime = (ms) => (ms < 1000 ? `${ms.toFixed(0)} ms` : `${(ms / 1000).toFixed(2)} s`);

/** what's uploaded, as is and LZ4-compressed: the sheet, or each strip as the one-sprite sheet it's sent as */
const uploadSizes = new WeakMap();
const getUploadSizes = (sheet, kind) => {
  const key = `${kind}`;
  if (!uploadSizes.has(sheet)) uploadSizes.set(sheet, {});
  const sizes = uploadSizes.get(sheet);
  if (!sizes[key]) {
    const sheets = kind == "sheet" ? [sheet] : sheet.sprites.map((sprite) => ({ ...sheet, sprites: [sprite] }));
    sizes[key] = { bytes: 0, compressedBytes: 0 };
    for (const part of sheets) {
      const serialized = new Uint8Array(display.serializeSpriteSheet(part));
      sizes[key].bytes += serialized.byteLength;
      sizes[key].compressedBytes += BW.compressLz4Frame(serialized).byteLength;
    }
  }
  return sizes[key];
};

const compressUploadsCheckbox = document.getElementById("compressUploads");
const reuploadButton = document.getElementById("reupload");
const compareButton = document.getElementById("compareUploads");
const compareCountInput = document.getElementById("compareCount");
const clearUploadsButton = document.getElementById("clearUploads");
const uploadsNote = document.getElementById("uploadsNote");
const uploadsSummary = document.getElementById("uploadsSummary");
const uploadsTableBody = document.querySelector("#uploadsTable tbody");

/** @type {{kind: "sheet" | "strips", strips: number, bytes: number, compressedBytes: number, isCompressed?: boolean, ms: number}[]} */
const uploads = [];
const maxUploadsShown = 50;
let isComparing = false;

const getConnectedDevice = () => (display.device?.isConnected ? display.device : undefined);
/** runs send() (an upload, or a draw that uploads strips), timed when a device is connected */
const timeUpload = async (kind, sheet, send) => {
  const device = getConnectedDevice();
  const start = performance.now();
  const result = await send();
  if (device) {
    try {
      const { bytes, compressedBytes } = getUploadSizes(sheet, kind);
      // (undefined with an SDK build from before compressFiles was on Device)
      const isCompressed = "fileTransferConfiguration" in device ? device.fileTransferConfiguration.compression == "lz4" : undefined;
      uploads.push({ kind, strips: sheet.sprites.length, bytes, compressedBytes, isCompressed, ms: performance.now() - start });
      if (uploads.length > 500) uploads.splice(0, uploads.length - 500);
      renderUploads();
    } catch (error) {
      console.error("couldn't record the upload", error); // (the upload itself went fine)
    }
  }
  return result;
};

const renderUploads = () => {
  const device = getConnectedDevice();
  const canToggleCompression = device && "fileTypeCompressions" in device;
  const acceptsCompressed = canToggleCompression && Boolean(device.fileTypeCompressions.spriteSheet?.includes("lz4"));
  uploadsNote.innerText = !device
    ? "Connect a device to time uploads."
    : !canToggleCompression
      ? "This SDK build is too old to turn compression on and off: run npm run build."
      : !acceptsCompressed
        ? "This device doesn't accept compressed sprite sheets, so every upload is sent uncompressed."
        : "";
  reuploadButton.disabled = isComparing || !device || !spriteSheet;
  compareButton.disabled = isComparing || !device || !spriteSheet || !acceptsCompressed;
  compareCountInput.disabled = isComparing;
  compressUploadsCheckbox.disabled = isComparing || (device && !canToggleCompression);

  uploadsTableBody.replaceChildren(
    ...uploads
      .slice(-maxUploadsShown)
      .reverse()
      .map((upload) => {
        const row = document.createElement("tr");
        const sent = upload.isCompressed ? upload.compressedBytes : upload.bytes;
        const cells = [
          upload.kind == "sheet" ? "one sheet" : `${upload.strips} strips`,
          formatBytes(upload.bytes),
          upload.isCompressed == undefined ? "?" : `${formatBytes(sent)} ${upload.isCompressed ? "compressed" : "uncompressed"}`,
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
        row.classList.toggle("compressed", Boolean(upload.isCompressed));
        return row;
      }),
  );

  // each way: the average speed (of the image, so images of different sizes compare), per way it was sent
  const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const lines = [];
  for (const kind of ["sheet", "strips"]) {
    const ofKind = uploads.filter((upload) => upload.kind == kind && upload.isCompressed != undefined);
    const speeds = (isCompressed) =>
      ofKind.filter((upload) => upload.isCompressed == isCompressed).map((upload) => upload.bytes / 1024 / (upload.ms / 1000));
    const [compressed, uncompressed] = [speeds(true), speeds(false)];
    if (compressed.length + uncompressed.length == 0) continue;
    const parts = [];
    if (compressed.length) parts.push(`compressed ${average(compressed).toFixed(1)} KB/s (×${compressed.length})`);
    if (uncompressed.length) parts.push(`uncompressed ${average(uncompressed).toFixed(1)} KB/s (×${uncompressed.length})`);
    if (compressed.length && uncompressed.length) {
      const ratio = average(compressed) / average(uncompressed);
      parts.push(ratio >= 1 ? `compressed is ${ratio.toFixed(2)}× faster` : `compressed is ${(1 / ratio).toFixed(2)}× slower`);
    }
    lines.push(`${kind == "sheet" ? "one sheet" : "strips"}: ${parts.join(", ")}`);
  }
  uploadsSummary.innerText = lines.join("\n");
};

compressUploadsCheckbox.addEventListener("input", () => {
  const device = getConnectedDevice();
  if (device && "compressFiles" in device) device.compressFiles = compressUploadsCheckbox.checked;
});
/** sends the current image again: the sheet, or (as strips) a draw */
const sendImageAgain = () =>
  isUploaded
    ? timeUpload("sheet", spriteSheet, () => display.uploadSpriteSheet(spriteSheet))
    : timeUpload("strips", spriteSheet, () => display.draw());
reuploadButton.addEventListener("click", async () => {
  stopStream();
  reuploadButton.disabled = true;
  try {
    await sendImageAgain();
  } finally {
    renderUploads();
  }
});
// alternates compressed and uncompressed (so a slow patch of the connection affects both)
compareButton.addEventListener("click", async () => {
  stopStream();
  const device = getConnectedDevice();
  const count = Math.max(1, Number(compareCountInput.value) || 1);
  isComparing = true;
  renderUploads();
  const wasCompressing = device.compressFiles;
  try {
    for (let i = 0; i < count; i++) {
      for (const compress of [true, false]) {
        device.compressFiles = compress;
        setStatus(`comparing: ${i * 2 + (compress ? 1 : 2)} of ${count * 2} (${compress ? "compressed" : "uncompressed"})`);
        await sendImageAgain();
      }
    }
    setStatus("");
  } catch (error) {
    console.error(error);
    setStatus(`comparing failed: ${error.message ?? error}`);
  } finally {
    device.compressFiles = wasCompressing;
    isComparing = false;
    renderUploads();
  }
});
clearUploadsButton.addEventListener("click", () => {
  uploads.length = 0;
  renderUploads();
});
renderUploads();

// an image to start with
replaceImage(await makeSampleImage());
await updateSpriteSheet();
