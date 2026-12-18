import { EventDispatcherListenerObject, EventDispatcherOptions, EventDispatcherTypes } from "../utils/EventDispatcher.ts";
import { PubSubMessageOrMessageType } from "./PubSubManagerUtils.ts";
import { ServerClient } from "../server/Server.ts";
import { Client } from "../server/Client.ts";
import { ServerType } from "../server/BaseServer.ts";
import GuardManager from "../utils/GuardManager.ts";
export type PubSubPeer = ServerClient | Client;
export interface PubSubPeerContext {
    peer: PubSubPeer;
    responseMessages: PubSubMessageOrMessageType[];
}
export declare const PubSubManagerEventTypes: readonly ["peerConnected", "peerNotConnected", "subscribed", "unsubscribed", "peerSubscribed", "peerUnsubscribed", "published", "peerPublished"];
export type PubSubManagerEventType = (typeof PubSubManagerEventTypes)[number];
interface PubSubManagerEventMessages {
    peerConnected: {
        peer: PubSubPeer;
    };
    peerNotConnected: {
        peer: PubSubPeer;
    };
    subscribed: {
        peer: PubSubPeer;
        type: string;
    };
    unsubscribed: {
        peer: PubSubPeer;
        type: string;
    };
    peerSubscribed: {
        peer: PubSubPeer;
        type: string;
    };
    peerUnsubscribed: {
        peer: PubSubPeer;
        type: string;
    };
    published: {
        peers: PubSubPeer[];
        type: string;
        data: DataView;
    };
    peerPublished: {
        peer: PubSubPeer;
        type: string;
        data: DataView;
    };
}
export type PubSubManagerEventDispatcherTypes = EventDispatcherTypes<PubSubManager, PubSubManagerEventType, PubSubManagerEventMessages>;
export type PubSubManagerEvent = PubSubManagerEventDispatcherTypes["Event"];
export type PubSubManagerEventMap = PubSubManagerEventDispatcherTypes["EventMap"];
export type PubSubManagerEventListenerMap = PubSubManagerEventDispatcherTypes["EventListenerMap"];
export type PubSubManagerEventDispatcher = PubSubManagerEventDispatcherTypes["EventDispatcher"];
export type BoundPubSubManagerEventListeners = PubSubManagerEventDispatcherTypes["BoundEventListeners"];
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
export declare const DefaultBasePubSubManagerOptions: BasePubSubManagerOptions;
export type PubSubManagerPublishOptions = BasePubSubManagerOptions;
export declare const DefaultPubSubManagerPublishOptions: PubSubManagerPublishOptions;
export type PubSubManagerListenerOptions = BasePubSubManagerOptions & EventDispatcherOptions;
export type PubSubManagerListenerObject = PubSubManagerListenerOptions & EventDispatcherListenerObject & {
    /** the channel that added it (undefined: added on the manager) */
    channel?: PubSubChannel;
};
export declare const DefaultPubSubListenerOptions: PubSubManagerListenerOptions;
export declare function verifyBasePubSubManagerOptions(options: BasePubSubManagerOptions): void;
/** whether a publish with these options goes to the others in this page */
export declare function doesBasePubSubManagerOptionsIncludeLocal(options: BasePubSubManagerOptions): boolean;
export declare function verifyPubSubManagerEventTypeLength(type: string): void;
export declare function doesBasePubSubManagerOptionsIncludePeer(options: BasePubSubManagerOptions, peer: PubSubPeer): boolean;
export interface PubSubManagerPeerSubscriptionGuardManagerArg {
    peer: PubSubPeer;
    type: string;
    data: DataView;
    sendingPeer?: PubSubPeer;
}
declare class PubSubManager {
    #private;
    get addEventListener(): <T extends "*" | "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<PubSubManager, "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished", PubSubManagerEventMessages, T>) => void, options?: EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<PubSubManager, "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished", PubSubManagerEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("../utils/EventDispatcher.ts").ListenerEvent<PubSubManager, "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished", PubSubManagerEventMessages, T>>;
    get removeEventListeners(): <T extends "*" | "peerConnected" | "peerNotConnected" | "subscribed" | "unsubscribed" | "peerSubscribed" | "peerUnsubscribed" | "published" | "peerPublished">(type: T) => void;
    get removeAllEventListeners(): () => void;
    static readonly shared: PubSubManager;
    protected _init(): void;
    get peers(): PubSubPeer[];
    /**
     * Listen for a type from peers (other windows, iframes, the parent page, servers) and from this page's channels.
     * Never from the manager's own publish: like everyone here, the manager doesn't hear itself
     */
    subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions): void;
    /** @internal (a channel's subscribe) */
    _subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions, channel?: PubSubChannel): void;
    /** removes a listener added with subscribe (a channel's are removed with its own unsubscribe or close) */
    unsubscribe(type: string, listener: PubSubListener): void;
    /** @internal (a channel's unsubscribe) */
    _unsubscribe(type: string, listener: PubSubListener, channel?: PubSubChannel): void;
    /**
     * Send a type to every peer that subscribed to it, and to this page's channels (a moment later, as messages from
     * peers arrive). Not to the manager's own listeners: nobody hears itself. Returns the peers it was sent to
     */
    publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions): PubSubPeer[];
    /** @internal (a channel's publish: its own listeners don't get it) */
    _publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions, channel?: PubSubChannel): PubSubPeer[];
    /** the channels that are open */
    get channels(): PubSubChannel[];
    /**
     * Optional: a module's own handle, so it can talk to the rest of this page too. Everyone hears everyone else and
     * nobody hears itself: its listeners get messages from peers, other channels and the manager's publish, and what it
     * publishes goes to peers, other channels and the manager's listeners, never back to itself. close() removes all of
     * its listeners. Each call gives a new channel
     */
    createChannel(): PubSubChannel;
    /** @internal (PubSubChannel.close) */
    _closeChannel(channel: PubSubChannel): void;
    private _parsePeerMessage;
    peerSubscriptionGuardManager: GuardManager<[PubSubManagerPeerSubscriptionGuardManagerArg]>;
}
/**
 * A module's own handle on the PubSubManager (PubSubManager.createChannel): same types, peers and options, plus the
 * other modules in this page. What it publishes never comes back to its own listeners, and close() removes all of them
 */
export declare class PubSubChannel {
    #private;
    constructor(manager: PubSubManager);
    get isClosed(): boolean;
    /** listen for a type: from peers, other channels and the manager's publish (not from this channel's own publish) */
    subscribe(type: string, listener: PubSubListener, options?: PubSubManagerListenerOptions): void;
    unsubscribe(type: string, listener: PubSubListener): void;
    /** send a type to peers that subscribed, the other channels and the manager's listeners (not this channel's own) */
    publish(type: string, data: DataView | ArrayBuffer, options?: PubSubManagerPublishOptions): PubSubPeer[];
    /** removes all of this channel's listeners: it can't be used after */
    close(): void;
}
declare const _default: PubSubManager;
export default _default;
