import { createLogger } from "../utils/Logger.ts";
import { sliceDataView } from "../utils/ArrayBufferUtils.ts";
import { createMessage, Message, MessageOrMessageType } from "./ServerUtils.ts";

const logger = createLogger("TransportUtils", { log: false });

/**
 * The frame every server and client wraps server messages in, whatever carries them (WebSocket, UDP, an iframe's
 * window, a BroadcastChannel): `[type u8][length u16 (little-endian)][data]`, one or more per packet.
 *
 * - `ping`, `pong`: keep-alive (each transport decides when to ping: see its server and client)
 * - `serverMessage`: server messages (see ServerMessageTypes), one or more
 * - `setRemoteReceivePort`: UDP only: the port the client listens on (`[port u16 big-endian]`), echoed back
 * - `sharedDevicesMessage`: server messages the other way round, for the devices a client shares with its server (see
 *   client.shareDevices): from the client, the server messages a server sends (the client serves its devices); from
 *   the server, those a client sends (the server uses them)
 *
 * Every transport uses the same numbers, so a type a transport doesn't use is simply ignored
 */
export const TransportMessageTypes = [
  "ping",
  "pong",
  "serverMessage",
  "setRemoteReceivePort",
  "sharedDevicesMessage",
] as const;
export type TransportMessageType = (typeof TransportMessageTypes)[number];

export type TransportMessage = Message<TransportMessageType>;
export type TransportMessageOrMessageType =
  MessageOrMessageType<TransportMessageType>;

export function createTransportMessage(
  ...messages: TransportMessageOrMessageType[]
) {
  logger.log("createTransportMessage", ...messages);
  return createMessage(TransportMessageTypes, true, ...messages);
}

export const transportPingMessage = createTransportMessage("ping");
export const transportPongMessage = createTransportMessage("pong");

/** server messages, in a "serverMessage" frame (nothing for none) */
export function wrapServerMessages(serverMessages: ArrayBuffer) {
  if (serverMessages.byteLength == 0) {
    return serverMessages;
  }
  return createTransportMessage({ type: "serverMessage", data: serverMessages });
}

/** server messages, in a "sharedDevicesMessage" frame (see TransportMessageTypes) - nothing for none */
export function wrapSharedDevicesMessages(serverMessages: ArrayBuffer) {
  if (serverMessages.byteLength == 0) {
    return serverMessages;
  }
  return createTransportMessage({ type: "sharedDevicesMessage", data: serverMessages });
}

/** the server messages in a packet's "serverMessage" frames, together (eg to pass them on in another frame) */
export function getServerMessages(packet: ArrayBuffer) {
  const serverMessages: ArrayBuffer[] = [];
  parseTransportMessages(new DataView(packet), (messageType, dataView) => {
    if (messageType == "serverMessage") {
      serverMessages.push(
        dataView.buffer.slice(dataView.byteOffset, dataView.byteOffset + dataView.byteLength) as ArrayBuffer,
      );
    }
  });
  const length = serverMessages.reduce((total, buffer) => total + buffer.byteLength, 0);
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const buffer of serverMessages) {
    bytes.set(new Uint8Array(buffer), offset);
    offset += buffer.byteLength;
  }
  return bytes.buffer;
}

/** calls back for each frame in a packet (a type this SDK doesn't know is skipped by its length) */
export function parseTransportMessages(
  dataView: DataView<ArrayBuffer>,
  callback: (
    messageType: TransportMessageType,
    dataView: DataView<ArrayBuffer>,
  ) => void,
) {
  for (let byteOffset = 0; byteOffset + 3 <= dataView.byteLength; ) {
    const typeEnum = dataView.getUint8(byteOffset);
    const length = dataView.getUint16(byteOffset + 1, true);
    byteOffset += 3;
    if (byteOffset + length > dataView.byteLength) {
      logger.warn(`frame ${typeEnum} is cut short`);
      return;
    }
    const messageType = TransportMessageTypes[typeEnum];
    const data = sliceDataView(dataView, byteOffset, length);
    byteOffset += length;
    if (!messageType) {
      logger.warn(`skipping unknown frame type ${typeEnum}`);
      continue;
    }
    callback(messageType, data);
  }
}
