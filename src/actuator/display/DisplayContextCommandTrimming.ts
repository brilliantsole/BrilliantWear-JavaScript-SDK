import { createConsole } from "../../utils/Console.ts";
import { deepEqual } from "../../utils/ObjectUtils.ts";
import type { DisplayContextCommand } from "./DisplayContextCommand.ts";
import {
  DefaultDisplayContextState,
  type PartialDisplayContextState,
} from "./DisplayContextState.ts";

const _console = createConsole("DisplayContextCommandTrimming", {
  log: false,
});

/*
 * Removes context commands that can't change what ends up on the display:
 *
 * 1. Redundant writes (forward pass): setting state to the value it already has, eg setRotation(30) twice, or
 *    clearRotation when the rotation is already 0.
 * 2. Dead writes (backward pass): state that is overwritten (or restored) before any command reads it, eg changing
 *    the rotation 3 times before drawing anything. Each draw command declares the state it reads, so a fill color
 *    change only survives if a following draw actually uses the fill color.
 * 3. Empty saveContext/restoreContext pairs left behind by 1 and 2.
 *
 * The state is modelled per field ("rotation", "cropTop", "spriteColorIndices.3", "color.2", ...), so commands that
 * set several fields at once (setSegmentCap, clearCrop, resetAlignment, setBitmapScale, clearContext, ...) are
 * understood together with their single-field versions (setSegmentStartCap, setCropTop, ...).
 *
 * Draws, show/clear, save/restore and sprite start/end are never removed (except empty save/restore pairs).
 * Unknown commands are treated as reading and changing everything, so nothing around them is removed.
 * The model follows the firmware's display_clear_context_state(): clearContext keeps the fill/line/background
 * colors, startSprite/drawSprite also keep the sprite colors.
 */

export interface TrimContextCommandsOptions {
  /**
   * Keep the last value written to each field even if nothing in `commands` reads it, because later commands
   * (eg the next frame) will. Use false for self-contained command lists, like a sprite's commands, which run in
   * their own context. Palette changes (setColor, setColorOpacity, setOpacity) are always kept, since they're visible.
   * @default false
   */
  keepFinalState?: boolean;
  /** Known state before `commands` run (eg the device's current context state), to drop writes it already has. */
  initialState?: PartialDisplayContextState;
}

// MAX colors (DISPLAY_NUMBER_OF_COLORS in the firmware)
const MaxNumberOfColors = 16;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// value of a write whose resulting value we don't model: still a write, but never "equal" to anything
const UNKNOWN = Symbol("unknown");

// FIELDS
const fillFields = ["fillColorIndex", "lineColorIndex", "backgroundColorIndex"];
const shapeFields = [
  "ignoreFill",
  "ignoreLine",
  "fillBackground",
  "fillRule",
  "lineWidth",
  "rotation",
  "horizontalAlignment",
  "verticalAlignment",
  "cropTop",
  "cropRight",
  "cropBottom",
  "cropLeft",
  "rotationCropTop",
  "rotationCropRight",
  "rotationCropBottom",
  "rotationCropLeft",
];
const segmentFields = [
  "segmentStartCap",
  "segmentEndCap",
  "segmentStartRadius",
  "segmentEndRadius",
];
const bitmapColorFields = range(MaxNumberOfColors).map(
  (i) => `bitmapColorIndices.${i}`,
);
const bitmapFields = [...bitmapColorFields, "bitmapScaleX", "bitmapScaleY"];
const spriteColorFields = range(MaxNumberOfColors).map(
  (i) => `spriteColorIndices.${i}`,
);
const spriteScaleFields = ["spriteScaleX", "spriteScaleY"];
const spriteSheetFields = ["spriteSheet"];
const spritesLayoutFields = [
  "spritesLineHeight",
  "spritesDirection",
  "spritesLineDirection",
  "spritesSpacing",
  "spritesLineSpacing",
  "spritesAlignment",
  "spritesLineAlignment",
];
const paletteFields = [
  ...range(MaxNumberOfColors).map((i) => `color.${i}`),
  ...range(MaxNumberOfColors).map((i) => `colorOpacity.${i}`),
];

/** the drawing context (saved/restored by saveContext/restoreContext); the palette isn't part of it */
const contextFields = [
  ...fillFields,
  ...shapeFields,
  ...segmentFields,
  ...bitmapFields,
  ...spriteColorFields,
  ...spriteScaleFields,
  ...spriteSheetFields,
  ...spritesLayoutFields,
];
const contextFieldSet = new Set(contextFields);
const allFields = [...contextFields, ...paletteFields];

// what a draw reads
const commonDrawReads = [...fillFields, ...shapeFields];
const spriteDrawReads = [
  ...commonDrawReads,
  ...spriteColorFields,
  ...spriteScaleFields,
  ...spriteSheetFields,
];

// fields reset by the firmware's display_clear_context_state(keepColorIndices = true, ...)
const defaultState = DefaultDisplayContextState as Record<string, any>;
const defaultValue = (field: string): unknown => {
  if (field.startsWith("bitmapColorIndices.")) return 0;
  if (field in defaultState && defaultState[field] !== undefined) {
    return field == "rotation" ? 0 : defaultState[field];
  }
  return UNKNOWN;
};
// startSprite / drawSprite: keeps fill/line/background and sprite colors
const spriteClearedFields = [
  ...shapeFields,
  ...segmentFields,
  ...bitmapFields,
  ...spriteScaleFields,
  ...spriteSheetFields,
  ...spritesLayoutFields,
];
// clearContext: also resets the sprite colors when drawing normally (keep_sprite_indices = !update_buffer), so
// they're only "touched": unknown afterwards, but an earlier write to them is not assumed to be dead
const clearContextCertainFields = spriteClearedFields;
const clearContextTouchedFields = spriteColorFields;

type Writes = {
  /** fields this command definitely sets, with the value it sets them to */
  values: Map<string, unknown>;
  /** fields this command may or may not change (value unknown afterwards, earlier writes stay live) */
  touched?: string[];
};

function normalizeColor(color: unknown): unknown {
  if (typeof color == "string") return color.trim().toLowerCase();
  if (color && typeof color == "object") {
    const { r, g, b } = color as any;
    return `${r},${g},${b}`;
  }
  return UNKNOWN;
}
function toRadians(rotation: number, isRadians?: boolean) {
  return isRadians ? rotation : (rotation * Math.PI) / 180;
}

function getWrites(command: DisplayContextCommand): Writes | undefined {
  const values = new Map<string, unknown>();
  const set = (field: string, value: unknown) => values.set(field, value);
  const c = command as any;
  switch (command.type) {
    case "selectBackgroundColor":
      set("backgroundColorIndex", c.backgroundColorIndex);
      break;
    case "selectFillColor":
      set("fillColorIndex", c.fillColorIndex);
      break;
    case "selectLineColor":
      set("lineColorIndex", c.lineColorIndex);
      break;
    case "setIgnoreFill":
      set("ignoreFill", c.ignoreFill);
      break;
    case "setIgnoreLine":
      set("ignoreLine", c.ignoreLine);
      break;
    case "setFillBackground":
      set("fillBackground", c.fillBackground);
      break;
    case "setFillRule":
      set("fillRule", c.fillRule);
      break;
    case "setLineWidth":
      set("lineWidth", c.lineWidth);
      break;
    case "setRotation":
      set("rotation", toRadians(c.rotation, c.isRadians));
      break;
    case "clearRotation":
      set("rotation", 0);
      break;
    case "setHorizontalAlignment":
      set("horizontalAlignment", c.horizontalAlignment);
      break;
    case "setVerticalAlignment":
      set("verticalAlignment", c.verticalAlignment);
      break;
    case "resetAlignment":
      set("horizontalAlignment", defaultValue("horizontalAlignment"));
      set("verticalAlignment", defaultValue("verticalAlignment"));
      break;
    case "setSegmentStartCap":
      set("segmentStartCap", c.segmentStartCap);
      break;
    case "setSegmentEndCap":
      set("segmentEndCap", c.segmentEndCap);
      break;
    case "setSegmentCap":
      set("segmentStartCap", c.segmentCap);
      set("segmentEndCap", c.segmentCap);
      break;
    case "setSegmentStartRadius":
      set("segmentStartRadius", c.segmentStartRadius);
      break;
    case "setSegmentEndRadius":
      set("segmentEndRadius", c.segmentEndRadius);
      break;
    case "setSegmentRadius":
      set("segmentStartRadius", c.segmentRadius);
      set("segmentEndRadius", c.segmentRadius);
      break;
    case "setCropTop":
    case "setCropRight":
    case "setCropBottom":
    case "setCropLeft":
    case "setRotationCropTop":
    case "setRotationCropRight":
    case "setRotationCropBottom":
    case "setRotationCropLeft": {
      // "setCropTop" -> "cropTop"
      const field = command.type[3].toLowerCase() + command.type.slice(4);
      set(field, c[field]);
      break;
    }
    case "clearCrop":
      ["cropTop", "cropRight", "cropBottom", "cropLeft"].forEach((f) =>
        set(f, 0),
      );
      break;
    case "clearRotationCrop":
      [
        "rotationCropTop",
        "rotationCropRight",
        "rotationCropBottom",
        "rotationCropLeft",
      ].forEach((f) => set(f, 0));
      break;
    case "selectBitmapColor":
      set(`bitmapColorIndices.${c.bitmapColorIndex}`, c.colorIndex);
      break;
    case "selectBitmapColors":
      (c.bitmapColorPairs ?? []).forEach((pair: any) =>
        set(`bitmapColorIndices.${pair.bitmapColorIndex}`, pair.colorIndex),
      );
      break;
    case "setBitmapScaleX":
      set("bitmapScaleX", c.bitmapScaleX);
      break;
    case "setBitmapScaleY":
      set("bitmapScaleY", c.bitmapScaleY);
      break;
    case "setBitmapScale":
      set("bitmapScaleX", c.bitmapScale);
      set("bitmapScaleY", c.bitmapScale);
      break;
    case "resetBitmapScale":
      set("bitmapScaleX", 1);
      set("bitmapScaleY", 1);
      break;
    case "selectSpriteColor":
      set(`spriteColorIndices.${c.spriteColorIndex}`, c.colorIndex);
      break;
    case "selectSpriteColors":
      (c.spriteColorPairs ?? []).forEach((pair: any) =>
        set(`spriteColorIndices.${pair.spriteColorIndex}`, pair.colorIndex),
      );
      break;
    case "resetSpriteColors":
      spriteColorFields.forEach((f) => set(f, UNKNOWN));
      break;
    case "setSpriteScaleX":
      set("spriteScaleX", c.spriteScaleX);
      break;
    case "setSpriteScaleY":
      set("spriteScaleY", c.spriteScaleY);
      break;
    case "setSpriteScale":
      set("spriteScaleX", c.spriteScale);
      set("spriteScaleY", c.spriteScale);
      break;
    case "resetSpriteScale":
      set("spriteScaleX", 1);
      set("spriteScaleY", 1);
      break;
    case "setSpritesLineHeight":
    case "setSpritesDirection":
    case "setSpritesLineDirection":
    case "setSpritesSpacing":
    case "setSpritesLineSpacing":
    case "setSpritesAlignment":
    case "setSpritesLineAlignment": {
      // "setSpritesSpacing" -> "spritesSpacing"
      const field = "s" + command.type.slice(4);
      set(field, c[field]);
      break;
    }
    case "selectSpriteSheet":
      set("spriteSheet", c.spriteSheetIndex);
      break;
    case "clearContext":
      clearContextCertainFields.forEach((f) => set(f, defaultValue(f)));
      return { values, touched: clearContextTouchedFields };

    // palette: not part of the context, shown immediately / at show
    case "setColor":
      set(`color.${c.colorIndex}`, normalizeColor(c.color));
      break;
    case "setColorOpacity":
      set(`colorOpacity.${c.colorIndex}`, c.opacity);
      break;
    case "setOpacity":
      range(MaxNumberOfColors).forEach((i) =>
        set(`colorOpacity.${i}`, c.opacity),
      );
      break;

    default:
      return undefined;
  }
  return { values };
}

type Kind =
  | { kind: "write"; writes: Writes }
  | { kind: "read"; reads: string[] }
  | { kind: "save" }
  | { kind: "restore" }
  | { kind: "startSprite"; reads: string[] }
  | { kind: "endSprite" }
  | { kind: "barrier" };

function classify(command: DisplayContextCommand): Kind {
  const writes = getWrites(command);
  if (writes) {
    return { kind: "write", writes };
  }
  switch (command.type) {
    case "saveContext":
      return { kind: "save" };
    case "restoreContext":
      return { kind: "restore" };
    case "startSprite":
      return { kind: "startSprite", reads: spriteDrawReads };
    case "endSprite":
      return { kind: "endSprite" };

    case "show":
    case "clear":
      return { kind: "read", reads: paletteFields };

    case "clearRect":
    case "drawRect":
    case "drawRoundRect":
    case "drawCircle":
    case "drawArc":
    case "drawEllipse":
    case "drawArcEllipse":
    case "drawRegularPolygon":
    case "drawPolygon":
      return { kind: "read", reads: commonDrawReads };

    case "drawSegment":
    case "drawSegments":
    case "drawQuadraticBezierCurve":
    case "drawQuadraticBezierCurves":
    case "drawCubicBezierCurve":
    case "drawCubicBezierCurves":
    case "drawPath":
    case "drawClosedPath":
    case "drawWireframe":
      return { kind: "read", reads: [...commonDrawReads, ...segmentFields] };

    case "drawBitmap":
      return { kind: "read", reads: [...commonDrawReads, ...bitmapFields] };

    case "drawSprite":
      return { kind: "read", reads: spriteDrawReads };
    case "drawSprites":
      return {
        kind: "read",
        reads: [...spriteDrawReads, ...spritesLayoutFields],
      };

    default:
      return { kind: "barrier" };
  }
}

function stateToFieldValues(state: PartialDisplayContextState) {
  const values = new Map<string, unknown>();
  const s = state as Record<string, any>;
  for (const field of contextFields) {
    const [key, index] = field.split(".");
    if (index != undefined) {
      const array = s[key];
      if (Array.isArray(array) && array[+index] != undefined) {
        values.set(field, array[+index]);
      }
    } else if (key == "spriteSheet") {
      // the state stores the sheet's name, the command its index: can't compare
    } else if (s[key] != undefined) {
      values.set(field, s[key]);
    }
  }
  return values;
}

const isEqualValue = (a: unknown, b: unknown) =>
  a !== UNKNOWN && b !== UNKNOWN && deepEqual(a, b);

/** 1. forward: drop writes that set every field to the value it already has */
function removeRedundantWrites(
  commands: DisplayContextCommand[],
  kinds: Kind[],
  keep: boolean[],
  initialState?: PartialDisplayContextState,
) {
  let known = initialState
    ? stateToFieldValues(initialState)
    : new Map<string, unknown>();
  const stack: Map<string, unknown>[] = [];
  const forgetContext = () => {
    for (const field of contextFields) known.delete(field);
  };
  const pop = () => {
    const saved = stack.pop();
    forgetContext();
    if (saved) {
      saved.forEach((value, field) => known.set(field, value));
    }
  };
  const pushContext = () => {
    const saved = new Map<string, unknown>();
    known.forEach((value, field) => {
      if (contextFieldSet.has(field)) saved.set(field, value);
    });
    stack.push(saved);
  };

  kinds.forEach((k, i) => {
    switch (k.kind) {
      case "write": {
        const { values, touched } = k.writes;
        const isRedundant =
          !touched?.length &&
          values.size > 0 &&
          [...values].every(
            ([field, value]) =>
              known.has(field) && isEqualValue(known.get(field), value),
          );
        if (isRedundant) {
          _console.log("redundant", commands[i]);
          keep[i] = false;
          return;
        }
        values.forEach((value, field) => known.set(field, value));
        touched?.forEach((field) => known.delete(field));
        break;
      }
      case "save":
        pushContext();
        break;
      case "restore":
      case "endSprite":
        pop();
        break;
      case "startSprite":
        pushContext();
        spriteClearedFields.forEach((field) =>
          known.set(field, defaultValue(field)),
        );
        break;
      case "barrier":
        known = new Map();
        stack.length = 0;
        break;
    }
  });
}

/** 2. backward: drop writes whose fields are all overwritten/restored before being read */
function removeDeadWrites(
  commands: DisplayContextCommand[],
  kinds: Kind[],
  keep: boolean[],
  keepFinalState: boolean,
) {
  let live = new Set<string>(keepFinalState ? allFields : paletteFields);
  const stack: Set<string>[] = [];

  // walking backwards over a restore: inside the save/restore region only the palette carries through
  const enterRestore = () => {
    stack.push(live);
    live = new Set([...live].filter((field) => !contextFieldSet.has(field)));
  };
  // walking backwards over a save: whatever was live after the matching restore is live here too.
  // An unmatched save (its restore comes later) restores everything.
  const exitSave = () => {
    const afterRestore = stack.pop();
    (afterRestore
      ? [...afterRestore].filter((field) => contextFieldSet.has(field))
      : contextFields
    ).forEach((field) => live.add(field));
  };

  for (let i = kinds.length - 1; i >= 0; i--) {
    const k = kinds[i];
    if (!keep[i]) {
      continue; // already removed as redundant
    }
    switch (k.kind) {
      case "write": {
        const { values, touched } = k.writes;
        const fields = [...values.keys()];
        const isDead =
          !fields.some((field) => live.has(field)) &&
          !touched?.some((field) => live.has(field));
        if (isDead) {
          _console.log("dead", commands[i]);
          keep[i] = false;
          break;
        }
        fields.forEach((field) => live.delete(field));
        break;
      }
      case "read":
        k.reads.forEach((field) => live.add(field));
        break;
      case "restore":
      case "endSprite":
        enterRestore();
        break;
      case "save":
        exitSave();
        break;
      case "startSprite":
        // forward: reads -> save -> clear (keeping colors). Backward: clear, save, reads
        spriteClearedFields.forEach((field) => live.delete(field));
        exitSave();
        k.reads.forEach((field) => live.add(field));
        break;
      case "barrier":
        allFields.forEach((field) => live.add(field));
        stack.length = 0;
        break;
    }
  }
}

/** 3. saveContext immediately followed by restoreContext does nothing */
function removeEmptySaveRestorePairs(
  commands: DisplayContextCommand[],
  keep: boolean[],
) {
  let changed = true;
  while (changed) {
    changed = false;
    let previous = -1;
    for (let i = 0; i < commands.length; i++) {
      if (!keep[i]) continue;
      if (
        previous != -1 &&
        commands[previous].type == "saveContext" &&
        commands[i].type == "restoreContext"
      ) {
        keep[previous] = false;
        keep[i] = false;
        changed = true;
        previous = -1;
        continue;
      }
      previous = i;
    }
  }
}

export function trimContextCommands(
  commands: DisplayContextCommand[],
  options: TrimContextCommandsOptions = {},
): DisplayContextCommand[] {
  const { keepFinalState = false, initialState } = options;
  _console.log("trimming commands", commands, options);

  const kinds = commands.map(classify);
  const keep = commands.map(() => true);

  removeRedundantWrites(commands, kinds, keep, initialState);
  removeDeadWrites(commands, kinds, keep, keepFinalState);
  removeEmptySaveRestorePairs(commands, keep);

  const trimmedCommands = commands.filter((_, i) => keep[i]);
  _console.log(
    `trimmed ${commands.length - trimmedCommands.length} of ${commands.length} commands`,
    trimmedCommands,
  );
  return trimmedCommands;
}
