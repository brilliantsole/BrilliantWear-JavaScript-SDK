import {
  SensorType,
  serializeSensorType,
} from "../../sensor/SensorDataManager.ts";
import {
  Activity,
  ActivityTypes,
  Posture,
  Postures,
} from "../../sensor/motion/MotionSensorDataManager.ts";
import {
  Euler,
  Quaternion,
  Vector2,
  Vector3,
  degToRad,
} from "../../utils/MathUtils.ts";

/**
 * A sensor type's value, as a virtual device gives it - the same units as the device's events:
 * - "pressure", "pressureRaw": each sensor's value, 0 to 1
 * - "pressureTotal": 0 to 1; "pressureCenter": { x, y } (0 to 1, like pressureSensorPositions);
 *   "pressureContactArea": how many sensors are touching; "pressureContact": whether it's down
 * - motion vectors ("acceleration", "gyroscope"...): { x, y, z } in g, degrees per second, or microtesla
 * - "orientation", "earthOrientation": a quaternion { x, y, z, w }, or Euler angles { heading, pitch, roll } in degrees
 * - "stepCounter": the steps so far; "stepDetector", "tapDetector": true (a step or tap now)
 * - "activity": { still: true, walking: false... } (the ones left out are false); "posture": e.g. "sitting"
 * - "barometer": pascals; "temperature": °C; "light": lux
 * - "buttons", "touches", "toggles": each one's value (true/false, or 0 to 255) by index - a sparse array, eg
 *   [, true], reports only those given
 * - any sensor type: an ArrayBuffer (or typed array / DataView) is sent as is, in the device's format
 */
export type VirtualSensorValue =
  | number
  | boolean
  | readonly number[]
  | readonly (boolean | number | null | undefined)[]
  | Vector2
  | Vector3
  | Quaternion
  | Euler
  | Partial<Activity>
  | Posture
  | { pressure: number }
  | ArrayBuffer
  | ArrayBufferView;

export type VirtualSensorValues = { [sensorType in SensorType]?: VirtualSensorValue };

const vector3SensorTypes: SensorType[] = [
  "acceleration",
  "gravity",
  "linearAcceleration",
  "gyroscope",
  "magnetometer",
  "worldLinearAcceleration",
  "worldGyroscope",
  "worldMagnetometer",
  "earthLinearAcceleration",
  "earthGyroscope",
  "earthMagnetometer",
  "levelLinearAcceleration",
  "levelGyroscope",
  "levelMagnetometer",
];
const quaternionSensorTypes: SensorType[] = ["orientation", "earthOrientation"];

/** each motion type's range (±, in its units): its values are sent as int16s over it */
function getMotionRange(sensorType: SensorType) {
  if (sensorType == "gravity") {
    return 2;
  }
  if (quaternionSensorTypes.includes(sensorType)) {
    return 2;
  }
  if (sensorType.endsWith("Gyroscope") || sensorType == "gyroscope") {
    return 2000;
  }
  if (sensorType.endsWith("Magnetometer") || sensorType == "magnetometer") {
    return 1024;
  }
  return 16;
}

const uint16Scalar = 1 / 65535;
/** the scalar each sensor type is sent with (its value = what's sent × scalar); 1 when it's left out */
export function getVirtualSensorScalar(sensorType: SensorType): number {
  switch (sensorType) {
    case "pressure":
    case "pressureRaw":
    case "pressureTotal":
    case "pressureCenter":
      return uint16Scalar;
    // (powers of 2, so whole values come back exactly)
    case "barometer":
      return 1 / 64;
    case "temperature":
      return 1 / 128;
  }
  if (vector3SensorTypes.includes(sensorType) || quaternionSensorTypes.includes(sensorType)) {
    return getMotionRange(sensorType) / 32768;
  }
  return 1;
}

/** the range sent for each sensor type that has one (the motion types) */
export function getVirtualSensorRange(sensorType: SensorType) {
  if (vector3SensorTypes.includes(sensorType)) {
    const range = getMotionRange(sensorType);
    return { min: -range, max: range };
  }
  if (quaternionSensorTypes.includes(sensorType)) {
    return { min: -1, max: 1 };
  }
  return undefined;
}

/**
 * The sensor types whose values are events (sent when they happen, not sampled): a value given for one is sent right
 * away, once
 */
export const VirtualEventSensorTypes: SensorType[] = [
  "pressureContact",
  "stepCounter",
  "stepDetector",
  "tapDetector",
  "activity",
  "posture",
  "buttons",
  "touches",
  "toggles",
];

function toUint16(value: number) {
  return Math.round(Math.min(Math.max(value, 0), 65535));
}
function toInt16(value: number) {
  return Math.round(Math.min(Math.max(value, -32768), 32767));
}
function isRaw(value: unknown): value is ArrayBuffer | ArrayBufferView {
  return value instanceof ArrayBuffer || ArrayBuffer.isView(value);
}
function rawBytes(value: ArrayBuffer | ArrayBufferView) {
  return value instanceof ArrayBuffer
    ? new Uint8Array(value)
    : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
}

/** YXZ (heading, then pitch, then roll), the inverse of how the SDK gets Euler angles from a quaternion */
export function eulerToQuaternion({ heading, pitch, roll }: Euler): Quaternion {
  const [c1, s1] = [Math.cos(degToRad(pitch) / 2), Math.sin(degToRad(pitch) / 2)];
  const [c2, s2] = [Math.cos(degToRad(heading) / 2), Math.sin(degToRad(heading) / 2)];
  const [c3, s3] = [Math.cos(degToRad(roll) / 2), Math.sin(degToRad(roll) / 2)];
  return {
    x: s1 * c2 * c3 + c1 * s2 * s3,
    y: c1 * s2 * c3 - s1 * c2 * s3,
    z: c1 * c2 * s3 - s1 * s2 * c3,
    w: c1 * c2 * c3 + s1 * s2 * s3,
  };
}

/** values to 0-255 bytes, by index: [index][value] for each one given */
function serializeIndexedValues(values: readonly unknown[], name: string) {
  const bytes: number[] = [];
  values.forEach((value, index) => {
    if (value == undefined) {
      return;
    }
    if (typeof value == "boolean") {
      bytes.push(index, value ? 255 : 0);
    } else if (typeof value == "number") {
      bytes.push(index, Math.round(Math.min(Math.max(value, 0), 255)));
    } else {
      throw Error(`${name}[${index}] must be a boolean or a number (got ${JSON.stringify(value)})`);
    }
  });
  return bytes;
}

/**
 * A sensor type's value as the device sends it (see VirtualSensorValue), or undefined when there's nothing to send
 * (eg "stepDetector" false)
 * @throws {Error} if the value isn't one the sensor type takes
 */
export function serializeVirtualSensorValue(
  sensorType: SensorType,
  value: VirtualSensorValue,
): Uint8Array | undefined {
  if (isRaw(value)) {
    return rawBytes(value);
  }
  const scalar = getVirtualSensorScalar(sensorType);
  const invalid = () =>
    Error(`invalid "${sensorType}" value ${JSON.stringify(value)} (see VirtualSensorValue)`);
  const dataView = (byteLength: number) => new DataView(new ArrayBuffer(byteLength));
  const bytes = (dataView: DataView) => new Uint8Array(dataView.buffer);

  if (vector3SensorTypes.includes(sensorType)) {
    const { x, y, z } = value as Vector3;
    if (![x, y, z].every((n) => typeof n == "number")) {
      throw invalid();
    }
    const d = dataView(6);
    [x, y, z].forEach((n, i) => d.setInt16(i * 2, toInt16(n / scalar), true));
    return bytes(d);
  }
  if (quaternionSensorTypes.includes(sensorType)) {
    let quaternion = value as Quaternion & Partial<Euler> & { quaternion?: Quaternion };
    if (quaternion.quaternion) {
      quaternion = quaternion.quaternion;
    } else if (quaternion.w == undefined && typeof quaternion.heading == "number") {
      quaternion = eulerToQuaternion(quaternion as unknown as Euler);
    }
    const { x, y, z, w } = quaternion;
    if (![x, y, z, w].every((n) => typeof n == "number")) {
      throw invalid();
    }
    const d = dataView(8);
    [x, y, z, w].forEach((n, i) => d.setInt16(i * 2, toInt16(n / scalar), true));
    return bytes(d);
  }

  switch (sensorType) {
    case "pressure":
    case "pressureRaw": {
      if (!Array.isArray(value) || !value.every((n) => typeof n == "number")) {
        throw invalid();
      }
      const d = dataView(value.length * 2);
      (value as number[]).forEach((n, i) => d.setUint16(i * 2, toUint16(n / scalar), true));
      return bytes(d);
    }
    case "pressureTotal": {
      if (typeof value != "number") {
        throw invalid();
      }
      const d = dataView(2);
      d.setUint16(0, toUint16(value / scalar), true);
      return bytes(d);
    }
    case "pressureCenter": {
      const { x, y } = value as Vector2;
      if (typeof x != "number" || typeof y != "number") {
        throw invalid();
      }
      const d = dataView(4);
      d.setUint16(0, toUint16(x / scalar), true);
      d.setUint16(2, toUint16(y / scalar), true);
      return bytes(d);
    }
    case "pressureContactArea":
      if (typeof value != "number") {
        throw invalid();
      }
      return Uint8Array.of(Math.round(Math.min(Math.max(value, 0), 255)));
    case "pressureContact":
      if (typeof value != "boolean") {
        throw invalid();
      }
      return Uint8Array.of(value ? 1 : 0);
    case "stepCounter": {
      if (typeof value != "number") {
        throw invalid();
      }
      const d = dataView(4);
      d.setUint32(0, Math.max(0, Math.round(value)), true);
      return bytes(d);
    }
    case "stepDetector":
    case "tapDetector":
      return value ? new Uint8Array(0) : undefined;
    case "activity": {
      if (typeof value != "object" || value == null || Array.isArray(value)) {
        throw invalid();
      }
      const activity = value as Partial<Activity>;
      let bitfield = 0;
      ActivityTypes.forEach((activityType, index) => {
        if (activity[activityType]) {
          bitfield |= 1 << index;
        }
      });
      return Uint8Array.of(bitfield);
    }
    case "posture": {
      const index = Postures.indexOf(value as Posture);
      if (index < 0) {
        throw Error(`invalid posture ${JSON.stringify(value)} (one of ${Postures.join(", ")})`);
      }
      return Uint8Array.of(index);
    }
    case "barometer": {
      const pressure =
        typeof value == "number" ? value : (value as { pressure?: number })?.pressure;
      if (typeof pressure != "number") {
        throw invalid();
      }
      const d = dataView(4);
      d.setUint32(0, Math.round(Math.min(Math.max(pressure / scalar, 0), 2 ** 32 - 1)), true);
      return bytes(d);
    }
    case "temperature": {
      if (typeof value != "number") {
        throw invalid();
      }
      const d = dataView(2);
      d.setInt16(0, toInt16(value / scalar), true);
      return bytes(d);
    }
    case "light": {
      if (typeof value != "number") {
        throw invalid();
      }
      const d = dataView(2);
      d.setUint16(0, toUint16(value / scalar), true);
      return bytes(d);
    }
    case "buttons":
    case "touches":
    case "toggles":
      if (!Array.isArray(value)) {
        throw invalid();
      }
      return Uint8Array.from(serializeIndexedValues(value, sensorType));
    default:
      throw Error(
        `a virtual device sends "${sensorType}" values as bytes in the device's format (an ArrayBuffer or typed array)`,
      );
  }
}

/** [sensorType][length u8][data] */
export function serializeVirtualSensorEntry(sensorType: SensorType, data: Uint8Array) {
  if (data.byteLength > 255) {
    throw Error(`"${sensorType}" data is too long (${data.byteLength} bytes, at most 255)`);
  }
  return [...serializeSensorType(sensorType), data.byteLength, ...data];
}
