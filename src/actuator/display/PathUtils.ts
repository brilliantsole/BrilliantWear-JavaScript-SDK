import { createLogger } from "../../utils/Logger.ts";
import { Vector2 } from "../../utils/MathUtils.ts";
import { DisplayBezierCurve } from "./DisplayManager.ts";
import fitCurve from "fit-curve";

const logger = createLogger("PathUtils", { log: false });

// GEOMETRY

const isSamePoint = (a: Vector2, b: Vector2) => a.x == b.x && a.y == b.y;

/** the squared distance from p to the segment ab (to its nearest end beyond them) */
function distanceSquaredToSegment(p: Vector2, a: Vector2, b: Vector2) {
  let { x, y } = a;
  let dx = b.x - x;
  let dy = b.y - y;
  if (dx != 0 || dy != 0) {
    const t = ((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = b.x;
      y = b.y;
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = p.x - x;
  dy = p.y - y;
  return dx * dx + dy * dy;
}

// POINTS

/**
 * Douglas-Peucker on an open run of points: the indices of the points to keep (the ends always), so that every
 * dropped point is within the tolerance of the simplified line. Iterative, so long runs don't recurse deeply
 */
function douglasPeucker(points: Vector2[], toleranceSquared: number, keep: boolean[], first: number, last: number) {
  keep[first] = keep[last] = true;
  const stack: [number, number][] = [[first, last]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let farthestDistance = toleranceSquared;
    let farthest = -1;
    for (let i = start + 1; i < end; i++) {
      const distance = distanceSquaredToSegment(points[i], points[start], points[end]);
      if (distance > farthestDistance) {
        farthestDistance = distance;
        farthest = i;
      }
    }
    if (farthest >= 0) {
      keep[farthest] = true;
      stack.push([start, farthest], [farthest, end]);
    }
  }
}

/**
 * Fewer points along the same line: every dropped point is within `tolerance` (px) of the result (Douglas-Peucker).
 * `closed`: the points are a ring (a polygon), whose start point is no more special than any other: the result may
 * start at another point of the ring
 */
export function simplifyPoints(points: Vector2[], tolerance = 1, closed = false): Vector2[] {
  // repeated points add nothing
  points = points.filter((point, i) => i == 0 || !isSamePoint(point, points[i - 1]));
  if (closed && points.length > 1 && isSamePoint(points[0], points.at(-1)!)) {
    points = points.slice(0, -1);
  }
  if (points.length <= 2) {
    return points;
  }
  const toleranceSquared = tolerance * tolerance;
  const keep = new Array<boolean>(points.length).fill(false);
  if (closed) {
    // a ring: start it at its leftmost point (a corner of its outline, so always kept), split it at the point farthest
    // from there, and simplify both halves (each keeps its ends)
    let leftmost = 0;
    points.forEach((point, i) => {
      const best = points[leftmost];
      if (point.x < best.x || (point.x == best.x && point.y < best.y)) leftmost = i;
    });
    points = [...points.slice(leftmost), ...points.slice(0, leftmost)];
    let farthest = 1;
    let farthestDistance = -1;
    points.forEach((point, i) => {
      const distance = (point.x - points[0].x) ** 2 + (point.y - points[0].y) ** 2;
      if (distance > farthestDistance) {
        farthestDistance = distance;
        farthest = i;
      }
    });
    const ring = [...points, points[0]];
    const keepRing = new Array<boolean>(ring.length).fill(false);
    douglasPeucker(ring, toleranceSquared, keepRing, 0, farthest);
    douglasPeucker(ring, toleranceSquared, keepRing, farthest, ring.length - 1);
    keepRing.slice(0, points.length).forEach((value, i) => (keep[i] = value));
  } else {
    douglasPeucker(points, toleranceSquared, keep, 0, points.length - 1);
  }
  return points.filter((_, i) => keep[i]);
}

/** points -> a smooth run of cubic curves near them (least-squares fitting, Schneider's algorithm): the control points */
export function simplifyPointsAsCubicCurveControlPoints(points: Vector2[], error?: number) {
  const flatPoints = points.map(({ x, y }) => [x, y]);
  const curves = fitCurve(flatPoints, error ?? 50);
  const controlPoints: Vector2[] = [];
  curves.forEach((curve, index) => {
    const points = curve.map(([x, y]) => ({ x, y }));
    if (index != 0) {
      points.shift();
    }
    controlPoints.push(...points);
  });
  return controlPoints;
}

// CURVES

/**
 * The range [min, max] over t in [0, 1] of a 1D Bezier with these coefficients (2 to 4 of them: a segment, quadratic or
 * cubic), from its ends and where its derivative is 0 (the derivative is at most quadratic)
 */
function bezierRange(coefficients: number[]): [number, number] {
  const values = [coefficients[0], coefficients.at(-1)!];
  const evaluate = (t: number) => {
    // de Casteljau
    let points = coefficients;
    while (points.length > 1) points = points.slice(1).map((value, i) => points[i] + (value - points[i]) * t);
    return points[0];
  };
  const roots: number[] = [];
  if (coefficients.length == 3) {
    const [a, b, c] = coefficients;
    const denominator = a - 2 * b + c;
    if (denominator != 0) roots.push((a - b) / denominator);
  } else if (coefficients.length == 4) {
    // the derivative's coefficients, as a quadratic in t
    const [a, b, c, d] = coefficients;
    const [p, q, r] = [b - a, c - b, d - c];
    const A = p - 2 * q + r;
    const B = 2 * (q - p);
    const C = p;
    if (Math.abs(A) < 1e-12) {
      if (B != 0) roots.push(-C / B);
    } else {
      const discriminant = B * B - 4 * A * C;
      if (discriminant >= 0) {
        const root = Math.sqrt(discriminant);
        roots.push((-B + root) / (2 * A), (-B - root) / (2 * A));
      }
    }
  }
  roots.filter((t) => t > 0 && t < 1).forEach((t) => values.push(evaluate(t)));
  return [Math.min(...values), Math.max(...values)];
}

/**
 * Whether a curve (all its points, the start first) stays within `epsilon` of the straight segment between its ends:
 * across the segment, and not past either end along it
 */
function isCurveStraight(points: Vector2[], epsilon: number) {
  const start = points[0];
  const end = points.at(-1)!;
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  if (length == 0) {
    // a loop back to where it started: straight only if it stays that close to it
    return points.every((point) => Math.hypot(point.x - start.x, point.y - start.y) <= epsilon);
  }
  const [ux, uy] = [(end.x - start.x) / length, (end.y - start.y) / length];
  const along = points.map((point) => (point.x - start.x) * ux + (point.y - start.y) * uy);
  const across = points.map((point) => -(point.x - start.x) * uy + (point.y - start.y) * ux);
  const [minAcross, maxAcross] = bezierRange(across);
  const [minAlong, maxAlong] = bezierRange(along);
  return (
    Math.max(-minAcross, maxAcross) <= epsilon && minAlong >= -epsilon && maxAlong <= length + epsilon
  );
}

// Display curves: the first one's controlPoints start with the path's start point, the others continue from the end
// of the one before

/**
 * The quadratic curve closest to a cubic one (p0 to p3, controls p1 and p2), and how far apart they get at most (px).
 * The usual exact bound (as in fonttools' cu2qu): sqrt(3) / 36 * |p3 - 3 p2 + 3 p1 - p0|
 */
function cubicToQuadratic(p0: Vector2, p1: Vector2, p2: Vector2, p3: Vector2) {
  const control = {
    x: (3 * (p1.x + p2.x) - p0.x - p3.x) / 4,
    y: (3 * (p1.y + p2.y) - p0.y - p3.y) / 4,
  };
  const error = (Math.sqrt(3) / 36) * Math.hypot(p3.x - 3 * p2.x + 3 * p1.x - p0.x, p3.y - 3 * p2.y + 3 * p1.y - p0.y);
  return { control, error };
}

/**
 * The same path in fewer, simpler curves, within `epsilon` px:
 * - curves that stay within epsilon of the straight line between their ends become segments (worked out exactly,
 *   from where the curve is farthest from it)
 * - cubic curves within epsilon of a quadratic one become that quadratic: a control point less to send, and the display
 *   flattens a quadratic into fewer edges (it allows a quadratic's edges up to its curve tolerance from the curve, about
 *   twice what it allows a cubic's), so it fills faster. Large arcs look more faceted: speed over smoothness
 * - runs of segments lose the points that keep them within epsilon / 2 of where they were (Douglas-Peucker), so straight
 *   runs drawn as many short segments become a few, and nearly straight joins merge
 * - zero-length curves are dropped
 * - `closed`: the path is filled as a closed shape, so a last segment back to the start point is dropped (the display
 *   closes it)
 * Returns the curves unchanged if nothing would be left
 */
export function simplifyCurves(curves: DisplayBezierCurve[], epsilon = 1, closed = false): DisplayBezierCurve[] {
  if (curves.length == 0) {
    return curves;
  }
  const start = curves[0].controlPoints[0];
  const segmentToleranceSquared = (epsilon / 2) ** 2;

  type Curve = { type: DisplayBezierCurve["type"]; points: Vector2[] }; // points: without the start
  const simplified: Curve[] = [];
  let cursor = start;
  curves.forEach((curve, index) => {
    const points = curve.controlPoints.slice(index == 0 ? 1 : 0);
    const end = points.at(-1);
    if (!end) {
      return;
    }
    const previous = cursor;
    cursor = end;
    // zero-length (a curve whose points are all where it starts)
    if (points.every((point) => isSamePoint(point, previous))) {
      return;
    }
    if (curve.type != "segment") {
      if (isCurveStraight([previous, ...points], epsilon)) {
        simplified.push({ type: "segment", points: [end] });
        return;
      }
      if (curve.type == "cubic") {
        const { control, error } = cubicToQuadratic(previous, points[0], points[1], end);
        if (error <= epsilon) {
          simplified.push({ type: "quadratic", points: [control, end] });
          return;
        }
      }
    }
    simplified.push({ type: curve.type, points: points.map((point) => ({ ...point })) });
  });

  // runs of segments: fewer points along the same line
  const result: Curve[] = [];
  let runStart = start;
  for (let i = 0; i < simplified.length; ) {
    if (simplified[i].type != "segment") {
      result.push(simplified[i]);
      runStart = simplified[i].points.at(-1)!;
      i++;
      continue;
    }
    const run = [runStart];
    while (i < simplified.length && simplified[i].type == "segment") {
      run.push(simplified[i].points[0]);
      i++;
    }
    if (run.length > 2) {
      const keep = new Array<boolean>(run.length).fill(false);
      douglasPeucker(run, segmentToleranceSquared, keep, 0, run.length - 1);
      run.forEach((point, index) => index > 0 && keep[index] && result.push({ type: "segment", points: [point] }));
    } else {
      result.push({ type: "segment", points: [run[1]] });
    }
    runStart = run.at(-1)!;
  }

  if (closed && result.length > 1 && result.at(-1)!.type == "segment" && isSamePoint(result.at(-1)!.points[0], start)) {
    result.pop();
  }
  if (result.length == 0) {
    return curves;
  }
  return result.map((curve, index) => ({
    type: curve.type,
    controlPoints: index == 0 ? [{ ...start }, ...curve.points] : curve.points,
  }));
}

/** a closed contour's signed area (×2) - its sign is its winding direction */
export function contourArea(points: Vector2[]) {
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    area += (points[j].x - points[i].x) * (points[j].y + points[i].y);
  }
  return area;
}
