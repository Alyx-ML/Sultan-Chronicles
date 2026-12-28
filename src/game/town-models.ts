import { GROWN, partOf } from "./kit";
import { Point, Rgb, Sculpt, cross, lerp, mix, shade, skinned, unit } from "./sculpt";
import { BLOSSOM, LEAF, plant, sapling } from "./foliage";
import { dice } from "./trees";

/** Towns, forts and country buildings of the 1600s. Every model stands on y = 0; the player looks at them from the south (-z). */

/** A lit window: its middle, the way it faces (radians, 0 = +z), its width and height. */
export type Window = [Point, number, number, number];

export interface Model {
	shape: Sculpt;
	/** Its trees, which are made of another material. */
	trees?: Sculpt;
	lamps: Window[];
}

export const STONE: Rgb = skinned([0.6, 0.56, 0.49], "stone");
export const TILE: Rgb = skinned([0.66, 0.28, 0.19], "tile");
export const TIMBER: Rgb = skinned([0.28, 0.18, 0.11], "timber");
export const PLANK: Rgb = skinned([0.5, 0.37, 0.23], "plank");
const EARTH: Rgb = skinned([0.5, 0.41, 0.29], "earth");
const COBBLE: Rgb = skinned([0.58, 0.53, 0.45], "cobble");
export const IRON: Rgb = skinned([0.15, 0.14, 0.14], "iron");
const TURF: Rgb = skinned([0.42, 0.45, 0.27], "turf");
function battlements(s: Sculpt, from: Point, to: Point, thick: number, color: Rgb): void {
	const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
	const yaw = Math.atan2(-(to[2] - from[2]), to[0] - from[0]);
	const n = Math.max(2, Math.round(long / 7));
	s.within([(from[0] + to[0]) / 2, from[1], (from[2] + to[2]) / 2], yaw, 1, () => {
		for (let i = 0; i < n; i++) s.block(color, [lerp(-long / 2, long / 2, (i + 0.5) / n), 1.6, 0], [(long / n) * 0.55, 3.2, thick]);
	});
}

/** Houses of a town, by how often they are met. */
const HOMES = ["house0", "house1", "house3", "house6", "house2", "house5", "house4", "house0", "house9", "house7", "house8", "house1"];
const COTTAGES = ["cottage0", "cottage1", "cottage2", "house8"];
/** Wall paint and weather: no two houses alike. */
const tinted = (roll: () => number): Rgb => {
	const light = 0.88 + roll() * 0.24;
	return [light * (0.98 + roll() * 0.07), light, light * (0.93 + roll() * 0.09)];
};
/** Width and depth of a part of the kit on the ground. */
function plotOf(name: string): [number, number] {
	const { positions } = partOf(name);
	const [x, z] = [positions.filter((_, i) => i % 3 === 0), positions.filter((_, i) => i % 3 === 2)];
	return [Math.max(...x) - Math.min(...x), Math.max(...z) - Math.min(...z)].map((v) => (v / 100) * GROWN) as [number, number];
}

/** Radius of the walls of a small, a grown and a great city. */
export const CITY_REACH = [60, 78, 99];

/** A walled city: streets from the gates to the market square, a church, and domes once it has grown. */
export function city(level: number): Model {
	const s = new Sculpt(true), lamps: Window[] = [], roll = dice(4211 + level * 977);
	const reach = CITY_REACH[level];
	const sides = [8, 8, 12][level];
	const corner = (i: number, r = reach): Point => [Math.sin(((i + 0.5) / sides) * Math.PI * 2) * r, 0, Math.cos(((i + 0.5) / sides) * Math.PI * 2) * r];
	const flatReach = reach * Math.cos(Math.PI / sides);

	// trodden earth inside the walls, paved streets and a paved market
	const wedge = 4;
	for (let i = 0; i < sides; i++) for (let k = 0; k < wedge; k++) {
		const [a, b] = [corner(i), corner(i + 1)];
		const at = (p: Point, t: number): Point => [p[0] * t, 0.8, p[2] * t];
		s.flat(EARTH, [at(a, k / wedge), at(b, k / wedge), at(b, (k + 1) / wedge), at(a, (k + 1) / wedge)], [0, 1, 0]);
	}
	const square = [15, 19, 24][level];
	for (let i = 0; i < 12; i++) {
		const rim = (k: number, r: number): Point => [Math.sin(k * 0.5236) * r, 1.4, Math.cos(k * 0.5236) * r];
		s.flat(COBBLE, [rim(i, 0.1), rim(i + 1, 0.1), rim(i + 1, square), rim(i, square)], [0, 1, 0]);
	}
	const gates = level ? [0, Math.PI / 2, Math.PI, -Math.PI / 2] : [0, Math.PI];
	for (const a of gates) {
		const [sin, cos] = [Math.sin(a), Math.cos(a)];
		s.flat(shade(COBBLE, 0.92), [[-3.6, square * 0.8], [3.6, square * 0.8], [3.6, reach], [-3.6, reach]].map(([u, v]): Point => [sin * v + cos * u, 1.2, cos * v - sin * u]), [0, 1, 0]);
	}

	for (let i = 0; i < sides; i++) {
		const [a, b] = [corner(i), corner(i + 1)];
		const mid = ((i + 1) / sides) * Math.PI * 2;
		const long = Math.hypot(a[0] - b[0], a[2] - b[2]);
		const gate = gates.some((g) => Math.abs(Math.atan2(Math.sin(mid - g), Math.cos(mid - g))) < 0.01);
		// the outside of the kit's walls is their front
		s.within([(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2], mid + Math.PI, 1, () => {
			for (const [u, v] of gate ? [[-long / 2, -10], [10, long / 2]] : [[-long / 2, long / 2]]) {
				const n = Math.max(1, Math.round((v - u) / (12 * GROWN)));
				for (let k = 0; k < n; k++) s.part("wall", [lerp(u, v, (k + 0.5) / n), 0, 0], 0, [(v - u) / n / 12, GROWN, GROWN]);
			}
			if (gate) lamps.push(...s.part("gate", [0, 0, 0], 0, GROWN));
		});
		s.part("tower", [a[0], 0, a[2]], roll() * 6, GROWN);
	}

	// landmarks, and the room they take
	const taken: [number, number, number][] = [[0, 0, square + 1]];
	const mark = (name: string, x: number, z: number, yaw: number, size: number, room: number) => {
		lamps.push(...s.part(name, [x, 1, z], yaw, size * GROWN));
		taken.push([x, z, room * size]);
	};
	if (level === 0) mark("church", -26, 22, 0.2, 0.8, 18);
	if (level === 1) {
		mark("church", 38, 34, -0.15, 0.85, 19);
		mark("domed", -36, 32, 0.1, 0.72, 27);
	}
	if (level === 2) {
		mark("domed", 0, 56, 0, 1, 28);
		mark("church", -56, -28, 0.25, 1, 20);
		mark("church", 58, 28, -0.2, 0.82, 20);
	}
	mark("hall", level ? square + 13 : square + 10, -square * 0.5 - 9, 0.1, 1, 13);

	// rows of houses along ring streets, back to back
	const plots = new Map([...HOMES].map((name) => [name, plotOf(name)]));
	let front = true;
	for (let r = square + 7.5; r < flatReach - 9; r += front ? 19 : 12.5, front = !front) {
		let a = roll() * 6.28;
		const end = a + Math.PI * 2;
		while (a < end) {
			const name = HOMES[Math.floor(roll() * HOMES.length)];
			const wide = plots.get(name)![0] * 0.92;
			const step = (wide + (roll() < 0.12 ? 7 : 0.7)) / r;
			const at = a + step / 2;
			a += step;
			if (a > end + 0.02) break;
			const off = r + (roll() - 0.5) * 1.6;
			const [x, z] = [Math.sin(at) * off, Math.cos(at) * off];
			if (gates.some((g) => Math.cos(at - g) > 0 && Math.abs(Math.sin(at - g)) * off < wide / 2 + 4.4)) continue;
			if (taken.some(([tx, tz, room]) => Math.hypot(x - tx, z - tz) < room + 6)) continue;
			// the first row looks in upon the street, the next one out
			lamps.push(...s.part(name, [x, 1, z], at + (front ? 0 : Math.PI) + (roll() - 0.5) * 0.08, [GROWN, GROWN * (0.9 + roll() * 0.25), GROWN], tinted(roll)));
		}
	}

	// market day
	const stalls = [6, 9, 14][level];
	for (let i = 0; i < stalls; i++) {
		const a = ((i + 0.5) / stalls) * Math.PI * 2;
		s.part(`stall${i % 3}`, [Math.sin(a) * square * 0.68, 1.4, Math.cos(a) * square * 0.68], a, GROWN * 0.95);
	}
	s.part("well", [0, 1.4, 0], 0.4, GROWN * 1.1);
	return { shape: s, lamps };
}

/** A gun on its carriage, pointing towards +z. */
export function cannon(s: Sculpt): void {
	s.pole([0.42, 0.33, 0.16], [0, 3.4, -4], [0, 4.6, 6.5], 1.1, 0.75, 7);
	s.pole(IRON, [0, 4.5, 6], [0, 4.65, 6.9], 0.95, 0.95, 7);
	for (const side of [-1, 1]) {
		s.pole(PLANK, [side * 1.1, 3.1, 1], [side * 1.1, 0.4, -8], 0.6, 0.6, 4);
		for (let i = 0; i < 10; i++) {
			const [a, b] = [(i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2];
			s.pole(TIMBER, [side * 2.2, 2.8 + Math.sin(a) * 2.8, Math.cos(a) * 2.8], [side * 2.2, 2.8 + Math.sin(b) * 2.8, Math.cos(b) * 2.8], 0.4, 0.4, 3);
			if (i % 2) s.pole(TIMBER, [side * 2.2, 2.8, 0], [side * 2.2, 2.8 + Math.sin(a) * 2.8, Math.cos(a) * 2.8], 0.25, 0.25, 3);
		}
	}
}

/** A round tower with a gun platform behind battlements. It reaches deep into the ground, for forts on a slope. */
function drum(s: Sculpt, wide: number, tall: number): void {
	const stone = shade(STONE, 0.98), rim = shade(STONE, 1.1);
	s.pole(stone, [0, -44, 0], [0, 4, 0], wide * 1.16, wide * 1.04, 18);
	s.pole(stone, [0, 4, 0], [0, tall - 4, 0], wide * 1.04, wide, 18);
	s.pole(rim, [0, tall - 4, 0], [0, tall - 2.4, 0], wide, wide * 1.12, 18); // the platform juts out over the wall
	s.pole(rim, [0, tall - 2.4, 0], [0, tall, 0], wide * 1.12, wide * 1.12, 18);
	s.flat(shade(COBBLE, 0.95), Array.from({ length: 18 }, (_, i): Point => [Math.sin((i / 18) * Math.PI * 2) * wide * 1.12, tall, Math.cos((i / 18) * Math.PI * 2) * wide * 1.12]), [0, 1, 0]);
	const teeth = Math.round(wide * 0.95);
	for (let i = 0; i < teeth; i++) {
		const a = ((i + 0.5) / teeth) * Math.PI * 2;
		s.within([Math.sin(a) * wide * 1.02, tall, Math.cos(a) * wide * 1.02], a, 1, () => s.block(rim, [0, 1.9, 0], [((wide * 6.4) / teeth) * 0.56, 3.8, 2]));
	}
}

/** Half the side of a fort, from the middle to its walls. */
export const FORT_HALF = 56;

/** A square fort: high walls with battlements, round towers with guns on the corners, gatehouses and a keep. */
export function stronghold(): Model {
	const s = new Sculpt(true), lamps: Window[] = [];
	const half = FORT_HALF, yard = 2;
	s.flat(EARTH, [[-half, yard, -half], [half, yard, -half], [half, yard, half], [-half, yard, half]], [0, 1, 0]);
	s.flat(shade(COBBLE, 0.94), [[-5, yard + 0.3, -half], [5, yard + 0.3, -half], [5, yard + 0.3, half], [-5, yard + 0.3, half]], [0, 1, 0]);

	for (let q = 0; q < 4; q++) {
		// the front looks to -z; the back has a gate as well, the sides have a tower halfway
		s.within([0, 0, 0], (q * Math.PI) / 2, 1, () => {
			const gate = q % 2 === 0;
			for (const [u, v] of gate ? [[-half, -10], [10, half]] : [[-half, half]]) {
				const n = Math.round((v - u) / (12 * GROWN));
				for (let k = 0; k < n; k++) s.part("wall", [lerp(u, v, (k + 0.5) / n), 0, -half], 0, [(v - u) / n / 12, GROWN * 1.15, GROWN * 1.25]);
			}
			// a footing that widens towards the ground
			s.flat(shade(STONE, 0.9), [[-half, -44, -half - 9], [half, -44, -half - 9], [half, 3, -half - 3.4], [-half, 3, -half - 3.4]], [0, 0.15, -1]);
			s.flat(shade(STONE, 1.05), [[-half, 3, -half - 3.4], [half, 3, -half - 3.4], [half, 3.6, -half], [-half, 3.6, -half]], [0, 1, 0]);
			if (gate) lamps.push(...s.part("gate", [0, 0, -half], 0, [GROWN, GROWN * 1.1, GROWN * 1.15]));
			else s.within([0, 0, -half], 0, 1, () => drum(s, 9, 30));
			s.within([-half, 0, -half], Math.PI * 1.25, 1, () => {
				drum(s, 13, 31);
				s.within([0, 31, 1], 0, 0.95, () => cannon(s));
			});
		});
	}
	// a causeway climbs to either gate; the roads lead there, see tools/atlas/gates.py
	for (const turn of [0, Math.PI]) s.within([0, 0, 0], turn, 1, () => {
		const [near, far, sunk] = [-half - 2, -half - 28, -15];
		s.flat(COBBLE, [[-5, 0.6, near], [5, 0.6, near], [5, sunk, far], [-5, sunk, far]], [0, 1, 0]);
		for (const side of [-1, 1]) s.flat(shade(STONE, 0.9), [[side * 5, 0.6, near], [side * 5, sunk, far], [side * 5, -44, far], [side * 5, -44, near]], [side, 0, 0]);
	});

	// the keep, barracks along the walls, and the powder house
	lamps.push(...s.part("keep", [0, yard, 4], 0, GROWN * 1.15));
	for (const [x, z, yaw] of [[-37, 6, -Math.PI / 2], [37, 6, Math.PI / 2]]) lamps.push(...s.part("store", [x, yard, z], yaw, [GROWN * 1.1, GROWN * 0.85, GROWN * 0.9]));
	lamps.push(...s.part("house4", [31, yard, -32], 0.1, GROWN * 0.9), ...s.part("cottage1", [-33, yard, 38], 2.9, GROWN * 0.9));
	s.part("well", [-24, yard, -28], 0.3, GROWN);
	s.part("stack", [-38, yard, -34], 1, GROWN * 0.9);
	return { shape: s, lamps };
}

/** A hamlet of thatched houses around a small church. */
export function village(kind: number): Model {
	const s = new Sculpt(true), trees = plant(), lamps: Window[] = [], roll = dice(733 + kind * 191);
	if (kind < 2) lamps.push(...s.part("church", [kind ? 8 : -6, 0, 11], 0.2 - kind * 0.5, GROWN * 0.62));
	const homes = 9 + kind;
	for (let i = 0; i < homes; i++) {
		const a = (i / homes) * Math.PI * 2 + roll() * 0.3;
		const r = 23 + roll() * 11;
		const [x, z] = [Math.sin(a) * r, Math.cos(a) * r * 0.86 - 3];
		if (kind < 2 && z > 8 && Math.abs(x) < 17) continue;
		const name = i % 4 === 3 ? "barn" : COTTAGES[Math.floor(roll() * COTTAGES.length)];
		lamps.push(...s.part(name, [x, 0, z], a + (roll() - 0.5) * 0.7, GROWN * (name === "barn" ? 0.8 : 0.92), tinted(roll)));
		if (roll() < 0.6) sapling(trees, [x * 1.33, 0, z * 1.3], 4.4 + roll() * 2.4, roll() < 0.5 ? LEAF : BLOSSOM, roll);
	}
	s.part("well", [2, 0, -7], 0.3, GROWN);
	for (const [x, z] of [[-14, -10], [15, -2], [-18, -6]]) s.part("stack", [x, 0, z], roll() * 6, GROWN * 1.1);
	return { shape: s, trees, lamps };
}

/** A wayside inn with its stable, sign and hitching rail. The front is -z. */
export function inn(): Model {
	const s = new Sculpt(true);
	const lamps: Window[] = s.part("inn", [0, 0, 0], 0, GROWN);
	s.part("barn", [-20, 0, 5], -Math.PI / 2, GROWN * 0.75);
	s.pole(TIMBER, [13, 0, -10], [13, 13, -10], 0.45, 0.35, 5);
	s.pole(TIMBER, [13, 12.4, -10], [17.4, 12.4, -10], 0.28, 0.28, 4);
	s.block(skinned([0.6, 0.18, 0.12], "plank"), [15.4, 9.8, -10], [3.2, 3.8, 0.4]);
	for (const x of [-10, -5, 0]) s.pole(TIMBER, [x - 9, 0, -10], [x - 9, 3.2, -10], 0.3, 0.3, 4);
	s.pole(TIMBER, [-19.5, 3, -10], [-8.5, 3, -10], 0.26, 0.26, 4);
	for (const [x, z] of [[7, -9], [9.6, -8.6]]) s.pole(PLANK, [x, 0, z], [x, 3, z], 1.1, 1.1, 8);
	s.part("stack", [-28, 0, -4], 1, GROWN * 0.8);
	return { shape: s, lamps };
}

/** Where the sails sit on the mill, and the wheel on the watermill. */
export const SAILS: Point = [0, 12 * GROWN, -4.45 * GROWN];
export const WHEEL: Point = [0, 5, -7.8];

/** A tower mill with a boat-shaped cap. The sails face -z. */
export function windmill(): Model {
	const s = new Sculpt(true);
	const lamps: Window[] = s.part("mill", [0, 0, 0], 0, GROWN);
	s.pole(TIMBER, [0, 22, 5], [0, 0, 15], 0.6, 0.6, 4); // the pole that turns the cap into the wind
	s.part("house8", [15, 0, 7], 0.5, GROWN * 0.7);
	return { shape: s, lamps };
}

/** Four lattice sails around the origin, in the plane of x and y. */
export function sails(): Sculpt {
	const s = new Sculpt(true);
	s.part("sails", [0, 0, 0], 0, GROWN * 0.98);
	return s;
}

/** A stone mill whose front (-z) stands on the river. */
export function watermill(): Model {
	const s = new Sculpt(true);
	const lamps: Window[] = s.part("house4", [0, 0, 0], 0, [GROWN * 1.15, GROWN, GROWN]);
	lamps.push(...s.part("cottage1", [13, 0, 6], 0.3, GROWN * 0.85));
	s.block(PLANK, [-9, 11.4, -7.8], [12, 0.8, 2.4]);
	for (const x of [-14, -5]) s.pole(TIMBER, [x, -4, -7.8], [x, 11, -7.8], 0.4, 0.4, 4);
	return { shape: s, lamps };
}

/** A mill wheel around the origin, in the plane of x and y. */
export function wheel(): Sculpt {
	const s = new Sculpt(true);
	s.part("wheel", [0, 0, 0], 0, GROWN);
	return s;
}

/** A humpbacked stone bridge along z, 100 long. */
export function bridge(): Sculpt {
	const s = new Sculpt(true);
	const rows = 14, half = 50;
	const top = (t: number) => 3 + 9 * Math.sin(Math.PI * t);
	const under = (t: number) => (t > 0.24 && t < 0.76 ? 7.4 * Math.pow(Math.sin((Math.PI * (t - 0.24)) / 0.52), 0.55) - 1 : -14);
	for (let i = 0; i < rows; i++) {
		const [t0, t1] = [i / rows, (i + 1) / rows];
		const [z0, z1] = [lerp(-half, half, t0), lerp(-half, half, t1)];
		s.flat(shade(COBBLE, 0.94 + 0.08 * (i % 2)), [[-6, top(t0), z0], [6, top(t0), z0], [6, top(t1), z1], [-6, top(t1), z1]], [0, 1, 0]);
		for (const side of [-1, 1]) {
			const x = side * 6.6;
			s.flat(shade(STONE, 0.95 + 0.08 * (i % 2)), [[x, under(t0), z0], [x, top(t0) + 2.8, z0], [x, top(t1) + 2.8, z1], [x, under(t1), z1]], [side, 0, 0]);
			s.flat(shade(STONE, 0.85), [[side * 5.8, top(t0), z0], [side * 5.8, top(t0) + 2.8, z0], [side * 5.8, top(t1) + 2.8, z1], [side * 5.8, top(t1), z1]], [-side, 0, 0]);
			s.flat(shade(STONE, 1.14), [[side * 5.8, top(t0) + 2.8, z0], [x, top(t0) + 2.8, z0], [x, top(t1) + 2.8, z1], [side * 5.8, top(t1) + 2.8, z1]], [0, 1, 0]);
		}
	}
	return s;
}

/** A building going up inside its scaffolding. */
export function scaffold(): Sculpt {
	const s = new Sculpt(true);
	for (const [x, z, w, d, h] of [[0, 9, 30, 2.4, 20], [0, -9, 30, 2.4, 13], [-14, 0, 2.4, 18, 17], [14, 0, 2.4, 18, 10]]) for (let y = -8; y < h; y += 3) s.block(shade(STONE, 1 + 0.08 * ((y / 3 + 9) % 2)), [x, y + 1.5, z], [w, 3, d]);
	for (const side of [-1, 1]) {
		for (let x = -18; x <= 18; x += 9) s.pole(PLANK, [x, -6, side * 14], [x, 31, side * 14], 0.55, 0.45, 5);
		for (const y of [8, 16, 24]) {
			s.block(shade(PLANK, 1.1), [0, y, side * 12.6], [38, 0.7, 3.2]);
			s.pole(PLANK, [-19, y - 0.6, side * 14], [19, y - 0.6, side * 14], 0.4, 0.4, 4);
		}
		s.pole(PLANK, [-18, 0, side * 14.2], [0, 24, side * 14.2], 0.35, 0.35, 4);
		s.pole(PLANK, [18, 0, side * 14.2], [0, 24, side * 14.2], 0.35, 0.35, 4);
	}
	// a treadwheel crane with a stone on its rope
	s.pole(TIMBER, [24, -6, 2], [24, 36, 2], 1.2, 0.9, 6);
	s.pole(TIMBER, [30, 30, 2], [6, 42, 2], 0.9, 0.6, 5);
	s.pole(TIMBER, [8, 41, 2], [8, 27, 2], 0.2, 0.2, 3);
	s.block(shade(STONE, 1.1), [8, 25.4, 2], [4, 3, 3]);
	for (const [x, z, w] of [[-26, -8, 5], [-24, -2, 4], [-27, 4, 4.4]]) s.block(mix(STONE, [0.9, 0.84, 0.71], 0.3), [x, w / 2 - 0.5, z], [w, w, w]);
	for (let i = 0; i < 4; i++) s.pole(PLANK, [20, 1 + (i % 2) * 1.6, -18 - i], [34, 1 + (i % 2) * 1.6, -16 - i], 0.8, 0.7, 5);
	return s;
}

/** Two tents and their fire. */
export function tents(): Sculpt {
	const s = new Sculpt(true);
	const cloth = skinned([0.88, 0.83, 0.7], "sail");
	for (const [x, z, r, h] of [[-9, 3, 7, 15], [9, -2, 6, 12]]) {
		s.pole(cloth, [x, -2, z], [x, h * 0.5, z], r, r * 0.86, 9);
		s.pole(shade(cloth, 0.92), [x, h * 0.5, z], [x, h, z], r * 1.02, 0.2, 9);
		s.pole(TIMBER, [x, h - 1, z], [x, h + 5, z], 0.25, 0.2, 4);
		s.flat([0.25, 0.19, 0.13], [[x - 1.5, 0, z - r - 0.1], [x + 1.5, 0, z - r - 0.1], [x, h * 0.42, z - r * 0.9]], [0, 0, -1]);
	}
	s.pole([0.2, 0.15, 0.12], [1, -1, -11], [1, 1.4, -11], 1.8, 0.5, 6);
	return s;
}

/** A stretch of siege trench along x with its thrown-up earth and wicker baskets; the enemy is towards +z. */
export function trench(): Sculpt {
	const s = new Sculpt(true);
	const profile: [number, number][] = [[-9, -5], [-6, 2.4], [-3, 1], [-2.6, -1], [2.2, -1], [2.8, 4.4], [5.5, 5], [10, -5]];
	const rows = Array.from({ length: 9 }, (_, i) => profile.map(([z, y], k): Point => [lerp(-24, 24, i / 8), y + (k % 3 ? Math.sin(i * 2.3 + k) * 0.6 : 0), z + Math.sin(i * 1.7) * 0.7]));
	s.surface(rows, (i, k) => shade(skinned(k === 3 || k === 4 ? [0.24, 0.17, 0.11] : [0.45, 0.34, 0.22], "earth"), 0.92 + 0.12 * ((i + k) % 2)), () => [0, 1, 0]);
	for (let x = -21; x <= 21; x += 6) s.pole(skinned([0.56, 0.43, 0.26], "hay"), [x, 3, 4.4], [x, 8.4, 4.4], 2, 2.2, 7);
	return s;
}
