// clients of a server (Node: none, so a client is just what every client is)
import type BaseClient from "../../server/BaseClient.ts";

export const platformClients = [] as const;
export type PlatformClient = BaseClient;
