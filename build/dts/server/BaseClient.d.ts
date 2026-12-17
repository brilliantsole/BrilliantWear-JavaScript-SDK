import { ClientDeviceMessage, ServerMessageOrMessageType } from "./ServerUtils.ts";
import { EventDispatcherTypes } from "../utils/EventDispatcher.ts";
import Device from "../Device.ts";
import { ScannerEventMessages } from "../scanner/BaseScanner.ts";
import { ClientConnectionType, ConnectionStatus } from "../connection/BaseConnectionManager.ts";
import { DiscoveredDevicesMap } from "../scanner/DiscoveredDevice.ts";
export declare const ClientTypes: readonly ["window", "webSocket", "udp", "broadcast"];
export type ClientType = (typeof ClientTypes)[number];
export declare const ClientConnectionStatuses: readonly ["notConnected", "connecting", "connected", "disconnecting"];
export type ClientConnectionStatus = (typeof ClientConnectionStatuses)[number];
export declare const ClientEventTypes: readonly ["notConnected", "connecting", "connected", "disconnecting", "connectionStatus", "isConnected", "isScanningAvailable", "isScanning", "discoveredDevice", "discoveredDeviceUpdate", "expiredDiscoveredDevice", "discoveredDevices", "scanningAvailable", "scanningNotAvailable", "scanning", "notScanning"];
export type ClientEventType = (typeof ClientEventTypes)[number];
interface ClientConnectionEventMessages {
    notConnected: any;
    connecting: any;
    connected: any;
    disconnecting: any;
    connectionStatus: {
        connectionStatus: ClientConnectionStatus;
    };
    isConnected: {
        isConnected: boolean;
    };
}
export type ClientEventMessages = ClientConnectionEventMessages & ScannerEventMessages;
export type ClientEventDispatcherTypes = EventDispatcherTypes<BaseClient, ClientEventType, ClientEventMessages>;
export type ClientEvent = ClientEventDispatcherTypes["Event"];
export type ClientEventMap = ClientEventDispatcherTypes["EventMap"];
export type ClientEventListenerMap = ClientEventDispatcherTypes["EventListenerMap"];
export type ClientEventDispatcher = ClientEventDispatcherTypes["EventDispatcher"];
export type BoundClientEventListeners = ClientEventDispatcherTypes["BoundEventListeners"];
export type ServerURL = string | URL;
export interface ClientContext {
    responseMessages: ServerMessageOrMessageType[];
}
declare abstract class BaseClient {
    #private;
    static type: ClientType;
    abstract readonly type: ClientType;
    protected get baseConstructor(): typeof BaseClient;
    private static OnClient;
    constructor();
    readonly isClient = true;
    static get clientMtu(): number;
    get clientMtu(): number;
    get devices(): {
        [bluetoothId: string]: Device;
    };
    get addEventListener(): <T extends "*" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<BaseClient, "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ClientEventMessages, T>) => void, options?: import("../utils/EventDispatcher.ts").EventDispatcherOptions) => void;
    get removeEventListener(): <T extends "*" | "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<BaseClient, "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ClientEventMessages, T>) => void) => void;
    get waitForEvent(): <T extends "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("../utils/EventDispatcher.ts").ListenerEvent<BaseClient, "isConnected" | "notConnected" | "connecting" | "connected" | "disconnecting" | "connectionStatus" | "isScanningAvailable" | "isScanning" | "discoveredDevice" | "discoveredDevices" | "expiredDiscoveredDevice" | "discoveredDeviceUpdate" | "scanning" | "notScanning" | "scanningAvailable" | "scanningNotAvailable", ClientEventMessages, T>>;
    abstract isConnected: boolean;
    protected assertConnection(): void;
    abstract isDisconnected: boolean;
    protected assertDisconnection(): void;
    abstract connect(): void;
    abstract disconnect(): void;
    abstract reconnect(): void;
    abstract toggleConnection(url?: ServerURL): void;
    private static _defaultReconnectOnDisconnection;
    static get DefaultReconnectOnDisconnection(): boolean;
    static set DefaultReconnectOnDisconnection(newDefaultReconnectOnDisconnection: boolean);
    protected get _isWaitingToReattemptConnection(): boolean;
    protected set _isWaitingToReattemptConnection(newIsWaitingToReattemptConnection: boolean);
    get isWaitingToReattemptConnection(): boolean;
    protected _reconnectOnDisconnection: boolean;
    get reconnectOnDisconnection(): boolean;
    set reconnectOnDisconnection(newReconnectOnDisconnection: boolean);
    abstract sendToServer(...messages: ServerMessageOrMessageType[]): void;
    get hasConnectedOnce(): boolean;
    protected get _connectionStatus(): "notConnected" | "connecting" | "connected" | "disconnecting";
    protected set _connectionStatus(newConnectionStatus: "notConnected" | "connecting" | "connected" | "disconnecting");
    get connectionStatus(): ConnectionStatus;
    static RequiredMessageTypes: ServerMessageOrMessageType[];
    protected _sendRequiredMessages(): void;
    protected parseMessage(dataView: DataView<ArrayBuffer>): void;
    get isScanningAvailable(): boolean;
    protected requestIsScanningAvailable(): void;
    get isScanning(): boolean;
    startScan(): void;
    stopScan(): void;
    toggleScan(): void;
    get discoveredDevices(): Readonly<DiscoveredDevicesMap>;
    requestDiscoveredDevices(): void;
    connectToDevice(bluetoothId: string, connectionType?: ClientConnectionType): Device;
    protected sendConnectToDeviceMessage(bluetoothId: string, connectionType?: ClientConnectionType): void;
    protected onConnectedBluetoothDeviceIds(bluetoothIds: string[]): Device[];
    disconnectFromDevice(bluetoothId: string): void;
    protected requestDisconnectionFromDevice(bluetoothId: string): Device;
    protected sendDisconnectFromDeviceMessage(bluetoothId: string): void;
    protected sendDeviceMessage(bluetoothId: string, ...messages: ClientDeviceMessage[]): void;
    protected sendRequiredDeviceInformationMessage(bluetoothId: string): void;
}
export default BaseClient;
