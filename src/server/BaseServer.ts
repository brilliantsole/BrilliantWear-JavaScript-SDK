import { createLogger } from "../utils/Logger.ts";
import {
  ServerTypes,
  type ServerType,
  serverMtus,
  ServerEventTypes,
  type ServerEventType,
} from "./ServerUtils.ts";
import EventDispatcher, { Listenable, EventDispatcherTypes } from "../utils/EventDispatcher.ts";
import {
  parseTransportMessages,
  transportPongMessage,
  TransportMessageType,
  wrapServerMessages,
} from "./TransportUtils.ts";
import {
  createServerMessage,
  ServerMessageTypes,
  DeviceMessage,
  ServerMessage,
  ServerMessageType,
  createDeviceMessage,
  ServerMessageOrMessageType,
  DeviceMessageOrMessageType,
  createMessage,
  getDeviceMessageIds,
  protocolMessage,
  parseProtocolMessage,
  getOutdatedSide,
  describeProtocol,
  describeOwnProtocol,
  ServerProtocol,
  ServerDeviceMessageType,
  DiscoveredDeviceMessageKeys,
  DiscoveredDeviceMessageKey,
  serializeDiscoveredDevice,
  serializeConnectedDevices,
  serializeDeviceKey,
  parseDeviceKey,
  parseConnectedDevices,
  DeviceKey,
} from "./ServerUtils.ts";
import Device from "../Device.ts";
import { BoundDeviceEventListeners, DeviceEventMap, DeviceEventType } from "../DeviceEvents.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../utils/EventUtils.ts";
import {
  enumToDataView,
  parseMessage,
  parseStringFromDataView,
  valueToUInt16DataView,
  valueToUInt32DataView,
} from "../utils/ParseUtils.ts";
import {
  ClientConnectionType,
  ConnectionMessageType,
  ConnectionMessageTypes,
  ConnectionTypes,
  TxMessage,
  TxRxMessageType,
  TxRxMessageIds,
} from "../connection/BaseConnectionManager.ts";
import BaseScanner, {
  BoundScannerEventListeners,
  ScannerEventMap,
} from "../scanner/BaseScanner.ts";
import {
  concatenateArrayBuffers,
  valueToUInt8DataView,
} from "../utils/ArrayBufferUtils.ts";
import DeviceManager, {
  DeviceManagerEventMap,
  BoundDeviceManagerEventListeners,
} from "../DeviceManager.ts";
import DisplayCanvasManager, {
  BoundDisplayCanvasManagerEventListeners,
  DisplayCanvasManagerEventMap,
} from "../actuator/display/DisplayCanvasManager.ts";
import { DeviceInformationTypes } from "../DeviceInformationManager.ts";
import {
  parseSensorConfiguration,
  serializeSensorConfiguration,
} from "../sensor/SensorConfigurationManager.ts";
import {
  parseSensorData,
  SensorType,
  serializeSensorType,
} from "../sensor/SensorDataManager.ts";
import {
  FileTransferCommands,
  FileTransferCommand,
  FileTransferStatuses,
  ExtendedFileConfiguration,
  serializeFileTransferConfiguration,
  FileTypes,
} from "../FileTransferManager.ts";
import { DisplaySpriteSheetFileConfiguration } from "../actuator/display/DisplayManager.ts";
import {
  DisplayContextCommand,
  parseDisplayContextCommands,
  serializeDisplayContextCommands,
  ShowDisplayContextCommandType,
  ShowDisplayContextCommandTypes,
} from "../actuator/display/DisplayContextCommand.ts";
import {
  parseVibrations,
  serializeVibrations,
  Vibration,
} from "../actuator/vibration/VibrationManager.ts";
import { default as PubSubManager } from "../pubSub/PubSubManager.ts";
import { MessageIds, parseIdMessages } from "../utils/MessageIds.ts";
import { DeviceFileRelay, fileTypeRelays, heldBackMessageTypes, ClientDownload } from "./FileRelay.ts";
import { default as NullScanner } from "../scanner/NullScanner.ts";
import { wrapSharedDevicesMessages } from "./TransportUtils.ts";

/** @internal a client of this server's own, for the devices one of its clients shares (see DeviceSharing.ts) */
export interface SharedDevicesClientLike {
  /** the devices it has from the client */
  readonly devices: Readonly<{ [id: string]: Device }>;
  /** server messages from the client (in a "sharedDevicesMessage" frame) */
  _receive(serverMessages: DataView<ArrayBuffer>): void;
  /** asks the client for its devices */
  _start(): void;
  /** the client left: its devices are gone */
  _stop(): void;
}

/** what a client gets before a device's required information (see Device._requiredInformationMessageTypes) */
const DeviceInformationMessageTypes: ConnectionMessageType[] = [
  ...DeviceInformationTypes,
  "batteryLevel",
];

const logger = createLogger("BaseServer", { log: false });

// (server types, their MTUs and events are in ServerUtils.ts: modules BaseServer loads use them too)
export { ServerTypes, type ServerType, serverMtus, ServerEventTypes, type ServerEventType };

export interface BaseServerClient {
  readonly type: ServerType;
}


export interface BaseServerEventMessages<
  ServerClient extends BaseServerClient,
> {
  clientConnected: { client: ServerClient };
  clientNotConnected: { client: ServerClient };
}

export type BaseServerEventDispatcherTypes<
  ServerClient extends BaseServerClient,
> = EventDispatcherTypes<
  BaseServer<ServerClient>,
  ServerEventType,
  BaseServerEventMessages<ServerClient>
>;
export type BaseServerEvent<ServerClient extends BaseServerClient> =
  BaseServerEventDispatcherTypes<ServerClient>["Event"];
export type BaseServerEventMap<ServerClient extends BaseServerClient> =
  BaseServerEventDispatcherTypes<ServerClient>["EventMap"];
export type BaseServerEventListenerMap<ServerClient extends BaseServerClient> =
  BaseServerEventDispatcherTypes<ServerClient>["EventListenerMap"];
export type BaseServerEventDispatcher<ServerClient extends BaseServerClient> =
  BaseServerEventDispatcherTypes<ServerClient>["EventDispatcher"];
export type BoundBaseServerEventListeners<
  ServerClient extends BaseServerClient,
> = BaseServerEventDispatcherTypes<ServerClient>["BoundEventListeners"];

/** the server state a client asks for when it connects */
type StateMessageType = "isScanningAvailable" | "isScanning" | "discoveredDevices" | "connectedDevices";

export interface BaseServerClientContext<
  ServerClient extends BaseServerClient,
> {
  client: ServerClient;
  /** the server messages to send back to the client */
  responseMessages: (ArrayBuffer | undefined)[];
}

export interface BaseServerClientDeviceContext<
  ServerClient extends BaseServerClient,
> {
  client: ServerClient;
  deviceMessages: DeviceMessage[];
  device: Device;
}


abstract class BaseServer<ServerClient extends BaseServerClient> extends Listenable<
  BaseServer<ServerClient>,
  ServerEventType,
  BaseServerEventMessages<ServerClient>
> {
  #scanner!: BaseScanner;
  get scanner() {
    return this.#scanner;
  }
  set scanner(newScanner) {
    if (this.#scanner == newScanner) {
      return;
    }
    if (this.#scanner) {
      logger.log("removing scanner", this.#scanner);
      removeEventListeners(this.#scanner, this.#boundScannerListeners);
    }
    logger.log("assigning scanner", newScanner);
    addEventListeners(newScanner, this.#boundScannerListeners);
    this.#scanner = newScanner;

    this.#broadcastIsScanningAvailable();
    this.#broadcastScannerIsScanning();
    Object.entries(this.scanner.discoveredDevices).forEach(
      ([id, discoveredDevice]) => {
        this.#broadcastDiscoveredDevice(discoveredDevice);
      },
    );
  }

  static type: ServerType;
  abstract readonly type: ServerType;

  protected get baseConstructor() {
    return this.constructor as typeof BaseServer;
  }
  static get clientMtu() {
    return serverMtus[this.type];
  }
  get clientMtu() {
    return this.baseConstructor.clientMtu;
  }

  // CONSTRUCTOR

  // DISPLAY CANVAS MANAGER

  /**
   * @internal a server only for the devices a client shares with its own server (see client.shareDevices): it's not
   * one of ServerManager's servers, and it has no scanner (nothing to scan for or discover)
   */
  protected readonly _isInternal: boolean;
  static #InternalServers = new Set<BaseServer<any>>();

  constructor({ internal = false }: { internal?: boolean } = {}) {
    super(ServerEventTypes);
    this._isInternal = internal;
    if (internal) {
      this.scanner = NullScanner;
      BaseServer.#InternalServers.add(this);
    } else {
      ScannerManager.scanners.forEach((scanner) => this.#onScanner(scanner));
      addEventListeners(ScannerManager, this.#boundScannerManagerListeners);
    }
    addEventListeners(DeviceManager, this.#boundDeviceManagerListeners);
    addEventListeners(
      DisplayCanvasManager,
      this.#boundDisplayCanvasManagerEventListeners,
    );
    // (devices connected before this server was created)
    DeviceManager.availableDevices
      .filter((device) => device.isConnected || device.connectionStatus == "incompatible")
      .forEach((device) => this.#watchDevice(device));

    if (!internal) {
      // @ts-expect-error (ServerManager's, for servers only)
      ServerManager._onServer(this);
    }
  }

  #requiredMessageTypesSentToClients: Map<
    ServerClient,
    Set<ServerMessageOrMessageType>
  > = new Map();
  clients: ServerClient[] = [];

  static #ClearSensorConfigurationsWhenNoClients = true;
  static get ClearSensorConfigurationsWhenNoClients() {
    return this.#ClearSensorConfigurationsWhenNoClients;
  }
  static set ClearSensorConfigurationsWhenNoClients(newValue) {
    logger.assertTypeWithError(newValue, "boolean");
    this.#ClearSensorConfigurationsWhenNoClients = newValue;
  }

  #clearSensorConfigurationsWhenNoClients =
    BaseServer.#ClearSensorConfigurationsWhenNoClients;
  get clearSensorConfigurationsWhenNoClients() {
    return this.#clearSensorConfigurationsWhenNoClients;
  }
  set clearSensorConfigurationsWhenNoClients(newValue) {
    logger.assertTypeWithError(newValue, "boolean");
    this.#clearSensorConfigurationsWhenNoClients = newValue;
  }

  // SERVER LISTENERS

  #onClientConnected(client: ServerClient) {
    if (!this.clients.includes(client)) {
      this.clients.push(client);
    }
    logger.log("#onClientConnected", client);
    logger.log(`currently have ${this.clients.length} clients`);

    this.eventDispatcher.dispatchEvent("clientConnected", { client });
  }
  protected _onClientConnected(client: ServerClient) {
    logger.log("_onClientConnected", client);
    this.#requiredMessageTypesSentToClients.set(client, new Set());
  }
  /** (a transfer the device hasn't started yet - eg a client leaving right after asking - has nothing to cancel) */
  #cancelFileTransfer(device: Device) {
    if (device.fileTransferStatus != "idle") {
      device.cancelFileTransfer();
    }
  }
  /** the server's answers to a client asking for its state - each counts toward the client's required messages */
  #stateMessages: Record<StateMessageType, () => ArrayBuffer> = {
    isScanningAvailable: () => this.#isScanningAvailableMessage,
    isScanning: () => this.#isScanningMessage,
    discoveredDevices: () => this.#discoveredDevicesMessage,
    connectedDevices: () => this.#connectedDevicesMessage,
  };
  /** answers a client's request for some of the server's state, if it may see it (returns whether it was sent) */
  #answer(
    client: ServerClient,
    responseMessages: (ArrayBuffer | undefined)[],
    messageType: StateMessageType,
  ) {
    if (!this.#allowServerToClient(client, messageType)) {
      return false;
    }
    responseMessages.push(this.#stateMessages[messageType]());
    this.#requiredMessageTypesSentToClients.get(client)?.add(messageType);
    return true;
  }
  protected _onClientNotConnected(client: ServerClient) {
    this.#clientProtocols.delete(client);
    this.#canConnectViaBluetoothClients.delete(client);
    this.#sharedDevicesClients.get(client)?._stop();
    this.#sharedDevicesClients.delete(client);
    if (this.clients.includes(client)) {
      this.clients.splice(this.clients.indexOf(client), 1);
    }

    for (const [device, fileRelay] of this.#fileRelays) {
      if (fileRelay.removeClient(client)) {
        logger.log("cancelling the file transfer: its client is gone");
        this.#cancelFileTransfer(device);
      }
    }

    logger.log("_onClientNotConnected");
    logger.log(`currently have ${this.clients.length} clients`);
    this.#onClientsLeft();
    this.eventDispatcher.dispatchEvent("clientNotConnected", { client });
  }

  /** whether one of this server's clients started the scan (stopped when the last client of every server leaves) */
  #didClientStartScan = false;
  /**
   * When the last client of every server (eg the WebSocket and UDP servers together) has left: stops a scan a client
   * started (not one Node started itself), and - with clearSensorConfigurationsWhenNoClients - turns the devices'
   * sensors off, along with the microphone, camera and inferencing clients may have started.
   */
  #onClientsLeft() {
    if (this._isInternal) {
      // (the server the devices are shared with left: the page's own use of them goes on)
      return;
    }
    const servers = [...(ServerManager.servers as BaseServer<any>[]), ...BaseServer.#InternalServers];
    if ([this, ...servers].some((server) => server.clients.length > 0)) {
      return;
    }
    if ([this, ...servers].some((server) => server.#didClientStartScan)) {
      logger.log("no clients left: stopping the scan they started");
      [this, ...servers].forEach((server) => (server.#didClientStartScan = false));
      if (this.scanner?.isScanning) {
        this.scanner.stopScan();
      }
    }
    if (!this.clearSensorConfigurationsWhenNoClients) {
      return;
    }
    DeviceManager.connectedDevices.forEach((device) => {
      device.clearSensorConfiguration();
      device.setTfliteInferencingEnabled(false);
      if (device.hasMicrophone && (device.microphoneStatus == "streaming" || device.microphoneStatus == "vad")) {
        device.stopMicrophone().catch((error) => logger.error(error));
      }
      if (device.hasCamera && (device.cameraStatus == "focusing" || device.cameraStatus == "takingPicture")) {
        device.stopCamera().catch((error) => logger.error(error));
      }
    });
  }

  // TRANSPORT
  // Each server (WebSocket, UDP, window, broadcast) only carries bytes: everything here deals in server messages, which
  // are wrapped in the transport frame (see TransportUtils) just before they're sent, and unwrapped as they arrive

  /** sends bytes (transport frames) to the client, however this server reaches it: false if they weren't sent */
  protected _sendTransportToClient(client: ServerClient, arrayBuffer: ArrayBuffer): boolean {
    logger.error("_sendTransportToClient isn't implemented", client, arrayBuffer);
    return false;
  }

  /**
   * a frame other than a server message (eg "ping"), returning any frame to send back. By default a ping gets a pong;
   * a server overrides this for its own frames (eg UDP's "setRemoteReceivePort")
   */
  protected _onTransportMessage(
    client: ServerClient,
    messageType: TransportMessageType,
    dataView: DataView<ArrayBuffer>,
  ): ArrayBuffer | undefined {
    switch (messageType) {
      case "ping":
        return transportPongMessage;
      case "pong":
        return;
      default:
        logger.log(`ignoring "${messageType}" frame`);
        return;
    }
  }

  /** a packet from the client: its frames are handled, and the replies sent back together */
  protected _receiveFromClient(client: ServerClient, dataView: DataView<ArrayBuffer>) {
    logger.log("_receiveFromClient", client, dataView);
    const transportReplies: ArrayBuffer[] = [];
    const responseMessages: ArrayBuffer[] = [];
    parseTransportMessages(dataView, (messageType, _dataView) => {
      if (messageType == "serverMessage") {
        const clientContext = this.parseClientMessage(client, _dataView);
        clientContext?.responseMessages.forEach((message) => message && responseMessages.push(message));
      } else if (messageType == "sharedDevicesMessage") {
        this.#onSharedDevicesMessage(client, _dataView);
      } else {
        const reply = this._onTransportMessage(client, messageType, _dataView);
        reply && transportReplies.push(reply);
      }
    });
    if (!this.#allowServerToClient(client)) {
      return;
    }
    const reply = concatenateArrayBuffers(
      ...transportReplies,
      wrapServerMessages(this.#withoutOwnSharedDevices(client, concatenateArrayBuffers(responseMessages))),
    );
    if (reply.byteLength > 0 && this._sendTransportToClient(client, reply)) {
      this._onSendToClient(client);
    }
  }

  // CLIENT MESSAGING
  /** @internal (for the SDK's own classes) sends server messages to the client */
  _sendToClient(client: ServerClient, serverMessages: ArrayBuffer) {
    serverMessages = this.#withoutOwnSharedDevices(client, serverMessages);
    if (serverMessages.byteLength == 0 || !this.#allowServerToClient(client)) {
      return false;
    }
    const didSend = this._sendTransportToClient(client, wrapServerMessages(serverMessages));
    if (didSend) {
      this._onSendToClient(client);
    }
    return didSend;
  }
  protected _onSendToClient(client: ServerClient) {
    logger.log("_onSendToClient", client);
    if (!this.clients.includes(client)) {
      const didSendRequiredMessageTypes = BaseClient.RequiredMessageTypes.every(
        (messageType) =>
          this.#requiredMessageTypesSentToClients.get(client)!.has(messageType),
      );
      logger.log(
        { didSendRequiredMessageTypes },
        this.#requiredMessageTypesSentToClients.get(client),
      );
      if (didSendRequiredMessageTypes) {
        this.#onClientConnected(client);
      }
    }
  }

  /** sends server messages to the connected clients (all of them by default) */
  broadcast(
    arrayBuffer: ArrayBuffer,
    clients: ServerClient[] = this.clients,
    excludeClients?: ServerClient[],
  ) {
    logger.log("broadcasting", arrayBuffer);
    if (excludeClients) {
      clients = clients.filter((client) => !excludeClients.includes(client));
    }
    clients
      .filter((client) => this.clients.includes(client))
      .forEach((client) => {
        this._sendToClient(client, arrayBuffer);
      });
  }

  // DEVICES CLIENTS SHARE (see client.shareDevices and DeviceSharing.ts)
  static #DefaultAcceptsSharedDevices = false;
  /** the default acceptsSharedDevices for new servers */
  static get DefaultAcceptsSharedDevices() {
    return this.#DefaultAcceptsSharedDevices;
  }
  static set DefaultAcceptsSharedDevices(newValue) {
    logger.assertTypeWithError(newValue, "boolean");
    this.#DefaultAcceptsSharedDevices = newValue;
  }
  #acceptsSharedDevices = BaseServer.#DefaultAcceptsSharedDevices;
  /**
   * Whether this server takes the devices its clients share (see client.shareDevices): they're then devices of this
   * page (in DeviceManager, like a client's), and shared with its other clients. Off by default
   */
  get acceptsSharedDevices() {
    return this.#acceptsSharedDevices;
  }
  set acceptsSharedDevices(newValue) {
    logger.assertTypeWithError(newValue, "boolean");
    this.#acceptsSharedDevices = newValue;
    if (!newValue) {
      this.#sharedDevicesClients.forEach((sharedDevicesClient) => sharedDevicesClient._stop());
      this.#sharedDevicesClients.clear();
    }
  }
  /** @internal (set by DeviceSharing.ts) */
  static _CreateSharedDevicesClient?: (server: BaseServer<any>, client: any) => SharedDevicesClientLike;
  #sharedDevicesClients = new Map<ServerClient, SharedDevicesClientLike>();
  #onSharedDevicesMessage(client: ServerClient, dataView: DataView<ArrayBuffer>) {
    if (!this.acceptsSharedDevices || !BaseServer._CreateSharedDevicesClient) {
      logger.log("not taking devices from clients (see acceptsSharedDevices)");
      return;
    }
    let sharedDevicesClient = this.#sharedDevicesClients.get(client);
    if (!sharedDevicesClient) {
      logger.log("a client shares its devices", client);
      sharedDevicesClient = BaseServer._CreateSharedDevicesClient(this, client);
      this.#sharedDevicesClients.set(client, sharedDevicesClient);
      sharedDevicesClient._start();
    }
    if (dataView.byteLength > 0) {
      sharedDevicesClient._receive(dataView);
    }
  }
  /** @internal (for the SDK's own classes) server messages to a client, for the devices it shares */
  _sendSharedDevicesMessagesToClient(client: ServerClient, serverMessages: ArrayBuffer) {
    if (serverMessages.byteLength == 0) {
      return false;
    }
    return this._sendTransportToClient(client, wrapSharedDevicesMessages(serverMessages));
  }
  /** a client doesn't get back the devices it shares */
  #withoutOwnSharedDevices(client: ServerClient, serverMessages: ArrayBuffer) {
    const sharedDevicesClient = this.#sharedDevicesClients.get(client);
    const devices = sharedDevicesClient ? Object.values(sharedDevicesClient.devices) : [];
    if (devices.length == 0 || serverMessages.byteLength == 0) {
      return serverMessages;
    }
    const deviceKeys = new Set(devices.map((device) => this.#deviceKeyOf(device)));
    const keptMessages: ArrayBuffer[] = [];
    parseMessage(
      new DataView(serverMessages),
      ServerMessageTypes,
      (messageType, dataView) => {
        switch (messageType) {
          case "deviceMessage": {
            const { deviceKey } = parseDeviceKey(dataView);
            if (deviceKey != undefined && deviceKeys.has(deviceKey)) {
              return;
            }
            break;
          }
          case "connectedDevices": {
            const entries = parseConnectedDevices(dataView).filter(({ deviceKey }) => !deviceKeys.has(deviceKey));
            keptMessages.push(createServerMessage({ type: messageType, data: serializeConnectedDevices(entries) }));
            return;
          }
        }
        keptMessages.push(createServerMessage({ type: messageType, data: dataView }));
      },
      undefined,
      true,
    );
    return concatenateArrayBuffers(...keptMessages);
  }

  // SCANNER
  #boundScannerListeners: BoundScannerEventListeners = {
    isScanningAvailable: this.#onScannerIsAvailable.bind(this),
    isScanning: this.#onScannerIsScanning.bind(this),
    discoveredDevice: this.#onScannerDiscoveredDevice.bind(this),
    discoveredDeviceUpdate: this.#onScannerDiscoveredDeviceUpdate.bind(this),
    expiredDiscoveredDevice: this.#onExpiredDiscoveredDevice.bind(this),
  };

  #onScannerIsAvailable(event: ScannerEventMap["isScanningAvailable"]) {
    this.#broadcastIsScanningAvailable();
  }
  #broadcastIsScanningAvailable() {
    this.broadcast(
      this.#isScanningAvailableMessage,
      this.#filterServerToClients("isScanningAvailable"),
    );
  }
  get #isScanningAvailableMessage() {
    return createServerMessage({
      type: "isScanningAvailable",
      data: this.scanner.isScanningAvailable,
    });
  }

  #onScannerIsScanning(event: ScannerEventMap["isScanning"]) {
    if (!this.scanner.isScanning) {
      this.#didClientStartScan = false;
    }
    this.#broadcastScannerIsScanning();
  }
  #broadcastScannerIsScanning() {
    this.broadcast(
      this.#isScanningMessage,
      this.#filterServerToClients("isScanning"),
    );
  }
  get #isScanningMessage() {
    return createServerMessage({
      type: "isScanning",
      data: this.scanner.isScanning,
    });
  }

  #onScannerDiscoveredDevice(event: ScannerEventMap["discoveredDevice"]) {
    const { discoveredDevice } = event.message;
    logger.log("#onScannerDiscoveredDevice", discoveredDevice);
    this.#broadcastDiscoveredDevice(discoveredDevice);
  }
  #onScannerDiscoveredDeviceUpdate(
    event: ScannerEventMap["discoveredDeviceUpdate"],
  ) {
    const { discoveredDevice, keys } = event.message;
    logger.log("#onScannerDiscoveredDeviceUpdate", discoveredDevice, keys);
    // (only what changed: the clients have the rest)
    const messageKeys = DiscoveredDeviceMessageKeys.filter((key) => keys.includes(key));
    if (messageKeys.length == 0) {
      return;
    }
    this.#broadcastDiscoveredDevice(discoveredDevice, messageKeys);
  }
  #broadcastDiscoveredDevice(discoveredDevice: DiscoveredDevice, keys?: readonly DiscoveredDeviceMessageKey[]) {
    logger.log("#broadcastDiscoveredDevice", discoveredDevice);
    this.broadcast(
      this.#createDiscoveredDeviceMessage(discoveredDevice, keys),
      this.#filterServerToClients("discoveredDevice"),
    );
  }

  /** all its values, or only the given ones (an update) */
  #createDiscoveredDeviceMessage(discoveredDevice: DiscoveredDevice, keys?: readonly DiscoveredDeviceMessageKey[]) {
    return createServerMessage({
      type: "discoveredDevice",
      data: serializeDiscoveredDevice(this.#getDeviceKey(discoveredDevice.bluetoothId), discoveredDevice.toJSON(), keys),
    });
  }

  #onExpiredDiscoveredDevice(
    event: ScannerEventMap["expiredDiscoveredDevice"],
  ) {
    const { discoveredDevice } = event.message;
    logger.log("expired", discoveredDevice);
    this.broadcast(
      this.#createExpiredDiscoveredDeviceMessage(discoveredDevice),
      this.#filterServerToClients("discoveredDevice"),
    );
  }
  #createExpiredDiscoveredDeviceMessage(discoveredDevice: DiscoveredDevice) {
    const message = createServerMessage({
      type: "expiredDiscoveredDevice",
      data: serializeDeviceKey(this.#getDeviceKey(discoveredDevice.bluetoothId)),
    });
    // (its key is free again, unless the device is still shared)
    if (!this.#findSharedDevice(discoveredDevice.bluetoothId)) {
      this.#releaseDeviceKey(discoveredDevice.bluetoothId);
    }
    return message;
  }

  // DEVICE KEYS (see DeviceKey)
  /**
   * A device's identity on this server: its bluetoothId (so a discovered device and the Device it becomes have the same
   * key) or, for a device without one (eg reached over Wi-Fi), the Device itself
   */
  #deviceIdentity(device: Device): string | Device {
    // (a device from a server or a sharing client: its bluetoothId may be the same as another's, eg the same device
    // connected by two pages of a site)
    if (device.connectionType == "client") {
      return device;
    }
    return device.bluetoothId || device;
  }
  #deviceKeys = new Map<string | Device, DeviceKey>();
  #deviceKeyIdentities = new Map<DeviceKey, string | Device>();
  #nextDeviceKey = 0;
  #getDeviceKey(identity: string | Device): DeviceKey {
    let deviceKey = this.#deviceKeys.get(identity);
    if (deviceKey != undefined) {
      return deviceKey;
    }
    // (the next free one: keys of expired devices are reused once the numbers wrap around)
    for (let offset = 0; offset <= 0xffff; offset++) {
      const candidate = (this.#nextDeviceKey + offset) & 0xffff;
      if (!this.#deviceKeyIdentities.has(candidate)) {
        deviceKey = candidate;
        break;
      }
    }
    logger.assertWithError(deviceKey != undefined, "no device keys left");
    this.#nextDeviceKey = (deviceKey! + 1) & 0xffff;
    this.#deviceKeys.set(identity, deviceKey!);
    this.#deviceKeyIdentities.set(deviceKey!, identity);
    return deviceKey!;
  }
  #deviceKeyOf(device: Device) {
    return this.#getDeviceKey(this.#deviceIdentity(device));
  }
  #releaseDeviceKey(identity: string | Device) {
    const deviceKey = this.#deviceKeys.get(identity);
    if (deviceKey == undefined) {
      return;
    }
    this.#deviceKeys.delete(identity);
    this.#deviceKeyIdentities.delete(deviceKey);
  }
  /** the device a key refers to, among the available ones */
  #findAvailableDeviceByKey(deviceKey: DeviceKey) {
    const identity = this.#deviceKeyIdentities.get(deviceKey);
    if (identity == undefined) {
      return;
    }
    return DeviceManager.availableDevices.find(
      (device) => this.#deviceIdentity(device) == identity,
    );
  }
  #findSharedDeviceByKey(deviceKey: DeviceKey) {
    const device = this.#findAvailableDeviceByKey(deviceKey);
    return device && this.#isSharedDevice(device) ? device : undefined;
  }

  // SHARED DEVICES
  // the devices clients see: connected ones, and incompatible ones (reached, but using another protocol version), so
  // clients can update their firmware
  #isSharedDevice(device: Device) {
    return (device.isConnected || device.connectionStatus == "incompatible") && this._shouldShareDevice(device);
  }
  /** whether clients see this device when it's connected (every device, but eg not another client's: see DeviceSharing.ts) */
  protected _shouldShareDevice(device: Device) {
    return true;
  }
  /** @internal after _shouldShareDevice changed: clients are told about the devices they now see, or no longer see */
  protected _onSharedDevicesChanged() {
    DeviceManager.availableDevices.forEach((device) => {
      this.broadcast(
        this.#createDeviceIsConnectedMessage(device),
        this.#allowDeviceToClients(device, "isConnected"),
      );
    });
  }
  get #sharedDevices() {
    return DeviceManager.availableDevices.filter((device) =>
      this.#isSharedDevice(device),
    );
  }
  #findSharedDevice(bluetoothId: string) {
    return this.#sharedDevices.find(
      (device) => device.bluetoothId == bluetoothId,
    );
  }

  get #discoveredDevicesMessage() {
    const serverMessages: ServerMessage[] = this.scanner.discoveredDevicesArray
      .filter((discoveredDevice) => {
        const existingConnectedDevice = this.#findSharedDevice(
          discoveredDevice.bluetoothId,
        );
        return !existingConnectedDevice;
      })
      .map((discoveredDevice) => {
        return {
          type: "discoveredDevice",
          data: serializeDiscoveredDevice(this.#getDeviceKey(discoveredDevice.bluetoothId), discoveredDevice.toJSON()),
        };
      });
    return createServerMessage(...serverMessages);
  }

  get #connectedDevicesMessage() {
    return this.#createConnectedDevicesMessage(this.#sharedDevices);
  }
  #createConnectedDevicesMessage(devices: Device[]) {
    return createServerMessage({
      type: "connectedDevices",
      data: serializeConnectedDevices(
        devices.map((device) => ({ deviceKey: this.#deviceKeyOf(device), bluetoothId: device.bluetoothId ?? "" })),
      ),
    });
  }

  /** per device, the clients that got the start of a sensor data update split over several messages */
  #openSensorDataUpdates = new WeakMap<Device, Set<ServerClient>>();
  #clientsWithOpenSensorDataUpdates(device: Device) {
    let clients = this.#openSensorDataUpdates.get(device);
    if (!clients) {
      clients = new Set();
      this.#openSensorDataUpdates.set(device, clients);
    }
    return clients;
  }

  // DEVICE LISTENERS
  #boundDeviceListeners: BoundDeviceEventListeners = {
    connectionMessage: this.#onDeviceConnectionMessage.bind(this),
    displayContextCommands: this.#onDeviceDisplayContextCommands.bind(this),
    fileTransferComplete: this.#onDeviceFileTransferComplete.bind(this),
    fileTransferStatus: this.#onDeviceFileTransferStatus.bind(this),
  };

  // FILES (see FileRelay.ts)
  /** each device's files and transfers with the clients */
  #fileRelays: Map<Device, DeviceFileRelay<ServerClient>> = new Map();
  #fileRelay(device: Device) {
    let fileRelay = this.#fileRelays.get(device);
    if (!fileRelay) {
      fileRelay = new DeviceFileRelay(device);
      this.#fileRelays.set(device, fileRelay);
    }
    // the files the device already has that this server didn't see go to it (eg uploaded before this server existed,
    // or before a page shared the device): kept for the clients too
    for (const fileConfiguration of device._fileTransferManager.fileConfigurations) {
      if (
        !fileConfiguration.removed &&
        fileTypeRelays[fileConfiguration.fileType]?.catchUp &&
        !fileRelay.hasFile(fileConfiguration)
      ) {
        fileRelay.addFile(fileConfiguration);
      }
    }
    return fileRelay;
  }
  /** whether the server is sending one of the device's files to the client (any device's, without one) */
  #isClientBusyReceivingFileFromSelf(client: ServerClient, device?: Device) {
    const fileRelays = device ? [this.#fileRelays.get(device)] : [...this.#fileRelays.values()];
    return fileRelays.some((fileRelay) => fileRelay?.currentDownload(client));
  }
  #isBusyTransferringFile(device?: Device, client?: ServerClient) {
    if (device) {
      // self => device
      if (device._fileTransferManager.pendingBufferWithHeader) {
        return true;
      }
      if (device.fileTransferStatus != "idle") {
        return true;
      }
      if (device.displayManager.displayCanvas?.isSettingDevice) {
        return true;
      }

      // a client uploading (to the device, or to the server when the device already has the file)
      if (this.#fileRelays.get(device)?.upload) {
        return true;
      }
    }

    // client <= self (self already uploaded it)
    if (client) {
      if (this.#isClientBusyReceivingFileFromSelf(client, device)) {
        return true;
      }
    }

    return false;
  }
  #createDeviceMessage(
    device: Device,
    messageType: ServerDeviceMessageType,
    dataView?: DataView,
  ): DeviceMessage {
    switch (messageType) {
      case "cameraData":
        return {
          type: "cameraData",
          // @ts-expect-error
          data: dataView ?? device._cameraManager.buildCameraMetaData(),
        };
        break;
      case "getSensorConfiguration":
        // (built from the device's current configuration: its "setSensorConfiguration" replies only have the sensors
        // they were sent, so its last "getSensorConfiguration" message may be out of date)
        return {
          type: "getSensorConfiguration",
          data:
            dataView ??
            serializeSensorConfiguration(
              device.sensorConfiguration,
              device.sensorTypes,
            ),
        };
      case "displayContextCommands":
        return {
          type: "displayContextCommands",
          data:
            dataView ??
            new DataView(
              serializeDisplayContextCommands(device.displayManager, [
                ...device.displayManager.serializeColors(),
                ...device.displayManager.serializeOpacities(),
                ...device.displayManager.serializeContextState(),
              ]),
            ),
        };
        break;
      default:
        if (
          ConnectionMessageTypes.includes(messageType as ConnectionMessageType)
        ) {
          const connectionMessageType = messageType as ConnectionMessageType;
          logger.assertWithError(
            dataView ||
              device.latestConnectionMessages.has(connectionMessageType),
            `device doesn't have dataView for messageType "${messageType}"`,
          );
          // (settings and information are built from the device's current state: see _getLatestConnectionMessage)
          dataView =
            dataView ?? device._getLatestConnectionMessage(connectionMessageType);
        }

        return {
          type: messageType as ServerDeviceMessageType,
          data: dataView,
        };
    }
  }

  #onDeviceConnectionMessage(deviceEvent: DeviceEventMap["connectionMessage"]) {
    if (this.clients.length == 0 || !this._shouldShareDevice(deviceEvent.target)) {
      return;
    }
    const { target: device, message: deviceConnectionMessage } = deviceEvent;
    logger.log("onDeviceConnectionMessage", deviceConnectionMessage);

    if (!this.#isSharedDevice(device)) {
      logger.log("device isn't connected");
      return;
    }

    const { messageType, dataView } = deviceConnectionMessage;

    const deviceMessages: DeviceMessage[] = [];

    // (what the device says about a file - eg a sprite sheet's index - waits until the clients have the file: it's sent
    // with it. See FileRelay.ts's heldBackMessageTypes)
    if (heldBackMessageTypes.has(messageType)) {
      // (only the clients that have the file get it now - the client that uploaded it; the others get it with the file.
      // Otherwise a client waiting to upload its own would take it as its own)
      const fileConfiguration =
        device._fileTransferManager.getCurrentFileConfiguration();
      const fileRelay = this.#fileRelay(device);
      const clientsWithFile = fileConfiguration
        ? this.clients.filter((client) => fileRelay.download(fileConfiguration, client)?.sent)
        : [];
      logger.log(`"${messageType}" goes to the clients with the file`, clientsWithFile);
      if (clientsWithFile.length > 0) {
        const deviceMessage = this.#createDeviceMessage(device, messageType, dataView);
        clientsWithFile.forEach((client) => {
          if (this.#allowDeviceToClient(device, client, deviceMessage)) {
            this._sendToClient(client, this.#createDeviceServerMessage(device, deviceMessage));
          }
        });
      }
      const { awaitingAfterMessages } = fileRelay;
      if (awaitingAfterMessages?.messageTypes.delete(messageType) && awaitingAfterMessages.messageTypes.size == 0) {
        this.#onAfterMessages(device);
      }
      return;
    }

    switch (messageType) {
      case "sensorData":
        if (!ServerManager.deviceSensorDataToClientGuardManager.isEmpty) {
          const clientSensorDataMessageMap: Map<ServerClient, ArrayBuffer[]> =
            new Map();

          // ([timestamp u16][continues u8]: the same header for each client)
          const headerArrayBuffer = dataView.buffer.slice(dataView.byteOffset, dataView.byteOffset + 3);
          // (the clients the general device-to-client guards let have sensor data, then each sensor type's guards)
          const allowedClients = this.#allowDeviceToClients(device, { type: "sensorData", data: dataView });
          const sensorDataContext = parseSensorData(
            dataView,
            (sensorType, sensorDataView) => {
              allowedClients.forEach((client) => {
                if (
                  this.#allowDeviceSensorDataToClient(
                    device,
                    client,
                    sensorType,
                    sensorDataView,
                  )
                ) {
                  if (!clientSensorDataMessageMap.has(client)) {
                    clientSensorDataMessageMap.set(client, []);
                  }
                  clientSensorDataMessageMap.get(client)!.push(
                    // ([sensorType][length u8][data], as the device sent it)
                    concatenateArrayBuffers(
                      Uint8Array.from([...serializeSensorType(sensorType), sensorDataView.byteLength]),
                      sensorDataView,
                    ),
                  );
                }
              });
            },
          );

          // an update the device splits into several messages: a client that got part of it also gets its last
          // message, even with none of its sensor types (so the client knows the update is complete)
          const clientsWithOpenUpdates = this.#clientsWithOpenSensorDataUpdates(device);
          if (sensorDataContext.continues) {
            clientSensorDataMessageMap.forEach((_, client) => clientsWithOpenUpdates.add(client));
          } else {
            clientsWithOpenUpdates.forEach((client) => {
              if (!clientSensorDataMessageMap.has(client) && allowedClients.includes(client)) {
                clientSensorDataMessageMap.set(client, []);
              }
            });
            clientsWithOpenUpdates.clear();
          }

          clientSensorDataMessageMap.forEach((data, client) => {
            const dataView = new DataView(
              concatenateArrayBuffers(headerArrayBuffer, ...data),
            );
            const deviceMessage = this.#createDeviceMessage(
              device,
              "sensorData",
              dataView,
            );

            this._sendToClient(
              client,
              this.#createDeviceServerMessage(device, deviceMessage),
            );
          });
          return;
        }
        break;
      case "fileTransferStatus":
        if (this.#onUploadFileTransferStatus(device, dataView) == "handled") {
          return;
        }
        break;
      case "setFileTransferConfiguration":
      case "setDisplaySpriteSheetName":
        {
          // (the device's answer to the settings of the upload it's been asked for: only that client's business)
          const clientRequestingSend =
            this.#fileRelay(device).uploader("requesting");
          if (clientRequestingSend) {
            logger.log(
              "sending fileTransfer metadata response to clientRequestingSend",
            );
            const deviceMessage = this.#createDeviceMessage(
              device,
              messageType,
              dataView,
            );
            this._sendToClient(
              clientRequestingSend,
              this.#createDeviceServerMessage(device, deviceMessage),
            );
          } else {
            logger.log(
              `no client to send fileTransfer metadata "${messageType}" response to`,
            );
          }
          return;
        }
        break;
      case "fileBytesTransferred":
      case "getFileBlock":
      case "getFileTransferConfiguration":
        logger.log(`skipping messageType "${messageType}"`);
        return;
        break;
      default:
        break;
    }

    const deviceMessage = this.#createDeviceMessage(
      device,
      messageType,
      dataView,
    );
    deviceMessages.unshift(deviceMessage);

    const allowedClients = this.#allowDeviceToClients(device, deviceMessage);
    if (messageType == "cameraData") {
      // the camera sends a picture's header and footer once, and later pictures reuse them: a client the guards kept
      // some camera data from may have missed them, so it gets them before the next camera data it's allowed
      let missedCameraMetaData = this.#clientsMissingCameraMetaData.get(device);
      if (!missedCameraMetaData) {
        missedCameraMetaData = new WeakSet();
        this.#clientsMissingCameraMetaData.set(device, missedCameraMetaData);
      }
      this.clients.forEach((client) => {
        if (!allowedClients.includes(client)) {
          missedCameraMetaData.add(client);
        }
      });
      const catchingUpClients = allowedClients.filter((client) => missedCameraMetaData.has(client));
      catchingUpClients.forEach((client) => {
        missedCameraMetaData.delete(client);
        this._sendToClient(
          client,
          this.#createDeviceServerMessage(device, this.#createDeviceMessage(device, "cameraData"), ...deviceMessages),
        );
      });
      this.broadcast(
        this.#createDeviceServerMessage(device, ...deviceMessages),
        allowedClients.filter((client) => !catchingUpClients.includes(client)),
      );
      return;
    }

    this.broadcast(this.#createDeviceServerMessage(device, ...deviceMessages), allowedClients);
  }
  /** (see "cameraData" above) */
  #clientsMissingCameraMetaData = new WeakMap<Device, WeakSet<ServerClient>>();
  /**
   * The device's file transfer status, while a client is uploading through the server: the device is taking the file
   * ("sending": the upload goes on to it), or already has it ("idle": the server takes it instead, unless it has a copy
   * already). Returns "handled" when the status isn't relayed as it is
   */
  #onUploadFileTransferStatus(device: Device, dataView: DataView<ArrayBuffer>) {
    const fileRelay = this.#fileRelay(device);
    const fileTransferStatus = FileTransferStatuses[dataView.getUint8(0)];
    logger.assertEnumWithError(FileTransferStatuses, fileTransferStatus);
    logger.log("upload fileTransferStatus", fileTransferStatus, fileRelay.upload);

    const requestingClient = fileRelay.uploader("requesting");
    if (requestingClient) {
      fileRelay.setUploadStage("toDevice");
      switch (fileTransferStatus) {
        case "sending":
          logger.log(`the device takes the file: "sending" goes to the uploading client only`);
          this._sendToClient(
            requestingClient,
            this.#createDeviceServerMessage(
              device,
              this.#createDeviceMessage(device, "fileTransferStatus", dataView),
            ),
          );
          return "handled";
        case "idle":
          if (device._fileTransferManager.getCurrentFileConfiguration()) {
            logger.log("the device and the server already have the file: the upload is done");
            fileRelay.endUpload();
            const fileConfiguration = this.#appendClientSentFileConfigurations(device, requestingClient);
            this.#awaitAfterMessages(device, requestingClient, fileConfiguration!);
            return;
          }
          logger.log("the device already has the file, but the server doesn't: the client sends it to the server");
          fileRelay.setUploadStage("toServer");
          device._onRemoteConnectionMessageSent(
            "fileTransferStatus",
            enumToDataView(FileTransferStatuses, "sending"),
            false,
          );
          // (bigger blocks while it's sent to the server, which isn't limited by the device's mtu)
          this._sendToClient(
            requestingClient,
            this.#createDeviceServerMessage(
              device,
              this.#createDeviceMessage(device, "getMtu", valueToUInt16DataView(this.clientMtu, true)),
              this.#createDeviceMessage(
                device,
                "fileTransferStatus",
                enumToDataView(FileTransferStatuses, "sending"),
              ),
            ),
          );
          return "handled";
      }
      return;
    }
    if (fileRelay.uploader("toServer")) {
      logger.log("the file is going to the server: the device's status isn't relayed");
      return "handled";
    }
    const uploadingClient = fileRelay.uploader("toDevice");
    if (uploadingClient) {
      if (fileTransferStatus == "idle") {
        logger.log("the client is done sending the file to the device (or cancelled)");
        fileRelay.endUpload();
        const fileConfiguration = device._fileTransferManager.getCurrentFileConfiguration();
        const didUpload = Boolean(
          fileConfiguration && fileRelay.download(fileConfiguration, uploadingClient)?.sent,
        );
        // (like "sending", only the uploading client hears it: the others' own transfers aren't theirs)
        this._sendToClient(
          uploadingClient,
          this.#createDeviceServerMessage(
            device,
            this.#createDeviceMessage(device, "fileTransferStatus", dataView),
          ),
        );
        if (didUpload) {
          this.#awaitAfterMessages(device, uploadingClient, fileConfiguration!);
        } else {
          queueMicrotask(() => this.#onDoneTransferringFile(device));
        }
        return "handled";
      }
      logger.error(`unexpected fileTransferStatus "${fileTransferStatus}" while a client uploads to the device`);
      return "handled";
    }
    logger.log("the file is sent to the device directly: the status isn't relayed");
    return "handled";
  }
  #onDeviceDisplayContextCommands(
    deviceEvent: DeviceEventMap["displayContextCommands"],
  ) {
    if (this.clients.length == 0) {
      return;
    }

    const { target: device, message } = deviceEvent;
    const { displayContextCommands } = message;
    logger.log("onDeviceDisplayContextCommands", displayContextCommands);
    if (!device.isConnected || !this._shouldShareDevice(device)) {
      return;
    }
    const createDeviceMessage = (commands: typeof displayContextCommands) =>
      this.#createDeviceMessage(
        device,
        "displayContextCommands",
        new DataView(serializeDisplayContextCommands(device.displayManager, commands)),
      );
    // (this server's clients the device-to-client guards let have them - each server sends to its own clients)
    const deviceMessage = createDeviceMessage(displayContextCommands);
    const clients = this.#allowDeviceToClients(device, deviceMessage);
    if (ServerManager.deviceDisplayContextCommandToClientGuardManager.isEmpty) {
      this.broadcast(this.#createDeviceServerMessage(device, deviceMessage), clients);
      return;
    }
    // (each client gets the commands its guards allow)
    clients.forEach((client) => {
      const allowedCommands = displayContextCommands.filter((displayContextCommand) =>
        this.#allowDeviceDisplayContextCommandToClient(device, client, displayContextCommand),
      );
      if (allowedCommands.length > 0) {
        this._sendToClient(client, this.#createDeviceServerMessage(device, createDeviceMessage(allowedCommands)));
      }
    });
  }
  #onDeviceFileTransferStatus(
    deviceEvent: DeviceEventMap["fileTransferStatus"],
  ) {
    if (this.clients.length == 0) {
      return;
    }
    const { target: device, message } = deviceEvent;
    const { fileTransferStatus, fileType } = message;

    logger.log("#onDeviceFileTransferStatus", device, {
      fileTransferStatus,
      fileType,
    });

    if (fileTransferStatus == "idle" && fileType == "cameraImage") {
      this.#onDoneTransferringFile(device);
    }
  }
  #onDeviceFileTransferComplete(
    deviceEvent: DeviceEventMap["fileTransferComplete"],
  ) {
    const { target: device, message } = deviceEvent;
    logger.log("#onDeviceFileTransferComplete", message);
    if (!device.isConnected) {
      logger.warn("device isn't connected");
      return;
    }

    const { fileConfiguration } = message;
    // (kept for clients that join later, even with none now - replacing the one of its kind it replaced on the device)
    this.#fileRelay(device).addFile(fileConfiguration);
    if (this.clients.length == 0) {
      return;
    }

    this.clients.forEach((client) => {
      if (
        this.#allowDeviceFileToClientGuardManager(
          device,
          client,
          fileConfiguration,
        )
      ) {
        this.#sendDeviceFileConfigurationToClient(
          device,
          fileConfiguration,
          client,
        );
      }
    });
  }

  // STATIC DISPLAY CANVAS MANAGER LISTENERS
  #boundDisplayCanvasManagerEventListeners: BoundDisplayCanvasManagerEventListeners =
    {
      displayCanvasDeviceConnected:
        this.#onDisplayCanvasDeviceConnected.bind(this),
    };
  #onDisplayCanvasDeviceConnected(
    staticDisplayCanvasEvent: DisplayCanvasManagerEventMap["displayCanvasDeviceConnected"],
  ) {
    const { device } = staticDisplayCanvasEvent.message;
    logger.log(
      "#onDisplayCanvasDeviceConnected",
      staticDisplayCanvasEvent,
    );
    this.#onDoneTransferringFile(device, undefined);
  }

  // STATIC SCANNER LISTENERS
  #boundScannerManagerListeners: BoundScannerManagerEventListeners = {
    scanner: this.#onScannerManagerScanner.bind(this),
  };
  #onScannerManagerScanner(scannerEvent: ScannerManagerEventMap["scanner"]) {
    const { scanner } = scannerEvent.message;
    logger.log("#onScannerManagerScanner", scanner);
    this.#onScanner(scanner);
  }
  #onScanner(scanner: ScannerLike) {
    logger.log("#onScanner", scanner);
    if (!scanner.isClient) {
      if (!this.scanner || this.#scanner.connectionType == "none")
        this.scanner = scanner;
    }
  }

  // STATIC DEVICE LISTENERS
  #boundDeviceManagerListeners: BoundDeviceManagerEventListeners = {
    deviceConnected: this.#onDeviceConnected.bind(this),
    deviceIncompatible: this.#onDeviceIncompatible.bind(this),
    deviceNotConnected: this.#onDeviceNotConnected.bind(this),
    deviceIsConnected: this.#onDeviceIsConnected.bind(this),
    canConnectViaBluetooth: this.#onCanConnectViaBluetooth.bind(this),
  };

  // CONNECTING VIA THIS PAGE'S BLUETOOTH CHOOSER, FOR A CLIENT
  // A client can ask this page to open its Bluetooth device chooser (client.connectViaBluetooth): when this page can
  // (DeviceManager.canConnectViaBluetooth), and ServerManager.clientToServerGuardManager lets the client send
  // "connectViaBluetooth" (eg a guard returning false for it, for some clients or all, refuses)
  /** the clients that asked whether they can (the ones told when it changes) */
  #canConnectViaBluetoothClients = new Set<ServerClient>();
  #canConnectViaBluetooth(client: ServerClient) {
    return (
      !this._isInternal &&
      DeviceManager.canConnectViaBluetooth &&
      this.#allowClientToServer(client, { type: "connectViaBluetooth" })
    );
  }
  #canConnectViaBluetoothMessage(client: ServerClient) {
    return createServerMessage({
      type: "canConnectViaBluetooth",
      data: Uint8Array.of(this.#canConnectViaBluetooth(client) ? 1 : 0).buffer,
    });
  }
  #onCanConnectViaBluetooth() {
    this.#canConnectViaBluetoothClients.forEach((client) =>
      this._sendToClient(client, this.#canConnectViaBluetoothMessage(client)),
    );
  }
  /** opens the chooser, and answers the client with the device picked (none: no device) */
  async #connectViaBluetoothForClient(client: ServerClient, requestId: number, isAllowed: boolean) {
    let device: Device | undefined;
    if (isAllowed && this.#canConnectViaBluetooth(client)) {
      try {
        device = await DeviceManager.connectViaBluetooth();
      } catch (error) {
        logger.warn("couldn't open the Bluetooth chooser for a client", error);
      }
    } else {
      logger.log("not opening the Bluetooth chooser for this client");
    }
    if (!this.clients.includes(client)) {
      return;
    }
    const deviceKey = device?.isConnected ? this.#deviceKeyOf(device) : undefined;
    this._sendToClient(
      client,
      createServerMessage({
        type: "connectViaBluetooth",
        data: concatenateArrayBuffers(requestId, deviceKey == undefined ? [] : serializeDeviceKey(deviceKey)),
      }),
    );
  }

  #onDeviceConnected(
    staticDeviceEvent: DeviceManagerEventMap["deviceConnected"],
  ) {
    const { device } = staticDeviceEvent.message;
    logger.log("onDeviceConnected", device.bluetoothId);
    this.#watchDevice(device);
  }
  #watchDevice(device: Device) {
    if (this.#fileRelays.has(device)) {
      return;
    }
    addEventListeners(device, this.#boundDeviceListeners);
    this.#fileRelays.set(device, new DeviceFileRelay(device));
  }

  #onDeviceIncompatible(
    staticDeviceEvent: DeviceManagerEventMap["deviceIncompatible"],
  ) {
    const { device } = staticDeviceEvent.message;
    logger.log("onDeviceIncompatible", device.bluetoothId);
    this.#onDeviceConnected({
      ...staticDeviceEvent,
      message: { device },
    } as unknown as DeviceManagerEventMap["deviceConnected"]);
    // (clients see it as reached, and find out it's incompatible from its device information)
    this.broadcast(
      this.#createDeviceIsConnectedMessage(device),
      this.#allowDeviceToClients(device, "isConnected"),
    );
  }

  #onDeviceNotConnected(
    staticDeviceEvent: DeviceManagerEventMap["deviceNotConnected"],
  ) {
    const { device } = staticDeviceEvent.message;
    logger.log("onDeviceNotConnected", device.bluetoothId);
    removeEventListeners(device, this.#boundDeviceListeners);
    this.#fileRelays.get(device)?.endUpload();
    this.#fileRelays.delete(device);
  }

  #onDeviceIsConnected(
    staticDeviceEvent: DeviceManagerEventMap["deviceIsConnected"],
  ) {
    const { device } = staticDeviceEvent.message;
    logger.log("onDeviceIsConnected", device.bluetoothId);
    this.broadcast(
      this.#createDeviceIsConnectedMessage(device),
      this.#allowDeviceToClients(device, "isConnected"),
    );
  }
  #createDeviceIsConnectedMessage(device: Device) {
    const isConnectedMessage = this.#createDeviceServerMessage(device, {
      type: "isConnected",
      data: this.#isSharedDevice(device),
    });
    if (!this.#isSharedDevice(device)) {
      return isConnectedMessage;
    }
    // (with its entry first, so clients know the key's device - eg its bluetoothId - before they create it)
    return concatenateArrayBuffers(this.#createConnectedDevicesMessage([device]), isConnectedMessage);
  }

  #createDeviceServerMessage(device: Device, ...messages: DeviceMessage[]) {
    logger.log("#createDeviceServerMessage", ...messages);
    return createServerMessage({
      type: "deviceMessage",
      data: [serializeDeviceKey(this.#deviceKeyOf(device)), createDeviceMessage(...messages)],
    });
  }

  // PARSING
  #allowClientToServer(client: ServerClient, message?: ServerMessage) {
    return ServerManager.clientToServerGuardManager.evaluate({
      message,
      // @ts-expect-error
      client,
      // @ts-expect-error
      server: this,
    });
  }
  #allowServerToClient(
    client: ServerClient,
    message?: ServerMessageOrMessageType,
  ) {
    if (typeof message == "string") {
      message = { type: message };
    }
    return ServerManager.serverToClientGuardManager.evaluate({
      // @ts-expect-error
      client,
      message,
      // @ts-expect-error
      server: this,
    });
  }
  #filterServerToClients(
    message: ServerMessageOrMessageType,
    clients: ServerClient[] = this.clients,
    excludeClients?: ServerClient[],
  ) {
    if (excludeClients) {
      clients = clients.filter((client) => !excludeClients.includes(client));
    }
    return clients.filter((client) =>
      this.#allowServerToClient(client, message),
    );
  }
  #allowClientToDevice(
    client: ServerClient,
    device: Device,
    message?: DeviceMessage,
  ) {
    return ServerManager.clientToDeviceGuardManager.evaluate({
      device,
      // @ts-expect-error
      client,
      message,
      // @ts-expect-error
      server: this,
    });
  }
  #allowDeviceToClient(
    device: Device,
    client: ServerClient,
    message?: DeviceMessageOrMessageType,
  ) {
    if (typeof message == "string") {
      message = { type: message };
    }
    if (!this._shouldShareDevice(device) && message?.type != "isConnected") {
      return false;
    }
    return ServerManager.deviceToClientGuardManager.evaluate({
      device,
      // @ts-expect-error
      client,
      message,
      // @ts-expect-error
      server: this,
    });
  }
  #allowDeviceToClients(
    device: Device,
    message: DeviceMessageOrMessageType,
    clients: ServerClient[] = this.clients,
    excludeClients?: ServerClient[],
  ) {
    if (excludeClients) {
      clients = clients.filter((client) => !excludeClients.includes(client));
    }
    return clients.filter((client) =>
      this.#allowDeviceToClient(device, client, message),
    );
  }
  #allowDeviceSensorDataToClient(
    device: Device,
    client: ServerClient,
    sensorType: SensorType,
    sensorData: DataView,
  ) {
    if (!this._shouldShareDevice(device)) {
      return false;
    }
    return ServerManager.deviceSensorDataToClientGuardManager.evaluate({
      device,
      // @ts-expect-error
      client,
      sensorType,
      sensorData,
      // @ts-expect-error
      server: this,
    });
  }
  #allowClientSensorConfigurationToDevice(
    device: Device,
    client: ServerClient,
    sensorType: SensorType,
    sensorRate: number,
  ) {
    return ServerManager.clientSensorConfigurationToDeviceGuardManager.evaluate(
      {
        device,
        // @ts-expect-error
        client,
        sensorType,
        sensorRate,
        // @ts-expect-error
        server: this,
      },
    );
  }
  #allowClientDisplayContextCommandToDevice(
    device: Device,
    client: ServerClient,
    displayContextCommand: DisplayContextCommand,
  ) {
    return ServerManager.clientDisplayContextCommandToDeviceGuardManager.evaluate(
      {
        device,
        // @ts-expect-error
        client,
        displayContextCommand,
        // @ts-expect-error
        server: this,
      },
    );
  }
  #allowDeviceDisplayContextCommandToClient(
    device: Device,
    client: ServerClient,
    displayContextCommand: DisplayContextCommand,
  ) {
    return ServerManager.deviceDisplayContextCommandToClientGuardManager.evaluate({
      device,
      // @ts-expect-error
      client,
      displayContextCommand,
      // @ts-expect-error
      server: this,
    });
  }
  #allowClientVibrationToDevice(
    device: Device,
    client: ServerClient,
    vibration: Vibration,
  ) {
    return ServerManager.clientVibrationToDeviceGuardManager.evaluate(
      {
        device,
        // @ts-expect-error
        client,
        vibration,
        // @ts-expect-error
        server: this,
      },
    );
  }
  #allowDeviceFileToClientGuardManager(
    device: Device,
    client: ServerClient,
    fileConfiguration: ExtendedFileConfiguration,
  ) {
    return (
      !fileConfiguration.removed &&
      ServerManager.deviceFileToClientGuardManager.evaluate({
        device,
        // @ts-expect-error
        client,
        fileConfiguration,
        // @ts-expect-error
        server: this,
      })
    );
  }

  protected parseClientMessage(
    client: ServerClient,
    dataView: DataView<ArrayBuffer>,
  ) {
    if (!this.#allowClientToServer(client)) {
      return;
    }

    const clientContext: BaseServerClientContext<BaseServerClient> = {
      responseMessages: [],
      client,
    };

    parseMessage(
      dataView,
      ServerMessageTypes,
      this.#onClientMessage.bind(this),
      clientContext,
      true,
    );

    clientContext.responseMessages =
      clientContext.responseMessages.filter(Boolean);

    return clientContext;
  }

  #onClientMessage(
    messageType: ServerMessageType,
    dataView: DataView<ArrayBuffer>,
    clientContext: BaseServerClientContext<ServerClient>,
  ) {
    logger.log(
      `onClientMessage "${messageType}" (${dataView.byteLength} bytes)`,
    );

    const { client, responseMessages } = clientContext;

    const message: ServerMessage = { type: messageType, data: dataView };

    if (!this.#allowClientToServer(client, message)) {
      if (messageType == "connectViaBluetooth" && dataView.byteLength > 0) {
        // (refused: the client still gets an answer, instead of waiting for one)
        this.#connectViaBluetoothForClient(client, dataView.getUint8(0), false);
      }
      return;
    }

    if (messageType == "protocol") {
      this.#onClientProtocol(client, parseProtocolMessage(dataView));
      responseMessages.push(protocolMessage);
      return;
    }
    if (this.#clientProtocols.get(client) !== true) {
      if (!this.#clientProtocols.has(client)) {
        // (an SDK from before the "protocol" message: tell it ours, so it can say which side to update)
        this.#onClientProtocol(client, undefined);
        responseMessages.push(protocolMessage);
      }
      logger.log(`ignoring "${messageType}" from an incompatible client`);
      return;
    }

    switch (messageType) {
      case "isScanningAvailable":
        if (
          this.#answer(client, responseMessages, "isScanningAvailable") &&
          this.scanner.isScanningAvailable
        ) {
          this.#answer(client, responseMessages, "isScanning");
        }
        break;
      case "isScanning":
      case "discoveredDevices":
      case "connectedDevices":
        this.#answer(client, responseMessages, messageType);
        break;
      case "canConnectViaBluetooth":
        this.#canConnectViaBluetoothClients.add(client);
        responseMessages.push(this.#canConnectViaBluetoothMessage(client));
        break;
      case "connectViaBluetooth":
        if (dataView.byteLength > 0) {
          this.#connectViaBluetoothForClient(client, dataView.getUint8(0), true);
        }
        break;
      case "startScan":
        this.scanner.startScan();
        this.#didClientStartScan = true;
        break;
      case "stopScan":
        this.scanner.stopScan();
        break;
      case "connectToDevice":
        {
          const { deviceKey, byteOffset } = parseDeviceKey(dataView);
          const identity = deviceKey == undefined ? undefined : this.#deviceKeyIdentities.get(deviceKey);
          if (identity == undefined) {
            logger.error(`no device with key ${deviceKey}`);
            break;
          }
          let connectionType = undefined;
          if (byteOffset! < dataView.byteLength) {
            connectionType = ConnectionTypes[dataView.getUint8(byteOffset!)];
          }
          logger.log(`connecting to device ${deviceKey}`, { connectionType });
          const device =
            typeof identity == "string"
              ? DeviceManager.availableDevices.find((device) => device.bluetoothId == identity)
              : identity;

          if (device && (typeof identity != "string" || connectionType != this.scanner.connectionType)) {
            // @ts-expect-error
            device.connect({ type: connectionType, reconnect: true });
          } else if (typeof identity == "string") {
            this.scanner.connectToDevice(
              identity,
              connectionType as ClientConnectionType,
            );
          }
        }
        break;
      case "disconnectFromDevice":
        {
          const { deviceKey } = parseDeviceKey(dataView);
          if (deviceKey == undefined) {
            break;
          }
          const device = this.#findAvailableDeviceByKey(deviceKey);
          if (!device) {
            logger.error(`no device with key ${deviceKey}`);
            break;
          }
          logger.log(`disconnecting from device ${deviceKey}...`);
          device.addEventListener(
            "notConnected",
            () => {
              this.broadcast(
                this.#createDeviceIsConnectedMessage(device),
                this.#allowDeviceToClients(device, "isConnected"),
              );
            },
            { once: true },
          );
          device.disconnect();
        }
        break;
      case "deviceMessage":
        {
          const { deviceKey, byteOffset } = parseDeviceKey(dataView);
          if (deviceKey == undefined) {
            break;
          }
          const device = this.#findSharedDeviceByKey(deviceKey);
          if (!device) {
            logger.error(`no device with key ${deviceKey}`);
            break;
          }
          const _dataView = new DataView(
            dataView.buffer,
            dataView.byteOffset + byteOffset!,
          );
          const clientDeviceContext = this.#parseClientDeviceMessage(
            client,
            device,
            _dataView,
          );
          if (clientDeviceContext) {
            const { deviceMessages } = clientDeviceContext;
            if (deviceMessages.length > 0) {
              responseMessages.push(
                this.#createDeviceServerMessage(device, ...deviceMessages),
              );
            }
          }
        }
        break;
      case "requiredDeviceInformation":
        {
          const { deviceKey } = parseDeviceKey(dataView);
          if (deviceKey == undefined) {
            break;
          }
          const device = this.#findSharedDeviceByKey(deviceKey);
          if (!device) {
            logger.log(`no device with key ${deviceKey}`);
            break;
          }

          const messages = this.#catchUpMessages(device, client);
          const responseMessage = this.#createDeviceServerMessage(
            device,
            ...messages,
          );
          if (responseMessage) {
            responseMessages.push(responseMessage);
          } else {
            logger.log("no responseMessage for requiredDeviceInformation");
          }
        }
        break;
      case "pubSub":
        {
          // @ts-expect-error
          const responseMessage = PubSubManager._parsePeerMessage(
            // @ts-expect-error
            client,
            dataView,
          );
          if (responseMessage) {
            responseMessages.push(
              createServerMessage({ type: "pubSub", data: responseMessage }),
            );
          }
        }
        break;
      default:
        logger.error(`uncaught messageType "${messageType}"`);
        break;
    }
    logger.log("responseMessages", responseMessages);
  }

  /**
   * Everything a client needs to know about a device (when it starts using it): its information and settings, its
   * firmware update channel, camera and display state, the end of its required information, then the device's files
   * (the ones a client that joins later gets: see FileRelay.ts) - this device's only
   */
  #catchUpMessages(device: Device, client: ServerClient) {
    const messages: DeviceMessage[] = [];
    const allow = (messageType: DeviceMessageOrMessageType) =>
      this.#allowDeviceToClient(device, client, messageType);

    for (const messageType of [
      ...DeviceInformationMessageTypes,
      ...device._requiredInformationMessageTypes,
    ]) {
      if (device.latestConnectionMessages.has(messageType) && allow(messageType)) {
        messages.push(this.#createDeviceMessage(device, messageType));
      }
    }
    // (so the client knows it can update the device's firmware - and an incompatible device's name)
    const { otaInfoMessage } = device._firmwareManager;
    if (otaInfoMessage && allow("ota")) {
      messages.push({ type: "ota", data: otaInfoMessage });
    }
    if (device.hasCamera && allow("cameraData")) {
      messages.push(this.#createDeviceMessage(device, "cameraData"));
    }
    if (device.isDisplayAvailable && allow("displayContextCommands")) {
      messages.push(this.#createDeviceMessage(device, "displayContextCommands"));
    }
    // (the end of the required information: the client is connected once it has this and the above)
    if (device.latestConnectionMessages.has("getRequiredInformation")) {
      messages.push(this.#createDeviceMessage(device, "getRequiredInformation"));
    }

    for (const fileConfiguration of this.#fileRelay(device).files) {
      if (
        fileTypeRelays[fileConfiguration.fileType].catchUp &&
        this.#allowDeviceFileToClientGuardManager(device, client, fileConfiguration)
      ) {
        messages.push(
          ...(this.#sendDeviceFileConfigurationToClient(device, fileConfiguration, client, false) ?? []),
        );
      }
    }
    return messages;
  }
  // PROTOCOL
  /** whether each client uses the same protocol versions (see ServerProtocolVersion) - nothing else is answered until it does */
  #clientProtocols: Map<ServerClient, boolean> = new Map();
  #warnedClientProtocols = new Set<string>();
  #onClientProtocol(
    client: ServerClient,
    protocol: ServerProtocol | undefined,
  ) {
    const outdated = getOutdatedSide(protocol);
    this.#clientProtocols.set(client, !outdated);
    if (!outdated) {
      return;
    }
    const description = describeProtocol(protocol);
    if (this.#warnedClientProtocols.has(description)) {
      return;
    }
    this.#warnedClientProtocols.add(description);
    // (always shown: the client can't do anything until one side is updated)
    console.warn(
      `a ${this.type} client uses ${description} and this server uses ${describeOwnProtocol()}: ` +
        (outdated == "other"
          ? "update the client's SDK"
          : "update the server's SDK (brilliantwear)"),
    );
  }

  #parseClientDeviceMessage(
    client: ServerClient,
    device: Device,
    dataView: DataView<ArrayBuffer>,
  ) {
    logger.log("onDeviceMessage", device.bluetoothId, dataView);

    if (!this.#allowClientToDevice(client, device)) {
      return;
    }

    const clientDeviceContext: BaseServerClientDeviceContext<ServerClient> = {
      deviceMessages: [],
      device,
      client,
    };

    parseIdMessages(
      dataView,
      // (a client only sends connection messages)
      getDeviceMessageIds() as MessageIds<ConnectionMessageType>,
      this.#parseClientDeviceMessageCallback.bind(this),
      clientDeviceContext,
    );

    clientDeviceContext.deviceMessages =
      clientDeviceContext.deviceMessages.filter(Boolean);

    return clientDeviceContext;
  }

  /** the client has the device's current file (it uploaded it): it isn't sent back to it */
  #appendClientSentFileConfigurations(device: Device, client: ServerClient) {
    const fileConfiguration =
      device._fileTransferManager.getCurrentFileConfiguration();
    logger.assertWithError(fileConfiguration, "currentSentFileConfiguration not found");
    const fileRelay = this.#fileRelay(device);
    fileRelay.addFile(fileConfiguration!);
    Object.assign(fileRelay.download(fileConfiguration!, client, true)!, {
      sent: true,
      initiated: false,
      bytesTransferred: fileConfiguration!.length,
    });
    return fileConfiguration;
  }
  /**
   * An upload is done: the uploader waits for the device's messages about its file (see FileRelay.ts's
   * heldBackMessageTypes: eg the sprite sheet's index) before the next transfer - or 2 seconds, if they don't come
   */
  #awaitAfterMessages(device: Device, client: ServerClient, fileConfiguration: ExtendedFileConfiguration) {
    const fileRelay = this.#fileRelay(device);
    const messageTypes = new Set(fileTypeRelays[fileConfiguration.fileType].heldBackMessageTypes);
    if (messageTypes.size == 0) {
      queueMicrotask(() => this.#onDoneTransferringFile(device));
      return;
    }
    clearTimeout(fileRelay.awaitingAfterMessages?.timeout);
    fileRelay.awaitingAfterMessages = {
      client,
      messageTypes,
      timeout: setTimeout(() => {
        logger.warn("the device didn't say what it made of the file: going on");
        this.#onAfterMessages(device);
      }, 2000),
    };
  }
  #onAfterMessages(device: Device) {
    const fileRelay = this.#fileRelay(device);
    const { awaitingAfterMessages } = fileRelay;
    if (!awaitingAfterMessages) {
      return;
    }
    clearTimeout(awaitingAfterMessages.timeout);
    fileRelay.awaitingAfterMessages = undefined;
    const { client } = awaitingAfterMessages;
    const deviceMessages = this.clients.includes(client)
      ? this.#onDoneTransferringFile(device, client)
      : this.#onDoneTransferringFile(device);
    if (deviceMessages) {
      this._sendToClient(client, this.#createDeviceServerMessage(device, ...deviceMessages));
    }
  }
  /** a transfer is done: what's next - the client's next file, another client's, or the next client's upload */
  #onDoneTransferringFile(device: Device, client?: ServerClient) {
    logger.log("#onDoneTransferringFile", device, client);
    if (this.#fileRelay(device).awaitingAfterMessages) {
      logger.log("waiting for the device's messages about the uploaded file first");
      return;
    }

    if (client) {
      const deviceMessages = this.#sendNextFileToClient(device, client);
      if (deviceMessages) {
        return deviceMessages;
      }
    }

    for (const otherClient of this.clients) {
      if (otherClient == client) {
        continue;
      }
      const deviceMessages = this.#sendNextFileToClient(device, otherClient);
      if (deviceMessages) {
        this._sendToClient(
          otherClient,
          this.#createDeviceServerMessage(device, ...deviceMessages),
        );
        break;
      }
    }

    const fileRelay = this.#fileRelay(device);
    const waitingClient = fileRelay.waitingUploaders.shift();
    if (waitingClient) {
      logger.log("the next client's upload", waitingClient);
      this.#startUpload(device, waitingClient);
    }
  }
  /** a client's upload starts: its settings and "startSend" go to the device */
  #startUpload(device: Device, client: ServerClient, txMessages?: TxMessage[]) {
    const fileRelay = this.#fileRelay(device);
    fileRelay.startUpload(client);
    const messages = fileRelay.takeUploadSettings(client);
    const sendNow = !txMessages;
    if (sendNow) {
      messages.push({
        type: "fileTransferCommand",
        data: enumToDataView(FileTransferCommands, "startSend"),
      });
    }
    const filteredTxMessages = txMessages ?? [];
    messages.forEach((message) => {
      if (this.#allowClientToDevice(client, device, message)) {
        filteredTxMessages.push(message as TxMessage);
        device._onRemoteConnectionMessageSent(
          message.type as TxRxMessageType,
          message.data,
        );
      }
    });
    if (sendNow) {
      device.connectionManager!.sendTxMessages(filteredTxMessages, true, true);
    }
  }
  /** the client finished sending the file to the server (when the device already had it) */
  #onDoneReceivingFileFromClient(
    device: Device,
    client: ServerClient,
    deviceMessages: DeviceMessage[],
  ) {
    logger.log("#onDoneReceivingFileFromClient", { device, client });

    this.#appendClientSentFileConfigurations(device, client);

    device._onRemoteConnectionMessageSent(
      "fileTransferStatus",
      enumToDataView(FileTransferStatuses, "idle"),
      false,
    );
    this.#fileRelay(device).endUpload();
    // (the device's mtu again, and its status)
    deviceMessages.push(
      this.#createDeviceMessage(device, "getMtu"),
      this.#createDeviceMessage(device, "fileTransferStatus"),
    );

    const _deviceMessages = this.#onDoneTransferringFile(device, client);
    if (_deviceMessages) {
      deviceMessages.push(..._deviceMessages);
    }
  }

  // SENDING THE DEVICE'S FILES TO CLIENTS
  #sendFileBlockToClient(
    device: Device,
    client: ServerClient,
    fileConfiguration: ExtendedFileConfiguration,
    download: ClientDownload,
  ) {
    const deviceMessages: DeviceMessage[] = [];
    if (!download.initiated) {
      download.initiated = true;
      download.bytesTransferred = 0;
    }
    const maxBlockLength = this.clientMtu - 3;
    const block = fileConfiguration.buffer.slice(
      download.bytesTransferred,
      download.bytesTransferred + maxBlockLength,
    );
    logger.assertWithError(block.byteLength > 0, "blockLength cannot be 0");
    download.bytesTransferred += block.byteLength;
    download.sent =
      download.bytesTransferred == fileConfiguration.buffer.byteLength;
    deviceMessages.push(
      this.#createDeviceMessage(device, "getFileBlock", new DataView(block)),
    );

    if (download.sent) {
      logger.log("finished sending file to client");
      deviceMessages.push(
        this.#createDeviceMessage(
          device,
          "fileTransferStatus",
          enumToDataView(FileTransferStatuses, "idle"),
        ),
        ...this.#onDoneSendingFileToClient(device, client, fileConfiguration),
      );
    }
    return deviceMessages;
  }
  #sendNextFileToClient(device: Device, client: ServerClient) {
    const fileConfiguration = this.#fileRelay(device).nextDownload(client);
    if (
      fileConfiguration &&
      this.#allowDeviceFileToClientGuardManager(device, client, fileConfiguration)
    ) {
      logger.log("sending the next file", fileConfiguration);
      return this.#sendDeviceFileConfigurationToClient(
        device,
        fileConfiguration,
        client,
        false,
      );
    }
  }
  #onDoneSendingFileToClient(
    device: Device,
    client: ServerClient,
    fileConfiguration: ExtendedFileConfiguration,
  ) {
    logger.log("#onDoneSendingFileToClient", device, client, fileConfiguration);
    const deviceMessages = fileTypeRelays[fileConfiguration.fileType].after(
      device,
      fileConfiguration,
      this.#createDeviceMessage.bind(this),
    );
    const _deviceMessages = this.#onDoneTransferringFile(device, client);
    if (_deviceMessages) {
      deviceMessages.push(..._deviceMessages);
    }
    return deviceMessages;
  }
  /**
   * Sends one of the device's files to a client (now, or once nothing else is being transferred): what it is, then its
   * first block (the client asks for the next ones). Returns the messages (sent too, with sendImmediately)
   */
  #sendDeviceFileConfigurationToClient(
    device: Device,
    fileConfiguration: ExtendedFileConfiguration,
    client: ServerClient,
    sendImmediately = true,
  ) {
    logger.log("#sendDeviceFileConfigurationToClient", device, fileConfiguration, client, { sendImmediately });
    if (!fileTypeRelays[fileConfiguration.fileType]) {
      logger.log(`not sending fileType "${fileConfiguration.fileType}"`);
      return;
    }
    const fileRelay = this.#fileRelay(device);
    fileRelay.addFile(fileConfiguration);
    const download = fileRelay.download(fileConfiguration, client, true)!;
    if (download.initiated || download.sent) {
      logger.log("already sending or sent the file");
      return;
    }
    if (
      this.#isBusyTransferringFile(device, client) ||
      fileRelay.waitingUploaders.includes(client)
    ) {
      // (a client waiting to upload gets it after its own upload)
      logger.log("currently busy - will send later");
      return;
    }

    const deviceMessages: DeviceMessage[] = [
      ...fileTypeRelays[fileConfiguration.fileType].before(
        device,
        fileConfiguration,
        this.#createDeviceMessage.bind(this),
      ),
      // (the stored file, as is: uncompressed, with its header)
      this.#createDeviceMessage(
        device,
        "setFileTransferConfiguration",
        new DataView(
          serializeFileTransferConfiguration({
            fileType: fileConfiguration.fileType,
            compression: "none",
            length: fileConfiguration.length,
            checksum: fileConfiguration.checksum,
          }),
        ),
      ),
      this.#createDeviceMessage(
        device,
        "fileTransferStatus",
        enumToDataView(FileTransferStatuses, "receiving"),
      ),
      ...this.#sendFileBlockToClient(device, client, fileConfiguration, download),
    ];
    if (sendImmediately) {
      this._sendToClient(
        client,
        this.#createDeviceServerMessage(device, ...deviceMessages),
      );
    }
    return deviceMessages;
  }

  #filterClientToDeviceTxMessage(
    client: ServerClient,
    device: Device,
    dataView: DataView<ArrayBuffer>,
    deviceMessages: DeviceMessage[],
  ) {
    const filteredTxMessages: TxMessage[] = [];
    parseIdMessages(
      dataView,
      TxRxMessageIds,
      (messageType, dataView) => {
        logger.log("filtering txMessage", { messageType, dataView });

        let message: DeviceMessage = { type: messageType, data: dataView };

        if (device.connectionStatus == "incompatible") {
          // (only the OTA channel is used with an incompatible device)
          logger.log(
            `not sending "${messageType}" to the incompatible device`,
          );
          return;
        }

        switch (message.type) {
          case "setSensorConfiguration":
            if (
              !ServerManager.clientSensorConfigurationToDeviceGuardManager
                .isEmpty
            ) {
              logger.log("trimming sensorConfiguration...");
              const sensorConfiguration = parseSensorConfiguration(
                message.data,
                (sensorType, sensorRate) => {
                  return this.#allowClientSensorConfigurationToDevice(
                    device,
                    client,
                    sensorType,
                    sensorRate,
                  );
                },
              );
              logger.log("trimmed sensorConfiguration", sensorConfiguration);
              const sensorConfigurationData =
                serializeSensorConfiguration(sensorConfiguration);
              if (sensorConfigurationData.byteLength > 0) {
                message.data = sensorConfigurationData;
              } else {
                logger.log(
                  "no sensorConfigurationData - sending existing sensorConfiguration",
                );
                const getSensorConfigurationMessage = this.#createDeviceMessage(
                  device,
                  "getSensorConfiguration",
                );
                // (answers the client directly, without a device roundtrip)
                deviceMessages.push(getSensorConfigurationMessage);
                return;
              }
            }
            break;
          case "triggerVibration":
            if (!ServerManager.clientVibrationToDeviceGuardManager.isEmpty) {
              const vibrations = parseVibrations(dataView);
              const allowedVibrations = vibrations.filter((vibration) =>
                this.#allowClientVibrationToDevice(device, client, vibration),
              );
              logger.log({ vibrations, allowedVibrations });
              if (allowedVibrations.length == 0) {
                logger.log("no allowed vibrations - skipping");
                return;
              }
              message.data = serializeVibrations(allowedVibrations);
            }
            break;
          case "displayContextCommands":
            {
              const displayContextCommands = parseDisplayContextCommands(
                device.displayManager,
                dataView,
              );
              logger.log(
                "trimming displayContextCommands...",
                displayContextCommands,
              );
              const filteredDisplayContextCommands =
                displayContextCommands.filter((displayContextCommand) => {
                  return this.#allowClientDisplayContextCommandToDevice(
                    device,
                    client,
                    displayContextCommand,
                  );
                });
              logger.log(
                "filteredDisplayContextCommands",
                filteredDisplayContextCommands,
              );

              // commands up to the last "show" run now; the ones after it wait for the client's next show (with no
              // show, they all run now)
              let lastShowIndex = filteredDisplayContextCommands.length - 1;
              while (
                lastShowIndex >= 0 &&
                !ShowDisplayContextCommandTypes.includes(
                  filteredDisplayContextCommands[lastShowIndex]
                    .type as ShowDisplayContextCommandType,
                )
              ) {
                lastShowIndex--;
              }
              if (
                lastShowIndex == -1 ||
                lastShowIndex == filteredDisplayContextCommands.length - 1
              ) {
                device.displayManager.runContextCommands(
                  filteredDisplayContextCommands,
                  true,
                );
              } else {
                device.displayManager.runContextCommands(
                  filteredDisplayContextCommands.slice(0, lastShowIndex + 1),
                  true,
                );
                device.displayManager.runContextCommands(
                  filteredDisplayContextCommands.slice(lastShowIndex + 1),
                  false,
                );
              }
              return;
            }
          case "setFileTransferConfiguration":
          case "setDisplaySpriteSheetName":
            // (a client's upload settings: they go to the device when its upload starts)
            logger.log("storing an upload setting", message);
            this.#fileRelay(device).addUploadSetting(client, message);
            return;
          case "fileTransferCommand":
            if (
              this.#onClientFileTransferCommand(
                client,
                device,
                FileTransferCommands[dataView.getUint8(0)],
                deviceMessages,
                filteredTxMessages,
              ) == "handled"
            ) {
              return;
            }
            break;
          case "fileBytesTransferred":
            if (
              this.#onClientFileBytesTransferred(client, device, dataView, deviceMessages) == "handled"
            ) {
              return;
            }
            break;
          case "setFileBlock":
            if (this.#onClientFileBlock(client, device, message) == "handled") {
              return;
            }
            break;
        }

        if (this.#allowClientToDevice(client, device, message)) {
          filteredTxMessages.push(message as TxMessage);
          device._onRemoteConnectionMessageSent(messageType, dataView);
        }
      },
      null,
    );
    return filteredTxMessages;
  }
  // FILES FROM CLIENTS
  /**
   * A client's file transfer command for the device. Uploads take turns (startSend waits while anything else is being
   * transferred); a cancel ends the client's own transfer. Returns "handled" when it isn't sent on to the device
   */
  #onClientFileTransferCommand(
    client: ServerClient,
    device: Device,
    fileTransferCommand: FileTransferCommand,
    deviceMessages: DeviceMessage[],
    filteredTxMessages: TxMessage[],
  ): "handled" | undefined {
    logger.assertEnumWithError(FileTransferCommands, fileTransferCommand);
    const fileRelay = this.#fileRelay(device);
    const isBusy = this.#isBusyTransferringFile(device, client);
    logger.log({ fileTransferCommand, isBusy, upload: fileRelay.upload });
    const idleStatus = () =>
      this.#createDeviceMessage(device, "fileTransferStatus", enumToDataView(FileTransferStatuses, "idle"));

    switch (fileTransferCommand) {
      case "startSend":
        if (isBusy) {
          logger.log("busy - the client's upload waits its turn");
          if (!fileRelay.waitingUploaders.includes(client)) {
            fileRelay.waitingUploaders.push(client);
          }
          return "handled";
        }
        // (its settings go first, then "startSend")
        this.#startUpload(device, client, filteredTxMessages);
        return;
      case "startReceive":
        if (isBusy) {
          logger.log("busy - the client can't receive a file from the device now");
          deviceMessages.push(idleStatus());
          return "handled";
        }
        // (its settings, eg which file type, go first)
        fileRelay.takeUploadSettings(client).forEach((message) => {
          if (this.#allowClientToDevice(client, device, message)) {
            filteredTxMessages.push(message as TxMessage);
            device._onRemoteConnectionMessageSent(message.type as TxRxMessageType, message.data);
          }
        });
        return;
      case "cancel": {
        const { upload } = fileRelay;
        if (upload?.client == client) {
          if (upload.stage == "toServer") {
            logger.log("cancelling the client's upload to the server");
            this.#onDoneReceivingFileFromClient(device, client, deviceMessages);
            return "handled";
          }
          logger.log("cancelling the client's upload to the device");
          // (the device's "idle" then ends it)
          fileRelay.setUploadStage("toDevice");
          return;
        }
        const download = fileRelay.currentDownload(client);
        if (download) {
          logger.log("cancelling the file the server is sending the client (it isn't sent again)");
          download.download.sent = true;
          deviceMessages.push(idleStatus());
          const nextDeviceMessages = this.#onDoneTransferringFile(device, client);
          if (nextDeviceMessages) {
            deviceMessages.push(...nextDeviceMessages);
          }
          return "handled";
        }
        if (fileRelay.waitingUploaders.includes(client)) {
          logger.log("cancelling the client's waiting upload");
          fileRelay.waitingUploaders = fileRelay.waitingUploaders.filter((waitingClient) => waitingClient != client);
          fileRelay.takeUploadSettings(client);
          deviceMessages.push(idleStatus());
          return "handled";
        }
        if (isBusy) {
          logger.error("not allowing a client to cancel another transfer");
          return "handled";
        }
        return;
      }
    }
  }
  /** the client got a block of the file the server is sending it: the next one (or the file again, if it's out of step) */
  #onClientFileBytesTransferred(
    client: ServerClient,
    device: Device,
    dataView: DataView<ArrayBuffer>,
    deviceMessages: DeviceMessage[],
  ): "handled" | undefined {
    const current = this.#fileRelay(device).currentDownload(client);
    if (!current) {
      return;
    }
    const { fileConfiguration, download } = current;
    const bytesTransferred = dataView.getUint32(0, true);
    if (download.bytesTransferred != bytesTransferred) {
      logger.log(
        `invalid bytesTransferred - expected ${download.bytesTransferred}, got ${bytesTransferred} - starting over`,
      );
      download.initiated = false;
      download.bytesTransferred = 0;
      deviceMessages.push(
        this.#createDeviceMessage(device, "fileTransferStatus", enumToDataView(FileTransferStatuses, "idle")),
      );
      const nextDeviceMessages = this.#sendNextFileToClient(device, client);
      if (nextDeviceMessages) {
        deviceMessages.push(...nextDeviceMessages);
      }
      return "handled";
    }
    deviceMessages.push(...this.#sendFileBlockToClient(device, client, fileConfiguration, download));
    return "handled";
  }
  /**
   * A block of a client's upload: on to the device (without the file's header, when the device is connected directly),
   * or read by the server itself when the device already has the file. The client hears how much was transferred, and
   * once it's all there, the server reads the file (see FileRelay.ts's onUploaded). Returns "handled" when the block
   * isn't sent on to the device
   */
  #onClientFileBlock(client: ServerClient, device: Device, message: DeviceMessage): "handled" | undefined {
    const fileRelay = this.#fileRelay(device);
    const isClientSendingToSelf = client == fileRelay.uploader("toServer");
    const isDeviceConnectedDirectly = device.connectionType != "client";
    const dataView = message.data as DataView<ArrayBuffer>;
    // (the upload's listeners go when it ends, so a stopped upload's can't fire for the next one)
    const signal = fileRelay.upload?.client == client ? fileRelay.upload.abortController.signal : undefined;
    let sentToDevice = false;

    device.addEventListener(
      "fileTransferProgress",
      async (event) => {
        const { isComplete, fileType, fileConfiguration, bytesTransferred } = event.message;
        logger.log("intercepted fileTransferProgress", event.message, { sentToDevice });
        const deviceMessages: DeviceMessage[] = [];

        if (isComplete) {
          if (!isClientSendingToSelf) {
            this.#appendClientSentFileConfigurations(device, client);
          }
          await fileTypeRelays[fileConfiguration!.fileType].onUploaded?.(
            device,
            fileConfiguration!,
            isClientSendingToSelf,
          );
        }
        if (!sentToDevice) {
          logger.log("relaying fileBytesTransferred back to the client directly");
          deviceMessages.push(
            this.#createDeviceMessage(device, "fileBytesTransferred", valueToUInt32DataView(bytesTransferred, true)),
          );
        }
        if (isComplete && isClientSendingToSelf) {
          logger.log("the client is done sending the file to the server");
          deviceMessages.push(
            ...fileTypeRelays[fileType].after(device, fileConfiguration!, this.#createDeviceMessage.bind(this)),
          );
          this.#onDoneReceivingFileFromClient(device, client, deviceMessages);
        }
        if (deviceMessages.length > 0) {
          this._sendToClient(client, this.#createDeviceServerMessage(device, ...deviceMessages));
        }
      },
      { once: true, signal },
    );

    if (isClientSendingToSelf) {
      logger.log("reading the file block the client sent the server");
      device._onRemoteConnectionMessageSent("setFileBlock", dataView);
      return "handled";
    }

    const fileBytesTransferred = device._fileTransferManager.bytesTransferred;
    const fileHeaderLength =
      device._fileTransferManager.indirectSentBlocks.length == 0
        ? dataView.getUint16(0, true)
        : device._fileTransferManager.headerLength!;
    const headerBytesRemaining = Math.max(0, fileHeaderLength - fileBytesTransferred);
    const nonHeaderData = dataView.buffer.slice(headerBytesRemaining);
    logger.log({ fileBytesTransferred, fileHeaderLength, headerBytesRemaining });

    if (nonHeaderData.byteLength == 0 && isDeviceConnectedDirectly) {
      logger.log("the block is all header - read by the server only");
      device._onRemoteConnectionMessageSent("setFileBlock", dataView);
      return "handled";
    }
    if (isDeviceConnectedDirectly) {
      message.data = nonHeaderData;
    }
    device.addEventListener(
      "fileBytesTransferred",
      (event) => {
        let { bytesTransferred } = event.message;
        if (isDeviceConnectedDirectly) {
          bytesTransferred += device._fileTransferManager.headerLength!;
        }
        logger.log(`relaying bytesTransferred ${bytesTransferred}`);
        this._sendToClient(
          client,
          this.#createDeviceServerMessage(
            device,
            this.#createDeviceMessage(device, "fileBytesTransferred", valueToUInt32DataView(bytesTransferred, true)),
          ),
        );
      },
      { once: true, signal },
    );
    sentToDevice = true;
  }

  #parseClientDeviceMessageCallback(
    messageType: ConnectionMessageType,
    dataView: DataView<ArrayBuffer>,
    clientDeviceContext: BaseServerClientDeviceContext<ServerClient>,
  ) {
    logger.log(
      `clientDeviceMessage ${messageType} (${dataView.byteLength} bytes)`,
    );

    const { client, device, deviceMessages } = clientDeviceContext;

    const message: DeviceMessage = { type: messageType, data: dataView };
    if (!this.#allowClientToDevice(client, device, message)) {
      return;
    }

    switch (messageType) {
      case "smp":
        device.connectionManager!.sendSmpMessage(dataView.buffer);
        break;
      case "ota":
        // (the OTA channel: the same for compatible and incompatible devices)
        device.connectionManager!.sendOtaMessage(
          dataView.buffer.slice(
            dataView.byteOffset,
            dataView.byteOffset + dataView.byteLength,
          ),
        );
        break;
      case "tx":
        {
          const filteredTxMessages = this.#filterClientToDeviceTxMessage(
            client,
            device,
            dataView,
            deviceMessages,
          );
          logger.log("filteredTxMessages", filteredTxMessages);
          device.connectionManager!.sendTxMessages(
            filteredTxMessages,
            true,
            true,
          );
        }
        break;
      default:
        deviceMessages.push(message);
        break;
    }
  }
}

export default BaseServer;

import { default as ServerManager } from "./ServerManager.ts";
import BaseClient from "./BaseClient.ts";
import DiscoveredDevice from "../scanner/DiscoveredDevice.ts";
import ScannerManager from "../scanner/ScannerManager.ts";
import {
  BoundScannerManagerEventListeners,
  ScannerManagerEventMap,
} from "../scanner/ScannerManager.ts";
import { ScannerLike } from "../scanner/Scanner.ts";
