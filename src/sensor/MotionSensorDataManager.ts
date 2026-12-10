import { createConsole } from "../utils/Console.ts";
import { quaternionToEulerYXZ, radToDeg } from "../utils/MathUtils.ts";

const _console = createConsole("MotionSensorDataManager", { log: false });

export const MotionSensorTypes = [
  "acceleration",
  "gravity",
  "linearAcceleration",
  "gyroscope",
  "magnetometer",
  "gameRotation",
  "rotation",
  "orientation",
  "activity",
  "stepCounter",
  "stepDetector",
  "deviceOrientation",
  "tapDetector",
] as const;
export type MotionSensorType = (typeof MotionSensorTypes)[number];

export const ContinuousMotionTypes = [
  "acceleration",
  "gravity",
  "linearAcceleration",
  "gyroscope",
  "magnetometer",
  "gameRotation",
  "rotation",
  "orientation",
] as const satisfies readonly MotionSensorType[];
export type ContinuousMotionType = (typeof ContinuousMotionTypes)[number];

import { Vector3, Quaternion, Euler } from "../utils/MathUtils.ts";
import { ValueOf } from "../utils/TypeScriptUtils.ts";

export const Vector2Size = 2 * 2;
export const Vector3Size = 3 * 2;
export const QuaternionSize = 4 * 2;

export const ActivityTypes = [
  "still",
  "walking",
  "running",
  "bicycle",
  "vehicle",
  "tilting",
] as const;
export type ActivityType = (typeof ActivityTypes)[number];

export interface Activity {
  still: boolean;
  walking: boolean;
  running: boolean;
  bicycle: boolean;
  vehicle: boolean;
  tilting: boolean;
}

export const DeviceOrientations = [
  "portraitUpright",
  "landscapeLeft",
  "portraitUpsideDown",
  "landscapeRight",
  "faceUp",
  "faceDown",
  "unknown",
] as const;
export type DeviceOrientation = (typeof DeviceOrientations)[number];

export interface MotionSensorDataEventMessages {
  acceleration: { acceleration: Vector3 };
  gravity: { gravity: Vector3 };
  linearAcceleration: { linearAcceleration: Vector3 };
  gyroscope: { gyroscope: Vector3 };
  magnetometer: { magnetometer: Vector3 };
  gameRotation: { gameRotation: Quaternion; gameRotationEuler: Euler };
  rotation: { rotation: Quaternion; rotationEuler: Euler };
  orientation: { orientation: Euler };
  stepDetector: { stepDetector: Object };
  stepCounter: { stepCounter: number };
  activity: { activity: Activity };
  deviceOrientation: { deviceOrientation: DeviceOrientation };
  tapDetector: { tapDetector: Object };
}

export type MotionSensorDataEventMessage =
  ValueOf<MotionSensorDataEventMessages>;

class MotionSensorDataManager {
  parseVector3(dataView: DataView<ArrayBuffer>, scalar: number): Vector3 {
    let [x, y, z] = [
      dataView.getInt16(0, true),
      dataView.getInt16(2, true),
      dataView.getInt16(4, true),
    ].map((value) => value * scalar);

    const vector: Vector3 = { x, y, z };

    _console.log({ vector });
    return vector;
  }

  parseQuaternion(dataView: DataView<ArrayBuffer>, scalar: number): Quaternion {
    let [x, y, z, w] = [
      dataView.getInt16(0, true),
      dataView.getInt16(2, true),
      dataView.getInt16(4, true),
      dataView.getInt16(6, true),
    ].map((value) => value * scalar);

    const quaternion: Quaternion = { x, y, z, w };

    _console.log({ quaternion });
    return quaternion;
  }
  quaternionToEuler(quaternion: Quaternion, absolute?: boolean): Euler {
    const { heading, pitch, roll } = quaternionToEulerYXZ(quaternion);
    return {
      heading: radToDeg(heading),
      pitch: radToDeg(pitch),
      roll: radToDeg(roll),
      absolute,
    };
  }

  parseEuler(
    dataView: DataView<ArrayBuffer>,
    scalar: number,
    absolute?: boolean,
  ): Euler {
    let [heading, pitch, roll] = [
      dataView.getInt16(0, true),
      dataView.getInt16(2, true),
      dataView.getInt16(4, true),
    ].map((value) => value * scalar);

    pitch *= -1;
    heading *= -1;
    if (heading < -180) {
      heading += 360;
    }

    const euler: Euler = { heading, pitch, roll, absolute };

    _console.log({ euler });
    return euler;
  }

  parseStepCounter(dataView: DataView<ArrayBuffer>) {
    _console.log("parseStepCounter", dataView);
    const stepCount = dataView.getUint32(0, true);
    _console.log({ stepCount });
    return stepCount;
  }

  parseActivity(dataView: DataView<ArrayBuffer>) {
    _console.log("parseActivity", dataView);
    const activity: Partial<Activity> = {};

    const activityBitfield = dataView.getUint8(0);
    _console.log("activityBitfield", activityBitfield.toString(2));
    ActivityTypes.forEach((activityType, index) => {
      activity[activityType] = Boolean(activityBitfield & (1 << index));
    });

    _console.log("activity", activity);

    return activity as Activity;
  }

  parseDeviceOrientation(dataView: DataView<ArrayBuffer>) {
    _console.log("parseDeviceOrientation", dataView);
    const index = dataView.getUint8(0);
    const deviceOrientation = DeviceOrientations[index];
    _console.assertWithError(deviceOrientation, "undefined deviceOrientation");
    _console.log({ deviceOrientation });
    return deviceOrientation;
  }
}

export default MotionSensorDataManager;
