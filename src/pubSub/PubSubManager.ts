import { createConsole } from "../utils/Console.ts";
import EventDispatcher, {
  DefaultEventDispatcherOptions,
  EventDispatcherListenerObject,
  EventDispatcherOptions,
  EventDispatcherTypes,
} from "../utils/EventDispatcher.ts";
import { addEventListeners } from "../utils/EventUtils.ts";
import { parseMessage } from "../utils/ParseUtils.ts";
import {
  createPubSubManagerMessage,
  PubSubManagerMessage,
  PubSubManagerMessageType,
  PubSubManagerMessageTypes,
  PubSubMessageOrMessageType,
} from "./PubSubManagerUtils.ts";

import { Singleton } from "../utils/TypeScriptUtils.ts";

import {
  default as ClientManager,
  ClientManagerEventMap,
} from "../server/ClientManager.ts";
import {
  default as ServerManager,
  ServerManagerEventMap,
} from "../server/ServerManager.ts";
import { createServerMessage, ServerMessage } from "../server/ServerUtils.ts";
import { ServerClient } from "../server/Server.ts";
import { Client } from "../server/Client.ts";
import {
  concatenateArrayBuffers,
  arrayBufferToStrings,
} from "../utils/ArrayBufferUtils.ts";
import { serverMtus, ServerType } from "../server/BaseServer.ts";
import { textDecoder } from "../utils/Text.ts";
import GuardManager from "../utils/GuardManager.ts";

const _console = createConsole("PubSubManager", { log: false });

export type PubSubPeer = ServerClient | Client;

export interface PubSubPeerContext {
  peer: PubSubPeer;
  responseMessages: PubSubMessageOrMessageType[];
}

export const PubSubManagerEventTypes = [
  "peerConnected",
  "peerNotConnected",
  "subscribed",
  "unsubscribed",
  "peerSubscribed",
  "peerUnsubscribed",
  "published",
  "peerPublished",
] as const;
export type PubSubManagerEventType = (typeof PubSubManagerEventTypes)[number];

interface PubSubManagerEventMessages {
  peerConnected: { peer: PubSubPeer };
  peerNotConnected: { peer: PubSubPeer };
  subscribed: { peer: PubSubPeer; type: string };
  unsubscribed: { peer: PubSubPeer; type: string };
  peerSubscribed: { peer: PubSubPeer; type: string };
  peerUnsubscribed: { peer: PubSubPeer; type: string };
  published: { peers: PubSubPeer[]; type: string; data: DataView };
  peerPublished: { peer: PubSubPeer; type: string; data: DataView };
}

export type PubSubManagerEventDispatcherTypes = EventDispatcherTypes<
  PubSubManager,
  PubSubManagerEventType,
  PubSubManagerEventMessages
>;
export type PubSubManagerEvent = PubSubManagerEventDispatcherTypes["Event"];
export type PubSubManagerEventMap =
  PubSubManagerEventDispatcherTypes["EventMap"];
export type PubSubManagerEventListenerMap =
  PubSubManagerEventDispatcherTypes["EventListenerMap"];
export type PubSubManagerEventDispatcher =
  PubSubManagerEventDispatcherTypes["EventDispatcher"];
export type BoundPubSubManagerEventListeners =
  PubSubManagerEventDispatcherTypes["BoundEventListeners"];

export type PubSubEvent = {
  type: string;
  target: PubSubManager;
  message: PubSubEventMessage;
};
export type PubSubEventMessage = {
  /** the peer (another window, an iframe, a server...) it came from. Undefined when isLocal */
  peer?: PubSubPeer;
  /** published in this page (by a channel, or by the manager for a channel's listeners), not received from a peer */
  isLocal: boolean;
  /** the channel that published it, when isLocal and it came from one (undefined: published on the manager) */
  channel?: PubSubChannel;
  /** this listener's own copy */
  data: DataView;
};
export type PubSubListener = (event: PubSubEvent) => void;
export type PubSubManagerLatestEventMap = Record<string, PubSubEvent>;

/**
 * "local": the others in this page: its channels (see PubSubManager.createChannel), and the manager's own listeners
 * when a channel publishes
 */
export type PubSubPeerOrType = PubSubPeer | ServerType | "local";

export type BasePubSubManagerOptions = {
  /**
   * Usually left out: messages are matched by type, whoever sent them. Peers can be peer objects (one connection),
   * peer types (eg "broadcast", "window"), and/or "local" (the others in this page).
   *
   * When publishing: only send to these (eg ["local"]: only this page, no peers). Left out: every peer that
   * subscribed, and everyone in this page but the publisher.
   *
   * When subscribing: only ask these peers, out of the ones connected right now, to send this type. It doesn't filter
   * what the listener gets (it gets this type from any peer that sends it), and peers that connect
   * later are asked too. ["local"]: ask no peers.
   */
  peers?: PubSubPeerOrType[];
  /** the opposite of peers: skip these (when publishing, don't send to them; when subscribing, don't ask them) */
  ignorePeers?: PubSubPeerOrType[];
};
export const DefaultBasePubSubManagerOptions: BasePubSubManagerOptions = {};

export type PubSubManagerPublishOptions = BasePubSubManagerOptions;

export const DefaultPubSubManagerPublishOptions: PubSubManagerPublishOptions = {
  ...DefaultBasePubSubManagerOptions,
};

export type PubSubManagerListenerOptions = BasePubSubManagerOptions &
  EventDispatcherOptions;

export type PubSubManagerListenerObject = PubSubManagerListenerOptions &
  EventDispatcherListenerObject & {
    /** the channel that added it (undefined: added on the manager) */
    channel?: PubSubChannel;
  };

export const DefaultPubSubListenerOptions: PubSubManagerListenerOptions = {
  ...DefaultBasePubSubManagerOptions,
  ...DefaultEventDispatcherOptions,
};

export function verifyBasePubSubManagerOptions(
  options: BasePubSubManagerOptions,
) {
  const { peers, ignorePeers } = options;
  _console.assertWithError(
    !peers || peers.length > 0,
    "peers cannot be an empty list",
  );
}

/** whether a publish with these options goes to the others in this page */
export function doesBasePubSubManagerOptionsIncludeLocal(options: BasePubSubManagerOptions) {
  const { peers, ignorePeers } = options;
  if (peers && !peers.includes("local")) {
    return false;
  }
  if (ignorePeers?.includes("local")) {
    return false;
  }
  return true;
}

export function verifyPubSubManagerEventTypeLength(type: string) {
  _console.assertRangeWithError(type, type.length, 1, 255);
}

export function doesBasePubSubManagerOptionsIncludePeer(
  options: BasePubSubManagerOptions,
  peer: PubSubPeer,
) {
  const { peers, ignorePeers } = options;

  if (peers && !(peers.includes(peer) || peers.includes(peer.type))) {
    _console.log(`peer or peer type "${peer.type}" not in list`, peer);
    return false;
  }
  if (
    ignorePeers &&
    (ignorePeers.includes(peer) || ignorePeers.includes(peer.type))
  ) {
    _console.log(`peer or peer type "${peer.type}" in ignore list`, peer);
    return false;
  }
  return true;
}

export interface PubSubManagerPeerSubscriptionGuardManagerArg {
  peer: PubSubPeer;
  type: string;
  data: DataView;
  sendingPeer?: PubSubPeer;
}

@Singleton
class PubSubManager {
  // EVENT DISPATCHER
  #eventDispatcher: PubSubManagerEventDispatcher = new EventDispatcher(
    this as PubSubManager,
    PubSubManagerEventTypes,
  );
  get addEventListener() {
    return this.#eventDispatcher.addEventListener;
  }
  get #dispatchEvent() {
    return this.#eventDispatcher.dispatchEvent;
  }
  get removeEventListener() {
    return this.#eventDispatcher.removeEventListener;
  }
  get waitForEvent() {
    return this.#eventDispatcher.waitForEvent;
  }
  get removeEventListeners() {
    return this.#eventDispatcher.removeEventListeners;
  }
  get removeAllEventListeners() {
    return this.#eventDispatcher.removeAllEventListeners;
  }

  // CONSTRUCTOR
  static readonly shared: PubSubManager;

  protected _init() {
    // _console.log("_init");
    addEventListeners(ServerManager, this.#boundServerManagerListeners);
    addEventListeners(ClientManager, this.#boundClientManagerListeners);
  }

  // SUBSCRIPTIONS
  #listeners: Record<string, PubSubManagerListenerObject[]> = {};
  #peers: PubSubPeer[] = [];
  get peers() {
    return this.#peers;
  }
  #peersSubscriptions: Map<PubSubPeer, Set<string>> = new Map();
  #peerSubscriptions: Map<PubSubPeer, Set<string>> = new Map();
  /** the latest message of each type, from a peer or this page (for "immediate") */
  #latestEvents: PubSubManagerLatestEventMap = {};

  /**
   * Listen for a type from peers (other windows, iframes, the parent page, servers) and from this page's channels.
   * Never from the manager's own publish: like everyone here, the manager doesn't hear itself
   */
  subscribe(
    type: string,
    listener: PubSubListener,
    options: PubSubManagerListenerOptions = structuredClone(
      DefaultPubSubListenerOptions,
    ),
  ) {
    this._subscribe(type, listener, options);
  }
  /** @internal (a channel's subscribe) */
  _subscribe(
    type: string,
    listener: PubSubListener,
    options: PubSubManagerListenerOptions = structuredClone(
      DefaultPubSubListenerOptions,
    ),
    channel?: PubSubChannel,
  ) {
    verifyPubSubManagerEventTypeLength(type);
    verifyBasePubSubManagerOptions(options);

    _console.log("subscribe", { type, listener, options });

    if (!this.#listeners[type]) {
      this.#listeners[type] = [];
    }

    const alreadyAdded = this.#listeners[type].find((listenerObject) => {
      return (
        listenerObject.listener === listener &&
        listenerObject.channel === channel &&
        listenerObject.once === options.once &&
        listenerObject.immediate === options.immediate
        // && listenerObject.signal == options.signal
      );
    });
    if (alreadyAdded) {
      _console.log("already added listener");
      return;
    }

    if (options.signal) {
      _console.log(`listening to "abort" signal`);
      options.signal.addEventListener(
        "abort",
        () => {
          _console.log(
            `removing "${type}" listener after receiving "abort" signal`,
          );
          this._unsubscribe(type, listener, channel);
        },
        { once: true },
      );
    }

    const listenerObject: PubSubManagerListenerObject = {
      listener,
      once: options.once,
      immediate: options.immediate,
      signal: options.signal,
      channel,
    };
    _console.log(`adding "${type}" listener`, listenerObject);
    this.#listeners[type].push(listenerObject);

    _console.log(
      `currently have ${this.#listeners[type].length} "${type}" listeners`,
    );

    if (options.immediate) {
      const latestEvent = this.#latestEvents[type];
      if (latestEvent && this.#shouldInvokeListener(listenerObject, latestEvent)) {
        this.#invokeListener(listenerObject, latestEvent);
        if (options.once) {
          this.#updateListeners(type);
          return;
        }
      }
    }

    this.#peerSubscriptions.forEach((subscriptions, peer) => {
      if (
        !subscriptions.has(type) &&
        doesBasePubSubManagerOptionsIncludePeer(options, peer)
      ) {
        this.#subscribeToPeer(peer, type);
      }
    });
  }
  #subscribeToPeer(peer: PubSubPeer, ...types: string[]) {
    _console.log("#subscribeToPeer", peer, { types });
    _console.assertWithError(types.length > 0, `no types were given`);
    types.forEach((type) => verifyPubSubManagerEventTypeLength(type));

    types = types.filter((type) => {
      if (this.#peerSubscriptions.get(peer)!.has(type)) {
        _console.log(`already subscribed to peer for type "${type}"`, peer);
        return false;
      }
      return true;
    });
    _console.log("filteredTypes", types);

    if (types.length == 0) {
      _console.log("empty types - not gonna subscribe");
      return;
    }

    this.#sendToPeer(peer, {
      type: "subscribe",
      data: concatenateArrayBuffers(
        types.map((type) => concatenateArrayBuffers(type)),
      ),
    });
    types.forEach((type) => this.#peerSubscriptions.get(peer)!.add(type));
  }
  /** removes a listener added with subscribe (a channel's are removed with its own unsubscribe or close) */
  unsubscribe(type: string, listener: PubSubListener) {
    this._unsubscribe(type, listener);
  }
  /** @internal (a channel's unsubscribe) */
  _unsubscribe(type: string, listener: PubSubListener, channel?: PubSubChannel) {
    _console.log("unsubscribe", { type, listener });
    if (!this.#listeners[type]) return;

    let foundListener = false;
    this.#listeners[type]!.forEach((listenerObj) => {
      const isListenerToRemove = listenerObj.listener === listener && listenerObj.channel === channel;
      if (isListenerToRemove) {
        _console.log(`flagging "${type}" listener for removal`, listener);
        listenerObj.shouldRemove = true;
        foundListener = true;
      }
    });

    if (foundListener) {
      this.#updateListeners(type);
    }
  }
  #unsubscribeFromPeer(peer: PubSubPeer, ...types: string[]) {
    _console.log("#unsubscribeFromPeer", peer, { types });
    types.forEach((type) => verifyPubSubManagerEventTypeLength(type));

    types = types.filter((type) => {
      if (!this.#peerSubscriptions.get(peer)!.has(type)) {
        _console.log(`not subscribed to peer for type "${type}"`, peer);
        return false;
      }
      return true;
    });

    if (types.length == 0) {
      _console.log("empty types - not gonna unsubscribe");
      return;
    }

    this.#sendToPeer(peer, {
      type: "unsubscribe",
      data: concatenateArrayBuffers(
        types.map((type) => concatenateArrayBuffers(type)),
      ),
    });
    types.forEach((type) => this.#peerSubscriptions.get(peer)!.delete(type));
  }

  /**
   * Send a type to every peer that subscribed to it, and to this page's channels (a moment later, as messages from
   * peers arrive). Not to the manager's own listeners: nobody hears itself. Returns the peers it was sent to
   */
  publish(
    type: string,
    data: DataView | ArrayBuffer,
    options: PubSubManagerPublishOptions = structuredClone(
      DefaultPubSubManagerPublishOptions,
    ),
  ) {
    return this._publish(type, data, options);
  }
  /** @internal (a channel's publish: its own listeners don't get it) */
  _publish(
    type: string,
    data: DataView | ArrayBuffer,
    options: PubSubManagerPublishOptions = structuredClone(
      DefaultPubSubManagerPublishOptions,
    ),
    channel?: PubSubChannel,
  ) {
    verifyPubSubManagerEventTypeLength(type);
    verifyBasePubSubManagerOptions(options);

    _console.assertWithError(
      data instanceof DataView || data instanceof ArrayBuffer,
      "data is not DataView or ArrayBuffer",
    );

    data = data instanceof DataView ? data : new DataView(data);

    _console.log("publish", { type, data, options });

    const peers: PubSubPeer[] = [];
    this.#peersSubscriptions.forEach((subscriptions, peer) => {
      if (
        subscriptions.has(type) &&
        doesBasePubSubManagerOptionsIncludePeer(options, peer)
      ) {
        peers.push(peer);
      }
    });
    // checked before sending anything, so it's sent to everyone or no one (a message too big for a peer would arrive
    // cut off)
    peers.forEach((peer) => {
      _console.assertWithError(
        data.byteLength <= serverMtus[peer.type],
        `data is too large (${data.byteLength} bytes) for peer type "${peer.type}" (max ${serverMtus[peer.type]} bytes)`,
      );
    });

    if (doesBasePubSubManagerOptionsIncludeLocal(options)) {
      this.#publishLocally(type, copyDataView(data), channel);
    }

    const messageData = concatenateArrayBuffers(type, data);

    const peersPublishedTo: PubSubPeer[] = [];
    peers.forEach((peer) => {
      if (this.#allowPeerSubscription(peer, type, data)) {
        peersPublishedTo.push(peer);
        this.#sendToPeer(peer, {
          type: "publish",
          data: messageData,
        });
      }
    });
    _console.log("peersPublishedTo", peersPublishedTo);
    return peersPublishedTo;
  }

  // LOCAL (this page)
  #publishLocally(type: string, data: DataView, channel?: PubSubChannel) {
    const event: PubSubEvent = {
      target: this,
      type,
      message: { peer: undefined, isLocal: true, channel, data },
    };
    this.#latestEvents[type] = event;
    // a moment later, as messages from peers arrive: every listener sees the same timing, and a listener that
    // publishes doesn't run inside another one
    queueMicrotask(() => this.#dispatchToListeners(event));
  }
  #dispatchToListeners(event: PubSubEvent) {
    const listenerObjects = this.#listeners[event.type];
    if (!listenerObjects) {
      _console.log(`self has no subscriptions for "${event.type}"`);
      return;
    }
    listenerObjects.slice().forEach((listenerObject) => {
      if (this.#shouldInvokeListener(listenerObject, event)) {
        this.#invokeListener(listenerObject, event);
      }
    });
    this.#updateListeners(event.type); // (removes "once" listeners that ran)
  }
  #shouldInvokeListener(listenerObject: PubSubManagerListenerObject, event: PubSubEvent) {
    if (listenerObject.shouldRemove) {
      return false;
    }
    // nobody hears itself: the manager's listeners skip the manager's own publish, a channel's skip that channel's
    if (event.message.isLocal && event.message.channel === listenerObject.channel) {
      return false;
    }
    return true;
  }

  // CHANNELS
  #channels: Set<PubSubChannel> = new Set();
  /** the channels that are open */
  get channels() {
    return Array.from(this.#channels);
  }
  /**
   * Optional: a module's own handle, so it can talk to the rest of this page too. Everyone hears everyone else and
   * nobody hears itself: its listeners get messages from peers, other channels and the manager's publish, and what it
   * publishes goes to peers, other channels and the manager's listeners, never back to itself. close() removes all of
   * its listeners. Each call gives a new channel
   */
  createChannel() {
    const channel = new PubSubChannel(this);
    this.#channels.add(channel);
    return channel;
  }
  /** @internal (PubSubChannel.close) */
  _closeChannel(channel: PubSubChannel) {
    this.#channels.delete(channel);
    const types: string[] = [];
    Object.entries(this.#listeners).forEach(([type, listenerObjects]) => {
      listenerObjects.forEach((listenerObject) => {
        if (listenerObject.channel === channel) {
          listenerObject.shouldRemove = true;
          types.push(type);
        }
      });
    });
    this.#updateListeners(...new Set(types));
  }

  // PEERS
  #onPeerConnected(peer: PubSubPeer) {
    _console.log("#onPeerConnected", peer);
    this.#peersSubscriptions.set(peer, new Set());
    this.#peerSubscriptions.set(peer, new Set());
    this.#peers.push(peer);

    const types: Set<string> = new Set();

    Object.entries(this.#listeners).forEach(([type, listenerObjects]) => {
      const isPeerIncluded = listenerObjects.some((listenerObject) =>
        doesBasePubSubManagerOptionsIncludePeer(listenerObject, peer),
      );

      _console.log({ isPeerIncluded, type }, peer);
      if (isPeerIncluded) {
        _console.log(`adding "${type}" subscription to peer`, peer);
        types.add(type);
      }
    });

    this.#peersSubscriptions.forEach((subscriptions, _peer) => {
      if (_peer == peer) {
        return;
      }
      subscriptions.forEach((type) => {
        _console.log(
          `adding "${type}" subscription to peer on behalf of other peer`,
          peer,
          _peer,
        );
        types.add(type);
      });
    });

    if (types.size > 0) {
      this.#subscribeToPeer(peer, ...types);
    }
    this.#dispatchEvent("peerConnected", { peer });
  }
  #onPeerNotConnected(peer: PubSubPeer) {
    _console.log("#onPeerNotConnected", peer);
    const peerSubscriptions = this.#peersSubscriptions.get(peer)!;
    _console.log("deleting peerSubscriptions", peerSubscriptions);
    this.#peersSubscriptions.delete(peer);
    this.#peerSubscriptions.delete(peer);
    this.#peers = this.#peers.filter((_peer) => _peer != peer);

    const typesToUpdate: Set<string> = new Set();
    Object.entries(this.#listeners).forEach(([type, listenerObjects]) => {
      listenerObjects.forEach((listenerObject) => {
        const { peers, ignorePeers } = listenerObject;
        if (peers && peers.length == 1 && peers.includes(peer)) {
          listenerObject.shouldRemove = true;
          typesToUpdate.add(type);
        }
      });
    });

    this.#updateListeners(...typesToUpdate);
    this.#dispatchEvent("peerNotConnected", { peer });
  }
  #sendToPeer(peer: PubSubPeer, ...messages: PubSubManagerMessage[]) {
    _console.log("#sendPeerMessage", peer, messages);
    const data = createPubSubManagerMessage(...messages);
    const serverMessage: ServerMessage = { type: "pubSub", data };
    if (ClientManager.clients.includes(peer as Client)) {
      const client = peer as Client;
      client.sendToServer(serverMessage);
    } else {
      const client = peer as ServerClient;
      const server = ServerManager.getServerByClient(client);
      if (!server) {
        _console.error("no server found for client", client);
        return;
      }
      // @ts-expect-error
      server._sendToClient(client, createServerMessage(serverMessage));
    }
  }

  // SERVER MANAGER LISTENERS
  #boundServerManagerListeners: {
    [K in keyof ServerManagerEventMap]?: (
      event: ServerManagerEventMap[K],
    ) => void;
  } = {
    serverClientConnected:
      this.#onServerManagerServerClientConnected.bind(this),
    serverClientNotConnected:
      this.#onServerManagerServerClientNotConnected.bind(this),
  };
  #onServerManagerServerClientConnected(
    event: ServerManagerEventMap["serverClientConnected"],
  ) {
    const { message } = event;
    _console.log("#onServerManagerServerClientConnected", message);
    this.#onPeerConnected(message.client);
  }
  #onServerManagerServerClientNotConnected(
    event: ServerManagerEventMap["serverClientNotConnected"],
  ) {
    const { message } = event;
    _console.log("#onServerManagerServerClientNotConnected", message);
    this.#onPeerNotConnected(message.client);
  }

  // CLIENT MANAGER LISTENERS
  #boundClientManagerListeners: {
    [K in keyof ClientManagerEventMap]?: (
      event: ClientManagerEventMap[K],
    ) => void;
  } = {
    clientConnected: this.#onClientManagerClientConnected.bind(this),
    clientNotConnected: this.#onClientManagerClientNotConnected.bind(this),
  };
  #onClientManagerClientConnected(
    event: ClientManagerEventMap["clientConnected"],
  ) {
    const { message } = event;
    _console.log("#onClientManagerClientConnected", message);
    this.#onPeerConnected(message.client);
  }
  #onClientManagerClientNotConnected(
    event: ClientManagerEventMap["clientNotConnected"],
  ) {
    const { message } = event;
    _console.log("#onClientManagerClientNotConnected", message);
    this.#onPeerNotConnected(message.client);
  }

  // PARSING
  private _parsePeerMessage(peer: PubSubPeer, dataView: DataView<ArrayBuffer>) {
    _console.log("#parsePeerMessage", peer, dataView);

    const peerContext: PubSubPeerContext = {
      peer,
      responseMessages: [],
    };

    parseMessage(
      dataView,
      PubSubManagerMessageTypes,
      this.#onPeerMessage.bind(this),
      peerContext,
      true,
    );

    const { responseMessages } = peerContext;
    if (responseMessages.length == 0) {
      _console.log("no responseMessages");
      return;
    }
    return createPubSubManagerMessage(...responseMessages);
  }

  #onPeerSubscribe(
    dataView: DataView<ArrayBuffer>,
    peerContext: PubSubPeerContext,
  ) {
    _console.log("#onPeerSubscribe", dataView, peerContext);
    const { peer, responseMessages } = peerContext;
    const types = arrayBufferToStrings(dataView.buffer);
    _console.log("types", types);

    const addedTypes = types.filter((type) => {
      if (!this.#peersSubscriptions.get(peer)!.has(type)) {
        this.#peersSubscriptions.get(peer)!.add(type);
        _console.log(`added "${type}" subscription for peer`, peer);
        return true;
      }
      return false;
    });
    _console.log("addedTypes", addedTypes);
    this.#peers.forEach((_peer) => {
      if (_peer == peer) {
        return;
      }
      this.#subscribeToPeer(_peer, ...addedTypes);
    });
    addedTypes.forEach((type) => {
      this.#dispatchEvent("peerSubscribed", { peer, type });
    });
  }
  #onPeerUnsubscribe(
    dataView: DataView<ArrayBuffer>,
    peerContext: PubSubPeerContext,
  ) {
    _console.log("#onPeerUnsubscribe", dataView, peerContext);
    const { peer, responseMessages } = peerContext;
    const types = arrayBufferToStrings(dataView.buffer);
    _console.log("types", types);

    const removedTypes = types.filter((type) => {
      if (this.#peersSubscriptions.get(peer)!.has(type)) {
        this.#peersSubscriptions.get(peer)!.delete(type);
        _console.log(`removed "${type}" subscription for peer`, peer);
        return true;
      }
      return false;
    });
    _console.log("removedTypes", removedTypes);

    this.#peers.forEach((_peer) => {
      if (_peer == peer) {
        return;
      }
      this.#unsubscribeFromPeer(_peer, ...removedTypes);
    });

    this.#updateListeners(...removedTypes);

    removedTypes.forEach((type) => {
      this.#dispatchEvent("peerUnsubscribed", { peer, type });
    });
  }
  #onPeerPublish(
    dataView: DataView<ArrayBuffer>,
    peerContext: PubSubPeerContext,
  ) {
    _console.log("#onPeerPublish", dataView, peerContext);
    const { peer, responseMessages } = peerContext;

    let offset = 0;
    const typeLength = dataView.getUint8(offset++);
    const type = textDecoder.decode(
      dataView.buffer.slice(offset, offset + typeLength),
    );
    offset += typeLength;
    const data = new DataView(dataView.buffer.slice(offset));
    _console.log({ type, typeLength, data });

    const message: PubSubEventMessage = { peer, isLocal: false, data };
    const event: PubSubEvent = { target: this, type, message };
    this.#latestEvents[type] = event;
    this.#dispatchToListeners(event);

    this.#dispatchEvent("peerPublished", { peer, type, data });

    this.#peersSubscriptions.forEach((subscriptions, _peer) => {
      if (_peer == peer) {
        return;
      }
      if (!subscriptions.has(type)) {
        return;
      }
      if (data.byteLength > serverMtus[_peer.type]) {
        // (eg from an iframe to a webSocket peer, with a smaller max): it would arrive cut off
        _console.error(
          `not relaying "${type}" to a "${_peer.type}" peer: too large (${data.byteLength} bytes, max ${serverMtus[_peer.type]})`,
        );
        return;
      }
      if (this.#allowPeerSubscription(_peer, type, dataView, peer)) {
        _console.log(`relaying "${type}" message to peer`, _peer);
        this.#sendToPeer(_peer, { type: "publish", data: dataView });
      }
    });
  }

  #invokeListener(
    listenerObject: PubSubManagerListenerObject,
    event: PubSubEvent,
  ) {
    _console.log(`dispatching "${event.type}" listener`, listenerObject);

    try {
      // each listener gets its own copy of the data (so one changing it doesn't affect another)
      listenerObject.listener({
        ...event,
        message: { ...event.message, data: copyDataView(event.message.data) },
      });
    } catch (error) {
      _console.error(error);
    }

    if (listenerObject.once) {
      _console.log(`flagging "${event.type}" listener`, listenerObject);
      listenerObject.shouldRemove = true;
    }
  }
  #updateListeners(...types: string[]) {
    _console.log("#updateSubscriptions", types);

    types.forEach((type) => {
      let listeners = this.#listeners[type];
      if (!listeners) {
        _console.log(`no listeners for type "${type}"`);
        return;
      }
      listeners = listeners.filter(
        (listenerObject) => !listenerObject.shouldRemove,
      );
      _console.log(`filtered "${type}" listeners`, listeners);
      if (listeners.length == 0) {
        _console.log(`no "${type}" listeners - deleting`);
        delete this.#listeners[type];
      } else {
        this.#listeners[type] = listeners;
      }
    });

    this.#peers.forEach((peer) => {
      const typesToRemove = types.filter((type) => {
        let keepSubscription = false;
        keepSubscription =
          keepSubscription ||
          this.#peers.some((_peer) => {
            if (_peer == peer) {
              return false;
            }
            if (this.#peersSubscriptions.get(_peer)!.has(type)) {
              _console.log(
                `other peer needs "${type}" subscription - keeping`,
                peer,
                _peer,
              );
              return true;
            }
            return false;
          });
        keepSubscription =
          keepSubscription ||
          this.#listeners[type]?.some((listenerObject) => {
            if (doesBasePubSubManagerOptionsIncludePeer(listenerObject, peer)) {
              _console.log(
                `still need "${type}" subscription for existing listener`,
                listenerObject,
              );
              return true;
            }
            return false;
          });
        return !keepSubscription;
      });

      _console.log("typesToRemove", typesToRemove);
      if (typesToRemove.length > 0) {
        this.#unsubscribeFromPeer(peer, ...typesToRemove);
      }
    });
  }

  #onPeerMessage(
    messageType: PubSubManagerMessageType,
    dataView: DataView<ArrayBuffer>,
    peerContext: PubSubPeerContext,
  ) {
    _console.log("onPeerMessage", { messageType }, dataView, peerContext);

    switch (messageType) {
      case "subscribe":
        this.#onPeerSubscribe(dataView, peerContext);
        break;
      case "unsubscribe":
        this.#onPeerUnsubscribe(dataView, peerContext);
        break;
      case "publish":
        this.#onPeerPublish(dataView, peerContext);
        break;
      default:
        _console.error(`uncaught messageType "${messageType}"`);
        break;
    }
  }

  // GUARDS
  peerSubscriptionGuardManager = new GuardManager<
    [PubSubManagerPeerSubscriptionGuardManagerArg]
  >();
  #allowPeerSubscription(
    peer: PubSubPeer,
    type: string,
    data: DataView,
    sendingPeer?: PubSubPeer,
  ) {
    return this.peerSubscriptionGuardManager.evaluate({
      peer,
      type,
      data,
      sendingPeer,
    });
  }
}

function copyDataView(data: DataView) {
  return new DataView(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
}

/**
 * A module's own handle on the PubSubManager (PubSubManager.createChannel): same types, peers and options, plus the
 * other modules in this page. What it publishes never comes back to its own listeners, and close() removes all of them
 */
export class PubSubChannel {
  #manager: PubSubManager;
  constructor(manager: PubSubManager) {
    this.#manager = manager;
  }

  #isClosed = false;
  get isClosed() {
    return this.#isClosed;
  }
  #assertOpen() {
    _console.assertWithError(!this.#isClosed, "this channel is closed");
  }

  /** listen for a type: from peers, other channels and the manager's publish (not from this channel's own publish) */
  subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions) {
    this.#assertOpen();
    this.#manager._subscribe(type, listener, options, this);
  }
  unsubscribe(type: string, listener: PubSubListener) {
    this.#manager._unsubscribe(type, listener, this);
  }
  /** send a type to peers that subscribed, the other channels and the manager's listeners (not this channel's own) */
  publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions) {
    this.#assertOpen();
    return this.#manager._publish(type, data, options, this);
  }
  /** removes all of this channel's listeners: it can't be used after */
  close() {
    if (this.#isClosed) return;
    this.#isClosed = true;
    this.#manager._closeChannel(this);
  }
}

export default PubSubManager.shared;
