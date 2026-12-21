import { createLogger } from "../utils/Logger.ts";
import {
  createMessage,
  Message,
  MessageOrMessageType,
} from "../server/ServerUtils.ts";

const logger = createLogger("PubSubManagerUtils", { log: false });

export const PubSubManagerMessageTypes = [
  "subscribe",
  "unsubscribe",
  "publish",
  "message",
] as const;
export type PubSubManagerMessageType =
  (typeof PubSubManagerMessageTypes)[number];

export type PubSubManagerMessage = Message<PubSubManagerMessageType>;
export type PubSubMessageOrMessageType =
  MessageOrMessageType<PubSubManagerMessageType>;

export function createPubSubManagerMessage(
  ...messages: PubSubMessageOrMessageType[]
) {
  logger.log("createPubSubManagerMessage", ...messages);
  return createMessage(PubSubManagerMessageTypes, true, ...messages);
}
