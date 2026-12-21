import { createLogger } from "../utils/Logger.ts";
import type { Client } from "./Client.ts";
import {
  parseTransportMessages,
  transportPongMessage,
  TransportMessageType,
  wrapServerMessages,
  wrapSharedDevicesMessages,
  createTransportMessage,
} from "./TransportUtils.ts";
import {
  createServerMessage,
  ServerMessageTypes,
  ClientDeviceMessage,
  createClientDeviceMessage,
  ServerMessageType,
  ServerMessageOrMessageType,
  protocolServerMessage,
  parseProtocolMessage,
  getOutdatedSide,
  describeProtocol,
  describeOwnProtocol,
  ServerProtocol,
  parseDiscoveredDevice,
  parseConnectedDevices,
  parseDeviceKey,
  serializeDeviceKey,
  DeviceKey,
} from "./ServerUtils.ts";
import { parseMessage } from "../utils/ParseUtils.ts";
import EventDispatcher, { Listenable, EventDispatcherTypes } from "../utils/EventDispatcher.ts";
import Device from "../Device.ts";
import { concatenateArrayBuffers, sliceDataView } from "../utils/ArrayBufferUtils.ts";
import {
  ScannerEventMessages,
  ScannerEventTypes,
  ScannerChangeKeys,
} from "../scanner/BaseScanner.ts";
import ClientConnectionManager from "../connection/ClientConnectionManager.ts";
import DeviceManager from "../DeviceManager.ts";
import {
  ClientConnectionType,
  ConnectionStatus,
  ConnectionTypes,
} from "../connection/BaseConnectionManager.ts";
import { serverMtus, ServerTypes } from "./ServerUtils.ts";
import { default as PubSubManager } from "../pubSub/PubSubManager.ts";
import DiscoveredDevice, {
  DiscoveredDeviceMetadata,
  DiscoveredDevicesMap,
} from "../scanner/DiscoveredDevice.ts";

const logger = createLogger("BaseClient", { log: false });

export const ClientTypes = ServerTypes;
export type ClientType = (typeof ClientTypes)[number];

export const ClientConnectionStatuses = [
  "notConnected",
  "connecting",
  "connected",
  "disconnecting",
  /** the server uses another protocol version (see client.outdated): nothing is exchanged */
  "incompatible",
] as const;
export type ClientConnectionStatus = (typeof ClientConnectionStatuses)[number];

export const ClientEventTypes = [
  ...ClientConnectionStatuses,
  "connectionStatus",
  "isConnected",
  ...ScannerEventTypes,
  "canConnectViaBluetooth",
] as const;
export type ClientEventType = (typeof ClientEventTypes)[number];

/** the client's values that have an event of the same name: each also dispatches a "change" event */
export const ClientChangeKeys = [
  "connectionStatus",
  "isConnected",
  ...ScannerChangeKeys,
  "canConnectViaBluetooth",
] as const;
export type ClientChangeKey = (typeof ClientChangeKeys)[number];

interface ClientConnectionEventMessages {
  notConnected: any;
  connecting: any;
  connected: any;
  disconnecting: any;
  /** which side to update: "client" (its protocol is older) or "server" (it's newer) */
  incompatible: { outdated: "client" | "server"; serverProtocol?: ServerProtocol };
  connectionStatus: { connectionStatus: ClientConnectionStatus };
  isConnected: { isConnected: boolean };
  canConnectViaBluetooth: { canConnectViaBluetooth: boolean };
}

export type ClientEventMessages = ClientConnectionEventMessages &
  Omit<ScannerEventMessages, "change"> & {
    /** one of its values changed (see ClientChangeKeys): read it as `client[key]` */
    change: { key: ClientChangeKey };
  };

export type ClientEventDispatcherTypes = EventDispatcherTypes<
  BaseClient,
  ClientEventType,
  ClientEventMessages
>;
export type ClientEvent = ClientEventDispatcherTypes["Event"];
export type ClientEventMap = ClientEventDispatcherTypes["EventMap"];
export type ClientEventListenerMap =
  ClientEventDispatcherTypes["EventListenerMap"];
export type ClientEventDispatcher =
  ClientEventDispatcherTypes["EventDispatcher"];
export type BoundClientEventListeners =
  ClientEventDispatcherTypes["BoundEventListeners"];

export type ServerURL = string | URL;

export interface ClientContext {
  responseMessages: ServerMessageOrMessageType[];
}

/** @internal a server of this page's own, serving the devices it shares with its server (see DeviceSharing.ts) */
export interface SharingServerLike {
  /** server messages from the server (in a "sharedDevicesMessage" frame) */
  _receive(serverMessages: DataView<ArrayBuffer>): void;
  /** whether it shares the page's devices */
  _setSharing(isSharing: boolean): void;
  /** the server is connected again (it starts over) */
  _restart(): void;
}

abstract class BaseClient extends Listenable<BaseClient, ClientEventType, ClientEventMessages> {
  static type: ClientType;
  abstract readonly type: ClientType;

  protected get baseConstructor() {
    return this.constructor as typeof BaseClient;
  }

  // DISPLAY CANVAS MANAGER
  private static OnClient: (client: BaseClient) => void;

  /**
   * @internal internal: a client of a server's own, for the devices one of its clients shares (see DeviceSharing.ts):
   * it's not one of ClientManager's clients
   */
  constructor({ internal = false }: { internal?: boolean } = {}) {
    super(ClientEventTypes, ClientChangeKeys);
    if (!internal) {
      BaseClient.OnClient(this);
    }
  }

  readonly isClient = true;

  static get clientMtu() {
    return serverMtus[this.type];
  }
  get clientMtu() {
    return this.baseConstructor.clientMtu;
  }

  #reset() {
    this.#isScanningAvailable = false;
    this.#canConnectViaBluetooth = false;
    // (the server is gone: its choosers' answers aren't coming)
    this.#bluetoothRequests.forEach((resolve) => resolve(undefined));
    this.#bluetoothRequests.clear();
    this.#isScanning = false;
    for (const id in this.#devices) {
      const device = this.#devices[id];
      const connectionManager =
        device.connectionManager! as ClientConnectionManager;
      connectionManager.isConnected = false;
      // device.removeAllEventListeners();
    }
    for (const bluetoothId in this.#discoveredDevices) {
      this.#onExpiredDiscoveredDevice(bluetoothId);
    }
    this.#receivedMessageTypes.length = 0;
    // (a server assigns its keys anew each time it starts: devices are matched again by their bluetoothId)
    this.#deviceKeyIds.clear();
    this.#idDeviceKeys.clear();
    this.#serverProtocol = undefined;
    this.#didReceiveServerProtocol = false;
    //this.#devices = {};
  }

  // DEVICE KEYS
  // The server refers to devices by keys it assigns (see DeviceKey). Here, devices and discovered devices are listed by
  // an id: the server's bluetoothId for it, or "#<key>" for a device without one (eg reached over Wi-Fi)
  #deviceKeyIds = new Map<DeviceKey, string>();
  #idDeviceKeys = new Map<string, DeviceKey>();
  /** the id for a key (bluetoothId: the server's, when it says) */
  #idOf(deviceKey: DeviceKey, bluetoothId?: string) {
    let id = this.#deviceKeyIds.get(deviceKey);
    if (id != undefined && bluetoothId && id != bluetoothId && !id.startsWith("#")) {
      // (the server reused the key of a device it no longer has)
      this.#deviceKeyIds.delete(deviceKey);
      this.#idDeviceKeys.delete(id);
      id = undefined;
    }
    if (id == undefined) {
      id = bluetoothId && !this.#idDeviceKeys.has(bluetoothId) ? bluetoothId : `#${deviceKey}`;
      this.#deviceKeyIds.set(deviceKey, id);
      this.#idDeviceKeys.set(id, deviceKey);
    }
    return id;
  }
  #deviceKeyOf(id: string) {
    const deviceKey = this.#idDeviceKeys.get(id);
    logger.assertWithError(deviceKey != undefined, `the server hasn't told about a device "${id}"`);
    return deviceKey!;
  }

  // DEVICES
  #devices: { [bluetoothId: string]: Device } = {};
  get devices() {
    // (a copy: changing it doesn't change the SDK's list)
    return { ...this.#devices };
  }


  // CONNECTION
  abstract isConnected: boolean;
  protected assertConnection() {
    logger.assertWithError(this.isConnected, "notConnected");
  }

  abstract isDisconnected: boolean;
  protected assertDisconnection() {
    logger.assertWithError(this.isDisconnected, "not disconnected");
  }

  abstract connect(): void;
  abstract disconnect(): void;
  abstract reconnect(): void;
  abstract toggleConnection(url?: ServerURL): void;

  private static _defaultReconnectOnDisconnection = true;
  static get DefaultReconnectOnDisconnection() {
    return this._defaultReconnectOnDisconnection;
  }
  static set DefaultReconnectOnDisconnection(
    newDefaultReconnectOnDisconnection,
  ) {
    logger.assertTypeWithError(newDefaultReconnectOnDisconnection, "boolean");
    this._defaultReconnectOnDisconnection = newDefaultReconnectOnDisconnection;
  }

  #_isWaitingToReattemptConnection = false;
  protected get _isWaitingToReattemptConnection() {
    return this.#_isWaitingToReattemptConnection;
  }
  protected set _isWaitingToReattemptConnection(
    newIsWaitingToReattemptConnection,
  ) {
    logger.assertTypeWithError(newIsWaitingToReattemptConnection, "boolean");
    logger.log({ newIsWaitingToReattemptConnection });
    if (
      this.#_isWaitingToReattemptConnection == newIsWaitingToReattemptConnection
    ) {
      return;
    }
    this.#_isWaitingToReattemptConnection = newIsWaitingToReattemptConnection;
  }
  get isWaitingToReattemptConnection() {
    return this._isWaitingToReattemptConnection;
  }

  protected _reconnectOnDisconnection =
    this.baseConstructor.DefaultReconnectOnDisconnection;
  get reconnectOnDisconnection() {
    return this._reconnectOnDisconnection;
  }
  set reconnectOnDisconnection(newReconnectOnDisconnection) {
    logger.assertTypeWithError(newReconnectOnDisconnection, "boolean");
    this._reconnectOnDisconnection = newReconnectOnDisconnection;
  }

  // TRANSPORT
  // A client only carries bytes (WebSocket, an iframe's window, a BroadcastChannel...): server messages are wrapped in
  // the transport frame (see TransportUtils) here, just before they're sent, and unwrapped as they arrive

  /** sends bytes (transport frames) to the server, however this client reaches it */
  protected abstract _sendTransportToServer(arrayBuffer: ArrayBuffer): void;

  /** a frame other than server messages (eg "ping"): by default a ping gets a pong */
  protected _onTransportMessage(messageType: TransportMessageType, dataView: DataView<ArrayBuffer>) {
    switch (messageType) {
      case "ping":
        this._sendTransportToServer(transportPongMessage);
        break;
      case "pong":
        break;
      default:
        logger.log(`ignoring "${messageType}" frame`);
        break;
    }
  }

  /** a packet from the server */
  protected _receiveFromServer(dataView: DataView<ArrayBuffer>) {
    parseTransportMessages(dataView, (messageType, _dataView) => {
      if (messageType == "serverMessage") {
        this.parseMessage(_dataView);
      } else if (messageType == "sharedDevicesMessage") {
        this._onSharedDevicesMessage(_dataView);
      } else {
        this._onTransportMessage(messageType, _dataView);
      }
    });
  }

  // SHARING DEVICES
  /** @internal (set by DeviceSharing.ts) */
  static _CreateSharingServer?: (client: BaseClient) => SharingServerLike;
  #sharingServer?: SharingServerLike;
  #shareDevices = false;
  /**
   * Whether this page shares the devices it connected itself (over Bluetooth, Wi-Fi..., not ones it got from a server)
   * with its server: the server and its other clients can then use them like the server's own devices, if the server
   * takes them (see server.acceptsSharedDevices). Off by default. The page keeps using its devices as before
   */
  get shareDevices() {
    return this.#shareDevices;
  }
  set shareDevices(newShareDevices) {
    logger.assertTypeWithError(newShareDevices, "boolean");
    if (this.#shareDevices == newShareDevices) {
      return;
    }
    this.#shareDevices = newShareDevices;
    if (newShareDevices) {
      logger.assertWithError(
        BaseClient._CreateSharingServer,
        "sharing devices isn't available in this build",
      );
      this.#sharingServer ??= BaseClient._CreateSharingServer!(this);
      this.#sharingServer._setSharing(true);
      if (this.isConnected) {
        this.#announceSharedDevices();
      }
    } else {
      this.#sharingServer?._setSharing(false);
    }
  }
  /** tells the server this page shares devices: it then asks for them (an empty "sharedDevicesMessage" frame) */
  #announceSharedDevices() {
    logger.log("announcing shared devices");
    this._sendTransportToServer(createTransportMessage({ type: "sharedDevicesMessage" }));
  }
  /** a "sharedDevicesMessage" frame from the server */
  protected _onSharedDevicesMessage(dataView: DataView<ArrayBuffer>) {
    if (!this.#shareDevices || dataView.byteLength == 0) {
      return;
    }
    this.#sharingServer?._receive(dataView);
  }
  /** @internal (for the SDK's own classes) server messages to the server, for the devices this page shares */
  _sendSharedDevicesMessages(serverMessages: ArrayBuffer) {
    if (serverMessages.byteLength == 0 || !this.isConnected) {
      return false;
    }
    this._sendTransportToServer(wrapSharedDevicesMessages(serverMessages));
    return true;
  }

  sendToServer(...messages: ServerMessageOrMessageType[]) {
    logger.log("sendToServer", messages);
    this._sendTransportToServer(wrapServerMessages(createServerMessage(...messages)));
  }

  // CONNECTION STATUS
  #hasConnectedOnce = false;
  get hasConnectedOnce() {
    return this.#hasConnectedOnce;
  }
  #_connectionStatus: ClientConnectionStatus = "notConnected";
  protected get _connectionStatus() {
    return this.#_connectionStatus;
  }
  get #latestDispatchedConnectionStatus() {
    return this.eventDispatcher.latestEvents["connectionStatus"]?.message
      .connectionStatus;
  }
  protected set _connectionStatus(newConnectionStatus) {
    logger.assertTypeWithError(newConnectionStatus, "string");
    logger.log({ newConnectionStatus });

    this.#_connectionStatus = newConnectionStatus;
    if (this.#_connectionStatus == "connected") {
      this.#hasConnectedOnce = true;
    }

    if (this.#latestDispatchedConnectionStatus == this.connectionStatus) {
      logger.log(
        `redundant assignment "${this.#latestDispatchedConnectionStatus}" - skipping dispatch`,
      );
      return;
    }

    this.dispatchEvent("connectionStatus", {
      connectionStatus: this.connectionStatus,
    });
    if (this.connectionStatus == "incompatible") {
      this.dispatchEvent("incompatible", {
        outdated: this.outdated!,
        serverProtocol: this.#serverProtocol,
      });
    } else {
      this.dispatchEvent(this.connectionStatus, {});
    }

    switch (newConnectionStatus) {
      case "connected":
      case "notConnected":
        this.dispatchEvent("isConnected", { isConnected: this.isConnected });
        if (this.isConnected) {
          if (this.#shareDevices) {
            // (a server that was connected before starts over)
            this.#sharingServer?._restart();
            this.#announceSharedDevices();
          }
        } else {
          this.#reset();
        }
        break;
    }
  }
  get connectionStatus(): ClientConnectionStatus {
    if (this.isWaitingToReattemptConnection) {
      return "connecting";
    }
    if (this._connectionStatus == "connecting" && this.isProtocolCompatible === false) {
      return "incompatible";
    }
    return this._connectionStatus;
  }

  // PROTOCOL
  #serverProtocol?: ServerProtocol;
  #didReceiveServerProtocol = false;
  /** what the server said about its protocol versions and SDK version (undefined until connected) */
  get serverProtocol(): Readonly<ServerProtocol> | undefined {
    return this.#serverProtocol;
  }
  /** whether the server uses the same protocol versions (BW.ServerProtocolVersion, BW.ProtocolVersion), undefined until known */
  get isProtocolCompatible(): boolean | undefined {
    if (!this.#didReceiveServerProtocol) {
      return;
    }
    return !getOutdatedSide(this.#serverProtocol);
  }
  /** which side to update when the protocol versions differ: "client" (this SDK's are older) or "server" */
  get outdated(): "client" | "server" | undefined {
    if (!this.#didReceiveServerProtocol) {
      return;
    }
    const outdated = getOutdatedSide(this.#serverProtocol);
    if (!outdated) {
      return;
    }
    return outdated == "this" ? "client" : "server";
  }
  #onServerProtocol(serverProtocol: ServerProtocol | undefined) {
    this.#serverProtocol = serverProtocol;
    this.#didReceiveServerProtocol = true;
    const { outdated } = this;
    if (!outdated) {
      return;
    }
    // (always shown: nothing works until one side is updated)
    console.warn(
      `the server uses ${describeProtocol(serverProtocol)} and this client uses ${describeOwnProtocol()}: ` +
        (outdated == "client"
          ? "update this SDK (brilliantwear)"
          : "update the server's SDK"),
    );
    // (dispatches "incompatible")
    this._connectionStatus = this._connectionStatus;
  }

  static RequiredMessageTypes: ServerMessageOrMessageType[] = [
    "isScanningAvailable",
    "discoveredDevices",
    "connectedDevices",
  ];
  get #requiredMessageTypes(): ServerMessageOrMessageType[] {
    return BaseClient.RequiredMessageTypes;
  }
  protected _sendRequiredMessages() {
    logger.log("sending required messages", this.#requiredMessageTypes);
    // (the server only answers once it knows we use the same protocol versions)
    // ("canConnectViaBluetooth" is answered with them, but isn't required: a server that doesn't know it skips it)
    this.sendToServer(protocolServerMessage, "canConnectViaBluetooth", ...this.#requiredMessageTypes);
  }

  #receivedMessageTypes: ServerMessageOrMessageType[] = [];
  #checkIfFullyConnected() {
    if (this.connectionStatus != "connecting") {
      return;
    }
    logger.log("checking if fully connected...");

    if (!this.#receivedMessageTypes.includes("isScanningAvailable")) {
      logger.log("not fully connected - didn't receive isScanningAvailable");
      return;
    }

    if (this.isScanningAvailable) {
      if (!this.#receivedMessageTypes.includes("isScanning")) {
        logger.log("not fully connected - didn't receive isScanning");
        return;
      }
    }

    logger.log("fully connected");
    this._connectionStatus = "connected";
  }

  protected parseMessage(dataView: DataView<ArrayBuffer>) {
    logger.log("parseMessage", { dataView });

    const context: ClientContext = {
      responseMessages: [],
    };

    parseMessage(
      dataView,
      ServerMessageTypes,
      this.#parseMessageCallback.bind(this),
      context,
      true,
    );
    this.#checkIfFullyConnected();

    const { responseMessages } = context;
    if (responseMessages.length == 0) {
      logger.log("no responseMessages");
      return;
    }
    this.sendToServer(...responseMessages);
  }

  #parseMessageCallback(
    messageType: ServerMessageType,
    dataView: DataView<ArrayBuffer>,
    context: ClientContext,
  ) {
    let byteOffset = 0;

    logger.log({ messageType }, dataView, context);

    const { responseMessages } = context;

    if (messageType != "protocol" && this.isProtocolCompatible === false) {
      logger.log(`ignoring "${messageType}" from an incompatible server`);
      return;
    }

    switch (messageType) {
      case "protocol":
        this.#onServerProtocol(parseProtocolMessage(dataView));
        break;
      case "isScanningAvailable":
        {
          const isScanningAvailable = Boolean(dataView.getUint8(byteOffset++));
          logger.log({ isScanningAvailable });
          this.#isScanningAvailable = isScanningAvailable;
        }
        break;
      case "canConnectViaBluetooth":
        this.#canConnectViaBluetooth = dataView.byteLength > 0 && dataView.getUint8(0) != 0;
        break;
      case "connectViaBluetooth":
        {
          if (dataView.byteLength < 1) {
            break;
          }
          const requestId = dataView.getUint8(0);
          const resolve = this.#bluetoothRequests.get(requestId);
          this.#bluetoothRequests.delete(requestId);
          const { deviceKey } = parseDeviceKey(dataView, 1);
          resolve?.(deviceKey == undefined ? undefined : this.#idOf(deviceKey));
        }
        break;
      case "isScanning":
        {
          const isScanning = Boolean(dataView.getUint8(byteOffset++));
          logger.log({ isScanning });
          this.#isScanning = isScanning;
        }
        break;
      case "discoveredDevice":
        {
          const { deviceKey, metadata } = parseDiscoveredDevice(dataView, byteOffset);
          if (deviceKey == undefined) {
            break;
          }
          const discoveredDeviceMetadata = { ...metadata, bluetoothId: this.#idOf(deviceKey, metadata.bluetoothId) };
          logger.log({ discoveredDeviceMetadata });

          this.#onDiscoveredDevice(discoveredDeviceMetadata);
        }
        break;
      case "expiredDiscoveredDevice":
        {
          const { deviceKey } = parseDeviceKey(dataView, byteOffset);
          if (deviceKey == undefined) {
            break;
          }
          const id = this.#idOf(deviceKey);
          this.#onExpiredDiscoveredDevice(id);
          if (!this.#devices[id]) {
            // (the server may give its key to another device)
            this.#deviceKeyIds.delete(deviceKey);
            this.#idDeviceKeys.delete(id);
          }
        }
        break;
      case "connectedDevices":
        {
          const connectedDevices = parseConnectedDevices(dataView, byteOffset);
          logger.log({ connectedDevices });
          this.onConnectedBluetoothDeviceIds(
            connectedDevices.map(({ deviceKey, bluetoothId }) => this.#idOf(deviceKey, bluetoothId)),
          );
        }
        break;
      case "deviceMessage":
        {
          const { deviceKey, byteOffset: _byteOffset } = parseDeviceKey(dataView, byteOffset);
          if (deviceKey == undefined) {
            break;
          }
          byteOffset = _byteOffset!;
          const bluetoothId = this.#idOf(deviceKey);
          let device = this.#devices[bluetoothId];
          if (!device) {
            device = this.onConnectedBluetoothDeviceIds([bluetoothId])[0];
          }
          logger.assertWithError(
            device,
            `no device found for id ${bluetoothId}`,
          );
          const connectionManager =
            device.connectionManager! as ClientConnectionManager;
          const _dataView = sliceDataView(dataView, byteOffset);
          connectionManager.onClientMessage(_dataView);
        }
        break;
      case "pubSub":
        {
          // @ts-expect-error
          const responseMessage = PubSubManager._parsePeerMessage(
            this as unknown as Client,
            dataView,
          );
          if (responseMessage) {
            responseMessages.push({ type: "pubSub", data: responseMessage });
          }
        }
        break;
      default:
        logger.error(`uncaught messageType "${messageType}"`);
        break;
    }

    if (this.connectionStatus == "connecting") {
      this.#receivedMessageTypes.push(messageType);
    }
    logger.log("responseMessages", responseMessages);
  }

  // CONNECTING VIA THE SERVER'S BLUETOOTH CHOOSER
  #_canConnectViaBluetooth = false;
  get #canConnectViaBluetooth() {
    return this.#_canConnectViaBluetooth;
  }
  set #canConnectViaBluetooth(newValue) {
    if (this.#_canConnectViaBluetooth == newValue) {
      return;
    }
    this.#_canConnectViaBluetooth = newValue;
    this.dispatchEvent("canConnectViaBluetooth", { canConnectViaBluetooth: newValue });
  }
  /**
   * Whether connectViaBluetooth can ask the server to open its Bluetooth device chooser: its page can (see
   * DeviceManager.canConnectViaBluetooth), and lets this client (see ServerManager.clientToServerGuardManager, for
   * "connectViaBluetooth" messages). Kept up to date, with its "canConnectViaBluetooth" event.
   *
   * For a page that can't open the chooser itself (eg a cross-origin iframe without allow="bluetooth"), so its "Add
   * Device" button can ask the page around it instead:
   * ```js
   * if (BW.DeviceManager.canConnectViaBluetooth) await BW.DeviceManager.connectViaBluetooth();
   * else if (client.canConnectViaBluetooth) await client.connectViaBluetooth();
   * ```
   */
  get canConnectViaBluetooth() {
    return this.#canConnectViaBluetooth;
  }

  #bluetoothRequestId = 0;
  #bluetoothRequests = new Map<number, (id: string | undefined) => void>();
  /**
   * Asks the server to open its Bluetooth device chooser (like DeviceManager.connectViaBluetooth, on the server's
   * page), and resolves to the device the user picks once it's connected - or to undefined when the chooser is
   * cancelled, the device couldn't connect, or the server doesn't allow it. The device is one of the server's: its
   * other clients get it too.
   *
   * Call it from a user gesture (eg an "Add Device" button's click): browsers open the chooser only right after one.
   * A click in an iframe counts for the pages around it, so a WindowServer's page can open it; other servers' pages
   * (another tab's BroadcastServer) usually can't, and Node can't open one at all (see canConnectViaBluetooth).
   * `signal` stops waiting (the chooser stays open on the server's page)
   */
  async connectViaBluetooth({ signal }: { signal?: AbortSignal } = {}): Promise<Device | undefined> {
    this.assertConnection();
    if (!this.canConnectViaBluetooth) {
      logger.warn("the server doesn't open its Bluetooth chooser for this client (see canConnectViaBluetooth)");
      return undefined;
    }
    const requestId = this.#bluetoothRequestId;
    this.#bluetoothRequestId = (this.#bluetoothRequestId + 1) % 256;
    const id = await new Promise<string | undefined>((resolve) => {
      this.#bluetoothRequests.get(requestId)?.(undefined);
      this.#bluetoothRequests.set(requestId, resolve);
      signal?.addEventListener(
        "abort",
        () => {
          this.#bluetoothRequests.delete(requestId);
          resolve(undefined);
        },
        { once: true },
      );
      this.sendToServer({ type: "connectViaBluetooth", data: Uint8Array.of(requestId).buffer });
    });
    const device = id == undefined ? undefined : this.#devices[id];
    if (!device || signal?.aborted) {
      return undefined;
    }
    if (!device.isConnected) {
      // (its information is still on the way from the server)
      const abortController = new AbortController();
      const options = { signal: abortController.signal };
      await Promise.race([
        device.waitForEvent("isConnected", options),
        device.waitForEvent("notConnected", options),
        new Promise((resolve) => setTimeout(resolve, device.connectionTimeout || 10_000)),
        ...(signal ? [new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }))] : []),
      ]).catch(() => {});
      abortController.abort();
    }
    return device.isConnected ? device : undefined;
  }

  // SCANNING
  #_isScanningAvailable = false;
  get #isScanningAvailable() {
    return this.#_isScanningAvailable;
  }
  set #isScanningAvailable(newIsAvailable) {
    logger.assertTypeWithError(newIsAvailable, "boolean");
    this.#_isScanningAvailable = newIsAvailable;
    this.dispatchEvent("isScanningAvailable", {
      isScanningAvailable: this.isScanningAvailable,
    });
  }
  get isScanningAvailable() {
    return this.#isScanningAvailable;
  }
  #assertIsScanningAvailable() {
    this.assertConnection();
    logger.assertWithError(
      this.isScanningAvailable,
      "scanning is not available",
    );
  }
  protected requestIsScanningAvailable() {
    this.sendToServer("isScanningAvailable");
  }

  #_isScanning = false;
  get #isScanning() {
    return this.#_isScanning;
  }
  set #isScanning(newIsScanning) {
    logger.assertTypeWithError(newIsScanning, "boolean");
    this.#_isScanning = newIsScanning;
    this.dispatchEvent("isScanning", { isScanning: this.isScanning });
  }
  get isScanning() {
    return this.#isScanning;
  }
  #requestIsScanning() {
    this.sendToServer("isScanning");
  }

  #assertIsScanning() {
    logger.assertWithError(this.isScanning, "is not scanning");
  }
  #assertIsNotScanning() {
    logger.assertWithError(!this.isScanning, "is already scanning");
  }

  startScan() {
    this.#assertIsNotScanning();
    this.sendToServer("startScan");
  }
  stopScan() {
    this.#assertIsScanning();
    this.sendToServer("stopScan");
  }
  toggleScan() {
    this.#assertIsScanningAvailable();

    if (this.isScanning) {
      this.stopScan();
    } else {
      this.startScan();
    }
  }

  // PERIPHERALS
  #discoveredDevices: DiscoveredDevicesMap = {};
  get discoveredDevices(): Readonly<DiscoveredDevicesMap> {
    // (a copy: changing it doesn't change the SDK's list)
    return { ...this.#discoveredDevices };
  }

  #onDiscoveredDevice(discoveredDeviceMetadata: Partial<DiscoveredDeviceMetadata> & { bluetoothId: string }) {
    logger.log({ discoveredDeviceMetadata });
    let discoveredDevice =
      this.#discoveredDevices[discoveredDeviceMetadata.bluetoothId];
    let exists = Boolean(discoveredDevice);
    if (!discoveredDevice && discoveredDeviceMetadata.deviceType == undefined) {
      // (an update about a device this client hasn't seen: the server sends all of it first, so this shouldn't happen)
      logger.warn(`update for an unknown discovered device "${discoveredDeviceMetadata.bluetoothId}"`);
      return;
    }
    if (discoveredDevice) {
      const keys = discoveredDevice.update(discoveredDeviceMetadata);
      if (keys.length > 0) {
        this.dispatchEvent("discoveredDeviceUpdate", {
          discoveredDevice,
          keys,
        });
      }
    } else {
      discoveredDevice = new DiscoveredDevice(
        this as unknown as Client,
        // (a first message: it has all of them)
        discoveredDeviceMetadata as DiscoveredDeviceMetadata,
        this.devices[discoveredDeviceMetadata.bluetoothId],
      );

      this.#discoveredDevices[discoveredDeviceMetadata.bluetoothId] =
        discoveredDevice;
    }

    if (!exists) {
      this.dispatchEvent("discoveredDevice", {
        discoveredDevice,
      });
      this.dispatchEvent("discoveredDevices", {
        discoveredDevices: this.discoveredDevices,
      });
    }
  }
  requestDiscoveredDevices() {
    this.sendToServer({ type: "discoveredDevices" });
  }
  #onExpiredDiscoveredDevice(bluetoothId: string) {
    logger.log({ expiredBluetoothDeviceId: bluetoothId });
    const discoveredDevice = this.#discoveredDevices[bluetoothId];
    if (!discoveredDevice) {
      logger.warn(`no discoveredDevice found with id "${bluetoothId}"`);
      return;
    }
    if (discoveredDevice.isConnected) {
      return;
    }
    logger.log({ expiredDiscoveredDevice: discoveredDevice });
    delete this.#discoveredDevices[bluetoothId];
    discoveredDevice._expire();
    this.dispatchEvent("expiredDiscoveredDevice", { discoveredDevice });
  }

  // DEVICE CONNECTION
  connectToDevice(bluetoothId: string, connectionType?: ClientConnectionType) {
    return this.#requestConnectionToDevice(bluetoothId, connectionType);
  }
  #requestConnectionToDevice(
    bluetoothId: string,
    connectionType?: ClientConnectionType,
  ) {
    this.assertConnection();
    logger.assertTypeWithError(bluetoothId, "string");
    const device = this.#getOrCreateDevice(bluetoothId);
    if (device.connectionStatus == "notConnected") {
      if (connectionType) {
        device.connect({ type: "client", subType: connectionType });
      } else {
        device.connect();
      }
    }
    return device;
  }
  protected sendConnectToDeviceMessage(
    bluetoothId: string,
    connectionType?: ClientConnectionType,
  ) {
    const deviceKey = serializeDeviceKey(this.#deviceKeyOf(bluetoothId));
    this.sendToServer({
      type: "connectToDevice",
      data: connectionType
        ? concatenateArrayBuffers(deviceKey, ConnectionTypes.indexOf(connectionType))
        : deviceKey,
    });
  }

  // DEVICE CONNECTION
  #createDevice(bluetoothId: string) {
    const device = new Device();
    const clientConnectionManager = new ClientConnectionManager();
    clientConnectionManager.client = this as unknown as Client;
    clientConnectionManager.bluetoothId = bluetoothId;
    clientConnectionManager.sendClientMessage = this.sendDeviceMessage.bind(
      this,
      bluetoothId,
    );
    clientConnectionManager.sendRequiredDeviceInformationMessage =
      this.sendRequiredDeviceInformationMessage.bind(this, bluetoothId);
    clientConnectionManager.sendClientConnectMessage =
      this.sendConnectToDeviceMessage.bind(this, bluetoothId);
    clientConnectionManager.sendClientDisconnectMessage =
      this.sendDisconnectFromDeviceMessage.bind(this, bluetoothId);
    device.connectionManager = clientConnectionManager;
    return device;
  }

  #getOrCreateDevice(bluetoothId: string) {
    let device = this.#devices[bluetoothId];
    if (!device) {
      device = this.#createDevice(bluetoothId);
      this.#devices[bluetoothId] = device;
    }
    return device;
  }
  protected onConnectedBluetoothDeviceIds(bluetoothIds: string[]) {
    logger.log({ bluetoothIds });
    return bluetoothIds.map((bluetoothId) => {
      const device = this.#getOrCreateDevice(bluetoothId);
      const connectionManager =
        device.connectionManager! as ClientConnectionManager;
      connectionManager.isConnected = true;
      // @ts-expect-error
      DeviceManager._checkDeviceAvailability(device);
      return device;
    });
  }

  disconnectFromDevice(bluetoothId: string) {
    this.requestDisconnectionFromDevice(bluetoothId);
  }
  protected requestDisconnectionFromDevice(bluetoothId: string) {
    this.assertConnection();
    logger.assertTypeWithError(bluetoothId, "string");
    const device = this.devices[bluetoothId];
    logger.assertWithError(device, `no device found with id ${bluetoothId}`);
    device.disconnect();
    return device;
  }
  protected sendDisconnectFromDeviceMessage(bluetoothId: string) {
    this.sendToServer({ type: "disconnectFromDevice", data: serializeDeviceKey(this.#deviceKeyOf(bluetoothId)) });
  }

  protected sendDeviceMessage(
    bluetoothId: string,
    ...messages: ClientDeviceMessage[]
  ) {
    this.sendToServer({
      type: "deviceMessage",
      data: [serializeDeviceKey(this.#deviceKeyOf(bluetoothId)), createClientDeviceMessage(...messages)],
    });
  }

  protected sendRequiredDeviceInformationMessage(bluetoothId: string) {
    this.sendToServer({
      type: "requiredDeviceInformation",
      data: [serializeDeviceKey(this.#deviceKeyOf(bluetoothId))],
    });
  }
}

export default BaseClient;
