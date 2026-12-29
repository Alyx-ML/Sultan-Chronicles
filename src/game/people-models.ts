import { MAN, unarmed } from "./kit";
import { Point, Rgb, Sculpt, lerp, shade, skinned } from "./sculpt";
import { cannon } from "./town-models";

/**
 * Soldiers, travellers, beasts and small boats. Everyone faces +z and stands on y = 0; a man is about 13 high.
 * The figures are made in Blender by tools/models/folk.py and placed here.
 */

const PLAIN: Rgb = [1, 1, 0.97];
const STEEL: Rgb = [0.66, 0.68, 0.71];
const WOOD = skinned([0.42, 0.29, 0.17], "plank");
const LINEN: Rgb = [0.86, 0.8, 0.68];

/** Coats of horses, as a wash over the bay they are painted in. */
const HORSES: Rgb[] = [PLAIN, [0.68, 0.64, 0.6], [1.2, 1.24, 1.2], [0.86, 0.8, 0.74]];

/** One figure of the kit; `cloth` is what it wears of its realm. */
const figure = (s: Sculpt, name: string, at: Point = [0, 0, 0], yaw = 0, size = 1, tint = PLAIN, cloth?: Rgb) => s.part(name, at, yaw + Math.PI, MAN * size, tint, cloth);

/** A flag pole; the flag itself is a picture and drawn apart, see campaign.ts. Its foot in the model of an army: */
export const POLE = { line: [0, 0, 9] as Point, column: [0, 0, 22] as Point, top: 47 };

/** Gives every man a beat of his own, for the material that makes them march. */
const step = (s: Sculpt, k: number, draw: () => void) => {
	s.mark(0.05 + ((k * 0.377) % 0.9));
	draw();
	s.mark(1);
};

/**
 * A company under its flag: pikes in the middle, muskets on the wings, horse behind. `marching` strings it out into a
 * column. Everything in the realm's colour uses `cloth` itself or a lighter shade, so that it can be recoloured.
 */
export function company(cloth: Rgb, marching: boolean): Sculpt {
	const s = new Sculpt("folk");
	const size = 1.45;
	let k = 0;
	const put = (x: number, z: number, draw: () => void, scale = size) => step(s, ++k, () => s.within([x, 0, z], Math.sin(k * 5.1) * 0.07, scale, draw));
	const [px, , pz] = marching ? POLE.column : POLE.line;
	step(s, ++k, () => {
		s.within([px, 0, pz], 0, size, () => figure(s, "officer", undefined, 0, 1, PLAIN, cloth));
		s.pole(WOOD, [px, 4, pz + 2], [px, POLE.top, pz + 2], 0.5, 0.4, 5);
		s.pole([0.86, 0.68, 0.28], [px, POLE.top, pz + 2], [px, POLE.top + 3, pz + 2], 0.9, 0.05, 5);
	});
	const rider = (i: number) => figure(s, "cavalier", undefined, 0, 1, HORSES[i % 4], cloth);
	const drummer = () => {
		figure(s, "officer", undefined, 0, 1, PLAIN, cloth);
		s.pole(LINEN, [0, 4.6, 2.6], [0, 7.2, 3], 1.7, 1.7, 8);
	};
	if (marching) {
		for (let i = 0; i < 4; i++) put(i % 2 ? 7 : -7, i < 2 ? 53 : 31, () => rider(i), 1.1);
		put(-9, 14, drummer);
		for (let r = 0; r < 4; r++) for (const x of [-9, 0, 9]) put(x, 6 - r * 8.4, () => figure(s, "musketeer", undefined, 0, 1, PLAIN, cloth));
		for (let r = 0; r < 4; r++) for (const x of [-9, 0, 9]) put(x, -31 - r * 8.4, () => figure(s, "pikeman", undefined, 0, 1, PLAIN, cloth));
	} else {
		for (let r = 0; r < 3; r++) for (const x of [-13.5, -4.5, 4.5, 13.5]) put(x, 0 - r * 8, () => figure(s, "pikeman", undefined, 0, 1, PLAIN, cloth));
		for (const side of [-1, 1]) for (let r = 0; r < 3; r++) for (const x of [24, 32.5, 41]) if (x < 41 || r < 2) put(side * x, 14 - r * 8, () => figure(s, "musketeer", undefined, 0, 1, PLAIN, cloth));
		for (const side of [-1, 1]) for (const [i, x] of [24, 38].entries()) put(side * x, -19, () => rider(i + side + 1), 1.05);
		put(11, 11, drummer);
		step(s, ++k, () => s.within([-14, 0, 20], 0, 1.15, () => cannon(s)));
	}
	return s;
}

/** Travellers and country people. */
export function pilgrims(): Sculpt {
	const s = new Sculpt("folk");
	const robes: Rgb[] = [PLAIN, [0.8, 0.86, 0.95], [1.3, 1.2, 1.05], [0.72, 0.64, 0.6]];
	robes.forEach((tint, i) => figure(s, "pilgrim", [(i % 2 ? 3.4 : -3.4) + Math.sin(i * 3), 0, 10 - i * 7], Math.sin(i * 2.3) * 0.2, 0.95 + (i % 2) * 0.08, tint));
	return s;
}

export function rider(): Sculpt {
	const s = new Sculpt("folk");
	figure(s, "rider");
	return s;
}

/** A labourer with a scythe. */
export function labourer(): Sculpt {
	const s = new Sculpt("folk");
	figure(s, "peasant");
	return s;
}

/** The people of towns and villages, by what they carry. */
export const LOOKS = ["man", "elder", "wife", "maid", "child", "water", "porter", "barrow", "hoe", "sheaf", "guard"] as const;
export type Look = (typeof LOOKS)[number];

const SACK = skinned([0.72, 0.6, 0.42], "cloth");
const STRAW: Rgb = [0.82, 0.66, 0.3];

/** Hands are about 8 high and 2.7 in front. */
export function townsman(look: Look): Sculpt {
	const s = new Sculpt("folk");
	const robed = (tint: Rgb, size = 1) => figure(s, unarmed("pilgrim"), undefined, 0, size, tint);
	const worker = (tint: Rgb) => figure(s, unarmed("peasant"), undefined, 0, 1, tint);
	const basket = (x: number, y: number, z: number, full: Rgb) => {
		s.pole([0.56, 0.42, 0.24], [x, y, z], [x, y + 1.7, z], 1.1, 1.5, 7);
		s.pole(full, [x, y + 1.5, z], [x, y + 2.1, z], 1.4, 0.5, 7);
	};
	if (look === "man") robed([0.78, 0.7, 0.62]);
	if (look === "elder") figure(s, "pilgrim", undefined, 0, 0.97, [0.62, 0.66, 0.78]);
	if (look === "wife") {
		robed([1.05, 0.72, 0.64], 0.95);
		s.flat(LINEN, [[-1, 6.8, 1.75], [1, 6.8, 1.75], [1.25, 1.6, 2.15], [-1.25, 1.6, 2.15]], [0, 0.4, 1]);
		basket(2.3, 5.4, 2.2, [0.7, 0.28, 0.16]);
	}
	if (look === "maid") {
		robed([0.8, 0.9, 1.08], 0.93);
		s.flat(LINEN, [[-1, 6.6, 1.7], [1, 6.6, 1.7], [1.25, 1.6, 2.1], [-1.25, 1.6, 2.1]], [0, 0.4, 1]);
		basket(-1.6, 5.6, 2.6, STRAW);
	}
	if (look === "child") robed([1.25, 1.1, 0.85], 0.62);
	if (look === "water") {
		robed([1.1, 1.05, 0.95], 0.95);
		s.pole(WOOD, [-4.6, 9.9, -0.4], [4.6, 9.9, -0.4], 0.28, 0.28, 5);
		for (const x of [-4.4, 4.4]) {
			s.pole(WOOD, [x, 9.8, -0.4], [x, 5, -0.4], 0.08, 0.08, 3);
			s.pole(WOOD, [x, 2.8, -0.4], [x, 5, -0.4], 0.85, 1.1, 7);
		}
	}
	if (look === "porter") {
		worker([0.95, 0.88, 0.8]);
		s.pole(SACK, [1.7, 10.4, -2.4], [1.9, 11.2, 2.2], 1.3, 1.2, 7);
		s.pole(SACK, [1.9, 11.2, 2.2], [1.9, 11.4, 3], 1.2, 0.2, 7);
		s.pole(SACK, [1.7, 10.4, -2.4], [1.7, 10.2, -3.2], 1.3, 0.2, 7);
	}
	if (look === "barrow") {
		worker([1, 0.95, 0.85]);
		for (const x of [-1.4, 1.4]) {
			s.pole(WOOD, [x, 6.6, 2.4], [x * 0.7, 2.2, 11], 0.25, 0.25, 4);
			s.pole(WOOD, [x, 4.6, 6.2], [x, 0.2, 5.8], 0.22, 0.22, 4);
		}
		s.block(WOOD, [0, 5, 7.6], [4, 2, 4.6]);
		s.pole(SACK, [0, 6.4, 5.8], [0, 6.4, 9.4], 1.5, 1.3, 7);
		s.pole(WOOD, [-0.3, 1.6, 11.2], [0.3, 1.6, 11.2], 1.6, 1.6, 9);
	}
	if (look === "hoe") {
		worker(PLAIN);
		s.pole(WOOD, [-1.2, 9.6, 2.9], [1.5, 1, 5.4], 0.2, 0.2, 4);
		s.block(STEEL, [1.6, 0.8, 6], [1.3, 0.25, 1.5]);
	}
	if (look === "sheaf") {
		worker([1.05, 1, 0.9]);
		s.pole(STRAW, [-2.6, 7.6, 3.4], [0, 8, 3.4], 1.5, 0.8, 7);
		s.pole(shade(STRAW, 1.1), [0, 8, 3.4], [2.8, 8.6, 3.4], 0.8, 1.7, 7);
	}
	if (look === "guard") figure(s, "pikeman", undefined, 0, 1, PLAIN, [0.42, 0.2, 0.16]);
	return s;
}

/** A sheep, a cow or a stag, true to its size beside a man. */
export function beast(kind: "sheep" | "cow" | "deer"): Sculpt {
	const s = new Sculpt("folk");
	figure(s, kind);
	return s;
}

function shell(s: Sculpt, half: number, beam: number, deep: number, wood: Rgb): void {
	for (const side of [-1, 1]) {
		const rows = Array.from({ length: 10 }, (_, i): Point[] => {
			const t = i / 9;
			const w = side * beam * Math.pow(Math.sin(Math.PI * lerp(0.14, 1, t)), 0.7);
			const z = lerp(-half, half, t);
			return [[w * 0.4, -1.4, z * 0.9], [w * 0.9, deep * 0.5, z * 0.97], [w, deep + t * t * 1.6, z]];
		});
		s.surface(rows, (_, c) => shade(wood, [0.65, 0.95, 1.1][c]), () => [side, 0, 0]);
		s.surface(rows, () => shade(wood, 0.62), () => [-side, 0.4, 0], 0.4);
	}
	// floorboards, a little above the water that would show between the sides
	const boards = 12;
	for (let i = 0; i < boards; i++) {
		const [a, b] = [i / boards, (i + 1) / boards].map((t) => [beam * Math.pow(Math.sin(Math.PI * lerp(0.14, 1, t)), 0.7) * 0.86, lerp(-half, half, t) * 0.965]);
		s.flat(shade(wood, 0.74 + 0.12 * (i % 2)), [[-a[0], deep * 0.42, a[1]], [a[0], deep * 0.42, a[1]], [b[0], deep * 0.42, b[1]], [-b[0], deep * 0.42, b[1]]], [0, 1, 0]);
	}
}

/** A fishing boat with a brown lugsail and its net over the side. */
export function smack(): Sculpt {
	const s = new Sculpt("folk");
	shell(s, 15, 5.2, 4.4, skinned([0.44, 0.31, 0.19], "plank"));
	s.pole(WOOD, [0, 1, 2], [0, 30, 1], 0.6, 0.35, 5);
	s.pole(WOOD, [0, 21, -8], [0, 30, 9], 0.35, 0.3, 4);
	const sail = Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c): Point => {
		const [t, u] = [r / 4, c / 4];
		return [Math.sin(u * Math.PI) * Math.sin(t * 2.4) * 2.6 + 0.4, lerp(lerp(21, 30, u), 6, t), lerp(-8 - t * 2, 9 - t * 3, u)];
	}));
	s.surface(sail, (r) => shade(skinned([0.62, 0.32, 0.18], "sail"), r % 2 ? 0.94 : 1.04), () => [0.4, 1, 0], 0.4);
	s.within([0, 1, -9], 0.8, 0.85, () => figure(s, "pilgrim"));
	s.within([1.5, 1, 9], 1.7, 0.85, () => figure(s, "pilgrim", undefined, 0, 1, [1.25, 1.2, 1.1]));
	s.surface([[[4.2, 5.2, -4], [4.9, 5, 0], [5, 5.1, 4]], [[5.1, 2.6, -4], [5.7, 2.2, 0], [5.7, 2.6, 4]], [[5.3, 0, -3.6], [5.9, -0.4, 0], [5.9, 0, 3.6]]], (r) => (r ? [0.5, 0.45, 0.34] : [0.66, 0.6, 0.45]), () => [0.6, 1, 0]);
	return s;
}

/** A lighter that carries goods between a ship and the quay. */
export function lighter(): Sculpt {
	const s = new Sculpt("folk");
	shell(s, 13, 5, 4, skinned([0.5, 0.36, 0.22], "plank"));
	for (const [x, z, w] of [[-1.4, 2, 3.4], [1.7, 1, 3], [0, 6, 3.6], [0.2, 2, 2.6]] as Point[]) s.block(skinned([0.7, 0.56, 0.36], "plank"), [x, w === 2.6 ? 5.8 : 2.6, z], [w, w, w]);
	for (const side of [-1, 1]) {
		s.within([side * 1.6, -2.4, -5], 0, 0.9, () => figure(s, "pilgrim", undefined, 0, 1, side < 0 ? PLAIN : [1.3, 1.2, 1.05]));
		s.pole(WOOD, [side * 2, 5, -3.6], [side * 12, 0.2, -7], 0.3, 0.4, 4);
	}
	return s;
}

/** A sea beast, its nose towards +z. */
export function swimmer(kind: "dolphin" | "whale"): Sculpt {
	const s = new Sculpt("folk");
	const whale = kind === "whale";
	const long = whale ? 40 : 11;
	const back: Rgb = whale ? [0.2, 0.24, 0.29] : [0.33, 0.41, 0.49];
	const belly: Rgb = whale ? [0.55, 0.57, 0.58] : [0.84, 0.86, 0.86];
	const thick = (t: number) => (whale ? 9.5 : 2.5) * Math.pow(Math.sin(Math.PI * Math.pow(lerp(0.03, 0.98, t), whale ? 0.62 : 0.72)), 0.85);
	const curve = (t: number) => (whale ? -3 * t * t : -1.6 * Math.pow(t * 2 - 1, 2));
	const rows = Array.from({ length: 11 }, (_, i) => {
		const t = i / 10;
		return Array.from({ length: 9 }, (_, k): Point => [Math.sin((k / 8) * Math.PI * 2) * thick(t), curve(1 - t) + Math.cos((k / 8) * Math.PI * 2) * thick(t) * 0.92, lerp(-long, long, t)]);
	});
	s.surface(rows, (_, k) => (Math.cos((k / 8) * Math.PI * 2) < -0.35 ? belly : back), (p) => [p[0], p[1] - curve((1 - p[2] / long) / 2), 0]);
	const tail = curve(1);
	const wide = whale ? 13 : 3.4;
	for (const side of [-1, 1]) for (const face of [-1, 1]) {
		s.flat(back, [[0, tail, -long * 0.9], [side * wide, tail + 0.4, -long * 1.24], [0, tail, -long * 1.08]], [0, face, 0]);
		s.flat(back, [[side * thick(0.68) * 0.8, -thick(0.68) * 0.5, long * 0.42], [side * (thick(0.68) + wide * 0.6), -thick(0.68) * 0.8, long * 0.12], [side * thick(0.6) * 0.8, -thick(0.6) * 0.5, long * 0.2]], [0, face, 0]);
		if (!whale) s.flat(back, [[0, curve(0.5) + 2.2, 1.6], [0, curve(0.5) + 5, -2.4], [0, curve(0.5) + 2.1, -2]], [side, 0.2, 0]);
	}
	return s;
}
