// Ongoing calibration for pressure sensors that read above 0 with no weight on them (e.g. an insole in a tight shoe).
//
// Like a gyroscope's offset correction (only adjusted while the gyro is still), each sensor's baseline is only adjusted
// while the foot is unloaded: when the total pressure dips close to the lowest it's been recently, and it's been
// ranging enough to mean steps are happening. Only short dips count (a step's swing): a longer one (e.g. sitting
// down after standing) could still have weight on it. Standing, sitting or shifting weight slightly doesn't change the
// baselines, so a steady load never fades away.
//
// Until the first steps the baselines are 0, so a tight shoe's pressure counts as load (see isCalibrated).
//
// The timings and thresholds are placeholders until they're tuned against recordings.

/** how fast the recent low/high of the total pressure follow it back (seconds) */
const totalRangeTimeConstant = 5;
/** a dip starts when the total is within this fraction of its recent range above its recent low */
const unloadedFraction = 0.15;
/** a dip ends (as a step) when the total rises back above this fraction of its recent range */
const reloadedFraction = 0.5;
/** the smallest recent range of the total (as scaled values) that means steps are happening */
const minimumTotalRange = 0.05;
/** ...and as a fraction of its recent high (so noise on a heavy load doesn't look like steps) */
const minimumRelativeTotalRange = 0.3;
/** the shortest and longest dips that count as unloaded (seconds) - a step's swing is about 0.4s */
const minDipTime = 0.1;
const maxDipTime = 1;
/** how far each dip moves the baselines to the sensors' average values during it (0 to 1) */
const baselineAmountPerDip = 0.5;
/** how many dips are needed before the baselines are trusted */
const calibratedDips = 2;
/** how fast the peaks used for normalizing decay (seconds) */
const peakTimeConstant = 60;
/** the longest gap between samples that's used for the filters, so a pause doesn't count as a long time (seconds) */
const maxTimeStep = 0.5;

function getFilterAmount(timeStep: number, timeConstant: number) {
  return 1 - Math.exp(-timeStep / timeConstant);
}

class PressureBaseline {
  #baselines: number[] = [];
  /** each sensor's value with no weight on it */
  get baselines() {
    return this.#baselines;
  }

  #numberOfDips = 0;
  /** whether there have been enough dips for the baselines to be trusted */
  get isCalibrated() {
    return this.#numberOfDips >= calibratedDips;
  }

  // the current dip
  #dipTime = 0;
  #dipSums: number[] = [];
  #dipCount = 0;

  #totalLow?: number;
  #totalHigh?: number;
  #sensorPeaks: number[] = [];
  #sumPeak = 0;
  #lastTime?: number;

  reset(numberOfSensors: number) {
    this.#baselines = new Array(numberOfSensors).fill(0);
    this.#sensorPeaks = new Array(numberOfSensors).fill(0);
    this.#sumPeak = 0;
    this.#numberOfDips = 0;
    this.#resetDip();
    this.#totalLow = undefined;
    this.#totalHigh = undefined;
    this.#lastTime = undefined;
  }

  #resetDip() {
    this.#dipTime = 0;
    this.#dipSums = new Array(this.#baselines.length).fill(0);
    this.#dipCount = 0;
  }

  /** updates the baselines and peaks from a sample's scaled values (call before the get... methods) */
  update(scaledValues: number[]) {
    const now = performance.now();
    const timeStep = Math.min(
      this.#lastTime == undefined ? 0 : (now - this.#lastTime) / 1000,
      maxTimeStep,
    );
    this.#lastTime = now;

    let total = 0;
    scaledValues.forEach((value) => (total += value));

    if (this.#totalLow == undefined || this.#totalHigh == undefined) {
      this.#totalLow = this.#totalHigh = total;
    }
    const rangeAmount = getFilterAmount(timeStep, totalRangeTimeConstant);
    this.#totalLow = Math.min(
      total,
      this.#totalLow + (total - this.#totalLow) * rangeAmount,
    );
    this.#totalHigh = Math.max(
      total,
      this.#totalHigh + (total - this.#totalHigh) * rangeAmount,
    );

    const totalRange = this.#totalHigh - this.#totalLow;
    const isRanging =
      totalRange >= minimumTotalRange &&
      totalRange >= this.#totalHigh * minimumRelativeTotalRange;
    const level = isRanging ? (total - this.#totalLow) / totalRange : 0;
    const isInDip = this.#dipCount > 0;

    if (!isRanging) {
      // (no steps - e.g. standing or sitting still)
      if (isInDip) {
        this.#resetDip();
      }
    } else if (
      level <= unloadedFraction ||
      (isInDip && level < reloadedFraction)
    ) {
      this.#dipTime += timeStep;
      if (level <= unloadedFraction) {
        this.#dipCount++;
        scaledValues.forEach((value, index) => (this.#dipSums[index] += value));
      }
    } else if (isInDip) {
      // (the total rose back up - if the dip was short enough to be a step's swing, move the baselines to its average
      // values)
      if (this.#dipTime >= minDipTime && this.#dipTime <= maxDipTime) {
        const amount = this.#numberOfDips == 0 ? 1 : baselineAmountPerDip;
        this.#baselines.forEach((baseline, index) => {
          const average = this.#dipSums[index] / this.#dipCount;
          this.#baselines[index] += (average - baseline) * amount;
        });
        this.#numberOfDips++;
      }
      this.#resetDip();
    }

    const peakDecay = 1 - getFilterAmount(timeStep, peakTimeConstant);
    let sum = 0;
    scaledValues.forEach((value, index) => {
      const loadedValue = this.getLoadedValue(value, index);
      sum += loadedValue;
      this.#sensorPeaks[index] = Math.max(
        loadedValue,
        this.#sensorPeaks[index] * peakDecay,
      );
    });
    this.#sumPeak = Math.max(sum, this.#sumPeak * peakDecay);
  }

  /** the value above the sensor's baseline */
  getLoadedValue(scaledValue: number, index: number) {
    return Math.max(0, scaledValue - (this.#baselines[index] ?? 0));
  }
  /** the loaded value relative to the sensor's recent peak (0 to 1) */
  getNormalizedValue(loadedValue: number, index: number) {
    const peak = this.#sensorPeaks[index];
    return peak > 0 ? Math.min(1, loadedValue / peak) : 0;
  }
  /** the sum of the loaded values relative to its recent peak (0 to 1) */
  getNormalizedSum(sum: number) {
    return this.#sumPeak > 0 ? Math.min(1, sum / this.#sumPeak) : 0;
  }
}

export default PressureBaseline;
