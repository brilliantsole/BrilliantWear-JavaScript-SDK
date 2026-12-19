import * as BW from "brilliantwear";
import { PressureCalibration } from "../utils/pressure-calibration.js";
window.BW = BW;
console.log({ BW });
//BW.setAllConsoleLevelFlags({ log: true });

// GET DEVICES

/** @type {HTMLTemplateElement} */
const availableDeviceTemplate = document.getElementById(
  "availableDeviceTemplate",
);
const availableDevicesContainer = document.getElementById("availableDevices");

/** @param {BW.Device[]} availableDevices */
function onAvailableDevices(availableDevices) {
  availableDevicesContainer.innerHTML = "";
  if (availableDevices.length == 0) {
    availableDevicesContainer.innerText = "no devices available";
  } else {
    availableDevices.forEach((availableDevice) => {
      let availableDeviceContainer = availableDeviceTemplate.content
        .cloneNode(true)
        .querySelector(".availableDevice");
      availableDeviceContainer.querySelector(".name").innerText =
        availableDevice.name;
      availableDeviceContainer.querySelector(".type").innerText =
        availableDevice.type;

      /** @type {HTMLButtonElement} */
      const toggleConnectionButton =
        availableDeviceContainer.querySelector(".toggleConnection");
      toggleConnectionButton.addEventListener("click", () => {
        availableDevice.toggleConnection();
      });
      const onConnectionStatusUpdate = () => {
        switch (availableDevice.connectionStatus) {
          case "connected":
          case "notConnected":
            toggleConnectionButton.disabled = false;
            toggleConnectionButton.innerText = availableDevice.isConnected
              ? "disconnect"
              : "connect";
            break;
          case "connecting":
          case "disconnecting":
            toggleConnectionButton.disabled = true;
            toggleConnectionButton.innerText = availableDevice.connectionStatus;
            break;
        }
      };
      availableDevice.addEventListener("connectionStatus", () =>
        onConnectionStatusUpdate(),
      );
      onConnectionStatusUpdate();
      availableDevicesContainer.appendChild(availableDeviceContainer);
    });
  }
}
async function getDevices() {
  const availableDevices = await BW.DeviceManager.getDevices();
  if (!availableDevices) {
    return;
  }
  onAvailableDevices(availableDevices);
}

BW.DeviceManager.addEventListener("availableDevices", (event) => {
  const { availableDevices } = event.message;
  onAvailableDevices(availableDevices);
});

// ADD DEVICE

/** @type {HTMLButtonElement} */
const addDeviceButton = document.getElementById("addDevice");
addDeviceButton.addEventListener("click", () => {
  BW.Device.Connect();
});

const devicePair = BW.DevicePair.insoles;
devicePair.addEventListener("isConnected", () => {
  addDeviceButton.disabled = devicePair.isConnected;
});
window.devicePair = devicePair;

// CALIBRATION
// the center of pressure from each insole's orientation, and a model trained on it (see utils/pressure-calibration.js)

/** @type {Object.<string, PressureCalibration>} */
const calibrations = {};
/** the side's calibration, for its current device (made again for a new device) */
const getCalibration = (side) => {
  const device = devicePair[side];
  if (!device) return;
  if (calibrations[side]?.device != device) {
    const calibration = new PressureCalibration(device);
    calibrations[side] = calibration;
    calibration.addEventListener("motionAutoRange", (event) => {
      toggleMotionAutoRangeButtons[side].innerText = event.detail.motionAutoRange
        ? "disable motion autoRange"
        : "enable motion autoRange";
    });
    calibration.addEventListener("isRecording", (event) => {
      toggleRecordingPressureCalibrationDataButtons[side].innerText = event.detail.isRecording
        ? "stop recording"
        : "record";
    });
    calibration.addEventListener("numberOfSamples", (event) => {
      clearRecordingPressureCalibrationDataButtons[side].disabled = event.detail.numberOfSamples == 0;
    });
    calibration.addEventListener("trainProgress", (event) => {
      pressureCalibrationProgresses[side].value = event.detail.progress;
    });
    calibration.addEventListener("trained", (event) => {
      savePressureCalibrationModelButtons[side].disabled = false;
      pressureCalibrationProgresses[side].value = 0;
      if (!event.detail.wasLoaded) {
        calibration.save(getPressureCalibrationModelIndexeddbKey(side));
      }
    });
    calibration.addEventListener("center", (event) => {
      const { motionCenter, calibratedCenter, pressure } = event.detail;
      let center;
      switch (centerOfPressureVisualizationMode) {
        case "motionCenter":
          center = motionCenter;
          break;
        case "calibratedCenter":
          center = calibratedCenter;
          break;
        default:
          return; // (the SDK's centers: see the "devicePressure" listener)
      }
      const container = centerOfPressureElementsContainers[side];
      container.style.opacity = pressure.scaledSum * 5;
      if (!center) return;
      container.style.left = `${center.x * 100}%`;
      container.style.bottom = `${center.y * 100}%`;
    });
  }
  return calibrations[side];
};

const getBasePressureCalibrationModelKey = (side) =>
  `bs.${side}.centerOfPressure.model`;
const getPressureCalibrationModelIndexeddbKey = (side) =>
  `indexeddb://${getBasePressureCalibrationModelKey(side)}`;
const getPressureCalibrationModelDownloadsKey = (side) =>
  `downloads://${getBasePressureCalibrationModelKey(side)}`;

// PRESSURE VIZUALIZATION

const insolesContainer = document.getElementById("insoles");
/** @type {HTMLTemplateElement} */
const insoleTemplate = document.getElementById("insoleTemplate");

/** @type {Object.<string, HTMLElement>} */
const insoleContainers = {};
/** @type {Object.<string, HTMLButtonElement>} */
const toggleConnectionButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const togglePressureDataButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const toggleGameRotationButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const resetPressureButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const toggleAutoRangeButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const toggleMotionAutoRangeButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const toggleRecordingPressureCalibrationDataButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const clearRecordingPressureCalibrationDataButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const trainPressureCalibrationModelButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const loadPressureCalibratonModelButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const savePressureCalibrationModelButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const loadPressureCalibrationModelButtons = {};
/** @type {Object.<string, HTMLProgressElement>} */
const pressureCalibrationProgresses = {};
/** @type {Object.<string, HTMLElement[]>} */
const pressureSensorElementsContainers = {};
/** @type {Object.<string, HTMLElement>} */
const centerOfPressureElementsContainers = {};
/** @type {Object.<string, HTMLElement>} */
const devicePairCenterOfPressureElementsContainers = {};

devicePair.sides.forEach((side) => {
  /** @type {HTMLElement} */
  const insoleContainer = insoleTemplate.content
    .cloneNode(true)
    .querySelector(".insole");
  insoleContainer.classList.add(side);
  insolesContainer.appendChild(insoleContainer);

  insoleContainers[side] = insoleContainer;

  /** @type {HTMLButtonElement} */
  const toggleConnectionButton =
    insoleContainer.querySelector(".toggleConnection");
  toggleConnectionButton.addEventListener("click", () => {
    devicePair[side].toggleConnection();
  });
  toggleConnectionButtons[side] = toggleConnectionButton;

  /** @type {HTMLButtonElement} */
  const togglePressureDataButton = insoleContainer.querySelector(
    ".togglePressureData",
  );
  togglePressureDataButton.addEventListener("click", () => {
    const isPressureDataEnabled =
      devicePair[side].sensorConfiguration.pressure > 0;
    if (isPressureDataEnabled) {
      devicePair[side].setSensorConfiguration({ pressure: 0 });
      togglePressureDataButton.innerText = "disabling pressure data...";
    } else {
      devicePair[side].setSensorConfiguration({ pressure: 20 });
      togglePressureDataButton.innerText = "enabling pressure data...";
    }
  });
  togglePressureDataButtons[side] = togglePressureDataButton;

  /** @type {HTMLButtonElement} */
  const resetPressureButton = insoleContainer.querySelector(".resetPressure");
  resetPressureButton.addEventListener("click", () => {
    devicePair[side].resetPressureRange();
  });
  resetPressureButtons[side] = resetPressureButton;

  /** @type {HTMLButtonElement} */
  const toggleAutoRangeButton =
    insoleContainer.querySelector(".toggleAutoRange");
  toggleAutoRangeButton.addEventListener("click", () => {
    devicePair[side].togglePressureAutoRange();
  });
  toggleAutoRangeButtons[side] = toggleAutoRangeButton;

  /** @type {HTMLButtonElement} */
  const toggleMotionAutoRangeButton = insoleContainer.querySelector(
    ".toggleMotionAutoRange",
  );
  toggleMotionAutoRangeButton.addEventListener("click", () => {
    getCalibration(side)?.toggleMotionAutoRange();
  });
  toggleMotionAutoRangeButtons[side] = toggleMotionAutoRangeButton;

  /** @type {HTMLButtonElement} */
  const toggleGameRotationButton = insoleContainer.querySelector(
    ".toggleGameRotation",
  );
  toggleGameRotationButton.addEventListener("click", () => {
    const isPressureDataEnabled =
      devicePair[side].sensorConfiguration.gameRotation > 0;
    if (isPressureDataEnabled) {
      devicePair[side].setSensorConfiguration({ gameRotation: 0 });
      toggleGameRotationButton.innerText = "disabling gameRotation...";
    } else {
      devicePair[side].setSensorConfiguration({ gameRotation: 20 });
      toggleGameRotationButton.innerText = "enabling gameRotation...";
    }
  });
  toggleGameRotationButtons[side] = toggleGameRotationButton;

  /** @type {HTMLButtonElement} */
  const toggleRecordingPressureCalibrationDataButton =
    insoleContainer.querySelector(".toggleRecordingPressureCalibrationData");
  toggleRecordingPressureCalibrationDataButton.addEventListener("click", () => {
    getCalibration(side)?.toggleRecording();
  });
  toggleRecordingPressureCalibrationDataButtons[side] =
    toggleRecordingPressureCalibrationDataButton;

  /** @type {HTMLButtonElement} */
  const clearRecordingPressureCalibrationDataButton =
    insoleContainer.querySelector(".clearPressureCalibrationModelData");
  clearRecordingPressureCalibrationDataButton.addEventListener("click", () => {
    getCalibration(side)?.clearSamples();
  });
  clearRecordingPressureCalibrationDataButtons[side] =
    clearRecordingPressureCalibrationDataButton;

  /** @type {HTMLButtonElement} */
  const trainPressureCalibrationModelButton = insoleContainer.querySelector(
    ".trainPressureCalibrationModel",
  );
  trainPressureCalibrationModelButton.addEventListener("click", async () => {
    trainPressureCalibrationModelButton.innerText = "training";
    await getCalibration(side)?.train();
    trainPressureCalibrationModelButton.innerText = getCalibration(side)?.isTraining
      ? "training"
      : "train";
  });
  trainPressureCalibrationModelButtons[side] =
    trainPressureCalibrationModelButton;

  /** @type {HTMLButtonElement} */
  const loadPressureCalibratonModelButton = insoleContainer.querySelector(
    ".loadPressureCalibratonModel",
  );
  loadPressureCalibratonModelButton.addEventListener("click", () => {
    getCalibration(side)?.load(getPressureCalibrationModelIndexeddbKey(side));
    loadPressureCalibratonModelButton.disabled = true;
  });
  loadPressureCalibratonModelButtons[side] = loadPressureCalibratonModelButton;

  /** @type {HTMLButtonElement} */
  const savePressureCalibrationModelButton = insoleContainer.querySelector(
    ".savePressureCalibrationModel",
  );
  savePressureCalibrationModelButton.addEventListener("click", async () => {
    getCalibration(side)?.save(getPressureCalibrationModelDownloadsKey(side));
  });
  savePressureCalibrationModelButtons[side] =
    savePressureCalibrationModelButton;

  /** @type {HTMLButtonElement} */
  const loadPressureCalibrationModelButton = insoleContainer.querySelector(
    ".loadPressureCalibrationModel",
  );
  const loadPressureCalibrationModelInput = document.createElement("input");
  loadPressureCalibrationModelInput.type = "file";
  loadPressureCalibrationModelInput.multiple = true;
  loadPressureCalibrationModelInput.accept = ".json,.bin";
  loadPressureCalibrationModelInput.addEventListener("change", (event) => {
    getCalibration(side)?.load(loadPressureCalibrationModelInput.files);
  });
  loadPressureCalibrationModelButton.addEventListener("click", async () => {
    loadPressureCalibrationModelInput.click();
  });
  loadPressureCalibrationModelButtons[side] =
    loadPressureCalibrationModelButton;

  /** @type {HTMLProgressElement} */
  const pressureCalibrationProgress = insoleContainer.querySelector(
    ".pressureCalibrationProgress",
  );
  pressureCalibrationProgresses[side] = pressureCalibrationProgress;

  /** @type {HTMLElement[]} */
  const pressureSensorElements = Array.from(
    insoleContainer.querySelectorAll("[data-pressure]"),
  );
  pressureSensorElementsContainers[side] = pressureSensorElements;

  centerOfPressureElementsContainers[side] =
    insoleContainer.querySelector(".center");
  devicePairCenterOfPressureElementsContainers[side] =
    insoleContainer.querySelector(".devicePairCenter");
});

devicePair.addEventListener("deviceIsConnected", async (event) => {
  const { device } = event.message;

  const toggleConnectionButton = toggleConnectionButtons[device.side];
  if (device.isConnected) {
    toggleConnectionButton.disabled = false;
  }
  toggleConnectionButton.innerText = device.isConnected
    ? "disconnect"
    : "reconnect";

  togglePressureDataButtons[device.side].disabled = !device.isConnected;
  resetPressureButtons[device.side].disabled = !device.isConnected;
  toggleAutoRangeButtons[device.side].disabled = !device.isConnected;
  toggleMotionAutoRangeButtons[device.side].disabled = !device.isConnected;
  toggleGameRotationButtons[device.side].disabled = !device.isConnected;
  toggleRecordingPressureCalibrationDataButtons[device.side].disabled =
    !device.isConnected;
  trainPressureCalibrationModelButtons[device.side].disabled =
    !device.isConnected;
  loadPressureCalibrationModelButtons[device.side].disabled =
    !device.isConnected;
  loadPressureCalibratonModelButtons[device.side].disabled =
    !device.isConnected;

  if (device.isConnected) {
    getCalibration(device.side);
    loadPressureCalibratonModelButtons[device.side].disabled =
      !(await PressureCalibration.isModelAvailable(
        getPressureCalibrationModelIndexeddbKey(device.side),
      ));
  } else {
    pressureCalibrationProgresses[device.side].value = 0;
  }
});

devicePair.addEventListener("deviceIsConnected", (event) => {
  const { device, side, isConnected } = event.message;

  if (!isConnected) {
    return;
  }

  const insoleContainer = insoleContainers[side];
  const viz = insoleContainer.querySelector(".viz");
  if (device.numberOfPressureSensors == 16) {
    viz.classList.add("ukaton");
  } else {
    viz.classList.remove("ukaton");
  }
  // console.log("insoleContainer", insoleContainer);
});

devicePair.addEventListener("deviceConnectionStatus", (event) => {
  const { device } = event.message;

  const toggleConnectionButton = toggleConnectionButtons[device.side];

  switch (device.connectionStatus) {
    case "connected":
    case "notConnected":
      toggleConnectionButton.disabled = false;
      toggleConnectionButton.innerText = device.isConnected
        ? "disconnect"
        : "reconnect";
      break;
    case "connecting":
    case "disconnecting":
      toggleConnectionButton.disabled = true;
      toggleConnectionButton.innerText = device.connectionStatus;
      break;
  }
});

devicePair.addEventListener("deviceGetSensorConfiguration", (event) => {
  const { device } = event.message;

  const togglePressureDataButton = togglePressureDataButtons[device.side];
  const isPressureDataEnabled = device.sensorConfiguration.pressure > 0;
  if (isPressureDataEnabled) {
    togglePressureDataButton.innerText = "disable pressure data";
  } else {
    togglePressureDataButton.innerText = "enable pressure data";
  }
});

devicePair.addEventListener("devicePressureAutoRange", (event) => {
  const { device, pressureAutoRange } = event.message;

  const toggleAutoRangeButton = toggleAutoRangeButtons[device.side];
  if (pressureAutoRange) {
    toggleAutoRangeButton.innerText = "disable autoRange";
  } else {
    toggleAutoRangeButton.innerText = "enable autoRange";
  }
});

devicePair.addEventListener("deviceGetSensorConfiguration", (event) => {
  const { device } = event.message;

  const toggleGameRotationButton = toggleGameRotationButtons[device.side];
  const isGameRotationEnabled = device.sensorConfiguration.gameRotation > 0;
  if (isGameRotationEnabled) {
    toggleGameRotationButton.innerText = "disable gameRotation";
  } else {
    toggleGameRotationButton.innerText = "enable gameRotation";
  }
});

devicePair.addEventListener("devicePressure", (event) => {
  const { pressure, side } = event.message;

  if (pressureVisualizationMode != "devicePairWeightedValue") {
    pressure.sensors.forEach((sensor, index) => {
      var value = 0;
      switch (pressureVisualizationMode) {
        case "normalizedValue":
          value = sensor.normalizedValue;
          break;
        case "scaledValue":
          value = sensor.scaledValue * pressure.sensors.length;
          break;
        case "weightedValue":
          value = sensor.weightedValue * 4;
          break;
      }
      pressureSensorElementsContainers[side][index].style.opacity = value;
    });
  }
});

devicePair.addEventListener("devicePressure", (event) => {
  const { pressure, side } = event.message;

  const container = centerOfPressureElementsContainers[side];
  container.style.opacity = pressure.scaledSum * 5;

  var center;
  switch (centerOfPressureVisualizationMode) {
    case "center":
      center = pressure.center;
      break;
    case "normalizedCenter":
      center = pressure.normalizedCenter;
      break;
    default:
      return; // (the calibration's centers: see getCalibration)
  }
  if (!center) {
    return;
  }

  container.style.left = `${center.x * 100}%`;
  container.style.bottom = `${center.y * 100}%`;
});

devicePair.addEventListener("pressure", (event) => {
  const { pressure } = event.message;
  if (pressureVisualizationMode == "devicePairWeightedValue") {
    devicePair.sides.forEach((side) => {
      pressure.sensors[side].forEach((sensor, index) => {
        pressureSensorElementsContainers[side][index].style.opacity =
          sensor.weightedValue;
      });
    });
  }
});

devicePair.addEventListener("pressure", (event) => {
  const { pressure } = event.message;

  var center;
  switch (centerOfPressureVisualizationMode) {
    case "center":
    case "normalizedCenter":
    case "motionCenter":
    case "calibratedCenter":
      center = pressure.normalizedCenter;
      break;
  }
  var side;
  if (center) {
    side = center.x < 0.5 ? "left" : "right";
  }

  devicePair.sides.forEach((_side) => {
    const container = devicePairCenterOfPressureElementsContainers[_side];
    if (side == _side) {
      container.style.opacity = pressure.scaledSum * 5;
      container.style.left = `${(center.x % 0.5) * 2 * 100}%`;
      container.style.bottom = `${center.y * 100}%`;
    } else {
      container.style.opacity = 0;
    }
  });
});

// SERVER

const websocketClient = new BW.WebSocketClient();
/** @type {HTMLButtonElement} */
const toggleServerConnectionButton = document.getElementById(
  "toggleServerConnection",
);
toggleServerConnectionButton.addEventListener("click", () => {
  websocketClient.toggleConnection();
});
websocketClient.addEventListener("isConnected", () => {
  toggleServerConnectionButton.innerText = websocketClient.isConnected
    ? "disconnect from server"
    : "connect to server";
});
websocketClient.addEventListener("connectionStatus", () => {
  let disabled;
  switch (websocketClient.connectionStatus) {
    case "notConnected":
    case "connected":
      disabled = false;
      break;
    case "connecting":
    case "disconnecting":
      disabled = true;
      break;
  }
  toggleServerConnectionButton.disabled = disabled;
});

// PRESSURE VISUALIZATION

const pressureVisualizationModes = [
  "scaledValue",
  "normalizedValue",
  "weightedValue",
  "devicePairWeightedValue",
];
let pressureVisualizationMode = "normalizedValue";

/** @type {HTMLSelectElement} */
const visualizationModeSelect = document.getElementById(
  "pressureVisualizationMode",
);
visualizationModeSelect.addEventListener("input", (event) => {
  pressureVisualizationMode = event.target.value;
  console.log({ pressureVisualizationMode });
});
/** @type {HTMLOptGroupElement} */
const visualizationModeOptGroup =
  visualizationModeSelect.querySelector("optgroup");
pressureVisualizationModes.forEach((pressureVisualizationMode) => {
  visualizationModeOptGroup.appendChild(new Option(pressureVisualizationMode));
});
visualizationModeSelect.value = pressureVisualizationMode;

// CENTER OF PRESSURE VISUALIZATION

const centerOfPressureVisualizationModes = [
  "normalizedCenter",
  "center",
  "motionCenter",
  "calibratedCenter",
];
let centerOfPressureVisualizationMode = "motionCenter";

/** @type {HTMLSelectElement} */
const centerOfPressureVisualizationModeSelect = document.getElementById(
  "centerOfPressureVisualizationMode",
);
centerOfPressureVisualizationModeSelect.addEventListener("input", (event) => {
  centerOfPressureVisualizationMode = event.target.value;
  console.log({ centerOfPressureVisualizationMode });
});
/** @type {HTMLOptGroupElement} */
const centerOfPressureVisualizationModeOptGroup =
  centerOfPressureVisualizationModeSelect.querySelector("optgroup");
centerOfPressureVisualizationModes.forEach(
  (centerOfPressureVisualizationMode) => {
    centerOfPressureVisualizationModeOptGroup.appendChild(
      new Option(centerOfPressureVisualizationMode),
    );
  },
);
centerOfPressureVisualizationModeSelect.value =
  centerOfPressureVisualizationMode;
