import { platformClients, type PlatformClient } from "#platform/clients";

// (browsers: another page's, a WebSocket server's, other tabs'. Node: none)
export const Clients = [...platformClients] as const;

export type Client = PlatformClient;
