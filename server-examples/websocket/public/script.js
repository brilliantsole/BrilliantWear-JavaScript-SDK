import { showDevices } from "/shared/devices.js";

// each connected device, with its latest sensor data
showDevices(document.getElementById("devices"), {
  onDevice(device, element) {
    const pre = document.createElement("pre");
    pre.className = "value";
    element.append(pre);
    /** the latest data of each sensor */
    const latest = {};
    device.addEventListener("sensorData", (event) => {
      const { sensorType } = event.message;
      latest[sensorType] = event.message[sensorType];
    });
    const show = () => {
      if (!pre.isConnected) return;
      pre.innerText = JSON.stringify(latest, (key, value) => (typeof value == "number" ? +value.toFixed(3) : value), 2);
      requestAnimationFrame(show);
    };
    requestAnimationFrame(show);
  },
});
