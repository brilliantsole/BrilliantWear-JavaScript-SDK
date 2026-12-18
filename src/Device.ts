import { createConsole } from "./utils/Console.ts";
import EventDispatcher, {
  EventDispatcherOptions,
  EventDispatcherTypes,
} from "./utils/EventDispatcher.ts";
import {
  TxMessage,
  TxRxMessageType,
  ConnectionStatus,
  ConnectionMessageType,
  MetaConnectionMessageTypes,
  BatteryLevelMessageTypes,
  ConnectionEventTypes,
  ConnectionStatusEventMessages,
  ConnectOptions,
} from "./connection/BaseConnectionManager.ts";
import { ConnectionManager } from "./connection/ConnectionManager.ts";
import { isInBrowser, isInNode } from "./utils/environment.ts";
import WebBluetoothConnectionManager from "./connection/bluetooth/WebBluetoothConnectionManager.ts";
import SensorConfigurationManager, {
  SendSensorConfigurationMessagesCallback,
  SensorConfiguration,
  SensorConfigurationEventDispatcher,
  SensorConfigurationEventMessages,
  SensorConfigurationEventTypes,
  SensorConfigurationMessageType,
  SensorConfigurationMessageTypes,
} from "./sensor/SensorConfigurationManager.ts";
import SensorDataManager, {
  SensorDataEventMessages,
  SensorDataEventTypes,
  SensorDataMessageType,
  SensorDataMessageTypes,
  SensorType,
  ContinuousSensorTypes,
  SensorDataEventDispatcher,
  RequiredPressureMessageTypes,
  SensorMetaDataEventDispatcher,
  SensorMetaDataMessageTypes,
  SensorMetaDataMessageType,
  SensorMetaDataEventTypes,
  SensorMetaDataEventMessages,
  RequiredSensorMetaDataMessageTypes,
  CountableSensorTypes,
} from "./sensor/SensorDataManager.ts";
import VibrationManager, {
  SendVibrationMessagesCallback,
  VibrationConfiguration,
  VibrationEventDispatcher,
  VibrationEventTypes,
  VibrationMessageType,
  VibrationMessageTypes,
} from "./actuator/vibration/VibrationManager.ts";
import FileTransferManager, {
  FileTransferEventTypes,
  FileTransferEventMessages,
  FileTransferEventDispatcher,
  SendFileTransferMessagesCallback,
  FileTransferMessageTypes,
  FileTransferMessageType,
  FileType,
  FileTypes,
  RequiredFileTransferMessageTypes,
  SendFileCallback,
  OnParseFileCallback,
  ExtendedFileConfiguration,
  OnFileConfigurationCallback,
} from "./FileTransferManager.ts";
import TfliteManager, {
  TfliteEventTypes,
  TfliteEventMessages,
  TfliteEventDispatcher,
  SendTfliteMessagesCallback,
  TfliteMessageTypes,
  TfliteMessageType,
  TfliteSensorTypes,
  TfliteFileConfiguration,
  TfliteSensorType,
  RequiredTfliteMessageTypes,
} from "./tflite/TfliteManager.ts";
import FirmwareManager, {
  FirmwareEventDispatcher,
  FirmwareEventMessages,
  FirmwareEventTypes,
  FirmwareMessageType,
  FirmwareMessageTypes,
} from "./firmware/FirmwareManager.ts";
import DeviceInformationManager, {
  DeviceInformationEventDispatcher,
  DeviceInformationEventTypes,
  DeviceInformationType,
  DeviceInformationTypes,
  DeviceInformationEventMessages,
} from "./DeviceInformationManager.ts";
import InformationManager, {
  DeviceType,
  InformationEventDispatcher,
  InformationEventTypes,
  InformationMessageType,
  InformationMessageTypes,
  InformationEventMessages,
  SendInformationMessagesCallback,
} from "./InformationManager.ts";
import { FileLike } from "./utils/ArrayBufferUtils.ts";
import CameraManager, {
  CameraEventDispatcher,
  CameraEventMessages,
  CameraEventTypes,
  CameraMessageType,
  CameraMessageTypes,
  RequiredCameraMessageTypes,
  SendCameraMessagesCallback,
} from "./sensor/camera/CameraManager.ts";
import MicrophoneManager, {
  MicrophoneEventDispatcher,
  MicrophoneEventMessages,
  MicrophoneEventTypes,
  MicrophoneMessageType,
  MicrophoneMessageTypes,
  RequiredMicrophoneMessageTypes,
  SendMicrophoneMessagesCallback,
} from "./sensor/microphone/MicrophoneManager.ts";
import DisplayManager, {
  DisplayEventDispatcher,
  DisplayEventMessages,
  DisplayEventTypes,
  DisplayMessageType,
  DisplayMessageTypes,
  RequiredDisplayMessageTypes,
  SendDisplayMessagesCallback,
} from "./actuator/display/DisplayManager.ts";
import WifiManager, {
  RequiredWifiMessageTypes,
  SendWifiMessagesCallback,
  WifiEventDispatcher,
  WifiEventMessages,
  WifiEventTypes,
  WifiMessageType,
  WifiMessageTypes,
} from "./WifiManager.ts";
import WebSocketConnectionManager from "./connection/websocket/WebSocketConnectionManager.ts";

/** NODE_START */ import UDPConnectionManager from "./connection/udp/UDPConnectionManager.ts"; /** NODE_END */

import autoBind from "auto-bind";
import LedManager, {
  LedEventDispatcher,
  LedEventMessages,
  LedEventTypes,
  LedMessageType,
  LedMessageTypes,
  SendLedMessagesCallback,
} from "./actuator/led/LEDManager.ts";
import { DeviceManager } from "./index.ts";
import {
  RequiredTrackpadMessageTypes,
  TrackpadMessageType,
  TrackpadMessageTypes,
  TrackpadSensorTypes,
} from "./sensor/trackpad/TrackpadSensorDataManager.ts";

const _console = createConsole("Device", { log: false });

export const DeviceEventTypes = [
  "connectionMessage",
  ...ConnectionEventTypes,
  ...MetaConnectionMessageTypes,
  ...BatteryLevelMessageTypes,
  ...InformationEventTypes,
  ...DeviceInformationEventTypes,
  ...SensorConfigurationEventTypes,
  ...SensorDataEventTypes,
  ...VibrationEventTypes,
  ...FileTransferEventTypes,
  ...TfliteEventTypes,
  ...WifiEventTypes,
  ...CameraEventTypes,
  ...MicrophoneEventTypes,
  ...DisplayEventTypes,
  ...SensorMetaDataEventTypes,
  ...LedEventTypes,
  ...FirmwareEventTypes,
] as const;
export type DeviceEventType = (typeof DeviceEventTypes)[number];

export interface DeviceEventMessages
  extends
    ConnectionStatusEventMessages,
    DeviceInformationEventMessages,
    InformationEventMessages,
    SensorDataEventMessages,
    SensorConfigurationEventMessages,
    TfliteEventMessages,
    FileTransferEventMessages,
    WifiEventMessages,
    CameraEventMessages,
    MicrophoneEventMessages,
    DisplayEventMessages,
    SensorMetaDataEventMessages,
    LedEventMessages,
    FirmwareEventMessages {
  batteryLevel: { batteryLevel: number };
  connectionMessage: {
    messageType: ConnectionMessageType;
    dataView: DataView<ArrayBuffer>;
  };
}

export type SendMessagesCallback<MessageType extends string> = (
  messages?: { type: MessageType; data?: ArrayBuffer }[],
  sendImmediately?: boolean,
) => Promise<void>;

export type SendSmpMessageCallback = (data: ArrayBuffer) => Promise<void>;

export type DeviceEventDispatcherTypes = EventDispatcherTypes<
  Device,
  DeviceEventType,
  DeviceEventMessages
>;
export type DeviceEvent = DeviceEventDispatcherTypes["Event"];
export type DeviceEventMap = DeviceEventDispatcherTypes["EventMap"];
export type DeviceEventListenerMap =
  DeviceEventDispatcherTypes["EventListenerMap"];
export type DeviceEventDispatcher =
  DeviceEventDispatcherTypes["EventDispatcher"];
export type BoundDeviceEventListeners =
  DeviceEventDispatcherTypes["BoundEventListeners"];

export const RequiredInformationConnectionMessages: TxRxMessageType[] = [
  "isCharging",
  "getBatteryCurrent",
  "getId",
  "getMtu",

  "getName",
  "getType",
  "getCurrentTime",
  "getSensorConfiguration",
  "getSensorScalars",

  "getVibrationLocations",

  "getFileTypes",

  "isWifiAvailable",
  "isDisplayAvailable",
  "getLedInformation",
];

class Device {
  // DEVICE MANAGER
  private static OnDevice: (device: Device) => void;
  private static OnDeviceConnectionStatusUpdated: (
    device: Device,
    connectionStatus: ConnectionStatus,
  ) => void;

  get bluetoothId() {
    return this.#connectionManager?.bluetoothId;
  }

  get isAvailable() {
    return this.#connectionManager?.isAvailable;
  }

  constructor() {
    autoBind(this);

    this.#deviceInformationManager.eventDispatcher = this
      .#eventDispatcher as DeviceInformationEventDispatcher;

    this._informationManager.sendMessages = this
      .sendTxMessages as SendInformationMessagesCallback;
    this._informationManager.eventDispatcher = this
      .#eventDispatcher as InformationEventDispatcher;

    this.#sensorConfigurationManager.sendMessages = this
      .sendTxMessages as SendSensorConfigurationMessagesCallback;
    this.#sensorConfigurationManager.eventDispatcher = this
      .#eventDispatcher as SensorConfigurationEventDispatcher;

    this.#sensorDataManager.eventDispatcher = this
      .#eventDispatcher as SensorDataEventDispatcher &
      SensorMetaDataEventDispatcher;

    this.#vibrationManager.sendMessages = this
      .sendTxMessages as SendVibrationMessagesCallback;
    this.#vibrationManager.eventDispatcher = this
      .#eventDispatcher as VibrationEventDispatcher;

    this.#tfliteManager.sendMessages = this
      .sendTxMessages as SendTfliteMessagesCallback;
    this.#tfliteManager.eventDispatcher = this
      .#eventDispatcher as TfliteEventDispatcher;
    this.#tfliteManager.sendFile = this.#fileTransferManager
      .send as SendFileCallback;
    this.#tfliteManager.onParseFile = this.#fileTransferManager
      .onParseFile as OnParseFileCallback;

    this.#fileTransferManager.sendMessages = this
      .sendTxMessages as SendFileTransferMessagesCallback;
    this.#fileTransferManager.eventDispatcher = this
      .#eventDispatcher as FileTransferEventDispatcher;
    this.#fileTransferManager.onFileConfiguration =
      this.#onFileConfiguration.bind(this) as OnFileConfigurationCallback;

    this.#wifiManager.sendMessages = this
      .sendTxMessages as SendWifiMessagesCallback;
    this.#wifiManager.eventDispatcher = this
      .#eventDispatcher as WifiEventDispatcher;

    this.#cameraManager.sendMessages = this
      .sendTxMessages as SendCameraMessagesCallback;
    this.#cameraManager.eventDispatcher = this
      .#eventDispatcher as CameraEventDispatcher;
    this.#cameraManager.onParseFile = this.#fileTransferManager
      .onParseFile as OnParseFileCallback;

    this.#microphoneManager.sendMessages = this
      .sendTxMessages as SendMicrophoneMessagesCallback;
    this.#microphoneManager.eventDispatcher = this
      .#eventDispatcher as MicrophoneEventDispatcher;

    this.#displayManager.sendMessages = this
      .sendTxMessages as SendDisplayMessagesCallback;
    this.#displayManager.eventDispatcher = this
      .#eventDispatcher as DisplayEventDispatcher;
    this.#displayManager.sendFile = this.#fileTransferManager
      .send as SendFileCallback;
    this.#displayManager.onParseFile = this.#fileTransferManager
      .onParseFile as OnParseFileCallback;

    this.#ledManager.sendMessages = this
      .sendTxMessages as SendLedMessagesCallback;
    this.#ledManager.eventDispatcher = this
      .#eventDispatcher as LedEventDispatcher;

    this.#firmwareManager.sendMessages = this
      .sendSmpMessage as SendSmpMessageCallback;
    this.#firmwareManager.eventDispatcher = this
      .#eventDispatcher as FirmwareEventDispatcher;
    this.#firmwareManager.sendDfuMessage = (messageType, data) => {
      this.#assertCanUpdateFirmware();
      return this.#connectionManager!.sendDfuMessage(messageType, data);
    };
    this.#firmwareManager.getFirmwareUpdateTypes = () => {
      const firmwareUpdateTypes = [
        ...(this.#connectionManager?.firmwareUpdateTypes ?? []),
      ];
      // any connection that can send files (bluetooth, websocket, udp)
      if (this.fileTypes.includes("firmware")) {
        firmwareUpdateTypes.push("fileTransfer");
      }
      return firmwareUpdateTypes;
    };
    this.#firmwareManager.sendFirmwareFile = (arrayBuffer, onProgress) =>
      this.#sendFirmwareFile(arrayBuffer, onProgress);
    this.#firmwareManager.createDfuTransport = (type) =>
      this.#connectionManager?.createDfuTransport(type);
    this.#firmwareManager.waitForDisconnection = async (timeout) => {
      if (this.connectionStatus == "notConnected") {
        return;
      }
      const didDisconnect = await Promise.race([
        this.waitForEvent("notConnected").then(() => true),
        new Promise<boolean>((resolve) =>
          setTimeout(() => resolve(false), timeout),
        ),
      ]);
      if (
        !didDisconnect &&
        (this.connectionStatus as ConnectionStatus) != "notConnected"
      ) {
        _console.warn("device didn't disconnect - disconnecting");
        await this.#connectionManager?.disconnect();
      }
    };
    this.#firmwareManager.onDfuStart = () => {
      this.#isInBootloader = true;
      this.#stopReconnectInterval();
    };
    this.#firmwareManager.onDfuEnd = () => {
      this.#isInBootloader = false;
      // the device reboots into the (new) app - reconnect to it
      if (
        this.connectionStatus == "notConnected" &&
        this.reconnectOnDisconnection
      ) {
        this.#startReconnectInterval();
      }
    };

    this.#initThisEventListeners();

    if (isInBrowser) {
      window.addEventListener("beforeunload", () => {
        if (this.isConnected && this.clearSensorConfigurationOnLeave) {
          this.clearSensorConfiguration();
        }
      });
    }
    if (isInNode) {
      /** can add more node leave handlers https://gist.github.com/hyrious/30a878f6e6a057f09db87638567cb11a */
      process.on("exit", () => {
        if (this.isConnected && this.clearSensorConfigurationOnLeave) {
          this.clearSensorConfiguration();
        }
      });
    }
  }

  static #DefaultConnectionManager(): ConnectionManager {
    return new WebBluetoothConnectionManager();
  }

  #eventDispatcher: DeviceEventDispatcher = new EventDispatcher(
    this as Device,
    DeviceEventTypes,
  );
  get addEventListener() {
    return this.#eventDispatcher.addEventListener;
  }
  get #dispatchEvent() {
    return this.#eventDispatcher.dispatchEvent;
  }
  get removeEventListener() {
    return this.#eventDispatcher.removeEventListener;
  }
  get waitForEvent() {
    return this.#eventDispatcher.waitForEvent;
  }
  get removeEventListeners() {
    return this.#eventDispatcher.removeEventListeners;
  }
  removeAllEventListeners() {
    this.#eventDispatcher.removeAllEventListeners();
    this.#initThisEventListeners();
  }

  #initThisEventListeners() {
    this.addEventListener("getMtu", () => {
      _console.log("updating mtu", { mtu: this.mtu });
      this.#firmwareManager.mtu = this.mtu;
      this.#fileTransferManager.mtu = this.mtu;
      this.connectionManager!.mtu = this.mtu;
      this.#displayManager.mtu = this.mtu;
    });

    this.addEventListener("getSensorConfiguration", () => {
      if (this.connectionType == "client") {
        return;
      }
      if (this.connectionStatus != "connecting") {
        return;
      }
      this.#sensorDataManager.allSensorTypes = this.sensorTypes;
      if (this.sensorTypes.includes("pressure")) {
        _console.log("requesting required pressure information");
        const messages = RequiredPressureMessageTypes.map((messageType) => ({
          type: messageType,
        }));
        this.sendTxMessages(messages, false);
      } else {
        _console.log("don't need to request pressure infomration");
      }

      if (this.sensorTypes.includes("camera")) {
        _console.log("requesting required camera information");
        const messages = RequiredCameraMessageTypes.map((messageType) => ({
          type: messageType,
        }));
        this.sendTxMessages(messages, false);
      } else {
        _console.log("don't need to request camera infomration");
      }

      if (this.sensorTypes.includes("microphone")) {
        _console.log("requesting required microphone information");
        const messages = RequiredMicrophoneMessageTypes.map((messageType) => ({
          type: messageType,
        }));
        this.sendTxMessages(messages, false);
      } else {
        _console.log("don't need to request microphone infomration");
      }

      const hasAtLeastOneCountableSensorType = CountableSensorTypes.some(
        (sensorType) => this.sensorTypes.includes(sensorType),
      );
      if (hasAtLeastOneCountableSensorType) {
        _console.log("requesting number of buttons/touches");
        const messages = RequiredSensorMetaDataMessageTypes.map(
          (messageType) => ({
            type: messageType,
          }),
        );
        this.sendTxMessages(messages, false);
      } else {
        _console.log("don't need to request number of buttons/touches");
      }

      if (
        TrackpadSensorTypes.some((trackpadSensorType) =>
          this.sensorTypes.includes(trackpadSensorType),
        )
      ) {
        _console.log("requesting required trackpad information");
        const messages = RequiredTrackpadMessageTypes.map((messageType) => ({
          type: messageType,
        }));
        this.sendTxMessages(messages, false);
      } else {
        _console.log("don't need to request trackpad infomration");
      }
    });
    this.addEventListener("getSensorConfiguration", (event) => {
      const { sensorConfiguration } = event.message;
      this.#cameraManager.sensorRate = sensorConfiguration.camera ?? 0;
    });
    this.addEventListener("isDisplayAvailable", (event) => {
      if (this.connectionType == "client") {
        return;
      }
      if (this.connectionStatus != "connecting") {
        return;
      }
      if (this.isDisplayAvailable) {
        this.#displayManager.requestRequiredInformation();
      }
    });
    this.addEventListener("getFileTypes", () => {
      if (this.connectionType == "client") {
        return;
      }
      if (this.connectionStatus != "connecting") {
        return;
      }
      if (this.fileTypes.length > 0) {
        this.#fileTransferManager.requestRequiredInformation();
      }
      if (this.fileTypes.includes("tflite")) {
        this.#tfliteManager.requestRequiredInformation();
      }
    });
    this.addEventListener("isWifiAvailable", () => {
      if (this.connectionType == "client") {
        return;
      }
      if (this.connectionStatus != "connecting") {
        return;
      }
      if (this.isWifiAvailable) {
        this.#wifiManager.requestRequiredInformation();
      }
    });
    this.addEventListener("fileTransferProgress", (event) => {
      const { fileType, progress } = event.message;
      switch (fileType) {
        case "spriteSheet":
          this.#dispatchEvent("displaySpriteSheetUploadProgress", {
            spriteSheet: this.#displayManager.pendingSpriteSheet!,
            spriteSheetName: this.#displayManager.pendingSpriteSheetName!,
            progress,
          });
          break;
        case "cameraImage":
          this.#dispatchEvent("cameraImageProgress", {
            progress,
            type: "image",
          });
          break;
        default:
          break;
      }
    });
    this.addEventListener("fileTransferStatus", (event) => {
      const { fileType, fileTransferStatus } = event.message;
      switch (fileType) {
        case "spriteSheet":
          if (fileTransferStatus == "sending") {
            this.#dispatchEvent("displaySpriteSheetUploadStart", {
              spriteSheet: this.#displayManager.pendingSpriteSheet!,
              spriteSheetName: this.#displayManager.pendingSpriteSheetName!,
            });
          }
          break;
        default:
          break;
      }
    });

    Device.OnDevice(this);
  }

  // CONNECTION MANAGER

  get #isWebBluetooth() {
    return (
      this.#connectionManager?.constructor == WebBluetoothConnectionManager
    );
  }
  #connectionManager?: ConnectionManager;
  get connectionManager() {
    return this.#connectionManager;
  }
  set connectionManager(newConnectionManager) {
    if (this.connectionManager == newConnectionManager) {
      _console.log("same connectionManager is already assigned");
      return;
    }

    if (this.connectionManager) {
      this.connectionManager.remove();
    }
    if (newConnectionManager) {
      newConnectionManager.onStatusUpdated =
        this.#onConnectionStatusUpdated.bind(this);
      newConnectionManager.onMessageReceived =
        this.#onConnectionMessageReceived.bind(this);
      newConnectionManager.onMessagesReceived =
        this.#onConnectionMessagesReceived.bind(this);
      newConnectionManager.onMessageSent =
        this.#onConnectionMessageSent.bind(this);
      newConnectionManager.onMessagesSent =
        this.#onConnectionMessagesSent.bind(this);
    }

    this.#connectionManager = newConnectionManager;
    _console.log("assigned new connectionManager", this.#connectionManager);

    this._informationManager.connectionType = this.connectionType;
    this.#fileTransferManager.connectionType = this.connectionType;
    this.#displayManager.connectionType = this.connectionType;
    if (this.connectionManager?.type == "client") {
      this.#displayManager.clientMtu = this.connectionManager!.client.clientMtu;
    }
  }
  async #sendTxMessages(messages?: TxMessage[], sendImmediately = true) {
    _console.log("sendTxMessages", messages, { sendImmediately });
    await this.#connectionManager?.sendTxMessages(messages, sendImmediately);
    if (sendImmediately) {
      this.#ledManager.onSendTxMessages();
    }
  }
  private sendTxMessages = this.#sendTxMessages.bind(this);

  async connect(options?: ConnectOptions) {
    if (this.isConnected) {
      _console.log("already connected");
      return;
    }
    if (this.connectionStatus == "connecting") {
      _console.log("already connecting");
      return;
    }

    _console.log("connect options", options, {
      connectionManagerType: this.connectionManager?.type,
    });

    if (
      options?.reconnect &&
      this.canReconnect &&
      (!options?.type || options.type == this.connectionType)
    ) {
      return this.reconnect();
    }

    if (options) {
      switch (options.type) {
        case "bluetooth":
          if (this.connectionManager?.type != "bluetooth") {
            this.connectionManager = new WebBluetoothConnectionManager();
          }
          if (navigator?.bluetooth?.getDevices) {
            const bluetoothDevices = await navigator.bluetooth.getDevices();
            const bluetoothDevice = bluetoothDevices.find(
              (bluetoothDevice) =>
                bluetoothDevice.id == this.bluetoothId ||
                DeviceManager.bluetoothDeviceMap[bluetoothDevice.id] == this,
            );
            _console.log("bluetoothDevice", bluetoothDevice, {
              isWebBluetooth:
                this.connectionManager.constructor ==
                WebBluetoothConnectionManager,
            });
            if (
              bluetoothDevice &&
              this.connectionManager.constructor ==
                WebBluetoothConnectionManager
            ) {
              _console.log("assigning bluetoothDevice", bluetoothDevice);
              this.connectionManager.device = bluetoothDevice;
            }
          }
          break;
        case "webSocket":
          {
            let createConnectionManager = false;
            if (this.connectionManager?.type == "webSocket") {
              if (
                this.connectionManager.ipAddress != options.ipAddress ||
                this.connectionManager.isSecure != options.isWifiSecure
              ) {
                createConnectionManager = true;
              }
            } else {
              createConnectionManager = true;
            }
            if (createConnectionManager) {
              this.connectionManager = new WebSocketConnectionManager(
                options.ipAddress,
                options.isWifiSecure,
                this.bluetoothId,
              );
            }
          }

          break;
        case "udp":
          {
            let createConnectionManager = false;
            if (this.connectionManager?.type == "udp") {
              if (this.connectionManager.ipAddress != options.ipAddress) {
                createConnectionManager = true;
              }
              this.reconnectOnDisconnection = true;
            } else {
              createConnectionManager = true;
            }
            if (createConnectionManager) {
              this.connectionManager = new UDPConnectionManager(
                options.ipAddress,
                this.bluetoothId,
              );
            }
          }
          break;
      }
    }
    if (!this.connectionManager) {
      this.connectionManager = Device.#DefaultConnectionManager();
    }
    this.#clear();

    if (options?.type == "client") {
      _console.assertWithError(
        this.connectionManager.type == "client",
        "expected clientConnectionManager",
      );
      if (this.connectionManager.type == "client") {
        this.connectionManager.subType = options.subType;
      }
    }
    _console.log(`connectionManager type "${this.connectionManager.type}"`);
    const abortController = new AbortController();
    const waitForIsConnected = this.waitForEvent("isConnected", {
      signal: abortController.signal,
    });
    const isConnectionManagerConnected =
      await this.connectionManager.connect(options);
    _console.log({ isConnectionManagerConnected });
    if (isConnectionManagerConnected) {
      await waitForIsConnected;
    } else {
      abortController.abort();
    }
    return this.isConnected;
  }
  #isConnected = false;
  get isConnected() {
    return this.#isConnected;
  }
  /** @throws {Error} if not connected */
  #assertIsConnected() {
    _console.assertWithError(this.isConnected, "notConnected");
  }

  #didReceiveMessageTypes(messageTypes: ConnectionMessageType[]) {
    return messageTypes.every((messageType) => {
      let hasConnectionMessage = this.latestConnectionMessages.has(messageType);
      if (!hasConnectionMessage) {
        // TODO: - remove when standard
        if (
          messageType == "getLedInformation" ||
          messageType == "isDisplayAvailable"
        ) {
          hasConnectionMessage = true;
        } else {
          _console.log(`didn't receive "${messageType}" message`);
        }
      }
      return hasConnectionMessage;
    });
  }

  get #hasRequiredInformation() {
    let hasRequiredInformation = this.#didReceiveMessageTypes(
      RequiredInformationConnectionMessages,
    );
    if (hasRequiredInformation && this.sensorTypes.includes("pressure")) {
      hasRequiredInformation = this.#didReceiveMessageTypes(
        RequiredPressureMessageTypes,
      );
    }
    if (hasRequiredInformation && this.isWifiAvailable) {
      hasRequiredInformation = this.#didReceiveMessageTypes(
        RequiredWifiMessageTypes,
      );
    }
    if (hasRequiredInformation && this.fileTypes.length > 0) {
      hasRequiredInformation = this.#didReceiveMessageTypes(
        RequiredFileTransferMessageTypes,
      );
    }
    if (hasRequiredInformation && this.fileTypes.includes("tflite")) {
      hasRequiredInformation = this.#didReceiveMessageTypes(
        RequiredTfliteMessageTypes,
      );
    }
    if (hasRequiredInformation && this.hasCamera) {
      hasRequiredInformation = this.#didReceiveMessageTypes(
        RequiredCameraMessageTypes,
      );
    }
    if (hasRequiredInformation && this.hasMicrophone) {
      hasRequiredInformation = this.#didReceiveMessageTypes(
        RequiredMicrophoneMessageTypes,
      );
    }
    if (hasRequiredInformation && this.isDisplayAvailable) {
      hasRequiredInformation = this.#didReceiveMessageTypes(
        RequiredDisplayMessageTypes,
      );
      if (this.connectionType == "client") {
        hasRequiredInformation =
          hasRequiredInformation &&
          this.#didReceiveMessageTypes(["displayContextCommands"]);
      }
    }
    if (hasRequiredInformation && this.connectionType == "client") {
      hasRequiredInformation = this.fileTransferStatus == "idle";
    }
    return hasRequiredInformation;
  }
  // CONNECTION TIMEOUT
  static #DefaultConnectionTimeout = 10_000;
  /** the default connectionTimeout (ms) for new devices */
  static get DefaultConnectionTimeout() {
    return this.#DefaultConnectionTimeout;
  }
  static set DefaultConnectionTimeout(newDefaultConnectionTimeout) {
    _console.assertTypeWithError(newDefaultConnectionTimeout, "number");
    this.#DefaultConnectionTimeout = newDefaultConnectionTimeout;
  }
  /**
   * How long (ms) setting up a connection may take once the device is reached (not counting the time in the
   * browser's device chooser): the device's information has to arrive. If it doesn't (eg firmware that doesn't answer
   * one of the messages), the connection is closed with a warning naming what didn't arrive, and connect() resolves
   * false - instead of staying "connecting" forever. 0: no limit
   */
  connectionTimeout = Device.DefaultConnectionTimeout;
  #connectionTimeoutId?: ReturnType<typeof setTimeout>;
  #updateConnectionTimeout() {
    const isSettingUp =
      this.connectionManager?.status == "connected" && !this.isConnected;
    if (!isSettingUp || this.#isInBootloader) {
      if (this.#connectionTimeoutId != undefined) {
        clearTimeout(this.#connectionTimeoutId);
        this.#connectionTimeoutId = undefined;
      }
      return;
    }
    if (this.#connectionTimeoutId != undefined || !this.connectionTimeout) {
      return;
    }
    this.#connectionTimeoutId = setTimeout(() => {
      this.#connectionTimeoutId = undefined;
      if (this.connectionManager?.status != "connected" || this.isConnected) {
        return;
      }
      const missing = RequiredInformationConnectionMessages.filter(
        (messageType) =>
          messageType != "getLedInformation" &&
          messageType != "isDisplayAvailable" &&
          !this.latestConnectionMessages.has(messageType),
      );
      console.warn(
        `couldn't connect to "${this.name}": its information didn't arrive within ${this.connectionTimeout} ms (${missing.length > 0 ? `missing: ${missing.join(", ")}` : "missing: setup information after the first messages"}). Disconnecting`,
      );
      this.connectionManager?.disconnect();
    }, this.connectionTimeout);
  }

  #requestRequiredInformation() {
    _console.log("requesting required information");
    const messages: TxMessage[] = RequiredInformationConnectionMessages.map(
      (messageType) => ({
        type: messageType,
      }),
    );
    this.#sendTxMessages(messages);
  }

  get canReconnect() {
    return this.connectionManager?.canReconnect;
  }
  #assertCanReconnect() {
    _console.assertWithError(this.canReconnect, "cannot reconnect to device");
  }
  async reconnect() {
    if (this.isConnected) {
      _console.log("already connected");
      return;
    }
    if (this.connectionStatus == "connecting") {
      _console.log("already connecting");
      return;
    }
    if (!this.canReconnect) {
      _console.warn("cannot reconnect");
      return false;
    }
    // this.#assertCanReconnect();
    _console.log("attempting to reconnect...");
    this.#clear();
    _console.log("reconnecting...");
    return this.connectionManager?.reconnect();
  }

  static async CanConnect() {
    if (!navigator.bluetooth) {
      return false;
    }
    return navigator.bluetooth.getAvailability();
  }
  static async Connect(options?: ConnectOptions) {
    const canConnect = await this.CanConnect();
    _console.assertWithError(
      canConnect,
      `can't connect to any device - must connect to discovered device`,
    );
    const device = new Device();
    const abortController = new AbortController();
    const deviceConnectedEventPromise = DeviceManager.waitForEvent(
      "deviceConnected",
      {
        signal: abortController.signal,
      },
    );
    const getNumberOfConnectingDevices = () =>
      DeviceManager.availableDevices.filter(
        (device) => device.connectionStatus == "connecting",
      ).length;
    const numberOfConnectingDevices = getNumberOfConnectingDevices();

    const isConnected = await device.connect({
      type: "bluetooth",
      useAvailableDevice: true,
      ...options,
    });

    if (isConnected) {
      abortController.abort();
      return device;
    } else {
      const newNumberOfConnectingDevices = getNumberOfConnectingDevices();
      _console.log({ numberOfConnectingDevices, newNumberOfConnectingDevices });
      if (newNumberOfConnectingDevices != numberOfConnectingDevices) {
        const event = await deviceConnectedEventPromise;
        return event.message.device;
      }
    }
  }

  static #ReconnectOnDisconnection = false;
  static get ReconnectOnDisconnection() {
    return this.#ReconnectOnDisconnection;
  }
  static set ReconnectOnDisconnection(newReconnectOnDisconnection) {
    _console.assertTypeWithError(newReconnectOnDisconnection, "boolean");
    this.#ReconnectOnDisconnection = newReconnectOnDisconnection;
  }

  #reconnectOnDisconnection = Device.ReconnectOnDisconnection;
  get reconnectOnDisconnection() {
    return this.#reconnectOnDisconnection;
  }
  set reconnectOnDisconnection(newReconnectOnDisconnection) {
    _console.assertTypeWithError(newReconnectOnDisconnection, "boolean");
    this.#reconnectOnDisconnection = newReconnectOnDisconnection;
  }
  #reconnectIntervalId?: NodeJS.Timeout | number;
  #startReconnectInterval() {
    if (this.#reconnectIntervalId != undefined) {
      return;
    }
    _console.log("starting reconnect interval...");
    this.#reconnectIntervalId = setInterval(() => {
      if (!this.canReconnect) {
        return;
      }
      _console.log("attempting reconnect...");
      this.reconnect();
    }, 1000);
  }
  #stopReconnectInterval() {
    if (this.#reconnectIntervalId != undefined) {
      _console.log("clearing reconnect interval");
      clearInterval(this.#reconnectIntervalId);
      this.#reconnectIntervalId = undefined;
    }
  }

  get connectionType() {
    return this.connectionManager?.type ?? "none";
  }
  async disconnect() {
    // disconnecting on purpose also stops reconnecting (eg while the device is out of range)
    this.#stopReconnectInterval();
    if (this.connectionStatus == "notConnected") {
      _console.log("already not connected");
      return;
    }
    if (this.connectionStatus == "disconnecting") {
      _console.log("already disconnecting");
      return;
    }
    //this.#assertIsConnected();
    if (this.reconnectOnDisconnection) {
      this.reconnectOnDisconnection = false;
      this.addEventListener(
        "isConnected",
        () => {
          this.reconnectOnDisconnection = true;
        },
        { once: true },
      );
    }

    const waitForIsConnected = this.waitForEvent("isConnected");
    this.connectionManager!.disconnect();
    await waitForIsConnected;
  }

  async toggleConnection(options: ConnectOptions): Promise<void>;
  async toggleConnection(reconnect?: boolean): Promise<void>;
  async toggleConnection(arg: ConnectOptions | boolean = true) {
    let options: ConnectOptions | undefined;
    let reconnect = true;
    switch (typeof arg) {
      case "boolean":
        reconnect = Boolean(arg);
        break;
      case "object":
        options = arg;
        reconnect = false;
        break;
      default:
        _console.error("uncaught toggleConnection param", arg);
        break;
    }
    _console.log("reconnect", { reconnect, options });

    switch (this.connectionStatus) {
      case "connecting":
      case "connected":
        await this.disconnect();
        break;
      case "disconnecting":
        break;
      case "notConnected":
        if (reconnect && this.canReconnect) {
          try {
            await this.reconnect();
          } catch (error) {
            _console.error("error trying to reconnect", error);
            await this.connect(options);
          }
        } else {
          await this.connect(options);
        }
        break;
    }
  }

  get connectionStatus(): ConnectionStatus {
    switch (this.#connectionManager?.status) {
      case "connected":
        return this.isConnected ? "connected" : "connecting";
      case "notConnected":
      case "connecting":
      case "disconnecting":
        return this.#connectionManager.status;
      default:
        return "notConnected";
    }
  }
  get isConnectionBusy() {
    return (
      this.connectionStatus == "connecting" ||
      this.connectionStatus == "disconnecting"
    );
  }

  async #onConnectionStatusUpdated(connectionStatus: ConnectionStatus) {
    _console.log({ connectionStatus });

    if (connectionStatus == "notConnected") {
      this.#clearConnection();

      await this.stopRecordingCamera();
      this.stopRecordingMicrophone();

      // don't reconnect while the device is in its bootloader for a DFU update
      if (
        this.canReconnect &&
        this.reconnectOnDisconnection &&
        !this.#isInBootloader
      ) {
        this.#startReconnectInterval();
      }
    } else {
      this.#stopReconnectInterval();
    }

    this.#checkConnection();

    if (connectionStatus == "connected" && !this.#isConnected) {
      if (this.connectionType != "client") {
        this.#requestRequiredInformation();
      }
    }
    this.#updateConnectionTimeout();

    Device.OnDeviceConnectionStatusUpdated(this, connectionStatus);
  }

  #connectionAbortController = new AbortController();
  get connectionAbortSignal() {
    return this.#connectionAbortController.signal;
  }
  get connectionAbortSignalObject(): EventDispatcherOptions {
    return { signal: this.connectionAbortSignal };
  }
  #dispatchConnectionEvents(includeIsConnected: boolean = false) {
    if (includeIsConnected) {
      if (!this.isConnected) {
        this.#connectionAbortController.abort();
        this.#connectionAbortController = new AbortController();
      }
    }
    this.#dispatchEvent("connectionStatus", {
      connectionStatus: this.connectionStatus,
    });
    this.#dispatchEvent(this.connectionStatus, {});
    if (includeIsConnected) {
      this.#dispatchEvent("isConnected", { isConnected: this.isConnected });
    }
  }
  #checkConnection() {
    this.#isConnected =
      Boolean(this.connectionManager?.isConnected) &&
      this.#hasRequiredInformation &&
      this._informationManager.isCurrentTimeSet;

    _console.log("#isConnected", this.#isConnected);
    this.#updateConnectionTimeout();

    switch (this.connectionStatus) {
      case "connected":
        if (this.#isConnected) {
          if (
            this.#connectionManager?.type == "bluetooth" &&
            this.#isWebBluetooth
          ) {
            _console.log(
              "assigning device to webBluetiothConnectionManager...",
            );
            // @ts-expect-error
            this.#connectionManager.device.device = this;
          }
          this.#dispatchConnectionEvents(true);
        }
        break;
      case "notConnected":
        this.#dispatchConnectionEvents(true);
        break;
      default:
        this.#dispatchConnectionEvents(false);
        break;
    }
  }

  #clear() {
    this.#clearConnection();
    this._informationManager.clear();
    this.#deviceInformationManager.clear();
    this.#tfliteManager.clear();
    this.#fileTransferManager.clear();
    this.#wifiManager.clear();
    this.#cameraManager.clear();
    this.#microphoneManager.clear();
    this.#sensorDataManager.clear();
    this.#sensorConfigurationManager.clear();
    this.#displayManager.reset();
    this.#ledManager.clear();
    this.#batteryLevel = undefined;
  }
  #clearConnection() {
    _console.log("clearConnection");
    this.connectionManager?.clear();
    this.latestConnectionMessages.clear();
  }

  #onConnectionMessageReceived(
    messageType: ConnectionMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    _console.log({ messageType, dataView, isSending });
    switch (messageType) {
      case "batteryLevel":
        const batteryLevel = dataView.getUint8(0);
        _console.log("received battery level", { batteryLevel });
        this.#updateBatteryLevel(batteryLevel);
        break;

      default:
        if (
          FileTransferMessageTypes.includes(
            messageType as FileTransferMessageType,
          )
        ) {
          this.#fileTransferManager.parseMessage(
            messageType as FileTransferMessageType,
            dataView,
            isSending,
          );
        } else if (
          TfliteMessageTypes.includes(messageType as TfliteMessageType)
        ) {
          this.#tfliteManager.parseMessage(
            messageType as TfliteMessageType,
            dataView,
            isSending,
          );
        } else if (
          SensorDataMessageTypes.includes(messageType as SensorDataMessageType)
        ) {
          this.#sensorDataManager.parseMessage(
            messageType as SensorDataMessageType,
            dataView,
            isSending,
          );
        } else if (
          SensorMetaDataMessageTypes.includes(
            messageType as SensorMetaDataMessageType,
          )
        ) {
          this.#sensorDataManager.parseMessage(
            messageType as SensorMetaDataMessageType,
            dataView,
            isSending,
          );
        } else if (
          TrackpadMessageTypes.includes(messageType as TrackpadMessageType)
        ) {
          this.#sensorDataManager.parseMessage(
            messageType as TrackpadMessageType,
            dataView,
            isSending,
          );
        } else if (
          FirmwareMessageTypes.includes(messageType as FirmwareMessageType)
        ) {
          this.#firmwareManager.parseMessage(
            messageType as FirmwareMessageType,
            dataView,
            isSending,
          );
        } else if (
          DeviceInformationTypes.includes(messageType as DeviceInformationType)
        ) {
          this.#deviceInformationManager.parseMessage(
            messageType as DeviceInformationType,
            dataView,
            isSending,
          );
        } else if (
          InformationMessageTypes.includes(
            messageType as InformationMessageType,
          )
        ) {
          this._informationManager.parseMessage(
            messageType as InformationMessageType,
            dataView,
            isSending,
          );
        } else if (
          SensorConfigurationMessageTypes.includes(
            messageType as SensorConfigurationMessageType,
          )
        ) {
          this.#sensorConfigurationManager.parseMessage(
            messageType as SensorConfigurationMessageType,
            dataView,
            isSending,
          );
        } else if (
          VibrationMessageTypes.includes(messageType as VibrationMessageType)
        ) {
          this.#vibrationManager.parseMessage(
            messageType as VibrationMessageType,
            dataView,
            isSending,
          );
        } else if (WifiMessageTypes.includes(messageType as WifiMessageType)) {
          this.#wifiManager.parseMessage(
            messageType as WifiMessageType,
            dataView,
            isSending,
          );
        } else if (
          CameraMessageTypes.includes(messageType as CameraMessageType)
        ) {
          this.#cameraManager.parseMessage(
            messageType as CameraMessageType,
            dataView,
            isSending,
          );
        } else if (
          MicrophoneMessageTypes.includes(messageType as MicrophoneMessageType)
        ) {
          this.#microphoneManager.parseMessage(
            messageType as MicrophoneMessageType,
            dataView,
            isSending,
          );
        } else if (
          DisplayMessageTypes.includes(messageType as DisplayMessageType)
        ) {
          this.#displayManager.parseMessage(
            messageType as DisplayMessageType,
            dataView,
            isSending,
          );
        } else if (LedMessageTypes.includes(messageType as LedMessageType)) {
          this.#ledManager.parseMessage(
            messageType as LedMessageType,
            dataView,
            isSending,
          );
        } else {
          throw Error(`uncaught messageType "${messageType}"`);
        }
    }

    if (isSending) {
      return;
    }

    this.latestConnectionMessages.set(messageType, dataView);
    if (messageType.startsWith("set")) {
      this.latestConnectionMessages.set(
        // @ts-expect-error
        messageType.replace("set", "get"),
        dataView,
      );
    }
    this.#dispatchEvent("connectionMessage", { messageType, dataView });
  }
  #onConnectionMessagesReceived() {
    if (!this.isConnected && this.#hasRequiredInformation) {
      this.#checkConnection();
    }
    if (
      this.connectionStatus == "notConnected" ||
      this.connectionStatus == "disconnecting"
    ) {
      return;
    }
    this.#sendTxMessages();
  }

  _onRemoteConnectionMessageSent(
    messageType: ConnectionMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending = true,
  ) {
    _console.log("_onConnectionMessageSent", { messageType }, dataView);
    this.#onConnectionMessageReceived(messageType, dataView, isSending);
  }

  #onConnectionMessageSent(message: TxMessage, indirectly?: boolean) {
    _console.log("onConnectionMessageSent", message, { indirectly });
  }
  #onConnectionMessagesSent(messages: TxMessage[], indirectly?: boolean) {
    _console.log("onConnectionMessagesSent", messages, { indirectly });
  }

  latestConnectionMessages: Map<ConnectionMessageType, DataView> = new Map();

  // DEVICE INFORMATION
  #deviceInformationManager = new DeviceInformationManager();
  get deviceInformation() {
    return this.#deviceInformationManager.information;
  }

  // BATTERY LEVEL
  #batteryLevel?: number = undefined;
  get batteryLevel() {
    return this.#batteryLevel ?? 0;
  }
  #updateBatteryLevel(updatedBatteryLevel: number) {
    _console.assertTypeWithError(updatedBatteryLevel, "number");
    if (this.#batteryLevel == updatedBatteryLevel) {
      _console.log(`duplicate batteryLevel assignment ${updatedBatteryLevel}`);
      return;
    }
    this.#batteryLevel = updatedBatteryLevel;
    _console.log({ updatedBatteryLevel: this.#batteryLevel });
    this.#dispatchEvent("batteryLevel", { batteryLevel: this.#batteryLevel });
  }

  // INFORMATION
  private _informationManager = new InformationManager();

  get id() {
    return this._informationManager.id;
  }

  /** true only while it's charging (false if the device can't tell: see chargingStatus) */
  get isCharging() {
    return this._informationManager.isCharging;
  }
  /**
   * "charging", "notCharging", "notSupported" (the device can't tell, eg no charger chip it can ask) or "unknown" (it
   * doesn't know yet). Updated with the "isCharging" event
   */
  get chargingStatus() {
    return this._informationManager.chargingStatus;
  }
  get batteryCurrent() {
    return this._informationManager.batteryCurrent;
  }
  get getBatteryCurrent() {
    return this._informationManager.getBatteryCurrent;
  }

  get name() {
    return this._informationManager.name;
  }
  get setName() {
    return this._informationManager.setName;
  }

  get type() {
    return this._informationManager.type;
  }
  get setType() {
    return this._informationManager.setType;
  }

  get isInsole() {
    return this._informationManager.isInsole;
  }
  get isGlove() {
    return this._informationManager.isGlove;
  }
  get isRing() {
    return this._informationManager.isRing;
  }
  get isGlasses() {
    return this._informationManager.isGlasses;
  }
  get isGeneric() {
    return this._informationManager.isGeneric;
  }
  get side() {
    return this._informationManager.side;
  }

  get mtu() {
    return this._informationManager.mtu;
  }

  // SENSOR TYPES
  get sensorTypes() {
    return Object.keys(this.sensorConfiguration) as SensorType[];
  }
  get continuousSensorTypes() {
    return ContinuousSensorTypes.filter((sensorType) =>
      this.sensorTypes.includes(sensorType),
    );
  }

  get sensorScalars() {
    return this.#sensorDataManager.scalars;
  }
  get sensorCounts() {
    return this.#sensorDataManager.counts;
  }

  // SENSOR CONFIGURATION

  #sensorConfigurationManager = new SensorConfigurationManager();

  get sensorConfiguration() {
    return this.#sensorConfigurationManager.configuration;
  }

  get setSensorConfiguration() {
    this.#assertIsConnected();
    return this.#sensorConfigurationManager.setConfiguration;
  }
  get toggleSensor() {
    this.#assertIsConnected();
    return this.#sensorConfigurationManager.toggleSensor;
  }
  get availableSensorTypes() {
    return this.#sensorConfigurationManager.availableSensorTypes;
  }
  get hasSensorType() {
    return this.#sensorConfigurationManager.hasSensorType;
  }
  get hasSensorTypes() {
    return this.#sensorConfigurationManager.hasSensorTypes;
  }

  get getLatestMessage() {
    return this.#eventDispatcher.getLatestMessage;
  }

  async clearSensorConfiguration() {
    this.#assertIsConnected();
    return this.#sensorConfigurationManager.clearSensorConfiguration();
  }

  static #ClearSensorConfigurationOnLeave = false;
  static get ClearSensorConfigurationOnLeave() {
    return this.#ClearSensorConfigurationOnLeave;
  }
  static set ClearSensorConfigurationOnLeave(
    newClearSensorConfigurationOnLeave,
  ) {
    _console.assertTypeWithError(newClearSensorConfigurationOnLeave, "boolean");
    this.#ClearSensorConfigurationOnLeave = newClearSensorConfigurationOnLeave;
  }

  #clearSensorConfigurationOnLeave = Device.ClearSensorConfigurationOnLeave;
  get clearSensorConfigurationOnLeave() {
    return this.#clearSensorConfigurationOnLeave;
  }
  set clearSensorConfigurationOnLeave(newClearSensorConfigurationOnLeave) {
    _console.assertTypeWithError(newClearSensorConfigurationOnLeave, "boolean");
    this.#clearSensorConfigurationOnLeave = newClearSensorConfigurationOnLeave;
  }

  // SENSOR DATA
  #sensorDataManager = new SensorDataManager();

  // PRESSURE
  #assertPressure() {
    _console.assertWithError(
      this.hasSensorType("pressure"),
      "pressure sensorType not included in device",
    );
  }
  get numberOfPressureSensors() {
    if (this.hasSensorType("pressure")) {
      return this.#sensorDataManager.pressureSensorDataManager.numberOfSensors;
    } else {
      return 0;
    }
  }
  get pressureSensorPositions() {
    if (this.hasSensorType("pressure")) {
      return this.#sensorDataManager.pressureSensorDataManager.positions;
    } else {
      return [];
    }
  }
  get autoPressureRange() {
    return this.#sensorDataManager.pressureSensorDataManager.autoRange;
  }
  get setPressureAutoRange() {
    return this.#sensorDataManager.pressureSensorDataManager.setAutoRange;
  }
  get togglePressureAutoRange() {
    return this.#sensorDataManager.pressureSensorDataManager.toggleAutoRange;
  }
  get autoPressureMotionRange() {
    return this.#sensorDataManager.pressureSensorDataManager.motionAutoRange;
  }
  get setPressureMotionAutoRange() {
    return this.#sensorDataManager.pressureSensorDataManager.setMotionAutoRange;
  }
  get togglePressureMotionAutoRange() {
    return this.#sensorDataManager.pressureSensorDataManager
      .toggleMotionAutoRange;
  }
  get resetPressureRange() {
    return this.#sensorDataManager.pressureSensorDataManager.resetRange;
  }
  get canCalibratePressure() {
    return this.#sensorDataManager.pressureSensorDataManager.canCalibrate;
  }
  get isRecordingPressureCalibrationData() {
    return this.#sensorDataManager.pressureSensorDataManager
      .isRecordingCalibrationData;
  }
  get isTrainingPressureCalibrationModel() {
    return this.#sensorDataManager.pressureSensorDataManager
      .isTrainingCalibrationModel;
  }
  get startRecordingPressureCalibrationData() {
    return this.#sensorDataManager.pressureSensorDataManager
      .startRecordingCalibrationData;
  }
  get stopRecordingPressureCalibrationData() {
    return this.#sensorDataManager.pressureSensorDataManager
      .stopRecordingCalibrationData;
  }
  toggleRecordingPressureCalibrationData() {
    this.#sensorDataManager.pressureSensorDataManager.toggleRecordingCalibrationData();
  }
  get pressureCalibrationModel() {
    return this.#sensorDataManager.pressureSensorDataManager.calibrationModel;
  }
  get isPressureCalibrationModelTrained() {
    return this.#sensorDataManager.pressureSensorDataManager
      .isCalibrationModelTrained;
  }
  async trainPressureCalibrationModel() {
    await this.#sensorDataManager.pressureSensorDataManager.train();
  }
  get savePressureCalibrationModel() {
    return this.#sensorDataManager.pressureSensorDataManager
      .saveCalibrationModel;
  }
  get loadPressureCalibrationModel() {
    return this.#sensorDataManager.pressureSensorDataManager
      .loadCalibrationModel;
  }
  get addPressureCalibrationModelData() {
    return this.#sensorDataManager.pressureSensorDataManager
      .addCalibrationModelData;
  }
  get clearPressureCalibrationModelData() {
    return this.#sensorDataManager.pressureSensorDataManager
      .clearCalibrationModelData;
  }
  get pressureCalibrationModelData() {
    return this.#sensorDataManager.pressureSensorDataManager
      .calibrationModelData;
  }

  // BUTTONS
  get hasButtons() {
    return this.numberOfButtons > 0;
  }
  get numberOfButtons() {
    return this.#sensorDataManager.buttonSensorDataManager.numberOfButtons;
  }

  // TOUCHES
  get hasTouches() {
    return this.numberOfTouches > 0;
  }
  get numberOfTouches() {
    return this.#sensorDataManager.touchSensorDataManager.numberOfTouches;
  }

  // SWITCHES
  get hasSwitches() {
    return this.numberOfSwitches > 0;
  }
  get numberOfSwitches() {
    return this.#sensorDataManager.switchSensorDataManager.numberOfSwitches;
  }

  // PPG
  get numberOfGreenPPGSensors() {
    return (
      this.#sensorDataManager.ppgSensorDataManager.numberOfSensors[
        "ppgGreen"
      ] ?? 0
    );
  }
  get numberOfRedPPGSensors() {
    return (
      this.#sensorDataManager.ppgSensorDataManager.numberOfSensors["ppgRed"] ??
      0
    );
  }
  get numberOfIrPPGSensors() {
    return (
      this.#sensorDataManager.ppgSensorDataManager.numberOfSensors["ppgIr"] ?? 0
    );
  }

  // VIBRATION
  get vibrationLocations() {
    return this.#vibrationManager.vibrationLocations;
  }
  get hasVibration() {
    return this.vibrationLocations.length > 0;
  }

  #vibrationManager = new VibrationManager();
  get triggerVibration() {
    return this.#vibrationManager.triggerVibration;
  }

  // FILE TRANSFER
  get _fileTransferManager() {
    return this.#fileTransferManager;
  }
  #fileTransferManager = new FileTransferManager();
  async #onFileConfiguration(fileConfiguration: ExtendedFileConfiguration) {
    _console.log("#onFileConfiguration", fileConfiguration);
    const { fileType, buffer, direction } = fileConfiguration;
    switch (fileType) {
      case "cameraImage":
        if (direction == "receiving") {
          this.#cameraManager.onFileConfiguration(fileConfiguration);
        }
        break;
      case "spriteSheet":
        {
          const dataView = new DataView(buffer);
          const parsedSpriteSheet = this.parseDisplaySpriteSheet(
            dataView,
            this.pendingDisplaySpriteSheetName,
          );
          const existingPendingSpriteSheet =
            this.#displayManager.pendingSpriteSheet;
          _console.log(
            "existingPendingSpriteSheet",
            existingPendingSpriteSheet,
          );
          this.#displayManager.pendingSpriteSheet = parsedSpriteSheet;
          await this.uploadDisplaySpriteSheet(parsedSpriteSheet);
          if (existingPendingSpriteSheet) {
            _console.log(
              "replacing existingPendingSpriteSheet",
              existingPendingSpriteSheet,
            );
            this.#displayManager.pendingSpriteSheet =
              existingPendingSpriteSheet;
          }
        }
        break;
      case "tflite":
        this.#tfliteManager.onFileConfiguration(fileConfiguration);
        break;
      default:
        break;
    }
  }

  get fileTypes() {
    return this.#fileTransferManager.fileTypes;
  }
  get maxFileLength() {
    return this.#fileTransferManager.maxLength;
  }
  /** send files LZ4-compressed when the device accepts their type compressed and it saves at least 10% (default true) */
  get compressFiles() {
    return this.#fileTransferManager.compressFiles;
  }
  set compressFiles(compressFiles: boolean) {
    this.#fileTransferManager.compressFiles = compressFiles;
  }
  /** the file types the device accepts compressed */
  get compressibleFileTypes() {
    return this.#fileTransferManager.compressibleFileTypes;
  }
  /** whether the current (or last) file transfer is of a compressed file */
  get isFileTransferCompressed() {
    return this.#fileTransferManager.isCompressed;
  }
  get validFileTypes() {
    return FileTypes.filter((fileType) => {
      if (fileType.includes("wifi") && !this.isWifiAvailable) {
        return false;
      }
      return true;
    });
  }

  async sendFile(fileType: FileType, file: FileLike) {
    _console.assertWithError(
      this.validFileTypes.includes(fileType),
      `invalid fileType ${fileType}`,
    );
    _console.assertWithError(
      fileType != "firmware",
      'use uploadFirmware() to send "firmware" files',
    );
    const promise = this.waitForEvent("fileTransferComplete");
    const isSending = await this.#fileTransferManager.send(fileType, file);
    if (!isSending) {
      return false;
    }
    await promise;
    return true;
  }
  async receiveFile(fileType: FileType) {
    const promise = this.waitForEvent("fileTransferComplete");
    const isReceiving = await this.#fileTransferManager.receive(fileType);
    if (!isReceiving) {
      return false;
    }
    await promise;
    return true;
  }

  get fileTransferStatus() {
    return this.#fileTransferManager.status;
  }

  cancelFileTransfer() {
    this.#fileTransferManager.cancel();
  }

  // TFLITE
  #tfliteManager = new TfliteManager();
  private get _tfliteManager() {
    return this.#tfliteManager;
  }

  get isTfliteAvailable() {
    return this.fileTypes.includes("tflite");
  }
  get tfliteName() {
    return this.#tfliteManager.name;
  }
  get setTfliteName() {
    return this.#tfliteManager.setName;
  }

  get uploadTfliteModel() {
    return this.#tfliteManager.uploadModel;
  }

  get tfliteClasses() {
    return this.#tfliteManager.classes;
  }
  get setTfliteClasses() {
    return this.#tfliteManager.setClasses;
  }

  // TFLITE MODEL CONFIG
  get tfliteTask() {
    return this.#tfliteManager.task;
  }
  get setTfliteTask() {
    return this.#tfliteManager.setTask;
  }
  get tfliteSampleRate() {
    return this.#tfliteManager.sampleRate;
  }
  get setTfliteSampleRate() {
    return this.#tfliteManager.setSampleRate;
  }
  get tfliteSensorTypes() {
    return this.#tfliteManager.sensorTypes;
  }
  get allowedTfliteSensorTypes() {
    return this.sensorTypes.filter((sensorType) =>
      TfliteSensorTypes.includes(sensorType as TfliteSensorType),
    ) as TfliteSensorType[];
  }
  get setTfliteSensorTypes() {
    return this.#tfliteManager.setSensorTypes;
  }
  get tfliteIsReady() {
    return this.#tfliteManager.isReady;
  }

  // TFLITE INFERENCING

  get tfliteInferencingEnabled() {
    return this.#tfliteManager.inferencingEnabled;
  }
  get setTfliteInferencingEnabled() {
    return this.#tfliteManager.setInferencingEnabled;
  }
  async enableTfliteInferencing() {
    return this.setTfliteInferencingEnabled(true);
  }
  async disableTfliteInferencing() {
    return this.setTfliteInferencingEnabled(false);
  }
  get toggleTfliteInferencing() {
    return this.#tfliteManager.toggleInferencingEnabled;
  }

  // TFLITE INFERENCE CONFIG

  get tfliteCaptureDelay() {
    return this.#tfliteManager.captureDelay;
  }
  get setTfliteCaptureDelay() {
    return this.#tfliteManager.setCaptureDelay;
  }
  get tfliteThreshold() {
    return this.#tfliteManager.threshold;
  }
  get setTfliteThreshold() {
    return this.#tfliteManager.setThreshold;
  }

  // FIRMWARE MANAGER

  #firmwareManager = new FirmwareManager();

  get canUpdateFirmware() {
    return this.firmwareUpdateTypes.length > 0;
  }

  /** "fileTransfer" firmware updates (see FileTransferManager.sendFirmware), failing if the device disconnects */
  async #sendFirmwareFile(
    arrayBuffer: ArrayBuffer,
    onProgress: (progress: number) => void,
  ) {
    const abortController = new AbortController();
    const onNotConnected = () => abortController.abort();
    this.addEventListener("notConnected", onNotConnected);
    try {
      await this.#fileTransferManager.sendFirmware(arrayBuffer, {
        onProgress,
        signal: abortController.signal,
      });
    } finally {
      this.removeEventListener("notConnected", onNotConnected);
    }
  }
  #assertCanUpdateFirmware() {
    _console.assertWithError(this.canUpdateFirmware, "can't update firmware");
  }

  #sendSmpMessage(data: ArrayBuffer) {
    this.#assertCanUpdateFirmware();
    return this.#connectionManager!.sendSmpMessage(data);
  }
  private sendSmpMessage = this.#sendSmpMessage.bind(this);

  /** how this device's firmware can be updated over the current connection ("smp", "dfu", "legacyDfu") */
  get firmwareUpdateTypes() {
    return this.#firmwareManager.firmwareUpdateTypes;
  }
  /** the preferred firmware update type, if any */
  get firmwareUpdateType() {
    return this.#firmwareManager.firmwareUpdateType;
  }
  #assertCanUpdateFirmwareViaSmp() {
    _console.assertWithError(
      this.firmwareUpdateTypes.includes("smp"),
      "firmware images are only available for smp (mcumgr) devices",
    );
  }

  #isInBootloader = false;
  /** true while a DFU update is in progress (the device has rebooted into its bootloader) */
  get isUpdatingFirmwareViaDfu() {
    return this.#isInBootloader;
  }

  /**
   * - "smp": a .bin image
   * - "dfu"/"legacyDfu": a Nordic DFU package (.zip). In the browser, call it from a user gesture (it opens the Bluetooth chooser for the bootloader)
   */
  get uploadFirmware() {
    this.#assertCanUpdateFirmware();
    return this.#firmwareManager.uploadFirmware;
  }
  /** browser only: if firmwareStatus is "waitingForBootloader", call this from a user gesture to choose the bootloader */
  get connectToBootloader() {
    return this.#firmwareManager.connectToBootloader;
  }
  get isWaitingForBootloader() {
    return this.#firmwareManager.isWaitingForBootloader;
  }
  get abortFirmwareUpload() {
    return this.#firmwareManager.abortFirmwareUpload;
  }
  get canReset() {
    return this.firmwareUpdateTypes.includes("smp");
  }
  async reset() {
    _console.assertWithError(
      this.canReset,
      "reset is not enabled for this device",
    );
    await this.#firmwareManager.reset();
    return this.#connectionManager!.disconnect();
  }
  get firmwareStatus() {
    return this.#firmwareManager.status;
  }
  get getFirmwareImages() {
    this.#assertCanUpdateFirmwareViaSmp();
    return this.#firmwareManager.getImages;
  }
  get firmwareImages() {
    return this.#firmwareManager.images;
  }
  get eraseFirmwareImage() {
    this.#assertCanUpdateFirmwareViaSmp();
    return this.#firmwareManager.eraseImage;
  }
  get confirmFirmwareImage() {
    this.#assertCanUpdateFirmwareViaSmp();
    return this.#firmwareManager.confirmImage;
  }
  get testFirmwareImage() {
    this.#assertCanUpdateFirmwareViaSmp();
    return this.#firmwareManager.testImage;
  }

  // WIFI MANAGER
  #wifiManager = new WifiManager();
  get isWifiAvailable() {
    return this.#wifiManager.isWifiAvailable;
  }
  get wifiSSID() {
    return this.#wifiManager.wifiSSID;
  }
  async setWifiSSID(newWifiSSID: string) {
    return this.#wifiManager.setWifiSSID(newWifiSSID);
  }
  get wifiPassword() {
    return this.#wifiManager.wifiPassword;
  }
  async setWifiPassword(newWifiPassword: string) {
    return this.#wifiManager.setWifiPassword(newWifiPassword);
  }
  get isWifiConnected() {
    return this.#wifiManager.isWifiConnected;
  }
  get ipAddress() {
    return this.#wifiManager.ipAddress;
  }
  get wifiConnectionEnabled() {
    return this.#wifiManager.wifiConnectionEnabled;
  }
  get enableWifiConnection() {
    return this.#wifiManager.enableWifiConnection;
  }
  get setWifiConnectionEnabled() {
    return this.#wifiManager.setWifiConnectionEnabled;
  }
  get disableWifiConnection() {
    return this.#wifiManager.disableWifiConnection;
  }
  get toggleWifiConnection() {
    return this.#wifiManager.toggleWifiConnection;
  }
  get isWifiSecure() {
    return this.#wifiManager.isWifiSecure;
  }

  async reconnectViaWebSockets() {
    _console.assertWithError(this.isWifiConnected, "wifi is not connected");
    _console.assertWithError(
      this.connectionType != "webSocket",
      "already connected via webSockets",
    );
    _console.assertTypeWithError(this.ipAddress, "string");
    _console.log("reconnecting via websockets...");
    await this.disconnect();
    await this.connect({
      type: "webSocket",
      ipAddress: this.ipAddress!,
      isWifiSecure: this.isWifiSecure,
    });
  }

  async reconnectViaUDP() {
    _console.assertWithError(isInNode, "udp is only available in node");
    _console.assertWithError(this.isWifiConnected, "wifi is not connected");
    _console.assertWithError(
      this.connectionType != "udp",
      "already connected via udp",
    );
    _console.assertTypeWithError(this.ipAddress, "string");
    _console.log("reconnecting via udp...");
    await this.disconnect();
    await this.connect({
      type: "udp",
      ipAddress: this.ipAddress!,
    });
  }

  // CAMERA
  #cameraManager = new CameraManager();
  private get _cameraManager() {
    return this.#cameraManager;
  }

  get hasCamera() {
    return this.sensorTypes.includes("camera");
  }
  get isCameraDisabled() {
    return this.#cameraManager.isDisabled;
  }
  get cameraStatus() {
    return this.#cameraManager.cameraStatus;
  }
  #assertHasCamera() {
    _console.assertWithError(this.hasCamera, "camera not available");
  }
  async takePicture(sensorRate?: number, sendImmediately?: boolean) {
    this.#assertHasCamera();
    if (sensorRate == undefined && this.sensorConfiguration.camera == 0) {
      sensorRate = 20;
    }
    if (sensorRate == 0 && this.fileTransferStatus != "idle") {
      _console.error(
        "device is currently busy transferring file - cannot request cameraImage",
      );
      return;
    }
    if (
      sensorRate != undefined &&
      this.sensorConfiguration.camera != sensorRate
    ) {
      this.setSensorConfiguration({ camera: sensorRate }, false, false);
    }
    await this.#cameraManager.takePicture(sendImmediately);
  }
  get autoPicture() {
    return this.#cameraManager.autoPicture;
  }
  set autoPicture(newAutoPicture) {
    this.#cameraManager.autoPicture = newAutoPicture;
  }
  async focusCamera(sensorRate?: number, sendImmediately?: boolean) {
    this.#assertHasCamera();
    if (sensorRate == undefined && this.sensorConfiguration.camera == 0) {
      sensorRate = 20;
    }
    if (
      sensorRate != undefined &&
      this.sensorConfiguration.camera != sensorRate
    ) {
      this.setSensorConfiguration({ camera: sensorRate }, false, false);
    }
    await this.#cameraManager.focus(sendImmediately);
  }
  async stopCamera(sendImmediately?: boolean) {
    this.#assertHasCamera();
    await this.#cameraManager.stop(sendImmediately);
  }
  async wakeCamera(sendImmediately?: boolean) {
    this.#assertHasCamera();
    await this.#cameraManager.wake(sendImmediately);
  }
  async sleepCamera(sendImmediately?: boolean) {
    this.#assertHasCamera();
    await this.#cameraManager.sleep(sendImmediately);
  }

  get cameraConfiguration() {
    return this.#cameraManager.cameraConfiguration;
  }
  get availableCameraConfigurationTypes() {
    return this.#cameraManager.availableCameraConfigurationTypes;
  }
  get cameraConfigurationRanges() {
    return this.#cameraManager.cameraConfigurationRanges;
  }

  get setCameraConfiguration() {
    return this.#cameraManager.setCameraConfiguration;
  }

  get isRecordingCamera() {
    return this.#cameraManager.isRecording;
  }
  get startRecordingCamera() {
    return this.#cameraManager.startRecording;
  }
  get stopRecordingCamera() {
    return this.#cameraManager.stopRecording;
  }
  get toggleCameraRecording() {
    return this.#cameraManager.toggleRecording;
  }

  // MICROPHONE
  #microphoneManager = new MicrophoneManager();
  get hasMicrophone() {
    return this.sensorTypes.includes("microphone");
  }
  get isMicrophoneDisabled() {
    return this.#microphoneManager.isDisabled;
  }
  get microphoneStatus() {
    return this.#microphoneManager.microphoneStatus;
  }
  #assertHasMicrophone() {
    _console.assertWithError(this.hasMicrophone, "microphone not available");
  }

  async startMicrophone(sensorRate?: number, sendImmediately?: boolean) {
    this.#assertHasMicrophone();
    if (sensorRate == undefined && this.sensorConfiguration.microphone == 0) {
      sensorRate = 5;
    }
    if (
      sensorRate != undefined &&
      this.sensorConfiguration.microphone != sensorRate
    ) {
      this.setSensorConfiguration({ microphone: sensorRate }, false, false);
    }
    await this.#microphoneManager.start(sendImmediately);
  }
  async stopMicrophone(sendImmediately?: boolean) {
    this.#assertHasMicrophone();
    await this.#microphoneManager.stop(undefined, sendImmediately);
  }
  async enableMicrophoneVad(sensorRate?: number, sendImmediately?: boolean) {
    this.#assertHasMicrophone();
    if (sensorRate == undefined && this.sensorConfiguration.microphone == 0) {
      sensorRate = 5;
    }
    if (
      sensorRate != undefined &&
      this.sensorConfiguration.microphone != sensorRate
    ) {
      this.setSensorConfiguration({ microphone: sensorRate }, false, false);
    }
    await this.#microphoneManager.vad(sendImmediately);
  }
  async toggleMicrophone(sensorRate: number = 5, sendImmediately?: boolean) {
    this.#assertHasMicrophone();
    if (
      this.sensorConfiguration.microphone == 0 &&
      this.sensorConfiguration.microphone != sensorRate
    ) {
      this.setSensorConfiguration({ microphone: sensorRate }, false, false);
    }
    await this.#microphoneManager.toggle(sendImmediately);
  }

  get microphoneConfiguration() {
    return this.#microphoneManager.microphoneConfiguration;
  }
  get availableMicrophoneConfigurationTypes() {
    return this.#microphoneManager.availableMicrophoneConfigurationTypes;
  }
  get setMicrophoneConfiguration() {
    return this.#microphoneManager.setMicrophoneConfiguration;
  }

  #assertWebAudioSupport() {
    _console.assertWithError(AudioContext, "WebAudio is not supported");
  }

  get audioContext() {
    this.#assertWebAudioSupport();
    return this.#microphoneManager.audioContext;
  }
  set audioContext(newAudioContext) {
    this.#assertWebAudioSupport();
    this.#microphoneManager.audioContext = newAudioContext;
  }
  get microphoneMediaStreamDestination() {
    this.#assertWebAudioSupport();
    return this.#microphoneManager.mediaStreamDestination;
  }
  /**
   * Playback only: how loud the microphone plays through the audioContext (it needs one). The samples themselves
   * don't change (see microphoneGain)
   */
  get microphoneGainNode() {
    this.#assertWebAudioSupport();
    return this.#microphoneManager.gainNode;
  }
  /**
   * Multiplies every microphone sample as it's received (default 1, eg 4 for a quiet microphone), so the
   * microphoneData event, recordings and playback all get it. Samples stay in [-1, 1], so loud parts clip. Done here in
   * the SDK (the device's own gain is set in its firmware). Multiplies with microphoneGainNode for playback
   */
  get microphoneGain() {
    return this.#microphoneManager.gain;
  }
  set microphoneGain(newMicrophoneGain: number) {
    this.#microphoneManager.gain = newMicrophoneGain;
  }

  get isRecordingMicrophone() {
    return this.#microphoneManager.isRecording;
  }
  startRecordingMicrophone() {
    this.#microphoneManager.startRecording();
  }
  stopRecordingMicrophone() {
    this.#microphoneManager.stopRecording();
  }
  toggleMicrophoneRecording() {
    this.#microphoneManager.toggleRecording();
  }

  // DISPLAY
  #displayManager = new DisplayManager(this);

  get isDisplayAvailable() {
    return this.#displayManager.isAvailable;
  }
  get isDisplayReady() {
    return this.isConnected && this.#displayManager.isReady;
  }
  get displayContextState() {
    return this.#displayManager.contextState;
  }
  get displayColors() {
    return this.#displayManager.colors;
  }
  get displayBitmapColors() {
    return this.#displayManager.bitmapColors;
  }
  get displayBitmapColorIndices() {
    return this.#displayManager.bitmapColorIndices;
  }
  get displayColorOpacities() {
    return this.#displayManager.opacities;
  }
  #assertDisplayIsAvailable() {
    _console.assertWithError(this.isDisplayAvailable, "display not available");
  }
  get displayStatus() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.displayStatus;
  }
  get displayBrightness() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.brightness;
  }
  get setDisplayBrightness() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setBrightness;
  }
  get pendingDisplaySpriteSheetName() {
    return this.#displayManager.pendingSpriteSheetName;
  }
  get parseDisplaySpriteSheet() {
    return this.#displayManager.parseSpriteSheet;
  }

  get displayInformation() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.displayInformation;
  }
  get numberOfDisplayColors() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.numberOfColors;
  }

  get wakeDisplay() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.wake;
  }
  get sleepDisplay() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.sleep;
  }
  get toggleDisplay() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.toggle;
  }
  get isDisplayAwake() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.isDisplayAwake;
  }

  get showDisplay() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.show;
  }
  get clearDisplay() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.clear;
  }

  get isWaitingToDrawDisplay() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.isWaitingToDraw;
  }
  get isDrawingDisplay() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.isDrawing;
  }
  get drawDisplay() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.draw;
  }
  get setDrawDisplayCallback() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setDrawCallback;
  }
  get drawDisplayCallback() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawCallback;
  }

  get setDisplayColor() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setColor;
  }
  get setDisplayColorOpacity() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setColorOpacity;
  }
  get setDisplayOpacity() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setOpacity;
  }

  get saveDisplayContext() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.saveContext;
  }
  get restoreDisplayContext() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.restoreContext;
  }

  get clearDisplayRect() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.clearRect;
  }

  get selectDisplayBackgroundColor() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.selectBackgroundColor;
  }
  get selectDisplayFillColor() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.selectFillColor;
  }
  get selectDisplayLineColor() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.selectLineColor;
  }
  get setDisplayIgnoreFill() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setIgnoreFill;
  }
  get setDisplayIgnoreLine() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setIgnoreLine;
  }
  get setDisplayFillBackground() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setFillBackground;
  }
  get setDisplayFillRule() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setFillRule;
  }
  get setDisplayLineWidth() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setLineWidth;
  }
  get setDisplayRotation() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setRotation;
  }
  get clearDisplayRotation() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.clearRotation;
  }

  get setDisplaySegmentStartCap() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSegmentStartCap;
  }
  get setDisplaySegmentEndCap() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSegmentEndCap;
  }
  get setDisplaySegmentCap() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSegmentCap;
  }

  get setDisplaySegmentStartRadius() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSegmentStartRadius;
  }
  get setDisplaySegmentEndRadius() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSegmentEndRadius;
  }
  get setDisplaySegmentRadius() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSegmentRadius;
  }

  get setDisplayCropTop() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setCropTop;
  }
  get setDisplayCropRight() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setCropRight;
  }
  get setDisplayCropBottom() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setCropBottom;
  }
  get setDisplayCropLeft() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setCropLeft;
  }
  get setDisplayCrop() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setCrop;
  }
  get clearDisplayCrop() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.clearCrop;
  }

  get clearDisplayContext() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.clearContext;
  }

  get setDisplayRotationCropTop() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setRotationCropTop;
  }
  get setDisplayRotationCropRight() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setRotationCropRight;
  }
  get setDisplayRotationCropBottom() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setRotationCropBottom;
  }
  get setDisplayRotationCropLeft() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setRotationCropLeft;
  }
  get setDisplayRotationCrop() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setRotationCrop;
  }
  get clearDisplayRotationCrop() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.clearRotationCrop;
  }
  get flushDisplayContextCommands() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.flushContextCommands;
  }

  get drawDisplayRect() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawRect;
  }
  get drawDisplayCircle() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawCircle;
  }
  get drawDisplayEllipse() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawEllipse;
  }
  get drawDisplayRoundRect() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawRoundRect;
  }
  get drawDisplayRegularPolygon() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawRegularPolygon;
  }
  get drawDisplayPolygon() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawPolygon;
  }
  get drawDisplayWireframe() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawWireframe;
  }
  get drawDisplaySegment() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawSegment;
  }
  get drawDisplaySegments() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawSegments;
  }
  get drawDisplayArc() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawArc;
  }
  get drawDisplayArcEllipse() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawArcEllipse;
  }
  get drawDisplayBitmap() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawBitmap;
  }
  get imageToDisplayBitmap() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.imageToBitmap;
  }
  get quantizeDisplayImage() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.quantizeImage;
  }
  get resizeAndQuantizeDisplayImage() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.resizeAndQuantizeImage;
  }

  get setDisplayContextState() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setContextState;
  }

  get selectDisplayBitmapColor() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.selectBitmapColor;
  }
  get selectDisplayBitmapColors() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.selectBitmapColors;
  }
  get setDisplayBitmapColor() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setBitmapColor;
  }
  get setDisplayBitmapColorOpacity() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setBitmapColorOpacity;
  }

  get setDisplayBitmapScaleDirection() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setBitmapScaleDirection;
  }
  get setDisplayBitmapScaleX() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setBitmapScaleX;
  }
  get setDisplayBitmapScaleY() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setBitmapScaleY;
  }
  get setDisplayBitmapScale() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setBitmapScale;
  }
  get resetDisplayBitmapScale() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.resetBitmapScale;
  }

  get selectDisplaySpriteColor() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.selectSpriteColor;
  }
  get selectDisplaySpriteColors() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.selectSpriteColors;
  }
  get setDisplaySpriteColor() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSpriteColor;
  }
  get setDisplaySpriteColorOpacity() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSpriteColorOpacity;
  }
  get resetDisplaySpriteColors() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.resetSpriteColors;
  }

  get setDisplaySpriteScaleDirection() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSpriteScaleDirection;
  }
  get setDisplaySpriteScaleX() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSpriteScaleX;
  }
  get setDisplaySpriteScaleY() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSpriteScaleY;
  }
  get setDisplaySpriteScale() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setSpriteScale;
  }
  get resetDisplaySpriteScale() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.resetSpriteScale;
  }

  get displayManager() {
    // return this.#displayManager as DisplayManagerInterface;
    return this.#displayManager;
  }
  get displayCanvasHelper() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.displayCanvasHelper;
  }

  get uploadDisplaySpriteSheet() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.uploadSpriteSheet;
  }
  get uploadDisplaySpriteSheets() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.uploadSpriteSheets;
  }
  get selectDisplaySpriteSheet() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.selectSpriteSheet;
  }
  get drawDisplaySprite() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.drawSprite;
  }

  get startDisplaySprite() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.startSprite;
  }
  get endDisplaySprite() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.endSprite;
  }

  get displaySpriteSheets() {
    return this.#displayManager.spriteSheets;
  }

  get serializeDisplaySpriteSheet() {
    return this.#displayManager.serializeSpriteSheet;
  }

  get setDisplayAlignment() {
    return this.#displayManager.setAlignment;
  }
  get setDisplayVerticalAlignment() {
    return this.#displayManager.setVerticalAlignment;
  }
  get setDisplayHorizontalAlignment() {
    return this.#displayManager.setHorizontalAlignment;
  }
  get resetDisplayAlignment() {
    return this.#displayManager.resetAlignment;
  }

  get setDisplaySpritesDirection() {
    return this.#displayManager.setSpritesDirection;
  }
  get setDisplaySpritesLineDirection() {
    return this.#displayManager.setSpritesLineDirection;
  }
  get setDisplaySpritesSpacing() {
    return this.#displayManager.setSpritesSpacing;
  }
  get setDisplaySpritesLineSpacing() {
    return this.#displayManager.setSpritesLineSpacing;
  }
  get setDisplaySpritesAlignment() {
    return this.#displayManager.setSpritesAlignment;
  }

  get drawDisplayQuadraticBezierCurve() {
    return this.#displayManager.drawQuadraticBezierCurve;
  }
  get drawDisplayQuadraticBezierCurves() {
    return this.#displayManager.drawQuadraticBezierCurves;
  }
  get drawDisplayCubicBezierCurve() {
    return this.#displayManager.drawCubicBezierCurve;
  }
  get drawDisplayCubicBezierCurves() {
    return this.#displayManager.drawCubicBezierCurves;
  }
  get drawDisplayPath() {
    return this.#displayManager.drawPath;
  }
  get drawDisplayClosedPath() {
    return this.#displayManager.drawClosedPath;
  }

  // Led
  #ledManager = new LedManager();

  get leds() {
    return this.#ledManager.leds;
  }
  get hasLeds() {
    return this.leds.length > 0;
  }
  get setLed() {
    return this.#ledManager.setLed;
  }
  get setLeds() {
    return this.#ledManager.setLeds;
  }
  get clearLeds() {
    return this.#ledManager.clearLeds;
  }

  // TRACKPAD
  get hasTrackpad() {
    return (
      this.#sensorDataManager.trackpadSensorDataManager.numberOfTrackPads > 0
    );
  }
  get trackpadsInformation() {
    return this.#sensorDataManager.trackpadSensorDataManager.information;
  }
  get trackpadTouches() {
    return this.#sensorDataManager.trackpadSensorDataManager.touches;
  }
}

export default Device;
