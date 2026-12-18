import * as BW from "../../build/brilliantwear.module.js";
window.BW = BW;

// BW.setConsoleLevelFlagsForType("PubSubManager", { log: true });
// BW.setConsoleLevelFlagsForType("BroadcastManager", { log: true });

const { PubSubManager, BroadcastManager, BroadcastClient, WindowClient } = BW;

const searchParams = new URLSearchParams(location.search);
const isInIframe = (() => {
  try {
    return window.self != window.top;
  } catch {
    return true;
  }
})();

// PAGE NAME
// windows are named after their broadcast id (so a peer's label matches the name that window shows), iframes are
// named by the page that added them

const shortId = (id) => (id ?? "").slice(0, 4);
const pageName =
  searchParams.get("name") ||
  `${isInIframe ? "iframe" : "window"} ${shortId(BroadcastManager.id)}`;
document.getElementById("pageName").textContent = pageName;
document.title = `${pageName} | PubSub | BrilliantWear JavaScript SDK`;

// LOG

const logList = document.getElementById("log");
const logEventsCheckbox = document.getElementById("logEvents");
/**
 * @param {string} text
 * @param {"message" | "event" | "sent"} kind
 */
function log(text, kind = "message") {
  if (kind == "event" && !logEventsCheckbox.checked) return;
  const li = document.createElement("li");
  li.className = kind;
  const time = document.createElement("span");
  time.className = "time";
  time.textContent = new Date().toLocaleTimeString();
  li.append(time, text);
  const isAtBottom =
    logList.scrollTop + logList.clientHeight >= logList.scrollHeight - 4;
  logList.append(li);
  if (isAtBottom) logList.scrollTop = logList.scrollHeight;
}
document.getElementById("clearLog").addEventListener("click", () => {
  logList.replaceChildren();
});

// PEERS

/**
 * a readable name for a peer: a connection to another window (broadcast) or to an iframe or the parent page (window)
 * @param {BW.PubSubPeer} peer
 */
function getPeerLabel(peer) {
  if (peer == BroadcastClient) {
    return `window ${shortId(BroadcastManager.serverId)}`;
  }
  if (peer == WindowClient) {
    return "the parent page";
  }
  if (peer.type == "broadcast") {
    return `window ${shortId(peer.id)}`;
  }
  if (peer.iframe) {
    return peer.iframe.dataset.name ?? "an iframe";
  }
  return peer.type;
}

/**
 * who a message came to this listener from: a peer, or this page (a module's channel, or the page's own publish)
 * @param {BW.PubSubEventMessage} message
 */
function getSenderLabel(message) {
  if (message.isLocal) {
    return message.channel ? (moduleNames.get(message.channel) ?? "a module") : "this page";
  }
  return getPeerLabel(message.peer);
}

/**
 * "from ..." for the log: who published it, and the peer that passed it on if that's someone else
 * @param {BW.PubSubEventMessage} message
 * @param {string | undefined} from the publisher's name, from the message itself
 */
function describeFrom(message, from) {
  const via = getSenderLabel(message);
  if (message.isLocal) return `from ${via}`;
  return from && from != via ? `from ${from} via ${via}` : `from ${via}`;
}

/** the label each peer had while connected (a server window's id is gone once it leaves) */
const peerLabels = new Map();
/** @param {BW.PubSubPeer} peer */
function rememberPeerLabel(peer) {
  peerLabels.set(peer, getPeerLabel(peer));
}

/** the types each peer has subscribed to (so it gets them from this page) */
const peerTypes = new Map();
const peersList = document.getElementById("peers");
const peerTemplate = document.getElementById("peerTemplate");
function renderPeers() {
  peersList.replaceChildren(
    ...PubSubManager.peers.map((peer) => {
      const li = peerTemplate.content.firstElementChild.cloneNode(true);
      li.querySelector(".peerType").textContent = peer.type;
      li.querySelector(".peerLabel").textContent =
        getPeerLabel(peer) +
        (peer == BroadcastClient ? " (the server window)" : "");
      const types = [...(peerTypes.get(peer) ?? [])];
      li.querySelector(".peerTypes").textContent =
        types.length > 0
          ? `wants: ${types.join(", ")}`
          : "hasn't subscribed to anything";
      return li;
    }),
  );
}

PubSubManager.addEventListener("peerConnected", ({ message: { peer } }) => {
  rememberPeerLabel(peer);
  log(`connected to ${getPeerLabel(peer)} (${peer.type})`, "event");
  renderPeers();
});
PubSubManager.addEventListener("peerNotConnected", ({ message: { peer } }) => {
  log(
    `disconnected from ${peerLabels.get(peer) ?? getPeerLabel(peer)} (${peer.type})`,
    "event",
  );
  peerTypes.delete(peer);
  peerLabels.delete(peer);
  renderPeers();
});
PubSubManager.addEventListener(
  "peerSubscribed",
  ({ message: { peer, type } }) => {
    if (!peerTypes.has(peer)) peerTypes.set(peer, new Set());
    peerTypes.get(peer).add(type);
    addKnownType(type);
    log(`${getPeerLabel(peer)} subscribed to "${type}"`, "event");
    renderPeers();
  },
);
PubSubManager.addEventListener(
  "peerUnsubscribed",
  ({ message: { peer, type } }) => {
    peerTypes.get(peer)?.delete(type);
    log(`${getPeerLabel(peer)} unsubscribed from "${type}"`, "event");
    renderPeers();
  },
);

// MESSAGES
// each message carries the name of the page that published it, since a peer may just be passing it on

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/** @param {DataView} dataView */
function decodeMessage(dataView) {
  const text = textDecoder.decode(dataView);
  try {
    const message = JSON.parse(text);
    if (typeof message?.from == "string") return message;
  } catch {}
  return { from: undefined, text };
}

// SUBSCRIBE

/** type → listener */
const subscriptions = new Map();
const subscriptionsList = document.getElementById("subscriptions");
function renderSubscriptions() {
  subscriptionsList.replaceChildren(
    ...[...subscriptions.keys()].map((type) => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.textContent = "×";
      button.title = `unsubscribe from "${type}"`;
      button.addEventListener("click", () => unsubscribe(type));
      li.append(type, button);
      return li;
    }),
  );
}

/**
 * @param {string} type
 * @param {boolean} immediate
 */
function subscribe(type, immediate = false) {
  if (subscriptions.has(type)) return;
  /** @param {BW.PubSubEvent} event */
  const listener = (event) => {
    const { from, text } = decodeMessage(event.message.data);
    log(`"${event.type}" ${describeFrom(event.message, from)}: ${text}`);
  };
  PubSubManager.subscribe(type, listener, { immediate });
  subscriptions.set(type, listener);
  addKnownType(type);
  log(`subscribed to "${type}"`, "event");
  renderSubscriptions();
}
/** @param {string} type */
function unsubscribe(type) {
  const listener = subscriptions.get(type);
  if (!listener) return;
  PubSubManager.unsubscribe(type, listener);
  subscriptions.delete(type);
  log(`unsubscribed from "${type}"`, "event");
  renderSubscriptions();
}

const subscribeTypeInput = document.getElementById("subscribeType");
document.getElementById("subscribeForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const type = subscribeTypeInput.value.trim();
  if (!type) return;
  subscribe(type, document.getElementById("subscribeImmediate").checked);
  subscribeTypeInput.value = "";
});

// PUBLISH

const publishTypeInput = document.getElementById("publishType");
const publishPeersSelect = document.getElementById("publishPeers");
const publishTextArea = document.getElementById("publishText");
const publishResult = document.getElementById("publishResult");
publishTypeInput.value = "chat";
subscribeTypeInput.value = "chat";

document.getElementById("publishForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const type = publishTypeInput.value.trim();
  if (!type) return;
  const text = publishTextArea.value;
  const data = textEncoder.encode(JSON.stringify({ from: pageName, text }));
  const options = publishPeersSelect.value
    ? { peers: [publishPeersSelect.value] }
    : undefined;
  let peers;
  try {
    peers = PubSubManager.publish(type, data.buffer, options);
  } catch (error) {
    publishResult.textContent = String(error.message ?? error);
    return;
  }
  addKnownType(type);
  // (in this page, only modules with a channel hear it: Subscribe above, like the manager, never hears its own publish)
  const toPage = (!options || options.peers.includes("local")) && PubSubManager.channels.length > 0;
  const toPeers =
    peers.length > 0
      ? `${peers.length} peer${peers.length == 1 ? "" : "s"}: ${peers.map(getPeerLabel).join(", ")}`
      : publishPeersSelect.value == "local"
        ? ""
        : `no peers (none subscribed to "${type}")`;
  const sentTo = [toPage ? "this page's modules" : "", toPeers].filter(Boolean).join(" and ");
  publishResult.textContent = sentTo ? `sent to ${sentTo}` : "sent to nobody (no modules have a channel open)";
  log(`published "${type}": ${text}`, "sent");
});
publishTextArea.addEventListener("keydown", (event) => {
  if (event.key == "Enter" && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    document.getElementById("publishForm").requestSubmit();
  }
});

const knownTypes = document.getElementById("knownTypes");
/** @param {string} type */
function addKnownType(type) {
  if ([...knownTypes.options].some((option) => option.value == type)) return;
  const option = document.createElement("option");
  option.value = type;
  knownTypes.append(option);
}

// MODULES (in this page)
// Two independent parts of this page, each with its own channel: what one publishes goes to the other (and this page's
// listeners and peers), never back to itself

const modulesContainer = document.getElementById("modules");
/** channel → the module's name (channels have no name of their own: the page keeps track) */
const moduleNames = new Map();
const moduleTemplate = document.getElementById("moduleTemplate");

/** @param {string} name */
function createModule(name) {
  const element = moduleTemplate.content.firstElementChild.cloneNode(true);
  element.querySelector(".moduleName").textContent = name;
  const statusBadge = element.querySelector(".moduleStatus");
  const toggleChannelButton = element.querySelector(".toggleChannel");
  const typeInput = element.querySelector(".moduleType");
  const subscribeButton = element.querySelector(".moduleSubscribe");
  const textInput = element.querySelector(".moduleText");
  textInput.value = `hi from ${name}`;

  /** @type {BW.PubSubChannel | undefined} */
  let channel;
  /** type → listener */
  const listeners = new Map();

  const render = () => {
    const isOpen = !!channel && !channel.isClosed;
    statusBadge.textContent = isOpen ? "open" : "closed";
    statusBadge.dataset.value = isOpen ? "open" : "closed";
    toggleChannelButton.textContent = isOpen ? "Close channel" : "Open channel";
    for (const control of element.querySelectorAll("form input, form button")) {
      control.disabled = !isOpen;
    }
    const type = typeInput.value.trim();
    subscribeButton.textContent = listeners.has(type) ? "Unsubscribe" : "Subscribe";
  };

  const open = () => {
    channel = PubSubManager.createChannel();
    moduleNames.set(channel, name);
    log(`${name}: opened its channel`, "event");
    render();
  };
  const close = () => {
    channel.close(); // (removes all of its listeners)
    moduleNames.delete(channel);
    listeners.clear();
    log(`${name}: closed its channel (and its listeners)`, "event");
    render();
  };
  toggleChannelButton.addEventListener("click", () => (channel && !channel.isClosed ? close() : open()));
  typeInput.addEventListener("input", render);

  element.querySelector(".moduleSubscribeForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const type = typeInput.value.trim();
    if (!type) return;
    if (listeners.has(type)) {
      channel.unsubscribe(type, listeners.get(type));
      listeners.delete(type);
      log(`${name}: unsubscribed from "${type}"`, "event");
    } else {
      /** @param {BW.PubSubEvent} event */
      const listener = (event) => {
        const { from, text } = decodeMessage(event.message.data);
        log(`${name} got "${event.type}" ${describeFrom(event.message, from)}: ${text}`);
      };
      channel.subscribe(type, listener);
      listeners.set(type, listener);
      addKnownType(type);
      log(`${name}: subscribed to "${type}"`, "event");
    }
    render();
  });
  element.querySelector(".modulePublishForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const type = typeInput.value.trim();
    if (!type) return;
    const text = textInput.value;
    const data = textEncoder.encode(JSON.stringify({ from: `${pageName} › ${name}`, text }));
    channel.publish(type, data.buffer);
    addKnownType(type);
    log(`${name} published "${type}": ${text}`, "sent");
  });

  modulesContainer.append(element);
  open();
}
createModule("module A");
createModule("module B");

// BROADCAST (other windows)
// joining is off by default (BroadcastManager.autoStart), so this page joins when asked, or when opened with ?join=1

const broadcastRoleBadge = document.getElementById("broadcastRole");
const broadcastServerSpan = document.getElementById("broadcastServer");
const toggleBroadcastButton = document.getElementById("toggleBroadcast");
const takeOverCheckbox = document.getElementById("takeOver");
const openJoinedCheckbox = document.getElementById("openJoined");

takeOverCheckbox.checked = searchParams.get("takeOver") != "0";

function renderBroadcast() {
  const { role } = BroadcastManager;
  broadcastRoleBadge.textContent = role;
  broadcastRoleBadge.dataset.value = role;
  broadcastServerSpan.textContent =
    role == "client" && BroadcastManager.serverId
      ? `of window ${shortId(BroadcastManager.serverId)}`
      : role == "server"
        ? `${BroadcastManager.clients.length} window${BroadcastManager.clients.length == 1 ? "" : "s"} joined`
        : "";
  toggleBroadcastButton.textContent = BroadcastManager.isStarted
    ? "Leave other windows"
    : "Join other windows";
  // (takeOver is read when joining)
  takeOverCheckbox.disabled = BroadcastManager.isStarted;
}

if (!BroadcastManager.isSupported) {
  document.getElementById("broadcastUnsupported").hidden = false;
  toggleBroadcastButton.disabled = true;
} else {
  BroadcastManager.addEventListener("role", ({ message: { role } }) => {
    log(`broadcast role: ${role}`, "event");
    renderBroadcast();
  });
  for (const type of ["clientConnected", "clientNotConnected", "connectionStatus"]) {
    BroadcastManager.addEventListener(type, () => renderBroadcast());
  }
  toggleBroadcastButton.addEventListener("click", async () => {
    if (BroadcastManager.isStarted) {
      BroadcastManager.stop();
    } else {
      BroadcastManager.takeOver = takeOverCheckbox.checked;
      await BroadcastManager.start();
    }
    renderBroadcast();
  });
  if (searchParams.get("join") == "1") {
    BroadcastManager.takeOver = takeOverCheckbox.checked;
    BroadcastManager.start().then(renderBroadcast);
  }
}
renderBroadcast();

document.getElementById("openWindow").addEventListener("click", () => {
  const url = new URL(location.href);
  url.search = "";
  if (openJoinedCheckbox.checked) {
    url.searchParams.set("join", "1");
    url.searchParams.set("takeOver", takeOverCheckbox.checked ? "1" : "0");
  }
  window.open(url, "_blank");
});

// IFRAMES (window)
// an iframe added to this page connects to it automatically (WindowServer here, WindowClient in the iframe)

if (isInIframe) {
  // iframes reach the other windows through this page's parent, so they don't join the broadcast themselves
  document.getElementById("broadcastSection").hidden = true;
  const parentRow = document.getElementById("parentRow");
  const parentStatus = document.getElementById("parentStatus");
  parentRow.hidden = false;
  const renderParentStatus = () => {
    parentStatus.textContent = WindowClient.connectionStatus;
    parentStatus.dataset.value = WindowClient.connectionStatus;
  };
  WindowClient.addEventListener("connectionStatus", renderParentStatus);
  renderParentStatus();
}

const iframesContainer = document.getElementById("iframes");
const removeIframeButton = document.getElementById("removeIframe");
let iframeCount = 0;
document.getElementById("addIframe").addEventListener("click", () => {
  const iframe = document.createElement("iframe");
  const name = `${pageName} › iframe ${++iframeCount}`;
  iframe.dataset.name = name;
  const url = new URL(location.href);
  url.search = "";
  url.searchParams.set("name", name);
  iframe.src = url.href;
  iframesContainer.append(iframe);
  removeIframeButton.disabled = false;
});
removeIframeButton.addEventListener("click", () => {
  iframesContainer.lastElementChild?.remove();
  removeIframeButton.disabled = iframesContainer.childElementCount == 0;
});

renderPeers();
renderSubscriptions();
