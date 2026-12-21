import * as BW from "brilliantwear";
window.BW = BW;
console.log({ BW });
//BW.LogManager.setAllPrintLevels({ log: true });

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

BW.DeviceManager.addEventListener("availableDevices", (event) => {
  const { availableDevices } = event.message;
  onAvailableDevices(availableDevices);
});

// ADD DEVICE

/** @type {HTMLButtonElement} */
const addDeviceButton = document.getElementById("addDevice");
addDeviceButton.addEventListener("click", () => {
  BW.DeviceManager.connectViaBluetooth();
});

const devicePair = BW.DevicePair.insoles;
devicePair.addEventListener("isConnected", () => {
  addDeviceButton.disabled = devicePair.isConnected;
});
window.devicePair = devicePair;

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
const resetPressureButtons = {};
/** @type {Object.<string, HTMLButtonElement>} */
const toggleAutoRangeButtons = {};
/** @type {Object.<string, HTMLElement[]>} */
const pressureSensorElementsContainers = {};
/** each side's calibration buttons, and what shows its calibration */
const calibrationControls = {};
const calibrationStatusRenderers = {};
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
    // (each sensor's load, the total, the center while down, and down/up)
    const rate = isPressureDataEnabled ? 0 : 20;
    devicePair[side].setSensorConfiguration({
      pressure: rate,
      pressureTotal: rate,
      pressureCenter: rate,
      pressureContact: rate,
    });
    togglePressureDataButton.innerText = isPressureDataEnabled
      ? "disabling pressure data..."
      : "enabling pressure data...";
  });
  togglePressureDataButtons[side] = togglePressureDataButton;

  /** @type {HTMLButtonElement} */
  const resetPressureButton = insoleContainer.querySelector(".resetPressure");
  resetPressureButton.addEventListener("click", () => {
    devicePair[side].resetPressureRange();
  });
  resetPressureButtons[side] = resetPressureButton;

  // CALIBRATION (the device's)
  const zeroPressureButton = insoleContainer.querySelector(".zeroPressure");
  const resetPressureCalibrationButton = insoleContainer.querySelector(".resetPressureCalibration");
  const calibratePressureGainsButton = insoleContainer.querySelector(".calibratePressureGains");
  const applyPressureGainsButton = insoleContainer.querySelector(".applyPressureGains");
  const pressureCalibrationStatus = insoleContainer.querySelector(".pressureCalibrationStatus");
  calibrationControls[side] = { zeroPressureButton, resetPressureCalibrationButton, calibratePressureGainsButton };
  let gainFit;
  const showCalibration = () => {
    const device = devicePair[side];
    const calibration = device?.pressureCalibration;
    const lines = [];
    if (calibration) {
      lines.push(calibration.isZeroing ? "zeroing..." : calibration.isCalibrated ? "calibrated" : "learning (walk a few steps, or zero)");
      const flagged = calibration.statuses.flatMap((status, index) => (status == "ok" ? [] : [`${index}: ${status}`]));
      if (flagged.length) lines.push(`flagged: ${flagged.join(", ")} (a gain of 0 leaves a sensor out)`);
    }
    if (gainFit) {
      const { tiltFitBefore, tiltFit, totalVariationBefore, totalVariation, coverage, quietSensors } = gainFit;
      lines.push(`gains fit: total wanders ${(totalVariationBefore * 100).toFixed(1)}% -> ${(totalVariation * 100).toFixed(1)}%, center follows tilt ${tiltFitBefore.toFixed(3)} -> ${tiltFit.toFixed(3)}`);
      const low = coverage.flatMap((value, index) => (value < BW.minimumPressureGainCoverage ? [index] : []));
      if (low.length) lines.push(`little load on ${low.join(", ")}: lean further toward them`);
      if (quietSensors.length) lines.push(`no load on ${quietSensors.join(", ")} (dead? the fit expects every sensor to work)`);
    }
    pressureCalibrationStatus.textContent = lines.join("\n");
  };
  calibrationStatusRenderers[side] = showCalibration;
  zeroPressureButton.addEventListener("click", async () => {
    zeroPressureButton.disabled = true;
    await devicePair[side].zeroPressure().catch(console.error);
    zeroPressureButton.disabled = false;
  });
  resetPressureCalibrationButton.addEventListener("click", () => devicePair[side].resetPressureCalibration());
  calibratePressureGainsButton.addEventListener("click", async () => {
    calibratePressureGainsButton.disabled = applyPressureGainsButton.disabled = true;
    calibratePressureGainsButton.innerText = "recording: lean around (heel, toes, edges)...";
    try {
      gainFit = await devicePair[side].calibratePressureGains();
      applyPressureGainsButton.disabled = false;
    } catch (error) {
      pressureCalibrationStatus.textContent = error.message;
    }
    calibratePressureGainsButton.innerText = "calibrate gains (stand and lean around for 20 s)";
    calibratePressureGainsButton.disabled = false;
    showCalibration();
  });
  applyPressureGainsButton.addEventListener("click", async () => {
    applyPressureGainsButton.disabled = true;
    await devicePair[side].setPressureConfiguration({ gains: gainFit.gains });
    gainFit = undefined;
    showCalibration();
  });

  /** @type {HTMLButtonElement} */
  const toggleAutoRangeButton =
    insoleContainer.querySelector(".toggleAutoRange");
  toggleAutoRangeButton.addEventListener("click", () => {
    devicePair[side].togglePressureAutoRange();
  });
  toggleAutoRangeButtons[side] = toggleAutoRangeButton;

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

devicePair.addEventListener("deviceIsConnected", (event) => {
  const { device } = event.message;

  const toggleConnectionButton = toggleConnectionButtons[device.side];
  if (device.isConnected) {
    toggleConnectionButton.disabled = false;
  }
  toggleConnectionButton.innerText = device.isConnected
    ? "disconnect"
    : "reconnect";

  togglePressureDataButtons[device.side].disabled = !device.isConnected;
  Object.values(calibrationControls[device.side]).forEach((button) => (button.disabled = !device.isConnected));
  calibrationStatusRenderers[device.side]();
  resetPressureButtons[device.side].disabled = !device.isConnected;
  toggleAutoRangeButtons[device.side].disabled = !device.isConnected;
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

devicePair.addEventListener("deviceSensorConfiguration", (event) => {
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

devicePair.addEventListener("devicePressure", (event) => {
  const { pressure, side } = event.message;

  pressure.sensors.forEach((sensor, index) => {
    const value = pressureVisualizationMode == "load" ? sensor.load : sensor.autoRangedLoad;
    const element = pressureSensorElementsContainers[side][index];
    if (element) element.style.opacity = value;
  });
});

devicePair.addEventListener("devicePressureCalibration", (event) => {
  calibrationStatusRenderers[event.message.side]?.();
});

// each side's center (from the device, only while the foot is down), shown as strongly as its total
devicePair.addEventListener("devicePressureTotal", (event) => {
  const { side, autoRangedTotal } = event.message;
  centerOfPressureElementsContainers[side].style.opacity = autoRangedTotal;
});
devicePair.addEventListener("devicePressureContact", (event) => {
  const { side, pressureContact } = event.message;
  if (!pressureContact.isDown) {
    centerOfPressureElementsContainers[side].style.opacity = 0;
  }
});
devicePair.addEventListener("devicePressureCenter", (event) => {
  const { side, pressureCenter } = event.message;
  // (normalizedPosition: 0 to 1 of the layout; autoRangedPosition: relative to the range it's been in)
  const center = pressureCenter[centerOfPressureVisualizationMode];
  const container = centerOfPressureElementsContainers[side];
  container.style.left = `${center.x * 100}%`;
  container.style.bottom = `${center.y * 100}%`;
});

devicePair.addEventListener("pressure", (event) => {
  const { pressure } = event.message;

  const center =
    centerOfPressureVisualizationMode == "autoRangedPosition" ? pressure.autoRangedCenter : pressure.normalizedCenter;
  var side;
  if (center) {
    side = center.x < 0.5 ? "left" : "right";
  }

  devicePair.sides.forEach((_side) => {
    const container = devicePairCenterOfPressureElementsContainers[_side];
    if (side == _side) {
      container.style.opacity = pressure.autoRangedTotal;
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

/** each sensor's load (as the device sends it), or relative to its recent peak */
const pressureVisualizationModes = ["autoRangedLoad", "load"];
let pressureVisualizationMode = "autoRangedLoad";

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

/** the device's center (0 to 1 of the layout), or relative to the range it's been in */
const centerOfPressureVisualizationModes = ["autoRangedPosition", "normalizedPosition"];
let centerOfPressureVisualizationMode = "autoRangedPosition";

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
