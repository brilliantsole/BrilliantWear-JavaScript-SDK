import { DeviceInformationTypes } from "../../DeviceInformationManager.ts";
import {
  createMessage,
  Message,
  MessageLike,
} from "../../server/ServerUtils.ts";
import { webSocketPingTimeout } from "../../server/websocket/WebSocketUtils.ts";
import { createLogger } from "../../utils/Logger.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../../utils/EventUtils.ts";
import { parseMessage } from "../../utils/ParseUtils.ts";
import { Timer } from "../../utils/Timer.ts";
import BaseConnectionManager, {
  ConnectionManagerConnectOptions,
} from "../BaseConnectionManager.ts";
import type * as ws from "ws";

const logger = createLogger("WebSocketConnectionManager", { log: false });

const webSocketPingInterval = webSocketPingTimeout / 3;
/**
 * A device that sends nothing for this long (not even a pong to the pings) has dropped without closing the
 * connection (out of range, powered off, Wi-Fi lost): the connection is closed, like any other disconnection.
 * A silent device is pinged after webSocketPingInterval, and a device that's there answers right away, so this leaves
 * it 5 s to answer (for Wi-Fi hiccups and a busy device).
 */
const webSocketReceiveTimeout = 1.5 * webSocketPingInterval;

const WebSocketMessageTypes = [
  "ping",
  "pong",
  "batteryLevel",
  "deviceInformation",
  "message",
  // the OTA channel (see firmware-update-protocol.md): separate from the tx/rx messages in "message"
  "ota",
] as const;
type WebSocketMessageType = (typeof WebSocketMessageTypes)[number];

type WebSocketMessage = WebSocketMessageType | Message<WebSocketMessageType>;
type WebSocketMessageOrMessageType = WebSocketMessage | WebSocketMessageType;
function createWebSocketMessage(...messages: WebSocketMessageOrMessageType[]) {
  logger.log("createWebSocketMessage", ...messages);
  return createMessage(WebSocketMessageTypes, true, ...messages);
}

const WebSocketDeviceInformationMessageTypes: WebSocketMessageType[] = [
  "deviceInformation",
  "batteryLevel",
];

class WebSocketConnectionManager extends BaseConnectionManager {
  #bluetoothId?: string;
  get bluetoothId() {
    return this.#bluetoothId ?? "";
  }

  defaultMtu = 2 ** 10;

  constructor(
    ipAddress: string = "192.168.4.1",
    bluetoothId?: string,
  ) {
    super();
    this.ipAddress = ipAddress;
    this.mtu = this.defaultMtu;
    this.#bluetoothId = bluetoothId;
  }

  get isAvailable() {
    return true;
  }

  static type = "webSocket" as const;
  readonly type = WebSocketConnectionManager.type;

  get receivesDeviceInformationAfterConnecting() {
    return true;
  }

  // WEBSOCKET
  #webSocket?: WebSocket;
  get webSocket() {
    return this.#webSocket;
  }
  set webSocket(newWebSocket) {
    if (this.#webSocket == newWebSocket) {
      logger.log("redundant webSocket assignment");
      return;
    }

    logger.log("assigning webSocket", newWebSocket);

    if (this.#webSocket) {
      removeEventListeners(this.#webSocket, this.#boundWebSocketEventListeners);
      if (this.#webSocket.readyState == this.#webSocket.OPEN) {
        this.#webSocket.close();
      }
    }

    if (newWebSocket) {
      newWebSocket.binaryType = "arraybuffer";
      addEventListeners(newWebSocket, this.#boundWebSocketEventListeners);
    }
    this.#webSocket = newWebSocket;

    logger.log("assigned webSocket");
  }

  // IP ADDRESS
  #ipAddress!: string;
  get ipAddress() {
    return this.#ipAddress;
  }
  set ipAddress(newIpAddress) {
    this.assertIsNotConnected();
    if (this.#ipAddress == newIpAddress) {
      logger.log(`redundnant ipAddress assignment "${newIpAddress}"`);
      return;
    }
    this.#ipAddress = newIpAddress;
    logger.log(`updated ipAddress to "${this.ipAddress}"`);
  }

  // URL
  // (devices only serve plain WebSockets: from a page served over https, Chrome allows it to local addresses - an IP
  // address or a ".local" hostname - after asking for local network access; other browsers block it)
  get url() {
    return `ws://${this.ipAddress}/ws`;
  }

  // CONNECTION
  async connect(options?: ConnectionManagerConnectOptions) {
    const canContinue = await super.connect(options);
    if (!canContinue) {
      return false;
    }
    try {
      this.webSocket = new WebSocket(this.url);
      return true;
    } catch (error) {
      logger.error("error connecting to webSocket", error);
      this.status = "notConnected";
      return false;
    }
  }
  async disconnect() {
    const canContinue = await super.disconnect();
    if (!canContinue) {
      return false;
    }
    logger.log("closing websocket");
    this.#pingTimer.stop();
    this.#stopReceiveCheck();
    this.#webSocket?.close();
    return true;
  }

  get canReconnect() {
    return Boolean(this.webSocket);
  }
  async reconnect() {
    const canContinue = await super.reconnect();
    if (!canContinue) {
      return false;
    }
    this.webSocket = new WebSocket(this.url);
    return true;
  }

  // BASE CONNECTION MANAGER
  async sendSmpMessage(data: ArrayBuffer) {
    super.sendSmpMessage(data);
    logger.error("smp not supported on webSockets");
  }

  async sendTxData(data: ArrayBuffer) {
    await super.sendTxData(data);
    if (data.byteLength == 0) {
      return;
    }
    this.#sendWebSocketMessage({ type: "message", data });
  }

  // the device answers on the OTA channel if its firmware has one
  get mayHaveOtaChannel() {
    return true;
  }
  async sendOtaMessage(data: ArrayBuffer) {
    await super.sendOtaMessage(data);
    this.#sendWebSocketMessage({ type: "ota", data });
  }

  // WEBSOCKET MESSAGING
  #sendMessage(message: MessageLike) {
    this.assertIsConnected();
    logger.log("sending webSocket message", message);
    this.#webSocket!.send(message);
    this.#pingTimer.restart();
  }

  #sendWebSocketMessage(...messages: WebSocketMessage[]) {
    this.#sendMessage(createWebSocketMessage(...messages));
  }

  // WEBSOCKET EVENTS
  #boundWebSocketEventListeners: { [eventType: string]: Function } = {
    open: this.#onWebSocketOpen.bind(this),
    message: this.#onWebSocketMessage.bind(this),
    close: this.#onWebSocketClose.bind(this),
    error: this.#onWebSocketError.bind(this),
  };

  #onWebSocketOpen(event: ws.Event) {
    logger.log("webSocket.open", event);
    this.#pingTimer.start();
    this.#startReceiveCheck();
    this.status = "connected";
    this.#requestDeviceInformation();
  }
  async #onWebSocketMessage(event: ws.MessageEvent) {
    // this.#pingTimer.restart();
    this.#lastReceivedTime = Date.now();
    const { data } = event as { data: unknown };
    let arrayBuffer: ArrayBuffer;
    if (data instanceof ArrayBuffer) {
      arrayBuffer = data;
    } else if (ArrayBuffer.isView(data)) {
      // (eg a Node Buffer)
      arrayBuffer = data.buffer.slice(
        data.byteOffset,
        data.byteOffset + data.byteLength,
      ) as ArrayBuffer;
    } else if (data instanceof Blob) {
      arrayBuffer = await data.arrayBuffer();
    } else {
      logger.error("unexpected webSocket message data", data);
      return;
    }
    const dataView = new DataView(arrayBuffer);
    logger.log(`webSocket.message (${dataView.byteLength} bytes)`);
    this.#parseWebSocketMessage(dataView);
  }
  #onWebSocketClose(event: ws.CloseEvent) {
    logger.log("webSocket.close", event);
    this.status = "notConnected";
    this.#pingTimer.stop();
    this.#stopReceiveCheck();
  }
  #onWebSocketError(event: ws.ErrorEvent) {
    if (this.status == "connecting") {
      // couldn't reach the device (Node's WebSocket fires no "close" after this: it stays "connecting")
      logger.log("webSocket.error while connecting", event);
      this.#onWebSocketClose(event as unknown as ws.CloseEvent);
      return;
    }
    logger.error("webSocket.error", event);
  }

  // PARSING
  #parseWebSocketMessage(dataView: DataView<ArrayBuffer>) {
    parseMessage(
      dataView,
      WebSocketMessageTypes,
      this.#onMessage.bind(this),
      null,
      true,
    );
  }

  #onMessage(
    messageType: WebSocketMessageType,
    dataView: DataView<ArrayBuffer>,
  ) {
    logger.log(
      `received "${messageType}" message (${dataView.byteLength} bytes)`,
    );
    switch (messageType) {
      case "ping":
        this.#pong();
        break;
      case "pong":
        break;
      case "batteryLevel":
        this.onMessageReceived?.("batteryLevel", dataView);
        break;
      case "deviceInformation":
        parseMessage(
          dataView,
          DeviceInformationTypes,
          (deviceInformationType, dataView) => {
            this.onMessageReceived!(deviceInformationType, dataView);
          },
        );
        break;
      case "message":
        this.parseRxMessage(dataView);
        break;
      case "ota":
        this.onMessageReceived?.("ota", dataView);
        break;
      default:
        logger.error(`uncaught messageType "${messageType}"`);
        break;
    }
  }

  // PING
  // the device closes a client it hasn't heard from in webSocketPingTimeout (30 s): when nothing else is sent, ping
  // every 10 s, so a late or lost ping doesn't get the connection closed
  #pingTimer = new Timer(this.#ping.bind(this), webSocketPingInterval);
  #ping() {
    logger.log("pinging");
    this.#sendWebSocketMessage("ping");
  }
  #pong() {
    logger.log("ponging");
    this.#sendWebSocketMessage("pong");
  }

  // RECEIVE CHECK
  // a connection that drops without closing (no close frame, eg the device lost power) can stay "open" in the
  // browser for minutes: nothing received for webSocketReceiveTimeout means it's gone
  #lastReceivedTime = 0;
  #receiveCheckTimer = new Timer(
    this.#checkReceived.bind(this),
    webSocketPingInterval / 4,
  );
  #startReceiveCheck() {
    this.#lastReceivedTime = Date.now();
    this.#receiveCheckTimer.start();
  }
  #stopReceiveCheck() {
    this.#receiveCheckTimer.stop();
  }
  #checkReceived() {
    const timeSinceReceived = Date.now() - this.#lastReceivedTime;
    if (timeSinceReceived < webSocketReceiveTimeout) {
      if (timeSinceReceived >= webSocketPingInterval && this.isConnected) {
        // (the ping timer only pings when nothing is being sent: a device that's sent to but silent gets asked)
        this.#ping();
      }
      return;
    }
    logger.warn(
      `nothing received from ${this.url} in ${timeSinceReceived}ms - closing the connection`,
    );
    this.#stopReceiveCheck();
    this.#pingTimer.stop();
    const webSocket = this.#webSocket;
    if (webSocket) {
      // (its own close event may come much later, or never: the connection is treated as closed now)
      removeEventListeners(webSocket, this.#boundWebSocketEventListeners);
      webSocket.close();
    }
    this.status = "notConnected";
  }

  // DEVICE INFORMATION
  #requestDeviceInformation() {
    this.#sendWebSocketMessage(...WebSocketDeviceInformationMessageTypes);
  }

  remove() {
    super.remove();
    this.#pingTimer.stop();
    this.#stopReceiveCheck();
    this.webSocket = undefined;
  }
}

export default WebSocketConnectionManager;
