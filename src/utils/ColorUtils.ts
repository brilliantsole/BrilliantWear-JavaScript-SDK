import { createLogger } from "./Logger.ts";
import { DisplayColorRGB } from "../actuator/display/DisplayUtils.ts";

const logger = createLogger("ColorUtils", { log: false });

export function hexToRGB(hex: string): DisplayColorRGB {
  hex = hex.replace(/^#/, "");

  if (hex.length == 3) {
    hex = hex
      .split("")
      .map((char) => char + char)
      .join("");
  }

  logger.assertWithError(
    hex.length == 6,
    `hex length must be 6 (got ${hex.length})`,
  );

  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  return { r, g, b };
}

export const blackColor: DisplayColorRGB = { r: 0, g: 0, b: 0 };
export const whiteColor: DisplayColorRGB = { r: 255, g: 255, b: 255 };
export function colorNameToRGB(colorName: string): DisplayColorRGB {
  const temp = document.createElement("div");
  temp.style.color = colorName;
  document.body.appendChild(temp);

  const computedColor = getComputedStyle(temp).color;
  document.body.removeChild(temp);

  // Match "rgb(r, g, b)" or "rgba(r, g, b, a)"
  const match = computedColor.match(/^rgba?\((\d+), (\d+), (\d+)/);
  if (!match) return blackColor;

  return {
    r: parseInt(match[1], 10),
    g: parseInt(match[2], 10),
    b: parseInt(match[3], 10),
  };
}

export function clampColor(
  color: DisplayColorRGB,
  maxColor: DisplayColorRGB,
): DisplayColorRGB {
  return {
    r: Math.min(color.r, maxColor.r),
    g: Math.min(color.g, maxColor.g),
    b: Math.min(color.b, maxColor.b),
  };
}

export function roundColor(color: DisplayColorRGB): DisplayColorRGB {
  const { r, g, b } = color;
  return {
    r: r == 0 ? 0 : 255,
    g: g == 0 ? 0 : 255,
    b: b == 0 ? 0 : 255,
  };
}

export function projectColor(
  color: DisplayColorRGB,
  maxColor: DisplayColorRGB,
) {
  const { r, g, b } = clampColor(color, maxColor);
  return (r + g + b) / (maxColor.r + maxColor.g + maxColor.b);
}

export function scaleColor(
  color: DisplayColorRGB,
  scalar: number,
): DisplayColorRGB {
  const { r, g, b } = color;
  return {
    r: Math.round(r * scalar),
    g: Math.round(g * scalar),
    b: Math.round(b * scalar),
  };
}

export function areColorsEqual(A: DisplayColorRGB, B: DisplayColorRGB) {
  return A.r == B.r && A.g == B.g && A.b == B.b;
}

export function stringToRGB(string: string): DisplayColorRGB {
  if (string.startsWith("#")) {
    return hexToRGB(string);
  } else {
    return colorNameToRGB(string);
  }
}

export function rgbToHex({ r, g, b }: DisplayColorRGB): string {
  const toHex = (value: number) =>
    value.toString(16).padStart(2, "0").toLowerCase();

  logger.assertWithError(
    [r, g, b].every((v) => v >= 0 && v <= 255),
    `RGB values must be between 0 and 255 (got r=${r}, g=${g}, b=${b})`,
  );

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
