import { createLogger } from "../utils/Logger.ts";
import CenterOfPressureHelper from "../sensor/pressure/CenterOfPressureHelper.ts";
import { CenterOfPressure } from "../sensor/pressure/CenterOfPressureHelper.ts";
import { Side, Sides } from "../InformationManager.ts";
import { DeviceEventMap } from "../DeviceEvents.ts";
import RangeHelper from "../utils/RangeHelper.ts";

const logger = createLogger("DevicePairPressureSensorDataManager", {
  log: false,
});

/** one side's latest "pressureTotal", and "pressureCenter" while it's down */
export interface DevicePairSidePressure {
  total: number;
  /** the side's center (its `pressureCenter.normalizedPosition`): a fraction of its layout */
  normalizedCenter?: CenterOfPressure;
}

/**
 * Both insoles' pressure together, from each side's "pressureTotal" (and "pressureCenter" while it's down): enable
 * those sensor types on both
 */
export interface DevicePairPressureData {
  sides: { [side in Side]: DevicePairSidePressure };
  /** both sides' totals averaged (0 to 1) */
  total: number;
  /** total relative to the range it's been in (see autoRange) */
  autoRangedTotal: number;
  /**
   * fractions (0 to 1) - x: the right side's share of the total (0: all on the left foot, 1: all on the right). y: the
   * down sides' centers, weighted by their totals (so standing on one foot gives that foot's center)
   */
  normalizedCenter?: CenterOfPressure;
  /** normalizedCenter relative to the range it's been in (see autoRange) */
  autoRangedCenter?: CenterOfPressure;
}

export interface DevicePairPressureDataEventMessage {
  pressure: DevicePairPressureData;
}

export interface DevicePairPressureDataEventMessages {
  pressure: DevicePairPressureDataEventMessage;
}

/** a side's data older than this doesn't count (ms) */
const maxAge = 500;

class DevicePairPressureSensorDataManager {
  #totals: Partial<Record<Side, { total: number; time: number }>> = {};
  #centers: Partial<Record<Side, { center: CenterOfPressure; time: number }>> = {};
  #centerOfPressureHelper = new CenterOfPressureHelper();
  #totalRangeHelper = new RangeHelper();

  constructor() {
    this.resetPressureRange();
  }

  resetPressureRange() {
    this.#centerOfPressureHelper.reset();
    this.#totalRangeHelper.reset();
  }

  /** a side's center, while it's down (the device only sends it then) */
  onDevicePressureCenter(event: DeviceEventMap["pressureCenter"]) {
    const { side } = event.target;
    this.#centers[side] = { center: event.message.pressureCenter.normalizedPosition, time: Date.now() };
  }
  /** a side's foot went up: no center until it's down again */
  onDevicePressureUp(side: Side) {
    delete this.#centers[side];
  }
  /** a side's total: once both sides have a recent one, the pair's pressure */
  onDevicePressureTotal(event: DeviceEventMap["pressureTotal"]) {
    const { side } = event.target;
    const now = Date.now();
    this.#totals[side] = { total: event.message.pressureTotal, time: now };
    const isRecent = (time?: number) => time != undefined && now - time < maxAge;
    if (!Sides.every((side) => isRecent(this.#totals[side]?.time))) {
      logger.log("doesn't have both sides' totals yet...");
      return;
    }

    const sides = Object.fromEntries(
      Sides.map((side) => {
        const sidePressure: DevicePairSidePressure = { total: this.#totals[side]!.total };
        const center = this.#centers[side];
        if (center && isRecent(center.time)) {
          sidePressure.normalizedCenter = center.center;
        }
        return [side, sidePressure];
      }),
    ) as Record<Side, DevicePairSidePressure>;

    const sum = sides.left.total + sides.right.total;
    const pressureData: DevicePairPressureData = {
      sides,
      total: sum / 2,
      autoRangedTotal: this.#totalRangeHelper.updateAndGetNormalization(sum / 2),
    };

    const sidesWithCenter = Sides.filter((side) => sides[side].normalizedCenter);
    const sidesWithCenterSum = sidesWithCenter.reduce((total, side) => total + sides[side].total, 0);
    if (sidesWithCenter.length > 0 && sum > 0 && sidesWithCenterSum > 0) {
      pressureData.normalizedCenter = {
        x: sides.right.total / sum,
        y: sidesWithCenter.reduce(
          (y, side) => y + sides[side].normalizedCenter!.y * (sides[side].total / sidesWithCenterSum),
          0,
        ),
      };
      pressureData.autoRangedCenter = this.#centerOfPressureHelper.updateAndGetNormalization(
        pressureData.normalizedCenter,
      );
    }

    logger.log({ devicePairPressureData: pressureData });
    return pressureData;
  }
}

export default DevicePairPressureSensorDataManager;
