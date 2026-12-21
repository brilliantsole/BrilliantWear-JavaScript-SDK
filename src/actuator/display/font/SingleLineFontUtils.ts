// Single-line (stroke, centerline) fonts: each glyph is the path a pen follows, not an outline to fill - plotter and
// engraving fonts like the Hershey fonts, EMS fonts and Relief SingleLine. TTF/OTF can't hold open paths, so they're
// read from SVG fonts (<font><glyph d="..."/></font>), as opentype.js Fonts (so fontToSpriteSheet treats them like any
// font: spacing, kerning, monospace, metrics...), and their glyphs become lines (drawSegments/drawPath) instead of
// filled shapes, optionally with per-point radii (a taper, or a broad-nib pen)

import type * as OpenType from "opentype.js";
import type { Font, PathCommand } from "opentype.js";
import type { SVGPathData as SVGPathDataClass } from "svg-pathdata";
import { createLogger } from "../../../utils/Logger.ts";
import type { Vector2 } from "../../../utils/MathUtils.ts";
import type { DisplayBezierCurve } from "../DisplayManager.ts";
import type { DisplayContextCommand } from "../DisplayContextCommand.ts";
import { displayPointRadiusScale, type DisplayPoint } from "../DisplayPointRadii.ts";
import { maxNumberOfDisplayCurvePoints } from "../DisplayUtils.ts";
import { getPathPoints, halvePath } from "../DisplaySplitting.ts";
import { simplifyCurves } from "../PathUtils.ts";

const logger = createLogger("SingleLineFontUtils", { log: false });

const singleLineFonts = new WeakSet<Font>();
/** a font read from an SVG font by parseFont: its glyphs are lines, not outlines */
export function isSingleLineFont(font: Font) {
  return singleLineFonts.has(font);
}

// READING SVG FONTS

/** the file is an SVG font (text: an XML/SVG document with a <font>) */
export function isSvgFontData(arrayBuffer: ArrayBuffer) {
  const head = new TextDecoder().decode(new Uint8Array(arrayBuffer, 0, Math.min(arrayBuffer.byteLength, 1 << 16)));
  return /^\uFEFF?\s*</.test(head) && /<font[\s>]/.test(head);
}

const namedEntities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
function decodeEntities(value: string) {
  return value.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] == "#") {
      const codePoint = entity[1] == "x" || entity[1] == "X" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1));
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }
    return namedEntities[entity] ?? match;
  });
}
function parseAttributes(text: string) {
  const attributes: Record<string, string> = {};
  for (const [, name, , doubleQuoted, singleQuoted] of text.matchAll(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
    attributes[name] = decodeEntities(doubleQuoted ?? singleQuoted ?? "");
  }
  return attributes;
}
/** the font's elements, in order (a quote-aware scan, so it works in Node too, without a DOM) */
function getSvgFontElements(text: string) {
  // (comments and the <metadata> can mention tags)
  text = text.replace(/<!--[\s\S]*?-->/g, "").replace(/<metadata[\s\S]*?<\/metadata>/gi, "");
  const elements: { tag: string; attributes: Record<string, string> }[] = [];
  const regex = /<(font-face|missing-glyph|glyph|hkern|font)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  for (const [, tag, attributes] of text.matchAll(regex)) {
    elements.push({ tag, attributes: parseAttributes(attributes) });
  }
  return elements;
}
const number = (value: string | undefined, fallback?: number) => {
  const parsed = value == undefined ? NaN : parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/** a path's d="" (font units, y up) as an opentype.js Path */
function pathDataToPath(d: string | undefined, opentype: typeof OpenType, SVGPathData: typeof SVGPathDataClass) {
  const path = new opentype.Path();
  if (!d?.trim()) {
    return path;
  }
  let pathData: SVGPathDataClass;
  try {
    pathData = new SVGPathData(d).toAbs().normalizeHVZ(false).normalizeST().aToC().sanitize();
  } catch (error) {
    logger.warn("invalid glyph path data", d, error);
    return path;
  }
  for (const command of pathData.commands) {
    switch (command.type) {
      case SVGPathData.MOVE_TO:
        path.moveTo(command.x, command.y);
        break;
      case SVGPathData.LINE_TO:
        path.lineTo(command.x, command.y);
        break;
      case SVGPathData.QUAD_TO:
        path.quadraticCurveTo(command.x1, command.y1, command.x, command.y);
        break;
      case SVGPathData.CURVE_TO:
        path.bezierCurveTo(command.x1, command.y1, command.x2, command.y2, command.x, command.y);
        break;
      case SVGPathData.CLOSE_PATH:
        path.close();
        break;
    }
  }
  return path;
}

/**
 * An SVG font (single-line fonts like the Hershey and EMS fonts, Relief SingleLine) as an opentype.js Font, for
 * fontToSpriteSheet (parseFont calls this for SVG fonts)
 */
export function parseSvgFont(text: string, opentype: typeof OpenType, SVGPathData: typeof SVGPathDataClass): Font {
  const elements = getSvgFontElements(text);
  const fontElement = elements.find(({ tag }) => tag == "font");
  if (!fontElement) {
    throw new Error("not an SVG font: it has no <font> element");
  }
  const face = elements.find(({ tag }) => tag == "font-face")?.attributes ?? {};
  const unitsPerEm = number(face["units-per-em"], 1000)!;
  const defaultAdvance = number(fontElement.attributes["horiz-adv-x"], unitsPerEm / 2)!;
  const ascender = number(face.ascent, unitsPerEm * 0.8)!;
  const descender = -Math.abs(number(face.descent, -unitsPerEm * 0.2)!);

  const missing = elements.find(({ tag }) => tag == "missing-glyph")?.attributes ?? {};
  const glyphs: OpenType.Glyph[] = [
    new opentype.Glyph({
      index: 0,
      name: ".notdef",
      advanceWidth: number(missing["horiz-adv-x"], defaultAdvance)!,
      path: pathDataToPath(missing.d, opentype, SVGPathData),
    }),
  ];
  const glyphIndexMap: Record<number, number> = {};
  const nameToIndex = new Map<string, number>();
  for (const { tag, attributes } of elements) {
    if (tag != "glyph") {
      continue;
    }
    const characters = Array.from(attributes.unicode ?? "");
    // (a ligature, eg unicode="fi", needs text shaping: left out; so are the extra forms of a character (arabic-form,
    // orientation) after its first)
    const unicode = characters.length == 1 ? characters[0].codePointAt(0)! : undefined;
    if (characters.length > 1 || (unicode != undefined && glyphIndexMap[unicode] != undefined)) {
      continue;
    }
    const index = glyphs.length;
    const name = attributes["glyph-name"] || (unicode != undefined ? `uni${unicode.toString(16).toUpperCase()}` : `glyph${index}`);
    glyphs.push(
      new opentype.Glyph({
        // (opentype.js 1 doesn't number glyphs passed to a new Font)
        index,
        name,
        unicode,
        unicodes: unicode != undefined ? [unicode] : [],
        advanceWidth: number(attributes["horiz-adv-x"], defaultAdvance)!,
        path: pathDataToPath(attributes.d, opentype, SVGPathData),
      }),
    );
    if (unicode != undefined) {
      glyphIndexMap[unicode] = index;
    }
    nameToIndex.set(name, index);
  }

  const familyName = face["font-family"] || fontElement.attributes.id || "SVG font";
  const font = new opentype.Font({
    familyName,
    styleName: face["font-style"] == "italic" ? "Italic" : "Regular",
    unitsPerEm,
    ascender,
    descender,
    glyphs,
    tables: {
      os2: { sxHeight: number(face["x-height"], 0), sCapHeight: number(face["cap-height"], 0) },
    },
  } as any);
  // (a lookup table instead of opentype.js's search through every glyph for each character)
  (font as any).tables.cmap = { glyphIndexMap };
  (font as any).encoding = {
    charToGlyphIndex: (character: string) => glyphIndexMap[character.codePointAt(0)!] ?? 0,
  };

  // <hkern>: u1/u2 (characters or U+ ranges) or g1/g2 (glyph names), k: how much closer (font units)
  const kerningPairs: Record<string, number> = {};
  const getIndices = (unicodes: string | undefined, names: string | undefined) => {
    const indices: number[] = [];
    unicodes?.split(",").forEach((entry) => {
      const range = entry.trim().match(/^U\+([0-9a-f?]+)(?:-([0-9a-f]+))?$/i);
      if (range) {
        const start = parseInt(range[1].replace(/\?/g, "0"), 16);
        const end = range[2] ? parseInt(range[2], 16) : parseInt(range[1].replace(/\?/g, "f"), 16);
        for (let codePoint = start; codePoint <= end && codePoint - start < 0x10000; codePoint++) {
          if (glyphIndexMap[codePoint] != undefined) indices.push(glyphIndexMap[codePoint]);
        }
      } else if (entry.length > 0) {
        const index = glyphIndexMap[entry.codePointAt(0)!];
        if (index != undefined) indices.push(index);
      }
    });
    names?.split(",").forEach((name) => {
      const index = nameToIndex.get(name.trim());
      if (index != undefined) indices.push(index);
    });
    return indices;
  };
  for (const { tag, attributes } of elements) {
    const k = number(attributes.k);
    if (tag != "hkern" || !k) {
      continue;
    }
    for (const left of getIndices(attributes.u1, attributes.g1)) {
      for (const right of getIndices(attributes.u2, attributes.g2)) {
        kerningPairs[`${left},${right}`] ??= -k;
      }
    }
  }
  (font as any).kerningPairs = kerningPairs;

  singleLineFonts.add(font);
  logger.log("parsed SVG font", familyName, { glyphs: glyphs.length, kerningPairs: Object.keys(kerningPairs).length });
  return font;
}

// GLYPHS AS LINES

export type SingleLineStrokeOptions = {
  /** px: the line's width (its widest, with taper or nibAngle) */
  lineWidth: number;
  /** 0 to 1: how much thinner each stroke gets toward its ends (1: to a point) */
  taper?: number;
  /** degrees (counterclockwise from horizontal): a broad-nib pen held at this angle */
  nibAngle?: number;
  fontSize: number;
};
/** the default line width for a single-line font at this size (like a regular weight) */
export function getDefaultSingleLineWidth(fontSize: number) {
  return Math.max(1, Math.round((fontSize / 16) * 4) / 4);
}
/** a broad nib's thinnest stroke (moving along its edge), relative to its widest */
const nibThinness = 0.25;
/** px past which a taper doesn't reach (a fraction of the font size), so long strokes keep their full width */
const taperLengthPerFontSize = 0.3;
/** a radius to what the display gets (1/4 px) */
const roundRadius = (radius: number) =>
  Math.max(1 / displayPointRadiusScale, Math.round(radius * displayPointRadiusScale) / displayPointRadiusScale);
/**
 * px a stroke's simplified line may be from the font's (its points within this): coarse, for speed - each point is a
 * segment to draw on the glasses, and pen fonts like the Hershey and EMS fonts have many
 */
const simplifyTolerance = 1.5;
/**
 * px: lines with a radius under this (2.5 px wide or thinner) are drawn with flat ends and no round joints - about half
 * the shapes to draw, and at most a pixel's notch on the outside of sharp bends at the sheet's size
 */
const minRoundRadius = 1.5;
/** flattened points per drawn line, at most: leaves room for curves flattened finer in sprites drawn larger */
const maxLinePoints = Math.floor(maxNumberOfDisplayCurvePoints / 2);

type Stroke = { curves: DisplayBezierCurve[]; closed: boolean };

/** the glyph path's strokes (px), each M starting one; a closed one ("Z") goes back to its start */
function getStrokes(pathCommands: PathCommand[], offset: Vector2): Stroke[] {
  const strokes: Stroke[] = [];
  let stroke: Stroke | undefined;
  let start: Vector2 = { x: 0, y: 0 };
  let cursor: Vector2 = { x: 0, y: 0 };
  const add = (type: DisplayBezierCurve["type"], points: Vector2[]) => {
    if (!stroke) {
      stroke = { curves: [], closed: false };
      strokes.push(stroke);
    }
    const controlPoints = points.map(({ x, y }) => ({ x: x + offset.x, y: y + offset.y }));
    if (stroke.curves.length == 0) {
      controlPoints.unshift({ x: cursor.x + offset.x, y: cursor.y + offset.y });
    }
    stroke.curves.push({ type, controlPoints });
  };
  for (const command of pathCommands) {
    switch (command.type) {
      case "M":
        stroke = undefined;
        cursor = start = { x: command.x, y: command.y };
        break;
      case "L":
        add("segment", [{ x: command.x, y: command.y }]);
        cursor = { x: command.x, y: command.y };
        break;
      case "Q":
        add("quadratic", [{ x: command.x1, y: command.y1 }, { x: command.x, y: command.y }]);
        cursor = { x: command.x, y: command.y };
        break;
      case "C":
        add("cubic", [
          { x: command.x1, y: command.y1 },
          { x: command.x2, y: command.y2 },
          { x: command.x, y: command.y },
        ]);
        cursor = { x: command.x, y: command.y };
        break;
      case "Z":
        if (stroke) {
          if (cursor.x != start.x || cursor.y != start.y) {
            add("segment", [{ ...start }]);
          }
          stroke.closed = true;
        }
        stroke = undefined;
        cursor = { ...start };
        break;
    }
  }
  return strokes;
}

const lerp = (a: Vector2, b: Vector2, t: number): Vector2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/** a curve as two halves (de Casteljau), so a broad nib's width can change along it */
function halveCurve({ type, controlPoints: p }: DisplayBezierCurve): DisplayBezierCurve[] {
  if (type == "quadratic") {
    const a = lerp(p[0], p[1], 0.5), b = lerp(p[1], p[2], 0.5), mid = lerp(a, b, 0.5);
    return [
      { type, controlPoints: [p[0], a, mid] },
      { type, controlPoints: [mid, b, p[2]] },
    ];
  }
  if (type == "cubic") {
    const a = lerp(p[0], p[1], 0.5), b = lerp(p[1], p[2], 0.5), c = lerp(p[2], p[3], 0.5);
    const ab = lerp(a, b, 0.5), bc = lerp(b, c, 0.5), mid = lerp(ab, bc, 0.5);
    return [
      { type, controlPoints: [p[0], a, ab, mid] },
      { type, controlPoints: [mid, bc, c, p[3]] },
    ];
  }
  return [{ type, controlPoints: p }];
}
/** each curve of a stroke as two (a stroke's curves after the first don't repeat their start point) */
function halveCurves(curves: DisplayBezierCurve[]) {
  const halved: DisplayBezierCurve[] = [];
  let previous = curves[0].controlPoints[0];
  curves.forEach(({ type, controlPoints }, index) => {
    const fullControlPoints = index == 0 ? controlPoints : [previous, ...controlPoints];
    previous = fullControlPoints.at(-1)!;
    halveCurve({ type, controlPoints: fullControlPoints }).forEach((half, halfIndex) => {
      halved.push({
        type: half.type,
        controlPoints: index == 0 && halfIndex == 0 ? half.controlPoints : half.controlPoints.slice(1),
      });
    });
  });
  return halved;
}
const distance = (a: Vector2, b: Vector2) => Math.hypot(a.x - b.x, a.y - b.y);
const isSamePoint = (a: Vector2, b: Vector2) => a.x == b.x && a.y == b.y;

/**
 * The stroke's points the line passes through (each curve's end, and its start), with their direction (unit
 * vectors, from the control points next to them) and distance along the stroke (chords between them)
 */
function getStrokeOnLinePoints(curves: DisplayBezierCurve[]) {
  const points: { point: DisplayPoint; incoming?: Vector2; outgoing?: Vector2; along: number }[] = [];
  const unit = (from: Vector2, to: Vector2) => {
    const length = distance(from, to);
    return length > 0 ? { x: (to.x - from.x) / length, y: (to.y - from.y) / length } : undefined;
  };
  let along = 0;
  curves.forEach(({ controlPoints }, index) => {
    // (the first curve has its start point; the rest start where the previous ended)
    const start = index == 0 ? controlPoints[0] : points.at(-1)!.point;
    const rest = index == 0 ? controlPoints.slice(1) : controlPoints;
    if (index == 0) {
      points.push({ point: start, along: 0 });
    }
    const end = rest.at(-1)!;
    // a direction from the nearest control point that isn't where the curve starts/ends
    const firstOther = rest.find((point) => !isSamePoint(point, start)) ?? end;
    const lastOther = [start, ...rest.slice(0, -1)].reverse().find((point) => !isSamePoint(point, end)) ?? start;
    points.at(-1)!.outgoing = unit(start, firstOther);
    along += distance(start, end);
    points.push({ point: end, incoming: unit(lastOther, end), along });
  });
  return points;
}

/** the stroke's points get radii: a taper toward its ends, and/or a broad nib's width by direction */
function setStrokeRadii(stroke: Stroke, options: SingleLineStrokeOptions) {
  const radius = options.lineWidth / 2;
  const taper = Math.min(1, Math.max(0, options.taper ?? 0));
  const onLinePoints = getStrokeOnLinePoints(stroke.curves);
  const length = onLinePoints.at(-1)?.along ?? 0;
  const taperLength = Math.min(length / 2, options.fontSize * taperLengthPerFontSize);
  const nib = options.nibAngle == undefined ? undefined : (options.nibAngle * Math.PI) / 180;
  for (const { point, incoming, outgoing, along } of onLinePoints) {
    let factor = 1;
    if (taper > 0 && !stroke.closed && taperLength > 0) {
      const t = Math.min(1, Math.min(along, length - along) / taperLength);
      const eased = t * t * (3 - 2 * t);
      factor *= 1 - taper + taper * eased;
    }
    if (nib != undefined) {
      // (closed strokes: the start's incoming direction is the end's)
      const before = incoming ?? (stroke.closed ? onLinePoints.at(-1)!.incoming : undefined);
      const after = outgoing ?? (stroke.closed ? onLinePoints[0].outgoing : undefined);
      const x = (before?.x ?? 0) + (after?.x ?? 0);
      const y = (before?.y ?? 0) + (after?.y ?? 0);
      if (x != 0 || y != 0) {
        // (y down on the display: the angle as seen, counterclockwise from horizontal)
        const direction = Math.atan2(-y, x);
        factor *= nibThinness + (1 - nibThinness) * Math.abs(Math.sin(direction - nib));
      }
    }
    point.radius = roundRadius(radius * factor);
  }
}

/** the widest radius a font's lines get with these options */
export function getSingleLineMaxRadius(options: SingleLineStrokeOptions) {
  return roundRadius(options.lineWidth / 2);
}

/**
 * A single-line glyph's path (px, from glyph.getPath) as line commands, moved by `offset`: each stroke one
 * drawSegments (straight lines only) or drawPath, split when long. Round caps, so strokes join like a pen's - except
 * thin lines of one width (under minRoundRadius), which look the same with flat ones and draw faster
 */
export function getSingleLineGlyphCommands(
  pathCommands: PathCommand[],
  offset: Vector2,
  options: SingleLineStrokeOptions,
): DisplayContextCommand[] {
  const commands: DisplayContextCommand[] = [];
  const hasRadii = (options.taper ?? 0) > 0 || options.nibAngle != undefined;
  const radius = getSingleLineMaxRadius(options);
  for (const stroke of getStrokes(pathCommands, offset)) {
    // (fewer points to draw)
    let curves = simplifyCurves(stroke.curves, simplifyTolerance, false);
    // whole pixels, like outline glyphs (and the device's curve points)
    curves = curves.map(({ type, controlPoints }) => ({
      type,
      controlPoints: controlPoints.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) })),
    }));
    // (zero-length pieces left by rounding)
    curves = curves.filter(
      ({ controlPoints }, index) =>
        index == 0 ||
        !controlPoints.every((point) => isSamePoint(point, curves[index - 1].controlPoints.at(-1)!)),
    );
    const points = curves.flatMap(({ controlPoints }) => controlPoints);
    if (curves.length == 0 || points.every((point) => isSamePoint(point, points[0]))) {
      // a dot (eg Hershey's "."): a circle the line's width
      const point = points[0] ?? stroke.curves[0]?.controlPoints[0];
      if (point) {
        commands.push({
          type: "drawCircle",
          offsetX: Math.round(point.x),
          offsetY: Math.round(point.y),
          radius: Math.max(1, Math.round(radius)),
        });
      }
      continue;
    }
    if (options.nibAngle != undefined) {
      curves = halveCurves(curves);
    }
    const _stroke = { curves, closed: stroke.closed };
    if (hasRadii) {
      setStrokeRadii(_stroke, options);
    }
    const pieces: DisplayBezierCurve[][] = [];
    const split = (curves: DisplayBezierCurve[]) => {
      const halves = getPathPoints(curves).length > maxLinePoints ? halvePath(curves) : undefined;
      if (halves) {
        halves.forEach(split);
      } else {
        pieces.push(curves);
      }
    };
    split(curves);
    for (const piece of pieces) {
      if (piece.every(({ type }) => type == "segment")) {
        const segmentPoints = [piece[0].controlPoints[0], ...piece.map(({ controlPoints }) => controlPoints.at(-1)!)];
        commands.push({ type: "drawSegments", points: segmentPoints });
      } else {
        commands.push({ type: "drawPath", curves: piece } as DisplayContextCommand);
      }
    }
  }
  if (commands.some(({ type }) => type != "drawCircle")) {
    // (sprites start with flat caps)
    if (hasRadii || radius >= minRoundRadius) {
      commands.unshift({ type: "setSegmentCap", segmentCap: "round" });
    }
    if (!hasRadii) {
      commands.unshift({ type: "setSegmentRadius", segmentRadius: radius });
    }
  }
  return commands;
}
