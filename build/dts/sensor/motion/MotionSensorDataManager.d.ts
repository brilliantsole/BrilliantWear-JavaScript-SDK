export declare const MotionSensorTypes: readonly ["acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation", "activity", "stepCounter", "stepDetector", "deviceOrientation", "tapDetector"];
export type MotionSensorType = (typeof MotionSensorTypes)[number];
export declare const ContinuousMotionTypes: readonly ["acceleration", "gravity", "linearAcceleration", "gyroscope", "magnetometer", "gameRotation", "rotation", "orientation"];
export type ContinuousMotionType = (typeof ContinuousMotionTypes)[number];
export declare const MotionSensorTypes2: readonly ["gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer"];
export type MotionSensorType2 = (typeof MotionSensorTypes2)[number];
export declare const ContinuousMotionTypes2: readonly ["gameRotatedLinearAcceleration", "rotatedLinearAcceleration", "gameRotatedGyroscope", "rotatedGyroscope", "gameRotatedMagnetometer", "rotatedMagnetometer", "tiltCompensatedGameRotatedGyroscope", "tiltCompensatedRotatedGyroscope", "tiltCompensatedGameRotatedLinearAcceleration", "tiltCompensatedRotatedLinearAcceleration", "tiltCompensatedGameRotatedMagnetometer", "tiltCompensatedRotatedMagnetometer"];
export type ContinuousMotionType2 = (typeof ContinuousMotionTypes2)[number];
import { Vector3, Quaternion, Euler } from "../../utils/MathUtils.ts";
import { ValueOf } from "../../utils/TypeScriptUtils.ts";
export declare const Vector2Size: number;
export declare const Vector3Size: number;
export declare const QuaternionSize: number;
export declare const ActivityTypes: readonly ["still", "walking", "running", "bicycle", "vehicle", "tilting"];
export type ActivityType = (typeof ActivityTypes)[number];
export interface Activity {
    still: boolean;
    walking: boolean;
    running: boolean;
    bicycle: boolean;
    vehicle: boolean;
    tilting: boolean;
}
export declare const DeviceOrientations: readonly ["portraitUpright", "landscapeLeft", "portraitUpsideDown", "landscapeRight", "faceUp", "faceDown", "unknown"];
export type DeviceOrientation = (typeof DeviceOrientations)[number];
export interface MotionSensorDataEventMessages {
    acceleration: {
        acceleration: Vector3;
    };
    gravity: {
        gravity: Vector3;
    };
    linearAcceleration: {
        linearAcceleration: Vector3;
    };
    gyroscope: {
        gyroscope: Vector3;
    };
    magnetometer: {
        magnetometer: Vector3;
    };
    gameRotation: {
        gameRotation: Quaternion;
        gameRotationEuler: Euler;
    };
    rotation: {
        rotation: Quaternion;
        rotationEuler: Euler;
    };
    orientation: {
        orientation: Euler;
    };
    stepDetector: {
        stepDetector: Object;
    };
    stepCounter: {
        stepCounter: number;
    };
    activity: {
        activity: Activity;
    };
    deviceOrientation: {
        deviceOrientation: DeviceOrientation;
    };
    tapDetector: {
        tapDetector: Object;
    };
    gameRotatedLinearAcceleration: {
        gameRotatedLinearAcceleration: Vector3;
    };
    rotatedLinearAcceleration: {
        rotatedLinearAcceleration: Vector3;
    };
    gameRotatedGyroscope: {
        gameRotatedGyroscope: Vector3;
    };
    rotatedGyroscope: {
        rotatedGyroscope: Vector3;
    };
    gameRotatedMagnetometer: {
        gameRotatedMagnetometer: Vector3;
    };
    rotatedMagnetometer: {
        rotatedMagnetometer: Vector3;
    };
    tiltCompensatedGameRotatedGyroscope: {
        tiltCompensatedGameRotatedGyroscope: Vector3;
    };
    tiltCompensatedRotatedGyroscope: {
        tiltCompensatedRotatedGyroscope: Vector3;
    };
    tiltCompensatedGameRotatedLinearAcceleration: {
        tiltCompensatedGameRotatedLinearAcceleration: Vector3;
    };
    tiltCompensatedRotatedLinearAcceleration: {
        tiltCompensatedRotatedLinearAcceleration: Vector3;
    };
    tiltCompensatedGameRotatedMagnetometer: {
        tiltCompensatedGameRotatedMagnetometer: Vector3;
    };
    tiltCompensatedRotatedMagnetometer: {
        tiltCompensatedRotatedMagnetometer: Vector3;
    };
}
export type MotionSensorDataEventMessage = ValueOf<MotionSensorDataEventMessages>;
declare class MotionSensorDataManager {
    parseVector3(dataView: DataView<ArrayBuffer>, scalar: number): Vector3;
    parseQuaternion(dataView: DataView<ArrayBuffer>, scalar: number): Quaternion;
    quaternionToEuler(quaternion: Quaternion, absolute?: boolean): Euler;
    parseEuler(dataView: DataView<ArrayBuffer>, scalar: number, absolute?: boolean): Euler;
    parseStepCounter(dataView: DataView<ArrayBuffer>): number;
    parseActivity(dataView: DataView<ArrayBuffer>): Activity;
    parseDeviceOrientation(dataView: DataView<ArrayBuffer>): "portraitUpright" | "landscapeLeft" | "portraitUpsideDown" | "landscapeRight" | "faceUp" | "faceDown" | "unknown";
}
export default MotionSensorDataManager;
