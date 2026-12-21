/**
 * @copyright 2026 Brilliant Sole, Inc.
 * @license BUSL-1.1 (see LICENSE)
 * @version 0.0.11
 */
// node_modules/clipper2-ts/dist/Core.js
var ClipType;
(function(ClipType) {
	ClipType[ClipType["NoClip"] = 0] = "NoClip";
	ClipType[ClipType["Intersection"] = 1] = "Intersection";
	ClipType[ClipType["Union"] = 2] = "Union";
	ClipType[ClipType["Difference"] = 3] = "Difference";
	ClipType[ClipType["Xor"] = 4] = "Xor";
})(ClipType || (ClipType = {}));
var PathType;
(function(PathType) {
	PathType[PathType["Subject"] = 0] = "Subject";
	PathType[PathType["Clip"] = 1] = "Clip";
})(PathType || (PathType = {}));
var FillRule;
(function(FillRule) {
	FillRule[FillRule["EvenOdd"] = 0] = "EvenOdd";
	FillRule[FillRule["NonZero"] = 1] = "NonZero";
	FillRule[FillRule["Positive"] = 2] = "Positive";
	FillRule[FillRule["Negative"] = 3] = "Negative";
})(FillRule || (FillRule = {}));
var PointInPolygonResult;
(function(PointInPolygonResult) {
	PointInPolygonResult[PointInPolygonResult["IsOn"] = 0] = "IsOn";
	PointInPolygonResult[PointInPolygonResult["IsInside"] = 1] = "IsInside";
	PointInPolygonResult[PointInPolygonResult["IsOutside"] = 2] = "IsOutside";
})(PointInPolygonResult || (PointInPolygonResult = {}));
const maxSafeInteger = Number.MAX_SAFE_INTEGER;
const maxDeltaForSafeProduct = Math.floor(Math.sqrt(maxSafeInteger));
function productError(a, b, p) {
	let t = 0x8000001 * a;
	const ah = t - (t - a), al = a - ah;
	t = 0x8000001 * b;
	const bh = t - (t - b), bl = b - bh;
	return al * bl - (p - ah * bh - al * bh - ah * bl);
}
function safeMultiplyDifference(a, b, c, d) {
	if (Math.abs(a) < 67108864 && Math.abs(b) < 67108864 && Math.abs(c) < 67108864 && Math.abs(d) < 67108864) return a * b - c * d;
	const p = a * b, q = c * d;
	const s = p - q;
	const bv = p - s;
	return s + (p - (s + bv) + (bv - q) + (productError(a, b, p) - productError(c, d, q)));
}
function safeMultiplySum(a, b, c, d) {
	if (Math.abs(a) < 67108864 && Math.abs(b) < 67108864 && Math.abs(c) < 67108864 && Math.abs(d) < 67108864) return a * b + c * d;
	const p = a * b, q = c * d;
	const s = p + q;
	const bv = s - p;
	return s + (p - (s - bv) + (q - bv) + (productError(a, b, p) + productError(c, d, q)));
}
const B0$1 = BigInt(0);
const B2 = BigInt(2);
const B4$1 = BigInt(4);
const B64 = BigInt(64);
const UINT64_MASK = BigInt("0xFFFFFFFFFFFFFFFF");
const IC_MaxInt64 = BigInt("9223372036854775807");
const IC_MaxCoord = Number(IC_MaxInt64 / B4$1);
const IC_Invalid64 = Number(IC_MaxInt64);
const IC_floatingPointTolerance = 1e-12;
const IC_defaultMinimumEdgeLength = .1;
const IC_maxCoordForSafeAreaProduct = Math.floor(maxDeltaForSafeProduct / 2);
const IC_maxCoordForSafeCrossSq = Math.floor(Math.sqrt(Math.sqrt(maxSafeInteger / 4)));
const IC_maxArcSteps = 4194304;
function maxSafeCoordinateForScale(scale) {
	if (!Number.isFinite(scale)) throw new RangeError("Scale must be a finite number");
	const absScale = Math.abs(scale);
	if (absScale === 0) return Number.POSITIVE_INFINITY;
	return maxSafeInteger / absScale;
}
function checkSafeScaleValue(value, maxAbs, context) {
	if (!Number.isFinite(value) || Math.abs(value) > maxAbs) throw new RangeError(`Scaled coordinate exceeds Number.MAX_SAFE_INTEGER in ${context}`);
}
function ensureSafeInteger(value, context) {
	if (!Number.isFinite(value) || Math.abs(value) > maxSafeInteger) throw new RangeError(`Coordinate exceeds Number.MAX_SAFE_INTEGER in ${context}`);
}
function crossProduct(pt1, pt2, pt3) {
	const a = pt2.x - pt1.x;
	const b = pt3.y - pt2.y;
	const c = pt2.y - pt1.y;
	const d = pt3.x - pt2.x;
	if (Math.abs(a) < maxDeltaForSafeProduct && Math.abs(b) < maxDeltaForSafeProduct && Math.abs(c) < maxDeltaForSafeProduct && Math.abs(d) < maxDeltaForSafeProduct) return a * b - c * d;
	return safeMultiplyDifference(a, b, c, d);
}
function crossProductSign(pt1, pt2, pt3) {
	const a = pt2.x - pt1.x;
	const b = pt3.y - pt2.y;
	const c = pt2.y - pt1.y;
	const d = pt3.x - pt2.x;
	if (Math.abs(a) < maxDeltaForSafeProduct && Math.abs(b) < maxDeltaForSafeProduct && Math.abs(c) < maxDeltaForSafeProduct && Math.abs(d) < maxDeltaForSafeProduct) {
		const prod1 = a * b;
		const prod2 = c * d;
		return prod1 > prod2 ? 1 : prod1 < prod2 ? -1 : 0;
	}
	if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(c) || !Number.isSafeInteger(d)) {
		if (haveSafeCoords(pt1, pt2, pt3)) return crossProductSignBig(pt1, pt2, pt3);
		const prod1 = a * b;
		const prod2 = c * d;
		return prod1 > prod2 ? 1 : prod1 < prod2 ? -1 : 0;
	}
	const bigProd1 = BigInt(a) * BigInt(b);
	const bigProd2 = BigInt(c) * BigInt(d);
	if (bigProd1 === bigProd2) return 0;
	return bigProd1 > bigProd2 ? 1 : -1;
}
function haveSafeCoords(pt1, pt2, pt3) {
	return Number.isSafeInteger(pt1.x) && Number.isSafeInteger(pt1.y) && Number.isSafeInteger(pt2.x) && Number.isSafeInteger(pt2.y) && Number.isSafeInteger(pt3.x) && Number.isSafeInteger(pt3.y);
}
function crossProductSignBig(pt1, pt2, pt3) {
	const x2 = BigInt(pt2.x), y2 = BigInt(pt2.y);
	const prod1 = (x2 - BigInt(pt1.x)) * (BigInt(pt3.y) - y2);
	const prod2 = (y2 - BigInt(pt1.y)) * (BigInt(pt3.x) - x2);
	return prod1 > prod2 ? 1 : prod1 < prod2 ? -1 : 0;
}
function checkPrecision(precision) {
	if (precision < -8 || precision > 8) throw new Error("Error: Precision is out of range.");
}
function isAlmostZero(value) {
	return Math.abs(value) <= IC_floatingPointTolerance;
}
function triSign(x) {
	return x < 0 ? -1 : x > 0 ? 1 : 0;
}
function multiplyUInt64(a, b) {
	const res = BigInt(a) * BigInt(b);
	return {
		lo64: res & UINT64_MASK,
		hi64: res >> B64
	};
}
function productsAreEqual(a, b, c, d) {
	const absA = Math.abs(a);
	const absB = Math.abs(b);
	const absC = Math.abs(c);
	const absD = Math.abs(d);
	if (absA < maxDeltaForSafeProduct && absB < maxDeltaForSafeProduct && absC < maxDeltaForSafeProduct && absD < maxDeltaForSafeProduct) return a * b === c * d;
	const signAb = (a < 0 ? -1 : a > 0 ? 1 : 0) * (b < 0 ? -1 : b > 0 ? 1 : 0);
	if (signAb !== (c < 0 ? -1 : c > 0 ? 1 : 0) * (d < 0 ? -1 : d > 0 ? 1 : 0)) return false;
	if (signAb === 0) return true;
	if (!Number.isSafeInteger(absA) || !Number.isSafeInteger(absB) || !Number.isSafeInteger(absC) || !Number.isSafeInteger(absD)) return a * b === c * d;
	const bigA = BigInt(absA);
	const bigB = BigInt(absB);
	const bigC = BigInt(absC);
	const bigD = BigInt(absD);
	return bigA * bigB === bigC * bigD;
}
function isCollinear(pt1, sharedPt, pt2) {
	const a = sharedPt.x - pt1.x;
	const b = pt2.y - sharedPt.y;
	const c = sharedPt.y - pt1.y;
	const d = pt2.x - sharedPt.x;
	if (Math.abs(a) < maxDeltaForSafeProduct && Math.abs(b) < maxDeltaForSafeProduct && Math.abs(c) < maxDeltaForSafeProduct && Math.abs(d) < maxDeltaForSafeProduct) return a * b === c * d;
	return isCollinearLarge(pt1, sharedPt, pt2, a, b, c, d);
}
function isCollinearLarge(pt1, sharedPt, pt2, a, b, c, d) {
	if ((!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(c) || !Number.isSafeInteger(d)) && haveSafeCoords(pt1, sharedPt, pt2)) return crossProductSignBig(pt1, sharedPt, pt2) === 0;
	return productsAreEqual(a, b, c, d);
}
function dotProduct(pt1, pt2, pt3) {
	const a = pt2.x - pt1.x;
	const b = pt3.x - pt2.x;
	const c = pt2.y - pt1.y;
	const d = pt3.y - pt2.y;
	if (Math.abs(a) < maxDeltaForSafeProduct && Math.abs(b) < maxDeltaForSafeProduct && Math.abs(c) < maxDeltaForSafeProduct && Math.abs(d) < maxDeltaForSafeProduct) return a * b + c * d;
	return safeMultiplySum(a, b, c, d);
}
function dotProductSign(pt1, pt2, pt3) {
	const a = pt2.x - pt1.x;
	const b = pt3.x - pt2.x;
	const c = pt2.y - pt1.y;
	const d = pt3.y - pt2.y;
	if (Math.abs(a) < maxDeltaForSafeProduct && Math.abs(b) < maxDeltaForSafeProduct && Math.abs(c) < maxDeltaForSafeProduct && Math.abs(d) < maxDeltaForSafeProduct) {
		const sum = a * b + c * d;
		return sum > 0 ? 1 : sum < 0 ? -1 : 0;
	}
	if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(c) || !Number.isSafeInteger(d)) {
		const sum = a * b + c * d;
		return sum > 0 ? 1 : sum < 0 ? -1 : 0;
	}
	const bigSum = BigInt(a) * BigInt(b) + BigInt(c) * BigInt(d);
	if (bigSum === B0$1) return 0;
	return bigSum > B0$1 ? 1 : -1;
}
function icArea(path) {
	const cnt = path.length;
	if (cnt < 3) return 0;
	let allSmall = true;
	for (let i = 0; i < cnt && allSmall; i++) {
		const pt = path[i];
		if (Math.abs(pt.x) >= IC_maxCoordForSafeAreaProduct || Math.abs(pt.y) >= IC_maxCoordForSafeAreaProduct) allSmall = false;
	}
	let prevPt = path[cnt - 1];
	if (allSmall) {
		let total = 0;
		for (const pt of path) {
			total += (prevPt.y + pt.y) * (prevPt.x - pt.x);
			prevPt = pt;
		}
		return total * .5;
	}
	let totalBig = B0$1;
	for (const pt of path) {
		const sum = prevPt.y + pt.y;
		const diff = prevPt.x - pt.x;
		if (Number.isSafeInteger(sum) && Number.isSafeInteger(diff)) totalBig += BigInt(sum) * BigInt(diff);
		else if (Number.isSafeInteger(prevPt.y) && Number.isSafeInteger(pt.y) && Number.isSafeInteger(prevPt.x) && Number.isSafeInteger(pt.x)) {
			const sumBig = BigInt(prevPt.y) + BigInt(pt.y);
			const diffBig = BigInt(prevPt.x) - BigInt(pt.x);
			totalBig += sumBig * diffBig;
		} else totalBig += BigInt(Math.round(sum * diff));
		prevPt = pt;
	}
	return Number(totalBig) * .5;
}
function crossProductD(vec1, vec2) {
	return vec1.y * vec2.x - vec2.y * vec1.x;
}
function dotProductD(vec1, vec2) {
	return vec1.x * vec2.x + vec1.y * vec2.y;
}
function roundToEven(value) {
	let r = Math.floor(value + .5);
	const d = r - value;
	if (d > .5 || d === .5 && (r & 1) !== 0) r -= 1;
	return r;
}
function roundAwayFromZero(value) {
	return value > 0 ? Math.round(value) : -Math.round(-value) + 0;
}
function checkCastInt64(val) {
	if (val >= IC_MaxCoord || val <= -IC_MaxCoord) return IC_Invalid64;
	return Math.round(val);
}
function getLineIntersectPt(seg1a, seg1b, seg2a, seg2b) {
	let ln1a = seg1a, ln1b = seg1b, ln2a = seg2a, ln2b = seg2b;
	if (seg1b.y > seg1a.y || seg1b.y === seg1a.y && seg1b.x < seg1a.x) {
		ln1a = seg1b;
		ln1b = seg1a;
	}
	if (seg2b.y > seg2a.y || seg2b.y === seg2a.y && seg2b.x < seg2a.x) {
		ln2a = seg2b;
		ln2b = seg2a;
	}
	const dy1 = ln1b.y - ln1a.y;
	const dx1 = ln1b.x - ln1a.x;
	const dy2 = ln2b.y - ln2a.y;
	const dx2 = ln2b.x - ln2a.x;
	const det = safeMultiplyDifference(dy1, dx2, dy2, dx1);
	if (det === 0) return null;
	const t = safeMultiplyDifference(ln1a.x - ln2a.x, dy2, ln1a.y - ln2a.y, dx2) / det;
	if (t <= 0) return {
		x: ln1a.x,
		y: ln1a.y,
		z: ln1a.z || 0
	};
	else if (t >= 1) return {
		x: ln1b.x,
		y: ln1b.y,
		z: ln1b.z || 0
	};
	else return {
		x: roundToEven(ln1a.x + t * dx1) + 0,
		y: roundToEven(ln1a.y + t * dy1) + 0,
		z: 0
	};
}
function getLineIntersectPtD(ln1a, ln1b, ln2a, ln2b) {
	const dy1 = ln1b.y - ln1a.y;
	const dx1 = ln1b.x - ln1a.x;
	const dy2 = ln2b.y - ln2a.y;
	const dx2 = ln2b.x - ln2a.x;
	const det = dy1 * dx2 - dy2 * dx1;
	if (det === 0) return {
		success: false,
		ip: {
			x: 0,
			y: 0,
			z: 0
		}
	};
	const t = ((ln1a.x - ln2a.x) * dy2 - (ln1a.y - ln2a.y) * dx2) / det;
	let ip;
	if (t <= 0) ip = {
		...ln1a,
		z: 0
	};
	else if (t >= 1) ip = {
		...ln1b,
		z: 0
	};
	else ip = {
		x: ln1a.x + t * dx1,
		y: ln1a.y + t * dy1,
		z: 0
	};
	return {
		success: true,
		ip
	};
}
function segsIntersect(seg1a, seg1b, seg2a, seg2b, inclusive = false) {
	if (!inclusive) {
		const s1 = crossProductSign(seg1a, seg2a, seg2b);
		const s2 = crossProductSign(seg1b, seg2a, seg2b);
		const s3 = crossProductSign(seg2a, seg1a, seg1b);
		const s4 = crossProductSign(seg2b, seg1a, seg1b);
		return s1 !== 0 && s2 !== 0 && s1 !== s2 && s3 !== 0 && s4 !== 0 && s3 !== s4;
	}
	const res1 = crossProductSign(seg1a, seg2a, seg2b);
	const res2 = crossProductSign(seg1b, seg2a, seg2b);
	if (res1 !== 0 && res1 === res2) return false;
	const res3 = crossProductSign(seg2a, seg1a, seg1b);
	const res4 = crossProductSign(seg2b, seg1a, seg1b);
	if (res3 !== 0 && res3 === res4) return false;
	return res1 !== 0 || res2 !== 0 || res3 !== 0 || res4 !== 0;
}
function icGetBounds(path) {
	if (path.length === 0) return {
		left: 0,
		top: 0,
		right: 0,
		bottom: 0
	};
	const result = {
		left: Number.MAX_SAFE_INTEGER,
		top: Number.MAX_SAFE_INTEGER,
		right: Number.MIN_SAFE_INTEGER,
		bottom: Number.MIN_SAFE_INTEGER
	};
	for (const pt of path) {
		if (pt.x < result.left) result.left = pt.x;
		if (pt.x > result.right) result.right = pt.x;
		if (pt.y < result.top) result.top = pt.y;
		if (pt.y > result.bottom) result.bottom = pt.y;
	}
	return result.left === Number.MAX_SAFE_INTEGER ? {
		left: 0,
		top: 0,
		right: 0,
		bottom: 0
	} : result;
}
function getClosestPtOnSegment(offPt, seg1, seg2) {
	if (seg1.x === seg2.x && seg1.y === seg2.y) return {
		x: seg1.x,
		y: seg1.y,
		z: 0
	};
	const dx = seg2.x - seg1.x;
	const dy = seg2.y - seg1.y;
	const q = safeMultiplySum(offPt.x - seg1.x, dx, offPt.y - seg1.y, dy) / safeMultiplySum(dx, dx, dy, dy);
	const qClamped = q < 0 ? 0 : q > 1 ? 1 : q;
	return {
		x: seg1.x + roundToEven(qClamped * dx),
		y: seg1.y + roundToEven(qClamped * dy),
		z: 0
	};
}
function icPointInPolygon(pt, polygon) {
	const len = polygon.length;
	let start = 0;
	if (len < 3) return PointInPolygonResult.IsOutside;
	while (start < len && polygon[start].y === pt.y) start++;
	if (start === len) return PointInPolygonResult.IsOutside;
	let isAbove = polygon[start].y < pt.y;
	const startingAbove = isAbove;
	let val = 0;
	let i = start + 1;
	let end = len;
	while (true) {
		if (i === end) {
			if (end === 0 || start === 0) break;
			end = start;
			i = 0;
		}
		if (isAbove) while (i < end && polygon[i].y < pt.y) i++;
		else while (i < end && polygon[i].y > pt.y) i++;
		if (i === end) continue;
		const curr = polygon[i];
		const prev = i > 0 ? polygon[i - 1] : polygon[len - 1];
		if (curr.y === pt.y) {
			if (curr.x === pt.x || curr.y === prev.y && pt.x < prev.x !== pt.x < curr.x) return PointInPolygonResult.IsOn;
			i++;
			if (i === start) break;
			continue;
		}
		if (pt.x < curr.x && pt.x < prev.x) {} else if (pt.x > prev.x && pt.x > curr.x) val = 1 - val;
		else {
			const cps = crossProductSign(prev, curr, pt);
			if (cps === 0) return PointInPolygonResult.IsOn;
			if (cps < 0 === isAbove) val = 1 - val;
		}
		isAbove = !isAbove;
		i++;
	}
	if (isAbove === startingAbove) return val === 0 ? PointInPolygonResult.IsOutside : PointInPolygonResult.IsInside;
	if (i === len) i = 0;
	const cps = i === 0 ? crossProductSign(polygon[len - 1], polygon[0], pt) : crossProductSign(polygon[i - 1], polygon[i], pt);
	if (cps === 0) return PointInPolygonResult.IsOn;
	if (cps < 0 === isAbove) val = 1 - val;
	return val === 0 ? PointInPolygonResult.IsOutside : PointInPolygonResult.IsInside;
}
const maxMidpointSpan = maxSafeInteger / 4;
function pointInPolygon2x(px, py, polygon, ox = 0, oy = 0) {
	const len = polygon.length;
	let start = 0;
	if (len < 3) return PointInPolygonResult.IsOutside;
	while (start < len && (polygon[start].y - oy) * 2 === py) start++;
	if (start === len) return PointInPolygonResult.IsOutside;
	let isAbove = (polygon[start].y - oy) * 2 < py;
	const startingAbove = isAbove;
	let val = 0;
	let i = start + 1;
	let end = len;
	while (true) {
		if (i === end) {
			if (end === 0 || start === 0) break;
			end = start;
			i = 0;
		}
		if (isAbove) while (i < end && (polygon[i].y - oy) * 2 < py) i++;
		else while (i < end && (polygon[i].y - oy) * 2 > py) i++;
		if (i === end) continue;
		const curr = polygon[i];
		const prev = i > 0 ? polygon[i - 1] : polygon[len - 1];
		const currX = (curr.x - ox) * 2, currY = (curr.y - oy) * 2;
		const prevX = (prev.x - ox) * 2;
		if (currY === py) {
			if (currX === px || curr.y === prev.y && px < prevX !== px < currX) return PointInPolygonResult.IsOn;
			i++;
			if (i === start) break;
			continue;
		}
		if (px < currX && px < prevX) {} else if (px > prevX && px > currX) val = 1 - val;
		else {
			const cps = crossProductSign2x(prev, curr, px, py, ox, oy);
			if (cps === 0) return PointInPolygonResult.IsOn;
			if (cps < 0 === isAbove) val = 1 - val;
		}
		isAbove = !isAbove;
		i++;
	}
	if (isAbove === startingAbove) return val === 0 ? PointInPolygonResult.IsOutside : PointInPolygonResult.IsInside;
	if (i === len) i = 0;
	const cps = i === 0 ? crossProductSign2x(polygon[len - 1], polygon[0], px, py, ox, oy) : crossProductSign2x(polygon[i - 1], polygon[i], px, py, ox, oy);
	if (cps === 0) return PointInPolygonResult.IsOn;
	if (cps < 0 === isAbove) val = 1 - val;
	return val === 0 ? PointInPolygonResult.IsOutside : PointInPolygonResult.IsInside;
}
function crossProductSign2x(pt1, pt2, px, py, ox, oy) {
	const x2 = pt2.x - ox, y2 = pt2.y - oy;
	return crossProductSign({
		x: pt1.x - ox,
		y: pt1.y - oy
	}, {
		x: x2,
		y: y2
	}, {
		x: px - x2,
		y: py - y2
	});
}
function path2ContainsPath1(path1, path2) {
	let pip = PointInPolygonResult.IsOn;
	for (const pt of path1) switch (icPointInPolygon(pt, path2)) {
		case PointInPolygonResult.IsOutside:
			if (pip === PointInPolygonResult.IsOutside) return false;
			pip = PointInPolygonResult.IsOutside;
			break;
		case PointInPolygonResult.IsInside:
			if (pip === PointInPolygonResult.IsInside) return true;
			pip = PointInPolygonResult.IsInside;
	}
	const mp = icGetBounds(path1);
	const b2 = icGetBounds(path2);
	const ox = mp.left, oy = mp.top;
	if (Number.isSafeInteger(ox) && Number.isSafeInteger(oy) && Number.isSafeInteger(mp.right) && Number.isSafeInteger(mp.bottom) && Number.isSafeInteger(b2.left) && Number.isSafeInteger(b2.right) && Number.isSafeInteger(b2.top) && Number.isSafeInteger(b2.bottom) && mp.right - ox <= maxMidpointSpan && mp.bottom - oy <= maxMidpointSpan && Math.abs(b2.left - ox) <= maxMidpointSpan && Math.abs(b2.right - ox) <= maxMidpointSpan && Math.abs(b2.top - oy) <= maxMidpointSpan && Math.abs(b2.bottom - oy) <= maxMidpointSpan) {
		const needTwo = pip !== PointInPolygonResult.IsOn;
		let mid = PointInPolygonResult.IsOn;
		for (let i = 0, j = path1.length - 1; i < path1.length; j = i++) {
			const r = pointInPolygon2x(path1[j].x - ox + (path1[i].x - ox), path1[j].y - oy + (path1[i].y - oy), path2, ox, oy);
			if (r === PointInPolygonResult.IsOn) continue;
			if (!needTwo || r === mid) return r === PointInPolygonResult.IsInside;
			mid = r;
		}
		if (needTwo && (mid === PointInPolygonResult.IsOn || mid === pip)) return pip === PointInPolygonResult.IsInside;
	}
	let midX, midY;
	if (Number.isSafeInteger(mp.left) && Number.isSafeInteger(mp.right) && Math.abs(mp.left) + Math.abs(mp.right) > Number.MAX_SAFE_INTEGER) {
		midX = Number((BigInt(mp.left) + BigInt(mp.right)) / B2);
		midY = Number((BigInt(mp.top) + BigInt(mp.bottom)) / B2);
	} else {
		midX = Math.trunc((mp.left + mp.right) / 2);
		midY = Math.trunc((mp.top + mp.bottom) / 2);
	}
	return icPointInPolygon({
		x: midX,
		y: midY
	}, path2) !== PointInPolygonResult.IsOutside;
}
function scalePathDTo64(path, scale, context = "scalePath64") {
	const maxAbs = maxSafeCoordinateForScale(scale);
	const result = [];
	for (const pt of path) {
		checkSafeScaleValue(pt.x, maxAbs, context);
		checkSafeScaleValue(pt.y, maxAbs, context);
		result.push({
			x: roundAwayFromZero(pt.x * scale),
			y: roundAwayFromZero(pt.y * scale)
		});
	}
	return result;
}
const InternalClipper = {
	MaxInt64: IC_MaxInt64,
	MaxCoord: IC_MaxCoord,
	max_coord: IC_MaxCoord,
	min_coord: -IC_MaxCoord,
	Invalid64: IC_Invalid64,
	floatingPointTolerance: IC_floatingPointTolerance,
	defaultMinimumEdgeLength: IC_defaultMinimumEdgeLength,
	maxCoordForSafeAreaProduct: IC_maxCoordForSafeAreaProduct,
	maxCoordForSafeCrossSq: IC_maxCoordForSafeCrossSq,
	maxArcSteps: IC_maxArcSteps,
	maxSafeCoordinateForScale,
	checkSafeScaleValue,
	ensureSafeInteger,
	productError,
	crossProduct,
	crossProductSign,
	checkPrecision,
	isAlmostZero,
	triSign,
	multiplyUInt64,
	productsAreEqual,
	isCollinear,
	dotProduct,
	dotProductSign,
	area: icArea,
	crossProductD,
	dotProductD,
	roundToEven,
	roundAwayFromZero,
	checkCastInt64,
	getLineIntersectPt,
	getLineIntersectPtD,
	segsIntersect,
	getBounds: icGetBounds,
	getClosestPtOnSegment,
	pointInPolygon: icPointInPolygon,
	pointInPolygon2x,
	path2ContainsPath1
};
const Rect64Utils = {
	create(l = 0, t = 0, r = 0, b = 0) {
		return {
			left: l,
			top: t,
			right: r,
			bottom: b
		};
	},
	createInvalid() {
		return {
			left: Number.MAX_SAFE_INTEGER,
			top: Number.MAX_SAFE_INTEGER,
			right: Number.MIN_SAFE_INTEGER,
			bottom: Number.MIN_SAFE_INTEGER
		};
	},
	width(rect) {
		return rect.right - rect.left;
	},
	height(rect) {
		return rect.bottom - rect.top;
	},
	isEmpty(rect) {
		return rect.bottom <= rect.top || rect.right <= rect.left;
	},
	isValid(rect) {
		return rect.left < Number.MAX_SAFE_INTEGER;
	},
	midPoint(rect) {
		if (Number.isSafeInteger(rect.left) && Number.isSafeInteger(rect.right) && Math.abs(rect.left) + Math.abs(rect.right) > Number.MAX_SAFE_INTEGER) return {
			x: Number((BigInt(rect.left) + BigInt(rect.right)) / B2),
			y: Number((BigInt(rect.top) + BigInt(rect.bottom)) / B2)
		};
		return {
			x: Math.trunc((rect.left + rect.right) / 2) + 0,
			y: Math.trunc((rect.top + rect.bottom) / 2) + 0
		};
	},
	contains(rect, pt) {
		return pt.x > rect.left && pt.x < rect.right && pt.y > rect.top && pt.y < rect.bottom;
	},
	containsRect(rect, rec) {
		return rec.left >= rect.left && rec.right <= rect.right && rec.top >= rect.top && rec.bottom <= rect.bottom;
	},
	intersects(rect, rec) {
		return Math.max(rect.left, rec.left) <= Math.min(rect.right, rec.right) && Math.max(rect.top, rec.top) <= Math.min(rect.bottom, rec.bottom);
	},
	asPath(rect) {
		return [
			{
				x: rect.left,
				y: rect.top,
				z: 0
			},
			{
				x: rect.right,
				y: rect.top,
				z: 0
			},
			{
				x: rect.right,
				y: rect.bottom,
				z: 0
			},
			{
				x: rect.left,
				y: rect.bottom,
				z: 0
			}
		];
	}
};
const RectDUtils = {
	create(l = 0, t = 0, r = 0, b = 0) {
		return {
			left: l,
			top: t,
			right: r,
			bottom: b
		};
	},
	createInvalid() {
		return {
			left: Number.MAX_VALUE,
			top: Number.MAX_VALUE,
			right: -Number.MAX_VALUE,
			bottom: -Number.MAX_VALUE
		};
	},
	width(rect) {
		return rect.right - rect.left;
	},
	height(rect) {
		return rect.bottom - rect.top;
	},
	isEmpty(rect) {
		return rect.bottom <= rect.top || rect.right <= rect.left;
	},
	midPoint(rect) {
		return {
			x: (rect.left + rect.right) / 2,
			y: (rect.top + rect.bottom) / 2
		};
	},
	contains(rect, pt) {
		return pt.x > rect.left && pt.x < rect.right && pt.y > rect.top && pt.y < rect.bottom;
	},
	containsRect(rect, rec) {
		return rec.left >= rect.left && rec.right <= rect.right && rec.top >= rect.top && rec.bottom <= rect.bottom;
	},
	intersects(rect, rec) {
		return Math.max(rect.left, rec.left) < Math.min(rect.right, rec.right) && Math.max(rect.top, rec.top) < Math.min(rect.bottom, rec.bottom);
	},
	asPath(rect) {
		return [
			{
				x: rect.left,
				y: rect.top,
				z: 0
			},
			{
				x: rect.right,
				y: rect.top,
				z: 0
			},
			{
				x: rect.right,
				y: rect.bottom,
				z: 0
			},
			{
				x: rect.left,
				y: rect.bottom,
				z: 0
			}
		];
	}
};
Object.freeze(Rect64Utils.createInvalid());
Object.freeze(RectDUtils.createInvalid());
// node_modules/clipper2-ts/dist/Engine.js
const B0 = BigInt(0);
const B1 = BigInt(1);
const B4 = BigInt(4);
var VertexFlags;
(function(VertexFlags) {
	VertexFlags[VertexFlags["None"] = 0] = "None";
	VertexFlags[VertexFlags["OpenStart"] = 1] = "OpenStart";
	VertexFlags[VertexFlags["OpenEnd"] = 2] = "OpenEnd";
	VertexFlags[VertexFlags["LocalMax"] = 4] = "LocalMax";
	VertexFlags[VertexFlags["LocalMin"] = 8] = "LocalMin";
})(VertexFlags || (VertexFlags = {}));
var ScanlineHeap = class {
	data = [];
	push(value) {
		this.data.push(value);
		this.siftUp(this.data.length - 1);
	}
	peek() {
		return this.data.length === 0 ? null : this.data[0];
	}
	pop() {
		if (this.data.length === 0) return null;
		const max = this.data[0];
		const last = this.data.pop();
		if (this.data.length > 0) {
			this.data[0] = last;
			this.siftDown(0);
		}
		return max;
	}
	clear() {
		this.data.length = 0;
	}
	siftUp(index) {
		const val = this.data[index];
		while (index > 0) {
			const parent = index - 1 >> 1;
			if (this.data[parent] >= val) break;
			this.data[index] = this.data[parent];
			index = parent;
		}
		this.data[index] = val;
	}
	siftDown(index) {
		const length = this.data.length;
		const val = this.data[index];
		while (true) {
			const left = (index << 1) + 1;
			if (left >= length) break;
			const right = left + 1;
			let child = left;
			if (right < length && this.data[right] > this.data[left]) child = right;
			if (this.data[child] <= val) break;
			this.data[index] = this.data[child];
			index = child;
		}
		this.data[index] = val;
	}
};
var Vertex = class {
	pt;
	next = null;
	prev = null;
	flags;
	constructor(pt, flags, prev) {
		this.pt = pt;
		this.flags = flags;
		this.prev = prev;
	}
};
var LocalMinima = class {
	vertex;
	polytype;
	isOpen;
	constructor(vertex, polytype, isOpen = false) {
		this.vertex = vertex;
		this.polytype = polytype;
		this.isOpen = isOpen;
	}
	equals(other) {
		return other !== null && this.vertex === other.vertex;
	}
};
function createIntersectNode(pt, edge1, edge2) {
	return {
		pt,
		edge1,
		edge2
	};
}
var OutPt = class {
	pt;
	next;
	prev;
	outrec;
	horz;
	constructor(pt, outrec) {
		this.pt = pt;
		this.outrec = outrec;
		this.next = this;
		this.prev = this;
		this.horz = null;
	}
};
var JoinWith;
(function(JoinWith) {
	JoinWith[JoinWith["None"] = 0] = "None";
	JoinWith[JoinWith["Left"] = 1] = "Left";
	JoinWith[JoinWith["Right"] = 2] = "Right";
})(JoinWith || (JoinWith = {}));
var HorzPosition;
(function(HorzPosition) {
	HorzPosition[HorzPosition["Bottom"] = 0] = "Bottom";
	HorzPosition[HorzPosition["Middle"] = 1] = "Middle";
	HorzPosition[HorzPosition["Top"] = 2] = "Top";
})(HorzPosition || (HorzPosition = {}));
var StripeIndex = class {
	static defaultThreshold = 64;
	edgeA = [];
	edgeB = [];
	stripes = [];
	yMin = 0;
	stripeHeight = 1;
	stripeCount = 1;
	get edgeCount() {
		return this.edgeA.length;
	}
	get empty() {
		return this.edgeA.length === 0;
	}
	yToStripe(y) {
		const s = Math.trunc((y - this.yMin) / this.stripeHeight);
		if (s < 0) return 0;
		if (s >= this.stripeCount) return this.stripeCount - 1;
		return s;
	}
	build(edgeA, edgeB) {
		this.edgeA = edgeA;
		this.edgeB = edgeB;
		this.stripes = [];
		const cnt = edgeA.length;
		if (cnt === 0) {
			this.yMin = 0;
			this.stripeHeight = 1;
			this.stripeCount = 1;
			return;
		}
		let yMin = edgeA[0].y;
		let yMax = yMin;
		for (let i = 0; i < cnt; i++) {
			const ay = edgeA[i].y, by = edgeB[i].y;
			if (ay < yMin) yMin = ay;
			if (by < yMin) yMin = by;
			if (ay > yMax) yMax = ay;
			if (by > yMax) yMax = by;
		}
		this.yMin = yMin;
		if (yMax === yMin) {
			this.edgeA = [];
			this.edgeB = [];
			return;
		}
		let stripeCount = Math.trunc(Math.sqrt(cnt));
		if (stripeCount < 1) stripeCount = 1;
		if (stripeCount > 65536) stripeCount = 65536;
		this.stripeCount = stripeCount;
		this.stripeHeight = Math.max(1, Math.floor((yMax - yMin + stripeCount - 1) / stripeCount));
		let totalRefs = 0;
		for (let i = 0; i < cnt; i++) {
			const ay = edgeA[i].y, by = edgeB[i].y;
			totalRefs += this.yToStripe(ay > by ? ay : by) - this.yToStripe(ay < by ? ay : by) + 1;
		}
		if (totalRefs > cnt * 8) {
			this.edgeA = [];
			this.edgeB = [];
			return;
		}
		const stripes = new Array(stripeCount);
		for (let s = 0; s < stripeCount; s++) stripes[s] = [];
		for (let i = 0; i < cnt; i++) {
			const ay = edgeA[i].y, by = edgeB[i].y;
			const sMin = this.yToStripe(ay < by ? ay : by);
			const sMax = this.yToStripe(ay > by ? ay : by);
			for (let s = sMin; s <= sMax; s++) stripes[s].push(i);
		}
		this.stripes = stripes;
	}
	buildFromPath(path) {
		const edgeA = [];
		const edgeB = [];
		const cnt = path.length;
		if (cnt >= 3) {
			for (let i = 0, j = cnt - 1; i < cnt; j = i++) if (path[j].x !== path[i].x || path[j].y !== path[i].y) {
				edgeA.push(path[j]);
				edgeB.push(path[i]);
			}
		}
		this.build(edgeA, edgeB);
	}
	buildFromRing(op) {
		const edgeA = [];
		const edgeB = [];
		if (op !== null && op.next !== op && op.prev !== op.next) {
			let cur = op;
			do {
				const nxt = cur.next;
				if (cur.pt.x !== nxt.pt.x || cur.pt.y !== nxt.pt.y) {
					edgeA.push(cur.pt);
					edgeB.push(nxt.pt);
				}
				cur = nxt;
			} while (cur !== op);
		}
		this.build(edgeA, edgeB);
	}
	pointInPolygon(pt) {
		if (this.edgeA.length === 0) return PointInPolygonResult.IsOutside;
		const stripe = this.stripes[this.yToStripe(pt.y)];
		const edgeA = this.edgeA, edgeB = this.edgeB;
		const px = pt.x, py = pt.y;
		let inside = false;
		for (let k = 0, len = stripe.length; k < len; k++) {
			const a = edgeA[stripe[k]];
			const b = edgeB[stripe[k]];
			const aAbove = a.y > py, bAbove = b.y > py;
			if (aAbove === bAbove && a.y !== py && b.y !== py || a.x < px && b.x < px) continue;
			const cross = InternalClipper.crossProductSign(a, b, pt);
			if (cross === 0 && px >= (a.x < b.x ? a.x : b.x)) return PointInPolygonResult.IsOn;
			if (aAbove !== bAbove) {
				if (bAbove ? cross > 0 : cross < 0) inside = !inside;
			}
		}
		return inside ? PointInPolygonResult.IsInside : PointInPolygonResult.IsOutside;
	}
};
var OutRec = class {
	idx = 0;
	owner = null;
	frontEdge = null;
	backEdge = null;
	pts = null;
	polypath = null;
	bounds = {
		left: 0,
		top: 0,
		right: 0,
		bottom: 0
	};
	path = [];
	isOpen = false;
	splits = null;
	recursiveSplit = null;
	isSweepRing = false;
	isSweepOuter = false;
	nestsAsSweep = false;
	isJoined = false;
	isDisposed = false;
	hasRoundedPt = false;
	isCleaned = false;
	pipIndex = null;
	cleanPath = null;
};
var RegionQuery = class {
	ring;
	ax;
	ay;
	qx;
	qy;
	x;
	y;
	height;
	isOuter;
	subj = 0;
	clip = 0;
	others = 0;
	constructor(ring) {
		this.ring = ring;
		const op = ring.pts;
		const a = op.pt, b = op.next.pt, c = op.prev.pt;
		const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
		this.ax = a.x;
		this.ay = a.y;
		this.qx = bx + cx;
		this.qy = by + cy;
		this.x = a.x + this.qx / 3;
		this.y = a.y + this.qy / 3;
		this.height = a.y + Math.floor(this.qy / 3);
		this.isOuter = bx * cy - by * cx > 0;
		const limit = 0x4000000000000;
		if (Math.abs(bx) > limit || Math.abs(by) > limit || Math.abs(cx) > limit || Math.abs(cy) > limit) this.subj = NaN;
	}
};
var RegionGrid = class RegionGrid {
	cells = [];
	byHeight;
	count;
	left;
	top;
	cellWidth;
	cellHeight;
	constructor(regions) {
		let left = regions[0].x, right = left, top = regions[0].y, bottom = top;
		for (const region of regions) {
			if (region.x < left) left = region.x;
			else if (region.x > right) right = region.x;
			if (region.y < top) top = region.y;
			else if (region.y > bottom) bottom = region.y;
		}
		this.count = Math.ceil(Math.sqrt(regions.length));
		this.left = left;
		this.top = top;
		this.cellWidth = Math.max(1, (right - left) / this.count);
		this.cellHeight = Math.max(1, (bottom - top) / this.count);
		for (let i = this.count * this.count; i > 0; i--) this.cells.push([]);
		for (const region of regions) this.cells[this.row(region.y) * this.count + this.column(region.x)].push(region);
		this.byHeight = regions.slice().sort(RegionGrid.compareHeights);
	}
	column(x) {
		const i = Math.floor((x - this.left) / this.cellWidth);
		return i < 0 ? 0 : i >= this.count ? this.count - 1 : i;
	}
	row(y) {
		const i = Math.floor((y - this.top) / this.cellHeight);
		return i < 0 ? 0 : i >= this.count ? this.count - 1 : i;
	}
	within(bounds, scratch) {
		const left = bounds.left - 1, top = bounds.top - 1, right = bounds.right + 1, bottom = bounds.bottom + 1;
		const firstColumn = this.column(left), lastColumn = this.column(right);
		const firstRow = this.row(top), lastRow = this.row(bottom);
		if ((lastColumn - firstColumn + 1) * (lastRow - firstRow + 1) * 4 > this.cells.length) return this.byHeight;
		scratch.length = 0;
		for (let row = firstRow; row <= lastRow; row++) for (let column = firstColumn; column <= lastColumn; column++) for (const region of this.cells[row * this.count + column]) if (region.x >= left && region.x <= right && region.y >= top && region.y <= bottom) scratch.push(region);
		if (scratch.length > 1) scratch.sort(RegionGrid.compareHeights);
		return scratch;
	}
	static compareHeights(r1, r2) {
		return r1.height - r2.height;
	}
};
var HorzSegment = class {
	leftOp;
	rightOp;
	leftToRight;
	constructor(op) {
		this.leftOp = op;
		this.rightOp = null;
		this.leftToRight = true;
	}
};
var HorzJoin = class {
	op1;
	op2;
	constructor(ltor, rtol) {
		this.op1 = ltor;
		this.op2 = rtol;
	}
};
function compareHorzSegments(hs1, hs2) {
	if (hs1.rightOp === null) return hs2.rightOp === null ? 0 : 1;
	if (hs2.rightOp === null) return -1;
	return hs1.leftOp.pt.x - hs2.leftOp.pt.x;
}
function compareIntersectNodes(a, b) {
	if (a.pt.y !== b.pt.y) return a.pt.y > b.pt.y ? -1 : 1;
	if (a.pt.x !== b.pt.x) return a.pt.x < b.pt.x ? -1 : 1;
	return 0;
}
var Active = class {
	bot = {
		x: 0,
		y: 0
	};
	top = {
		x: 0,
		y: 0
	};
	curX = 0;
	dx = 0;
	windDx = 0;
	windCount = 0;
	windCount2 = 0;
	outrec = null;
	prevInAEL = null;
	nextInAEL = null;
	nextInSEL = null;
	nextAtTop = null;
	vertexTop = null;
	localMin = null;
	isLeftBound = false;
	joinWith = JoinWith.None;
};
const ClipperEngine = {
	addLocMin(vert, polytype, isOpen, minimaList) {
		if ((vert.flags & VertexFlags.LocalMin) !== VertexFlags.None) return;
		vert.flags |= VertexFlags.LocalMin;
		const lm = new LocalMinima(vert, polytype, isOpen);
		minimaList.push(lm);
	},
	addPathsToVertexList(paths, polytype, isOpen, minimaList, vertexList) {
		for (let i = 0, len = paths.length; i < len; i++) {
			const path = paths[i];
			let v0 = null;
			let prevV = null;
			let prevPt = null;
			for (let j = 0, len2 = path.length; j < len2; j++) {
				const pt = path[j];
				if (v0 === null) {
					v0 = new Vertex(pt, VertexFlags.None, null);
					prevV = v0;
					prevPt = pt;
				} else if (!(prevPt.x === pt.x && prevPt.y === pt.y)) {
					const currV = new Vertex(pt, VertexFlags.None, prevV);
					prevV.next = currV;
					prevV = currV;
					prevPt = pt;
				}
			}
			if (prevV?.prev == null) continue;
			if (!isOpen && prevV.pt.x === v0.pt.x && prevV.pt.y === v0.pt.y) prevV = prevV.prev;
			prevV.next = v0;
			v0.prev = prevV;
			vertexList.push(v0);
			if (!isOpen && v0.next === v0.prev) continue;
			let goingUp;
			if (isOpen) {
				let currV = v0.next;
				while (currV !== v0 && currV.pt.y === v0.pt.y) currV = currV.next;
				goingUp = currV.pt.y <= v0.pt.y;
				if (goingUp) {
					v0.flags = VertexFlags.OpenStart;
					ClipperEngine.addLocMin(v0, polytype, true, minimaList);
				} else v0.flags = VertexFlags.OpenStart | VertexFlags.LocalMax;
			} else {
				prevV = v0.prev;
				while (prevV !== v0 && prevV.pt.y === v0.pt.y) prevV = prevV.prev;
				if (prevV === v0) continue;
				goingUp = prevV.pt.y > v0.pt.y;
			}
			const goingUp0 = goingUp;
			prevV = v0;
			let currV = v0.next;
			while (currV !== v0) {
				if (currV.pt.y > prevV.pt.y && goingUp) {
					prevV.flags |= VertexFlags.LocalMax;
					goingUp = false;
				} else if (currV.pt.y < prevV.pt.y && !goingUp) {
					goingUp = true;
					ClipperEngine.addLocMin(prevV, polytype, isOpen, minimaList);
				}
				prevV = currV;
				currV = currV.next;
			}
			if (isOpen) {
				prevV.flags |= VertexFlags.OpenEnd;
				if (goingUp) prevV.flags |= VertexFlags.LocalMax;
				else ClipperEngine.addLocMin(prevV, polytype, isOpen, minimaList);
			} else if (goingUp !== goingUp0) {
				if (goingUp0) ClipperEngine.addLocMin(prevV, polytype, false, minimaList);
				else prevV.flags |= VertexFlags.LocalMax;
			}
		}
	}
};
var ClipperBase = class ClipperBase {
	cliptype = ClipType.NoClip;
	fillrule = FillRule.EvenOdd;
	actives = null;
	sel = null;
	horzLeft = 0;
	horzRight = 0;
	minimaList = [];
	intersectList = [];
	vertexList = [];
	attachedData = /* @__PURE__ */ new Set();
	outrecList = [];
	scanlineHeap = new ScanlineHeap();
	scanlineArr = [];
	useScanlineArray = false;
	horzSegList = [];
	horzJoinList = [];
	currentLocMin = 0;
	nextLocMinY = 0;
	hasLocMin = false;
	currentBotY = 0;
	curXValidAtTop = false;
	topEdges = null;
	selLo = [];
	selHi = [];
	selMaxX = [];
	selFirst = [];
	selOrder = [];
	isSortedMinimaList = false;
	hasOpenPaths = false;
	usingPolytree = false;
	succeeded = false;
	zCallbackInternal = void 0;
	collectCrossingOps = false;
	crossingOps = [];
	sweepBands = [];
	inputVertices = [];
	inputTable = null;
	inputSideScans = 0;
	pendingRegions = null;
	preserveCollinear = true;
	reverseSolution = false;
	pipIndexThreshold = StripeIndex.defaultThreshold;
	constructor() {}
	getZCallback() {}
	xyEqual(pt1, pt2) {
		return pt1.x === pt2.x && pt1.y === pt2.y;
	}
	setZ(ae1, ae2, op) {
		const zCallback = this.zCallbackInternal;
		if (!zCallback) return;
		const intersectPt = {
			x: op.pt.x,
			y: op.pt.y,
			z: 0
		};
		op.pt = intersectPt;
		if (ClipperBase.getPolyType(ae1) === PathType.Subject) {
			if (this.xyEqual(intersectPt, ae1.bot)) intersectPt.z = ae1.bot.z ?? 0;
			else if (this.xyEqual(intersectPt, ae1.top)) intersectPt.z = ae1.top.z ?? 0;
			else if (this.xyEqual(intersectPt, ae2.bot)) intersectPt.z = ae2.bot.z ?? 0;
			else if (this.xyEqual(intersectPt, ae2.top)) intersectPt.z = ae2.top.z ?? 0;
			else intersectPt.z = 0;
			zCallback(ae1.bot, ae1.top, ae2.bot, ae2.top, intersectPt);
		} else {
			if (this.xyEqual(intersectPt, ae2.bot)) intersectPt.z = ae2.bot.z ?? 0;
			else if (this.xyEqual(intersectPt, ae2.top)) intersectPt.z = ae2.top.z ?? 0;
			else if (this.xyEqual(intersectPt, ae1.bot)) intersectPt.z = ae1.bot.z ?? 0;
			else if (this.xyEqual(intersectPt, ae1.top)) intersectPt.z = ae1.top.z ?? 0;
			else intersectPt.z = 0;
			zCallback(ae2.bot, ae2.top, ae1.bot, ae1.top, intersectPt);
		}
	}
	setCrossingZ(ae1, ae2, pt) {
		this.collectCrossingOps = false;
		const ops = this.crossingOps;
		if (ops.length === 0) return;
		const first = ClipperBase.isOpen(ae2) ? ae2 : ae1;
		const second = first === ae1 ? ae2 : ae1;
		for (let i = 0; i < ops.length; i++) if (ops[i].pt === pt) this.setZ(first, second, ops[i]);
		ops.length = 0;
	}
	static isOdd(val) {
		return (val & 1) !== 0;
	}
	static isHotEdge(ae) {
		return ae.outrec != null;
	}
	static isOpen(ae) {
		return ae.localMin.isOpen;
	}
	static isOpenEnd(ae) {
		return ae.localMin.isOpen && ClipperBase.isOpenEndVertex(ae.vertexTop);
	}
	static isOpenEndVertex(v) {
		return (v.flags & (VertexFlags.OpenStart | VertexFlags.OpenEnd)) !== VertexFlags.None;
	}
	static getPrevHotEdge(ae) {
		let prev = ae.prevInAEL;
		while (prev !== null && (prev.localMin.isOpen || !ClipperBase.isHotEdge(prev))) prev = prev.prevInAEL;
		return prev;
	}
	static isFront(ae) {
		return ae === ae.outrec.frontEdge;
	}
	static getDx(pt1, pt2) {
		const dy = pt2.y - pt1.y;
		if (dy !== 0) return (pt2.x - pt1.x) / dy;
		return pt2.x > pt1.x ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;
	}
	static topX(ae, currentY) {
		if (currentY === ae.top.y || ae.top.x === ae.bot.x) return ae.top.x;
		if (currentY === ae.bot.y) return ae.bot.x;
		return ae.bot.x + InternalClipper.roundToEven(ae.dx * (currentY - ae.bot.y));
	}
	static isHorizontal(ae) {
		return ae.dx === Number.NEGATIVE_INFINITY || ae.dx === Number.POSITIVE_INFINITY;
	}
	static isHeadingRightHorz(ae) {
		return ae.dx === Number.NEGATIVE_INFINITY;
	}
	static isHeadingLeftHorz(ae) {
		return ae.dx === Number.POSITIVE_INFINITY;
	}
	static getPolyType(ae) {
		return ae.localMin.polytype;
	}
	static isSamePolyType(ae1, ae2) {
		return ae1.localMin.polytype === ae2.localMin.polytype;
	}
	static setDx(ae) {
		ae.dx = ClipperBase.getDx(ae.bot, ae.top);
	}
	static nextVertex(ae) {
		return ae.windDx > 0 ? ae.vertexTop.next : ae.vertexTop.prev;
	}
	static prevPrevVertex(ae) {
		return ae.windDx > 0 ? ae.vertexTop.prev.prev : ae.vertexTop.next.next;
	}
	static isMaximaVertex(v) {
		return (v.flags & VertexFlags.LocalMax) !== VertexFlags.None;
	}
	static isMaximaEdge(ae) {
		return (ae.vertexTop.flags & VertexFlags.LocalMax) !== VertexFlags.None;
	}
	static getMaximaPair(ae) {
		let ae2 = ae.nextInAEL;
		while (ae2 !== null) {
			if (ae2.vertexTop === ae.vertexTop) return ae2;
			ae2 = ae2.nextInAEL;
		}
		return null;
	}
	boundingBoxesOverlap(p1, p2, p3, p4) {
		const min1x = p1.x < p2.x ? p1.x : p2.x;
		if ((p3.x > p4.x ? p3.x : p4.x) < min1x) return false;
		if ((p1.x > p2.x ? p1.x : p2.x) < (p3.x < p4.x ? p3.x : p4.x)) return false;
		const min1y = p1.y < p2.y ? p1.y : p2.y;
		if ((p3.y > p4.y ? p3.y : p4.y) < min1y) return false;
		return (p1.y > p2.y ? p1.y : p2.y) >= (p3.y < p4.y ? p3.y : p4.y);
	}
	clearSolutionOnly() {
		while (this.actives !== null) this.deleteFromAEL(this.actives);
		this.scanlineHeap.clear();
		this.scanlineArr.length = 0;
		this.disposeIntersectNodes();
		this.outrecList.length = 0;
		this.horzSegList.length = 0;
		this.horzJoinList.length = 0;
		this.collectCrossingOps = false;
		this.crossingOps.length = 0;
		this.sweepBands.length = 0;
		this.inputVertices.length = 0;
		this.inputTable = null;
		this.inputSideScans = 0;
		this.pendingRegions = null;
		this.topEdges = null;
		this.selFirst.length = 0;
		this.selOrder.length = 0;
	}
	clear() {
		this.clearSolutionOnly();
		this.minimaList.length = 0;
		this.vertexList.length = 0;
		this.attachedData.clear();
		this.currentLocMin = 0;
		this.isSortedMinimaList = false;
		this.hasOpenPaths = false;
	}
	reset() {
		if (!this.isSortedMinimaList) {
			this.minimaList.sort((a, b) => b.vertex.pt.y - a.vertex.pt.y || a.vertex.pt.x - b.vertex.pt.x);
			this.isSortedMinimaList = true;
		}
		this.scanlineHeap.clear();
		this.scanlineArr.length = 0;
		this.useScanlineArray = this.minimaList.length <= 16;
		this.currentBotY = 0;
		this.currentLocMin = 0;
		this.hasLocMin = this.minimaList.length > 0;
		this.nextLocMinY = this.hasLocMin ? this.minimaList[0].vertex.pt.y : 0;
		this.actives = null;
		this.sel = null;
		this.curXValidAtTop = false;
		this.succeeded = true;
	}
	upgradeScanlineStructureFromArray() {
		const arr = this.scanlineArr;
		for (let i = 0, len = arr.length; i < len; i++) {
			const y = arr[i];
			this.scanlineHeap.push(y);
		}
		arr.length = 0;
		this.useScanlineArray = false;
	}
	insertScanline(y) {
		if (this.useScanlineArray) {
			const arr = this.scanlineArr;
			for (let i = 0, len = arr.length; i < len; i++) if (arr[i] === y) return;
			arr.push(y);
			if (arr.length > 64) this.upgradeScanlineStructureFromArray();
			return;
		}
		this.scanlineHeap.push(y);
	}
	popScanline() {
		const hasLocMin = this.hasLocMin;
		const locMinY = this.nextLocMinY;
		if (this.useScanlineArray) {
			const arr = this.scanlineArr;
			const len = arr.length;
			if (len === 0) return hasLocMin ? locMinY : null;
			let bestIdx = 0;
			let bestY = arr[0];
			for (let i = 1; i < len; i++) {
				const v = arr[i];
				if (v > bestY) {
					bestY = v;
					bestIdx = i;
				}
			}
			if (hasLocMin && locMinY > bestY) return locMinY;
			arr[bestIdx] = arr[len - 1];
			arr.pop();
			return bestY;
		}
		const top = this.scanlineHeap.peek();
		if (top === null) return hasLocMin ? locMinY : null;
		if (hasLocMin && locMinY > top) return locMinY;
		this.scanlineHeap.pop();
		while (this.scanlineHeap.peek() === top) this.scanlineHeap.pop();
		return top;
	}
	hasLocMinAtY(y) {
		return this.hasLocMin && this.nextLocMinY === y;
	}
	popLocalMinima() {
		const lm = this.minimaList[this.currentLocMin++];
		this.hasLocMin = this.currentLocMin < this.minimaList.length;
		this.nextLocMinY = this.hasLocMin ? this.minimaList[this.currentLocMin].vertex.pt.y : 0;
		return lm;
	}
	addPath(path, polytype, isOpen = false) {
		const tmp = [path];
		this.addPaths(tmp, polytype, isOpen);
	}
	addPaths(paths, polytype, isOpen = false) {
		if (isOpen) this.hasOpenPaths = true;
		this.isSortedMinimaList = false;
		ClipperEngine.addPathsToVertexList(paths, polytype, isOpen, this.minimaList, this.vertexList);
	}
	addReuseableData(reuseableData) {
		if (reuseableData["minimaList"].length === 0) return;
		this.isSortedMinimaList = false;
		const copies = this.attachedData.has(reuseableData) ? ClipperBase.copyVertices(reuseableData["vertexList"]) : null;
		this.attachedData.add(reuseableData);
		for (const lm of reuseableData["minimaList"]) {
			const vertex = copies === null ? lm.vertex : copies.get(lm.vertex);
			this.minimaList.push(new LocalMinima(vertex, lm.polytype, lm.isOpen));
			if (lm.isOpen) this.hasOpenPaths = true;
		}
	}
	static copyVertices(heads) {
		const copies = /* @__PURE__ */ new Map();
		for (const head of heads) {
			const headCopy = new Vertex(head.pt, head.flags, null);
			copies.set(head, headCopy);
			let prev = headCopy;
			for (let v = head.next; v !== head; v = v.next) {
				const copy = new Vertex(v.pt, v.flags, prev);
				copies.set(v, copy);
				prev.next = copy;
				prev = copy;
			}
			prev.next = headCopy;
			headCopy.prev = prev;
		}
		return copies;
	}
	deleteFromAEL(ae) {
		const prev = ae.prevInAEL;
		const next = ae.nextInAEL;
		if (prev === null && next === null && ae !== this.actives) return;
		if (prev !== null) prev.nextInAEL = next;
		else this.actives = next;
		if (next !== null) next.prevInAEL = prev;
	}
	getBounds() {
		const bounds = {
			left: Number.MAX_SAFE_INTEGER,
			top: Number.MAX_SAFE_INTEGER,
			right: Number.MIN_SAFE_INTEGER,
			bottom: Number.MIN_SAFE_INTEGER
		};
		for (const t of this.vertexList) {
			let v = t;
			do {
				if (v.pt.x < bounds.left) bounds.left = v.pt.x;
				if (v.pt.x > bounds.right) bounds.right = v.pt.x;
				if (v.pt.y < bounds.top) bounds.top = v.pt.y;
				if (v.pt.y > bounds.bottom) bounds.bottom = v.pt.y;
				v = v.next;
			} while (v !== t);
		}
		return Rect64Utils.isEmpty(bounds) ? {
			left: 0,
			top: 0,
			right: 0,
			bottom: 0
		} : bounds;
	}
	executeInternal(ct, fillRule) {
		if (ct === ClipType.NoClip) {
			this.succeeded = true;
			return;
		}
		this.zCallbackInternal = this.getZCallback();
		this.fillrule = fillRule;
		this.cliptype = ct;
		this.reset();
		let y = this.popScanline();
		if (y === null) return;
		while (this.succeeded) {
			this.insertLocalMinimaIntoAEL(y);
			let ae;
			while ((ae = this.popHorz()) !== null) this.doHorizontal(ae);
			if (this.horzSegList.length > 0) {
				this.convertHorzSegsToJoins();
				this.horzSegList.length = 0;
			}
			this.currentBotY = y;
			const nextY = this.popScanline();
			if (nextY === null) break;
			y = nextY;
			this.doIntersections(y);
			this.doTopOfScanbeam(y);
			while ((ae = this.popHorz()) !== null) this.doHorizontal(ae);
		}
		if (this.succeeded) this.processHorzJoins();
	}
	insertLocalMinimaIntoAEL(botY) {
		let finger = null;
		while (this.hasLocMinAtY(botY)) {
			const localMinima = this.popLocalMinima();
			let leftBound;
			if ((localMinima.vertex.flags & VertexFlags.OpenStart) !== VertexFlags.None) leftBound = null;
			else {
				leftBound = new Active();
				leftBound.bot = localMinima.vertex.pt;
				leftBound.curX = localMinima.vertex.pt.x;
				leftBound.windDx = -1;
				leftBound.vertexTop = localMinima.vertex.prev;
				leftBound.top = localMinima.vertex.prev.pt;
				leftBound.outrec = null;
				leftBound.localMin = localMinima;
				ClipperBase.setDx(leftBound);
			}
			let rightBound;
			if ((localMinima.vertex.flags & VertexFlags.OpenEnd) !== VertexFlags.None) rightBound = null;
			else {
				rightBound = new Active();
				rightBound.bot = localMinima.vertex.pt;
				rightBound.curX = localMinima.vertex.pt.x;
				rightBound.windDx = 1;
				rightBound.vertexTop = localMinima.vertex.next;
				rightBound.top = localMinima.vertex.next.pt;
				rightBound.outrec = null;
				rightBound.localMin = localMinima;
				ClipperBase.setDx(rightBound);
			}
			if (leftBound !== null && rightBound !== null) {
				if (ClipperBase.isHorizontal(leftBound)) {
					if (ClipperBase.isHeadingRightHorz(leftBound)) {
						const tmp = leftBound;
						leftBound = rightBound;
						rightBound = tmp;
					}
				} else if (ClipperBase.isHorizontal(rightBound)) {
					if (ClipperBase.isHeadingLeftHorz(rightBound)) {
						const tmp = leftBound;
						leftBound = rightBound;
						rightBound = tmp;
					}
				} else if (leftBound.dx < rightBound.dx) {
					const tmp = leftBound;
					leftBound = rightBound;
					rightBound = tmp;
				}
			} else if (leftBound === null) {
				leftBound = rightBound;
				rightBound = null;
			}
			let contributing;
			leftBound.isLeftBound = true;
			this.insertLeftEdge(leftBound, finger);
			finger = leftBound;
			if (!this.hasOpenPaths) {
				this.setWindCountForClosedPathEdge(leftBound);
				contributing = this.isContributingClosed(leftBound);
			} else if (ClipperBase.isOpen(leftBound)) {
				this.setWindCountForOpenPathEdge(leftBound);
				contributing = this.isContributingOpen(leftBound);
			} else {
				this.setWindCountForClosedPathEdge(leftBound);
				contributing = this.isContributingClosed(leftBound);
			}
			if (rightBound !== null) {
				rightBound.windCount = leftBound.windCount;
				rightBound.windCount2 = leftBound.windCount2;
				this.insertRightEdge(leftBound, rightBound);
				if (contributing) {
					this.addLocalMinPoly(leftBound, rightBound, leftBound.bot, true);
					if (!ClipperBase.isHorizontal(leftBound)) this.checkJoinLeft(leftBound, leftBound.bot);
				}
				while (rightBound.nextInAEL !== null && this.isValidAelOrder(rightBound.nextInAEL, rightBound)) {
					this.intersectEdges(rightBound, rightBound.nextInAEL, rightBound.bot);
					this.swapPositionsInAEL(rightBound, rightBound.nextInAEL);
				}
				if (ClipperBase.isHorizontal(rightBound)) this.pushHorz(rightBound);
				else {
					this.checkJoinRight(rightBound, rightBound.bot);
					this.insertScanline(rightBound.top.y);
				}
			} else if (contributing && this.hasOpenPaths) this.startOpenPath(leftBound, leftBound.bot);
			if (ClipperBase.isHorizontal(leftBound)) this.pushHorz(leftBound);
			else this.insertScanline(leftBound.top.y);
		}
	}
	pushHorz(ae) {
		ae.nextInSEL = this.sel;
		this.sel = ae;
	}
	popHorz() {
		const ae = this.sel;
		if (ae === null) return null;
		this.sel = this.sel.nextInSEL;
		return ae;
	}
	doHorizontal(horz) {
		if (!this.hasOpenPaths) {
			this.doHorizontalClosed(horz);
			return;
		}
		const horzIsOpen = ClipperBase.isOpen(horz);
		const y = horz.bot.y;
		const hasZ = this.zCallbackInternal !== void 0;
		const vertexMax = horzIsOpen ? this.getCurrYMaximaVertexOpen(horz) : this.getCurrYMaximaVertex(horz);
		let isLeftToRight = this.resetHorzDirection(horz, vertexMax);
		let leftX2 = this.horzLeft;
		let rightX2 = this.horzRight;
		if (ClipperBase.isHotEdge(horz)) {
			const op = this.addOutPt(horz, horz.bot.z === void 0 ? {
				x: horz.curX,
				y
			} : {
				x: horz.curX,
				y,
				z: horz.bot.z
			});
			this.addToHorzSegList(op);
		}
		while (true) {
			let ae = isLeftToRight ? horz.nextInAEL : horz.prevInAEL;
			while (ae !== null) {
				if (ae.vertexTop === vertexMax) {
					if (ClipperBase.isHotEdge(horz) && this.isJoined(ae)) this.split(ae, ae.top);
					if (ClipperBase.isHotEdge(horz)) {
						while (horz.vertexTop !== vertexMax) {
							this.addOutPt(horz, horz.top);
							this.updateEdgeIntoAEL(horz);
						}
						if (isLeftToRight) this.addLocalMaxPoly(horz, ae, horz.top);
						else this.addLocalMaxPoly(ae, horz, horz.top);
					}
					this.deleteFromAEL(ae);
					this.deleteFromAEL(horz);
					return;
				}
				if (vertexMax !== horz.vertexTop || ClipperBase.isOpenEnd(horz)) {
					if (isLeftToRight && ae.curX > rightX2 || !isLeftToRight && ae.curX < leftX2) break;
					if (ae.curX === horz.top.x && !ClipperBase.isHorizontal(ae)) {
						const pt = ClipperBase.nextVertex(horz).pt;
						if (ClipperBase.isOpen(ae) && !ClipperBase.isSamePolyType(ae, horz) && !ClipperBase.isHotEdge(ae)) {
							if (isLeftToRight && ClipperBase.topX(ae, pt.y) > pt.x || !isLeftToRight && ClipperBase.topX(ae, pt.y) < pt.x) break;
						} else if (isLeftToRight && ClipperBase.topX(ae, pt.y) >= pt.x || !isLeftToRight && ClipperBase.topX(ae, pt.y) <= pt.x) break;
					}
				}
				const pt = {
					x: ae.curX,
					y
				};
				if (hasZ) this.collectCrossingOps = true;
				if (isLeftToRight) {
					this.intersectEdges(horz, ae, pt);
					this.swapPositionsInAEL(horz, ae);
					this.checkJoinLeft(ae, pt);
					if (hasZ) this.setCrossingZ(horz, ae, pt);
					horz.curX = ae.curX;
					ae = horz.nextInAEL;
				} else {
					this.intersectEdges(ae, horz, pt);
					this.swapPositionsInAEL(ae, horz);
					this.checkJoinRight(ae, pt);
					if (hasZ) this.setCrossingZ(ae, horz, pt);
					horz.curX = ae.curX;
					ae = horz.prevInAEL;
				}
				if (ClipperBase.isHotEdge(horz)) this.addToHorzSegList(this.getLastOp(horz));
			}
			if (horzIsOpen && ClipperBase.isOpenEnd(horz)) {
				if (ClipperBase.isHotEdge(horz)) {
					this.addOutPt(horz, horz.top);
					if (ClipperBase.isFront(horz)) horz.outrec.frontEdge = null;
					else horz.outrec.backEdge = null;
					horz.outrec = null;
				}
				this.deleteFromAEL(horz);
				return;
			}
			if (ClipperBase.nextVertex(horz).pt.y !== horz.top.y) break;
			if (ClipperBase.isHotEdge(horz)) this.addOutPt(horz, horz.top);
			this.updateEdgeIntoAEL(horz);
			isLeftToRight = this.resetHorzDirection(horz, vertexMax);
			leftX2 = this.horzLeft;
			rightX2 = this.horzRight;
		}
		if (ClipperBase.isHotEdge(horz)) {
			const op = this.addOutPt(horz, horz.top);
			this.addToHorzSegList(op);
		}
		this.updateEdgeIntoAEL(horz);
	}
	doHorizontalClosed(horz) {
		const y = horz.bot.y;
		const hasZ = this.zCallbackInternal !== void 0;
		const vertexMax = this.getCurrYMaximaVertex(horz);
		let isLeftToRight = this.resetHorzDirection(horz, vertexMax);
		let leftX2 = this.horzLeft;
		let rightX2 = this.horzRight;
		if (ClipperBase.isHotEdge(horz)) {
			const op = this.addOutPt(horz, horz.bot.z === void 0 ? {
				x: horz.curX,
				y
			} : {
				x: horz.curX,
				y,
				z: horz.bot.z
			});
			this.addToHorzSegList(op);
		}
		while (true) {
			let ae = isLeftToRight ? horz.nextInAEL : horz.prevInAEL;
			while (ae !== null) {
				if (ae.vertexTop === vertexMax) {
					if (ClipperBase.isHotEdge(horz) && this.isJoined(ae)) this.split(ae, ae.top);
					if (ClipperBase.isHotEdge(horz)) {
						while (horz.vertexTop !== vertexMax) {
							this.addOutPt(horz, horz.top);
							this.updateEdgeIntoAEL(horz);
						}
						if (isLeftToRight) this.addLocalMaxPoly(horz, ae, horz.top);
						else this.addLocalMaxPoly(ae, horz, horz.top);
					}
					this.deleteFromAEL(ae);
					this.deleteFromAEL(horz);
					return;
				}
				if (vertexMax !== horz.vertexTop) {
					if (isLeftToRight && ae.curX > rightX2 || !isLeftToRight && ae.curX < leftX2) break;
					if (ae.curX === horz.top.x && !ClipperBase.isHorizontal(ae)) {
						const nextPt = ClipperBase.nextVertex(horz).pt;
						const tx = ClipperBase.topX(ae, nextPt.y);
						if (isLeftToRight && tx >= nextPt.x || !isLeftToRight && tx <= nextPt.x) break;
					}
				}
				const pt = {
					x: ae.curX,
					y
				};
				if (hasZ) this.collectCrossingOps = true;
				if (isLeftToRight) {
					this.intersectEdges(horz, ae, pt);
					this.swapPositionsInAEL(horz, ae);
					this.checkJoinLeft(ae, pt);
					if (hasZ) this.setCrossingZ(horz, ae, pt);
					horz.curX = ae.curX;
					ae = horz.nextInAEL;
				} else {
					this.intersectEdges(ae, horz, pt);
					this.swapPositionsInAEL(ae, horz);
					this.checkJoinRight(ae, pt);
					if (hasZ) this.setCrossingZ(ae, horz, pt);
					horz.curX = ae.curX;
					ae = horz.prevInAEL;
				}
				if (ClipperBase.isHotEdge(horz)) this.addToHorzSegList(this.getLastOp(horz));
			}
			if (ClipperBase.nextVertex(horz).pt.y !== horz.top.y) break;
			if (ClipperBase.isHotEdge(horz)) this.addOutPt(horz, horz.top);
			this.updateEdgeIntoAEL(horz);
			isLeftToRight = this.resetHorzDirection(horz, vertexMax);
			leftX2 = this.horzLeft;
			rightX2 = this.horzRight;
		}
		if (ClipperBase.isHotEdge(horz)) {
			const op = this.addOutPt(horz, horz.top);
			this.addToHorzSegList(op);
		}
		this.updateEdgeIntoAEL(horz);
	}
	convertHorzSegsToJoins() {
		const list = this.horzSegList;
		let k = 0;
		for (let i = 0, len = list.length; i < len; i++) {
			const hs = list[i];
			if (this.updateHorzSegment(hs)) list[k++] = hs;
		}
		if (k < 2) return;
		list.length = k;
		this.horzSegList.sort(compareHorzSegments);
		let sorted = true;
		for (let i = 0; i < k - 1; i++) {
			const hs1 = this.horzSegList[i];
			for (let j = i + 1; j < k; j++) {
				const hs2 = this.horzSegList[j];
				if (hs2.leftOp.pt.x >= hs1.rightOp.pt.x) {
					if (sorted) break;
					continue;
				}
				if (hs2.leftToRight === hs1.leftToRight || hs2.rightOp.pt.x <= hs1.leftOp.pt.x) continue;
				const hs2LeftX = hs2.leftOp.pt.x;
				const currY = hs1.leftOp.pt.y;
				if (hs1.leftToRight) {
					while (hs1.leftOp.next.pt.y === currY && hs1.leftOp.next.pt.x <= hs2.leftOp.pt.x) hs1.leftOp = hs1.leftOp.next;
					while (hs2.leftOp.prev.pt.y === currY && hs2.leftOp.prev.pt.x <= hs1.leftOp.pt.x) hs2.leftOp = hs2.leftOp.prev;
					const join = new HorzJoin(this.duplicateOp(hs1.leftOp, true), this.duplicateOp(hs2.leftOp, false));
					this.horzJoinList.push(join);
				} else {
					while (hs1.leftOp.prev.pt.y === currY && hs1.leftOp.prev.pt.x <= hs2.leftOp.pt.x) hs1.leftOp = hs1.leftOp.prev;
					while (hs2.leftOp.next.pt.y === currY && hs2.leftOp.next.pt.x <= hs1.leftOp.pt.x) hs2.leftOp = hs2.leftOp.next;
					const join = new HorzJoin(this.duplicateOp(hs2.leftOp, true), this.duplicateOp(hs1.leftOp, false));
					this.horzJoinList.push(join);
				}
				sorted = sorted && hs2.leftOp.pt.x === hs2LeftX;
			}
		}
	}
	updateHorzSegment(hs) {
		const op = hs.leftOp;
		const outrec = this.getRealOutRec(op.outrec);
		const outrecHasEdges = outrec.frontEdge !== null;
		const currY = op.pt.y;
		let opP = op;
		let opN = op;
		if (outrecHasEdges) {
			const opA = outrec.pts;
			const opZ = opA.next;
			while (opP !== opZ && opP.prev.pt.y === currY) opP = opP.prev;
			while (opN !== opA && opN.next.pt.y === currY) opN = opN.next;
		} else {
			while (opP.prev !== opN && opP.prev.pt.y === currY) opP = opP.prev;
			while (opN.next !== opP && opN.next.pt.y === currY) opN = opN.next;
		}
		const result = this.setHorzSegHeadingForward(hs, opP, opN) && hs.leftOp.horz === null;
		if (result) hs.leftOp.horz = hs;
		else hs.rightOp = null;
		return result;
	}
	setHorzSegHeadingForward(hs, opP, opN) {
		if (opP.pt.x === opN.pt.x) return false;
		if (opP.pt.x < opN.pt.x) {
			hs.leftOp = opP;
			hs.rightOp = opN;
			hs.leftToRight = true;
		} else {
			hs.leftOp = opN;
			hs.rightOp = opP;
			hs.leftToRight = false;
		}
		return true;
	}
	duplicateOp(op, insertAfter) {
		const result = new OutPt(op.pt, op.outrec);
		if (insertAfter) {
			result.next = op.next;
			result.next.prev = result;
			result.prev = op;
			op.next = result;
		} else {
			result.prev = op.prev;
			result.prev.next = result;
			result.next = op;
			op.prev = result;
		}
		return result;
	}
	getRealOutRec(outRec) {
		while (outRec !== null && outRec.pts === null) outRec = outRec.owner;
		return outRec;
	}
	doIntersections(y) {
		if (this.buildIntersectList(y)) {
			this.processIntersectList();
			this.disposeIntersectNodes();
		}
	}
	doTopOfScanbeam(y) {
		if (this.curXValidAtTop) {
			this.curXValidAtTop = false;
			for (let ae = this.topEdges; ae !== null; ae = ae.nextAtTop) {
				if (ae.prevInAEL !== null ? ae.prevInAEL.nextInAEL !== ae : this.actives !== ae) continue;
				if (ClipperBase.isMaximaEdge(ae)) this.doMaxima(ae);
				else this.doIntermediateVertex(ae);
			}
			return;
		}
		let ae = this.actives;
		while (ae !== null) {
			if (ae.top.y === y) {
				ae.curX = ae.top.x;
				if (ClipperBase.isMaximaEdge(ae)) {
					ae = this.doMaxima(ae);
					continue;
				} else this.doIntermediateVertex(ae);
			} else ae.curX = ClipperBase.topX(ae, y);
			ae = ae.nextInAEL;
		}
	}
	doIntermediateVertex(ae) {
		if (ClipperBase.isHotEdge(ae)) this.addOutPt(ae, ae.top);
		this.updateEdgeIntoAEL(ae);
		if (ClipperBase.isHorizontal(ae)) this.pushHorz(ae);
	}
	processHorzJoins() {
		let lastSplit = null;
		for (const j of this.horzJoinList) {
			const or1 = this.getRealOutRec(j.op1.outrec);
			const or2 = this.getRealOutRec(j.op2.outrec);
			const op1b = j.op1.next;
			const op2b = j.op2.prev;
			j.op1.next = j.op2;
			j.op2.prev = j.op1;
			op1b.prev = op2b;
			op2b.next = op1b;
			if (or1 === or2) {
				or1.isSweepRing = false;
				const or2New = this.newOutRec();
				or2New.hasRoundedPt = or1.hasRoundedPt;
				or2New.pts = op1b;
				let or2Bounds = null;
				if (this.usingPolytree && or1 === lastSplit) or2Bounds = this.fixOutRecPtsGetBounds(or2New);
				else this.fixOutRecPts(or2New);
				if (or1.pts.outrec === or2New) {
					or1.pts = j.op1;
					or1.pts.outrec = or1;
				}
				if (this.usingPolytree) {
					if (this.path1InsidePath2(or1.pts, or2New.pts, void 0, null, or2Bounds)) {
						[or2New.pts, or1.pts] = [or1.pts, or2New.pts];
						this.fixOutRecPts(or1);
						this.fixOutRecPts(or2New);
						or2New.owner = or1;
					} else if (this.path1InsidePath2(or2New.pts, or1.pts)) or2New.owner = or1;
					else or2New.owner = or1.owner;
					if (or1.splits === null) or1.splits = [];
					or1.splits.push(or2New.idx);
					lastSplit = or2New;
				} else or2New.owner = or1;
			} else {
				if (!or2.isSweepRing || or1.isSweepOuter !== or2.isSweepOuter) or1.isSweepRing = false;
				or2.isSweepRing = false;
				or2.pts = null;
				if (or2.hasRoundedPt) or1.hasRoundedPt = true;
				if (this.usingPolytree) {
					this.setOwner(or2, or1);
					this.moveSplits(or2, or1);
				} else or2.owner = or1;
			}
		}
	}
	fixOutRecPts(outrec) {
		let op = outrec.pts;
		do {
			op.outrec = outrec;
			op = op.next;
		} while (op !== outrec.pts);
	}
	fixOutRecPtsGetBounds(outrec) {
		let op = outrec.pts;
		let left = op.pt.x, top = op.pt.y, right = left, bottom = top;
		do {
			op.outrec = outrec;
			const x = op.pt.x, y = op.pt.y;
			if (x < left) left = x;
			else if (x > right) right = x;
			if (y < top) top = y;
			else if (y > bottom) bottom = y;
			op = op.next;
		} while (op !== outrec.pts);
		return {
			left,
			top,
			right,
			bottom
		};
	}
	path1InsidePath2(op1, op2, owner, index = null, bounds = null) {
		let pip = PointInPolygonResult.IsOn;
		let op = op1;
		do {
			const pt = op.pt;
			switch (index !== null ? index.pointInPolygon(pt) : bounds !== null && (pt.x < bounds.left || pt.x > bounds.right || pt.y < bounds.top || pt.y > bounds.bottom) ? PointInPolygonResult.IsOutside : this.pointInOpPolygon(pt, op2)) {
				case PointInPolygonResult.IsOutside:
					if (pip === PointInPolygonResult.IsOutside) return false;
					pip = PointInPolygonResult.IsOutside;
					break;
				case PointInPolygonResult.IsInside:
					if (pip === PointInPolygonResult.IsInside) return true;
					pip = PointInPolygonResult.IsInside;
			}
			op = op.next;
		} while (op !== op1);
		const clean2 = owner !== void 0 ? this.ownerCleanPath(owner) : this.getCleanPath(op2);
		return InternalClipper.path2ContainsPath1(this.getCleanPath(op1), clean2);
	}
	ownerCleanPath(owner) {
		let path = owner.cleanPath;
		if (path === null) {
			path = this.getCleanPath(owner.pts);
			owner.cleanPath = path;
		}
		return path;
	}
	path1InsideOwner(op1, owner) {
		if (owner.path.length <= this.pipIndexThreshold) return this.path1InsidePath2(op1, owner.pts, owner);
		let index = owner.pipIndex;
		if (index === null) {
			index = new StripeIndex();
			index.buildFromRing(owner.pts);
			owner.pipIndex = index;
		}
		return this.path1InsidePath2(op1, owner.pts, owner, index.empty ? null : index);
	}
	pointInOpPolygon(pt, op) {
		if (op === op.next || op.prev === op.next) return PointInPolygonResult.IsOutside;
		let op2 = op;
		do {
			if (op.pt.y !== pt.y) break;
			op = op.next;
		} while (op !== op2);
		if (op.pt.y === pt.y) return PointInPolygonResult.IsOutside;
		let isAbove = op.pt.y < pt.y;
		const startingAbove = isAbove;
		let val = 0;
		op2 = op.next;
		while (op2 !== op) {
			if (isAbove) while (op2 !== op && op2.pt.y < pt.y) op2 = op2.next;
			else while (op2 !== op && op2.pt.y > pt.y) op2 = op2.next;
			if (op2 === op) break;
			if (op2.pt.y === pt.y) {
				if (op2.pt.x === pt.x || op2.pt.y === op2.prev.pt.y && pt.x < op2.prev.pt.x !== pt.x < op2.pt.x) return PointInPolygonResult.IsOn;
				op2 = op2.next;
				if (op2 === op) break;
				continue;
			}
			if (op2.pt.x <= pt.x || op2.prev.pt.x <= pt.x) {
				if (op2.prev.pt.x < pt.x && op2.pt.x < pt.x) val = 1 - val;
				else {
					const d = InternalClipper.crossProductSign(op2.prev.pt, op2.pt, pt);
					if (d === 0) return PointInPolygonResult.IsOn;
					if (d < 0 === isAbove) val = 1 - val;
				}
			}
			isAbove = !isAbove;
			op2 = op2.next;
		}
		if (isAbove === startingAbove) return val === 0 ? PointInPolygonResult.IsOutside : PointInPolygonResult.IsInside;
		{
			const d = InternalClipper.crossProductSign(op2.prev.pt, op2.pt, pt);
			if (d === 0) return PointInPolygonResult.IsOn;
			if (d < 0 === isAbove) val = 1 - val;
		}
		return val === 0 ? PointInPolygonResult.IsOutside : PointInPolygonResult.IsInside;
	}
	getCleanPath(op) {
		const result = [];
		let op2 = op;
		while (op2.next !== op && (op2.pt.x === op2.next.pt.x && op2.pt.x === op2.prev.pt.x || op2.pt.y === op2.next.pt.y && op2.pt.y === op2.prev.pt.y)) op2 = op2.next;
		result.push(op2.pt);
		let prevOp = op2;
		op2 = op2.next;
		while (op2 !== op) {
			if ((op2.pt.x !== op2.next.pt.x || op2.pt.x !== prevOp.pt.x) && (op2.pt.y !== op2.next.pt.y || op2.pt.y !== prevOp.pt.y)) {
				result.push(op2.pt);
				prevOp = op2;
			}
			op2 = op2.next;
		}
		return result;
	}
	moveSplits(fromOr, toOr) {
		if (fromOr.splits === null) return;
		if (toOr.splits === null) toOr.splits = [];
		for (const i of fromOr.splits) if (i !== toOr.idx) toOr.splits.push(i);
		fromOr.splits = null;
	}
	buildIntersectList(topY) {
		if (this.actives?.nextInAEL === null) return false;
		if (!this.adjustCurrXAndFindSelWindows(topY)) {
			this.curXValidAtTop = true;
			return false;
		}
		const selLo = this.selLo, selHi = this.selHi, selFirst = this.selFirst, selOrder = this.selOrder;
		let windows = selLo.length;
		for (let n = selOrder.length, end = selHi[windows - 1]; n < end; n++) selOrder.push(selFirst[0]);
		for (let k = 0; k < windows; k++) {
			let ae = selFirst[k];
			for (let i = selLo[k], hi = selHi[k]; i < hi; i++, ae = ae.nextInAEL) selOrder[i] = ae;
		}
		for (let half = 1; windows > 0; half *= 2) {
			const block = half * 2;
			let kept = 0;
			for (let k = 0; k < windows; k++) {
				const lo = selLo[k], hi = selHi[k];
				let mid = Math.floor(lo / block) * block + half;
				if (mid <= lo) mid += block;
				for (; mid < hi; mid += block) this.mergeSelRange(mid - half > lo ? mid - half : lo, mid, mid + half < hi ? mid + half : hi, topY);
				if (Math.floor(lo / block) !== Math.floor((hi - 1) / block)) {
					selLo[kept] = lo;
					selHi[kept++] = hi;
				}
			}
			windows = kept;
		}
		return this.intersectList.length > 0;
	}
	mergeSelRange(lo, mid, hi, topY) {
		const sel = this.selOrder;
		if (sel[mid - 1].curX <= sel[mid].curX) return;
		while (lo < mid && mid < hi) {
			const right = sel[mid];
			if (right.curX < sel[lo].curX) {
				for (let i = mid; i > lo; i--) {
					this.addNewIntersectNode(sel[i - 1], right, topY);
					sel[i] = sel[i - 1];
				}
				sel[lo] = right;
				mid++;
			}
			lo++;
		}
	}
	addToSelWindow(e, i, maxX) {
		const selLo = this.selLo, selHi = this.selHi, selMaxX = this.selMaxX, selFirst = this.selFirst;
		const x = e.curX;
		let lo = i;
		let first = e;
		for (;;) {
			const last = selLo.length - 1;
			const base = last < 0 ? 0 : selHi[last];
			for (let prev = first.prevInAEL; lo > base && prev.curX > x; prev = prev.prevInAEL) {
				first = prev;
				lo--;
			}
			if (lo > base || last < 0 || selMaxX[last] <= x) break;
			lo = selLo[last];
			first = selFirst[last];
			selLo.pop();
			selHi.pop();
			selMaxX.pop();
			selFirst.pop();
		}
		selLo.push(lo);
		selHi.push(i + 1);
		selMaxX.push(maxX);
		selFirst.push(first);
	}
	processIntersectList() {
		this.intersectList.sort(compareIntersectNodes);
		const hasZ = this.zCallbackInternal !== void 0;
		for (let i = 0; i < this.intersectList.length; ++i) {
			if (!this.edgesAdjacentInAEL(this.intersectList[i])) {
				let j = i + 1;
				while (!this.edgesAdjacentInAEL(this.intersectList[j])) j++;
				[this.intersectList[j], this.intersectList[i]] = [this.intersectList[i], this.intersectList[j]];
			}
			const node = this.intersectList[i];
			if (hasZ) this.collectCrossingOps = true;
			this.intersectEdges(node.edge1, node.edge2, node.pt);
			this.swapPositionsInAEL(node.edge1, node.edge2);
			node.edge1.curX = node.pt.x;
			node.edge2.curX = node.pt.x;
			this.checkJoinLeft(node.edge2, node.pt, true);
			this.checkJoinRight(node.edge1, node.pt, true);
			if (hasZ) this.setCrossingZ(node.edge1, node.edge2, node.pt);
		}
	}
	edgesAdjacentInAEL(inode) {
		return inode.edge1.nextInAEL === inode.edge2 || inode.edge1.prevInAEL === inode.edge2;
	}
	adjustCurrXAndFindSelWindows(topY) {
		this.selLo.length = 0;
		this.selHi.length = 0;
		this.selMaxX.length = 0;
		this.selFirst.length = 0;
		let ae = this.actives;
		let tail = null;
		this.topEdges = null;
		let maxX = Number.NEGATIVE_INFINITY;
		let i = 0;
		while (ae !== null) {
			let x;
			if (topY === ae.top.y) {
				x = ae.top.x;
				ae.nextAtTop = null;
				if (tail === null) this.topEdges = ae;
				else tail.nextAtTop = ae;
				tail = ae;
			} else x = ae.bot.x + InternalClipper.roundToEven(ae.dx * (topY - ae.bot.y));
			ae.curX = x;
			if (x < maxX) this.addToSelWindow(ae, i, maxX);
			else maxX = x;
			ae = ae.nextInAEL;
			i++;
		}
		return this.selLo.length > 0;
	}
	doMaxima(ae) {
		const prevE = ae.prevInAEL;
		let nextE = ae.nextInAEL;
		if (ClipperBase.isOpenEnd(ae)) {
			if (ClipperBase.isHotEdge(ae)) this.addOutPt(ae, ae.top);
			if (ClipperBase.isHorizontal(ae)) return nextE;
			if (ClipperBase.isHotEdge(ae)) {
				if (ClipperBase.isFront(ae)) ae.outrec.frontEdge = null;
				else ae.outrec.backEdge = null;
				ae.outrec = null;
			}
			this.deleteFromAEL(ae);
			return nextE;
		}
		const maxPair = ClipperBase.getMaximaPair(ae);
		if (maxPair === null) return nextE;
		if (this.isJoined(ae)) this.split(ae, ae.top);
		if (this.isJoined(maxPair)) this.split(maxPair, maxPair.top);
		while (nextE !== maxPair) {
			this.intersectEdges(ae, nextE, ae.top);
			this.swapPositionsInAEL(ae, nextE);
			nextE = ae.nextInAEL;
		}
		if (ClipperBase.isOpen(ae)) {
			if (ClipperBase.isHotEdge(ae)) this.addLocalMaxPoly(ae, maxPair, ae.top);
			this.deleteFromAEL(maxPair);
			this.deleteFromAEL(ae);
			return prevE !== null ? prevE.nextInAEL : this.actives;
		}
		if (ClipperBase.isHotEdge(ae)) this.addLocalMaxPoly(ae, maxPair, ae.top);
		this.deleteFromAEL(ae);
		this.deleteFromAEL(maxPair);
		return prevE !== null ? prevE.nextInAEL : this.actives;
	}
	updateEdgeIntoAEL(ae) {
		ae.bot = ae.top;
		ae.vertexTop = ClipperBase.nextVertex(ae);
		ae.top = ae.vertexTop.pt;
		ae.curX = ae.bot.x;
		ClipperBase.setDx(ae);
		if (this.isJoined(ae)) this.split(ae, ae.bot);
		if (ClipperBase.isHorizontal(ae)) {
			if (!this.hasOpenPaths) this.trimHorz(ae, this.preserveCollinear);
			else if (!ClipperBase.isOpen(ae)) this.trimHorz(ae, this.preserveCollinear);
			return;
		}
		this.insertScanline(ae.top.y);
		const bot = ae.bot;
		let prev = ae.prevInAEL;
		while (prev !== null && prev.bot.x === bot.x && prev.bot.y === bot.y && !ClipperBase.isHorizontal(prev) && InternalClipper.crossProductSign(prev.top, bot, ae.top) > 0) {
			this.intersectEdges(prev, ae, bot);
			this.swapPositionsInAEL(prev, ae);
			prev = ae.prevInAEL;
		}
		let next = ae.nextInAEL;
		while (next !== null && next.bot.x === bot.x && next.bot.y === bot.y && !ClipperBase.isHorizontal(next) && InternalClipper.crossProductSign(next.top, bot, ae.top) < 0) {
			this.intersectEdges(ae, next, bot);
			this.swapPositionsInAEL(ae, next);
			next = ae.nextInAEL;
		}
		this.checkJoinLeft(ae, ae.bot);
		this.checkJoinRight(ae, ae.bot, true);
	}
	trimHorz(horzEdge, preserveCollinear) {
		let wasTrimmed = false;
		let pt = ClipperBase.nextVertex(horzEdge).pt;
		while (pt.y === horzEdge.top.y) {
			if (preserveCollinear && pt.x < horzEdge.top.x !== horzEdge.bot.x < horzEdge.top.x) break;
			horzEdge.vertexTop = ClipperBase.nextVertex(horzEdge);
			horzEdge.top = pt;
			wasTrimmed = true;
			if (ClipperBase.isMaximaVertex(horzEdge.vertexTop)) break;
			pt = ClipperBase.nextVertex(horzEdge).pt;
		}
		if (wasTrimmed) ClipperBase.setDx(horzEdge);
	}
	addToHorzSegList(op) {
		if (op.outrec.isOpen) return;
		this.horzSegList.push(new HorzSegment(op));
	}
	addNewIntersectNode(ae1, ae2, topY) {
		let ip = InternalClipper.getLineIntersectPt(ae1.bot, ae1.top, ae2.bot, ae2.top);
		if (ip === null) ip = {
			x: ae1.curX,
			y: topY
		};
		if (ip.y > this.currentBotY || ip.y < topY) {
			const absDx1 = Math.abs(ae1.dx);
			const absDx2 = Math.abs(ae2.dx);
			if (absDx1 > 100 || absDx2 > 100) {
				const ae = absDx1 > absDx2 ? ae1 : ae2;
				const botY = this.currentBotY;
				ip = InternalClipper.getClosestPtOnSegment(ip, {
					x: ClipperBase.topX(ae, botY),
					y: botY
				}, {
					x: ClipperBase.topX(ae, topY),
					y: topY
				});
				if (ip.y < topY) ip.y = topY;
				else if (ip.y > botY) ip.y = botY;
			} else {
				if (ip.y < topY) ip.y = topY;
				else ip.y = this.currentBotY;
				if (absDx1 < absDx2) ip.x = ClipperBase.topX(ae1, ip.y);
				else ip.x = ClipperBase.topX(ae2, ip.y);
			}
		}
		const node = createIntersectNode(ip, ae1, ae2);
		this.intersectList.push(node);
	}
	getCurrYMaximaVertexOpen(ae) {
		let result = ae.vertexTop;
		if (ae.windDx > 0) while (result.next.pt.y === result.pt.y && (result.flags & (VertexFlags.OpenEnd | VertexFlags.LocalMax)) === VertexFlags.None) result = result.next;
		else while (result.prev.pt.y === result.pt.y && (result.flags & (VertexFlags.OpenEnd | VertexFlags.LocalMax)) === VertexFlags.None) result = result.prev;
		if (!ClipperBase.isMaximaVertex(result)) result = null;
		return result;
	}
	getCurrYMaximaVertex(ae) {
		let result = ae.vertexTop;
		if (ae.windDx > 0) while (result.next.pt.y === result.pt.y) result = result.next;
		else while (result.prev.pt.y === result.pt.y) result = result.prev;
		if (!ClipperBase.isMaximaVertex(result)) result = null;
		return result;
	}
	resetHorzDirection(horz, vertexMax) {
		if (horz.bot.x === horz.top.x) {
			this.horzLeft = horz.curX;
			this.horzRight = horz.curX;
			let ae = horz.nextInAEL;
			while (ae !== null && ae.vertexTop !== vertexMax) ae = ae.nextInAEL;
			return ae !== null;
		}
		if (horz.curX < horz.top.x) {
			this.horzLeft = horz.curX;
			this.horzRight = horz.top.x;
			return true;
		} else {
			this.horzLeft = horz.top.x;
			this.horzRight = horz.curX;
			return false;
		}
	}
	getLastOp(hotEdge) {
		const outrec = hotEdge.outrec;
		return hotEdge === outrec.frontEdge ? outrec.pts : outrec.pts.next;
	}
	insertLeftEdge(ae, finger) {
		if (this.actives === null) {
			ae.prevInAEL = null;
			ae.nextInAEL = null;
			this.actives = ae;
		} else if (!this.isValidAelOrder(this.actives, ae)) {
			ae.prevInAEL = null;
			ae.nextInAEL = this.actives;
			this.actives.prevInAEL = ae;
			this.actives = ae;
		} else {
			let ae2 = this.actives;
			if (finger !== null && finger.curX < ae.curX && (finger.prevInAEL === null || finger.prevInAEL.curX < ae.curX)) ae2 = finger;
			while (ae2.nextInAEL !== null && this.isValidAelOrder(ae2.nextInAEL, ae)) ae2 = ae2.nextInAEL;
			if (ae2.joinWith === JoinWith.Right) ae2 = ae2.nextInAEL;
			ae.nextInAEL = ae2.nextInAEL;
			if (ae2.nextInAEL !== null) ae2.nextInAEL.prevInAEL = ae;
			ae.prevInAEL = ae2;
			ae2.nextInAEL = ae;
		}
	}
	insertRightEdge(ae1, ae2) {
		ae2.nextInAEL = ae1.nextInAEL;
		if (ae1.nextInAEL !== null) ae1.nextInAEL.prevInAEL = ae2;
		ae2.prevInAEL = ae1;
		ae1.nextInAEL = ae2;
	}
	setWindCountForOpenPathEdge(ae) {
		let ae2 = this.actives;
		if (this.fillrule === FillRule.EvenOdd) {
			let cnt1 = 0, cnt2 = 0;
			while (ae2 !== ae) {
				if (ClipperBase.getPolyType(ae2) === PathType.Clip) cnt2++;
				else if (!ClipperBase.isOpen(ae2)) cnt1++;
				ae2 = ae2.nextInAEL;
			}
			ae.windCount = ClipperBase.isOdd(cnt1) ? 1 : 0;
			ae.windCount2 = ClipperBase.isOdd(cnt2) ? 1 : 0;
		} else while (ae2 !== ae) {
			if (ClipperBase.getPolyType(ae2) === PathType.Clip) ae.windCount2 += ae2.windDx;
			else if (!ClipperBase.isOpen(ae2)) ae.windCount += ae2.windDx;
			ae2 = ae2.nextInAEL;
		}
	}
	setWindCountForClosedPathEdge(ae) {
		let ae2 = ae.prevInAEL;
		const pt = ClipperBase.getPolyType(ae);
		if (!this.hasOpenPaths) {
			while (ae2 !== null && ClipperBase.getPolyType(ae2) !== pt) ae2 = ae2.prevInAEL;
			if (ae2 === null) {
				ae.windCount = ae.windDx;
				ae2 = this.actives;
			} else if (this.fillrule === FillRule.EvenOdd) {
				ae.windCount = ae.windDx;
				ae.windCount2 = ae2.windCount2;
				ae2 = ae2.nextInAEL;
			} else {
				if (ae2.windCount * ae2.windDx < 0) {
					if (Math.abs(ae2.windCount) > 1) {
						if (ae2.windDx * ae.windDx < 0) ae.windCount = ae2.windCount;
						else ae.windCount = ae2.windCount + ae.windDx;
					} else ae.windCount = ae.windDx;
				} else if (ae2.windDx * ae.windDx < 0) ae.windCount = ae2.windCount;
				else ae.windCount = ae2.windCount + ae.windDx;
				ae.windCount2 = ae2.windCount2;
				ae2 = ae2.nextInAEL;
			}
			if (this.fillrule === FillRule.EvenOdd) while (ae2 !== ae) {
				if (ClipperBase.getPolyType(ae2) !== pt) ae.windCount2 = ae.windCount2 === 0 ? 1 : 0;
				ae2 = ae2.nextInAEL;
			}
			else while (ae2 !== ae) {
				if (ClipperBase.getPolyType(ae2) !== pt) ae.windCount2 += ae2.windDx;
				ae2 = ae2.nextInAEL;
			}
			return;
		}
		while (ae2 !== null && (ClipperBase.getPolyType(ae2) !== pt || ClipperBase.isOpen(ae2))) ae2 = ae2.prevInAEL;
		if (ae2 === null) {
			ae.windCount = ae.windDx;
			ae2 = this.actives;
		} else if (this.fillrule === FillRule.EvenOdd) {
			ae.windCount = ae.windDx;
			ae.windCount2 = ae2.windCount2;
			ae2 = ae2.nextInAEL;
		} else {
			if (ae2.windCount * ae2.windDx < 0) {
				if (Math.abs(ae2.windCount) > 1) {
					if (ae2.windDx * ae.windDx < 0) ae.windCount = ae2.windCount;
					else ae.windCount = ae2.windCount + ae.windDx;
				} else ae.windCount = ClipperBase.isOpen(ae) ? 1 : ae.windDx;
			} else if (ae2.windDx * ae.windDx < 0) ae.windCount = ae2.windCount;
			else ae.windCount = ae2.windCount + ae.windDx;
			ae.windCount2 = ae2.windCount2;
			ae2 = ae2.nextInAEL;
		}
		if (this.fillrule === FillRule.EvenOdd) while (ae2 !== ae) {
			if (ClipperBase.getPolyType(ae2) !== pt && !ClipperBase.isOpen(ae2)) ae.windCount2 = ae.windCount2 === 0 ? 1 : 0;
			ae2 = ae2.nextInAEL;
		}
		else while (ae2 !== ae) {
			if (ClipperBase.getPolyType(ae2) !== pt && !ClipperBase.isOpen(ae2)) ae.windCount2 += ae2.windDx;
			ae2 = ae2.nextInAEL;
		}
	}
	isContributingOpen(ae) {
		let isInClip, isInSubj;
		switch (this.fillrule) {
			case FillRule.Positive:
				isInSubj = ae.windCount > 0;
				isInClip = ae.windCount2 > 0;
				break;
			case FillRule.Negative:
				isInSubj = ae.windCount < 0;
				isInClip = ae.windCount2 < 0;
				break;
			default:
				isInSubj = ae.windCount !== 0;
				isInClip = ae.windCount2 !== 0;
		}
		switch (this.cliptype) {
			case ClipType.Intersection: return isInClip;
			case ClipType.Union: return !isInSubj && !isInClip;
			default: return !isInClip;
		}
	}
	isContributingClosed(ae) {
		switch (this.fillrule) {
			case FillRule.Positive:
				if (ae.windCount !== 1) return false;
				break;
			case FillRule.Negative:
				if (ae.windCount !== -1) return false;
				break;
			case FillRule.NonZero: if (Math.abs(ae.windCount) !== 1) return false;
		}
		switch (this.cliptype) {
			case ClipType.Intersection: return this.fillrule === FillRule.Positive ? ae.windCount2 > 0 : this.fillrule === FillRule.Negative ? ae.windCount2 < 0 : ae.windCount2 !== 0;
			case ClipType.Union: return this.fillrule === FillRule.Positive ? ae.windCount2 <= 0 : this.fillrule === FillRule.Negative ? ae.windCount2 >= 0 : ae.windCount2 === 0;
			case ClipType.Difference: {
				const result = this.fillrule === FillRule.Positive ? ae.windCount2 <= 0 : this.fillrule === FillRule.Negative ? ae.windCount2 >= 0 : ae.windCount2 === 0;
				return ClipperBase.getPolyType(ae) === PathType.Subject ? result : !result;
			}
			case ClipType.Xor: return true;
			default: return false;
		}
	}
	addLocalMinPoly(ae1, ae2, pt, isNew = false) {
		const outrec = this.newOutRec();
		ae1.outrec = outrec;
		ae2.outrec = outrec;
		if (ClipperBase.isOpen(ae1)) {
			outrec.owner = null;
			outrec.isOpen = true;
			if (ae1.windDx > 0) this.setSides(outrec, ae1, ae2);
			else this.setSides(outrec, ae2, ae1);
		} else {
			outrec.isOpen = false;
			const prevHotEdge = ClipperBase.getPrevHotEdge(ae1);
			if (prevHotEdge !== null) {
				if (this.usingPolytree) this.setOwner(outrec, prevHotEdge.outrec, true);
				outrec.owner = prevHotEdge.outrec;
				if (this.outrecIsAscending(prevHotEdge) === isNew) this.setSides(outrec, ae2, ae1);
				else this.setSides(outrec, ae1, ae2);
			} else {
				outrec.owner = null;
				if (isNew) this.setSides(outrec, ae1, ae2);
				else this.setSides(outrec, ae2, ae1);
			}
		}
		const op = new OutPt(pt, outrec);
		outrec.pts = op;
		return op;
	}
	outrecIsAscending(hotEdge) {
		return hotEdge === hotEdge.outrec.frontEdge;
	}
	newOutRec() {
		const result = new OutRec();
		result.idx = this.outrecList.length;
		this.outrecList.push(result);
		return result;
	}
	startOpenPath(ae, pt) {
		const outrec = this.newOutRec();
		outrec.isOpen = true;
		if (ae.windDx > 0) {
			outrec.frontEdge = ae;
			outrec.backEdge = null;
		} else {
			outrec.frontEdge = null;
			outrec.backEdge = ae;
		}
		ae.outrec = outrec;
		const op = new OutPt(pt, outrec);
		outrec.pts = op;
		return op;
	}
	checkJoinLeft(ae, pt, checkCurrX = false) {
		const prev = ae.prevInAEL;
		if (prev === null) return;
		if (!checkCurrX && ae.curX !== prev.curX) return;
		if (!ClipperBase.isHotEdge(ae) || !ClipperBase.isHotEdge(prev) || ClipperBase.isHorizontal(ae) || ClipperBase.isHorizontal(prev) || ClipperBase.isOpen(ae) || ClipperBase.isOpen(prev)) return;
		if ((pt.y < ae.top.y + 2 || pt.y < prev.top.y + 2) && (ae.bot.y > pt.y || prev.bot.y > pt.y)) return;
		if (checkCurrX) {
			if (this.perpendicDistFromLineSqrdGreaterThan(pt, prev.bot, prev.top, 1, 4)) return;
		}
		if (!InternalClipper.isCollinear(ae.top, pt, prev.top)) return;
		this.joinEdges(ae, prev, ae, pt);
	}
	joinEdges(ae, left, right, pt) {
		const other = ae === left ? right : left;
		if (pt.x === ae.bot.x && pt.y === ae.bot.y && !InternalClipper.isCollinear(other.bot, pt, other.top)) return;
		this.noteRoundedPt(left, right, pt);
		if (left.outrec !== right.outrec && ClipperBase.isFront(left)) {
			const op = this.addOutPt(ae, pt);
			if (this.collectCrossingOps) this.crossingOps.push(op);
		}
		if (left.outrec.idx === right.outrec.idx) {
			const op = this.addLocalMaxPoly(left, right, pt);
			if (this.collectCrossingOps && op !== null) this.crossingOps.push(op);
		} else if (left.outrec.idx < right.outrec.idx) this.joinOutrecPaths(left, right);
		else this.joinOutrecPaths(right, left);
		left.joinWith = JoinWith.Right;
		right.joinWith = JoinWith.Left;
	}
	checkJoinRight(ae, pt, checkCurrX = false) {
		const next = ae.nextInAEL;
		if (next === null) return;
		if (!checkCurrX && ae.curX !== next.curX) return;
		if (!ClipperBase.isHotEdge(ae) || !ClipperBase.isHotEdge(next) || ClipperBase.isHorizontal(ae) || ClipperBase.isHorizontal(next) || ClipperBase.isOpen(ae) || ClipperBase.isOpen(next)) return;
		if ((pt.y < ae.top.y + 2 || pt.y < next.top.y + 2) && (ae.bot.y > pt.y || next.bot.y > pt.y)) return;
		if (checkCurrX) {
			if (this.perpendicDistFromLineSqrdGreaterThan(pt, next.bot, next.top, 7, 20)) return;
		}
		if (!InternalClipper.isCollinear(ae.top, pt, next.top)) return;
		this.joinEdges(ae, ae, next, pt);
	}
	perpendicDistFromLineSqrdGreaterThan(pt, line1, line2, limitNum, limitDen) {
		const limit = limitNum / limitDen;
		const a = pt.x - line1.x;
		const b = pt.y - line1.y;
		const c = line2.x - line1.x;
		const d = line2.y - line1.y;
		if (c === 0 && d === 0) return false;
		const maxCoord = InternalClipper.maxCoordForSafeCrossSq;
		if (Math.abs(a) < maxCoord && Math.abs(b) < maxCoord && Math.abs(c) < maxCoord && Math.abs(d) < maxCoord) {
			const cross = a * d - c * b;
			return cross * cross / (c * c + d * d) > limit;
		}
		const crossD = InternalClipper.crossProduct(line1, pt, line2);
		const crossSqD = crossD * crossD;
		const scaled = limit * (c * c + d * d);
		if (crossSqD > scaled * 1.000000000001) return true;
		if (crossSqD < scaled * .999999999999) return false;
		if (Number.isSafeInteger(a) && Number.isSafeInteger(b) && Number.isSafeInteger(c) && Number.isSafeInteger(d)) {
			const cross = BigInt(a) * BigInt(d) - BigInt(c) * BigInt(b);
			const crossSq = cross * cross;
			const denom = BigInt(c) * BigInt(c) + BigInt(d) * BigInt(d);
			return BigInt(limitDen) * crossSq > BigInt(limitNum) * denom;
		}
		const cross = a * d - c * b;
		return cross * cross / (c * c + d * d) > limit;
	}
	intersectEdges(ae1, ae2, pt) {
		let resultOp;
		if (this.hasOpenPaths && (ClipperBase.isOpen(ae1) || ClipperBase.isOpen(ae2))) {
			if (ClipperBase.isOpen(ae1) && ClipperBase.isOpen(ae2)) return;
			if (ClipperBase.isOpen(ae2)) {
				const tmp = ae1;
				ae1 = ae2;
				ae2 = tmp;
			}
			if (this.isJoined(ae2)) this.split(ae2, pt);
			if (this.cliptype === ClipType.Union) {
				if (!ClipperBase.isHotEdge(ae2)) return;
			} else if (ae2.localMin.polytype === PathType.Subject) return;
			switch (this.fillrule) {
				case FillRule.Positive:
					if (ae2.windCount !== 1) return;
					break;
				case FillRule.Negative:
					if (ae2.windCount !== -1) return;
					break;
				default: if (Math.abs(ae2.windCount) !== 1) return;
			}
			if (ClipperBase.isHotEdge(ae1)) {
				resultOp = this.addOutPt(ae1, pt);
				this.setZ(ae1, ae2, resultOp);
				if (ClipperBase.isFront(ae1)) ae1.outrec.frontEdge = null;
				else ae1.outrec.backEdge = null;
				ae1.outrec = null;
			} else if (pt.x === ae1.localMin.vertex.pt.x && pt.y === ae1.localMin.vertex.pt.y && !ClipperBase.isOpenEndVertex(ae1.localMin.vertex)) {
				const ae3 = this.findEdgeWithMatchingLocMin(ae1);
				if (ae3 !== null && ClipperBase.isHotEdge(ae3)) {
					ae1.outrec = ae3.outrec;
					if (ae1.windDx > 0) this.setSides(ae3.outrec, ae1, ae3);
					else this.setSides(ae3.outrec, ae3, ae1);
					return;
				}
				resultOp = this.startOpenPath(ae1, pt);
			} else resultOp = this.startOpenPath(ae1, pt);
			this.setZ(ae1, ae2, resultOp);
			return;
		}
		if (this.isJoined(ae1)) this.split(ae1, pt);
		if (this.isJoined(ae2)) this.split(ae2, pt);
		let oldE1WindCount, oldE2WindCount;
		if (ae1.localMin.polytype === ae2.localMin.polytype) {
			if (this.fillrule === FillRule.EvenOdd) {
				oldE1WindCount = ae1.windCount;
				ae1.windCount = ae2.windCount;
				ae2.windCount = oldE1WindCount;
			} else {
				if (ae1.windCount + ae2.windDx === 0) ae1.windCount = -ae1.windCount;
				else ae1.windCount += ae2.windDx;
				if (ae2.windCount - ae1.windDx === 0) ae2.windCount = -ae2.windCount;
				else ae2.windCount -= ae1.windDx;
			}
		} else {
			if (this.fillrule !== FillRule.EvenOdd) ae1.windCount2 += ae2.windDx;
			else ae1.windCount2 = ae1.windCount2 === 0 ? 1 : 0;
			if (this.fillrule !== FillRule.EvenOdd) ae2.windCount2 -= ae1.windDx;
			else ae2.windCount2 = ae2.windCount2 === 0 ? 1 : 0;
		}
		switch (this.fillrule) {
			case FillRule.Positive:
				oldE1WindCount = ae1.windCount;
				oldE2WindCount = ae2.windCount;
				break;
			case FillRule.Negative:
				oldE1WindCount = -ae1.windCount;
				oldE2WindCount = -ae2.windCount;
				break;
			default:
				oldE1WindCount = Math.abs(ae1.windCount);
				oldE2WindCount = Math.abs(ae2.windCount);
		}
		const e1WindCountIs0or1 = oldE1WindCount === 0 || oldE1WindCount === 1;
		const e2WindCountIs0or1 = oldE2WindCount === 0 || oldE2WindCount === 1;
		if (!ClipperBase.isHotEdge(ae1) && !e1WindCountIs0or1 || !ClipperBase.isHotEdge(ae2) && !e2WindCountIs0or1) return;
		this.noteRoundedPt(ae1, ae2, pt);
		if (ClipperBase.isHotEdge(ae1) && ClipperBase.isHotEdge(ae2)) {
			if (oldE1WindCount !== 0 && oldE1WindCount !== 1 || oldE2WindCount !== 0 && oldE2WindCount !== 1 || ae1.localMin.polytype !== ae2.localMin.polytype && this.cliptype !== ClipType.Xor) {
				resultOp = this.addLocalMaxPoly(ae1, ae2, pt);
				if (resultOp) this.setZ(ae1, ae2, resultOp);
			} else if (ClipperBase.isFront(ae1) || ae1.outrec === ae2.outrec) {
				resultOp = this.addLocalMaxPoly(ae1, ae2, pt);
				if (resultOp) this.setZ(ae1, ae2, resultOp);
				const op2 = this.addLocalMinPoly(ae1, ae2, pt);
				this.noteRoundedPt(ae1, ae2, pt);
				this.setZ(ae1, ae2, op2);
			} else {
				resultOp = this.addOutPt(ae1, pt);
				this.setZ(ae1, ae2, resultOp);
				const op2 = this.addOutPt(ae2, pt);
				this.setZ(ae1, ae2, op2);
				this.swapOutrecs(ae1, ae2);
			}
		} else if (ClipperBase.isHotEdge(ae1)) {
			resultOp = this.addOutPt(ae1, pt);
			this.setZ(ae1, ae2, resultOp);
			this.swapOutrecs(ae1, ae2);
		} else if (ClipperBase.isHotEdge(ae2)) {
			resultOp = this.addOutPt(ae2, pt);
			this.setZ(ae1, ae2, resultOp);
			this.swapOutrecs(ae1, ae2);
		} else {
			let e1Wc2, e2Wc2;
			switch (this.fillrule) {
				case FillRule.Positive:
					e1Wc2 = ae1.windCount2;
					e2Wc2 = ae2.windCount2;
					break;
				case FillRule.Negative:
					e1Wc2 = -ae1.windCount2;
					e2Wc2 = -ae2.windCount2;
					break;
				default:
					e1Wc2 = Math.abs(ae1.windCount2);
					e2Wc2 = Math.abs(ae2.windCount2);
			}
			if (!ClipperBase.isSamePolyType(ae1, ae2)) {
				resultOp = this.addLocalMinPoly(ae1, ae2, pt);
				this.setZ(ae1, ae2, resultOp);
			} else if (oldE1WindCount === 1 && oldE2WindCount === 1) {
				resultOp = null;
				switch (this.cliptype) {
					case ClipType.Union:
						if (!(e1Wc2 <= 0 && e2Wc2 <= 0)) return;
						resultOp = this.addLocalMinPoly(ae1, ae2, pt);
						break;
					case ClipType.Difference:
						if (ClipperBase.getPolyType(ae1) === PathType.Clip && e1Wc2 > 0 && e2Wc2 > 0 || ClipperBase.getPolyType(ae1) === PathType.Subject && e1Wc2 <= 0 && e2Wc2 <= 0) resultOp = this.addLocalMinPoly(ae1, ae2, pt);
						break;
					case ClipType.Xor:
						resultOp = this.addLocalMinPoly(ae1, ae2, pt);
						break;
					default:
						if (e1Wc2 <= 0 || e2Wc2 <= 0) return;
						resultOp = this.addLocalMinPoly(ae1, ae2, pt);
				}
				if (resultOp) this.setZ(ae1, ae2, resultOp);
			}
			this.noteRoundedPt(ae1, ae2, pt);
		}
	}
	noteRoundedPt(ae1, ae2, pt) {
		const or1 = ae1.outrec;
		const or2 = ae2.outrec;
		if ((or1 === null || or1.hasRoundedPt) && (or2 === null || or2.hasRoundedPt)) return;
		if (InternalClipper.isCollinear(ae1.bot, pt, ae1.top) && InternalClipper.isCollinear(ae2.bot, pt, ae2.top)) return;
		if (or1 !== null) or1.hasRoundedPt = true;
		if (or2 !== null) or2.hasRoundedPt = true;
	}
	swapPositionsInAEL(ae1, ae2) {
		const next = ae2.nextInAEL;
		if (next !== null) next.prevInAEL = ae1;
		const prev = ae1.prevInAEL;
		if (prev !== null) prev.nextInAEL = ae2;
		ae2.prevInAEL = prev;
		ae2.nextInAEL = ae1;
		ae1.prevInAEL = ae2;
		ae1.nextInAEL = next;
		if (ae2.prevInAEL === null) this.actives = ae2;
	}
	isValidAelOrder(resident, newcomer) {
		if (newcomer.curX !== resident.curX) return newcomer.curX > resident.curX;
		const d = InternalClipper.crossProductSign(resident.top, newcomer.bot, newcomer.top);
		if (d !== 0) return d < 0;
		if (!ClipperBase.isMaximaEdge(resident) && resident.top.y > newcomer.top.y) return InternalClipper.crossProductSign(newcomer.bot, resident.top, ClipperBase.nextVertex(resident).pt) <= 0;
		if (!ClipperBase.isMaximaEdge(newcomer) && newcomer.top.y > resident.top.y) return InternalClipper.crossProductSign(newcomer.bot, newcomer.top, ClipperBase.nextVertex(newcomer).pt) >= 0;
		const y = newcomer.bot.y;
		const newcomerIsLeft = newcomer.isLeftBound;
		if (resident.bot.y !== y || resident.localMin.vertex.pt.y !== y) return newcomer.isLeftBound;
		if (resident.isLeftBound !== newcomerIsLeft) return newcomerIsLeft;
		if (InternalClipper.isCollinear(ClipperBase.prevPrevVertex(resident).pt, resident.bot, resident.top)) return true;
		return InternalClipper.crossProductSign(ClipperBase.prevPrevVertex(resident).pt, newcomer.bot, ClipperBase.prevPrevVertex(newcomer).pt) > 0 === newcomerIsLeft;
	}
	isJoined(e) {
		return e.joinWith !== JoinWith.None;
	}
	split(e, currPt) {
		let op;
		if (e.joinWith === JoinWith.Right) {
			e.joinWith = JoinWith.None;
			e.nextInAEL.joinWith = JoinWith.None;
			op = this.addLocalMinPoly(e, e.nextInAEL, currPt, true);
			this.noteRoundedPt(e, e.nextInAEL, currPt);
		} else {
			e.joinWith = JoinWith.None;
			e.prevInAEL.joinWith = JoinWith.None;
			op = this.addLocalMinPoly(e.prevInAEL, e, currPt, true);
			this.noteRoundedPt(e.prevInAEL, e, currPt);
		}
		if (this.collectCrossingOps) this.crossingOps.push(op);
	}
	setSides(outrec, startEdge, endEdge) {
		outrec.frontEdge = startEdge;
		outrec.backEdge = endEdge;
	}
	findEdgeWithMatchingLocMin(e) {
		let result = e.nextInAEL;
		while (result !== null) {
			if (result.localMin?.equals(e.localMin)) return result;
			if (!ClipperBase.isHorizontal(result) && !(e.bot.x === result.bot.x && e.bot.y === result.bot.y)) result = null;
			else result = result.nextInAEL;
		}
		result = e.prevInAEL;
		while (result !== null) {
			if (result.localMin?.equals(e.localMin)) return result;
			if (!ClipperBase.isHorizontal(result) && !(e.bot.x === result.bot.x && e.bot.y === result.bot.y)) return null;
			result = result.prevInAEL;
		}
		return result;
	}
	addOutPt(ae, pt) {
		const outrec = ae.outrec;
		const toFront = ClipperBase.isFront(ae);
		const opFront = outrec.pts;
		const opBack = opFront.next;
		if (toFront && pt.x === opFront.pt.x && pt.y === opFront.pt.y) return opFront;
		else if (!toFront && pt.x === opBack.pt.x && pt.y === opBack.pt.y) return opBack;
		const newOp = new OutPt(pt, outrec);
		opBack.prev = newOp;
		newOp.prev = opFront;
		newOp.next = opBack;
		opFront.next = newOp;
		if (toFront) outrec.pts = newOp;
		return newOp;
	}
	addLocalMaxPoly(ae1, ae2, pt) {
		if (this.isJoined(ae1)) this.split(ae1, pt);
		if (this.isJoined(ae2)) this.split(ae2, pt);
		if (ClipperBase.isFront(ae1) === ClipperBase.isFront(ae2)) {
			if (ClipperBase.isOpenEnd(ae1)) this.swapFrontBackSides(ae1.outrec);
			else if (ClipperBase.isOpenEnd(ae2)) this.swapFrontBackSides(ae2.outrec);
			else {
				this.succeeded = false;
				return null;
			}
		}
		const result = this.addOutPt(ae1, pt);
		if (ae1.outrec === ae2.outrec) {
			const outrec = ae1.outrec;
			outrec.pts = result;
			if (this.usingPolytree) {
				const e = ClipperBase.getPrevHotEdge(ae1);
				outrec.isSweepRing = true;
				outrec.isSweepOuter = ClipperBase.isFront(ae1);
				if (e === null) outrec.owner = null;
				else this.setOwner(outrec, e.outrec);
			}
			this.uncoupleOutRec(ae1);
		} else if (ClipperBase.isOpen(ae1)) {
			if (ae1.windDx < 0) this.joinOutrecPaths(ae1, ae2);
			else this.joinOutrecPaths(ae2, ae1);
		} else if (ae1.outrec.idx < ae2.outrec.idx) this.joinOutrecPaths(ae1, ae2);
		else this.joinOutrecPaths(ae2, ae1);
		return result;
	}
	swapFrontBackSides(outrec) {
		const ae2 = outrec.frontEdge;
		outrec.frontEdge = outrec.backEdge;
		outrec.backEdge = ae2;
		outrec.pts = outrec.pts.next;
	}
	setOwner(outrec, newOwner, outrecIsNew = false) {
		while (newOwner.owner !== null && newOwner.owner.pts === null) {
			newOwner.owner = newOwner.owner.owner;
			newOwner.isSweepRing = false;
		}
		let tmp = newOwner;
		if (!outrecIsNew) while (tmp !== null && tmp !== outrec) tmp = tmp.owner;
		if (tmp === outrec) {
			newOwner.owner = outrec.owner;
			newOwner.isSweepRing = false;
		}
		outrec.owner = newOwner;
	}
	uncoupleOutRec(ae) {
		const outrec = ae.outrec;
		if (outrec === null) return;
		outrec.frontEdge.outrec = null;
		outrec.backEdge.outrec = null;
		outrec.frontEdge = null;
		outrec.backEdge = null;
	}
	joinOutrecPaths(ae1, ae2) {
		const p1Start = ae1.outrec.pts;
		const p2Start = ae2.outrec.pts;
		const p1End = p1Start.next;
		const p2End = p2Start.next;
		if (ClipperBase.isFront(ae1)) {
			p2End.prev = p1Start;
			p1Start.next = p2End;
			p2Start.next = p1End;
			p1End.prev = p2Start;
			ae1.outrec.pts = p2Start;
			ae1.outrec.frontEdge = ae2.outrec.frontEdge;
			if (ae1.outrec.frontEdge !== null) ae1.outrec.frontEdge.outrec = ae1.outrec;
		} else {
			p1End.prev = p2Start;
			p2Start.next = p1End;
			p1Start.next = p2End;
			p2End.prev = p1Start;
			ae1.outrec.backEdge = ae2.outrec.backEdge;
			if (ae1.outrec.backEdge !== null) ae1.outrec.backEdge.outrec = ae1.outrec;
		}
		if (ae2.outrec.hasRoundedPt) ae1.outrec.hasRoundedPt = true;
		ae2.outrec.frontEdge = null;
		ae2.outrec.backEdge = null;
		ae2.outrec.pts = null;
		this.setOwner(ae2.outrec, ae1.outrec);
		ae2.outrec.isJoined = !ae2.outrec.isOpen;
		if (ClipperBase.isOpenEnd(ae1)) {
			ae2.outrec.pts = ae1.outrec.pts;
			ae1.outrec.pts = null;
		}
		ae1.outrec = null;
		ae2.outrec = null;
	}
	swapOutrecs(ae1, ae2) {
		const or1 = ae1.outrec;
		const or2 = ae2.outrec;
		if (or1 === or2) {
			const ae = or1.frontEdge;
			or1.frontEdge = or1.backEdge;
			or1.backEdge = ae;
			return;
		}
		if (or1 !== null) {
			if (ae1 === or1.frontEdge) or1.frontEdge = ae2;
			else or1.backEdge = ae2;
		}
		if (or2 !== null) {
			if (ae2 === or2.frontEdge) or2.frontEdge = ae1;
			else or2.backEdge = ae1;
		}
		ae1.outrec = or2;
		ae2.outrec = or1;
	}
	disposeIntersectNodes() {
		this.intersectList.length = 0;
	}
	static ptsReallyClose(pt1, pt2) {
		return Math.abs(pt1.x - pt2.x) < 2 && Math.abs(pt1.y - pt2.y) < 2;
	}
	static isVerySmallTriangle(op) {
		return op.next.next === op.prev && (ClipperBase.ptsReallyClose(op.prev.pt, op.next.pt) || ClipperBase.ptsReallyClose(op.pt, op.next.pt) || ClipperBase.ptsReallyClose(op.pt, op.prev.pt));
	}
	static buildPath(op, reverse, isOpen, path) {
		if (op === null || op.next === op || !isOpen && op.next === op.prev) return false;
		path.length = 0;
		let lastPt;
		let op2;
		if (reverse) {
			lastPt = op.pt;
			op2 = op.prev;
		} else {
			op = op.next;
			lastPt = op.pt;
			op2 = op.next;
		}
		path.push(lastPt);
		while (op2 !== op) {
			if (!(op2.pt.x === lastPt.x && op2.pt.y === lastPt.y)) {
				lastPt = op2.pt;
				path.push(lastPt);
			}
			if (reverse) op2 = op2.prev;
			else op2 = op2.next;
		}
		return true;
	}
	buildPaths(solutionClosed, solutionOpen) {
		solutionClosed.length = 0;
		solutionOpen.length = 0;
		let i = 0;
		while (i < this.outrecList.length) {
			const outrec = this.outrecList[i++];
			if (outrec.pts === null) continue;
			const path = [];
			if (outrec.isOpen) {
				if (ClipperBase.buildPath(outrec.pts, this.reverseSolution, true, path)) solutionOpen.push(path);
			} else {
				this.cleanCollinear(outrec);
				if (ClipperBase.buildPath(outrec.pts, this.reverseSolution, false, path)) solutionClosed.push(path);
			}
		}
		return true;
	}
	buildTree(polytree, solutionOpen) {
		polytree.clear();
		solutionOpen.length = 0;
		let i = 0;
		while (i < this.outrecList.length) {
			const outrec = this.outrecList[i++];
			if (outrec.pts === null) continue;
			if (outrec.isOpen) {
				const openPath = [];
				if (ClipperBase.buildPath(outrec.pts, this.reverseSolution, true, openPath)) solutionOpen.push(openPath);
				continue;
			}
			if (this.checkBounds(outrec)) this.recursiveCheckOwners(outrec, polytree);
		}
	}
	checkBounds(outrec) {
		if (outrec.pts === null) return false;
		if (!Rect64Utils.isEmpty(outrec.bounds)) return true;
		this.cleanCollinear(outrec);
		if (outrec.pts === null || !ClipperBase.buildPath(outrec.pts, this.reverseSolution, false, outrec.path)) return false;
		outrec.bounds = InternalClipper.getBounds(outrec.path);
		return true;
	}
	recursiveCheckOwners(outrec, polypath) {
		if (outrec.polypath !== null || Rect64Utils.isEmpty(outrec.bounds)) return;
		this.climbOwners(outrec);
		const sweepOwner = this.climbSweepOwner;
		const chainEnd = this.climbChainEnd;
		const sweepChain = this.climbSweepChain;
		if (outrec.owner !== null && outrec.owner.polypath === null) this.placeOwners(outrec.owner, polypath);
		this.placeOutRec(outrec, sweepOwner, chainEnd, sweepChain, polypath);
	}
	placeOwners(start, polypath) {
		const owners = [];
		const sweepOwners = [];
		const chainEnds = [];
		const sweepChains = [];
		for (let owner = start; owner !== null && owner.polypath === null && !Rect64Utils.isEmpty(owner.bounds); owner = owner.owner) {
			this.climbOwners(owner);
			owners.push(owner);
			sweepOwners.push(this.climbSweepOwner);
			chainEnds.push(this.climbChainEnd);
			sweepChains.push(this.climbSweepChain);
		}
		for (let i = owners.length - 1; i >= 0; i--) this.placeOutRec(owners[i], sweepOwners[i], chainEnds[i], sweepChains[i], polypath);
	}
	climbSweepOwner = null;
	climbChainEnd = null;
	climbSweepChain = false;
	climbOwners(outrec) {
		let sweepOwner = outrec.isSweepRing ? outrec.owner : null;
		while (sweepOwner !== null && sweepOwner.isJoined) sweepOwner = sweepOwner.owner;
		let sweepChain = outrec.isSweepRing;
		let chainEnd = null;
		let skipDisposed = true;
		while (outrec.owner !== null) {
			if (outrec.owner.splits !== null && this.checkSplitOwner(outrec, outrec.owner.splits, skipDisposed ? this.getRealOutRec(outrec.owner.owner) : null)) break;
			if (outrec.owner.pts !== null && this.checkBounds(outrec.owner) && this.containsRect(outrec.owner.bounds, outrec.bounds)) {
				if (this.path1InsideOwner(outrec.pts, outrec.owner)) {
					chainEnd = outrec.owner;
					break;
				}
				skipDisposed = false;
			}
			sweepChain = sweepChain && ClipperBase.isSweepSibling(outrec.owner, outrec);
			outrec.owner = outrec.owner.owner;
		}
		this.climbSweepOwner = sweepOwner;
		this.climbChainEnd = chainEnd;
		this.climbSweepChain = sweepChain;
	}
	placeOutRec(outrec, sweepOwner, chainEnd, sweepChain, polypath) {
		outrec.nestsAsSweep = sweepChain && (outrec.owner === null || outrec.owner === chainEnd && chainEnd.isSweepRing && chainEnd.isSweepOuter !== outrec.isSweepOuter && chainEnd.nestsAsSweep);
		if (sweepChain && chainEnd !== null && chainEnd.isSweepRing && chainEnd.isSweepOuter === outrec.isSweepOuter) sweepOwner = chainEnd;
		if (sweepOwner !== null) this.checkSweepOwner(outrec, sweepOwner, polypath);
		if (outrec.owner !== null) outrec.polypath = outrec.owner.polypath.addChild(outrec.path);
		else outrec.polypath = polypath.addChild(outrec.path);
	}
	static isSweepSibling(owner, outrec) {
		return owner.isSweepRing && owner.isSweepOuter === outrec.isSweepOuter && (owner.polypath === null || owner.nestsAsSweep) || owner.isJoined;
	}
	hasVertexClearlyOn(op1, op2, side) {
		const k = 2;
		const p = {
			x: 0,
			y: 0
		};
		let op = op1;
		do {
			const x = op.pt.x;
			const y = op.pt.y;
			if (this.pointInOpPolygon(op.pt, op2) === side) {
				let clear = true;
				for (let i = 0; i < 4 && clear; i++) {
					p.x = (i & 1) === 0 ? x - k : x + k;
					p.y = i < 2 ? y - k : y + k;
					clear = this.pointInOpPolygon(p, op2) === side;
				}
				if (clear) return true;
			}
			op = op.next;
		} while (op !== op1);
		return false;
	}
	isInputSmall(outrec) {
		const limit = 0x100000000000;
		const bands = this.sweepBands;
		if (bands.length === 0) {
			const all = [];
			for (const lm of this.minimaList) {
				let v = lm.vertex;
				let top = v.pt.y;
				let bottom = v.pt.y;
				let small = true;
				do {
					if (v.pt.y < top) top = v.pt.y;
					if (v.pt.y > bottom) bottom = v.pt.y;
					small = small && Math.abs(v.pt.x) <= limit && Math.abs(v.pt.y) <= limit;
					v = v.next;
				} while ((v.flags & VertexFlags.LocalMin) === VertexFlags.None);
				if (v.pt.y > bottom) bottom = v.pt.y;
				all.push([
					top,
					bottom,
					small ? 1 : 0
				]);
			}
			all.sort((a, b) => a[0] - b[0]);
			for (const band of all) {
				const n = bands.length;
				if (n > 0 && band[0] <= bands[n - 2]) {
					if (band[1] > bands[n - 2]) bands[n - 2] = band[1];
					if (band[2] === 0) bands[n - 1] = 0;
				} else bands.push(band[0], band[1], band[2]);
			}
		}
		let lo = 0;
		let hi = bands.length / 3;
		while (lo < hi) {
			const mid = lo + hi >>> 1;
			if (outrec.bounds.top < bands[mid * 3]) hi = mid;
			else lo = mid + 1;
		}
		return lo > 0 && bands[(lo - 1) * 3 + 2] === 1;
	}
	checkSweepOwner(outrec, sweepOwner, polypath) {
		if (!sweepOwner.isSweepRing) return;
		if (!(sweepOwner.polypath === null && sweepOwner.owner === null && this.checkBounds(sweepOwner)) && (sweepOwner.polypath === null || !sweepOwner.nestsAsSweep)) return;
		const inside = sweepOwner.isSweepOuter !== outrec.isSweepOuter;
		const expected = inside ? sweepOwner : sweepOwner.owner;
		if (outrec.owner !== expected) {
			if (!inside && outrec.owner !== sweepOwner || !this.isInputSmall(outrec) || this.hasVertexClearlyOn(outrec.pts, sweepOwner.pts, inside ? PointInPolygonResult.IsOutside : PointInPolygonResult.IsInside)) return;
			outrec.owner = expected;
			if (expected !== null && expected.polypath === null) this.recursiveCheckOwners(expected, polypath);
		}
		outrec.nestsAsSweep = true;
	}
	cleanCollinear(outrec) {
		outrec = this.getRealOutRec(outrec);
		if (outrec === null || outrec.isOpen || outrec.isCleaned) return;
		outrec.isCleaned = true;
		if (!ClipperBase.isValidClosedPath(outrec.pts)) {
			outrec.pts = null;
			outrec.isDisposed = true;
			return;
		}
		if (!this.removeCollinear(outrec)) return;
		while (this.fixSelfIntersects(outrec)) {
			if (outrec.pts === null) return;
			const wasTriangle = outrec.pts.prev === outrec.pts.next.next;
			if (!this.removeCollinear(outrec)) return;
			if (!wasTriangle && outrec.pts.prev === outrec.pts.next.next) return;
		}
		const op = outrec.pts;
		if (op !== null && outrec.hasRoundedPt && ClipperBase.isVerySmallTriangle(op) && !this.isRegionOfInput(op, outrec)) {
			outrec.pts = null;
			outrec.isDisposed = true;
		}
	}
	removeCollinear(outrec) {
		let startOp = outrec.pts;
		let op2 = startOp;
		while (true) {
			if (op2 !== null && InternalClipper.isCollinear(op2.prev.pt, op2.pt, op2.next.pt) && (op2.pt.x === op2.prev.pt.x && op2.pt.y === op2.prev.pt.y || op2.pt.x === op2.next.pt.x && op2.pt.y === op2.next.pt.y || !this.preserveCollinear || InternalClipper.dotProductSign(op2.prev.pt, op2.pt, op2.next.pt) < 0)) {
				if (op2 === outrec.pts) outrec.pts = op2.prev;
				op2 = this.disposeOutPt(op2);
				if (!ClipperBase.isValidClosedPath(op2)) {
					outrec.pts = null;
					outrec.isDisposed = true;
					return false;
				}
				startOp = op2;
				continue;
			}
			if (op2 === null) break;
			op2 = op2.next;
			if (op2 === startOp) break;
		}
		return true;
	}
	static isValidClosedPath(op) {
		return op !== null && op.next !== op && op.next !== op.prev;
	}
	isRegionOfInput(op, outrec) {
		const a = op.pt, b = op.next.pt, c = op.prev.pt;
		const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
		if (Math.abs(bx * cy - by * cx) < .7 * (Math.hypot(bx, by) + Math.hypot(cx, cy) + Math.hypot(cx - bx, cy - by))) return false;
		if (this.hasInputSide(a, b, c)) return true;
		if (this.pendingRegions !== null) {
			this.pendingRegions.push(outrec);
			return true;
		}
		return this.resolveRegions(outrec);
	}
	resolveRegions(first) {
		const pending = [first];
		this.pendingRegions = pending;
		for (let i = 0; i < this.outrecList.length; i++) {
			const ring = this.outrecList[i];
			if (ring.pts !== null && !ring.isOpen) this.cleanCollinear(ring);
		}
		this.pendingRegions = null;
		const regions = [];
		for (const ring of pending) regions.push(new RegionQuery(ring));
		const grid = new RegionGrid(regions);
		const bounds = {
			left: 0,
			top: 0,
			right: 0,
			bottom: 0
		};
		const scratch = [];
		const walked = /* @__PURE__ */ new Set();
		for (const lm of this.minimaList) {
			const start = lm.vertex;
			if (lm.isOpen || walked.has(start)) continue;
			bounds.left = bounds.right = start.pt.x;
			bounds.top = bounds.bottom = start.pt.y;
			let v = start;
			do {
				if ((v.flags & VertexFlags.LocalMin) !== VertexFlags.None) walked.add(v);
				ClipperBase.growBounds(bounds, v.pt);
				v = v.next;
			} while (v !== start);
			const near = grid.within(bounds, scratch);
			if (near.length === 0) continue;
			const pathType = lm.polytype === PathType.Subject ? 0 : 1;
			do {
				ClipperBase.windAround(near, v.pt, v.next.pt, pathType, null);
				v = v.next;
			} while (v !== start);
		}
		const isPending = new Set(pending);
		for (const ring of this.outrecList) {
			const start = ring.pts;
			if (start === null || ring.isOpen || isPending.has(ring)) continue;
			bounds.left = bounds.right = start.pt.x;
			bounds.top = bounds.bottom = start.pt.y;
			let op = start;
			do {
				ClipperBase.growBounds(bounds, op.pt);
				op = op.next;
			} while (op !== start);
			const near = grid.within(bounds, scratch);
			if (near.length === 0) continue;
			do {
				ClipperBase.windAround(near, op.pt, op.next.pt, 2, null);
				op = op.next;
			} while (op !== start);
		}
		let result = false;
		for (const region of regions) {
			const ring = region.ring;
			if (this.isRegionAtCentroid(region)) {
				if (ring === first) result = true;
				const a = ring.pts.pt, b = ring.pts.next.pt, c = ring.pts.prev.pt;
				bounds.left = bounds.right = a.x;
				bounds.top = bounds.bottom = a.y;
				ClipperBase.growBounds(bounds, b);
				ClipperBase.growBounds(bounds, c);
				const near = grid.within(bounds, scratch);
				ClipperBase.windAround(near, a, b, 2, ring);
				ClipperBase.windAround(near, b, c, 2, ring);
				ClipperBase.windAround(near, c, a, 2, ring);
			} else {
				ring.pts = null;
				ring.isDisposed = true;
			}
		}
		return result;
	}
	isRegionAtCentroid(region) {
		if (Number.isNaN(region.subj) || Number.isNaN(region.clip)) return false;
		if (region.others !== (region.isOuter ? 0 : 1)) return false;
		const inSubj = this.isFilledWinding(region.subj), inClip = this.isFilledWinding(region.clip);
		switch (this.cliptype) {
			case ClipType.Intersection: return (inSubj && inClip) === region.isOuter;
			case ClipType.Union: return (inSubj || inClip) === region.isOuter;
			case ClipType.Difference: return (inSubj && !inClip) === region.isOuter;
			case ClipType.Xor: return inSubj !== inClip === region.isOuter;
			default: return false;
		}
	}
	static growBounds(bounds, pt) {
		if (pt.x < bounds.left) bounds.left = pt.x;
		else if (pt.x > bounds.right) bounds.right = pt.x;
		if (pt.y < bounds.top) bounds.top = pt.y;
		else if (pt.y > bounds.bottom) bounds.bottom = pt.y;
	}
	static windAround(regions, p, n, count, self) {
		const yMin = p.y < n.y ? p.y : n.y, yMax = p.y < n.y ? n.y : p.y;
		let i = 0;
		let end = regions.length;
		while (i < end) {
			const mid = i + end >>> 1;
			if (regions[mid].height < yMin) i = mid + 1;
			else end = mid;
		}
		for (; i < regions.length && regions[i].height <= yMax; i++) {
			const region = regions[i];
			if (region.ring === self) continue;
			const py = 3 * (p.y - region.ay), ny = 3 * (n.y - region.ay), qy = region.qy;
			const px = 3 * (p.x - region.ax), nx = 3 * (n.x - region.ax), qx = region.qx;
			let wind;
			const crosses = py <= qy !== ny <= qy;
			if (crosses && px < qx && nx < qx) continue;
			if (crosses && px > qx && nx > qx && px <= Number.MAX_SAFE_INTEGER && nx <= Number.MAX_SAFE_INTEGER) wind = ny > py ? 1 : -1;
			else {
				wind = ClipperBase.edgeWinding(px, py, nx, ny, qx, qy);
				if (wind === 0) continue;
			}
			if (count === 0) region.subj += wind;
			else if (count === 1) region.clip += wind;
			else region.others += wind;
		}
	}
	hasInputSide(a, b, c) {
		if (this.inputTable === null) {
			if (this.inputSideScans++ >= 4) this.indexInputVertices();
			else {
				for (const lm of this.minimaList) {
					if (lm.isOpen) continue;
					let v = lm.vertex;
					do {
						const pt = v.pt, next = v.next.pt;
						if (ClipperBase.isOneOf(pt, a, b, c) && ClipperBase.isOneOf(next, a, b, c) && (pt.x !== next.x || pt.y !== next.y)) return true;
						v = v.next;
					} while ((v.flags & VertexFlags.LocalMin) === VertexFlags.None);
				}
				return false;
			}
		}
		return this.isInputEdge(a, b) || this.isInputEdge(b, c) || this.isInputEdge(c, a);
	}
	static isOneOf(pt, a, b, c) {
		return pt.x === a.x && pt.y === a.y || pt.x === b.x && pt.y === b.y || pt.x === c.x && pt.y === c.y;
	}
	static hashPoint(pt) {
		return Math.imul(pt.x | 0, 73856093) ^ Math.imul(pt.y | 0, 19349663) ^ Math.imul(pt.x / 4294967296 | 0, 83492791) ^ Math.imul(pt.y / 4294967296 | 0, 0x9e3779b1);
	}
	indexInputVertices() {
		const vertices = this.inputVertices;
		vertices.length = 0;
		for (const lm of this.minimaList) {
			if (lm.isOpen) continue;
			let v = lm.vertex;
			do {
				vertices.push(v);
				v = v.next;
			} while ((v.flags & VertexFlags.LocalMin) === VertexFlags.None);
		}
		let size = 16;
		while (size < 2 * vertices.length) size *= 2;
		const table = new Int32Array(size).fill(-1);
		const mask = size - 1;
		for (let i = 0; i < vertices.length; i++) {
			let slot = ClipperBase.hashPoint(vertices[i].pt) & mask;
			while (table[slot] !== -1) slot = slot + 1 & mask;
			table[slot] = i;
		}
		this.inputTable = table;
	}
	isInputEdge(pt1, pt2) {
		const vertices = this.inputVertices;
		const table = this.inputTable;
		const mask = table.length - 1;
		for (let slot = ClipperBase.hashPoint(pt1) & mask; table[slot] !== -1; slot = slot + 1 & mask) {
			const v = vertices[table[slot]];
			if (v.pt.x !== pt1.x || v.pt.y !== pt1.y) continue;
			const prev = v.prev.pt, next = v.next.pt;
			if (prev.x === pt2.x && prev.y === pt2.y || next.x === pt2.x && next.y === pt2.y) return true;
		}
		return false;
	}
	isFilledWinding(wind) {
		switch (this.fillrule) {
			case FillRule.EvenOdd: return (wind & 1) !== 0;
			case FillRule.NonZero: return wind !== 0;
			case FillRule.Positive: return wind > 0;
			default: return wind < 0;
		}
	}
	static edgeWinding(px, py, nx, ny, qx, qy) {
		if (py <= qy === ny <= qy) {
			if (py === qy && ny === qy) return px < qx === nx < qx && px !== qx && nx !== qx ? 0 : NaN;
			return py === qy && px === qx || ny === qy && nx === qx ? NaN : 0;
		}
		const dx1 = nx - px, dy1 = ny - py, dx2 = qx - nx, dy2 = qy - ny;
		let side;
		if (dx1 < 67108864 && dx1 > -67108864 && dy1 < 67108864 && dy1 > -67108864 && dx2 < 67108864 && dx2 > -67108864 && dy2 < 67108864 && dy2 > -67108864) {
			const cross = dx1 * dy2 - dy1 * dx2;
			side = cross > 0 ? 1 : cross < 0 ? -1 : 0;
		} else {
			if (!Number.isSafeInteger(px) || !Number.isSafeInteger(py) || !Number.isSafeInteger(nx) || !Number.isSafeInteger(ny)) return NaN;
			side = InternalClipper.crossProductSign({
				x: px,
				y: py
			}, {
				x: nx,
				y: ny
			}, {
				x: qx,
				y: qy
			});
		}
		if (side === 0) return NaN;
		return ny > py === side > 0 ? side : 0;
	}
	disposeOutPt(op) {
		const result = op.next === op ? null : op.next;
		op.prev.next = op.next;
		op.next.prev = op.prev;
		return result;
	}
	fixSelfIntersects(outrec) {
		let op2 = outrec.pts;
		if (op2.prev === op2.next.next) return false;
		let split = false;
		while (true) {
			if (op2.next && op2.next.next && this.boundingBoxesOverlap(op2.prev.pt, op2.pt, op2.next.pt, op2.next.next.pt) && InternalClipper.segsIntersect(op2.prev.pt, op2.pt, op2.next.pt, op2.next.next.pt)) {
				if (op2 === outrec.pts || op2.next === outrec.pts) outrec.pts = outrec.pts.prev;
				this.doSplitOp(outrec, op2);
				split = true;
				if (outrec.pts === null) return true;
				op2 = outrec.pts;
				if (op2.prev === op2.next.next) break;
				continue;
			}
			op2 = op2.next;
			if (op2 === outrec.pts) break;
		}
		return split;
	}
	doSplitOp(outrec, splitOp) {
		const prevOp = splitOp.prev;
		const nextNextOp = splitOp.next.next;
		outrec.pts = prevOp;
		const ip = InternalClipper.getLineIntersectPt(prevOp.pt, splitOp.pt, splitOp.next.pt, nextNextOp.pt);
		if (this.zCallbackInternal) this.zCallbackInternal(prevOp.pt, splitOp.pt, splitOp.next.pt, nextNextOp.pt, ip);
		const doubleArea1 = ClipperBase.areaOutPt(prevOp);
		const absDoubleArea1 = doubleArea1 < B0 ? -doubleArea1 : doubleArea1;
		if (absDoubleArea1 < B4) {
			outrec.pts = null;
			outrec.isDisposed = true;
			return;
		}
		const doubleArea2 = this.areaTriangle(ip, splitOp.pt, splitOp.next.pt);
		const absDoubleArea2 = doubleArea2 < B0 ? -doubleArea2 : doubleArea2;
		outrec.isSweepRing = false;
		outrec.hasRoundedPt = true;
		if (ip.x === prevOp.pt.x && ip.y === prevOp.pt.y || ip.x === nextNextOp.pt.x && ip.y === nextNextOp.pt.y) {
			nextNextOp.prev = prevOp;
			prevOp.next = nextNextOp;
		} else {
			const newOp2 = new OutPt(ip, outrec);
			newOp2.prev = prevOp;
			newOp2.next = nextNextOp;
			nextNextOp.prev = newOp2;
			prevOp.next = newOp2;
		}
		if (absDoubleArea2 < B1) return;
		const isHoleOfRemainder = !(absDoubleArea2 > absDoubleArea1) && doubleArea2 > B0 !== doubleArea1 > B0;
		if (isHoleOfRemainder && !ClipperBase.triangleInsidePath(prevOp, ip, splitOp.pt, splitOp.next.pt)) return;
		const newOutRec = this.newOutRec();
		newOutRec.hasRoundedPt = true;
		newOutRec.owner = isHoleOfRemainder ? outrec : outrec.owner;
		splitOp.outrec = newOutRec;
		splitOp.next.outrec = newOutRec;
		const newOp = new OutPt(ip, newOutRec);
		newOp.prev = splitOp.next;
		newOp.next = splitOp;
		newOutRec.pts = newOp;
		splitOp.prev = newOp;
		splitOp.next.next = newOp;
		if (!this.usingPolytree) return;
		if (this.path1InsidePath2(prevOp, newOp)) {
			if (newOutRec.splits === null) newOutRec.splits = [];
			newOutRec.splits.push(outrec.idx);
		} else {
			if (outrec.splits === null) outrec.splits = [];
			outrec.splits.push(newOutRec.idx);
		}
	}
	static triangleInsidePath(op, a, b, c) {
		const x = (a.x + b.x + c.x) / 3;
		const y = (a.y + b.y + c.y) / 3;
		let winding = 0;
		let op2 = op;
		do {
			const p = op2.pt;
			const q = op2.next.pt;
			const cross = (q.x - p.x) * (y - p.y) - (x - p.x) * (q.y - p.y);
			if (p.y <= y) {
				if (q.y > y && cross > 0) winding++;
			} else if (q.y <= y && cross < 0) winding--;
			op2 = op2.next;
		} while (op2 !== op);
		return winding !== 0;
	}
	static areaOutPt(op) {
		const maxCoord = InternalClipper.maxCoordForSafeAreaProduct;
		let area = 0;
		let allSmall = true;
		let op2 = op;
		do {
			const prev = op2.prev;
			const pt = op2.pt;
			if (Math.abs(prev.pt.x) >= maxCoord || Math.abs(prev.pt.y) >= maxCoord || Math.abs(pt.x) >= maxCoord || Math.abs(pt.y) >= maxCoord) {
				allSmall = false;
				break;
			}
			area += (prev.pt.y + pt.y) * (prev.pt.x - pt.x);
			op2 = op2.next;
		} while (op2 !== op);
		if (allSmall) return BigInt(Math.round(area));
		let areaBig = B0;
		op2 = op;
		do {
			const prev = op2.prev;
			if (Number.isSafeInteger(prev.pt.y) && Number.isSafeInteger(op2.pt.y) && Number.isSafeInteger(prev.pt.x) && Number.isSafeInteger(op2.pt.x)) {
				const sumBig = BigInt(prev.pt.y) + BigInt(op2.pt.y);
				const diffBig = BigInt(prev.pt.x) - BigInt(op2.pt.x);
				areaBig += sumBig * diffBig;
			} else {
				const sum = prev.pt.y + op2.pt.y;
				const diff = prev.pt.x - op2.pt.x;
				areaBig += BigInt(Math.round(sum * diff));
			}
			op2 = op2.next;
		} while (op2 !== op);
		return areaBig;
	}
	areaTriangle(pt1, pt2, pt3) {
		const maxCoord = InternalClipper.maxCoordForSafeAreaProduct;
		if (Math.abs(pt1.x) < maxCoord && Math.abs(pt1.y) < maxCoord && Math.abs(pt2.x) < maxCoord && Math.abs(pt2.y) < maxCoord && Math.abs(pt3.x) < maxCoord && Math.abs(pt3.y) < maxCoord) {
			const area = (pt3.y + pt1.y) * (pt3.x - pt1.x) + (pt1.y + pt2.y) * (pt1.x - pt2.x) + (pt2.y + pt3.y) * (pt2.x - pt3.x);
			return BigInt(Math.round(area));
		}
		if (Number.isSafeInteger(pt1.x) && Number.isSafeInteger(pt1.y) && Number.isSafeInteger(pt2.x) && Number.isSafeInteger(pt2.y) && Number.isSafeInteger(pt3.x) && Number.isSafeInteger(pt3.y)) {
			const term1 = (BigInt(pt3.y) + BigInt(pt1.y)) * (BigInt(pt3.x) - BigInt(pt1.x));
			const term2 = (BigInt(pt1.y) + BigInt(pt2.y)) * (BigInt(pt1.x) - BigInt(pt2.x));
			const term3 = (BigInt(pt2.y) + BigInt(pt3.y)) * (BigInt(pt2.x) - BigInt(pt3.x));
			return term1 + term2 + term3;
		}
		const area = (pt3.y + pt1.y) * (pt3.x - pt1.x) + (pt1.y + pt2.y) * (pt1.x - pt2.x) + (pt2.y + pt3.y) * (pt2.x - pt3.x);
		return BigInt(Math.round(area));
	}
	isValidOwner(outRec, testOwner) {
		while (testOwner !== null && testOwner !== outRec) testOwner = testOwner.owner;
		return testOwner === null;
	}
	containsRect(rect, rec) {
		return rec.left >= rect.left && rec.right <= rect.right && rec.top >= rect.top && rec.bottom <= rect.bottom;
	}
	checkSplitOwner(outrec, splits, skipOwner) {
		let waiting = null;
		let idx = 0;
		let split = outrec;
		let step = 0;
		for (;;) {
			if (step === 0) {
				if (idx >= splits.length) {
					if (waiting === null) return false;
					splits = waiting.splits;
					idx = waiting.idx;
					split = waiting.split;
					step = waiting.step;
					waiting = waiting.prev;
					continue;
				}
				split = this.outrecList[splits[idx]];
				step = 1;
				if (split.pts === null && split.splits !== null) {
					if (split.recursiveSplit === outrec) {
						++idx;
						step = 0;
						continue;
					}
					split.recursiveSplit = outrec;
					waiting = {
						splits,
						idx,
						split,
						step,
						prev: waiting
					};
					splits = split.splits;
					idx = 0;
					step = 0;
					continue;
				}
			}
			if (step === 1) {
				const disposed = split.isDisposed;
				const real = this.getRealOutRec(split);
				if (real === null || real === outrec || disposed && real === skipOwner || real.recursiveSplit === outrec) {
					++idx;
					step = 0;
					continue;
				}
				real.recursiveSplit = outrec;
				split = real;
				step = 2;
				if (real.splits !== null) {
					waiting = {
						splits,
						idx,
						split,
						step,
						prev: waiting
					};
					splits = real.splits;
					idx = 0;
					step = 0;
					continue;
				}
			}
			++idx;
			step = 0;
			if (!this.checkBounds(split) || !this.containsRect(split.bounds, outrec.bounds) || !this.path1InsideOwner(outrec.pts, split)) continue;
			if (!this.isValidOwner(outrec, split)) {
				split.owner = outrec.owner;
				split.isSweepRing = false;
			}
			outrec.owner = split;
			return true;
		}
	}
};
var ClipperD = class extends ClipperBase {
	zCallback;
	scale;
	invScale;
	constructor(roundingDecimalPrecision = 2) {
		super();
		InternalClipper.checkPrecision(roundingDecimalPrecision);
		this.scale = Math.pow(10, roundingDecimalPrecision);
		this.invScale = 1 / this.scale;
	}
	getZCallback() {
		return this.zCallback;
	}
	scalePathDFromInt(path, scale) {
		const result = [];
		for (const pt of path) result.push({
			x: pt.x * scale,
			y: pt.y * scale,
			z: pt.z || 0
		});
		return result;
	}
	buildPathsD(solutionClosed, solutionOpen) {
		solutionClosed.length = 0;
		solutionOpen.length = 0;
		let i = 0;
		while (i < this.outrecList.length) {
			const outrec = this.outrecList[i++];
			if (outrec.pts === null) continue;
			const path = [];
			if (outrec.isOpen) {
				if (ClipperBase.buildPath(outrec.pts, this.reverseSolution, true, path)) solutionOpen.push(this.scalePathDFromInt(path, this.invScale));
			} else {
				this.cleanCollinear(outrec);
				if (ClipperBase.buildPath(outrec.pts, this.reverseSolution, false, path)) solutionClosed.push(this.scalePathDFromInt(path, this.invScale));
			}
		}
		return true;
	}
	buildTreeD(polytree, solutionOpen) {
		polytree.clear();
		solutionOpen.length = 0;
		let i = 0;
		while (i < this.outrecList.length) {
			const outrec = this.outrecList[i++];
			if (outrec.pts === null) continue;
			if (outrec.isOpen) {
				const openPath = [];
				if (ClipperBase.buildPath(outrec.pts, this.reverseSolution, true, openPath)) solutionOpen.push(this.scalePathDFromInt(openPath, this.invScale));
				continue;
			}
			if (this.checkBounds(outrec)) this.recursiveCheckOwners(outrec, polytree);
		}
	}
	addPath(path, polytype, isOpen = false) {
		const tmp = [path];
		this.addPaths(tmp, polytype, isOpen);
	}
	addPaths(paths, polytype, isOpen = false) {
		super.addPaths(Clipper.scalePaths64(paths, this.scale), polytype, isOpen);
	}
	addSubject(path) {
		this.addPath(path, PathType.Subject);
	}
	addOpenSubject(path) {
		this.addPath(path, PathType.Subject, true);
	}
	addClip(path) {
		this.addPath(path, PathType.Clip);
	}
	addSubjectPaths(paths) {
		this.addPaths(paths, PathType.Subject);
	}
	addOpenSubjectPaths(paths) {
		this.addPaths(paths, PathType.Subject, true);
	}
	addClipPaths(paths) {
		this.addPaths(paths, PathType.Clip);
	}
	execute(clipType, fillRule, solutionOrTree, openPathsOrSolutionOpen) {
		if (Array.isArray(solutionOrTree)) {
			const solutionClosed = solutionOrTree;
			const solutionOpen = openPathsOrSolutionOpen;
			const solClosed64 = [];
			const solOpen64 = [];
			solutionClosed.length = 0;
			if (solutionOpen) solutionOpen.length = 0;
			this.usingPolytree = false;
			try {
				this.executeInternal(clipType, fillRule);
				if (this.succeeded) this.buildPaths(solClosed64, solOpen64);
			} finally {
				this.clearSolutionOnly();
			}
			for (const path of solClosed64) solutionClosed.push(this.scalePathDFromInt(path, this.invScale));
			if (solutionOpen) for (const path of solOpen64) solutionOpen.push(this.scalePathDFromInt(path, this.invScale));
			return this.succeeded;
		} else {
			const polytree = solutionOrTree;
			const openPaths = openPathsOrSolutionOpen;
			polytree.clear();
			if (openPaths) openPaths.length = 0;
			this.usingPolytree = true;
			polytree.scale = this.scale;
			try {
				this.executeInternal(clipType, fillRule);
				if (this.succeeded) this.buildTreeD(polytree, openPaths || []);
			} finally {
				this.clearSolutionOnly();
			}
			return this.succeeded;
		}
	}
};
const Clipper = {
	area(path) {
		return InternalClipper.area(path);
	},
	areaD(path) {
		let a = 0;
		const cnt = path.length;
		if (cnt < 3) return 0;
		let prevPt = path[cnt - 1];
		for (const pt of path) {
			a += (prevPt.y + pt.y) * (prevPt.x - pt.x);
			prevPt = pt;
		}
		return a * .5;
	},
	scalePath64(path, scale) {
		return scalePathDTo64(path, scale);
	},
	scalePaths64(paths, scale) {
		const result = [];
		for (const path of paths) result.push(Clipper.scalePath64(path, scale));
		return result;
	},
	scalePathD(path, scale) {
		const result = [];
		for (const pt of path) result.push({
			x: pt.x * scale,
			y: pt.y * scale
		});
		return result;
	},
	scalePathsD(paths, scale) {
		const result = [];
		for (const path of paths) result.push(Clipper.scalePathD(path, scale));
		return result;
	}
};
// node_modules/clipper2-ts/dist/Clipper.js
function unionD(subject, clipOrFillRule, fillRuleOrPrecision, precision) {
	if (typeof clipOrFillRule === "number") return booleanOpD(ClipType.Union, subject, null, clipOrFillRule, fillRuleOrPrecision ?? 2);
	else return booleanOpD(ClipType.Union, subject, clipOrFillRule, fillRuleOrPrecision, precision ?? 2);
}
function booleanOpD(clipType, subject, clip, fillRule, precision = 2) {
	const solution = [];
	const c = new ClipperD(precision);
	c.addSubjectPaths(subject);
	if (clip !== null) c.addClipPaths(clip);
	c.execute(clipType, fillRule, solution);
	return solution;
}
export { FillRule, unionD };

//# sourceMappingURL=brilliantwear-clipper2-ts.js.map