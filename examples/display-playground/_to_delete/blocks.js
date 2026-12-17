// The blocks: each wraps one or a few display commands. A block lists its params (which become its inputs), the
// display context commands it makes (the SDK's DisplayContextCommand objects, like a sprite's commands: run with
// display.runContextCommand, and turned into code), and optionally its geometry (what's drawn where), used to select,
// move and reshape it on the canvas.

// PARAMS

const num = (name, value, options = {}) => ({ kind: "number", name, value, step: 1, ...options });
const coordinate = (name, value) => num(name, value, { min: -2000, max: 2000 });
const size = (name, value) => num(name, value, { min: 1, max: 2000 });
const angle = (name, value) => num(name, value, { min: -720, max: 720 });
const color = (name, value) => ({ kind: "color", name, value });
const choice = (name, value, options) => ({ kind: "choice", name, value, options });
const bool = (name, value) => ({ kind: "bool", name, value });
const text = (name, value) => ({ kind: "text", name, value });
/** a list of points: `closed` for a polygon (new points go between the last and first) */
const points = (name, value, options = {}) => ({ kind: "points", name, value, min: 2, max: 255, ...options });

const alignments = ["start", "center", "end"];
const caps = ["flat", "round"];
const directions = ["right", "left", "up", "down"];

// GEOMETRY HELPERS

export const rotate = (point, degrees) => {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos };
};
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const round = (value, step = 1) => Math.round(value / step) * step;

/** where a box of this size starts, relative to the point it's drawn at, for the current alignment */
const alignOffset = (width, height, state) => ({
  x: state.horizontalAlignment == "start" ? 0 : state.horizontalAlignment == "center" ? -width / 2 : -width,
  y: state.verticalAlignment == "start" ? 0 : state.verticalAlignment == "center" ? -height / 2 : -height,
});
const boxOutline = ({ x, y }, width, height) => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
];
const ellipseOutline = (center, radiusX, radiusY, startAngle = 0, angleOffset = 360) => {
  const outline = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const radians = ((startAngle + (angleOffset * i) / steps) * Math.PI) / 180;
    outline.push({ x: center.x + radiusX * Math.cos(radians), y: center.y + radiusY * Math.sin(radians) });
  }
  return outline;
};
const isFullCircle = (angleOffset) => Math.abs(angleOffset) >= 360;

/** a size handle at the box's far corner from where it's drawn: drag it to set width and height */
const sizeHandle = (params, state, widthKey = "width", heightKey = "height") => {
  const offset = alignOffset(params[widthKey], params[heightKey], state);
  const factor = { start: 1, center: 2, end: -1 };
  return {
    point: {
      x: state.horizontalAlignment == "end" ? offset.x : offset.x + params[widthKey],
      y: state.verticalAlignment == "end" ? offset.y : offset.y + params[heightKey],
    },
    apply: (params, local) => {
      params[widthKey] = Math.max(1, Math.round(local.x * factor[state.horizontalAlignment]));
      params[heightKey] = Math.max(1, Math.round(local.y * factor[state.verticalAlignment]));
    },
  };
};
/** shapes drawn around a center (circles, ellipses, regular polygons) are boxes of their diameter */
const circleCenter = (radiusX, radiusY, state) => {
  const offset = alignOffset(radiusX * 2, radiusY * 2, state);
  return { x: offset.x + radiusX, y: offset.y + radiusY };
};
const moveXY = (params, delta) => {
  params.x = Math.round(params.x + delta.parent.x);
  params.y = Math.round(params.y + delta.parent.y);
};
const pointHandles = (key, transform = (point) => point, inverse = (point) => point) => (params) =>
  params[key].map((point, index) => ({
    point: transform(point),
    apply: (params, local) => {
      const { x, y } = inverse(local);
      params[key][index] = { x: Math.round(x), y: Math.round(y) };
    },
    index, // which point (alt-click removes it)
  }));

// THE BLOCKS
// category: palette section and color. commands(params, { numberOfColors }): its DisplayContextCommands. Their fields
// are in the order of the display method's arguments, so { type: "drawRect", offsetX, offsetY, width, height } is also
// display.drawRect(offsetX, offsetY, width, height) in the code.

/** @type {Record<string, BlockType>} */
export const blockTypes = {
  // STYLE: what later shapes look like

  fillColor: {
    label: "fill color",
    category: "style",
    params: [color("color", 1)],
    commands: (p) => [{ type: "selectFillColor", fillColorIndex: p.color }],
  },
  lineColor: {
    label: "line color",
    category: "style",
    params: [color("color", 2)],
    commands: (p) => [{ type: "selectLineColor", lineColorIndex: p.color }],
  },
  lineWidth: {
    label: "line width",
    category: "style",
    params: [num("width", 4, { min: 0, max: 255 })],
    commands: (p) => [{ type: "setLineWidth", lineWidth: p.width }],
  },
  fillOnOff: {
    label: "fill",
    category: "style",
    params: [bool("fill", true), bool("line", true)],
    commands: (p) => [
      { type: "setIgnoreFill", ignoreFill: !p.fill },
      { type: "setIgnoreLine", ignoreLine: !p.line },
    ],
  },
  backgroundColor: {
    label: "background color",
    category: "style",
    params: [color("color", 0), bool("fill background", false)],
    commands: (p) => [
      { type: "selectBackgroundColor", backgroundColorIndex: p.color },
      { type: "setFillBackground", fillBackground: p["fill background"] },
    ],
  },
  rotation: {
    label: "rotation",
    category: "style",
    params: [angle("degrees", 15)],
    commands: (p) => [{ type: "setRotation", rotation: p.degrees, isRadians: false }],
  },
  alignment: {
    label: "alignment",
    category: "style",
    params: [choice("horizontal", "start", alignments), choice("vertical", "start", alignments)],
    commands: (p) => [
      { type: "setHorizontalAlignment", horizontalAlignment: p.horizontal },
      { type: "setVerticalAlignment", verticalAlignment: p.vertical },
    ],
  },
  segmentStyle: {
    label: "line ends",
    category: "style",
    params: [
      num("start radius", 4, { min: 0, max: 255, step: 0.0625 }),
      num("end radius", 4, { min: 0, max: 255, step: 0.0625 }),
      choice("start cap", "round", caps),
      choice("end cap", "round", caps),
    ],
    commands: (p) => [
      { type: "setSegmentStartRadius", segmentStartRadius: p["start radius"] },
      { type: "setSegmentEndRadius", segmentEndRadius: p["end radius"] },
      { type: "setSegmentStartCap", segmentStartCap: p["start cap"] },
      { type: "setSegmentEndCap", segmentEndCap: p["end cap"] },
    ],
  },
  crop: {
    label: "crop",
    category: "style",
    params: [
      num("top", 0, { min: 0, max: 2000 }),
      num("right", 0, { min: 0, max: 2000 }),
      num("bottom", 0, { min: 0, max: 2000 }),
      num("left", 0, { min: 0, max: 2000 }),
      bool("rotated", false),
    ],
    commands: (p) =>
      p.rotated
        ? [
            { type: "setRotationCropTop", rotationCropTop: p.top },
            { type: "setRotationCropRight", rotationCropRight: p.right },
            { type: "setRotationCropBottom", rotationCropBottom: p.bottom },
            { type: "setRotationCropLeft", rotationCropLeft: p.left },
          ]
        : [
            { type: "setCropTop", cropTop: p.top },
            { type: "setCropRight", cropRight: p.right },
            { type: "setCropBottom", cropBottom: p.bottom },
            { type: "setCropLeft", cropLeft: p.left },
          ],
  },

  // STATE: saving and resetting the style

  saveContext: {
    label: "save style",
    category: "state",
    params: [],
    commands: () => [{ type: "saveContext" }],
    indent: 1,
  },
  restoreContext: {
    label: "restore style",
    category: "state",
    params: [],
    commands: () => [{ type: "restoreContext" }],
    indent: -1,
  },
  clearContext: {
    label: "reset style",
    category: "state",
    params: [],
    commands: () => [{ type: "clearContext" }],
  },

  // SHAPES

  rect: {
    label: "rectangle",
    category: "shapes",
    params: [coordinate("x", 320), coordinate("y", 200), size("width", 160), size("height", 100)],
    commands: (p) => [{ type: "drawRect", offsetX: p.x, offsetY: p.y, width: p.width, height: p.height }],
    geometry: (p, state) => ({
      pivot: p,
      angle: state.rotation,
      outline: boxOutline(alignOffset(p.width, p.height, state), p.width, p.height),
      handles: [sizeHandle(p, state)],
      move: moveXY,
    }),
  },
  roundRect: {
    label: "rounded rectangle",
    category: "shapes",
    params: [
      coordinate("x", 320),
      coordinate("y", 200),
      size("width", 160),
      size("height", 100),
      num("radius", 20, { min: 0, max: 255 }),
    ],
    commands: (p) => [{ type: "drawRoundRect", offsetX: p.x, offsetY: p.y, width: p.width, height: p.height, borderRadius: p.radius }],
    geometry: (p, state) => blockTypes.rect.geometry(p, state),
  },
  circle: {
    label: "circle",
    category: "shapes",
    params: [coordinate("x", 320), coordinate("y", 200), size("radius", 60)],
    commands: (p) => [{ type: "drawCircle", offsetX: p.x, offsetY: p.y, radius: p.radius }],
    geometry: (p, state) => {
      const center = circleCenter(p.radius, p.radius, state);
      return {
        pivot: p,
        angle: state.rotation,
        outline: ellipseOutline(center, p.radius, p.radius),
        handles: [
          {
            point: add(center, { x: p.radius, y: 0 }),
            apply: (params, local) => (params.radius = Math.max(1, Math.round(Math.hypot(...Object.values(sub(local, center)))))),
          },
        ],
        move: moveXY,
      };
    },
  },
  ellipse: {
    label: "ellipse",
    category: "shapes",
    params: [coordinate("x", 320), coordinate("y", 200), size("radius x", 100), size("radius y", 50)],
    commands: (p) => [{ type: "drawEllipse", offsetX: p.x, offsetY: p.y, radiusX: p["radius x"], radiusY: p["radius y"] }],
    geometry: (p, state) => {
      const center = circleCenter(p["radius x"], p["radius y"], state);
      return {
        pivot: p,
        angle: state.rotation,
        outline: ellipseOutline(center, p["radius x"], p["radius y"]),
        handles: [
          {
            point: add(center, { x: p["radius x"], y: 0 }),
            apply: (params, local) => (params["radius x"] = Math.max(1, Math.round(Math.abs(local.x - center.x)))),
          },
          {
            point: add(center, { x: 0, y: p["radius y"] }),
            apply: (params, local) => (params["radius y"] = Math.max(1, Math.round(Math.abs(local.y - center.y)))),
          },
        ],
        move: moveXY,
      };
    },
  },
  arc: {
    label: "arc",
    category: "shapes",
    params: [
      coordinate("x", 320),
      coordinate("y", 200),
      size("radius", 80),
      angle("start angle", 0),
      angle("angle", 270),
    ],
    commands: (p) => [{ type: "drawArc", offsetX: p.x, offsetY: p.y, radius: p.radius, startAngle: p["start angle"], angleOffset: p.angle, isRadians: false }],
    geometry: (p, state) => arcGeometry(p, state, "radius", "radius"),
  },
  arcEllipse: {
    label: "elliptical arc",
    category: "shapes",
    params: [
      coordinate("x", 320),
      coordinate("y", 200),
      size("radius x", 120),
      size("radius y", 60),
      angle("start angle", 0),
      angle("angle", 270),
    ],
    commands: (p) => [{ type: "drawArcEllipse", offsetX: p.x, offsetY: p.y, radiusX: p["radius x"], radiusY: p["radius y"], startAngle: p["start angle"], angleOffset: p.angle, isRadians: false }],
    geometry: (p, state) => arcGeometry(p, state, "radius x", "radius y"),
  },
  regularPolygon: {
    label: "regular polygon",
    category: "shapes",
    params: [coordinate("x", 320), coordinate("y", 200), size("radius", 70), num("sides", 6, { min: 3, max: 255 })],
    commands: (p) => [{ type: "drawRegularPolygon", offsetX: p.x, offsetY: p.y, radius: p.radius, numberOfSides: p.sides }],
    geometry: (p, state) => blockTypes.circle.geometry(p, state),
  },
  clearRect: {
    label: "clear rectangle",
    category: "shapes",
    params: [coordinate("x", 280), coordinate("y", 160), size("width", 80), size("height", 80)],
    commands: (p) => [{ type: "clearRect", x: p.x, y: p.y, width: p.width, height: p.height }],
    geometry: (p) => {
      const topLeft = { horizontalAlignment: "start", verticalAlignment: "start" };
      return {
        pivot: p,
        angle: 0,
        outline: boxOutline({ x: 0, y: 0 }, p.width, p.height),
        handles: [sizeHandle(p, topLeft)],
        move: moveXY,
      };
    },
  },

  // POINTS: shapes made of points you place

  polygon: {
    label: "polygon",
    category: "points",
    params: [
      points(
        "points",
        [
          { x: 320, y: 110 },
          { x: 345, y: 170 },
          { x: 410, y: 175 },
          { x: 360, y: 215 },
          { x: 375, y: 285 },
          { x: 320, y: 248 },
          { x: 265, y: 285 },
          { x: 280, y: 215 },
          { x: 230, y: 175 },
          { x: 295, y: 170 },
        ],
        { closed: true, min: 3 },
      ),
    ],
    commands: (p) => [{ type: "drawPolygon", points: p.points }],
    geometry: (p, state) => {
      // drawn at the points, shifted for alignment, and rotated around (0, 0)
      const shift = polygonShift(p.points, state);
      const toLocal = (point) => add(point, shift);
      const fromLocal = (point) => sub(point, shift);
      return {
        pivot: { x: 0, y: 0 },
        angle: state.rotation,
        outline: p.points.map(toLocal),
        handles: pointHandles("points", toLocal, fromLocal)(p),
        move: (params, delta) => movePoints(params, "points", delta.local),
      };
    },
  },
  segment: {
    label: "line",
    category: "points",
    params: [coordinate("start x", 220), coordinate("start y", 300), coordinate("end x", 420), coordinate("end y", 100)],
    commands: (p) => [{ type: "drawSegment", startX: p["start x"], startY: p["start y"], endX: p["end x"], endY: p["end y"] }],
    geometry: (p, state) => ({
      pivot: { x: 0, y: 0 },
      angle: 0, // lines aren't rotated
      line: [
        { x: p["start x"], y: p["start y"] },
        { x: p["end x"], y: p["end y"] },
      ],
      lineRadius: state.segmentRadius,
      handles: ["start", "end"].map((end) => ({
        point: { x: p[`${end} x`], y: p[`${end} y`] },
        apply: (params, local) => {
          params[`${end} x`] = Math.round(local.x);
          params[`${end} y`] = Math.round(local.y);
        },
      })),
      move: (params, delta) => {
        for (const key of ["start x", "end x"]) params[key] = Math.round(params[key] + delta.local.x);
        for (const key of ["start y", "end y"]) params[key] = Math.round(params[key] + delta.local.y);
      },
    }),
  },
  segments: {
    label: "polyline",
    category: "points",
    params: [
      points("points", [
        { x: 160, y: 300 },
        { x: 240, y: 140 },
        { x: 320, y: 260 },
        { x: 400, y: 140 },
        { x: 480, y: 300 },
      ]),
    ],
    commands: (p) => [{ type: "drawSegments", points: p.points }],
    geometry: (p, state) => pointsLineGeometry(p, state),
  },
  quadraticCurve: {
    label: "curve (quadratic)",
    category: "points",
    params: [
      points(
        "points",
        [
          { x: 180, y: 300 },
          { x: 320, y: 60 },
          { x: 460, y: 300 },
        ],
        { fixed: true },
      ),
    ],
    commands: (p) => [{ type: "drawQuadraticBezierCurve", controlPoints: p.points }],
    geometry: (p, state) => pointsLineGeometry(p, state, quadraticPoints(p.points), true),
  },
  cubicCurve: {
    label: "curve (cubic)",
    category: "points",
    params: [
      points(
        "points",
        [
          { x: 160, y: 280 },
          { x: 220, y: 60 },
          { x: 420, y: 340 },
          { x: 480, y: 120 },
        ],
        { fixed: true },
      ),
    ],
    commands: (p) => [{ type: "drawCubicBezierCurve", controlPoints: p.points }],
    geometry: (p, state) => pointsLineGeometry(p, state, cubicPoints(p.points), true),
  },

  // TEXT

  text: {
    label: "text",
    // (line height 0, the default: the font's)
    category: "text",
    params: [
      coordinate("x", 320),
      coordinate("y", 200),
      text("text", "hello"),
      color("color", 1),
      num("scale", 1, { min: 0.25, max: 8, step: 0.25 }),
    ],
    // drawn by the page with its font (see script.js), between save and restore style so its colors and scale don't
    // change the blocks after it. The glyphs draw with the fill color, through the sprite colors. These are what it
    // does, for the code ("drawSpritesString" is a display method, not a context command: the command, drawSprites,
    // holds the sprites' indices on the device)
    commands: (p) => [
      { type: "saveContext" },
      { type: "selectFillColor", fillColorIndex: 1 },
      { type: "selectSpriteColor", spriteColorIndex: 1, colorIndex: p.color },
      { type: "setSpriteScale", spriteScale: p.scale },
      { type: "drawSpritesString", offsetX: p.x, offsetY: p.y, string: p.text },
      { type: "restoreContext" },
    ],
    geometry: (p, state, context) => {
      const { width, height } = context.measureText?.(p.text, p.scale) ?? { width: 10, height: 10 };
      return {
        pivot: p,
        angle: state.rotation,
        outline: boxOutline(alignOffset(width, height, state), width, height),
        handles: [],
        move: moveXY,
      };
    },
  },

  textLayout: {
    label: "text layout",
    category: "text",
    params: [
      num("line height", 0, { min: 0, max: 1000 }),
      num("spacing", 0, { min: -100, max: 100 }),
      num("line spacing", 0, { min: -100, max: 100 }),
      choice("direction", "right", directions),
      choice("line direction", "down", directions),
      choice("alignment", "end", alignments),
      choice("line alignment", "start", alignments),
    ],
    commands: (p) => [
      { type: "setSpritesLineHeight", spritesLineHeight: p["line height"] },
      { type: "setSpritesSpacing", spritesSpacing: p.spacing },
      { type: "setSpritesLineSpacing", spritesLineSpacing: p["line spacing"] },
      { type: "setSpritesDirection", spritesDirection: p.direction },
      { type: "setSpritesLineDirection", spritesLineDirection: p["line direction"] },
      { type: "setSpritesAlignment", spritesAlignment: p.alignment },
      { type: "setSpritesLineAlignment", spritesLineAlignment: p["line alignment"] },
    ],
  },

  // SPRITE: draw the blocks between start and end as one shape, then move, rotate and crop it as one

  startSprite: {
    label: "start sprite",
    category: "sprite",
    params: [
      coordinate("x", 320),
      coordinate("y", 200),
      size("width", 200),
      size("height", 200),
      bool("palette colors", true),
    ],
    // Inside a sprite, colors go through the sprite colors (all color 0 until selected). "palette colors" selects them
    // all first, so colors inside mean the palette's. The sprite is placed with the style before it (rotation,
    // alignment, crop, sprite scale), and the blocks inside start from the default style, keeping the fill, line
    // and background colors and the sprite colors.
    commands: (p, { numberOfColors }) => [
      ...(p["palette colors"]
        ? [
            {
              type: "selectSpriteColors",
              spriteColorPairs: Array.from({ length: numberOfColors }, (_, index) => ({
                spriteColorIndex: index,
                colorIndex: index,
              })),
            },
          ]
        : []),
      { type: "startSprite", offsetX: p.x, offsetY: p.y, width: p.width, height: p.height },
    ],
    // scaled by the sprite scale
    geometry: (p, state) => {
      const scaleX = Math.abs(state.spriteScaleX) || 1;
      const scaleY = Math.abs(state.spriteScaleY) || 1;
      const scaled = { ...p, width: p.width * scaleX, height: p.height * scaleY };
      const geometry = blockTypes.rect.geometry(scaled, state);
      geometry.handles = geometry.handles.map((handle) => ({
        ...handle,
        apply: (params, local) => {
          const scaledParams = { ...params, width: params.width * scaleX, height: params.height * scaleY };
          handle.apply(scaledParams, local);
          params.width = Math.max(1, Math.round(scaledParams.width / scaleX));
          params.height = Math.max(1, Math.round(scaledParams.height / scaleY));
        },
      }));
      const offset = alignOffset(scaled.width, scaled.height, state);
      geometry.spriteContent = {
        center: add(offset, { x: scaled.width / 2, y: scaled.height / 2 }),
        scale: { x: state.spriteScaleX || 1, y: state.spriteScaleY || 1 },
      };
      return geometry;
    },
    indent: 1,
  },
  spriteScale: {
    label: "sprite scale",
    category: "sprite",
    params: [num("x", 1.5, { min: -8, max: 8, step: 0.05 }), num("y", 1.5, { min: -8, max: 8, step: 0.05 })],
    commands: (p) => [
      { type: "setSpriteScaleX", spriteScaleX: p.x },
      { type: "setSpriteScaleY", spriteScaleY: p.y },
    ],
  },
  spriteColor: {
    label: "sprite color",
    category: "sprite",
    params: [num("sprite color", 1, { min: 0, max: 15 }), color("color", 3)],
    commands: (p) => [{ type: "selectSpriteColor", spriteColorIndex: p["sprite color"], colorIndex: p.color }],
  },
  endSprite: {
    label: "end sprite",
    category: "sprite",
    params: [],
    commands: () => [{ type: "endSprite" }],
    indent: -1,
  },
};

export const categories = {
  shapes: "Shapes",
  points: "Points",
  text: "Text",
  style: "Style",
  state: "Style state",
  sprite: "Sprite",
};

// GEOMETRY FOR THE BLOCKS ABOVE

function arcGeometry(p, state, radiusXKey, radiusYKey) {
  const radiusX = p[radiusXKey];
  const radiusY = p[radiusYKey];
  const center = circleCenter(radiusX, radiusY, state);
  const pointAt = (degrees) => {
    const radians = (degrees * Math.PI) / 180;
    return add(center, { x: radiusX * Math.cos(radians), y: radiusY * Math.sin(radians) });
  };
  const angleOf = (local) => (Math.atan2((local.y - center.y) / radiusY, (local.x - center.x) / radiusX) * 180) / Math.PI;
  const outline = ellipseOutline(center, radiusX, radiusY, p["start angle"], p.angle);
  if (!isFullCircle(p.angle)) {
    outline.push(center);
  }
  return {
    pivot: p,
    angle: state.rotation,
    outline,
    handles: [
      {
        point: pointAt(p["start angle"] + p.angle / 2),
        apply: (params, local) => {
          const distance = Math.hypot((local.x - center.x) / radiusX, (local.y - center.y) / radiusY);
          params[radiusXKey] = Math.max(1, Math.round(radiusX * distance));
          if (radiusYKey != radiusXKey) params[radiusYKey] = Math.max(1, Math.round(radiusY * distance));
        },
      },
      {
        point: pointAt(p["start angle"]),
        apply: (params, local) => (params["start angle"] = Math.round(angleOf(local))),
        shape: "round",
      },
      {
        point: pointAt(p["start angle"] + p.angle),
        apply: (params, local) => {
          let degrees = angleOf(local) - params["start angle"];
          degrees = ((degrees % 360) + 360) % 360;
          params.angle = Math.round(degrees) || 360;
        },
        shape: "round",
      },
    ],
    move: moveXY,
  };
}

/** how a polygon's points are shifted for alignment (the canvas helper's rule: by its bounding box) */
function polygonShift(points, state) {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const padding = Math.ceil(state.lineWidth / 2);
  const shift = (alignment, min, max) =>
    alignment == "start" ? padding - min : alignment == "end" ? -max - padding : 0;
  return {
    x: shift(state.horizontalAlignment, Math.min(...xs), Math.max(...xs)),
    y: shift(state.verticalAlignment, Math.min(...ys), Math.max(...ys)),
  };
}
function movePoints(params, key, delta) {
  params[key] = params[key].map((point) => ({ x: Math.round(point.x + delta.x), y: Math.round(point.y + delta.y) }));
}
/** lines and curves: at their points, not rotated or aligned */
function pointsLineGeometry(p, state, line = p.points, showControlLines = false) {
  return {
    pivot: { x: 0, y: 0 },
    angle: 0,
    line,
    lineRadius: state.segmentRadius,
    controlLine: showControlLines ? p.points : undefined,
    handles: pointHandles("points")(p),
    move: (params, delta) => movePoints(params, "points", delta.local),
  };
}
function quadraticPoints([a, b, c]) {
  const line = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const u = 1 - t;
    line.push({ x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, y: u * u * a.y + 2 * u * t * b.y + t * t * c.y });
  }
  return line;
}
function cubicPoints([a, b, c, d]) {
  const line = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const u = 1 - t;
    const weights = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    line.push({
      x: weights[0] * a.x + weights[1] * b.x + weights[2] * c.x + weights[3] * d.x,
      y: weights[0] * a.y + weights[1] * b.y + weights[2] * c.y + weights[3] * d.y,
    });
  }
  return line;
}

// THE SEQUENCE'S GEOMETRY
// Where each block's shape is on the display. The style each block runs with comes from the SDK itself: the page runs
// the sequence on a hidden display canvas helper and records its context state before and after every block (see
// script.js), so the SDK's own rules (a sprite resetting the style, save/restore, reset style) are what's used here.
// What's tracked here is only the coordinate frames: inside a sprite, blocks draw relative to its center.

/** the SDK's context state as the blocks' geometry uses it (rotation in degrees) */
const toGeometryState = (state) => ({
  ...state,
  rotation: (state.rotation * 180) / Math.PI,
  segmentRadius: Math.max(state.segmentStartRadius, state.segmentEndRadius),
});
const defaultGeometryState = {
  rotation: 0,
  horizontalAlignment: "center",
  verticalAlignment: "center",
  lineWidth: 0,
  segmentStartRadius: 1,
  segmentEndRadius: 1,
  spriteScaleX: 1,
  spriteScaleY: 1,
};

/** a coordinate frame: local points -> display points */
const identityFrame = { toWorld: (point) => point, toLocal: (point) => point, angle: 0 };
export const childFrame = (parent, pivot, angle, scale = { x: 1, y: 1 }) => ({
  toWorld: (point) => parent.toWorld(add(pivot, rotate({ x: point.x * scale.x, y: point.y * scale.y }, angle))),
  toLocal: (point) => {
    const local = rotate(sub(parent.toLocal(point), pivot), -angle);
    return { x: local.x / scale.x, y: local.y / scale.y };
  },
  angle: parent.angle + angle,
});

/** each block's indentation: inside a sprite or a save/restore pair */
export function getDepths(blocks) {
  const depths = new Map();
  let depth = 0;
  for (const block of blocks) {
    const indent = blockTypes[block.type]?.indent ?? 0;
    if (indent < 0) depth = Math.max(0, depth + indent);
    depths.set(block.id, depth);
    if (indent > 0) depth += indent;
  }
  return depths;
}

/**
 * @param states block id -> { before, after, ok }: the SDK's context state around each block, and whether it ran
 * @returns {Map<string, { frame, parentFrame, outline?, line?, lineRadius?, handles, move, inSprite, lineWidth }>}
 */
export function walkSequence(blocks, states, context = {}) {
  const result = new Map();
  let frame = identityFrame;
  const frames = [];

  for (const block of blocks) {
    const type = blockTypes[block.type];
    if (!type) continue;
    const blockState = states?.get(block.id);
    const state = blockState ? toGeometryState(blockState.before) : { ...defaultGeometryState, segmentRadius: 1 };

    let entry;
    if (type.geometry) {
      try {
        const geometry = type.geometry(block.params, state, context);
        entry = {
          ...geometry,
          frame: childFrame(frame, geometry.pivot, geometry.angle),
          parentFrame: frame,
          inSprite: frames.length > 0,
          lineWidth: state.lineWidth,
        };
        result.set(block.id, entry);
      } catch (error) {
        console.warn("geometry", block.type, error);
      }
    }
    if (!block.enabled || (blockState && !blockState.ok)) continue;
    if (block.type == "startSprite" && entry) {
      frames.push(frame);
      frame = childFrame(entry.frame, entry.spriteContent.center, 0, entry.spriteContent.scale);
    } else if (block.type == "endSprite" && frames.length) {
      frame = frames.pop();
    }
  }
  return result;
}

// HIT TESTING

const pointInPolygon = (point, polygon) => {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.y > point.y != b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
};
const distanceToSegment = (point, a, b) => {
  const ab = sub(b, a);
  const lengthSquared = ab.x * ab.x + ab.y * ab.y;
  const t = lengthSquared ? Math.max(0, Math.min(1, ((point.x - a.x) * ab.x + (point.y - a.y) * ab.y) / lengthSquared)) : 0;
  return Math.hypot(point.x - (a.x + ab.x * t), point.y - (a.y + ab.y * t));
};
/** is this display point on the block's shape? (tolerance: display pixels) */
export function hitTest(entry, point, tolerance) {
  if (entry.outline) {
    const outline = entry.outline.map(entry.frame.toWorld);
    if (pointInPolygon(point, outline)) return true;
    return outline.some((a, i) => distanceToSegment(point, a, outline[(i + 1) % outline.length]) <= tolerance);
  }
  if (entry.line) {
    const line = entry.line.map(entry.frame.toWorld);
    const reach = tolerance + (entry.lineRadius ?? 1);
    return line.some((a, i) => i > 0 && distanceToSegment(point, line[i - 1], a) <= reach);
  }
  return false;
}

export { round };
