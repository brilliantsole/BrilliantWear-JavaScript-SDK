import { createLogger } from "../utils/Logger.ts";
import { Timer } from "../utils/Timer.ts";
import { FileTransferMessageTypes } from "../FileTransferManager.ts";
import { TfliteMessageTypes } from "../tflite/TfliteManager.ts";
import { concatenateArrayBuffers } from "../utils/ArrayBufferUtils.ts";
import { parseMessage } from "../utils/ParseUtils.ts";
import { DeviceInformationTypes } from "../DeviceInformationManager.ts";
import { InformationMessageTypes } from "../InformationManager.ts";
import { VibrationMessageTypes } from "../actuator/vibration/VibrationManager.ts";
import { SensorConfigurationMessageTypes } from "../sensor/SensorConfigurationManager.ts";
import {
  SensorDataMessageTypes,
  SensorMetaDataMessageTypes,
} from "../sensor/SensorDataManager.ts";
import { WifiMessageTypes } from "../WifiManager.ts";
import { CameraMessageTypes } from "../sensor/camera/CameraManager.ts";
import { MicrophoneMessageTypes } from "../sensor/microphone/MicrophoneManager.ts";
import { DisplayMessageTypes } from "../actuator/display/DisplayManager.ts";
import { LedMessageTypes } from "../actuator/led/LEDManager.ts";
import {
  MessageIds,
  createIdMessage,
  parseIdMessages,
} from "../utils/MessageIds.ts";
import { TrackpadMessageTypes } from "../sensor/trackpad/TrackpadSensorDataManager.ts";
import { PressureMessageTypes } from "../sensor/pressure/PressureConfigurationManager.ts";
import {
  DfuMessageType,
  DfuMessageTypes,
  DfuTransport,
  DfuType,
  FirmwareUpdateType,
} from "../firmware/dfu/DfuTypes.ts";
import { OtaMessageTypes } from "../firmware/ota/Ota.ts";

const logger = createLogger("BaseConnectionManager", { log: false });

export const ConnectionTypes = [
  "none",
  "bluetooth",
  "client",
  "webSocket",
  "udp",
  "virtual",
] as const;
export type ConnectionType = (typeof ConnectionTypes)[number];

export const ClientConnectionTypes = ["bluetooth", "webSocket", "udp"] as const;
export type ClientConnectionType = (typeof ClientConnectionTypes)[number];
interface BaseConnectOptions {
  type?: ConnectionType;
}
export interface BluetoothConnectOptions extends BaseConnectOptions {
  /** (optional: without a type, a device connects the way it last did, or over Bluetooth if it hasn't) */
  type?: "bluetooth";
}
interface BaseWifiConnectOptions extends BaseConnectOptions {
  /** the device's address (default: its own on its Wi-Fi network, device.ipAddress) */
  ipAddress?: string;
}
export interface ClientConnectOptions extends BaseConnectOptions {
  type: "client";
  subType?: ClientConnectionType;
}
export interface WebSocketConnectOptions extends BaseWifiConnectOptions {
  type: "webSocket";
}
export interface UDPConnectOptions extends BaseWifiConnectOptions {
  type: "udp";
  //sendPort: number;
  receivePort?: number;
}

export interface VirtualConnectOptions extends BaseConnectOptions {
  /** (a virtual device's connection: see DeviceManager.connectVirtualDevice) */
  type: "virtual";
}

export type ConnectOptions = {
  reconnect?: boolean;
  signal?: AbortSignal;
} & (
  | BluetoothConnectOptions
  | WebSocketConnectOptions
  | UDPConnectOptions
  | ClientConnectOptions
  | VirtualConnectOptions
);

export type ConnectionManagerConnectOptions = ConnectOptions;

export const ConnectionStatuses = [
  "notConnected",
  "connecting",
  "connected",
  "disconnecting",
] as const;
export type ConnectionStatus = (typeof ConnectionStatuses)[number];

export const ConnectionEventTypes = [
  ...ConnectionStatuses,
  "connectionStatus",
  "isConnected",
] as const;
export type ConnectionEventType = (typeof ConnectionEventTypes)[number];

/**
 * A device's connection status: a connection's, plus "incompatible" - the device is reached, but uses another protocol
 * version (see ProtocolVersion), so only its firmware can be updated (see device.outdated)
 */
export const DeviceConnectionStatuses = [
  ...ConnectionStatuses,
  "incompatible",
] as const;
export type DeviceConnectionStatus = (typeof DeviceConnectionStatuses)[number];

export const DeviceConnectionEventTypes = [
  ...DeviceConnectionStatuses,
  "connectionStatus",
  "isConnected",
] as const;
export type DeviceConnectionEventType =
  (typeof DeviceConnectionEventTypes)[number];

export interface ConnectionStatusEventMessages {
  notConnected: any;
  connecting: any;
  connected: any;
  disconnecting: any;
  connectionStatus: { connectionStatus: ConnectionStatus };
  isConnected: { isConnected: boolean };
}

export interface DeviceConnectionStatusEventMessages {
  notConnected: any;
  connecting: any;
  connected: any;
  disconnecting: any;
  /** which side to update: "firmware" (the device's protocol is older) or "sdk" (it's newer) */
  incompatible: { protocolVersion: number; outdated: "firmware" | "sdk" };
  connectionStatus: { connectionStatus: DeviceConnectionStatus };
  isConnected: { isConnected: boolean };
}

export interface TxMessage {
  type: TxRxMessageType;
  data?: ArrayBuffer;
}

/**
 * The tx/rx messages' groups (see MessageIds): a message's id is [its group's index here, its index in the group].
 * New groups only go at the end, and new messages only at the end of their group (and the same in the firmwares)
 */
/**
 * The device message groups, in order (the firmwares have the same): the device's information, then its sensors (which
 * there are and their rates, about them, their data), then each feature. New groups only go at the end, and new
 * messages only at the end of their group (see MessageIds)
 */
export const TxRxMessageGroups = [
  InformationMessageTypes,
  SensorConfigurationMessageTypes,
  SensorMetaDataMessageTypes,
  SensorDataMessageTypes,
  VibrationMessageTypes,
  FileTransferMessageTypes,
  TfliteMessageTypes,
  WifiMessageTypes,
  CameraMessageTypes,
  MicrophoneMessageTypes,
  DisplayMessageTypes,
  LedMessageTypes,
  TrackpadMessageTypes,
  PressureMessageTypes,
] as const;

export const TxRxMessageTypes = [
  ...InformationMessageTypes,
  ...SensorConfigurationMessageTypes,
  ...SensorMetaDataMessageTypes,
  ...SensorDataMessageTypes,
  ...VibrationMessageTypes,
  ...FileTransferMessageTypes,
  ...TfliteMessageTypes,
  ...WifiMessageTypes,
  ...CameraMessageTypes,
  ...MicrophoneMessageTypes,
  ...DisplayMessageTypes,
  ...LedMessageTypes,
  ...TrackpadMessageTypes,
  ...PressureMessageTypes,
] as const;
export type TxRxMessageType = (typeof TxRxMessageTypes)[number];

export const TxRxMessageIds = new MessageIds<TxRxMessageType>(
  Object.fromEntries(TxRxMessageGroups.entries()) as {
    [group: number]: readonly TxRxMessageType[];
  },
);

export const SMPMessageTypes = ["smp"] as const;
export type SMPMessageType = (typeof SMPMessageTypes)[number];

export { DfuMessageTypes };
export type { DfuMessageType };

export const BatteryLevelMessageTypes = ["batteryLevel"] as const;
export type BatteryLevelMessageType = (typeof BatteryLevelMessageTypes)[number];

export const MetaConnectionMessageTypes = ["rx", "tx"] as const;
export type MetaConnectionMessageType =
  (typeof MetaConnectionMessageTypes)[number];

export const ConnectionMessageTypes = [
  ...BatteryLevelMessageTypes,
  ...DeviceInformationTypes,
  ...MetaConnectionMessageTypes,
  ...TxRxMessageTypes,
  ...SMPMessageTypes,
  ...DfuMessageTypes,
  ...OtaMessageTypes,
] as const;
export type ConnectionMessageType = (typeof ConnectionMessageTypes)[number];

export type ConnectionStatusCallback = (status: ConnectionStatus) => void;
export type MessageReceivedCallback = (
  messageType: ConnectionMessageType,
  dataView: DataView<ArrayBuffer>,
) => void;
export type MessagesReceivedCallback = () => void;

export type MessageSentCallback = (
  message: TxMessage,
  indirectly?: boolean,
) => void;
export type MessagesSentCallback = (
  messages: TxMessage[],
  indirectly?: boolean,
) => void;

abstract class BaseConnectionManager {
  static #AssertValidTxRxMessageType(messageType: TxRxMessageType) {
    logger.assertEnumWithError(TxRxMessageTypes, messageType);
  }

  abstract get bluetoothId(): string;

  /**
   * whether the device's information (its protocol version...) arrives after the connection is up, as its first
   * reply (WebSocket, UDP) - over Bluetooth, it's read while connecting
   */
  get receivesDeviceInformationAfterConnecting() {
    return false;
  }

  // CALLBACKS
  onStatusUpdated?: ConnectionStatusCallback;
  onMessageReceived?: MessageReceivedCallback;
  onMessagesReceived?: MessagesReceivedCallback;
  onMessageSent?: MessageSentCallback;
  onMessagesSent?: MessagesSentCallback;

  protected get baseConstructor() {
    return this.constructor as typeof BaseConnectionManager;
  }
  #assertIsSubclass() {
    logger.assertWithError(
      this.constructor != BaseConnectionManager,
      `${this.constructor.name} must be subclassed`,
    );
  }

  constructor() {
    this.#assertIsSubclass();
  }

  /** how this connection can update the device's firmware (empty if it can't) */
  get firmwareUpdateTypes(): FirmwareUpdateType[] {
    return [];
  }
  get canUpdateFirmware() {
    return this.firmwareUpdateTypes.length > 0;
  }

  /**
   * a connection to the device's bootloader, once the app has rebooted into it.
   * In the browser, call its requestDevice() from a user gesture
   */
  createDfuTransport(type: DfuType): DfuTransport | undefined {
    return undefined;
  }

  static type: ConnectionType;
  abstract readonly type: ConnectionType;

  #status: ConnectionStatus = "notConnected";
  get status() {
    return this.#status;
  }
  protected set status(newConnectionStatus) {
    logger.assertEnumWithError(ConnectionStatuses, newConnectionStatus);
    if (this.#status == newConnectionStatus) {
      logger.log(
        `tried to assign same connection status "${newConnectionStatus}"`,
      );
      return;
    }
    logger.log(`new connection status "${newConnectionStatus}"`);
    this.#status = newConnectionStatus;
    this.onStatusUpdated!(this.status);

    if (this.isConnected) {
      this.#timer.start();
    } else {
      this.#timer.stop();
    }

    if (this.#status == "notConnected") {
      this.mtu = this.defaultMtu;
      this._signal = undefined;
    }
  }

  get isConnected() {
    return this.status == "connected";
  }

  get isAvailable() {
    return false;
  }

  /** @throws {Error} if connected */
  protected assertIsNotConnected() {
    logger.assertWithError(!this.isConnected, "device is already connected");
  }
  /** @throws {Error} if connecting */
  #assertIsNotConnecting() {
    logger.assertWithError(
      this.status != "connecting",
      "device is already connecting",
    );
  }
  /** @throws {Error} if not connected */
  protected assertIsConnected() {
    logger.assertWithError(this.isConnected, "device is not connected");
  }
  /** @throws {Error} if disconnecting */
  #assertIsNotDisconnecting() {
    logger.assertWithError(
      this.status != "disconnecting",
      "device is already disconnecting",
    );
  }
  /** @throws {Error} if not connected or is disconnecting */
  assertIsConnectedAndNotDisconnecting() {
    this.assertIsConnected();
    this.#assertIsNotDisconnecting();
  }

  private _signal?: AbortSignal;
  protected _checkSignalIfAborted(disconnectIfAborted = true) {
    if (this._signal?.aborted) {
      logger.log("signal was aborted - disconnecting", {
        disconnectIfAborted,
      });
      if (disconnectIfAborted) {
        this.disconnect();
      }
      return true;
    }
    return false;
  }
  async connect(options?: ConnectionManagerConnectOptions) {
    if (this.isConnected) {
      logger.log("already connected");
      return false;
    }
    if (this.#status == "connecting") {
      logger.log("already connecting");
      return false;
    }
    this._signal = options?.signal;
    // this.assertIsNotConnected();
    // this.#assertIsNotConnecting();
    this.status = "connecting";
    return true;
  }
  get canReconnect() {
    return false;
  }
  async reconnect() {
    if (this.isConnected) {
      logger.log("already connected");
      return false;
    }
    if (this.#status == "connecting") {
      logger.log("already connecting");
      return false;
    }
    // this.assertIsNotConnected();
    // this.#assertIsNotConnecting();
    if (!this.canReconnect) {
      logger.warn("unable to reconnect");
      return false;
    }
    // logger.assertWithError(this.canReconnect, "unable to reconnect");
    this.status = "connecting";
    logger.log("attempting to reconnect...");
    return true;
  }
  async disconnect() {
    if (this.#status == "notConnected") {
      logger.log("already not connected");
      return false;
    }
    if (this.#status == "disconnecting") {
      logger.log("already disconnecting");
      return false;
    }
    // this.assertIsConnected();
    // this.#assertIsNotDisconnecting();
    this.status = "disconnecting";
    logger.log("disconnecting from device...");
    return true;
  }

  async sendSmpMessage(data: ArrayBuffer) {
    this.assertIsConnectedAndNotDisconnecting();
    logger.log("sending smp message", data);
  }

  async sendDfuMessage(messageType: DfuMessageType, data: ArrayBuffer) {
    this.assertIsConnectedAndNotDisconnecting();
    logger.log("sending dfu message", messageType, data);
  }

  /**
   * whether the device may have the OTA channel over this connection (see firmware-update-protocol.md): Bluetooth
   * knows (the service is there or not), WebSocket/UDP can only ask
   */
  get mayHaveOtaChannel() {
    return false;
  }
  /** the name the device advertises (Bluetooth), if any */
  get advertisedName(): string | undefined {
    return undefined;
  }
  /** a message for the OTA channel */
  async sendOtaMessage(data: ArrayBuffer) {
    this.assertIsConnectedAndNotDisconnecting();
    logger.log("sending ota message", data);
  }

  #pendingMessages: TxMessage[] = [];
  #isSendingMessages = false;
  async sendTxMessages(
    messages: TxMessage[] | undefined,
    sendImmediately: boolean = true,
    indirectly?: boolean,
  ) {
    this.assertIsConnectedAndNotDisconnecting();

    if (messages) {
      this.#pendingMessages.push(...messages);
      logger.log(`appended ${messages.length} messages`);
    }

    if (!sendImmediately) {
      logger.log("not sending immediately - waiting until later");
      return;
    }

    if (this.#isSendingMessages) {
      logger.log("already sending messages - waiting until later");
      return;
    }
    if (this.#pendingMessages.length == 0) {
      logger.log("no pendingMessages");
      return;
    }
    this.#isSendingMessages = true;

    const arrayBuffers: ArrayBuffer[] = [];
    const pendingMessages = this.#pendingMessages.filter((message) => {
      const arrayBuffer = createIdMessage(TxRxMessageIds, message);
      const isDivisble = message.type == "displayContextCommands";
      logger.log({ message, isDivisble });
      if (arrayBuffer.byteLength > this.#getMaxMessageSize(isDivisble)) {
        logger.error(
          `arrayBuffer is too big to send (max ${this.#getMaxMessageSize(isDivisble)}, got ${arrayBuffer.byteLength})`,
          {
            message,
          },
        );
        return false;
      }
      arrayBuffers.push(arrayBuffer);
      return true;
    });
    this.#pendingMessages.length = 0;
    logger.log("sendTxMessages", pendingMessages);

    if (this.mtu) {
      while (arrayBuffers.length > 0) {
        logger.log("remaining arrayBuffers.length", arrayBuffers.length);
        let arrayBufferByteLength = 0;
        let arrayBufferCount = 0;
        arrayBuffers.some((arrayBuffer) => {
          if (
            arrayBufferByteLength + arrayBuffer.byteLength >
            this.#getMaxMessageSize(true)
          ) {
            logger.log(
              `stopping appending arrayBuffers (length ${arrayBuffer.byteLength} too much)`,
            );
            return true;
          }
          logger.log(
            `allowing arrayBuffer with length ${arrayBuffer.byteLength}`,
          );
          arrayBufferCount++;
          arrayBufferByteLength += arrayBuffer.byteLength;
        });
        const arrayBuffersToSend = arrayBuffers.splice(0, arrayBufferCount);
        logger.log({ arrayBufferCount, arrayBuffersToSend });

        const arrayBuffer = concatenateArrayBuffers(...arrayBuffersToSend);
        logger.log("sending arrayBuffer (partitioned)", arrayBuffer);
        await this.sendTxData(arrayBuffer);
      }
    } else {
      const arrayBuffer = concatenateArrayBuffers(...arrayBuffers);
      logger.log("sending arrayBuffer (all)", arrayBuffer);
      await this.sendTxData(arrayBuffer);
    }

    this.#isSendingMessages = false;

    pendingMessages.forEach((pendingMessage) => {
      this.onMessageSent!(pendingMessage, indirectly);
    });
    this.onMessagesSent!(pendingMessages, indirectly);

    this.sendTxMessages(undefined, true, indirectly);
  }

  protected defaultMtu = 23;
  //mtu?: number;
  mtu?: number = this.defaultMtu;
  #getMaxMessageSize(isDivisible?: boolean) {
    if (this.type == "client" && isDivisible) {
      // @ts-expect-error
      logger.assertTypeWithError(this.client!.clientMtu, "number");
      // @ts-expect-error
      return this.client!.mtu;
    }
    return this.mtu! - 3;
  }

  async sendTxData(data: ArrayBuffer) {
    logger.log("sendTxData", data);
  }

  protected parseRxMessage(dataView: DataView<ArrayBuffer>) {
    parseIdMessages(dataView, TxRxMessageIds, this.#onRxMessage.bind(this));
    this.onMessagesReceived!();
  }

  #onRxMessage(messageType: TxRxMessageType, dataView: DataView<ArrayBuffer>) {
    logger.log({ messageType, dataView });
    this.onMessageReceived!(messageType, dataView);
  }

  #timer = new Timer(this.#checkConnection.bind(this), 5000);
  #checkConnection() {
    //console.log("checking connection...");
    if (!this.isConnected) {
      logger.log("timer detected disconnection");
      this.status = "notConnected";
    }
  }

  clear() {
    this.#isSendingMessages = false;
    this.#pendingMessages.length = 0;
  }

  remove() {
    this.clear();

    this.onStatusUpdated = undefined;
    this.onMessageReceived = undefined;
    this.onMessagesReceived = undefined;
  }
}

export default BaseConnectionManager;
