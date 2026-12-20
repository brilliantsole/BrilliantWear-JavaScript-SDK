import { connectToApp, showDevices } from "/shared/devices.js";

// the app's state, from main.js: { settings, status, port, startedWith, addresses, clients, isLocal }
let state;
const form = document.getElementById("servers");

const app = connectToApp((message) => {
  if (message.type != "state") return;
  state = { ...state, ...message };
  render();
});

// DEVICES: Node's, through the WebSocket server (see server-examples/shared/public/devices.js)
showDevices(document.getElementById("devices"));

// SERVERS: each input's name is its setting's path, eg "udp.port"
const inputs = [...form.querySelectorAll("input")];
const getSetting = (name) => name.split(".").reduce((object, key) => object[key], state.settings);
form.addEventListener("change", () => {
  const settings = structuredClone(state.settings);
  inputs.forEach((input) => {
    const [group, key] = input.name.split(".");
    settings[group][key] =
      input.type == "checkbox" ? input.checked : input.type == "number" ? Number(input.value) : input.value;
  });
  app.send({ type: "settings", settings });
});
document.getElementById("restartButton").addEventListener("click", () => app.send({ type: "restart" }));
document.getElementById("showSettingsFile").addEventListener("click", () => app.send({ type: "showSettingsFile" }));

function render() {
  // (only this computer can change settings)
  if ("isLocal" in state) {
    document.getElementById("remote").hidden = state.isLocal;
    form.querySelectorAll("input, button").forEach((element) => (element.disabled = !state.isLocal));
    document.getElementById("showSettingsFile").hidden = !state.isLocal;
  }
  inputs.forEach((input) => {
    if (document.activeElement == input) return;
    if (input.type == "checkbox") input.checked = getSetting(input.name);
    else input.value = getSetting(input.name);
  });
  form
    .querySelectorAll("[data-status]")
    .forEach((element) => (element.innerText = state.status[element.dataset.status]));
  const { webSocket } = state.settings;
  document.getElementById("restart").hidden =
    webSocket.port == state.startedWith.port && webSocket.network == state.startedWith.network;

  // OTHER DEVICES: this computer's addresses, with QR codes (made by main.js)
  const network = document.getElementById("network");
  if (!state.startedWith.network) {
    network.innerHTML = "<p>Only this computer can connect (turn on “other devices on the network can connect”).</p>";
  } else if (state.addresses.length == 0) {
    network.innerHTML = "<p>This computer isn't on a network.</p>";
  } else {
    network.innerHTML = "";
    state.addresses.forEach(({ url, qrCode }) => {
      const element = document.createElement("div");
      element.className = "address";
      element.innerHTML = qrCode;
      const link = document.createElement("a");
      link.href = link.innerText = url;
      link.target = "_blank";
      element.append(link);
      network.append(element);
    });
  }
  const host =
    state.startedWith.network && state.addresses[0] ? new URL(state.addresses[0].url).host : `localhost:${state.port}`;
  document.getElementById("snippet").innerText = `client.connect("ws://${host}")`;

  // CLIENTS
  document.getElementById("clients").innerHTML = state.clients
    .map(({ type, address }) => `<tr><td>${type}</td><td>${address}</td></tr>`)
    .join("");
}
