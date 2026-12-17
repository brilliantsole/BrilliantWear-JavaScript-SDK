import { createConsole } from "../utils/Console.ts";
import EventDispatcher, {
  EventDispatcherTypes,
} from "../utils/EventDispatcher.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../utils/EventUtils.ts";
import {
  createWindowManagerMessage,
  WindowManagerMessage,
  windowManagerMessageKey,
  WindowManagerMessageType,
  WindowManagerMessageTypes,
  windowManagerPingMessage,
  windowManagerPongMessage,
} from "./WindowManagerUtils.ts";

import { parseMessage } from "../utils/ParseUtils.ts";
import { MessageLike } from "../server/ServerUtils.ts";
import { Singleton } from "../utils/TypeScriptUtils.ts";
import { Timer } from "../utils/Timer.ts";

const _console = createConsole("WindowManagerClient", { log: false });

export const WindowManagerClientConnectionStatuses = [
  "notConnected",
  "connecting",
  "connected",
  "disconnecting",
] as const;
export type ClientConnectionStatus =
  (typeof WindowManagerClientConnectionStatuses)[number];

export const WindowManagerClientEventTypes = [
  ...WindowManagerClientConnectionStatuses,
  "connectionStatus",
  "isConnected",
  "serverMessage",
] as const;
export type WindowManagerClientEventType =
  (typeof WindowManagerClientEventTypes)[number];

interface WindowManagerClientEventMessages {
  connectionStatus: { connectionStatus: ClientConnectionStatus };
  isConnected: { isConnected: boolean };
  serverMessage: { dataView: DataView<ArrayBuffer> };
}

export type WindowManagerClientEventDispatcherTypes = EventDispatcherTypes<
  WindowManagerClient,
  WindowManagerClientEventType,
  WindowManagerClientEventMessages
>;
export type WindowManagerClientEvent =
  WindowManagerClientEventDispatcherTypes["Event"];
export type WindowManagerClientEventMap =
  WindowManagerClientEventDispatcherTypes["EventMap"];
export type WindowManagerClientEventListenerMap =
  WindowManagerClientEventDispatcherTypes["EventListenerMap"];
export type WindowManagerClientEventDispatcher =
  WindowManagerClientEventDispatcherTypes["EventDispatcher"];
export type BoundWindowManagerClientEventListeners =
  WindowManagerClientEventDispatcherTypes["BoundEventListeners"];

@Singleton
class WindowManagerClient {
  // EVENT DISPATCHER
  #eventDispatcher: WindowManagerClientEventDispatcher = new EventDispatcher(
    this as WindowManagerClient,
    WindowManagerClientEventTypes,
  );
  get addEventListener() {
    return this.#eventDispatcher.addEventListener;
  }
  get #dispatchEvent() {
    return this.#eventDispatcher.dispatchEvent;
  }
  get removeEventListener() {
    return this.#eventDispatcher.removeEventListener;
  }
  get waitForEvent() {
    return this.#eventDispatcher.waitForEvent;
  }
  get removeEventListeners() {
    return this.#eventDispatcher.removeEventListeners;
  }
  get removeAllEventListeners() {
    return this.#eventDispatcher.removeAllEventListeners;
  }

  static readonly shared: WindowManagerClient;

  constructor() {
    if (typeof window == "undefined") {
      return; // eg in a web worker
    }
    addEventListeners(window, this.#boundWindowEventListeners);

    this.connect();
  }

  // WINDOW
  #boundWindowEventListeners: {
    [K in keyof WindowEventMap]?: (event: WindowEventMap[K]) => void;
  } = {
    message: this.#onWindowMessage.bind(this),
  };
  #onWindowMessage(event: WindowEventMap["message"]) {
    if (event.source == window) {
      return;
    }
    if (!event.source) {
      return;
    }
    if (event.source != window.parent) {
      return;
    }
    _console.log("onWindowMessage", event);

    const arrayBuffer: ArrayBuffer | undefined =
      event.data[windowManagerMessageKey];
    if (!arrayBuffer) {
      return;
    }
    const { ports } = event;
    if (ports?.length > 0) {
      this.#onMessagePort(ports[0]);
    }

    _console.log("onWindowMessage", arrayBuffer, ports);
    const dataView = new DataView(arrayBuffer) as DataView<ArrayBuffer>;
    _console.log(`received ${dataView.byteLength} bytes`, dataView.buffer);
    this.#parseWindowManagerMessage(dataView);
  }

  #port?: MessagePort;
  #onMessagePort(port: MessagePort) {
    if (this.#port == port) {
      return;
    }
    if (this.#port) {
      removeEventListeners(
        this.#port,
        this.#boundMessageChannelPortEventListeners,
      );
      this.#port.close();
    }
    this.#port = port;
    _console.log("port", this.#port);
    addEventListeners(this.#port, this.#boundMessageChannelPortEventListeners);
    this.#port.start();
  }

  // MESSAGE PORT
  #boundMessageChannelPortEventListeners: {
    [K in keyof MessagePortEventMap]?: (event: MessagePortEventMap[K]) => void;
  } = {
    message: this.#onMessagePortMessage.bind(this),
  };

  #onMessagePortMessage(event: MessagePortEventMap["message"]) {
    _console.log("onMessagePortMessage", event);
    const port = event.currentTarget as MessagePort;
    if (this.#port != port) {
      _console.error("received message from wrong port");
      return;
    }
    const arrayBuffer = event.data as ArrayBuffer;
    const dataView = new DataView(arrayBuffer) as DataView<ArrayBuffer>;
    _console.log(`received ${dataView.byteLength} bytes`, dataView.buffer);
    this.#parseWindowManagerMessage(dataView);
  }

  // PARSING

  #parseWindowManagerMessage(dataView: DataView<ArrayBuffer>) {
    parseMessage(
      dataView,
      WindowManagerMessageTypes,
      this.#onWindowManagerMessage.bind(this),
      null,
      true,
    );
  }

  #onWindowManagerMessage(
    messageType: WindowManagerMessageType,
    dataView: DataView<ArrayBuffer>,
  ) {
    _console.log("#onWindowManagerMessage", { messageType }, dataView);
    switch (messageType) {
      case "ping":
        this.#pong();
        break;
      case "pong":
        this.connectionStatus = "connected";
        break;
      case "serverMessage":
        this.#dispatchEvent("serverMessage", { dataView });
        break;
      default:
        _console.error(`uncaught messageType "${messageType}"`);
        break;
    }
  }

  // CONNECTION STATUS
  #connectionStatus: ClientConnectionStatus = "notConnected";
  get connectionStatus() {
    return this.#connectionStatus;
  }
  protected set connectionStatus(newConnectionStatus) {
    _console.assertTypeWithError(newConnectionStatus, "string");
    _console.log({ newConnectionStatus });
    if (this.#connectionStatus == newConnectionStatus) {
      return;
    }
    this.#connectionStatus = newConnectionStatus;

    this.#dispatchEvent("connectionStatus", {
      connectionStatus: this.connectionStatus,
    });
    this.#dispatchEvent(this.connectionStatus, {});

    switch (newConnectionStatus) {
      case "connected":
      case "notConnected":
        this.#connectPingTimer.stop();
        this.#dispatchEvent("isConnected", { isConnected: this.isConnected });
        break;
    }
  }

  // CONNECTION

  get isConnected() {
    return this.connectionStatus == "connected";
  }
  get isDisconnected() {
    return !this.isConnected;
  }

  #assertConnection() {
    _console.assertWithError(this.isConnected, "notConnected");
  }
  #assertDisconnection() {
    _console.assertWithError(this.isDisconnected, "not disconnected");
  }

  // connection is automatic for now
  connect() {
    _console.log("connect");
    if (this.#connectionStatus == "connecting") {
      _console.log("already connecting");
      return;
    }
    this.connectionStatus = "connecting";
    this.#numberOfConnectPingAttempts = 0;
    this.#connectPingTimer.start();
  }
  disconnect() {
    _console.log("disconnect");
    if (this.#connectionStatus == "connecting") {
      this.#connectPingTimer.stop();
      this.connectionStatus = "notConnected";
    }
  }
  #connectPingTimerInterval = 1000;
  #connectPingTimer = new Timer(() => {
    this.#connectPing();
  }, this.#connectPingTimerInterval);
  #maxNumberOfConnectPingAttempts = 3;
  #numberOfConnectPingAttempts = 0;
  #connectPing() {
    _console.log("#connectPing");
    this.#numberOfConnectPingAttempts++;
    if (
      this.#numberOfConnectPingAttempts <= this.#maxNumberOfConnectPingAttempts
    ) {
      this.#ping();
    } else {
      _console.log("pinged too many times - stopping");
      this.disconnect();
    }
  }
  reconnect() {
    throw new Error("Method not implemented.");
  }
  toggleConnection() {
    throw new Error("Method not implemented.");
  }

  // MESSAGING
  #sendMessage(message: MessageLike, transfer?: Transferable[] | undefined) {
    if (message != windowManagerPingMessage) {
      this.#assertConnection();
    }
    _console.log("sendMessage", message, { transfer });
    if (this.#port) {
      this.#port.postMessage(message, { transfer });
    } else {
      window.parent.postMessage(
        {
          [windowManagerMessageKey]: message,
        },
        "*",
        transfer,
      );
    }
  }

  sendMessage(...messages: WindowManagerMessage[]) {
    _console.log("sendMessage", ...messages);
    this.#sendMessage(createWindowManagerMessage(...messages));
  }

  // PING
  #ping() {
    _console.log("#ping");
    this.#sendMessage(windowManagerPingMessage);
  }

  #pong() {
    _console.log("#pong");
    this.#sendMessage(windowManagerPongMessage);
  }
}

export default WindowManagerClient.shared;
