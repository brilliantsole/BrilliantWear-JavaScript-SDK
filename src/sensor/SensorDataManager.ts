import { createLogger } from "../utils/Logger.ts";
import { parseTimestamp, Size2 } from "../utils/MathUtils.ts";
import PressureSensorDataManager, {
  PressureDataEventMessages,
  PressureSensorEventDispatcher,
  PressureSensorEventMessages,
  PressureSensorEventTypes,
  PressureLoadUnits,
} from "./pressure/PressureSensorDataManager.ts";
import MotionSensorDataManager, {
  MotionSensorDataEventMessages,
  MotionSensorTypes,
  ContinuousMotionTypes,
} from "./motion/MotionSensorDataManager.ts";
import PpgSensorDataManager, {
  PpgSensorDataEventMessages,
  PpgSensorEventDispatcher,
  PpgSensorEventTypes,
  PpgSensorTypes,
  ContinuousPpgSensorTypes,
  CountablePpgSensorType,
  CountablePpgSensorTypes,
} from "./ppg/PpgSensorDataManager.ts";
import BarometerSensorDataManager, {
  BarometerSensorDataEventMessages,
} from "./barometer/BarometerSensorDataManager.ts";
import { parseMessage } from "../utils/ParseUtils.ts";
import { sliceDataView } from "../utils/ArrayBufferUtils.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import {
  PressureSensorTypes,
  ContinuousPressureSensorTypes,
} from "./pressure/PressureSensorDataManager.ts";
import {
  BarometerSensorTypes,
  ContinuousBarometerSensorTypes,
} from "./barometer/BarometerSensorDataManager.ts";
import ButtonSensorDataManager, {
  ButtonSensorDataEventMessages,
  ButtonSensorEventDispatcher,
  ButtonSensorEventMessages,
  ButtonSensorEventTypes,
  ButtonSensorTypes,
} from "./button/ButtonSensorDataManager.ts";
import TouchSensorDataManager, {
  TouchSensorDataEventMessages,
  TouchSensorEventDispatcher,
  TouchSensorEventMessages,
  TouchSensorEventTypes,
  TouchSensorTypes,
} from "./touch/TouchSensorDataManager.ts";
import ToggleSensorDataManager, {
  ToggleSensorDataEventMessages,
  ToggleSensorEventDispatcher,
  ToggleSensorEventMessages,
  ToggleSensorEventTypes,
  ToggleSensorTypes,
} from "./toggle/ToggleSensorDataManager.ts";
import Device from "../Device.ts";
import {
  AddKeysAsPropertyToInterface,
  ExtendInterfaceValues,
  ValueOf,
  UnionToIntersection,
} from "../utils/TypeScriptUtils.ts";
import { CameraSensorTypes } from "./camera/CameraManager.ts";
import { MicrophoneSensorTypes } from "./microphone/MicrophoneManager.ts";
import autoBind from "auto-bind";
import LightSensorDataManager, {
  ContinuousLightSensorTypes,
  LightSensorDataEventMessages,
  LightSensorTypes,
} from "./light/LightSensorDataManager.ts";
import TemperatureSensorDataManager, {
  ContinuousTemperatureSensorTypes,
  TemperatureSensorDataEventMessages,
  TemperatureSensorTypes,
} from "./temperature/TemperatureSensorDataManager.ts";
import TrackpadSensorDataManager, {
  TrackpadMessageType,
  TrackpadSensorDataEventMessages,
  TrackpadSensorEventDispatcher,
  TrackpadSensorEventMessages,
  TrackpadSensorEventTypes,
  TrackpadSensorTypes,
  TrackpadSensorType,
} from "./trackpad/TrackpadSensorDataManager.ts";

const logger = createLogger("SensorDataManager", { log: false });

export const SensorTypes = [
  ...PressureSensorTypes,
  ...MotionSensorTypes,
  ...BarometerSensorTypes,
  ...TemperatureSensorTypes,
  ...LightSensorTypes,
  ...CameraSensorTypes,
  ...MicrophoneSensorTypes,
  ...ButtonSensorTypes,
  ...TouchSensorTypes,
  ...ToggleSensorTypes,
  ...TrackpadSensorTypes,
  ...PpgSensorTypes,
] as const;
export type SensorType = (typeof SensorTypes)[number];

/**
 * Each sensor type's number, as devices send it. Each group has its own range, so a new sensor type takes the next
 * free number in its group's range and no other number changes (nothing else needs updating: an SDK that doesn't know
 * a number skips it). A group that fills up gets another range from the free ones (a group comes from its list above,
 * not from its numbers). The firmwares use the same numbers.
 *
 * Ranges: 0-15 pressure, 16-63 motion, 64-79 environment (barometer, temperature, light), 80-95 camera and
 * microphone, 96-127 input (buttons, touches, toggles, trackpads), 128-159 PPG, 160-254 free.
 * 255 is the escape for numbers past 254: [255][n] is 255 + n (and [255][255][n] 510 + n, and so on)
 */
export const SensorTypeIds = {
  // pressure: 0-15
  pressure: 0,
  pressureRaw: 1,
  pressureTotal: 2,
  pressureCenter: 3,
  pressureContactArea: 4,
  pressureContact: 5,
  // motion: 16-63
  acceleration: 16,
  gravity: 17,
  linearAcceleration: 18,
  gyroscope: 19,
  magnetometer: 20,
  orientation: 21,
  earthOrientation: 22,
  worldLinearAcceleration: 23,
  worldGyroscope: 24,
  worldMagnetometer: 25,
  earthLinearAcceleration: 26,
  earthGyroscope: 27,
  earthMagnetometer: 28,
  levelLinearAcceleration: 29,
  levelGyroscope: 30,
  levelMagnetometer: 31,
  activity: 32,
  stepCounter: 33,
  stepDetector: 34,
  posture: 35,
  tapDetector: 36,
  // environment: 64-79
  barometer: 64,
  temperature: 65,
  light: 66,
  // camera and microphone: 80-95
  camera: 80,
  microphone: 81,
  // input: 96-127
  buttons: 96,
  touches: 97,
  toggles: 98,
  trackpadBitmaps: 99,
  trackpadTouches: 100,
  trackpadTouchMovements: 101,
  trackpadTouchPositions: 102,
  trackpadGestures: 103,
  trackpadTouchStrengths: 104,
  trackpadTouchAreas: 105,
  trackpadHeatmaps: 106,
  // PPG: 128-159
  ppgGreen: 128,
  ppgRed: 129,
  ppgIr: 130,
  ppgHeartRate: 131,
  ppgPulseInterval: 132,
  ppgSpo2: 133,
  ppgSpo2R: 134,
  ppgIsWearing: 135,
  ppgGreenPerfusion: 136,
  ppgRedPerfusion: 137,
  ppgIrPerfusion: 138,
} as const satisfies Record<SensorType, number>;

/** a sensor type number that goes on in the next byte (see SensorTypeIds) */
export const SensorTypeIdEscape = 255;

/** each group's ranges of sensor type numbers (a group that fills up gets another range from the free numbers) */
export const SensorTypeIdRanges: { sensorTypes: readonly SensorType[]; ranges: [number, number][] }[] = [
  { sensorTypes: PressureSensorTypes, ranges: [[0, 15]] },
  { sensorTypes: MotionSensorTypes, ranges: [[16, 63]] },
  { sensorTypes: [...BarometerSensorTypes, ...TemperatureSensorTypes, ...LightSensorTypes], ranges: [[64, 79]] },
  { sensorTypes: [...CameraSensorTypes, ...MicrophoneSensorTypes], ranges: [[80, 95]] },
  {
    sensorTypes: [...ButtonSensorTypes, ...TouchSensorTypes, ...ToggleSensorTypes, ...TrackpadSensorTypes],
    ranges: [[96, 127]],
  },
  { sensorTypes: PpgSensorTypes, ranges: [[128, 159]] },
];

const sensorTypesById = new Map<number, SensorType>();
(Object.entries(SensorTypeIds) as [SensorType, number][]).forEach(([sensorType, id]) => {
  // (checked when the SDK loads, so a mistake in the table above shows up straight away)
  if (!Number.isInteger(id) || id < 0) {
    throw new Error(`sensorType "${sensorType}" has an invalid number ${id}`);
  }
  if (sensorTypesById.has(id)) {
    throw new Error(`sensorTypes "${sensorTypesById.get(id)}" and "${sensorType}" have the same number ${id}`);
  }
  const group = SensorTypeIdRanges.find((group) => group.sensorTypes.includes(sensorType));
  if (!group?.ranges.some(([min, max]) => id >= min && id <= max)) {
    throw new Error(`sensorType "${sensorType}"'s number ${id} isn't in its group's range`);
  }
  sensorTypesById.set(id, sensorType);
});
/** the sensor type with this number (undefined: one this SDK doesn't know) */
export function getSensorTypeFromId(id: number): SensorType | undefined {
  return sensorTypesById.get(id);
}
/** a sensor type's number (see SensorTypeIds) */
export function getSensorTypeId(sensorType: SensorType): number {
  return SensorTypeIds[sensorType];
}
/** a sensor type number as it's sent: one byte up to 254, then 255 and the rest (see SensorTypeIds) */
export function serializeSensorTypeId(id: number): number[] {
  const bytes: number[] = [];
  for (; id >= SensorTypeIdEscape; id -= SensorTypeIdEscape) {
    bytes.push(SensorTypeIdEscape);
  }
  bytes.push(id);
  return bytes;
}
export function serializeSensorType(sensorType: SensorType): number[] {
  return serializeSensorTypeId(getSensorTypeId(sensorType));
}
/** a sensor type number as it's sent, at byteOffset: its sensor type (undefined if unknown), and where what follows starts */
export function readSensorType(dataView: DataView, byteOffset: number) {
  let id = 0;
  while (byteOffset < dataView.byteLength) {
    const byte = dataView.getUint8(byteOffset++);
    id += byte;
    if (byte != SensorTypeIdEscape) {
      break;
    }
  }
  return { sensorType: getSensorTypeFromId(id), id, byteOffset };
}

export const ContinuousSensorTypes = [
  ...ContinuousPressureSensorTypes,
  ...ContinuousMotionTypes,
  ...ContinuousBarometerSensorTypes,
  ...ContinuousLightSensorTypes,
  ...ContinuousTemperatureSensorTypes,
  ...ContinuousPpgSensorTypes,
] as const;
export type ContinuousSensorType = (typeof ContinuousSensorTypes)[number];

export const CountableSensorTypes = [
  ...ButtonSensorTypes,
  ...TouchSensorTypes,
  ...CountablePpgSensorTypes,
] as const;
export type CountableSensorType = (typeof CountableSensorTypes)[number];

export const SensorDataMessageTypes = ["sensorData"] as const;
export type SensorDataMessageType = (typeof SensorDataMessageTypes)[number];

/** the number of pressure sensors (in the sensor counts), and where they are (none if the device doesn't say) */
export const SensorDataEventTypes = [
  "sensorData",
  ...SensorTypes,
  ...PressureSensorEventTypes,
  ...ButtonSensorEventTypes,
  ...TouchSensorEventTypes,
  ...TrackpadSensorEventTypes,
  ...ToggleSensorEventTypes,
  ...PpgSensorEventTypes,
] as const;
export type SensorDataEventType = (typeof SensorDataEventTypes)[number];

export interface BaseSensorDataEventMessage {
  timestamp: number;
}

export type BaseSensorDataEventMessages = BarometerSensorDataEventMessages &
  MotionSensorDataEventMessages &
  PressureDataEventMessages &
  ButtonSensorDataEventMessages &
  TouchSensorDataEventMessages &
  LightSensorDataEventMessages &
  TrackpadSensorDataEventMessages &
  TemperatureSensorDataEventMessages &
  ToggleSensorDataEventMessages &
  PpgSensorDataEventMessages;
type _SensorDataEventMessages = ExtendInterfaceValues<
  AddKeysAsPropertyToInterface<BaseSensorDataEventMessages, "sensorType">,
  BaseSensorDataEventMessage
>;
export type SensorDataEventMessage = ValueOf<_SensorDataEventMessages>;
/**
 * one update of the device's sensor data (everything it sent with the same timestamp): each sensor type's values, under
 * the same names as its own event's (eg `orientation`, `pressureTotal` and `normalizedTotal`), for the types it has
 */
export type SensorDataUpdate = {
  timestamp: number;
  /** the sensor types in this update */
  sensorTypes: SensorType[];
  /**
   * false if the device split the update into several messages and the rest of it never came (eg a UDP packet that
   * was lost): it has what did
   */
  isComplete: boolean;
} & Partial<Omit<UnionToIntersection<ValueOf<BaseSensorDataEventMessages>>, "sensorType" | "timestamp">>;
interface AnySensorDataEventMessages {
  sensorData: SensorDataUpdate;
}
export type SensorDataEventMessages = (_SensorDataEventMessages &
  AnySensorDataEventMessages) &
  PressureSensorEventMessages &
  ButtonSensorEventMessages &
  TouchSensorEventMessages &
  TrackpadSensorEventMessages &
  TemperatureSensorDataEventMessages &
  ToggleSensorEventMessages &
  PpgSensorDataEventMessages;

export type SensorDataEventDispatcher = EventDispatcher<
  Device,
  SensorDataEventType,
  SensorDataEventMessages
>;

export type SensorDataParseContext = {
  timestamp: number;
  /** the device's 16-bit timestamp, as sent (the update's id) */
  rawTimestamp: number;
  /** whether more of this update follows, in another message with the same timestamp */
  continues: boolean;
  messages: {
    [T in keyof _SensorDataEventMessages]: {
      sensorType: T;
      message: _SensorDataEventMessages[T];
      dataView?: DataView<ArrayBuffer>;
    };
  }[keyof _SensorDataEventMessages][];
};

/** about the sensors: how to scale their data, how many there are, their sizes, positions, ranges, accuracy and units */
export const SensorMetaDataMessageTypes = [
  // (scalars and positions first: the Frame firmware only has those two)
  "getSensorScalars",
  /** each sensor's relative 2d position, from 0 to 1 (only pressure has them, for now) */
  "getSensorPositions",
  "getSensorCounts",
  /** the size in mm of each instance of a sensor (e.g. all of a device's pressure sensors as one, or each trackpad) */
  "getSensorSizes",
  /** [sensorType u8][min f32][max f32]: each sensor type's range, in its units, for those whose range is known */
  "getSensorRanges",
  /**
   * how far each part of the IMU can be trusted: [part u8][length u8][accuracy u8] then, for "heading" when known,
   * [headingError u16 (0.1 degrees)] - sent again when it changes
   */
  "getMotionAccuracy",
  /**
   * [sensorType u8][unit u8]: the unit of each sensor type whose unit depends on the hardware, as an index into its
   * SensorTypeUnits, for those the device has - one it doesn't list is in its first (default) unit
   */
  "getSensorUnits",
] as const;
export type SensorMetaDataMessageType =
  (typeof SensorMetaDataMessageTypes)[number];

/** (the counts, sizes and ranges are part of the sensor data's information: no events) */
export const SensorMetaDataEventTypes = ["motionAccuracy"] as const;
export type SensorMetaDataEventType = (typeof SensorMetaDataEventTypes)[number];

/**
 * how far something can be trusted, like Android's sensor accuracy (and the IMUs' own reports): "unreliable" (starting
 * up, or disturbed: don't use it), "low" (usable, may drift), "medium" (mostly settled), "high" (calibrated)
 */
export const MotionAccuracyLevels = ["unreliable", "low", "medium", "high"] as const;
export type MotionAccuracyLevel = (typeof MotionAccuracyLevels)[number];

/**
 * the parts of an IMU whose accuracy is reported: "gyroscope" (its bias), "accelerometer" and "magnetometer" (their
 * calibration), "orientation" (the fused orientation, without north) and "heading" (relative to north)
 */
export const MotionAccuracyParts = ["gyroscope", "accelerometer", "magnetometer", "orientation", "heading"] as const;
export type MotionAccuracyPart = (typeof MotionAccuracyParts)[number];

/**
 * how far each part of the IMU can be trusted, for the parts it reports that a sensor type being sent is built from
 * (a part it doesn't report is missing), and how far the heading may be off, in degrees, when it knows
 */
export type MotionAccuracy = Partial<Record<MotionAccuracyPart, MotionAccuracyLevel>> & {
  headingError?: number;
};

/** the parts each motion sensor type is built from (see Device.getSensorAccuracy) */
export const MotionSensorAccuracyParts: Partial<Record<SensorType, readonly MotionAccuracyPart[]>> = {
  acceleration: ["accelerometer"],
  gyroscope: ["gyroscope"],
  magnetometer: ["magnetometer"],
  orientation: ["orientation", "gyroscope"],
  gravity: ["orientation", "gyroscope", "accelerometer"],
  linearAcceleration: ["orientation", "gyroscope", "accelerometer"],
  worldLinearAcceleration: ["orientation", "gyroscope", "accelerometer"],
  levelLinearAcceleration: ["orientation", "gyroscope", "accelerometer"],
  worldGyroscope: ["orientation", "gyroscope"],
  levelGyroscope: ["orientation", "gyroscope"],
  worldMagnetometer: ["orientation", "gyroscope", "magnetometer"],
  levelMagnetometer: ["orientation", "gyroscope", "magnetometer"],
  earthOrientation: ["orientation", "gyroscope", "magnetometer", "heading"],
  earthLinearAcceleration: ["orientation", "gyroscope", "accelerometer", "magnetometer", "heading"],
  earthGyroscope: ["orientation", "gyroscope", "magnetometer", "heading"],
  earthMagnetometer: ["orientation", "gyroscope", "magnetometer", "heading"],
};

/**
 * The units each sensor type whose unit depends on the hardware can be in (the first is its default, for a device that
 * doesn't say). Every other sensor type has one fixed unit, converted by the firmware if needed (eg temperature, in
 * celsius): see its event's types
 */
export const SensorTypeUnits = {
  pressure: PressureLoadUnits,
  pressureTotal: PressureLoadUnits,
} as const satisfies Partial<Record<SensorType, readonly string[]>>;
export type SensorTypeWithUnits = keyof typeof SensorTypeUnits;
/** the units a sensor type can be in (never for one with a fixed unit) */
export type SensorTypeUnit<T extends SensorType> = T extends SensorTypeWithUnits
  ? (typeof SensorTypeUnits)[T][number]
  : never;

/** a sensor type's range, in its units (eg g for acceleration, degrees per second for the gyroscope) */
export interface SensorRange {
  min: number;
  max: number;
}

export interface SensorMetaDataEventMessages {
  motionAccuracy: { motionAccuracy: MotionAccuracy };
}

export type SensorMetaDataEventDispatcher = EventDispatcher<
  Device,
  SensorMetaDataEventType,
  SensorMetaDataEventMessages
>;

export function parseSensorData(
  dataView: DataView<ArrayBuffer>,
  callback: (
    sensorType: SensorType,
    dataView: DataView<ArrayBuffer>,
    context: SensorDataParseContext,
  ) => void,
) {
  logger.log("sensorData", Array.from(new Uint8Array(dataView.buffer)));

  // [timestamp u16][continues u8] then [sensorType u8][length u8][data] for each sensor type
  let byteOffset = 0;
  const rawTimestamp = dataView.getUint16(byteOffset, true);
  const timestamp = parseTimestamp(dataView, byteOffset);
  byteOffset += 2;
  const continues = dataView.byteLength > byteOffset && dataView.getUint8(byteOffset) != 0;
  byteOffset += 1;

  const _dataView = new DataView(dataView.buffer, dataView.byteOffset + byteOffset, Math.max(0, dataView.byteLength - byteOffset));

  const context: SensorDataParseContext = {
    timestamp,
    rawTimestamp,
    continues,
    messages: [],
  };
  // ([sensorType][length u8][data] each: a sensor type this SDK doesn't know is skipped by its length)
  for (let entryOffset = 0; entryOffset + 2 <= _dataView.byteLength; ) {
    const { sensorType, id, byteOffset: offset } = readSensorType(_dataView, entryOffset);
    if (offset >= _dataView.byteLength) {
      break;
    }
    const length = _dataView.getUint8(offset);
    const dataOffset = offset + 1;
    entryOffset = dataOffset + length;
    if (entryOffset > _dataView.byteLength) {
      logger.warn(`sensorType ${id}'s data is cut short`);
      break;
    }
    if (!sensorType) {
      logger.warn(`skipping unknown sensorType ${id}`);
      continue;
    }
    callback(sensorType, sliceDataView(_dataView, dataOffset, length), context);
  }
  return context;
}

class SensorDataManager {
  constructor() {
    autoBind(this);
  }

  pressureSensorDataManager = new PressureSensorDataManager();
  motionSensorDataManager = new MotionSensorDataManager();
  barometerSensorDataManager = new BarometerSensorDataManager();
  buttonSensorDataManager = new ButtonSensorDataManager();
  touchSensorDataManager = new TouchSensorDataManager();
  lightSensorDataManager = new LightSensorDataManager();
  trackpadSensorDataManager = new TrackpadSensorDataManager();
  temperatureSensorDataManager = new TemperatureSensorDataManager();
  toggleSensorDataManager = new ToggleSensorDataManager();
  ppgSensorDataManager = new PpgSensorDataManager();

  #scalars: Map<SensorType, number> = new Map();
  get scalars() {
    return this.#scalars;
  }
  #counts: Map<SensorType, number> = new Map();
  get counts() {
    return this.#counts;
  }
  #ranges: Map<SensorType, SensorRange> = new Map();
  /** each sensor type's range, in its units, for those the device knows */
  get ranges() {
    return this.#ranges;
  }
  #units: Map<SensorTypeWithUnits, SensorTypeUnit<SensorTypeWithUnits> | undefined> = new Map();
  /** the units the device says its sensor types are in (undefined: a unit this SDK doesn't know); see getUnit */
  get units() {
    return this.#units;
  }
  /**
   * a sensor type's unit: the device's, or its first (default) in SensorTypeUnits - undefined for a sensor type with
   * one fixed unit, or a unit this SDK doesn't know
   */
  getUnit<T extends SensorType>(sensorType: T): SensorTypeUnit<T> | undefined {
    if (!(sensorType in SensorTypeUnits)) {
      return;
    }
    const sensorTypeWithUnits = sensorType as SensorTypeWithUnits;
    return (
      this.#units.has(sensorTypeWithUnits)
        ? this.#units.get(sensorTypeWithUnits)
        : SensorTypeUnits[sensorTypeWithUnits][0]
    ) as SensorTypeUnit<T> | undefined;
  }
  #motionAccuracy: MotionAccuracy = {};
  /** how far each part of the IMU can be trusted (see MotionAccuracy) */
  get motionAccuracy() {
    return this.#motionAccuracy;
  }
  /** a sensor type's accuracy: the lowest of the parts it's built from that the device reports (undefined: none) */
  getSensorAccuracy(sensorType: SensorType): MotionAccuracyLevel | undefined {
    const levels = (MotionSensorAccuracyParts[sensorType] ?? [])
      .map((part) => this.#motionAccuracy[part])
      .filter((level) => level != undefined);
    if (levels.length == 0) {
      return;
    }
    return MotionAccuracyLevels[Math.min(...levels.map((level) => MotionAccuracyLevels.indexOf(level)))];
  }
  #sizes: Map<SensorType, (Size2 | undefined)[]> = new Map();
  /**
   * the size in mm of each instance of each sensor type that has them, by index (e.g. all the pressure sensors as one,
   * or each trackpad by its trackpadIndex): undefined for one the device doesn't send a size for
   */
  get sizes() {
    return this.#sizes;
  }

  static AssertValidSensorType(sensorType: SensorType) {
    logger.assertEnumWithError(SensorTypes, sensorType);
  }
  static AssertValidSensorTypeEnum(sensorTypeEnum: number) {
    logger.assertTypeWithError(sensorTypeEnum, "number");
    logger.assertWithError(
      getSensorTypeFromId(sensorTypeEnum) != undefined,
      `invalid sensorTypeEnum ${sensorTypeEnum}`,
    );
  }

  #eventDispatcher!: SensorDataEventDispatcher & SensorMetaDataEventDispatcher;
  get eventDispatcher() {
    return this.#eventDispatcher;
  }
  set eventDispatcher(eventDispatcher) {
    if (this.#eventDispatcher == eventDispatcher) {
      return;
    }
    logger.assertWithError(
      !this.#eventDispatcher,
      "eventDispatcher already defined",
    );
    this.#eventDispatcher = eventDispatcher;
    this.pressureSensorDataManager.eventDispatcher =
      eventDispatcher as PressureSensorEventDispatcher;
    this.buttonSensorDataManager.eventDispatcher =
      eventDispatcher as ButtonSensorEventDispatcher;
    this.touchSensorDataManager.eventDispatcher =
      eventDispatcher as TouchSensorEventDispatcher;
    this.trackpadSensorDataManager.eventDispatcher =
      eventDispatcher as TrackpadSensorEventDispatcher;
    this.trackpadSensorDataManager.getTrackpadSize = (trackpadIndex) =>
      this.#sizes.get("trackpadTouches")?.[trackpadIndex];
    this.pressureSensorDataManager.getLayoutSize = () => this.#sizes.get("pressure")?.[0];
    this.toggleSensorDataManager.eventDispatcher =
      eventDispatcher as ToggleSensorEventDispatcher;
    this.ppgSensorDataManager.eventDispatcher =
      eventDispatcher as PpgSensorEventDispatcher;
  }

  get dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }

  parseMessage(
    messageType:
      | SensorDataMessageType
      | SensorMetaDataMessageType
      | TrackpadMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "getSensorScalars":
        this.#parseScalars(dataView);
        break;
      case "getSensorPositions":
        this.#parsePositions(dataView);
        break;
      case "getSensorSizes":
        this.#parseSizes(dataView);
        break;
      case "getSensorRanges":
        this.#parseRanges(dataView);
        break;
      case "getMotionAccuracy":
        this.#parseMotionAccuracy(dataView);
        break;
      case "getSensorUnits":
        this.#parseUnits(dataView);
        break;
      case "sensorData":
        this.#parseData(dataView);
        break;
      case "getSensorCounts":
        this.#parseCounts(dataView);
        break;
      case "getTrackpadInformation":
        this.trackpadSensorDataManager.parseInformation(dataView);
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  #parseScalars(dataView: DataView<ArrayBuffer>) {
    // [sensorType][scalar f32]
    for (let byteOffset = 0; byteOffset < dataView.byteLength; ) {
      const { sensorType, id, byteOffset: offset } = readSensorType(dataView, byteOffset);
      byteOffset = offset + 4;
      if (!sensorType) {
        logger.warn(`unknown sensorType ${id}`);
        continue;
      }
      const sensorScalar = dataView.getFloat32(offset, true);
      logger.log({ sensorType, sensorScalar });
      this.#scalars.set(sensorType, sensorScalar);
    }
  }

  /** [sensorType u8][count u8] then [x u16][y u16] (0 to 65535 = 0 to 1) for each sensor, for each sensor type */
  #parsePositions(dataView: DataView<ArrayBuffer>) {
    for (let byteOffset = 0; byteOffset + 2 <= dataView.byteLength; ) {
      const { sensorType, id: sensorTypeIndex, byteOffset: offset } = readSensorType(dataView, byteOffset);
      const count = dataView.getUint8(offset);
      byteOffset = offset + 1;
      const positionsDataView = new DataView(
        dataView.buffer,
        dataView.byteOffset + byteOffset,
        Math.min(count * 4, dataView.byteLength - byteOffset),
      );
      byteOffset += count * 4;
      switch (sensorType) {
        case "pressure":
          this.pressureSensorDataManager.parsePositions(positionsDataView);
          break;
        default:
          // (e.g. a sensor type this SDK doesn't know: skipped)
          logger.warn(
            `uncaught positions for sensorType "${sensorType ?? sensorTypeIndex}"`,
          );
          break;
      }
    }
  }

  /**
   * [sensorType u8][count u8] then [width u16][height u16] (0.1 mm) for each instance (e.g. each trackpad, by trackpad
   * index), for each sensor type
   */
  #parseSizes(dataView: DataView<ArrayBuffer>) {
    this.#sizes.clear();
    for (let byteOffset = 0; byteOffset + 2 <= dataView.byteLength; ) {
      const { sensorType, id: sensorTypeIndex, byteOffset: offset } = readSensorType(dataView, byteOffset);
      const count = dataView.getUint8(offset);
      byteOffset = offset + 1;
      const sizes: (Size2 | undefined)[] = [];
      for (
        let index = 0;
        index < count && byteOffset + 4 <= dataView.byteLength;
        index++, byteOffset += 4
      ) {
        // (mm, sent in 0.1 mm; 0 is no size)
        const width = dataView.getUint16(byteOffset, true) / 10;
        const height = dataView.getUint16(byteOffset + 2, true) / 10;
        sizes.push(width > 0 && height > 0 ? { width, height } : undefined);
      }
      if (!sensorType) {
        logger.warn(`unknown sensorType ${sensorTypeIndex}`);
        continue;
      }
      logger.log({ sensorType, sizes });
      if (!sizes.some(Boolean)) {
        // (no sizes: no entry)
        continue;
      }
      if (TrackpadSensorTypes.includes(sensorType as TrackpadSensorType)) {
        // (all the trackpad sensor types are from the same trackpads: their sizes are sent under one of them)
        TrackpadSensorTypes.forEach((trackpadSensorType) =>
          this.#sizes.set(trackpadSensorType, sizes),
        );
      } else {
        this.#sizes.set(sensorType, sizes);
      }
    }
  }

  /** [sensorType u8][min f32][max f32] */
  #parseRanges(dataView: DataView<ArrayBuffer>) {
    this.#ranges.clear();
    for (let byteOffset = 0; byteOffset + 9 <= dataView.byteLength; ) {
      const { sensorType, id, byteOffset: offset } = readSensorType(dataView, byteOffset);
      byteOffset = offset + 8;
      if (!sensorType || byteOffset > dataView.byteLength) {
        logger.warn(`unknown sensorType ${id}`);
        continue;
      }
      const min = dataView.getFloat32(offset, true);
      const max = dataView.getFloat32(offset + 4, true);
      this.#ranges.set(sensorType, { min, max });
    }
    logger.log({ ranges: this.#ranges });
  }

  /** [sensorType u8][unit u8] */
  #parseUnits(dataView: DataView<ArrayBuffer>) {
    this.#units.clear();
    for (let byteOffset = 0; byteOffset + 2 <= dataView.byteLength; ) {
      const { sensorType, id, byteOffset: offset } = readSensorType(dataView, byteOffset);
      byteOffset = offset + 1;
      if (!sensorType || byteOffset > dataView.byteLength) {
        logger.warn(`unknown sensorType ${id}`);
        continue;
      }
      if (!(sensorType in SensorTypeUnits)) {
        logger.warn(`sensorType "${sensorType}" has no units (one fixed unit)`);
        continue;
      }
      const sensorTypeWithUnits = sensorType as SensorTypeWithUnits;
      const unitIndex = dataView.getUint8(offset);
      const unit = SensorTypeUnits[sensorTypeWithUnits][unitIndex];
      if (!unit) {
        // (a unit added after this SDK: its values can't be read as any unit it knows)
        logger.warn(`unknown unit index ${unitIndex} for sensorType "${sensorType}"`);
      }
      this.#units.set(sensorTypeWithUnits, unit);
    }
    logger.log({ units: this.#units });
  }

  /** [part u8][length u8][accuracy u8] then, for "heading", [headingError u16 (0.1 degrees)]: the whole set, each time */
  #parseMotionAccuracy(dataView: DataView<ArrayBuffer>) {
    const motionAccuracy: MotionAccuracy = {};
    for (let byteOffset = 0; byteOffset + 2 <= dataView.byteLength; ) {
      const partIndex = dataView.getUint8(byteOffset);
      const length = dataView.getUint8(byteOffset + 1);
      byteOffset += 2;
      const part = MotionAccuracyParts[partIndex];
      if (part && length >= 1 && byteOffset + length <= dataView.byteLength) {
        motionAccuracy[part] = MotionAccuracyLevels[dataView.getUint8(byteOffset)] ?? "unreliable";
        if (part == "heading" && length >= 3) {
          motionAccuracy.headingError = dataView.getUint16(byteOffset + 1, true) / 10;
        }
      } else if (!part) {
        // (a part this SDK doesn't know: skipped)
        logger.log(`skipping motion accuracy part ${partIndex}`);
      }
      byteOffset += length;
    }
    this.#motionAccuracy = motionAccuracy;
    logger.log({ motionAccuracy });
    this.#eventDispatcher.dispatchEvent("motionAccuracy", { motionAccuracy });
  }

  #parseCounts(dataView: DataView<ArrayBuffer>) {
    // [sensorType][count u8]
    for (let byteOffset = 0; byteOffset < dataView.byteLength; ) {
      const { sensorType, id, byteOffset: offset } = readSensorType(dataView, byteOffset);
      byteOffset = offset + 1;
      if (!sensorType || byteOffset > dataView.byteLength) {
        logger.warn(`unknown sensorType ${id}`);
        continue;
      }
      const sensorCount = dataView.getUint8(offset);
      logger.log({ sensorType, sensorCount });
      this.#counts.set(sensorType, sensorCount);

      switch (sensorType) {
        case "pressure":
          this.pressureSensorDataManager.setNumberOfSensors(sensorCount);
          break;
        case "pressureRaw":
          // (the same sensors as "pressure")
          break;
        case "buttons":
          this.buttonSensorDataManager.numberOfButtons = sensorCount;
          break;
        case "touches":
          this.touchSensorDataManager.numberOfTouches = sensorCount;
          break;
        case "toggles":
          this.toggleSensorDataManager.numberOfToggles = sensorCount;
          break;
        default:
          if (
            CountablePpgSensorTypes.includes(
              sensorType as CountablePpgSensorType,
            )
          ) {
            this.ppgSensorDataManager.setNumberOfSensors(
              sensorType as CountablePpgSensorType,
              sensorCount,
            );
          } else {
            logger.warn(`uncaught count for sensorType "${sensorType}"`);
          }
          break;
      }
    }
  }

  allSensorTypes: SensorType[] = [];
  #parseData(dataView: DataView<ArrayBuffer>) {
    const context = parseSensorData(
      dataView,
      this.#parseDataCallback.bind(this),
    );
    const { messages, rawTimestamp, continues } = context;

    // (another update before the rest of the pending one arrived: the rest isn't coming)
    if (this.#pendingUpdate && this.#pendingUpdate.rawTimestamp != rawTimestamp) {
      this.#dispatchPendingUpdate(false);
    }
    this.#pendingUpdate ??= {
      rawTimestamp,
      update: { timestamp: context.timestamp, sensorTypes: [], isComplete: true },
    };
    const { update } = this.#pendingUpdate;

    messages.forEach(({ sensorType, message }) => {
      // (each sensor type's event right away, and its values in the update)
      this.dispatchEvent(sensorType, message);
      const { sensorType: _, timestamp: __, ...values } = message as Record<string, any>;
      Object.assign(update, values);
      update.sensorTypes.push(sensorType);
    });

    if (!continues) {
      this.#dispatchPendingUpdate(true);
    }
  }

  /** the update being received, while the device sends it in several messages */
  #pendingUpdate?: { rawTimestamp: number; update: SensorDataUpdate };
  #dispatchPendingUpdate(isComplete: boolean) {
    const pendingUpdate = this.#pendingUpdate;
    this.#pendingUpdate = undefined;
    if (!pendingUpdate || pendingUpdate.update.sensorTypes.length == 0) {
      return;
    }
    pendingUpdate.update.isComplete = isComplete;
    this.dispatchEvent("sensorData", pendingUpdate.update);
  }

  #parseDataCallback(
    sensorType: SensorType,
    dataView: DataView<ArrayBuffer>,
    context: SensorDataParseContext,
  ) {
    const { timestamp, messages } = context;

    const scalar = this.#scalars.get(sensorType) || 1;

    let sensorData = null;
    /** (more values for the message, next to the sensor type's own) */
    let extraMessage: object | undefined;
    switch (sensorType) {
      case "pressure":
        sensorData = this.pressureSensorDataManager.parseLoads(dataView, scalar);
        break;
      case "pressureRaw":
        sensorData = this.pressureSensorDataManager.parseRaw(dataView, scalar);
        break;
      case "pressureTotal":
        {
          const { pressureTotal, autoRangedTotal } =
            this.pressureSensorDataManager.parseTotal(dataView, scalar);
          sensorData = pressureTotal;
          extraMessage = { autoRangedTotal };
        }
        break;
      case "pressureCenter":
        sensorData = this.pressureSensorDataManager.parseCenter(dataView, scalar);
        break;
      case "pressureContactArea":
        sensorData = this.pressureSensorDataManager.parseContactArea(dataView);
        break;
      case "pressureContact":
        sensorData = this.pressureSensorDataManager.parseContact(dataView);
        break;
      case "acceleration":
      case "gravity":
      case "linearAcceleration":
      case "gyroscope":
      case "magnetometer":
      case "worldLinearAcceleration":
      case "worldGyroscope":
      case "worldMagnetometer":
      case "earthLinearAcceleration":
      case "earthGyroscope":
      case "earthMagnetometer":
      case "levelLinearAcceleration":
      case "levelGyroscope":
      case "levelMagnetometer":
        sensorData = this.motionSensorDataManager.parseVector3(
          dataView,
          scalar,
        );
        break;
      case "orientation":
      case "earthOrientation":
        sensorData = this.motionSensorDataManager.parseOrientation(
          dataView,
          scalar,
          sensorType == "earthOrientation",
        );
        break;
      case "stepCounter":
        sensorData = this.motionSensorDataManager.parseStepCounter(dataView);
        break;
      case "stepDetector":
        sensorData = {};
        break;
      case "activity":
        sensorData = this.motionSensorDataManager.parseActivity(dataView);
        break;
      case "posture":
        sensorData = this.motionSensorDataManager.parsePosture(dataView);
        break;
      case "tapDetector":
        sensorData = {};
        break;
      case "barometer":
        sensorData = this.barometerSensorDataManager.parseData(
          dataView,
          scalar,
        );
        break;
      case "buttons":
        sensorData = this.buttonSensorDataManager.parseData(dataView);
        break;
      case "touches":
        sensorData = this.touchSensorDataManager.parseData(dataView);
        break;
      case "toggles":
        sensorData = this.toggleSensorDataManager.parseData(dataView);
        break;
      case "camera":
        // we parse camera data using CameraManager
        return;
      case "microphone":
        // we parse microphone data using MicrophoneManager
        return;
      case "light":
        sensorData = this.lightSensorDataManager.parseData(dataView, scalar);
        break;
      case "temperature":
        sensorData = this.temperatureSensorDataManager.parseData(
          dataView,
          scalar,
        );
        break;
      case "trackpadBitmaps":
        sensorData = this.trackpadSensorDataManager.parseBitmaps(dataView);
        break;
      case "trackpadTouches":
        sensorData = this.trackpadSensorDataManager.parseTouches(dataView);
        break;
      case "trackpadTouchMovements":
        sensorData = this.trackpadSensorDataManager.parseTouchMovements(
          dataView,
          scalar,
        );
        break;
      case "trackpadTouchPositions":
        sensorData = this.trackpadSensorDataManager.parseTouchPositions(
          dataView,
          scalar,
        );
        break;
      case "trackpadGestures":
        sensorData = this.trackpadSensorDataManager.parseGestures(
          dataView,
          scalar,
        );
        break;
      case "trackpadTouchStrengths":
        sensorData = this.trackpadSensorDataManager.parseTouchStrengths(
          dataView,
          scalar,
        );
        break;
      case "trackpadTouchAreas":
        sensorData = this.trackpadSensorDataManager.parseTouchAreas(
          dataView,
          scalar,
        );
        break;
      case "trackpadHeatmaps":
        sensorData = this.trackpadSensorDataManager.parseHeatmaps(
          dataView,
          scalar,
        );
        break;
      case "ppgGreen":
        sensorData = this.ppgSensorDataManager.parsePpgGreen(dataView, scalar);
        break;
      case "ppgRed":
        sensorData = this.ppgSensorDataManager.parsePpgRed(dataView, scalar);
        break;
      case "ppgIr":
        sensorData = this.ppgSensorDataManager.parsePpgIr(dataView, scalar);
        break;
      case "ppgHeartRate":
        sensorData = this.ppgSensorDataManager.parsePpgHeartRate(
          dataView,
          scalar,
        );
        break;
      case "ppgPulseInterval":
        sensorData = this.ppgSensorDataManager.parsePpgPulseInterval(
          dataView,
          scalar,
        );
        break;
      case "ppgSpo2":
        sensorData = this.ppgSensorDataManager.parsePpgSpo2(dataView, scalar);
        break;
      case "ppgSpo2R":
        sensorData = this.ppgSensorDataManager.parsePpgSpo2R(dataView, scalar);
        break;
      case "ppgIsWearing":
        sensorData = this.ppgSensorDataManager.parsePpgWear(dataView);
        break;
      case "ppgGreenPerfusion":
        sensorData = this.ppgSensorDataManager.parsePpgGreenPerfusion(
          dataView,
          scalar,
        );
        break;
      case "ppgRedPerfusion":
        sensorData = this.ppgSensorDataManager.parsePpgRedPerfusion(
          dataView,
          scalar,
        );
        break;
      case "ppgIrPerfusion":
        sensorData = this.ppgSensorDataManager.parsePpgIrPerfusion(
          dataView,
          scalar,
        );
        break;
      default:
        logger.error(`uncaught sensorType "${sensorType}"`);
    }

    logger.assertWithError(
      sensorData != null,
      `no sensorData defined for sensorType "${sensorType}"`,
    );

    logger.log({ sensorType, sensorData });

    const message: Record<string, any> = {
      sensorType,
      [sensorType]: sensorData,
      ...extraMessage,
      timestamp,
    };
    const unit = this.getUnit(sensorType);
    if (unit) {
      message.unit = unit;
    }

    messages.push({
      sensorType,
      // @ts-expect-error
      message,
    });
  }

  /**
   * on a disconnection: no motion sensor types are being sent, so there's nothing to trust (an event, if it had any -
   * the device sends it again at the next connection)
   */
  clearMotionAccuracy() {
    if (Object.keys(this.#motionAccuracy).length == 0) {
      return;
    }
    this.#motionAccuracy = {};
    this.#eventDispatcher.dispatchEvent("motionAccuracy", { motionAccuracy: this.#motionAccuracy });
  }

  clear() {
    logger.log("clear");
    // (an update the device was still sending: what came of it)
    this.#dispatchPendingUpdate(false);
    this.clearMotionAccuracy();
    this.pressureSensorDataManager.clear();
    this.buttonSensorDataManager.clear();
    this.touchSensorDataManager.clear();
    this.trackpadSensorDataManager.clear();
    this.toggleSensorDataManager.clear();
    this.ppgSensorDataManager.clear();
  }
}

export default SensorDataManager;
