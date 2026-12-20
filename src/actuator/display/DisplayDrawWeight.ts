import type { DisplayContextState } from "./DisplayContextState.ts";

/*
 * Rough relative cost of a draw command on a display device, used to simulate latency when no device is connected.
 * Fitted to Frame's draw times (examples/display-calibration: 405 frames of 22 kinds of commands), at about 0.53 ms
 * per unit of weight there.
 *
 * Weight 1 ≈ a 32x32 filled rectangle (with an outline it's ~2.6). A draw costs:
 *   setup      a fixed amount per shape the device draws - on Frame most of a small shape's cost (less inside a
 *              sprite, which skips parsing a message's command). Rotation and outlines add to it
 *   + fill     per pixel of the shape's bounding box, times how much of it the shape covers (a polygon or ellipse
 *              about half to three quarters; outlines and rounded corners more). Edges and points barely matter
 *   + transfer per pixel of the bounding box, scaled by the bits per pixel the device sends it with
 *              (1 color < fill + outline < bitmaps with many colors). Inside a sprite the pixels are only sent once,
 *              for the whole sprite, so the shapes it contains skip this part.
 *
 * Shapes that the device draws as several pieces (connected segments, curves, wireframes) pay the setup per piece, and
 * a segment's fill is its own (rotated) bounding box - a long diagonal one covers a lot, a line's short pieces little.
 * Bitmaps cost mostly per bitmap, more with more colors. Anything bigger than the device's working buffer is drawn in
 * several pieces. Re-fit these with the display-calibration example for other devices or firmware.
 */

export type DisplayDrawWeightInput =
  | { type: "rect"; width: number; height: number }
  | { type: "roundRect"; width: number; height: number }
  | { type: "ellipse"; width: number; height: number; isArc?: boolean }
  | { type: "polygon"; width: number; height: number; numberOfEdges: number }
  /**
   * connected or separate segments, each drawn as its own piece (connected ones' round joints are nearly free; separate
   * ones' round caps aren't). hasPointRadii: a radius at each point
   */
  | { type: "segments"; lengths: number[]; isConnected?: boolean; hasPointRadii?: boolean }
  /** bezier curves: flattened into segments (open) or filled as a polygon (closed) */
  | {
      type: "curves";
      width: number;
      height: number;
      /** approximate length of each curve (eg the length of its control polygon) */
      curveLengths: number[];
      isClosed: boolean;
      /** (open curves) a radius at their points */
      hasPointRadii?: boolean;
    }
  | { type: "bitmap"; width: number; height: number; numberOfColors: number }
  /** a sprite's own transfer cost: the shapes inside it are weighed separately (with isInsideSprite) */
  | { type: "sprite"; width: number; height: number };

const ReferenceArea = 32 * 32;
/** per shape the device draws */
const SetupWeight = 0.63;
/** per shape inside a sprite (and per sprite): no message command to parse */
const SpriteSetupWeight = 0.3;
/** more setup for a rotated shape */
const RotationSetupWeight = 0.4;
/** more setup for circles, ellipses and arcs */
const EllipseSetupWeight = 0.6;
/** per bitmap, plus this per bit per pixel of its colors */
const BitmapSetupWeight = 2.5;
const BitmapSetupWeightPerBit = 1;
/** per piece of a line with a radius at each point (each sets its radii, and its joint) */
const PointRadiiWeight = 0.2;
/** per round cap of a segment drawn on its own */
const RoundCapWeight = 0.2;
const FillWeightPerReferenceArea = 0.35;
const TransferWeightPerReferenceArea = 0.35; // at 2 bits per pixel
/** the device's working buffer (bytes): bigger shapes are drawn in several pieces */
const MaxBytesPerPiece = 64000;
/** a curve is flattened into roughly one segment per this many pixels of its control polygon's length */
const PixelsPerCurveSegment = 24;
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
 * Weight of one piece the device draws: a bounding box of width x height (before rotation), with how much of it the
 * shape fills (complexity), and the number of colors it's sent with.
 */
function pieceWeight(
  width: number,
  height: number,
  complexity: number,
  numberOfColors: number,
  state: DisplayContextState,
  displaySize: { width: number; height: number },
  isInsideSprite: boolean,
  extraSetup = 0,
  setupWeight = isInsideSprite ? SpriteSetupWeight : SetupWeight,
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

  // an outline is drawn as a second shape
  const shapes = lineWidth > 0 ? 2 : 1;
  const fill = (area / ReferenceArea) * FillWeightPerReferenceArea * complexity * shapes;
  const transfer = isInsideSprite
    ? 0
    : (area / ReferenceArea) * TransferWeightPerReferenceArea * (bits / 2);
  const pieces = Math.max(1, Math.ceil((area * bits) / 8 / MaxBytesPerPiece));
  const setup =
    setupWeight * shapes +
    (state.rotation ? RotationSetupWeight : 0) +
    extraSetup;
  return setup * pieces + fill + transfer;
}

function segmentPieceWeight(
  length: number,
  state: DisplayContextState,
  displaySize: { width: number; height: number },
  isInsideSprite: boolean,
  isConnected: boolean,
) {
  const radius = Math.max(state.segmentStartRadius, state.segmentEndRadius);
  const thickness = 2 * radius;
  // its bounding box, at an average angle (a segment of length L at angle a covers L|cos a| x L|sin a|, plus its width)
  const side = (length * 2) / Math.PI + thickness;
  // round caps cost on their own segments (a line's joints are nearly free)
  const caps = isConnected
    ? 0
    : (state.segmentStartCap == "round" ? 1 : 0) + (state.segmentEndCap == "round" ? 1 : 0);
  return pieceWeight(
    side,
    side,
    1,
    shapeNumberOfColors(state),
    { ...state, rotation: 0 },
    displaySize,
    isInsideSprite,
    caps * RoundCapWeight,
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
  const piece = (width: number, height: number, complexity: number, colors = numberOfColors, extraSetup = 0) =>
    pieceWeight(width, height, complexity, colors, state, displaySize, isInsideSprite, extraSetup);

  switch (input.type) {
    case "rect":
      return piece(input.width, input.height, 1);
    case "roundRect":
      // (rounded corners: circles drawn into the rectangle)
      return piece(input.width, input.height, 2.5);
    case "ellipse":
      // the ellipse covers π/4 of its box (an arc's outline costs more to work out)
      return piece(input.width, input.height, input.isArc ? 1.4 : Math.PI / 4, numberOfColors, EllipseSetupWeight);
    case "polygon":
      // (about half its bounding box, however many edges)
      return piece(input.width, input.height, 0.5);
    case "segments": {
      const isConnected = Boolean(input.isConnected && input.lengths.length > 1);
      const radiiWeight = input.hasPointRadii ? PointRadiiWeight : 0;
      return input.lengths.reduce(
        (weight, length) =>
          weight +
          segmentPieceWeight(length, state, displaySize, isInsideSprite, isConnected) +
          radiiWeight,
        0,
      );
    }
    case "curves": {
      if (input.isClosed) {
        // filled: the curves flattened into one shape
        return piece(input.width, input.height, 0.9);
      }
      const radiiWeight = input.hasPointRadii ? PointRadiiWeight : 0;
      return input.curveLengths.reduce((weight, length) => {
        const segments = curveSegments(length);
        return (
          weight +
          segments *
            (segmentPieceWeight(length / segments, state, displaySize, isInsideSprite, true) + radiiWeight)
        );
      }, 0);
    }
    case "bitmap": {
      // mostly per bitmap (more with more colors), then every pixel is looked up in it
      const bits = bitsPerPixel(Math.max(2, input.numberOfColors));
      const isScaled = state.bitmapScaleX != 1 || state.bitmapScaleY != 1;
      return piece(
        input.width * state.bitmapScaleX,
        input.height * state.bitmapScaleY,
        isScaled || state.rotation ? 2.5 : 2,
        Math.max(2, input.numberOfColors),
        BitmapSetupWeight + BitmapSetupWeightPerBit * bits,
      );
    }
    case "sprite": {
      // the sprite's pixels are sent once: its shapes are weighed on their own (inside the sprite)
      if (isInsideSprite) {
        return SpriteSetupWeight;
      }
      // (a sprite's setup is like a shape's inside one: fitted to sprite text)
      return pieceWeight(
        input.width * state.spriteScaleX,
        input.height * state.spriteScaleY,
        0.3,
        4,
        { ...state, lineWidth: 0 },
        displaySize,
        false,
        0,
        SpriteSetupWeight,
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
