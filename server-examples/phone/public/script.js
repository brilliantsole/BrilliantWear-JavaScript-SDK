import { BW, showDevices } from "/shared/devices.js";
window.BW = BW;

// each connected device (the phone, and any other): its latest sensor data, and what it can do
showDevices(document.getElementById("devices"), {
  scan: false,
  onDevice(device, element) {
    const controls = document.createElement("p");
    element.append(controls);

    // VIBRATION
    if (device.vibrationLocations.length > 0) {
      const button = document.createElement("button");
      button.innerText = "vibrate";
      button.addEventListener("click", () => device.vibrate([200, 100, 200]));
      controls.append(button, " ");
    }

    // LEDS
    device.leds.forEach((led) => {
      const input = document.createElement("input");
      input.type = "color";
      input.title = `LED ${led.index}`;
      input.addEventListener("input", () => device.setLed({ index: led.index, color: input.value }));
      controls.append(input, " ");
    });

    // MICROPHONE: listen (through this computer's speakers)
    if (device.hasMicrophone) {
      const button = document.createElement("button");
      const level = document.createElement("meter");
      level.max = 0.5;
      const update = () => (button.innerText = device.microphoneStatus == "streaming" ? "stop listening" : "listen");
      update();
      device.addEventListener("microphoneStatus", update);
      device.addEventListener("microphoneData", (event) => {
        const { samples } = event.message;
        level.value = Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
      });
      button.addEventListener("click", async () => {
        if (device.microphoneStatus == "streaming") {
          await device.stopMicrophone();
          return;
        }
        // (from this click: browsers only play audio a page started from one)
        window.audioContext ??= new AudioContext();
        await audioContext.resume();
        if (device.audioContext != audioContext) {
          device.audioContext = audioContext;
          device.microphoneGainNode.connect(audioContext.destination);
        }
        await device.startMicrophone();
      });
      controls.append(button, " ", level, " ");
    }

    // BUTTONS (events, not a stream: on while the page is open)
    const buttonsElement = document.createElement("span");
    controls.append(buttonsElement);
    if (device.hasButtons) {
      device.setSensorConfiguration({ buttons: 20 });
      const showButtons = (pressed = []) =>
        (buttonsElement.innerText = `buttons: ${pressed.length ? pressed.join(", ") : "none"} pressed`);
      showButtons();
      const pressed = new Set();
      device.addEventListener("buttonDown", (event) => showButtons([...pressed.add(event.message.button.index)]));
      device.addEventListener("buttonUp", (event) => {
        pressed.delete(event.message.button.index);
        showButtons([...pressed]);
      });
    }

    // PRESSURE: each sensor's load, and the center
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 200;
    canvas.style.border = "1px solid #8884";
    canvas.hidden = true;
    element.append(canvas);
    const context = canvas.getContext("2d");
    let pressure, center;
    device.addEventListener("pressure", (event) => (pressure = event.message.pressure));
    device.addEventListener("pressureCenter", (event) => (center = event.message.pressureCenter.normalizedPosition));
    device.addEventListener("pressureUp", () => (center = undefined));
    // (y up from the bottom)
    const toCanvas = ({ x, y }) => [x * canvas.width, (1 - y) * canvas.height];

    // the latest data of each sensor
    const pre = document.createElement("pre");
    pre.className = "value";
    element.append(pre);
    const latest = {};
    device.addEventListener("sensorData", (event) => {
      event.message.sensorTypes.forEach((sensorType) => (latest[sensorType] = event.message[sensorType]));
    });

    const show = () => {
      if (!pre.isConnected) return;
      pre.innerText = JSON.stringify(latest, (key, value) => (typeof value == "number" ? +value.toFixed(3) : value), 2);
      canvas.hidden = !pressure;
      if (pressure) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        pressure.sensors.forEach(({ load, normalizedPosition }) => {
          if (!normalizedPosition) return;
          context.beginPath();
          context.arc(...toCanvas(normalizedPosition), 4 + load * 16, 0, 2 * Math.PI);
          context.fillStyle = `hsl(${200 - load * 200} 80% 50%)`;
          context.fill();
        });
        if (center) {
          context.beginPath();
          context.arc(...toCanvas(center), 6, 0, 2 * Math.PI);
          context.strokeStyle = "red";
          context.lineWidth = 3;
          context.stroke();
        }
      }
      requestAnimationFrame(show);
    };
    requestAnimationFrame(show);
  },
});
