// Lines too long for one message (drawSegments, curves, open paths) are sent in pieces but drawn as one line, like
// the preview draws them: the start/end radius changes along the whole length (by distance), the start cap is only
// at the first point, the end cap only at the last, and the joints are round.
//
// On the device every drawing writes its whole bounding box, so a piece would erase the end of the piece before it.
// The pieces are drawn into a blank sprite (startSprite...endSprite: one buffer, written once), like one drawing -
// unless the line is too big for the device's drawing buffer (then they're drawn one after another).

import type { Vector2 } from "../../utils/MathUtils.ts";
import {
  DisplayContextCommand,
  serializeContextState,
} from "./DisplayContextCommand.ts";
import type { DisplayManagerInterface } from "./DisplayManagerInterface.ts";
import {
  DefaultDisplayContextState,
  DisplayContextState,
  DisplaySegmentCap,
  PartialDisplayContextState,
} from "./DisplayContextState.ts";
import type {
  DisplayBezierCurve,
  DisplayBezierCurveType,
} from "./DisplayManager.ts";
import { getPolylineLength } from "./DisplayDrawWeight.ts";
import {
  displayCurveToleranceSquared,
  displayCurveTypeToNumberOfControlPoints,
  serializeSegmentRadius,
} from "./DisplayUtils.ts";

export type DisplayLineState = Pick<
  DisplayContextState,
  "segmentStartRadius" | "segmentEndRadius" | "segmentStartCap" | "segmentEndCap"
>;
export type DisplayLinePiece = {
  /** the piece's draw command (it fits in one message) */
  command: DisplayContextCommand;
  /** its length along the line */
  length: number;
};

/**
 * The commands that draw the pieces as one line: before each piece, the radius the whole line has there and its caps
 * (round where pieces meet, like the line's joints), then the line's own settings back. Only changes are sent
 * @param startState what the device has before the pieces (default: the line's settings)
 * @param restore whether to put the line's settings back after (not inside a sprite: its end does)
 */
export function getSplitLineCommands(
  pieces: DisplayLinePiece[],
  lineState: DisplayLineState,
  startState: DisplayLineState = lineState,
  restore = true,
  hasPointRadii = false,
): DisplayContextCommand[] {
  const totalLength = pieces.reduce((sum, piece) => sum + piece.length, 0);
  const { segmentStartRadius, segmentEndRadius } = lineState;
  const radiusAt = (distance: number) =>
    totalLength > 0
      ? segmentStartRadius +
        ((segmentEndRadius - segmentStartRadius) * distance) / totalLength
      : segmentStartRadius;

  const commands: DisplayContextCommand[] = [];
  /** what the device has */
  let deviceState: DisplayLineState = { ...startState };
  const setState = (newState: DisplayLineState) => {
    // (radii are sent in 1/16 px: a change smaller than that isn't one)
    if (
      serializeSegmentRadius(newState.segmentStartRadius) !=
      serializeSegmentRadius(deviceState.segmentStartRadius)
    ) {
      commands.push({
        type: "setSegmentStartRadius",
        segmentStartRadius: newState.segmentStartRadius,
      });
    }
    if (
      serializeSegmentRadius(newState.segmentEndRadius) !=
      serializeSegmentRadius(deviceState.segmentEndRadius)
    ) {
      commands.push({
        type: "setSegmentEndRadius",
        segmentEndRadius: newState.segmentEndRadius,
      });
    }
    if (newState.segmentStartCap != deviceState.segmentStartCap) {
      commands.push({
        type: "setSegmentStartCap",
        segmentStartCap: newState.segmentStartCap,
      });
    }
    if (newState.segmentEndCap != deviceState.segmentEndCap) {
      commands.push({
        type: "setSegmentEndCap",
        segmentEndCap: newState.segmentEndCap,
      });
    }
    deviceState = newState;
  };

  const joint: DisplaySegmentCap = "round";
  let distance = 0;
  pieces.forEach(({ command, length }, index) => {
    setState({
      // (pieces whose points have radii carry them: the radius settings aren't used, so they aren't sent)
      segmentStartRadius: hasPointRadii
        ? deviceState.segmentStartRadius
        : radiusAt(distance),
      segmentEndRadius: hasPointRadii
        ? deviceState.segmentEndRadius
        : radiusAt(distance + length),
      segmentStartCap: index == 0 ? lineState.segmentStartCap : joint,
      segmentEndCap:
        index == pieces.length - 1 ? lineState.segmentEndCap : joint,
    });
    commands.push(command);
    distance += length;
  });
  if (restore) {
    setState(lineState);
  }
  return commands;
}

// DRAWN AS ONE (IN A BLANK SPRITE)

export type DisplayLineBox = {
  /** the box's center (whole pixels, so the points stay whole) */
  centerX: number;
  centerY: number;
  width: number;
  height: number;
};
/**
 * The box a line covers, like the firmware's for one drawSegments: its points, plus the larger radius (rounded up)
 * and half the line width. (Even width and height, so its center is a whole pixel: when one is odd, the box is a
 * pixel wider on the right / taller at the bottom)
 */
export function getLineBox(
  points: Vector2[],
  { segmentStartRadius, segmentEndRadius, lineWidth }: DisplayContextState,
  /** the largest point radius, if the line's points have radii */
  maxPointRadius?: number,
): DisplayLineBox {
  const padding =
    Math.ceil(maxPointRadius ?? Math.max(segmentStartRadius, segmentEndRadius)) +
    Math.ceil(lineWidth / 2);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  points.forEach(({ x, y }) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  });
  minX = Math.floor(minX - padding);
  minY = Math.floor(minY - padding);
  maxX = Math.ceil(maxX + padding);
  maxY = Math.ceil(maxY + padding);
  const width = 2 * Math.ceil((maxX - minX) / 2);
  const height = 2 * Math.ceil((maxY - minY) / 2);
  return {
    centerX: minX + width / 2,
    centerY: minY + height / 2,
    width,
    height,
  };
}

/** the colors a line draws with (and 0, what a drawing's box is cleared to) */
function getLineColorIndices({
  fillColorIndex,
  lineColorIndex,
  backgroundColorIndex,
}: DisplayContextState) {
  return [0, fillColorIndex, lineColorIndex, backgroundColorIndex];
}
/**
 * whether the box fits the device's drawing buffer (the firmware's DISPLAY_MAX_PIXEL_DATA_SIZE: a quarter of the
 * screen's pixels, in bytes), at the bits per pixel the sprite takes for the line's colors
 */
export function doesLineBoxFit(
  { width, height }: DisplayLineBox,
  contextState: DisplayContextState,
  displayWidth: number,
  displayHeight: number,
) {
  const maxColorIndex = Math.max(...getLineColorIndices(contextState));
  const bitsPerPixel = maxColorIndex == 0 ? 1 : maxColorIndex < 3 ? 2 : 4;
  const length = Math.ceil((width * height * bitsPerPixel) / 8);
  return length <= (displayWidth * displayHeight) / 4;
}

/** a piece's draw command, moved (into the sprite, whose center is its origin) */
function moveLineCommand(
  command: DisplayContextCommand,
  dx: number,
  dy: number,
): DisplayContextCommand {
  // (keeping the points' radii)
  const move = <T extends Vector2>(point: T): T => ({
    ...point,
    x: point.x + dx,
    y: point.y + dy,
  });
  switch (command.type) {
    case "drawSegments":
      return { ...command, points: command.points.map(move) };
    case "drawCubicBezierCurves":
    case "drawQuadraticBezierCurves":
      return { ...command, controlPoints: command.controlPoints.map(move) };
    case "drawPath":
      return {
        ...command,
        curves: command.curves.map((curve) => ({
          ...curve,
          controlPoints: curve.controlPoints.map(move),
        })),
      };
    default:
      return command;
  }
}

/**
 * The commands that draw the pieces as one drawing, in a blank sprite over the line's box. Like a line, the sprite
 * isn't rotated, aligned, cropped or scaled, and its colors are the line's. Inside it, the line has the settings it
 * would have had (rotation and crop included: they apply to each of its segments). Everything is put back after
 * (nothing else changes)
 */
export function getLineSpriteCommands(
  displayManager: DisplayManagerInterface,
  pieces: DisplayLinePiece[],
  box: DisplayLineBox,
  contextState: DisplayContextState,
  numberOfColors: number,
  hasPointRadii = false,
): DisplayContextCommand[] {
  // (the sprite's colors map the line's colors to themselves, and the rest to 0: as few bits per pixel as the line)
  const lineColorIndices = getLineColorIndices(contextState);
  const spriteColorIndices = Array.from({ length: numberOfColors }, (_, index) =>
    lineColorIndices.includes(index) ? index : 0,
  );
  const neutralState: PartialDisplayContextState = {
    horizontalAlignment: "center",
    verticalAlignment: "center",
    rotation: 0,
    spriteScaleX: 1,
    spriteScaleY: 1,
    spriteColorIndices,
    cropTop: 0,
    cropRight: 0,
    cropBottom: 0,
    cropLeft: 0,
    rotationCropTop: 0,
    rotationCropRight: 0,
    rotationCropBottom: 0,
    rotationCropLeft: 0,
  };
  const neutralKeys = Object.keys(neutralState) as (keyof DisplayContextState)[];
  const savedState = Object.fromEntries(
    neutralKeys.map((key) => [key, contextState[key]]),
  ) as PartialDisplayContextState;

  // in a sprite, the settings start over (keeping the fill, line and background colors and the sprite's colors)
  const spriteStartState: DisplayContextState = {
    ...structuredClone(DefaultDisplayContextState),
    fillColorIndex: contextState.fillColorIndex,
    lineColorIndex: contextState.lineColorIndex,
    backgroundColorIndex: contextState.backgroundColorIndex,
    spriteColorIndices,
  };
  const lineSettings: PartialDisplayContextState = {
    lineWidth: contextState.lineWidth,
    ignoreFill: contextState.ignoreFill,
    ignoreLine: contextState.ignoreLine,
    rotation: contextState.rotation,
    cropTop: contextState.cropTop,
    cropRight: contextState.cropRight,
    cropBottom: contextState.cropBottom,
    cropLeft: contextState.cropLeft,
    rotationCropTop: contextState.rotationCropTop,
    rotationCropRight: contextState.rotationCropRight,
    rotationCropBottom: contextState.rotationCropBottom,
    rotationCropLeft: contextState.rotationCropLeft,
  };

  return [
    ...serializeContextState(displayManager, neutralState, numberOfColors, contextState),
    {
      type: "startSprite",
      offsetX: box.centerX,
      offsetY: box.centerY,
      width: box.width,
      height: box.height,
    },
    ...serializeContextState(
      displayManager,
      lineSettings,
      numberOfColors,
      spriteStartState,
    ),
    ...getSplitLineCommands(
      pieces.map(({ command, length }) => ({
        command: moveLineCommand(command, -box.centerX, -box.centerY),
        length,
      })),
      contextState,
      spriteStartState,
      false,
      hasPointRadii,
    ),
    { type: "endSprite" },
    ...serializeContextState(displayManager, savedState, numberOfColors, {
      ...contextState,
      ...neutralState,
    }),
  ];
}

/** halves until every piece fits (a piece that can't be halved, and doesn't fit, is left for the caller's check) */
export function splitUntilFits<T>(
  item: T,
  fits: (item: T) => boolean,
  halve: (item: T) => [T, T] | undefined,
): T[] {
  if (fits(item)) {
    return [item];
  }
  const halves = halve(item);
  if (!halves) {
    return [item];
  }
  return halves.flatMap((half) => splitUntilFits(half, fits, halve));
}

// SEGMENTS

/** two halves sharing their middle point */
export function halveSegmentsPoints(points: Vector2[]): [Vector2[], Vector2[]] | undefined {
  if (points.length <= 2) {
    return;
  }
  const mid = Math.floor(points.length / 2);
  return [points.slice(0, mid + 1), points.slice(mid)];
}

// CURVES

/**
 * The points a curve is drawn with, after its start point: split in half until flat enough, like the firmware
 * (DISPLAY_CURVE_TOLERANCE) and the preview, so lengths and point counts match theirs
 */
function flattenCurve(
  curveType: DisplayBezierCurveType,
  controlPoints: Vector2[],
): Vector2[] {
  const midpoint = (a: Vector2, b: Vector2): Vector2 => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });
  const distanceSquared = (a: Vector2, b: Vector2) =>
    (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  switch (curveType) {
    case "segment":
      return [controlPoints[1]];
    case "quadratic": {
      const [p0, p1, p2] = controlPoints;
      const p01 = midpoint(p0, p1);
      const p12 = midpoint(p1, p2);
      const mid = midpoint(p01, p12);
      if (distanceSquared(p1, mid) <= displayCurveToleranceSquared) {
        return [p2];
      }
      return [
        ...flattenCurve("quadratic", [p0, p01, mid]),
        ...flattenCurve("quadratic", [mid, p12, p2]),
      ];
    }
    case "cubic": {
      const [p0, p1, p2, p3] = controlPoints;
      const p01 = midpoint(p0, p1);
      const p12 = midpoint(p1, p2);
      const p23 = midpoint(p2, p3);
      const p012 = midpoint(p01, p12);
      const p123 = midpoint(p12, p23);
      const mid = midpoint(p012, p123);
      if (
        distanceSquared(p1, mid) <= displayCurveToleranceSquared &&
        distanceSquared(p2, mid) <= displayCurveToleranceSquared
      ) {
        return [p3];
      }
      return [
        ...flattenCurve("cubic", [p0, p01, p012, mid]),
        ...flattenCurve("cubic", [mid, p123, p23, p3]),
      ];
    }
  }
}
/** the points a curve is drawn with, from its control points (its start point included) */
export function getCurvePoints(
  curveType: DisplayBezierCurveType,
  controlPoints: Vector2[],
): Vector2[] {
  return [controlPoints[0], ...flattenCurve(curveType, controlPoints)];
}
/** a curve's length, along the points it's drawn with */
export function getCurveLength(
  curveType: DisplayBezierCurveType,
  controlPoints: Vector2[],
) {
  return getPolylineLength(getCurvePoints(curveType, controlPoints));
}

/** a chain of curves of one type (drawCubicBezierCurves, drawQuadraticBezierCurves): each shares its start point */
export function getCurvesLength(
  curveType: DisplayBezierCurveType,
  controlPoints: Vector2[],
) {
  return getPolylineLength(getCurvesPoints(curveType, controlPoints));
}
/** two chains sharing the point between their middle curves */
export function halveCurvesControlPoints(
  curveType: DisplayBezierCurveType,
  controlPoints: Vector2[],
): [Vector2[], Vector2[]] | undefined {
  const step = displayCurveTypeToNumberOfControlPoints[curveType] - 1;
  const numberOfCurves = (controlPoints.length - 1) / step;
  if (numberOfCurves < 2) {
    return;
  }
  const mid = Math.floor(numberOfCurves / 2) * step;
  return [controlPoints.slice(0, mid + 1), controlPoints.slice(mid)];
}
/** the points a chain of curves is drawn with (the device draws at most maxNumberOfDisplayCurvePoints) */
export function getCurvesPoints(
  curveType: DisplayBezierCurveType,
  controlPoints: Vector2[],
) {
  const step = displayCurveTypeToNumberOfControlPoints[curveType] - 1;
  const points: Vector2[] = [controlPoints[0]];
  for (let index = 0; index + step < controlPoints.length; index += step) {
    points.push(...flattenCurve(curveType, controlPoints.slice(index, index + step + 1)));
  }
  return points;
}

// PATHS

/** the points an open path is drawn with (the device draws at most maxNumberOfDisplayCurvePoints) */
export function getPathPoints(curves: DisplayBezierCurve[]) {
  const points: Vector2[] = [curves[0].controlPoints[0]];
  let lastPoint: Vector2 | undefined;
  curves.forEach(({ type, controlPoints }, index) => {
    points.push(...flattenCurve(type, index == 0 ? controlPoints : [lastPoint!, ...controlPoints]));
    lastPoint = controlPoints.at(-1);
  });
  return points;
}

/** an open path's length, along the points it's drawn with */
export function getPathLength(curves: DisplayBezierCurve[]) {
  return getPolylineLength(getPathPoints(curves));
}
/** two paths: the second's first curve gets its start point (where the first path ends) */
export function halvePath(
  curves: DisplayBezierCurve[],
): [DisplayBezierCurve[], DisplayBezierCurve[]] | undefined {
  if (curves.length < 2) {
    return;
  }
  const mid = Math.floor(curves.length / 2);
  const first = curves.slice(0, mid);
  const start = first.at(-1)!.controlPoints.at(-1)!;
  const [secondFirst, ...secondRest] = curves.slice(mid);
  return [
    first,
    [
      {
        type: secondFirst.type,
        controlPoints: [start, ...secondFirst.controlPoints],
      },
      ...secondRest,
    ],
  ];
}
