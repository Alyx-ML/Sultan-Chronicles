import "@babylonjs/core/Meshes/thinInstanceMesh";

import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Material } from "@babylonjs/core/Materials/material";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";

import { PORTS } from "../data/ports-data";
import { ROADS, Route, SEA_LANES } from "../data/routes-data";
import { worldData } from "../data/world-data";
import { bridgeRise } from "./country";
import { folkMaterial } from "./kit";
import { Bearer, Lanterns } from "./lanterns";
import { lighter, pilgrims, rider } from "./people-models";
import { landHeight } from "./relief";
import { MAP_SCALE, Simulation } from "./sim";
import { SHOULDER, WRIST, galleon, gull, wagon, xebec } from "./traffic-models";
import { swell } from "./waves";
import { WindPlugin } from "./wind";

/** Ships, carts and birds that bring the map to life. They follow the real roads and lanes but have no part in the rules. */

/** The sea and season sheet lies at 18, see atmosphere.ts. */
const GROUND = 18;
const SHIP_SPEED = 46;
const CART_SPEED = 17;
const RIDER_SPEED = 34;
const PILGRIM_SPEED = 9;
/** Seconds a ship lies before a port to unload, and how close its lane must come to one. */
const STAY = 26;
const DOCKING = 300;
const FLOCKS = 5;
const FLOCK_SIZE = 6;
const BIRD_HEIGHT = 330;

type Rgb = [number, number, number];

/** Collects flat-shaded faces with a colour each. */
class Model {
	private _positions: number[] = [];
	private _colors: number[] = [];
	private _normals: number[] = [];

	/** Lit as if it faced up, unless a normal is given: sails and wings must be bright from both sides. */
	public face(color: Rgb, points: number[][], alphas?: number[], normal: number[] = [0, 1, 0]): this {
		for (let i = 1; i < points.length - 1; i++) {
			for (const k of [0, i, i + 1]) {
				this._positions.push(...points[k]);
				this._normals.push(...normal);
				this._colors.push(...color, alphas?.[k] ?? 1);
			}
		}
		return this;
	}

	public build(name: string, scene: Scene, material: Material, alpha = false): Mesh {
		const mesh = new Mesh(name, scene);
		const data = new VertexData();
		data.positions = this._positions;
		data.indices = this._positions.filter((_, i) => i % 3 === 0).map((_, i) => i);
		data.normals = this._normals;
		data.colors = this._colors;
		data.applyToMesh(mesh);
		mesh.hasVertexAlpha = alpha;
		mesh.material = material;
		mesh.isPickable = false;
		mesh.alwaysSelectAsActiveMesh = true;
		return mesh;
	}
}

/** A mesh drawn many times, its places rewritten every frame. */
/** People, beasts and carts are drawn larger than life from afar; close to the houses they shrink to fit their doors. */
export const trueSize = (height: number) => 0.42 + 0.58 * Math.max(0, Math.min(1, (height - 350) / 1250));

export class Crowd {
	private _matrices: Float32Array;
	private _count = 0;
	private _matrix = new Matrix();
	private _turn = new Quaternion();
	private _size = new Vector3();
	private _place = new Vector3();

	public constructor(private _mesh: Mesh, most: number) {
		this._matrices = new Float32Array(Math.max(1, most) * 16);
		_mesh.thinInstanceSetBuffer("matrix", this._matrices, 16, false);
	}

	public begin(): void {
		this._count = 0;
	}

	public add(x: number, y: number, z: number, yaw: number, size: number, roll = 0, pitch = 0): void {
		if (size < 0.02) return;
		Quaternion.RotationYawPitchRollToRef(yaw, pitch, roll, this._turn);
		Matrix.ComposeToRef(this._size.setAll(size), this._turn, this._place.set(x, y, z), this._matrix);
		this._matrix.copyToArray(this._matrices, this._count++ * 16);
	}

	public addMatrix(matrix: Matrix): void {
		matrix.copyToArray(this._matrices, this._count++ * 16);
	}

	public end(): void {
		this._mesh.setEnabled(this._count > 0);
		if (!this._count) return;
		this._mesh.thinInstanceCount = this._count;
		this._mesh.thinInstanceBufferUpdated("matrix");
	}

	public dispose(): void {
		this._mesh.dispose();
	}
}

/** A route in world units with the distance along it at every bend. */
interface Track {
	ends: number[];
	x: number[];
	z: number[];
	at: number[];
	length: number;
	/** Fades to 0 while war or a siege keeps travellers away. */
	open: number;
	wanted: number;
	/** Pier heads at the start and the end, where ships unload. */
	piers: ({ x: number; z: number } | null)[];
}

interface Traveller {
	track: Track;
	/** Distance along the way there and back again. */
	gone: number;
	sway: number;
	/** How brightly its lantern burns. */
	lamp?: number;
	/** Which of the models it is drawn with. */
	kind: number;
	/** Seconds left before a port. */
	stay: number;
	/** 0 while it stays at home for the season, 1 when it is out. */
	out?: number;
}

/** An army at sea. Its flagship is a mesh of its own, see ARMY_SHIP; here are the ships that follow it, and the wakes. */
export interface Fleet {
	x: number;
	z: number;
	yaw: number;
	size: number;
	escorts: number;
}

/** Model of the ship an army sails on. */
export const ARMY_SHIP = "ArmyShip";
const MOST_ESCORTS = 3;
const FLEETS = 80;

interface Flock {
	x: number;
	z: number;
	yaw: number;
	phase: number;
}

function trackOf(route: Route): Track {
	const track: Track = { ends: route.ends, x: [], z: [], at: [], length: 0, open: 1, wanted: 1, piers: [null, null] };
	for (let i = 0; i < route.points.length; i += 2) {
		const x = (route.points[i] - worldData.width / 2) * MAP_SCALE;
		const z = (worldData.height / 2 - route.points[i + 1]) * MAP_SCALE;
		if (i) track.length += Math.hypot(x - track.x[track.x.length - 1], z - track.z[track.z.length - 1]);
		track.x.push(x);
		track.z.push(z);
		track.at.push(track.length);
	}
	return track;
}

/** The pier head nearest to a place, if there is one within reach. */
function pierBy(x: number, z: number): { x: number; z: number } | null {
	let best: { x: number; z: number } | null = null;
	let least = DOCKING;
	for (const [px, pz, yaw] of PORTS) {
		const pier = { x: px + Math.cos(yaw) * 8 + Math.sin(yaw) * 108, z: pz - Math.sin(yaw) * 8 + Math.cos(yaw) * 108 };
		const far = Math.hypot(pier.x - x, pier.z - z);
		if (far < least) [best, least] = [pier, far];
	}
	return best;
}

const spot = { x: 0, z: 0 };
function along(track: Track, distance: number): typeof spot {
	const d = Math.max(0, Math.min(track.length, distance));
	let i = 1;
	while (i < track.at.length - 1 && track.at[i] < d) i++;
	const t = (d - track.at[i - 1]) / Math.max(0.001, track.at[i] - track.at[i - 1]);
	spot.x = track.x[i - 1] + (track.x[i] - track.x[i - 1]) * t;
	spot.z = track.z[i - 1] + (track.z[i] - track.z[i - 1]) * t;
	return spot;
}

const scratch = { size: new Vector3(), turn: new Quaternion(), place: new Vector3() };

/** 1 below `from`, 0 above `to`. */
const near = (height: number, from: number, to: number) => Math.max(0, Math.min(1, (to - height) / (to - from)));

export class MapTraffic {
	/** How dark it is and how much snow lies at a place, 0..1. */
	public sky: { darkAt(x: number): number; snowAt(x: number, z: number): number } | null = null;
	private _lanterns: Lanterns;
	/** Armies that are at sea in this frame. */
	public fleets: Fleet[] = [];
	private _flagship: Mesh;
	private _ships: Traveller[] = [];
	private _carts: Traveller[] = [];
	private _riders: Traveller[] = [];
	private _pilgrims: Traveller[] = [];
	private _flocks: Flock[] = [];
	private _tracks: Track[];
	private _shipCrowds: Crowd[];
	private _wakeCrowd: Crowd;
	private _cartCrowd: Crowd;
	private _riderCrowd: Crowd;
	private _pilgrimCrowd: Crowd;
	private _lighterCrowd: Crowd;
	/** Bodies, then inner and outer wing of the left and of the right side. */
	private _birdCrowds: Crowd[];
	private _wingSides: number[];
	private _parts = [new Matrix(), new Matrix(), new Matrix()];
	private _shadowCrowd: Crowd;
	private _materials: Material[] = [];
	private _wind: WindPlugin;
	private _wake: StandardMaterial;
	private _shade: StandardMaterial;
	/** How many of all travellers are out in this season, and how fast they get on. */
	private _share = { ships: 1, carts: 1, riders: 1, pilgrims: 1, flocks: 1 };
	private _pace = { sea: 1, land: 1 };
	private _time = 0;
	private _lookIn = 0;
	/** How far a shadow falls from what throws it, for every unit of height. */
	private _slant = { x: 0.7, z: 0.3 };
	private _sun: DirectionalLight | null = null;
	private _still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

	public constructor(scene: Scene) {
		const lanes = SEA_LANES.map(trackOf);
		for (const lane of lanes) lane.piers = [0, lane.x.length - 1].map((i) => pierBy(lane.x[i], lane.z[i]));
		// many roads share stretches: a cart on each would swarm
		const all = ROADS.map(trackOf);
		const roads = all.filter((_, i) => i % 5 < 2), rides = all.filter((_, i) => i % 5 === 2), walks = all.filter((_, i) => i % 5 === 3);
		this._tracks = [...lanes, ...roads, ...rides, ...walks];
		const fill = (tracks: Track[], apart: number, most: number, into: Traveller[]) => {
			for (const track of tracks) {
				const n = Math.max(1, Math.min(most, Math.round(track.length / apart)));
				for (let i = 0; i < n; i++) into.push({ track, gone: ((i + Math.random() * 0.6) / n) * track.length * 2, sway: Math.random() * 6, kind: into.length % 5 < 3 ? 0 : 1, stay: 0 });
			}
		};
		fill(lanes, 2200, 3, this._ships);
		fill(roads, 1900, 2, this._carts);
		fill(rides, 1500, 2, this._riders);
		fill(walks, 1300, 2, this._pilgrims);
		for (let i = 0; i < FLOCKS; i++) this._flocks.push({ x: Infinity, z: 0, yaw: Math.random() * 6.28, phase: Math.random() * 6 });

		const sun = scene.getLightByName("sun") as DirectionalLight | null;
		this._sun = sun;

		const solid = folkMaterial(scene).clone("SC_Traffic");
		const flat = new StandardMaterial("SC_TrafficFlat", scene);
		flat.disableLighting = true;
		flat.emissiveColor = Color3.White();
		flat.backFaceCulling = false;
		flat.disableDepthWrite = true;
		// foam behind a ship, or in winter the dark channel it breaks through the ice
		this._wake = flat.clone("SC_TrafficWake");
		this._shade = flat;
		this._materials.push(solid, flat, this._wake);
		this._wind = new WindPlugin(solid);

		const wake = new Model()
			.face([1, 1, 1], [[-9, 0, 26], [-34, 0, -92], [-16, 0, -100], [-6, 0, -20]], [0.5, 0, 0, 0.4])
			.face([1, 1, 1], [[9, 0, 26], [34, 0, -92], [16, 0, -100], [6, 0, -20]], [0.5, 0, 0, 0.4])
			.face([1, 1, 1], [[-7, 0, -24], [-10, 0, -78], [10, 0, -78], [7, 0, -24]], [0.42, 0, 0, 0.42])
			// foam curling off the bow and along the sides
			.face([1, 1, 1], [[0, 0, 43], [-9, 0, 30], [-16, 0, 16], [-7, 0, 26]], [0.85, 0.7, 0, 0.6])
			.face([1, 1, 1], [[0, 0, 43], [9, 0, 30], [16, 0, 16], [7, 0, 26]], [0.85, 0.7, 0, 0.6])
			.build("TrafficWakes", scene, this._wake, true);
		const cart = wagon(scene, solid);
		const birds = gull(scene, solid);
		const ring = Array.from({ length: 12 }, (_, i) => [Math.cos((i / 6) * Math.PI) * 13, 0, Math.sin((i / 6) * Math.PI) * 22]);
		const shadow = new Model();
		ring.forEach((p, i) => shadow.face([0.08, 0.06, 0.1], [[0, 0, 0], p, ring[(i + 1) % 12]], [0.5, 0, 0]));
		const shadows = shadow.build("TrafficShadows", scene, flat, true);
		wake.alphaIndex = shadows.alphaIndex = 1001; // over the sea sheet

		this._shipCrowds = [galleon(scene, solid), xebec(scene, solid)].map((mesh) => new Crowd(mesh, this._ships.length + FLEETS * MOST_ESCORTS));
		this._flagship = galleon(scene, solid);
		this._flagship.name = ARMY_SHIP;
		this._flagship.isVisible = false; // only its instances are seen
		this._wakeCrowd = new Crowd(wake, this._ships.length + FLEETS * (MOST_ESCORTS + 1));
		this._cartCrowd = new Crowd(cart, this._carts.length);
		this._riderCrowd = new Crowd(rider().build("TrafficRiders", scene, solid), this._riders.length);
		this._pilgrimCrowd = new Crowd(pilgrims().build("TrafficPilgrims", scene, solid), this._pilgrims.length);
		this._lighterCrowd = new Crowd(lighter().build("TrafficLighters", scene, solid), this._ships.length);
		this._birdCrowds = [birds.body, ...birds.wings.flatMap((w) => [w.inner, w.outer])].map((mesh) => new Crowd(mesh, FLOCKS * FLOCK_SIZE));
		this._wingSides = birds.wings.map((w) => w.side);
		this._lanterns = new Lanterns(scene, this._carts.length, this._riders.length);
		this._shadowCrowd = new Crowd(shadows, FLEETS * (MOST_ESCORTS + 1) + this._ships.length + this._carts.length + this._riders.length + this._pilgrims.length + FLOCKS * FLOCK_SIZE);
	}

	private get _crowds(): Crowd[] {
		return [...this._shipCrowds, this._wakeCrowd, this._cartCrowd, this._riderCrowd, this._pilgrimCrowd, this._lighterCrowd, ...this._birdCrowds, this._shadowCrowd];
	}

	/** Spring, summer, autumn and winter, see seasonOf: few sail through ice or travel through snow, and most birds fly south. */
	public set season({ x: spring, z: autumn, w: winter }: Vector4) {
		const share = winter, before = this._share.ships;
		this._share = { ships: 1 - 0.84 * winter - 0.2 * autumn, carts: 1 - 0.65 * winter - 0.1 * autumn, riders: 1 - 0.5 * winter, pilgrims: 1 - 0.85 * winter - 0.3 * autumn, flocks: 1 - 0.7 * winter };
		// another game was loaded: start with the traffic of its season
		if (Math.abs(this._share.ships - before) > 0.005) for (const one of [...this._ships, ...this._carts, ...this._riders, ...this._pilgrims]) one.out = undefined;
		// ice and snow slow everyone down, and so does the mud of the thaw
		this._pace = { sea: 1 - 0.4 * winter, land: 1 - 0.3 * winter - 0.1 * spring };
		this._wake.emissiveColor.set(1 - 0.88 * share, 1 - 0.76 * share, 1 - 0.68 * share);
	}

	public update(dt: number, sim: Simulation, height: number, focusX: number, focusZ: number): void {
		const step = this._still ? 0 : dt / 1000;
		this._time += step;
		this._wind.time = this._time;
		this._lookIn -= dt;
		if (this._lookIn <= 0) {
			this._lookIn = 500;
			for (const track of this._tracks) {
				const [a, b] = track.ends.map((id) => sim.provinces[id]);
				const war = a.controller >= 0 && b.controller >= 0 && a.controller !== b.controller && sim.hostile(a.controller, b.controller);
				track.wanted = war || a.siege || b.siege ? 0 : 1;
			}
		}
		for (const track of this._tracks) track.open += (track.wanted - track.open) * Math.min(1, dt * 0.002);

		if (this._sun?.direction.y) {
			const { x, y, z } = this._sun.direction;
			this._slant = { x: x / -y, z: z / -y };
			// at dusk nothing throws a clear shadow
			this._shade.alpha = Math.min(1, (this._sun.intensity * -y) / 0.9);
		}

		const crowds = this._crowds;
		for (const crowd of crowds) crowd.begin();
		// drawn larger from high up, like the armies, but always smaller than them
		const grown = Math.max(1, Math.min(2.4, height / 3000));

		const shipSize = near(height, 9000, 12000) * grown * 1.2;
		const cartSize = near(height, 4600, 6200) * grown * 0.9 * trueSize(height);
		this._travel(this._ships, this._share.ships, shipSize, SHIP_SPEED * this._pace.sea, step, 16, (x, z, yaw, size, { sway, kind, stay, track, gone }) => {
			// rolls, and nods into the swell; close up it follows the water under its bow and stern
			const [ax, az] = [Math.sin(yaw) * 22 * size, Math.cos(yaw) * 22 * size];
			const [bow, stern] = [swell.lift(x + ax, z + az), swell.lift(x - ax, z - az)];
			const afloat = GROUND + (bow + stern) / 2;
			this._shipCrowds[kind].add(x, afloat + Math.sin(this._time * 1.3 + sway) * 0.9 * size * (1 - swell.share * 0.7), z, yaw, size, Math.sin(this._time * 0.9 + sway) * 0.05, Math.sin(this._time * 1.3 + sway + 1.2) * 0.025 * (1 - swell.share * 0.6) - Math.atan2(bow - stern, 44 * size));
			this._shadowCrowd.add(x + this._slant.x * 26 * size, afloat + 0.5, z + this._slant.z * 26 * size, yaw, size * 1.5);
			if (!stay) {
				this._wakeCrowd.add(x, afloat + 0.6, z, yaw, size);
				return;
			}
			// at anchor: a lighter rows the cargo to the pier and comes back for more
			const pier = track.piers[gone === 0 ? 0 : 1];
			if (!pier) return;
			const trip = (STAY - stay) / (STAY / 2);
			const phase = trip % 1;
			const out = Math.max(0, Math.min(1, phase < 0.5 ? phase * 2.3 - 0.08 : (1 - phase) * 2.3 - 0.08));
			const [fx, fz] = [x + Math.cos(yaw) * 20 * size, z - Math.sin(yaw) * 20 * size];
			const [bx, bz] = [fx + (pier.x - fx) * out, fz + (pier.z - fz) * out];
			if (landHeight(bx, bz) < 0.5) this._lighterCrowd.add(bx, GROUND + swell.lift(bx, bz) + Math.sin(this._time * 1.7) * 0.4, bz, Math.atan2(pier.x - fx, pier.z - fz) + (phase < 0.5 ? 0 : Math.PI), size * 0.9, Math.sin(this._time * 1.4 + sway) * 0.04);
		});
		for (const { x, z, yaw, size, escorts } of this.fleets.slice(0, FLEETS)) {
			const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
			for (let i = 0; i <= Math.min(MOST_ESCORTS, escorts); i++) {
				// the flagship leads, the others follow on both sides
				const aside = i ? (i % 2 ? 1 : -1) * (i > 2 ? 14 : 44) * size : 0, behind = i ? (i > 2 ? 112 : 48 + i * 9) * size : 0;
				const [sx, sz] = [x + cos * aside - sin * behind, z - sin * aside - cos * behind];
				if (i && landHeight(sx, sz) > 0.5) continue;
				const y = GROUND + swell.lift(sx, sz), s = i ? size * 0.85 : size;
				if (i) this._shipCrowds[i % 2].add(sx, y + Math.sin(this._time * 1.3 + i * 2) * 0.9 * s, sz, yaw, s, Math.sin(this._time * 0.9 + i * 2) * 0.05);
				this._wakeCrowd.add(sx, y + 0.6, sz, yaw, s);
				this._shadowCrowd.add(sx + this._slant.x * 26 * s, y + 0.5, sz + this._slant.z * 26 * s, yaw, s * 1.5);
			}
		}
		this._lanterns.begin();
		// lit at dusk, and by day where snow lies
		const lantern = (who: Bearer, x: number, y: number, z: number, yaw: number, size: number, one: Traveller) => {
			const dark = Math.min(1, (this.sky?.darkAt(x) ?? 0) * 2.5), wanted = Math.max(dark, 0.75 * near(1 - (this.sky?.snowAt(x, z) ?? 0), 0.4, 0.8));
			one.lamp = one.lamp === undefined ? wanted : one.lamp + (wanted - one.lamp) * Math.min(1, step * 1.5);
			this._lanterns.add(who, x, y, z, yaw, size, one.lamp, dark, this._time, one.sway);
		};
		const onFoot = (crowd: Crowd, wide: number, who?: Bearer) => (x: number, z: number, yaw: number, size: number, one: Traveller) => {
			const y = GROUND + landHeight(x, z) + bridgeRise(x, z);
			// a little up and down with every step
			const foot = y - 2 + Math.abs(Math.sin(this._time * 5 + one.sway)) * 0.5 * size;
			crowd.add(x, foot, z, yaw, size);
			if (who) lantern(who, x, foot, z, yaw, size, one);
			this._shadowCrowd.add(x + 3 * size, y + 0.6, z + size, yaw, size * wide);
		};
		this._travel(this._riders, this._share.riders, cartSize, RIDER_SPEED * this._pace.land, step, 5, onFoot(this._riderCrowd, 0.6, "rider"));
		this._travel(this._pilgrims, this._share.pilgrims, cartSize, PILGRIM_SPEED * this._pace.land, step, 6, onFoot(this._pilgrimCrowd, 0.65));
		this._travel(this._carts, this._share.carts, cartSize, CART_SPEED * this._pace.land, step, 5, (x, z, yaw, size, one) => {
			const y = GROUND + landHeight(x, z) + bridgeRise(x, z);
			this._cartCrowd.add(x, y - 2, z, yaw, size);
			lantern("cart", x, y - 2, z, yaw, size, one);
			this._shadowCrowd.add(x + 5 * size, y + 0.6, z + 2 * size, yaw, size * 1.25);
		});
		if (!this._still) this._fly(step, near(height, 5200, 7000) * Math.max(0.2, Math.min(1.8, height < 1400 ? height / 1400 : height / 2800 + 0.5)), height, focusX, focusZ);
		this._lanterns.end();
		for (const crowd of crowds) crowd.end();
	}

	public dispose(): void {
		for (const crowd of this._crowds) crowd.dispose();
		this._lanterns.dispose();
		this._flagship.dispose();
		for (const material of this._materials) material.dispose();
	}

	/** Moves everyone along their route and back, keeping to the right. At the ends they shrink away, or wait where there is a pier.
	 *  Only a `share` of them is out; nobody turns back half way. */
	private _travel(who: Traveller[], share: number, size: number, speed: number, seconds: number, aside: number, draw: (x: number, z: number, yaw: number, size: number, one: Traveller) => void): void {
		for (const [i, one] of who.entries()) {
			const { track } = one;
			const out = (i * 0.618034) % 1 < share ? 1 : 0;
			one.out ??= out;
			if (one.stay > 0) one.stay = Math.max(0, one.stay - seconds);
			else {
				const before = one.gone;
				one.gone += speed * seconds;
				if (before < track.length && one.gone >= track.length && track.piers[1]) [one.gone, one.stay] = [track.length, STAY];
				else if (one.gone >= track.length * 2) [one.gone, one.stay] = track.piers[0] ? [0, STAY] : [one.gone % (track.length * 2), 0];
			}
			// a ship at anchor still lies as it came in, and swings round before it leaves
			const swing = one.stay > 0 ? 1 - Math.min(1, one.stay / 7) : 1;
			const back = one.gone > track.length || (one.gone === track.length && one.stay > 0) || (one.gone === track.length && !!track.piers[1]);
			const d = back ? track.length * 2 - one.gone : one.gone;
			// whether to travel on is settled at the end of a journey
			if (one.stay > 0 || d < 90 || track.length - d < 90) one.out += (out - one.out) * Math.min(1, seconds * 0.8);
			else if (one.out < 0.98 && out) one.out = Math.min(1, one.out + seconds * 0.4);
			const s = size * one.out * track.open * Math.min(1, track.piers[0] ? 1 : d / 70, track.piers[1] ? 1 : (track.length - d) / 70);
			if (s < 0.02) continue;
			// facing from a little behind to a little ahead rounds off the bends
			const bend = 45;
			const { x: x0, z: z0 } = along(track, d - bend);
			const { x: x1, z: z1 } = along(track, d + bend);
			const { x, z } = along(track, d);
			const yaw = Math.atan2(x1 - x0, z1 - z0) + (back ? Math.PI : 0) + Math.PI * (1 - swing);
			draw(x + Math.cos(yaw) * aside * size, z - Math.sin(yaw) * aside * size, yaw, s, one);
		}
	}

	private _fly(step: number, size: number, height: number, focusX: number, focusZ: number): void {
		if (size < 0.02) return;
		const reach = height * 2.4;
		// always well below the camera
		const level = Math.min(BIRD_HEIGHT, 70 + height * 0.19);
		for (const [i, flock] of this._flocks.entries()) {
			const dx = flock.x - focusX;
			const dz = flock.z - focusZ;
			if (!(Math.hypot(dx, dz) < reach * 1.15)) {
				// out of sight: come in again from another side
				if (i > 0 && i / FLOCKS >= this._share.flocks) {
					flock.x = 1e9; // gone south
					continue;
				}
				const side = Math.random() * Math.PI * 2;
				const first = flock.x === Infinity;
				const far = reach * (first ? Math.random() : 1.05);
				flock.x = focusX + Math.sin(side) * far;
				flock.z = focusZ + Math.cos(side) * far;
				flock.yaw = side + Math.PI + (Math.random() - 0.5);
			}
			flock.yaw += Math.sin(this._time * 0.13 + flock.phase) * 0.06 * step;
			flock.x += Math.sin(flock.yaw) * 125 * step;
			flock.z += Math.cos(flock.yaw) * 125 * step;
			const sin = Math.sin(flock.yaw);
			const cos = Math.cos(flock.yaw);
			for (let i = 0; i < FLOCK_SIZE; i++) {
				// a loose V: one leads, the others trail left and right
				const rank = Math.ceil(i / 2);
				const own = flock.phase + i * 1.7;
				const right = (i % 2 ? 1 : -1) * rank * 40 * size + Math.sin(this._time * 0.7 + own) * 7;
				const behind = rank * 36 * size + Math.sin(this._time * 0.5 + own * 2) * 8;
				const x = flock.x + cos * right - sin * behind;
				const z = flock.z - sin * right - cos * behind;
				const y = level + Math.sin(this._time * 0.8 + own) * 10;
				// a few wingbeats, then a glide: one runs into the other
				const effort = near(Math.sin(this._time * 0.6 + own), -0.1, 0.45);
				this._gull(x, y, z, flock.yaw + Math.sin(this._time * 0.5 + own) * 0.12, size, this._time * 8 + own, effort, Math.cos(this._time * 0.5 + own) * 0.22);
				const sx = x + this._slant.x * y;
				const sz = z + this._slant.z * y;
				this._shadowCrowd.add(sx, GROUND + 0.6 + landHeight(sx, sz), sz, flock.yaw + Math.PI / 2, size * 0.6);
			}
		}
	}

	/** Sets one gull: the inner wing beats from the shoulder, the outer one follows a little later from the wrist. */
	private _gull(x: number, y: number, z: number, yaw: number, size: number, beat: number, effort: number, bank: number): void {
		const [body, joint, wing] = this._parts;
		const lift = Math.sin(beat) * effort;
		Matrix.ComposeToRef(scratch.size.setAll(size), Quaternion.RotationYawPitchRollToRef(yaw, -0.05 * effort, bank, scratch.turn), scratch.place.set(x, y - lift * 1.6 * size, z), body);
		this._birdCrowds[0].addMatrix(body);
		const inner = 0.16 + lift * 0.62;
		// stretched on the way down, folded on the way up
		const outer = -0.2 + Math.sin(beat - 1.1) * effort * 0.6 - Math.max(0, Math.cos(beat)) * effort * 0.3;
		this._wingSides.forEach((side, i) => {
			const [sx, sy, sz] = SHOULDER;
			Matrix.ComposeToRef(scratch.size.setAll(1), Quaternion.RotationYawPitchRollToRef(0, 0, side * inner, scratch.turn), scratch.place.set(side * sx, sy, sz), joint);
			joint.multiplyToRef(body, wing);
			this._birdCrowds[1 + i * 2].addMatrix(wing);
			Matrix.ComposeToRef(scratch.size, Quaternion.RotationYawPitchRollToRef(side * 0.12, 0, side * outer, scratch.turn), scratch.place.set(side * (WRIST - 0.5), 0, 0), joint);
			joint.multiplyToRef(wing, joint);
			this._birdCrowds[2 + i * 2].addMatrix(joint);
		});
	}
}
