import { createLogger } from "../../utils/Logger.ts";
import { quaternionToEulerYXZ, radToDeg } from "../../utils/MathUtils.ts";

const logger = createLogger("MotionSensorDataManager", { log: false });

/**
 * The motion sensor types. Vectors come in frames - what their axes are relative to:
 * - (no prefix) the device's own axes
 * - "world": up is up, and the heading is wherever the device started (no magnetometer: it drifts slowly, but nothing
 *   magnetic disturbs it)
 * - "earth": up is up, and the heading is north (from the magnetometer)
 * - "level": up is up, and forward is wherever the device faces (its tilt removed, its turning kept): eg
 *   levelGyroscope.y is how fast it turns, whichever way it's tilted
 *
 * "orientation" is the device's orientation in the world frame (what most apps want: games, VR, gestures), and
 * "earthOrientation" in the earth frame (relative to north); their events have both a quaternion and Euler angles
 */
export const MotionSensorTypes = [
  "acceleration",
  "gravity",
  "linearAcceleration",
  "gyroscope",
  "magnetometer",
  "orientation",
  "earthOrientation",
  "worldLinearAcceleration",
  "worldGyroscope",
  "worldMagnetometer",
  "earthLinearAcceleration",
  "earthGyroscope",
  "earthMagnetometer",
  "levelLinearAcceleration",
  "levelGyroscope",
  "levelMagnetometer",
  "activity",
  "stepCounter",
  "stepDetector",
  "posture",
  "tapDetector",
] as const;
export type MotionSensorType = (typeof MotionSensorTypes)[number];

export const ContinuousMotionTypes = [
  "acceleration",
  "gravity",
  "linearAcceleration",
  "gyroscope",
  "magnetometer",
  "orientation",
  "earthOrientation",
  "worldLinearAcceleration",
  "worldGyroscope",
  "worldMagnetometer",
  "earthLinearAcceleration",
  "earthGyroscope",
  "earthMagnetometer",
  "levelLinearAcceleration",
  "levelGyroscope",
  "levelMagnetometer",
] as const satisfies readonly MotionSensorType[];
export type ContinuousMotionType = (typeof ContinuousMotionTypes)[number];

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

/** what the device's posture is, roughly (like a phone's): which way its screen or face points */
export const Postures = [
  "portraitUpright",
  "landscapeLeft",
  "portraitUpsideDown",
  "landscapeRight",
  "faceUp",
  "faceDown",
  "unknown",
] as const;
export type Posture = (typeof Postures)[number];

/** an orientation, as a quaternion and as Euler angles */
export interface Orientation {
  /** a unit quaternion (each part -1 to 1), like three.js's: apply it to an object to turn it like the device */
  quaternion: Quaternion;
  /** the same, as degrees: heading (about the vertical), then pitch, then roll (three.js's "YXZ" order) */
  euler: Euler;
}

export interface MotionSensorDataEventMessages {
  acceleration: { /** g (1 g = 9.80665 m/s²) */ acceleration: Vector3 };
  gravity: { /** g (1 g = 9.80665 m/s²) */ gravity: Vector3 };
  linearAcceleration: { /** g (1 g = 9.80665 m/s²) */ linearAcceleration: Vector3 };
  gyroscope: { /** degrees per second */ gyroscope: Vector3 };
  magnetometer: { /** microtesla (µT) */ magnetometer: Vector3 };
  /** in the world frame: heading relative to where it started (no magnetometer) */
  orientation: { orientation: Orientation };
  /** in the earth frame: heading relative to north (with the magnetometer) */
  earthOrientation: { earthOrientation: Orientation };
  stepDetector: { stepDetector: Object };
  stepCounter: { /** steps */ stepCounter: number };
  activity: { activity: Activity };
  posture: { posture: Posture };
  tapDetector: { tapDetector: Object };

  // world frame (y = up; the heading is wherever it started)
  worldLinearAcceleration: {
    /** g (1 g = 9.80665 m/s²) */
    worldLinearAcceleration: Vector3;
  };
  worldGyroscope: {
    /** degrees per second */
    worldGyroscope: Vector3;
  };
  worldMagnetometer: {
    /** microtesla (µT) */
    worldMagnetometer: Vector3;
  };

  // earth frame (y = up; the heading is north)
  earthLinearAcceleration: {
    /** g (1 g = 9.80665 m/s²) */
    earthLinearAcceleration: Vector3;
  };
  earthGyroscope: {
    /** degrees per second */
    earthGyroscope: Vector3;
  };
  earthMagnetometer: {
    /** microtesla (µT) */
    earthMagnetometer: Vector3;
  };

  // level frame (y = up; forward is wherever the device faces, projected level), the same whichever way you face:
  //   gyroscope: x = pitch (about the level axis across forward), y = yaw (turning), z = roll (about forward)
  //   linear acceleration: x = sideways (left), y = up, z = forward
  //   magnetometer: compass bearing of the forward axis = atan2(x, z), clockwise from magnetic north
  // x and z signs depend on the IMU (negated on the icm42688 vs the lsm6ds3)
  levelLinearAcceleration: {
    /** g (1 g = 9.80665 m/s²) */
    levelLinearAcceleration: Vector3;
  };
  levelGyroscope: {
    /** degrees per second */
    levelGyroscope: Vector3;
  };
  levelMagnetometer: {
    /** microtesla (µT) */
    levelMagnetometer: Vector3;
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

    logger.log({ vector });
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

    logger.log({ quaternion });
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

  /** a quaternion, with its Euler angles */
  parseOrientation(dataView: DataView<ArrayBuffer>, scalar: number, absolute: boolean): Orientation {
    const quaternion = this.parseQuaternion(dataView, scalar);
    return { quaternion, euler: this.quaternionToEuler(quaternion, absolute) };
  }

  parseStepCounter(dataView: DataView<ArrayBuffer>) {
    logger.log("parseStepCounter", dataView);
    const stepCount = dataView.getUint32(0, true);
    logger.log({ stepCount });
    return stepCount;
  }

  parseActivity(dataView: DataView<ArrayBuffer>) {
    logger.log("parseActivity", dataView);
    const activity: Partial<Activity> = {};

    const activityBitfield = dataView.getUint8(0);
    logger.log("activityBitfield", activityBitfield.toString(2));
    ActivityTypes.forEach((activityType, index) => {
      activity[activityType] = Boolean(activityBitfield & (1 << index));
    });

    logger.log("activity", activity);

    return activity as Activity;
  }

  parsePosture(dataView: DataView<ArrayBuffer>) {
    logger.log("parsePosture", dataView);
    const index = dataView.getUint8(0);
    const posture = Postures[index];
    logger.assertWithError(posture, "undefined posture");
    logger.log({ posture });
    return posture;
  }
}

export default MotionSensorDataManager;
