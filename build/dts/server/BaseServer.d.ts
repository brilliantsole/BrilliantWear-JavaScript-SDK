import { EventDispatcherTypes } from "../utils/EventDispatcher.ts";
import { DeviceMessage } from "./ServerUtils.ts";
import Device from "../Device.ts";
import BaseScanner from "../scanner/BaseScanner.ts";
export declare const ServerTypes: readonly ["window", "webSocket", "udp", "broadcast"];
export type ServerType = (typeof ServerTypes)[number];
/**
 * The largest message (in bytes) sent to/from a client of each server type.
 * - window, broadcast: postMessage has no real limit and copies at memory speed, so this is as big as our messages
 *   allow: lengths are 2 bytes (65535 max) and messages are nested (a file block in a device message in a server
 *   message), so it leaves room for their headers. Bigger means fewer round trips (eg 2 blocks for a 100 KB file
 *   instead of 20)
 * - udp: under a network packet (~1500 bytes), so a message is never fragmented (losing one fragment loses it all)
 * - webSocket: small, so one big message doesn't hold up the ones behind it (eg sensor data) on a slow network
 */
export declare const serverMtus: Record<ServerType, number>;
export interface BaseServerClient {
    readonly type: ServerType;
}
export declare const ServerEventTypes: readonly ["clientConnected", "clientNotConnected"];
export type ServerEventType = (typeof ServerEventTypes)[number];
export interface BaseServerEventMessages<ServerClient extends BaseServerClient> {
    clientConnected: {
        client: ServerClient;
    };
    clientNotConnected: {
        client: ServerClient;
    };
}
export type BaseServerEventDispatcherTypes<ServerClient extends BaseServerClient> = EventDispatcherTypes<BaseServer<ServerClient>, ServerEventType, BaseServerEventMessages<ServerClient>>;
export type BaseServerEvent<ServerClient extends BaseServerClient> = BaseServerEventDispatcherTypes<ServerClient>["Event"];
export type BaseServerEventMap<ServerClient extends BaseServerClient> = BaseServerEventDispatcherTypes<ServerClient>["EventMap"];
export type BaseServerEventListenerMap<ServerClient extends BaseServerClient> = BaseServerEventDispatcherTypes<ServerClient>["EventListenerMap"];
export type BaseServerEventDispatcher<ServerClient extends BaseServerClient> = BaseServerEventDispatcherTypes<ServerClient>["EventDispatcher"];
export type BoundBaseServerEventListeners<ServerClient extends BaseServerClient> = BaseServerEventDispatcherTypes<ServerClient>["BoundEventListeners"];
export interface BaseServerClientContext<ServerClient extends BaseServerClient> {
    client: ServerClient;
    responseMessages: (ArrayBuffer | undefined)[];
    localBroadcastMessages: (ArrayBuffer | undefined)[];
    broadcastMessages: (ArrayBuffer | undefined)[];
}
export interface BaseServerClientDeviceContext<ServerClient extends BaseServerClient> {
    client: ServerClient;
    deviceMessages: DeviceMessage[];
    broadcastDeviceMessages: DeviceMessage[];
    device: Device;
}
export interface BaseServerClientMetaData {
    sent?: boolean;
    initiated?: boolean;
    bytesTransferred: number;
}
declare abstract class BaseServer<ServerClient extends BaseServerClient> {
    #private;
    get scanner(): BaseScanner;
    set scanner(newScanner: BaseScanner);
    static type: ServerType;
    abstract readonly type: ServerType;
    protected get baseConstructor(): typeof BaseServer;
    static get clientMtu(): number;
    get clientMtu(): number;
    get addEventListener(): <T extends "*" | "clientNotConnected" | "clientConnected">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<BaseServer<ServerClient>, "clientNotConnected" | "clientConnected", BaseServerEventMessages<ServerClient>, T>) => void, options?: import("../index.ts").EventDispatcherOptions) => void;
    protected get dispatchEvent(): <T extends "clientNotConnected" | "clientConnected">(type: T, message: BaseServerEventMessages<ServerClient>[T]) => void;
    get removeEventListener(): <T extends "*" | "clientNotConnected" | "clientConnected">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<BaseServer<ServerClient>, "clientNotConnected" | "clientConnected", BaseServerEventMessages<ServerClient>, T>) => void) => void;
    get waitForEvent(): <T extends "clientNotConnected" | "clientConnected">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("../utils/EventDispatcher.ts").ListenerEvent<BaseServer<ServerClient>, "clientNotConnected" | "clientConnected", BaseServerEventMessages<ServerClient>, T>>;
    private static OnServer;
    constructor();
    clients: ServerClient[];
    static get ClearSensorConfigurationsWhenNoClients(): boolean;
    static set ClearSensorConfigurationsWhenNoClients(newValue: boolean);
    get clearSensorConfigurationsWhenNoClients(): boolean;
    set clearSensorConfigurationsWhenNoClients(newValue: boolean);
    protected _onClientConnected(client: ServerClient): void;
    protected _onClientNotConnected(client: ServerClient): void;
    _sendToClient(client: ServerClient, arrayBuffer: ArrayBuffer, isWrapped?: boolean): boolean;
    protected _onSendToClient(client: ServerClient): void;
    broadcast(arrayBuffer: ArrayBuffer, clients?: ServerClient[], excludeClients?: ServerClient[], isWrapped?: boolean): void;
    protected parseClientMessage(client: ServerClient, dataView: DataView<ArrayBuffer>): BaseServerClientContext<BaseServerClient> | undefined;
    protected sendClientContext(clientContext: BaseServerClientContext<ServerClient>): void;
}
export default BaseServer;
