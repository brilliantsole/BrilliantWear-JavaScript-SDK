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

// CONNECTION
const devicePair = BW.DevicePair.insoles;

/** @type {HTMLButtonElement} */
const addDeviceButton = document.getElementById("addDevice");
devicePair.addEventListener("isConnected", () => {
  addDeviceButton.disabled = devicePair.isConnected;
});
addDeviceButton.addEventListener("click", () => {
  BW.DeviceManager.connectViaBluetooth();
});

// PRESSURE

let isPressureDataEnabled = false;

/** @type {HTMLButtonElement} */
const togglePressureButton = document.getElementById("togglePressure");
devicePair.addEventListener("isConnected", () => {
  togglePressureButton.disabled = !devicePair.isConnected;
});
togglePressureButton.addEventListener("click", () => {
  isPressureDataEnabled = !isPressureDataEnabled;
  togglePressureButton.innerText = isPressureDataEnabled
    ? "disable pressure"
    : "enable pressure";
  // (the pair's pressure comes from each side's total and center; contact clears a lifted foot's center right away)
  const sensorRate = isPressureDataEnabled ? 20 : 0;
  devicePair.setSensorConfiguration({
    pressureTotal: sensorRate,
    pressureCenter: sensorRate,
    pressureContact: sensorRate,
  });
});

/** @type {HTMLButtonElement} */
const resetPressureRangeButton = document.getElementById("resetPressureRange");
devicePair.addEventListener("isConnected", () => {
  resetPressureRangeButton.disabled = !devicePair.isConnected;
});
resetPressureRangeButton.addEventListener("click", () => {
  devicePair.resetPressureRange();
});

let pressureAutoRange = true;
/** @type {HTMLButtonElement} */
const togglePressureAutoRangeButton = document.getElementById(
  "togglePressureAutoRange",
);
devicePair.addEventListener("isConnected", () => {
  togglePressureAutoRangeButton.disabled = !devicePair.isConnected;
});
togglePressureAutoRangeButton.addEventListener("click", () => {
  pressureAutoRange = !pressureAutoRange;
  devicePair.setPressureAutoRange(pressureAutoRange);
  togglePressureAutoRangeButton.innerText = pressureAutoRange
    ? "disable pressure autoRange"
    : "enable pressure autoRange";
});

// GAME ROTATION
let isGameRotationDataEnabled = false;

/** @type {HTMLButtonElement} */
const toggleGameRotationButton = document.getElementById("toggleGameRotation");
devicePair.addEventListener("isConnected", () => {
  toggleGameRotationButton.disabled = !devicePair.isConnected;
});
toggleGameRotationButton.addEventListener("click", () => {
  isGameRotationDataEnabled = !isGameRotationDataEnabled;
  toggleGameRotationButton.innerText = isGameRotationDataEnabled
    ? "disable orientation"
    : "enable orientation";
  devicePair.setSensorConfiguration({
    orientation: isGameRotationDataEnabled ? 20 : 0,
  });
});

// DEVICES

const devicesContainer = document.getElementById("devices");
/** @type {HTMLTemplateElement} */
const deviceTemplate = document.getElementById("deviceTemplate");

devicePair.sides.forEach((side) => {
  /** @type {HTMLElement} */
  const deviceContainer = deviceTemplate.content
    .cloneNode(true)
    .querySelector(".device");
  deviceContainer.classList.add(side);
  devicesContainer.appendChild(deviceContainer);

  deviceContainer.querySelector(".side").innerText = side;

  /** @type {HTMLButtonElement} */
  const toggleConnectionButton =
    deviceContainer.querySelector(".toggleConnection");
  toggleConnectionButton.addEventListener("click", () => {
    devicePair[side].toggleConnection();
  });

  devicePair.addEventListener("deviceIsConnected", (event) => {
    const { device } = event.message;
    if (device.side != side) {
      return;
    }

    if (device.isConnected) {
      toggleConnectionButton.disabled = false;
    }
    toggleConnectionButton.innerText = device.isConnected
      ? "disconnect"
      : "reconnect";
  });

  devicePair.addEventListener("deviceConnectionStatus", (event) => {
    const { device } = event.message;
    if (device.side != side) {
      return;
    }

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

  /** @type {HTMLPreElement} */
  const pressurePre = deviceContainer.querySelector(".pressure");
  // (this side's latest total, center - only while it's down - and contact)
  const sidePressure = {};
  const renderSidePressure = () => {
    pressurePre.textContent = JSON.stringify(sidePressure, (key, value) => value?.toFixed?.(3) || value, 2);
  };
  devicePair.addEventListener(`${side}PressureTotal`, (event) => {
    sidePressure.total = event.message.pressureTotal;
    sidePressure.autoRangedTotal = event.message.autoRangedTotal;
    renderSidePressure();
  });
  devicePair.addEventListener(`${side}PressureCenter`, (event) => {
    sidePressure.center = event.message.pressureCenter.normalizedPosition;
    renderSidePressure();
  });
  devicePair.addEventListener(`${side}PressureContact`, (event) => {
    sidePressure.isDown = event.message.pressureContact.isDown;
    if (!sidePressure.isDown) {
      delete sidePressure.center;
    }
    renderSidePressure();
  });
});

// DEVICE PAIR

const devicePairContainer = document.getElementById("devicePair");
/** @type {HTMLPreElement} */
const devicePairPressurePre = devicePairContainer.querySelector(".pressure");

devicePair.addEventListener("pressure", (event) => {
  const { pressure } = event.message;

  devicePairPressurePre.textContent = JSON.stringify(
    {
      total: pressure.total,
      autoRangedTotal: pressure.autoRangedTotal,
      normalizedCenter: pressure.normalizedCenter,
      autoRangedCenter: pressure.autoRangedCenter,
    },
    (key, value) => value?.toFixed?.(3) || value,
    2,
  );
});
