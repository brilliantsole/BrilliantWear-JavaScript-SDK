// clients of a server (another page, a WebSocket server, other tabs)
import { WindowClient } from "../../server/window/WindowClient.ts";
import { BroadcastClient } from "../../server/broadcast/BroadcastClient.ts";
import { default as WebSocketClient } from "../../server/websocket/WebSocketClient.ts";

export const platformClients = [WindowClient, WebSocketClient, BroadcastClient] as const;
export type PlatformClient = InstanceType<(typeof platformClients)[number]>;
