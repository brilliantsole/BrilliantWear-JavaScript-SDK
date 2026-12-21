import { createLogger } from "../../utils/Logger.ts";
import { addEventListeners } from "../../utils/EventUtils.ts";
import BaseServer, { BaseServerClient } from "../BaseServer.ts";
import {
  default as WindowManagerServer,
  WindowManagerServerClient,
  WindowManagerServerEventMap,
} from "../../window/WindowManagerServer.ts";
import { Singleton } from "../../utils/TypeScriptUtils.ts";
import { TransportMessageType } from "../TransportUtils.ts";

const logger = createLogger("WindowServer", { log: false });

export interface WindowServerClient
  extends BaseServerClient, WindowManagerServerClient {
  type: "window";
}

@Singleton
class WindowServer extends BaseServer<WindowServerClient> {
  static type = "window" as const;
  readonly type = WindowServer.type;

  static readonly shared: WindowServer;

  constructor() {
    super();

    WindowManagerServer._setServer({
      addEventListeners: () =>
        addEventListeners(
          WindowManagerServer,
          this.#boundWindowManagerServerEventListeners,
        ),
      receiveFromClient: (client, dataView) =>
        this._receiveFromClient(client as WindowServerClient, dataView),
    });

    this.clearSensorConfigurationsWhenNoClients = false; // may set to true if purely a headless hub
  }

  // TRANSPORT
  protected _sendTransportToClient(client: WindowServerClient, arrayBuffer: ArrayBuffer) {
    return WindowManagerServer.sendToClient(client, arrayBuffer);
  }
  protected _onTransportMessage(
    client: WindowServerClient,
    messageType: TransportMessageType,
    dataView: DataView<ArrayBuffer>,
  ) {
    if (messageType == "ping") {
      // (the pong takes the client its message port)
      WindowManagerServer._onClientPing(client);
    }
    return super._onTransportMessage(client, messageType, dataView);
  }

  // WINDOW
  #boundWindowManagerServerEventListeners: {
    [K in keyof WindowManagerServerEventMap]?: (
      event: WindowManagerServerEventMap[K],
    ) => void;
  } = {
    clientConnected: this.#onWindowManagerServerClientConnected.bind(this),
    clientNotConnected:
      this.#onWindowManagerServerClientNotConnected.bind(this),
  };
  #onWindowManagerServerClientConnected(
    event: WindowManagerServerEventMap["clientConnected"],
  ) {
    const { client } = event.message;
    logger.log("onWindowManagerServerClientConnected", client);
    this._onClientConnected(client);
  }
  #onWindowManagerServerClientNotConnected(
    event: WindowManagerServerEventMap["clientNotConnected"],
  ) {
    const { client } = event.message;
    logger.log("onWindowManagerServerClientNotConnected", client);
    this._onClientNotConnected(client);
  }
}
export { WindowServer };
export default WindowServer.shared;
