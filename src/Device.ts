import { createLogger } from "./utils/Logger.ts";
import { Listenable, EventDispatcherOptions } from "./utils/EventDispatcher.ts";
import {
  TxMessage,
  ConnectionStatus,
  ConnectionMessageType,
  DeviceConnectionStatus,
  ConnectOptions,
  type ConnectionType,
} from "./connection/BaseConnectionManager.ts";
import { ConnectionManager } from "./connection/ConnectionManager.ts";
import { isInBrowser, isInNode } from "./utils/environment.ts";
import WebBluetoothConnectionManager from "./connection/bluetooth/WebBluetoothConnectionManager.ts";
import SensorConfigurationManager, {
  SendSensorConfigurationMessagesCallback,
  SensorConfigurationEventDispatcher,
  SensorConfigurationMessageTypes,
} from "./sensor/SensorConfigurationManager.ts";
import SensorDataManager, {
  SensorDataMessageTypes,
  SensorType,
  ContinuousSensorTypes,
  SensorDataEventDispatcher,
  SensorMetaDataEventDispatcher,
  SensorMetaDataMessageTypes,
} from "./sensor/SensorDataManager.ts";
import VibrationManager, {
  SendVibrationMessagesCallback,
  VibrationEventDispatcher,
  VibrationMessageTypes,
} from "./actuator/vibration/VibrationManager.ts";
import FileTransferManager, {
  FileTransferEventDispatcher,
  SendFileTransferMessagesCallback,
  FileTransferMessageTypes,
  FileType,
  FileTypes,
  SendFileCallback,
  OnParseFileCallback,
  ExtendedFileConfiguration,
  OnFileConfigurationCallback,
} from "./FileTransferManager.ts";
import TfliteManager, {
  TfliteEventDispatcher,
  SendTfliteMessagesCallback,
  TfliteMessageTypes,
} from "./tflite/TfliteManager.ts";
import FirmwareManager, {
  FirmwareEventDispatcher,
  FirmwareMessageType,
  FirmwareMessageTypes,
} from "./firmware/FirmwareManager.ts";
import DeviceInformationManager, {
  DeviceInformationEventDispatcher,
  DeviceInformationType,
  DeviceInformationTypes,
} from "./DeviceInformationManager.ts";
import InformationManager, {
  InformationEventDispatcher,
  InformationMessageTypes,
  DeviceTypes,
  SendInformationMessagesCallback,
} from "./InformationManager.ts";
import { FileLike } from "./utils/ArrayBufferUtils.ts";
import CameraManager, {
  CameraEventDispatcher,
  CameraMessageTypes,
  SendCameraMessagesCallback,
  CameraFocusPoint,
} from "./sensor/camera/CameraManager.ts";
import MicrophoneManager, {
  MicrophoneEventDispatcher,
  MicrophoneMessageTypes,
  SendMicrophoneMessagesCallback,
} from "./sensor/microphone/MicrophoneManager.ts";
import DisplayManager, {
  type DisplaySpriteSheetFileConfiguration,
  DisplayEventDispatcher,
  DisplayMessageTypes,
  SendDisplayMessagesCallback,
} from "./actuator/display/DisplayManager.ts";
import WifiManager, {
  SendWifiMessagesCallback,
  WifiEventDispatcher,
  WifiMessageTypes,
  getWifiHostname,
} from "./WifiManager.ts";
import WebSocketConnectionManager from "./connection/websocket/WebSocketConnectionManager.ts";

import { createUdpConnectionManager } from "#platform/udpConnectionManager";

import autoBind from "auto-bind";
import LedManager, {
  LedEventDispatcher,
  LedMessageTypes,
  SendLedMessagesCallback,
} from "./actuator/led/LEDManager.ts";
import PressureConfigurationManager, {
  PressureConfigurationUpdate,
  PressureEventDispatcher,
  PressureMessageTypes,
  SendPressureMessagesCallback,
} from "./sensor/pressure/PressureConfigurationManager.ts";
import {
  fitPressureGains,
  PressureGainFit,
  PressureGainSample,
} from "./sensor/pressure/PressureGainCalibration.ts";
import { PressureData } from "./sensor/pressure/PressureSensorDataManager.ts";
import { Vector2, Vector3 } from "./utils/MathUtils.ts";
import type { Orientation } from "./sensor/motion/MotionSensorDataManager.ts";
import { ProtocolVersion, FirstOtaChannelProtocolVersion } from "./version.ts";
import {
  TrackpadMessageTypes,
} from "./sensor/trackpad/TrackpadSensorDataManager.ts";

const logger = createLogger("Device", { log: false });

// (the types of the methods that forward to the managers)
import type { DeviceType } from "./InformationManager.ts";
import type { WifiConfigurationUpdate, WifiMode } from "./WifiManager.ts";
import type {
  DisplayAlignment,
  DisplayAlignmentDirection,
  DisplayDirection,
} from "./actuator/display/DisplayContextState.ts";
import type { DisplayBezierCurve } from "./actuator/display/DisplayManager.ts";
import type { DisplayPoint } from "./actuator/display/DisplayPointRadii.ts";
import type { DisplaySpriteSheet } from "./actuator/display/DisplaySpriteSheet.ts";
import type { LedConfiguration } from "./actuator/led/LEDManager.ts";
import type {
  StopVibrationOptions,
  VibrationEffectStep,
  VibrationOptions,
  VibrationPattern,
} from "./actuator/vibration/VibrationManager.ts";
import type {
  CameraConfiguration,
  CameraConfigurationNumberType,
} from "./sensor/camera/CameraManager.ts";
import type { MicrophoneConfiguration } from "./sensor/microphone/MicrophoneManager.ts";
import type { TfliteConfiguration, TfliteUploadOptions } from "./tflite/TfliteManager.ts";
import type { TfliteModelMetadata, TfliteModelValidationOptions } from "./tflite/TfliteMetadata.ts";
import {
  DeviceEventTypes,
  DeviceEventType,
  DeviceChangeKeys,
  DeviceEventMessages,
} from "./DeviceEvents.ts";
import {
  SendSmpMessageCallback,
  StreamMessageTypes,
  AuthRequiredMessageTypes,
} from "./DeviceMessages.ts";

class Device extends Listenable<Device, DeviceEventType, DeviceEventMessages> {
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
    super(DeviceEventTypes, DeviceChangeKeys);
    autoBind(this);

    this.#deviceInformationManager.eventDispatcher = this
      .eventDispatcher as DeviceInformationEventDispatcher;

    this._informationManager.sendMessages = this
      .sendTxMessages as SendInformationMessagesCallback;
    this._informationManager.eventDispatcher = this
      .eventDispatcher as InformationEventDispatcher;

    this.#sensorConfigurationManager.sendMessages = this
      .sendTxMessages as SendSensorConfigurationMessagesCallback;
    this.#sensorConfigurationManager.eventDispatcher = this
      .eventDispatcher as SensorConfigurationEventDispatcher;

    this.#sensorDataManager.eventDispatcher = this
      .eventDispatcher as SensorDataEventDispatcher &
      SensorMetaDataEventDispatcher;
    // (a touchscreen: the trackpad over the display, whose touches are also given in the display's pixels)
    this.#sensorDataManager.trackpadSensorDataManager.getDisplaySize = (trackpadIndex) => {
      const displayInformation = this.isDisplayAvailable ? this.#displayManager.displayInformation : undefined;
      if (displayInformation?.trackpadIndex != trackpadIndex) {
        return;
      }
      return { width: displayInformation.width, height: displayInformation.height };
    };

    this.#vibrationManager.sendMessages = this
      .sendTxMessages as SendVibrationMessagesCallback;
    this.#vibrationManager.eventDispatcher = this
      .eventDispatcher as VibrationEventDispatcher;

    this.#tfliteManager.sendMessages = this
      .sendTxMessages as SendTfliteMessagesCallback;
    this.#tfliteManager.eventDispatcher = this
      .eventDispatcher as TfliteEventDispatcher;
    this.#tfliteManager.sendFile = this.#fileTransferManager
      .send as SendFileCallback;
    this.#tfliteManager.onParseFile = this.#fileTransferManager
      .onParseFile as OnParseFileCallback;

    this.#fileTransferManager.sendMessages = this
      .sendTxMessages as SendFileTransferMessagesCallback;
    this.#fileTransferManager.eventDispatcher = this
      .eventDispatcher as FileTransferEventDispatcher;
    this.#fileTransferManager.onFileConfiguration =
      this.#onFileConfiguration.bind(this) as OnFileConfigurationCallback;

    this.#wifiManager.sendMessages = this
      .sendTxMessages as SendWifiMessagesCallback;
    this.#wifiManager.eventDispatcher = this
      .eventDispatcher as WifiEventDispatcher;

    this.#cameraManager.sendMessages = this
      .sendTxMessages as SendCameraMessagesCallback;
    this.#cameraManager.eventDispatcher = this
      .eventDispatcher as CameraEventDispatcher;
    this.#cameraManager.onParseFile = this.#fileTransferManager
      .onParseFile as OnParseFileCallback;

    this.#microphoneManager.sendMessages = this
      .sendTxMessages as SendMicrophoneMessagesCallback;
    this.#microphoneManager.eventDispatcher = this
      .eventDispatcher as MicrophoneEventDispatcher;

    this.#displayManager.sendMessages = this
      .sendTxMessages as SendDisplayMessagesCallback;
    this.#displayManager.eventDispatcher = this
      .eventDispatcher as DisplayEventDispatcher;
    this.#displayManager.sendFile = this.#fileTransferManager
      .send as SendFileCallback;
    this.#displayManager.onParseFile = this.#fileTransferManager
      .onParseFile as OnParseFileCallback;

    this.#ledManager.sendMessages = this
      .sendTxMessages as SendLedMessagesCallback;
    this.#ledManager.eventDispatcher = this
      .eventDispatcher as LedEventDispatcher;

    this.#pressureConfigurationManager.sendMessages = this
      .sendTxMessages as SendPressureMessagesCallback;
    this.#pressureConfigurationManager.eventDispatcher = this
      .eventDispatcher as PressureEventDispatcher;
    // (the baselines are in raw ADC units: scaled like "pressureRaw")
    this.#pressureConfigurationManager.getRawScalar = () =>
      this.#sensorDataManager.scalars.get("pressureRaw") ?? 1;

    this.#firmwareManager.sendMessages = this
      .sendSmpMessage as SendSmpMessageCallback;
    this.#firmwareManager.eventDispatcher = this
      .eventDispatcher as FirmwareEventDispatcher;
    this.#firmwareManager.sendDfuMessage = (messageType, data) => {
      this.#assertCanUpdateFirmware();
      return this.#connectionManager!.sendDfuMessage(messageType, data);
    };
    this.#firmwareManager.getFirmwareUpdateTypes = () => {
      const firmwareUpdateTypes = [
        ...(this.#connectionManager?.firmwareUpdateTypes ?? []),
      ];
      // the OTA channel (any connection: bluetooth, websocket, udp, or a server's)
      if ((this.#firmwareManager.otaInfo?.maxLength ?? 0) > 0) {
        firmwareUpdateTypes.push("ota");
      }
      return firmwareUpdateTypes;
    };
    this.#firmwareManager.sendOtaMessage = (data) =>
      this.#connectionManager!.sendOtaMessage(data);
    this.#firmwareManager.getMaxOtaBlockLength = () => {
      if (this.#connectionManager?.type != "client") {
        return;
      }
      // (relayed: the block also carries the server message's headers and the device's id)
      return this.#connectionManager.client.clientMtu - 64;
    };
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
        logger.warn("device didn't disconnect - disconnecting");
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

    this.#addMessageParsers();

    this.#initThisEventListeners();

    if (isInBrowser) {
      window.addEventListener("beforeunload", () => {
        if (
          this.isConnected &&
          this.isAuthenticated &&
          this.clearSensorConfigurationOnLeave
        ) {
          this.clearSensorConfiguration();
        }
      });
    }
    if (isInNode) {
      /** can add more node leave handlers https://gist.github.com/hyrious/30a878f6e6a057f09db87638567cb11a */
      process.on("exit", () => {
        if (
          this.isConnected &&
          this.isAuthenticated &&
          this.clearSensorConfigurationOnLeave
        ) {
          this.clearSensorConfiguration();
        }
      });
    }
  }

  /**
   * @internal a Bluetooth connection through the app's Bluetooth adapter (Node: noble; set with useBluetoothAdapter),
   * for a device it's seen - undefined without one (then it's Web Bluetooth)
   */
  static _createAdapterConnectionManager?: (
    bluetoothId: string,
  ) => ConnectionManager | undefined;
  /** a Bluetooth connection for this device, when it doesn't have one yet */
  async #createBluetoothConnectionManager(): Promise<ConnectionManager> {
    const bluetoothId = this.bluetoothId || undefined;
    if (bluetoothId) {
      const adapterConnectionManager =
        Device._createAdapterConnectionManager?.(bluetoothId);
      if (adapterConnectionManager) {
        return adapterConnectionManager;
      }
    }
    const connectionManager = new WebBluetoothConnectionManager();
    if (bluetoothId) {
      // (no picker if the browser remembers it)
      await connectionManager._useRememberedDevice(bluetoothId);
    }
    return connectionManager;
  }

  removeAllEventListeners() {
    super.removeAllEventListeners();
    this.#initThisEventListeners();
  }

  #initThisEventListeners() {
    this.addEventListener("mtu", () => {
      logger.log("updating mtu", { mtu: this.mtu });
      this.#firmwareManager.mtu = this.mtu;
      this.#fileTransferManager.mtu = this.mtu;
      this.connectionManager!.mtu = this.mtu;
      this.#displayManager.mtu = this.mtu;
    });

    this.addEventListener("sensorConfiguration", (event) => {
      const { sensorConfiguration } = event.message;
      if (
        this.connectionType != "client" &&
        this.connectionStatus == "connecting"
      ) {
        this.#sensorDataManager.allSensorTypes = this.sensorTypes;
      }
      this.#cameraManager.sensorRate = sensorConfiguration.camera ?? 0;
    });
    this.addEventListener("fileTransferProgress", (event) => {
      const { fileType, progress } = event.message;
      switch (fileType) {
        case "spriteSheet":
          this.dispatchEvent("displaySpriteSheetUploadProgress", {
            spriteSheet: this.#displayManager.pendingSpriteSheet!,
            spriteSheetName: this.#displayManager.pendingSpriteSheetName!,
            progress,
          });
          break;
        case "cameraImage":
          this.dispatchEvent("cameraImageProgress", {
            progress,
            type: "image",
          });
          break;
        default:
          break;
      }
    });
    this.addEventListener("fileTransferCancelled", (event) => {
      if (event.message.fileType == "spriteSheet") {
        this.#displayManager._onUploadCancelled();
      }
    });
    this.addEventListener("fileTransferStatus", (event) => {
      const { fileType, fileTransferStatus } = event.message;
      switch (fileType) {
        case "spriteSheet":
          if (fileTransferStatus == "sending") {
            this.dispatchEvent("displaySpriteSheetUploadStart", {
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

  /**
   * The device keeps one connection of each type it has used (Bluetooth, WebSocket, UDP, a client's), so switching
   * from one to another and back reuses the first - e.g. the Bluetooth device it was connected to. One of them is the
   * one in use (connectionManager): the others' updates are ignored
   */
  #connectionManagers = new Map<ConnectionType, ConnectionManager>();
  static #DevicesByConnectionManager = new WeakMap<ConnectionManager, Device>();
  /** @internal the Device a connection is one of */
  static _getDeviceByConnectionManager(connectionManager: ConnectionManager) {
    return this.#DevicesByConnectionManager.get(connectionManager);
  }
  /** @internal the device's connection of that type (connected or not), if it has one */
  _getConnectionManager(type: ConnectionType): ConnectionManager | undefined {
    return this.#connectionManagers.get(type);
  }
  /**
   * @internal adds a connection, replacing the one of the same type it had (if any); `use`: makes it the one in use
   */
  _addConnectionManager(connectionManager: ConnectionManager, use = false) {
    const { type } = connectionManager;
    const existingConnectionManager = this.#connectionManagers.get(type);
    if (existingConnectionManager != connectionManager) {
      if (existingConnectionManager) {
        if (existingConnectionManager == this.#connectionManager) {
          this.#useConnectionManager(undefined);
        }
        existingConnectionManager.remove();
      }
      const ifInUse =
        <Args extends unknown[]>(callback: (...args: Args) => unknown) =>
        (...args: Args) => {
          if (this.#connectionManager == connectionManager) {
            callback.apply(this, args);
          }
        };
      connectionManager.onStatusUpdated = ifInUse(
        this.#onConnectionStatusUpdated,
      );
      connectionManager.onMessageReceived = ifInUse(
        this.#onConnectionMessageReceived,
      );
      connectionManager.onMessagesReceived = ifInUse(
        this.#onConnectionMessagesReceived,
      );
      connectionManager.onMessageSent = ifInUse(this.#onConnectionMessageSent);
      connectionManager.onMessagesSent = ifInUse(
        this.#onConnectionMessagesSent,
      );
      this.#connectionManagers.set(type, connectionManager);
      Device.#DevicesByConnectionManager.set(connectionManager, this);
      logger.log("added connectionManager", connectionManager);
    }
    if (use) {
      this.#useConnectionManager(connectionManager);
    }
  }
  #useConnectionManager(connectionManager?: ConnectionManager) {
    if (this.#connectionManager == connectionManager) {
      return;
    }
    const previousConnectionManager = this.#connectionManager;
    if (
      previousConnectionManager &&
      previousConnectionManager.status != "notConnected"
    ) {
      // (the device has one connection at a time)
      logger.warn(
        `disconnecting the ${previousConnectionManager.type} connection: another one is used now`,
      );
      previousConnectionManager.disconnect();
    }
    this.#connectionManager = connectionManager;
    logger.log("using connectionManager", connectionManager);

    this._informationManager.connectionType = this.connectionType;
    this.#fileTransferManager.connectionType = this.connectionType;
    this.#displayManager.connectionType = this.connectionType;
    if (connectionManager?.type == "client") {
      this.#displayManager.clientMtu = connectionManager.client.clientMtu;
    }
  }

  #connectionManager?: ConnectionManager;
  /** the connection in use (the last one used, when it's not connected) */
  get connectionManager() {
    return this.#connectionManager;
  }
  /** (the SDK's scanners and clients set it) makes this connection the one used - undefined: removes them all */
  set connectionManager(newConnectionManager) {
    if (!newConnectionManager) {
      this.#useConnectionManager(undefined);
      this.#connectionManagers.forEach((connectionManager) =>
        connectionManager.remove(),
      );
      this.#connectionManagers.clear();
      return;
    }
    this._addConnectionManager(newConnectionManager, true);
  }
  /**
   * whether the device takes commands and settings - a device that requires authentication (REQUIRE_AUTH in its firmware)
   * ignores them until it's authenticated, so the SDK throws instead of sending them (they'd never be answered)
   */
  get isAuthenticated() {
    return this._informationManager.isAuthenticated != false;
  }
  #assertAuthenticated(messages?: TxMessage[]) {
    const unauthorizedMessageTypes = messages
      ?.map((message) => message.type)
      .filter((type) => AuthRequiredMessageTypes.includes(type));
    logger.assertWithError(
      this.isAuthenticated || !unauthorizedMessageTypes?.length,
      `"${this.name}" isn't authenticated (device id ${this.id}), so it ignores ${unauthorizedMessageTypes?.join(", ")}`,
    );
  }
  async #sendTxMessages(messages?: TxMessage[], sendImmediately = true) {
    logger.log("sendTxMessages", messages, { sendImmediately });
    if (this.#isProtocolMismatched) {
      // (its messages may mean something else to it)
      if (messages?.length) {
        logger.warn(
          `not sending ${messages.map((message) => message.type).join(", ")} to the incompatible device (only firmware updates work - see device.outdated)`,
        );
      }
      return;
    }
    await this.#connectionManager?.sendTxMessages(messages, sendImmediately);
    if (sendImmediately) {
      this.#ledManager.onSendTxMessages();
    }
  }
  // (checks authentication synchronously, so the throw reaches the caller - e.g. setCameraConfiguration - before it waits
  // for a reply that would never come)
  private sendTxMessages = (messages?: TxMessage[], sendImmediately = true) => {
    this.#assertAuthenticated(messages);
    return this.#sendTxMessages(messages, sendImmediately);
  };

  /**
   * Connects (resolves once it's connected, with whether it did). The type is how: without one, it connects the way it
   * last did, or over Bluetooth. `ipAddress` (WebSocket, UDP) defaults to the device's own on its Wi-Fi network
   * (device.ipAddress).
   *
   * Already connected another way, it switches: the device has one connection at a time, so the current one ends
   * first - and if the new one doesn't connect, it goes back to it (and resolves false)
   */
  async connect(options?: ConnectOptions): Promise<boolean> {
    if (this.connectionStatus == "connecting") {
      logger.log("already connecting");
      return false;
    }
    if (this.isConnected || this.connectionStatus == "incompatible") {
      if (
        options?.type &&
        options.type != "client" &&
        options.type != this.connectionType
      ) {
        return this.#switchConnection(options);
      }
      logger.log("already connected");
      return this.isConnected;
    }

    logger.log("connect options", options, {
      connectionType: this.connectionType,
    });
    const connectionManager = await this.#getConnectionManager(options);
    return this.#connectUsing(
      connectionManager,
      options,
      Boolean(options?.reconnect && connectionManager.canReconnect),
    );
  }

  /** the connection to use for these options: the one of that type it has, or a new one */
  async #getConnectionManager(
    options?: ConnectOptions,
  ): Promise<ConnectionManager> {
    switch (options?.type) {
      case undefined:
        return (
          this.#connectionManager ??
          this.#connectionManagers.get("bluetooth") ??
          (await this.#createBluetoothConnectionManager())
        );
      case "bluetooth":
        return (
          this.#connectionManagers.get("bluetooth") ??
          (await this.#createBluetoothConnectionManager())
        );
      case "webSocket":
      case "udp": {
        const { type } = options;
        const ipAddress = options.ipAddress ?? this.ipAddress;
        logger.assertWithError(
          ipAddress,
          `connecting over ${type} needs an ipAddress (the device's own is known once it's on Wi-Fi: see device.isWifiConnected)`,
        );
        const existingConnectionManager = this.#connectionManagers.get(type) as
          | (ConnectionManager & { ipAddress?: string })
          | undefined;
        if (
          existingConnectionManager &&
          existingConnectionManager.ipAddress == ipAddress
        ) {
          return existingConnectionManager;
        }
        return type == "webSocket"
          ? new WebSocketConnectionManager(ipAddress!, this.bluetoothId)
          : (createUdpConnectionManager(
              ipAddress!,
              this.bluetoothId,
              options.receivePort,
            ) as ConnectionManager);
      }
      case "client": {
        const connectionManager = this.#connectionManagers.get("client");
        logger.assertWithError(
          connectionManager,
          "this device isn't a client's (connect to a client's devices through the client)",
        );
        return connectionManager!;
      }
      case "virtual": {
        const connectionManager = this.#connectionManagers.get("virtual");
        logger.assertWithError(
          connectionManager,
          "this device isn't virtual (see DeviceManager.connectVirtualDevice)",
        );
        return connectionManager!;
      }
    }
  }

  /** makes this connection the one in use and connects with it, resolving once the device is connected (or isn't) */
  async #connectUsing(
    connectionManager: ConnectionManager,
    options: ConnectOptions | undefined,
    reconnect: boolean,
  ) {
    this._addConnectionManager(connectionManager, true);
    this.#clear();

    if (options?.type == "client" && connectionManager.type == "client") {
      connectionManager.subType = options.subType;
    }
    logger.log(`connectionManager type "${connectionManager.type}"`, {
      reconnect,
    });
    const abortController = new AbortController();
    // (an incompatible device stays reached, but isn't connected; a connection that didn't come up is "notConnected"
    // again, without an "isConnected" change)
    const waitForIsConnected = Promise.race([
      this.waitForEvent("isConnected", { signal: abortController.signal }),
      this.waitForEvent("incompatible", { signal: abortController.signal }),
      this.waitForEvent("notConnected", { signal: abortController.signal }),
    ]).catch(() => {}); // (rejects when aborted below, if the connection failed)
    const didReach = reconnect
      ? await connectionManager.reconnect()
      : await connectionManager.connect(options);
    logger.log({ didReach });
    if (didReach) {
      await waitForIsConnected;
    }
    abortController.abort();
    return this.isConnected;
  }

  /** connected one way, connects another way (see connect) */
  async #switchConnection(options: ConnectOptions) {
    const previousConnectionManager = this.#connectionManager!;
    // (before anything ends, so connecting without an ipAddress fails right away)
    const connectionManager = await this.#getConnectionManager(options);
    logger.log(
      `switching from ${previousConnectionManager.type} to ${connectionManager.type}`,
    );

    // (no reconnecting on its own in between: the old connection ends on purpose, and the new one may not come up)
    const reconnectOnDisconnection = this.#reconnectOnDisconnection;
    this.#reconnectOnDisconnection = false;
    try {
      // the device has one connection at a time: the current one ends first
      await this.disconnect();
      if (await this.#connectUsing(connectionManager, options, false)) {
        return true;
      }
      logger.warn(
        `couldn't connect over ${connectionManager.type}: going back to ${previousConnectionManager.type}`,
      );
      await this.#connectUsing(
        previousConnectionManager,
        undefined,
        previousConnectionManager.canReconnect,
      );
      return false;
    } finally {
      this.#reconnectOnDisconnection = reconnectOnDisconnection;
      if (
        reconnectOnDisconnection &&
        this.connectionStatus == "notConnected" &&
        this.canReconnect
      ) {
        this.#startReconnectInterval();
      }
    }
  }
  #isConnected = false;
  get isConnected() {
    return this.#isConnected;
  }
  /** @throws {Error} if not connected */
  #assertIsConnected() {
    logger.assertWithError(this.isConnected, "notConnected");
  }

  #didReceiveMessageTypes(messageTypes: ConnectionMessageType[]) {
    return messageTypes.every((messageType) =>
      this.latestConnectionMessages.has(messageType),
    );
  }

  /**
   * The device sends its required information, then replies to "getRequiredInformation" (see InformationManager) -
   * so it's all here once that reply is. A client gets it from the server the same way
   */
  get #hasRequiredInformation() {
    let hasRequiredInformation = this.#didReceiveMessageTypes([
      "getRequiredInformation",
    ]);
    if (hasRequiredInformation && this.connectionType == "client") {
      if (this.isDisplayAvailable) {
        hasRequiredInformation = this.#didReceiveMessageTypes([
          "displayContextCommands",
        ]);
      }
      hasRequiredInformation &&= this.fileTransferStatus == "idle";
    }
    // (so the "ota" update type is known once it's connected)
    return hasRequiredInformation && this.#hasOtaInformation;
  }

  #isReceivingRequiredInformation = false;
  #requiredInformationMessageTypes = new Set<ConnectionMessageType>();
  /**
   * @internal the message types the device sent as its required information (what a server passes on to its clients,
   * with their latest values)
   */
  get _requiredInformationMessageTypes(): ReadonlySet<ConnectionMessageType> {
    return this.#requiredInformationMessageTypes;
  }
  #onRequiredInformationMessage(messageType: ConnectionMessageType) {
    if (messageType == "getRequiredInformation") {
      this.#isReceivingRequiredInformation = false;
      return;
    }
    if (
      this.#isReceivingRequiredInformation &&
      !StreamMessageTypes.includes(messageType)
    ) {
      this.#requiredInformationMessageTypes.add(messageType);
    }
  }
  // CONNECTION TIMEOUT
  static #DefaultConnectionTimeout = 10_000;
  /** the default connectionTimeout (ms) for new devices */
  static get DefaultConnectionTimeout() {
    return this.#DefaultConnectionTimeout;
  }
  static set DefaultConnectionTimeout(newDefaultConnectionTimeout) {
    logger.assertTypeWithError(newDefaultConnectionTimeout, "number");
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
      this.connectionManager?.status == "connected" &&
      !this.isConnected &&
      !this.#isIncompatible;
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
      const missing =
        this.connectionType != "client" && !this.#didRequestInformation
          ? "its device information"
          : !this.latestConnectionMessages.has("getRequiredInformation")
            ? "the end of its required information (getRequiredInformation)"
            : "setup information after its required information";
      console.warn(
        `couldn't connect to "${this.name}": its information didn't arrive within ${this.connectionTimeout} ms (missing ${missing}). Disconnecting`,
      );
      this.connectionManager?.disconnect();
    }, this.connectionTimeout);
  }

  #didRequestInformation = false;
  /**
   * Once the device is reached and its protocol version is known (over Bluetooth, its device information is read
   * while connecting; over WebSocket/UDP, it's the first reply), asks for its information - or, if it's incompatible,
   * just what's needed to update its firmware. (Clients get it from the server)
   */
  #requestInformation() {
    if (this.#didRequestInformation || this.connectionManager?.status != "connected") {
      return;
    }
    if (this.connectionType == "client") {
      // (the server sends it: what arrives before its "getRequiredInformation" is the required information - kept, so
      // this page can pass the device on to its own clients)
      this.#didRequestInformation = true;
      this.#requiredInformationMessageTypes.clear();
      this.#isReceivingRequiredInformation = true;
      return;
    }
    if (
      this.connectionManager.receivesDeviceInformationAfterConnecting &&
      this.deviceInformation.softwareRevision == undefined
    ) {
      logger.log("waiting for the device information");
      return;
    }
    this.#didRequestInformation = true;
    if (this.#expectsOtaInfo) {
      this.#firmwareManager.requestOtaInfo();
    }
    if (this.#isProtocolMismatched) {
      // (only the OTA channel: it's the same in every protocol version)
      logger.log("incompatible: only requesting the OTA channel's info");
      this.#checkIncompatible();
      return;
    }
    logger.log("requesting the required information");
    this.#requiredInformationMessageTypes.clear();
    this.#isReceivingRequiredInformation = true;
    this.#sendTxMessages([{ type: "getRequiredInformation" }]);
  }

  get canReconnect() {
    return this.connectionManager?.canReconnect;
  }
  async reconnect() {
    if (this.isConnected) {
      logger.log("already connected");
      return;
    }
    if (this.connectionStatus == "connecting") {
      logger.log("already connecting");
      return;
    }
    if (!this.canReconnect) {
      logger.warn("cannot reconnect");
      return false;
    }
    logger.log("reconnecting...");
    return this.#connectUsing(this.connectionManager!, undefined, true);
  }

  static #ReconnectOnDisconnection = false;
  static get ReconnectOnDisconnection() {
    return this.#ReconnectOnDisconnection;
  }
  static set ReconnectOnDisconnection(newReconnectOnDisconnection) {
    logger.assertTypeWithError(newReconnectOnDisconnection, "boolean");
    this.#ReconnectOnDisconnection = newReconnectOnDisconnection;
  }

  #reconnectOnDisconnection = Device.ReconnectOnDisconnection;
  get reconnectOnDisconnection() {
    return this.#reconnectOnDisconnection;
  }
  set reconnectOnDisconnection(newReconnectOnDisconnection) {
    logger.assertTypeWithError(newReconnectOnDisconnection, "boolean");
    this.#reconnectOnDisconnection = newReconnectOnDisconnection;
  }
  #reconnectIntervalId?: NodeJS.Timeout | number;
  #startReconnectInterval() {
    if (this.#reconnectIntervalId != undefined) {
      return;
    }
    logger.log("starting reconnect interval...");
    this.#reconnectIntervalId = setInterval(() => {
      if (!this.canReconnect) {
        return;
      }
      logger.log("attempting reconnect...");
      this.reconnect();
    }, 1000);
  }
  #stopReconnectInterval() {
    if (this.#reconnectIntervalId != undefined) {
      logger.log("clearing reconnect interval");
      clearInterval(this.#reconnectIntervalId);
      this.#reconnectIntervalId = undefined;
    }
  }

  get connectionType(): ConnectionType {
    return this.connectionManager?.type ?? "none";
  }
  async disconnect() {
    // disconnecting on purpose also stops reconnecting (eg while the device is out of range)
    this.#stopReconnectInterval();
    if (this.connectionStatus == "notConnected") {
      logger.log("already not connected");
      return;
    }
    if (this.connectionStatus == "disconnecting") {
      logger.log("already disconnecting");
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
        logger.error("uncaught toggleConnection param", arg);
        break;
    }
    logger.log("reconnect", { reconnect, options });

    switch (this.connectionStatus) {
      case "connecting":
      case "connected":
      case "incompatible":
        await this.disconnect();
        break;
      case "disconnecting":
        break;
      case "notConnected":
        if (reconnect && this.canReconnect) {
          try {
            await this.reconnect();
          } catch (error) {
            logger.error("error trying to reconnect", error);
            await this.connect(options);
          }
        } else {
          await this.connect(options);
        }
        break;
    }
  }

  /**
   * "incompatible": the device is reached, but uses another protocol version - only its firmware can be updated
   * (see device.outdated). It's not connected (isConnected is false)
   */
  get connectionStatus(): DeviceConnectionStatus {
    switch (this.#connectionManager?.status) {
      case "connected":
        if (this.isConnected) {
          return "connected";
        }
        return this.#isIncompatible ? "incompatible" : "connecting";
      case "notConnected":
      case "connecting":
      case "disconnecting":
        return this.#connectionManager.status;
      default:
        return "notConnected";
    }
  }
  /** reached, but using another protocol version: only the frozen messages are used (see ProtocolVersion) */
  get #isProtocolMismatched() {
    return (
      this.#connectionManager?.status == "connected" &&
      this.isProtocolCompatible === false
    );
  }
  #isIncompatibleDeviceMessageType(messageType: ConnectionMessageType) {
    return (
      DeviceInformationTypes.includes(messageType as DeviceInformationType) ||
      messageType == "batteryLevel" ||
      FirmwareMessageTypes.includes(messageType as FirmwareMessageType)
    );
  }
  /**
   * whether the device should answer on the OTA channel: over Bluetooth if it has the service, over WebSocket/UDP if
   * its firmware is new enough to have it. (A client gets it from the server)
   */
  get #expectsOtaInfo() {
    if (!this.connectionManager?.mayHaveOtaChannel) {
      return false;
    }
    return (
      this.connectionType == "bluetooth" ||
      (this.protocolVersion ?? 0) >= FirstOtaChannelProtocolVersion
    );
  }
  get #hasOtaInformation() {
    return !this.#expectsOtaInfo || this.#firmwareManager.otaInfo != undefined;
  }
  /** what's needed to identify an incompatible device and update its firmware */
  get #hasIncompatibleInformation() {
    return this.#hasOtaInformation;
  }
  /** once it's identified, it's "incompatible" */
  #checkIncompatible() {
    if (
      this.#isIncompatible &&
      this.#latestDispatchedConnectionStatus != "incompatible"
    ) {
      this.#checkConnection();
    }
  }
  /** reached, using another protocol version, and identified (its firmware can be updated) */
  get #isIncompatible() {
    return this.#isProtocolMismatched && this.#hasIncompatibleInformation;
  }
  get isConnectionBusy() {
    return (
      this.connectionStatus == "connecting" ||
      this.connectionStatus == "disconnecting"
    );
  }

  async #onConnectionStatusUpdated(connectionStatus: ConnectionStatus) {
    logger.log({ connectionStatus });

    if (connectionStatus != "connected") {
      this.#didRequestInformation = false;
    }
    if (connectionStatus == "notConnected") {
      this.#clearConnection();
      this.#firmwareManager.onDisconnected();
      this.#sensorDataManager.clearMotionAccuracy();
      if (this.connectionType == "client") {
        // (it may come back with new firmware: other connections clear it when they reconnect)
        this.#deviceInformationManager.clear();
        this.#firmwareManager.clearOta();
      }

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
      this.#requestInformation();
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
    this.dispatchEvent("connectionStatus", {
      connectionStatus: this.connectionStatus,
    });
    if (this.connectionStatus == "incompatible") {
      this.dispatchEvent("incompatible", {
        protocolVersion: this.protocolVersion!,
        outdated: this.outdated!,
      });
    } else {
      this.dispatchEvent(this.connectionStatus, {});
    }
    if (includeIsConnected) {
      this.dispatchEvent("isConnected", { isConnected: this.isConnected });
    }
  }
  get #latestDispatchedConnectionStatus() {
    return this.eventDispatcher.latestEvents["connectionStatus"]?.message
      .connectionStatus;
  }
  #checkConnection() {
    this.#isConnected =
      Boolean(this.connectionManager?.isConnected) &&
      this.isProtocolCompatible !== false &&
      this.#hasRequiredInformation &&
      this._informationManager.isCurrentTimeSet;

    logger.log("#isConnected", this.#isConnected);
    this.#updateConnectionTimeout();

    switch (this.connectionStatus) {
      case "connected":
        if (this.#isConnected) {
          if (
            this.#connectionManager instanceof WebBluetoothConnectionManager
          ) {
            logger.log(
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
    this.#pressureConfigurationManager.clear();
    this.#firmwareManager.clearOta();
    if (this.#batteryLevel != undefined) {
      this.#batteryLevel = undefined;
      this.dispatchEvent("batteryLevel", { batteryLevel: undefined });
    }
  }
  #clearConnection() {
    logger.log("clearConnection");
    this.connectionManager?.clear();
    this.latestConnectionMessages.clear();
  }

  // MESSAGE PARSERS
  /** the manager that parses each message type (see #addMessageParsers) */
  #messageParsers = new Map<
    string,
    (dataView: DataView<ArrayBuffer>, isSending?: boolean) => void
  >();
  #addMessageParser<MessageType extends string>(
    messageTypes: readonly MessageType[],
    parse: (
      messageType: MessageType,
      dataView: DataView<ArrayBuffer>,
      isSending?: boolean,
    ) => void,
  ) {
    messageTypes.forEach((messageType) => {
      logger.assertWithError(
        !this.#messageParsers.has(messageType),
        `two managers parse "${messageType}"`,
      );
      this.#messageParsers.set(messageType, (dataView, isSending) =>
        parse(messageType, dataView, isSending),
      );
    });
  }
  #addMessageParsers() {
    this.#addMessageParser(FileTransferMessageTypes, (type, dataView, isSending) =>
      this.#fileTransferManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(TfliteMessageTypes, (type, dataView) =>
      this.#tfliteManager.parseMessage(type, dataView),
    );
    this.#addMessageParser(SensorDataMessageTypes, (type, dataView, isSending) =>
      this.#sensorDataManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(SensorMetaDataMessageTypes, (type, dataView, isSending) =>
      this.#sensorDataManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(TrackpadMessageTypes, (type, dataView, isSending) =>
      this.#sensorDataManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(FirmwareMessageTypes, (type, dataView, isSending) =>
      this.#firmwareManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(DeviceInformationTypes, (type, dataView, isSending) =>
      this.#deviceInformationManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(InformationMessageTypes, (type, dataView, isSending) =>
      this._informationManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(SensorConfigurationMessageTypes, (type, dataView, isSending) =>
      this.#sensorConfigurationManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(VibrationMessageTypes, (type, dataView, isSending) =>
      this.#vibrationManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(WifiMessageTypes, (type, dataView, isSending) =>
      this.#wifiManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(CameraMessageTypes, (type, dataView, isSending) =>
      this.#cameraManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(MicrophoneMessageTypes, (type, dataView, isSending) =>
      this.#microphoneManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(DisplayMessageTypes, (type, dataView, isSending) =>
      this.#displayManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(LedMessageTypes, (type, dataView, isSending) =>
      this.#ledManager.parseMessage(type, dataView, isSending),
    );
    this.#addMessageParser(PressureMessageTypes, (type, dataView) =>
      this.#pressureConfigurationManager.parseMessage(type, dataView),
    );
  }

  #onConnectionMessageReceived(
    messageType: ConnectionMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, dataView, isSending });
    if (
      this.#isProtocolMismatched &&
      !this.#isIncompatibleDeviceMessageType(messageType)
    ) {
      // (its format may have changed: it could be misread)
      logger.log(`ignoring "${messageType}" from the incompatible device`);
      return;
    }
    if (messageType == "batteryLevel") {
      const batteryLevel = dataView.getUint8(0);
      logger.log("received battery level", { batteryLevel });
      this.#updateBatteryLevel(batteryLevel);
    } else {
      const parse = this.#messageParsers.get(messageType);
      if (!parse) {
        throw Error(`uncaught messageType "${messageType}"`);
      }
      parse(dataView, isSending);
      if (messageType == "softwareRevision") {
        this.#checkProtocolVersion();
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
    this.#onRequiredInformationMessage(messageType);
    this.dispatchEvent("connectionMessage", { messageType, dataView });
    if (messageType == "ota") {
      // (the OTA channel's messages come on their own, not with the rx messages)
      this.#onConnectionMessagesReceived();
    }
  }
  #onConnectionMessagesReceived() {
    if (this.#isProtocolMismatched) {
      this.#checkIncompatible();
      return;
    } else if (!this.isConnected && this.#hasRequiredInformation) {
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

  /** @internal (for the SDK's own classes) */
  _onRemoteConnectionMessageSent(
    messageType: ConnectionMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending = true,
  ) {
    logger.log("_onConnectionMessageSent", { messageType }, dataView);
    this.#onConnectionMessageReceived(messageType, dataView, isSending);
  }

  #onConnectionMessageSent(message: TxMessage, indirectly?: boolean) {
    logger.log("onConnectionMessageSent", message, { indirectly });
  }
  #onConnectionMessagesSent(messages: TxMessage[], indirectly?: boolean) {
    logger.log("onConnectionMessagesSent", messages, { indirectly });
  }

  latestConnectionMessages: Map<ConnectionMessageType, DataView> = new Map();

  // DEVICE INFORMATION
  #deviceInformationManager = new DeviceInformationManager();

  // PROTOCOL VERSION

  /**
   * The version of the protocol the device's firmware uses (its softwareRevision), to compare with this SDK's
   * (BW.ProtocolVersion). Undefined until it's known, or if the device doesn't report a number
   */
  get protocolVersion(): number | undefined {
    const protocolVersion = Number.parseInt(
      this.deviceInformation.softwareRevision ?? "",
    );
    return Number.isNaN(protocolVersion) ? undefined : protocolVersion;
  }
  /** whether the device and this SDK use the same protocol version (undefined until it's known) */
  get isProtocolCompatible(): boolean | undefined {
    const { protocolVersion } = this;
    return protocolVersion == undefined
      ? undefined
      : protocolVersion == ProtocolVersion;
  }
  /**
   * Which side to update when the protocol versions differ: "firmware" (the device's is older than this SDK's) or
   * "sdk" (the device's is newer). Undefined when they match or aren't known yet
   */
  get outdated(): "firmware" | "sdk" | undefined {
    const { protocolVersion } = this;
    if (protocolVersion == undefined || protocolVersion == ProtocolVersion)
      return undefined;
    return protocolVersion < ProtocolVersion ? "firmware" : "sdk";
  }
  #checkProtocolVersion() {
    this.#onProtocolVersion();
    const { outdated, protocolVersion } = this;
    if (!outdated) return;
    // (always shown, not just in dev builds: some features won't work until one side is updated)
    const device = this.name ? `"${this.name}"` : "The device";
    console.warn(
      `${device} uses protocol version ${protocolVersion} and this SDK uses ${ProtocolVersion}: ` +
        (outdated == "firmware"
          ? "update the device's firmware"
          : "update the SDK (brilliantwear)"),
    );
  }
  /** (once the device is reached, the protocol version decides what's requested, and whether it's incompatible) */
  #onProtocolVersion() {
    if (this.connectionManager?.status != "connected") {
      return;
    }
    // (deferred: this runs while the device information is being parsed)
    queueMicrotask(() => {
      if (this.connectionManager?.status != "connected" || this.isConnected) {
        return;
      }
      this.#requestInformation();
    });
  }

  get deviceInformation() {
    return this.#deviceInformationManager.information;
  }

  // BATTERY LEVEL
  #batteryLevel?: number = undefined;
  /** 0-100, or undefined until the device sends it */
  get batteryLevel() {
    return this.#batteryLevel;
  }
  #updateBatteryLevel(updatedBatteryLevel: number) {
    logger.assertTypeWithError(updatedBatteryLevel, "number");
    if (this.#batteryLevel == updatedBatteryLevel) {
      logger.log(`duplicate batteryLevel assignment ${updatedBatteryLevel}`);
      return;
    }
    this.#batteryLevel = updatedBatteryLevel;
    logger.log({ updatedBatteryLevel: this.#batteryLevel });
    this.dispatchEvent("batteryLevel", { batteryLevel: this.#batteryLevel });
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

  /** undefined until the device (or its advertisement) says it */
  get name(): string | undefined {
    // (an incompatible device only says its name over the OTA channel, or in its advertisement)
    return (
      this._informationManager.name ||
      this.#firmwareManager.otaInfo?.name ||
      this.#connectionManager?.advertisedName ||
      undefined
    );
  }
  setName(newName: string) {
    return this._informationManager.setName(newName);
  }

  get type() {
    return (
      this._informationManager.type ??
      DeviceTypes[this.#firmwareManager.otaInfo?.deviceType ?? -1]
    );
  }
  /** the types the device can be set to (its firmware decides), the default first, eg ["generic", "leftInsole", ...] */
  get availableTypes() {
    return this._informationManager.availableTypes;
  }
  /** whether the device's type can be changed (it has more than one available type) */
  get canSetType() {
    return this._informationManager.canSetType;
  }
  /**
   * Sets the device's type (it keeps it)
   * @throws {Error} if "newType" isn't one of availableTypes
   */
  setType(newType: DeviceType) {
    return this._informationManager.setType(newType);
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
  get isWristband() {
    return this._informationManager.isWristband;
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
  /**
   * the size in mm of each instance of each sensor type that has them, by index: e.g. `get("pressure")[0]` for all the
   * pressure sensors (their positions are relative to it), or `get("trackpadTouches")[trackpadIndex]` for a trackpad.
   * Missing (undefined) for one the device doesn't send a size for
   */
  get sensorSizes() {
    return this.#sensorDataManager.sizes;
  }
  /**
   * each sensor type's range, in its units (after its scalar: eg g for acceleration, degrees per second for the
   * gyroscope, -1 to 1 for a quaternion, 0 to 1 for pressure), for those the device knows: `get("gyroscope")` →
   * `{ min: -2000, max: 2000 }`
   */
  get sensorRanges() {
    return this.#sensorDataManager.ranges;
  }
  /**
   * the units the device says its sensor types are in, for those whose unit depends on the hardware (see SensorTypeUnits):
   * eg `get("pressure")` → "newton" for calibrated load cells. Most code doesn't need it: use getSensorUnit, or the
   * `unit` of each sensor data event
   */
  get sensorUnits() {
    return this.#sensorDataManager.units;
  }
  /**
   * a sensor type's unit: the device's, or its default (the first in SensorTypeUnits: "relative" for "pressure" and
   * "pressureTotal") - undefined for a sensor type with one fixed unit (eg temperature, in celsius: see its event's types)
   */
  getSensorUnit<T extends SensorType>(sensorType: T) {
    return this.#sensorDataManager.getUnit(sensorType);
  }

  // MOTION ACCURACY
  /**
   * how far each part of the IMU can be trusted, for the parts it reports that a sensor type being sent is built from:
   * `{ gyroscope: "high", orientation: "medium", heading: "low", headingError: 12.5 }`. Each is "unreliable" (starting
   * up, or disturbed: don't use it), "low" (usable, may drift), "medium" (mostly settled) or "high" (calibrated);
   * `headingError` is how far the heading may be off, in degrees, when the device knows. The device sends it again
   * whenever it changes (the "motionAccuracy" event); it empties when the device disconnects
   */
  get motionAccuracy() {
    return this.#sensorDataManager.motionAccuracy;
  }
  /** asks the device for its motion accuracy (it also sends it on its own when it changes) */
  async getMotionAccuracy(sendImmediately = true) {
    this.#assertIsConnected();
    const promise = this.waitForEvent("motionAccuracy");
    this.sendTxMessages([{ type: "getMotionAccuracy" }], sendImmediately);
    await promise;
    return this.motionAccuracy;
  }
  /**
   * how far a sensor type's values can be trusted: the lowest accuracy of the parts it's built from (eg
   * "worldLinearAcceleration": orientation, gyroscope, accelerometer) that the device reports - undefined if it
   * reports none of them
   */
  getSensorAccuracy(sensorType: SensorType) {
    return this.#sensorDataManager.getSensorAccuracy(sensorType);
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
  hasSensorType(sensorType: SensorType) {
    return this.#sensorConfigurationManager.hasSensorType(sensorType);
  }
  hasSensorTypes(sensorTypes: SensorType[]) {
    return this.#sensorConfigurationManager.hasSensorTypes(sensorTypes);
  }

  get getLatestMessage() {
    return this.eventDispatcher.getLatestMessage;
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
    logger.assertTypeWithError(newClearSensorConfigurationOnLeave, "boolean");
    this.#ClearSensorConfigurationOnLeave = newClearSensorConfigurationOnLeave;
  }

  #clearSensorConfigurationOnLeave = Device.ClearSensorConfigurationOnLeave;
  get clearSensorConfigurationOnLeave() {
    return this.#clearSensorConfigurationOnLeave;
  }
  set clearSensorConfigurationOnLeave(newClearSensorConfigurationOnLeave) {
    logger.assertTypeWithError(newClearSensorConfigurationOnLeave, "boolean");
    this.#clearSensorConfigurationOnLeave = newClearSensorConfigurationOnLeave;
  }

  // SENSOR DATA
  #sensorDataManager = new SensorDataManager();

  // PRESSURE
  #assertPressure() {
    logger.assertWithError(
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
  /**
   * forgets the recent peaks and range that the normalized pressure values are relative to (this app's only: the
   * device's baselines stay - see resetPressureCalibration)
   */
  get resetPressureRange() {
    return this.#sensorDataManager.pressureSensorDataManager.resetRange;
  }

  // PRESSURE CALIBRATION
  /**
   * the device's calibration of its pressure sensors: whether it's calibrated, each sensor's baseline and status
   * (undefined without pressure sensors). It's the device's, so every app and client shares it
   */
  get pressureCalibration() {
    return this.#pressureConfigurationManager.calibration;
  }
  /** asks the device for its calibration, eg for the latest baselines (they're only sent when asked) */
  async getPressureCalibration(sendImmediately?: boolean) {
    return this.#pressureConfigurationManager.getCalibration(sendImmediately);
  }
  /**
   * Takes the pressure sensors' current readings as their baselines: do it with nothing on them (the foot lifted, the
   * glove off). Resolves once the device is done (about half a second)
   */
  async zeroPressure(sendImmediately?: boolean) {
    return this.#pressureConfigurationManager.zero(sendImmediately);
  }
  /** forgets the pressure sensors' baselines and statuses: the device learns them again (on an insole, in a few steps) */
  async resetPressureCalibration(sendImmediately?: boolean) {
    return this.#pressureConfigurationManager.resetCalibration(sendImmediately);
  }

  // PRESSURE LAYOUT
  #pressureConfigurationManager = new PressureConfigurationManager();
  /** what the device's board can read: its number of inputs, and the most sensors a layout can have */
  get pressureInformation() {
    return this.#pressureConfigurationManager.information;
  }
  /**
   * the device's pressure layout: each sensor's input on the board, its position, the size of the area the positions
   * are in, and whether it's the firmware's default (undefined without pressure sensors)
   */
  get pressureConfiguration() {
    return this.#pressureConfigurationManager.configuration;
  }
  /** whether the device's pressure layout can be set (see setPressureConfiguration) */
  get canSetPressureConfiguration() {
    return this.#pressureConfigurationManager.isAvailable;
  }
  /**
   * Sets the device's pressure layout, for a device that takes different pressure-sensitive materials (an insole, a
   * glove...): which input each sensor is, their positions, and the size they're in. The device keeps it, and sends
   * its new sensor counts and positions (so pressure data, the center of pressure and models follow)
   */
  async setPressureConfiguration(
    pressureConfigurationUpdate: PressureConfigurationUpdate,
    sendImmediately?: boolean,
  ) {
    return this.#pressureConfigurationManager.setConfiguration(
      pressureConfigurationUpdate,
      sendImmediately,
    );
  }
  /** goes back to the firmware's default pressure layout */
  async resetPressureConfiguration(sendImmediately?: boolean) {
    return this.#pressureConfigurationManager.resetConfiguration(
      sendImmediately,
    );
  }

  /**
   * Works out each pressure sensor's gain, so their different sensitivities even out: record while the wearer stands
   * and slowly leans around (heel to toe, edge to edge, covering the whole foot). Their weight stays the same, so the
   * total should too, and the center should follow the foot's tilt (from "gravity", or "orientation").
   *
   * It turns on "pressure" and the tilt's sensor for the recording, then puts the sensor configuration back. It doesn't
   * change the gains: check the fit (coverage, quietSensors), then set them with setPressureConfiguration({ gains }).
   * Needs a layout with positions, and every sensor working
   */
  async calibratePressureGains(options: {
    /** how long to record (default 20 s) */
    durationMs?: number;
    /** stops the recording early (the fit uses what was recorded) */
    signal?: AbortSignal;
    /** how often to sample (default 20 ms) */
    sensorRate?: number;
  } = {}): Promise<PressureGainFit> {
    this.#assertIsConnected();
    const { durationMs = 20_000, signal, sensorRate = 20 } = options;
    const configuration = this.pressureConfiguration;
    const positions = this.pressureSensorPositions;
    logger.assertWithError(
      this.hasSensorType("pressure") && positions.length > 0,
      "calibratePressureGains needs pressure sensors with positions",
    );
    const foundTiltSensorType = (["gravity", "orientation"] as const).find((sensorType) =>
      this.hasSensorType(sensorType),
    );
    logger.assertWithError(
      foundTiltSensorType,
      "calibratePressureGains needs a \"gravity\" or \"orientation\" sensor",
    );
    const tiltSensorType = foundTiltSensorType!;

    /** the foot's tilt: where "up" is, in the device's frame (any 2 numbers that follow the tilt do) */
    let tilt: Vector2 | undefined;
    const samples: PressureGainSample[] = [];
    const onTilt = (event: any) => {
      if (tiltSensorType == "gravity") {
        const { x, y, z } = event.message.gravity as Vector3;
        const length = Math.hypot(x, y, z) || 1;
        tilt = { x: x / length, y: y / length };
      } else {
        const { x, y, z, w } = (event.message.orientation as Orientation).quaternion;
        tilt = { x: 2 * (x * z - w * y), y: 2 * (y * z + w * x) };
      }
    };
    const onPressure = (event: any) => {
      if (!tilt) return;
      const { sensors } = event.message.pressure as PressureData;
      samples.push({ loads: sensors.map(({ load }) => load), tilt });
    };
    this.addEventListener(tiltSensorType, onTilt);
    this.addEventListener("pressure", onPressure);
    const previousSensorConfiguration = { ...this.sensorConfiguration };
    try {
      await this.setSensorConfiguration({ pressure: sensorRate, [tiltSensorType]: sensorRate });
      await new Promise<void>((resolve) => {
        if (signal?.aborted) return resolve();
        const timeout = setTimeout(resolve, durationMs);
        signal?.addEventListener(
          "abort",
          () => {
            clearTimeout(timeout);
            resolve();
          },
          { once: true },
        );
      });
    } finally {
      this.removeEventListener(tiltSensorType, onTilt);
      this.removeEventListener("pressure", onPressure);
      if (this.isConnected) {
        await this.setSensorConfiguration({
          pressure: previousSensorConfiguration.pressure ?? 0,
          [tiltSensorType]: previousSensorConfiguration[tiltSensorType] ?? 0,
        });
      }
    }
    return fitPressureGains(samples, positions, {
      areas: configuration?.areas,
      gains: configuration?.gains,
    });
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

  // TOGGLES
  get hasToggles() {
    return this.numberOfToggles > 0;
  }
  get numberOfToggles() {
    return this.#sensorDataManager.toggleSensorDataManager.numberOfToggles;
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
  /**
   * Vibrates in a pattern: how strong, for how long. Replaces whatever its locations were playing
   * @example
   * device.vibrate(200); // 200 ms
   * device.vibrate([200, 100, 200]); // on, off, on
   * device.vibrate([{ intensity: 0.5, duration: 300 }, { pause: 100 }, { duration: 100 }], { times: 3 });
   * device.vibrate([{ intensity: 1, duration: 500, ramp: true }, { intensity: 0, duration: 500, ramp: true }]); // fade in, out
   * @throws {Error} if the pattern or options aren't valid, or the device has no vibration
   */
  vibrate(pattern: VibrationPattern, options?: VibrationOptions) {
    return this.#vibrationManager.vibrate(pattern, options);
  }
  /**
   * Plays built-in effects (VibrationEffects), with pauses. Replaces whatever its locations were playing
   * @example
   * device.playVibrationEffects(["doubleClick100"]);
   * device.playVibrationEffects(["strongClick100", { pause: 200 }, { effect: "softBump60", times: 2 }], { times: 2 });
   * @throws {Error} if an effect or option isn't valid, or the device has no vibration
   */
  playVibrationEffects(effects: readonly VibrationEffectStep[], options?: VibrationOptions) {
    return this.#vibrationManager.playVibrationEffects(effects, options);
  }
  /**
   * Stops vibrating (everywhere, or at { locations })
   * @throws {Error} if the device has no vibration, or a location isn't one of its vibrationLocations
   */
  stopVibration(options?: StopVibrationOptions) {
    return this.#vibrationManager.stopVibration(options);
  }

  // FILE TRANSFER
  /** @internal (for the server) */
  get _firmwareManager() {
    return this.#firmwareManager;
  }
  /** @internal (for the SDK's own classes) */
  get _fileTransferManager() {
    return this.#fileTransferManager;
  }

  /**
   * The latest of a message, for a server's new client: messages that are pieces of state (settings and information,
   * which the device can send in parts - e.g. a "set" reply has only what changed) are built from the current state,
   * as one whole message; the others are the last one the device sent
   * @internal
   */
  _getLatestConnectionMessage(messageType: ConnectionMessageType) {
    if (!this.latestConnectionMessages.has(messageType)) {
      return;
    }
    switch (messageType) {
      case "getCameraConfiguration":
        return this.#cameraManager.serializeCameraConfiguration();
      case "getCameraInformation":
        return this.#cameraManager.serializeCameraInformation();
      case "getMicrophoneConfiguration":
        return this.#microphoneManager.serializeMicrophoneConfiguration();
      case "getMicrophoneInformation":
        return this.#microphoneManager.serializeMicrophoneInformation();
      case "getFileTransferConfiguration":
        return this.#fileTransferManager.serializeConfiguration();
      case "getFileTransferInformation":
        return this.#fileTransferManager.serializeInformation();
      case "getTrackpadInformation":
        return this.#sensorDataManager.trackpadSensorDataManager.serializeInformation();
      case "getPressureInformation":
        return this.#pressureConfigurationManager.serializeInformation();
      case "getPressureConfiguration":
      case "setPressureConfiguration":
        return this.#pressureConfigurationManager.serializeConfiguration();
      case "getPressureCalibration":
      case "setPressureCalibration":
        return this.#pressureConfigurationManager.serializeCalibration();
      case "getTfliteInformation":
        return this.#tfliteManager.serializeInformation();
      case "tfliteStatus":
        return this.#tfliteManager.serializeStatus();
      case "getTfliteModel":
        return this.#tfliteManager.serializeModel();
      case "getTfliteConfiguration":
      case "setTfliteConfiguration":
        return this.#tfliteManager.serializeConfiguration();
      default:
        return this.latestConnectionMessages.get(messageType);
    }
  }
  #fileTransferManager = new FileTransferManager();
  async #onFileConfiguration(fileConfiguration: ExtendedFileConfiguration) {
    logger.log("#onFileConfiguration", fileConfiguration);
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
          // (recorded now: the upload below stops early if this sheet is already loaded)
          (fileConfiguration as DisplaySpriteSheetFileConfiguration).spriteSheet = parsedSpriteSheet;
          this.#fileTransferManager._removeReplacedFileConfigurations(fileConfiguration);
          const existingPendingSpriteSheet =
            this.#displayManager.pendingSpriteSheet;
          logger.log(
            "existingPendingSpriteSheet",
            existingPendingSpriteSheet,
          );
          this.#displayManager.pendingSpriteSheet = parsedSpriteSheet;
          await this.uploadDisplaySpriteSheet(parsedSpriteSheet);
          if (existingPendingSpriteSheet) {
            logger.log(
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
  /** the file types, their compressions and the maximum file length, together (updated with the event of the same name) */
  get fileTransferInformation() {
    return this.#fileTransferManager.information;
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
  /** the compressions the device can take each of its file types in (e.g. { spriteSheet: ["none", "lz4"] }) */
  get fileTypeCompressions() {
    return this.#fileTransferManager.fileTypeCompressions;
  }
  /** the current (or last) file transfer's configuration (its length and checksum are of the bytes transferred) */
  get fileTransferConfiguration() {
    return this.#fileTransferManager.configuration;
  }
  get validFileTypes() {
    return FileTypes.slice();
  }

  async sendFile(fileType: FileType, file: FileLike) {
    logger.assertWithError(
      this.validFileTypes.includes(fileType),
      `invalid fileType ${fileType}`,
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

  /** whether the device can run models (from its tflite information) */
  get isTfliteAvailable() {
    return this.#tfliteManager.isAvailable;
  }
  /** what the device can run: sensor types, audio features, fft lengths, operators, memory... */
  get tfliteInformation() {
    return this.#tfliteManager.information;
  }
  /** "ready", or why the device's model can't be used */
  get tfliteStatus() {
    return this.#tfliteManager.status;
  }
  get tfliteIsReady() {
    return this.#tfliteManager.isReady;
  }
  /** the device's model's metadata (sensor types, classes, preprocessing...), when it's ready */
  get tfliteModel() {
    return this.#tfliteManager.model;
  }
  get tfliteName() {
    return this.#tfliteManager.model?.name;
  }
  get tfliteClasses() {
    return this.#tfliteManager.classes;
  }
  get tfliteTask() {
    return this.#tfliteManager.task;
  }
  get tfliteSensorTypes() {
    return this.#tfliteManager.sensorTypes;
  }
  /** the device's sensor types that models can use */
  get allowedTfliteSensorTypes() {
    return this.#tfliteManager.information?.sensorTypes.slice() ?? [];
  }
  /**
   * Uploads a model that has "bw_tflite" metadata (or pass { metadata } to embed it), and resolves once the device
   * has loaded it. Throws a TfliteModelError if the device couldn't run it.
   */
  uploadTfliteModel(file: FileLike, options?: TfliteUploadOptions) {
    return this.#tfliteManager.uploadModel(file, options);
  }
  /** checks a model against what this device supports, without uploading it */
  validateTfliteModel(
    model: ArrayBuffer | ArrayBufferView,
    metadata?: TfliteModelMetadata,
    options?: Omit<TfliteModelValidationOptions, "information">,
  ) {
    return this.#tfliteManager.validateModel(model, metadata, options);
  }

  // TFLITE CONFIGURATION

  get tfliteConfiguration() {
    return this.#tfliteManager.configuration;
  }
  setTfliteConfiguration(
    newConfiguration: Partial<TfliteConfiguration>,
    sendImmediately?: boolean,
  ) {
    return this.#tfliteManager.setConfiguration(newConfiguration, sendImmediately);
  }
  get tfliteInferencingEnabled() {
    return this.#tfliteManager.inferencingEnabled;
  }
  setTfliteInferencingEnabled(enabled: boolean, sendImmediately?: boolean) {
    return this.#tfliteManager.setInferencingEnabled(enabled, sendImmediately);
  }
  async enableTfliteInferencing() {
    return this.setTfliteInferencingEnabled(true);
  }
  async disableTfliteInferencing() {
    return this.setTfliteInferencingEnabled(false);
  }
  toggleTfliteInferencing() {
    return this.#tfliteManager.toggleInferencingEnabled();
  }
  get tfliteThreshold() {
    return this.#tfliteManager.threshold;
  }
  setTfliteThreshold(threshold: number, sendImmediately?: boolean) {
    return this.#tfliteManager.setThreshold(threshold, sendImmediately);
  }
  get tfliteInferenceInterval() {
    return this.#tfliteManager.inferenceInterval;
  }
  setTfliteInferenceInterval(inferenceInterval: number, sendImmediately?: boolean) {
    return this.#tfliteManager.setInferenceInterval(inferenceInterval, sendImmediately);
  }
  get tfliteCaptureDelay() {
    return this.#tfliteManager.captureDelay;
  }
  setTfliteCaptureDelay(captureDelay: number, sendImmediately?: boolean) {
    return this.#tfliteManager.setCaptureDelay(captureDelay, sendImmediately);
  }

  // FIRMWARE MANAGER

  #firmwareManager = new FirmwareManager();

  get canUpdateFirmware() {
    return this.firmwareUpdateTypes.length > 0;
  }

  #assertCanUpdateFirmware() {
    logger.assertWithError(this.canUpdateFirmware, "can't update firmware");
  }

  #sendSmpMessage(data: ArrayBuffer) {
    this.#assertCanUpdateFirmware();
    return this.#connectionManager!.sendSmpMessage(data);
  }
  private sendSmpMessage = this.#sendSmpMessage.bind(this);

  /**
   * what the device said about its OTA channel (ESP32 firmware updates - see firmware-update-protocol.md): its name,
   * type, firmware revision, the biggest firmware it takes... Undefined if it has none ("otaInfo" event)
   */
  get otaInfo() {
    return this.#firmwareManager.otaInfo;
  }

  /** how this device's firmware can be updated over the current connection ("smp", "dfu", "legacyDfu", "ota") */
  get firmwareUpdateTypes() {
    return this.#firmwareManager.firmwareUpdateTypes;
  }
  /** the preferred firmware update type, if any */
  get firmwareUpdateType() {
    return this.#firmwareManager.firmwareUpdateType;
  }
  #assertCanUpdateFirmwareViaSmp() {
    logger.assertWithError(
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
  connectToBootloader() {
    return this.#firmwareManager.connectToBootloader();
  }
  get isWaitingForBootloader() {
    return this.#firmwareManager.isWaitingForBootloader;
  }
  abortFirmwareUpload() {
    return this.#firmwareManager.abortFirmwareUpload();
  }
  get canReset() {
    return this.firmwareUpdateTypes.includes("smp");
  }
  async reset() {
    logger.assertWithError(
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
  /** the device's Wi-Fi settings: ssid, hasPassword (the password itself can't be read back), enabled, mode */
  get wifiConfiguration() {
    return this.#wifiManager.wifiConfiguration;
  }
  /** changes some of the Wi-Fi settings together (one reconnect): ssid, password, enabled, mode */
  setWifiConfiguration(newWifiConfiguration: WifiConfigurationUpdate, sendImmediately?: boolean) {
    return this.#wifiManager.setWifiConfiguration(newWifiConfiguration, sendImmediately);
  }
  get wifiSSID() {
    return this.#wifiManager.wifiSSID;
  }
  async setWifiSSID(newWifiSSID: string) {
    return this.#wifiManager.setWifiSSID(newWifiSSID);
  }
  /** whether the device has a wifi password (it can't be read back) */
  get hasWifiPassword() {
    return this.#wifiManager.hasWifiPassword;
  }
  async setWifiPassword(newWifiPassword: string) {
    return this.#wifiManager.setWifiPassword(newWifiPassword);
  }
  /** joined a network, or the access point is up (wifiStatus "connected" or "accessPoint") */
  get isWifiConnected() {
    return this.#wifiManager.isWifiConnected;
  }
  /** what the Wi-Fi is doing, e.g. "connecting", "notFound" or "wrongPassword" */
  get wifiStatus() {
    return this.#wifiManager.wifiStatus;
  }
  /**
   * the device's name on the local network ("brilliantsole-<id>.local"), when it has Wi-Fi: connect with it instead of
   * the IP address, which the router can change. Renaming the device doesn't change it
   */
  get wifiHostname() {
    return this.isWifiAvailable && this.id ? getWifiHostname(this.id) : undefined;
  }
  /** "station" (join wifiSSID) or "accessPoint" (be its own network) */
  get wifiMode() {
    return this.#wifiManager.wifiMode;
  }
  setWifiMode(newWifiMode: WifiMode, sendImmediately?: boolean) {
    return this.#wifiManager.setWifiMode(newWifiMode, sendImmediately);
  }
  get ipAddress() {
    return this.#wifiManager.ipAddress;
  }
  get wifiConnectionEnabled() {
    return this.#wifiManager.wifiConnectionEnabled;
  }
  enableWifiConnection() {
    return this.#wifiManager.enableWifiConnection();
  }
  setWifiConnectionEnabled(newWifiConnectionEnabled: boolean, sendImmediately?: boolean) {
    return this.#wifiManager.setWifiConnectionEnabled(newWifiConnectionEnabled, sendImmediately);
  }
  disableWifiConnection() {
    return this.#wifiManager.disableWifiConnection();
  }
  toggleWifiConnection() {
    return this.#wifiManager.toggleWifiConnection();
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
    logger.assertWithError(this.hasCamera, "camera not available");
  }
  async takePicture(sensorRate?: number, sendImmediately?: boolean) {
    this.#assertHasCamera();
    if (sensorRate == undefined && this.sensorConfiguration.camera == 0) {
      sensorRate = 20;
    }
    if (sensorRate == 0 && this.fileTransferStatus != "idle") {
      logger.error(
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
  /**
   * Focuses the camera (see cameraInformation.focus), on a point of the image if one is given (see
   * cameraInformation.focusPoint), and resolves once it's done - so a picture can be taken next
   */
  async focusCamera(
    point?: CameraFocusPoint,
    sensorRate?: number,
    sendImmediately?: boolean,
  ) {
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
    await this.#cameraManager.focus(point, sendImmediately);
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
  /** every camera setting back to how it starts (see cameraInformation.resetConfiguration) - resolves with them */
  async resetCameraConfiguration(sendImmediately?: boolean) {
    this.#assertHasCamera();
    return this.#cameraManager.resetConfiguration(sendImmediately);
  }

  get cameraConfiguration() {
    return this.#cameraManager.cameraConfiguration;
  }
  get availableCameraConfigurationTypes() {
    return this.#cameraManager.availableCameraConfigurationTypes;
  }
  /** the values each number setting takes on this device (min, max, step, or a list of values) */
  get cameraConfigurationRanges() {
    return this.#cameraManager.cameraConfigurationRanges;
  }
  /** the closest value this device takes for a number setting (e.g. getClosestCameraConfigurationValue("width", 720)) */
  getClosestCameraConfigurationValue(type: CameraConfigurationNumberType, value: number) {
    return this.#cameraManager.getClosestCameraConfigurationValue(type, value);
  }
  /**
   * cameraConfiguration with each number setting from 0 to 1 across this device's range (-1 to 1 for brightness,
   * contrast, saturation, sharpness and autoExposureLevel) - width stays in pixels
   */
  get normalizedCameraConfiguration() {
    return this.#cameraManager.normalizedCameraConfiguration;
  }
  /** setCameraConfiguration with normalized values (see normalizedCameraConfiguration) */
  setNormalizedCameraConfiguration(
    newNormalizedCameraConfiguration: CameraConfiguration,
    sendImmediately?: boolean,
  ) {
    return this.#cameraManager.setNormalizedCameraConfiguration(newNormalizedCameraConfiguration, sendImmediately);
  }
  /** the names each list setting (whiteBalancePreset, metering, imageFormat) takes on this device */
  get cameraConfigurationOptions() {
    return this.#cameraManager.cameraConfigurationOptions;
  }
  /** what the camera can do: aspectRatio and ranges */
  get cameraInformation() {
    return this.#cameraManager.cameraInformation;
  }
  /** the image height for cameraConfiguration.width (if the device says its aspect ratio) */
  get cameraHeight() {
    return this.#cameraManager.height;
  }

  setCameraConfiguration(newCameraConfiguration: CameraConfiguration, sendImmediately?: boolean) {
    return this.#cameraManager.setCameraConfiguration(newCameraConfiguration, sendImmediately);
  }

  get isRecordingCamera() {
    return this.#cameraManager.isRecording;
  }
  startRecordingCamera(audioStream?: MediaStream) {
    return this.#cameraManager.startRecording(audioStream);
  }
  stopRecordingCamera() {
    return this.#cameraManager.stopRecording();
  }
  toggleCameraRecording(audioStream?: MediaStream) {
    return this.#cameraManager.toggleRecording(audioStream);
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
    logger.assertWithError(this.hasMicrophone, "microphone not available");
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
  /** every microphone setting back to how it starts (see microphoneInformation.resetConfiguration) - resolves with them */
  async resetMicrophoneConfiguration(sendImmediately?: boolean) {
    this.#assertHasMicrophone();
    return this.#microphoneManager.resetConfiguration(sendImmediately);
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
  /** what the microphone can do: sampleRates, compressions, vad (voice detection), gainRange, vadSensitivities, vadHangoverRange */
  get microphoneInformation() {
    return this.#microphoneManager.microphoneInformation;
  }
  setMicrophoneConfiguration(newMicrophoneConfiguration: MicrophoneConfiguration) {
    return this.#microphoneManager.setMicrophoneConfiguration(newMicrophoneConfiguration);
  }

  #assertWebAudioSupport() {
    logger.assertWithError(AudioContext, "WebAudio is not supported");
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
   * don't change (see microphoneSoftwareGain)
   */
  get microphoneGainNode() {
    this.#assertWebAudioSupport();
    return this.#microphoneManager.gainNode;
  }
  /**
   * Multiplies every microphone sample as it's received (default 1, eg 4 for a quiet microphone), so the
   * microphoneData event, recordings and playback all get it. Samples stay in [-1, 1], so loud parts clip. Done here in
   * the SDK, after the device's own gain (microphoneConfiguration.gain). Multiplies with microphoneGainNode for playback
   */
  get microphoneSoftwareGain() {
    return this.#microphoneManager.softwareGain;
  }
  set microphoneSoftwareGain(newMicrophoneSoftwareGain: number) {
    this.#microphoneManager.softwareGain = newMicrophoneSoftwareGain;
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
  #assertDisplayIsAvailable() {
    logger.assertWithError(this.isDisplayAvailable, "display not available");
  }
  get displayStatus() {
    // (undefined if the device has no display)
    return this.isDisplayAvailable ? this.#displayManager.displayStatus : undefined;
  }
  get displayBrightness() {
    // (undefined if the device has no display)
    return this.isDisplayAvailable ? this.#displayManager.brightness : undefined;
  }
  get setDisplayBrightness() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setBrightness;
  }
  /** the display's settings (brightness, on displays whose brightness can be set) */
  get displayRefreshMode() {
    // (undefined if the device has no display, or its display has no choice of refresh mode)
    return this.isDisplayAvailable ? this.#displayManager.refreshMode : undefined;
  }
  get setDisplayRefreshMode() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setRefreshMode;
  }
  get displayConfiguration() {
    // (undefined if the device has no display)
    return this.isDisplayAvailable ? this.#displayManager.displayConfiguration : undefined;
  }
  get setDisplayConfiguration() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.setDisplayConfiguration;
  }
  get pendingDisplaySpriteSheetName() {
    return this.#displayManager.pendingSpriteSheetName;
  }
  parseDisplaySpriteSheet(
    dataView: DataView<ArrayBuffer>,
    name?: string,
    includesHeader?: boolean,
  ) {
    return this.#displayManager.parseSpriteSheet(dataView, name, includesHeader);
  }

  get displayInformation() {
    // (undefined if the device has no display)
    return this.isDisplayAvailable ? this.#displayManager.displayInformation : undefined;
  }
  get numberOfDisplayColors() {
    // (undefined if the device has no display)
    return this.isDisplayAvailable ? this.#displayManager.numberOfColors : undefined;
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
    // (undefined if the device has no display)
    return this.isDisplayAvailable ? this.#displayManager.isDisplayAwake : undefined;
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
    // (undefined if the device has no display)
    return this.isDisplayAvailable ? this.#displayManager.isWaitingToDraw : undefined;
  }
  get isDrawingDisplay() {
    // (undefined if the device has no display)
    return this.isDisplayAvailable ? this.#displayManager.isDrawing : undefined;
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
  get displayCanvas() {
    this.#assertDisplayIsAvailable();
    return this.#displayManager.displayCanvas;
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

  serializeDisplaySpriteSheet(spriteSheet: DisplaySpriteSheet, includeHeader?: boolean) {
    return this.#displayManager.serializeSpriteSheet(spriteSheet, includeHeader);
  }

  setDisplayAlignment(
    alignmentDirection: DisplayAlignmentDirection,
    alignment: DisplayAlignment,
    sendImmediately?: boolean,
  ) {
    return this.#displayManager.setAlignment(alignmentDirection, alignment, sendImmediately);
  }
  setDisplayVerticalAlignment(verticalAlignment: DisplayAlignment, sendImmediately?: boolean) {
    return this.#displayManager.setVerticalAlignment(verticalAlignment, sendImmediately);
  }
  setDisplayHorizontalAlignment(horizontalAlignment: DisplayAlignment, sendImmediately?: boolean) {
    return this.#displayManager.setHorizontalAlignment(horizontalAlignment, sendImmediately);
  }
  resetDisplayAlignment(sendImmediately?: boolean) {
    return this.#displayManager.resetAlignment(sendImmediately);
  }

  setDisplaySpritesDirection(spritesDirection: DisplayDirection, sendImmediately?: boolean) {
    return this.#displayManager.setSpritesDirection(spritesDirection, sendImmediately);
  }
  setDisplaySpritesLineDirection(
    spritesLineDirection: DisplayDirection,
    sendImmediately?: boolean,
  ) {
    return this.#displayManager.setSpritesLineDirection(spritesLineDirection, sendImmediately);
  }
  setDisplaySpritesSpacing(spritesSpacing: number, sendImmediately?: boolean) {
    return this.#displayManager.setSpritesSpacing(spritesSpacing, sendImmediately);
  }
  setDisplaySpritesLineSpacing(spritesSpacing: number, sendImmediately?: boolean) {
    return this.#displayManager.setSpritesLineSpacing(spritesSpacing, sendImmediately);
  }
  setDisplaySpritesAlignment(spritesAlignment: DisplayAlignment, sendImmediately?: boolean) {
    return this.#displayManager.setSpritesAlignment(spritesAlignment, sendImmediately);
  }

  drawDisplayQuadraticBezierCurve(controlPoints: DisplayPoint[], sendImmediately?: boolean) {
    return this.#displayManager.drawQuadraticBezierCurve(controlPoints, sendImmediately);
  }
  drawDisplayQuadraticBezierCurves(controlPoints: DisplayPoint[], sendImmediately?: boolean) {
    return this.#displayManager.drawQuadraticBezierCurves(controlPoints, sendImmediately);
  }
  drawDisplayCubicBezierCurve(controlPoints: DisplayPoint[], sendImmediately?: boolean) {
    return this.#displayManager.drawCubicBezierCurve(controlPoints, sendImmediately);
  }
  drawDisplayCubicBezierCurves(controlPoints: DisplayPoint[], sendImmediately?: boolean) {
    return this.#displayManager.drawCubicBezierCurves(controlPoints, sendImmediately);
  }
  drawDisplayPath(curves: DisplayBezierCurve[], sendImmediately?: boolean) {
    return this.#displayManager.drawPath(curves, sendImmediately);
  }
  drawDisplayClosedPath(curves: DisplayBezierCurve[], sendImmediately?: boolean) {
    return this.#displayManager.drawClosedPath(curves, sendImmediately);
  }

  // Led
  #ledManager = new LedManager();

  get leds() {
    return this.#ledManager.leds;
  }
  get hasLeds() {
    return this.leds.length > 0;
  }
  setLed(ledConfiguration: LedConfiguration, sendImmediately?: boolean) {
    return this.#ledManager.setLed(ledConfiguration, sendImmediately);
  }
  setLeds(ledConfigurations: LedConfiguration[], sendImmediately?: boolean) {
    return this.#ledManager.setLeds(ledConfigurations, sendImmediately);
  }
  clearLeds(sendImmediately?: boolean) {
    return this.#ledManager.clearLeds(sendImmediately);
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
