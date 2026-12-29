import { Scene } from "@babylonjs/core/scene";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";

import { DEEPS, DEER, FIELDS, FISHING, HERDS } from "../data/countryside-data";
import { worldData } from "../data/world-data";
import type { Detail } from "./graphics-settings";
import { folkMaterial } from "./kit";
import { Crowd, trueSize } from "./map-traffic";
import { beast, labourer, smack, swimmer, townsman } from "./people-models";
import { LAND_Y, landHeight } from "./relief";
import { Rgb, Sculpt } from "./sculpt";
import { MAP_SCALE } from "./sim";
import { Smoke, SmokeSpot } from "./smoke";
import { swell } from "./waves";
import { heading } from "./heading";

/** Smoke over the roofs, herds, deer, people in the fields, fishing boats, dolphins and whales, falling leaves and petals. */

interface Hearth {
	x: number;
	y: number;
	z: number;
	reach: number;
}

interface Leaf {
	x: number;
	z: number;
	top: number;
	ground: number;
	age: number;
	life: number;
	spin: number;
	petal: boolean;
}

const FOOT = LAND_Y + 5;
const SEA = 18;
const LEAVES = 170;
const worldX = (x: number) => (x - worldData.width / 2) * MAP_SCALE;
const worldZ = (y: number) => (worldData.height / 2 - y) * MAP_SCALE;
const fract = (v: number) => v - Math.floor(v);
const near = (height: number, from: number, to: number) => Math.max(0, Math.min(1, (to - height) / (to - from)));

export class Life {
	private _material: StandardMaterial;
	private _smoke: Smoke;
	private _spouts: Smoke;
	private _sheep: Crowd;
	private _cattle: Crowd;
	private _deer: Crowd;
	/** With scythes for the harvest, with hoes for the rest of the year, and carrying the sheaves home. */
	private _workers: Crowd;
	private _hoers: Crowd;
	private _bearers: Crowd;
	private _boats: Crowd;
	private _dolphins: Crowd;
	private _whales: Crowd;
	private _leafCrowd: Crowd;
	private _petalCrowd: Crowd;
	private _leaves: Leaf[] = [];
	private _oaks: Vector3[];
	private _herds = HERDS.map(([x, y, cattle], i) => ({ x: worldX(x), z: worldZ(y), cattle: cattle === 1, seed: i * 3.7 }));
	private _wild = DEER.map(([x, y], i) => ({ x: worldX(x), z: worldZ(y), seed: i * 5.3 }));
	private _fishers = FISHING.map(([x, y], i) => ({ x: worldX(x), z: worldZ(y), seed: i * 2.9 }));
	private _deeps = DEEPS.map(([x, y], i) => ({ x: worldX(x), z: worldZ(y), seed: i * 4.1, whale: i % 4 === 0 }));
	private _fields = FIELDS.filter((f, i) => f[8] < 3 && i % 3 === 0).map((f, i) => ({ x: worldX((f[0] + f[2] + f[4] + f[6]) / 4), z: worldZ((f[1] + f[3] + f[5] + f[7]) / 4), yaw: Math.atan2(f[2] - f[0], -(f[3] - f[1])), seed: i * 1.9 }));
	private _low = false;
	private _time = 0;

	public constructor(scene: Scene, hearths: Hearth[], private _orchards: Vector3[]) {
		const material = folkMaterial(scene).clone("SC_Life");
		this._material = material;
		const crowd = (name: string, shape: Sculpt, most: number) => new Crowd(shape.build(name, scene, material), most);
		this._sheep = crowd("Sheep", beast("sheep"), this._herds.length * 9);
		this._cattle = crowd("Cattle", beast("cow"), this._herds.length * 5);
		this._deer = crowd("Deer", beast("deer"), this._wild.length * 4);
		this._workers = crowd("Labourers", labourer(), this._fields.length * 5);
		this._hoers = crowd("Hoers", townsman("hoe"), this._fields.length * 5);
		this._bearers = crowd("SheafBearers", townsman("sheaf"), this._fields.length * 5);
		this._boats = crowd("FishingBoats", smack(), this._fishers.length);
		this._dolphins = crowd("Dolphins", swimmer("dolphin"), this._deeps.length * 4);
		this._whales = crowd("Whales", swimmer("whale"), this._deeps.length);
		const leaf = (color: Rgb, long: number) => new Sculpt("folk").flat(color, [[-long * 0.55, 0, 0], [0, 0.25, long], [long * 0.55, 0, 0], [0, 0.25, -long]], [0, 1, 0]);
		this._leafCrowd = crowd("FallingLeaves", leaf([0.86, 0.45, 0.13], 2.1), LEAVES);
		this._petalCrowd = crowd("Petals", leaf([1, 0.84, 0.88], 1.3), LEAVES);
		this._oaks = scene.meshes.filter((m) => m.name.startsWith("OakTree") && m.isVisible).map((m) => m.getAbsolutePosition().clone());
		this._smoke = new Smoke("ChimneySmoke", scene, 900, { rise: 62, size: 15, rate: 0.075, young: [0.62, 0.61, 0.6], old: [0.83, 0.84, 0.86], density: 0.42, wind: [30, 13] });
		this._spouts = new Smoke("Spouts", scene, 8, { rise: 34, size: 13, rate: 0.7, young: [0.94, 0.97, 1], old: [0.86, 0.93, 0.97], density: 0.7, wind: [7, 3] });
		this.kindle(hearths);
	}

	/** Lights the hearths of all towns and villages; again whenever a town has grown. */
	public kindle(hearths: Hearth[]): void {
		const spots: SmokeSpot[] = [];
		hearths.forEach(({ x, y, z, reach }, i) => {
			const n = reach < 10 ? 1 : reach < 30 ? 2 : Math.min(8, Math.round(reach / 8));
			for (let k = 0; k < n; k++) {
				const [a, r] = [(k * 2.4 + i) % 6.28, reach * (0.35 + 0.65 * fract(k * 0.618 + i * 0.31))];
				spots.push({ x: x + Math.sin(a) * r, y: y + (reach < 30 ? 11 : 20), z: z + Math.cos(a) * r, power: reach < 30 ? 0.75 : 1, seed: fract(i * 0.377 + k * 0.713) });
			}
		});
		this._smoke.set(spots);
	}

	public setDetail(detail: Detail): void {
		this._low = detail === "Low";
	}

	/** `step` is the time gone by in seconds, 0 where the player wants no motion. */
	public update(step: number, height: number, focusX: number, focusZ: number, season: Vector4, dark: number): void {
		this._time += step;
		const time = this._time;
		const seen = (p: { x: number; z: number }, spare = 200) => {
			const dx = p.x - focusX, dz = p.z - focusZ, { x, y } = heading.ahead;
			const ahead = dx * x + dz * y;
			return Math.abs(dx * y - dz * x) < height * 2.6 + spare && ahead < height * 2.4 + spare && -ahead < height * 1.2 + spare;
		};
		const grown = Math.max(1, Math.min(1.9, height / 2600));
		this._smoke.update(time, height, near(height, 5000, 8000) * (0.75 + 0.35 * season.w) * (1 - 0.35 * dark));

		const crowds = [this._sheep, this._cattle, this._deer, this._workers, this._hoers, this._bearers, this._boats, this._dolphins, this._whales, this._leafCrowd, this._petalCrowd];
		for (const crowd of crowds) crowd.begin();

		const small = near(height, 3800, 5000) * grown * trueSize(height);
		if (small > 0.02 && !this._low) {
			const graze = (crowd: Crowd, home: { x: number; z: number; seed: number }, n: number, apart: number, pace: number) => {
				if (!seen(home)) return;
				for (let i = 0; i < n; i++) {
					const own = home.seed + i * 2.4;
					const r = apart * (0.5 + Math.sqrt(i + 0.3));
					// strolls a little and stops a while
					const t = time * pace + own;
					const [dx, dz] = [Math.sin(t) * apart * 0.6 + Math.sin(t * 0.37) * apart * 0.5, Math.cos(t * 0.8) * apart * 0.5];
					const [x, z] = [home.x + Math.sin(own) * r + dx, home.z + Math.cos(own) * r * 0.7 + dz];
					crowd.add(x, FOOT + landHeight(x, z), z, own * 1.7 + Math.sin(t * 0.6) * 0.9, small);
				}
			};
			// in winter the cattle stand in the byre, and only some of the sheep are out
			for (const [i, herd] of this._herds.entries()) if ((herd.cattle ? 0.5 : 1) * (1 - (i * 0.618) % 1) > season.w * (herd.cattle ? 1 : 0.7)) herd.cattle ? graze(this._cattle, herd, 5, 11, 0.05) : graze(this._sheep, herd, 9, 7, 0.06);
			for (const herd of this._wild) graze(this._deer, herd, 4, 10, 0.09);
			// work ends at dusk, and there is little to do in the snow
			// the harvest needs every hand
			const hands = Math.round(2 + 2 * season.y + season.z);
			if (dark < 0.4 && season.w < 0.5) {
				for (const field of this._fields) {
					if (!seen(field)) continue;
					for (let i = 0; i < hands; i++) {
						const own = field.seed + i * 3.1;
						const walk = Math.sin(time * 0.04 + own) * 16;
						const [x, z] = [field.x + Math.sin(field.yaw) * walk + [-6, 9, -17, 20][i % 4] * Math.cos(field.yaw), field.z + Math.cos(field.yaw) * walk - [-6, 9, -17, 20][i % 4] * Math.sin(field.yaw)];
						const reaping = season.y + season.z > 0.5;
						(!reaping ? this._hoers : i % 3 === 2 ? this._bearers : this._workers).add(x, FOOT + landHeight(x, z), z, field.yaw + Math.sin(time * 1.6 + own) * 0.35, small * 0.95, 0, 0.12 + Math.sin(time * 1.6 + own) * 0.12);
					}
				}
			}
		}

		const afloat = near(height, 5200, 7000) * grown;
		if (afloat > 0.02) {
			// boats are drawn ashore while the sea is frozen
			if (season.w < 0.5) for (const [i, boat] of this._fishers.entries()) {
				if (i / this._fishers.length > 1 - season.w * 1.8) continue;
				if (!seen(boat)) continue;
				const t = time * 0.07 + boat.seed;
				const rock = time * 1.5 + boat.seed;
				const [bx, bz] = [boat.x + Math.sin(t) * 38, boat.z + Math.cos(t) * 26];
				this._boats.add(bx, SEA + swell.lift(bx, bz) + Math.sin(rock) * 0.7, bz, t + Math.PI / 2, afloat, Math.sin(rock * 0.8) * 0.07, Math.sin(rock + 1) * 0.03);
			}
		}
		const spouts: SmokeSpot[] = [];
		if (afloat > 0.02 && !this._low) {
			for (const deep of this._deeps) {
				if (!seen(deep)) continue;
				const drift = time * 0.03 + deep.seed;
				const [x, z] = [deep.x + Math.sin(drift) * 190, deep.z + Math.cos(drift) * 130];
				const yaw = drift + Math.PI / 2;
				if (season.w >= 0.5) break; // no dolphins or whales under the ice
				if (deep.whale) {
					// up for air, then down for a while
					const t = (time + deep.seed * 9) % 32;
					if (t > 14) continue;
					const up = Math.sin((t / 14) * Math.PI);
					this._whales.add(x, SEA + swell.lift(x, z) - 14 * afloat * (1 - up) - 1, z, yaw, afloat, 0, 0.18 * Math.cos((t / 14) * Math.PI) * -1);
					if (t > 4 && t < 9) spouts.push({ x: x + Math.sin(yaw) * 22 * afloat, y: SEA + swell.lift(x, z) + 8 * afloat, z: z + Math.cos(yaw) * 22 * afloat, power: afloat, seed: fract(deep.seed) });
					continue;
				}
				for (let i = 0; i < 4; i++) {
					const t = ((time + deep.seed + i * 0.55) % 5.5) / 1.5;
					if (t > 1) continue;
					// a leap forward, nose first into the water again
					const ahead = (t - 0.5) * 62 * afloat - (i % 2) * 22;
					const aside = (i - 1.5) * 15 * afloat;
					this._dolphins.add(x + Math.sin(yaw) * ahead + Math.cos(yaw) * aside, SEA + swell.lift(x, z) - 4 + Math.sin(t * Math.PI) * 19 * afloat, z + Math.cos(yaw) * ahead - Math.sin(yaw) * aside, yaw, afloat * 1.15, 0, -Math.cos(t * Math.PI) * 0.95);
				}
			}
		}
		this._spouts.set(spouts);
		this._spouts.update(time, height, 1);

		this._shed(step, near(height, 2600, 3900) * (this._low ? 0 : 1), height, focusX, focusZ, season);
		for (const crowd of crowds) crowd.end();
	}

	public dispose(): void {
		for (const crowd of [this._sheep, this._cattle, this._deer, this._workers, this._hoers, this._bearers, this._boats, this._dolphins, this._whales, this._leafCrowd, this._petalCrowd]) crowd.dispose();
		this._smoke.dispose();
		this._spouts.dispose();
		this._material.dispose();
	}

	/** Leaves from the oaks in autumn, petals from the orchards in spring. */
	private _shed(step: number, shown: number, height: number, focusX: number, focusZ: number, season: Vector4): void {
		const autumn = season.z > 0.25, spring = season.x > 0.45;
		if (!shown || !step || (!autumn && !spring)) {
			this._leaves.length = 0;
			return;
		}
		const trees = spring ? this._orchards : this._oaks;
		const reach = height * 0.9;
		while (this._leaves.length < LEAVES) this._leaves.push({ x: 0, z: 0, top: 0, ground: 0, age: 1, life: 0, spin: 0, petal: spring });
		for (const leaf of this._leaves) {
			leaf.age += step;
			if (leaf.age > leaf.life) {
				leaf.life = 0;
				// a few tries to find a tree the player can see
				for (let i = 0; i < 6 && trees.length; i++) {
					const tree = trees[Math.floor(Math.random() * trees.length)];
					if (Math.abs(tree.x - focusX) > reach || Math.abs(tree.z - focusZ) > reach) continue;
					const spread = spring ? 6 : 24;
					leaf.x = tree.x + (Math.random() - 0.5) * 2 * spread;
					leaf.z = tree.z + (Math.random() - 0.5) * 2 * spread;
					leaf.ground = FOOT + 4 + landHeight(leaf.x, leaf.z);
					leaf.top = tree.y + (spring ? 13 : 32 + Math.random() * 25);
					leaf.life = spring ? 3 + Math.random() * 3 : 5 + Math.random() * 5;
					leaf.age = Math.random() * (step > 0.5 ? leaf.life : 0.5);
					leaf.spin = Math.random() * 6;
					leaf.petal = spring;
					break;
				}
				if (!leaf.life) continue;
			}
			const t = leaf.age / leaf.life;
			// flutters down with the wind, and lies a moment before it goes
			const fall = Math.min(1, t * 1.25);
			const sway = this._time * 2.2 + leaf.spin;
			const x = leaf.x + fall * 34 + Math.sin(sway) * 5 * (1 - fall);
			const z = leaf.z + fall * 14 + Math.cos(sway * 0.8) * 4 * (1 - fall);
			const loose = fall < 1 ? 1 : 0;
			(leaf.petal ? this._petalCrowd : this._leafCrowd).add(x, Math.max(leaf.ground, leaf.top + (leaf.ground - leaf.top) * fall), z, leaf.spin + sway * 0.3 * loose, shown * Math.min(1, (1 - t) * 8), Math.sin(sway) * 0.8 * loose, Math.cos(sway * 1.3) * 0.7 * loose);
		}
	}
}
