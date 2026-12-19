// servers sharing devices (with other pages and tabs)
import { WindowServer, WindowServerClient } from "../../server/window/WindowServer.ts";
import {
  BroadcastServer,
  BroadcastServerClient,
} from "../../server/broadcast/BroadcastServer.ts";

export const platformServers = [WindowServer, BroadcastServer] as const;
export type PlatformServerClient = WindowServerClient | BroadcastServerClient;
