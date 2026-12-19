import { createConsole } from "../../utils/Console.ts";
import CenterOfPressureHelper from "./CenterOfPressureHelper.ts";
import PressureBaseline from "./PressureBaseline.ts";

const _console = createConsole("PressureSensorDataManager", { log: false });

export const PressureSensorTypes = ["pressure"] as const;
export type PressureSensorType = (typeof PressureSensorTypes)[number];

export const ContinuousPressureSensorTypes = PressureSensorTypes;
export type ContinuousPressureSensorType =
  (typeof ContinuousPressureSensorTypes)[number];

import { Vector2 } from "../../utils/MathUtils.ts";
export type PressureSensorPosition = Vector2;

import { CenterOfPressure } from "./CenterOfPressureHelper.ts";
import Device from "../../Device.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import autoBind from "auto-bind";

export interface PressureSensorValue {
  /** undefined if the device doesn't say where its sensors are */
  position?: PressureSensorPosition;
  rawValue: number;
  /** rawValue, scaled by the device's pressure scalar and divided by the number of sensors */
  scaledValue: number;
  /** scaledValue above the sensor's baseline (what it reads with no weight on it - see PressureData.isCalibrated) */
  truncatedScaledValue: number;
  /** truncatedScaledValue relative to its recent peak (0 to 1) */
  normalizedValue: number;
  /** the sensor's share of scaledSum (0 if there's no center) */
  weightedValue: number;
}

export interface PressureData {
  sensors: PressureSensorValue[];
  /** the sum of the sensors' truncatedScaledValues */
  scaledSum: number;
  /** scaledSum relative to its recent peak (0 to 1) */
  normalizedSum: number;
  /**
   * whether the sensors' baselines have been found (they're learned while the foot is unloaded, e.g. between steps -
   * until then they're 0, so a tight shoe's pressure counts as load)
   */
  isCalibrated: boolean;
  /** where the pressure is, from the sensors' positions (if the device has them, and there's enough pressure) */
  center?: CenterOfPressure;
  /** center, normalized by the range it's been in (see autoRange) */
  normalizedCenter?: CenterOfPressure;
}

export interface PressureDataEventMessages {
  pressure: { pressure: PressureData };
}

export const PressureSensorEventTypes = [
  "pressureAutoRangeEnabled",
  "pressureAutoRangeDisabled",
  "pressureAutoRange",
] as const;
export type PressureSensorEventType = (typeof PressureSensorEventTypes)[number];

export interface PressureSensorEventMessages {
  pressureAutoRangeEnabled: {};
  pressureAutoRangeDisabled: {};
  pressureAutoRange: {
    pressureAutoRange: boolean;
  };
}

export type PressureSensorEventDispatcher = EventDispatcher<
  Device,
  PressureSensorEventType,
  PressureSensorEventMessages
>;

export const DefaultNumberOfPressureSensors = 8;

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
    _console.assertWithError(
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
    _console.assertTypeWithError(numberOfSensors, "number");
    if (this.#numberOfSensors == numberOfSensors) {
      return;
    }
    this.#numberOfSensors = numberOfSensors;
    _console.log({ numberOfSensors });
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

    _console.log({ positions });

    this.#positions = positions;
    this.#onSensorsUpdated();
  }
  #onSensorsUpdated() {
    if (
      this.#positions.length > 0 &&
      this.numberOfSensors > 0 &&
      this.#positions.length != this.numberOfSensors
    ) {
      _console.warn(
        `${this.#positions.length} pressure sensor positions for ${this.numberOfSensors} sensors - ignoring the positions`,
      );
    }
    this.resetRange();
  }

  #baseline = new PressureBaseline();

  #centerOfPressureHelper = new CenterOfPressureHelper();

  /** forgets the sensors' baselines and peaks, and the center's range */
  resetRange() {
    this.#baseline.reset(this.numberOfSensors);
    this.#centerOfPressureHelper.reset();
  }

  #autoRange = true;
  /** whether the sensors' baselines and peaks, and the center's range, keep being learned */
  get autoRange() {
    return this.#autoRange;
  }
  setAutoRange(newAutoRange: boolean) {
    if (this.#autoRange == newAutoRange) {
      return;
    }
    this.#autoRange = newAutoRange;
    _console.log({ autoRange: this.autoRange });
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

  #scaledSumThreshold = 0.05;
  parseData(dataView: DataView<ArrayBuffer>, scalar: number) {
    const scaledValues: number[] = [];
    const rawValues: number[] = [];
    for (
      let index = 0, byteOffset = 0;
      byteOffset + 2 <= dataView.byteLength && index < this.numberOfSensors;
      index++, byteOffset += 2
    ) {
      const rawValue = dataView.getUint16(byteOffset, true);
      rawValues.push(rawValue);
      scaledValues.push((rawValue * scalar) / this.numberOfSensors);
    }
    // (autoRange: keep learning the baselines and peaks)
    if (this.autoRange) {
      this.#baseline.update(scaledValues);
    }

    const pressureData: PressureData = {
      sensors: [],
      scaledSum: 0,
      normalizedSum: 0,
      isCalibrated: this.#baseline.isCalibrated,
    };
    scaledValues.forEach((scaledValue, index) => {
      const truncatedScaledValue = this.#baseline.getLoadedValue(
        scaledValue,
        index,
      );
      pressureData.sensors[index] = {
        rawValue: rawValues[index],
        scaledValue,
        truncatedScaledValue,
        normalizedValue: this.#baseline.getNormalizedValue(
          truncatedScaledValue,
          index,
        ),
        position: this.positions[index],
        weightedValue: 0,
      };
      pressureData.scaledSum += truncatedScaledValue;
    });
    pressureData.normalizedSum = this.#baseline.getNormalizedSum(
      pressureData.scaledSum,
    );

    const isPressureAboveThreshold =
      pressureData.scaledSum > this.#scaledSumThreshold;
    // _console.log({
    //   isPressureAboveThreshold,
    //   scaledSum: pressureData.scaledSum,
    //   scaledSumThreshold: this.#scaledSumThreshold,
    // });

    // (the center needs to know where the sensors are)
    if (isPressureAboveThreshold && this.hasPositions) {
      pressureData.center = { x: 0, y: 0 };
      pressureData.sensors.forEach((sensor) => {
        sensor.weightedValue =
          sensor.truncatedScaledValue / pressureData.scaledSum;
        pressureData.center!.x += sensor.position!.x * sensor.weightedValue;
        pressureData.center!.y += sensor.position!.y * sensor.weightedValue;
      });
      if (this.autoRange) {
        this.#centerOfPressureHelper.update(pressureData.center);
      }
      pressureData.normalizedCenter =
        this.#centerOfPressureHelper.getNormalization(pressureData.center);
      // _console.log(pressureData.center);
    }

    //_console.log({ pressureData });
    return pressureData;
  }
}

export default PressureSensorDataManager;
