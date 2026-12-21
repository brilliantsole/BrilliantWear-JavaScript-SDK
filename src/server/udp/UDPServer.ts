import { dataToArrayBuffer } from "../../utils/ArrayBufferUtils.ts";
import { createLogger } from "../../utils/Logger.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../../utils/EventUtils.ts";
import BaseServer, { BaseServerClient } from "../BaseServer.ts";
import { removeUDPClientTimeout } from "./UDPUtils.ts";
import { createTransportMessage, TransportMessageType } from "../TransportUtils.ts";
import { Timer } from "../../utils/Timer.ts";

import type * as dgram from "dgram";

const logger = createLogger("UDPServer", { log: false });

export interface UDPServerClient extends dgram.RemoteInfo, BaseServerClient {
  type: "udp";
  receivePort?: number;
  isAlive?: boolean;
  removeSelfTimer: Timer;
  lastTimeSentData: number;
}

class UDPServer extends BaseServer<UDPServerClient> {
  static type = "udp" as const;
  readonly type = UDPServer.type;

  #knownClients: UDPServerClient[] = [];
  #getClientByRemoteInfo(
    remoteInfo: dgram.RemoteInfo,
    createIfNotFound = false,
  ) {
    const { address, port } = remoteInfo;
    // (every client heard from: `clients` only has them once they've connected, after a few messages)
    let client = this.#knownClients.find(
      (client) => client.address == address && client.port == port,
    );
    if (!client && createIfNotFound) {
      client = {
        type: "udp",
        ...remoteInfo,
        isAlive: true,
        removeSelfTimer: new Timer(() => {
          logger.log("removing client due to timeout...");
          this.#removeClient(client!);
        }, removeUDPClientTimeout),
        lastTimeSentData: 0,
      };
      logger.log("created new client", client);
      this.#knownClients.push(client);

      this._onClientConnected(client);
    }
    return client;
  }

  #remoteInfoToString(client: dgram.RemoteInfo) {
    const { address, port } = client;
    return `${address}:${port}`;
  }
  #clientToString(client: UDPServerClient) {
    const { address, port, receivePort } = client;
    return `${address}:${port}=>${receivePort}`;
  }

  // UDP SOCKET

  #socket?: dgram.Socket;
  get socket() {
    return this.#socket;
  }
  set socket(newSocket) {
    if (this.#socket == newSocket) {
      logger.log("redundant udp socket assignment");
      return;
    }
    logger.log("assigning udp socket...");

    if (this.#socket) {
      logger.log("clearing existing udp socket...");
      removeEventListeners(this.#socket, this.#boundSocketListeners);
    }

    addEventListeners(newSocket, this.#boundSocketListeners);
    this.#socket = newSocket;

    logger.log("assigned udp socket");
  }

  // UDP SOCKET LISTENERS

  #boundSocketListeners = {
    close: this.#onSocketClose.bind(this),
    connect: this.#onSocketConnect.bind(this),
    error: this.#onSocketError.bind(this),
    listening: this.#onSocketListening.bind(this),
    message: this.#onSocketMessage.bind(this),
  };

  #onSocketClose() {
    logger.log("socket close");
  }
  #onSocketConnect() {
    logger.log("socket connect");
  }
  #onSocketError(error: Error) {
    logger.error("socket error", error);
  }
  #onSocketListening() {
    const address = this.#socket!.address();
    logger.log(`socket listening on port ${address.address}:${address.port}`);
  }
  #onSocketMessage(message: Buffer, remoteInfo: dgram.RemoteInfo) {
    logger.log(
      `received ${message.length} bytes from ${this.#remoteInfoToString(
        remoteInfo,
      )}`,
    );
    const client = this.#getClientByRemoteInfo(remoteInfo, true);
    if (!client) {
      logger.error("no client found");
      return;
    }
    client.removeSelfTimer.restart();
    const dataView = new DataView(
      dataToArrayBuffer(message),
    ) as DataView<ArrayBuffer>;
    this._receiveFromClient(client, dataView);
  }

  // TRANSPORT
  protected _onTransportMessage(
    client: UDPServerClient,
    messageType: TransportMessageType,
    dataView: DataView<ArrayBuffer>,
  ) {
    if (messageType == "setRemoteReceivePort") {
      return this.#parseRemoteReceivePort(dataView, client);
    }
    return super._onTransportMessage(client, messageType, dataView);
  }

  #parseRemoteReceivePort(
    dataView: DataView<ArrayBuffer>,
    client: UDPServerClient,
  ) {
    const receivePort = dataView.getUint16(0);
    client.receivePort = receivePort;
    logger.log(
      `updated ${client.address}:${client.port} receivePort to ${receivePort}`,
    );
    const responseDataView = new DataView(new ArrayBuffer(2));
    responseDataView.setUint16(0, client.receivePort);
    return createTransportMessage({
      type: "setRemoteReceivePort",
      data: responseDataView,
    });
  }

  protected _sendTransportToClient(client: UDPServerClient, arrayBuffer: ArrayBuffer) {
    if (arrayBuffer.byteLength == 0) {
      logger.log("no response to send");
      return false;
    }

    if (client.receivePort == undefined) {
      logger.log("client has no defined receivePort");
      return false;
    }

    logger.log(
      `sending ${arrayBuffer.byteLength} bytes to ${this.#clientToString(
        client,
      )}...`,
    );
    try {
      this.#socket!.send(
        new Uint8Array(arrayBuffer),
        client.receivePort,
        client.address,
        (error, bytes) => {
          if (error) {
            logger.error("error sending data", error);
            return;
          }
          logger.log(`sent ${bytes} bytes`);
          client.lastTimeSentData = Date.now();
        },
      );
    } catch (error) {
      logger.error("serious error sending data", error);
      return false;
    }
    return true;
  }

  // REMOVE CLIENT
  #removeClient(client: UDPServerClient) {
    logger.log(`removing client ${this.#clientToString(client)}...`);
    client.removeSelfTimer.stop();
    this.#knownClients = this.#knownClients.filter((knownClient) => knownClient != client);
    this._onClientNotConnected(client);
  }
}

export default UDPServer;
