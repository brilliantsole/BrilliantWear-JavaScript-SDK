import {
  DisplayBezierCurve,
  DisplayBezierCurveType,
  DisplayPixelDepth,
  DisplayPixelDepths,
  DisplayPointDataType,
  DisplayPointDataTypes,
  displayPointDataTypeToRange,
  displayPointDataTypeToSize,
  DisplayWireframe,
  DisplayWireframeEdge,
} from "./DisplayManager.ts";
import { createConsole } from "../../utils/Console.ts";
import { concatenateArrayBuffers } from "../../utils/ArrayBufferUtils.ts";
import {
  type DisplayPoint,
  type DisplayPointRadiiFormat,
  getPointFormat,
  parsePointFormat,
  serializePointRadii,
} from "./DisplayPointRadii.ts";
import { DisplayContextCommandType } from "./DisplayContextCommand.ts";
import {
  DisplayAlignment,
  DisplayAlignmentDirection,
  DisplayAlignmentDirections,
  DisplayAlignments,
  DisplayContextStateKey,
  DisplayDirection,
  DisplayDirections,
  DisplaySegmentCap,
  DisplaySegmentCaps,
  DisplayFillRule,
  DisplayFillRules,
} from "./DisplayContextState.ts";
import {
  clamp,
  getVector2Distance,
  Int16Max,
  Int16Min,
  twoPi,
  Uint16Max,
  Vector2,
} from "../../utils/MathUtils.ts";
import RangeHelper from "../../utils/RangeHelper.ts";

const _console = createConsole("DisplayUtils", { log: false });

export function formatRotation(
  rotation: number,
  isRadians?: boolean,
  isSigned?: boolean,
) {
  if (isRadians) {
    const rotationRad = rotation;
    _console.log({ rotationRad });
    if (isSigned) {
      rotation = clamp(rotation, -twoPi, twoPi);
    } else {
      rotation %= twoPi;
    }
    rotation /= twoPi;
  } else {
    const rotationDeg = rotation;
    _console.log({ rotationDeg });
    if (isSigned) {
      rotation = clamp(rotation, -360, 360);
    } else {
      rotation %= 360;
    }
    rotation /= 360;
  }

  if (isSigned) {
    // (the full int16 range each way, as the firmware decodes it: a turn is 32767 one way and -32768 the other)
    rotation = Math.round(rotation * (rotation > 0 ? Int16Max : -Int16Min));
  } else {
    rotation = Math.floor(rotation * Uint16Max);
  }
  _console.log({ formattedRotation: rotation });
  return rotation;
}
export function parseRotation(
  formattedRotation: number,
  isRadians?: boolean,
  isSigned?: boolean,
) {
  let rotation = formattedRotation;

  if (isSigned) {
    rotation /= rotation > 0 ? Int16Max : -Int16Min;
  } else {
    rotation /= Uint16Max;
  }

  if (isRadians) {
    rotation *= 2 * Math.PI;
  } else {
    rotation *= 360;
  }
  _console.log({ parsedRotation: rotation });
  return rotation;
}

export function roundToStep(value: number, step: number) {
  const roundedValue = Math.round(value / step) * step;
  //_console.log(value, step, roundedValue);
  return roundedValue;
}

export const minDisplayScale = -50;
export const maxDisplayScale = 50;
export const displayScaleStep = 0.002;

export function formatScale(scale: number) {
  scale /= displayScaleStep;
  //_console.log({ formattedScale: scale });
  return scale;
}
export function parseScale(scale: number) {
  scale *= displayScaleStep;
  //_console.log({ parsedScale: scale });
  return scale;
}
export function roundScale(scale: number) {
  return roundToStep(scale, displayScaleStep);
}

export function assertValidFillRule(fillRule: DisplayFillRule) {
  _console.assertEnumWithError(DisplayFillRules, fillRule);
}
export function assertValidSegmentCap(segmentCap: DisplaySegmentCap) {
  _console.assertEnumWithError(DisplaySegmentCaps, segmentCap);
}

export function assertValidColorValue(name: string, value: number) {
  _console.assertRangeWithError(name, value, 0, 255);
}
export function assertValidColor(color: DisplayColorRGB) {
  assertValidColorValue("red", color.r);
  assertValidColorValue("green", color.g);
  assertValidColorValue("blue", color.b);
}

export function assertValidOpacity(value: number) {
  _console.assertRangeWithError("opacity", value, 0, 1);
}

export const DisplayCropDirections = [
  "top",
  "right",
  "bottom",
  "left",
] as const;
export type DisplayCropDirection = (typeof DisplayCropDirections)[number];

export const DisplayContextCropStateKeys = [
  "cropTop",
  "cropRight",
  "cropBottom",
  "cropLeft",
] as const satisfies readonly DisplayContextStateKey[];
export type DisplayContextCropStateKey =
  (typeof DisplayContextCropStateKeys)[number];

export const DisplayCropDirectionToStateKey: Record<
  DisplayCropDirection,
  DisplayContextCropStateKey
> = {
  top: "cropTop",
  right: "cropRight",
  bottom: "cropBottom",
  left: "cropLeft",
};

export const DisplayContextCropCommandTypes = [
  "setCropTop",
  "setCropRight",
  "setCropBottom",
  "setCropLeft",
] as const satisfies readonly DisplayContextCommandType[];
export type DisplayContextCropCommandType =
  (typeof DisplayContextCropCommandTypes)[number];

export const DisplayCropDirectionToCommandType: Record<
  DisplayCropDirection,
  DisplayContextCropCommandType
> = {
  top: "setCropTop",
  right: "setCropRight",
  bottom: "setCropBottom",
  left: "setCropLeft",
};

export const DisplayContextRotationCropStateKeys = [
  "rotationCropTop",
  "rotationCropRight",
  "rotationCropBottom",
  "rotationCropLeft",
] as const satisfies readonly DisplayContextStateKey[];
export type DisplayContextRotationCropStateKey =
  (typeof DisplayContextRotationCropStateKeys)[number];

export const DisplayRotationCropDirectionToStateKey: Record<
  DisplayCropDirection,
  DisplayContextRotationCropStateKey
> = {
  top: "rotationCropTop",
  right: "rotationCropRight",
  bottom: "rotationCropBottom",
  left: "rotationCropLeft",
};

export const DisplayContextRotationCropCommandTypes = [
  "setRotationCropTop",
  "setRotationCropRight",
  "setRotationCropBottom",
  "setRotationCropLeft",
] as const satisfies readonly DisplayContextCommandType[];
export type DisplayContextRotationCropCommandType =
  (typeof DisplayContextRotationCropCommandTypes)[number];

export const DisplayRotationCropDirectionToCommandType: Record<
  DisplayCropDirection,
  DisplayContextRotationCropCommandType
> = {
  top: "setRotationCropTop",
  right: "setRotationCropRight",
  bottom: "setRotationCropBottom",
  left: "setRotationCropLeft",
};

export const DisplayContextAlignmentCommandTypes = [
  "setVerticalAlignment",
  "setHorizontalAlignment",
] as const satisfies readonly DisplayContextCommandType[];
export type DisplayContextAlignmentCommandType =
  (typeof DisplayContextAlignmentCommandTypes)[number];
export const DisplayAlignmentDirectionToCommandType: Record<
  DisplayAlignmentDirection,
  DisplayContextAlignmentCommandType
> = {
  horizontal: "setHorizontalAlignment",
  vertical: "setVerticalAlignment",
};

export const DisplayContextAlignmentStateKeys = [
  "verticalAlignment",
  "horizontalAlignment",
] as const satisfies readonly DisplayContextStateKey[];
export type DisplayContextAlignmentStateKey =
  (typeof DisplayContextAlignmentStateKeys)[number];

export const DisplayAlignmentDirectionToStateKey: Record<
  DisplayAlignmentDirection,
  DisplayContextAlignmentStateKey
> = {
  horizontal: "horizontalAlignment",
  vertical: "verticalAlignment",
};

export function pixelDepthToNumberOfColors(pixelDepth: DisplayPixelDepth) {
  return 2 ** Number(pixelDepth);
}
export function pixelDepthToPixelsPerByte(pixelDepth: DisplayPixelDepth) {
  return 8 / Number(pixelDepth);
}
export function pixelDepthToPixelBitWidth(pixelDepth: DisplayPixelDepth) {
  return Number(pixelDepth);
}
export function numberOfColorsToPixelDepth(numberOfColors: number) {
  return DisplayPixelDepths.find(
    (pixelDepth) => numberOfColors <= pixelDepthToNumberOfColors(pixelDepth),
  );
}

export const DisplayScaleDirections = ["x", "y", "all"] as const;
export type DisplayScaleDirection = (typeof DisplayScaleDirections)[number];

export const DisplayBitmapScaleDirectionToCommandType: Record<
  DisplayScaleDirection,
  DisplayContextCommandType
> = {
  x: "setBitmapScaleX",
  y: "setBitmapScaleY",
  all: "setBitmapScale",
};

export const DisplaySpriteScaleDirectionToCommandType: Record<
  DisplayScaleDirection,
  DisplayContextCommandType
> = {
  x: "setSpriteScaleX",
  y: "setSpriteScaleY",
  all: "setSpriteScale",
};

export type DisplayColorRGB = {
  r: number;
  g: number;
  b: number;
};
export type DisplayColorRGBOrString = DisplayColorRGB | string;
export type DisplayColorYCbCr = {
  y: number;
  cb: number;
  cr: number;
};

export function assertValidAlignment(alignment: DisplayAlignment) {
  _console.assertEnumWithError(DisplayAlignments, alignment);
}

export function assertValidDirection(direction: DisplayDirection) {
  _console.assertEnumWithError(DisplayDirections, direction);
}

export function assertValidAlignmentDirection(
  direction: DisplayAlignmentDirection,
) {
  _console.assertEnumWithError(DisplayAlignmentDirections, direction);
}

export const displayCurveTypeToNumberOfControlPoints: Record<
  DisplayBezierCurveType,
  number
> = {
  segment: 2,
  quadratic: 3,
  cubic: 4,
};
export const displayCurveTolerance = 2.0;
export const displayCurveToleranceSquared = displayCurveTolerance ** 2;
/**
 * in a sprite drawn smaller, curves are flattened coarser, to stay within displayCurveTolerance px on screen with no
 * more points than needed (down to minDisplayCurveToleranceScale). In one drawn larger they aren't made finer, for
 * speed (maxDisplayCurveToleranceScale 1: slightly faceted). See the firmware's DISPLAY_CURVE_MIN/MAX_TOLERANCE_SCALE
 */
export const minDisplayCurveToleranceScale = 0.25;
export const maxDisplayCurveToleranceScale = 1;

// polygons (and closed paths, flattened to polygons): DISPLAY_POLYGON_MAX_NUMBER_OF_POINTS in the firmware
export const minNumberOfDisplayPolygonPoints = 3;
export const maxNumberOfDisplayPolygonPoints = 255;
export const maxNumberOfDisplayCurvePoints = maxNumberOfDisplayPolygonPoints;
// segments take up to 255 points (their count is a byte)
export const maxNumberOfDisplaySegmentsPoints = 255;

/**
 * Segment radii are sent in 1/16 px (uint16), so strokes can be thinner than 2px (eg 1px: radius 0.5), up to
 * 4095.9375 px. The firmware divides by the same (DISPLAY_SEGMENT_RADIUS_SCALE)
 */
export const displaySegmentRadiusScale = 16;
export const maxDisplaySegmentRadius = 0xffff / displaySegmentRadiusScale;
export function serializeSegmentRadius(segmentRadius: number) {
  return Math.min(0xffff, Math.max(0, Math.round(segmentRadius * displaySegmentRadiusScale)));
}
export function parseSegmentRadius(value: number) {
  return value / displaySegmentRadiusScale;
}
export function assertValidPolygonNumberOfPoints(numberOfPoints: number, name = "numberOfPoints") {
  _console.assertRangeWithError(
    name,
    numberOfPoints,
    minNumberOfDisplayPolygonPoints,
    maxNumberOfDisplayPolygonPoints,
  );
}
export function assertValidNumberOfControlPoints(
  curveType: DisplayBezierCurveType,
  controlPoints: Vector2[],
  isPath = false,
) {
  const numberOfControlPoints = getNumberOfConrolPoints(curveType, isPath);
  _console.assertWithError(
    controlPoints.length == numberOfControlPoints,
    `invalid number of control points ${controlPoints.length}, expected ${numberOfControlPoints}`,
  );
}
export function getNumberOfConrolPoints(
  curveType: DisplayBezierCurveType,
  isPath = false,
) {
  let numberOfControlPoints =
    displayCurveTypeToNumberOfControlPoints[curveType];
  if (isPath) {
    numberOfControlPoints -= 1;
  }
  return numberOfControlPoints;
}
export function assertValidPathNumberOfControlPoints(
  curveType: DisplayBezierCurveType,
  controlPoints: Vector2[],
) {
  const numberOfControlPoints =
    displayCurveTypeToNumberOfControlPoints[curveType];
  _console.assertWithError(
    (controlPoints.length - 1) % (numberOfControlPoints - 1) == 0,
    `invalid number of path control points ${controlPoints.length} for path "${curveType}"`,
  );
}

export function assertValidPath(curves: DisplayBezierCurve[]) {
  curves.forEach((curve, index) => {
    const { type, controlPoints } = curve;
    assertValidNumberOfControlPoints(type, controlPoints, index > 0);
  });
}

export function assertValidWireframe({ points, edges }: DisplayWireframe) {
  _console.assertRangeWithError("numberOfPoints", points.length, 2, 255);
  _console.assertRangeWithError("numberOfEdges", edges.length, 1, 255);

  edges.forEach((edge, index) => {
    _console.assertRangeWithError(
      `edgeStartIndex.${index}`,
      edge.startIndex,
      0,
      points.length,
    );
    _console.assertRangeWithError(
      `edgeEndIndex.${index}`,
      edge.endIndex,
      0,
      points.length,
    );
  });
}
export function isWireframePolygon({
  points,
  edges,
}: DisplayWireframe): Vector2[] | undefined {
  _console.log("isWireframePolygon?", points, edges);
  if (points.length != edges.length) {
    return;
  }
  const _edges = edges.slice();
  let pointIndices: number[] = [];
  for (let i = 0; i < points.length; i++) {
    if (i == 0) {
      const { startIndex, endIndex } = _edges.shift()!;
      pointIndices.push(startIndex);
      pointIndices.push(endIndex);
    } else {
      const startIndex = pointIndices.at(-1);
      const edge = _edges.find(
        (edge) => edge.startIndex == startIndex || edge.endIndex == startIndex,
      );
      _console.log(i, "edge", edge);
      if (edge) {
        _edges.splice(_edges.indexOf(edge), 1);
        const endIndex =
          edge.startIndex == startIndex ? edge.endIndex : edge.startIndex;
        if (i == points.length - 1) {
          if (endIndex != pointIndices[0]) {
            return;
          }
        } else if (pointIndices.includes(endIndex)) {
          _console.log("duplicate endIndex", endIndex);
          return;
        }
        pointIndices.push(endIndex);
      } else {
        _console.log("no edge found");
        return;
      }
    }
    _console.log("remaining edges", _edges);
  }
  _console.log("pointIndices", pointIndices);
  const polygon = pointIndices
    .map((pointIndex) => points[pointIndex])
    .filter((point, index, polygon) => polygon.indexOf(point) == index);

  if (polygon.length == points.length) {
    polygon.push(polygon[0]);
    _console.log("polygon", polygon);
    return polygon;
  }
}

export function mergeWireframes(a: DisplayWireframe, b: DisplayWireframe) {
  const wireframe: DisplayWireframe = structuredClone(a);
  const pointIndexOffset = a.points.length;
  b.points.forEach((point) => {
    wireframe.points.push(point);
  });
  b.edges.forEach(({ startIndex, endIndex }) => {
    wireframe.edges.push({
      startIndex: startIndex + pointIndexOffset,
      endIndex: endIndex + pointIndexOffset,
    });
  });
  return trimWireframe(wireframe);
}

export function intersectWireframes(
  a: DisplayWireframe,
  b: DisplayWireframe,
  ignoreDirection = true,
) {
  a = trimWireframe(a);
  b = trimWireframe(b);
  //_console.log("intersectWireframes", a, b);
  const wireframe: DisplayWireframe = { points: [], edges: [] };
  const pointIndices: { a: number; b: number }[] = [];
  const aPointIndices: number[] = [];
  const bPointIndices: number[] = [];
  a.points.forEach((point, aPointIndex) => {
    const bPointIndex = b.points.findIndex((_point) => {
      const distance = getVector2Distance(point, _point);
      return distance == 0;
    });
    if (bPointIndex != -1) {
      pointIndices.push({ a: aPointIndex, b: bPointIndex });
      aPointIndices.push(aPointIndex);
      bPointIndices.push(bPointIndex);
      wireframe.points.push(structuredClone(point));
    }
  });
  a.edges.forEach((aEdge) => {
    if (
      !aPointIndices.includes(aEdge.startIndex) ||
      !aPointIndices.includes(aEdge.endIndex)
    ) {
      return;
    }
    const startIndex = aPointIndices.indexOf(aEdge.startIndex);
    const endIndex = aPointIndices.indexOf(aEdge.endIndex);

    const bEdge = b.edges.find((bEdge) => {
      if (
        !bPointIndices.includes(bEdge.startIndex) ||
        !bPointIndices.includes(bEdge.endIndex)
      ) {
        return false;
      }
      const bStartIndex = bPointIndices.indexOf(bEdge.startIndex);
      const bEndIndex = bPointIndices.indexOf(bEdge.endIndex);
      if (ignoreDirection) {
        return (
          (startIndex == bStartIndex && endIndex == bEndIndex) ||
          (startIndex == bEndIndex && endIndex == bStartIndex)
        );
      } else {
        return startIndex == bStartIndex && endIndex == bEndIndex;
      }
    });

    if (!bEdge) {
      return;
    }

    wireframe.edges.push({
      startIndex,
      endIndex,
    });
  });
  //_console.log("intersectedWireframe", wireframe);
  return wireframe;
}

export function trimWireframe(wireframe: DisplayWireframe): DisplayWireframe {
  _console.log("trimming wireframe", wireframe);
  const { points, edges } = wireframe;
  const trimmedPoints: Vector2[] = [];
  const trimmedEdges: DisplayWireframeEdge[] = [];
  edges.forEach((edge) => {
    const { startIndex, endIndex } = edge;
    let startPoint = points[startIndex];
    let endPoint = points[endIndex];

    let trimmedStartIndex = trimmedPoints.findIndex(
      ({ x, y }) => startPoint.x == x && startPoint.y == y,
    );
    if (trimmedStartIndex == -1) {
      //_console.log("adding startPoint", startPoint);
      trimmedPoints.push(startPoint);
      trimmedStartIndex = trimmedPoints.length - 1;
    }

    let trimmedEndIndex = trimmedPoints.findIndex(
      ({ x, y }) => endPoint.x == x && endPoint.y == y,
    );
    if (trimmedEndIndex == -1) {
      //_console.log("adding endPoint", endPoint);
      trimmedPoints.push(endPoint);
      trimmedEndIndex = trimmedPoints.length - 1;
    }

    const trimmedEdge: DisplayWireframeEdge = {
      startIndex: trimmedStartIndex,
      endIndex: trimmedEndIndex,
    };
    let trimmedEdgeIndex = trimmedEdges.findIndex(
      ({ startIndex, endIndex }) =>
        startIndex == trimmedEdge.startIndex &&
        endIndex == trimmedEdge.endIndex,
    );
    if (trimmedEdgeIndex == -1) {
      //_console.log("adding edge", trimmedEdge);
      trimmedEdges.push(trimmedEdge);
      trimmedEdgeIndex = trimmedEdges.length - 1;
    }
  });
  _console.log("trimmedWireframe", trimmedPoints, trimmedEdges);
  return { points: trimmedPoints, edges: trimmedEdges };
}

export function getPointDataType(points: Vector2[]): DisplayPointDataType {
  const range = new RangeHelper();
  points.forEach(({ x, y }) => {
    range.update(x);
    range.update(y);
  });
  const pointDataType = DisplayPointDataTypes.find((pointDataType) => {
    const { min, max } = displayPointDataTypeToRange[pointDataType];
    return range.min >= min && range.max <= max;
  })!;
  _console.log("pointDataType", pointDataType, points);
  return pointDataType!;
}
/**
 * [pointFormat, numberOfPoints, ...points, ...radii] (a path's points: just the points, its header and radii are the
 * path's). The point format says whether radii follow: see DisplayPointRadii.ts
 */
export function serializePoints(
  points: Vector2[],
  pointDataType?: DisplayPointDataType,
  isPath = false,
  radii?: number[],
) {
  pointDataType = pointDataType || getPointDataType(points);
  _console.log("serializePoints", points, { pointDataType, isPath });
  _console.assertEnumWithError(DisplayPointDataTypes, pointDataType);
  const pointDataSize = displayPointDataTypeToSize[pointDataType];
  let dataViewLength = points.length * pointDataSize;
  if (!isPath) {
    dataViewLength += 2; // pointDataType + points.length
  }
  const dataView = new DataView(new ArrayBuffer(dataViewLength));
  _console.log(
    `serializing ${points.length} ${pointDataType} points (${dataView.byteLength} bytes)...`,
  );
  let offset = 0;
  if (!isPath) {
    dataView.setUint8(
      offset++,
      getPointFormat(DisplayPointDataTypes.indexOf(pointDataType), radii),
    );
    dataView.setUint8(offset++, points.length);
  }
  points.forEach(({ x, y }) => {
    switch (pointDataType) {
      case "int8":
        dataView.setInt8(offset, x);
        offset += 1;
        dataView.setInt8(offset, y);
        offset += 1;
        break;
      case "int16":
        dataView.setInt16(offset, x, true);
        offset += 2;
        dataView.setInt16(offset, y, true);
        offset += 2;
        break;
      case "float":
        dataView.setFloat32(offset, x, true);
        offset += 4;
        dataView.setFloat32(offset, y, true);
        offset += 4;
        break;
    }
  });
  if (radii && !isPath) {
    return new DataView(concatenateArrayBuffers(dataView, serializePointRadii(radii)));
  }
  return dataView;
}

/**
 * the points (their radii, if any, follow them: the caller reads them with parsePointRadii, since how many there are
 * depends on the command - see radiiFormat)
 */
export function parsePoints(
  dataView: DataView,
  offset: number,
  isPath?: boolean,
  pointDataType?: DisplayPointDataType,
  numberOfPoints?: number,
) {
  _console.log("parsePoints", dataView, {
    offset,
    isPath,
    pointDataType,
    numberOfPoints,
  });
  const points: DisplayPoint[] = [];
  let radiiFormat: DisplayPointRadiiFormat | undefined;
  if (pointDataType == undefined) {
    const format = parsePointFormat(dataView.getUint8(offset++));
    pointDataType = DisplayPointDataTypes[format.pointDataTypeIndex];
    radiiFormat = format;
  }
  _console.log({ pointDataType });
  _console.assertEnumWithError(DisplayPointDataTypes, pointDataType);
  if (numberOfPoints == undefined) {
    numberOfPoints = dataView.getUint8(offset++);
  }
  _console.log({ numberOfPoints });

  for (let i = 0; i < numberOfPoints; i++) {
    let x, y: number;
    switch (pointDataType) {
      case "int8":
        x = dataView.getInt8(offset++);
        y = dataView.getInt8(offset++);
        break;
      case "int16":
        x = dataView.getInt16(offset, true);
        offset += 2;
        y = dataView.getInt16(offset, true);
        offset += 2;
        break;
      case "float":
        x = dataView.getFloat32(offset, true);
        offset += 4;
        y = dataView.getFloat32(offset, true);
        offset += 4;
        break;
      default:
        throw Error(`uncaught pointDataType "${pointDataType}"`);
    }
    points.push({ x, y });
  }

  _console.log("parsedPoints", points, { offset });
  return { points, offset, radiiFormat };
}
