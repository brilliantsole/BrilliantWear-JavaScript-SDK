import { createConsole } from "../../utils/Console.ts";
import { quaternionToEulerYXZ, radToDeg } from "../../utils/MathUtils.ts";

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

// Earth-frame ("rotated") versions of linearAcceleration / gyroscope / magnetometer.
// "game" = rotated by gameRotation (accelerometer + gyroscope); the others by rotation
// (+ magnetometer). Kept separate from MotionSensorTypes because SensorTypes maps the
// firmware's sensor type index by position: these come after the PPG types, matching
// where they are in the firmware's SensorType enum.
export const MotionSensorTypes2 = [
  "gameRotatedLinearAcceleration",
  "rotatedLinearAcceleration",
  "gameRotatedGyroscope",
  "rotatedGyroscope",
  "gameRotatedMagnetometer",
  "rotatedMagnetometer",
  "tiltCompensatedGameRotatedGyroscope",
  "tiltCompensatedRotatedGyroscope",
  "tiltCompensatedGameRotatedLinearAcceleration",
  "tiltCompensatedRotatedLinearAcceleration",
  "tiltCompensatedGameRotatedMagnetometer",
  "tiltCompensatedRotatedMagnetometer",
] as const;
export type MotionSensorType2 = (typeof MotionSensorTypes2)[number];

export const ContinuousMotionTypes2 = [
  "gameRotatedLinearAcceleration",
  "rotatedLinearAcceleration",
  "gameRotatedGyroscope",
  "rotatedGyroscope",
  "gameRotatedMagnetometer",
  "rotatedMagnetometer",
  "tiltCompensatedGameRotatedGyroscope",
  "tiltCompensatedRotatedGyroscope",
  "tiltCompensatedGameRotatedLinearAcceleration",
  "tiltCompensatedRotatedLinearAcceleration",
  "tiltCompensatedGameRotatedMagnetometer",
  "tiltCompensatedRotatedMagnetometer",
] as const satisfies readonly MotionSensorType2[];
export type ContinuousMotionType2 = (typeof ContinuousMotionTypes2)[number];

import { Vector3, Quaternion, Euler } from "../../utils/MathUtils.ts";
import { ValueOf } from "../../utils/TypeScriptUtils.ts";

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

  // world frame (same frame as gameRotation / rotation, y = up)
  gameRotatedLinearAcceleration: { gameRotatedLinearAcceleration: Vector3 };
  rotatedLinearAcceleration: { rotatedLinearAcceleration: Vector3 };
  // gravity-referenced angular velocity: y = rotation about the vertical, x/z = horizontal
  gameRotatedGyroscope: { gameRotatedGyroscope: Vector3 };
  rotatedGyroscope: { rotatedGyroscope: Vector3 };
  gameRotatedMagnetometer: { gameRotatedMagnetometer: Vector3 };
  rotatedMagnetometer: { rotatedMagnetometer: Vector3 };
  // heading-neutral, tilt-compensated frame (doesn't depend on which way the device faces):
  //   x = pitch: about the level axis across the device's forward axis (e.g. finger)
  //   y = yaw:   about the vertical
  //   z = roll:  about the forward axis, projected level
  // e.g. for a cursor: horizontal from y, vertical from x, ignore z.
  // x and z signs depend on the IMU (negated on icm42688 vs lsm6ds3).
  tiltCompensatedGameRotatedGyroscope: {
    tiltCompensatedGameRotatedGyroscope: Vector3;
  };
  tiltCompensatedRotatedGyroscope: { tiltCompensatedRotatedGyroscope: Vector3 };
  // linear acceleration (gravity removed) in the same heading-neutral, tilt-compensated frame, in g:
  //   x = sideways (left), y = up, z = forward (the forward axis, projected level)
  // A move in a given direction relative to where the device points reads on the same axis
  // whichever way you face and however the device is twisted, e.g. for gesture models.
  // x and z signs depend on the IMU (negated on icm42688 vs lsm6ds3).
  tiltCompensatedGameRotatedLinearAcceleration: {
    tiltCompensatedGameRotatedLinearAcceleration: Vector3;
  };
  tiltCompensatedRotatedLinearAcceleration: {
    tiltCompensatedRotatedLinearAcceleration: Vector3;
  };
  // magnetometer in the same heading-neutral, tilt-compensated frame (devices with a magnetometer):
  //   compass bearing of the forward axis = atan2(x, z), clockwise from magnetic north;
  //   y = vertical field (with the horizontal part: field strength and dip).
  // Removing the forward axis's heading cancels the frame's heading reference, so both give the
  // same bearing (the game rotation's arbitrary heading doesn't matter); they differ only in which
  // orientation supplies the tilt.
  tiltCompensatedGameRotatedMagnetometer: {
    tiltCompensatedGameRotatedMagnetometer: Vector3;
  };
  tiltCompensatedRotatedMagnetometer: {
    tiltCompensatedRotatedMagnetometer: Vector3;
  };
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
