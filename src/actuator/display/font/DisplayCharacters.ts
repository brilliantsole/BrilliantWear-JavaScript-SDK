// How characters join and combine, for fonts and text alike: Arabic joining forms, and accented letters as a base
// letter with marks

import type { Font } from "opentype.js";
export type DisplayJoiningForm = "isol" | "init" | "medi" | "fina";
/** Unicode joining types: D joins both sides, R only to the previous letter, C causes joining, T is skipped over */
type JoiningType = "D" | "R" | "C" | "T" | "U";
// from Unicode's ArabicShaping.txt (the Arabic blocks)
const rightJoiningRanges: [number, number][] = [
  [0x0622, 0x0625], [0x0627, 0x0627], [0x0629, 0x0629], [0x062f, 0x0632], [0x0648, 0x0648],
  [0x0671, 0x0673], [0x0675, 0x0677], [0x0688, 0x0699], [0x06c0, 0x06c0], [0x06c3, 0x06cb],
  [0x06cd, 0x06cd], [0x06cf, 0x06cf], [0x06d2, 0x06d3], [0x06d5, 0x06d5], [0x06ee, 0x06ef],
  [0x0759, 0x075b], [0x076b, 0x076c], [0x0771, 0x0771], [0x0773, 0x0774], [0x0778, 0x0779],
  [0x08aa, 0x08ac], [0x08ae, 0x08ae], [0x08b1, 0x08b2], [0x08b9, 0x08b9],
];
const dualJoiningRanges: [number, number][] = [
  [0x0620, 0x0620], [0x0626, 0x0626], [0x0628, 0x0628], [0x062a, 0x062e], [0x0633, 0x063f],
  [0x0641, 0x0647], [0x0649, 0x064a], [0x066e, 0x066f], [0x0678, 0x0687], [0x069a, 0x06bf],
  [0x06c1, 0x06c2], [0x06cc, 0x06cc], [0x06ce, 0x06ce], [0x06d0, 0x06d1], [0x06fa, 0x06fc],
  [0x06ff, 0x06ff], [0x0750, 0x0758], [0x075c, 0x076a], [0x076d, 0x0770], [0x0772, 0x0772],
  [0x0775, 0x0777], [0x077a, 0x077f], [0x08a0, 0x08a9], [0x08af, 0x08b0], [0x08b3, 0x08b8],
  [0x08ba, 0x08c7],
];
const inRanges = (codePoint: number, ranges: [number, number][]) =>
  ranges.some(([start, end]) => codePoint >= start && codePoint <= end);
const transparentRegex = /^[\p{Mn}\p{Me}\p{Cf}]$/u;
export function getJoiningType(character: string): JoiningType {
  const codePoint = character.codePointAt(0)!;
  if (codePoint == 0x0640 || codePoint == 0x200d) return "C"; // tatweel, zero-width joiner
  if (codePoint == 0x200c) return "U"; // zero-width non-joiner
  if (inRanges(codePoint, dualJoiningRanges)) return "D";
  if (inRanges(codePoint, rightJoiningRanges)) return "R";
  if (transparentRegex.test(character)) return "T";
  return "U";
}
/** a letter with joined forms (joins its neighbors) */
export function isJoiningCharacter(character: string) {
  const type = getJoiningType(character);
  return type == "D" || type == "R";
}
/** the sprite name of a letter's joined form, eg "ب.init" (the isolated form is just the letter) */
export function getJoinedFormName(name: string, form: DisplayJoiningForm) {
  return form == "isol" ? name : `${name}.${form}`;
}
/** lam + alef is drawn as one mandatory ligature (لا) */
export const lamCharacter = "\u0644";
export const alefCharacters = ["\u0622", "\u0623", "\u0625", "\u0627"];
/**
 * the form of each letter (by its index in the string) from its neighbors, like a text shaper.
 * Letters without joined forms (not Arabic script) are left out
 */
export function getJoiningForms(string: string) {
  const characters: { character: string; index: number; type: JoiningType }[] = [];
  let index = 0;
  for (const character of string) {
    characters.push({ character, index, type: getJoiningType(character) });
    index += character.length;
  }
  const forms = new Map<number, DisplayJoiningForm>();
  const joinsForward = (type: JoiningType) => type == "D" || type == "C";
  const joinsBackward = (type: JoiningType) => type == "D" || type == "R" || type == "C";
  characters.forEach(({ type, index }, i) => {
    if (type != "D" && type != "R") {
      return;
    }
    // neighbors, skipping transparent characters (vowel marks)
    let previous: JoiningType = "U";
    for (let j = i - 1; j >= 0; j--) {
      if (characters[j].type != "T") {
        previous = characters[j].type;
        break;
      }
    }
    let next: JoiningType = "U";
    for (let j = i + 1; j < characters.length; j++) {
      if (characters[j].type != "T") {
        next = characters[j].type;
        break;
      }
    }
    const joinsPrevious = joinsForward(previous) && joinsBackward(type);
    const joinsNext = type == "D" && joinsBackward(next);
    forms.set(
      index,
      joinsPrevious && joinsNext ? "medi" : joinsPrevious ? "fina" : joinsNext ? "init" : "isol",
    );
  });
  return forms;
}
const combiningMarkRegex = /^\p{M}$/u;
/** a Unicode combining mark (accents etc, U+0300-036F and others) */
export function isCombiningMark(character: string) {
  return combiningMarkRegex.test(character);
}
/**
 * marks that attach to a side of their letter rather than centered over/under it (horn, ogonek, overlays):
 * they stay part of the base letter (eg "ờ" is drawn as "ơ" + a combining grave)
 */
const sideAttachedMarks = new Set([
  "\u031B", // horn
  "\u0328", // ogonek
  "\u0334", // tilde overlay
  "\u0335", // short stroke overlay
  "\u0336", // long stroke overlay
  "\u0337", // short solidus overlay
  "\u0338", // long solidus overlay
]);
/** dotless forms, used under marks above (so "í" isn't drawn with a dot under the accent) */
export const dotlessCharacters: Record<string, string> = {
  i: "\u0131",
  j: "\u0237",
};
export function getFontsGlyph(fonts: Font[], character: string) {
  for (const font of fonts) {
    const glyph = font.charToGlyph(character);
    if (glyph && glyph.index != 0) {
      return { font, glyph };
    }
  }
  return undefined;
}
export function fontsHaveCharacter(fonts: Font[], character: string) {
  return getFontsGlyph(fonts, character) != undefined;
}
export type DecomposedCharacter = {
  /** the base letter (with any side-attached marks still composed, eg "ơ") */
  base: string;
  /** combining marks drawn over/under the base, in order */
  marks: string[];
};
/**
 * splits an accented character into a base letter + combining marks (Unicode NFD), keeping side-attached marks
 * (horn, ogonek) in the base. Undefined if it doesn't decompose, or if `fonts` are given and lack a part
 */
export function decomposeCharacter(
  character: string,
  fonts?: Font[],
): DecomposedCharacter | undefined {
  const parts = Array.from(character.normalize("NFD"));
  if (parts.length < 2) {
    return undefined;
  }
  const [base, ...rest] = parts;
  if (isCombiningMark(base) || !rest.every(isCombiningMark)) {
    return undefined;
  }
  if (isJoiningCharacter(base)) {
    return undefined; // joined forms are per letter (eg أ has its own forms), so they stay whole
  }
  const sideMarks = rest.filter((mark) => sideAttachedMarks.has(mark));
  const marks = rest.filter((mark) => !sideAttachedMarks.has(mark));
  if (marks.length == 0) {
    return undefined;
  }
  const composedBase = (base + sideMarks.join("")).normalize("NFC");
  if (Array.from(composedBase).length != 1) {
    return undefined;
  }
  if (
    fonts &&
    (!fontsHaveCharacter(fonts, composedBase) ||
      !marks.every((mark) => fontsHaveCharacter(fonts, mark)))
  ) {
    return undefined;
  }
  return { base: composedBase, marks };
}
/** where a combining mark goes relative to the default (centered over/under its base, at its font height) */
export type DisplayMarkPlacement = {
  /** raised this many steps (metrics.markRaise each): over tall bases, and stacked over other marks above */
  level: number;
  /** beside the previous mark above instead of over it (Vietnamese tone marks next to a circumflex) */
  side?: "left" | "right";
};
/** tone marks that go beside a circumflex rather than over it (Vietnamese: ấ ầ ẩ) */
const marksBesideCircumflex: Record<string, "left" | "right"> = {
  "\u0301": "right", // acute
  "\u0309": "right", // hook above
  "\u0300": "left", // grave
};
/** the marks above drawn so far over the current base */
export type DisplayMarkCluster = { isTall: boolean; marksAbove: string[] };
/** where the next mark goes in a cluster (and adds it to the cluster) */
export function placeMark(
  cluster: DisplayMarkCluster,
  mark: string,
  isAbove: boolean,
): DisplayMarkPlacement {
  if (!isAbove) {
    return { level: 0 };
  }
  const baseLevel = cluster.isTall ? 1 : 0;
  const previous = cluster.marksAbove.at(-1);
  let placement: DisplayMarkPlacement;
  const side = marksBesideCircumflex[mark];
  if (previous == "\u0302" && side) {
    // at the circumflex's height, beside it
    placement = { level: baseLevel + cluster.marksAbove.length - 1, side };
  } else {
    placement = { level: baseLevel + cluster.marksAbove.length };
  }
  cluster.marksAbove.push(mark);
  return placement;
}
/** the sprite name of a mark's variant, eg "\u0301.raised.right" */
export function getMarkVariantName(mark: string, { level, side }: DisplayMarkPlacement) {
  let name = mark;
  if (level > 0) {
    name += level == 1 ? ".raised" : `.raised${level}`;
  }
  if (side) {
    name += `.${side}`;
  }
  return name;
}
/** how far (px) a mark beside a circumflex is moved from center: its ink starts about where the circumflex ends */
export function getMarkSideOffset(circumflexWidth: number, markWidth: number) {
  return Math.round(circumflexWidth / 2 + markWidth / 2 - markWidth / 8);
}
/** how far (px) a mark beside a circumflex is lifted (like fonts' precomposed ấ ầ ẩ) */
export function getMarkSideLift(markRaise: number) {
  return Math.round(markRaise / 2);
}
