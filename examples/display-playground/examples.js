// Starting points. Blocks list only the params that differ from the block's defaults.

const colors = [
  "#000000",
  "#ffffff",
  "#8a8a8a",
  "#e8414b",
  "#f29fc5",
  "#6b3e26",
  "#a86b3c",
  "#f39c33",
  "#f5d33f",
  "#1f6f3a",
  "#3cb55b",
  "#a5e3a0",
  "#1b2a5e",
  "#2f7cf6",
  "#6ec6f5",
  "#d9ecff",
];

export const examples = {
  shapes: {
    colors,
    blocks: [
      { type: "fillColor", params: { color: 13 } },
      { type: "roundRect", params: { x: 120, y: 150, width: 200, height: 130, radius: 24 } },
      { type: "fillColor", params: { color: 8 } },
      { type: "circle", params: { x: 510, y: 150, radius: 75 } },
      { type: "fillColor", params: { color: 3 } },
      { type: "lineColor", params: { color: 1 } },
      { type: "lineWidth", params: { width: 4 } },
      { type: "polygon", params: {} },
      { type: "lineWidth", params: { width: 0 } },
      { type: "fillColor", params: { color: 10 } },
      { type: "segmentStyle", params: { "start radius": 3, "end radius": 10 } },
      { type: "segment", params: { "start x": 60, "start y": 370, "end x": 580, "end y": 330 } },
      { type: "fillColor", params: { color: 1 } },
      { type: "alignment", params: { horizontal: "start", vertical: "start" } },
      { type: "text", params: { x: 24, y: 16, text: "Hello, display!", color: 1 } },
    ],
  },
  // overlapping shapes need a sprite: outside one, each shape replaces the rectangle under it
  face: {
    colors,
    blocks: [
      { type: "startSprite", params: { x: 320, y: 200, width: 344, height: 344 } },
      { type: "fillColor", params: { color: 8 } },
      { type: "circle", params: { x: 0, y: 0, radius: 170 } },
      { type: "fillColor", params: { color: 3 } },
      { type: "arc", params: { x: 0, y: 20, radius: 100, "start angle": 20, angle: 140 } },
      { type: "fillColor", params: { color: 8 } },
      { type: "ellipse", params: { x: 0, y: 15, "radius x": 104, "radius y": 70 } },
      { type: "fillColor", params: { color: 0 } },
      { type: "ellipse", params: { x: -60, y: -50, "radius x": 22, "radius y": 36 } },
      { type: "ellipse", params: { x: 60, y: -50, "radius x": 22, "radius y": 36 } },
      { type: "fillColor", params: { color: 4 } },
      { type: "circle", params: { x: -105, y: 35, radius: 26 } },
      { type: "circle", params: { x: 105, y: 35, radius: 26 } },
      { type: "endSprite", params: {} },
    ],
  },
  "rotated sprite": {
    colors,
    blocks: [
      { type: "rotation", params: { degrees: 20 } },
      { type: "startSprite", params: { x: 320, y: 200, width: 260, height: 260 } },
      { type: "fillColor", params: { color: 12 } },
      { type: "rect", params: { x: 0, y: 0, width: 260, height: 260 } },
      { type: "fillColor", params: { color: 14 } },
      { type: "regularPolygon", params: { x: 0, y: -20, radius: 90, sides: 6 } },
      { type: "fillColor", params: { color: 1 } },
      { type: "text", params: { x: 0, y: 95, text: "sprite", color: 1 } },
      { type: "endSprite", params: {} },
      { type: "rotation", params: { degrees: 0 } },
      { type: "fillColor", params: { color: 7 } },
      { type: "circle", params: { x: 560, y: 70, radius: 40 } },
    ],
  },
  "lines and curves": {
    colors,
    blocks: [
      { type: "segmentStyle", params: { "start radius": 2, "end radius": 6, "end cap": "round" } },
      { type: "fillColor", params: { color: 14 } },
      {
        type: "segments",
        params: {
          points: [
            { x: 40, y: 170 },
            { x: 100, y: 50 },
            { x: 160, y: 150 },
            { x: 220, y: 50 },
            { x: 290, y: 170 },
          ],
        },
      },
      { type: "segmentStyle", params: { "start radius": 4, "end radius": 4 } },
      { type: "fillColor", params: { color: 10 } },
      {
        type: "quadraticCurve",
        params: {
          points: [
            { x: 340, y: 40 },
            { x: 470, y: 260 },
            { x: 600, y: 40 },
          ],
        },
      },
      { type: "fillColor", params: { color: 7 } },
      {
        type: "cubicCurve",
        params: {
          points: [
            { x: 40, y: 370 },
            { x: 200, y: 180 },
            { x: 440, y: 400 },
            { x: 600, y: 230 },
          ],
        },
      },
    ],
  },
  blank: { colors, blocks: [] },
};
