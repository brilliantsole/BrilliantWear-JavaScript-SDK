import type { DisplayContextState } from "./DisplayContextState.ts";

/*
 * Rough relative cost of a draw command on a display device, used to simulate latency when no device is connected.
 *
 * Weight 1 ≈ a 32x32 rectangle with an outline (a plain filled one is ~0.8). A draw costs:
 *   setup      a fixed amount per shape the device draws (parsing, working out its bounds)
 *   + fill     per pixel of the shape's bounding box (bigger shapes, and shapes with more complex edges, cost more)
 *   + transfer per pixel of the bounding box, scaled by the bits per pixel the device sends it with
 *              (1 color < fill + outline < bitmaps with many colors). Inside a sprite the pixels are only sent once,
 *              for the whole sprite, so the shapes it contains skip this part.
 *
 * Shapes that the device draws as several pieces (connected segments, curves, wireframes) pay the setup per piece,
 * rotated shapes cover a bigger bounding box, and anything bigger than the device's working buffer is drawn in
 * several pieces. This is a general idea, not a measurement: tune DisplayCanvas.simulatedLatency against a
 * real device.
 */

export type DisplayDrawWeightInput =
  | { type: "rect"; width: number; height: number }
  | { type: "roundRect"; width: number; height: number }
  | { type: "ellipse"; width: number; height: number; isArc?: boolean }
  | { type: "polygon"; width: number; height: number; numberOfEdges: number }
  /**
   * connected or separate segments, each drawn as its own piece (connected ones have round joints between them, so
   * every piece but the ends costs like a round-capped one)
   */
  | { type: "segments"; lengths: number[]; isConnected?: boolean }
  /** bezier curves: flattened into segments (open) or filled as a polygon (closed) */
  | {
      type: "curves";
      width: number;
      height: number;
      /** approximate length of each curve (eg the length of its control polygon) */
      curveLengths: number[];
      isClosed: boolean;
    }
  | { type: "bitmap"; width: number; height: number; numberOfColors: number }
  /** a sprite's own transfer cost: the shapes inside it are weighed separately (with isInsideSprite) */
  | { type: "sprite"; width: number; height: number };

const ReferenceArea = 32 * 32;
const SetupWeight = 0.3;
const FillWeightPerReferenceArea = 0.35;
const TransferWeightPerReferenceArea = 0.35; // at 2 bits per pixel
/** the device's working buffer (bytes): bigger shapes are drawn in several pieces */
const MaxBytesPerPiece = 64000;
/** a curve is flattened into roughly one segment per this many pixels of its length */
const PixelsPerCurveSegment = 6;
const MaxSegmentsPerCurve = 64;

function rotatedSize(width: number, height: number, rotation: number) {
  if (!rotation) {
    return { width, height };
  }
  const cos = Math.abs(Math.cos(rotation));
  const sin = Math.abs(Math.sin(rotation));
  return {
    width: width * cos + height * sin,
    height: width * sin + height * cos,
  };
}

function bitsPerPixel(numberOfColors: number) {
  if (numberOfColors <= 2) return 1;
  if (numberOfColors <= 4) return 2;
  return 4;
}

/** colors a filled shape uses: the fill, the outline if there is one, the background if it's filled */
function shapeNumberOfColors(state: DisplayContextState) {
  let numberOfColors = 2; // fill + transparent
  if (!state.ignoreLine && state.lineWidth > 0) numberOfColors++;
  if (state.fillBackground) numberOfColors++;
  return numberOfColors;
}

/**
 * Weight of one piece the device draws: a bounding box of width x height (before rotation),
 * with a fill complexity factor and the number of colors it's sent with.
 */
function pieceWeight(
  width: number,
  height: number,
  complexity: number,
  numberOfColors: number,
  state: DisplayContextState,
  displaySize: { width: number; height: number },
  isInsideSprite: boolean,
) {
  const lineWidth = state.ignoreLine ? 0 : state.lineWidth;
  let size = rotatedSize(
    Math.abs(width) + 2 * lineWidth,
    Math.abs(height) + 2 * lineWidth,
    state.rotation,
  );
  // the device only draws what's on screen
  const area =
    Math.min(size.width, displaySize.width) *
    Math.min(size.height, displaySize.height);
  const bits = bitsPerPixel(numberOfColors);

  const fill = (area / ReferenceArea) * FillWeightPerReferenceArea * complexity;
  const transfer = isInsideSprite
    ? 0
    : (area / ReferenceArea) * TransferWeightPerReferenceArea * (bits / 2);
  const pieces = Math.max(1, Math.ceil((area * bits) / 8 / MaxBytesPerPiece));
  return SetupWeight * pieces + fill + transfer;
}

function segmentPieceWeight(
  length: number,
  state: DisplayContextState,
  displaySize: { width: number; height: number },
  isInsideSprite: boolean,
) {
  const radius = Math.max(state.segmentStartRadius, state.segmentEndRadius);
  const hasRoundCaps =
    state.segmentStartCap == "round" || state.segmentEndCap == "round";
  const thickness = 2 * radius;
  const capLength = hasRoundCaps ? thickness : 0;
  // a segment is drawn as a rotated rectangle along its direction: the rotation is part of the shape
  const diagonalFactor = 1.4;
  return pieceWeight(
    thickness * diagonalFactor,
    (length + capLength) * diagonalFactor,
    hasRoundCaps ? 1.3 : 1.1,
    shapeNumberOfColors(state),
    state,
    displaySize,
    isInsideSprite,
  );
}

function curveSegments(length: number) {
  return Math.min(
    MaxSegmentsPerCurve,
    Math.max(1, Math.ceil(length / PixelsPerCurveSegment)),
  );
}

export function getDrawWeight(
  input: DisplayDrawWeightInput,
  state: DisplayContextState,
  displaySize: { width: number; height: number },
  isInsideSprite = false,
): number {
  const numberOfColors = shapeNumberOfColors(state);
  const piece = (width: number, height: number, complexity: number, colors = numberOfColors) =>
    pieceWeight(width, height, complexity, colors, state, displaySize, isInsideSprite);

  switch (input.type) {
    case "rect":
      return piece(input.width, input.height, 1);
    case "roundRect":
      return piece(input.width, input.height, 1.3);
    case "ellipse":
      return piece(input.width, input.height, input.isArc ? 1.7 : 1.4);
    case "polygon":
      // every row of the shape is tested against every edge
      return piece(input.width, input.height, 1 + 0.08 * input.numberOfEdges);
    case "segments": {
      const pieceState: DisplayContextState =
        input.isConnected && input.lengths.length > 1
          ? { ...state, segmentStartCap: "round", segmentEndCap: "round" }
          : state;
      return input.lengths.reduce(
        (weight, length) =>
          weight +
          segmentPieceWeight(length, pieceState, displaySize, isInsideSprite),
        0,
      );
    }
    case "curves": {
      const numberOfSegments = input.curveLengths.reduce(
        (sum, length) => sum + curveSegments(length),
        0,
      );
      if (input.isClosed) {
        return piece(input.width, input.height, 1 + 0.08 * numberOfSegments);
      }
      return input.curveLengths.reduce((weight, length) => {
        const segments = curveSegments(length);
        return (
          weight +
          segments *
            segmentPieceWeight(length / segments, state, displaySize, isInsideSprite)
        );
      }, 0);
    }
    case "bitmap": {
      // every pixel is looked up in the bitmap (scaled), so filling costs more than a solid shape
      const isScaled = state.bitmapScaleX != 1 || state.bitmapScaleY != 1;
      return piece(
        input.width * state.bitmapScaleX,
        input.height * state.bitmapScaleY,
        isScaled || state.rotation ? 2.5 : 2,
        Math.max(2, input.numberOfColors),
      );
    }
    case "sprite": {
      // the sprite's pixels are sent once: its shapes are weighed on their own (inside the sprite)
      if (isInsideSprite) {
        return SetupWeight;
      }
      return piece(
        input.width * state.spriteScaleX,
        input.height * state.spriteScaleY,
        0.3,
        4,
      );
    }
  }
}

/** sum of the distances between consecutive points */
export function getPolylineLength(points: { x: number; y: number }[]) {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return length;
}

/** width/height of the box around some points */
export function getPointsSize(points: { x: number; y: number }[]) {
  if (points.length == 0) {
    return { width: 0, height: 0 };
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  points.forEach(({ x, y }) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  });
  return { width: maxX - minX, height: maxY - minY };
}
