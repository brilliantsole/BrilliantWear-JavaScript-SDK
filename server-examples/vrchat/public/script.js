import { BW, connectToApp, showDevices } from "/shared/devices.js";

/** this page, so it can skip its own changes when the server sends them back to every page */
const pageId = crypto.randomUUID();
/** the server's settings: { mappings, feedback } (see vrchat/server.js) */
let settings = { mappings: [], feedback: [] };

const app = connectToApp((message) => {
  switch (message.type) {
    case "settings":
      if (message.from == pageId) break;
      settings = message.settings;
      render();
      break;
    case "values":
      showValues(message.sources, message.outputs);
      break;
  }
});
const save = () => app.send({ type: "settings", settings, from: pageId });

showDevices(document.getElementById("devices"));

// (the devices' names in sources and feedback - see getDeviceKey in shared/devices.js)
BW.DeviceManager.addEventListener("connectedDevices", (event) => {
  document.getElementById("deviceNames").innerHTML = event.message.connectedDevices
    .map((device) => {
      const name = /^(left|right)(Insole|Glove|Ring)$/.test(device.type)
        ? device.type
        : (device.name || device.type).toLowerCase().replace(/[^a-z0-9]+/g, "");
      return `<option value="${name}"></option>`;
    })
    .join("");
});

/**
 * An input that changes `object[key]` and saves (numbers as numbers, checkboxes as booleans)
 * @param {object} object
 * @param {string | number} key
 * @param {string} type eg "text", "number", "checkbox"
 * @param {object} [attributes]
 */
function input(object, key, type, attributes = {}) {
  const element = document.createElement("input");
  element.type = type;
  Object.assign(element, attributes);
  if (type == "checkbox") element.checked = object[key];
  else element.value = object[key];
  element.addEventListener(type == "checkbox" ? "input" : "change", () => {
    object[key] = type == "checkbox" ? element.checked : type == "number" ? Number(element.value) : element.value;
    save();
  });
  return element;
}
/** a select that changes `object[key]` and saves */
function select(object, key, values, onChange) {
  const element = document.createElement("select");
  element.innerHTML = values.map((value) => `<option>${value}</option>`).join("");
  element.value = object[key];
  element.addEventListener("input", () => {
    object[key] = element.value;
    save();
    onChange?.();
  });
  return element;
}
function cell(row, ...children) {
  const td = row.insertCell();
  td.append(...children);
  return td;
}
function removeButton(array, item) {
  const button = document.createElement("button");
  button.innerText = "remove";
  button.addEventListener("click", () => {
    array.splice(array.indexOf(item), 1);
    save();
    render();
  });
  return button;
}

/** the "value" and "sent" cells, to update with live values */
let valueCells = [];
let sentCells = [];

function render() {
  // MAPPINGS
  const mappingsBody = document.getElementById("mappings");
  mappingsBody.innerHTML = "";
  valueCells = [];
  sentCells = [];
  settings.mappings.forEach((mapping) => {
    const row = mappingsBody.insertRow();
    cell(row, input(mapping, "enabled", "checkbox"));
    cell(row, input(mapping, "note", "text", { size: 20 }));
    cell(
      row,
      input(mapping, "source", "text", { size: 22, placeholder: "device/sensor/value" }),
    ).firstChild.setAttribute("list", "sources");
    valueCells.push(cell(row));
    cell(row, input(mapping, "target", "text", { size: 22 })).firstChild.setAttribute("list", "targets");
    cell(row, select(mapping, "type", ["float", "int", "bool"]));
    cell(row, input(mapping.from, 0, "number", { step: "any" }), input(mapping.from, 1, "number", { step: "any" }));
    cell(row, input(mapping.to, 0, "number", { step: "any" }), input(mapping.to, 1, "number", { step: "any" }));
    cell(row, input(mapping, "deadzone", "number", { step: 0.05, min: 0 }));
    cell(row, input(mapping, "smoothing", "number", { step: 0.1, min: 0, max: 0.99 }));
    sentCells.push(cell(row));
    cell(row, removeButton(settings.mappings, mapping));
    valueCells.at(-1).className = sentCells.at(-1).className = "value";
  });

  // FEEDBACK
  const feedbackBody = document.getElementById("feedback");
  feedbackBody.innerHTML = "";
  settings.feedback.forEach((feedback) => {
    const row = feedbackBody.insertRow();
    cell(row, input(feedback, "enabled", "checkbox"));
    cell(row, input(feedback, "parameter", "text", { size: 24 }));
    cell(row, input(feedback, "device", "text", { size: 12, placeholder: "every device" })).firstChild.setAttribute(
      "list",
      "deviceNames",
    );
    const actionCell = cell(row);
    const optionsCell = cell(row);
    const showOptions = () => {
      optionsCell.innerHTML = "";
      if (feedback.action == "vibrate") {
        const effect = input(feedback, "effect", "text", { size: 16 });
        effect.setAttribute("list", "effects");
        optionsCell.append(effect);
      } else {
        optionsCell.append(
          "LED ",
          input(feedback, "led", "number", { min: 0 }),
          " ",
          input(feedback, "color", "color"),
        );
      }
    };
    actionCell.append(select(feedback, "action", ["vibrate", "led"], showOptions));
    showOptions();
    cell(row, removeButton(settings.feedback, feedback));
  });
}
// (vibration effects to pick from)
const effects = document.createElement("datalist");
effects.id = "effects";
effects.innerHTML = BW.VibrationWaveformEffects.map((effect) => `<option value="${effect}"></option>`).join("");
document.body.append(effects);

document.getElementById("addMapping").addEventListener("click", () => {
  settings.mappings.push({
    enabled: true,
    note: "",
    source: "",
    target: "/avatar/parameters/",
    type: "float",
    from: [0, 1],
    to: [0, 1],
    deadzone: 0,
    smoothing: 0,
  });
  save();
  render();
});
document.getElementById("addFeedback").addEventListener("click", () => {
  settings.feedback.push({
    enabled: true,
    parameter: "",
    device: "",
    action: "vibrate",
    effect: "buzz100",
    led: 0,
    color: "#ffffff",
  });
  save();
  render();
});

// LIVE VALUES
const format = (value) => (typeof value == "number" ? value.toFixed(2) : "");
/** the sources the devices are sending (for the source inputs' list) */
let sourceNames = "";
function showValues(sources, outputs) {
  valueCells.forEach((td, index) => (td.innerText = format(sources[settings.mappings[index]?.source])));
  sentCells.forEach((td, index) => (td.innerText = format(outputs[index] ?? undefined)));
  const names = Object.keys(sources).sort().join();
  if (names != sourceNames) {
    sourceNames = names;
    document.getElementById("sources").innerHTML = Object.keys(sources)
      .sort()
      .map((name) => `<option value="${name}"></option>`)
      .join("");
  }
}
