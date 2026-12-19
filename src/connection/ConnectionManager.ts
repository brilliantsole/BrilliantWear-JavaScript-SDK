import { platformConnectionManagers } from "#platform/connectionManagers";

import ClientConnectionManager from "./ClientConnectionManager.ts";
import WebBluetoothConnectionManager from "./bluetooth/WebBluetoothConnectionManager.ts";
import WebSocketConnectionManager from "./websocket/WebSocketConnectionManager.ts";
import BluetoothConnectionManager from "./bluetooth/BluetoothConnectionManager.ts";

export const ConnectionManagers = [
  BluetoothConnectionManager,
  WebBluetoothConnectionManager,
  WebSocketConnectionManager,
  ClientConnectionManager,
  // (Node: noble and UDP)
  ...platformConnectionManagers,
] as const;

export type ConnectionManager = InstanceType<
  NonNullable<(typeof ConnectionManagers)[number]>
>;
