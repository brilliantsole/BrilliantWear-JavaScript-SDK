import { createConsole } from "../../utils/Console.ts";
import { addEventListeners } from "../../utils/EventUtils.ts";
import { parseMessage } from "../../utils/ParseUtils.ts";
import { concatenateArrayBuffers } from "../../utils/ArrayBufferUtils.ts";
import BaseServer, {
  BaseServerClient,
  BaseServerClientContext,
} from "../BaseServer.ts";
import {
  default as BroadcastManager,
  BroadcastManagerClient,
  BroadcastManagerEventMap,
} from "../../broadcast/BroadcastManager.ts";
import { Singleton } from "../../utils/TypeScriptUtils.ts";
import {
  createWindowManagerMessage,
  WindowManagerMessageType,
  WindowManagerMessageTypes,
} from "../../window/WindowManagerUtils.ts";
import DeviceManager from "../../DeviceManager.ts";
import BroadcastClient from "./BroadcastClient.ts";

const _console = createConsole("BroadcastServer", { log: false });

export interface BroadcastServerClient
  extends BaseServerClient, BroadcastManagerClient {
  type: "broadcast";
}

/**
 * The server of the other pages of this origin, while this page is the broadcast server (see BroadcastManager).
 * Messages are wrapped like the window server's (WindowManagerUtils), so broadcasts between the two pass as they are
 */
@Singleton
class BroadcastServer extends BaseServer<BroadcastServerClient> {
  static type = "broadcast" as const;
  readonly type = BroadcastServer.type;

  static readonly shared: BroadcastServer;

  constructor() {
    super();
    // this page uses the devices too: they keep their settings when the last client page leaves
    this.clearSensorConfigurationsWhenNoClients = false;
    addEventListeners(BroadcastManager, this.#boundBroadcastManagerEventListeners);
  }

  // CLIENTS

  _sendToClient(
    client: BroadcastServerClient,
    arrayBuffer: ArrayBuffer,
    isWrapped?: boolean,
  ) {
    if (!super._sendToClient(client, arrayBuffer, isWrapped)) {
      return false;
    }
    const didSend = BroadcastManager.sendToClient(
      client,
      isWrapped
        ? arrayBuffer
        : createWindowManagerMessage({ type: "serverMessage", data: arrayBuffer }),
    );
    if (didSend) {
      this._onSendToClient(client);
    }
    return didSend;
  }

  // BROADCAST MANAGER

  #boundBroadcastManagerEventListeners: {
    [K in keyof BroadcastManagerEventMap]?: (
      event: BroadcastManagerEventMap[K],
    ) => void;
  } = {
    clientConnected: this.#onClientConnected.bind(this),
    clientNotConnected: this.#onClientNotConnected.bind(this),
    clientMessage: this.#onClientMessage.bind(this),
    role: this.#onRole.bind(this),
  };
  #onClientConnected(event: BroadcastManagerEventMap["clientConnected"]) {
    _console.log("clientConnected", event.message.client);
    this._onClientConnected(event.message.client as BroadcastServerClient);
  }
  #onClientNotConnected(event: BroadcastManagerEventMap["clientNotConnected"]) {
    _console.log("clientNotConnected", event.message.client);
    this._onClientNotConnected(event.message.client as BroadcastServerClient);
  }

  /** a client's wrapped messages: server messages are parsed, and the replies wrapped the same way */
  #onClientMessage(event: BroadcastManagerEventMap["clientMessage"]) {
    const client = event.message.client as BroadcastServerClient;
    const clientContext: BaseServerClientContext<BroadcastServerClient> = {
      client,
      responseMessages: [],
      broadcastMessages: [],
      localBroadcastMessages: [],
    };
    parseMessage(
      event.message.dataView,
      WindowManagerMessageTypes,
      (messageType: WindowManagerMessageType, dataView: DataView<ArrayBuffer>) => {
        if (messageType != "serverMessage") return; // (ping and pong: the window transport's)
        const serverContext = this.parseClientMessage(client, dataView);
        if (!serverContext) return;
        const wrap = (messages: (ArrayBuffer | undefined)[]) =>
          messages.length
            ? createWindowManagerMessage({
                type: "serverMessage",
                data: concatenateArrayBuffers(messages),
              })
            : undefined;
        clientContext.responseMessages.push(wrap(serverContext.responseMessages));
        clientContext.broadcastMessages.push(wrap(serverContext.broadcastMessages));
        clientContext.localBroadcastMessages.push(wrap(serverContext.localBroadcastMessages));
      },
      undefined,
      true,
    );
    this.sendClientContext(clientContext);
  }

  /**
   * This page took over as the server: reconnect to the devices the old server had (they disconnected with it), if
   * the browser can without a click (DeviceManager.getDevices()), and BroadcastManager.reconnectDevicesOnTakeOver
   */
  async #onRole(event: BroadcastManagerEventMap["role"]) {
    const { role, previousRole } = event.message;
    if (role != "server" || previousRole != "client") return;
    if (!BroadcastManager.reconnectDevicesOnTakeOver) return;
    const bluetoothIds = Object.keys(BroadcastClient.devices);
    if (!bluetoothIds.length || !DeviceManager.canGetDevices) return;
    _console.log("reconnecting to the old server's devices", bluetoothIds);
    try {
      await DeviceManager.getDevices();
    } catch (error) {
      _console.warn("couldn't get the devices", error);
      return;
    }
    for (const bluetoothId of bluetoothIds) {
      const device = DeviceManager.getAvailableDeviceByBluetoothId(bluetoothId, "bluetooth");
      if (!device || device.isConnected) continue;
      device.reconnect().catch((error) => _console.warn(`couldn't reconnect to ${bluetoothId}`, error));
    }
  }
}
export { BroadcastServer };
export default BroadcastServer.shared;
