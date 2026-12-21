import * as BW from "brilliantwear";

const device = new BW.Device();

// STATE
/** editing: the device reads every input (a temporary layout), and the layout being made is here until it's saved */
let isEditing = false;
/** @type {{ inputs: number[], positions: { x: number, y: number }[], size: { width: number, height: number } }} */
let draft;
/** the device's layout when editing started (cancel goes back to it) */
let layoutBeforeEditing;
/** the latest raw values - by input while editing, by sensor otherwise */
let rawValues = [];
/**
 * each input's lowest value (nothing on it) and the highest of any input, to show how hard each sensor is pressed,
 * from 0 to 1 (the SDK's normalized values learn each sensor's own range, which takes a while for a new layout)
 */
let lowestByInput = [];
let highest = 0;
/** the selected sensor (in the table and drawing) */
let selectedIndex = -1;
/** adding a sensor: first its position (a click), then its input (pressing it) */
let adding;

const statusElement = document.getElementById("status");
const setStatus = (text) => (statusElement.innerText = text);

// CONNECTING
const toggleConnectionButton = document.getElementById("toggleConnection");
toggleConnectionButton.addEventListener("click", () => device.toggleConnection());
device.addEventListener("connectionStatus", () => {
  toggleConnectionButton.innerText =
    device.connectionStatus == "connected" ? "disconnect" : device.connectionStatus == "notConnected" ? "connect" : device.connectionStatus;
});
device.addEventListener("connected", () => {
  lowestByInput = [];
  highest = 0;
  if (!device.canSetPressureConfiguration) {
    setStatus("this device's pressure layout can't be set");
    return;
  }
  // (the readings themselves: which input a pad is, and how it reads)
  device.setSensorConfiguration({ pressureRaw: 20 });
  render();
});
device.addEventListener("notConnected", () => {
  isEditing = false;
  adding = undefined;
  render();
});
device.addEventListener("pressureConfiguration", () => render());
device.addEventListener("pressureCalibration", () => updateValues());

// THE PRESSURE DATA
// (each input's reading, 0 to 1 of the ADC's range)
device.addEventListener("pressureRaw", (event) => {
  if (!device.canSetPressureConfiguration) return;
  rawValues = event.message.pressureRaw;
  rawValues.forEach((value, index) => {
    const input = getInput(index);
    lowestByInput[input] = Math.min(lowestByInput[input] ?? value, value);
    highest = Math.max(highest, value);
  });
  if (adding?.stage == "press") findPressedInput();
  draw();
  updateValues();
});

/** the layout shown: the one being edited, or the device's */
function getLayout() {
  if (isEditing) return draft;
  return device.pressureConfiguration;
}
/** the input of the device's index-th value (while editing, the device reads every input, in order) */
function getInput(index) {
  return isEditing ? index : device.pressureConfiguration.inputs[index];
}
/** how hard a sensor of the layout shown is pressed, 0 to 1 */
function getValue(index) {
  const input = getLayout().inputs[index];
  const deviceIndex = isEditing ? input : index;
  const value = rawValues[deviceIndex];
  if (value == undefined || lowestByInput[input] == undefined) return 0;
  const lowest = lowestByInput[input];
  return Math.min(Math.max((value - lowest) / Math.max(highest - lowest, 0.05), 0), 1);
}

// EDITING
/** how many inputs the device can read at once while editing */
const getNumberOfProbedInputs = () => Math.min(device.pressureInformation.numberOfInputs, device.pressureInformation.maxNumberOfSensors);

document.getElementById("edit").addEventListener("click", () => startEditing());
/** @param {typeof draft} [layout] start from this one (eg a loaded file), or the device's */
async function startEditing(layout) {
  const { inputs, positions, size, isDefault } = device.pressureConfiguration;
  layoutBeforeEditing = structuredClone({ inputs, positions, size, isDefault });
  draft = structuredClone(layout ?? { inputs, positions, size });
  isEditing = true;
  // (every input the device can read, so pressing a pad shows which input it is - not saved on the device)
  const numberOfInputs = getNumberOfProbedInputs();
  await device.setPressureConfiguration({
    inputs: [...Array(numberOfInputs).keys()],
    positions: Array(numberOfInputs).fill({ x: 0, y: 0 }),
    temporary: true,
  });
  render();
}
document.getElementById("save").addEventListener("click", async () => {
  if (draft.inputs.length == 0) {
    setStatus("add at least one sensor");
    return;
  }
  try {
    await device.setPressureConfiguration({ inputs: draft.inputs, positions: draft.positions, size: draft.size });
    isEditing = false;
    adding = undefined;
    render();
  } catch (error) {
    setStatus(error.message);
  }
});
document.getElementById("cancel").addEventListener("click", async () => {
  isEditing = false;
  adding = undefined;
  const { isDefault, ...layout } = layoutBeforeEditing;
  if (isDefault) await device.resetPressureConfiguration();
  else await device.setPressureConfiguration(layout);
  render();
});
document.getElementById("reset").addEventListener("click", () => device.resetPressureConfiguration());
// (leaving while editing: the device goes back to its saved layout when it restarts, since the editing one isn't saved)
window.addEventListener("beforeunload", (event) => {
  if (isEditing) event.preventDefault();
});

// ADDING A SENSOR: click where it is, then press it
const addStatus = document.getElementById("addStatus");
document.getElementById("add").addEventListener("click", () => {
  adding = { stage: "position" };
  addStatus.innerText = "click where the sensor is (Escape to stop)";
});
window.addEventListener("keydown", (event) => {
  if (event.key == "Escape" && adding) {
    adding = undefined;
    addStatus.innerText = "";
    draw();
  }
  if ((event.key == "Delete" || event.key == "Backspace") && isEditing && selectedIndex >= 0 && event.target == document.body) {
    removeSensor(selectedIndex);
  }
});
/** the input pressed since the sensor was placed: the one that rose the most, well above the others */
function findPressedInput() {
  if (!adding.baseline) {
    adding.baseline = rawValues.slice();
    return;
  }
  const rises = rawValues.map((value, input) => value - (adding.baseline[input] ?? value));
  const max = Math.max(...rises);
  const input = rises.indexOf(max);
  const threshold = Math.max(0.012, 0.15 * Math.max(...rawValues));
  if (max < threshold) return;
  const usedBy = draft.inputs.indexOf(input);
  if (usedBy != -1) {
    addStatus.innerText = `input ${input} is already sensor ${usedBy}: press another pad (or Escape)`;
    return;
  }
  draft.inputs.push(input);
  draft.positions.push(adding.position);
  selectedIndex = draft.inputs.length - 1;
  adding = undefined;
  addStatus.innerText = `added sensor ${selectedIndex} (input ${input})`;
  render();
}
function removeSensor(index) {
  draft.inputs.splice(index, 1);
  draft.positions.splice(index, 1);
  selectedIndex = -1;
  render();
}

// STARTING POINTS
/**
 * The Brilliant Sense's insole (its firmware's default layout), for a left foot: each sensor's position in mm, in a
 * 93.257 x 265.069 mm area
 */
const insoleSize = { width: 93.3, height: 265.1 };
const leftInsolePositions = [
  [59.55, 32.3], [33.1, 42.15], [69.5, 55.5], [44.11, 64.8], [20.3, 71.9], [63.8, 81.1], [41.44, 90.8], [19.2, 102.8],
  [48.3, 119.7], [17.8, 130.5], [43.3, 177.7], [18.0, 177.0], [43.3, 200.6], [18.0, 200.0], [43.5, 242.0], [18.55, 242.1],
].map(([x, y]) => ({ x: x / 93.257, y: 1 - y / 265.069 }));
/** a right foot's: mirrored */
const rightInsolePositions = leftInsolePositions.map(({ x, y }) => ({ x: 1 - x, y }));
/** positions for a preset, keeping the inputs if it has as many sensors (else inputs 0, 1, 2...) */
function usePositions(positions, size) {
  const inputs = draft.inputs.length == positions.length ? draft.inputs : [...positions.keys()];
  draft = { inputs, positions: structuredClone(positions), size: size ?? draft.size };
  selectedIndex = -1;
  render();
}
document.getElementById("presetInsoleLeft").addEventListener("click", () => usePositions(leftInsolePositions, insoleSize));
document.getElementById("presetInsoleRight").addEventListener("click", () => usePositions(rightInsolePositions, insoleSize));
document.getElementById("presetGrid").addEventListener("click", () => {
  const columns = Number(document.getElementById("gridColumns").value);
  const rows = Number(document.getElementById("gridRows").value);
  const positions = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      positions.push({ x: (column + 0.5) / columns, y: (row + 0.5) / rows });
    }
  }
  usePositions(positions.slice(0, getNumberOfProbedInputs()));
});
document.getElementById("clear").addEventListener("click", () => usePositions([]));
for (const dimension of ["width", "height"]) {
  document.getElementById(dimension).addEventListener("change", (event) => {
    // (mm, to 0.1 mm)
    draft.size[dimension] = Math.max(0.1, Math.round(Number(event.target.value) * 10) / 10);
    render();
  });
}

// FILES
document.getElementById("download").addEventListener("click", () => {
  const { inputs, positions, size } = device.pressureConfiguration;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify({ inputs, positions, size }, null, 2)], { type: "application/json" }));
  link.download = "pressure-layout.json";
  link.click();
});
document.getElementById("load").addEventListener("input", async (event) => {
  const { inputs, positions, size } = JSON.parse(await event.target.files[0].text());
  event.target.value = "";
  // (loaded into the editor, to check before saving)
  await startEditing({ inputs, positions, size });
});

// THE DRAWING: each sensor at its position, filled by its pressure
const canvas = document.getElementById("canvas");
const context = canvas.getContext("2d");
const maxCanvasSize = { width: 360, height: 540 };
const radius = 13;
function resizeCanvas() {
  const { width, height } = getLayout().size;
  const scale = Math.min(maxCanvasSize.width / width, maxCanvasSize.height / height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
}
const toCanvas = ({ x, y }) => ({ x: radius + x * (canvas.width - 2 * radius), y: radius + y * (canvas.height - 2 * radius) });
const fromCanvas = ({ x, y }) => ({
  x: Math.min(Math.max((x - radius) / (canvas.width - 2 * radius), 0), 1),
  y: Math.min(Math.max((y - radius) / (canvas.height - 2 * radius), 0), 1),
});
function draw() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  const layout = getLayout();
  if (!layout) return;
  layout.positions.forEach((position, index) => {
    const { x, y } = toCanvas(position);
    const value = getValue(index);
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = `hsl(${200 - value * 200}, 80%, ${70 - value * 25}%)`;
    context.fill();
    context.lineWidth = index == selectedIndex ? 3 : 1;
    context.strokeStyle = index == selectedIndex ? "#e33" : "#555";
    context.stroke();
    context.fillStyle = "#000";
    context.font = "11px system-ui";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(String(index), x, y);
  });
  if (adding?.position) {
    const { x, y } = toCanvas(adding.position);
    context.setLineDash([4, 3]);
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.strokeStyle = "#e33";
    context.stroke();
    context.setLineDash([]);
  }
}

// placing, selecting and dragging sensors
let draggingIndex = -1;
const getPointer = (event) => {
  const rect = canvas.getBoundingClientRect();
  return { x: ((event.clientX - rect.left) * canvas.width) / rect.width, y: ((event.clientY - rect.top) * canvas.height) / rect.height };
};
canvas.addEventListener("pointerdown", (event) => {
  const layout = getLayout();
  if (!layout) return;
  const pointer = getPointer(event);
  if (adding && isEditing) {
    adding = { stage: "press", position: fromCanvas(pointer) };
    addStatus.innerText = "now press that sensor";
    draw();
    return;
  }
  selectedIndex = layout.positions.findIndex((position) => {
    const { x, y } = toCanvas(position);
    return Math.hypot(x - pointer.x, y - pointer.y) <= radius;
  });
  draggingIndex = isEditing ? selectedIndex : -1;
  if (draggingIndex >= 0) canvas.setPointerCapture(event.pointerId);
  render();
});
canvas.addEventListener("pointermove", (event) => {
  if (draggingIndex < 0) return;
  draft.positions[draggingIndex] = fromCanvas(getPointer(event));
  draw();
  updateValues();
});
canvas.addEventListener("pointerup", () => {
  if (draggingIndex >= 0) render();
  draggingIndex = -1;
});

// THE TABLE
const sensorsElement = document.getElementById("sensors");
function renderTable() {
  const layout = getLayout();
  sensorsElement.innerHTML = "";
  if (!layout) return;
  const numberOfInputs = getNumberOfProbedInputs();
  layout.inputs.forEach((input, index) => {
    const row = sensorsElement.insertRow();
    row.className = index == selectedIndex ? "selected" : "";
    row.insertCell().innerText = index;
    const select = document.createElement("select");
    select.innerHTML = [...Array(Math.max(numberOfInputs, input + 1)).keys()].map((input) => `<option>${input}</option>`).join("");
    select.value = input;
    select.disabled = !isEditing;
    select.addEventListener("input", () => {
      const newInput = Number(select.value);
      // (an input already used swaps with this one)
      const other = draft.inputs.indexOf(newInput);
      if (other != -1) draft.inputs[other] = draft.inputs[index];
      draft.inputs[index] = newInput;
      render();
    });
    row.insertCell().append(select);
    row.insertCell().innerText = layout.positions[index]?.x.toFixed(2) ?? "";
    row.insertCell().innerText = layout.positions[index]?.y.toFixed(2) ?? "";
    row.insertCell().className = "value";
    // the device's calibration and gain (of the device's layout: not while editing)
    row.insertCell().className = "baseline";
    row.insertCell().className = "status";
    const gainInput = document.createElement("input");
    Object.assign(gainInput, { type: "number", min: 0, max: 65, step: 0.05, title: "0 leaves the sensor out" });
    gainInput.style.width = "4em";
    gainInput.hidden = isEditing;
    gainInput.value = device.pressureConfiguration.gains?.[index] ?? 1;
    gainInput.addEventListener("change", () => {
      const gains = device.pressureConfiguration.gains.slice();
      gains[index] = Math.max(0, Number(gainInput.value) || 0);
      device.setPressureConfiguration({ gains });
    });
    row.insertCell().append(gainInput);
    const removeButton = document.createElement("button");
    removeButton.innerText = "remove";
    removeButton.hidden = !isEditing;
    removeButton.addEventListener("click", () => removeSensor(index));
    row.insertCell().append(removeButton);
    row.addEventListener("click", (event) => {
      if (event.target.tagName == "SELECT" || event.target.tagName == "BUTTON") return;
      selectedIndex = index;
      render();
    });
  });
  updateValues();
}
function updateValues() {
  const calibration = isEditing ? undefined : device.pressureCalibration;
  [...sensorsElement.rows].forEach((row, index) => {
    row.querySelector(".value").innerText = `${Math.round(getValue(index) * 100)}%`;
    row.querySelector(".baseline").innerText = calibration?.isCalibrated ? calibration.baselines[index]?.toFixed(3) ?? "" : "";
    row.querySelector(".status").innerText = calibration?.statuses[index] ?? "";
  });
}
document.getElementById("zero").addEventListener("click", async (event) => {
  event.target.disabled = true;
  await device.zeroPressure().catch(console.error);
  event.target.disabled = false;
});

function render() {
  const isReady = device.isConnected && device.canSetPressureConfiguration;
  document.getElementById("viewControls").hidden = !isReady || isEditing;
  document.getElementById("editControls").hidden = !isReady || !isEditing;
  if (!isReady) {
    sensorsElement.innerHTML = "";
    context.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }
  const { numberOfInputs } = device.pressureInformation;
  const { inputs, isDefault } = device.pressureConfiguration;
  setStatus(
    isEditing
      ? `${draft.inputs.length} sensors (the board has ${numberOfInputs} inputs)`
      : `${inputs.length} sensors, ${isDefault ? "the firmware's default layout" : "a layout set from an app"} (the board has ${numberOfInputs} inputs)`,
  );
  if (isEditing) {
    document.getElementById("width").value = draft.size.width;
    document.getElementById("height").value = draft.size.height;
  }
  document.getElementById("tableNote").innerText = isEditing
    ? "drag sensors to move them, and change an input to fix one"
    : "";
  resizeCanvas();
  draw();
  renderTable();
}
