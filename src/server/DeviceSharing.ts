// Sharing a page's own devices with its server (see client.shareDevices and server.acceptsSharedDevices).
//
// It's the server protocol the other way round, over the same connection (in "sharedDevicesMessage" frames): the
// sharing page runs a server of its own for its devices (SharingServer), and its server is that server's client
// (SharedDevicesClient). So the server gets the devices as a client gets a server's - and shares them with its other
// clients like its own. Nothing here knows how the devices are connected (Bluetooth, Wi-Fi, emulated...): a page shares
// the devices it has a connection of its own to, not the ones it got from a server.
import { createLogger } from "../utils/Logger.ts";
import Device from "../Device.ts";
import BaseServer, { BaseServerClient } from "./BaseServer.ts";
import { serverMtus, type ServerType } from "./ServerUtils.ts";
import BaseClient from "./BaseClient.ts";
import { getServerMessages, wrapServerMessages } from "./TransportUtils.ts";

const logger = createLogger("DeviceSharing", { log: false });

function copyDataView(dataView: DataView<ArrayBuffer>) {
  return dataView.buffer.slice(dataView.byteOffset, dataView.byteOffset + dataView.byteLength) as ArrayBuffer;
}

interface SharingServerClient extends BaseServerClient {}

/** on the sharing page: serves its devices to the server it's a client of */
class SharingServer extends BaseServer<SharingServerClient> {
  readonly type: ServerType;
  #client: BaseClient;
  #serverClient: SharingServerClient;
  #isSharing = false;

  constructor(client: BaseClient) {
    super({ internal: true });
    this.#client = client;
    this.type = client.type;
    this.#serverClient = { type: client.type };
    // (the page's own use of its devices goes on when its server leaves)
    this.clearSensorConfigurationsWhenNoClients = false;
    this._onClientConnected(this.#serverClient);
  }
  get clientMtu() {
    return serverMtus[this.type];
  }

  /** the devices the page has a connection of its own to: not those it got from a server, and not a sharing client's */
  protected _shouldShareDevice(device: Device) {
    return this.#isSharing && device.connectionType != "client" && device.connectionType != "none";
  }

  _setSharing(isSharing: boolean) {
    if (this.#isSharing == isSharing) {
      return;
    }
    logger.log({ isSharing });
    this.#isSharing = isSharing;
    this._onSharedDevicesChanged();
  }
  _restart() {
    this._onClientNotConnected(this.#serverClient);
    this._onClientConnected(this.#serverClient);
  }
  _receive(serverMessages: DataView<ArrayBuffer>) {
    this._receiveFromClient(this.#serverClient, new DataView(wrapServerMessages(copyDataView(serverMessages))));
  }

  protected _sendTransportToClient(client: SharingServerClient, packet: ArrayBuffer) {
    // (keep-alive is the connection's own: only the server messages go)
    this.#client._sendSharedDevicesMessages(getServerMessages(packet));
    return true;
  }
}

/** on the server: the client of a sharing page's server - its devices are this page's, like a client's */
class SharedDevicesClient extends BaseClient {
  readonly type: ServerType;
  #server: BaseServer<any>;
  #serverClient: BaseServerClient;

  constructor(server: BaseServer<any>, serverClient: BaseServerClient) {
    super({ internal: true });
    this.#server = server;
    this.#serverClient = serverClient;
    this.type = server.type;
    this.reconnectOnDisconnection = false;
  }
  get clientMtu() {
    return serverMtus[this.type];
  }

  get isConnected() {
    return this._connectionStatus == "connected";
  }
  get isDisconnected() {
    return this._connectionStatus == "notConnected";
  }
  connect() {
    this._connectionStatus = "connecting";
    this._sendRequiredMessages();
  }
  disconnect() {
    this._connectionStatus = "notConnected";
  }
  reconnect() {
    this.connect();
  }
  toggleConnection() {
    if (this.isConnected) {
      this.disconnect();
    } else {
      this.connect();
    }
  }

  _start() {
    logger.log("asking for the shared devices");
    this.connect();
  }
  _stop() {
    logger.log("the shared devices are gone");
    this.disconnect();
  }
  _receive(serverMessages: DataView<ArrayBuffer>) {
    this.parseMessage(new DataView(copyDataView(serverMessages)));
  }

  protected _sendTransportToServer(packet: ArrayBuffer) {
    // (keep-alive is the connection's own: only the server messages go)
    this.#server._sendSharedDevicesMessagesToClient(this.#serverClient, getServerMessages(packet));
  }
}

BaseClient._CreateSharingServer = (client) => new SharingServer(client);
BaseServer._CreateSharedDevicesClient = (server, serverClient) => new SharedDevicesClient(server, serverClient);

export { SharingServer, SharedDevicesClient };
