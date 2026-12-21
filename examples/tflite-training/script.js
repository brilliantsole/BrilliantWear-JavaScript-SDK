import * as BW from "brilliantwear";
// (tf: TensorFlow.js, from index.html)

// SETTINGS AND DATA (kept in this browser, so a reload keeps what you recorded)
/**
 * @type {{
 *   sensorTypes: BW.TfliteSensorType[],
 *   sampleInterval: number,
 *   windowDuration: number,
 *   valuesPerType: { [sensorType: string]: number },
 *   classes: { [className: string]: number[][] },
 * }}
 * classes: each class's recorded windows, each one flat: [sample][sensor type, in sensorTypes order][value]
 */
let data = load() ?? { sensorTypes: [], sampleInterval: 20, windowDuration: 1000, valuesPerType: {}, classes: {} };
function load() {
  try {
    return JSON.parse(localStorage.getItem("tflite-training"));
  } catch {
    return undefined;
  }
}
function save() {
  try {
    localStorage.setItem("tflite-training", JSON.stringify(data));
  } catch {}
}
const numberOfSamples = () => Math.floor(data.windowDuration / data.sampleInterval);
const hasRecordings = () => Object.values(data.classes).some((windows) => windows.length > 0);

// 1. DEVICE
const device = new BW.Device();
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
device.addEventListener("connected", () => {
  showSensorTypes();
  streamSensors();
});

/** the pressure types a model can take (each sensor's load or reading, the total, the center), or motion types: not both */
const pressureSensorTypes = ["pressure", "pressureRaw", "pressureTotal", "pressureCenter"];

/** the sensor types this device can give a model (motion, or pressure: a model uses one or the other) */
function getModelSensorTypes() {
  const deviceSensorTypes = device.tfliteInformation?.sensorTypes ?? [];
  return BW.TfliteSensorTypes.filter(
    (sensorType) =>
      sensorType != "microphone" &&
      sensorType != "camera" &&
      deviceSensorTypes.includes(sensorType) &&
      device.hasSensorType(sensorType),
  );
}
const sensorTypesElement = document.getElementById("sensorTypes");
function showSensorTypes() {
  const sensorTypes = getModelSensorTypes();
  if (sensorTypes.length == 0) {
    sensorTypesElement.innerText = "(this device can't run motion or pressure models)";
    return;
  }
  // (the first time: acceleration and gyroscope if it has them, else pressure)
  if (data.sensorTypes.length == 0) {
    data.sensorTypes = sensorTypes.filter((sensorType) => ["acceleration", "gyroscope"].includes(sensorType));
    if (data.sensorTypes.length == 0) data.sensorTypes = [sensorTypes[0]];
  }
  sensorTypesElement.innerHTML = "";
  sensorTypes.forEach((sensorType) => {
    const label = document.createElement("label");
    label.innerHTML = `<input type="checkbox" /> ${sensorType} `;
    const checkbox = label.querySelector("input");
    checkbox.checked = data.sensorTypes.includes(sensorType);
    checkbox.disabled = hasRecordings();
    checkbox.addEventListener("input", () => {
      // (pressure or motion, not both; in the SDK's order, which is the model's input order)
      let chosen = new Set(data.sensorTypes);
      if (checkbox.checked) {
        const isPressure = pressureSensorTypes.includes(sensorType);
        chosen.forEach((type) => pressureSensorTypes.includes(type) != isPressure && chosen.delete(type));
        chosen.add(sensorType);
      } else {
        chosen.delete(sensorType);
      }
      data.sensorTypes = BW.TfliteSensorTypes.filter((type) => chosen.has(type));
      save();
      showSensorTypes();
      streamSensors();
    });
    sensorTypesElement.append(label);
  });
}

// how often and for how long (fixed once there are recordings: a model's windows all have the same shape)
const sampleIntervalSelect = document.getElementById("sampleInterval");
const windowDurationInput = document.getElementById("windowDuration");
function showSettings() {
  sampleIntervalSelect.value = data.sampleInterval;
  windowDurationInput.value = data.windowDuration;
  sampleIntervalSelect.disabled = windowDurationInput.disabled = hasRecordings();
  document.getElementById("settingsNote").innerText = hasRecordings()
    ? `${numberOfSamples()} samples a window (clear the data to change these)`
    : `${numberOfSamples()} samples a window`;
  if (device.isConnected) showSensorTypes();
}
sampleIntervalSelect.addEventListener("input", () => {
  data.sampleInterval = Number(sampleIntervalSelect.value);
  save();
  showSettings();
  streamSensors();
});
windowDurationInput.addEventListener("change", () => {
  data.windowDuration = Number(windowDurationInput.value);
  save();
  showSettings();
});

/**
 * the sensor type each sample is taken on: the first chosen one, except "pressureCenter" (only sent while the foot is
 * down) - with only the center chosen, "pressureTotal" is streamed for it
 */
const getClockSensorType = () => data.sensorTypes.find((type) => type != "pressureCenter") ?? "pressureTotal";

/** the chosen sensors, every sampleInterval (and every other sensor off) */
function streamSensors() {
  if (!device.isConnected) return;
  const sensorConfiguration = {};
  const clockSensorType = getClockSensorType();
  getModelSensorTypes().forEach((sensorType) => {
    const isStreamed = data.sensorTypes.includes(sensorType) || sensorType == clockSensorType;
    sensorConfiguration[sensorType] = isStreamed ? data.sampleInterval : 0;
  });
  device.setSensorConfiguration(sensorConfiguration);
}

/** a sensor type's values for a model, as the device gives them */
function getModelValues(sensorType, value) {
  switch (sensorType) {
    case "pressure":
      return value.sensors.map((sensor) => sensor.load);
    case "pressureRaw":
      return value;
    case "pressureTotal":
      return [value];
    case "pressureCenter":
      // (0 to 1 of the layout, as the device gives a model)
      return [value.normalizedPosition.x, value.normalizedPosition.y];
    default:
      return [value.x, value.y, value.z];
  }
}

// SAMPLES: every sampleInterval, the values of each chosen sensor type, as the device gives them to a model
/** each sensor type's latest values */
let latest = {};
/** when the latest center came (it's 0, 0 while the foot is up, like the device gives a model) */
let latestCenterTime = -Infinity;
/** one sample each time the clock's sensor type comes in (once every chosen type has values) */
const samples = device
  .stream("sensorData")
  .map((update) => {
    // (each update: the latest values of the chosen types, and a sample when it has the clock's type)
    const { timestamp } = update;
    update.sensorTypes.forEach((sensorType) => {
      if (data.sensorTypes.includes(sensorType)) latest[sensorType] = getModelValues(sensorType, update[sensorType]);
      if (sensorType == "pressureCenter") latestCenterTime = timestamp;
    });
    if (!update.sensorTypes.includes(getClockSensorType())) return;
    if (data.sensorTypes.includes("pressureCenter") && timestamp - latestCenterTime > 2 * data.sampleInterval) {
      latest.pressureCenter = [0, 0];
    }
    if (!data.sensorTypes.every((type) => latest[type])) return;
    data.sensorTypes.forEach((type) => (data.valuesPerType[type] = latest[type].length));
    return data.sensorTypes.flatMap((type) => latest[type]);
  })
  .filter(Boolean);

/** the latest window of samples (for trying the model in this page) */
let recentSamples = [];
samples.subscribe((sample) => {
  recentSamples.push(sample);
  if (recentSamples.length > numberOfSamples()) recentSamples.shift();
});

/** the class being recorded */
let recording;
async function record(className) {
  recording = className;
  showClasses();
  // (a window's worth of samples - fewer if the device disconnects first)
  const recorded = await samples.take(numberOfSamples()).until("notConnected").toArray();
  recording = undefined;
  if (recorded.length == numberOfSamples()) {
    (data.classes[className] ??= []).push(recorded.flat());
    save();
  }
  showClasses();
}

// 2. RECORD
const classesElement = document.getElementById("classes");
const classNameInput = document.getElementById("className");
document.getElementById("addClass").addEventListener("click", () => {
  const className = classNameInput.value.trim();
  if (!className || className in data.classes) return;
  data.classes[className] = [];
  classNameInput.value = "";
  save();
  showClasses();
});
function showClasses() {
  classesElement.innerHTML = "";
  Object.entries(data.classes).forEach(([className, windows]) => {
    const element = document.createElement("div");
    element.className = "class";
    element.innerHTML = `<b></b> <span></span> <button class="record">record</button> <button class="remove">remove</button>`;
    element.querySelector("b").innerText = className;
    element.querySelector("span").innerText = `${windows.length} recorded`;
    const recordButton = element.querySelector(".record");
    recordButton.disabled = !device.isConnected || data.sensorTypes.length == 0 || Boolean(recording);
    if (recording == className) recordButton.innerText = "recording...";
    recordButton.addEventListener("click", () => record(className));
    element.querySelector(".remove").addEventListener("click", () => {
      delete data.classes[className];
      save();
      showClasses();
    });
    classesElement.append(element);
  });
  showSettings();
  trainButton.disabled = Object.values(data.classes).filter((windows) => windows.length > 0).length < 2;
}
device.addEventListener("isConnected", () => showClasses());

document.getElementById("downloadData").addEventListener("click", () => {
  download(new Blob([JSON.stringify(data)], { type: "application/json" }), "training-data.json");
});
document.getElementById("loadData").addEventListener("input", async (event) => {
  data = JSON.parse(await event.target.files[0].text());
  save();
  showClasses();
  streamSensors();
});
document.getElementById("clearData").addEventListener("click", () => {
  if (!confirm("Clear every recording?")) return;
  Object.keys(data.classes).forEach((className) => (data.classes[className] = []));
  save();
  showClasses();
});

// 3. TRAIN
/** @type {tf.LayersModel | undefined} */
let model;
/** what the model was trained with: its classes, and each sensor type's scale */
let trained;
const trainButton = document.getElementById("train");
const trainStatus = document.getElementById("trainStatus");
trainButton.addEventListener("click", train);

/**
 * Each sensor type's values, scaled to about -1 to 1 for training (the device scales them the same way, from the
 * model's sensorScales)
 */
function getSensorScales(windows) {
  const scales = {};
  let offset = 0;
  data.sensorTypes.forEach((sensorType) => {
    const count = data.valuesPerType[sensorType];
    const valuesPerSample = Object.values(data.valuesPerType).reduce((sum, count) => sum + count, 0);
    let max = 0;
    windows.forEach((window) => {
      for (let index = offset; index < window.length; index += valuesPerSample) {
        for (let value = 0; value < count; value++) max = Math.max(max, Math.abs(window[index + value]));
      }
    });
    scales[sensorType] = max > 0 ? 1 / max : 1;
    offset += count;
  });
  return scales;
}
/** a flat window, scaled */
function scaleWindow(window, scales) {
  const factors = data.sensorTypes.flatMap((sensorType) =>
    Array(data.valuesPerType[sensorType]).fill(scales[sensorType]),
  );
  return window.map((value, index) => value * factors[index % factors.length]);
}

async function train() {
  const classes = Object.keys(data.classes).filter((className) => data.classes[className].length > 0);
  const windows = classes.flatMap((className) => data.classes[className]);
  const labels = classes.flatMap((className, index) => data.classes[className].map(() => index));
  const sensorScales = getSensorScales(windows);
  const inputLength = windows[0].length;

  // a small network: fully connected layers run on every device (and convert to two TFLite operators)
  model?.dispose();
  model = tf.sequential({
    layers: [
      tf.layers.dense({ inputShape: [inputLength], units: 32, activation: "relu" }),
      tf.layers.dropout({ rate: 0.2 }),
      tf.layers.dense({ units: 16, activation: "relu" }),
      tf.layers.dense({ units: classes.length, activation: "softmax" }),
    ],
  });
  model.compile({ optimizer: tf.train.adam(0.001), loss: "categoricalCrossentropy", metrics: ["accuracy"] });

  const xs = tf.tensor2d(windows.map((window) => scaleWindow(window, sensorScales)));
  const ys = tf.oneHot(tf.tensor1d(labels, "int32"), classes.length);
  trainButton.disabled = true;
  const epochs = Number(document.getElementById("epochs").value);
  await model.fit(xs, ys, {
    epochs,
    shuffle: true,
    // (some recordings set aside to check the model on, once there are enough)
    validationSplit: windows.length >= 20 ? 0.2 : 0,
    callbacks: {
      onEpochEnd: (epoch, logs) => {
        const accuracy = logs.val_acc ?? logs.acc;
        trainStatus.innerText = `epoch ${epoch + 1}/${epochs}: ${Math.round(accuracy * 100)}% accurate${logs.val_acc != undefined ? " (on recordings it didn't train on)" : ""}`;
      },
    },
  });
  xs.dispose();
  ys.dispose();
  trained = { classes, sensorScales, windows };
  trainButton.disabled = false;
  uploadButton.disabled = !device.isConnected;
  downloadButton.disabled = false;
}

// trying it in this page, 4 times a second
setInterval(() => {
  if (!model || !trained || recentSamples.length < numberOfSamples()) return;
  const values = tf.tidy(() =>
    model.predict(tf.tensor2d([scaleWindow(recentSamples.flat(), trained.sensorScales)])).dataSync(),
  );
  const best = values.indexOf(Math.max(...values));
  document.getElementById("browserPrediction").innerText =
    `${trained.classes[best]} (${Math.round(values[best] * 100)}%)`;
}, 250);

// 4. CONVERT AND UPLOAD
const converterUrlInput = document.getElementById("converterUrl");
const converterLink = document.getElementById("converterLink");
const showConverterLink = () => (converterLink.href = converterUrlInput.value);
converterUrlInput.addEventListener("input", showConverterLink);
showConverterLink();
const uploadButton = document.getElementById("upload");
const downloadButton = document.getElementById("download");
const uploadStatus = document.getElementById("uploadStatus");

/** the metadata the device runs the model with (what it reads, at what rate, and how it scales it) */
function getMetadata() {
  return {
    name: "trained",
    classes: trained.classes,
    sensorTypes: data.sensorTypes,
    sampleInterval: data.sampleInterval,
    windowDuration: numberOfSamples() * data.sampleInterval,
    sensorScales: trained.sensorScales,
  };
}

/** the model as .tflite, from the converter */
async function convert() {
  const converterUrl = converterUrlInput.value.replace(/\/$/, "");
  const isInt8 = document.getElementById("int8").checked;
  // (int8 needs sample inputs, to choose its scales: some of the scaled recordings)
  const representativeData = trained.windows
    .slice()
    .sort(() => Math.random() - 0.5)
    .slice(0, 100)
    .map((window) => scaleWindow(window, trained.sensorScales));
  let error;
  try {
    // (model.save sends model.json and its weights; the converter replies with the .tflite)
    const result = await model.save(
      tf.io.http(`${converterUrl}/convert${isInt8 ? "?quantize=int8" : ""}`, {
        fetchFunc: async (url, init) => {
          if (isInt8) init.body.append("representativeData", new Blob([JSON.stringify(representativeData)]));
          const response = await fetch(url, init);
          if (!response.ok)
            error = (
              await response
                .clone()
                .json()
                .catch(() => ({}))
            ).error;
          return response;
        },
      }),
    );
    return await result.responses[0].arrayBuffer();
  } catch (fetchError) {
    throw new Error(error ?? `couldn't reach the converter at ${converterUrl}: is it running?`);
  }
}

uploadButton.addEventListener("click", async () => {
  uploadButton.disabled = true;
  try {
    uploadStatus.innerText = "converting...";
    const tflite = await convert();
    uploadStatus.innerText = `uploading (${tflite.byteLength} bytes)...`;
    // (adds the metadata, checks the model against the device, uploads it, and waits until the device has loaded it)
    const status = await device.uploadTfliteModel(tflite, { metadata: getMetadata() });
    uploadStatus.innerText = status == "ready" ? "on the device" : `the device says: ${status}`;
  } catch (error) {
    uploadStatus.innerText = error.message;
  }
  uploadButton.disabled = false;
});
downloadButton.addEventListener("click", async () => {
  try {
    uploadStatus.innerText = "converting...";
    const tflite = BW.createTfliteModel(await convert(), getMetadata(), {
      information: device.isConnected ? device.tfliteInformation : undefined,
    });
    download(new Blob([tflite]), "model.tflite");
    uploadStatus.innerText = `${tflite.byteLength} bytes`;
  } catch (error) {
    uploadStatus.innerText = error.message;
  }
});
device.addEventListener("isConnected", () => (uploadButton.disabled = !device.isConnected || !model));

// 5. RUN IT ON THE DEVICE
const toggleInferencingButton = document.getElementById("toggleInferencing");
const updateInferencing = () => {
  toggleInferencingButton.disabled = !device.isConnected || !device.tfliteIsReady;
  toggleInferencingButton.innerText = device.tfliteInferencingEnabled ? "stop" : "start";
};
["tfliteStatus", "tfliteConfiguration", "isConnected"].forEach((type) =>
  device.addEventListener(type, updateInferencing),
);
toggleInferencingButton.addEventListener("click", () => device.toggleTfliteInferencing());
device.addEventListener("tfliteInference", (event) => {
  const { maxClass, maxValue, classValues } = event.message.tfliteInference;
  document.getElementById("devicePrediction").innerText = `${maxClass} (${Math.round(maxValue * 100)}%)`;
  document.getElementById("deviceInference").innerText = Object.entries(classValues)
    .map(([className, value]) => `${className}: ${Math.round(value * 100)}%`)
    .join("\n");
});

function download(blob, fileName) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
}

showClasses();
