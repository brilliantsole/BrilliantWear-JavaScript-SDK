import { createLogger } from "../../utils/Logger.ts";
import { addEventListeners } from "../../utils/EventUtils.ts";
import BaseServer, { BaseServerClient } from "../BaseServer.ts";
import {
  default as BroadcastManager,
  BroadcastManagerClient,
  BroadcastManagerEventMap,
} from "../../broadcast/BroadcastManager.ts";
import { Singleton } from "../../utils/TypeScriptUtils.ts";
import DeviceManager from "../../DeviceManager.ts";
import BroadcastClient from "./BroadcastClient.ts";

import { default as WebBluetoothScanner } from "../../scanner/WebBluetoothScanner.ts";
const logger = createLogger("BroadcastServer", { log: false });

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

  // TRANSPORT
  protected _sendTransportToClient(client: BroadcastServerClient, arrayBuffer: ArrayBuffer) {
    return BroadcastManager.sendToClient(client, arrayBuffer);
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
    logger.log("clientConnected", event.message.client);
    this._onClientConnected(event.message.client as BroadcastServerClient);
  }
  #onClientNotConnected(event: BroadcastManagerEventMap["clientNotConnected"]) {
    logger.log("clientNotConnected", event.message.client);
    this._onClientNotConnected(event.message.client as BroadcastServerClient);
  }

  #onClientMessage(event: BroadcastManagerEventMap["clientMessage"]) {
    this._receiveFromClient(event.message.client as BroadcastServerClient, event.message.dataView);
  }

  /**
   * This page took over as the server: reconnect to the devices the old server had (they disconnected with it), if
   * the browser remembers them (so no picker opens: see WebBluetoothScanner), and
   * BroadcastManager.reconnectDevicesOnTakeOver
   */
  async #onRole(event: BroadcastManagerEventMap["role"]) {
    const { role, previousRole } = event.message;
    if (role != "server" || previousRole != "client") return;
    if (!BroadcastManager.reconnectDevicesOnTakeOver) return;
    const bluetoothIds = Object.keys(BroadcastClient.devices);
    if (!bluetoothIds.length) return;
    logger.log("reconnecting to the old server's devices", bluetoothIds);
    for (const bluetoothId of bluetoothIds) {
      const existingDevice = DeviceManager.getAvailableDeviceByBluetoothId(bluetoothId, "bluetooth");
      if (existingDevice?.isConnected) continue;
      const device = existingDevice ?? (await WebBluetoothScanner._createDevice(bluetoothId));
      if (!device) {
        logger.log(`the browser doesn't remember ${bluetoothId}`);
        continue;
      }
      device.connect({ type: "bluetooth" }).catch((error) => logger.warn(`couldn't reconnect to ${bluetoothId}`, error));
    }
  }
}
export { BroadcastServer };
export default BroadcastServer.shared;
