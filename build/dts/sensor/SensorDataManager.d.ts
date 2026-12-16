import { Euler } from "../utils/MathUtils.ts";
import PressureSensorDataManager, { PressureDataEventMessages, PressureSensorEventMessages } from "./pressure/PressureSensorDataManager.ts";
import MotionSensorDataManager, { MotionSensorDataEventMessages } from "./motion/MotionSensorDataManager.ts";
import PpgSensorDataManager, { PpgSensorDataEventMessages } from "./ppg/PpgSensorDataManager.ts";
import BarometerSensorDataManager, { BarometerSensorDataEventMessages } from "./barometer/BarometerSensorDataManager.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import ButtonSensorDataManager, { ButtonSensorDataEventMessages, ButtonSensorEventMessages } from "./button/ButtonSensorDataManager.ts";
import TouchSensorDataManager, { TouchSensorDataEventMessages, TouchSensorEventMessages } from "./touch/TouchSensorDataManager.ts";
import SwitchSensorDataManager, { SwitchSensorDataEventMessages, SwitchSensorEventMessages } from "./switch/SwitchSensorDataManager.ts";
import Device from "../Device.ts";
import { AddKeysAsPropertyToInterface, ExtendInterfaceValues, ValueOf } from "../utils/TypeScriptUtils.ts";
import LightSensorDataManager, { LightSensorDataEventMessages } from "./light/LightSensorDataManager.ts";
import TemperatureSensorDataManager, { TemperatureSensorDataEventMessages } from "./temperature/TemperatureSensorDataManager.ts";
import TrackpadSensorDataManager, { TrackpadMessageType, TrackpadSensorDataEventMessages, TrackpadSensorEventMessages } from "./trackpad/TrackpadSensorDataManager.ts";
export declare const SensorTypes: readonly ["pressure", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation", "activity", "stepCounter", "stepDetector", "deviceOrientation", "tapDetector", "barometer", "camera", "microphone", "buttons", "touches", "light", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "temperature", "switches", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgIsWearing", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion", "gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer"];
export type SensorType = (typeof SensorTypes)[number];
export declare const ContinuousSensorTypes: readonly ["pressure", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation", "barometer", "light", "temperature", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion", "gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer"];
export type ContinuousSensorType = (typeof ContinuousSensorTypes)[number];
export declare const CountableSensorTypes: readonly ["buttons", "touches", "ppgGreen", "ppgRed", "ppgIr", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion"];
export type CountableSensorType = (typeof CountableSensorTypes)[number];
export declare const SensorDataMessageTypes: readonly ["getPressurePositions", "getSensorScalars", "sensorData"];
export type SensorDataMessageType = (typeof SensorDataMessageTypes)[number];
export declare const RequiredPressureMessageTypes: SensorDataMessageType[];
export declare const SensorDataEventTypes: readonly ["getPressurePositions", "getSensorScalars", "sensorData", "pressure", "acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation", "activity", "stepCounter", "stepDetector", "deviceOrientation", "tapDetector", "barometer", "camera", "microphone", "buttons", "touches", "light", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "temperature", "switches", "ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgIsWearing", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion", "gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer", "pressureAutoRangeEnabled", "pressureAutoRangeDisabled", "pressureAutoRange", "pressureMotionAutoRangeEnabled", "pressureMotionAutoRangeDisabled", "pressureMotionAutoRange", "isRecordingPressureCalibrationData", "pressureCalibrationDataRecordStart", "pressureCalibrationDataRecordStop", "pressureCalibrationDataRecordingProgress", "isTrainingPressureCalibration", "pressureCalibrationTrainStart", "pressureCalibrationTrainEnd", "pressureCalibrationTrainProgress", "calibratedPressureModel", "numberOfButtons", "button", "buttonDown", "buttonUp", "numberOfTouches", "touch", "touchDown", "touchUp", "trackpadBitmaps", "trackpadTouches", "trackpadTouchMovements", "trackpadTouchPositions", "trackpadGestures", "trackpadTouchStrengths", "trackpadTouchAreas", "trackpadHeatmaps", "trackpadsInformation", "trackpadInformation", "trackpadBitmap", "trackpadTouch", "trackpadTouchMovement", "trackpadTouchPosition", "trackpadGesture", "trackpadTouchStrength", "trackpadTouchArea", "trackpadHeatmap", "trackpadTouchDown", "trackpadTouchUp", "trackpadTap", "trackpadSwipe", "trackpadSwipeLeft", "trackpadSwipeRight", "trackpadSwipeUp", "trackpadSwipeDown", "numberOfSwitches", "switch", "switchDown", "switchUp", "ppgWearing", "ppgNotWearing"];
export type SensorDataEventType = (typeof SensorDataEventTypes)[number];
export interface BaseSensorDataEventMessage {
    timestamp: number;
    isLast: boolean;
}
export type BaseSensorDataEventMessages = BarometerSensorDataEventMessages & MotionSensorDataEventMessages & PressureDataEventMessages & ButtonSensorDataEventMessages & TouchSensorDataEventMessages & LightSensorDataEventMessages & TrackpadSensorDataEventMessages & TemperatureSensorDataEventMessages & SwitchSensorDataEventMessages & PpgSensorDataEventMessages;
type _SensorDataEventMessages = ExtendInterfaceValues<AddKeysAsPropertyToInterface<BaseSensorDataEventMessages, "sensorType">, BaseSensorDataEventMessage>;
export type SensorDataEventMessage = ValueOf<_SensorDataEventMessages>;
interface AnySensorDataEventMessages {
    sensorData: SensorDataEventMessage;
    isLast: boolean;
}
export type SensorDataEventMessages = (_SensorDataEventMessages & AnySensorDataEventMessages) & PressureSensorEventMessages & ButtonSensorEventMessages & TouchSensorEventMessages & TrackpadSensorEventMessages & TemperatureSensorDataEventMessages & SwitchSensorEventMessages & PpgSensorDataEventMessages;
export type SensorDataEventDispatcher = EventDispatcher<Device, SensorDataEventType, SensorDataEventMessages>;
export type SensorDataParseContext = {
    timestamp: number;
    euler?: Euler;
    messages: {
        [T in keyof _SensorDataEventMessages]: {
            sensorType: T;
            message: _SensorDataEventMessages[T];
            dataView?: DataView<ArrayBuffer>;
        };
    }[keyof _SensorDataEventMessages][];
};
export declare const SensorMetaDataMessageTypes: readonly ["getSensorCounts"];
export type SensorMetaDataMessageType = (typeof SensorMetaDataMessageTypes)[number];
export declare const RequiredSensorMetaDataMessageTypes: SensorMetaDataMessageType[];
export declare const SensorMetaDataEventTypes: readonly ["getSensorCounts"];
export type SensorMetaDataEventType = (typeof SensorMetaDataEventTypes)[number];
export interface SensorMetaDataEventMessages {
}
export type SensorMetaDataEventDispatcher = EventDispatcher<Device, SensorMetaDataEventType, SensorMetaDataEventMessages>;
export declare function parseSensorData(dataView: DataView<ArrayBuffer>, callback: (sensorType: SensorType, dataView: DataView<ArrayBuffer>, context: SensorDataParseContext, isLast?: boolean) => void): SensorDataParseContext;
declare class SensorDataManager {
    #private;
    constructor();
    pressureSensorDataManager: PressureSensorDataManager;
    motionSensorDataManager: MotionSensorDataManager;
    barometerSensorDataManager: BarometerSensorDataManager;
    buttonSensorDataManager: ButtonSensorDataManager;
    touchSensorDataManager: TouchSensorDataManager;
    lightSensorDataManager: LightSensorDataManager;
    trackpadSensorDataManager: TrackpadSensorDataManager;
    temperatureSensorDataManager: TemperatureSensorDataManager;
    switchSensorDataManager: SwitchSensorDataManager;
    ppgSensorDataManager: PpgSensorDataManager;
    get scalars(): Map<"pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "barometer" | "buttons" | "touches" | "switches" | "camera" | "microphone" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps", number>;
    get counts(): Map<"pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "barometer" | "buttons" | "touches" | "switches" | "camera" | "microphone" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps", number>;
    static AssertValidSensorType(sensorType: SensorType): void;
    static AssertValidSensorTypeEnum(sensorTypeEnum: number): void;
    get eventDispatcher(): SensorDataEventDispatcher & SensorMetaDataEventDispatcher;
    set eventDispatcher(eventDispatcher: SensorDataEventDispatcher & SensorMetaDataEventDispatcher);
    get dispatchEvent(): (<T extends "pressureAutoRangeEnabled" | "pressureAutoRangeDisabled" | "pressureAutoRange" | "pressureMotionAutoRangeEnabled" | "pressureMotionAutoRangeDisabled" | "pressureMotionAutoRange" | "isRecordingPressureCalibrationData" | "pressureCalibrationDataRecordStart" | "pressureCalibrationDataRecordStop" | "pressureCalibrationDataRecordingProgress" | "isTrainingPressureCalibration" | "pressureCalibrationTrainStart" | "pressureCalibrationTrainEnd" | "pressureCalibrationTrainProgress" | "calibratedPressureModel" | "pressure" | "acceleration" | "gravity" | "linearAcceleration" | "gyroscope" | "magnetometer" | "gameRotation" | "rotation" | "orientation" | "activity" | "stepCounter" | "stepDetector" | "deviceOrientation" | "tapDetector" | "gameRotatedLinearAcceleration" | "rotatedLinearAcceleration" | "gameRotatedGyroscope" | "rotatedGyroscope" | "gameRotatedMagnetometer" | "rotatedMagnetometer" | "tiltCompensatedGameRotatedGyroscope" | "tiltCompensatedRotatedGyroscope" | "tiltCompensatedGameRotatedLinearAcceleration" | "tiltCompensatedRotatedLinearAcceleration" | "tiltCompensatedGameRotatedMagnetometer" | "tiltCompensatedRotatedMagnetometer" | "ppgGreen" | "ppgRed" | "ppgIr" | "ppgHeartRate" | "ppgPulseInterval" | "ppgSpo2" | "ppgSpo2R" | "ppgIsWearing" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion" | "ppgWearing" | "ppgNotWearing" | "barometer" | "buttons" | "numberOfButtons" | "button" | "buttonDown" | "buttonUp" | "touches" | "numberOfTouches" | "touch" | "touchDown" | "touchUp" | "switches" | "numberOfSwitches" | "switch" | "switchDown" | "switchUp" | "camera" | "microphone" | "light" | "temperature" | "trackpadBitmaps" | "trackpadTouches" | "trackpadTouchMovements" | "trackpadTouchPositions" | "trackpadGestures" | "trackpadTouchStrengths" | "trackpadTouchAreas" | "trackpadHeatmaps" | "trackpadsInformation" | "trackpadBitmap" | "trackpadTouch" | "trackpadTouchMovement" | "trackpadTouchPosition" | "trackpadGesture" | "trackpadTouchStrength" | "trackpadTouchArea" | "trackpadHeatmap" | "trackpadInformation" | "trackpadTouchDown" | "trackpadTouchUp" | "trackpadTap" | "trackpadSwipe" | "trackpadSwipeLeft" | "trackpadSwipeRight" | "trackpadSwipeUp" | "trackpadSwipeDown" | "getPressurePositions" | "getSensorScalars" | "sensorData">(type: T, message: SensorDataEventMessages[T]) => void) & (<T extends "getSensorCounts">(type: T, message: SensorMetaDataEventMessages[T]) => void);
    parseMessage(messageType: SensorDataMessageType | SensorMetaDataMessageType | TrackpadMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
    allSensorTypes: SensorType[];
    clear(): void;
}
export default SensorDataManager;
