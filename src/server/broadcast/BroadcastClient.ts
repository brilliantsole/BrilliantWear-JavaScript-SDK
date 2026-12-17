import { createConsole } from "../../utils/Console.ts";
import { addEventListeners } from "../../utils/EventUtils.ts";
import { parseMessage } from "../../utils/ParseUtils.ts";
import BaseClient from "../BaseClient.ts";
import {
  createServerMessage,
  ServerMessageOrMessageType,
} from "../ServerUtils.ts";
import {
  default as BroadcastManager,
  BroadcastManagerEventMap,
} from "../../broadcast/BroadcastManager.ts";
import { Singleton } from "../../utils/TypeScriptUtils.ts";
import {
  createWindowManagerMessage,
  WindowManagerMessageType,
  WindowManagerMessageTypes,
} from "../../window/WindowManagerUtils.ts";

const _console = createConsole("BroadcastClient", { log: false });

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
    _console.log("connectionStatus", connectionStatus);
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
    parseMessage(
      event.message.dataView,
      WindowManagerMessageTypes,
      (messageType: WindowManagerMessageType, dataView: DataView<ArrayBuffer>) => {
        if (messageType == "serverMessage") {
          this.parseMessage(dataView);
        }
      },
      undefined,
      true,
    );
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

  // MESSAGING
  sendToServer(...messages: ServerMessageOrMessageType[]) {
    _console.log("sendToServer", messages);
    BroadcastManager.sendToServer(
      createWindowManagerMessage({
        type: "serverMessage",
        data: createServerMessage(...messages),
      }),
    );
  }
}

export { BroadcastClient };
export default BroadcastClient.shared;
