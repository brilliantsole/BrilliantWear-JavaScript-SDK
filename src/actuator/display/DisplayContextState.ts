import { createLogger } from "../../utils/Logger.ts";
import { deepEqual } from "../../utils/ObjectUtils.ts";
import { hexToRGB, rgbToHex } from "../../utils/ColorUtils.ts";
import { getNearestFixedColor } from "./ColorQuantization.ts";

const logger = createLogger("DisplayContextState", { log: false });

export const DisplaySegmentCaps = ["flat", "round"] as const;
export type DisplaySegmentCap = (typeof DisplaySegmentCaps)[number];

/**
 * How polygons and closed paths decide what's inside (named like canvas's fill rules). "evenodd": inside where an odd
 * number of edges are crossed getting there, so where a shape overlaps itself is a hole. "nonzero": inside unless the
 * edges crossed (counted by direction) cancel out, so overlaps stay filled, as in fonts and canvas's default
 */
export const DisplayFillRules = ["evenodd", "nonzero"] as const;
export type DisplayFillRule = (typeof DisplayFillRules)[number];

export const DisplayAlignments = ["start", "center", "end"] as const;
export type DisplayAlignment = (typeof DisplayAlignments)[number];

export const DisplayAlignmentDirections = ["horizontal", "vertical"] as const;
export type DisplayAlignmentDirection =
  (typeof DisplayAlignmentDirections)[number];

export const DisplayDirections = ["right", "left", "up", "down"] as const;
export type DisplayDirection = (typeof DisplayDirections)[number];

export type DisplayContextState = {
  backgroundColorIndex: number;
  fillColorIndex: number;
  lineColorIndex: number;

  ignoreFill: boolean;
  ignoreLine: boolean;
  fillBackground: boolean;
  fillRule: DisplayFillRule;

  lineWidth: number;
  rotation: number;

  horizontalAlignment: DisplayAlignment;
  verticalAlignment: DisplayAlignment;

  segmentStartCap: DisplaySegmentCap;
  segmentEndCap: DisplaySegmentCap;

  segmentStartRadius: number;
  segmentEndRadius: number;

  cropTop: number;
  cropRight: number;
  cropBottom: number;
  cropLeft: number;

  rotationCropTop: number;
  rotationCropRight: number;
  rotationCropBottom: number;
  rotationCropLeft: number;

  bitmapColorIndices: number[];
  bitmapScaleX: number;
  bitmapScaleY: number;

  spriteColorIndices: number[];
  spriteScaleX: number;
  spriteScaleY: number;

  spriteSheetName?: string;

  spritesLineHeight: number;
  spritesDirection: DisplayDirection;
  spritesLineDirection: DisplayDirection;
  spritesSpacing: number;
  spritesLineSpacing: number;
  spritesAlignment: DisplayAlignment;
  spritesLineAlignment: DisplayAlignment;
};
export type DisplayContextStateKey = keyof DisplayContextState;
export type PartialDisplayContextState = Partial<DisplayContextState>;

export const DefaultDisplayContextState: DisplayContextState = {
  backgroundColorIndex: 0,
  fillColorIndex: 1,
  lineColorIndex: 1,

  ignoreFill: false,
  ignoreLine: false,
  fillBackground: false,
  fillRule: "evenodd",

  lineWidth: 0,
  rotation: 0,

  horizontalAlignment: "center",
  verticalAlignment: "center",

  segmentStartCap: "flat",
  segmentEndCap: "flat",

  segmentStartRadius: 1,
  segmentEndRadius: 1,

  cropTop: 0,
  cropRight: 0,
  cropBottom: 0,
  cropLeft: 0,

  rotationCropTop: 0,
  rotationCropRight: 0,
  rotationCropBottom: 0,
  rotationCropLeft: 0,

  bitmapColorIndices: new Array(0).fill(0),
  bitmapScaleX: 1,
  bitmapScaleY: 1,

  spriteColorIndices: new Array(0).fill(0),
  spriteScaleX: 1,
  spriteScaleY: 1,

  spriteSheetName: undefined,

  spritesLineHeight: 0,

  spritesDirection: "right",
  spritesLineDirection: "down",

  spritesSpacing: 0,
  spritesLineSpacing: 0,

  spritesAlignment: "end",
  spritesLineAlignment: "start",
};

export function isDirectionPositive(direction: DisplayDirection) {
  switch (direction) {
    case "right":
    case "down":
      return true;
    case "left":
    case "up":
      return false;
  }
}
export function isDirectionHorizontal(direction: DisplayDirection) {
  switch (direction) {
    case "right":
    case "left":
      return true;
    case "down":
    case "up":
      return false;
  }
}

export function diffContextState(
  state: PartialDisplayContextState,
  other: PartialDisplayContextState = DefaultDisplayContextState,
) {
  let differences: DisplayContextStateKey[] = [];
  const keys = Object.keys(other) as DisplayContextStateKey[];
  keys.forEach((key) => {
    const value = other[key]!;

    // if (Array.isArray(value) && value.length == 0) {
    //   return;
    // }

    if (!deepEqual(state[key], value)) {
      differences.push(key);
    }
  });
  logger.log("diff displayContextState", other, differences);
  return differences;
}

export function updateContextState(
  state: DisplayContextState,
  newState: PartialDisplayContextState,
) {
  let differences = diffContextState(state, newState);
  if (differences.length == 0) {
    logger.log("redundant contextState", newState);
  } else {
    logger.log("found contextState differences", newState);
  }
  differences.forEach((key) => {
    const value = newState[key]!;
    // @ts-expect-error
    state[key] = value;
    logger.log("updated state", { key, value }, state);
  });
  return differences;
}

/**
 * The default bitmap and sprite color mapping, as the firmware starts: every color to slot 0 (the background). Colors
 * are set up explicitly (selectSpriteColor / selectBitmapColor), since what a display can show differs by device
 */
export function getDefaultColorIndices(numberOfColors: number) {
  return new Array(numberOfColors).fill(0);
}
/**
 * the palette the display starts with, as the firmware: every slot black (set the ones you use with setColor). On a
 * display with fixed colors (eg e-ink), its fixed colors in order (repeating if it has more slots than colors), so slot
 * 0 (the background) is the first one (eg white paper)
 */
export function getDefaultColors(numberOfColors: number, fixedColors?: string[]) {
  if (fixedColors?.length) {
    return Array.from({ length: numberOfColors }, (_, index) => fixedColors[index % fixedColors.length]);
  }
  return new Array(numberOfColors).fill("#000000");
}
/**
 * the color a display shows for a color (as "#rrggbb"): the color itself, or on a display with fixed colors (eg e-ink),
 * the nearest of them (see getNearestFixedColor)
 */
export function getDisplayColorHex(color: { r: number; g: number; b: number }, fixedColors?: string[]) {
  if (!fixedColors?.length) {
    return rgbToHex(color);
  }
  const rgbs = fixedColors.map((fixedColor) => {
    const { r, g, b } = hexToRGB(fixedColor);
    return [r, g, b] as [number, number, number];
  });
  const [r, g, b] = getNearestFixedColor([color.r, color.g, color.b], rgbs);
  return rgbToHex({ r, g, b });
}

export function resetContextState(
  state: DisplayContextState,
  numberOfColors: number,
  keepColorIndices?: boolean,
  keepSpriteColorIndices?: boolean,
) {
  logger.log("reset", {
    numberOfColors,
    keepColorIndices,
    keepSpriteColorIndices,
  });

  const spriteColorIndices = state.spriteColorIndices.slice();
  const { fillColorIndex, lineColorIndex, backgroundColorIndex } = state;

  const differences = diffContextState(state, DefaultDisplayContextState);
  logger.log("reset differences", differences);

  Object.assign(state, DefaultDisplayContextState);

  if (keepColorIndices) {
    state.fillColorIndex = fillColorIndex;
    state.lineColorIndex = lineColorIndex;
    state.backgroundColorIndex = backgroundColorIndex;
  }

  if (keepSpriteColorIndices) {
    state.spriteColorIndices = spriteColorIndices;
  } else {
    state.spriteColorIndices = getDefaultColorIndices(numberOfColors);
  }

  state.bitmapColorIndices = getDefaultColorIndices(numberOfColors);

  return differences;
}
