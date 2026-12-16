import { SensorType } from "./SensorDataManager.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import Device, { SendMessagesCallback } from "../Device.ts";
export type SensorConfiguration = {
    [sensorType in SensorType]?: number;
};
export declare const MaxSensorRate: number;
export declare const SensorRateStep = 5;
export declare const SensorConfigurationMessageTypes: readonly ["getSensorConfiguration", "setSensorConfiguration"];
export type SensorConfigurationMessageType = (typeof SensorConfigurationMessageTypes)[number];
export declare const SensorConfigurationEventTypes: readonly ["getSensorConfiguration", "setSensorConfiguration"];
export type SensorConfigurationEventType = (typeof SensorConfigurationEventTypes)[number];
export interface SensorConfigurationEventMessages {
    getSensorConfiguration: {
        sensorConfiguration: SensorConfiguration;
    };
}
export type SensorConfigurationEventDispatcher = EventDispatcher<Device, SensorConfigurationEventType, SensorConfigurationEventMessages>;
export type SendSensorConfigurationMessagesCallback = SendMessagesCallback<SensorConfigurationMessageType>;
export declare function parseSensorConfiguration(dataView: DataView<ArrayBuffer>, callback?: (sensorType: SensorType, sensorRate: number, context?: any) => boolean, context?: any): SensorConfiguration;
export declare function assertValidSensorRate(sensorRate: number): void;
export declare function serializeSensorConfiguration(sensorConfiguration: SensorConfiguration, availableSensorTypes?: SensorType[]): DataView<ArrayBuffer>;
declare class SensorConfigurationManager {
    #private;
    constructor();
    sendMessages: SendSensorConfigurationMessagesCallback;
    eventDispatcher: SensorConfigurationEventDispatcher;
    get addEventListener(): <T extends "*" | "getSensorConfiguration" | "setSensorConfiguration">(type: T, listener: (event: import("../utils/EventDispatcher.ts").ListenerEvent<Device, "getSensorConfiguration" | "setSensorConfiguration", SensorConfigurationEventMessages, T>) => void, options?: import("../utils/EventDispatcher.ts").EventDispatcherOptions) => void;
    get waitForEvent(): <T extends "getSensorConfiguration" | "setSensorConfiguration">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("../utils/EventDispatcher.ts").ListenerEvent<Device, "getSensorConfiguration" | "setSensorConfiguration", SensorConfigurationEventMessages, T>>;
    get availableSensorTypes(): ("pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "barometer" | "buttons" | "touches" | "switches" | "camera" | "microphone" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps")[];
    hasSensorType(sensorType: SensorType): boolean;
    hasSensorTypes(sensorTypes: SensorType[]): boolean;
    get configuration(): SensorConfiguration;
    clear(): void;
    setConfiguration(newSensorConfiguration: SensorConfiguration, clearRest?: boolean, sendImmediately?: boolean): Promise<void>;
    toggleSensor(sensorType: SensorType, sensorRate: number, clearRest?: boolean, sendImmediately?: boolean): Promise<void>;
    static get ZeroSensorConfiguration(): SensorConfiguration;
    get zeroSensorConfiguration(): SensorConfiguration;
    clearSensorConfiguration(): Promise<void>;
    parseMessage(messageType: SensorConfigurationMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
}
export default SensorConfigurationManager;
