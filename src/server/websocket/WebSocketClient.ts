import { createLogger } from "../../utils/Logger.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../../utils/EventUtils.ts";
import BaseClient, { ServerURL } from "../BaseClient.ts";
import type * as ws from "ws";
import { Timer } from "../../utils/Timer.ts";
import {
  webSocketPingTimeout,
  webSocketReconnectTimeout,
} from "./WebSocketUtils.ts";
import { transportPingMessage } from "../TransportUtils.ts";

const logger = createLogger("WebSocketClient", { log: false });

class WebSocketClient extends BaseClient {
  static type = "webSocket" as const;
  readonly type = WebSocketClient.type;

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
    }

    addEventListeners(newWebSocket, this.#boundWebSocketEventListeners);
    this.#webSocket = newWebSocket;

    logger.log("assigned webSocket");
  }
  get #readyState() {
    return this.webSocket?.readyState;
  }
  get isConnected() {
    return this.#readyState == WebSocket.OPEN;
  }
  get isDisconnected() {
    return this.#readyState == WebSocket.CLOSED;
  }

  url: URL | undefined;

  connect(
    url: string | URL = `${
      location.protocol.includes("https") ? "wss" : "ws"
    }://${location.host}`,
  ) {
    logger.log("connect", { url });

    if (this.webSocket) {
      this.assertDisconnection();
    }
    this._connectionStatus = "connecting";
    this.webSocket = new WebSocket(url);
  }

  disconnect() {
    logger.log("disconnect", { connectionStatus: this.connectionStatus });
    switch (this.connectionStatus) {
      case "connecting":
      case "connected":
        break;
      default:
        return;
    }

    if (this.isWaitingToReattemptConnection) {
      this.#clearReconnectTimeout();
    }

    if (this.webSocket && this.webSocket.readyState != WebSocket.CLOSED) {
      if (this.reconnectOnDisconnection) {
        this.reconnectOnDisconnection = false;
        this.webSocket.addEventListener(
          "close",
          () => {
            this.reconnectOnDisconnection = true;
          },
          { once: true },
        );
      }
      this._connectionStatus = "disconnecting";
      this.webSocket.close();
    } else {
      this._connectionStatus = "notConnected";
    }
  }

  reconnect() {
    this.assertDisconnection();
    this.connect(this.webSocket!.url);
  }

  toggleConnection(url?: ServerURL) {
    logger.log("toggleConnection", url, {
      connectionStatus: this.connectionStatus,
    });
    if (this.isConnected || this.connectionStatus == "connecting") {
      this.disconnect();
    } else if (url && this.webSocket?.url == url) {
      this.reconnect();
    } else {
      this.connect(url);
    }
  }

  // TRANSPORT
  protected _sendTransportToServer(arrayBuffer: ArrayBuffer) {
    this.assertConnection();
    this.#webSocket!.send(arrayBuffer);
    this.#pingTimer.restart();
  }

  // WEBSOCKET EVENTS
  #boundWebSocketEventListeners: {
    [K in keyof WebSocketEventMap]?: (event: any) => void;
  } = {
    open: this.#onWebSocketOpen.bind(this),
    message: this.#onWebSocketMessage.bind(this),
    close: this.#onWebSocketClose.bind(this),
    error: this.#onWebSocketError.bind(this),
  };

  #onWebSocketOpen(event: ws.Event) {
    logger.log("webSocket.open", event);
    this.#pingTimer.start();
    //this._connectionStatus = "connected";
    this.url = new URL(this.webSocket!.url);
    this._sendRequiredMessages();
  }
  async #onWebSocketMessage(event: ws.MessageEvent) {
    logger.log("webSocket.message", event);
    //this.#pingTimer.restart();
    //@ts-expect-error
    const arrayBuffer = await event.data.arrayBuffer();
    this._receiveFromServer(new DataView(arrayBuffer));
  }
  #reconnectTimeout: ReturnType<typeof setTimeout> | undefined;
  #clearReconnectTimeout() {
    logger.log("#clearReconnectTimeout");
    if (this.#reconnectTimeout != undefined) {
      clearTimeout(this.#reconnectTimeout);
      this.#reconnectTimeout = undefined;
    }
    this._isWaitingToReattemptConnection = false;
  }
  #onWebSocketClose(event: ws.CloseEvent) {
    logger.log("webSocket.close", event);
    this.#onWebSocketClosed(event);
  }
  #onWebSocketError(event: ws.ErrorEvent) {
    logger.error("webSocket.error", event);
    this.#onWebSocketClosed(event);
  }

  #onWebSocketClosed(event: ws.CloseEvent | ws.ErrorEvent) {
    logger.log("onWebSocketClosed", event, {
      connectionStatus: this.connectionStatus,
    });

    if (this._connectionStatus == "notConnected") {
      return;
    }

    this.#pingTimer.stop();
    if (this.reconnectOnDisconnection) {
      this.#clearReconnectTimeout();
      this._isWaitingToReattemptConnection = true;
      this.#reconnectTimeout = setTimeout(() => {
        this._isWaitingToReattemptConnection = false;
        if (this.reconnectOnDisconnection) {
          this.reconnect();
        }
      }, webSocketReconnectTimeout);
    }

    this._connectionStatus = "notConnected";
  }

  // PING
  // (when it hasn't sent anything for a while: the server closes clients it doesn't hear from)
  #pingTimer = new Timer(() => this._sendTransportToServer(transportPingMessage), webSocketPingTimeout);
}

export default WebSocketClient;
