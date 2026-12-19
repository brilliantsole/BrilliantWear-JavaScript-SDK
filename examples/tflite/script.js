import * as BW from "brilliantwear";
window.BW = BW;

/** @type {ArrayBuffer | undefined} */
let model;
let modelName = "model";
/** @type {BW.TfliteModelMetadata} */
let metadata = { sensorTypes: [] };

// FIELDS

/**
 * how each metadata entry is edited, and when it applies
 * @type {{ type: BW.TfliteModelMetadataType, label: string, input: "text" | "number" | "select" | "sensorTypes" | "classes" | "sensorScales", options?: readonly string[], step?: number, when?: (metadata: BW.TfliteModelMetadata) => boolean }[]}
 */
const isMicrophone = (m) => m.sensorTypes.includes("microphone");
const isCamera = (m) => m.sensorTypes.includes("camera");
const isMotionOrPressure = (m) =>
  m.sensorTypes.length > 0 && !isMicrophone(m) && !isCamera(m);
const isAudioFeatures = (m) =>
  isMicrophone(m) && ["spectrogram", "mfe", "mfcc"].includes(m.preprocessing);
const isMel = (m) => isMicrophone(m) && ["mfe", "mfcc"].includes(m.preprocessing);
const isMfcc = (m) => isMicrophone(m) && m.preprocessing == "mfcc";
const isClassification = (m) => (m.task ?? "classification") == "classification";
const fields = [
  { type: "name", label: "name", input: "text" },
  { type: "task", label: "task", input: "select", options: BW.TfliteTasks },
  { type: "classes", label: "classes (comma separated, one per output)", input: "classes", when: isClassification },
  { type: "idleClass", label: "idle class (not reported)", input: "select", when: isClassification },
  { type: "sensorTypes", label: "sensor types", input: "sensorTypes" },
  { type: "sampleInterval", label: "sample interval (ms)", input: "number", step: 5, when: isMotionOrPressure },
  { type: "sampleRate", label: "microphone sample rate (Hz)", input: "select", options: ["8000", "16000"], when: isMicrophone },
  { type: "windowDuration", label: "window (ms, optional)", input: "number", when: (m) => !isCamera(m) },
  { type: "sensorScales", label: "sensor scales (default 1)", input: "sensorScales", when: (m) => !isCamera(m) && !isMicrophone(m) },
  { type: "preprocessing", label: "preprocessing", input: "select", options: BW.TflitePreprocessings },
  { type: "preprocessingVersion", label: "preprocessing version (default latest)", input: "number", when: isAudioFeatures },
  { type: "frameLength", label: "frame length (ms)", input: "number", when: isAudioFeatures },
  { type: "frameStride", label: "frame stride (ms)", input: "number", when: isAudioFeatures },
  { type: "fftLength", label: "fft length", input: "number", when: isAudioFeatures },
  { type: "numberOfFilters", label: "filters", input: "number", when: isMel },
  { type: "numberOfCoefficients", label: "coefficients", input: "number", when: isMfcc },
  { type: "lowFrequency", label: "low frequency (Hz)", input: "number", when: isMel },
  { type: "highFrequency", label: "high frequency (Hz, 0 for half the sample rate)", input: "number", when: isMel },
  { type: "normalizationWindow", label: "normalization window (frames, 0 for none)", input: "number", when: isMfcc },
  { type: "preEmphasis", label: "pre-emphasis", input: "number", step: 0.01, when: isMfcc },
  { type: "noiseFloor", label: "noise floor (dB)", input: "number", when: (m) => isAudioFeatures(m) && !isMfcc(m) },
  { type: "colorDepth", label: "color depth", input: "select", options: BW.TfliteColorDepths, when: isCamera },
  { type: "resizeMode", label: "resize mode", input: "select", options: BW.TfliteResizeModes, when: isCamera },
  { type: "threshold", label: "default threshold", input: "number", step: 0.05, when: isClassification },
  { type: "inferenceInterval", label: "default inference interval (ms, 0 automatic)", input: "number" },
  { type: "captureDelay", label: "default capture delay (ms)", input: "number" },
];

const fieldsContainer = document.getElementById("fields");
/** @type {Record<string, { label: HTMLLabelElement, update: () => void }>} */
const fieldElements = {};

const setValue = (type, value) => {
  if (value === "" || value == undefined || (typeof value == "number" && Number.isNaN(value))) {
    delete metadata[type];
  } else {
    metadata[type] = value;
  }
  update();
};

fields.forEach((field) => {
  const label = document.createElement("label");
  label.append(field.label);
  let update = () => {};
  switch (field.input) {
    case "text":
    case "number": {
      const input = document.createElement("input");
      input.type = field.input;
      if (field.step) input.step = field.step;
      input.addEventListener("change", () =>
        setValue(field.type, field.input == "number" ? (input.value === "" ? undefined : Number(input.value)) : input.value),
      );
      update = () => (input.value = metadata[field.type] ?? "");
      label.append(input);
      break;
    }
    case "select": {
      const select = document.createElement("select");
      select.addEventListener("input", () => {
        let value = select.value === "" ? undefined : select.value;
        if (field.type == "sampleRate" || field.type == "idleClass") value = value == undefined ? undefined : Number(value);
        setValue(field.type, value);
      });
      update = () => {
        const options =
          field.type == "idleClass"
            ? (metadata.classes ?? []).map((name, index) => [String(index), name])
            : field.options.map((option) => [option, option]);
        select.innerHTML = "";
        select.append(new Option("(default)", ""));
        options.forEach(([value, text]) => select.append(new Option(text, value)));
        select.value = metadata[field.type] == undefined ? "" : String(metadata[field.type]);
      };
      label.append(select);
      break;
    }
    case "classes": {
      const input = document.createElement("input");
      input.addEventListener("change", () =>
        setValue("classes", input.value.trim() ? input.value.split(",").map((name) => name.trim()) : undefined),
      );
      update = () => (input.value = (metadata.classes ?? []).join(", "));
      label.append(input);
      break;
    }
    case "sensorTypes": {
      const container = document.createElement("div");
      container.className = "sensorTypes";
      label.classList.add("wide");
      const checkboxes = BW.TfliteSensorTypes.map((sensorType) => {
        const checkboxLabel = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.addEventListener("input", () => {
          const sensorTypes = BW.TfliteSensorTypes.filter(
            (_sensorType, index) => checkboxes[index].checked,
          );
          setValue("sensorTypes", sensorTypes);
        });
        checkboxLabel.append(checkbox, ` ${sensorType}`);
        container.append(checkboxLabel);
        return checkbox;
      });
      update = () =>
        BW.TfliteSensorTypes.forEach((sensorType, index) => {
          checkboxes[index].checked = metadata.sensorTypes.includes(sensorType);
        });
      label.append(container);
      break;
    }
    case "sensorScales": {
      const input = document.createElement("input");
      input.placeholder = "e.g. gyroscope: 0.0014";
      input.addEventListener("change", () => {
        const scales = Object.fromEntries(
          input.value
            .split(",")
            .map((entry) => entry.split(":").map((part) => part.trim()))
            .filter(([sensorType, scale]) => sensorType && scale)
            .map(([sensorType, scale]) => [sensorType, Number(scale)]),
        );
        setValue("sensorScales", Object.keys(scales).length ? scales : undefined);
      });
      update = () =>
        (input.value = Object.entries(metadata.sensorScales ?? {})
          .map(([sensorType, scale]) => `${sensorType}: ${scale}`)
          .join(", "));
      label.append(input);
      break;
    }
  }
  fieldsContainer.append(label);
  fieldElements[field.type] = { label, update };
});

// CHECKS

const statusSpan = document.getElementById("status");
const summaryParagraph = document.getElementById("summary");
const issuesList = document.getElementById("issues");
const saveButton = document.getElementById("save");
const metadataJsonPre = document.getElementById("metadataJson");

function update() {
  fields.forEach((field) => {
    const { label, update } = fieldElements[field.type];
    label.hidden = field.when ? !field.when(metadata) : false;
    update();
  });
  if (!model) {
    return;
  }
  const { status, issues, summary } = BW.validateTfliteModel(model, metadata);
  statusSpan.innerText = status;
  statusSpan.className = status;
  const { numberOfSamples, valuesPerSample, windowDuration, inferenceInterval } = summary;
  summaryParagraph.innerText = [
    numberOfSamples != undefined ? `${numberOfSamples} samples of ${valuesPerSample} values` : "",
    windowDuration != undefined ? `${windowDuration}ms window` : "",
    inferenceInterval ? `an inference every ${inferenceInterval}ms by default` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  issuesList.innerHTML = "";
  issues.forEach((issue) => {
    const item = document.createElement("li");
    item.className = issue.level;
    item.innerText = `${issue.level == "error" ? `${issue.status}: ` : ""}${issue.message}`;
    issuesList.append(item);
  });
  saveButton.disabled = false;
  metadataJsonPre.textContent = JSON.stringify(metadata, null, 2);
}

// OPEN

const modelSummaryParagraph = document.getElementById("modelSummary");
const showModel = () => {
  const info = BW.getTfliteModelInfo(model);
  const tensor = (t) => `[${t.shape.join(", ")}] ${t.type}`;
  modelSummaryParagraph.innerText = `${modelName}: input ${info.inputs.map(tensor).join(", ")} · output ${info.outputs
    .map(tensor)
    .join(", ")} · ${(model.byteLength / 1024).toFixed(1)}KB · metadata entries: ${
    info.metadata.map((entry) => entry.name).join(", ") || "none"
  }`;
  ["editor", "checks", "json"].forEach((id) => document.getElementById(id).removeAttribute("hidden"));
  update();
};

document.getElementById("modelFile").addEventListener("input", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  model = await file.arrayBuffer();
  modelName = file.name.replace(/\.tflite$/, "");
  try {
    metadata = BW.readTfliteMetadata(model) ?? { sensorTypes: [] };
  } catch (error) {
    console.error(error);
    metadata = { sensorTypes: [] };
  }
  showModel();
});

document.getElementById("edgeImpulseFiles").addEventListener("input", async (event) => {
  let deploymentMetadata;
  for (const file of event.target.files) {
    if (file.name.endsWith(".json")) deploymentMetadata = JSON.parse(await file.text());
    else if (file.name.endsWith(".tflite")) model = await file.arrayBuffer();
  }
  if (!deploymentMetadata || !model) {
    modelSummaryParagraph.innerText = "select deployment-metadata.json and trained.tflite";
    return;
  }
  try {
    metadata = BW.getEdgeImpulseTfliteMetadata(deploymentMetadata);
    modelName = metadata.name ?? "model";
    showModel();
  } catch (error) {
    modelSummaryParagraph.innerText = `couldn't import it: ${error.message}`;
  }
});

// SAVE

saveButton.addEventListener("click", () => {
  const result = BW.createTfliteModel(model, metadata, { validate: false });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([result]));
  link.download = `${modelName}.tflite`;
  link.click();
  URL.revokeObjectURL(link.href);
});

update();
