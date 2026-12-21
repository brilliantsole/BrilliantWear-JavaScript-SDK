// servers and clients: sharing devices between pages, apps and machines (see guides/server-protocol.md)

// (a client sharing its devices with its server: see client.shareDevices and server.acceptsSharedDevices)
import "./DeviceSharing.ts";

export { default as ServerManager } from "./ServerManager.ts";
export { default as ClientManager } from "./ClientManager.ts";
export { Servers } from "./Server.ts";
export type {
  Server,
  ServerClient,
  ServerEvent,
  ServerEventDispatcher,
  ServerEventDispatcherTypes,
  ServerEventListenerMap,
  ServerEventMap,
  BoundServerEventListeners,
} from "./Server.ts";
export { Clients } from "./Client.ts";
export type { Client } from "./Client.ts";
export { ClientChangeKeys } from "./BaseClient.ts";
export type { ClientChangeKey } from "./BaseClient.ts";
