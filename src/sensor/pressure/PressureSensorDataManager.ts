import { createLogger } from "../../utils/Logger.ts";
import CenterOfPressureHelper from "./CenterOfPressureHelper.ts";

const logger = createLogger("PressureSensorDataManager", { log: false });

/**
 * What a device with pressure sensors sends, each a sensor type with its own rate. The device calibrates them (each
 * sensor's baseline, learned while it's awake - see device.pressureCalibration), so every app and client gets the same
 * values:
 * - "pressure": each sensor's load, its reading above its baseline x its gain, in the event's `unit` (0 to 1 when
 *   "relative", the default; newtons for a device with calibrated load cells - see PressureLoadUnits)
 * - "pressureRaw": the readings (0 to 1 of the ADC's range)
 * - "pressureTotal": "relative": the loads averaged, weighted by each sensor's area (0 to 1); "newton": the total force
 * - "pressureCenter": where the loads are (0 to 1 of the layout's area), only while down - needs positions
 * - "pressureContactArea": how many sensors have a load
 * - "pressureContact": down or up, when it changes (and once when it's turned on)
 */
export const PressureSensorTypes = [
  "pressure",
  "pressureRaw",
  "pressureTotal",
  "pressureCenter",
  "pressureContactArea",
  "pressureContact",
] as const;
export type PressureSensorType = (typeof PressureSensorTypes)[number];

/**
 * the units of the pressure loads ("pressure" and "pressureTotal"), which depend on the hardware - the device says
 * which (the first is the default, for a device that doesn't):
 * - "relative": 0 to 1 of the sensor's full scale (eg an FSR insole's, after its calibration)
 * - "newton": force (eg a calibrated load cell's)
 *
 * New units are added at the end (the device sends their index)
 */
export const PressureLoadUnits = ["relative", "newton"] as const;
export type PressureLoadUnit = (typeof PressureLoadUnits)[number];

export const ContinuousPressureSensorTypes = [
  "pressure",
  "pressureRaw",
  "pressureTotal",
  "pressureCenter",
  "pressureContactArea",
] as const;
export type ContinuousPressureSensorType =
  (typeof ContinuousPressureSensorTypes)[number];

import { Size2, Vector2 } from "../../utils/MathUtils.ts";
export type PressureSensorPosition = Vector2;

import { CenterOfPressure } from "./CenterOfPressureHelper.ts";
import Device from "../../Device.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import autoBind from "auto-bind";

/*
 * Positions come in two forms (as on trackpads), with y up and from the layout's bottom left:
 * - `normalizedPosition`: a fraction of the layout's width (x) and height (y), 0 to 1
 * - `position`: in mm on the layout (undefined if the device doesn't send the layout's size: `device.sensorSizes`)
 * and values marked `autoRanged` are relative to the range they've been in so far (see autoRange)
 */

export interface PressureSensorValue {
  /** the sensor's reading above its baseline, x its gain, in the event's `unit` (0 to 1 when "relative") */
  load: number;
  /** the load relative to its recent peak (0 to 1; see autoRange) */
  autoRangedLoad: number;
  /** where the sensor is: a fraction of the layout's width and height (undefined if the device doesn't say) */
  normalizedPosition?: PressureSensorPosition;
  /** where the sensor is, in mm (undefined if the device doesn't say, or doesn't send the layout's size) */
  position?: PressureSensorPosition;
}

/** where the load is (the center of pressure) */
export interface PressureCenter {
  /** a fraction of the layout's width and height (0 to 1), from its bottom left, y up */
  normalizedPosition: CenterOfPressure;
  /** in mm from the layout's bottom left, y up (undefined if the device doesn't send the layout's size) */
  position?: CenterOfPressure;
  /** relative to the range the center has been in so far (0 to 1; see autoRange) */
  autoRangedPosition: CenterOfPressure;
}

export interface PressureData {
  sensors: PressureSensorValue[];
}

/** how many of the sensors have a load */
export interface PressureContactArea {
  count: number;
  /** count / the number of sensors (0 to 1) */
  fraction: number;
}

export interface PressureDataEventMessages {
  pressure: {
    pressure: PressureData;
    /** the loads' unit (undefined: a unit added after this SDK version) */
    unit?: PressureLoadUnit;
  };
  /** each sensor's reading, 0 to 1 of the ADC's range */
  pressureRaw: { pressureRaw: number[] };
  /** pressureTotal: in the event's `unit` (0 to 1 when "relative"); autoRangedTotal: relative to its recent peak (see autoRange) */
  pressureTotal: {
    pressureTotal: number;
    autoRangedTotal: number;
    /** the total's unit (undefined: a unit added after this SDK version) */
    unit?: PressureLoadUnit;
  };
  /** where the load is (only sent while down) */
  pressureCenter: { pressureCenter: PressureCenter };
  pressureContactArea: { pressureContactArea: PressureContactArea };
  pressureContact: { pressureContact: { isDown: boolean } };
}

export const PressureSensorEventTypes = [
  "pressureAutoRangeEnabled",
  "pressureAutoRangeDisabled",
  "pressureAutoRange",
  /** the "pressureContact" sensor type's changes, like "buttonDown"/"buttonUp" */
  "pressureDown",
  "pressureUp",
] as const;
export type PressureSensorEventType = (typeof PressureSensorEventTypes)[number];

export interface PressureSensorEventMessages {
  pressureAutoRangeEnabled: {};
  pressureAutoRangeDisabled: {};
  pressureAutoRange: {
    pressureAutoRange: boolean;
  };
  pressureDown: {};
  pressureUp: {};
}

export type PressureSensorEventDispatcher = EventDispatcher<
  Device,
  PressureSensorEventType,
  PressureSensorEventMessages
>;

export const DefaultNumberOfPressureSensors = 8;

/** how fast the peaks used for normalizing decay (s) */
const peakTimeConstant = 60;
/** the longest gap between samples that counts, so a pause doesn't count as a long time (s) */
const maxTimeStep = 0.5;

/** a value relative to its recent peak (0 to 1): the peak decays slowly, so it follows what the app sees */
class PeakNormalizer {
  #peak = 0;
  #lastTime?: number;
  reset() {
    this.#peak = 0;
    this.#lastTime = undefined;
  }
  update(value: number) {
    const now = performance.now();
    const timeStep = Math.min(
      this.#lastTime == undefined ? 0 : (now - this.#lastTime) / 1000,
      maxTimeStep,
    );
    this.#lastTime = now;
    this.#peak = Math.max(value, this.#peak * Math.exp(-timeStep / peakTimeConstant));
  }
  getNormalization(value: number) {
    return this.#peak > 0 ? Math.min(1, value / this.#peak) : 0;
  }
}

class PressureSensorDataManager {
  constructor() {
    autoBind(this);
  }

  #eventDispatcher!: PressureSensorEventDispatcher;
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
  }
  get dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }

  #positions: PressureSensorPosition[] = [];
  /** one per sensor, or none if the device doesn't say where they are (then there's no center of pressure) */
  get positions() {
    return this.#positions.length == this.numberOfSensors
      ? this.#positions
      : [];
  }
  get hasPositions() {
    return this.numberOfSensors > 0 && this.positions.length > 0;
  }

  #numberOfSensors = 0;
  /** from the device's sensor counts */
  get numberOfSensors() {
    return this.#numberOfSensors;
  }
  setNumberOfSensors(numberOfSensors: number) {
    logger.assertTypeWithError(numberOfSensors, "number");
    if (this.#numberOfSensors == numberOfSensors) {
      return;
    }
    this.#numberOfSensors = numberOfSensors;
    logger.log({ numberOfSensors });
    this.#onSensorsUpdated();
  }

  parsePositions(dataView: DataView<ArrayBuffer>) {
    const positions: PressureSensorPosition[] = [];

    for (
      let pressureSensorIndex = 0, byteOffset = 0;
      byteOffset + 4 <= dataView.byteLength;
      pressureSensorIndex++, byteOffset += 4
    ) {
      positions.push({
        x: dataView.getUint16(byteOffset, true) / 65535,
        y: dataView.getUint16(byteOffset + 2, true) / 65535,
      });
    }

    logger.log({ positions });

    this.#positions = positions;
    this.#onSensorsUpdated();
  }
  #onSensorsUpdated() {
    if (
      this.#positions.length > 0 &&
      this.numberOfSensors > 0 &&
      this.#positions.length != this.numberOfSensors
    ) {
      logger.warn(
        `${this.#positions.length} pressure sensor positions for ${this.numberOfSensors} sensors - ignoring the positions`,
      );
    }
    this.resetRange();
  }

  // NORMALIZATION (per app: the device's values don't change)
  #loadPeaks: PeakNormalizer[] = [];
  #totalPeak = new PeakNormalizer();
  #centerRange = new CenterOfPressureHelper();

  /**
   * forgets the recent peaks and the center's range that the normalized values are relative to (not the device's
   * baselines: see device.resetPressureCalibration)
   */
  resetRange() {
    this.#loadPeaks = Array.from({ length: this.numberOfSensors }, () => new PeakNormalizer());
    this.#totalPeak.reset();
    this.#centerRange.reset();
  }

  #autoRange = true;
  /** whether the recent peaks and the center's range that the normalized values are relative to keep being learned */
  get autoRange() {
    return this.#autoRange;
  }
  setAutoRange(newAutoRange: boolean) {
    if (this.#autoRange == newAutoRange) {
      return;
    }
    this.#autoRange = newAutoRange;
    logger.log({ autoRange: this.autoRange });
    this.dispatchEvent("pressureAutoRange", {
      pressureAutoRange: this.autoRange,
    });
    if (this.autoRange) {
      this.dispatchEvent("pressureAutoRangeEnabled", {});
    } else {
      this.dispatchEvent("pressureAutoRangeDisabled", {});
    }
  }
  toggleAutoRange() {
    this.setAutoRange(!this.autoRange);
  }

  // PARSING

  #parseUint16s(dataView: DataView<ArrayBuffer>, scalar: number) {
    const values: number[] = [];
    for (
      let byteOffset = 0;
      byteOffset + 2 <= dataView.byteLength && values.length < this.numberOfSensors;
      byteOffset += 2
    ) {
      values.push(dataView.getUint16(byteOffset, true) * scalar);
    }
    return values;
  }

  /** "pressure": each sensor's load */
  parseLoads(dataView: DataView<ArrayBuffer>, scalar: number): PressureData {
    const loads = this.#parseUint16s(dataView, scalar);
    if (this.#loadPeaks.length != loads.length) {
      this.#loadPeaks = loads.map(() => new PeakNormalizer());
    }
    const sensors = loads.map((load, index) => {
      const peak = this.#loadPeaks[index];
      if (this.autoRange) {
        peak.update(load);
      }
      const sensor: PressureSensorValue = {
        load,
        autoRangedLoad: peak.getNormalization(load),
      };
      const normalizedPosition = this.positions[index];
      if (normalizedPosition) {
        sensor.normalizedPosition = normalizedPosition;
        sensor.position = this.#toMm(normalizedPosition);
      }
      return sensor;
    });
    return { sensors };
  }
  /** "pressureRaw": the readings */
  parseRaw(dataView: DataView<ArrayBuffer>, scalar: number) {
    return this.#parseUint16s(dataView, scalar);
  }
  /** "pressureTotal" */
  parseTotal(dataView: DataView<ArrayBuffer>, scalar: number) {
    const pressureTotal = dataView.byteLength >= 2 ? dataView.getUint16(0, true) * scalar : 0;
    if (this.autoRange) {
      this.#totalPeak.update(pressureTotal);
    }
    return { pressureTotal, autoRangedTotal: this.#totalPeak.getNormalization(pressureTotal) };
  }
  /** "pressureCenter" (only sent while down) */
  parseCenter(dataView: DataView<ArrayBuffer>, scalar: number): PressureCenter {
    const normalizedPosition: CenterOfPressure = {
      x: dataView.getUint16(0, true) * scalar,
      y: dataView.getUint16(2, true) * scalar,
    };
    if (this.autoRange) {
      this.#centerRange.update(normalizedPosition);
    }
    return {
      normalizedPosition,
      position: this.#toMm(normalizedPosition),
      autoRangedPosition: this.#centerRange.getNormalization(normalizedPosition),
    };
  }

  /** the layout's size in mm, if the device sent it */
  getLayoutSize?: () => Size2 | undefined;
  /** a fraction of the layout in mm (undefined if its size isn't known) */
  #toMm(normalized: Vector2): Vector2 | undefined {
    const size = this.getLayoutSize?.();
    if (!size) {
      return;
    }
    return { x: normalized.x * size.width, y: normalized.y * size.height };
  }
  /** "pressureContactArea" */
  parseContactArea(dataView: DataView<ArrayBuffer>): PressureContactArea {
    const count = dataView.byteLength >= 1 ? dataView.getUint8(0) : 0;
    return {
      count,
      fraction: this.numberOfSensors > 0 ? count / this.numberOfSensors : 0,
    };
  }
  /** on a disconnection: up (the device sends its state again when "pressureContact" is turned on) */
  clear() {
    this.#isDown = false;
  }
  /** whether it's down, from the last "pressureContact" (false before one) */
  #isDown = false;
  get isDown() {
    return this.#isDown;
  }
  /**
   * "pressureContact": also dispatches "pressureDown" or "pressureUp" when it changes (the device sends the current
   * state when "pressureContact" is turned on: a "pressureDown" if it's already down, nothing if it's up)
   */
  parseContact(dataView: DataView<ArrayBuffer>) {
    const isDown = dataView.byteLength >= 1 && dataView.getUint8(0) != 0;
    if (isDown != this.#isDown) {
      this.#isDown = isDown;
      this.dispatchEvent(isDown ? "pressureDown" : "pressureUp", {});
    }
    return { isDown };
  }
}

export default PressureSensorDataManager;
