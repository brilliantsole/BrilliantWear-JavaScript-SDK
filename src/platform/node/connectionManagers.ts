// connection managers only one platform has (Node: UDP. Its Bluetooth is BluetoothAdapterConnectionManager, through
// noble: see platform/node/scanners)
import UDPConnectionManager from "../../connection/udp/UDPConnectionManager.ts";

export const platformConnectionManagers = [UDPConnectionManager] as const;
