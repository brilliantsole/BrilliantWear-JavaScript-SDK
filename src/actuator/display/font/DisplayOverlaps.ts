// Outlined glyphs (sprite sheets with style "stroke"): some fonts build a glyph from overlapping contours (variable
// fonts do, so each part can change on its own along their axes: eg Roboto's "E" is a stem and three bars). Filled,
// the overlaps merge; outlined, every contour's edge shows, inside the letter too. These merge a glyph's contours
// into the outline of its filled shape (by the nonzero rule, as fonts fill), like a static font's glyph.
//
// The merging (Clipper2) works on polygons, so the merged outline is fitted back into curves, within a pixel.
// A glyph whose contours don't overlap is left as it is (the font's exact curves). Clipper2 loads the first time
// it's needed (its own file in the ES module build).

import type { PathCommand } from "opentype.js";
import type { Vector2 } from "../../../utils/MathUtils.ts";
import {
  simplifyPoints,
  simplifyPointsAsCubicCurveControlPoints,
} from "../PathUtils.ts";

/** how far the flattened contours (and so the merged outline) stray from the font's curves, at most (px) */
const flattenTolerance = 0.05;
const flattenToleranceSquared = flattenTolerance ** 2;
/** how far the fitted curves stray from the merged outline, at most (px) */
const fitTolerance = 1;
/** a turn sharper than this is a corner (where a curve ends and the next starts) */
const cornerAngle = (35 * Math.PI) / 180;

const midpoint = (a: Vector2, b: Vector2): Vector2 => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const distanceSquared = (a: Vector2, b: Vector2) =>
  (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** the points after p0, split in half until flat enough */
function flattenQuadratic(p0: Vector2, p1: Vector2, p2: Vector2, points: Vector2[], depth = 0) {
  const p01 = midpoint(p0, p1);
  const p12 = midpoint(p1, p2);
  const mid = midpoint(p01, p12);
  if (depth > 16 || distanceSquared(p1, mid) <= flattenToleranceSquared) {
    points.push(p2);
    return;
  }
  flattenQuadratic(p0, p01, mid, points, depth + 1);
  flattenQuadratic(mid, p12, p2, points, depth + 1);
}
function flattenCubic(
  p0: Vector2,
  p1: Vector2,
  p2: Vector2,
  p3: Vector2,
  points: Vector2[],
  depth = 0,
) {
  const p01 = midpoint(p0, p1);
  const p12 = midpoint(p1, p2);
  const p23 = midpoint(p2, p3);
  const p012 = midpoint(p01, p12);
  const p123 = midpoint(p12, p23);
  const mid = midpoint(p012, p123);
  if (
    depth > 16 ||
    (distanceSquared(p1, mid) <= flattenToleranceSquared &&
      distanceSquared(p2, mid) <= flattenToleranceSquared)
  ) {
    points.push(p3);
    return;
  }
  flattenCubic(p0, p01, p012, mid, points, depth + 1);
  flattenCubic(mid, p123, p23, p3, points, depth + 1);
}

/** each contour's points (flattened) */
function flattenContours(commands: PathCommand[]): Vector2[][] {
  const contours: Vector2[][] = [];
  let points: Vector2[] = [];
  let start: Vector2 = { x: 0, y: 0 };
  const close = () => {
    if (points.length > 0) {
      contours.push(points);
    }
    points = [];
  };
  commands.forEach((command) => {
    const last = points.at(-1) ?? start;
    switch (command.type) {
      case "M":
        close();
        start = { x: command.x, y: command.y };
        points = [start];
        break;
      case "L":
        points.push({ x: command.x, y: command.y });
        break;
      case "Q":
        flattenQuadratic(
          last,
          { x: command.x1, y: command.y1 },
          { x: command.x, y: command.y },
          points,
        );
        break;
      case "C":
        flattenCubic(
          last,
          { x: command.x1, y: command.y1 },
          { x: command.x2, y: command.y2 },
          { x: command.x, y: command.y },
          points,
        );
        break;
      case "Z":
        close();
        break;
    }
  });
  close();
  return contours;
}

/** shoelace: positive one way round, negative the other */
function signedArea(points: Vector2[]) {
  let area = 0;
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    area += point.x * next.y - next.x * point.y;
  });
  return area / 2;
}

/** the points where the outline turns sharply (indices) */
function findCorners(ring: Vector2[]) {
  const corners: number[] = [];
  ring.forEach((point, index) => {
    const previous = ring[(index - 1 + ring.length) % ring.length];
    const next = ring[(index + 1) % ring.length];
    const a = Math.atan2(point.y - previous.y, point.x - previous.x);
    const b = Math.atan2(next.y - point.y, next.x - point.x);
    let turn = Math.abs(b - a);
    if (turn > Math.PI) {
      turn = 2 * Math.PI - turn;
    }
    if (turn > cornerAngle) {
      corners.push(index);
    }
  });
  return corners;
}

/** a merged outline (a ring of points) as path commands: straight runs as lines, the rest as fitted curves */
function ringToCommands(ring: Vector2[]): PathCommand[] {
  ring = ring.filter(
    (point, index) =>
      index == 0 || distanceSquared(point, ring[index - 1]) > 1e-9,
  );
  if (ring.length > 1 && distanceSquared(ring[0], ring.at(-1)!) <= 1e-9) {
    ring = ring.slice(0, -1);
  }
  if (ring.length < 3) {
    return [];
  }
  // start at a corner (or anywhere, on a smooth ring like an "O"'s), then run from corner to corner
  let corners = findCorners(ring);
  const startIndex = corners[0] ?? 0;
  ring = [...ring.slice(startIndex), ...ring.slice(0, startIndex)];
  corners = corners.length > 0
    ? corners.map((corner) => (corner - startIndex + ring.length) % ring.length).sort((a, b) => a - b)
    : [0];
  const commands: PathCommand[] = [{ type: "M", x: ring[0].x, y: ring[0].y }];
  corners.forEach((corner, index) => {
    const end = corners[index + 1] ?? ring.length;
    const run = [...ring.slice(corner, end), ring[end % ring.length]];
    const simplified = simplifyPoints(run, fitTolerance / 2);
    if (simplified.length <= 2 || run.length <= 3) {
      // straight (or too short to be a curve)
      simplified.slice(1).forEach(({ x, y }) => commands.push({ type: "L", x, y }));
      return;
    }
    const controlPoints = simplifyPointsAsCubicCurveControlPoints(
      run,
      fitTolerance ** 2, // (squared)
    );
    for (let i = 1; i + 2 < controlPoints.length; i += 3) {
      const [c1, c2, point] = controlPoints.slice(i, i + 3);
      commands.push({
        type: "C",
        x1: c1.x,
        y1: c1.y,
        x2: c2.x,
        y2: c2.y,
        x: point.x,
        y: point.y,
      });
    }
  });
  commands.push({ type: "Z" });
  return commands;
}

/**
 * A glyph's path with its overlapping contours merged into the outline of its filled shape (nonzero), for drawing it
 * outlined. Returns the commands themselves if nothing overlaps (the font's exact curves)
 */
export async function removePathOverlaps(
  commands: PathCommand[],
): Promise<PathCommand[]> {
  const contours = flattenContours(commands).filter(
    (points) => points.length >= 3,
  );
  if (contours.length == 0) {
    return commands;
  }
  const { unionD, FillRule } = await import("clipper2-ts");
  const merged = unionD(contours, FillRule.NonZero, 3);
  // nothing overlaps: as many outlines, enclosing as much (an "O"'s hole is the other way round, so it subtracts
  // both times; overlapping contours count twice before merging)
  const areaBefore = Math.abs(
    contours.reduce((sum, points) => sum + signedArea(points), 0),
  );
  const areaAfter = Math.abs(
    merged.reduce((sum, points) => sum + signedArea(points), 0),
  );
  if (
    merged.length == contours.length &&
    Math.abs(areaBefore - areaAfter) <= 0.001 * Math.max(areaBefore, 1)
  ) {
    return commands;
  }
  return merged.flatMap((ring) => ringToCommands(ring));
}
