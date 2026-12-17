/** NODE_START */
// import { default as UDPClient } from "./udp/UDPClient.ts";
/** NODE_END */

/** BROWSER_START */
import { WindowClient } from "./window/WindowClient.ts";
import { BroadcastClient } from "./broadcast/BroadcastClient.ts";
import { default as WebSocketClient } from "./websocket/WebSocketClient.ts";
/** BROWSER_END */

export const Clients = [
  /** BROWSER_START */
  WindowClient,
  WebSocketClient,
  BroadcastClient,
  /** BROWSER_END */

  /** NODE_START */
  // UDPClient,
  /** NODE_END */
] as const;

export type Client = InstanceType<(typeof Clients)[number]>;
