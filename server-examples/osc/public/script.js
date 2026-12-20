import { connectToApp, showDevices } from "/shared/devices.js";

/** the names devices have in addresses, by Bluetooth id (the server keeps them in osc/settings.json) */
let names = {};
/** @type {Map<string, HTMLInputElement>} each connected device's name input, by Bluetooth id */
const nameInputs = new Map();

// THE SERVER'S MESSAGES
const app = connectToApp((message) => {
  switch (message.type) {
    case "settings":
      names = message.settings.names;
      nameInputs.forEach((input, bluetoothId) => {
        if (document.activeElement != input) input.value = names[bluetoothId] ?? "";
      });
      if (message.ports) {
        document.querySelector(".send-port").innerText = message.ports.send;
        document.querySelector(".receive-port").innerText = message.ports.receive;
      }
      break;
    case "sent":
      Object.entries(message.sent).forEach(([address, args]) => showSent(address, args));
      break;
    case "received":
      showReceived(message.address, message.args);
      break;
  }
});

// DEVICES, each with its name in addresses
showDevices(document.getElementById("devices"), {
  onDevice(device, element) {
    const label = document.createElement("label");
    label.innerHTML = `name in addresses: <code>/brilliantwear/<input size="12" />/...</code>`;
    const input = label.querySelector("input");
    input.placeholder = defaultName(device);
    input.value = names[device.bluetoothId] ?? "";
    input.addEventListener("change", () =>
      app.send({ type: "name", bluetoothId: device.bluetoothId, name: input.value }),
    );
    nameInputs.set(device.bluetoothId, input);
    element.querySelector("h3").after(label);
  },
});

/** the server's default name (see getDeviceKey in shared/devices.js) */
function defaultName(device) {
  if (/^(left|right)(Insole|Glove|Ring)$/.test(device.type)) return device.type;
  return (device.name || device.type || "device").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

// SENT: each address's latest values (gone when nothing's been sent to it for 3 seconds)
const sentRows = new Map();
const formatArgs = (args) =>
  args.map((arg) => (typeof arg == "number" ? +arg.toFixed(3) : (arg?.value ?? arg))).join(" ");
function showSent(address, args) {
  let row = sentRows.get(address);
  if (!row) {
    row = document.createElement("tr");
    row.innerHTML = `<td><code></code></td><td class="value"></td>`;
    row.querySelector("code").innerText = address;
    sentRows.set(address, row);
    const tbody = document.getElementById("sent");
    // (in order of address)
    const next = [...sentRows.keys()].sort().find((other) => other > address);
    tbody.insertBefore(row, next ? sentRows.get(next) : null);
  }
  row.querySelector(".value").innerText = formatArgs(args);
  row.lastSent = Date.now();
}
setInterval(() => {
  sentRows.forEach((row, address) => {
    if (Date.now() - row.lastSent < 3000) return;
    row.remove();
    sentRows.delete(address);
  });
}, 1000);

// RECEIVED: the last 20 messages
function showReceived(address, args) {
  const row = document.createElement("tr");
  row.innerHTML = `<td class="value"></td><td><code></code></td><td class="value"></td>`;
  row.cells[0].innerText = new Date().toLocaleTimeString();
  row.querySelector("code").innerText = address;
  row.cells[2].innerText = formatArgs(args);
  const tbody = document.getElementById("received");
  tbody.prepend(row);
  while (tbody.rows.length > 20) tbody.lastElementChild.remove();
}
