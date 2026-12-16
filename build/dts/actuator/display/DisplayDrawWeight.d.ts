import type { DisplayContextState } from "./DisplayContextState.ts";
export type DisplayDrawWeightInput = {
    type: "rect";
    width: number;
    height: number;
} | {
    type: "roundRect";
    width: number;
    height: number;
} | {
    type: "ellipse";
    width: number;
    height: number;
    isArc?: boolean;
} | {
    type: "polygon";
    width: number;
    height: number;
    numberOfEdges: number;
}
/** connected or separate segments, each drawn as its own piece */
 | {
    type: "segments";
    lengths: number[];
}
/** bezier curves: flattened into segments (open) or filled as a polygon (closed) */
 | {
    type: "curves";
    width: number;
    height: number;
    /** approximate length of each curve (eg the length of its control polygon) */
    curveLengths: number[];
    isClosed: boolean;
} | {
    type: "bitmap";
    width: number;
    height: number;
    numberOfColors: number;
}
/** a sprite's own transfer cost: the shapes inside it are weighed separately (with isInsideSprite) */
 | {
    type: "sprite";
    width: number;
    height: number;
};
export declare function getDrawWeight(input: DisplayDrawWeightInput, state: DisplayContextState, displaySize: {
    width: number;
    height: number;
}, isInsideSprite?: boolean): number;
/** sum of the distances between consecutive points */
export declare function getPolylineLength(points: {
    x: number;
    y: number;
}[]): number;
/** width/height of the box around some points */
export declare function getPointsSize(points: {
    x: number;
    y: number;
}[]): {
    width: number;
    height: number;
};
