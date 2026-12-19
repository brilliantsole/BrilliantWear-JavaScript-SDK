import { createConsole } from "../../utils/Console.ts";
import { textDecoder } from "../../utils/Text.ts";
import {
  DisplayContextCommand,
  serializeDisplayContextCommands,
  trimContextCommands,
} from "./DisplayContextCommand.ts";
import { INode, parseSync, stringify } from "svgson";
import type { SVGPathData as SVGPathDataClass } from "svg-pathdata";

// svg-pathdata loads the first time an SVG is converted (its own file in the ES module build)
let SVGPathData: typeof SVGPathDataClass;
async function loadSvgPathData() {
  SVGPathData ??= (await import("svg-pathdata")).SVGPathData;
}
import { DisplayBezierCurve } from "./DisplayManager.ts";
import { pointInPolygon, Vector2 } from "../../utils/MathUtils.ts";
import {
  contourArea,
  DisplaySprite,
  DisplaySpriteSheet,
} from "./DisplaySpriteSheetUtils.ts";
import { simplifyCurves, simplifyPoints } from "./PathUtils.ts";
import {
  displayCurveToleranceSquared,
  maxNumberOfDisplayPolygonPoints,
  maxNumberOfDisplaySegmentsPoints,
} from "./DisplayUtils.ts";
import { quantizeRgba, RGB, DitherMode } from "../../utils/ColorQuantization.ts";
import { DefaultDisplayContextState } from "./DisplayContextState.ts";
import { DisplayManagerInterface } from "./DisplayManagerInterface.ts";

const _console = createConsole("SvgUtils", { log: false });

/*
 * SVG -> display commands, in 4 stages:
 *
 * 1. Styles: each element's fill, stroke, stroke width, opacity... resolved the way a browser does: inherited from its
 *    parents, a style="" declaration beating a presentation attribute, black fill and no stroke by default.
 * 2. Geometry: each visible element as a shape in display pixels, with its full transform (the viewBox fitted to the
 *    size the way preserveAspectRatio says, then the requested size, then every parent's transform). Rects, circles
 *    and ellipses stay native display shapes when the transform keeps their shape (scale + rotation), else they're
 *    turned into paths.
 * 3. Palette: color 0 is the background (the display's, and the fill of holes), so the SVG's colors go in 1 and up:
 *    kept exactly if they fit, else reduced in OKLab (like images), or matched to a given palette.
 * 4. Commands: each shape with the state it needs; trimContextCommands then drops the redundant state changes.
 */

// MATRICES

/** 2d affine transform [a c e; b d f; 0 0 1], as in SVG's matrix(a, b, c, d, e, f) */
interface Transform {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

const identity: Transform = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

/** t1 * t2: t2 is applied first, then t1 */
function multiply(t1: Transform, t2: Transform): Transform {
  return {
    a: t1.a * t2.a + t1.c * t2.b,
    b: t1.b * t2.a + t1.d * t2.b,
    c: t1.a * t2.c + t1.c * t2.d,
    d: t1.b * t2.c + t1.d * t2.d,
    e: t1.a * t2.e + t1.c * t2.f + t1.e,
    f: t1.b * t2.e + t1.d * t2.f + t1.f,
  };
}

function applyTransform(x: number, y: number, t: Transform): Vector2 {
  return { x: t.a * x + t.c * y + t.e, y: t.b * x + t.d * y + t.f };
}

/** how much the transform scales lengths (areas scale by its square): for stroke widths */
function getTransformScale(t: Transform) {
  return Math.sqrt(Math.abs(t.a * t.d - t.b * t.c));
}

/**
 * Whether the transform keeps shapes' shape (a uniform scale and a rotation, maybe mirrored), so a circle stays a
 * circle and a rect a rect
 */
function isSimilarity(t: Transform) {
  const xLength = t.a * t.a + t.b * t.b;
  const yLength = t.c * t.c + t.d * t.d;
  const tolerance = 1e-6 * Math.max(xLength, yLength, 1e-12);
  return Math.abs(xLength - yLength) <= tolerance && Math.abs(t.a * t.c + t.b * t.d) <= tolerance;
}

/** the angle the transform turns the x axis to, in radians */
function getTransformRotation(t: Transform) {
  return Math.atan2(t.b, t.a);
}

function parseNumbers(string: string) {
  return (string.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []).map(Number);
}

/** SVG transform list: matrix, translate, scale, rotate, skewX, skewY, applied left to right as written */
function parseTransform(transformString: string | undefined): Transform {
  if (!transformString) return identity;
  let matrix = identity;
  for (const [, name, argsString] of transformString.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const args = parseNumbers(argsString);
    let m = identity;
    switch (name) {
      case "matrix":
        if (args.length >= 6) {
          m = { a: args[0], b: args[1], c: args[2], d: args[3], e: args[4], f: args[5] };
        }
        break;
      case "translate":
        m = { ...identity, e: args[0] ?? 0, f: args[1] ?? 0 };
        break;
      case "scale":
        m = { ...identity, a: args[0] ?? 1, d: args[1] ?? args[0] ?? 1 };
        break;
      case "rotate": {
        const angle = ((args[0] ?? 0) * Math.PI) / 180;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const [cx, cy] = [args[1] ?? 0, args[2] ?? 0];
        m = { a: cos, b: sin, c: -sin, d: cos, e: cx - cos * cx + sin * cy, f: cy - sin * cx - cos * cy };
        break;
      }
      case "skewX":
        m = { ...identity, c: Math.tan(((args[0] ?? 0) * Math.PI) / 180) };
        break;
      case "skewY":
        m = { ...identity, b: Math.tan(((args[0] ?? 0) * Math.PI) / 180) };
        break;
      default:
        _console.warn(`unknown transform "${name}"`);
        break;
    }
    matrix = multiply(matrix, m);
  }
  return matrix;
}

// LENGTHS

/** a length in px (no relativeTo: percentages are unknown) */
function parseLength(string: string | undefined, relativeTo?: number): number | undefined {
  if (string == undefined) return undefined;
  const match = /^\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)\s*([a-z%]*)\s*$/i.exec(string);
  if (!match) return undefined;
  const value = parseFloat(match[1]);
  switch (match[2].toLowerCase()) {
    case "":
    case "px":
      return value;
    case "pt":
      return value * (96 / 72);
    case "pc":
      return value * 16;
    case "in":
      return value * 96;
    case "cm":
      return value * (96 / 2.54);
    case "mm":
      return value * (96 / 25.4);
    case "em":
      return value * 16;
    case "%":
      return relativeTo == undefined ? undefined : (value / 100) * relativeTo;
    default:
      return value;
  }
}

// COLORS

type ParsedColor = { rgb: RGB; alpha: number };

// CSS named colors
const namedColors: Record<string, string> = Object.fromEntries(
  (
    "aliceblue:f0f8ff,antiquewhite:faebd7,aqua:00ffff,aquamarine:7fffd4,azure:f0ffff,beige:f5f5dc,bisque:ffe4c4," +
    "black:000000,blanchedalmond:ffebcd,blue:0000ff,blueviolet:8a2be2,brown:a52a2a,burlywood:deb887," +
    "cadetblue:5f9ea0,chartreuse:7fff00,chocolate:d2691e,coral:ff7f50,cornflowerblue:6495ed,cornsilk:fff8dc," +
    "crimson:dc143c,cyan:00ffff,darkblue:00008b,darkcyan:008b8b,darkgoldenrod:b8860b,darkgray:a9a9a9," +
    "darkgreen:006400,darkgrey:a9a9a9,darkkhaki:bdb76b,darkmagenta:8b008b,darkolivegreen:556b2f," +
    "darkorange:ff8c00,darkorchid:9932cc,darkred:8b0000,darksalmon:e9967a,darkseagreen:8fbc8f," +
    "darkslateblue:483d8b,darkslategray:2f4f4f,darkslategrey:2f4f4f,darkturquoise:00ced1,darkviolet:9400d3," +
    "deeppink:ff1493,deepskyblue:00bfff,dimgray:696969,dimgrey:696969,dodgerblue:1e90ff,firebrick:b22222," +
    "floralwhite:fffaf0,forestgreen:228b22,fuchsia:ff00ff,gainsboro:dcdcdc,ghostwhite:f8f8ff,gold:ffd700," +
    "goldenrod:daa520,gray:808080,green:008000,greenyellow:adff2f,grey:808080,honeydew:f0fff0,hotpink:ff69b4," +
    "indianred:cd5c5c,indigo:4b0082,ivory:fffff0,khaki:f0e68c,lavender:e6e6fa,lavenderblush:fff0f5," +
    "lawngreen:7cfc00,lemonchiffon:fffacd,lightblue:add8e6,lightcoral:f08080,lightcyan:e0ffff," +
    "lightgoldenrodyellow:fafad2,lightgray:d3d3d3,lightgreen:90ee90,lightgrey:d3d3d3,lightpink:ffb6c1," +
    "lightsalmon:ffa07a,lightseagreen:20b2aa,lightskyblue:87cefa,lightslategray:778899,lightslategrey:778899," +
    "lightsteelblue:b0c4de,lightyellow:ffffe0,lime:00ff00,limegreen:32cd32,linen:faf0e6,magenta:ff00ff," +
    "maroon:800000,mediumaquamarine:66cdaa,mediumblue:0000cd,mediumorchid:ba55d3,mediumpurple:9370db," +
    "mediumseagreen:3cb371,mediumslateblue:7b68ee,mediumspringgreen:00fa9a,mediumturquoise:48d1cc," +
    "mediumvioletred:c71585,midnightblue:191970,mintcream:f5fffa,mistyrose:ffe4e1,moccasin:ffe4b5," +
    "navajowhite:ffdead,navy:000080,oldlace:fdf5e6,olive:808000,olivedrab:6b8e23,orange:ffa500," +
    "orangered:ff4500,orchid:da70d6,palegoldenrod:eee8aa,palegreen:98fb98,paleturquoise:afeeee," +
    "palevioletred:db7093,papayawhip:ffefd5,peachpuff:ffdab9,peru:cd853f,pink:ffc0cb,plum:dda0dd," +
    "powderblue:b0e0e6,purple:800080,rebeccapurple:663399,red:ff0000,rosybrown:bc8f8f,royalblue:4169e1," +
    "saddlebrown:8b4513,salmon:fa8072,sandybrown:f4a460,seagreen:2e8b57,seashell:fff5ee,sienna:a0522d," +
    "silver:c0c0c0,skyblue:87ceeb,slateblue:6a5acd,slategray:708090,slategrey:708090,snow:fffafa," +
    "springgreen:00ff7f,steelblue:4682b4,tan:d2b48c,teal:008080,thistle:d8bfd8,tomato:ff6347," +
    "turquoise:40e0d0,violet:ee82ee,wheat:f5deb3,white:ffffff,whitesmoke:f5f5f5,yellow:ffff00," +
    "yellowgreen:9acd32"
  )
    .split(",")
    .map((entry) => entry.split(":")),
);

function hslToRgb(h: number, s: number, l: number): RGB {
  h = (((h % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    t = ((t % 1) + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [channel(h + 1 / 3), channel(h), channel(h - 1 / 3)].map((v) => Math.round(v * 255)) as RGB;
}

/** a CSS color (hex, rgb(), hsl(), a name, transparent), or undefined if it isn't one */
export function parseSvgColor(value: string): ParsedColor | undefined {
  value = value.trim().toLowerCase();
  if (value == "transparent") {
    return { rgb: [0, 0, 0], alpha: 0 };
  }
  if (value.startsWith("#")) {
    let hex = value.slice(1);
    if (hex.length == 3 || hex.length == 4) {
      hex = [...hex].map((char) => char + char).join("");
    }
    if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(hex)) return undefined;
    const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
    const alpha = hex.length == 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { rgb, alpha };
  }
  const functionMatch = /^(rgba?|hsla?)\((.*)\)$/.exec(value);
  if (functionMatch) {
    const [, name, argsString] = functionMatch;
    const args = argsString.split(/[\s,/]+/).filter(Boolean);
    if (args.length < 3) return undefined;
    const number = (arg: string, percentOf: number) =>
      arg.endsWith("%") ? (parseFloat(arg) / 100) * percentOf : parseFloat(arg);
    const alpha = args[3] != undefined ? Math.min(1, Math.max(0, number(args[3], 1))) : 1;
    let rgb: RGB;
    if (name.startsWith("rgb")) {
      rgb = args.slice(0, 3).map((arg) => Math.round(Math.min(255, Math.max(0, number(arg, 255))))) as RGB;
    } else {
      const s = Math.min(1, Math.max(0, number(args[1], 1) / (args[1].endsWith("%") ? 1 : 100)));
      const l = Math.min(1, Math.max(0, number(args[2], 1) / (args[2].endsWith("%") ? 1 : 100)));
      rgb = hslToRgb(parseFloat(args[0]), s, l);
    }
    if (rgb.some((v) => Number.isNaN(v)) || Number.isNaN(alpha)) return undefined;
    return { rgb, alpha };
  }
  const hex = namedColors[value];
  if (hex) {
    return parseSvgColor(`#${hex}`);
  }
  return undefined;
}

const rgbToHex = (rgb: RGB) => `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

// STYLES

type FillRule = "nonzero" | "evenodd";
type LineCap = "butt" | "round" | "square";

/** a paint before it's resolved: a color, none, currentColor, or a reference (eg a gradient) */
type Paint =
  | { type: "color"; color: ParsedColor }
  | { type: "none" }
  | { type: "currentColor" }
  | { type: "url"; id: string; fallback?: Paint };

/** the computed style of an element: inherited properties come from the parent's */
interface SvgStyle {
  // inherited
  fill: Paint;
  stroke: Paint;
  color: ParsedColor;
  strokeWidth: number;
  fillRule: FillRule;
  strokeLinecap: LineCap;
  fillOpacity: number;
  strokeOpacity: number;
  visibility: "visible" | "hidden" | "collapse";
  fontSize: number;
  textAnchor: "start" | "middle" | "end";
  // not inherited (opacity is multiplied down the tree in `opacity` below)
  display: string;
  /** this element's opacity times its parents' */
  opacity: number;
}

const black: ParsedColor = { rgb: [0, 0, 0], alpha: 1 };
const defaultStyle: SvgStyle = {
  fill: { type: "color", color: black },
  stroke: { type: "none" },
  color: black,
  strokeWidth: 1,
  fillRule: "nonzero",
  strokeLinecap: "butt",
  fillOpacity: 1,
  strokeOpacity: 1,
  visibility: "visible",
  fontSize: 16,
  textAnchor: "start",
  display: "inline",
  opacity: 1,
};

function parsePaint(value: string): Paint | undefined {
  value = value.trim();
  if (value == "none") return { type: "none" };
  if (value.toLowerCase() == "currentcolor") return { type: "currentColor" };
  const urlMatch = /^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)\s*(.*)$/.exec(value);
  if (urlMatch) {
    return { type: "url", id: urlMatch[1], fallback: urlMatch[2] ? parsePaint(urlMatch[2]) : undefined };
  }
  const color = parseSvgColor(value);
  return color ? { type: "color", color } : undefined;
}

/** the element's style="" declarations */
function parseStyleAttribute(styleString: string | undefined): Record<string, string> {
  const style: Record<string, string> = {};
  if (!styleString) return style;
  for (const declaration of styleString.split(";")) {
    const index = declaration.indexOf(":");
    if (index < 0) continue;
    const key = declaration.slice(0, index).trim().toLowerCase();
    const value = declaration
      .slice(index + 1)
      .replace(/!important/i, "")
      .trim();
    if (key && value) style[key] = value;
  }
  return style;
}

// CSS
// <style> sheets: rules with simple selectors (element, #id, .class, [attribute], [attribute=value], *), combined
// with descendant (space) and child (>) combinators, in comma lists. Rules with other selectors (pseudo-classes...)
// are skipped. @media and @supports blocks are read as if they applied

type CompoundSelector = {
  tag?: string;
  id?: string;
  classes: string[];
  attributes: { name: string; value?: string }[];
};
/** compounds left to right; combinators[i] joins compounds[i] and compounds[i + 1] */
type ComplexSelector = { compounds: CompoundSelector[]; combinators: (" " | ">")[] };
interface CssRule {
  selector: ComplexSelector;
  specificity: number;
  order: number;
  declarations: Record<string, string>;
  important: Record<string, string>;
}

function parseCompoundSelector(string: string): CompoundSelector | undefined {
  const match = /^(\*|[a-zA-Z][\w-]*)?((?:#[\w-]+|\.[\w-]+|\[[^\]]+\])*)$/.exec(string);
  if (!match) return undefined; // eg a pseudo-class
  const compound: CompoundSelector = {
    tag: match[1] && match[1] != "*" ? match[1].toLowerCase() : undefined,
    classes: [],
    attributes: [],
  };
  for (const [part] of match[2].matchAll(/#[\w-]+|\.[\w-]+|\[[^\]]+\]/g)) {
    if (part[0] == "#") compound.id = part.slice(1);
    else if (part[0] == ".") compound.classes.push(part.slice(1));
    else {
      const attributeMatch = /^\[\s*([\w:-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]*)))?\s*\]$/.exec(part);
      if (!attributeMatch) return undefined; // eg [a^=b]
      const value = attributeMatch[2] ?? attributeMatch[3] ?? attributeMatch[4];
      compound.attributes.push({ name: attributeMatch[1], value });
    }
  }
  return compound;
}

function parseComplexSelector(string: string): ComplexSelector | undefined {
  const tokens = string
    .trim()
    .replace(/\s*>\s*/g, " > ")
    .split(/\s+/)
    .filter(Boolean);
  const selector: ComplexSelector = { compounds: [], combinators: [] };
  let combinator: " " | ">" = " ";
  for (const token of tokens) {
    if (token == ">") {
      combinator = ">";
      continue;
    }
    const compound = parseCompoundSelector(token);
    if (!compound) return undefined;
    if (selector.compounds.length > 0) selector.combinators.push(combinator);
    selector.compounds.push(compound);
    combinator = " ";
  }
  return selector.compounds.length > 0 ? selector : undefined;
}

function getSpecificity({ compounds }: ComplexSelector) {
  let [ids, classes, tags] = [0, 0, 0];
  for (const compound of compounds) {
    if (compound.id) ids++;
    classes += compound.classes.length + compound.attributes.length;
    if (compound.tag) tags++;
  }
  return ids * 10000 + classes * 100 + tags;
}

/** XML character references (eg &gt; in "g &gt; rect", as serializers write it) */
function decodeXmlEntities(string: string) {
  return string.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (_, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith("#x")) return String.fromCodePoint(parseInt(lower.slice(2), 16));
    if (lower.startsWith("#")) return String.fromCodePoint(parseInt(lower.slice(1), 10));
    return { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[lower]!;
  });
}

/** a style sheet's rules, added to `rules` */
function parseCss(css: string, rules: CssRule[] = []) {
  css = decodeXmlEntities(css).replace(/\/\*[\s\S]*?\*\//g, "");
  let index = 0;
  while (index < css.length) {
    const open = css.indexOf("{", index);
    if (open < 0) break;
    // statements like @import ...; before the block
    const prelude = css.slice(index, open).replace(/@[^;{]*;/g, "").trim();
    // the matching }
    let depth = 1;
    let close = open + 1;
    while (close < css.length && depth > 0) {
      if (css[close] == "{") depth++;
      else if (css[close] == "}") depth--;
      close++;
    }
    const body = css.slice(open + 1, close - 1);
    index = close;
    if (prelude.startsWith("@")) {
      if (/^@(media|supports)\b/i.test(prelude)) parseCss(body, rules);
      continue;
    }
    const declarations: Record<string, string> = {};
    const important: Record<string, string> = {};
    for (const declaration of body.split(";")) {
      const colon = declaration.indexOf(":");
      if (colon < 0) continue;
      const key = declaration.slice(0, colon).trim().toLowerCase();
      let value = declaration.slice(colon + 1).trim();
      if (!key || !value) continue;
      if (/!important\s*$/i.test(value)) {
        value = value.replace(/!important\s*$/i, "").trim();
        important[key] = value;
      } else {
        declarations[key] = value;
      }
    }
    for (const selectorString of prelude.split(",")) {
      const selector = parseComplexSelector(selectorString);
      if (!selector) {
        _console.log(`unsupported css selector "${selectorString.trim()}"`);
        continue;
      }
      rules.push({ selector, specificity: getSpecificity(selector), order: rules.length, declarations, important });
    }
  }
  return rules;
}

function matchesCompound(node: INode, compound: CompoundSelector) {
  if (compound.tag && node.name.toLowerCase() != compound.tag) return false;
  if (compound.id && node.attributes.id != compound.id) return false;
  if (compound.classes.length > 0) {
    const classes = (node.attributes.class ?? "").split(/\s+/);
    if (!compound.classes.every((className) => classes.includes(className))) return false;
  }
  return compound.attributes.every(({ name, value }) =>
    value == undefined ? name in node.attributes : node.attributes[name] == value,
  );
}

/** whether the node (with its ancestors, nearest last) matches the selector */
function matchesSelector(
  node: INode,
  ancestors: INode[],
  selector: ComplexSelector,
  compoundIndex = selector.compounds.length - 1,
): boolean {
  if (!matchesCompound(node, selector.compounds[compoundIndex])) return false;
  if (compoundIndex == 0) return true;
  const combinator = selector.combinators[compoundIndex - 1];
  for (let i = ancestors.length - 1; i >= 0; i--) {
    if (matchesSelector(ancestors[i], ancestors.slice(0, i), selector, compoundIndex - 1)) return true;
    if (combinator == ">") return false; // only the parent may match
  }
  return false;
}

/** everything that styles a node, lowest priority first: attributes, style sheets, style="", !important rules */
function getDeclarations(node: INode, ancestors: INode[], cssRules: CssRule[]): Record<string, string> {
  const matching = cssRules
    .filter((rule) => matchesSelector(node, ancestors, rule.selector))
    .sort((a, b) => a.specificity - b.specificity || a.order - b.order);
  return {
    ...node.attributes,
    ...Object.assign({}, ...matching.map((rule) => rule.declarations)),
    ...parseStyleAttribute(node.attributes.style),
    ...Object.assign({}, ...matching.map((rule) => rule.important)),
  };
}

/** what styling and references need from the whole document */
interface SvgDocument {
  idMap: Map<string, INode>;
  parentMap: Map<INode, INode>;
  cssRules: CssRule[];
}

function createSvgDocument(svgJson: INode): SvgDocument {
  const document: SvgDocument = { idMap: new Map(), parentMap: new Map(), cssRules: [] };
  const visit = (node: INode) => {
    if (node.type != "element") return;
    if (node.attributes?.id) document.idMap.set(node.attributes.id, node);
    if (node.name.toLowerCase() == "style") {
      const css = node.children.map((child) => child.value ?? "").join("");
      parseCss(css, document.cssRules);
    }
    for (const child of node.children ?? []) {
      document.parentMap.set(child, node);
      visit(child);
    }
  };
  visit(svgJson);
  return document;
}

/** a node's ancestors, root first (eg for an element reached through <use>) */
function getAncestors(node: INode, document: SvgDocument) {
  const ancestors: INode[] = [];
  for (let parent = document.parentMap.get(node); parent; parent = document.parentMap.get(parent)) {
    ancestors.unshift(parent);
  }
  return ancestors;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
/** opacity as a number or percentage */
function parseOpacity(value: string): number | undefined {
  const number = value.trim().endsWith("%") ? parseFloat(value) / 100 : parseFloat(value);
  return Number.isNaN(number) ? undefined : clamp01(number);
}

/** the element's computed style, from its declarations (see getDeclarations) over its parent's style */
function computeStyle(declarations: Record<string, string>, parent: SvgStyle): SvgStyle {
  const style: SvgStyle = { ...parent, display: "inline", opacity: parent.opacity };
  let opacity = 1;
  for (const [key, value] of Object.entries(declarations)) {
    if (value == "inherit") continue; // already the parent's
    switch (key) {
      case "fill":
      case "stroke": {
        const paint = parsePaint(value);
        if (paint) style[key] = paint;
        break;
      }
      case "color": {
        const color = parseSvgColor(value);
        if (color) style.color = color;
        break;
      }
      case "stroke-width": {
        const width = parseLength(value);
        if (width != undefined && width >= 0) style.strokeWidth = width;
        break;
      }
      case "fill-rule":
        if (value == "nonzero" || value == "evenodd") style.fillRule = value;
        break;
      case "stroke-linecap":
        if (value == "butt" || value == "round" || value == "square") style.strokeLinecap = value;
        break;
      case "fill-opacity":
      case "stroke-opacity":
      case "opacity": {
        const number = parseOpacity(value);
        if (number == undefined) break;
        if (key == "opacity") opacity = number;
        else if (key == "fill-opacity") style.fillOpacity = number;
        else style.strokeOpacity = number;
        break;
      }
      case "visibility":
        if (value == "visible" || value == "hidden" || value == "collapse") style.visibility = value;
        break;
      case "display":
        style.display = value;
        break;
      case "font-size": {
        const size = parseLength(value, parent.fontSize);
        if (size != undefined) style.fontSize = size;
        break;
      }
      case "text-anchor":
        if (value == "start" || value == "middle" || value == "end") style.textAnchor = value;
        break;
    }
  }
  style.opacity = parent.opacity * opacity;
  return style;
}

/** below this, a fill or stroke counts as invisible */
const minVisibleOpacity = 0.05;

/** the average color of a gradient's stops (following href to inherited stops) */
function getGradientColor(node: INode, document: SvgDocument, depth = 0): ParsedColor | undefined {
  const stops = node.children.filter((child) => child.name == "stop");
  if (stops.length == 0) {
    const href = (node.attributes.href ?? node.attributes["xlink:href"])?.replace(/^#/, "");
    const referenced = href ? document.idMap.get(href) : undefined;
    return referenced && depth < 8 ? getGradientColor(referenced, document, depth + 1) : undefined;
  }
  let [r, g, b, total] = [0, 0, 0, 0];
  for (const stop of stops) {
    const declarations = getDeclarations(stop, [...getAncestors(node, document), node], document.cssRules);
    const color = parseSvgColor(declarations["stop-color"] ?? "black");
    if (!color) continue;
    const alpha = color.alpha * (parseOpacity(declarations["stop-opacity"] ?? "1") ?? 1);
    r += color.rgb[0] * alpha;
    g += color.rgb[1] * alpha;
    b += color.rgb[2] * alpha;
    total += alpha;
  }
  if (total == 0) return { rgb: [0, 0, 0], alpha: 0 };
  return { rgb: [r, g, b].map((v) => Math.round(v / total)) as RGB, alpha: total / stops.length };
}

/** a paint as a color (#rrggbb), or undefined for none or invisible */
function resolvePaint(
  paint: Paint,
  style: SvgStyle,
  paintOpacity: number,
  document: SvgDocument,
): string | undefined {
  let color: ParsedColor | undefined;
  switch (paint.type) {
    case "none":
      return undefined;
    case "currentColor":
      color = style.color;
      break;
    case "color":
      color = paint.color;
      break;
    case "url": {
      const referenced = document.idMap.get(paint.id);
      if (referenced && /gradient$/i.test(referenced.name)) {
        // the display draws solid colors: a gradient as its average color
        color = getGradientColor(referenced, document);
      } else if (paint.fallback) {
        return resolvePaint(paint.fallback, style, paintOpacity, document);
      } else {
        _console.warn(`unsupported paint url(#${paint.id})`);
        return undefined;
      }
      break;
    }
  }
  if (!color) return undefined;
  const alpha = color.alpha * paintOpacity * style.opacity;
  if (alpha < minVisibleOpacity) return undefined;
  // the display draws solid colors: a see-through one as it looks over the display's black background
  return rgbToHex(color.rgb.map((value) => Math.round(value * Math.min(1, alpha))) as RGB);
}

// SIZE

/** width, height and viewBox of the root <svg>, in px */
function getSvgJsonViewport(svgJson: INode) {
  const attributes = svgJson.attributes || {};
  const viewBox = parseViewBox(attributes.viewBox);

  let width = parseLength(attributes.width);
  let height = parseLength(attributes.height);
  // a missing size follows the viewBox's aspect ratio (or is the viewBox's)
  if (viewBox) {
    if (width == undefined && height == undefined) {
      width = viewBox.width;
      height = viewBox.height;
    } else if (width == undefined) {
      width = (height! * viewBox.width) / viewBox.height;
    } else if (height == undefined) {
      height = (width * viewBox.height) / viewBox.width;
    }
  }
  width ??= 300;
  height ??= 150;
  return { width, height, viewBox: viewBox ?? { x: 0, y: 0, width, height } };
}

/** viewBox -> px, fitted the way preserveAspectRatio says (by default centered, scaled to fit without stretching) */
function getSvgTransformToPixels(svgJson: INode): Transform {
  const { width, height, viewBox } = getSvgJsonViewport(svgJson);
  return getViewBoxTransform(viewBox, width, height, svgJson.attributes?.preserveAspectRatio);
}

type ViewBox = { x: number; y: number; width: number; height: number };
function parseViewBox(string: string | undefined): ViewBox | undefined {
  const numbers = parseNumbers(string ?? "");
  return numbers.length == 4 && numbers[2] > 0 && numbers[3] > 0
    ? { x: numbers[0], y: numbers[1], width: numbers[2], height: numbers[3] }
    : undefined;
}

/** a viewBox fitted to a width x height viewport, the way preserveAspectRatio says */
function getViewBoxTransform(
  viewBox: ViewBox,
  width: number,
  height: number,
  preserveAspectRatio = "",
): Transform {
  let scaleX = width / viewBox.width;
  let scaleY = height / viewBox.height;
  let offsetX = 0;
  let offsetY = 0;

  const [align = "xMidYMid", meetOrSlice = "meet"] = preserveAspectRatio
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (align != "none") {
    const scale = meetOrSlice == "slice" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
    scaleX = scaleY = scale;
    const extraX = width - viewBox.width * scale;
    const extraY = height - viewBox.height * scale;
    offsetX = align.includes("xMid") ? extraX / 2 : align.includes("xMax") ? extraX : 0;
    offsetY = align.includes("YMid") ? extraY / 2 : align.includes("YMax") ? extraY : 0;
  }

  return { a: scaleX, b: 0, c: 0, d: scaleY, e: -viewBox.x * scaleX + offsetX, f: -viewBox.y * scaleY + offsetY };
}

// SHAPES

/** a run of curves from a start point, like DisplayBezierCurve[] without the start point folded in */
interface Contour {
  start: Vector2;
  curves: DisplayBezierCurve[]; // controlPoints exclude the start point
  closed: boolean;
}

interface ShapeStyle {
  /** #rrggbb, or undefined for no fill */
  fill?: string;
  stroke?: string;
  /** in px */
  strokeWidth: number;
  strokeLinecap: LineCap;
  fillRule: FillRule;
}

type Shape =
  | { type: "rect"; x: number; y: number; width: number; height: number; r: number; rotation: number; style: ShapeStyle }
  | { type: "circle"; x: number; y: number; r: number; style: ShapeStyle }
  | { type: "ellipse"; x: number; y: number; rx: number; ry: number; rotation: number; style: ShapeStyle }
  | { type: "path"; contours: Contour[]; style: ShapeStyle }
  | {
      type: "text";
      text: string;
      x: number;
      y: number;
      fontSize: number;
      textAnchor: SvgStyle["textAnchor"];
      style: ShapeStyle;
      /** the <text> element, to render it */
      node: INode;
      /** as rendered: its pixels (1 where drawn), placed from (x, y) */
      bitmap?: TextBitmap;
    };
/**
 * a text element as the browser renders it: its colors (eg a tspan in its own), and each pixel 0 where it isn't drawn,
 * else 1 + the index of its color. Its top-left corner from the text's x/y
 */
type TextBitmap = { left: number; top: number; width: number; height: number; colors: string[]; pixels: number[] };

// the control point offset of a quarter circle as a cubic bezier
const circleBezierConstant = 0.5522847498307936;

/** an ellipse as 4 cubics (local coordinates) */
function ellipseContour(cx: number, cy: number, rx: number, ry: number): Contour {
  const [ox, oy] = [rx * circleBezierConstant, ry * circleBezierConstant];
  const cubic = (...points: number[]): DisplayBezierCurve => ({
    type: "cubic",
    controlPoints: [
      { x: points[0], y: points[1] },
      { x: points[2], y: points[3] },
      { x: points[4], y: points[5] },
    ],
  });
  return {
    start: { x: cx, y: cy - ry },
    curves: [
      cubic(cx + ox, cy - ry, cx + rx, cy - oy, cx + rx, cy),
      cubic(cx + rx, cy + oy, cx + ox, cy + ry, cx, cy + ry),
      cubic(cx - ox, cy + ry, cx - rx, cy + oy, cx - rx, cy),
      cubic(cx - rx, cy - oy, cx - ox, cy - ry, cx, cy - ry),
    ],
    closed: true,
  };
}

/** a rect, rounded or not, as lines and cubics (local coordinates) */
function rectContour(x: number, y: number, width: number, height: number, rx: number, ry: number): Contour {
  const segment = (px: number, py: number): DisplayBezierCurve => ({
    type: "segment",
    controlPoints: [{ x: px, y: py }],
  });
  if (rx <= 0 || ry <= 0) {
    return {
      start: { x, y },
      curves: [segment(x + width, y), segment(x + width, y + height), segment(x, y + height), segment(x, y)],
      closed: true,
    };
  }
  const [ox, oy] = [rx * circleBezierConstant, ry * circleBezierConstant];
  const cubic = (...p: number[]): DisplayBezierCurve => ({
    type: "cubic",
    controlPoints: [
      { x: p[0], y: p[1] },
      { x: p[2], y: p[3] },
      { x: p[4], y: p[5] },
    ],
  });
  const [right, bottom] = [x + width, y + height];
  return {
    start: { x: x + rx, y },
    curves: [
      segment(right - rx, y),
      cubic(right - rx + ox, y, right, y + ry - oy, right, y + ry),
      segment(right, bottom - ry),
      cubic(right, bottom - ry + oy, right - rx + ox, bottom, right - rx, bottom),
      segment(x + rx, bottom),
      cubic(x + rx - ox, bottom, x, bottom - ry + oy, x, bottom - ry),
      segment(x, y + ry),
      cubic(x, y + ry - oy, x + rx - ox, y, x + rx, y),
    ],
    closed: true,
  };
}

function transformContour(contour: Contour, t: Transform): Contour {
  return {
    start: applyTransform(contour.start.x, contour.start.y, t),
    curves: contour.curves.map((curve) => ({
      type: curve.type,
      controlPoints: curve.controlPoints.map((point) => applyTransform(point.x, point.y, t)),
    })),
    closed: contour.closed,
  };
}

/** a path's d="" as contours (local coordinates): arcs become cubics, each M (or a Z then more) starts a contour */
function pathDataToContours(d: string): Contour[] {
  // (loaded by _svgToDisplayContextCommands)
  let pathData: SVGPathDataClass;
  try {
    pathData = new SVGPathData(d).toAbs().normalizeHVZ(false).normalizeST().aToC().sanitize();
  } catch (error) {
    _console.warn("invalid path data", d, error);
    return [];
  }
  const contours: Contour[] = [];
  let contour: Contour | undefined;
  let subpathStart: Vector2 = { x: 0, y: 0 };
  let cursor: Vector2 = { x: 0, y: 0 };
  const ensureContour = () => {
    if (!contour) {
      contour = { start: { ...cursor }, curves: [], closed: false };
      contours.push(contour);
    }
    return contour;
  };
  for (const command of pathData.commands) {
    switch (command.type) {
      case SVGPathData.MOVE_TO:
        contour = undefined;
        cursor = { x: command.x, y: command.y };
        subpathStart = { ...cursor };
        break;
      case SVGPathData.LINE_TO:
        ensureContour().curves.push({ type: "segment", controlPoints: [{ x: command.x, y: command.y }] });
        cursor = { x: command.x, y: command.y };
        break;
      case SVGPathData.QUAD_TO:
        ensureContour().curves.push({
          type: "quadratic",
          controlPoints: [
            { x: command.x1, y: command.y1 },
            { x: command.x, y: command.y },
          ],
        });
        cursor = { x: command.x, y: command.y };
        break;
      case SVGPathData.CURVE_TO:
        ensureContour().curves.push({
          type: "cubic",
          controlPoints: [
            { x: command.x1, y: command.y1 },
            { x: command.x2, y: command.y2 },
            { x: command.x, y: command.y },
          ],
        });
        cursor = { x: command.x, y: command.y };
        break;
      case SVGPathData.CLOSE_PATH:
        if (contour) {
          contour.closed = true;
        }
        // drawing on after Z starts a new contour at the subpath's start
        contour = undefined;
        cursor = { ...subpathStart };
        break;
      default:
        _console.warn("uncaught path command", command);
        break;
    }
  }
  return contours.filter((contour) => contour.curves.length > 0);
}

function parsePoints(pointsString: string | undefined): Vector2[] {
  const numbers = parseNumbers(pointsString ?? "");
  const points: Vector2[] = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    points.push({ x: numbers[i], y: numbers[i + 1] });
  }
  return points;
}

// elements that are never drawn themselves (only referenced, or not graphics)
const nonRenderedElements = new Set([
  "defs",
  "clippath",
  "mask",
  "marker",
  "pattern",
  "symbol",
  "lineargradient",
  "radialgradient",
  "filter",
  "style",
  "script",
  "title",
  "desc",
  "metadata",
  "foreignobject",
]);

const getText = (node: INode): string =>
  node.children.map((child) => (child.type == "text" ? child.value : getText(child))).join("");

/** the SVG's visible shapes in px, in drawing order */
/**
 * The transform from an element's viewBox to its parent's coordinates, for elements that start a new viewport: a nested
 * <svg> (at x, y), or a <symbol> or <svg> drawn by <use> (whose width and height win over its own)
 */
function getViewportTransform(node: INode, use?: INode): Transform {
  const viewBox = parseViewBox(node.attributes.viewBox);
  const length = (key: string) => parseLength(use?.attributes[key]) ?? parseLength(node.attributes[key]);
  // <use> places the viewport with its own x, y (already applied); a nested <svg> with its x, y
  const translate = use ? identity : { ...identity, e: length("x") ?? 0, f: length("y") ?? 0 };
  if (!viewBox) return translate;
  // no size: 100% of the parent's viewport, which here means the viewBox's own size
  const width = length("width") ?? viewBox.width;
  const height = length("height") ?? viewBox.height;
  return multiply(translate, getViewBoxTransform(viewBox, width, height, node.attributes.preserveAspectRatio));
}

// how deep <use> may nest (also stops cycles)
const maxUseDepth = 16;

function svgJsonToShapes(svgJson: INode, rootTransform: Transform): Shape[] {
  const shapes: Shape[] = [];
  const document = createSvgDocument(svgJson);
  const idMap = document.idMap;

  const traverse = (
    node: INode,
    parentTransform: Transform,
    parentStyle: SvgStyle,
    /** for css selectors: the node's ancestors in the document, root first */
    ancestors: INode[],
    useDepth = 0,
  ) => {
    if (node.type != "element") return;
    const name = node.name.toLowerCase();
    if (nonRenderedElements.has(name)) return;

    const declarations = getDeclarations(node, ancestors, document.cssRules);
    const style = computeStyle(declarations, parentStyle);
    if (style.display == "none") return;
    let transform = multiply(parentTransform, parseTransform(declarations.transform));

    const scale = getTransformScale(transform);
    const shapeStyle: ShapeStyle = {
      fill: resolvePaint(style.fill, style, style.fillOpacity, document),
      stroke: style.strokeWidth > 0 ? resolvePaint(style.stroke, style, style.strokeOpacity, document) : undefined,
      strokeWidth: style.strokeWidth * scale,
      strokeLinecap: style.strokeLinecap,
      fillRule: style.fillRule,
    };
    const isVisible = style.visibility == "visible" && (shapeStyle.fill || shapeStyle.stroke);
    const attribute = (key: string) => parseLength(node.attributes[key]) ?? 0;
    const addContours = (contours: Contour[]) => {
      if (contours.length > 0) {
        shapes.push({
          type: "path",
          contours: contours.map((contour) => transformContour(contour, transform)),
          style: shapeStyle,
        });
      }
    };

    switch (name) {
      case "path":
        if (isVisible) addContours(pathDataToContours(node.attributes.d ?? ""));
        break;
      case "rect": {
        const [x, y, width, height] = [attribute("x"), attribute("y"), attribute("width"), attribute("height")];
        if (!isVisible || width <= 0 || height <= 0) break;
        // a missing rx or ry is the other one; "auto" too
        let rx = parseLength(node.attributes.rx);
        let ry = parseLength(node.attributes.ry);
        rx ??= ry ?? 0;
        ry ??= rx;
        rx = Math.min(Math.max(0, rx), width / 2);
        ry = Math.min(Math.max(0, ry), height / 2);
        if (isSimilarity(transform) && rx == ry) {
          const center = applyTransform(x + width / 2, y + height / 2, transform);
          shapes.push({
            type: "rect",
            x: center.x,
            y: center.y,
            width: width * scale,
            height: height * scale,
            r: rx * scale,
            rotation: getTransformRotation(transform),
            style: shapeStyle,
          });
        } else {
          addContours([rectContour(x, y, width, height, rx, ry)]);
        }
        break;
      }
      case "circle":
      case "ellipse": {
        const [cx, cy] = [attribute("cx"), attribute("cy")];
        const rx = name == "circle" ? attribute("r") : attribute("rx");
        const ry = name == "circle" ? attribute("r") : attribute("ry");
        if (!isVisible || rx <= 0 || ry <= 0) break;
        if (isSimilarity(transform)) {
          const center = applyTransform(cx, cy, transform);
          if (rx == ry) {
            shapes.push({ type: "circle", x: center.x, y: center.y, r: rx * scale, style: shapeStyle });
          } else {
            shapes.push({
              type: "ellipse",
              x: center.x,
              y: center.y,
              rx: rx * scale,
              ry: ry * scale,
              rotation: getTransformRotation(transform),
              style: shapeStyle,
            });
          }
        } else {
          addContours([ellipseContour(cx, cy, rx, ry)]);
        }
        break;
      }
      case "line":
        if (isVisible) {
          addContours([
            {
              start: { x: attribute("x1"), y: attribute("y1") },
              curves: [{ type: "segment", controlPoints: [{ x: attribute("x2"), y: attribute("y2") }] }],
              closed: false,
            },
          ]);
        }
        break;
      case "polyline":
      case "polygon": {
        const points = parsePoints(node.attributes.points);
        if (!isVisible || points.length < 2) break;
        addContours([
          {
            start: points[0],
            curves: points.slice(1).map((point) => ({ type: "segment", controlPoints: [point] })),
            closed: name == "polygon",
          },
        ]);
        break;
      }
      case "text": {
        const text = getText(node).replace(/\s+/g, " ").trim();
        if (!isVisible || !text) break;
        const firstNumber = (key: string) => parseNumbers(node.attributes[key] ?? "")[0] ?? 0;
        const position = applyTransform(firstNumber("x"), firstNumber("y"), transform);
        shapes.push({
          type: "text",
          text,
          x: position.x,
          y: position.y,
          fontSize: style.fontSize * scale,
          textAnchor: style.textAnchor,
          style: shapeStyle,
          node,
        });
        return; // its children are its text
      }
      case "use": {
        const href = (node.attributes.href ?? node.attributes["xlink:href"])?.trim();
        const target = href?.startsWith("#") ? idMap.get(href.slice(1)) : undefined;
        if (!target || useDepth >= maxUseDepth) {
          if (!target) _console.warn(`<use> target "${href}" not found`);
          return;
        }
        // drawn like a <g> at (x, y) holding the target, which inherits the <use>'s style
        const useTransform = multiply(transform, { ...identity, e: attribute("x"), f: attribute("y") });
        const targetName = target.name.toLowerCase();
        const targetAncestors = getAncestors(target, document);
        if (targetName == "symbol" || targetName == "svg") {
          // its own viewport: its children are drawn, fitted to it
          const targetDeclarations = getDeclarations(target, targetAncestors, document.cssRules);
          const targetStyle = computeStyle(targetDeclarations, style);
          if (targetStyle.display == "none") return;
          const viewportTransform = multiply(
            multiply(useTransform, parseTransform(targetDeclarations.transform)),
            getViewportTransform(target, node),
          );
          for (const child of target.children ?? []) {
            traverse(child, viewportTransform, targetStyle, [...targetAncestors, target], useDepth + 1);
          }
        } else {
          traverse(target, useTransform, style, targetAncestors, useDepth + 1);
        }
        return;
      }
      case "svg":
        // a nested <svg> is a new viewport (the root's is in rootTransform)
        if (ancestors.length > 0) transform = multiply(transform, getViewportTransform(node));
        break;
      case "g":
      case "a":
      case "switch":
        break;
      default:
        _console.log(`unsupported element <${node.name}>`);
        break;
    }

    for (const child of node.children ?? []) {
      traverse(child, transform, style, [...ancestors, node], useDepth);
    }
  };

  traverse(svgJson, rootTransform, defaultStyle, []);
  return shapes;
}

// BOUNDS

function getShapeBounds(shape: Shape) {
  const halfStroke = shape.style.stroke ? shape.style.strokeWidth / 2 : 0;
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  const add = (x: number, y: number, padding = halfStroke) => {
    minX = Math.min(minX, x - padding);
    minY = Math.min(minY, y - padding);
    maxX = Math.max(maxX, x + padding);
    maxY = Math.max(maxY, y + padding);
  };
  switch (shape.type) {
    case "rect":
    case "ellipse": {
      const [halfWidth, halfHeight] =
        shape.type == "rect" ? [shape.width / 2, shape.height / 2] : [shape.rx, shape.ry];
      const [cos, sin] = [Math.abs(Math.cos(shape.rotation)), Math.abs(Math.sin(shape.rotation))];
      const extentX = halfWidth * cos + halfHeight * sin;
      const extentY = halfWidth * sin + halfHeight * cos;
      add(shape.x - extentX, shape.y - extentY);
      add(shape.x + extentX, shape.y + extentY);
      break;
    }
    case "circle":
      add(shape.x - shape.r, shape.y - shape.r);
      add(shape.x + shape.r, shape.y + shape.r);
      break;
    case "path":
      // control points: a curve stays inside them
      for (const contour of shape.contours) {
        add(contour.start.x, contour.start.y);
        contour.curves.forEach((curve) => curve.controlPoints.forEach((point) => add(point.x, point.y)));
      }
      break;
    case "text":
      if (shape.bitmap) {
        const { left, top, width, height } = shape.bitmap;
        add(shape.x + left, shape.y + top, 0);
        add(shape.x + left + width, shape.y + top + height, 0);
      } else {
        add(shape.x, shape.y, 0);
      }
      break;
  }
  return { minX, minY, maxX, maxY };
}

function offsetShape(shape: Shape, dx: number, dy: number): Shape {
  if (shape.type == "path") {
    const offset = (point: Vector2) => ({ x: point.x + dx, y: point.y + dy });
    return {
      ...shape,
      contours: shape.contours.map((contour) => ({
        ...contour,
        start: offset(contour.start),
        curves: contour.curves.map((curve) => ({ ...curve, controlPoints: curve.controlPoints.map(offset) })),
      })),
    };
  }
  return { ...shape, x: shape.x + dx, y: shape.y + dy };
}

// HOLES

function getBoundingBox(path: Vector2[]) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of path) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

function bboxContains(a: ReturnType<typeof getBoundingBox>, b: ReturnType<typeof getBoundingBox>) {
  return a.minX <= b.minX && a.minY <= b.minY && a.maxX >= b.maxX && a.maxY >= b.maxY;
}

export function classifySubpath(
  subpath: Vector2[],
  previous: { path: Vector2[]; isHole: boolean }[],
  fillRule: FillRule,
): boolean {
  const centroid = subpath.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
  centroid.x /= subpath.length;
  centroid.y /= subpath.length;

  const subBBox = getBoundingBox(subpath);

  let insideCount = 0;

  for (const other of previous) {
    const otherBBox = getBoundingBox(other.path);

    // must be fully inside bbox
    if (!bboxContains(otherBBox, subBBox)) continue;

    // require *most* points to be inside
    const insidePoints = subpath.filter((p) => pointInPolygon(p, other.path)).length;
    const allInside = insidePoints > subpath.length * 0.8;
    if (!allInside) continue;

    insideCount++;
  }

  if (fillRule === "evenodd") {
    return insideCount % 2 === 1; // odd count = hole
  } else {
    // nonzero: the winding number around this contour (from the contours it's inside, by their directions), and
    // inside it (adding its own direction). It's a hole if it takes a filled area's winding to 0: a contour going the
    // same way as the one around it (eg an overlapping stroke, in fonts with overlapping contours) stays filled
    let winding = 0;
    for (const other of previous) {
      const otherBBox = getBoundingBox(other.path);
      if (!bboxContains(otherBBox, subBBox)) continue;
      if (pointInPolygon(centroid, other.path)) {
        winding += contourArea(other.path) > 0 ? 1 : -1;
      }
    }
    const windingInside = winding + (contourArea(subpath) > 0 ? 1 : -1);
    return winding !== 0 && windingInside === 0;
  }
}

// PALETTE

/**
 * The SVG's colors -> color indices. Index 0 is the background (black), so shapes get 1 and up: the SVG's colors as
 * they are if they fit (numberOfColors - 1 of them), else reduced in OKLab (where black shapes may get the background),
 * or matched to `colors` (whose 0 is skipped)
 */
function getSvgPalette(svgColors: string[], numberOfColors: number, colors?: string[]) {
  const colorToIndex: Record<string, number> = {};
  const toRgba = (hexColors: string[]) => {
    const rgba = new Uint8Array(hexColors.length * 4);
    hexColors.forEach((hex, i) => {
      const { rgb } = parseSvgColor(hex)!;
      rgba.set([...rgb, 255], i * 4);
    });
    return rgba;
  };

  if (colors) {
    colors = colors.slice(0, numberOfColors);
    const targets = colors.slice(1).map((color) => parseSvgColor(color)?.rgb ?? ([0, 0, 0] as RGB));
    if (targets.length > 0 && svgColors.length > 0) {
      const { indices } = quantizeRgba(toRgba(svgColors), targets.length, targets);
      svgColors.forEach((color, i) => (colorToIndex[color] = indices[i] + 1));
    }
    return { colors, colorToIndex };
  }

  const background = "#000000";
  if (svgColors.length <= numberOfColors - 1) {
    svgColors.forEach((color, i) => (colorToIndex[color] = i + 1));
    return { colors: [background, ...svgColors], colorToIndex };
  }
  // too many colors: black shapes are drawn with the background (also black), leaving the other slots for the rest,
  // which are reduced if they still don't fit (with the background as one of the choices, for near-black ones)
  const otherColors = svgColors.filter((color) => color != background);
  if (svgColors.includes(background)) colorToIndex[background] = 0;
  if (otherColors.length <= numberOfColors - 1) {
    otherColors.forEach((color, i) => (colorToIndex[color] = i + 1));
    return { colors: [background, ...otherColors], colorToIndex };
  }
  const { palette, indices } = quantizeRgba(toRgba(otherColors), numberOfColors, undefined, otherColors.length, {
    fixedColors: [[0, 0, 0]],
  });
  otherColors.forEach((color, i) => (colorToIndex[color] = indices[i]));
  return { colors: palette.map(rgbToHex), colorToIndex };
}

// COMMANDS

// the most points a polygon or segments command takes
// the most points a segments command takes
const maxNumberOfPoints = maxNumberOfDisplaySegmentsPoints;
// the most points the firmware fills in a polygon, or flattens a closed path to
const maxNumberOfPolygonPoints = maxNumberOfDisplayPolygonPoints;

const roundPoint = (point: Vector2): Vector2 => ({ x: Math.round(point.x), y: Math.round(point.y) });

/** a contour as display curves (rounded, the first holding the start point), simplified */
function contourToCurves(contour: Contour): DisplayBezierCurve[] {
  const curves: DisplayBezierCurve[] = contour.curves.map((curve, index) => ({
    type: curve.type,
    controlPoints: [...(index == 0 ? [contour.start] : []), ...curve.controlPoints].map(roundPoint),
  }));
  // (rounded again: a cubic simplified to a quadratic gets a new control point)
  return simplifyCurves(curves).map((curve) => ({ ...curve, controlPoints: curve.controlPoints.map(roundPoint) }));
}

/** the points of an all-segment path, or undefined if it has curves */
function getSegmentPoints(curves: DisplayBezierCurve[]): Vector2[] | undefined {
  if (!curves.every((curve) => curve.type == "segment")) return undefined;
  const points = curves.flatMap((curve) => curve.controlPoints);
  // drop repeated points
  return points.filter((point, i) => i == 0 || point.x != points[i - 1].x || point.y != points[i - 1].y);
}

/**
 * A contour as points along it: curves sampled about every 4px, then simplified to within half a pixel, and rounded
 * to whole pixels
 */
function flattenContour(contour: Contour): Vector2[] {
  const points: Vector2[] = [contour.start];
  let cursor = contour.start;
  for (const curve of contour.curves) {
    const controlPoints = [cursor, ...curve.controlPoints];
    if (curve.type == "segment") {
      points.push(controlPoints[1]);
    } else {
      let length = 0;
      for (let i = 1; i < controlPoints.length; i++) {
        length += Math.hypot(controlPoints[i].x - controlPoints[i - 1].x, controlPoints[i].y - controlPoints[i - 1].y);
      }
      const steps = Math.min(64, Math.max(2, Math.ceil(length / 4)));
      for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        const u = 1 - t;
        const [p0, p1, p2, p3] = controlPoints;
        points.push(
          curve.type == "quadratic"
            ? {
                x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
                y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
              }
            : {
                x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
                y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
              },
        );
      }
    }
    cursor = controlPoints.at(-1)!;
  }
  const rounded = simplifyPoints(points, 0.5).map(roundPoint);
  return rounded.filter((point, i) => i == 0 || point.x != rounded[i - 1].x || point.y != rounded[i - 1].y);
}

/**
 * A polygon simplified until it has at most maxNumberOfPolygonPoints points (rounded to whole pixels), or undefined if
 * that would move it by more than maxTolerance pixels
 */
function limitPolygonPoints(points: Vector2[], maxTolerance = 1.5): Vector2[] | undefined {
  const dedupe = (points: Vector2[]) =>
    points.filter((point, i) => i == 0 || point.x != points[i - 1].x || point.y != points[i - 1].y);
  let limited = dedupe(points.map(roundPoint));
  for (let tolerance = 0.25; limited.length > maxNumberOfPolygonPoints; tolerance *= 1.5) {
    if (tolerance > maxTolerance) return undefined;
    limited = dedupe(simplifyPoints(points, tolerance, true).map(roundPoint));
  }
  return limited;
}

// FILLS
// A path's closed contours (open ones too: a fill closes them) are filled by the SVG's fill rule. The firmware fills
// polygons (and closed paths, which it flattens to polygons) by the even-odd rule, one scanline at a time. So each
// filled region is drawn as its outline with its holes cut in: each hole joined to the outline by a "bridge", an edge
// there and back along the same line, whose 2 crossings of any scanline cancel out. Nothing is drawn over the holes,
// so whatever is behind the shape shows through

/** the points the display flattens display curves to (its adaptive subdivision, to displayCurveTolerance) */
function flattenDisplayCurves(curves: DisplayBezierCurve[]): Vector2[] {
  const points: Vector2[] = [];
  const quadratic = (p0: Vector2, p1: Vector2, p2: Vector2, depth = 0) => {
    const p01 = midpoint(p0, p1);
    const p12 = midpoint(p1, p2);
    const mid = midpoint(p01, p12);
    if (depth > 12 || distanceSquared(p1, mid) <= displayCurveToleranceSquared) {
      points.push(p2);
    } else {
      quadratic(p0, p01, mid, depth + 1);
      quadratic(mid, p12, p2, depth + 1);
    }
  };
  const cubic = (p0: Vector2, p1: Vector2, p2: Vector2, p3: Vector2, depth = 0) => {
    const p01 = midpoint(p0, p1);
    const p12 = midpoint(p1, p2);
    const p23 = midpoint(p2, p3);
    const p012 = midpoint(p01, p12);
    const p123 = midpoint(p12, p23);
    const mid = midpoint(p012, p123);
    if (
      depth > 12 ||
      (distanceSquared(p1, mid) <= displayCurveToleranceSquared &&
        distanceSquared(p2, mid) <= displayCurveToleranceSquared)
    ) {
      points.push(p3);
    } else {
      cubic(p0, p01, p012, mid, depth + 1);
      cubic(mid, p123, p23, p3, depth + 1);
    }
  };
  let cursor: Vector2 | undefined;
  curves.forEach((curve, index) => {
    const controlPoints = index == 0 ? curve.controlPoints : [cursor!, ...curve.controlPoints];
    if (index == 0) points.push(controlPoints[0]);
    if (curve.type == "segment") points.push(controlPoints[1]);
    else if (curve.type == "quadratic") quadratic(controlPoints[0], controlPoints[1], controlPoints[2]);
    else cubic(controlPoints[0], controlPoints[1], controlPoints[2], controlPoints[3]);
    cursor = controlPoints.at(-1)!;
  });
  return points;
}
const midpoint = (a: Vector2, b: Vector2): Vector2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distanceSquared = (a: Vector2, b: Vector2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** a closed loop of display curves: start = vertices[0], curve i goes from vertices[i] to vertices[i + 1] */
interface Loop {
  start: Vector2;
  /** controlPoints exclude the curve's start */
  curves: DisplayBezierCurve[];
}

/** display curves (the first holding the start point) as a loop, closed with a segment if they don't end at the start */
function curvesToLoop(curves: DisplayBezierCurve[]): Loop {
  const start = curves[0].controlPoints[0];
  const loop: Loop = {
    start,
    curves: curves.map((curve, index) => ({
      type: curve.type,
      controlPoints: index == 0 ? curve.controlPoints.slice(1) : curve.controlPoints,
    })),
  };
  const end = loop.curves.at(-1)!.controlPoints.at(-1)!;
  if (end.x != start.x || end.y != start.y) {
    loop.curves.push({ type: "segment", controlPoints: [{ ...start }] });
  }
  return loop;
}

function loopToCurves(loop: Loop): DisplayBezierCurve[] {
  return loop.curves.map((curve, index) => ({
    type: curve.type,
    controlPoints: index == 0 ? [loop.start, ...curve.controlPoints] : curve.controlPoints,
  }));
}

/** the loop's vertices (each curve's start) */
function getLoopVertices(loop: Loop): Vector2[] {
  return [loop.start, ...loop.curves.slice(0, -1).map((curve) => curve.controlPoints.at(-1)!)];
}

/** the same loop starting at vertex `index` */
function rotateLoop(loop: Loop, index: number): Loop {
  if (index == 0) return loop;
  return {
    start: getLoopVertices(loop)[index],
    curves: [...loop.curves.slice(index), ...loop.curves.slice(0, index)],
  };
}

/** the same loop the other way around */
function reverseLoop(loop: Loop): Loop {
  const vertices = getLoopVertices(loop);
  const curves = loop.curves.map((curve, i): DisplayBezierCurve => {
    const controls = curve.controlPoints.slice(0, -1).reverse();
    return { type: curve.type, controlPoints: [...controls, vertices[i]] };
  });
  return { start: loop.start, curves: curves.reverse() };
}

/** the loop with `hole` inserted at the loop's vertex `index` (starting from the hole's vertex `holeIndex`) */
function bridgeLoop(loop: Loop, index: number, hole: Loop, holeIndex: number): Loop {
  const vertex = getLoopVertices(loop)[index];
  const rotatedHole = rotateLoop(hole, holeIndex);
  const bridge: DisplayBezierCurve[] = [
    { type: "segment", controlPoints: [{ ...rotatedHole.start }] },
    ...rotatedHole.curves,
    { type: "segment", controlPoints: [{ ...vertex }] },
  ];
  return {
    start: loop.start,
    curves: [...loop.curves.slice(0, index), ...bridge, ...loop.curves.slice(index)],
  };
}

/** whether segments ab and cd cross (touching at an end point doesn't count) */
function segmentsCross(a: Vector2, b: Vector2, c: Vector2, d: Vector2) {
  const cross = (o: Vector2, p: Vector2, q: Vector2) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/**
 * Whether a closed loop of display curves crosses itself (as the display flattens it). Filled by the even-odd rule,
 * where it overlaps itself is a hole; by the nonzero rule (as fonts are), it's filled
 */
export function doCurvesCrossThemselves(curves: DisplayBezierCurve[]) {
  const polygon = flattenDisplayCurves(curves);
  if (polygon.length > 1) {
    const first = polygon[0];
    const last = polygon[polygon.length - 1];
    if (first.x == last.x && first.y == last.y) polygon.pop(); // the end point repeats the start
  }
  const n = polygon.length;
  for (let i = 0; i < n; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % n];
    // (edges next to each other share an end point, which doesn't count as crossing)
    for (let j = i + 2; j < n; j++) {
      if (i == 0 && j == n - 1) continue;
      if (segmentsCross(a, b, polygon[j], polygon[(j + 1) % n])) return true;
    }
  }
  return false;
}

/** whether the segment ab crosses any edge of the polygons */
function crossesAny(a: Vector2, b: Vector2, polygons: Vector2[][]) {
  for (const polygon of polygons) {
    for (let i = 0; i < polygon.length; i++) {
      if (segmentsCross(a, b, polygon[i], polygon[(i + 1) % polygon.length])) return true;
    }
  }
  return false;
}

/**
 * An outline with its holes cut in. Holes are joined rightmost first (each to the outline as it is so far), each by
 * its rightmost vertex to the nearest outline vertex the bridge can reach without crossing an edge, so bridges run
 * through the filled region
 */
function cutHoles(outline: Loop, holes: { loop: Loop; polygon: Vector2[] }[], outlinePolygon: Vector2[]): Loop {
  const remaining = holes.map((hole) => {
    const vertices = getLoopVertices(hole.loop);
    let rightmost = 0;
    vertices.forEach((vertex, i) => {
      if (vertex.x > vertices[rightmost].x) rightmost = i;
    });
    return { ...hole, vertices, rightmost };
  });
  remaining.sort((a, b) => b.vertices[b.rightmost].x - a.vertices[a.rightmost].x);

  // holes go the other way around from the outline, so the result fills the same by the nonzero rule as by even-odd
  const outlineDirection = Math.sign(signedArea(outlinePolygon));
  for (const hole of remaining) {
    if (Math.sign(signedArea(hole.polygon)) == outlineDirection) {
      const reversed = reverseLoop(hole.loop);
      // the rightmost vertex keeps its place: vertex i of n is vertex (n - i) % n reversed
      hole.rightmost = (hole.vertices.length - hole.rightmost) % hole.vertices.length;
      hole.loop = reversed;
      hole.vertices = getLoopVertices(reversed);
    }
  }

  let loop = outline;
  // edges a bridge mustn't cross: the outline's, and every hole's (bridged ones are part of the outline after)
  const obstacles = [outlinePolygon, ...remaining.map((hole) => hole.polygon)];
  for (const hole of remaining) {
    const from = hole.vertices[hole.rightmost];
    const loopVertices = getLoopVertices(loop);
    let best = -1;
    let bestDistance = Infinity;
    let nearest = 0;
    let nearestDistance = Infinity;
    loopVertices.forEach((vertex, i) => {
      const distance = distanceSquared(from, vertex);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = i;
      }
      if (distance < bestDistance && !crossesAny(from, vertex, obstacles)) {
        bestDistance = distance;
        best = i;
      }
    });
    loop = bridgeLoop(loop, best >= 0 ? best : nearest, hole.loop, hole.rightmost);
  }
  return loop;
}

function signedArea(points: Vector2[]) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

/** a filled region: its outline, and its holes */
interface FillRegion {
  outline: Loop;
  outlinePolygon: Vector2[];
  holes: { loop: Loop; polygon: Vector2[] }[];
}

/**
 * The filled regions of a path's contours, by the fill rule. Contours are assumed not to cross each other (as in
 * fonts and icons): each one's inside is either inside another or apart from it. The containment tree, with each
 * contour's direction, gives the winding number (nonzero) or depth (evenodd) inside each contour, and so whether its
 * inside is filled. A filled contour whose parent isn't filled is an outline; the nearest unfilled contours inside it
 * are its holes (filled ones in between just repeat it)
 */
function getFillRegions(contours: DisplayBezierCurve[][], fillRule: FillRule): FillRegion[] {
  type Node = {
    loop: Loop;
    polygon: Vector2[];
    area: number;
    parent?: Node;
    children: Node[];
    filled: boolean;
  };
  const nodes: Node[] = [];
  for (const curves of contours) {
    const loop = curvesToLoop(curves);
    const polygon = flattenDisplayCurves(loopToCurves(loop));
    polygon.pop(); // the end point repeats the start
    const area = signedArea(polygon);
    if (polygon.length < 3 || Math.abs(area) < 0.5) continue;
    nodes.push({ loop, polygon, area, children: [], filled: false });
  }
  // parents: the smallest contour containing most of this one's points
  const bySize = [...nodes].sort((a, b) => Math.abs(b.area) - Math.abs(a.area));
  bySize.forEach((node, index) => {
    for (let i = index - 1; i >= 0; i--) {
      const candidate = bySize[i];
      const inside = node.polygon.filter((point) => pointInPolygon(point, candidate.polygon)).length;
      if (inside > node.polygon.length / 2) {
        node.parent = candidate;
        candidate.children.push(node);
        break;
      }
    }
  });
  // filled insides
  const winding = new Map<Node, number>();
  for (const node of bySize) {
    const parentWinding = node.parent ? winding.get(node.parent)! : 0;
    const nodeWinding = fillRule == "evenodd" ? parentWinding + 1 : parentWinding + Math.sign(node.area);
    winding.set(node, nodeWinding);
    node.filled = fillRule == "evenodd" ? nodeWinding % 2 == 1 : nodeWinding != 0;
  }
  // regions, in the path's order
  const regions: FillRegion[] = [];
  for (const node of nodes) {
    if (!node.filled || node.parent?.filled) continue;
    const holes: FillRegion["holes"] = [];
    const collectHoles = (parent: Node) => {
      for (const child of parent.children) {
        if (child.filled) collectHoles(child);
        else holes.push({ loop: child.loop, polygon: child.polygon });
      }
    };
    collectHoles(node);
    regions.push({ outline: node.loop, outlinePolygon: node.polygon, holes });
  }
  return regions;
}

/** how an SVG is sized and placed */
export type ParseSvgOptions = {
  /** crop to the shapes (removes empty space around them). Default false */
  fit?: boolean;
  /** scale to this width (px). With height too, the SVG is stretched to both */
  width?: number;
  /** scale to this height (px) */
  height?: number;
  /** width / height, used if only one of width and height is given */
  aspectRatio?: number;
  offsetX?: number;
  offsetY?: number;
  /** around (0, 0), as sprites are drawn (default true), or from (0, 0) */
  centered?: boolean;
  /** the display the commands are for (to measure them in its message sizes) */
  displayManager?: DisplayManagerInterface;
  /**
   * draw <text> (default true): each as a bitmap of how the browser renders it (its own fonts, at the size it's
   * converted at), in its fill color. Not where nothing can render it (eg a worker, or Node without @napi-rs/canvas)
   */
  includeText?: boolean;
};
export type SvgToDisplayContextCommandsOptions = ParseSvgOptions & {
  /** how many colors (2-16), including color 0, the background */
  numberOfColors: number;
  /** where the SVG's color indices start (default 0) */
  paletteOffset?: number;
  /** draw with these colors (matched to the SVG's, index 0 is the background) instead of the SVG's own */
  colors?: string[];
};
/**
 * How an SVG becomes a sprite:
 * - "vector" (default): shapes, drawn by the display. Small, scales sharply, but within the display's limits (curves
 *   flattened to 2px, strokes at least 2px wide, 200 points per shape). Text is a bitmap of the browser's rendering
 * - "bitmap": pixels, drawn by the browser (main thread, not workers) or @napi-rs/canvas (Node). What the browser
 *   shows (gradients, text, small curves), and quick for the display to draw, but bigger, and fixed at its size.
 *   Lines much thinner than a pixel at that size (eg a 1px line in an SVG drawn at a quarter of its size) can vanish
 * - "auto": the bitmap if it's smaller than the vector shapes, or if the shapes would lose detail (simplified to fit,
 *   or text dropped); else the shapes. Shapes where bitmaps can't be drawn (eg in a worker)
 */
export type SvgRenderMode = "vector" | "bitmap" | "auto";
export type SvgRenderOptions = {
  /** default "vector" */
  render?: SvgRenderMode;
  /** for bitmaps: how in-between colors are drawn (default "none": crisp, as fits most SVGs) */
  dither?: DitherMode;
};
export type SvgToSpriteOptions = ParseSvgOptions &
  SvgRenderOptions & {
  /** the sheet to add the sprite to (a sprite with the same name is replaced) */
  spriteSheet: DisplaySpriteSheet;
  spriteName: string;
  numberOfColors: number;
  /** the sheet's palette to use (made if missing). Default: the sheet's name */
  paletteName?: string;
  /** set the palette's colors from the SVG (default true), or draw it with the palette's current colors */
  overridePalette?: boolean;
  /** where in the palette the SVG's colors start (default 0) */
  paletteOffset?: number;
};
export type SvgToSpriteSheetOptions = ParseSvgOptions &
  SvgRenderOptions & {
  /** for bitmaps: the largest sheet (bytes). Bigger bitmaps are split into strips, sprites "svg0", "svg1"... */
  maxFileLength?: number;
  /** the sprite sheet's name */
  name: string;
  /** the sprite's name (default "svg") */
  spriteName?: string;
  numberOfColors: number;
  /** default: the sheet's name */
  paletteName?: string;
  /**
   * the palette's colors (index 0 is the background): the SVG is drawn with the nearest of them, eg
   * ["black", "white"] for white shapes on the display's black. Default: the SVG's own colors
   */
  colors?: string[];
};
const defaultParseSvgOptions: ParseSvgOptions = {
  fit: false,
  centered: true,
};

const isNode = typeof process != "undefined" && !!process.versions?.node;

/**
 * SVG text from: SVG markup, an <svg> element (browser), a data: URL, a URL (fetched), or in Node a file path. Works
 * without a DOM (Node, web workers) except for elements
 */
export async function getSvgString(input: string | SVGSVGElement): Promise<string> {
  if (typeof SVGElement != "undefined" && input instanceof SVGElement) {
    return new XMLSerializer().serializeToString(input);
  }
  const trimmed = (input as string).trim();
  if (/<svg[\s>]/i.test(trimmed)) return trimmed;
  return loadSvg(trimmed);
}

async function loadSvg(pathOrUrl: string): Promise<string> {
  if (pathOrUrl.startsWith("data:")) {
    return getSvgStringFromDataUrl(pathOrUrl);
  }
  if (isNode && !/^[a-z][a-z0-9+.-]*:\/\//i.test(pathOrUrl)) {
    // a file (by path or file:// url)
    const fsModuleName = "fs/promises"; // (a variable, so browser bundlers leave it alone)
    const { readFile } = await import(/* @vite-ignore */ fsModuleName);
    return readFile(pathOrUrl, "utf8");
  }
  if (isNode && pathOrUrl.startsWith("file://")) {
    const fsModuleName = "fs/promises";
    const { readFile } = await import(/* @vite-ignore */ fsModuleName);
    return readFile(new URL(pathOrUrl), "utf8");
  }
  const response = await fetch(pathOrUrl);
  if (!response.ok) {
    throw new Error(`Failed to load SVG: ${pathOrUrl} (${response.status})`);
  }
  return response.text();
}

const warnedDeprecatedSignatures = new Set<string>();
function warnDeprecatedSignature(name: string, example: string) {
  if (warnedDeprecatedSignatures.has(name)) return;
  warnedDeprecatedSignatures.add(name);
  _console.warn(`${name}(...) with positional arguments is deprecated: use ${example}`);
}
const isOptionsObject = (value: unknown): value is object =>
  typeof value == "object" && value != null && !Array.isArray(value);

/** the SVG's size in px (its own, scaled to options.width/height), and the scale */
function getSvgSize(svgJson: INode, options: ParseSvgOptions) {
  const viewport = getSvgJsonViewport(svgJson);
  let scaleX = 1,
    scaleY = 1;
  if (options.width && options.height) {
    scaleX = options.width / viewport.width;
    scaleY = options.height / viewport.height;
  } else if (options.width) {
    scaleX = scaleY = options.width / viewport.width;
    if (options.aspectRatio) scaleY = scaleX / options.aspectRatio;
  } else if (options.height) {
    scaleX = scaleY = options.height / viewport.height;
    if (options.aspectRatio) scaleX = scaleY * options.aspectRatio;
  }
  return {
    width: Math.ceil(viewport.width * scaleX),
    height: Math.ceil(viewport.height * scaleY),
    scaleX,
    scaleY,
  };
}

async function _svgToDisplayContextCommands(
  svgString: string | SVGSVGElement,
  numberOfColors: number,
  paletteOffset: number,
  colors?: string[],
  options?: ParseSvgOptions,
) {
  await loadSvgPathData();
  svgString = await getSvgString(svgString);

  _console.assertWithError(numberOfColors > 1, "numberOfColors must be greater than 1");
  options = { ...defaultParseSvgOptions, ...options };
  _console.log("options", options);

  const svgJson = parseSync(svgString);

  // SIZE: the SVG's own size, scaled to the requested one
  let { width, height, scaleX, scaleY } = getSvgSize(svgJson, options);

  // SHAPES, in px
  const rootTransform = multiply({ ...identity, a: scaleX, d: scaleY }, getSvgTransformToPixels(svgJson));
  let shapes = svgJsonToShapes(svgJson, rootTransform);
  _console.log("shapes", shapes);

  // TEXT: each <text> as the browser renders it (its own fonts, transforms and anchoring), as a bitmap
  if (options.includeText !== false && canRasterizeSvg() && shapes.some((shape) => shape.type == "text")) {
    const textRenderer = createSvgTextRenderer(svgString, svgJson);
    for (const shape of shapes) {
      if (shape.type == "text") {
        shape.bitmap = await renderSvgText(textRenderer, shape, width, height);
      }
    }
  }

  // PLACEMENT
  let [offsetX, offsetY] = [0, 0];
  if (options.fit && shapes.length > 0) {
    let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const shape of shapes) {
      const bounds = getShapeBounds(shape);
      minX = Math.min(minX, bounds.minX);
      minY = Math.min(minY, bounds.minY);
      maxX = Math.max(maxX, bounds.maxX);
      maxY = Math.max(maxY, bounds.maxY);
    }
    if (Number.isFinite(minX) && Number.isFinite(minY)) {
      width = Math.ceil(maxX - minX);
      height = Math.ceil(maxY - minY);
      offsetX -= minX;
      offsetY -= minY;
    }
  }
  offsetX += options.offsetX || 0;
  offsetY += options.offsetY || 0;
  if (options.centered) {
    offsetX -= width / 2;
    offsetY -= height / 2;
  }
  if (offsetX || offsetY) {
    shapes = shapes.map((shape) => offsetShape(shape, offsetX, offsetY));
  }

  // PALETTE
  const svgColors: string[] = [];
  for (const shape of shapes) {
    const shapeColors = shape.type == "text" && shape.bitmap ? shape.bitmap.colors : [shape.style.fill, shape.style.stroke];
    for (const color of shapeColors) {
      if (color && !svgColors.includes(color)) svgColors.push(color);
    }
  }
  const palette = getSvgPalette(svgColors, numberOfColors, colors);
  const getColorIndex = (color: string) => (palette.colorToIndex[color] ?? 1) + paletteOffset;
  const setAlignment = (alignment: "start" | "center") =>
    push(
      { type: "setHorizontalAlignment", horizontalAlignment: alignment },
      { type: "setVerticalAlignment", verticalAlignment: alignment },
    );
  _console.log("palette", palette);

  // COMMANDS
  let displayCommands: DisplayContextCommand[] = [];
  const push = (...commands: DisplayContextCommand[]) => displayCommands.push(...commands);
  /** what the commands draw less exactly than the SVG (for render: "auto") */
  const approximations = new Set<"simplified" | "text">();
  /** the state a draw needs, all of it every time: trimContextCommands drops what's already set */
  const setState = (state: {
    rotation?: number;
    fill?: number;
    line?: number;
    lineWidth?: number;
    segmentRadius?: number;
    segmentCap?: "flat" | "round";
  }) => {
    push(
      { type: "setRotation", rotation: state.rotation ?? 0, isRadians: true },
      { type: "setIgnoreFill", ignoreFill: state.fill == undefined },
      { type: "setIgnoreLine", ignoreLine: state.line == undefined },
      { type: "setLineWidth", lineWidth: state.line == undefined ? 0 : (state.lineWidth ?? 0) },
    );
    if (state.fill != undefined) push({ type: "selectFillColor", fillColorIndex: state.fill });
    if (state.line != undefined) push({ type: "selectLineColor", lineColorIndex: state.line });
    if (state.segmentRadius != undefined) push({ type: "setSegmentRadius", segmentRadius: state.segmentRadius });
    if (state.segmentCap != undefined) push({ type: "setSegmentCap", segmentCap: state.segmentCap });
  };
  /** a stroke width as the display's (whole pixels, at least 1) */
  const getLineWidth = (style: ShapeStyle) => Math.max(1, Math.round(style.strokeWidth));
  const fillAndLine = (style: ShapeStyle) => ({
    fill: style.fill ? getColorIndex(style.fill) : undefined,
    line: style.stroke ? getColorIndex(style.stroke) : undefined,
    lineWidth: style.stroke ? getLineWidth(style) : 0,
  });

  /** an open contour as a stroke: thick segments in the stroke color, along the curves flattened finely */
  const drawStroke = (contour: Contour, style: ShapeStyle) => {
    setState({
      fill: getColorIndex(style.stroke!),
      // (in 1/16 px, at least half a pixel: 1px lines)
      segmentRadius: Math.max(0.5, Math.round((style.strokeWidth / 2) * 16) / 16),
      segmentCap: style.strokeLinecap == "round" ? "round" : "flat",
    });
    const points = flattenContour(contour);
    if (points.length < 2) return;
    // long polylines in pieces that share their end points
    for (let i = 0; i < points.length - 1; i += maxNumberOfPoints - 1) {
      push({ type: "drawSegments", points: points.slice(i, i + maxNumberOfPoints) });
    }
  };

  // what's been drawn so far (bounds), to know whether a hole would show something
  const drawnBounds: ReturnType<typeof getShapeBounds>[] = [];
  for (const shape of shapes) {
    const { style } = shape;
    switch (shape.type) {
      case "rect": {
        // upright (or upside down...): placed by its corner, with its edges rounded to whole pixels, so rects that
        // touch in the SVG touch on the display. Turned: placed by its center
        const quarterTurns = shape.rotation / (Math.PI / 2);
        const isUpright = Math.abs(quarterTurns - Math.round(quarterTurns)) < 1e-6;
        let [offsetX, offsetY, width, height] = [0, 0, 0, 0];
        if (isUpright) {
          const isSideways = Math.round(quarterTurns) % 2 != 0;
          const [halfWidth, halfHeight] = isSideways
            ? [shape.height / 2, shape.width / 2]
            : [shape.width / 2, shape.height / 2];
          offsetX = Math.round(shape.x - halfWidth);
          offsetY = Math.round(shape.y - halfHeight);
          width = Math.round(shape.x + halfWidth) - offsetX;
          height = Math.round(shape.y + halfHeight) - offsetY;
        } else {
          [offsetX, offsetY] = [Math.round(shape.x), Math.round(shape.y)];
          [width, height] = [Math.round(shape.width), Math.round(shape.height)];
        }
        if (width < 1 || height < 1) break;
        const state = fillAndLine(style);
        if (isUpright && state.lineWidth > 0) {
          // placed by its corner, a shape's outline counts: its outer edge is half the line width out
          const outerPadding = Math.ceil(state.lineWidth / 2);
          offsetX -= outerPadding;
          offsetY -= outerPadding;
        }
        setState({ ...state, rotation: isUpright ? 0 : shape.rotation });
        setAlignment(isUpright ? "start" : "center");
        const borderRadius = Math.min(Math.round(shape.r), Math.floor(Math.min(width, height) / 2));
        if (borderRadius > 0) {
          push({ type: "drawRoundRect", offsetX, offsetY, width, height, borderRadius });
        } else {
          push({ type: "drawRect", offsetX, offsetY, width, height });
        }
        setAlignment("center");
        break;
      }
      case "circle": {
        const radius = Math.round(shape.r);
        if (radius < 1) break;
        setState(fillAndLine(style));
        push({ type: "drawCircle", offsetX: Math.round(shape.x), offsetY: Math.round(shape.y), radius });
        break;
      }
      case "ellipse": {
        const [radiusX, radiusY] = [Math.round(shape.rx), Math.round(shape.ry)];
        if (radiusX < 1 || radiusY < 1) break;
        setState({ ...fillAndLine(style), rotation: shape.rotation });
        push({ type: "drawEllipse", offsetX: Math.round(shape.x), offsetY: Math.round(shape.y), radiusX, radiusY });
        break;
      }
      case "path": {
        const lineWidth = getLineWidth(style);
        /** whether the display can draw these curves as they are (within its point limits) */
        const fitsExactly = (curves: DisplayBezierCurve[]) => {
          const points = getSegmentPoints(curves);
          return points
            ? points.length <= maxNumberOfPolygonPoints
            : curves.length <= 255 && flattenDisplayCurves(curves).length <= maxNumberOfPolygonPoints;
        };
        /** a closed shape: drawn as its curves if the display can flatten them, else as a simplified polygon */
        const drawClosed = (curves: DisplayBezierCurve[], allowSimplifying = true) => {
          const points = getSegmentPoints(curves);
          if (points && points.length <= maxNumberOfPolygonPoints) {
            if (points.length >= 3) push({ type: "drawPolygon", points });
            return true;
          }
          const flattened = points ?? flattenDisplayCurves(curves);
          if (!points && flattened.length <= maxNumberOfPolygonPoints && curves.length <= 255) {
            push({ type: "drawClosedPath", curves });
            return true;
          }
          if (!allowSimplifying) return false;
          const limited = limitPolygonPoints(flattened);
          if (!limited) return false;
          approximations.add("simplified");
          push({ type: "drawPolygon", points: limited });
          return true;
        };
        const overlapsDrawn = (polygon: Vector2[]) => {
          const bounds = getBoundingBox(polygon);
          return drawnBounds.some(
            (drawn) =>
              drawn.minX < bounds.maxX && drawn.maxX > bounds.minX && drawn.minY < bounds.maxY && drawn.maxY > bounds.minY,
          );
        };

        // fill
        // (a closed contour's stroke is drawn with the fill as its outline, unless the fill has holes cut in)
        const outlinedWithFill = new Set<Contour>();
        if (style.fill) {
          const contourCurves = shape.contours
            .map((contour) => ({ contour, curves: contourToCurves(contour) }))
            .filter(({ curves }) => curves.length > 0);
          const regions = getFillRegions(
            contourCurves.map(({ curves }) => curves),
            style.fillRule,
          );
          const fill = getColorIndex(style.fill);
          const isSingleClosedContour = shape.contours.length == 1 && shape.contours[0].closed;
          for (const region of regions) {
            const outlineStroke = style.stroke && isSingleClosedContour && region.holes.length == 0;
            setState({
              fill,
              line: outlineStroke ? getColorIndex(style.stroke!) : undefined,
              lineWidth: outlineStroke ? lineWidth : 0,
            });
            if (outlineStroke) outlinedWithFill.add(shape.contours[0]);
            const cut = loopToCurves(cutHoles(region.outline, region.holes, region.outlinePolygon));
            if (fitsExactly(cut)) {
              drawClosed(cut);
              continue;
            }
            // too many points to cut the holes in exactly. If nothing drawn so far is behind the holes, painting them
            // in the background color looks the same and keeps the curves: else the cut shape, simplified
            const canPaintHoles =
              region.holes.length > 0 &&
              !region.holes.some((hole) => overlapsDrawn(hole.polygon)) &&
              fitsExactly(loopToCurves(region.outline)) &&
              region.holes.every((hole) => fitsExactly(loopToCurves(hole.loop)));
            if (!canPaintHoles && drawClosed(cut)) continue;
            // the outline, then its holes in the background color
            _console.log("painting a path's holes in the background color");
            if (!drawClosed(loopToCurves(region.outline))) {
              approximations.add("simplified");
              push({ type: "drawPolygon", points: limitPolygonPoints(region.outlinePolygon, Infinity)! });
            }
            if (region.holes.length > 0) {
              setState({ fill: 0 });
              for (const hole of region.holes) {
                if (!drawClosed(loopToCurves(hole.loop))) {
                  approximations.add("simplified");
                  push({ type: "drawPolygon", points: limitPolygonPoints(hole.polygon, Infinity)! });
                }
              }
            }
          }
        }

        // stroke: closed contours as outlines (the shape without its fill), open ones as thick segments
        if (style.stroke) {
          for (const contour of shape.contours) {
            if (outlinedWithFill.has(contour)) continue;
            if (contour.closed) {
              const curves = contourToCurves(contour);
              if (curves.length == 0) continue;
              setState({ line: getColorIndex(style.stroke), lineWidth });
              if (!drawClosed(loopToCurves(curvesToLoop(curves)))) {
                // too detailed for one outline: as segments around it
                drawStroke({ ...contour, curves: [...contour.curves, { type: "segment", controlPoints: [contour.start] }] }, style);
              }
            } else {
              drawStroke(contour, style);
            }
          }
        }
        break;
      }
      case "text": {
        // as a bitmap of the browser's rendering, in its colors: text that wasn't rendered (includeText: false, or
        // nowhere to render it, eg a worker) isn't drawn
        if (!shape.bitmap) {
          approximations.add("text");
          break;
        }
        const { left, top, width: bitmapWidth, height: bitmapHeight, colors: textColors, pixels } = shape.bitmap;
        // (bitmap color 0: not drawn in a sprite)
        const bitmapNumberOfColors = textColors.length < 2 ? 2 : textColors.length < 4 ? 4 : 16;
        setState({});
        setAlignment("start");
        push(
          { type: "resetBitmapScale" },
          {
            type: "selectBitmapColors",
            bitmapColorPairs: [
              { bitmapColorIndex: 0, colorIndex: 0 },
              ...textColors.map((color, index) => ({ bitmapColorIndex: index + 1, colorIndex: getColorIndex(color) })),
            ],
          },
          {
            type: "drawBitmap",
            offsetX: Math.round(shape.x + left),
            offsetY: Math.round(shape.y + top),
            bitmap: { numberOfColors: bitmapNumberOfColors, pixels, width: bitmapWidth, height: bitmapHeight },
          },
        );
        setAlignment("center");
        break;
      }
    }
    drawnBounds.push(getShapeBounds(shape));
  }

  displayCommands = trimContextCommands(displayCommands);

  _console.log("displayCommands", displayCommands);
  _console.log("colors", palette.colors);
  return { commands: displayCommands, colors: palette.colors, width, height, approximations };
}

// BITMAPS

const svgBackgroundPattern = /(style\s*=\s*["'][^"']*?)background(-color)?\s*:[^;"']*;?/i;

/**
 * The SVG ready to draw as an image: its size set in px (an SVG without one would be drawn at 300 x 150, then
 * stretched), and without a background on the root (the page's, not a shape: the display has its own)
 */
function prepareSvgForImage(svgText: string, width: number, height: number) {
  return svgText.replace(/<svg\b[^>]*>/i, (tag) =>
    tag
      .replace(/\s(width|height)\s*=\s*("[^"]*"|'[^']*')/gi, "")
      .replace(svgBackgroundPattern, "$1")
      .replace(/^<svg/i, `<svg width="${width}" height="${height}"`),
  );
}

/**
 * Renders an SVG's <text> elements one at a time: the SVG with everything else hidden (visibility: hidden on the root,
 * visible on the text, which overrides what it inherits), so each keeps its fonts, transforms and anchoring. In the
 * browser from the SVG as written (DOMParser keeps the whitespace between tspans), else from the parsed SVG
 */
type SvgTextRenderer = { getSvgText: (node: INode) => string; viewport: { width: number; height: number } };
function createSvgTextRenderer(svgText: string, svgJson: INode): SvgTextRenderer {
  const viewport = getSvgJsonViewport(svgJson);
  // the text elements in document order (the same in both parsers)
  const textNodes: INode[] = [];
  const collect = (node: INode) => {
    if (node.name == "text") textNodes.push(node);
    node.children?.forEach(collect);
  };
  collect(svgJson);
  const withVisibility = (setRoot: (value?: string) => void, setText: (value?: string) => void, get: () => string) => {
    setRoot("hidden");
    setText("visible");
    try {
      return get();
    } finally {
      setRoot(undefined);
      setText(undefined);
    }
  };
  if (typeof DOMParser != "undefined" && typeof XMLSerializer != "undefined") {
    const document = new DOMParser().parseFromString(svgText, "image/svg+xml");
    const root = document.documentElement;
    const textElements = Array.from(document.getElementsByTagName("text"));
    const serializer = new XMLSerializer();
    if (textElements.length == textNodes.length) {
      const setAttribute = (element: Element, value?: string) => {
        const original = element.getAttribute("data-bw-visibility") ?? element.getAttribute("visibility") ?? "";
        if (value == undefined) {
          if (original) element.setAttribute("visibility", original);
          else element.removeAttribute("visibility");
          element.removeAttribute("data-bw-visibility");
        } else {
          if (!element.hasAttribute("data-bw-visibility")) element.setAttribute("data-bw-visibility", original);
          element.setAttribute("visibility", value);
        }
      };
      return {
        viewport,
        getSvgText: (node) => {
          const element = textElements[textNodes.indexOf(node)];
          return withVisibility(
            (value) => setAttribute(root, value),
            (value) => setAttribute(element, value),
            () => serializer.serializeToString(root),
          );
        },
      };
    }
  }
  const setAttribute = (node: INode, value?: string) => {
    const key = "data-bw-visibility";
    if (value == undefined) {
      const original = node.attributes[key];
      if (original) node.attributes.visibility = original;
      else delete node.attributes.visibility;
      delete node.attributes[key];
    } else {
      if (!(key in node.attributes)) node.attributes[key] = node.attributes.visibility ?? "";
      node.attributes.visibility = value;
    }
  };
  return {
    viewport,
    getSvgText: (node) =>
      withVisibility(
        (value) => setAttribute(svgJson, value),
        (value) => setAttribute(node, value),
        () => stringify(svgJson),
      ),
  };
}

/**
 * One <text> element as the browser renders it, at the SVG's size, cropped to its pixels (those covered at least a
 * quarter), placed from the text's x/y. Its colors: those of its solid pixels (a tspan can have its own), each pixel
 * the nearest of them. Undefined if nothing is drawn
 */
async function renderSvgText(
  renderer: SvgTextRenderer,
  shape: Extract<Shape, { type: "text" }>,
  width: number,
  height: number,
): Promise<TextBitmap | undefined> {
  let rgba: Uint8ClampedArray;
  try {
    const svgText = renderer.getSvgText(shape.node);
    rgba = await rasterizeSvg(prepareSvgForImage(svgText, renderer.viewport.width, renderer.viewport.height), width, height);
  } catch (error) {
    _console.warn("couldn't render text", shape.text, error);
    return undefined;
  }
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] >= minBitmapCoverage) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) {
    return undefined;
  }
  const [bitmapWidth, bitmapHeight] = [maxX - minX + 1, maxY - minY + 1];
  const offsets: number[] = new Array(bitmapWidth * bitmapHeight);
  for (let y = 0; y < bitmapHeight; y++) {
    for (let x = 0; x < bitmapWidth; x++) {
      offsets[y * bitmapWidth + x] = ((minY + y) * width + minX + x) * 4;
    }
  }
  // its colors: those of its solid pixels, the most used first (a few pixels of a color are only its edges blending)
  const counts = new Map<string, number>();
  let solid = 0;
  for (const offset of offsets) {
    if (rgba[offset + 3] >= 250) {
      const hex = rgbToHex([rgba[offset], rgba[offset + 1], rgba[offset + 2]]);
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
      solid++;
    }
  }
  let colors = [...counts.entries()]
    .filter(([, count]) => count >= Math.max(2, solid * 0.02))
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex)
    .slice(0, 15);
  if (colors.length == 0) {
    // (thin text: no solid pixels to go by, so the color of its most covered one)
    let best = offsets[0];
    for (const offset of offsets) if (rgba[offset + 3] > rgba[best + 3]) best = offset;
    colors = [rgbToHex([rgba[best], rgba[best + 1], rgba[best + 2]])];
  }
  const rgbs = colors.map((hex) => parseSvgColor(hex)!.rgb);
  const pixels = offsets.map((offset) => {
    if (rgba[offset + 3] < minBitmapCoverage) return 0;
    let nearest = 0;
    let nearestDistance = Infinity;
    rgbs.forEach(([r, g, b], index) => {
      const distance = (rgba[offset] - r) ** 2 + (rgba[offset + 1] - g) ** 2 + (rgba[offset + 2] - b) ** 2;
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = index;
      }
    });
    return nearest + 1;
  });
  return { left: minX - shape.x, top: minY - shape.y, width: bitmapWidth, height: bitmapHeight, colors, pixels };
}

/** whether SVGs can be drawn as bitmaps here: the browser's main thread, or Node (with @napi-rs/canvas) */
function canRasterizeSvg() {
  return (typeof document != "undefined" && typeof Image != "undefined") || isNode;
}

/** the SVG drawn at width x height: RGBA pixels */
async function rasterizeSvg(svgText: string, width: number, height: number): Promise<Uint8ClampedArray> {
  if (typeof document != "undefined" && typeof Image != "undefined") {
    const image = new Image();
    const url = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml" }));
    try {
      image.src = url;
      await image.decode();
    } finally {
      URL.revokeObjectURL(url);
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height).data;
  }
  if (isNode) {
    const canvasModuleName = "@napi-rs/canvas"; // (a variable, so browser bundlers leave it alone)
    let canvasModule: any;
    try {
      canvasModule = await import(/* @vite-ignore */ canvasModuleName);
    } catch {
      throw new Error(`rendering an SVG as a bitmap in Node needs @napi-rs/canvas (npm i @napi-rs/canvas)`);
    }
    const image = await canvasModule.loadImage((globalThis as any).Buffer.from(svgText));
    const canvas = canvasModule.createCanvas(width, height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0, width, height);
    return new Uint8ClampedArray(ctx.getImageData(0, 0, width, height).data);
  }
  throw new Error(`rendering an SVG as a bitmap needs the browser's main thread (not a worker) or Node`);
}

/**
 * The SVG as color indices: drawn at its size (cropped to what's drawn with fit), mostly transparent pixels as 0
 * (the background), the rest reduced to colors 1 and up, like the vector path: the SVG's
 * colors (reduced in OKLab, where black may share the background's 0), or the nearest of `colors` (whose 0 is
 * skipped)
 */
async function svgToBitmap(
  svgText: string,
  numberOfColors: number,
  colors: string[] | undefined,
  options: ParseSvgOptions,
  dither: DitherMode = "none",
) {
  const svgJson = parseSync(svgText);
  const viewport = getSvgJsonViewport(svgJson);
  let { width, height, scaleX, scaleY } = getSvgSize(svgJson, options);
  let rgba = await rasterizeSvg(prepareSvgForImage(svgText, viewport.width, viewport.height), width, height);

  if (options.fit) {
    let [minX, minY, maxX, maxY] = [Infinity, Infinity, -1, -1];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (rgba[(y * width + x) * 4 + 3] >= minBitmapCoverage) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }
    if (maxX >= 0) {
      const [croppedWidth, croppedHeight] = [maxX - minX + 1, maxY - minY + 1];
      const cropped = new Uint8ClampedArray(croppedWidth * croppedHeight * 4);
      for (let y = 0; y < croppedHeight; y++) {
        const start = ((minY + y) * width + minX) * 4;
        cropped.set(rgba.subarray(start, start + croppedWidth * 4), y * croppedWidth * 4);
      }
      [rgba, width, height] = [cropped, croppedWidth, croppedHeight];
    }
  }

  // pixels a shape covers at least a quarter of keep its color; the rest are transparent (0, the background). So
  // anti-aliased edges and lines thinner than a pixel (eg a 1px line drawn smaller) are drawn in their own color,
  // not dimmed toward black (which would also pull the palette darker)
  const numberOfPixels = width * height;
  const transparent = new Uint8Array(numberOfPixels);
  for (let i = 0; i < numberOfPixels; i++) {
    if (rgba[i * 4 + 3] < minBitmapCoverage) transparent[i] = 1;
  }

  let indices: number[];
  if (colors) {
    colors = colors.slice(0, numberOfColors);
    const targets = colors.slice(1).map((color) => parseSvgColor(color)?.rgb ?? ([0, 0, 0] as RGB));
    const result = quantizeRgba(rgba, targets.length, targets, width, { dither, skip: transparent });
    indices = Array.from(result.indices, (index, i) => (transparent[i] ? 0 : index + 1));
  } else {
    // the palette: black (the background, 0) and colors built from the other pixels (black ones would pull them
    // toward black, as the background already draws them)
    const skipForPalette = new Uint8Array(transparent);
    for (let i = 0; i < numberOfPixels; i++) {
      if (Math.max(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]) < 16) skipForPalette[i] = 1;
    }
    const { palette } = quantizeRgba(rgba, numberOfColors, undefined, width, {
      skip: skipForPalette,
      fixedColors: [[0, 0, 0]],
    });
    // then every pixel matched to it (dithered if asked)
    const result = quantizeRgba(rgba, palette.length, palette, width, { dither, skip: transparent });
    colors = palette.map(rgbToHex);
    indices = Array.from(result.indices, (index, i) => (transparent[i] ? 0 : index));
  }
  return { indices, colors, width, height, scaleX, scaleY };
}

/** below this alpha (of 255, a quarter), a pixel of an SVG drawn as a bitmap is transparent */
const minBitmapCoverage = 64;

/** a sprite part: a bitmap of color indices, colors mapped to the palette from paletteOffset */
function getBitmapCommands(
  indices: number[],
  width: number,
  height: number,
  numberOfColors: number,
  paletteOffset: number,
): DisplayContextCommand[] {
  return [
    {
      type: "selectBitmapColors",
      bitmapColorPairs: Array.from({ length: numberOfColors }, (_, index) => ({
        bitmapColorIndex: index,
        colorIndex: index + paletteOffset,
      })),
    },
    { type: "drawBitmap", offsetX: 0, offsetY: 0, bitmap: { numberOfColors, pixels: indices, width, height } },
  ];
}

/** the most bytes a sprite's header and bitmap commands take besides the pixels */
const bitmapSpriteOverhead = 64;

/** a bitmap as sprite parts: one, or horizontal strips that each fit maxFileLength */
function getBitmapParts(
  bitmap: Awaited<ReturnType<typeof svgToBitmap>>,
  numberOfColors: number,
  paletteOffset: number,
  maxFileLength?: number,
) {
  const { indices, width, height } = bitmap;
  const bitsPerPixel = numberOfColors <= 2 ? 1 : numberOfColors <= 4 ? 2 : 4;
  const rowLength = Math.ceil((width * bitsPerPixel) / 8);
  const maxHeight =
    maxFileLength == undefined
      ? height
      : Math.max(1, Math.floor((maxFileLength - bitmapSpriteOverhead) / rowLength));
  const parts: { width: number; height: number; commands: DisplayContextCommand[] }[] = [];
  for (let y = 0; y < height; y += maxHeight) {
    const partHeight = Math.min(maxHeight, height - y);
    const partIndices = indices.slice(y * width, (y + partHeight) * width);
    parts.push({
      width,
      height: partHeight,
      commands: getBitmapCommands(partIndices, width, partHeight, numberOfColors, paletteOffset),
    });
  }
  return parts;
}

/** how many bytes commands take on the device (a stand-in display manager if none: only checks need it) */
function getCommandsLength(commands: DisplayContextCommand[], displayManager?: DisplayManagerInterface) {
  const manager =
    displayManager ??
    (new Proxy(
      { contextState: DefaultDisplayContextState, numberOfColors: 16, spriteSheetIndices: {} },
      { get: (target: any, key) => (key in target ? target[key] : () => {}) },
    ) as unknown as DisplayManagerInterface);
  return serializeDisplayContextCommands(manager, commands).byteLength;
}

/** an SVG as sprite parts (one, or strips for a bitmap bigger than maxFileLength) and its colors */
async function convertSvg(
  svgString: string | SVGSVGElement,
  numberOfColors: number,
  paletteOffset: number,
  colors: string[] | undefined,
  options: ParseSvgOptions,
  { render = "vector", dither, maxFileLength }: SvgRenderOptions & { maxFileLength?: number },
) {
  const svgText = await getSvgString(svgString);
  let vector: Awaited<ReturnType<typeof _svgToDisplayContextCommands>> | undefined;
  if (render != "bitmap") {
    vector = await _svgToDisplayContextCommands(svgText, numberOfColors, paletteOffset, colors, options);
  }
  const vectorResult = () => ({
    parts: [{ width: vector!.width, height: vector!.height, commands: vector!.commands }],
    colors: vector!.colors,
    render: "vector" as const,
  });
  if (render == "vector" || (render == "auto" && !canRasterizeSvg())) {
    return vectorResult();
  }

  const bitmap = await svgToBitmap(svgText, numberOfColors, colors, options, dither);
  const parts = getBitmapParts(bitmap, numberOfColors, paletteOffset, maxFileLength);
  if (render == "auto") {
    const vectorLength = getCommandsLength(vector!.commands, options.displayManager);
    const bitmapLength = parts.reduce((sum, part) => sum + getCommandsLength(part.commands, options.displayManager), 0);
    const useBitmap = vector!.approximations.size > 0 || bitmapLength < vectorLength;
    _console.log("render auto", { vectorLength, bitmapLength, approximations: [...vector!.approximations], useBitmap });
    if (!useBitmap) return vectorResult();
  }
  return { parts, colors: bitmap.colors, render: "bitmap" as const };
}

/** adds an SVG's sprite (or strips) to the sheet, its colors in the palette unless overridePalette is false */
async function addSvgSprites(
  svgString: string | SVGSVGElement,
  spriteName: string,
  numberOfColors: number,
  paletteName: string,
  overridePalette: boolean,
  spriteSheet: DisplaySpriteSheet,
  paletteOffset = 0,
  options?: ParseSvgOptions,
  renderOptions: SvgRenderOptions & { maxFileLength?: number } = {},
) {
  options = { ...defaultParseSvgOptions, ...options };
  _console.log("options", options, { overridePalette, renderOptions });

  let palette = spriteSheet.palettes?.find((palette) => palette.name == paletteName);
  if (!palette) {
    // a new palette has no colors to keep: it gets the SVG's
    overridePalette = true;
    palette = {
      name: paletteName,
      numberOfColors,
      colors: new Array(numberOfColors).fill("#000000"),
    };
    spriteSheet.palettes = spriteSheet.palettes || [];
    spriteSheet.palettes.push(palette);
  }
  _console.log("palette", palette);

  const { parts, colors } = await convertSvg(
    svgString,
    numberOfColors,
    paletteOffset,
    !overridePalette ? palette.colors.slice(paletteOffset) : undefined,
    options,
    renderOptions,
  );
  if (overridePalette) {
    _console.log("overriding palette", colors);
    colors.forEach((color, index) => {
      palette.colors[index + paletteOffset] = color;
    });
  }

  const sprites = parts.map(({ width, height, commands }, index): DisplaySprite => ({
    name: parts.length == 1 ? spriteName : `${spriteName}${index}`,
    width,
    height,
    commands,
  }));
  for (const sprite of sprites) {
    const spriteIndex = spriteSheet.sprites.findIndex(({ name }) => name == sprite.name);
    if (spriteIndex == -1) {
      spriteSheet.sprites.push(sprite);
    } else {
      _console.log(`overwriting spriteIndex ${spriteIndex}`);
      spriteSheet.sprites[spriteIndex] = sprite;
    }
  }
  return sprites;
}

async function _svgToSprite(
  svgString: string | SVGSVGElement,
  spriteName: string,
  numberOfColors: number,
  paletteName: string,
  overridePalette: boolean,
  spriteSheet: DisplaySpriteSheet,
  paletteOffset = 0,
  options?: ParseSvgOptions,
  renderOptions?: SvgRenderOptions,
) {
  const [sprite] = await addSvgSprites(
    svgString,
    spriteName,
    numberOfColors,
    paletteName,
    overridePalette,
    spriteSheet,
    paletteOffset,
    options,
    renderOptions,
  );
  return sprite;
}

async function _svgToSpriteSheet(
  svgString: string | SVGSVGElement,
  spriteSheetName: string,
  spriteName: string,
  numberOfColors: number,
  paletteName: string,
  options?: ParseSvgOptions,
  colors?: string[],
  renderOptions?: SvgRenderOptions & { maxFileLength?: number },
) {
  const spriteSheet: DisplaySpriteSheet = {
    name: spriteSheetName,
    palettes: colors ? [{ name: paletteName, numberOfColors, colors: colors.slice(0, numberOfColors) }] : [],
    sprites: [],
  };
  await addSvgSprites(svgString, spriteName, numberOfColors, paletteName, !colors, spriteSheet, 0, options, renderOptions);
  return spriteSheet;
}

// PUBLIC API: an options object, or (deprecated) the original positional arguments

/**
 * An SVG as display commands (eg a sprite's), with the colors they use (index 0 is the background)
 * @example const { commands, colors, width, height } = await svgToDisplayContextCommands(svg, { numberOfColors: 4, height: 100 });
 */
export async function svgToDisplayContextCommands(
  svg: string | SVGSVGElement,
  options: SvgToDisplayContextCommandsOptions,
): ReturnType<typeof _svgToDisplayContextCommands>;
/** @deprecated use svgToDisplayContextCommands(svg, { numberOfColors, paletteOffset, colors, ...options }) */
export async function svgToDisplayContextCommands(
  svg: string | SVGSVGElement,
  numberOfColors: number,
  paletteOffset: number,
  colors?: string[],
  options?: ParseSvgOptions,
): ReturnType<typeof _svgToDisplayContextCommands>;
export async function svgToDisplayContextCommands(svg: string | SVGSVGElement, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const { numberOfColors, paletteOffset = 0, colors, ...options } = args[0] as SvgToDisplayContextCommandsOptions;
    return _svgToDisplayContextCommands(svg, numberOfColors, paletteOffset, colors, options);
  }
  warnDeprecatedSignature(
    "svgToDisplayContextCommands",
    "svgToDisplayContextCommands(svg, { numberOfColors, paletteOffset, colors })",
  );
  const [numberOfColors, paletteOffset, colors, options] = args;
  return _svgToDisplayContextCommands(svg, numberOfColors, paletteOffset, colors, options);
}

/**
 * Adds an SVG to a sprite sheet as a sprite (its colors in the sheet's palette, unless overridePalette is false)
 * @example await svgToSprite(svg, { spriteSheet, spriteName: "icon", numberOfColors: 4, height: 50 });
 */
export async function svgToSprite(
  svg: string | SVGSVGElement,
  options: SvgToSpriteOptions,
): ReturnType<typeof _svgToSprite>;
/** @deprecated use svgToSprite(svg, { spriteSheet, spriteName, numberOfColors, paletteName, overridePalette }) */
export async function svgToSprite(
  svg: string | SVGSVGElement,
  spriteName: string,
  numberOfColors: number,
  paletteName: string,
  overridePalette: boolean,
  spriteSheet: DisplaySpriteSheet,
  paletteOffset?: number,
  options?: ParseSvgOptions,
): ReturnType<typeof _svgToSprite>;
export async function svgToSprite(svg: string | SVGSVGElement, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const {
      spriteSheet,
      spriteName,
      numberOfColors,
      paletteName = spriteSheet.name,
      overridePalette = true,
      paletteOffset = 0,
      render,
      dither,
      ...options
    } = args[0] as SvgToSpriteOptions;
    return _svgToSprite(svg, spriteName, numberOfColors, paletteName, overridePalette, spriteSheet, paletteOffset, options, {
      render,
      dither,
    });
  }
  warnDeprecatedSignature(
    "svgToSprite",
    "svgToSprite(svg, { spriteSheet, spriteName, numberOfColors, paletteName, overridePalette })",
  );
  const [spriteName, numberOfColors, paletteName, overridePalette, spriteSheet, paletteOffset, options] = args;
  return _svgToSprite(svg, spriteName, numberOfColors, paletteName, overridePalette, spriteSheet, paletteOffset, options);
}

/**
 * An SVG as a sprite sheet with one sprite
 * @example const spriteSheet = await svgToSpriteSheet(svg, { name: "logo", numberOfColors: 4, height: 100 });
 * @example // white on the display's black, whatever the SVG's colors
 * const spriteSheet = await svgToSpriteSheet(svg, { name: "music", numberOfColors: 2, colors: ["black", "white"] });
 */
export async function svgToSpriteSheet(
  svg: string | SVGSVGElement,
  options: SvgToSpriteSheetOptions,
): ReturnType<typeof _svgToSpriteSheet>;
/** @deprecated use svgToSpriteSheet(svg, { name, spriteName, numberOfColors, paletteName, ...options }) */
export async function svgToSpriteSheet(
  svg: string | SVGSVGElement,
  spriteSheetName: string,
  spriteName: string,
  numberOfColors: number,
  paletteName: string,
  options?: ParseSvgOptions,
): ReturnType<typeof _svgToSpriteSheet>;
export async function svgToSpriteSheet(svg: string | SVGSVGElement, ...args: any[]) {
  if (isOptionsObject(args[0])) {
    const {
      name,
      spriteName = "svg",
      numberOfColors,
      paletteName = name,
      colors,
      render,
      dither,
      maxFileLength,
      ...options
    } = args[0] as SvgToSpriteSheetOptions;
    return _svgToSpriteSheet(svg, name, spriteName, numberOfColors, paletteName, options, colors, {
      render,
      dither,
      maxFileLength,
    });
  }
  warnDeprecatedSignature(
    "svgToSpriteSheet",
    "svgToSpriteSheet(svg, { name, spriteName, numberOfColors, paletteName })",
  );
  const [spriteSheetName, spriteName, numberOfColors, paletteName, options] = args;
  return _svgToSpriteSheet(svg, spriteSheetName, spriteName, numberOfColors, paletteName, options);
}

export function getSvgStringFromDataUrl(string: string) {
  if (!string.startsWith("data:image/svg+xml")) throw new Error("Not a data URL");

  // Data URL might be base64 or URI encoded
  const index = string.indexOf(",");
  const data = string.slice(index + 1);
  if (string.slice(0, index).includes("base64")) {
    return textDecoder.decode(Uint8Array.from(atob(data), (char) => char.charCodeAt(0)));
  } else {
    return decodeURIComponent(data);
  }
}

/** whether the string parses as SVG markup (no DOM needed) */
export function isValidSVG(svgString: string) {
  if (typeof svgString !== "string" || !/<svg[\s>]/i.test(svgString)) return false;
  try {
    const svgJson = parseSync(svgString);
    return svgJson?.type == "element" && svgJson.name.toLowerCase() == "svg";
  } catch {
    return false;
  }
}
