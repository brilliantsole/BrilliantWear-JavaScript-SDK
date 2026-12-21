import { createLogger } from "../utils/Logger.ts";
import EventDispatcher, { Listenable, EventDispatcherTypes } from "../utils/EventDispatcher.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../utils/EventUtils.ts";
import { windowManagerMessageKey } from "./WindowManagerUtils.ts";
import {
  parseTransportMessages,
  TransportMessageType,
  transportPingMessage,
  transportPongMessage,
} from "../server/TransportUtils.ts";
import { Singleton } from "../utils/TypeScriptUtils.ts";
import { Timer } from "../utils/Timer.ts";

const logger = createLogger("WindowManagerClient", { log: false });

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
  "sharedDevicesMessage",
] as const;
export type WindowManagerClientEventType =
  (typeof WindowManagerClientEventTypes)[number];

interface WindowManagerClientEventMessages {
  connectionStatus: { connectionStatus: ClientConnectionStatus };
  isConnected: { isConnected: boolean };
  serverMessage: { dataView: DataView<ArrayBuffer> };
  /** (see client.shareDevices) */
  sharedDevicesMessage: { dataView: DataView<ArrayBuffer> };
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
class WindowManagerClient extends Listenable<
  WindowManagerClient,
  WindowManagerClientEventType,
  WindowManagerClientEventMessages
> {
  static readonly shared: WindowManagerClient;

  constructor() {
    super(WindowManagerClientEventTypes);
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
    logger.log("onWindowMessage", event);

    const arrayBuffer: ArrayBuffer | undefined =
      event.data[windowManagerMessageKey];
    if (!arrayBuffer) {
      return;
    }
    const { ports } = event;
    if (ports?.length > 0) {
      this.#onMessagePort(ports[0]);
    }

    logger.log("onWindowMessage", arrayBuffer, ports);
    const dataView = new DataView(arrayBuffer) as DataView<ArrayBuffer>;
    logger.log(`received ${dataView.byteLength} bytes`, dataView.buffer);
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
    logger.log("port", this.#port);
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
    logger.log("onMessagePortMessage", event);
    const port = event.currentTarget as MessagePort;
    if (this.#port != port) {
      logger.error("received message from wrong port");
      return;
    }
    const arrayBuffer = event.data as ArrayBuffer;
    const dataView = new DataView(arrayBuffer) as DataView<ArrayBuffer>;
    logger.log(`received ${dataView.byteLength} bytes`, dataView.buffer);
    this.#parseWindowManagerMessage(dataView);
  }

  // PARSING

  #parseWindowManagerMessage(dataView: DataView<ArrayBuffer>) {
    parseTransportMessages(dataView, this.#onWindowManagerMessage.bind(this));
  }

  #onWindowManagerMessage(
    messageType: TransportMessageType,
    dataView: DataView<ArrayBuffer>,
  ) {
    logger.log("#onWindowManagerMessage", { messageType }, dataView);
    switch (messageType) {
      case "ping":
        this.#pong();
        break;
      case "pong":
        this.connectionStatus = "connected";
        break;
      case "serverMessage":
        this.dispatchEvent("serverMessage", { dataView });
        break;
      case "sharedDevicesMessage":
        this.dispatchEvent("sharedDevicesMessage", { dataView });
        break;
      default:
        logger.log(`ignoring "${messageType}" frame`);
        break;
    }
  }

  // CONNECTION STATUS
  #connectionStatus: ClientConnectionStatus = "notConnected";
  get connectionStatus() {
    return this.#connectionStatus;
  }
  protected set connectionStatus(newConnectionStatus) {
    logger.assertTypeWithError(newConnectionStatus, "string");
    logger.log({ newConnectionStatus });
    if (this.#connectionStatus == newConnectionStatus) {
      return;
    }
    this.#connectionStatus = newConnectionStatus;

    this.dispatchEvent("connectionStatus", {
      connectionStatus: this.connectionStatus,
    });
    this.dispatchEvent(this.connectionStatus, {});

    switch (newConnectionStatus) {
      case "connected":
      case "notConnected":
        this.#connectPingTimer.stop();
        this.dispatchEvent("isConnected", { isConnected: this.isConnected });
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
    logger.assertWithError(this.isConnected, "notConnected");
  }
  #assertDisconnection() {
    logger.assertWithError(this.isDisconnected, "not disconnected");
  }

  // connection is automatic for now
  connect() {
    logger.log("connect");
    if (this.#connectionStatus == "connecting") {
      logger.log("already connecting");
      return;
    }
    this.connectionStatus = "connecting";
    this.#numberOfConnectPingAttempts = 0;
    this.#connectPingTimer.start();
  }
  disconnect() {
    logger.log("disconnect");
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
    logger.log("#connectPing");
    this.#numberOfConnectPingAttempts++;
    if (
      this.#numberOfConnectPingAttempts <= this.#maxNumberOfConnectPingAttempts
    ) {
      this.#ping();
    } else {
      logger.log("pinged too many times - stopping");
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
  #sendMessage(message: ArrayBuffer, transfer?: Transferable[] | undefined) {
    if (message != transportPingMessage) {
      this.#assertConnection();
    }
    logger.log("sendMessage", message, { transfer });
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

  /** sends bytes (transport frames) to the parent window's server */
  send(arrayBuffer: ArrayBuffer) {
    logger.log("send", arrayBuffer);
    this.#sendMessage(arrayBuffer);
  }

  // PING
  #ping() {
    logger.log("#ping");
    this.#sendMessage(transportPingMessage);
  }

  #pong() {
    logger.log("#pong");
    this.#sendMessage(transportPongMessage);
  }
}

export default WindowManagerClient.shared;
