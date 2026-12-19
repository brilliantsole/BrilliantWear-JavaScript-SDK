// connection managers only one platform has (Node: Bluetooth through noble, and UDP)
import UDPConnectionManager from "../../connection/udp/UDPConnectionManager.ts";
import NobleConnectionManager from "../../connection/bluetooth/NobleConnectionManager.ts";

export const platformConnectionManagers = [
  NobleConnectionManager,
  UDPConnectionManager,
] as const;
