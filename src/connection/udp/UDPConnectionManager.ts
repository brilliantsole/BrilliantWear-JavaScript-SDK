import { DeviceInformationTypes } from "../../DeviceInformationManager.ts";
import {
  createMessage,
  Message,
  MessageLike,
} from "../../server/ServerUtils.ts";
import { createLogger } from "../../utils/Logger.ts";
import { isInNode } from "../../utils/environment.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../../utils/EventUtils.ts";
import { parseMessage } from "../../utils/ParseUtils.ts";
import { Timer } from "../../utils/Timer.ts";
import BaseConnectionManager, {
  ConnectionManagerConnectOptions,
} from "../BaseConnectionManager.ts";

import * as dgram from "dgram";

const logger = createLogger("UDPConnectionManager", { log: false });

export const UDPSendPort = 3000;

export const UDPPingInterval = 2_000;
/** how long a device has to answer before connecting fails (UDP has no connection of its own: nothing else would end it) */
export const UDPConnectTimeout = 5_000;

const SocketMessageTypes = [
  "ping",
  "pong",
  "setRemoteReceivePort",
  "batteryLevel",
  "deviceInformation",
  "message",
  // the OTA channel (see firmware-update-protocol.md): separate from the tx/rx messages in "message"
  "ota",
] as const;
type SocketMessageType = (typeof SocketMessageTypes)[number];

type SocketMessage = Message<SocketMessageType>;
type SocketMessageOrMessageType = SocketMessage | SocketMessageType;
function createSocketMessage(...messages: SocketMessageOrMessageType[]) {
  logger.log("createSocketMessage", ...messages);
  return createMessage(SocketMessageTypes, true, ...messages);
}

const SocketDeviceInformationMessageTypes: SocketMessageType[] = [
  "deviceInformation",
  "batteryLevel",
];

class UDPConnectionManager extends BaseConnectionManager {
  #bluetoothId?: string;
  get bluetoothId() {
    return this.#bluetoothId ?? "";
  }

  defaultMtu = 2 ** 10;

  constructor(ipAddress: string, bluetoothId?: string, receivePort?: number) {
    super();
    this.ipAddress = ipAddress;
    this.mtu = this.defaultMtu;
    this.#bluetoothId = bluetoothId;
    if (receivePort) {
      this.receivePort = receivePort;
    }
  }

  get isAvailable() {
    return true;
  }

  static type = "udp" as const;
  readonly type = UDPConnectionManager.type;

  get receivesDeviceInformationAfterConnecting() {
    return true;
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

  // RECEIVE PORT
  #receivePort?: number;
  get receivePort() {
    return this.#receivePort;
  }
  set receivePort(newReceivePort) {
    this.assertIsNotConnected();
    if (this.#receivePort == newReceivePort) {
      logger.log(`redundnant receivePort assignment ${newReceivePort}`);
      return;
    }
    this.#receivePort = newReceivePort;
    logger.log(`updated receivePort to ${this.#receivePort}`);
    if (this.#receivePort) {
      this.#setRemoteReceivePortDataView.setUint16(0, this.#receivePort, true);
    }
  }

  // SET REMOTE RECEIVE PORT
  #didSetRemoteReceivePort = false;
  #setRemoteReceivePortDataView = new DataView(new ArrayBuffer(2));
  #parseReceivePort(dataView: DataView<ArrayBuffer>) {
    const parsedReceivePort = dataView.getUint16(0, true);
    if (parsedReceivePort != this.receivePort) {
      logger.error(
        `incorrect receivePort (expected ${this.receivePort}, got ${parsedReceivePort})`,
      );
      return;
    }
    this.#didSetRemoteReceivePort = true;
  }

  // SOCKET
  #socket?: dgram.Socket;
  get socket() {
    return this.#socket;
  }
  set socket(newSocket) {
    if (this.#socket == newSocket) {
      logger.log("redundant socket assignment");
      return;
    }

    logger.log("assigning socket", newSocket);

    if (this.#socket) {
      logger.log("removing existing socket...");
      removeEventListeners(this.#socket, this.#boundSocketEventListeners);
      try {
        this.#socket.close();
      } catch (error) {
        logger.error(error);
      }
    }

    if (newSocket) {
      addEventListeners(newSocket, this.#boundSocketEventListeners);
    }
    this.#socket = newSocket;

    logger.log("assigned socket");
  }

  // SOCKET MESSAGING
  #sendMessage(message: MessageLike) {
    // this.assertIsConnected();
    logger.log("sending socket message", message);
    const dataView = Buffer.from(message);
    this.#socket!.send(dataView);
    this.#pingTimer.restart();
  }

  #sendSocketMessage(...messages: SocketMessageOrMessageType[]) {
    this.#sendMessage(createSocketMessage(...messages));
  }

  // BASE CONNECTION MANAGER
  async sendSmpMessage(data: ArrayBuffer) {
    super.sendSmpMessage(data);
    logger.error("smp not supported on udp");
  }

  async sendTxData(data: ArrayBuffer) {
    super.sendTxData(data);
    if (data.byteLength == 0) {
      return;
    }
    this.#sendSocketMessage({ type: "message", data });
  }

  // the device answers on the OTA channel if its firmware has one
  get mayHaveOtaChannel() {
    return true;
  }
  async sendOtaMessage(data: ArrayBuffer) {
    await super.sendOtaMessage(data);
    this.#sendSocketMessage({ type: "ota", data });
  }

  // SOCKET EVENTS
  #boundSocketEventListeners: { [eventType: string]: Function } = {
    close: this.#onSocketClose.bind(this),
    connect: this.#onSocketConnect.bind(this),
    error: this.#onSocketError.bind(this),
    listening: this.#onSocketListening.bind(this),
    message: this.#onSocketMessage.bind(this),
  };

  #onSocketClose() {
    logger.log("socket.close");
    this.status = "notConnected";
    this.clear();
  }
  #onSocketConnect() {
    logger.log("socket.connect");
    this.#pingTimer.start(true);
  }
  #onSocketError(error: Error) {
    logger.error("socket.error", error);
  }
  #onSocketListening() {
    const address = this.socket!.address();
    logger.log(`socket.listening on ${address.address}:${address.port}`);
    this.receivePort = address.port;
    this.socket!.connect(UDPSendPort, this.ipAddress);
  }
  #onSocketMessage(message: Buffer, remoteInfo: dgram.RemoteInfo) {
    this.#pongTimeoutTimer.stop();
    logger.log("socket.message", message.byteLength, remoteInfo);
    const arrayBuffer = message.buffer.slice(
      message.byteOffset,
      message.byteOffset + message.byteLength,
    );
    const dataView = new DataView(arrayBuffer) as DataView<ArrayBuffer>;
    this.#parseSocketMessage(dataView);

    if (this.status == "connecting" && this.#didSetRemoteReceivePort) {
      this.#connectTimeoutTimer.stop();
      this.status = "connected";
      this.#requestDeviceInformation();
    }
  }

  #setupSocket() {
    this.#didSetRemoteReceivePort = false;
    this.socket = dgram.createSocket({
      type: "udp4",
    });
    try {
      if (this.receivePort) {
        this.socket.bind(this.receivePort);
      } else {
        this.socket.bind();
      }
    } catch (error) {
      logger.error(error);
      this.disconnect();
    }
  }

  // CONNECTION
  async connect(options?: ConnectionManagerConnectOptions) {
    const canContinue = await super.connect(options);
    if (!canContinue) {
      return false;
    }
    logger.log("connect", options);
    this.#connectTimeoutTimer.start();
    this.#setupSocket();
    return true;
  }
  async disconnect() {
    const canContinue = await super.disconnect();
    if (!canContinue) {
      return false;
    }
    logger.log("closing socket");
    this.#connectTimeoutTimer.stop();
    this.#pingTimer.stop();
    try {
      this.#socket?.close();
      return true;
    } catch (error) {
      logger.error(error);
      return false;
    }
  }

  get canReconnect() {
    return Boolean(this.socket);
  }
  async reconnect() {
    const canContinue = await super.reconnect();
    if (!canContinue) {
      return false;
    }
    this.#connectTimeoutTimer.start();
    this.#setupSocket();
    return true;
  }

  // PARSING
  #parseSocketMessage(dataView: DataView<ArrayBuffer>) {
    parseMessage(
      dataView,
      SocketMessageTypes,
      this.#onMessage.bind(this),
      null,
      true,
    );
  }

  #onMessage(messageType: SocketMessageType, dataView: DataView<ArrayBuffer>) {
    logger.log(
      `received "${messageType}" message (${dataView.byteLength} bytes)`,
    );
    switch (messageType) {
      case "ping":
        this.#pong();
        break;
      case "pong":
        break;
      case "setRemoteReceivePort":
        this.#parseReceivePort(dataView);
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
  #pingTimer = new Timer(this.#ping.bind(this), UDPPingInterval);
  #ping() {
    logger.log("pinging");
    if (this.#didSetRemoteReceivePort || !this.#receivePort) {
      this.#sendSocketMessage("ping");
    } else {
      this.#sendSocketMessage({
        type: "setRemoteReceivePort",
        data: this.#setRemoteReceivePortDataView,
      });
    }
    if (this.isConnected) {
      this.#pongTimeoutTimer.start();
    }
  }
  #pong() {
    logger.log("ponging");
    this.#sendSocketMessage("pong");
  }

  #pongTimeout() {
    this.#pongTimeoutTimer.stop();
    logger.log("pong timeout");
    this.disconnect();
  }
  #pongTimeoutTimer = new Timer(() => this.#pongTimeout(), 1_000);

  #connectTimeoutTimer = new Timer(() => {
    this.#connectTimeoutTimer.stop();
    if (this.status == "connecting") {
      logger.warn(`no answer from ${this.ipAddress} within ${UDPConnectTimeout} ms`);
      this.disconnect();
    }
  }, UDPConnectTimeout);

  // DEVICE INFORMATION
  #requestDeviceInformation() {
    this.#sendSocketMessage(...SocketDeviceInformationMessageTypes);
  }

  clear() {
    super.clear();
    this.#didSetRemoteReceivePort = false;
    this.#pingTimer.stop();
    this.#pongTimeoutTimer.stop();
  }

  remove() {
    super.remove();
    this.socket = undefined;
  }
}

export default UDPConnectionManager;
