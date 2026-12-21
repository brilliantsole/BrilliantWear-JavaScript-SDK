// (WebSocket's frames are the transport frame's: see TransportUtils)

/** a WebSocket server pings a client it hasn't heard from in this long, and closes it if it's still silent after another */
export const webSocketPingTimeout = 30_000;
export const webSocketReconnectTimeout = 3_000;
