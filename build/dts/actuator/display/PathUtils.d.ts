import { Vector2 } from "../../utils/MathUtils.ts";
import { DisplayBezierCurve } from "./DisplayManager.ts";
/**
 * Fewer points along the same line: every dropped point is within `tolerance` (px) of the result (Douglas-Peucker).
 * `closed`: the points are a ring (a polygon), whose start point is no more special than any other: the result may
 * start at another point of the ring
 */
export declare function simplifyPoints(points: Vector2[], tolerance?: number, closed?: boolean): Vector2[];
/** points -> a smooth run of cubic curves near them (least-squares fitting, Schneider's algorithm): the control points */
export declare function simplifyPointsAsCubicCurveControlPoints(points: Vector2[], error?: number): Vector2[];
/**
 * The same path in fewer, simpler curves, within `epsilon` px:
 * - curves that stay within epsilon of the straight line between their ends become segments (worked out exactly,
 *   from where the curve is farthest from it)
 * - cubic curves within epsilon of a quadratic one become that quadratic: a control point less to send, and the display
 *   flattens a quadratic into fewer edges (it allows a quadratic's edges up to its curve tolerance from the curve, about
 *   twice what it allows a cubic's), so it fills faster. Large arcs look more faceted: speed over smoothness
 * - runs of segments lose the points that keep them within epsilon / 2 of where they were (Douglas-Peucker), so straight
 *   runs drawn as many short segments become a few, and nearly straight joins merge
 * - zero-length curves are dropped
 * - `closed`: the path is filled as a closed shape, so a last segment back to the start point is dropped (the display
 *   closes it)
 * Returns the curves unchanged if nothing would be left
 */
export declare function simplifyCurves(curves: DisplayBezierCurve[], epsilon?: number, closed?: boolean): DisplayBezierCurve[];
