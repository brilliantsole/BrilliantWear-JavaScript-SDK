import { createConsole } from "../utils/Console.ts";
import EventDispatcher, {
  EventDispatcherTypes,
} from "../utils/EventDispatcher.ts";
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
} from "./ServerUtils.ts";
import Device, {
  BoundDeviceEventListeners,
  DeviceEventMap,
  DeviceEventType,
} from "../Device.ts";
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
  SensorTypes,
} from "../sensor/SensorDataManager.ts";
import {
  FileTransferCommands,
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
  parseVibrationConfigurations,
  serializeVibrationConfigurations,
  VibrationConfiguration,
} from "../actuator/vibration/VibrationManager.ts";
import { default as PubSubManager } from "../pubSub/PubSubManager.ts";
import { MessageIds, parseIdMessages } from "../utils/MessageIds.ts";

/** what a client gets before a device's required information (see Device._requiredInformationMessageTypes) */
const DeviceInformationMessageTypes: ConnectionMessageType[] = [
  ...DeviceInformationTypes,
  "batteryLevel",
];

const _console = createConsole("BaseServer", { log: false });

export const ServerTypes = ["window", "webSocket", "udp", "broadcast"] as const;
export type ServerType = (typeof ServerTypes)[number];

/**
 * The largest message (in bytes) sent to/from a client of each server type.
 * - window, broadcast: postMessage has no real limit and copies at memory speed, so this is as big as our messages
 *   allow: lengths are 2 bytes (65535 max) and messages are nested (a file block in a device message in a server
 *   message), so it leaves room for their headers. Bigger means fewer round trips (eg 2 blocks for a 100 KB file
 *   instead of 20)
 * - udp: under a network packet (~1500 bytes), so a message is never fragmented (losing one fragment loses it all)
 * - webSocket: small, so one big message doesn't hold up the ones behind it (eg sensor data) on a slow network
 */
export const serverMtus: Record<ServerType, number> = {
  udp: 1024,
  webSocket: 1024,
  window: 1024 * 60,
  broadcast: 1024 * 60,
};

export interface BaseServerClient {
  readonly type: ServerType;
}

export const ServerEventTypes = [
  "clientConnected",
  "clientNotConnected",
] as const;
export type ServerEventType = (typeof ServerEventTypes)[number];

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

export interface BaseServerClientContext<
  ServerClient extends BaseServerClient,
> {
  client: ServerClient;
  responseMessages: (ArrayBuffer | undefined)[];
  localBroadcastMessages: (ArrayBuffer | undefined)[];
  broadcastMessages: (ArrayBuffer | undefined)[];
}

export interface BaseServerClientDeviceContext<
  ServerClient extends BaseServerClient,
> {
  client: ServerClient;
  deviceMessages: DeviceMessage[];
  broadcastDeviceMessages: DeviceMessage[];
  device: Device;
}

export interface BaseServerClientMetaData {
  sent?: boolean;
  initiated?: boolean;
  bytesTransferred: number;
}

abstract class BaseServer<ServerClient extends BaseServerClient> {
  #scanner!: BaseScanner;
  get scanner() {
    return this.#scanner;
  }
  set scanner(newScanner) {
    if (this.#scanner == newScanner) {
      return;
    }
    if (this.#scanner) {
      _console.log("removing scanner", this.#scanner);
      removeEventListeners(this.#scanner, this.#boundScannerListeners);
    }
    _console.log("assigning scanner", newScanner);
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

  // EVENT DISPATCHER
  #eventDispatcher: BaseServerEventDispatcher<ServerClient> =
    new EventDispatcher(this as BaseServer<ServerClient>, ServerEventTypes);
  get addEventListener() {
    return this.#eventDispatcher.addEventListener;
  }
  protected get dispatchEvent() {
    return this.#eventDispatcher.dispatchEvent;
  }
  get removeEventListener() {
    return this.#eventDispatcher.removeEventListener;
  }
  get waitForEvent() {
    return this.#eventDispatcher.waitForEvent;
  }

  // CONSTRUCTOR

  // DISPLAY CANVAS MANAGER
  private static OnServer: (server: BaseServer<BaseServerClient>) => void;

  constructor() {
    ScannerManager.scanners.forEach((scanner) => this.#onScanner(scanner));

    addEventListeners(ScannerManager, this.#boundScannerManagerListeners);
    addEventListeners(DeviceManager, this.#boundDeviceManagerListeners);
    addEventListeners(
      DisplayCanvasManager,
      this.#boundDisplayCanvasManagerEventListeners,
    );

    BaseServer.OnServer(this);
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
    _console.assertTypeWithError(newValue, "boolean");
    this.#ClearSensorConfigurationsWhenNoClients = newValue;
  }

  #clearSensorConfigurationsWhenNoClients =
    BaseServer.#ClearSensorConfigurationsWhenNoClients;
  get clearSensorConfigurationsWhenNoClients() {
    return this.#clearSensorConfigurationsWhenNoClients;
  }
  set clearSensorConfigurationsWhenNoClients(newValue) {
    _console.assertTypeWithError(newValue, "boolean");
    this.#clearSensorConfigurationsWhenNoClients = newValue;
  }

  // SERVER LISTENERS

  #onClientConnected(client: ServerClient) {
    if (!this.clients.includes(client)) {
      this.clients.push(client);
    }
    _console.log("#onClientConnected", client);
    _console.log(`currently have ${this.clients.length} clients`);

    this.#eventDispatcher.dispatchEvent("clientConnected", { client });
  }
  protected _onClientConnected(client: ServerClient) {
    _console.log("_onClientConnected", client);
    this.#requiredMessageTypesSentToClients.set(client, new Set());
  }
  /** (a transfer the device hasn't started yet - eg a client leaving right after asking - has nothing to cancel) */
  #cancelFileTransfer(device: Device) {
    if (device.fileTransferStatus != "idle") {
      device.cancelFileTransfer();
    }
  }
  protected _onClientNotConnected(client: ServerClient) {
    this.#clientProtocols.delete(client);
    if (this.clients.includes(client)) {
      this.clients.splice(this.clients.indexOf(client), 1);
    }

    for (const [device, _client] of [...this.#clientsRequestingSend]) {
      if (_client == client) {
        this.#clientsRequestingSend.delete(device);
        this.#cancelFileTransfer(device);
      }
    }
    for (const [device, _client] of [...this.#clientsSendingToDevice]) {
      if (_client == client) {
        this.#clientsSendingToDevice.delete(device);
        this.#cancelFileTransfer(device);
      }
    }
    for (const [device, clients] of [...this.#clientsWaitingToRequestSend]) {
      if (clients.includes(client)) {
        clients.splice(clients.indexOf(client), 1);
      }
    }
    for (const [device, clientMap] of [
      ...this.#clientsWaitingToRequestSendMetaData,
    ]) {
      if (clientMap.has(client)) {
        clientMap.delete(client);
      }
    }

    for (const [device, _client] of [...this.#clientsSendingToSelf]) {
      if (_client == client) {
        this.#clientsSendingToSelf.delete(device);
        _console.log("cancelling fileTransfer because client is gone");
        this.#cancelFileTransfer(device);
      }
    }

    for (const [device, map] of [...this.#clientSentFileConfigurations]) {
      for (const [fileConfiguration, _map] of [...map]) {
        if (_map.has(client)) {
          _map.delete(client);
        }
      }
    }

    _console.log("_onClientNotConnected");
    _console.log(`currently have ${this.clients.length} clients`);
    if (
      this.clients.length == 0 &&
      this.clearSensorConfigurationsWhenNoClients
    ) {
      DeviceManager.connectedDevices.forEach((device) => {
        device.clearSensorConfiguration();
        device.setTfliteInferencingEnabled(false);
      });
    }
    this.#eventDispatcher.dispatchEvent("clientNotConnected", { client });
  }

  // CLIENT MESSAGING
  _sendToClient(
    client: ServerClient,
    arrayBuffer: ArrayBuffer,
    isWrapped?: boolean,
  ) {
    return this.#allowServerToClient(client);
  }
  protected _onSendToClient(client: ServerClient) {
    _console.log("_onSendToClient", client);
    if (!this.clients.includes(client)) {
      const didSendRequiredMessageTypes = BaseClient.RequiredMessageTypes.every(
        (messageType) =>
          this.#requiredMessageTypesSentToClients.get(client)!.has(messageType),
      );
      _console.log(
        { didSendRequiredMessageTypes },
        this.#requiredMessageTypesSentToClients.get(client),
      );
      if (didSendRequiredMessageTypes) {
        this.#onClientConnected(client);
      }
    }
  }

  broadcast(
    arrayBuffer: ArrayBuffer,
    clients: ServerClient[] = this.clients,
    excludeClients?: ServerClient[],
    isWrapped?: boolean,
  ) {
    _console.log("broadcasting", arrayBuffer);
    if (excludeClients) {
      clients = clients.filter((client) => !excludeClients.includes(client));
    }
    clients
      .filter((client) => this.clients.includes(client))
      .forEach((client) => {
        this._sendToClient(client, arrayBuffer, isWrapped);
      });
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
    _console.log("#onScannerDiscoveredDevice", discoveredDevice);
    this.#broadcastDiscoveredDevice(discoveredDevice);
  }
  #onScannerDiscoveredDeviceUpdate(
    event: ScannerEventMap["discoveredDeviceUpdate"],
  ) {
    const { discoveredDevice, keys } = event.message;
    _console.log("#onScannerDiscoveredDeviceUpdate", discoveredDevice, keys);
    this.#broadcastDiscoveredDevice(discoveredDevice);
  }
  #broadcastDiscoveredDevice(discoveredDevice: DiscoveredDevice) {
    _console.log("#broadcastDiscoveredDevice", discoveredDevice);
    this.broadcast(
      this.#createDiscoveredDeviceMessage(discoveredDevice),
      this.#filterServerToClients("discoveredDevice"),
    );
  }

  #createDiscoveredDeviceMessage(discoveredDevice: DiscoveredDevice) {
    return createServerMessage({
      type: "discoveredDevice",
      data: discoveredDevice,
    });
  }

  #onExpiredDiscoveredDevice(
    event: ScannerEventMap["expiredDiscoveredDevice"],
  ) {
    const { discoveredDevice } = event.message;
    _console.log("expired", discoveredDevice);
    this.broadcast(
      this.#createExpiredDiscoveredDeviceMessage(discoveredDevice),
      this.#filterServerToClients("discoveredDevice"),
    );
  }
  #createExpiredDiscoveredDeviceMessage(discoveredDevice: DiscoveredDevice) {
    return createServerMessage({
      type: "expiredDiscoveredDevice",
      data: discoveredDevice.bluetoothId,
    });
  }

  // SHARED DEVICES
  // the devices clients see: connected ones, and incompatible ones (reached, but using another protocol version), so
  // clients can update their firmware
  #isSharedDevice(device: Device) {
    return device.isConnected || device.connectionStatus == "incompatible";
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
        return { type: "discoveredDevice", data: discoveredDevice };
      });
    return createServerMessage(...serverMessages);
  }

  get #connectedDevicesMessage() {
    return createServerMessage({
      type: "connectedDevices",
      data: JSON.stringify({
        connectedDevices: this.#sharedDevices.map(
          (device) => device.bluetoothId,
        ),
      }),
    });
  }

  // DEVICE LISTENERS
  #boundDeviceListeners: BoundDeviceEventListeners = {
    connectionMessage: this.#onDeviceConnectionMessage.bind(this),
    displayContextCommands: this.#onDeviceDisplayContextCommands.bind(this),
    fileTransferComplete: this.#onDeviceFileTransferComplete.bind(this),
    fileTransferStatus: this.#onDeviceFileTransferStatus.bind(this),
  };

  #isClientBusyReceivingFileFromSelf(client: ServerClient, device?: Device) {
    return Boolean(
      this.#getCurrentFileConfigurationSendingToClientDevice(client, device),
    );
  }
  #getCurrentFileConfigurationSendingToClientDevice(
    client: ServerClient,
    device?: Device,
  ) {
    _console.log("#getCurrentFileConfigurationSendingToClientDevice", {
      client,
      device,
    });
    const fileConfigurationMaps = device
      ? [this.#clientSentFileConfigurations.get(device)!]
      : this.#clientSentFileConfigurations.values();

    for (const fileConfigurationMap of fileConfigurationMaps) {
      if (!fileConfigurationMap) {
        continue;
      }

      for (const [fileConfiguration, clientMap] of fileConfigurationMap) {
        const state = clientMap.get(client);
        if (state?.initiated && !state.sent) {
          _console.log(
            "found currentFileConfigurationSendingToClientDevice",
            fileConfiguration,
          );
          return fileConfiguration;
        }
      }
    }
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

      // client => self => device (self intercepts)
      if (this.#clientsSendingToDevice.has(device)) {
        return true;
      }
      if (this.#clientsRequestingSend.has(device)) {
        return true;
      }

      // client => self (device already has it)
      if (this.#clientsSendingToSelf.has(device)) {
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
    messageType: DeviceEventType,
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
          _console.assertWithError(
            dataView ||
              device.latestConnectionMessages.has(connectionMessageType),
            `device doesn't have dataView for messageType "${messageType}"`,
          );
          // (settings and information are built from the device's current state: see _getLatestConnectionMessage)
          dataView =
            dataView ?? device._getLatestConnectionMessage(connectionMessageType);
        }

        return {
          type: messageType as DeviceEventType,
          data: dataView,
        };
    }
  }

  #onDeviceConnectionMessage(deviceEvent: DeviceEventMap["connectionMessage"]) {
    if (this.clients.length == 0) {
      return;
    }
    const { target: device, message: deviceConnectionMessage } = deviceEvent;
    _console.log("onDeviceConnectionMessage", deviceConnectionMessage);

    if (!this.#isSharedDevice(device)) {
      _console.log("device isn't connected");
      return;
    }

    const { messageType, dataView } = deviceConnectionMessage;

    const deviceMessages: DeviceMessage[] = [];

    switch (messageType) {
      case "sensorData":
        if (!ServerManager.deviceSensorDataToClientGuardManager.isEmpty) {
          const clientSensorDataMessageMap: Map<ServerClient, ArrayBuffer[]> =
            new Map();

          const timestampArrayBuffer = dataView.buffer.slice(0, 2);
          const sensorDataContext = parseSensorData(
            dataView,
            (sensorType, sensorDataView, context, isLast) => {
              this.clients.forEach((client) => {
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
                    createMessage(SensorTypes, false, {
                      type: sensorType,
                      data: sensorDataView,
                    }),
                  );
                }
              });
            },
          );

          clientSensorDataMessageMap.forEach((data, client) => {
            const dataView = new DataView(
              concatenateArrayBuffers(timestampArrayBuffer, ...data),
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
        {
          const clientRequestingSend = this.#clientsRequestingSend.get(device);
          const clientSendingToSelf = this.#clientsSendingToSelf.get(device);
          const clientSendingToDevice =
            this.#clientsSendingToDevice.get(device);

          const fileTransferStatusEnum = dataView.getUint8(0);
          const fileTransferStatus =
            FileTransferStatuses[fileTransferStatusEnum];
          _console.assertEnumWithError(
            FileTransferStatuses,
            fileTransferStatus,
          );

          _console.log({
            fileTransferStatus,
            clientRequestingSend,
            clientSendingToSelf,
            clientSendingToDevice,
          });

          if (clientRequestingSend) {
            this.#clientsRequestingSend.delete(device);
            this.#clientsSendingToDevice.set(device, clientRequestingSend);

            switch (fileTransferStatus) {
              case "sending":
                if (clientSendingToSelf) {
                  _console.log(
                    `already sending "sending" fileTransferStatus to client`,
                  );
                  return;
                } else {
                  _console.log(
                    `sending "sending" fileTransferStatus only to client`,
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
                  return;
                }
                break;
              case "idle":
                {
                  this.#clientsSendingToDevice.delete(device);

                  const currentSentFileConfiguration =
                    device._fileTransferManager.getCurrentFileConfiguration();
                  if (currentSentFileConfiguration) {
                    _console.log("already received file - no need to resend");

                    if (clientSendingToSelf) {
                      _console.log(
                        `already sending "idle" fileTransferStatus to client`,
                      );
                      return;
                    }
                  } else {
                    _console.log(
                      "local device doesn't have file - requesting client send to self",
                    );
                    this.#clientsSendingToSelf.set(
                      device,
                      clientRequestingSend,
                    );
                    device._onRemoteConnectionMessageSent(
                      "fileTransferStatus",
                      enumToDataView(FileTransferStatuses, "sending"),
                      false,
                    );

                    const deviceMessages: DeviceMessage[] = [];
                    // _console.log(
                    //   `temporaily increasing mtu to ${this.clientMtu}`,
                    // );
                    const mtuDeviceMessage = this.#createDeviceMessage(
                      device,
                      "getMtu",
                      valueToUInt16DataView(this.clientMtu, true),
                    );
                    deviceMessages.push(mtuDeviceMessage);

                    const fileTransferStatusDeviceMessage =
                      this.#createDeviceMessage(device, messageType, dataView);
                    deviceMessages.push(fileTransferStatusDeviceMessage);

                    fileTransferStatusDeviceMessage.data = enumToDataView(
                      FileTransferStatuses,
                      "sending",
                    );

                    this._sendToClient(
                      clientRequestingSend,
                      this.#createDeviceServerMessage(
                        device,
                        ...deviceMessages,
                      ),
                    );
                    return;
                  }
                }
                break;
              case "receiving":
                break;
            }
          } else if (clientSendingToSelf) {
            _console.log(
              "file is being transferred locally - not relaying fileTransferStatus",
            );
            return;
          } else if (clientSendingToDevice) {
            switch (fileTransferStatus) {
              case "idle":
                {
                  _console.log("client done sending file to device");
                  this.#clientsSendingToDevice.delete(device);
                  // TODO: - necessary?
                  // if (false) {
                  //   const _deviceMessages = this.#onDoneTransferringFile(
                  //     device,
                  //     clientSendingToDevice,
                  //   );
                  //   if (_deviceMessages) {
                  //     deviceMessages.push(..._deviceMessages);
                  //   }
                  // }
                }
                break;
              default:
                _console.error(
                  `uncaught fileTransferStatus "${fileTransferStatus}" when sending file between client and device`,
                );
                return;
                break;
            }
          } else {
            _console.log(
              "file is being sent directly to device - not relaying fileTransferStatus",
            );
            return;
          }
        }
        break;
      // (the device sends the model's metadata after its status)
      case "tfliteStatus":
      case "getTfliteModel":
      case "displaySpriteSheetIndex":
        {
          const fileConfiguration =
            device._fileTransferManager.getCurrentFileConfiguration();
          if (!fileConfiguration) {
            _console.log(
              `delaying messageType "${messageType}" until after receiving file from client`,
            );
            return;
          } else if (!fileConfiguration.indirectly) {
            _console.log(
              `delaying messageType "${messageType}" until after sending file to clients`,
            );
            return;
          }
        }
        break;
      case "setFileTransferConfiguration":
      case "setDisplaySpriteSheetName":
        {
          const clientRequestingSend = this.#clientsRequestingSend.get(device);
          const clientSendingToSelf = this.#clientsSendingToSelf.get(device);
          const clientSendingToDevice =
            this.#clientsSendingToDevice.get(device);

          _console.log({
            clientRequestingSend,
            clientSendingToSelf,
            clientSendingToDevice,
          });

          if (clientRequestingSend) {
            _console.log(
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
            _console.log(
              `no client to send fileTransfer metadata "${messageType}" response to`,
            );
          }
          return;
        }
        break;
      case "fileBytesTransferred":
      case "getFileBlock":
      case "getFileTransferConfiguration":
        _console.log(`skipping messageType "${messageType}"`);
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

    this.broadcast(
      this.#createDeviceServerMessage(device, ...deviceMessages),
      this.#allowDeviceToClients(device, deviceMessage),
    );
  }
  #onDeviceDisplayContextCommands(
    deviceEvent: DeviceEventMap["displayContextCommands"],
  ) {
    if (this.clients.length == 0) {
      return;
    }

    const { target: device, message } = deviceEvent;
    const { displayContextCommands } = message;
    _console.log("onDeviceDisplayContextCommands", displayContextCommands);
    if (!device.isConnected) {
      _console.warn("device isn't connected");
      return;
    }
    const serializedDisplayContextCommands = serializeDisplayContextCommands(
      device.displayManager,
      displayContextCommands,
    );
    // _console.log(
    //   "serializedDisplayContextCommands",
    //   serializedDisplayContextCommands,
    // );
    const deviceMessage = this.#createDeviceMessage(
      device,
      "displayContextCommands",
      new DataView(serializedDisplayContextCommands),
    );
    // _console.log("deviceMessage", deviceMessage);
    const deviceServerMessage = this.#createDeviceServerMessage(
      device,
      deviceMessage,
    );
    // @ts-expect-error
    ServerManager.broadcast(deviceServerMessage, undefined, undefined, false);
  }
  #onDeviceFileTransferStatus(
    deviceEvent: DeviceEventMap["fileTransferStatus"],
  ) {
    if (this.clients.length == 0) {
      return;
    }
    const { target: device, message } = deviceEvent;
    const { fileTransferStatus, fileType } = message;

    _console.log("#onDeviceFileTransferStatus", device, {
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
    if (this.clients.length == 0) {
      return;
    }

    const { target: device, message } = deviceEvent;
    _console.log("#onDeviceFileTransferComplete", message);
    if (!device.isConnected) {
      _console.warn("device isn't connected");
      return;
    }

    for (const [_fileConfiguration, _] of [
      ...this.#clientSentFileConfigurations.get(device)!,
    ]) {
      if (_fileConfiguration.removed) {
        _console.log(
          "removing fileConfiguration from #clientSentFileConfigurations",
          _fileConfiguration,
        );
        this.#clientSentFileConfigurations
          .get(device)!
          .delete(_fileConfiguration);

        this.#clientFileConfigurationMetaData
          .get(device)!
          .delete(_fileConfiguration);
      }
    }

    const { fileConfiguration } = message;

    if (
      !this.#clientSentFileConfigurations.get(device)!.has(fileConfiguration)
    ) {
      this.#clientSentFileConfigurations
        .get(device)!
        .set(fileConfiguration, new Map());
    }

    const fileTransferMetaData: DeviceMessage[] = [];
    switch (fileConfiguration.fileType) {
      case "tflite":
        // the model carries its own metadata
        break;
      case "spriteSheet":
        fileTransferMetaData.push(
          this.#createDeviceMessage(device, "setDisplaySpriteSheetName"),
        );
        break;
      case "cameraImage":
        break;
    }

    this.#clientFileConfigurationMetaData
      .get(device)!
      .set(fileConfiguration, fileTransferMetaData);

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
    _console.log(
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
    _console.log("#onScannerManagerScanner", scanner);
    this.#onScanner(scanner);
  }
  #onScanner(scanner: ScannerLike) {
    _console.log("#onScanner", scanner);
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
  };

  #onDeviceConnected(
    staticDeviceEvent: DeviceManagerEventMap["deviceConnected"],
  ) {
    const { device } = staticDeviceEvent.message;
    _console.log("onDeviceConnected", device.bluetoothId);
    addEventListeners(device, this.#boundDeviceListeners);
    this.#clientsWaitingToRequestSend.set(device, []);
    this.#clientsWaitingToRequestSendMetaData.set(device, new Map());
    this.#clientSentFileConfigurations.set(device, new Map());
    this.#clientFileConfigurationMetaData.set(device, new Map());
  }

  #onDeviceIncompatible(
    staticDeviceEvent: DeviceManagerEventMap["deviceIncompatible"],
  ) {
    const { device } = staticDeviceEvent.message;
    _console.log("onDeviceIncompatible", device.bluetoothId);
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
    _console.log("onDeviceNotConnected", device.bluetoothId);
    removeEventListeners(device, this.#boundDeviceListeners);
    this.#clientsWaitingToRequestSend.delete(device);
    this.#clientsWaitingToRequestSendMetaData.delete(device);
    this.#clientSentFileConfigurations.delete(device);
    this.#clientFileConfigurationMetaData.delete(device);
  }

  #onDeviceIsConnected(
    staticDeviceEvent: DeviceManagerEventMap["deviceIsConnected"],
  ) {
    const { device } = staticDeviceEvent.message;
    _console.log("onDeviceIsConnected", device.bluetoothId);
    this.broadcast(
      this.#createDeviceIsConnectedMessage(device),
      this.#allowDeviceToClients(device, "isConnected"),
    );
  }
  #createDeviceIsConnectedMessage(device: Device) {
    return this.#createDeviceServerMessage(device, {
      type: "isConnected",
      data: this.#isSharedDevice(device),
    });
  }

  #createDeviceServerMessage(device: Device, ...messages: DeviceMessage[]) {
    _console.log("#createDeviceServerMessage", ...messages);
    return createServerMessage({
      type: "deviceMessage",
      data: [device.bluetoothId!, createDeviceMessage(...messages)],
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
  #allowClientVibrationConfigurationToDevice(
    device: Device,
    client: ServerClient,
    vibrationConfiguration: VibrationConfiguration,
  ) {
    return ServerManager.clientVibrationConfigurationToDeviceGuardManager.evaluate(
      {
        device,
        // @ts-expect-error
        client,
        vibrationConfiguration,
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
      broadcastMessages: [],
      localBroadcastMessages: [],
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
    clientContext.broadcastMessages =
      clientContext.broadcastMessages.filter(Boolean);
    clientContext.localBroadcastMessages =
      clientContext.localBroadcastMessages.filter(Boolean);

    return clientContext;
  }

  #onClientMessage(
    messageType: ServerMessageType,
    dataView: DataView<ArrayBuffer>,
    clientContext: BaseServerClientContext<ServerClient>,
  ) {
    _console.log(
      `onClientMessage "${messageType}" (${dataView.byteLength} bytes)`,
    );

    const {
      client,
      responseMessages,
      localBroadcastMessages,
      broadcastMessages,
    } = clientContext;

    const message: ServerMessage = { type: messageType, data: dataView };

    if (!this.#allowClientToServer(client, message)) {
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
      _console.log(`ignoring "${messageType}" from an incompatible client`);
      return;
    }

    switch (messageType) {
      case "isScanningAvailable":
        if (this.#allowServerToClient(client, "isScanningAvailable")) {
          responseMessages.push(this.#isScanningAvailableMessage);
          this.#requiredMessageTypesSentToClients
            .get(client)!
            .add("isScanningAvailable");

          if (this.scanner.isScanningAvailable) {
            if (this.#allowServerToClient(client, "isScanning")) {
              responseMessages.push(this.#isScanningMessage);
              this.#requiredMessageTypesSentToClients
                .get(client)!
                .add("isScanning");
            }
          }
        }
        break;
      case "isScanning":
        if (this.#allowServerToClient(client, "isScanning")) {
          responseMessages.push(this.#isScanningMessage);
          this.#requiredMessageTypesSentToClients
            .get(client)!
            .add("isScanning");
        }
        break;
      case "startScan":
        this.scanner.startScan();
        break;
      case "stopScan":
        this.scanner.stopScan();
        break;
      case "discoveredDevices":
        if (this.#allowServerToClient(client, "discoveredDevices")) {
          responseMessages.push(this.#discoveredDevicesMessage);
          this.#requiredMessageTypesSentToClients
            .get(client)!
            .add("discoveredDevices");
        }
        break;
      case "connectToDevice":
        {
          const { string: deviceId, byteOffset } =
            parseStringFromDataView(dataView);
          let connectionType = undefined;
          if (byteOffset < dataView.byteLength) {
            connectionType = ConnectionTypes[dataView.getUint8(byteOffset)];
            _console.log(`connectToDevice ${deviceId} via ${connectionType}`);
          } else {
            _console.log(`connecting to device with id ${deviceId}...`);
          }
          const device = DeviceManager.availableDevices.find(
            (device) => device.bluetoothId == deviceId,
          );

          if (device && connectionType != this.scanner.connectionType) {
            // @ts-expect-error
            device.connect({ type: connectionType, reconnect: true });
          } else {
            this.scanner.connectToDevice(
              deviceId,
              connectionType as ClientConnectionType,
            );
          }
        }
        break;
      case "disconnectFromDevice":
        {
          const { string: deviceId } = parseStringFromDataView(dataView);
          if (!deviceId) {
            break;
          }
          let device = DeviceManager.availableDevices.find(
            (device) => device.bluetoothId == deviceId,
          );
          if (!device) {
            _console.error(`no device found with id ${deviceId}`);
            break;
          }
          _console.log(`disconnecting from device with id ${deviceId}...`);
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
      case "connectedDevices":
        if (this.#allowServerToClient(client, "connectedDevices")) {
          responseMessages.push(this.#connectedDevicesMessage);
          this.#requiredMessageTypesSentToClients
            .get(client)!
            .add("connectedDevices");
        }
        break;
      case "deviceMessage":
        {
          const { string: deviceId, byteOffset } =
            parseStringFromDataView(dataView);
          if (!deviceId) {
            break;
          }
          const device = this.#findSharedDevice(deviceId);
          if (!device) {
            _console.error(`no device found with id ${deviceId}`);
            break;
          }
          const _dataView = new DataView(
            dataView.buffer,
            dataView.byteOffset + byteOffset,
          );
          const clientDeviceContext = this.#parseClientDeviceMessage(
            client,
            device,
            _dataView,
          );
          if (clientDeviceContext) {
            const { deviceMessages, broadcastDeviceMessages } =
              clientDeviceContext;
            if (deviceMessages.length > 0) {
              responseMessages.push(
                this.#createDeviceServerMessage(device, ...deviceMessages),
              );
            }
            if (broadcastDeviceMessages.length > 0) {
              broadcastMessages.push(
                this.#createDeviceServerMessage(
                  device,
                  ...broadcastDeviceMessages,
                ),
              );
            }
          }
        }
        break;
      case "requiredDeviceInformation":
        {
          const { string: bluetoothId } = parseStringFromDataView(dataView);
          if (!bluetoothId) {
            _console.log("no string found in message");
            break;
          }
          const device = this.#findSharedDevice(bluetoothId);
          if (!device) {
            _console.log(`no device found with id ${bluetoothId}`);
            break;
          }

          const messages: DeviceMessage[] = [];

          [
            ...DeviceInformationMessageTypes,
            ...device._requiredInformationMessageTypes,
          ].forEach((messageType) => {
            if (
              device.latestConnectionMessages.has(messageType) &&
              this.#allowDeviceToClient(device, client, messageType)
            ) {
              messages.push(this.#createDeviceMessage(device, messageType));
            }
          });

          // the OTA channel's info, so the client knows it can update the device's firmware (and an incompatible
          // device's name)
          const { otaInfoMessage } = device._firmwareManager;
          if (
            otaInfoMessage &&
            this.#allowDeviceToClient(device, client, "ota")
          ) {
            messages.push({ type: "ota", data: otaInfoMessage });
          }

          if (device.hasCamera) {
            if (this.#allowDeviceToClient(device, client, "cameraData")) {
              messages.push(this.#createDeviceMessage(device, "cameraData"));
            }
          }

          if (device.isDisplayAvailable) {
            if (
              this.#allowDeviceToClient(
                device,
                client,
                "displayContextCommands",
              )
            ) {
              messages.push(
                this.#createDeviceMessage(device, "displayContextCommands"),
              );
            }
          }

          // the end of the required information (the client is connected once it has this and the above)
          if (device.latestConnectionMessages.has("getRequiredInformation")) {
            messages.push(
              this.#createDeviceMessage(device, "getRequiredInformation"),
            );
          }

          for (const [device, map] of [...this.#clientSentFileConfigurations]) {
            for (const [fileConfiguration, _] of [...map]) {
              if (
                fileConfiguration.fileType != "cameraImage" &&
                this.#allowDeviceFileToClientGuardManager(
                  device,
                  client,
                  fileConfiguration,
                )
              ) {
                const _messages = this.#sendDeviceFileConfigurationToClient(
                  device,
                  fileConfiguration,
                  client,
                  false,
                );
                if (_messages) {
                  messages.push(..._messages);
                }
              }
            }
          }

          const responseMessage = this.#createDeviceServerMessage(
            device,
            ...messages,
          );
          if (responseMessage) {
            responseMessages.push(responseMessage);
          } else {
            _console.log("no responseMessage for requiredDeviceInformation");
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
        _console.error(`uncaught messageType "${messageType}"`);
        break;
    }
    _console.log("responseMessages", responseMessages);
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
    _console.log("onDeviceMessage", device.bluetoothId, dataView);

    if (!this.#allowClientToDevice(client, device)) {
      return;
    }

    const clientDeviceContext: BaseServerClientDeviceContext<ServerClient> = {
      deviceMessages: [],
      broadcastDeviceMessages: [],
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
    clientDeviceContext.broadcastDeviceMessages =
      clientDeviceContext.broadcastDeviceMessages.filter(Boolean);

    return clientDeviceContext;
  }

  #clientsSendingToDevice: Map<Device, ServerClient> = new Map();
  #clientsRequestingSend: Map<Device, ServerClient> = new Map();
  #clientsWaitingToRequestSend: Map<Device, ServerClient[]> = new Map();
  #clientsWaitingToRequestSendMetaData: Map<
    Device,
    Map<ServerClient, DeviceMessage[]>
  > = new Map();
  #clientsSendingToSelf: Map<Device, ServerClient> = new Map();
  #appendClientSentFileConfigurations(device: Device, client: ServerClient) {
    _console.log("#appendClientSentFileConfigurations", device, client);
    const currentSentFileConfiguration =
      device._fileTransferManager.getCurrentFileConfiguration()!;
    _console.assertWithError(
      currentSentFileConfiguration,
      "currentSentFileConfiguration not found",
    );
    _console.log(
      "adding currentSentFileConfiguration to clientFileConfigurations",
    );
    if (
      !this.#clientSentFileConfigurations
        .get(device)!
        .has(currentSentFileConfiguration)
    ) {
      this.#clientSentFileConfigurations
        .get(device)!
        .set(currentSentFileConfiguration, new Map());
    }
    this.#clientSentFileConfigurations
      .get(device)!
      .get(currentSentFileConfiguration)!
      .set(client, {
        sent: true,
        initiated: false,
        bytesTransferred: currentSentFileConfiguration.length,
      });
    return currentSentFileConfiguration;
  }
  #onDoneTransferringFile(device: Device, client?: ServerClient) {
    _console.log("#onDoneTransferringFile", device, client);

    if (client) {
      const deviceMessages = this.#sendNextFileToClient(device, client);
      if (deviceMessages) {
        return deviceMessages;
      }
    }

    {
      let deviceMessages: DeviceMessage[] | undefined;
      let _client: ServerClient | undefined;
      this.clients.some((__client) => {
        if (__client == client) {
          return false;
        }
        deviceMessages = this.#sendNextFileToClient(device, __client);
        if (deviceMessages) {
          _client = __client;
        }
        return Boolean(_client);
      });
      if (deviceMessages && _client) {
        if (client == _client) {
          return deviceMessages;
        } else {
          this._sendToClient(
            _client,
            this.#createDeviceServerMessage(device, ...deviceMessages),
          );
        }
      }
    }

    const clientsWaitingToRequestSend =
      this.#clientsWaitingToRequestSend.get(device)!;
    if (clientsWaitingToRequestSend.length > 0) {
      const client = clientsWaitingToRequestSend.shift()!;
      _console.log("clientWaitingToRequestSend", client);
      this.#clientsRequestingSend.set(device, client);

      const messages = this.#clientsWaitingToRequestSendMetaData
        .get(device)!
        .get(client)!;
      this.#clientsWaitingToRequestSendMetaData.get(device)!.delete(client);
      messages.push({
        type: "fileTransferCommand",
        data: enumToDataView(FileTransferCommands, "startSend"),
      });
      _console.log("fileTransfer metadata", messages);

      const filteredTxMessages: TxMessage[] = [];
      messages.forEach((message) => {
        if (this.#allowClientToDevice(client, device, message)) {
          filteredTxMessages.push(message as TxMessage);
          device._onRemoteConnectionMessageSent(
            message.type as TxRxMessageType,
            message.data,
          );
        }
      });
      _console.log("filtered fileTransfer metadata", filteredTxMessages);
      device.connectionManager!.sendTxMessages(filteredTxMessages, true, true);
    }
  }
  #onDoneReceivingFileFromClient(
    device: Device,
    client: ServerClient,
    deviceMessages: DeviceMessage[],
  ) {
    _console.log("#onDoneReceivingFileFromClient", { device, client });

    this.#appendClientSentFileConfigurations(device, client);

    device._onRemoteConnectionMessageSent(
      "fileTransferStatus",
      enumToDataView(FileTransferStatuses, "idle"),
      false,
    );
    this.#clientsSendingToSelf.delete(device);
    _console.log("restoring device mtu");
    const resetMtuMessage = this.#createDeviceMessage(device, "getMtu");
    deviceMessages.push(resetMtuMessage);

    const fileTransferStatusDeviceMessage = this.#createDeviceMessage(
      device,
      "fileTransferStatus",
    );
    deviceMessages.push(fileTransferStatusDeviceMessage);

    const _deviceMessages = this.#onDoneTransferringFile(device, client);
    if (_deviceMessages) {
      deviceMessages.push(..._deviceMessages);
    }
  }

  #clientSentFileConfigurations: Map<
    Device,
    Map<ExtendedFileConfiguration, Map<ServerClient, BaseServerClientMetaData>>
  > = new Map();
  #clientFileConfigurationMetaData: Map<
    Device,
    Map<ExtendedFileConfiguration, DeviceMessage[]>
  > = new Map();
  #sendFileBlockToClient(
    device: Device,
    client: ServerClient,
    fileConfiguration: ExtendedFileConfiguration,
    metadata: BaseServerClientMetaData,
  ) {
    _console.log(
      "#sendFileBlockToClient",
      device,
      client,
      fileConfiguration,
      metadata,
    );
    const deviceMessages: DeviceMessage[] = [];
    if (!metadata.initiated) {
      metadata.initiated = true;
      metadata.bytesTransferred = 0;
    }
    const maxBlockLength = this.clientMtu - 3;
    const block = fileConfiguration.buffer.slice(
      metadata.bytesTransferred,
      metadata.bytesTransferred + maxBlockLength,
    );
    const blockLength = block.byteLength;
    _console.log(
      `sending ${blockLength} bytes [${metadata.bytesTransferred}-${metadata.bytesTransferred + blockLength}]/${fileConfiguration.buffer.byteLength} (${(100 * (metadata.bytesTransferred + blockLength)) / fileConfiguration.buffer.byteLength}%)`,
      metadata,
    );
    _console.assertWithError(blockLength > 0, "blockLength cannot be 0");
    metadata.bytesTransferred += blockLength;
    metadata.sent =
      metadata.bytesTransferred == fileConfiguration.buffer.byteLength;
    const fileBlockDeviceMessage = this.#createDeviceMessage(
      device,
      "getFileBlock",
      new DataView(block),
    );
    deviceMessages.push(fileBlockDeviceMessage);

    if (metadata.sent) {
      _console.log("finished sending file to client");
      const idleFileTransferStatusMessage = this.#createDeviceMessage(
        device,
        "fileTransferStatus",
        enumToDataView(FileTransferStatuses, "idle"),
      );
      deviceMessages.push(idleFileTransferStatusMessage);

      const _deviceMessages = this.#onDoneSendingFileToClient(
        device,
        client,
        fileConfiguration,
      );
      deviceMessages.push(..._deviceMessages);
    }
    return deviceMessages;
  }
  #sendNextFileToClient(device: Device, client: ServerClient) {
    _console.log("#sendNextFileToClient", device, client);

    let nextFileConfiguration: ExtendedFileConfiguration | undefined;
    _console.log("finding next fileConfiguration to send");
    if (this.#clientSentFileConfigurations.has(device)) {
      for (const [_fileConfiguration, map] of [
        ...this.#clientSentFileConfigurations.get(device)!.entries(),
      ]) {
        if (map.has(client)) {
          const metadata = map.get(client)!;
          const { sent, initiated } = metadata;
          if (!sent && !initiated) {
            if (
              this.#allowDeviceFileToClientGuardManager(
                device,
                client,
                _fileConfiguration,
              )
            ) {
              _console.log("found nextFileConfiguration", _fileConfiguration);
              nextFileConfiguration = _fileConfiguration;
            }
            break;
          }
        }
      }
    }
    _console.log("nextFileConfiguration", nextFileConfiguration);

    if (nextFileConfiguration) {
      _console.log(
        "sending followup nextFileConfiguration",
        nextFileConfiguration,
      );
      const _deviceMessages = this.#sendDeviceFileConfigurationToClient(
        device,
        nextFileConfiguration,
        client,
        false,
      );
      return _deviceMessages;
    }
  }
  #onDoneSendingFileToClient(
    device: Device,
    client: ServerClient,
    fileConfiguration: ExtendedFileConfiguration,
  ) {
    _console.log(
      "#onDoneSendingFileToClient",
      device,
      client,
      fileConfiguration,
    );

    const deviceMessages: DeviceMessage[] = [];

    switch (fileConfiguration.fileType) {
      case "spriteSheet":
        {
          const spriteSheetFileConfiguration =
            fileConfiguration as DisplaySpriteSheetFileConfiguration;
          const displaySpriteSheetIndexDeviceMessage =
            this.#createDeviceMessage(
              device,
              "displaySpriteSheetIndex",
              valueToUInt8DataView(
                spriteSheetFileConfiguration.spriteSheetIndex!,
              ),
            );
          deviceMessages.push(displaySpriteSheetIndexDeviceMessage);
        }
        break;
      case "tflite":
        {
          deviceMessages.push(
            this.#createDeviceMessage(device, "tfliteStatus"),
            this.#createDeviceMessage(device, "getTfliteModel"),
          );
        }
        break;
      case "cameraImage":
        break;
      default:
        _console.log(`uncaught fileType "${(fileConfiguration as { fileType: string }).fileType}"`);
        break;
    }

    const _deviceMessages = this.#onDoneTransferringFile(device, client);
    if (_deviceMessages) {
      deviceMessages.push(..._deviceMessages);
    }

    return deviceMessages;
  }
  #sendDeviceFileConfigurationToClient(
    device: Device,
    fileConfiguration: ExtendedFileConfiguration,
    client: ServerClient,
    sendImmediately = true,
  ) {
    _console.log(
      "#sendDeviceFileConfigurationToClient",
      device,
      fileConfiguration,
      client,
      { sendImmediately },
    );

    switch (fileConfiguration.fileType) {
      case "tflite":
      case "spriteSheet":
      case "cameraImage":
        break;
      default:
        _console.log(`not sending fileType "${(fileConfiguration as { fileType: string }).fileType}"`);
        return;
    }

    const map = this.#clientSentFileConfigurations
      .get(device)!
      .get(fileConfiguration)!;
    _console.assertWithError(map, "map not found");

    let metadata = map.get(client);
    if (metadata) {
      const { sent, initiated } = map.get(client)!;
      if (initiated) {
        _console.log("already initiated");
        return;
      }
      if (sent) {
        _console.log("already sent file");
        return;
      }
    } else {
      metadata = {
        bytesTransferred: 0,
      };
      map.set(client, metadata);
    }

    const isBusy = this.#isBusyTransferringFile(device, client);
    _console.log({ isBusy, metadata });

    if (isBusy) {
      _console.log("currently busy - will send later");
    } else {
      _console.log("not busy - sending file to client");
      const receivingFileTransferStatusDeviceMessage =
        this.#createDeviceMessage(
          device,
          "fileTransferStatus",
          enumToDataView(FileTransferStatuses, "receiving"),
        );
      const deviceMessages: DeviceMessage[] = [
        receivingFileTransferStatusDeviceMessage,
      ];

      const fileMetaData = this.#clientFileConfigurationMetaData
        .get(device)!
        .get(fileConfiguration)!;
      deviceMessages.unshift(...fileMetaData);

      // (the stored file, as is: uncompressed, with its header)
      const fileTransferConfigurationDeviceMessage = this.#createDeviceMessage(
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
      );
      deviceMessages.unshift(fileTransferConfigurationDeviceMessage);

      const _deviceMessages = this.#sendFileBlockToClient(
        device,
        client,
        fileConfiguration,
        metadata,
      );
      if (_deviceMessages) {
        deviceMessages.push(..._deviceMessages);
      }

      if (sendImmediately) {
        this._sendToClient(
          client,
          this.#createDeviceServerMessage(device, ...deviceMessages),
        );
      }

      return deviceMessages;
    }
  }

  #filterClientToDeviceTxMessage(
    client: ServerClient,
    device: Device,
    dataView: DataView<ArrayBuffer>,
    deviceMessages: DeviceMessage[],
    broadcastDeviceMessages: DeviceMessage[],
  ) {
    const filteredTxMessages: TxMessage[] = [];
    parseIdMessages(
      dataView,
      TxRxMessageIds,
      (messageType, dataView) => {
        _console.log("filtering txMessage", { messageType, dataView });

        let message: DeviceMessage = { type: messageType, data: dataView };

        if (device.connectionStatus == "incompatible") {
          // (only the OTA channel is used with an incompatible device)
          _console.log(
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
              _console.log("trimming sensorConfiguration...");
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
              _console.log("trimmed sensorConfiguration", sensorConfiguration);
              const sensorConfigurationData =
                serializeSensorConfiguration(sensorConfiguration);
              if (sensorConfigurationData.byteLength > 0) {
                message.data = sensorConfigurationData;
              } else {
                _console.log(
                  "no sensorConfigurationData - sending existing sensorConfiguration",
                );
                const getSensorConfigurationMessage = this.#createDeviceMessage(
                  device,
                  "getSensorConfiguration",
                );
                if (true) {
                  // responds directly back to the client without a device roundtrip
                  deviceMessages.push(getSensorConfigurationMessage);
                  return;
                } else {
                  // does a roundtrip with the device
                  message = getSensorConfigurationMessage;
                }
              }
            }
            break;
          case "triggerVibration":
            if (
              !ServerManager.clientVibrationConfigurationToDeviceGuardManager
                .isEmpty
            ) {
              _console.log("trimming vibrationConfigurations...");
              const vibrationConfigurations =
                parseVibrationConfigurations(dataView);
              _console.log("vibrationConfigurations", vibrationConfigurations);

              const filteredVibrationConfigurations =
                vibrationConfigurations.filter((vibrationConfiguration) =>
                  this.#allowClientVibrationConfigurationToDevice(
                    device,
                    client,
                    vibrationConfiguration,
                  ),
                );
              _console.log(
                "filteredVibrationConfigurations",
                filteredVibrationConfigurations,
              );

              const serializedFilteredVibrationConfigurations =
                serializeVibrationConfigurations(
                  filteredVibrationConfigurations,
                );
              _console.log(
                "serializedFilteredVibrationConfigurations",
                serializedFilteredVibrationConfigurations,
              );

              if (serializedFilteredVibrationConfigurations.byteLength == 0) {
                _console.log(
                  "empty serializedFilteredVibrationConfigurations - skipping",
                );
                return;
              }
              message.data = serializedFilteredVibrationConfigurations;
            }
            break;
          case "displayContextCommands":
            {
              const displayContextCommands = parseDisplayContextCommands(
                device.displayManager,
                dataView,
              );
              _console.log(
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
              _console.log(
                "filteredDisplayContextCommands",
                filteredDisplayContextCommands,
              );

              const partitionedFilteredDisplayContextCommands: DisplayContextCommand[][] =
                [];
              let sendRemaining = false;

              if (true) {
                let lastCommandToSendImmediatelyIndex = -1;
                for (
                  let index = filteredDisplayContextCommands.length - 1;
                  index >= 0;
                  index--
                ) {
                  const displayContextCommand =
                    filteredDisplayContextCommands[index];
                  const shouldSendImmediately =
                    ShowDisplayContextCommandTypes.includes(
                      displayContextCommand.type as ShowDisplayContextCommandType,
                    );
                  if (shouldSendImmediately) {
                    lastCommandToSendImmediatelyIndex = index;
                    break;
                  }
                }

                sendRemaining =
                  lastCommandToSendImmediatelyIndex == -1 ||
                  lastCommandToSendImmediatelyIndex ==
                    filteredDisplayContextCommands.length - 1;
                if (sendRemaining) {
                  partitionedFilteredDisplayContextCommands.push(
                    filteredDisplayContextCommands,
                  );
                } else {
                  partitionedFilteredDisplayContextCommands.push(
                    filteredDisplayContextCommands.slice(
                      0,
                      lastCommandToSendImmediatelyIndex + 1,
                    ),
                  );
                  partitionedFilteredDisplayContextCommands.push(
                    filteredDisplayContextCommands.slice(
                      lastCommandToSendImmediatelyIndex + 1,
                    ),
                  );
                }
              } else {
                partitionedFilteredDisplayContextCommands.push([]);
                filteredDisplayContextCommands.forEach(
                  (displayContextCommand, index) => {
                    const shouldSendImmediately =
                      ShowDisplayContextCommandTypes.includes(
                        displayContextCommand.type as ShowDisplayContextCommandType,
                      );
                    const isLast =
                      index == filteredDisplayContextCommands.length - 1;

                    const _filteredDisplayContextCommands =
                      partitionedFilteredDisplayContextCommands.at(-1)!;

                    const endsWithSendImmediately =
                      _filteredDisplayContextCommands.length > 0 &&
                      ShowDisplayContextCommandTypes.includes(
                        _filteredDisplayContextCommands.at(-1)!
                          .type as ShowDisplayContextCommandType,
                      );

                    _console.log({
                      isLast,
                      shouldSendImmediately,
                      endsWithSendImmediately,
                      _filteredDisplayContextCommands,
                    });

                    if (!shouldSendImmediately && endsWithSendImmediately) {
                      partitionedFilteredDisplayContextCommands.push([]);
                    }

                    _filteredDisplayContextCommands.push(displayContextCommand);

                    if (shouldSendImmediately && isLast) {
                      sendRemaining = true;
                    }
                  },
                );
              }
              _console.log(
                "partitionedFilteredDisplayContextCommands",
                partitionedFilteredDisplayContextCommands,
                { sendRemaining },
              );
              partitionedFilteredDisplayContextCommands.forEach(
                (_filteredDisplayContextCommands, index) => {
                  const isLast =
                    index ==
                    partitionedFilteredDisplayContextCommands.length - 1;
                  const sendImmediately = !isLast || sendRemaining;
                  _console.log(
                    "filteredDisplayContextCommands",
                    _filteredDisplayContextCommands,
                    { isLast, sendImmediately },
                  );
                  device.displayManager.runContextCommands(
                    _filteredDisplayContextCommands,
                    sendImmediately,
                  );
                },
              );
              return;
            }
            break;
          case "setFileTransferConfiguration":
          case "setDisplaySpriteSheetName":
            {
              const map =
                this.#clientsWaitingToRequestSendMetaData.get(device)!;
              if (!map.has(client)) {
                map.set(client, []);
              }
              const messages = map.get(client)!;
              _console.log("storing message in fileTransferMetaData", message);
              messages.push(message);
              return;
            }
            break;
          case "fileTransferCommand":
            {
              const fileTransferCommandEnum = dataView.getUint8(0);
              const fileTransferCommand =
                FileTransferCommands[fileTransferCommandEnum];
              _console.assertEnumWithError(
                FileTransferCommands,
                fileTransferCommand,
              );

              const isClientSendingToSelf =
                client == this.#clientsSendingToSelf.get(device);
              const isClientSendingToDevice =
                client == this.#clientsSendingToDevice.get(device);
              const isClientReceivingFileFromSelf =
                this.#isClientBusyReceivingFileFromSelf(client, device);
              const isBusy = this.#isBusyTransferringFile(device, client);

              _console.log({
                isBusy,
                fileTransferCommand,
                isClientSendingToSelf,
                isClientSendingToDevice,
                isClientReceivingFileFromSelf,
              });

              if (isBusy) {
                _console.log("busy transferring file");
                switch (fileTransferCommand) {
                  case "startSend":
                    _console.log(
                      "adding client to #clientsWaitingToRequestSend...",
                    );
                    if (
                      !this.#clientsWaitingToRequestSend
                        .get(device)!
                        .includes(client)
                    ) {
                      this.#clientsWaitingToRequestSend
                        .get(device)!
                        .push(client);
                    } else {
                      _console.error(
                        "client already in #clientsWaitingToRequestSend",
                      );
                    }
                    break;
                  case "startReceive":
                    _console.log("adding client to receive queue...");
                    // FILL - add to queue
                    break;
                  case "cancel":
                    if (isClientSendingToSelf) {
                      _console.log("cancelling client sending file to self");
                      this.#onDoneReceivingFileFromClient(
                        device,
                        client,
                        deviceMessages,
                      );
                      return;
                    } else if (isClientReceivingFileFromSelf) {
                      _console.log("cancelling client receiving file to self");
                      // FILL
                      return;
                    } else if (isClientSendingToDevice) {
                      _console.log("cancelling client sending file to device");
                    } else {
                      _console.error(
                        "not allowing client to cancel device file transfer",
                      );
                      return;
                    }
                    break;
                }
                return;
              } else {
                switch (fileTransferCommand) {
                  case "startSend":
                    _console.log("adding client to #clientsRequestingSend");
                    this.#clientsRequestingSend.set(device, client);

                    const fileTransferMetaDataMessages =
                      this.#clientsWaitingToRequestSendMetaData
                        .get(device)!
                        .get(client)!;
                    this.#clientsWaitingToRequestSendMetaData
                      .get(device)!
                      .delete(client);

                    _console.log(
                      "fileTransferMetaDataMessages",
                      fileTransferMetaDataMessages,
                    );

                    fileTransferMetaDataMessages.forEach((message) => {
                      if (this.#allowClientToDevice(client, device, message)) {
                        filteredTxMessages.push(message as TxMessage);
                        device._onRemoteConnectionMessageSent(
                          message.type as TxRxMessageType,
                          message.data,
                        );
                      }
                    });
                    break;
                  case "startReceive":
                    // FILL
                    break;
                  case "cancel":
                    _console.error("device is not busy - no reason to cancel");
                    break;
                }
              }
            }
            break;
          case "fileBytesTransferred":
            if (this.#isClientBusyReceivingFileFromSelf(client, device)) {
              const bytesTransferred = dataView.getUint32(0, true);
              const fileConfiguration =
                this.#getCurrentFileConfigurationSendingToClientDevice(
                  client,
                  device,
                )!;
              const metadata = this.#clientSentFileConfigurations
                .get(device)!
                .get(fileConfiguration)!
                .get(client)!;
              _console.log({ bytesTransferred, fileConfiguration, metadata });

              if (metadata.bytesTransferred != bytesTransferred) {
                _console.log(
                  `invalid bytesTransferred - expected ${metadata.bytesTransferred}, got ${bytesTransferred} - cancelling`,
                );

                metadata.initiated = false;
                metadata.bytesTransferred = 0;

                const idleFileTransferStatusMessage = this.#createDeviceMessage(
                  device,
                  "fileTransferStatus",
                  enumToDataView(FileTransferStatuses, "idle"),
                );
                deviceMessages.push(idleFileTransferStatusMessage);

                const _deviceMessages = this.#sendNextFileToClient(
                  device,
                  client,
                );
                if (_deviceMessages) {
                  deviceMessages.push(..._deviceMessages);
                }
                return;
              }

              const _deviceMessages = this.#sendFileBlockToClient(
                device,
                client,
                fileConfiguration,
                metadata,
              );
              if (_deviceMessages) {
                deviceMessages.push(..._deviceMessages);
              }

              return;
            }
            break;
          case "setFileBlock":
            {
              const isClientSendingToSelf =
                client == this.#clientsSendingToSelf.get(device);
              const isDeviceConnectedDirectly =
                device.connectionType != "client";
              const isClientSendingToDevice =
                client == this.#clientsSendingToDevice.get(device);

              _console.log({
                isClientSendingToSelf,
                isDeviceConnectedDirectly,
                isClientSendingToDevice,
              });

              let sentToDevice = false;

              device.addEventListener(
                "fileTransferProgress",
                async (event) => {
                  const { message } = event;
                  const { isComplete, fileType, fileConfiguration } = message;
                  let { bytesTransferred } = message;

                  _console.log("intercepted fileTransferProgress", message, {
                    sentToDevice,
                  });

                  if (isComplete && !isClientSendingToSelf) {
                    this.#appendClientSentFileConfigurations(device, client);
                  }

                  const deviceMessages: DeviceMessage[] = [];

                  if (isComplete) {
                    switch (fileConfiguration!.fileType) {
                      case "tflite":
                        {
                          // @ts-expect-error
                          device._tfliteManager.onFileConfiguration(
                            fileConfiguration!,
                          );
                        }
                        break;
                      case "spriteSheet":
                        {
                          const arrayBuffer = fileConfiguration!.buffer;
                          const dataView = new DataView(arrayBuffer);
                          const parsedSpriteSheet =
                            device.parseDisplaySpriteSheet(
                              dataView,
                              device.pendingDisplaySpriteSheetName,
                            );
                          if (!isClientSendingToSelf) {
                            device.displayManager.pendingSpriteSheet =
                              parsedSpriteSheet;
                          }
                          await device.uploadDisplaySpriteSheet(
                            parsedSpriteSheet,
                          );
                        }
                        break;
                    }
                  }

                  if (!sentToDevice) {
                    _console.log(
                      "relaying fileBytesTransferred back to client directly",
                    );
                    const fileBytesTransferredDeviceMessage =
                      this.#createDeviceMessage(
                        device,
                        "fileBytesTransferred",
                        valueToUInt32DataView(bytesTransferred, true),
                      );

                    deviceMessages.push(fileBytesTransferredDeviceMessage);
                  }

                  if (isComplete && isClientSendingToSelf) {
                    _console.log("client done sending file to self");

                    switch (fileType) {
                      case "tflite":
                        {
                          deviceMessages.push(
                            this.#createDeviceMessage(device, "tfliteStatus"),
                            this.#createDeviceMessage(device, "getTfliteModel"),
                          );
                        }
                        break;
                      case "spriteSheet":
                        {
                          const displaySpriteSheetIndexDeviceMessage =
                            this.#createDeviceMessage(
                              device,
                              "displaySpriteSheetIndex",
                            );
                          deviceMessages.push(
                            displaySpriteSheetIndexDeviceMessage,
                          );
                        }
                        break;
                    }

                    this.#onDoneReceivingFileFromClient(
                      device,
                      client,
                      deviceMessages,
                    );
                  }

                  if (deviceMessages.length > 0) {
                    _console.log(
                      "sending fileTransfer deviceMessages to client",
                      deviceMessages,
                    );
                    this._sendToClient(
                      client,
                      this.#createDeviceServerMessage(
                        device,
                        ...deviceMessages,
                      ),
                    );
                  }
                },
                {
                  once: true,
                },
              );

              if (isClientSendingToSelf) {
                _console.log("parsing file block sent from client");
                device._onRemoteConnectionMessageSent(messageType, dataView);
                return;
              } else {
                const fileBytesTransferred =
                  device._fileTransferManager.bytesTransferred;
                const fileHeaderLength =
                  device._fileTransferManager.indirectSentBlocks.length == 0
                    ? dataView.getUint16(0, true)
                    : device._fileTransferManager.headerLength!;

                const headerBytesRemaining = Math.max(
                  0,
                  fileHeaderLength - fileBytesTransferred,
                );
                const didSendHeader = headerBytesRemaining == 0;
                _console.log({
                  fileBytesTransferred,
                  fileHeaderLength,
                  headerBytesRemaining,
                  didSendHeader,
                });

                const data = message.data as DataView;

                const nonHeaderData = data.buffer.slice(headerBytesRemaining);
                _console.log("nonHeaderData", nonHeaderData);

                if (
                  nonHeaderData.byteLength > 0 ||
                  !isDeviceConnectedDirectly
                ) {
                  if (isDeviceConnectedDirectly) {
                    _console.log("relaying nonHeaderData", nonHeaderData);
                    message.data = nonHeaderData;
                  }
                  device.addEventListener(
                    "fileBytesTransferred",
                    (event) => {
                      let { bytesTransferred } = event.message;

                      if (isDeviceConnectedDirectly) {
                        bytesTransferred +=
                          device._fileTransferManager.headerLength!;
                      }
                      _console.log(
                        `relaying bytesTransferred ${bytesTransferred} (+${device._fileTransferManager.headerLength!})`,
                      );

                      const fileBytesTransferredDeviceMessage =
                        this.#createDeviceMessage(
                          device,
                          "fileBytesTransferred",
                          valueToUInt32DataView(bytesTransferred, true),
                        );

                      this._sendToClient(
                        client,
                        this.#createDeviceServerMessage(
                          device,
                          fileBytesTransferredDeviceMessage,
                        ),
                      );
                    },
                    { once: true },
                  );
                } else {
                  _console.log(
                    "nonHeaderData is empty - parsing client file block locally",
                  );
                  device._onRemoteConnectionMessageSent(messageType, dataView);
                  return;
                }
              }
              sentToDevice = true;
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
  #parseClientDeviceMessageCallback(
    messageType: ConnectionMessageType,
    dataView: DataView<ArrayBuffer>,
    clientDeviceContext: BaseServerClientDeviceContext<ServerClient>,
  ) {
    _console.log(
      `clientDeviceMessage ${messageType} (${dataView.byteLength} bytes)`,
    );

    const { client, device, deviceMessages, broadcastDeviceMessages } =
      clientDeviceContext;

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
            broadcastDeviceMessages,
          );
          _console.log("filteredTxMessages", filteredTxMessages);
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

  protected sendClientContext(
    clientContext: BaseServerClientContext<ServerClient>,
  ) {
    _console.log("sendClientContext", clientContext);

    clientContext.responseMessages =
      clientContext.responseMessages.filter(Boolean);
    clientContext.broadcastMessages =
      clientContext.broadcastMessages.filter(Boolean);
    clientContext.localBroadcastMessages =
      clientContext.localBroadcastMessages.filter(Boolean);

    const responseMessage = concatenateArrayBuffers(
      clientContext.responseMessages,
    );
    _console.log(`sending ${responseMessage.byteLength} bytes to client...`);
    this._sendToClient(clientContext.client, responseMessage, true);

    const localBroadcastMessage = concatenateArrayBuffers(
      clientContext.localBroadcastMessages,
    );
    _console.log(
      `locally broadcasting ${localBroadcastMessage.byteLength} bytes...`,
    );
    this.broadcast(
      localBroadcastMessage,
      undefined,
      [clientContext.client],
      true,
    );

    const broadcastMessage = concatenateArrayBuffers(
      clientContext.broadcastMessages,
    );
    _console.log(`broadcasting ${broadcastMessage.byteLength} bytes...`);
    // @ts-expect-error
    ServerManager.broadcast(
      broadcastMessage,
      undefined,
      // @ts-expect-error
      [clientContext.client],
      true,
    );
  }
}

export default BaseServer;

import { default as ServerManager } from "./ServerManager.ts";
import BaseClient from "./BaseClient.ts";
import { DiscoveredDevice, ScannerManager } from "../index.ts";
import {
  BoundScannerManagerEventListeners,
  ScannerManagerEventMap,
} from "../scanner/ScannerManager.ts";
import { ScannerLike } from "../scanner/Scanner.ts";
