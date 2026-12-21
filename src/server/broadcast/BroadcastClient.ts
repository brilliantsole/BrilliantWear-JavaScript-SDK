import { createLogger } from "../../utils/Logger.ts";
import { addEventListeners } from "../../utils/EventUtils.ts";
import BaseClient from "../BaseClient.ts";
import {
  default as BroadcastManager,
  BroadcastManagerEventMap,
} from "../../broadcast/BroadcastManager.ts";
import { Singleton } from "../../utils/TypeScriptUtils.ts";

const logger = createLogger("BroadcastClient", { log: false });

/**
 * A client of the broadcast server (another page of this origin), while this page is a broadcast client (see
 * BroadcastManager): its devices appear here as client devices. Connecting is automatic
 */
@Singleton
class BroadcastClient extends BaseClient {
  static type = "broadcast" as const;
  readonly type = BroadcastClient.type;

  static readonly shared: BroadcastClient;

  constructor() {
    super();
    addEventListeners(BroadcastManager, this.#boundBroadcastManagerEventListeners);
  }

  // BROADCAST MANAGER

  #boundBroadcastManagerEventListeners: {
    [K in keyof BroadcastManagerEventMap]?: (
      event: BroadcastManagerEventMap[K],
    ) => void;
  } = {
    connectionStatus: this.#onConnectionStatus.bind(this),
    serverMessage: this.#onServerMessage.bind(this),
  };
  #onConnectionStatus(event: BroadcastManagerEventMap["connectionStatus"]) {
    const { connectionStatus } = event.message;
    logger.log("connectionStatus", connectionStatus);
    switch (connectionStatus) {
      case "connecting":
        this._connectionStatus = "connecting";
        break;
      case "connected":
        // connected once the server has sent what a client needs (BaseClient)
        this._connectionStatus = "connecting";
        this._sendRequiredMessages();
        break;
      case "notConnected":
        this._connectionStatus = "notConnected";
        break;
    }
  }
  #onServerMessage(event: BroadcastManagerEventMap["serverMessage"]) {
    this._receiveFromServer(event.message.dataView);
  }

  // CONNECTION (automatic: see BroadcastManager.start() and stop())

  get isConnected() {
    return BroadcastManager.isConnected && this._connectionStatus == "connected";
  }
  get isDisconnected() {
    return !this.isConnected;
  }
  connect() {
    BroadcastManager.start();
  }
  disconnect() {
    BroadcastManager.stop();
  }
  reconnect() {
    BroadcastManager.stop();
    BroadcastManager.start();
  }
  toggleConnection() {
    if (BroadcastManager.isStarted) this.disconnect();
    else this.connect();
  }

  // TRANSPORT
  protected _sendTransportToServer(arrayBuffer: ArrayBuffer) {
    BroadcastManager.sendToServer(arrayBuffer);
  }
}

export { BroadcastClient };
export default BroadcastClient.shared;
