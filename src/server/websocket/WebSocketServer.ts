import { createLogger } from "../../utils/Logger.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../../utils/EventUtils.ts";
import { dataToArrayBuffer } from "../../utils/ArrayBufferUtils.ts";
import { Timer } from "../../utils/Timer.ts";
import BaseServer, { BaseServerClient } from "../BaseServer.ts";
import { webSocketPingTimeout } from "./WebSocketUtils.ts";
import { transportPingMessage } from "../TransportUtils.ts";

const logger = createLogger("WebSocketServer", { log: false });

import type * as ws from "ws";

export interface WebSocketServerClient extends ws.WebSocket, BaseServerClient {
  isAlive: boolean;
  pingClientTimer?: Timer;
  type: "webSocket";
}

class WebSocketServer extends BaseServer<WebSocketServerClient> {
  static type = "webSocket" as const;
  readonly type = WebSocketServer.type;

  // WEBSOCKET SERVER

  #server?: ws.WebSocketServer;
  get server() {
    return this.#server;
  }
  set server(newServer) {
    if (this.#server == newServer) {
      logger.log("redundant WebSocket server assignment");
      return;
    }
    logger.log("assigning WebSocket server...");

    if (this.#server) {
      logger.log("clearing existing WebSocket server...");
      removeEventListeners(this.#server, this.#boundWebSocketServerListeners);
    }

    addEventListeners(newServer, this.#boundWebSocketServerListeners);
    this.#server = newServer;

    logger.log("assigned WebSocket server");
  }

  // WEBSOCKET SERVER LISTENERS

  #boundWebSocketServerListeners = {
    close: this.#onWebSocketServerClose.bind(this),
    connection: this.#onWebSocketServerConnection.bind(this),
    error: this.#onWebSocketServerError.bind(this),
    headers: this.#onWebSocketServerHeaders.bind(this),
    listening: this.#onWebSocketServerListening.bind(this),
  };

  #onWebSocketServerClose() {
    logger.log("server.close");
  }
  #onWebSocketServerConnection(client: WebSocketServerClient) {
    logger.log("server.connection");
    client.isAlive = true;
    client.pingClientTimer = new Timer(
      () => this.#pingClient(client),
      webSocketPingTimeout,
    );
    client.pingClientTimer.start();
    addEventListeners(client, this.#boundWebSocketClientListeners);
    this._onClientConnected(client);
  }
  #onWebSocketServerError(error: Error) {
    logger.error(error);
  }
  #onWebSocketServerHeaders() {
    //logger.log("server.headers");
  }
  #onWebSocketServerListening() {
    logger.log("server.listening");
  }

  // WEBSOCKET CLIENT LISTENERS

  #boundWebSocketClientListeners: { [eventType: string]: Function } = {
    open: this.#onWebSocketClientOpen.bind(this),
    message: this.#onWebSocketClientMessage.bind(this),
    close: this.#onWebSocketClientClose.bind(this),
    error: this.#onWebSocketClientError.bind(this),
  };
  #onWebSocketClientOpen(event: ws.Event) {
    logger.log("client.open");
  }
  #onWebSocketClientMessage(event: ws.MessageEvent) {
    logger.log("client.message");
    const client = event.target as WebSocketServerClient;
    client.isAlive = true;
    client.pingClientTimer!.restart();
    const dataView = new DataView(
      dataToArrayBuffer(event.data as Buffer),
    ) as DataView<ArrayBuffer>;
    logger.log(`received ${dataView.byteLength} bytes`, dataView.buffer);
    this._receiveFromClient(client, dataView);
  }
  #onWebSocketClientClose(event: ws.CloseEvent) {
    logger.log("client.close");
    const client = event.target as WebSocketServerClient;
    client.pingClientTimer!.stop();
    removeEventListeners(client, this.#boundWebSocketClientListeners);
    this._onClientNotConnected(client);
  }
  #onWebSocketClientError(event: ws.ErrorEvent) {
    logger.error("client.error", event.message);
  }

  // TRANSPORT
  protected _sendTransportToClient(client: WebSocketServerClient, arrayBuffer: ArrayBuffer) {
    if (arrayBuffer.byteLength == 0) {
      return false;
    }
    logger.log(`sending ${arrayBuffer.byteLength} bytes to client`);
    try {
      client.send(arrayBuffer);
    } catch (error) {
      logger.log("error sending message", error);
      return false;
    }
    return true;
  }

  // PING
  #pingClient(client: WebSocketServerClient) {
    if (!client.isAlive) {
      client.terminate();
      return;
    }
    client.isAlive = false;
    this._sendTransportToClient(client, transportPingMessage);
  }
}

export default WebSocketServer;
