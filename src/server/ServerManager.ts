import EventDispatcher, { Listenable, EventDispatcherTypes, WildcardEventType, wildcardEventType } from "../utils/EventDispatcher.ts";
import { createLogger } from "../utils/Logger.ts";
import { addEventListeners } from "../utils/EventUtils.ts";
import {
  AddPrefixToInterfaceKeys,
  ExtendInterfaceValues,
  IfAny,
  KeyOf,
  Singleton,
} from "../utils/TypeScriptUtils.ts";
import type BaseServer from "./BaseServer.ts";
import { ServerEventTypes, type ServerEventType } from "./ServerUtils.ts";
import {
  BoundServerEventListeners,
  Server,
  ServerClient,
  ServerEventMap,
  ServerEventMessages,
} from "./Server.ts";
import { SensorType } from "../sensor/SensorDataManager.ts";
import { capitalizeFirstCharacter } from "../utils/stringUtils.ts";
import GuardManager from "../utils/GuardManager.ts";
import { DeviceMessage, ServerMessage } from "./ServerUtils.ts";
import Device from "../Device.ts";
import { DisplayContextCommand } from "../actuator/display/DisplayContextCommand.ts";
import { Vibration } from "../actuator/vibration/VibrationManager.ts";
import { ExtendedFileConfiguration } from "../FileTransferManager.ts";

const logger = createLogger("ServerManager", { log: false });

interface BaseServerManagerServerEventMessage {
  server: Server;
}
type ServerManagerServerEventMessages = ExtendInterfaceValues<
  AddPrefixToInterfaceKeys<ServerEventMessages, "server">,
  BaseServerManagerServerEventMessage
>;
type ServerManagerServerEventType = KeyOf<ServerManagerServerEventMessages>;
function getServerManagerServerEventTypes(serverEventType: ServerEventType) {
  return ["server"].map(
    (prefix) =>
      `${prefix}${capitalizeFirstCharacter(
        serverEventType,
      )}` as ServerManagerServerEventType,
  );
}
const ServerManagerServerEventTypes = ServerEventTypes.flatMap((eventType) =>
  getServerManagerServerEventTypes(eventType),
) as ServerManagerServerEventType[];

export const wildcardServerEventType = "server*" as const;
export type WildcardServerEventType = typeof wildcardServerEventType;

const BaseServerManagerEventTypes = [
  "server",
  "servers",
  wildcardServerEventType,
] as const;
type BaseServerManagerEventType = (typeof BaseServerManagerEventTypes)[number];

export type WildcardServerEventMessage<BaseMessage> = {
  [K in ServerEventType]: BaseMessage &
    (K extends keyof ServerEventMessages
      ? IfAny<ServerEventMessages[K], {}, ServerEventMessages[K]>
      : {}) & {
      serverEventType: K;
      server: Server;
    };
}[ServerEventType];

interface BaseServerManagerEventMessages {
  server: { server: Server };
  servers: { servers: Server[] };
  [wildcardServerEventType]: WildcardServerEventMessage<BaseServerManagerServerEventMessage>;
}

export const ServerManagerEventTypes = [
  ...ServerManagerServerEventTypes,
  ...BaseServerManagerEventTypes,
] as const;
export type ServerManagerEventType = (typeof ServerManagerEventTypes)[number];

export type ServerManagerEventMessages = ServerManagerServerEventMessages &
  BaseServerManagerEventMessages;

export type ServerManagerEventDisptcherTypes = EventDispatcherTypes<
  ServerManager,
  ServerManagerEventType,
  ServerManagerEventMessages
>;
export type ServerManagerEvent = ServerManagerEventDisptcherTypes["Event"];
export type ServerManagerEventMap =
  ServerManagerEventDisptcherTypes["EventMap"];
export type ServerManagerEventListenerMap =
  ServerManagerEventDisptcherTypes["EventListenerMap"];
export type ServerManagerEventDispatcher =
  ServerManagerEventDisptcherTypes["EventDispatcher"];
export type BoundServerManagerEventListeners =
  ServerManagerEventDisptcherTypes["BoundEventListeners"];

export interface BaseServerClientGuardManagerArg {
  client: ServerClient;
  /**
   * the server message (eg { type: "startScan" }); undefined: the client at all (whether it may send or get anything) -
   * so check it with `message?.type`, and allow when there's none unless the client should get nothing
   */
  message?: ServerMessage;
  server: Server;
}
export interface BaseServerClientDeviceGuardManagerArg {
  device: Device;
  client: ServerClient;
  /**
   * the device message (eg { type: "cameraCommand", data }, or { type: "cameraData", data }); undefined: the device at
   * all, for this client - so check it with `message?.type`
   */
  message?: DeviceMessage;
  server: Server;
}

export interface BaseServerClientDeviceSensorDataGuardManagerArg {
  device: Device;
  client: ServerClient;
  sensorType: SensorType;
  sensorData: DataView;
  server: Server;
}
export interface BaseServerClientDeviceSensorConfigurationGuardManagerArg {
  device: Device;
  client: ServerClient;
  sensorType: SensorType;
  sensorRate: number;
  server: Server;
}
export interface BaseServerClientDeviceDisplayContextCommandGuardManagerArg {
  device: Device;
  client: ServerClient;
  displayContextCommand: DisplayContextCommand;
  server: Server;
}

export interface BaseServerClientDeviceVibrationGuardManagerArg {
  device: Device;
  client: ServerClient;
  /** a vibration the client sent (with every step written out) */
  vibration: Vibration;
  server: Server;
}

export interface BaseServerClientDeviceFileGuardManagerArg {
  device: Device;
  client: ServerClient;
  fileConfiguration: ExtendedFileConfiguration;
  server: Server;
}

@Singleton
class ServerManager extends Listenable<ServerManager, ServerManagerEventType, ServerManagerEventMessages> {
  static readonly shared: ServerManager;

  constructor() {
    super(ServerManagerEventTypes);
  }

  #servers: Server[] = [];
  get servers() {
    // (a copy: changing it doesn't change the SDK's list)
    return this.#servers.slice();
  }
  getServerByClient(client: ServerClient) {
    const server = this.servers.find((server) =>
      // @ts-expect-error
      server.clients.includes(client),
    );
    return server;
  }

  #boundServerEventListeners: BoundServerEventListeners = {
    [wildcardEventType]: this.#onServerEvent.bind(this),
  };
  /** (each server adds itself when it's created) */
  private _onServer(server: Server) {
    logger.log("onServer", server);
    addEventListeners(server, this.#boundServerEventListeners);
    if (!this.#servers.includes(server)) {
      logger.log("server", server);
      this.#servers.push(server);
      this.dispatchEvent("server", { server });
      this.dispatchEvent("servers", {
        servers: this.servers,
      });
    }
  }
  #onServerEvent(serverEvent: ServerEventMap[WildcardEventType]) {
    const { type: serverEventType, target: server, message } = serverEvent;

    logger.log("onServerEvent", serverEvent);

    this.dispatchEvent(wildcardServerEventType, {
      ...message,
      server: server as Server,
      serverEventType,
    });

    getServerManagerServerEventTypes(
      serverEventType as ServerEventType,
    ).forEach((eventType) => {
      this.dispatchEvent(eventType, {
        ...message,
        server: server as Server,
      });
    });
  }

  // STATIC EVENTLISTENERS


  // MESSAGING
  /** sends server messages to every server's clients (each server wraps them for its own transport) */
  private broadcast(
    arrayBuffer: ArrayBuffer,
    clients?: ServerClient[],
    excludeClients?: ServerClient[],
  ) {
    if (arrayBuffer.byteLength == 0) {
      return;
    }
    logger.log("broadcast", arrayBuffer, { clients, excludeClients });
    this.servers.forEach((server) => {
      // @ts-expect-error
      server.broadcast(arrayBuffer, clients, excludeClients);
    });
  }

  // GUARDS
  // Each decides whether a message goes through (every guard added has to allow it): `add(guard, { signal })`, where a
  // guard returns true to allow. They apply to every server on this page, and get the client, the server, and the
  // device. The general ones (clientToServer, serverToClient, clientToDevice, deviceToClient) get each message; the
  // others, a message's items one at a time (each sensor type's data, each sensor's rate, each vibration...), and
  // refusing an item takes just it out. See "Guards" in the server protocol guide.

  /** server messages from clients (eg "startScan", "connectToDevice", "connectViaBluetooth") */
  clientToServerGuardManager = new GuardManager<
    [BaseServerClientGuardManagerArg]
  >();
  /** server messages to clients (eg "discoveredDevice") */
  serverToClientGuardManager = new GuardManager<
    [BaseServerClientGuardManagerArg]
  >();
  /** device messages from clients to a device (eg "cameraCommand": taking pictures, "microphoneCommand", "setName") */
  clientToDeviceGuardManager = new GuardManager<
    [BaseServerClientDeviceGuardManagerArg]
  >();
  /**
   * device messages from a device to clients (eg "cameraData": pictures, whichever client asked for them,
   * "microphoneData", "sensorData")
   */
  deviceToClientGuardManager = new GuardManager<
    [BaseServerClientDeviceGuardManagerArg]
  >();
  /** each sensor type's data to clients (after deviceToClientGuardManager lets a client have "sensorData") */
  deviceSensorDataToClientGuardManager = new GuardManager<
    [BaseServerClientDeviceSensorDataGuardManagerArg]
  >();
  /** each sensor's rate a client sets (the refused ones are left out; with none left, the client gets the current ones) */
  clientSensorConfigurationToDeviceGuardManager = new GuardManager<
    [BaseServerClientDeviceSensorConfigurationGuardManagerArg]
  >();
  /** each display command a client draws with */
  clientDisplayContextCommandToDeviceGuardManager = new GuardManager<
    [BaseServerClientDeviceDisplayContextCommandGuardManagerArg]
  >();
  /** each display command the device draws (eg from this page's app) that clients get, to show the same display */
  deviceDisplayContextCommandToClientGuardManager = new GuardManager<
    [BaseServerClientDeviceDisplayContextCommandGuardManagerArg]
  >();

  /** each vibration a client sends */
  clientVibrationToDeviceGuardManager = new GuardManager<
    [BaseServerClientDeviceVibrationGuardManagerArg]
  >();

  /** each of the device's files (eg sprite sheets) a client gets */
  deviceFileToClientGuardManager = new GuardManager<
    [BaseServerClientDeviceFileGuardManagerArg]
  >();
}

export default ServerManager.shared;
