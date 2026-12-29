import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Material } from "@babylonjs/core/Materials/material";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import "@babylonjs/core/Meshes/thinInstanceMesh";

import { PORTS } from "../data/ports-data";
import { worldData } from "../data/world-data";
import { LAND_Y, landHeight } from "./relief";
import { kitMaterial } from "./kit";
import { Point, Rgb, Sculpt, lerp, shade, skinned } from "./sculpt";
import { MAP_SCALE, Simulation } from "./sim";
import { FORT_HALF, Model, Window, city, stronghold } from "./town-models";
import { mooredShip } from "./traffic-models";
import { WindPlugin } from "./wind";

/** The cities, strongholds and harbours of the map: which model stands where, under whose colours, and where lamps burn at night. */

const WATER = 18;
const STONE: Rgb = skinned([0.56, 0.53, 0.47], "stone");
const PLANK: Rgb = skinned([0.5, 0.37, 0.23], "plank");
const PILE: Rgb = skinned([0.25, 0.18, 0.12], "timber");
const DOOR: Rgb = skinned([0.26, 0.16, 0.1], "timber");

/** The open fire on top of a beacon tower, measured from the middle of its port. In the 1600s harbour lights burned coal or wood: no lamps, lenses or beams. */
export const FIRE: Point = [-50, 80, 34];

/** Warehouses and homes on the quay, their fronts to the sea: part, place, width of the plot. */
const HOUSES: [string, Point, number | Point][] = [
	["store", [29, 10, -33], [2.7, 2.2, 2.6]],
	["house9", [-13, 10, -36], 2.1],
	["house1", [-35, 10, -33], 2.1],
	["house6", [-49, 10, -32], 2.1],
];

/** The side towards +z faces the sea; y = 0 is the water. */
function harbour(s: Sculpt): Window[] {
	const lamps: Window[] = [];
	// the quay: courses of stone with a paved top and bollards
	for (const [y, grow, tone] of [[-3, 3, 0.62], [2, 1.5, 0.8], [6.5, 0, 0.95]]) s.block(shade(STONE, tone), [0, y, -28], [126 + grow, 6, 46 + grow]);
	s.block(shade(STONE, 1.12), [0, 9.7, -28], [124, 0.8, 44]);
	s.block(shade(STONE, 0.9), [0, 10.2, -5.8], [126, 1.6, 2.4]);
	for (let i = -4; i <= 4; i++) if (i !== 1) s.pole(PILE, [i * 13, 10, -8.4], [i * 13, 13, -8.4], 1.1, 1.4, 6);
	for (const [name, at, size] of HOUSES) lamps.push(...s.part(name, at, Math.PI, size));

	// the pier on its piles
	const plank = (from: number, to: number, x: number, w: number) => {
		const n = Math.round((to - from) / 3.2);
		for (let i = 0; i < n; i++) s.block(shade(PLANK, 0.85 + 0.25 * ((i * 7) % 5) * 0.25), [x, 8, lerp(from, to, (i + 0.5) / n)], [w, 1.2, (to - from) / n - 0.35]);
	};
	plank(-5, 84, 12, 15);
	plank(84, 97, 8, 52);
	for (let z = 4; z <= 80; z += 15) for (const x of [4.5, 19.5]) s.pole(PILE, [x, -8, z], [x, 10.5, z], 1.4, 1.3, 6);
	for (const x of [-16, 0, 16, 32]) for (const z of [85, 96]) s.pole(PILE, [x, -8, z], [x, 11, z], 1.4, 1.3, 6);
	for (const x of [5.5, 18.5]) s.pole(PILE, [x, 6.4, -5], [x, 6.4, 84], 0.9, 0.9, 4);

	// a crane swinging a bale over the ship
	s.pole(PILE, [21, 8, 12], [21, 36, 12], 1.5, 1.1);
	s.pole(PLANK, [15, 26, 9], [38, 41, 20], 1.1, 0.7);
	s.pole(PLANK, [21, 16, 12], [31, 36, 16.8], 0.8, 0.6);
	s.pole(DOOR, [37.5, 40.6, 19.8], [37.5, 23, 19.8], 0.25, 0.25, 3);
	s.block(skinned([0.72, 0.6, 0.4], "cloth"), [37.5, 20.5, 19.8], [6, 5, 5]);

	// goods waiting on the quay and the pier
	for (const [x, y, z, w] of [[8, 10, -14, 5], [2.5, 10, -13, 4], [6, 15, -14, 3.6], [52, 10, -12, 5.5], [46, 10, -13, 4.5], [8, 8.6, 60, 4], [16.5, 8.6, 38, 4.4]]) s.block(shade(PLANK, 0.9 + (w % 1) * 0.5), [x, y + w / 2, z], [w, w, w]);
	for (const [x, z] of [[-26, -13], [-30, -11.5], [-28, -16], [15, 72], [9, 75]]) {
		const y = z > 0 ? 8.6 : 10;
		s.pole(shade(PLANK, 0.8), [x, y, z], [x, y + 2.6, z], 1.5, 1.9, 8);
		s.pole(shade(PLANK, 0.8), [x, y + 2.6, z], [x, y + 5.2, z], 1.9, 1.5, 8);
		s.flat(shade(PLANK, 1.1), Array.from({ length: 8 }, (_, i): Point => [x + Math.cos(i * 0.785) * 1.5, y + 5.2, z + Math.sin(i * 0.785) * 1.5]), [0, 1, 0]);
	}

	// the beacon tower on its rock, joined to the quay by a causeway
	const [lx, , lz] = FIRE;
	s.block(shade(STONE, 0.8), [lx, 3, 6], [11, 10, 34]);
	const rock = Array.from({ length: 5 }, (_, r): Point[] => Array.from({ length: 13 }, (_, c): Point => {
		const a = ((c % 12) / 12) * Math.PI * 2;
		const reach = [30, 26, 22, 16, 0.1][r] * (0.88 + 0.2 * Math.abs(Math.sin((c % 12) * 2.3 + r)));
		return [lx + Math.cos(a) * reach, [-6, 1, 6, 9.5, 10][r], lz + Math.sin(a) * reach];
	}));
	s.surface(rock, (r, c) => shade(STONE, 0.55 + 0.12 * r + 0.08 * (c % 2)), (p) => [p[0] - lx, 6, p[2] - lz]);
	// a square tower of rough courses, narrowing towards the top
	const courses = 12;
	const top = 66;
	const wide = (t: number) => lerp(25, 18, t);
	for (let i = 0; i < courses; i++) {
		const [y0, y1] = [lerp(6, top, i / courses), lerp(6, top, (i + 1) / courses)];
		const w = wide(i / courses);
		s.block(shade(STONE, 0.86 + 0.07 * ((i * 5) % 4)), [lx, (y0 + y1) / 2, lz], [w, y1 - y0, w]);
		// corner stones, long and short by turns
		for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
			const [cw, cd] = i % 2 ? [6, 3.5] : [3.5, 6];
			s.block(shade(STONE, 1.16), [lx + sx * (w / 2 - cw / 2 + 0.4), (y0 + y1) / 2, lz + sz * (w / 2 - cd / 2 + 0.4)], [cw, y1 - y0 - 0.7, cd]);
		}
	}
	for (const [y, t] of [[26, 0.38], [48, 0.75]]) for (const side of [-1, 1]) {
		s.block([0.12, 0.11, 0.1], [lx + (side * wide(t)) / 2, y, lz], [1.2, 6, 1.8]);
		s.block([0.12, 0.11, 0.1], [lx, y, lz + (side * wide(t)) / 2], [1.8, 6, 1.2]);
	}
	s.block(DOOR, [lx, 12, lz - 12.6], [6, 9, 1.4]);
	// the platform on top with its battlements
	s.block(shade(STONE, 0.72), [lx, top + 0.8, lz], [21, 1.6, 21]);
	s.block(shade(STONE, 0.98), [lx, top + 2.8, lz], [24, 2.4, 24]);
	for (let i = -2; i <= 2; i++) for (const side of [-1, 1]) {
		const high = i % 2 ? 1.6 : 4.4;
		s.block(shade(STONE, 1.05), [lx + i * 4.8, top + 4 + high / 2, lz + side * 10.9], [4.8, high, 2.2]);
		if (Math.abs(i) < 2) s.block(shade(STONE, 1.05), [lx + side * 10.9, top + 4 + high / 2, lz + i * 4.8], [2.2, high, 4.8]);
	}
	// the iron fire basket, heaped with coal and wood
	const [, fire] = FIRE;
	const IRON = skinned([0.13, 0.12, 0.12], "iron");
	s.pole(IRON, [lx, top + 4, lz], [lx, fire - 6, lz], 1.6, 1.2, 6);
	for (let i = 0; i < 8; i++) {
		const [cx, cz] = [Math.cos(i * 0.785), Math.sin(i * 0.785)];
		s.pole(IRON, [lx + cx * 3, fire - 6, lz + cz * 3], [lx + cx * 6, fire + 1.5, lz + cz * 6], 0.45, 0.45, 4);
		const [nx, nz] = [Math.cos((i + 1) * 0.785), Math.sin((i + 1) * 0.785)];
		for (const [y, r] of [[-3, 4.2], [0.8, 5.8]]) s.pole(IRON, [lx + cx * r, fire + y, lz + cz * r], [lx + nx * r, fire + y, lz + nz * r], 0.45, 0.45, 4);
	}
	s.pole([0.2, 0.14, 0.11], [lx, fire - 6, lz], [lx, fire - 0.5, lz], 2.8, 5.2, 8);
	s.pole([0.34, 0.15, 0.08], [lx, fire - 0.5, lz], [lx, fire + 2, lz], 5.2, 0.6, 8);
	for (const a of [0.3, 1.4, 2.5]) s.pole(shade(PLANK, 0.6), [lx - Math.cos(a) * 5, fire, lz - Math.sin(a) * 5], [lx + Math.cos(a) * 4, fire + 3, lz + Math.sin(a) * 4], 0.9, 0.8, 5);

	s.place([33, 0, 50], Math.PI, 0.62);
	mooredShip(s);
	// a rowing boat on the other side
	s.place([-6, 0, 52], 0.25, 0.9);
	const boat = [-1, 1].map((side) => Array.from({ length: 9 }, (_, i): Point[] => {
		const t = i / 8;
		const w = side * 3.4 * Math.pow(Math.sin(Math.PI * lerp(0.16, 1, t)), 0.7);
		return [[w * 0.5, -1, lerp(-8, 8.6, t)], [w, 3 + t * t, lerp(-8.6, 10, t)]];
	}));
	boat.forEach((rows, i) => {
		s.surface(rows, (_, c) => shade(PLANK, c ? 1 : 0.7), () => [i ? 1 : -1, 0, 0]);
		s.surface(rows, () => shade(PLANK, 0.6), () => [i ? -1 : 1, 0.4, 0], 0.4);
	});
	for (let i = 0; i < 8; i++) {
		const [a, b] = [i / 8, (i + 1) / 8].map((t) => [3.4 * Math.pow(Math.sin(Math.PI * lerp(0.16, 1, t)), 0.7) * 0.72, lerp(-8.2, 9.2, t)]);
		s.flat(shade(PLANK, i % 2 ? 0.7 : 0.8), [[-a[0], 0.7, a[1]], [a[0], 0.7, a[1]], [b[0], 0.7, b[1]], [-b[0], 0.7, b[1]]], [0, 1, 0]);
	}
	for (const z of [-4, 1, 5]) s.block(PLANK, [0, 1.6, z], [5, 0.5, 1.6]);
	s.place();
	return lamps;
}

/** The way from a port out to sea, as a turn around y. */
function seaward(x: number, z: number): number {
	return PORTS.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a))[2];
}

/** Remodels the ports of the scene and turns them to the sea. */
function buildPorts(ports: AbstractMesh[], material: Material): Window[] {
	const source = ports.find((m): m is Mesh => m instanceof Mesh);
	if (!source) return [];
	const s = new Sculpt(true);
	const lamps = harbour(s);
	s.pour(source);
	source.material = material;
	source.hasVertexAlpha = false;
	source.receiveShadows = true;
	for (const port of ports) {
		port.position.y = WATER;
		port.rotation.y = seaward(port.position.x, port.position.z);
		port.scaling.setAll(1);
		port.computeWorldMatrix(true);
	}
	return lamps;
}

/** Buildings of one kind with the windows that light up at night. `version` counts up when `matrices` changes. */
export interface LitGroup {
	name: string;
	lamps: Window[];
	/** Reach and strength of the glow over the place. */
	halo: [number, number];
	matrices: Float32Array;
	version: number;
}

interface Kind {
	source: Mesh;
	light: LitGroup;
	/** Where flags fly on the model. */
	masts: Point[];
	reach: number;
}

interface Town {
	mesh: AbstractMesh;
	kind: number;
	province: number;
	port: boolean;
	city: boolean;
}

const FORT = 3;
const PORT = 4;
/** Height of the authored scenery above the land. */
const FOOT = LAND_Y + 4;
const PENNANT_SIZE = 1;

export class Towns {
	private _kinds: Kind[];
	private _towns: Town[] = [];
	private _pennants: Mesh;
	private _cloth: Material;
	private _wind: WindPlugin;
	private _colors = new Float32Array(0);
	private _signature = "";
	private _lookIn = 0;

	/** To be made once, after the land has its shape and before anything measures or copies the scenery. */
	public constructor(private _scene: Scene, sim: Simulation) {
		const all = _scene.meshes.filter((m) => m.parent?.name === "Settlements");
		const ports = all.filter((m) => m.name.startsWith("Port - "));
		const props = _scene.getMaterialByName("SC_Props");
		const material = kitMaterial(_scene);
		const harbourLamps = buildPorts(ports, material);
		const kind = (name: string, { shape, lamps }: Model, halo: [number, number], masts: Point[], reach: number): Kind => {
			const source = shape.pour(new Mesh(name, _scene));
			source.material = material;
			source.isPickable = false;
			source.receiveShadows = true;
			source.isVisible = false; // only its copies stand on the map
			source.hasVertexAlpha = false;
			return { source, masts, reach, light: { name, lamps, halo, matrices: new Float32Array(0), version: 0 } };
		};
		const gate = (reach: number): Point[] => [[-8.4, 32, -reach], [8.4, 32, -reach]];
		this._kinds = [
			kind("CityModel0", city(0), [150, 0.55], gate(55), 66),
			kind("CityModel1", city(1), [195, 0.68], gate(72), 84),
			kind("CityModel2", city(2), [245, 0.8], gate(95.6), 105),
			kind("StrongholdModel", stronghold(), [150, 0.5], [[0, 49, 4], [-8.4, 35, -FORT_HALF], [8.4, 35, -FORT_HALF]], 92),
			{ source: ports.find((m): m is Mesh => m instanceof Mesh) ?? new Mesh("PortModel", _scene), masts: [[-14, 40, -36], [12, 8, 98]], reach: 70, light: { name: "Port", lamps: harbourLamps, halo: [140, 0.5], matrices: new Float32Array(0), version: 0 } },
		];
		const provinceOf = new Map(worldData.provinces.flatMap((p) => p.settlements.map((name) => [name, p.id] as const)));
		// copies first: the old models are the sources of one another
		const old: AbstractMesh[] = [];
		for (const mesh of all) {
			const [type, name] = [mesh.name.split(" - ")[0], mesh.name.slice(mesh.name.indexOf(" - ") + 3)];
			const province = provinceOf.get(name) ?? this._nearest(mesh.position.x, mesh.position.z);
			if (type === "Port") {
				this._towns.push({ mesh, kind: PORT, province, port: true, city: false });
				continue;
			}
			const level = type === "Stronghold" ? FORT : levelOf(sim, province);
			this._towns.push({ mesh: this._stand(level, mesh.name, mesh.position.x, mesh.position.z), kind: level, province, port: false, city: level < FORT });
			old.push(mesh);
		}
		for (const mesh of old.sort((a, b) => Number(a instanceof Mesh) - Number(b instanceof Mesh))) mesh.dispose();

		// long pennants in the colours of whoever holds the place
		const flag = new Sculpt();
		flag.pole([0.3, 0.22, 0.15], [0, 0, 0], [0, 26, 0], 0.7, 0.5, 5);
		const cloth = Array.from({ length: 19 }, (_, i): Point[] => {
			const t = i / 18;
			const half = lerp(5, 1.6, t);
			return [[t * 25, 20.5 + half - t * 2, 0], [t * 25, 20.5 - t * 2, 0], [t * 25, 20.5 - half - t * 2, 0]];
		});
		flag.surface(cloth, () => [1, 1, 1], () => [0, 0.5, -1], 0.3);
		const banner = (props?.clone("SC_Banner") ?? new StandardMaterial("SC_Banner", _scene)) as StandardMaterial;
		banner.backFaceCulling = false;
		banner.twoSidedLighting = false;
		banner.emissiveColor = new Color3(0.42, 0.42, 0.44);
		this._cloth = banner;
		this._wind = new WindPlugin(banner, 25);
		this._pennants = flag.build("Pennants", _scene, banner);
		this._place();
		this._raise(sim);
	}

	public get lights(): LitGroup[] {
		return this._kinds.map((k) => k.light);
	}

	/** The town, fort or port of a province around which things happen, and how far out it reaches. */
	public seat(province: number): { x: number; z: number; reach: number } {
		const here = this._towns.filter((t) => t.province === province);
		const best = here.find((t) => t.kind === FORT) ?? here.find((t) => t.city) ?? here[0];
		if (best) return { x: best.mesh.position.x, z: best.mesh.position.z, reach: this._kinds[best.kind].reach };
		const { lx, ly } = worldData.provinces[province];
		return { x: (lx - worldData.width / 2) * MAP_SCALE, z: (worldData.height / 2 - ly) * MAP_SCALE, reach: 40 };
	}

	/** Every place where hearths burn. */
	public get hearths(): { x: number; y: number; z: number; reach: number }[] {
		return this._towns.map(({ mesh, kind }) => ({ x: mesh.position.x, y: mesh.position.y, z: mesh.position.z, reach: this._kinds[kind].reach * (kind === FORT ? 0.35 : 0.6) }));
	}

	/** Every place with people in it, see Citizens. */
	public get quarters(): { x: number; y: number; z: number; yaw: number; size: number; level: number }[] {
		return this._towns.map(({ mesh, kind }) => ({ x: mesh.position.x, y: mesh.position.y, z: mesh.position.z, yaw: mesh.rotation.y, size: mesh.scaling.x, level: kind }));
	}

	/** Lets the pennants wave. */
	public set time(seconds: number) {
		this._wind.time = seconds;
	}

	/** Lets towns grow and change hands. Returns whether a model was exchanged. */
	public update(dt: number, sim: Simulation): boolean {
		this._lookIn -= dt;
		if (this._lookIn > 0) return false;
		this._lookIn = 600;
		let changed = false;
		for (const town of this._towns) {
			const level = town.city ? levelOf(sim, town.province) : town.kind;
			if (level === town.kind) continue;
			const { name, position } = town.mesh;
			const next = this._stand(level, name, position.x, position.z);
			town.mesh.dispose();
			town.mesh = next;
			town.kind = level;
			changed = true;
		}
		// forts raised during the game, in provinces that had none
		for (const p of sim.provinces) {
			const at = this._towns.findIndex((t) => t.province === p.id && t.kind === FORT);
			const raised = at >= 0 && this._towns[at].mesh.name === "Stronghold - new";
			if (p.forts > 0 && at < 0) {
				const spot = this._room(p.id);
				if (!spot) continue;
				const mesh = this._stand(FORT, "Stronghold - new", spot.x, spot.z);
				mesh.scaling.setAll(0.6);
				mesh.computeWorldMatrix(true);
				this._towns.push({ mesh, kind: FORT, province: p.id, port: false, city: false });
				changed = true;
			} else if (raised && p.forts === 0) {
				this._towns[at].mesh.dispose();
				this._towns.splice(at, 1);
				changed = true;
			}
		}
		if (changed) this._place();
		this._raise(sim);
		return changed;
	}

	/** Free ground beside the seat of a province, for something about to be built. */
	public plot(province: number): { x: number; z: number } {
		return this._room(province) ?? this.seat(province);
	}

	public dispose(): void {
		this._pennants.dispose();
		this._cloth.dispose();
	}

	private _room(province: number): { x: number; z: number } | null {
		const { x, z, reach } = this.seat(province);
		for (const far of [reach + 75, reach + 110]) for (let i = 0; i < 12; i++) {
			// to the front first, where nothing hides it
			const a = Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52 + 0.5;
			const at = { x: x + Math.sin(a) * far, z: z + Math.cos(a) * far };
			let dry = this._nearest(at.x, at.z) === province;
			for (let k = 0; k < 6 && dry; k++) dry = landHeight(at.x + Math.cos(k * 1.047) * 55, at.z + Math.sin(k * 1.047) * 55) > 0.5;
			if (dry && !this._towns.some((t) => Math.hypot(t.mesh.position.x - at.x, t.mesh.position.z - at.z) < this._kinds[t.kind].reach + 55)) return at;
		}
		return null;
	}

	private _nearest(x: number, z: number): number {
		const [px, py] = [x / MAP_SCALE + worldData.width / 2, worldData.height / 2 - z / MAP_SCALE];
		return worldData.provinces.reduce((a, b) => (Math.hypot(b.lx - px, b.ly - py) < Math.hypot(a.lx - px, a.ly - py) ? b : a)).id;
	}

	private _stand(kind: number, name: string, x: number, z: number): AbstractMesh {
		const { source, reach } = this._kinds[kind];
		const mesh = source.createInstance(name);
		mesh.parent = this._scene.getNodeByName("Settlements");
		mesh.isPickable = false;
		let [low, high] = [landHeight(x, z), landHeight(x, z)];
		for (let i = 0; i < 12; i++) {
			const r = i % 2 ? reach * 0.85 : reach * 0.45;
			const h = landHeight(x + Math.cos(i * 0.524) * r, z + Math.sin(i * 0.524) * r);
			[low, high] = [Math.min(low, h), Math.max(high, h)];
		}
		// a fort stands higher and has deep footings, or a slope would rise through its yard
		mesh.position.set(x, FOOT + lerp(low, high, kind === FORT ? 0.83 : 0.62), z);
		mesh.computeWorldMatrix(true);
		return mesh;
	}

	/** Tells the lights and the pennants where everything stands. */
	private _place(): void {
		this._kinds.forEach((kind, k) => {
			const here = this._towns.filter((t) => t.kind === k);
			const matrices = new Float32Array(here.length * 16);
			here.forEach((t, i) => t.mesh.computeWorldMatrix(true).copyToArray(matrices, i * 16));
			kind.light.matrices = matrices;
			kind.light.version++;
		});
		const spots = this._towns.flatMap((t) => this._kinds[t.kind].masts.map((mast) => Vector3.TransformCoordinates(Vector3.FromArray(mast), t.mesh.computeWorldMatrix(true))));
		const matrices = new Float32Array(spots.length * 16);
		spots.forEach((at, i) => {
			for (const k of [0, 5, 10]) matrices[i * 16 + k] = PENNANT_SIZE;
			matrices[i * 16 + 15] = 1;
			at.toArray(matrices, i * 16 + 12);
		});
		this._pennants.thinInstanceSetBuffer("matrix", matrices, 16, true);
		this._colors = new Float32Array(spots.length * 4);
		this._pennants.thinInstanceSetBuffer("color", this._colors, 4, false);
		this._signature = "";
	}

	private _raise(sim: Simulation): void {
		const holders = this._towns.map((t) => sim.realms[sim.provinces[t.province].controller]?.color ?? "#b8ad98");
		const signature = holders.join();
		if (signature === this._signature) return;
		this._signature = signature;
		let i = 0;
		this._towns.forEach((t, k) => {
			const { r, g, b } = Color3.FromHexString(holders[k]);
			for (const _ of this._kinds[t.kind].masts) this._colors.set([r, g, b, 1], i++ * 4);
		});
		this._pennants.thinInstanceBufferUpdated("color");
	}
}

/** Small, grown or great: by the development of its province, and capitals are ahead of the rest. */
function levelOf(sim: Simulation, province: number): number {
	const p = sim.provinces[province];
	const capital = sim.realms.some((r) => r.alive && sim.capitalOf(r.id) === province);
	const size = p.dev + (capital ? 3 : 0) + (p.data.cities > 1 ? 1 : 0);
	return size >= 6 ? 2 : size >= 3 ? 1 : 0;
}
