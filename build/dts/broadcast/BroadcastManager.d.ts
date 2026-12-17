import { EventDispatcherTypes } from "../utils/EventDispatcher.ts";
export declare const broadcastManagerMessageKey = "BrilliantWear";
/** pages only talk to pages using the same protocol version */
export declare const broadcastManagerProtocolVersion = 1;
export declare const BroadcastManagerMessageKinds: readonly ["hello", "welcome", "server", "data", "goodbye"];
export type BroadcastManagerMessageKind = (typeof BroadcastManagerMessageKinds)[number];
export declare const BroadcastRoles: readonly ["none", "server", "client"];
export type BroadcastRole = (typeof BroadcastRoles)[number];
export declare const BroadcastManagerConnectionStatuses: readonly ["notConnected", "connecting", "connected"];
export type BroadcastManagerConnectionStatus = (typeof BroadcastManagerConnectionStatuses)[number];
/** a client page, as the server sees it */
export interface BroadcastManagerClient {
    type: "broadcast";
    /** the client page's id */
    id: string;
}
export declare const BroadcastManagerEventTypes: readonly ["role", "connectionStatus", "isConnected", "clientConnected", "clientNotConnected", "clientMessage", "serverMessage"];
export type BroadcastManagerEventType = (typeof BroadcastManagerEventTypes)[number];
interface BroadcastManagerEventMessages {
    role: {
        role: BroadcastRole;
        previousRole: BroadcastRole;
    };
    connectionStatus: {
        connectionStatus: BroadcastManagerConnectionStatus;
    };
    isConnected: {
        isConnected: boolean;
    };
    clientConnected: {
        client: BroadcastManagerClient;
    };
    clientNotConnected: {
        client: BroadcastManagerClient;
    };
    clientMessage: {
        client: BroadcastManagerClient;
        dataView: DataView<ArrayBuffer>;
    };
    serverMessage: {
        dataView: DataView<ArrayBuffer>;
    };
}
export type BroadcastManagerEventDispatcherTypes = EventDispatcherTypes<BroadcastManager, BroadcastManagerEventType, BroadcastManagerEventMessages>;
export type BroadcastManagerEvent = BroadcastManagerEventDispatcherTypes["Event"];
export type BroadcastManagerEventMap = BroadcastManagerEventDispatcherTypes["EventMap"];
export type BroadcastManagerEventListenerMap = BroadcastManagerEventDispatcherTypes["EventListenerMap"];
export type BroadcastManagerEventDispatcher = BroadcastManagerEventDispatcherTypes["EventDispatcher"];
export type BoundBroadcastManagerEventListeners = BroadcastManagerEventDispatcherTypes["BoundEventListeners"];
declare class BroadcastManager {
    #private;
    static readonly shared: BroadcastManager;
    get addEventListener(): <T extends "*" | "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<BroadcastManager, "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage", BroadcastManagerEventMessages, T>) => void, options?: import("../utils/EventDispatcher.ts").EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<BroadcastManager, "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage", BroadcastManagerEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("../utils/EventDispatcher.ts").ListenerEvent<BroadcastManager, "isConnected" | "connectionStatus" | "clientNotConnected" | "clientConnected" | "serverMessage" | "role" | "clientMessage", BroadcastManagerEventMessages, T>>;
    /** join other pages automatically when the SDK loads (off by default: call start() to join) */
    autoStart: boolean;
    /** when the server page goes away, another page takes over as the server (off by default: its clients just disconnect) */
    takeOver: boolean;
    /** join in iframes too (by default they don't: their parent page serves them, through the window client) */
    joinInIframes: boolean;
    /** a page that takes over as the server reconnects to the devices the old server had (if the browser allows: see DeviceManager.getDevices()) */
    reconnectDevicesOnTakeOver: boolean;
    /** BroadcastChannel and Web Locks (secure contexts: https or localhost) */
    get isSupported(): boolean;
    constructor();
    /** this page's id */
    readonly id: string;
    get role(): "none" | "client" | "server";
    get isServer(): boolean;
    get isClient(): boolean;
    get serverId(): string | undefined;
    get isStarted(): boolean;
    /** joins the other pages: as their server if there's none, else as a client */
    start(): Promise<void>;
    /** leaves the other pages (a server page's clients then go to the next server, if they take over) */
    stop(): void;
    get clients(): BroadcastManagerClient[];
    /** (as the server) sends a wrapped message to a client */
    sendToClient(client: BroadcastManagerClient, arrayBuffer: ArrayBuffer): boolean;
    get connectionStatus(): "notConnected" | "connecting" | "connected";
    get isConnected(): boolean;
    /** how often a client that isn't connected yet says hello again (eg the server page is busy loading) */
    helloInterval: number;
    /** (as a client) sends a wrapped message to the server */
    sendToServer(arrayBuffer: ArrayBuffer): boolean;
}
export type { BroadcastManager };
declare const _default: BroadcastManager;
export default _default;
