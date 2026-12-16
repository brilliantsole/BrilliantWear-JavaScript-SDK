import { DfuMessageType, DfuMessageTypes, DfuTransport, DfuType, FirmwareUpdateType } from "../firmware/dfu/DfuTypes.ts";
export declare const ConnectionTypes: readonly ["none", "bluetooth", "client", "webSocket", "udp"];
export type ConnectionType = (typeof ConnectionTypes)[number];
export declare const ClientConnectionTypes: readonly ["bluetooth", "webSocket", "udp"];
export type ClientConnectionType = (typeof ClientConnectionTypes)[number];
interface BaseConnectOptions {
    type?: ConnectionType;
}
export interface BluetoothConnectOptions extends BaseConnectOptions {
    type: "bluetooth";
}
interface BaseWifiConnectOptions extends BaseConnectOptions {
    ipAddress: string;
}
export interface ClientConnectOptions extends BaseConnectOptions {
    type: "client";
    subType?: ClientConnectionType;
}
export interface WebSocketConnectOptions extends BaseWifiConnectOptions {
    type: "webSocket";
    isWifiSecure?: boolean;
}
export interface UDPConnectOptions extends BaseWifiConnectOptions {
    type: "udp";
    receivePort?: number;
}
export type ConnectOptions = {
    reconnect?: boolean;
    signal?: AbortSignal;
    useAvailableDevice?: boolean;
} & (BluetoothConnectOptions | WebSocketConnectOptions | UDPConnectOptions | ClientConnectOptions);
export type ConnectionManagerConnectOptions = ConnectOptions;
export declare const ConnectionStatuses: readonly ["notConnected", "connecting", "connected", "disconnecting"];
export type ConnectionStatus = (typeof ConnectionStatuses)[number];
export declare const ConnectionEventTypes: readonly ["notConnected", "connecting", "connected", "disconnecting", "connectionStatus", "isConnected"];
export type ConnectionEventType = (typeof ConnectionEventTypes)[number];
export interface ConnectionStatusEventMessages {
    notConnected: any;
    connecting: any;
    connected: any;
    disconnecting: any;
    connectionStatus: {
        connectionStatus: ConnectionStatus;
    };
    isConnected: {
        isConnected: boolean;
    };
}
export interface TxMessage {
    type: TxRxMessageType;
    data?: ArrayBuffer;
}
export declare const TxRxMessageTypes: readonly ["isCharging", "getBatteryCurrent", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "getSensorConfiguration", "setSensorConfiguration", "getPressurePositions", "getSensorScalars", "sensorData", "getVibrationLocations", "triggerVibration", "getFileTypes", "maxFileLength", "getFileType", "setFileType", "getFileLength", "setFileLength", "getFileChecksum", "setFileChecksum", "setFileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "getTfliteName", "setTfliteName", "getTfliteTask", "setTfliteTask", "getTfliteSampleRate", "setTfliteSampleRate", "getTfliteSensorTypes", "setTfliteSensorTypes", "tfliteIsReady", "getTfliteCaptureDelay", "setTfliteCaptureDelay", "getTfliteThreshold", "setTfliteThreshold", "getTfliteInferencingEnabled", "setTfliteInferencingEnabled", "tfliteInference", "isWifiAvailable", "getWifiSSID", "setWifiSSID", "getWifiPassword", "setWifiPassword", "getWifiConnectionEnabled", "setWifiConnectionEnabled", "isWifiConnected", "ipAddress", "isWifiSecure", "cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "isDisplayAvailable", "displayStatus", "displayInformation", "displayCommand", "getDisplayBrightness", "setDisplayBrightness", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "getSensorCounts", "getLedInformation", "setLeds", "clearLeds", "trackpadsInformation"];
export type TxRxMessageType = (typeof TxRxMessageTypes)[number];
export declare const SMPMessageTypes: readonly ["smp"];
export type SMPMessageType = (typeof SMPMessageTypes)[number];
export { DfuMessageTypes };
export type { DfuMessageType };
export declare const BatteryLevelMessageTypes: readonly ["batteryLevel"];
export type BatteryLevelMessageType = (typeof BatteryLevelMessageTypes)[number];
export declare const MetaConnectionMessageTypes: readonly ["rx", "tx"];
export type MetaConnectionMessageType = (typeof MetaConnectionMessageTypes)[number];
export declare const ConnectionMessageTypes: readonly ["batteryLevel", "manufacturerName", "modelNumber", "hardwareRevision", "firmwareRevision", "softwareRevision", "pnpId", "serialNumber", "rx", "tx", "isCharging", "getBatteryCurrent", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime", "getSensorConfiguration", "setSensorConfiguration", "getPressurePositions", "getSensorScalars", "sensorData", "getVibrationLocations", "triggerVibration", "getFileTypes", "maxFileLength", "getFileType", "setFileType", "getFileLength", "setFileLength", "getFileChecksum", "setFileChecksum", "setFileTransferCommand", "fileTransferStatus", "getFileBlock", "setFileBlock", "fileBytesTransferred", "getTfliteName", "setTfliteName", "getTfliteTask", "setTfliteTask", "getTfliteSampleRate", "setTfliteSampleRate", "getTfliteSensorTypes", "setTfliteSensorTypes", "tfliteIsReady", "getTfliteCaptureDelay", "setTfliteCaptureDelay", "getTfliteThreshold", "setTfliteThreshold", "getTfliteInferencingEnabled", "setTfliteInferencingEnabled", "tfliteInference", "isWifiAvailable", "getWifiSSID", "setWifiSSID", "getWifiPassword", "setWifiPassword", "getWifiConnectionEnabled", "setWifiConnectionEnabled", "isWifiConnected", "ipAddress", "isWifiSecure", "cameraStatus", "cameraCommand", "getCameraConfiguration", "setCameraConfiguration", "cameraData", "microphoneStatus", "microphoneCommand", "getMicrophoneConfiguration", "setMicrophoneConfiguration", "microphoneData", "isDisplayAvailable", "displayStatus", "displayInformation", "displayCommand", "getDisplayBrightness", "setDisplayBrightness", "displayContextCommands", "displayReady", "getDisplaySpriteSheetName", "setDisplaySpriteSheetName", "displaySpriteSheetIndex", "getSensorCounts", "getLedInformation", "setLeds", "clearLeds", "trackpadsInformation", "smp", "dfuButtonless", "legacyDfuControl", "legacyDfuVersion"];
export type ConnectionMessageType = (typeof ConnectionMessageTypes)[number];
export type ConnectionStatusCallback = (status: ConnectionStatus) => void;
export type MessageReceivedCallback = (messageType: ConnectionMessageType, dataView: DataView<ArrayBuffer>) => void;
export type MessagesReceivedCallback = () => void;
export type MessageSentCallback = (message: TxMessage, indirectly?: boolean) => void;
export type MessagesSentCallback = (messages: TxMessage[], indirectly?: boolean) => void;
declare abstract class BaseConnectionManager {
    #private;
    abstract get bluetoothId(): string;
    onStatusUpdated?: ConnectionStatusCallback;
    onMessageReceived?: MessageReceivedCallback;
    onMessagesReceived?: MessagesReceivedCallback;
    onMessageSent?: MessageSentCallback;
    onMessagesSent?: MessagesSentCallback;
    protected get baseConstructor(): typeof BaseConnectionManager;
    constructor();
    /** how this connection can update the device's firmware (empty if it can't) */
    get firmwareUpdateTypes(): FirmwareUpdateType[];
    get canUpdateFirmware(): boolean;
    /**
     * a connection to the device's bootloader, once the app has rebooted into it.
     * In the browser, call its requestDevice() from a user gesture
     */
    createDfuTransport(type: DfuType): DfuTransport | undefined;
    static type: ConnectionType;
    abstract readonly type: ConnectionType;
    get status(): "notConnected" | "connecting" | "connected" | "disconnecting";
    protected set status(newConnectionStatus: "notConnected" | "connecting" | "connected" | "disconnecting");
    get isConnected(): boolean;
    get isAvailable(): boolean;
    /** @throws {Error} if connected */
    protected assertIsNotConnected(): void;
    /** @throws {Error} if not connected */
    protected assertIsConnected(): void;
    /** @throws {Error} if not connected or is disconnecting */
    assertIsConnectedAndNotDisconnecting(): void;
    private _signal?;
    protected _checkSignalIfAborted(disconnectIfAborted?: boolean): boolean;
    protected _useAvailableDevce?: Boolean;
    connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
    get canReconnect(): boolean;
    reconnect(): Promise<boolean>;
    disconnect(): Promise<boolean>;
    sendSmpMessage(data: ArrayBuffer): Promise<void>;
    sendDfuMessage(messageType: DfuMessageType, data: ArrayBuffer): Promise<void>;
    sendTxMessages(messages: TxMessage[] | undefined, sendImmediately?: boolean, indirectly?: boolean): Promise<void>;
    protected defaultMtu: number;
    mtu?: number;
    sendTxData(data: ArrayBuffer): Promise<void>;
    protected parseRxMessage(dataView: DataView<ArrayBuffer>): void;
    clear(): void;
    remove(): void;
}
export default BaseConnectionManager;
