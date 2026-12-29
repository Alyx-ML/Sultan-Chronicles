import { Scene } from "@babylonjs/core/scene";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";

import { FIELDS } from "../data/countryside-data";
import { worldData } from "../data/world-data";
import type { Detail } from "./graphics-settings";
import { heading } from "./heading";
import { folkMaterial } from "./kit";
import { Crowd, trueSize } from "./map-traffic";
import { LOOKS, Look, townsman } from "./people-models";
import { LAND_Y, landHeight } from "./relief";
import { Point, Sculpt } from "./sculpt";
import { MAP_SCALE } from "./sim";
import { CITY_REACH, FORT_HALF } from "./town-models";
import { dice } from "./trees";

/**
 * People at their daily work in towns, forts, ports and villages. Where somebody is follows from the time alone, so
 * nothing is kept or moved for the places nobody looks at, and everyone of a kind is drawn in one go.
 */

/** Somewhere with people. `level` is the size of a city, 3 a fort, 4 a port, 5 a village, see Towns. */
export interface Quarter {
	x: number;
	y: number;
	z: number;
	yaw: number;
	size: number;
	level: number;
}

interface Person {
	look: Look;
	/** The way there; back again the same way, unless it goes round and round. A single point is a place to stand. */
	points: Point[];
	at: number[];
	round: boolean;
	pace: number;
	/** Seconds at either end, and which way to look there. */
	stay: number;
	facing: [number, number] | null;
	seed: number;
	/** The last to go home are those with a low rank; the watch stays all night. */
	rank: number;
	watch: boolean;
}

const FOOT = LAND_Y + 5;
/** Most of one kind that are drawn at a time. */
const MOST = 260;
const FORT = 3, PORT = 4, VILLAGE = 5;
const worldX = (x: number) => (x - worldData.width / 2) * MAP_SCALE;
const worldZ = (y: number) => (worldData.height / 2 - y) * MAP_SCALE;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ground = (x: number, z: number) => FOOT + landHeight(x, z);

const FARMS = FIELDS.filter((f) => f[8] < 3).map((f) => [worldX((f[0] + f[2] + f[4] + f[6]) / 4), worldZ((f[1] + f[3] + f[5] + f[7]) / 4)]);

export class Citizens {
	private _crowds = new Map<Look, Crowd>();
	private _counts = new Map<Look, number>();
	private _shadows: Crowd;
	private _material: StandardMaterial;
	private _shade: StandardMaterial;
	private _places: { x: number; z: number; people: Person[] }[] = [];
	private _share = 1;

	public constructor(scene: Scene, quarters: Quarter[]) {
		this._material = folkMaterial(scene).clone("SC_Citizens");
		for (const look of LOOKS) {
			const mesh = townsman(look).build(`Citizens ${look}`, scene, this._material);
			mesh.receiveShadows = true;
			this._crowds.set(look, new Crowd(mesh, MOST));
		}
		this._shade = new StandardMaterial("SC_CitizenShade", scene);
		this._shade.disableLighting = true;
		this._shade.emissiveColor = Color3.Black();
		this._shade.disableDepthWrite = true;
		this._shade.backFaceCulling = false;
		this._shade.alpha = 0.3;
		const blot = new Sculpt().flat([0, 0, 0], Array.from({ length: 8 }, (_, i): Point => [Math.cos(i * 0.785) * 2.8 + 0.8, 0, Math.sin(i * 0.785) * 2.3]), [0, 1, 0]).build("CitizenShadows", scene, this._shade);
		blot.alphaIndex = 1001; // over the sheet of the seasons
		this._shadows = new Crowd(blot, MOST * LOOKS.length);
		this.settle(quarters);
	}

	/** Gives every place its people; again whenever a town has grown. */
	public settle(quarters: Quarter[]): void {
		this._places = quarters.map((q, i) => ({ x: q.x, z: q.z, people: peopleOf(q, dice(911 + i * 37)) }));
	}

	public setDetail(detail: Detail): void {
		this._share = { High: 1, Medium: 0.65, Low: 0.3 }[detail];
	}

	public update(time: number, height: number, focusX: number, focusZ: number, winter: number, darkAt: (x: number) => number): void {
		for (const crowd of this._crowds.values()) crowd.begin();
		this._shadows.begin();
		this._counts.clear();
		// they would be smaller than a pixel from further up
		const size = Math.min(0.52, trueSize(height)) * clamp((2800 - height) / 700);
		if (size > 0.02) {
			const { x: east, y: north } = heading.ahead;
			for (const place of this._places) {
				const dx = place.x - focusX, dz = place.z - focusZ, ahead = dx * east + dz * north;
				if (Math.abs(dx * north - dz * east) > height * 1.5 + 200 || ahead > height * 1.8 + 200 || -ahead > height * 0.9 + 200) continue;
				const out = (1 - 0.94 * clamp((darkAt(place.x) - 0.15) / 0.5)) * (1 - 0.45 * winter);
				for (const one of place.people) {
					const here = one.watch ? 1 : clamp((out * this._share - one.rank) * 12);
					if (here > 0) this._draw(one, time, size * here);
				}
			}
		}
		for (const crowd of this._crowds.values()) crowd.end();
		this._shadows.end();
	}

	public dispose(): void {
		for (const crowd of this._crowds.values()) crowd.dispose();
		this._shadows.dispose();
		this._material.dispose();
		this._shade.dispose();
	}

	private _draw(one: Person, time: number, size: number): void {
		const n = this._counts.get(one.look) ?? 0;
		if (n >= MOST) return;
		this._counts.set(one.look, n + 1);
		const { points, at, seed } = one;
		const long = at[at.length - 1];
		let [x, y, z] = points[0], yaw = one.facing?.[0] ?? 0, going = false;
		if (long > 0) {
			const way = long / one.pace;
			const lap = one.round ? way : 2 * (way + one.stay);
			const t = (time + seed * lap) % lap;
			const back = !one.round && t >= way + one.stay;
			const gone = back ? t - way - one.stay : t;
			going = gone < way;
			const d = back ? long - Math.min(gone, way) * one.pace : Math.min(gone, way) * one.pace;
			let i = 1;
			while (i < at.length - 1 && at[i] < d) i++;
			const [a, b] = [points[i - 1], points[i]];
			const f = clamp((d - at[i - 1]) / Math.max(0.001, at[i] - at[i - 1]));
			[x, y, z] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
			yaw = !going && one.facing ? one.facing[back ? 0 : 1] : Math.atan2(b[0] - a[0], b[2] - a[2]) + (back ? Math.PI : 0);
		}
		const beat = time * (going ? 0.75 * one.pace : 1.3) + seed * 40;
		if (!going) yaw += Math.sin(beat * 0.4) * 0.35;
		this._crowds.get(one.look)!.add(x, y + (going ? Math.abs(Math.sin(beat)) * 0.5 * size : 0), z, yaw, size, Math.sin(beat) * (going ? 0.05 : 0.015), going ? 0.04 : Math.sin(beat * 0.7) * 0.03);
		this._shadows.add(x, y + 0.25, z, 0, size);
	}
}

/** Who lives in a place and what they do there. */
function peopleOf(q: Quarter, roll: () => number): Person[] {
	const people: Person[] = [];
	const [sin, cos] = [Math.sin(q.yaw), Math.cos(q.yaw)];
	/** From the model to the map. Without a height of its own a point lies on the land. */
	const put = (x: number, z: number, y?: number): Point => {
		const [wx, wz] = [q.x + (x * cos + z * sin) * q.size, q.z + (z * cos - x * sin) * q.size];
		return [wx, y === undefined ? ground(wx, wz) : q.y + y * q.size, wz];
	};
	const add = (look: Look, points: Point[], more: { stay?: number; facing?: [number, number]; round?: boolean; pace?: number; watch?: boolean } = {}) => {
		const at = [0];
		for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]));
		people.push({ look, points, at, round: more.round ?? false, pace: (more.pace ?? 5) * (0.85 + roll() * 0.3), stay: more.stay ?? 4 + roll() * 8, facing: more.facing ? [more.facing[0] + q.yaw, more.facing[1] + q.yaw] : null, seed: roll(), rank: more.watch ? 0 : roll() * 0.97, watch: more.watch ?? false });
	};
	const any = (...looks: Look[]): Look => looks[Math.floor(roll() * looks.length)];
	/** Two who have met and stand talking. */
	const chat = (x: number, z: number, y?: number) => {
		const a = roll() * 6.28, [ox, oz] = [Math.sin(a) * 1.7, Math.cos(a) * 1.7];
		add(any("man", "elder"), [put(x + ox, z + oz, y)], { facing: [a + Math.PI, 0] });
		add(any("wife", "man", "maid"), [put(x - ox, z - oz, y)], { facing: [a, 0] });
	};
	/** Out of a gate and some way into the country, unless there is water. */
	const beyond = (sinA: number, cosA: number, side: number, from: number, far: number): Point[] => {
		const points: Point[] = [];
		for (let r = from; r <= far; r += 12) {
			const p = put(sinA * r + cosA * side, cosA * r - sinA * side);
			if (landHeight(p[0], p[2]) < 0.5) break;
			points.push(p);
		}
		return points;
	};

	if (q.level < FORT) {
		const reach = CITY_REACH[q.level], square = [15, 19, 24][q.level], stalls = [6, 9, 14][q.level];
		const wall = reach * Math.cos(Math.PI / [8, 8, 12][q.level]);
		// the market: sellers behind their stalls, buyers going from one to the next
		for (let i = 0; i < stalls; i++) {
			const a = ((i + 0.5) / stalls) * Math.PI * 2, b = a + ((1 + Math.floor(roll() * 2)) / stalls) * Math.PI * 2;
			add(any("man", "wife", "elder"), [put(Math.sin(a) * square * 0.88, Math.cos(a) * square * 0.88, 1.5)], { facing: [a + Math.PI, 0] });
			const near = square * 0.45;
			add(any("wife", "maid", "man", "elder"), [put(Math.sin(a) * near, Math.cos(a) * near, 1.5), put(Math.sin(b) * near, Math.cos(b) * near, 1.5)], { facing: [a, b], stay: 7 + roll() * 9, pace: 3.5 });
		}
		add("water", [put(3.4, 0, 1.5), put(square * 0.3, -square * 0.95, 1.5)], { facing: [-Math.PI / 2, Math.PI], stay: 8 });
		add("child", Array.from({ length: 9 }, (_, i) => put(Math.sin(i * 0.785) * 4.6, Math.cos(i * 0.785) * 4.6, 1.5)), { round: true, pace: 8 });
		add("child", Array.from({ length: 9 }, (_, i) => put(Math.sin(i * 0.785 + 0.5) * 5, Math.cos(i * 0.785 + 0.5) * 5, 1.5)), { round: true, pace: 8 });
		// the streets from the market to the gates and out to the fields
		for (const a of q.level ? [0, Math.PI / 2, Math.PI, -Math.PI / 2] : [0, Math.PI]) {
			const [sinA, cosA] = [Math.sin(a), Math.cos(a)];
			for (const side of [-2.4, -0.8, 0.9, 2.5]) {
				const start = square * (0.8 + roll() * 0.15);
				const inside = [start, wall - 2].map((r) => put(sinA * r + cosA * side, cosA * r - sinA * side, 1.4));
				const outside = beyond(sinA, cosA, side, wall + 10, wall + 40 + roll() * 60);
				add(any("man", "wife", "porter", "barrow", "hoe", "maid"), roll() < 0.7 ? [...inside, ...outside] : inside);
			}
			for (const side of [-7.5, 7.5]) {
				const post = put(sinA * (wall + 5) + cosA * side, cosA * (wall + 5) - sinA * side);
				if (landHeight(post[0], post[2]) > 0.5) add("guard", [post], { facing: [a, 0], watch: true });
			}
		}
		// the street behind the first houses, as far as no church stands in it
		const lanes = [[], [[190, 260]], [[100, 170], [190, 222]]][q.level];
		for (const [from, to] of lanes) for (let k = 0; k < (to - from) / 14; k++) {
			const r = square + 32.75 + (roll() - 0.5) * 3;
			const [a, b] = [from + roll() * 12, to - roll() * 12];
			add(any("man", "wife", "elder", "maid", "porter", "water"), Array.from({ length: 7 }, (_, i) => {
				const t = ((a + ((b - a) * i) / 6) / 180) * Math.PI;
				return put(Math.sin(t) * r, Math.cos(t) * r, 1.2);
			}));
		}
		for (let i = 0; i < 1 + q.level; i++) {
			const a = ((i * 2 + 1) / stalls) * Math.PI * 2 + Math.PI / stalls;
			chat(Math.sin(a) * square * 0.72, Math.cos(a) * square * 0.72, 1.5);
		}
	} else if (q.level === FORT) {
		for (const a of [0, Math.PI]) {
			const s = Math.cos(a);
			for (const side of [-3.6, 3.6]) add("guard", [put(side, s * (FORT_HALF + 4), 0)], { facing: [a, 0], watch: true });
			add(any("porter", "barrow"), [put(-1.5, s * 30, 2.4), put(-1.5, s * (FORT_HALF + 2), 0.8)]);
		}
		// sentries on their round, and a squad at drill
		for (const x of [-18, 18]) add("guard", [put(x, -40, 2.1), put(x, 40, 2.1)], { watch: true, pace: 4 });
		for (let i = 0; i < 6; i++) add("guard", [put(9 + (i % 3) * 4, -34 + Math.floor(i / 3) * 5, 2.1)], { facing: [Math.PI, 0] });
		add("water", [put(-20, -26, 2.1), put(-14, 10, 2.1)]);
	} else if (q.level === PORT) {
		// goods come and go along the pier
		for (let i = 0; i < 5; i++) {
			const x = 12 + (roll() - 0.5) * 4;
			add(i === 4 ? "barrow" : "porter", [put(26 + i * 3, -17, 10.1), put(x, -9, 10.1), put(x, -3, 8.7), put(x, 80, 8.7), put(x + 6, 88 + roll() * 6, 8.7)], { stay: 5 });
		}
		for (let i = 0; i < 5; i++) add(any("man", "wife", "maid", "elder"), [put(-50 + roll() * 14, -20 + i, 10.1), put(14 + roll() * 30, -20 + i, 10.1)]);
		chat(-6, 90, 8.7);
		chat(-20, -17, 10.1);
		add("elder", [put(-14, 95, 8.7)], { facing: [0, 0] });
	} else {
		const doors = [[9, -14], [-6, -16], [11, -8], [-11, 0]];
		for (const [i, [x, z]] of doors.entries()) add(i < 2 ? "water" : any("wife", "man"), [put(x, z), put(2 + (x > 2 ? 3 : -3), -7 + (i % 2 ? 1.5 : -1.5))], { stay: 9 });
		chat(-4, -1);
		add("child", Array.from({ length: 9 }, (_, i) => put(-6 + Math.sin(i * 0.785) * 3.4, -10 + Math.cos(i * 0.785) * 3.4)), { round: true, pace: 8 });
		// to the fields around, starting behind the houses
		for (const [fx, fz] of FARMS.map(([x, z]) => [x, z, Math.hypot(x - q.x, z - q.z)]).filter((f) => f[2] > 60 && f[2] < 260).sort((a, b) => a[2] - b[2]).slice(0, 4)) {
			const far = Math.hypot(fx - q.x, fz - q.z), steps = Math.ceil(far / 14);
			const points: Point[] = [];
			for (let i = 0; i <= steps; i++) {
				const t = 40 / far + (1 - 40 / far) * (i / steps);
				const [x, z] = [q.x + (fx - q.x) * t, q.z + (fz - q.z) * t];
				if (landHeight(x, z) < 0.5) break;
				points.push([x, ground(x, z), z]);
			}
			if (points.length > 3) for (let k = 0; k < 2; k++) add(any("hoe", "porter", "sheaf", "barrow", "wife"), points, { stay: 12 });
		}
	}
	return people;
}
