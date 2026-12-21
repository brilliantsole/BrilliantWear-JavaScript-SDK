import EventDispatcher, { Listenable, EventDispatcherTypes, WildcardEventType, wildcardEventType } from "../utils/EventDispatcher.ts";
import { createLogger } from "../utils/Logger.ts";
import { addEventListeners } from "../utils/EventUtils.ts";
import {
  AddPrefixToInterfaceKeys,
  ExtendInterfaceValues,
  IfAny,
  KeyOf,
  Singleton,
} from "../utils/TypeScriptUtils.ts";
import BaseClient, {
  ClientEventType,
  ClientEventTypes,
  BoundClientEventListeners,
  ClientEventMap,
  ClientEventMessages,
} from "./BaseClient.ts";
import { Client } from "./Client.ts";
import { capitalizeFirstCharacter } from "../utils/stringUtils.ts";

const logger = createLogger("ClientManager", { log: false });

interface BaseClientManagerClientEventMessage {
  client: Client;
}
type ClientManagerClientEventMessages = ExtendInterfaceValues<
  AddPrefixToInterfaceKeys<ClientEventMessages, "client">,
  BaseClientManagerClientEventMessage
>;
type ClientManagerClientEventType = KeyOf<ClientManagerClientEventMessages>;
function getClientManagerClientEventTypes(clientEventType: ClientEventType) {
  return ["client"].map(
    (prefix) =>
      `${prefix}${capitalizeFirstCharacter(
        clientEventType,
      )}` as ClientManagerClientEventType,
  );
}
const ClientManagerClientEventTypes = ClientEventTypes.flatMap((eventType) =>
  getClientManagerClientEventTypes(eventType),
) as ClientManagerClientEventType[];

export const wildcardClientEventType = "client*" as const;
export type WildcardClientEventType = typeof wildcardClientEventType;

const BaseClientManagerEventTypes = [
  "client",
  "clients",
  wildcardClientEventType,
] as const;
type BaseClientManagerEventType = (typeof BaseClientManagerEventTypes)[number];

export type WildcardClientEventMessage<BaseMessage> = {
  [K in ClientEventType]: BaseMessage &
    (K extends keyof ClientEventMessages
      ? IfAny<ClientEventMessages[K], {}, ClientEventMessages[K]>
      : {}) & {
      clientEventType: K;
      client: Client;
    };
}[ClientEventType];

interface BaseClientManagerEventMessages {
  client: { client: Client };
  clients: { clients: Client[] };
  [wildcardClientEventType]: WildcardClientEventMessage<BaseClientManagerClientEventMessage>;
}

export const ClientManagerEventTypes = [
  ...ClientManagerClientEventTypes,
  ...BaseClientManagerEventTypes,
] as const;
export type ClientManagerEventType = (typeof ClientManagerEventTypes)[number];

export type ClientManagerEventMessages = ClientManagerClientEventMessages &
  BaseClientManagerEventMessages;

export type ClientManagerEventDisptcherTypes = EventDispatcherTypes<
  ClientManager,
  ClientManagerEventType,
  ClientManagerEventMessages
>;
export type ClientManagerEvent = ClientManagerEventDisptcherTypes["Event"];
export type ClientManagerEventMap =
  ClientManagerEventDisptcherTypes["EventMap"];
export type ClientManagerEventListenerMap =
  ClientManagerEventDisptcherTypes["EventListenerMap"];
export type ClientManagerEventDispatcher =
  ClientManagerEventDisptcherTypes["EventDispatcher"];
export type BoundClientManagerEventListeners =
  ClientManagerEventDisptcherTypes["BoundEventListeners"];

@Singleton
class ClientManager extends Listenable<ClientManager, ClientManagerEventType, ClientManagerEventMessages> {
  static readonly shared: ClientManager;

  constructor() {
    super(ClientManagerEventTypes);
    // @ts-expect-error
    BaseClient.OnClient = this.#onClient.bind(this);
  }

  #clients: Client[] = [];
  get clients() {
    // (a copy: changing it doesn't change the SDK's list)
    return this.#clients.slice();
  }

  #boundClientEventListeners: BoundClientEventListeners = {
    [wildcardEventType]: this.#onClientEvent.bind(this),
  };
  #onClient(client: Client) {
    logger.log("onClient", client);
    addEventListeners(client, this.#boundClientEventListeners);
    if (!this.#clients.includes(client)) {
      logger.log("adding client", client);
      this.#clients.push(client);
      this.dispatchEvent("client", { client });
      this.dispatchEvent("clients", {
        clients: this.clients,
      });
    }
  }
  #onClientEvent(clientEvent: ClientEventMap[WildcardEventType]) {
    const { type: clientEventType, target: client, message } = clientEvent;

    logger.log("onClientEvent", clientEvent);

    this.dispatchEvent(wildcardClientEventType, {
      ...message,
      client: client as Client,
      clientEventType,
    });

    getClientManagerClientEventTypes(
      clientEventType as ClientEventType,
    ).forEach((eventType) => {
      this.dispatchEvent(eventType, {
        ...message,
        client: client as Client,
      });
    });
  }

  // STATIC EVENTLISTENERS

}

export default ClientManager.shared;
