import * as BW from "brilliantwear";

const device = new BW.Device();
const toggleConnectionButton = document.getElementById("toggleConnection");
toggleConnectionButton.addEventListener("click", () => {
  device.toggleConnection();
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
device.addEventListener("isConnected", () => {
  toggleConnectionButton.innerText = device.isConnected
    ? "disconnect"
    : "connect";
});
device.addEventListener("connected", () => {
  device.setSensorConfiguration({ orientation: 20, pressure: 20 });
});
const quaternionSpan = document.getElementById("quaternion");
device.addEventListener("orientation", (event) => {
  quaternionSpan.innerText = JSON.stringify(
    event.message.orientation.euler,
    null,
    2,
  );
});

const pressureSpan = document.getElementById("pressure");
device.addEventListener("pressure", (event) => {
  pressureSpan.innerText = JSON.stringify(
    event.message.pressure.sensors.map((sensor) => sensor.load.toFixed(3)),
    null,
    2,
  );
});
