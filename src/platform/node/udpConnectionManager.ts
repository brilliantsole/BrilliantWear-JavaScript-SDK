import UDPConnectionManager from "../../connection/udp/UDPConnectionManager.ts";

/** a UDP connection to the device at ipAddress */
export function createUdpConnectionManager(ipAddress: string, bluetoothId?: string, receivePort?: number) {
  return new UDPConnectionManager(ipAddress, bluetoothId, receivePort);
}
