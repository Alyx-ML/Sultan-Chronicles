import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Material } from "@babylonjs/core/Materials/material";

import { MAN } from "./kit";
import { Point, Rgb, Sculpt, clamp, lerp, mix, shade, skinned } from "./sculpt";
import { flown } from "./wind";

/**
 * The ships and gulls of the map, modelled in code: hulls lofted from cross-sections, sails that belly in the wind,
 * gulls with a jointed wing. All of them face +z, stand on y = 0 (the waterline of a ship) and carry their own colours.
 */

const OAK = skinned([0.4, 0.25, 0.14], "plank");
const TAR = skinned([0.15, 0.1, 0.075], "timber");
const DECK = skinned([0.66, 0.51, 0.33], "plank");
const SPAR = skinned([0.34, 0.22, 0.13], "timber");
const GILT = skinned([0.82, 0.6, 0.24], "timber");
const RED = skinned([0.6, 0.13, 0.1], "timber");
const ROPE: Rgb = [0.2, 0.15, 0.11];
const CANVAS = skinned([0.95, 0.89, 0.75], "sail");

const rope = (s: Sculpt, from: Point, to: Point): Sculpt => s.pole(ROPE, from, to, 0.24, 0.24, 3);

// ---------- ships ----------

interface Hull {
	stern: number;
	bow: number;
	/** Half the greatest width. */
	beam: number;
	/** Width of the stern compared with the middle. */
	transom: number;
	/** Height of the rail from stern (0) to bow (1). */
	rail: (t: number) => number;
	paint: (t: number, y: number, rail: number) => Rgb;
}

const KEEL = -4;

function halfWidth(h: Hull, t: number): number {
	const aft = lerp(h.transom, 1, Math.sin((clamp(t / 0.42) * Math.PI) / 2));
	const fore = t < 0.5 ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.5) / 0.5, 2.4)));
	return h.beam * aft * fore;
}

/** Half the width at a height: round below, widest a little above the water, drawn in towards the rail. */
function widthAt(h: Hull, t: number, y: number): number {
	const v = clamp((y - KEEL) / (h.rail(t) - KEEL));
	const round = Math.pow(Math.sin((Math.min(1, v / 0.45) * Math.PI) / 2), 0.7);
	return halfWidth(h, t) * round * (1 - 0.16 * Math.pow(clamp((v - 0.45) / 0.55), 1.5));
}

/** The stem leans forward above the water. */
const lengthwise = (h: Hull, t: number, y: number) => lerp(h.stern, h.bow, t) + Math.pow(t, 6) * Math.max(0, y) * 0.35 - Math.pow(1 - t, 8) * Math.max(0, y) * 0.16;

function hull(s: Sculpt, h: Hull): void {
	const long = 26;
	const high = 20;
	for (const side of [-1, 1]) {
		const rows: Point[][] = [];
		for (let i = 0; i <= long; i++) {
			const t = i / long;
			rows.push(
				Array.from({ length: high + 1 }, (_, j): Point => {
					const y = lerp(KEEL, h.rail(t), j / high);
					return [side * widthAt(h, t, y), y, lengthwise(h, t, y)];
				})
			);
		}
		s.surface(rows, (i, j) => h.paint(i / long, rows[i][j][1], h.rail(i / long)), () => [side, 0, 0]);
		// the inside of the bulwark and a rail on top of it
		const inside = rows.map((row, i): Point[] => {
			const [x, y, z] = row[high];
			const t = i / long;
			const y0 = y - 3.2;
			return [[x * 0.93, y, z], [side * widthAt(h, t, y0) * 0.92, y0, lengthwise(h, t, y0)]];
		});
		s.surface(inside, () => shade(OAK, 0.8), () => [-side, 0, 0], 0.3);
		s.surface(rows.map((row, i) => [[row[high][0] * 1.05, row[high][1] + 0.2, row[high][2]], [inside[i][0][0], row[high][1] + 0.2, inside[i][0][2]]]), () => shade(SPAR, 1.15), () => [0, 1, 0]);
	}
	// the stern is cut off flat
	const y1 = h.rail(0);
	for (let j = 0; j < 8; j++) {
		const [a, b] = [lerp(KEEL, y1, j / 8), lerp(KEEL, y1, (j + 1) / 8)];
		const [wa, wb] = [widthAt(h, 0, a), widthAt(h, 0, b)];
		s.flat(h.paint(0, (a + b) / 2, y1), [[-wa, a, lengthwise(h, 0, a)], [wa, a, lengthwise(h, 0, a)], [wb, b, lengthwise(h, 0, b)], [-wb, b, lengthwise(h, 0, b)]], [0, 0.1, -1]);
	}
}

/** A planked deck between two places along the hull, closed off below by a wall at its open end. */
function deck(s: Sculpt, h: Hull, from: number, to: number, y: number, wall?: { at: number; down: number }): void {
	const steps = 10;
	const rows = Array.from({ length: steps + 1 }, (_, i): Point[] => {
		const t = lerp(from, to, i / steps);
		const w = widthAt(h, t, y) * 0.95;
		return Array.from({ length: 9 }, (_, k): Point => [lerp(-w, w, k / 8), y, lengthwise(h, t, y)]);
	});
	s.surface(rows, (_, k) => shade(DECK, k % 2 ? 0.9 : 1.02), () => [0, 1, 0], 1);
	if (!wall) return;
	const z = lengthwise(h, wall.at, y);
	const w = widthAt(h, wall.at, y) * 0.95;
	const facing = wall.at === to ? 1 : -1;
	s.flat(shade(OAK, 1.1), [[-w, wall.down, z], [w, wall.down, z], [w, y, z], [-w, y, z]], [0, 0.2, facing]);
	s.flat(TAR, [[-1.3, wall.down, z + 0.1 * facing], [1.3, wall.down, z + 0.1 * facing], [1.3, y - 1, z + 0.1 * facing], [-1.3, y - 1, z + 0.1 * facing]], [0, 0, facing]);
}

const cloth = (u: number, v: number): Rgb => {
	// seams between the strips of canvas, a grey hem and weathering below the yard
	const seam = Math.round(u * 12) % 3 === 0 ? 0.93 : 1;
	return shade(CANVAS, seam * lerp(0.88, 1, Math.sin(clamp(v * 1.1) * Math.PI * 0.5)));
};

/** A square sail hung from a yard, its lower corners drawn in, bellied forward by the wind. */
function squareSail(s: Sculpt, z: number, top: number, bottom: number, wideTop: number, wideBottom: number, belly: number, turn: number): void {
	const cos = Math.cos(turn);
	const sin = Math.sin(turn);
	const at = (x: number, y: number, forward: number): Point => [x * cos + forward * sin, y, z + forward * cos - x * sin];
	const rows = Array.from({ length: 9 }, (_, r): Point[] => {
		const v = r / 8;
		return Array.from({ length: 13 }, (_, c): Point => {
			const u = c / 12;
			const bulge = Math.pow(Math.sin(u * Math.PI), 0.75) * Math.pow(Math.sin(Math.pow(v, 0.75) * Math.PI * 0.86), 0.8);
			const foot = v * Math.sin(u * Math.PI) * (top - bottom) * 0.12; // the lower edge curves up between the corners
			return at(lerp(-1, 1, u) * lerp(wideTop, wideBottom, v), lerp(top, bottom, v) + foot, 1.2 + bulge * belly);
		});
	});
	s.surface(rows, (r, c) => cloth(c / 12, r / 8), () => [sin, 0.3, cos], 0.66);
	s.pole(SPAR, at(-wideTop - 2, top + 0.4, 0.6), at(0, top + 0.4, 0.6), 0.35, 0.75);
	s.pole(SPAR, at(0, top + 0.4, 0.6), at(wideTop + 2, top + 0.4, 0.6), 0.75, 0.35);
}

/** A three-cornered sail on a long slanting yard, bellied out to one side. */
function lateenSail(s: Sculpt, low: Point, peak: Point, clew: Point, belly: number, color?: (u: number) => Rgb): void {
	const rows = Array.from({ length: 11 }, (_, r): Point[] => {
		const v = r / 10;
		return Array.from({ length: 9 }, (_, c): Point => {
			const u = c / 8;
			// from the yard towards the clew
			const on: Point = [lerp(low[0], peak[0], v), lerp(low[1], peak[1], v), lerp(low[2], peak[2], v)];
			const edge: Point = v < 0.5 ? [lerp(low[0], clew[0], v * 2), lerp(low[1], clew[1], v * 2), lerp(low[2], clew[2], v * 2)] : [lerp(clew[0], peak[0], v * 2 - 1), lerp(clew[1], peak[1], v * 2 - 1), lerp(clew[2], peak[2], v * 2 - 1)];
			const bulge = Math.sin(u * Math.PI * 0.92) * Math.sin(v * Math.PI) * belly;
			return [lerp(on[0], edge[0], u) + bulge, lerp(on[1], edge[1], u), lerp(on[2], edge[2], u)];
		});
	});
	s.surface(rows, (r, c) => (color ? shade(color(r / 10), 0.96 + (c % 2) * 0.04) : cloth(r / 10, c / 8)), () => [Math.sign(belly), 0.3, 0], 0.66);
	const over = 0.06;
	const end = (a: Point, b: Point): Point => [a[0] + (a[0] - b[0]) * over, a[1] + (a[1] - b[1]) * over, a[2] + (a[2] - b[2]) * over];
	const middle: Point = [(low[0] + peak[0]) / 2, (low[1] + peak[1]) / 2, (low[2] + peak[2]) / 2];
	s.pole(SPAR, middle, end(low, peak), 0.75, 0.4);
	s.pole(SPAR, middle, end(peak, low), 0.75, 0.3);
}

/** A pennant streaming forward in the following wind. */
function pennant(s: Sculpt, [x, y, z]: Point, length: number, height: number, color: Rgb): void {
	const rows = Array.from({ length: 13 }, (_, r): Point[] => {
		const t = r / 12;
		const h = (height / 2) * (1 - t * 0.85);
		return [[x, y + h, z + t * length], [x, y - h, z + t * length]];
	});
	s.mark(flown(z)).surface(rows, () => color, () => [1, 0, 0], 0.5).mark(1);
}

function shrouds(s: Sculpt, h: Hull, z: number, top: number): void {
	for (const side of [-1, 1]) {
		for (const aft of [-1, -4, -7]) {
			const t = clamp((z + aft - h.stern) / (h.bow - h.stern));
			rope(s, [0, top, z], [side * widthAt(h, t, h.rail(t)) * 1.02, h.rail(t), z + aft]);
		}
	}
}

/** A three-masted merchant galleon with a high stern. */
export function galleon(scene: Scene, material: Material): Mesh {
	const s = new Sculpt("folk");
	const h: Hull = {
		stern: -38,
		bow: 38,
		beam: 11.5,
		transom: 0.66,
		rail: (t) => 10.5 + 13 * Math.pow(clamp((0.45 - t) / 0.45), 1.5) + 6 * Math.pow(clamp((t - 0.6) / 0.4), 1.4),
		paint: (t, y, rail) => {
			const down = rail - y;
			if (y < 0.8) return TAR;
			if (y > 3 && y < 4.4) return shade(TAR, 1.5); // the heavy wale
			if (down < 1.5) return GILT;
			if (down < 4.4 && (t < 0.4 || t > 0.8)) return RED;
			return shade(OAK, 0.92 + 0.16 * (Math.round(y * 0.9) % 2));
		},
	};
	hull(s, h);
	deck(s, h, 0.3, 0.97, 8);
	deck(s, h, 0.01, 0.3, 13.5, { at: 0.3, down: 8 });
	deck(s, h, 0.01, 0.15, 18, { at: 0.15, down: 13.5 });
	deck(s, h, 0.8, 0.97, 11.5, { at: 0.8, down: 8 });
	// gun ports
	for (const side of [-1, 1]) {
		for (let i = 0; i < 7; i++) {
			const t = 0.2 + i * 0.09;
			const y = 6.6;
			const x = side * (widthAt(h, t, y) + 0.25);
			const z = lengthwise(h, t, y);
			s.flat(TAR, [[x, y - 1, z - 1.1], [x, y - 1, z + 1.1], [x, y + 1, z + 1.1], [x, y + 1, z - 1.1]], [side, 0, 0]);
			s.flat(RED, [[x, y + 1, z - 1.1], [x, y + 1, z + 1.1], [x + side * 1.5, y + 1.7, z + 1.1], [x + side * 1.5, y + 1.7, z - 1.1]], [side * 0.3, 0.9, 0]);
		}
	}
	// stern gallery: lit windows, a balcony and the lantern
	const back = (y: number) => lengthwise(h, 0, y) - 0.3;
	for (const y of [10.5, 15.5]) {
		for (let i = -2; i <= 2; i++) s.flat([0.98, 0.78, 0.4], [[i * 2.4 - 0.8, y, back(y)], [i * 2.4 + 0.8, y, back(y)], [i * 2.4 + 0.8, y + 2.4, back(y + 2.4)], [i * 2.4 - 0.8, y + 2.4, back(y + 2.4)]], [0, 0.6, -0.8]);
		s.block(GILT, [0, y - 1, back(y) - 0.5], [13, 0.7, 1.6]);
	}
	s.pole(GILT, [0, 23, -42], [0, 27, -42.5], 0.35);
	s.block([1, 0.82, 0.42], [0, 28.2, -42.5], [1.9, 2.4, 1.9]);
	// hatch and ship's boat on the main deck
	s.block(shade(OAK, 0.7), [0, 8.5, 12], [6, 1, 6]);
	s.block(shade(OAK, 1.2), [0, 9.3, -7], [4, 1.8, 10]);
	// beakhead and bowsprit
	s.pole(OAK, [0, 9, 38], [0, 12.5, 49], 1.7, 0.5);
	s.pole(SPAR, [0, 14, 36], [0, 27, 62], 1.1, 0.5);

	const turn = 0.16; // yards braced a little round
	const masts: [number, number, number][] = [[24, 63, 1.15], [1, 75, 1.35], [-22, 50, 0.95]];
	for (const [z, top, thick] of masts) {
		s.pole(SPAR, [0, 6, z], [0, top, z - 1], thick, 0.4, 8);
		shrouds(s, h, z, top * 0.62);
	}
	for (const [z, y] of [[24, 40], [1, 47]]) s.pole(SPAR, [0, y - 1.4, z - 0.4], [0, y, z - 0.4], 1.6, 2.7, 10); // the tops
	squareSail(s, 24, 37, 15.5, 16, 17, 7.5, turn);
	squareSail(s, 23.6, 57, 39, 11, 15, 5.5, turn);
	squareSail(s, 1, 43, 14, 19.5, 20.5, 9, turn);
	squareSail(s, 0.5, 63.5, 45, 13, 18, 6.5, turn);
	squareSail(s, 0, 72, 65, 8, 12, 2.6, turn);
	lateenSail(s, [1, 17, -10], [1, 49, -32], [2.5, 21, -36], 4.5);
	pennant(s, [0, 76, 0], 17, 2.6, RED);
	pennant(s, [0, 63.5, 23], 12, 2.2, RED);
	rope(s, [0, 61, 23], [0, 26, 60]);
	rope(s, [0, 73, 0], [0, 40, 23]);
	rope(s, [0, 40, 24], [0, 20, 48]);
	rope(s, [0, 48, -23], [0, 45, 0]);
	// ensign on the stern
	s.pole(SPAR, [0, 22, -40], [0, 38, -45], 0.4, 0.25, 5);
	const flag = Array.from({ length: 13 }, (_, r): Point[] => {
		const t = r / 12;
		return [[0, 37 - t * 2, -45 + t * 12], [0, 30 - t * 2, -43 + t * 12]];
	});
	s.mark(flown(-44)).surface(flag, () => skinned(RED, "cloth"), () => [1, 0, 0], 0.5).mark(1);
	return s.build("TrafficGalleons", scene, material);
}

/** A slim two-masted xebec with lateen sails, the coaster of the southern seas. */
export function xebec(scene: Scene, material: Material): Mesh {
	const s = new Sculpt("folk");
	const h: Hull = {
		stern: -31,
		bow: 33,
		beam: 8,
		transom: 0.5,
		rail: (t) => 7 + 7 * Math.pow(clamp((0.4 - t) / 0.4), 1.6) + 4.5 * Math.pow(clamp((t - 0.6) / 0.4), 1.6),
		paint: (_, y, rail) => (y < 0.7 ? TAR : rail - y < 1.1 ? skinned([0.88, 0.82, 0.68], "timber") : rail - y < 2.8 ? skinned([0.13, 0.32, 0.38], "timber") : shade(OAK, 1.05 + 0.14 * (Math.round(y * 0.9) % 2))),
	};
	hull(s, h);
	deck(s, h, 0.24, 0.97, 5);
	deck(s, h, 0.01, 0.24, 9, { at: 0.24, down: 5 });
	s.block(shade(OAK, 0.7), [0, 5.5, 2], [4.5, 1, 7]);
	s.pole(SPAR, [0, 10, 31], [0, 15, 48], 0.9, 0.35);
	// a striped awning over the stern
	const awning = Array.from({ length: 9 }, (_, r): Point[] => Array.from({ length: 7 }, (_, c): Point => [lerp(-4.4, 4.4, c / 6), 15.5 + Math.sin((c / 6) * Math.PI) * 2, lerp(-31, -19, r / 8)]));
	s.surface(awning, (r) => (r % 2 ? skinned([0.9, 0.84, 0.7], "cloth") : skinned(RED, "cloth")), () => [0, 1, 0], 0.5);
	for (const x of [-4, 4]) for (const z of [-30, -19.5]) s.pole(SPAR, [x, 9, z], [x, 15.6, z], 0.25, 0.25, 4);

	s.pole(SPAR, [0, 4, 15], [0, 40, 17], 1.05, 0.45, 8);
	s.pole(SPAR, [0, 4, -8], [0, 45, -8], 1.1, 0.45, 8);
	shrouds(s, h, 15, 32);
	shrouds(s, h, -8, 36);
	const stripe = (u: number): Rgb => (Math.floor(u * 5.99) % 3 === 1 ? mix(CANVAS, RED, 0.55) : CANVAS);
	lateenSail(s, [-1.2, 10, 36], [-1.2, 53, 5], [-3, 10.5, 1], -6.5, stripe);
	lateenSail(s, [-1.2, 11, 13], [-1.2, 60, -21], [-3, 14, -26], -7, stripe);
	pennant(s, [0, 46, -8], 12, 2.2, [0.13, 0.32, 0.38]);
	pennant(s, [0, 41, 17], 9, 1.9, [0.13, 0.32, 0.38]);
	rope(s, [0, 38, 17], [0, 14.5, 46]);
	rope(s, [0, 43, -8], [0, 38, 16]);
	return s.build("TrafficXebecs", scene, material);
}

/** A small trader at rest by a quay, its sails furled on the yards. */
export function mooredShip(s: Sculpt): void {
	const h: Hull = {
		stern: -36,
		bow: 36,
		beam: 11,
		transom: 0.62,
		rail: (t) => 10 + 10 * Math.pow(clamp((0.4 - t) / 0.4), 1.5) + 5 * Math.pow(clamp((t - 0.6) / 0.4), 1.4),
		paint: (_, y, rail) => (y < 0.8 ? TAR : rail - y < 1.6 ? GILT : rail - y < 4 ? skinned([0.16, 0.3, 0.36], "timber") : shade(OAK, 0.95 + 0.15 * (Math.round(y * 0.9) % 2))),
	};
	hull(s, h);
	deck(s, h, 0.26, 0.97, 7.5);
	deck(s, h, 0.01, 0.26, 13, { at: 0.26, down: 7.5 });
	s.block(shade(OAK, 0.7), [0, 8, 8], [6, 1, 7]);
	s.pole(SPAR, [0, 13, 34], [0, 22, 54], 1, 0.5);
	for (const [z, top, wide] of [[17, 56, 15], [-9, 64, 17]]) {
		s.pole(SPAR, [0, 6, z], [0, top, z], 1.2, 0.45, 7);
		shrouds(s, h, z, top * 0.7);
		for (const [y, w] of [[top * 0.55, wide], [top * 0.84, wide * 0.65]]) {
			s.pole(SPAR, [-w, y, z + 1.2], [w, y, z + 1.2], 0.6, 0.6, 5);
			for (const side of [-1, 1]) s.pole(CANVAS, [0, y - 1.2, z + 1.6], [side * w * 0.9, y - 0.9, z + 1.6], 1.7, 0.9, 6);
		}
	}
	rope(s, [0, 54, 17], [0, 21, 52]);
	rope(s, [0, 62, -9], [0, 40, 17]);
}

// ---------- carts ----------

function wheel(s: Sculpt, x: number, z: number, radius: number): void {
	const rim = (r: number, out: number) => Array.from({ length: 15 }, (_, i): Point => [x + out, radius + Math.cos((i / 14) * Math.PI * 2) * r, z + Math.sin((i / 14) * Math.PI * 2) * r]);
	const side = Math.sign(x);
	s.surface([rim(radius, 0.7 * side), rim(radius * 0.8, 0.7 * side)], () => shade(SPAR, 1.1), () => [side, 0, 0]);
	s.surface([rim(radius, 0.7), rim(radius, -0.7)], () => TAR, (p) => [0, p[1] - radius, p[2] - z]);
	for (let i = 0; i < 4; i++) {
		const [c, n] = [Math.cos((i / 4) * Math.PI) * radius * 0.88, Math.sin((i / 4) * Math.PI) * radius * 0.88];
		s.pole(shade(OAK, 1.2), [x, radius - c, z - n], [x, radius + c, z + n], 0.45, 0.45, 4);
	}
	s.pole(TAR, [x - 0.8, radius, z], [x + 1.4 * side, radius, z], 1.1, 0.9, 6);
}

/** A merchant's covered wagon with two horses and a driver. */
export function wagon(scene: Scene, material: Material): Mesh {
	const s = new Sculpt("folk");
	for (const side of [-1, 1]) {
		wheel(s, side * 9, -19, 6);
		wheel(s, side * 9, -2, 5);
		s.pole(shade(OAK, 1.1), [side * 8, 12.5, -26], [side * 8, 12.5, 3], 0.7, 0.7, 4);
	}
	for (const [z, y] of [[-19, 6], [-2, 5]]) s.pole(TAR, [-9, y, z], [9, y, z], 0.7, 0.7, 5);
	s.block(shade(OAK, 1.15), [0, 9.6, -11.5], [15, 4.2, 28]);
	s.block(shade(OAK, 0.85), [0, 11.9, -11.5], [13.4, 0.6, 26.4]);
	// the canvas stretched over five hoops
	const cover = Array.from({ length: 9 }, (_, r): Point[] => {
		const t = r / 8;
		const sag = r % 2 ? 0.94 : 1;
		return Array.from({ length: 13 }, (_, c): Point => {
			const a = lerp(-1.75, 1.75, c / 12);
			return [Math.sin(a) * 8 * sag, 15.6 + Math.cos(a) * 9 * sag, lerp(-26, -1, t) + (t - 0.5) * Math.cos(a) * 2.4];
		});
	});
	s.surface(cover, (r) => shade(CANVAS, r % 2 ? 0.88 : 1), (p) => [p[0], p[1] - 15, 0], 0.15);
	for (const [z, facing] of [[-24.6, -1], [-2.6, 1]]) s.flat([0.2, 0.15, 0.1], Array.from({ length: 9 }, (_, i): Point => [Math.sin(lerp(-1.75, 1.75, i / 8)) * 7.6, 15.6 + Math.cos(lerp(-1.75, 1.75, i / 8)) * 8.5, z]), [0, 0.3, facing], [0, 0, facing]);
	// sacks behind, driver in front
	s.pole([0.62, 0.5, 0.33], [-3.4, 11.5, -26], [-3.4, 15.6, -26], 2.4, 1.3);
	s.block(OAK, [0, 13, 2], [12, 1, 3.4]);
	s.part("pilgrim", [1.5, 9.5, 1.2], Math.PI, MAN * 0.92, [1.25, 1.1, 0.95]);
	// harness
	s.pole(SPAR, [0, 7.5, 2], [0, 9.5, 29], 0.6, 0.5, 4);
	for (const side of [-1, 1]) s.pole(TAR, [side * 1, 17.5, 3], [side * 4.4, 17.5, 27], 0.2, 0.2, 3);
	s.part("horse", [-4.6, 0, 18], Math.PI, MAN);
	s.part("horse", [4.6, 0, 18.8], Math.PI, MAN, [1.2, 1.24, 1.2]);
	return s.build("TrafficCarts", scene, material);
}

// ---------- gulls ----------

const FEATHER: Rgb = [0.98, 0.98, 0.96];
const MANTLE: Rgb = [0.6, 0.64, 0.69];
const TIP: Rgb = [0.1, 0.1, 0.12];

/** Where the wing joins the body, and where it bends. */
export const SHOULDER: Point = [1.3, 1, 2.5];
export const WRIST = 11;

export interface Gull {
	body: Mesh;
	/** Inner and outer wing for the left (-1) and right (1) side. The outer one starts at the wrist. */
	wings: { side: -1 | 1; inner: Mesh; outer: Mesh }[];
}

function wing(name: string, scene: Scene, material: Material, side: number, span: number, fore: (t: number) => number, aft: (t: number) => number, color: (t: number, u: number) => Rgb): Mesh {
	const s = new Sculpt("folk");
	const rows = Array.from({ length: 9 }, (_, r): Point[] => {
		const t = r / 8;
		return Array.from({ length: 7 }, (_, c): Point => {
			const u = c / 6;
			// cambered: thick at the front, thin and slightly lowered behind
			return [side * t * span, Math.sin(Math.pow(u, 0.6) * Math.PI) * 0.75 * (1 - t * 0.4) - u * 0.4, lerp(fore(t), aft(t), u)];
		});
	});
	s.surface(rows, (r, c) => color(r / 8, c / 6), () => [0, 1, 0], 0.4);
	return s.build(name, scene, material);
}

export function gull(scene: Scene, material: Material): Gull {
	const s = new Sculpt("folk");
	// rings from the tail to the brow: place, radius, height of the middle
	const rings: [number, number, number][] = [[-9, 0.5, 0.5], [-7, 1.1, 0.35], [-4, 1.9, 0.1], [-1, 2.45, 0], [2, 2.5, 0], [4.6, 2, 0.3], [6.4, 1.6, 0.8], [7.8, 1.65, 1.05], [9.1, 1.25, 1.05], [9.9, 0.45, 0.9]];
	const body = rings.map(([z, r, y]) => Array.from({ length: 13 }, (_, i): Point => [Math.sin((i / 12) * Math.PI * 2) * r, y + Math.cos((i / 12) * Math.PI * 2) * r * 0.92, z]));
	s.surface(body, (r, i) => (r > 1 && r < 5 && Math.cos((i / 12) * Math.PI * 2) > 0.45 ? MANTLE : FEATHER), (p) => [p[0], p[1] - 0.4, 0]);
	s.pole([0.93, 0.68, 0.16], [0, 0.85, 9.7], [0, 0.35, 12.6], 0.55, 0.12);
	for (const side of [-1, 1]) s.block(TIP, [side * 1.3, 1.5, 8.6], [0.35, 0.45, 0.45]);
	// the tail fans out
	const tail = Array.from({ length: 5 }, (_, r): Point[] => Array.from({ length: 7 }, (_, c): Point => {
		const a = lerp(-1, 1, c / 6);
		const t = r / 4;
		return [a * lerp(0.7, 3.6, t), 0.7 + (1 - a * a) * 0.3, lerp(-7, -13.4 + a * a * 0.9, t)];
	}));
	s.surface(tail, () => FEATHER, () => [0, 1, 0], 0.4);

	const inner = (side: -1 | 1) =>
		wing(`TrafficGullInner${side}`, scene, material, side, WRIST, (t) => 1.6 + t * 2.2, (t) => -5 + t * 1.6, (t, u) => (u > 0.8 ? FEATHER : mix(MANTLE, FEATHER, u < 0.1 ? 0.4 : 0)));
	const outer = (side: -1 | 1) =>
		wing(`TrafficGullOuter${side}`, scene, material, side, 16, (t) => 3.8 - 9.5 * t * t, (t) => -3.4 - 3.1 * Math.pow(t, 1.4) - 0.4 * t, (t, u) => (t > 0.66 ? TIP : u > 0.8 ? FEATHER : mix(MANTLE, FEATHER, u < 0.1 ? 0.4 : 0)));
	return { body: s.build("TrafficGullBodies", scene, material), wings: ([-1, 1] as const).map((side) => ({ side, inner: inner(side), outer: outer(side) })) };
}
