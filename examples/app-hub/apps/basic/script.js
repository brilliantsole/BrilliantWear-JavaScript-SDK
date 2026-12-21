import { waitForGlobals } from "../../src/utils/cross-origin-storage-utils.js";

const { BW } = await waitForGlobals(true);

/** @typedef {import("brilliantwear").Device} Device */
/** @typedef {import("brilliantwear").DisplayManagerInterface} DisplayManagerInterface */

const isBluetoothAvailable = Boolean(
  await navigator.bluetooth?.getAvailability(),
);
// console.log({ isBluetoothAvailable });
document.documentElement.toggleAttribute(
  "data-bluetooth-available",
  isBluetoothAvailable,
);

const device = new BW.Device();
const toggleConnectionButton = document.getElementById("toggleConnection");
toggleConnectionButton.addEventListener("click", () => {
  device.connect();
});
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
});

const toggleQuaternionButton = document.getElementById("toggleQuaternion");
toggleQuaternionButton.addEventListener("click", () => {
  BW.DeviceManager.connectedDevices[0].toggleSensor("orientation", 20);
});
const toggleOrientationButton = document.getElementById("toggleOrientation");
toggleOrientationButton.addEventListener("click", () => {
  BW.DeviceManager.connectedDevices[0].toggleSensor("earthOrientation", 20);
});

BW.DeviceManager.addEventListener("connectedDevices", (event) => {
  toggleQuaternionButton.disabled = !BW.DeviceManager.connectedDevices.some(
    (device) => device.hasSensorType("orientation"),
  );
  toggleOrientationButton.disabled = !BW.DeviceManager.connectedDevices.some(
    (device) => device.hasSensorType("earthOrientation"),
  );
});
BW.DeviceManager.addEventListener("deviceSensorConfiguration", (event) => {
  const { device } = event.message;
  toggleQuaternionButton.innerText =
    (device.sensorConfiguration.orientation ?? 0) == 0
      ? "enable quaternion"
      : "disable quaternion";
  toggleOrientationButton.innerText =
    (device.sensorConfiguration.earthOrientation ?? 0) == 0
      ? "enable orientation"
      : "disable orientation";
});
const quaternionSpan = document.getElementById("quaternion");
BW.DeviceManager.addEventListener("deviceOrientation", (event) => {
  if (!displayCanvas.device) {
    displayCanvas.drawDisplay();
  }

  quaternionSpan.innerText = JSON.stringify(
    event.message.orientation.euler,
    null,
    2,
  );
});

const testBackground = true;
if (testBackground) {
  BW.DeviceManager.addEventListener("deviceConnected", (event) => {
    const { device } = event.message;
    if (device.hasSensorType("tapDetector")) {
      device.setSensorConfiguration({ tapDetector: 20 });
    }
    if (device.isDisplayAvailable) {
      device.setDrawDisplayCallback(drawCallback);
      displayCanvas.device = device;
      device.setSensorConfiguration({ earthOrientation: 0 });
    }
  });

  BW.DeviceManager.addEventListener("deviceTapDetector", (event) => {
    const { device } = event.message;
    console.log("tap detected");
    device.playVibrationEffects(["buzz100"]);
  });

  BW.DeviceManager.addEventListener("deviceEarthOrientation", (event) => {
    const { device } = event.message;
    if (device.displayCanvas) {
      device.drawDisplay();
    }
  });
}

function getTimeOscillator(frequency = 0.5) {
  const timeInSeconds = Date.now() / 1000;
  const angle = 2 * Math.PI * frequency * timeInSeconds;
  return Math.sin(angle);
}

const displayCanvas = new BW.DisplayCanvas();
displayCanvas.canvas = document.getElementById("displayCanvas");
/** @param {DisplayManagerInterface} displayManager */
const drawCallback = (displayManager) => {
  let x = 0;
  let orientation =
    displayManager.device?.getLatestMessage("earthOrientation")?.earthOrientation?.euler;
  if (orientation) {
    x = 100 + orientation.roll * 5;
  } else {
    x = getTimeOscillator() * 50;
  }
  // console.log("draw", displayManager, { isDrawing: displayManager.isDrawing });
  displayManager.setColor(1, "white");
  displayManager.selectFillColor(1);
  displayManager.drawCircle(100 + x, 100, 20);
};
displayCanvas.addEventListener("device", () =>
  displayCanvas.draw(),
);
displayCanvas.setDrawCallback(drawCallback);
window.displayCanvas = displayCanvas;
console.log("displayCanvas", displayCanvas);
// BW.LogManager.setPrintLevels("DisplayCanvas", { log: true });
// BW.LogManager.setPrintLevels("DisplayManager", { log: true });
displayCanvas.draw();
