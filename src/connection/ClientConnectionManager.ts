import { createLogger } from "../utils/Logger.ts";
import BaseConnectionManager, {
  ConnectionMessageType,
  ClientConnectionType,
  ConnectionManagerConnectOptions,
} from "./BaseConnectionManager.ts";
import { parseMessage } from "../utils/ParseUtils.ts";
import { DeviceInformationTypes } from "../DeviceInformationManager.ts";
import {
  ClientDeviceMessage,
  DeviceIdMessageType,
  getDeviceMessageIds,
} from "../server/ServerUtils.ts";
import { parseIdMessages } from "../utils/MessageIds.ts";
import { Client } from "../server/Client.ts";
import DiscoveredDevice from "../scanner/DiscoveredDevice.ts";

const logger = createLogger("ClientConnectionManager", { log: false });

export type SendClientMessageCallback = (
  ...messages: ClientDeviceMessage[]
) => void;

export type SendClientConnectMessageCallback = (
  connectionType?: ClientConnectionType,
) => void;

const ClientDeviceInformationMessageTypes: ConnectionMessageType[] = [
  ...DeviceInformationTypes,
  "batteryLevel",
];

class ClientConnectionManager extends BaseConnectionManager {
  static type = "client" as const;
  readonly type = ClientConnectionManager.type;

  subType?: ClientConnectionType;

  get canUpdateFirmware() {
    // FIX - how to know if it has an smp characteristic?
    return false;
  }

  client!: Client;
  discoveredDevice!: DiscoveredDevice;

  #bluetoothId!: string;
  get bluetoothId() {
    return this.#bluetoothId!;
  }
  set bluetoothId(newBluetoothId) {
    logger.assertTypeWithError(newBluetoothId, "string");
    if (this.#bluetoothId == newBluetoothId) {
      logger.log("redundant bluetoothId assignment");
      return;
    }
    this.#bluetoothId = newBluetoothId;
  }

  #isConnected = false;
  get isConnected() {
    return this.#isConnected;
  }
  set isConnected(newIsConnected) {
    logger.assertTypeWithError(newIsConnected, "boolean");
    if (this.#isConnected == newIsConnected) {
      logger.log("redundant newIsConnected assignment", newIsConnected);
      // return;
    }
    this.#isConnected = newIsConnected;

    logger.log({ isConnected: this.isConnected });

    this.status = this.#isConnected ? "connected" : "notConnected";

    if (this.isConnected) {
      this.#requestDeviceInformation();
    } else {
      this.#didRequestDeviceInformation = false;
    }
  }

  get isAvailable() {
    return this.client.isConnected;
  }

  async connect(options?: ConnectionManagerConnectOptions) {
    const canContinue = await super.connect(options);
    if (!canContinue) {
      return false;
    }
    this.sendClientConnectMessage(this.subType);
    return true;
  }
  async disconnect() {
    const canContinue = await super.disconnect();
    if (!canContinue) {
      return false;
    }
    this.sendClientDisconnectMessage();
    return true;
  }

  get canReconnect() {
    return true;
  }
  async reconnect() {
    const canContinue = await super.reconnect();
    if (!canContinue) {
      return false;
    }
    this.sendClientConnectMessage();
    return true;
  }

  sendClientMessage!: SendClientMessageCallback;
  sendClientConnectMessage!: SendClientConnectMessageCallback;
  sendClientDisconnectMessage!: Function;
  sendRequiredDeviceInformationMessage!: Function;

  async sendSmpMessage(data: ArrayBuffer) {
    super.sendSmpMessage(data);
    this.sendClientMessage({ type: "smp", data });
  }

  async sendOtaMessage(data: ArrayBuffer) {
    await super.sendOtaMessage(data);
    this.sendClientMessage({ type: "ota", data });
  }

  async sendTxData(data: ArrayBuffer) {
    super.sendTxData(data);
    if (data.byteLength == 0) {
      return;
    }
    this.sendClientMessage({ type: "tx", data });
  }

  #didRequestDeviceInformation = false;
  #requestDeviceInformation() {
    logger.log("requestDeviceInformation");

    if (this.#didRequestDeviceInformation == false) {
      //this.sendClientMessage(...ClientDeviceInformationMessageTypes);
      this.sendRequiredDeviceInformationMessage();
      this.#didRequestDeviceInformation = true;
    } else {
      logger.log("already requested deviceInformation");
    }
  }

  onClientMessage(dataView: DataView<ArrayBuffer>) {
    logger.log({ dataView });
    parseIdMessages(
      dataView,
      getDeviceMessageIds(),
      this.#onClientMessageCallback.bind(this),
    );
    this.onMessagesReceived!();
  }

  #onClientMessageCallback(
    messageType: DeviceIdMessageType,
    dataView: DataView<ArrayBuffer>,
  ) {
    let byteOffset = 0;

    logger.log({ messageType }, dataView);

    switch (messageType) {
      case "isConnected":
        const isConnected = Boolean(dataView.getUint8(byteOffset++));
        logger.log({ isConnected });
        this.isConnected = isConnected;
        break;

      case "rx":
        this.parseRxMessage(dataView);
        break;

      default:
        this.onMessageReceived!(messageType as ConnectionMessageType, dataView);
        break;
    }
  }
}

export default ClientConnectionManager;
