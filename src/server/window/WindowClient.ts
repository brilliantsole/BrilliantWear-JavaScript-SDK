import { createLogger } from "../../utils/Logger.ts";
import { addEventListeners } from "../../utils/EventUtils.ts";
import BaseClient, { ClientEventMap } from "../BaseClient.ts";
import {
  default as WindowManagerClient,
  WindowManagerClientEventMap,
} from "../../window/WindowManagerClient.ts";
import { Singleton } from "../../utils/TypeScriptUtils.ts";

const logger = createLogger("WindowClient", { log: false });

@Singleton
class WindowClient extends BaseClient {
  static type = "window" as const;
  readonly type = WindowClient.type;

  static readonly shared: WindowClient;

  constructor() {
    super();
    this._connectionStatus = "connecting";
    addEventListeners(WindowManagerClient, this.#boundWindowEventListeners);
    addEventListeners(this, this.#boundClientEventListeners);
  }

  #boundClientEventListeners: {
    [K in keyof ClientEventMap]?: (event: ClientEventMap[K]) => void;
  } = {
    isConnected: this.#onIsConnected.bind(this),
  };

  #onIsConnected(event: ClientEventMap["isConnected"]) {
    document.documentElement.toggleAttribute(
      "data-bw-client-connected",
      this.isConnected,
    );
  }

  // WINDOW
  #boundWindowEventListeners: {
    [K in keyof WindowManagerClientEventMap]?: (
      event: WindowManagerClientEventMap[K],
    ) => void;
  } = {
    connectionStatus: this.#onWindowManagerClientConnectionStatus.bind(this),
    serverMessage: this.#onWindowManagerClientServerMessage.bind(this),
    sharedDevicesMessage: (event) => this._onSharedDevicesMessage(event.message.dataView),
  };
  #onWindowManagerClientConnectionStatus(
    event: WindowManagerClientEventMap["connectionStatus"],
  ) {
    const { connectionStatus } = event.message;
    logger.log("onWindowManagerClientConnectionStatus", { connectionStatus });
    switch (connectionStatus) {
      case "connected":
        this._sendRequiredMessages();
        break;
    }
  }
  #onWindowManagerClientServerMessage(
    event: WindowManagerClientEventMap["serverMessage"],
  ) {
    logger.log("onWindowManagerClientServerMessage", event.message.dataView);
    this.parseMessage(event.message.dataView);
  }

  // CONNECTION
  get isConnected() {
    return WindowManagerClient.isConnected;
  }
  get isDisconnected() {
    return WindowManagerClient.isDisconnected;
  }

  connect() {
    this.#onConnectionCommand();
  }
  disconnect() {
    this.#onConnectionCommand();
  }
  reconnect() {
    this.#onConnectionCommand();
  }
  toggleConnection() {
    this.#onConnectionCommand();
  }
  #onConnectionCommand() {
    throw new Error("WindowClient connection is automatic");
  }

  // TRANSPORT
  protected _sendTransportToServer(arrayBuffer: ArrayBuffer) {
    WindowManagerClient.send(arrayBuffer);
  }
}

export { WindowClient };
export default WindowClient.shared;
