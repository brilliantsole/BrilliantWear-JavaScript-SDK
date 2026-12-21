import { Vector2 } from "../../utils/MathUtils.ts";

/** a moment of the gain calibration: each sensor's load (0 to 1, as sent), and the foot's tilt (eg roll and pitch) */
export interface PressureGainSample {
  loads: number[];
  tilt: Vector2;
}

export interface PressureGainFit {
  /**
   * the gains to set (eg device.setPressureConfiguration({ gains })): the current gains, corrected. Their average over
   * the sensors that had a load stays the same. A sensor with little coverage stays near its gain, and a quiet one
   * keeps it
   */
  gains: number[];
  /**
   * how much of the time each sensor carried a real share of the load, 0 to 1: the gains of sensors under
   * minimumCoverage are guesses, so lean further toward them (and record again)
   */
  coverage: number[];
  /**
   * the sensors that never had a load while others did: dead, or never leaned on (their gains stay). The fit expects
   * every sensor to work (a dead one's share is missing from the total), so with a dead sensor its gains are unreliable
   */
  quietSensors: number[];
  /** how many samples were left out because a sensor was at its maximum (saturated: its load is unknown) */
  numberOfSaturatedSamples: number;
  /** how much the total load wandered while leaning, as a share of it (it should stay the same: the same weight) */
  totalVariation: number;
  /** ...with the gains as they were */
  totalVariationBefore: number;
  /** how well the center follows the tilt, 0 to 1 */
  tiltFit: number;
  /** ...with the gains as they were */
  tiltFitBefore: number;
  /** how many samples had enough load to count */
  numberOfSamples: number;
}

/** a sample counts once its loads average this */
const minimumTotal = 0.02;
/** a sensor that never gets more than this is quiet */
const quietLoad = 0.01;
/** a load this high may be saturated, so its sample is left out */
const saturatedLoad = 0.98;
/** a sensor "carries the load" in a sample when it has this share of its total, or more */
const carryingShare = 0.25;
/** the share of samples a sensor should carry the load in, for its gain to be trusted */
export const minimumCoverage = 0.05;
/** how strongly the gains stay where they are (relative: the fit moves them as far as the data asks) */
const regularization = 1e-3;
/** the center-follows-tilt part, relative to the constant-total part */
const tiltWeight = 4;
const iterations = 50;

/** solves a x = b (small, dense) */
function solve(a: number[][], b: number[]) {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
    }
    [m[col], m[pivot]] = [m[pivot], m[col]];
    const p = m[col][col] || 1e-12;
    for (let row = 0; row < n; row++) {
      if (row == col) continue;
      const f = m[row][col] / p;
      if (f == 0) continue;
      for (let k = col; k <= n; k++) m[row][k] -= f * m[col][k];
    }
  }
  return m.map((row, i) => row[n] / (row[i] || 1e-12));
}

/**
 * Fits each pressure sensor's gain from a recording of the wearer standing and leaning around (heel to toe, edge to
 * edge, slowly, covering the whole foot): their weight stays the same, so the total should too, and the center of
 * pressure should follow the foot's tilt. Relative: it evens out the sensors' sensitivities, it doesn't give newtons.
 *
 * It expects working sensors: check `quietSensors` (and the device's sensor statuses) before using the gains. Samples
 * with a saturated sensor are left out.
 *
 * `x` holds each sensor's load × area (`areas` default to 1). Alternates between fitting how tilt maps to the center
 * (affine, per axis) and the gains that keep the total steady and the center on that map.
 */
export interface PressureGainFitOptions {
  /** each sensor's area (any unit: only their ratios count). Default, or with any 0 (unknown): all the same */
  areas?: number[];
  /** the gains the loads were recorded with (default 1s): the fit's gains are these, corrected */
  gains?: number[];
}

export function fitPressureGains(
  samples: PressureGainSample[],
  positions: Vector2[],
  options: PressureGainFitOptions = {},
): PressureGainFit {
  // (like the device: with any area unknown (0), they count the same)
  const areas =
    options.areas?.length == positions.length && options.areas.every((area) => area > 0)
      ? options.areas
      : positions.map(() => 1);
  const currentGains = options.gains?.length == positions.length ? options.gains : positions.map(() => 1);
  const n = positions.length;
  const loaded = samples.filter(
    ({ loads }) => loads.length == n && loads.reduce((a, b) => a + b, 0) / n >= minimumTotal,
  );
  const numberOfSaturatedSamples = loaded.filter(({ loads }) => loads.some((load) => load >= saturatedLoad)).length;

  const peaks = positions.map((_, i) => Math.max(0, ...loaded.map(({ loads }) => loads[i])));
  const quietSensors = peaks.flatMap((peak, i) => (peak <= quietLoad ? [i] : []));
  const unsaturated = loaded.filter(({ loads }) => loads.every((load) => load < saturatedLoad));
  const X = unsaturated.map(({ loads }) => loads.map((load, i) => load * (areas[i] ?? 1)));
  const T = unsaturated.map(({ tilt }) => [1, tilt.x, tilt.y]);

  const coverage = positions.map((_, i) => {
    if (X.length == 0) return 0;
    const carrying = X.filter((x) => {
      const max = Math.max(...x);
      return max > 0 && x[i] >= carryingShare * max;
    }).length;
    return carrying / X.length;
  });
  const fitted = positions.map((_, i) => !quietSensors.includes(i));

  const totals = (g: number[]) => X.map((x) => x.reduce((sum, v, i) => sum + v * g[i], 0));
  const variation = (g: number[]) => {
    const t = totals(g);
    if (t.length == 0) return 0;
    const mean = t.reduce((a, b) => a + b, 0) / t.length;
    return mean > 0 ? Math.sqrt(t.reduce((sum, v) => sum + (v - mean) ** 2, 0) / t.length) / mean : 0;
  };
  const centers = (g: number[]) =>
    X.map((x) => {
      const sum = x.reduce((s, v, i) => s + v * g[i], 0) || 1;
      return [
        x.reduce((s, v, i) => s + v * g[i] * positions[i].x, 0) / sum,
        x.reduce((s, v, i) => s + v * g[i] * positions[i].y, 0) / sum,
      ];
    });
  const ata = [0, 1, 2].map((i) => [0, 1, 2].map((j) => T.reduce((sum, r) => sum + r[i] * r[j], 0)));
  for (let i = 0; i < 3; i++) ata[i][i] += 1e-9;
  /** the affine map from tilt to center, and how much of the center's movement it explains */
  const tiltMap = (g: number[]) => {
    const c = centers(g);
    let residual = 0,
      total = 0;
    const map = [0, 1].map((axis) => {
      const coefficients = solve(
        ata,
        [0, 1, 2].map((i) => T.reduce((sum, r, k) => sum + r[i] * c[k][axis], 0)),
      );
      const mean = c.reduce((sum, v) => sum + v[axis], 0) / Math.max(1, c.length);
      c.forEach((v, k) => {
        const predicted = T[k].reduce((sum, t, j) => sum + t * coefficients[j], 0);
        residual += (v[axis] - predicted) ** 2;
        total += (v[axis] - mean) ** 2;
      });
      return coefficients;
    });
    return { map, fit: total > 0 ? 1 - residual / total : 0 };
  };

  const initial = positions.map(() => 1);
  /** relative gains -> the gains to set (keeping the current gains' average over the sensors with a load) */
  const toGains = (relativeGains: number[]) => {
    const corrected = currentGains.map((gain, i) => gain * relativeGains[i]);
    const indices = positions.map((_, i) => i).filter((i) => fitted[i]);
    const before = indices.reduce((sum, i) => sum + currentGains[i], 0);
    const after = indices.reduce((sum, i) => sum + corrected[i], 0);
    return corrected.map((gain, i) => (fitted[i] && after > 0 ? (gain * before) / after : currentGains[i]));
  };
  const result = (relativeGains: number[]): PressureGainFit => ({
    gains: toGains(relativeGains),
    coverage,
    quietSensors,
    numberOfSaturatedSamples,
    totalVariation: variation(relativeGains),
    totalVariationBefore: variation(initial),
    tiltFit: X.length > 3 ? tiltMap(relativeGains).fit : 0,
    tiltFitBefore: X.length > 3 ? tiltMap(initial).fit : 0,
    numberOfSamples: X.length,
  });
  if (X.length <= 3 || !fitted.some(Boolean)) {
    return result(initial);
  }

  let g = initial.slice();
  for (let iteration = 0; iteration < iterations; iteration++) {
    const { map } = tiltMap(g);
    const W = totals(g).reduce((a, b) => a + b, 0) / X.length;
    // least squares over the fitted sensors; the others stay at their gain (moved to the right-hand side)
    const M = positions.map(() => positions.map(() => 0));
    const b = positions.map(() => 0);
    const add = (v: number[], y: number, w: number) => {
      const fixed = v.reduce((sum, value, i) => sum + (fitted[i] ? 0 : value * g[i]), 0);
      for (let i = 0; i < n; i++) {
        if (!fitted[i]) continue;
        b[i] += w * v[i] * (y - fixed);
        for (let j = 0; j < n; j++) if (fitted[j]) M[i][j] += w * v[i] * v[j];
      }
    };
    X.forEach((x, k) => {
      const target = [0, 1].map((axis) => T[k].reduce((sum, t, j) => sum + t * map[axis][j], 0));
      // the center on the map: sum g x (p - target) = 0, scaled by the total so it's comparable to it
      add(x.map((v, i) => v * (positions[i].x - target[0])), 0, tiltWeight);
      add(x.map((v, i) => v * (positions[i].y - target[1])), 0, tiltWeight);
      // the same total
      add(x, W, 1);
    });
    const lambda = (regularization * X.length * W * W) / (n * n);
    for (let i = 0; i < n; i++) {
      if (fitted[i]) {
        M[i][i] += lambda;
        b[i] += lambda * g[i];
      } else {
        M[i][i] = 1;
        b[i] = g[i];
      }
    }
    g = solve(M, b).map((v, i) => (fitted[i] ? Math.max(0.05, v) : g[i]));
    // the fitted sensors average 1 (the others keep theirs)
    const fittedGains = g.filter((_, i) => fitted[i]);
    const mean = fittedGains.reduce((a, b) => a + b, 0) / fittedGains.length;
    g = g.map((v, i) => (fitted[i] && mean > 0 ? v / mean : v));
  }
  return result(g);
}
