/** UDP needs Node.js: browsers can't open UDP sockets */
export function createUdpConnectionManager(
  _ipAddress: string,
  _bluetoothId?: string,
  _receivePort?: number,
): never {
  throw new Error("UDP connections need Node.js (browsers can't open UDP sockets)");
}
