// servers sharing devices (over WebSockets and UDP)
import { default as UDPServer, UDPServerClient } from "../../server/udp/UDPServer.ts";
import {
  default as WebSocketServer,
  WebSocketServerClient,
} from "../../server/websocket/WebSocketServer.ts";

export const platformServers = [WebSocketServer, UDPServer] as const;
export type PlatformServerClient = WebSocketServerClient | UDPServerClient;
