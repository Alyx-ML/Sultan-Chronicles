import "@babylonjs/core/Meshes/thinInstanceMesh";

import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Material } from "@babylonjs/core/Materials/material";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";

import { RIVERS } from "../data/countryside-data";
import { BOULDERS, CRAGS, FIRS, GRASS, LEAFY, PALMS, SHRUBS } from "../data/landscape-data";
import type { Detail } from "./graphics-settings";
import { HALF_H, HALF_W, LAND_Y, bytesOf, landHeight } from "./relief";
import { bare, bareShrub, deadDrift, drift, fir, foliage, oak, palm, reeds, shrub, wild } from "./foliage";
import { Fades } from "./fades";
import { rockMaterial } from "./kit";
import { Rgb, Sculpt } from "./sculpt";
import { withered } from "./seasons";
import { MAP_SCALE } from "./sim";
import { dice } from "./trees";
import { Waterfalls } from "./waterfalls";

/**
 * The wild part of the land: thick forests around the trees of the scene, copses, shrubs, long grass, fallen rocks and
 * the crags of the steep coasts. tools/terrain/landscape.py decides where everything stands.
 */

/** Things are drawn in squares of this size, so that those off screen cost nothing. */
const BLOCK = 2600;
/** Up to this distance from the camera the trees are the detailed ones. */
const CLOSE = 1500;
const FOOT = LAND_Y + 3;
const SHAPES = 3;

type Roll = () => number;
type Thing = [x: number, z: number, yaw: number, size: number];

interface Kind {
	name: string;
	data: string | (() => Thing[]);
	/** Draws one of a few shapes. */
	model(s: Sculpt, roll: Roll, shape: number): void;
	/** Distances from the camera between which it is drawn. */
	from: number;
	to: number;
	size: number;
	/** What it is made of: trees by default. Wild plants leave no shadows; in winter the bare ones take their places. */
	of?: "wild" | "bare" | "rock";
	/** Left out on slow computers. */
	extra?: boolean;
	/** Height of its foot above the flat map; on the land by default. */
	foot?(x: number, z: number, yaw: number): number;
}

function unpack(data: string): Thing[] {
	const view = new DataView(bytesOf(data).buffer);
	return Array.from({ length: view.byteLength / 6 }, (_, i) => [
		(view.getUint16(i * 6, true) / 20) * MAP_SCALE - HALF_W,
		HALF_H - (view.getUint16(i * 6 + 2, true) / 20) * MAP_SCALE,
		(view.getUint8(i * 6 + 4) / 256) * Math.PI * 2,
		view.getUint8(i * 6 + 5) / 100,
	]);
}

/** One of the scanned rocks, darker where it meets the ground. A trace of red keeps the seasons from taking it for grass. */
const STONE: Rgb = [1, 0.985, 0.95];

function boulder(s: Sculpt, roll: Roll, shape: number): void {
	s.part(`boulder${shape}`, [0, -2.5, 0], roll() * 6, 0.92, STONE);
	const a = roll() * 6;
	s.part(`boulder${(shape + 1) % 4}`, [Math.cos(a) * 13, -2, Math.sin(a) * 13], roll() * 6, 0.4, STONE);
}

/** A piece of cliff that faces north in the model, with its back in the land. Its foot is that far below 0, its top at 0. */
function crag(s: Sculpt, roll: Roll, shape: number): void {
	const tall = [36.9, 38.2, 44.8][shape];
	s.part(`cliff${shape}`, [0, -tall, -6], (roll() - 0.5) * 0.3, 1, STONE);
	for (let i = 0; i < 2; i++) s.part(`boulder${(shape + i) % 4}`, [(i ? 1 : -1) * (17 + roll() * 9), -8 - roll() * 7, 6 + roll() * 7], roll() * 6, 0.45 + roll() * 0.35, STONE);
}

/** The top of a cliff lies level with the land behind it, see tools/terrain/landscape.py for the way it is turned. */
function brow(x: number, z: number, yaw: number): number {
	const back = [25, 45].map((d) => landHeight(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d));
	return FOOT + Math.max(5, (back[0] + back[1]) / 2 + 2.5);
}

/** Beds of reeds along the lower courses of the rivers, thick in some stretches and missing in others. */
function reedBeds(): Thing[] {
	const roll = dice(2207), things: Thing[] = [];
	for (const river of RIVERS) for (let i = 0; i + 5 < river.length; i += 3) {
		const [ax, ay, aw, bx, by, bw] = river.slice(i, i + 6);
		const long = Math.hypot(bx - ax, by - ay) || 1, steps = Math.ceil(long / 1.4);
		for (let k = 0; k < steps; k++) for (const side of [-1, 1]) {
			const t = (k + roll()) / steps, half = (aw + (bw - aw) * t) / 2 + 0.5 + roll() * 1.5;
			const x = (ax + (bx - ax) * t + ((by - ay) / long) * half * side) * MAP_SCALE - HALF_W, z = HALF_H - (ay + (by - ay) * t - ((bx - ax) / long) * half * side) * MAP_SCALE;
			const bed = Math.sin(x / 130 + side) + Math.sin(z / 170 + 1.3 * side) + Math.sin((x + z) / 61);
			const land = landHeight(x, z);
			if (bed < 0.1 || land < 0.8 || land > 75) continue;
			things.push([x, z, roll() * 6.28, 0.75 + roll() * 0.5]);
		}
	}
	return things;
}

const KINDS: Kind[] = [
	{ name: "Firs", data: FIRS, model: (s, roll) => fir(s, roll), from: 0, to: CLOSE, size: 1.08 },
	{ name: "FarFirs", data: FIRS, model: (s, roll) => fir(s, roll, true), from: CLOSE, to: Infinity, size: 1.08 },
	{ name: "Broadleaf", data: LEAFY, model: (s, roll) => oak(s, roll), from: 0, to: CLOSE, size: 1 },
	{ name: "FarBroadleaf", data: LEAFY, model: (s, roll) => oak(s, roll, true), from: CLOSE, to: Infinity, size: 1 },
	{ name: "Palms", data: PALMS, model: (s, roll) => palm(s, roll), from: 0, to: CLOSE, size: 1.05 },
	{ name: "FarPalms", data: PALMS, model: (s, roll) => palm(s, roll, true), from: CLOSE, to: Infinity, size: 1.05 },
	{ name: "Shrubs", data: SHRUBS, model: shrub, from: 0, to: 7000, size: 1, of: "wild" },
	{ name: "BareShrubs", data: SHRUBS, model: bareShrub, from: 0, to: 5000, size: 1, of: "bare" },
	{ name: "LongGrass", data: GRASS, model: drift, from: 0, to: 4200, size: 1, of: "wild", extra: true },
	{ name: "DeadGrass", data: GRASS, model: deadDrift, from: 0, to: 2600, size: 1, of: "bare", extra: true },
	{ name: "Reeds", data: reedBeds, model: reeds, from: 0, to: 5500, size: 1, of: "wild" },
	{ name: "DeadReeds", data: reedBeds, model: deadDrift, from: 0, to: 4000, size: 1.1, of: "bare" },
	{ name: "Boulders", data: BOULDERS, model: boulder, from: 0, to: 9000, size: 1, of: "rock", foot: (x, z) => LAND_Y + Math.max(landHeight(x, z), 4) },
	{ name: "Crags", data: CRAGS, model: crag, from: 0, to: Infinity, size: 0.95, of: "rock", foot: brow },
];

export class Scenery {
	private _meshes: { mesh: Mesh; kind: Kind }[] = [];
	private _low = false;
	private _fades = new Fades();
	private _falls: Waterfalls;

	public constructor(scene: Scene) {
		this._falls = new Waterfalls(scene, unpack(CRAGS).filter((c) => c[3] > 0.8).map(([x, z, yaw]) => ({ x, z, yaw, top: brow(x, z, yaw) })));
	}

	/** Sets everything on the land, a piece at a time, after it has its shape and before the seasons change the materials. */
	public *plant(scene: Scene): Generator<void> {
		const materials: Record<string, Material> = { trees: foliage(scene), wild: wild(scene), bare: bare(scene), rock: rockMaterial(scene) };
		const [turn, at, size, matrix] = [new Quaternion(), new Vector3(), new Vector3(), new Matrix()];
		for (const [k, kind] of KINDS.entries()) {
			const blocks = new Map<string, Thing[]>();
			for (const thing of typeof kind.data === "string" ? unpack(kind.data) : kind.data()) {
				const key = `${Math.floor((thing[0] + HALF_W) / BLOCK)}_${Math.floor((thing[1] + HALF_H) / BLOCK)}`;
				const block = blocks.get(key);
				if (block) block.push(thing);
				else blocks.set(key, [thing]);
			}
			const shapes = Array.from({ length: SHAPES }, (_, shape) => {
				const s = new Sculpt(kind.of === "rock" ? "rock" : "foliage");
				kind.model(s, dice(4001 * (Math.floor(k / 2) + 1) + 977 * (shape + 1)), shape);
				return s;
			});
			yield;
			let count = 0;
			for (const [key, things] of blocks) {
				// every block has all shapes in it, each as a mesh of its own
				for (let shape = 0; shape < SHAPES; shape++) {
					const mine = things.filter((_, i) => i % SHAPES === shape);
					if (!mine.length) continue;
					const mesh = shapes[shape].build(`${kind.name}_${key}_${shape}`, scene, materials[kind.of ?? "trees"]);
					const matrices = new Float32Array(mine.length * 16);
					mine.forEach(([x, z, yaw, s], i) => {
						const y = kind.foot?.(x, z, yaw) ?? FOOT + landHeight(x, z);
						Matrix.ComposeToRef(size.setAll(s * kind.size), Quaternion.RotationYawPitchRollToRef(yaw, 0, 0, turn), at.set(x, y, z), matrix);
						matrix.copyToArray(matrices, i * 16);
					});
					mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
					mesh.thinInstanceRefreshBoundingInfo(true);
					mesh.alwaysSelectAsActiveMesh = false;
					mesh.receiveShadows = kind.of !== "wild" && kind.of !== "bare";
					mesh.freezeWorldMatrix();
					this._meshes.push({ mesh, kind });
					count += mine.length;
				}
				yield;
			}
			if (!count) console.warn(`Scenery: there are no ${kind.name}`);
		}
	}

	public setDetail(detail: Detail): void {
		this._low = detail === "Low";
	}

	/** Called with the place of the camera and how much of winter there is, 0..1. */
	public update(eye: Vector3, winter: number, dt: number, time: number): void {
		this._falls.update(time, eye.y, winter);
		const dead = withered(winter);
		for (const { mesh, kind } of this._meshes) {
			const { centerWorld, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
			const away = Math.max(eye.y, Vector3.Distance(eye, centerWorld) - radiusWorld * 0.6);
			// slow computers get the simple trees at every distance
			const from = this._low && kind.from === CLOSE ? 0 : kind.from;
			const grows = kind.of === "wild" ? dead < 1 : kind.of !== "bare" || dead > 0;
			const shown = grows && away >= from && away < kind.to && !(this._low && (kind.extra || kind.to === CLOSE));
			this._fades.show(mesh, shown, dt, kind.from === CLOSE);
		}
	}

	public dispose(): void {
		for (const { mesh } of this._meshes) mesh.dispose();
		this._falls.dispose();
	}
}
