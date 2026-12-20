// A radius at each point of a line (drawSegments, curves, open paths, wireframes): the line's width follows them, e.g.
// for handwriting or pressure strokes. A segment tapers from its start point's radius to its end point's.
//
// Lines without radii are drawn as before (the context's segmentStartRadius/segmentEndRadius along their length) and
// cost exactly the same: the radii are only sent when there are some.
//
// On the wire, the point format byte a line already starts with says whether radii follow its points:
// - bits 0-1: the point data type (int8, int16, float)
// - bit 2: radii follow the points (one per point the line passes through: every point of segments and wireframes,
//   each curve's start and end for curves and paths - not their control handles)
// - bit 3: the radii are 2 bytes (in 1/16 px, like setSegmentRadius) instead of 1 byte (in 1/4 px, up to 63.75 px)

import { createConsole } from "../../utils/Console.ts";
import type { Vector2 } from "../../utils/MathUtils.ts";
import type { DisplayContextState } from "./DisplayContextState.ts";
import type { DisplayBezierCurve } from "./DisplayManager.ts";
import {
  displaySegmentRadiusScale,
  maxDisplaySegmentRadius,
} from "./DisplayUtils.ts";

const _console = createConsole("DisplayPointRadii", { log: false });

/**
 * A point of a line (drawSegments, curves, open paths, wireframes), with the line's radius there: the line's width
 * follows them, each segment tapering from its start point's radius to its end point's - e.g. for handwriting or
 * pressure strokes.
 *
 * - If no point has a radius, the line uses the context's segmentStartRadius/segmentEndRadius along its length.
 * - If some do, a point without one gets one by distance, between the nearest points that have one (a missing first or
 *   last radius is segmentStartRadius or segmentEndRadius). In a wireframe (not one line), all its points need one.
 * - Curves: only the points the line passes through (each curve's start and end) can have one, not control handles.
 * - Filled shapes (drawPolygon, drawClosedPath) throw if a point has one: their outline is lineWidth all the way round.
 *
 * They're sent in 1/4 px (or 1/16 px, if one is over 63.75 px): about 1 byte per point.
 *
 * @example
 * ```js
 * await displayCanvas.drawSegments([
 *   { x: 40, y: 200, radius: 1 },
 *   { x: 160, y: 180, radius: 8 },
 *   { x: 280, y: 210, radius: 2 },
 * ]);
 * ```
 * @demo display-brush
 */
export type DisplayPoint = Vector2 & {
  /** the line's radius at this point (in pixels) */
  radius?: number;
};

// POINT FORMAT

/** the point format byte's bits: radii follow the points */
export const displayPointRadiiFlag = 0b0100;
/** the point format byte's bits: the radii are 2 bytes */
export const displayPointWideRadiiFlag = 0b1000;
const displayPointDataTypeMask = 0b0011;
/** 1-byte radii are in 1/4 px */
export const displayPointRadiusScale = 4;
/** the largest radius a 1-byte radius holds (63.75 px) */
export const maxDisplayPointRadius = 0xff / displayPointRadiusScale;

export type DisplayPointRadiiFormat = {
  hasRadii: boolean;
  /** bytes per radius */
  radiusSize: 1 | 2;
};

/** the point format byte: the point data type's index, and whether (and how) radii follow */
export function getPointFormat(pointDataTypeIndex: number, radii?: number[]) {
  let format = pointDataTypeIndex;
  if (radii) {
    format |= displayPointRadiiFlag;
    if (getPointRadiusSize(radii) == 2) {
      format |= displayPointWideRadiiFlag;
    }
  }
  return format;
}
/** the point data type's index, and whether (and how) radii follow */
export function parsePointFormat(format: number) {
  _console.assertWithError(
    (format & ~(displayPointDataTypeMask | displayPointRadiiFlag | displayPointWideRadiiFlag)) == 0,
    `invalid point format ${format}`,
  );
  const radiiFormat: DisplayPointRadiiFormat = {
    hasRadii: (format & displayPointRadiiFlag) != 0,
    radiusSize: (format & displayPointWideRadiiFlag) != 0 ? 2 : 1,
  };
  return { pointDataTypeIndex: format & displayPointDataTypeMask, ...radiiFormat };
}

/** 1 byte per radius when they all fit (up to 63.75 px), else 2 */
export function getPointRadiusSize(radii: number[]): 1 | 2 {
  return radii.every((radius) => radius <= maxDisplayPointRadius) ? 1 : 2;
}
export function serializePointRadii(radii: number[]) {
  const radiusSize = getPointRadiusSize(radii);
  const dataView = new DataView(new ArrayBuffer(radii.length * radiusSize));
  radii.forEach((radius, index) => {
    if (radiusSize == 1) {
      dataView.setUint8(index, Math.min(0xff, Math.round(radius * displayPointRadiusScale)));
    } else {
      dataView.setUint16(
        2 * index,
        Math.min(0xffff, Math.round(radius * displaySegmentRadiusScale)),
        true,
      );
    }
  });
  return dataView;
}
export function parsePointRadii(
  dataView: DataView,
  offset: number,
  numberOfRadii: number,
  radiusSize: 1 | 2,
) {
  const radii: number[] = [];
  for (let i = 0; i < numberOfRadii; i++) {
    if (radiusSize == 1) {
      radii.push(dataView.getUint8(offset) / displayPointRadiusScale);
      offset += 1;
    } else {
      radii.push(dataView.getUint16(offset, true) / displaySegmentRadiusScale);
      offset += 2;
    }
  }
  return { radii, offset };
}

// WHICH POINTS HAVE THEM

export function hasPointRadii(points: readonly DisplayPoint[]) {
  return points.some((point) => point.radius !== undefined);
}
/**
 * filled shapes (polygons, closed paths): their outline is lineWidth all the way round, so a radius is an error rather
 * than ignored
 */
export function assertNoPointRadii(points: readonly DisplayPoint[], shape: "polygon" | "closed path") {
  const index = points.findIndex((point) => point.radius !== undefined);
  _console.assertWithError(
    index == -1,
    `a ${shape} is filled: its points can't have a radius (point #${index} has one) - its outline is lineWidth`,
  );
}
/** the largest radius among the points (undefined: none) */
export function getMaxPointRadius(points: readonly DisplayPoint[]) {
  let maxRadius: number | undefined;
  points.forEach(({ radius }) => {
    if (radius !== undefined) {
      maxRadius = Math.max(maxRadius ?? 0, radius);
    }
  });
  return maxRadius;
}
function assertValidRadius(radius: number) {
  _console.assertWithError(
    Number.isFinite(radius) && radius >= 0 && radius <= maxDisplaySegmentRadius,
    `invalid radius ${radius} (expected 0 to ${maxDisplaySegmentRadius})`,
  );
}

/** which of a chain of curves' control points the line passes through (each curve's start and end) */
export function getCurvesOnLineIndices(numberOfControlPoints: number, controlPointsPerCurve: number) {
  const step = controlPointsPerCurve - 1;
  const indices: number[] = [];
  for (let index = 0; index < numberOfControlPoints; index += step) {
    indices.push(index);
  }
  return indices;
}

// FILLING THEM IN

/**
 * The points with a radius at each point the line passes through (onLineIndices; default: every point), or the
 * points themselves if none has one. A point without a radius gets one by distance, between the nearest points that
 * have one; a missing first or last radius is the line's start or end radius (segmentStartRadius/segmentEndRadius).
 * Control handles (points the line doesn't pass through) can't have one
 */
export function fillPointRadii<T extends DisplayPoint>(
  points: T[],
  startRadius: number,
  endRadius: number,
  onLineIndices?: number[],
): T[] {
  if (!hasPointRadii(points)) {
    return points;
  }
  const indices = onLineIndices ?? points.map((_, index) => index);
  const isOnLine = new Set(indices);
  points.forEach((point, index) => {
    if (point.radius === undefined) {
      return;
    }
    _console.assertWithError(
      isOnLine.has(index),
      `point #${index} is a curve's control handle: only the points the line passes through (each curve's start and end) can have a radius`,
    );
    assertValidRadius(point.radius);
  });

  // the radii along the line, by distance (straight between the points it passes through)
  const radii = indices.map((index) => points[index].radius);
  radii[0] ??= startRadius;
  radii[radii.length - 1] ??= endRadius;
  const distances = [0];
  for (let i = 1; i < indices.length; i++) {
    const a = points[indices[i - 1]];
    const b = points[indices[i]];
    distances.push(distances[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  let previousKnown = 0;
  for (let i = 1; i < radii.length; i++) {
    if (radii[i] !== undefined) {
      previousKnown = i;
      continue;
    }
    let nextKnown = i + 1;
    while (radii[nextKnown] === undefined) {
      nextKnown++;
    }
    const startDistance = distances[previousKnown];
    const span = distances[nextKnown] - startDistance;
    const t = span > 0 ? (distances[i] - startDistance) / span : 0;
    radii[i] = radii[previousKnown]! + (radii[nextKnown]! - radii[previousKnown]!) * t;
  }

  // (rounded to what's sent - 1/4 px, or 1/16 px if one is over 63.75 px - so the preview draws what the device does)
  const filledRadii = radii as number[];
  const scale =
    getPointRadiusSize(filledRadii) == 1 ? displayPointRadiusScale : displaySegmentRadiusScale;
  const filled = points.slice();
  indices.forEach((index, i) => {
    filled[index] = { ...points[index], radius: Math.round(filledRadii[i] * scale) / scale };
  });
  return filled;
}

/** a wireframe's points: all with a radius, or none (a wireframe isn't one line, so missing ones can't be filled in) */
export function assertWireframePointRadii(points: readonly DisplayPoint[]) {
  if (!hasPointRadii(points)) {
    return;
  }
  points.forEach((point, index) => {
    _console.assertWithError(
      point.radius !== undefined,
      `wireframe point #${index} has no radius: when some of a wireframe's points have a radius, they all need one`,
    );
    assertValidRadius(point.radius!);
  });
}
/** a wireframe's points with their radii rounded to what's sent (like fillPointRadii), if they have radii */
export function roundWireframePointRadii<T extends DisplayPoint>(points: T[]): T[] {
  if (!hasPointRadii(points)) {
    return points;
  }
  const radii = points.map((point) => point.radius!);
  const scale =
    getPointRadiusSize(radii) == 1 ? displayPointRadiusScale : displaySegmentRadiusScale;
  return points.map((point) => ({ ...point, radius: Math.round(point.radius! * scale) / scale }));
}

/** a path's curves with their radii filled in (like fillPointRadii: the path passes through its start and each curve's end) */
export function fillPathPointRadii(
  curves: DisplayBezierCurve[],
  startRadius: number,
  endRadius: number,
): DisplayBezierCurve[] {
  const allControlPoints = curves.flatMap((curve) => curve.controlPoints);
  if (!hasPointRadii(allControlPoints)) {
    return curves;
  }
  const onLineIndices = [0];
  let count = 0;
  curves.forEach((curve) => {
    count += curve.controlPoints.length;
    onLineIndices.push(count - 1);
  });
  const filled = fillPointRadii(allControlPoints, startRadius, endRadius, onLineIndices);
  let offset = 0;
  return curves.map((curve) => {
    const controlPoints = filled.slice(offset, offset + curve.controlPoints.length);
    offset += curve.controlPoints.length;
    return { ...curve, controlPoints };
  });
}

/**
 * the context state, with the line's largest point radius as its start and end radius (for its bounding box and draw
 * weight: like the firmware, which uses the largest radius for the whole line's box)
 */
export function withMaxPointRadius<T extends DisplayContextState>(
  contextState: T,
  points: readonly DisplayPoint[],
): T {
  const maxRadius = getMaxPointRadius(points);
  if (maxRadius === undefined) {
    return contextState;
  }
  return { ...contextState, segmentStartRadius: maxRadius, segmentEndRadius: maxRadius };
}
