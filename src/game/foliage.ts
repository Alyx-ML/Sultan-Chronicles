import { Scene } from "@babylonjs/core/scene";
import { Material } from "@babylonjs/core/Materials/material";

import { bareMaterial, foliageMaterial, wildMaterial } from "./kit";
import { Point, Rgb, Sculpt, cross, lerp, minus, mix, shade, skinned, unit } from "./sculpt";

/**
 * Trees, bushes, hedges and grass made of pictures of real leaves and boughs, cut out along their outlines.
 * tools/models/plants.py lays out the sheet: 4 by 4 cells, counted from the bottom left. Its pictures are grey and half
 * as bright as the colour they stand for; the models say how green they are, and by that the seasons know them.
 */

type Roll = () => number;
/** Left, bottom, right and top of a picture on the sheet. */
type Cell = [number, number, number, number];
const cell = (x: number, y: number, wide = 1, top = 1): Cell => [x / 4 + 0.002, y / 4 + 0.002, (x + wide) / 4 - 0.002, (y + top) / 4 - 0.002];
const BROAD = [cell(2, 1), cell(3, 1)], THICK = [cell(2, 2), cell(3, 2)], BOUGH = [cell(0, 3), cell(1, 3)];
const FROND = cell(0, 2, 2), FERN = cell(2, 3), TWIGS = cell(3, 3), TALL = cell(0, 1), WISPS = cell(1, 1), SWARD = cell(3, 0, 1, 0.5);
/** A bare bough with its root on the left, see tools/models/twigs.py. The seasons know it by its place on the sheet. */
const BOUGHS = cell(3, 0.5, 1, 0.5);

const BARK: Rgb = skinned([0.36, 0.29, 0.22], "bark"), PINE: Rgb = skinned([0.33, 0.24, 0.18], "pine"), TRUNK: Rgb = skinned([0.45, 0.38, 0.29], "palm");
/** The ratio of red to green tells the seasons that these are leaves that turn, see seasons.ts. */
export const LEAF: Rgb = [0.35, 0.48, 0.19];
/** Leaves of fruit trees: a shade of green of their own, by which the seasons know what will blossom. */
export const BLOSSOM: Rgb = [0.31, 0.485, 0.19];

export const foliage = (scene: Scene, still = false): Material => foliageMaterial(scene, still);
export const wild = wildMaterial, bare = bareMaterial;
export const plant = (): Sculpt => new Sculpt("foliage");
const between = (roll: Roll, a: number, b: number) => lerp(a, b, roll());
const one = <T>(roll: Roll, list: T[]): T => list[Math.floor(roll() * list.length)];

/** A trunk or limb through several points, each with a thickness. */
function limb(s: Sculpt, path: [Point, number][], sides: number, bark: Rgb): void {
	const rows = path.map(([p, r], i) => Array.from({ length: sides + 1 }, (_, k): Point => {
		const a = (k / sides) * Math.PI * 2;
		return [p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r + (i ? 0 : 0.01)];
	}));
	s.surface(rows, () => bark, (q) => {
		const near = path.reduce((a, b) => (Math.abs(b[0][1] - q[1]) < Math.abs(a[0][1] - q[1]) ? b : a))[0];
		return [q[0] - near[0], 0, q[2] - near[2]];
	});
}

/** A bare bough from one point to another. `tilt` turns it about its length: 0 shows it whole from above. */
function bough(s: Sculpt, from: Point, to: Point, half: number, tilt: number, bark: Rgb): void {
	const axis = unit(minus(to, from)), flat = unit(cross(axis, Math.abs(axis[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), up = cross(axis, flat);
	const [c, q] = [Math.cos(tilt) * half, Math.sin(tilt) * half], [l, b, r, t] = BOUGHS;
	const rim = (p: Point, k: number) => [0, 1, 2].map((i) => p[i] + (flat[i] * c + up[i] * q) * k) as Point;
	s.leaf([[rim(from, -1), rim(from, 1)], [rim(to, -1), rim(to, 1)]], [[[l, b], [l, t]], [[r, b], [r, t]]], (i) => shade(bark, i ? 1.1 : 0.8), () => unit([axis[0] * 0.4, 1, axis[2] * 0.4]));
}

/** Bare boughs that fan out inside a mass of leaves and are all that is left of it in winter. */
function skeleton(s: Sculpt, c: Point, r: number, many: number): void {
	for (let i = 0; i < many; i++) {
		const a = c[0] + c[2] + i * 2.39996, rise = i % 2 ? 0.85 : 0.3, out = Math.sqrt(1 - rise * rise) * r * 0.95;
		bough(s, [c[0], c[1] - r * 0.6, c[2]], [c[0] + Math.cos(a) * out, c[1] + rise * r * 0.85, c[2] + Math.sin(a) * out], r * 0.42, i % 2 ? 0.9 : 0.2, BARK);
	}
}

/** One picture, flat, with its middle at a point. `light` is the way its leaves face for the sun. */
function spray(s: Sculpt, at: Point, face: Point, light: Point, half: number, picture: Cell, color: Rgb, spin: number): void {
	const n = unit(face), u0 = unit(cross(n, Math.abs(n[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), v0 = cross(n, u0);
	const [c, q] = [Math.cos(spin) * half, Math.sin(spin) * half];
	const corner = (a: number, b: number): Point => [0, 1, 2].map((k) => at[k] + u0[k] * (a * c - b * q) + v0[k] * (a * q + b * c)) as Point;
	const [l, b, r, t] = picture;
	s.leaf([[corner(-1, -1), corner(1, -1)], [corner(-1, 1), corner(1, 1)]], [[[l, b], [r, b]], [[l, t], [r, t]]], () => color, () => light);
}

/** A bough or frond that grows from a point outwards and bends under its weight; `along` is where the picture's root is. */
function branch(s: Sculpt, path: Point[], wide: (t: number) => number, side: Point, droop: number, picture: Cell, sideways: boolean, color: (t: number) => Rgb, lean: Point): void {
	const [l, b, r, t] = picture;
	const rows = path.map((p, i) => [-1, 0, 1].map((k): Point => {
		const w = wide(i / (path.length - 1));
		return [p[0] + side[0] * k * w, p[1] - Math.abs(k) * droop * w, p[2] + side[2] * k * w];
	}));
	const uvs = path.map((_, i) => [0, 0.5, 1].map((k) => (sideways ? [lerp(l, r, i / (path.length - 1)), lerp(b, t, k)] : [lerp(l, r, k), lerp(b, t, i / (path.length - 1))])));
	s.leaf(rows, uvs, (i) => color(i / (path.length - 1)), (_, k) => unit([lean[0] + side[0] * (k - 1) * 0.35, 1, lean[2] + side[2] * (k - 1) * 0.35]));
}

/** Whorls of drooping boughs around a straight trunk. */
export function fir(s: Sculpt, roll: Roll, far = false): void {
	const tall = between(roll, 80, 94);
	limb(s, [[[0, -3, 0], 3.4], [[0, 9, 0], 2.6], [[0, tall * 0.55, 0], 1.6], [[0, tall * 0.96, 0], 0.4]], far ? 4 : 7, PINE);
	const whorls = far ? 6 : 13;
	const dark: Rgb = [0.105, 0.185, 0.115], light: Rgb = [0.205, 0.355, 0.2]; // no redder, or the seasons take it for a fruit tree
	for (let w = 0; w < whorls; w++) {
		const t = w / (whorls - 1);
		const reach = lerp(25, 6, Math.pow(t, 0.9)), many = far ? 5 : Math.round(lerp(8, 5, t)), turn = roll() * 6;
		for (let k = 0; k < many; k++) {
			const a = turn + ((k + between(roll, -0.2, 0.2)) / many) * Math.PI * 2, long = reach * between(roll, 0.8, 1.14);
			const [cos, sin] = [Math.cos(a), Math.sin(a)];
			const y = lerp(11, tall * 0.9, t) + between(roll, -2, 2), rise = lerp(-1, 5, t), fall = lerp(9, 3, t);
			const at = (d: number): Point => [cos * long * d, y + rise * d - fall * d * d, sin * long * d];
			const tone = between(roll, 0.85, 1.12);
			branch(s, far ? [at(0), at(1)] : [at(0), at(0.55), at(1)], () => long * (far ? 0.66 : 0.56), [-sin, 0, cos], 0.16, one(roll, BOUGH), false, (d) => shade(mix(dark, light, d * 0.75 + t * 0.25), tone), [cos * 0.55, 0, sin * 0.55]);
		}
	}
	// the leading shoot
	for (const a of [0.4, 1.97]) branch(s, [[0, tall * 0.86, 0], [0, tall * 1.06, 0]], () => 5, [Math.cos(a), 0, Math.sin(a)], 0, BOUGH[0], false, () => light, [0, 0, -0.4]);
}

/** Masses of leaves: sprays that face outwards from the middle of every lump. */
function crown(s: Sculpt, lumps: [Point, number][], many: number, size: number, pictures: Cell[], leaf: Rgb, roll: Roll): void {
	const top = Math.max(...lumps.map(([c, r]) => c[1] + r)), low = Math.min(...lumps.map(([c, r]) => c[1] - r));
	const middle = [0, 1, 2].map((k) => lumps.reduce((sum, [c]) => sum + c[k], 0) / lumps.length);
	for (const [c, r] of lumps) {
		const start = roll() * 6, tone = between(roll, 0.88, 1.1);
		for (let i = 0; i < many; i++) {
			// evenly over a ball, less of it below
			const up = 1 - ((i + 0.5) / many) * 1.7, flat = Math.sqrt(Math.max(0, 1 - up * up)), a = start + i * 2.39996;
			const d: Point = [Math.cos(a) * flat, up, Math.sin(a) * flat];
			const deep = i % 4 === 3 ? 0.4 : between(roll, 0.72, 0.95);
			const at: Point = [c[0] + d[0] * r * deep, c[1] + d[1] * r * deep * 0.88, c[2] + d[2] * r * deep];
			const face: Point = [d[0] + between(roll, -0.6, 0.6), d[1] + between(roll, -0.3, 0.8), d[2] + between(roll, -0.6, 0.6)];
			const out = unit([at[0] - middle[0], (at[1] - middle[1]) * 1.2 + r * 0.25, at[2] - middle[2]]);
			const bright = lerp(0.58, 1.34, (at[1] - low) / (top - low)) * lerp(0.62, 1, (deep - 0.4) / 0.5) * tone * between(roll, 0.88, 1.12);
			spray(s, at, face, unit([out[0] + d[0] * 0.7, out[1] + d[1] * 0.7 + 0.25, out[2] + d[2] * 0.7]), r * size * between(roll, 0.85, 1.15), one(roll, pictures), shade(leaf, bright), roll() * 6.28);
		}
	}
}

/** A spreading crown on forking limbs. */
export function oak(s: Sculpt, roll: Roll, far = false): void {
	limb(s, [[[0, -3, 0], 6.4], [[0.2, 4, 0], 4.2], [[0.8, 17, 0.4], 3.3], [[0.4, 32, 0], 2.4], [[0, 52, 0], 1]], far ? 5 : 8, BARK);
	const lumps: [Point, number][] = [[[0, 58, 0], 15]];
	const spread = far ? 5 : 7, turn = roll() * 6;
	for (let i = 0; i < spread; i++) {
		const a = turn + ((i + roll() * 0.5) / spread) * Math.PI * 2, out = between(roll, 15, 23);
		const at: Point = [Math.cos(a) * out, between(roll, 36, 50), Math.sin(a) * out];
		lumps.push([at, between(roll, 10, 14.5)]);
		if (far) continue;
		limb(s, [[[0.5, 17 + (i % 3) * 4, 0], 2], [[at[0] * 0.45, 29 + (i % 2) * 3, at[2] * 0.45], 1.4], [[at[0] * 0.95, at[1] + 2, at[2] * 0.95], 0.5]], 5, BARK);
		// forks that show when the leaves are gone
		for (const side of [-0.45, 0.4]) {
			const b = a + side, reach = out * between(roll, 0.95, 1.25);
			limb(s, [[[at[0] * 0.5, 30 + (i % 2) * 3, at[2] * 0.5], 0.9], [[Math.cos(b) * reach, at[1] + between(roll, 4, 13), Math.sin(b) * reach], 0.25]], 3, BARK);
		}
	}
	for (let i = 0; i < (far ? 1 : 3); i++) {
		const a = turn + 0.5 + i * 2.1;
		lumps.push([[Math.cos(a) * 11, between(roll, 57, 65), Math.sin(a) * 11], between(roll, 9, 13)]);
	}
	crown(s, lumps, far ? 5 : 13, far ? 1.0 : 0.78, BROAD, LEAF, roll);
	for (const [c, r] of lumps) skeleton(s, c, r * 1.1, far ? 3 : 5);
}

/** A leaning trunk under a crown of arching feathered fronds. */
export function palm(s: Sculpt, roll: Roll, far = false): void {
	const lean = between(roll, 8, 17), tall = between(roll, 58, 68), rings = far ? 3 : 9;
	const trunk = Array.from({ length: rings + 1 }, (_, i): [Point, number] => {
		const t = i / rings;
		return [[lean * t * t, lerp(-3, tall, t), Math.sin(t * 3) * 1.5], lerp(3.4, 1.7, Math.pow(t, 0.5))];
	});
	limb(s, trunk, far ? 4 : 7, TRUNK);
	const top: Point = [lean, tall, Math.sin(3) * 1.5], fronds = far ? 13 : 30;
	for (let f = 0; f < fronds; f++) {
		// the young ones stand up, the oldest hang down along the trunk and are dry
		const age = f / (fronds - 1), a = f * 2.39996 + between(roll, -0.2, 0.2), long = lerp(24, 33, Math.min(1, age * 2)) * between(roll, 0.9, 1.1);
		const [cos, sin] = [Math.cos(a), Math.sin(a)], rise = lerp(30, -2, Math.pow(age, 0.8)), fall = lerp(16, 27, age);
		const at = (t: number): Point => [top[0] + cos * long * t * (1 - 0.18 * t * (0.4 + age)), top[1] + rise * t - fall * t * t, top[2] + sin * long * t * (1 - 0.18 * t * (0.4 + age))];
		const green = age > 0.94 ? ([0.33, 0.27, 0.16] as Rgb) : mix([0.27, 0.45, 0.17], [0.135, 0.29, 0.115], age * 0.8 + roll() * 0.2);
		branch(s, (far ? [0, 0.5, 1] : [0, 0.2, 0.42, 0.65, 0.85, 1]).map(at), (t) => 7.2 - 2 * t, [-sin, 0, cos], 0.5, FROND, true, (t) => shade(green, 0.72 + 0.42 * t), [cos * 0.5, 0, sin * 0.5]);
	}
}

/** A bush, or the crown of a small tree, that sits on a point. */
export function bush(s: Sculpt, [x, y, z]: Point, r: number, leaf: Rgb, roll: Roll, many = 9, pictures = THICK): void {
	const lumps: [Point, number][] = [[[x, y + r * 0.95, z], r * 0.75]];
	for (let i = 0; i < 3; i++) {
		const a = i * 2.1 + roll();
		lumps.push([[x + Math.cos(a) * r * 0.55, y + r * between(roll, 0.5, 0.8), z + Math.sin(a) * r * 0.55], r * between(roll, 0.48, 0.64)]);
	}
	crown(s, lumps, many, 0.95, pictures, leaf, roll);
}

/** An apple tree or another small tree by a house. */
export function sapling(s: Sculpt, [x, y, z]: Point, r: number, leaf: Rgb, roll: Roll, many = 9): void {
	limb(s, [[[x, y - 1, z], r * 0.17], [[x + r * 0.05, y + r * 0.7, z], r * 0.12], [[x, y + r * 1.7, z], r * 0.05]], 5, BARK);
	for (let i = 0; i < 3; i++) {
		const a = i * 2.1 + roll();
		limb(s, [[[x, y + r * 0.65, z], r * 0.07], [[x + Math.cos(a) * r * 0.75, y + r * between(roll, 1.2, 1.6), z + Math.sin(a) * r * 0.75], r * 0.025]], 3, BARK);
	}
	bush(s, [x, y + r * 0.62, z], r, leaf, roll, many, BROAD);
	skeleton(s, [x, y + r * 1.4, z], r * 1.1, 7);
}

/** Bushes of the open land: a thicket, one with ferns at its foot, one with bare twigs. */
export function shrub(s: Sculpt, roll: Roll, shape: number): void {
	const leaf = shade(LEAF, 0.82 + shape * 0.08);
	bush(s, [0, -0.6, 0], 7.6, leaf, roll, 7);
	const by = roll() * 6;
	if (shape) bush(s, [Math.cos(by) * 8, -0.6, Math.sin(by) * 8], 4.8, shade(leaf, 1.08), roll, 5, shape === 1 ? BROAD : THICK);
	for (let i = 0; i < 4; i++) {
		const a = by + 1.2 + i * 1.4, r = between(roll, 6.5, 9);
		upright(s, [Math.cos(a) * r, -0.3, Math.sin(a) * r], a, shape === 1 ? 4.6 : 4, shape === 1 ? 7 : 9, shape === 1 ? FERN : TWIGS, shape === 1 ? [0.22, 0.37, 0.13] : shade(leaf, 0.95));
	}
}

/** A picture that stands on the ground, seen from both sides and leaning a little away from its foot. */
function upright(s: Sculpt, [x, y, z]: Point, yaw: number, half: number, tall: number, picture: Cell, color: Rgb, lean = 0.3): void {
	const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)], [l, b, r, t] = picture;
	s.leaf([[[x - cos * half, y, z - sin * half], [x + cos * half, y, z + sin * half]], [[x - cos * half - sin * tall * lean, y + tall, z - sin * half + cos * tall * lean], [x + cos * half - sin * tall * lean, y + tall, z + sin * half + cos * tall * lean]]], [[[l, b], [r, b]], [[l, t], [r, t]]], (i) => shade(color, i ? 1.12 : 0.66), () => [0, 1, 0]);
}

/** A drift of long grass. */
export function drift(s: Sculpt, roll: Roll): void {
	for (let c = 0; c < 22; c++) {
		const a = c * 2.4, r = Math.sqrt(c / 22) * 19, straw = roll(), tall = straw > 0.72;
		const picture = tall ? TALL : straw > 0.55 ? WISPS : SWARD;
		upright(s, [Math.cos(a) * r + between(roll, -2.5, 2.5), -0.3, Math.sin(a) * r + between(roll, -2.5, 2.5)], roll() * 6.28, between(roll, 4.4, 6.4), tall ? 8.5 : picture === WISPS ? 8 : 5.4, picture, mix([0.31, 0.35, 0.13], [0.55, 0.48, 0.24], straw * 0.75 + roll() * 0.25), 0.2);
	}
}

/** A clump of reeds at the water's edge, taller than a man. */
export function reeds(s: Sculpt, roll: Roll): void {
	for (let c = 0; c < 15; c++) {
		const a = c * 2.4, r = Math.sqrt(c / 15) * 8.5, old = roll();
		upright(s, [Math.cos(a) * r, -0.4, Math.sin(a) * r], roll() * 6.28, between(roll, 2.6, 3.8), between(roll, 11, 15.5), c % 3 ? TALL : WISPS, mix([0.30, 0.38, 0.15], [0.60, 0.50, 0.29], old * old), 0.12);
	}
}

/** The sheet of winter: 4 by 2 cells. */
const dead = (x: number, y: number): Cell => [x / 4 + 0.002, y / 2 + 0.004, (x + 1) / 4 - 0.002, (y + 1) / 2 - 0.004];
const BUSHES = [dead(0, 1), dead(1, 1), dead(3, 1)], BRAMBLE = dead(2, 1), STALKS = [dead(0, 0), dead(1, 0), dead(2, 0)], BROKEN = dead(3, 0);
const WITHERED: Rgb[] = [[0.50, 0.39, 0.27], [0.57, 0.46, 0.32], [0.47, 0.30, 0.19]], BLEACHED: Rgb = [0.72, 0.61, 0.42];

/** Bare twigs that spread from one foot to all sides, so that they fill the bush from above too. */
function thicket(s: Sculpt, x: number, z: number, r: number, bark: Rgb, roll: Roll, planes: number): void {
	const turn = roll() * 6;
	for (let i = 0; i < planes; i++) upright(s, [x, -0.4, z], turn + (i / planes) * Math.PI * 2, r * 1.35, r * between(roll, 1.9, 2.3), BUSHES[(i + Math.floor(turn)) % 3], shade(bark, between(roll, 0.85, 1.15)), i ? 0.42 : 0.05);
}

/** What is left of a shrub in winter: bare twigs, brambles and dead stalks at its foot. */
export function bareShrub(s: Sculpt, roll: Roll, shape: number): void {
	const bark: Rgb = [[0.37, 0.29, 0.22], [0.40, 0.27, 0.20], [0.35, 0.30, 0.24]][shape] as Rgb;
	thicket(s, 0, 0, 7.2, bark, roll, 6);
	const by = roll() * 6;
	if (shape) thicket(s, Math.cos(by) * 8, Math.sin(by) * 8, 4.6, shade(bark, 1.1), roll, 5);
	for (let i = 0; i < 4; i++) {
		const a = by + 1.2 + i * 1.4, r = between(roll, 6.5, 9.5), k = Math.floor(roll() * 3);
		if (i === shape) upright(s, [Math.cos(a) * r, -0.4, Math.sin(a) * r], a, 6, 8, BRAMBLE, [0.36, 0.20, 0.16], 0.35);
		else upright(s, [Math.cos(a) * r, -0.3, Math.sin(a) * r], roll() * 6.28, 4.2, between(roll, 8, 10), i % 2 ? STALKS[k] : BROKEN, i % 2 ? WITHERED[k] : BLEACHED, 0.15);
	}
}

/** What is left of a drift of long grass: dead stalks standing apart, and grass that the frost has broken. */
export function deadDrift(s: Sculpt, roll: Roll): void {
	for (let c = 0; c < 10; c++) {
		const a = c * 2.4, r = Math.sqrt(c / 10) * 21, k = Math.floor(roll() * 3), stalks = roll() < 0.6, tall = between(roll, 6.5, 10.5);
		upright(s, [Math.cos(a) * r + between(roll, -3.5, 3.5), -0.3, Math.sin(a) * r + between(roll, -3.5, 3.5)], roll() * 6.28, tall * 0.48, stalks ? tall : tall * 0.75, stalks ? STALKS[k] : BROKEN, shade(stalks ? WITHERED[k] : BLEACHED, between(roll, 0.85, 1.15)), 0.18);
	}
}

/** A row of leaves between two places on the ground: a hedge, or vines. */
export function hedge(s: Sculpt, foot: (t: number) => Point, long: number, half: number, high: number, leaf: Rgb, roll: Roll, vines = false): void {
	const n = Math.max(2, Math.round(long / (vines ? 2.6 : 2.1)));
	const [a, b] = [foot(0), foot(1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, side: Point = [(b[2] - a[2]) / l, 0, -(b[0] - a[0]) / l];
	for (let i = 0; i <= n; i++) {
		const p = foot(Math.max(0, Math.min(1, (i + between(roll, -0.4, 0.4)) / n))), up = i % 3 === 1 ? 1 : 0, way = i % 2 ? 1 : -1;
		const size = high * between(roll, 0.48, 0.72), out = up ? 0 : way * half * 0.45;
		const face: Point = up ? [between(roll, -0.4, 0.4), 1, between(roll, -0.4, 0.4)] : [side[0] * way + between(roll, -0.4, 0.4), 0.45, side[2] * way + between(roll, -0.4, 0.4)];
		spray(s, [p[0] + side[0] * out, p[1] + (up ? high * 0.82 : high * 0.5), p[2] + side[2] * out], face, unit([side[0] * way * 0.5, 1, side[2] * way * 0.5]), size, one(roll, vines ? BROAD : THICK), shade(leaf, (up ? 1.12 : 0.82) * between(roll, 0.85, 1.15)), roll() * 6.28);
		// the twigs that show when the leaves are gone
		if (vines && i % 2) continue;
		const lean = (i % 4 < 2 ? 1 : -1) * high * 0.5, off = (i % 3 - 1) * half * 0.4;
		const along: Point = [-side[2], 0, side[0]];
		bough(s, [p[0] + side[0] * off, p[1] - 0.2, p[2] + side[2] * off], [p[0] + side[0] * off * 2.4 + along[0] * lean, p[1] + high * (up ? 1.12 : 0.95), p[2] + side[2] * off * 2.4 + along[2] * lean], high * 0.42, i % 2 ? 0.5 : -0.4, BARK);
	}
}

