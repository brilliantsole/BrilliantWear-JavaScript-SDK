import {
  BaseServerEventDispatcherTypes,
  BaseServerEventMessages,
  ServerType,
} from "./BaseServer.ts";

import { platformServers, type PlatformServerClient } from "#platform/servers";

// (browsers: for other pages and tabs. Node: over WebSockets and UDP)
export const Servers = [...platformServers] as const;

export type Server = InstanceType<NonNullable<(typeof Servers)[number]>>;

export type ServerClient = PlatformServerClient;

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
