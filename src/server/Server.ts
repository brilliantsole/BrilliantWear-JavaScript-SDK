import {
  BaseServerEventDispatcherTypes,
  BaseServerEventMessages,
  ServerType,
} from "./BaseServer.ts";

/** NODE_START */
import { default as UDPServer, UDPServerClient } from "./udp/UDPServer.ts";
import {
  default as WebSocketServer,
  WebSocketServerClient,
} from "./websocket/WebSocketServer.ts";
/** NODE_END */

/** BROWSER_START */
import { WindowServer, WindowServerClient } from "./window/WindowServer.ts";
import {
  BroadcastServer,
  BroadcastServerClient,
} from "./broadcast/BroadcastServer.ts";
/** BROWSER_END */

export const Servers = [
  /** BROWSER_START */
  WindowServer,
  BroadcastServer,
  /** BROWSER_END */

  /** NODE_START */
  WebSocketServer,
  UDPServer,
  /** NODE_END */
] as const;

export type Server = InstanceType<NonNullable<(typeof Servers)[number]>>;

export type ServerClient =
  /** BROWSER_START */
  | WindowServerClient
  | BroadcastServerClient
  /** BROWSER_END */

  /** NODE_START */
  | WebSocketServerClient
  | UDPServerClient
  /** NODE_END */
  | never;

export type ServerEventMessages = BaseServerEventMessages<ServerClient>;

export type ServerEventDispatcherTypes =
  BaseServerEventDispatcherTypes<ServerClient>;

export type ServerEvent = ServerEventDispatcherTypes["Event"];
export type ServerEventMap = ServerEventDispatcherTypes["EventMap"];
export type ServerEventListenerMap =
  ServerEventDispatcherTypes["EventListenerMap"];
export type ServerEventDispatcher =
  ServerEventDispatcherTypes["EventDispatcher"];
export type BoundServerEventListeners =
  ServerEventDispatcherTypes["BoundEventListeners"];
