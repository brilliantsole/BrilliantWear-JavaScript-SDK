import { createConsole } from "../utils/Console.ts";
import CenterOfPressureHelper from "../sensor/pressure/CenterOfPressureHelper.ts";
import {
  PressureData,
  PressureSensorValue,
} from "../sensor/pressure/PressureSensorDataManager.ts";
import { CenterOfPressure } from "../sensor/pressure/CenterOfPressureHelper.ts";
import { Side, Sides } from "../InformationManager.ts";
import { DeviceEventMap } from "../Device.ts";
import RangeHelper from "../utils/RangeHelper.ts";

const _console = createConsole("DevicePairPressureSensorDataManager", {
  log: false,
});

export type DevicePairRawPressureData = { [side in Side]: PressureData };
export type DevicePairPressureTimestamps = { [side in Side]: number };

export interface DevicePairPressureData {
  sides: { [key in Side]: PressureData };
  sensors: { [key in Side]: PressureSensorValue[] };
  scaledSum: number;
  normalizedSum: number;
  /** whether both sides are calibrated (see PressureData.isCalibrated) */
  isCalibrated: boolean;
  center?: CenterOfPressure;
  normalizedCenter?: CenterOfPressure;
}

export interface DevicePairPressureDataEventMessage {
  pressure: DevicePairPressureData;
}

export interface DevicePairPressureDataEventMessages {
  pressure: DevicePairPressureDataEventMessage;
}

class DevicePairPressureSensorDataManager {
  #rawPressure: Partial<DevicePairRawPressureData> = {};
  #pressureTimestamps: Partial<DevicePairPressureTimestamps> = {};
  #centerOfPressureHelper = new CenterOfPressureHelper();

  #normalizedSumRangeHelper = new RangeHelper();

  constructor() {
    this.resetPressureRange();
  }

  resetPressureRange() {
    this.#centerOfPressureHelper.reset();
    this.#normalizedSumRangeHelper.reset();
  }

  onDevicePressureData(event: DeviceEventMap["pressure"]) {
    const { pressure, timestamp } = event.message;
    const { side } = event.target;
    _console.log({ pressure, side });
    this.#rawPressure[side] = pressure;
    this.#pressureTimestamps[side] = timestamp;
    if (this.#hasAllPressureData) {
      return this.#updatePressureData();
    } else {
      _console.log("doesn't have all pressure data yet...");
    }
  }

  get #hasAllPressureData() {
    const now = Date.now();
    const hasBothSides = Sides.every((side) => side in this.#rawPressure);
    const bothSidesAreRecent = Sides.every(
      (side) => now - this.#pressureTimestamps[side]! < 500,
    );
    return hasBothSides && bothSidesAreRecent;
  }

  #updatePressureData() {
    const pressureData: DevicePairPressureData = {
      scaledSum: 0,
      normalizedSum: 0,
      isCalibrated: Sides.every(
        (side) => this.#rawPressure[side]!.isCalibrated,
      ),
      sensors: { left: [], right: [] },
      sides: { left: this.#rawPressure.left!, right: this.#rawPressure.right! },
    };

    Sides.forEach((side) => {
      const sidePressure = this.#rawPressure[side]!;
      pressureData.sensors[side].push(...sidePressure.sensors);
    });

    Sides.forEach((side) => {
      const sidePressure = this.#rawPressure[side]!;
      pressureData.scaledSum += sidePressure.scaledSum;
    });
    pressureData.normalizedSum +=
      this.#normalizedSumRangeHelper.updateAndGetNormalization(
        pressureData.scaledSum,
      );

    // x: the right side's share of the pressure (0: all on the left foot, 1: all on the right). y: the center of each
    // side that has one, weighted by its pressure (so standing on one foot gives that foot's center)
    const sidesWithCenter = Sides.filter(
      (side) => this.#rawPressure[side]!.center,
    );
    if (sidesWithCenter.length > 0 && pressureData.scaledSum > 0) {
      const sidesWithCenterSum = sidesWithCenter.reduce(
        (sum, side) => sum + this.#rawPressure[side]!.scaledSum,
        0,
      );
      pressureData.center = {
        x: this.#rawPressure.right!.scaledSum / pressureData.scaledSum,
        y: 0,
      };
      sidesWithCenter.forEach((side) => {
        const sidePressureData = this.#rawPressure[side]!;
        pressureData.center!.y +=
          sidePressureData.center!.y *
          (sidePressureData.scaledSum / sidesWithCenterSum);
      });

      pressureData.normalizedCenter =
        this.#centerOfPressureHelper.updateAndGetNormalization(
          pressureData.center,
        );
    }

    _console.log({ devicePairPressureData: pressureData });

    return pressureData;
  }
}

export default DevicePairPressureSensorDataManager;
