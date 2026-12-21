// Text with sprite sheets: text to lines of sprites (with the text ranges each covers), their layout, runs and metrics

import { DisplaySize } from "./DisplayManager.ts";
import { DisplayManagerInterface } from "./DisplayManagerInterface.ts";
import {
  DisplayContextState,
  isDirectionHorizontal,
  isDirectionPositive,
} from "./DisplayContextState.ts";
import { createLogger } from "../../utils/Logger.ts";
import {
  type DisplayResolvedSpriteOp,
  type DisplaySprite,
  type DisplaySpriteLine,
  type DisplaySpriteLineEntry,
  type DisplaySpriteLines,
  type DisplaySpriteOp,
  type DisplaySpriteSerializedLine,
  type DisplaySpriteSerializedLines,
  type DisplaySpriteSerializedSubLine,
  type DisplaySpriteSheet,
  type DisplaySpriteShiftOp,
  type DisplaySpriteSubLine,
  getSpriteOverhangs,
  isSpriteOp,
  resolveSpriteOp,
} from "./DisplaySpriteSheet.ts";
import {
  type DisplayMarkCluster,
  alefCharacters,
  decomposeCharacter,
  dotlessCharacters,
  getJoinedFormName,
  getJoiningForms,
  getMarkSideLift,
  getMarkSideOffset,
  getMarkVariantName,
  isCombiningMark,
  lamCharacter,
  placeMark,
} from "./font/DisplayCharacters.ts";

const logger = createLogger("DisplayTextLayout", { log: false });
export function textToSprites(
  string: string,
  spriteSheet: DisplaySpriteSheet,
  requireAll = false,
) {
  const sprites: DisplaySprite[] = [];
  let substring = string;
  while (substring.length > 0) {
    let longestSprite: DisplaySprite | undefined;

    spriteSheet.sprites.forEach((sprite) => {
      if (substring.startsWith(sprite.name)) {
        if (!longestSprite || sprite.name.length > longestSprite.name.length) {
          longestSprite = sprite;
        }
      }
    });

    // logger.log("longestSprite", longestSprite);
    if (requireAll) {
      logger.assertWithError(
        longestSprite,
        `couldn't find sprite with name prefixing "${substring}"`,
      );
    }

    if (longestSprite) {
      sprites.push(longestSprite);
      substring = substring.substring(longestSprite!.name.length);
    } else {
      substring = substring.substring(1);
    }
    //logger.log("new substring", substring);
  }

  //logger.log(`string "${string}" to sprites`, sprites);
  return sprites;
}

export function getReferencedSprites(
  sprite: DisplaySprite,
  spriteSheet: DisplaySpriteSheet,
) {
  const sprites: DisplaySprite[] = [];
  sprite.commands
    .filter((command) => command.type == "drawSprite")
    .map((command) => command.spriteIndex)
    .map((spriteIndex) => spriteSheet.sprites[spriteIndex])
    .forEach((_sprite) => {
      if (!sprites.includes(_sprite)) {
        sprites.push(_sprite);
        sprites.push(...getReferencedSprites(_sprite, spriteSheet));
      }
    });
  logger.log("referencedSprites", sprite, sprites);
  return sprites;
}
export function reduceSpriteSheet(
  spriteSheet: DisplaySpriteSheet,
  spriteNames: string | string[],
  requireAll = false,
) {
  const reducedSpriteSheet = Object.assign({}, spriteSheet);
  if (!(spriteNames instanceof Array)) {
    spriteNames = textToSprites(spriteNames, spriteSheet, requireAll).map(
      (sprite) => sprite.name,
    );
  }
  logger.log("reducingSpriteSheet", spriteSheet, spriteNames);
  reducedSpriteSheet.sprites = [];
  spriteSheet.sprites.forEach((sprite) => {
    if (spriteNames.includes(sprite.name)) {
      reducedSpriteSheet.sprites.push(sprite);
      reducedSpriteSheet.sprites.push(
        ...getReferencedSprites(sprite, spriteSheet),
      );
    }
  });
  logger.log("reducedSpriteSheet", reducedSpriteSheet);
  return reducedSpriteSheet;
}

export function textToSpriteLines(
  string: string,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  requireAll = false,
  maxLineBreadth = Infinity,
  separators = [" "],
  /** called for each character no sprite (or base + marks, or joined form) draws */
  onMissingCharacter?: (character: string) => void,
): DisplaySpriteLines {
  return textToSpriteLinesWithRanges(
    string,
    spriteSheets,
    contextState,
    requireAll,
    maxLineBreadth,
    separators,
    onMissingCharacter,
  ).spriteLines;
}

/** the part of the string a sprite line entry came from: string.slice(start, end), like a selection */
export type DisplaySpriteRange = { start: number; end: number };
/** ranges[line][subLine][entry]: the same shape as the sprite lines, each entry's range in the string */
export type DisplaySpriteLinesRanges = DisplaySpriteRange[][][];

/**
 * The original line split into clusters (a character and the combining marks after it), each composed (NFC) on its
 * own: where each cluster starts in the composed line and in the original string. Composing per cluster matches
 * composing the whole line except for rare cases (eg Hangul syllables typed as separate jamo): then the whole line is
 * one cluster
 */
function getComposedLineClusters(line: string, lineStart: number) {
  const composedLine = line.normalize("NFC");
  const clusters: { composedStart: number; start: number; end: number }[] = [];
  let composedStart = 0;
  for (const match of line.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    clusters.push({ composedStart, start: lineStart + match.index!, end: lineStart + match.index! + match[0].length });
    composedStart += match[0].normalize("NFC").length;
  }
  if (composedStart != composedLine.length) {
    return { composedLine, clusters: [{ composedStart: 0, start: lineStart, end: lineStart + line.length }] };
  }
  return { composedLine, clusters };
}

/**
 * textToSpriteLines, and where each sprite line entry came from in the string (by index, like string.slice), eg to
 * highlight part of the text. An accent drawn as its own sprite, a joined form or a kerning op gets the range of the
 * character it belongs to (so a range covers whole characters: "é" as e + ´ is one character)
 */
export function textToSpriteLinesWithRanges(
  string: string,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  requireAll = false,
  maxLineBreadth = Infinity,
  separators = [" "],
  /** called for each character no sprite (or base + marks, or joined form) draws */
  onMissingCharacter?: (character: string) => void,
): { spriteLines: DisplaySpriteLines; ranges: DisplaySpriteLinesRanges } {
  logger.log("textToSpriteLines", string);
  const isSpritesDirectionHorizontal = isDirectionHorizontal(
    contextState.spritesDirection,
  );
  const isSpritesLineDirectionHorizontal = isDirectionHorizontal(
    contextState.spritesLineDirection,
  );
  const areSpritesDirectionsOrthogonal =
    isSpritesDirectionHorizontal != isSpritesLineDirectionHorizontal;

  const lineStrings = string.split("\n");
  let lineBreadth = 0;

  if (isSpritesDirectionHorizontal) {
    maxLineBreadth /= contextState.spriteScaleX;
  } else {
    maxLineBreadth /= contextState.spriteScaleY;
  }

  // each entry is a sprite, or an op placing the combining sprite after it
  const sprites: {
    sprite?: DisplaySprite;
    op?: DisplaySpriteOp;
    spriteSheet: DisplaySpriteSheet;
    range: DisplaySpriteRange;
  }[][] = [];
  /** the range of what's being pushed (set before each push) */
  let range: DisplaySpriteRange = { start: 0, end: 0 };
  let latestSeparatorIndex = -1;
  let latestSeparator: string | undefined;
  let latestSeparatorLineBreadth: number | undefined;
  let latestSeparatorBreadth: number | undefined;
  const spritesLineIndices: number[][] = [];

  const findSprite = (name: string) => {
    for (const spriteSheetName in spriteSheets) {
      const spriteSheet = spriteSheets[spriteSheetName];
      const sprite = spriteSheet.sprites.find((sprite) => sprite.name == name);
      if (sprite) {
        return { sprite, spriteSheet };
      }
    }
    return undefined;
  };
  const findLongestSprite = (substring: string) => {
    let longest: { sprite: DisplaySprite; spriteSheet: DisplaySpriteSheet } | undefined;
    for (const spriteSheetName in spriteSheets) {
      const spriteSheet = spriteSheets[spriteSheetName];
      spriteSheet.sprites.forEach((sprite) => {
        if (
          substring.startsWith(sprite.name) &&
          (!longest || sprite.name.length > longest.sprite.name.length)
        ) {
          longest = { sprite, spriteSheet };
        }
      });
    }
    return longest;
  };

  // the marks drawn so far over the current base
  let cluster: DisplayMarkCluster = { isTall: false, marksAbove: [] };

  /** adds a combining sprite: its variant for where it goes (raised / beside a circumflex), if the sheet has it */
  const pushMark = (i: number, sprite: DisplaySprite, spriteSheet: DisplaySpriteSheet) => {
    const mark = sprite.name;
    const placement = placeMark(cluster, mark, Boolean(sprite.markAbove));
    if (placement.level == 0 && !placement.side) {
      sprites[i].push({ sprite, spriteSheet, range });
      return;
    }
    const variant = findSprite(getMarkVariantName(mark, placement));
    if (variant) {
      sprites[i].push({ ...variant, range });
      return;
    }
    // no variant in the sheets: the plain mark, moved with an attach op (3-5 bytes)
    const markRaise = spriteSheet.metrics?.markRaise ?? 0;
    const circumflex = findSprite("\u0302");
    const along = placement.side
      ? getMarkSideOffset(circumflex?.sprite.width ?? 0, sprite.width) *
        (placement.side == "left" ? -1 : 1)
      : 0;
    const across =
      -placement.level * markRaise - (placement.side ? getMarkSideLift(markRaise) : 0);
    if (along != 0 || across != 0) {
      sprites[i].push({ op: { attach: { along, across } }, spriteSheet, range });
    }
    sprites[i].push({ sprite, spriteSheet, range });
  };

  // kerning (sheets made with `kerning: true`): the previous sprite, and the kerning so far on this line, so
  // fractions add up instead of being rounded away pair by pair
  let previousSprite: { sprite: DisplaySprite; spriteSheet: DisplaySpriteSheet } | undefined;
  let lineKerning = 0;
  let lineKerningApplied = 0;
  const getKerning = (sprite: DisplaySprite) => {
    if (!previousSprite) {
      return 0;
    }
    const value =
      previousSprite.spriteSheet.kerning?.[previousSprite.sprite.name]?.[sprite.name] ?? 0;
    if (value == 0) {
      return 0;
    }
    lineKerning += value;
    const kerning = Math.round(lineKerning) - lineKerningApplied;
    lineKerningApplied += kerning;
    return kerning;
  };
  const resetKerning = () => {
    previousSprite = undefined;
    lineKerning = 0;
    lineKerningApplied = 0;
  };

  /** adds a sprite that takes up room (wrapping the line if needed) */
  const pushSprite = (i: number, sprite: DisplaySprite, spriteSheet: DisplaySpriteSheet) => {
    cluster = { isTall: Boolean(sprite.tall), marksAbove: [] };

    const isSeparator =
      separators.length > 0 ? separators.includes(sprite.name) : true;

    // a shift op pulling it toward (or away from) the previous sprite
    const kerning = getKerning(sprite);
    previousSprite = { sprite, spriteSheet };
    if (kerning != 0) {
      sprites[i].push({ op: { shift: kerning }, spriteSheet, range });
    }
    sprites[i].push({ sprite, spriteSheet, range });

    let newLineBreadth = lineBreadth + kerning;
    // (its advance: overhangs overlap the sprites next to it)
    const overhangs = getSpriteOverhangs(sprite, contextState);
    const spriteBreadth = isSpritesDirectionHorizontal
      ? sprite.width - overhangs.before - overhangs.after
      : sprite.height;
    newLineBreadth += spriteBreadth;
    newLineBreadth += contextState.spritesSpacing;
    if (newLineBreadth >= maxLineBreadth) {
      if (isSeparator) {
        if (sprite.name.trim().length == 0) {
          sprites[i].pop();
        }
        spritesLineIndices[i].push(sprites[i].length);
        lineBreadth = 0;
      } else {
        if (latestSeparatorIndex != -1) {
          if (latestSeparator!.trim().length == 0) {
            sprites[i].splice(latestSeparatorIndex, 1);
            lineBreadth -= latestSeparatorBreadth!;
          }
          spritesLineIndices[i].push(latestSeparatorIndex);
          lineBreadth = newLineBreadth - latestSeparatorLineBreadth!;
        } else {
          if (kerning != 0) {
            // it starts the next line: no kerning against the previous line's last sprite
            sprites[i].splice(sprites[i].length - 2, 1);
          }
          spritesLineIndices[i].push(sprites[i].length - 1);
          lineBreadth = 0;
        }
      }
      resetKerning();
      previousSprite = { sprite, spriteSheet };
      latestSeparatorIndex = -1;
      latestSeparator = undefined;
    } else {
      lineBreadth = newLineBreadth;

      if (isSeparator) {
        latestSeparator = sprite.name;
        latestSeparatorIndex = sprites[i].length - 1;
        latestSeparatorLineBreadth = lineBreadth;
        latestSeparatorBreadth = spriteBreadth;
      }
    }
  };

  let lineStart = 0;
  lineStrings.forEach((lineString) => {
    const { composedLine, clusters } = getComposedLineClusters(lineString, lineStart);
    lineStart += lineString.length + 1; // (the "\n")
    /** the original string's range for composedLine's [from, to) (whole clusters) */
    const setRange = (from: number, to: number) => {
      let first = clusters[0];
      let last = clusters[0];
      for (const cluster of clusters) {
        if (cluster.composedStart <= from) first = cluster;
        if (cluster.composedStart < to) last = cluster;
      }
      range = first ? { start: first.start, end: last.end } : { start: lineStart, end: lineStart };
    };
    sprites.push([]);
    spritesLineIndices.push([]);
    const i = sprites.length - 1;
    if (areSpritesDirectionsOrthogonal) {
      lineBreadth = 0;
    } else {
      lineBreadth += contextState.spritesLineSpacing;
    }
    cluster = { isTall: false, marksAbove: [] };
    resetKerning();

    // composed (NFC), so precomposed sprites match whichever way the text was typed
    const composedLineString = composedLine;
    // joined forms (Arabic script), by index in composedLineString
    const joiningForms = getJoiningForms(composedLineString);
    let lineSubstring = composedLineString;
    while (lineSubstring.length > 0) {
      const index = composedLineString.length - lineSubstring.length;
      const form = joiningForms.get(index);
      if (form) {
        // lam + alef: one ligature sprite, joined to the previous letter or not (vowel marks on the lam, between
        // them, go over the ligature)
        if (lineSubstring[0] == lamCharacter) {
          let alefIndex = 1;
          while (alefIndex < lineSubstring.length && isCombiningMark(lineSubstring[alefIndex])) {
            alefIndex++;
          }
          const alef = lineSubstring[alefIndex];
          if (alefCharacters.includes(alef)) {
            setRange(index, index + alefIndex + 1);
            const joinsPrevious = form == "fina" || form == "medi";
            const ligature =
              findSprite(getJoinedFormName(lamCharacter + alef, joinsPrevious ? "fina" : "isol")) ??
              findSprite(lamCharacter + alef);
            const marks = Array.from(lineSubstring.substring(1, alefIndex)).map(findSprite);
            if (ligature && marks.every((mark) => mark?.sprite.combining)) {
              pushSprite(i, ligature.sprite, ligature.spriteSheet);
              marks.forEach((mark) => pushMark(i, mark!.sprite, mark!.spriteSheet));
              lineSubstring = lineSubstring.substring(alefIndex + 1);
              continue;
            }
          }
        }
        // the letter's joined form (sheets made with joining), else its isolated sprite below
        const joined =
          form != "isol" ? findSprite(getJoinedFormName(lineSubstring[0], form)) : undefined;
        if (joined) {
          setRange(index, index + 1);
          pushSprite(i, joined.sprite, joined.spriteSheet);
          lineSubstring = lineSubstring.substring(1);
          continue;
        }
      }

      const longest = findLongestSprite(lineSubstring);
      if (longest) {
        // (a mark belongs to the character before it)
        setRange(longest.sprite.combining ? Math.max(0, index - 1) : index, index + longest.sprite.name.length);
        if (longest.sprite.combining) {
          pushMark(i, longest.sprite, longest.spriteSheet);
        } else {
          pushSprite(i, longest.sprite, longest.spriteSheet);
        }
        lineSubstring = lineSubstring.substring(longest.sprite.name.length);
        continue;
      }

      // no sprite for it: try its base + combining marks (diacritics "decomposed" sheets)
      const character = Array.from(lineSubstring)[0];
      const decomposed = decomposeCharacter(character);
      if (decomposed) {
        const marks = decomposed.marks.map(findSprite);
        let base = findSprite(decomposed.base);
        const dotless = dotlessCharacters[decomposed.base];
        if (dotless && marks.some((mark) => mark?.sprite.markAbove)) {
          base = findSprite(dotless) ?? base;
        }
        if (base && marks.every((mark) => mark?.sprite.combining)) {
          setRange(index, index + character.length);
          pushSprite(i, base.sprite, base.spriteSheet);
          if (base.sprite.name == dotless) {
            // dotless letters are x-height: marks above it aren't raised
            cluster.isTall = false;
          }
          marks.forEach((mark) => pushMark(i, mark!.sprite, mark!.spriteSheet));
          lineSubstring = lineSubstring.substring(character.length);
          continue;
        }
      }

      if (requireAll) {
        logger.assertWithError(
          false,
          `couldn't find sprite with name prefixing "${lineSubstring}"`,
        );
      }
      onMissingCharacter?.(character);
      lineSubstring = lineSubstring.substring(character.length);
    }
  });

  const spriteLines: DisplaySpriteLine[] = [];
  const ranges: DisplaySpriteLinesRanges = [];
  sprites.forEach((_sprites, i) => {
    let spriteLine: DisplaySpriteLine = [];
    let lineRanges: DisplaySpriteRange[][] = [];
    spriteLines.push(spriteLine);
    ranges.push(lineRanges);

    let spriteSubLine: DisplaySpriteSubLine | undefined;
    let subLineRanges: DisplaySpriteRange[] = [];

    _sprites.forEach(({ sprite, op, spriteSheet, range }, index) => {
      if (spritesLineIndices[i].includes(index)) {
        spriteLine = [];
        lineRanges = [];
        spriteLines.push(spriteLine);
        ranges.push(lineRanges);
        spriteSubLine = undefined;
      }

      if (!spriteSubLine || spriteSubLine.spriteSheetName != spriteSheet.name) {
        spriteSubLine = {
          spriteSheetName: spriteSheet.name,
          spriteNames: [],
        };
        subLineRanges = [];
        spriteLine.push(spriteSubLine);
        lineRanges.push(subLineRanges);
      }
      spriteSubLine.spriteNames.push(op ?? sprite!.name);
      subLineRanges.push(range);
    });
  });
  logger.log(`spriteLines for "${string}"`, spriteLines);
  return { spriteLines, ranges };
}

/**
 * The characters in `text` these sprite sheets can't draw (each once, in order), eg to make a small sheet with
 * just those, next to a sheet with a whole alphabet. Accented letters count as covered when their letter and accents
 * are (diacritics "decomposed"), and invisible characters (zero-width joiners...) are never missing
 * @example
 * const missing = getMissingSpriteCharacters("Hello 你好", { english: englishSheet }); // "你好"
 */
export function getMissingSpriteCharacters(
  text: string,
  spriteSheets: Record<string, DisplaySpriteSheet> | DisplaySpriteSheet[],
) {
  const sheets = Array.isArray(spriteSheets)
    ? Object.fromEntries(spriteSheets.map((sheet) => [sheet.name, sheet]))
    : spriteSheets;
  const missing = new Set<string>();
  // only which sprites match matters here, not where they go
  const contextState = {
    spritesDirection: "right",
    spritesLineDirection: "down",
    spritesSpacing: 0,
    spritesLineSpacing: 0,
    spriteScaleX: 1,
    spriteScaleY: 1,
  } as DisplayContextState;
  textToSpriteLines(text, sheets, contextState, false, Infinity, [" "], (character) => {
    if (!/^\p{Cf}$/u.test(character)) {
      missing.add(character);
    }
  });
  return [...missing].join("");
}

export function assertValidSpriteLines(
  displayManager: DisplayManagerInterface,
  spriteLines: DisplaySpriteLines,
) {
  spriteLines.forEach((spriteLine) => {
    spriteLine.forEach((spriteSubLine) => {
      const { spriteSheetName, spriteNames } = spriteSubLine;
      displayManager.assertLoadedSpriteSheet(spriteSheetName);
      const spriteSheet = displayManager.spriteSheets[spriteSheetName];
      spriteNames.forEach((spriteName) => {
        if (isSpriteOp(spriteName)) {
          return;
        }
        const sprite = spriteSheet.sprites.find(
          (sprite) => sprite.name == spriteName,
        );
        logger.assertWithError(
          sprite,
          `no sprite with name "${spriteName}" found in spriteSheet "${spriteSheetName}"`,
        );
      });
    });
  });
}

/** a sprite, or a positioning op */
export type DisplayExpandedSpriteLineEntry = DisplaySprite | DisplaySpriteOp;

export type DisplaySpritePlacement = {
  sprite: DisplaySprite;
  /** position of the sprite's start edge along the line, from the line's start (unscaled sprite pixels) */
  along: number;
  /** offset toward the next line (from shift/attach ops) */
  across: number;
  /** drawn over the previous sprite (combining sprite or attach op) */
  isOverlay: boolean;
  /**
   * overlaps the previous sprite (their overhangs): drawn with bitmap 0 values transparent, like an overlay, so it
   * doesn't erase the previous sprite's overhang
   */
  overlapsPrevious?: boolean;
};
/**
 * lays out one sprite line the same way the firmware does:
 * - sprites advance by their breadth + spritesSpacing, less their overhang: a sprite after another overlaps it by
 *   the previous sprite's overhang after it plus its own overhang before it (see DisplaySprite.overhangLeft), so
 *   glyphs advance like canvas text. The first sprite of a line starts at the line's start
 * - shift ops move the cursor (along) or the rest of the line (across)
 * - combining sprites, and the sprite after an attach op, are centered over the previous
 *   non-overlay sprite without advancing (so several can stack on one base)
 */
export function layoutExpandedSpriteLine(
  entries: DisplayExpandedSpriteLineEntry[],
  contextState: DisplayContextState,
) {
  const isSpritesDirectionHorizontal = isDirectionHorizontal(
    contextState.spritesDirection,
  );
  const placements: DisplaySpritePlacement[] = [];

  let cursor = 0;
  let acrossShift = 0;
  let previous: { along: number; size: number; after: number } | undefined;
  let pendingAttach: DisplayResolvedSpriteOp | undefined;

  entries.forEach((entry) => {
    if (isSpriteOp(entry)) {
      const op = resolveSpriteOp(entry);
      if (op.attach) {
        pendingAttach = op;
      } else {
        cursor += op.along;
        acrossShift += op.across;
      }
      return;
    }
    const sprite = entry;
    const size = isSpritesDirectionHorizontal ? sprite.width : sprite.height;
    const isOverlay = Boolean(sprite.combining) || pendingAttach != undefined;
    if (isOverlay) {
      const baseAlong = previous ? previous.along : cursor;
      const baseSize = previous ? previous.size : 0;
      placements.push({
        sprite,
        // integer division, matching the firmware
        along:
          baseAlong +
          Math.trunc((baseSize - size) / 2) +
          (pendingAttach?.along ?? 0),
        across: acrossShift + (pendingAttach?.across ?? 0),
        isOverlay,
      });
      pendingAttach = undefined;
      return;
    }
    const { before, after } = getSpriteOverhangs(sprite, contextState);
    const overlap = previous ? previous.after + before : 0;
    cursor -= overlap;
    placements.push({ sprite, along: cursor, across: acrossShift, isOverlay, overlapsPrevious: overlap > 0 });
    previous = { along: cursor, size, after };
    cursor += size + contextState.spritesSpacing;
  });
  const breadth = cursor - contextState.spritesSpacing;
  return { placements, breadth };
}

export function getExpandedSpriteLines(
  spriteLines: DisplaySpriteLines,
  spriteSheets: Record<string, DisplaySpriteSheet>,
) {
  const expandedSpritesLines: DisplayExpandedSpriteLineEntry[][] = [];

  spriteLines.forEach((spriteLine) => {
    const _spritesLine: DisplayExpandedSpriteLineEntry[] = [];

    spriteLine.forEach(({ spriteSheetName, spriteNames }) => {
      const spriteSheet = spriteSheets[spriteSheetName];
      logger.assertWithError(
        spriteSheet,
        `no spriteSheet found with name "${spriteSheetName}"`,
      );

      spriteNames.forEach((spriteName) => {
        if (isSpriteOp(spriteName)) {
          _spritesLine.push(spriteName);
          return;
        }
        const sprite = spriteSheet.sprites.find(
          (sprite) => sprite.name == spriteName,
        )!;
        logger.assertWithError(
          sprite,
          `no sprite found with name "${spriteName} in "${spriteSheetName}" spriteSheet`,
        );
        _spritesLine.push(sprite);
      });
    });
    expandedSpritesLines.push(_spritesLine);
  });
  return expandedSpritesLines;
}

/** a rectangle a range of the text covers on one line, in the text block's own coordinates */
export type DisplaySpriteRangeRect = {
  /** which line (of the sprite lines, so wrapped lines count) */
  line: number;
  /** its top-left corner, from the text block's center (unscaled sprite pixels, like a sprite's commands) */
  x: number;
  y: number;
  width: number;
  height: number;
};

/** one entry of a sprite line, with what it came from and where it's drawn */
type DisplaySpriteLineLayoutEntry = {
  spriteSheetName: string;
  entry: DisplaySpriteLineEntry;
  range?: DisplaySpriteRange;
  /** sprites only (ops are placed by the sprites they move) */
  placement?: DisplaySpritePlacement;
};

/**
 * Lays out sprite lines as drawSprites does (see #drawSpritesToCanvas), keeping each entry's range: for each line,
 * its entries, and a function giving the rectangle a span along it covers (in the text block's own coordinates: from
 * its center, unscaled)
 */
function layoutSpriteLinesWithRanges(
  spriteLines: DisplaySpriteLines,
  ranges: DisplaySpriteLinesRanges,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
) {
  const { expandedSpritesLines, lineBreadths, localSize } = getSpriteLinesMetrics(
    spriteLines,
    spriteSheets,
    contextState,
  );
  const isSpritesDirectionHorizontal = isDirectionHorizontal(contextState.spritesDirection);
  const isSpritesLineDirectionHorizontal = isDirectionHorizontal(contextState.spritesLineDirection);
  const areSpritesDirectionsOrthogonal = isSpritesDirectionHorizontal != isSpritesLineDirectionHorizontal;
  const spritesBreadthSign = isDirectionPositive(contextState.spritesDirection) ? 1 : -1;
  const spritesDepthSign = isDirectionPositive(contextState.spritesLineDirection) ? 1 : -1;
  const breadthSizeKey = isSpritesDirectionHorizontal ? "width" : "height";

  // where lines start: from the block's center
  const halfSizeAlong = (direction: string) =>
    direction == "right" ? -localSize.width / 2
    : direction == "left" ? localSize.width / 2
    : direction == "up" ? localSize.height / 2
    : -localSize.height / 2;
  const spritesBreadthStart = halfSizeAlong(contextState.spritesDirection);
  let breadth = spritesBreadthStart;
  let depth = areSpritesDirectionsOrthogonal
    ? halfSizeAlong(contextState.spritesLineDirection)
    : isSpritesDirectionHorizontal
      ? -localSize.height / 2
      : -localSize.width / 2;

  const lines = expandedSpritesLines.map((expandedEntries, lineIndex) => {
    if (areSpritesDirectionsOrthogonal) {
      const free = localSize[breadthSizeKey] - lineBreadths[lineIndex];
      const alignmentOffset =
        contextState.spritesLineAlignment == "center" ? free / 2
        : contextState.spritesLineAlignment == "end" ? free
        : 0;
      breadth = spritesBreadthStart + spritesBreadthSign * alignmentOffset;
    }
    const lineStart = breadth;
    const lineDepth = depth;
    const { placements, breadth: lineBreadth } = layoutExpandedSpriteLine(expandedEntries, contextState);

    // the line's entries in order (as getExpandedSpriteLines flattens them), with their ranges and placements
    const entries: DisplaySpriteLineLayoutEntry[] = [];
    let placementIndex = 0;
    spriteLines[lineIndex].forEach(({ spriteSheetName, spriteNames }, subLineIndex) => {
      spriteNames.forEach((entry, entryIndex) => {
        entries.push({
          spriteSheetName,
          entry,
          range: ranges[lineIndex]?.[subLineIndex]?.[entryIndex],
          placement: isSpriteOp(entry) ? undefined : placements[placementIndex++],
        });
      });
    });

    /** the rectangle from `from` to `to` along this line (sprite pixels from its start), the line's height across */
    const getRect = (from: number, to: number): DisplaySpriteRangeRect => {
      const along1 = lineStart + spritesBreadthSign * from;
      const along2 = lineStart + spritesBreadthSign * to;
      const across1 = lineDepth;
      const across2 = lineDepth + spritesDepthSign * contextState.spritesLineHeight;
      const [x1, x2, y1, y2] = isSpritesDirectionHorizontal
        ? [along1, along2, across1, across2]
        : [across1, across2, along1, along2];
      return {
        line: lineIndex,
        x: Math.min(x1, x2),
        y: Math.min(y1, y2),
        width: Math.abs(x2 - x1),
        height: Math.abs(y2 - y1),
      };
    };

    // the next line
    if (areSpritesDirectionsOrthogonal) {
      depth += spritesDepthSign * (contextState.spritesLineHeight + contextState.spritesLineSpacing);
    } else {
      // (lines continue along the same axis)
      breadth = lineStart + spritesBreadthSign * lineBreadth + spritesDepthSign * contextState.spritesLineSpacing;
    }
    return { entries, getRect, breadth: lineBreadths[lineIndex] };
  });
  return { lines, localSize, areSpritesDirectionsOrthogonal };
}

/** how far along its line a set of entries reaches: from the first sprite's start to the last one's end */
function getEntriesSpan(entries: DisplaySpriteLineLayoutEntry[], isSpritesDirectionHorizontal: boolean) {
  let from = Infinity;
  let to = -Infinity;
  for (const { placement } of entries) {
    if (!placement) continue;
    const size = isSpritesDirectionHorizontal ? placement.sprite.width : placement.sprite.height;
    from = Math.min(from, placement.along);
    to = Math.max(to, placement.along + size);
  }
  return to > from ? { from, to } : undefined;
}

/** whether an entry's range overlaps a range (any part of the character: a range covers whole characters) */
function isInRange(entryRange: DisplaySpriteRange | undefined, range: DisplaySpriteRange) {
  return entryRange != undefined && entryRange.start < range.end && entryRange.end > range.start;
}

/**
 * The rectangles a range of the string covers, one per line it's on: from its first character's start to its last
 * character's end along the line, and the line's height across it. In the text block's own coordinates: from its
 * center, unscaled (as drawn inside a sprite the size of the block), laid out like drawSprites (alignment, direction,
 * spacing, kerning). Ranges are by string index, from textToSpriteLinesWithRanges
 * @example
 * const { spriteLines, ranges } = textToSpriteLinesWithRanges(text, sheets, state);
 * const { rects, localSize } = getSpriteLinesRangeRects(spriteLines, ranges, sheets, state, { start: 4, end: 9 });
 */
export function getSpriteLinesRangeRects(
  spriteLines: DisplaySpriteLines,
  ranges: DisplaySpriteLinesRanges,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  range: DisplaySpriteRange,
) {
  const { lines, localSize } = layoutSpriteLinesWithRanges(spriteLines, ranges, spriteSheets, contextState);
  const isSpritesDirectionHorizontal = isDirectionHorizontal(contextState.spritesDirection);
  const rects: DisplaySpriteRangeRect[] = [];
  lines.forEach(({ entries, getRect }) => {
    const span = getEntriesSpan(
      entries.filter((entry) => isInRange(entry.range, range)),
      isSpritesDirectionHorizontal,
    );
    if (span) rects.push(getRect(span.from, span.to));
  });
  return { rects, localSize };
}

/** a run of a line's sprites drawn the same way (eg the highlighted part), and the rectangle it covers */
export type DisplaySpriteLineRun<Key> = {
  key: Key;
  /** the run as a one-line sprite lines (kerning before its first sprite left out: its position has it) */
  spriteLine: DisplaySpriteLine;
  rect: DisplaySpriteRangeRect;
  /** the line it's on */
  line: number;
  /** where its first sprite starts along the line, from the line's start (before line alignment) */
  along: number;
  /** the line's across offset (from shift ops) at its first sprite */
  across: number;
};

/**
 * Splits each line into runs of consecutive sprites with the same key (getKey gets each entry's range), in the text
 * block's own coordinates, eg to draw the highlighted part of a line differently. Ops go with the sprite they move
 */
export function getSpriteLinesRuns<Key>(
  spriteLines: DisplaySpriteLines,
  ranges: DisplaySpriteLinesRanges,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  getKey: (range: DisplaySpriteRange | undefined) => Key,
) {
  const { lines, localSize, areSpritesDirectionsOrthogonal } = layoutSpriteLinesWithRanges(
    spriteLines,
    ranges,
    spriteSheets,
    contextState,
  );
  const isSpritesDirectionHorizontal = isDirectionHorizontal(contextState.spritesDirection);
  const runs: DisplaySpriteLineRun<Key>[] = [];
  lines.forEach(({ entries, getRect }, lineIndex) => {
    let current: { key: Key; entries: DisplaySpriteLineLayoutEntry[] } | undefined;
    const endRun = () => {
      if (!current) return;
      const span = getEntriesSpan(current.entries, isSpritesDirectionHorizontal);
      if (span) {
        // a shift op before the run's first sprite is already in its position
        let entriesToDraw = current.entries;
        while (entriesToDraw.length && isSpriteOp(entriesToDraw[0].entry) && "shift" in entriesToDraw[0].entry) {
          entriesToDraw = entriesToDraw.slice(1);
        }
        const spriteLine: DisplaySpriteLine = [];
        for (const { spriteSheetName, entry } of entriesToDraw) {
          const subLine = spriteLine.at(-1);
          if (subLine && subLine.spriteSheetName == spriteSheetName) {
            subLine.spriteNames.push(entry);
          } else {
            spriteLine.push({ spriteSheetName, spriteNames: [entry] });
          }
        }
        const first = entriesToDraw.find(({ placement }) => placement && !placement.isOverlay)?.placement;
        runs.push({
          key: current.key,
          spriteLine,
          rect: getRect(span.from, span.to),
          line: lineIndex,
          along: first?.along ?? span.from,
          across: first?.across ?? 0,
        });
      }
      current = undefined;
    };
    entries.forEach((entry) => {
      const key = getKey(entry.range);
      if (!current || current.key !== key) {
        endRun();
        current = { key, entries: [] };
      }
      current.entries.push(entry);
    });
    endRun();
  });
  return {
    runs,
    localSize,
    areSpritesDirectionsOrthogonal,
    lineBreadths: lines.map(({ breadth }) => breadth),
  };
}

/**
 * The runs (getSpriteLinesRuns) with the same key as one sprite lines each, so each key is one drawSprites: each run
 * is moved to where it was with a shift op (along to its start, and across to the line's across offset there).
 * Drawn at the text block's top-left corner (horizontal/vertical alignment "start"), with the same layout state, each
 * sprite lands where drawing the whole text puts it. With `padLines`, every line is there and as long as the text's
 * (a shift op at its end), so the block is the same size and lines align the same (needed unless the sprites go right,
 * lines go down and line alignment is "start"); without it, the empty lines before and after are left out and
 * `firstLine` says which line the sprite lines start at
 */
export function mergeSpriteLineRunsByKey<Key>(
  runs: DisplaySpriteLineRun<Key>[],
  lineBreadths: number[],
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  padLines: boolean,
) {
  const { spritesSpacing } = contextState;
  // lastAfter: the overhang after the line's last sprite so far, which the layout overlaps with the next sprite
  type MergedLine = { spriteLine: DisplaySpriteLine; cursor: number; across: number; lastAfter?: number };
  const byKey = new Map<Key, MergedLine[]>();
  const pushEntry = (spriteLine: DisplaySpriteLine, spriteSheetName: string, entry: DisplaySpriteLineEntry) => {
    const subLine = spriteLine.at(-1);
    if (subLine && subLine.spriteSheetName == spriteSheetName) {
      subLine.spriteNames.push(entry);
    } else {
      spriteLine.push({ spriteSheetName, spriteNames: [entry] });
    }
  };
  // (an op goes in a sub-line: a line with only padding uses a sheet the runs use)
  const defaultSheetName = runs.find(({ spriteLine }) => spriteLine.length > 0)?.spriteLine[0].spriteSheetName;
  const shiftOp = (along: number, across: number): DisplaySpriteShiftOp =>
    across == 0 ? { shift: along } : { shift: { along, across } };

  runs.forEach((run) => {
    let lines = byKey.get(run.key);
    if (!lines) {
      lines = lineBreadths.map(() => ({ spriteLine: [], cursor: 0, across: 0 }));
      byKey.set(run.key, lines);
    }
    const line = lines[run.line];
    const firstSheetName = run.spriteLine[0]?.spriteSheetName;
    if (!firstSheetName) return;
    const expanded = getExpandedSpriteLines([run.spriteLine], spriteSheets)[0];
    // (the sprites that advance: not combining ones, nor the sprite after an attach op)
    const runSprites: DisplaySprite[] = [];
    let isAttachPending = false;
    expanded.forEach((entry) => {
      if (isSpriteOp(entry)) {
        if (resolveSpriteOp(entry).attach) isAttachPending = true;
      } else {
        if (!entry.combining && !isAttachPending) runSprites.push(entry);
        isAttachPending = false;
      }
    });
    // to the run's start (the layout overlaps its first sprite with the line's previous one: undone here, since
    // that sprite isn't its neighbor in the text)
    const overlap =
      line.lastAfter != undefined && runSprites[0]
        ? line.lastAfter + getSpriteOverhangs(runSprites[0], contextState).before
        : 0;
    const along = run.along - line.cursor + overlap;
    const across = run.across - line.across;
    if (along != 0 || across != 0) {
      pushEntry(line.spriteLine, firstSheetName, shiftOp(along, across));
    }
    run.spriteLine.forEach(({ spriteSheetName, spriteNames }) =>
      spriteNames.forEach((entry) => pushEntry(line.spriteLine, spriteSheetName, entry)),
    );
    // where the cursor is after it (as drawn alone from its start), and the across offset its ops added
    line.cursor = run.along + layoutExpandedSpriteLine(expanded, contextState).breadth + spritesSpacing;
    const lastSprite = runSprites.at(-1);
    if (lastSprite) line.lastAfter = getSpriteOverhangs(lastSprite, contextState).after;
    line.across = run.across;
    expanded.forEach((entry) => {
      if (isSpriteOp(entry)) {
        const op = resolveSpriteOp(entry);
        if (!op.attach) line.across += op.across;
      }
    });
  });

  const merged = new Map<Key, { spriteLines: DisplaySpriteLines; firstLine: number }>();
  byKey.forEach((lines, key) => {
    if (padLines) {
      lines.forEach((line, lineIndex) => {
        // as long as the text's line: breadth = cursor - spacing
        const along = lineBreadths[lineIndex] + spritesSpacing - line.cursor;
        if (along != 0) {
          const sheetName = line.spriteLine.at(-1)?.spriteSheetName ?? defaultSheetName!;
          pushEntry(line.spriteLine, sheetName, shiftOp(along, 0));
        }
      });
      merged.set(key, { spriteLines: lines.map(({ spriteLine }) => spriteLine), firstLine: 0 });
    } else {
      const firstLine = lines.findIndex(({ spriteLine }) => spriteLine.length > 0);
      let lastLine = lines.length - 1;
      while (lastLine > firstLine && lines[lastLine].spriteLine.length == 0) lastLine--;
      merged.set(key, {
        spriteLines: lines.slice(firstLine, lastLine + 1).map(({ spriteLine }) => spriteLine),
        firstLine,
      });
    }
  });
  return merged;
}

export function getExpandedSpriteLinesSize(
  expandedSpritesLines: DisplayExpandedSpriteLineEntry[][],
  contextState: DisplayContextState,
) {
  const localSize = { width: 0, height: 0 };

  const isSpritesDirectionHorizontal = isDirectionHorizontal(
    contextState.spritesDirection,
  );
  const isSpritesLineDirectionHorizontal = isDirectionHorizontal(
    contextState.spritesLineDirection,
  );

  const areSpritesDirectionsOrthogonal =
    isSpritesDirectionHorizontal != isSpritesLineDirectionHorizontal;

  const breadthSizeKey = isSpritesDirectionHorizontal ? "width" : "height";
  const depthSizeKey = isSpritesLineDirectionHorizontal ? "width" : "height";

  if (!areSpritesDirectionsOrthogonal) {
    if (isSpritesDirectionHorizontal) {
      localSize.height += contextState.spritesLineHeight;
    } else {
      localSize.width += contextState.spritesLineHeight;
    }
  }

  const lineBreadths: number[] = [];

  expandedSpritesLines.forEach((expandedSpriteLine, lineIndex) => {
    const spritesLineBreadth = layoutExpandedSpriteLine(
      expandedSpriteLine,
      contextState,
    ).breadth;

    if (areSpritesDirectionsOrthogonal) {
      localSize[breadthSizeKey] = Math.max(
        localSize[breadthSizeKey],
        spritesLineBreadth,
      );

      localSize[depthSizeKey] += contextState.spritesLineHeight;
    } else {
      localSize[breadthSizeKey] += spritesLineBreadth;
    }

    localSize[depthSizeKey] += contextState.spritesLineSpacing;

    // logger.log({
    //   lineIndex,
    //   spritesBreadth: spritesSize[breadthSizeKey],
    //   spritesDepth: spritesSize[depthSizeKey],
    // });

    lineBreadths.push(spritesLineBreadth);
  });
  localSize[depthSizeKey] -= contextState.spritesLineSpacing;

  // logger.log({
  //   spritesWidth: spritesSize.width,
  //   spritesHeight: spritesSize.height,
  // });

  const spritesScaledWidth =
    localSize.width * Math.abs(contextState.spriteScaleX);
  const spritesScaledHeight =
    localSize.height * Math.abs(contextState.spriteScaleY);

  const size: DisplaySize = {
    width: spritesScaledWidth,
    height: spritesScaledHeight,
  };

  // logger.log("localSize", localSize);
  // logger.log("size", size);
  // logger.log("lineBreadths", lineBreadths);

  return { localSize, size, lineBreadths };
}

/**
 * The line height drawSprites uses when spritesLineHeight is 0 (the default): the tallest font line height of the
 * sheets drawn from (their metrics), or for other sheets the deepest sprite drawn (its height when lines go up or
 * down, its width when they go left or right)
 */
export function getSpriteLinesLineHeight(
  spriteLines: DisplaySpriteLines,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
) {
  const areLinesVertical = contextState.spritesLineDirection == "up" || contextState.spritesLineDirection == "down";
  let lineHeight = 0;
  for (const line of spriteLines) {
    for (const { spriteSheetName, spriteNames } of line) {
      const spriteSheet = spriteSheets[spriteSheetName];
      if (!spriteSheet) continue;
      if (spriteSheet.metrics && areLinesVertical) {
        lineHeight = Math.max(lineHeight, spriteSheet.metrics.lineHeight);
        continue;
      }
      for (const spriteName of spriteNames) {
        if (typeof spriteName != "string") continue;
        const sprite = spriteSheet.sprites.find((sprite) => sprite.name == spriteName);
        if (sprite) lineHeight = Math.max(lineHeight, areLinesVertical ? sprite.height : sprite.width);
      }
    }
  }
  return Math.round(lineHeight);
}

export function getSpriteLinesMetrics(
  spriteLines: DisplaySpriteLines,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
) {
  const expandedSpritesLines = getExpandedSpriteLines(
    spriteLines,
    spriteSheets,
  );
  return {
    expandedSpritesLines,
    numberOfLines: expandedSpritesLines.length,
    ...getExpandedSpriteLinesSize(expandedSpritesLines, contextState),
  };
}

export type DisplaySpriteLinesMetrics = {
  localSize: DisplaySize;
  size: DisplaySize;
  lineBreadths: number[];
  expandedSpritesLines: DisplayExpandedSpriteLineEntry[][];
  numberOfLines: number;
};
export function textToSpriteLinesMetrics(
  string: string,
  spriteSheets: Record<string, DisplaySpriteSheet>,
  contextState: DisplayContextState,
  requireAll?: boolean,
  maxLineBreadth?: number,
  separators?: string[],
): DisplaySpriteLinesMetrics {
  return getSpriteLinesMetrics(
    textToSpriteLines(
      string,
      spriteSheets,
      contextState,
      requireAll,
      maxLineBreadth,
      separators,
    ),
    spriteSheets,
    contextState,
  );
}

export function spriteLinesToSerializedLines(
  displayManager: DisplayManagerInterface,
  spriteLines: DisplaySpriteLines,
) {
  const spriteSerializedLines: DisplaySpriteSerializedLines = [];
  spriteLines.forEach((spriteLine) => {
    const serializedLine: DisplaySpriteSerializedLine = [];
    spriteLine.forEach((spriteSubLine) => {
      displayManager.assertLoadedSpriteSheet(spriteSubLine.spriteSheetName);
      const spriteSheet =
        displayManager.spriteSheets[spriteSubLine.spriteSheetName];
      const spriteSheetIndex =
        displayManager.spriteSheetIndices[spriteSheet.name];
      const serializedSubLine: DisplaySpriteSerializedSubLine = {
        spriteSheetIndex,
        spriteIndices: [],
      };
      spriteSubLine.spriteNames.forEach((spriteName) => {
        if (isSpriteOp(spriteName)) {
          const { attach, along, across } = resolveSpriteOp(spriteName);
          if (attach || along != 0 || across != 0) {
            serializedSubLine.spriteIndices.push(spriteName); // (no-op shifts aren't sent)
          }
          return;
        }
        let spriteIndex = spriteSheet.sprites.findIndex(
          (sprite) => sprite.name == spriteName,
        );
        logger.assertWithError(
          spriteIndex != -1,
          `sprite "${spriteName}" not found`,
        );
        spriteIndex = spriteIndex!;
        serializedSubLine.spriteIndices.push(spriteIndex);
      });
      serializedLine.push(serializedSubLine);
    });
    spriteSerializedLines.push(serializedLine);
  });
  logger.log("spriteSerializedLines", spriteSerializedLines);
  return spriteSerializedLines;
}
