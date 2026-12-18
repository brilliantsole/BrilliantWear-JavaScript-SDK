export declare const DisplaySegmentCaps: readonly ["flat", "round"];
export type DisplaySegmentCap = (typeof DisplaySegmentCaps)[number];
/**
 * How polygons and closed paths decide what's inside (named like canvas's fill rules). "evenodd": inside where an odd
 * number of edges are crossed getting there, so where a shape overlaps itself is a hole. "nonzero": inside unless the
 * edges crossed (counted by direction) cancel out, so overlaps stay filled, as in fonts and canvas's default
 */
export declare const DisplayFillRules: readonly ["evenodd", "nonzero"];
export type DisplayFillRule = (typeof DisplayFillRules)[number];
export declare const DisplayAlignments: readonly ["start", "center", "end"];
export type DisplayAlignment = (typeof DisplayAlignments)[number];
export declare const DisplayAlignmentDirections: readonly ["horizontal", "vertical"];
export type DisplayAlignmentDirection = (typeof DisplayAlignmentDirections)[number];
export declare const DisplayDirections: readonly ["right", "left", "up", "down"];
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
export declare const DefaultDisplayContextState: DisplayContextState;
export declare function isDirectionPositive(direction: DisplayDirection): boolean;
export declare function isDirectionHorizontal(direction: DisplayDirection): boolean;
export declare function diffContextState(state: PartialDisplayContextState, other?: PartialDisplayContextState): (keyof DisplayContextState)[];
export declare function updateContextState(state: DisplayContextState, newState: PartialDisplayContextState): (keyof DisplayContextState)[];
/**
 * The default bitmap and sprite color mapping, as the firmware starts: every color to slot 0 (the background). Colors
 * are set up explicitly (selectSpriteColor / selectBitmapColor), since what a display can show differs by device
 */
export declare function getDefaultColorIndices(numberOfColors: number): any[];
/** the palette the display starts with, as the firmware: every slot black (set the ones you use with setColor) */
export declare function getDefaultColors(numberOfColors: number): any[];
export declare function resetContextState(state: DisplayContextState, numberOfColors: number, keepColorIndices?: boolean, keepSpriteColorIndices?: boolean): (keyof DisplayContextState)[];
