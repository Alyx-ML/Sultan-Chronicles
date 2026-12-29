import "@babylonjs/core/Meshes/thinInstanceMesh";

import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Material } from "@babylonjs/core/Materials/material";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { Color3 } from "@babylonjs/core/Maths/math.color";

import { worldData } from "../data/world-data";
import { GlowShape, glowMaterial } from "./daylight";
import { flagKey, flagPicture } from "./flags";
import { BURNT } from "./country";
import { ShinePlugin } from "./folk-shine";
import type { Detail } from "./graphics-settings";
import { Crowd } from "./map-traffic";
import { Footprints, Torches } from "./night-march";
import { POLE, company } from "./people-models";
import { LAND_Y, landHeight } from "./relief";
import { Rgb, Sculpt } from "./sculpt";
import type { Towns } from "./settlements";
import { MAP_SCALE, Simulation } from "./sim";
import { Smoke, SmokeSpot } from "./smoke";
import { FOLK_MATERIAL, folkMaterial, kitMaterial } from "./kit";
import { cannon, scaffold, tents, trench } from "./town-models";
import { WindPlugin } from "./wind";

/** What the player's and everyone else's decisions look like on the map: armies under their flags, battles, sieges and building sites. */

const FOOT = LAND_Y + 4;
/** Days until grass has grown over a battlefield. */
const HEALING = 60;
const SCARS = 24;
const FLAG_W = 30;
const FLAG_H = 22;

/** Makes the men of a marching column step, each to his own beat, which their model keeps in the alpha of its colours. */
class MarchPlugin extends MaterialPluginBase {
	public time = 0;

	public constructor(material: Material) {
		super(material, "March", 210);
		this._enable(true);
	}

	public override getClassName(): string {
		return "MarchPlugin";
	}

	public override isCompatible(language: ShaderLanguage): boolean {
		return language === 0; // GLSL, see seasons.ts
	}

	public override getUniforms() {
		return { ubo: [{ name: "scBeat", size: 1, type: "float" }], vertex: "uniform float scBeat;" };
	}

	public override bindForSubMesh(buffer: UniformBuffer): void {
		buffer.updateFloat("scBeat", this.time);
	}

	public override getCustomCode(shader: string): { [point: string]: string } | null {
		if (shader !== "vertex") return null;
		return {
			CUSTOM_VERTEX_UPDATE_POSITION: `
#ifdef VERTEXCOLOR
	if (color.a < 0.99) {
		float beat = scBeat * 6.5 + color.a * 9.0;
		positionUpdated.y += abs(sin(beat)) * 1.1;
		positionUpdated.x += sin(beat) * 0.03 * positionUpdated.y;
	}
#endif`,
		};
	}
}

/** An army as it stands on the map this frame. */
export interface Post {
	id: number;
	realm: number;
	x: number;
	y: number;
	z: number;
	yaw: number;
	scale: number;
	marching: boolean;
	/** At sea the flag flies from the mainmast. */
	afloat: boolean;
	shown: boolean;
}

/** What the sky does to the armies: see Atmosphere. */
export interface Sky {
	/** Time of the game in hours, with the part of the current one. */
	hours: number;
	dark: number;
	/** 0..1 */
	winter: number;
	snowAt: (x: number, z: number) => number;
}

interface Colours {
	crowd: Crowd;
	mesh: Mesh;
	material: StandardMaterial;
	key: string;
}

interface Scar {
	mesh: Mesh;
	x: number;
	z: number;
	/** How far around the fields were burnt; 0 after a battle. */
	fields: number;
	/** Hour of the game in which it was burnt. */
	since: number;
}

interface Gun {
	x: number;
	y: number;
	z: number;
	yaw: number;
	size: number;
	seed: number;
}

const fract = (v: number) => v - Math.floor(v);
/** The same number for the same place in every game. */
const chance = (a: number, b = 0) => fract(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453);

export class Campaign {
	private _march: MarchPlugin;
	private _winds: WindPlugin[] = [];
	private _materials: Material[] = [];
	private _colours: Colours[];
	private _torches: Torches;
	private _prints: Footprints;
	private _volleys: Smoke;
	private _burning: Smoke;
	private _flash: Mesh;
	private _flashCrowd: Crowd;
	private _flames: Crowd;
	private _glow: ShaderMaterial;
	private _fire: ShaderMaterial;
	private _tents: Crowd;
	private _trenches: Crowd;
	private _guns: Crowd;
	private _sites: Crowd;
	private _scarMaterial: StandardMaterial;
	private _scars: Scar[] = [];
	private _battles = new Set<number>();
	private _sieges = new Set<number>();
	private _plots = new Map<number, { x: number; z: number }>();
	/** Place, reach and freshness of the fields that sieges have burnt, for the ground of the country. */
	public readonly burnt: number[] = new Array(BURNT * 4).fill(0);
	private _time = 0;
	private _hour = 0;
	private _sim: Simulation | null = null;
	private _low = false;
	private _still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

	/** To be made before the seasons change the materials and before the models are shaded, and followed by muster(). */
	public constructor(private _scene: Scene, private _towns: Towns) {
		// armies keep their realm's colour whatever the weather; the name lets them cast shadows
		const standing = folkMaterial(_scene).clone(FOLK_MATERIAL), marching = folkMaterial(_scene).clone(FOLK_MATERIAL);
		for (const material of [standing, marching]) {
			material.backFaceCulling = false;
			material.twoSidedLighting = false;
		}
		this._march = new MarchPlugin(marching);
		for (const material of [standing, marching]) new ShinePlugin(material);
		this._materials.push(standing, marching);

		this._colours = worldData.realms.map((realm) => {
			const material = new StandardMaterial(`ArmyFlag_${realm.id}`, _scene);
			material.disableLighting = true;
			material.emissiveColor = new Color3(1, 1, 1);
			material.backFaceCulling = false;
			material.disableDepthWrite = true;
			this._winds.push(new WindPlugin(material, FLAG_W - 1));
			// hangs from its upper edge
			const mesh = new Mesh(`ArmyFlag_${realm.id}`, _scene);
			const data = new VertexData();
			const [positions, uvs, indices]: number[][] = [[], [], []];
			for (let i = 0; i <= 18; i++) for (const v of [0, 1]) {
				positions.push(-1 + (i / 18) * FLAG_W, -v * FLAG_H, 0);
				uvs.push(i / 18, 1 - v);
				if (i && v) indices.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2, i * 2 + 1, i * 2 - 1);
			}
			Object.assign(data, { positions, uvs, indices, normals: positions.map((_, i) => (i % 3 === 1 ? 1 : 0)) });
			data.applyToMesh(mesh);
			mesh.material = material;
			mesh.isPickable = false;
			mesh.alwaysSelectAsActiveMesh = true;
			mesh.alphaIndex = 1004; // over the sheet and the smoke
			return { mesh, material, key: "", crowd: new Crowd(mesh, 200) };
		});

		this._volleys = new Smoke("BattleSmoke", _scene, 400, { rise: 44, size: 46, rate: 0.16, young: [0.95, 0.94, 0.9], old: [0.76, 0.76, 0.76], density: 0.62, wind: [55, 24], puffs: 6 });
		this._burning = new Smoke("BurningSmoke", _scene, 120, { rise: 170, size: 48, rate: 0.12, young: [0.16, 0.14, 0.13], old: [0.42, 0.41, 0.41], density: 0.62, wind: [80, 34], puffs: 9 });
		this._glow = glowMaterial("SultanMuzzles", _scene);
		this._fire = glowMaterial("SultanBurning", _scene);
		const flash = new GlowShape().disc([1, 0.72, 0.34], [0, 1, 0], 34, 0.7);
		for (let k = 0; k < 3; k++) {
			const [cos, sin] = [Math.cos(k * 1.047), Math.sin(k * 1.047)];
			flash.fan([1, 0.86, 0.5], [[0, 5, 4], [-2.6 * cos, 5 - 2.6 * sin, 5], [0, 5, 24], [2.6 * cos, 5 + 2.6 * sin, 5]], [1, 0.7, 0, 0.7]);
		}
		this._flash = flash.build("CannonFlashes", _scene, this._glow);
		this._flash.alphaIndex = 1011;
		this._flashCrowd = new Crowd(this._flash, 200);
		const flame = new GlowShape().disc([1, 0.5, 0.18], [0, 2, 0], 46, 0.5);
		for (let k = 0; k < 3; k++) {
			const [cos, sin] = [Math.cos(k * 1.047), Math.sin(k * 1.047)];
			for (const [hue, size] of [[[1, 0.36, 0.08], 1], [[1, 0.76, 0.3], 0.6]] as [Rgb, number][]) {
				const outline = [[-6, 0], [-7, 7], [-3, 15], [0.6, 25], [3, 14], [6.5, 7], [6, 0]];
				flame.fan(hue, [[0, 4, 0], ...outline.map(([a, y]) => [a * cos * size, y * size, a * sin * size])], [0.9, 0.4, 0.4, 0.3, 0, 0.3, 0.4, 0.4]);
			}
		}
		const flames = flame.build("BurningHouses", _scene, this._fire);
		flames.alphaIndex = 1012;
		this._flames = new Crowd(flames, 120);
		this._fire.setFloat("strength", 0.85);
		this._glow.setFloat("strength", 0.9);

		this._torches = new Torches(_scene);
		this._prints = new Footprints(_scene);
		this._tents = new Crowd(tents().build("SiegeTents", _scene, kitMaterial(_scene)), 300);
		this._trenches = new Crowd(trench().build("SiegeTrenches", _scene, kitMaterial(_scene)), 400);
		const gun = new Sculpt(true);
		cannon(gun);
		this._guns = new Crowd(gun.build("SiegeGuns", _scene, kitMaterial(_scene)), 200);
		this._sites = new Crowd(scaffold().build("BuildingSites", _scene, kitMaterial(_scene)), 170);

		const scorched = new StandardMaterial("SC_Scorched", _scene);
		scorched.disableLighting = true;
		scorched.emissiveColor = Color3.White();
		scorched.backFaceCulling = false;
		scorched.disableDepthWrite = true;
		this._scarMaterial = scorched;
		this._materials.push(scorched);
	}

	/** Makes the soldiers of every realm, one after another, before the seasons change the materials. */
	public *muster(): Generator<void> {
		const [standing, marching] = this._materials;
		for (const realm of worldData.realms) {
			const line = this._scene.getMeshByName(`Army_${realm.id}`) as Mesh | null;
			if (!line) continue;
			const cloth = Color3.FromHexString(realm.color).asArray() as Rgb;
			yield;
			company(cloth, false).pour(line);
			line.material = standing;
			yield;
			const column = company(cloth, true).pour(new Mesh(`ArmyColumn_${realm.id}`, this._scene));
			column.material = marching;
			column.parent = line.parent;
			column.position.copyFrom(line.position);
			column.isPickable = false;
			for (const mesh of [line, column]) mesh.hasVertexAlpha = false;
		}
	}

	public setDetail(detail: Detail): void {
		this._low = detail === "Low";
	}

	/** `flowing` is false while the game is paused: columns then stand still, but smoke still drifts. */
	public update(dt: number, sim: Simulation, posts: Post[], height: number, flowing: boolean, sky: Sky): void {
		const step = this._still ? 0 : dt / 1000;
		this._time += step;
		if (flowing) this._march.time += step;
		for (const wind of this._winds) wind.time = this._time;
		if (sim !== this._sim || sim.hour < this._hour) this._forget(sim);
		this._hour = sim.hour;

		this._fly(sim, posts);
		this._torches.update(this._time, posts, sky.dark, sky.winter);
		this._prints.update(sky.hours, posts, height, sky.snowAt);
		const grown = Math.max(1, Math.min(4.2, height / 2600));
		const close = Math.max(0, Math.min(1, (13000 - height) / 3000));
		const volleys: SmokeSpot[] = [], burning: SmokeSpot[] = [];
		const guns: Gun[] = [];
		for (const crowd of [this._flashCrowd, this._flames, this._tents, this._trenches, this._guns, this._sites]) crowd.begin();

		for (const id of sim.battles) this._fight(id, sim, grown, volleys, guns);
		for (const p of sim.provinces) {
			if (p.siege) this._besiege(p.id, p.siege.progress / Math.max(1, p.siege.needed), Math.min(1.8, grown), volleys, burning, guns);
			const work = p.queue.find((q) => q.kind !== "regiment");
			if (work && height < 9000) {
				let plot = this._plots.get(p.id);
				if (!plot) this._plots.set(p.id, (plot = this._towns.plot(p.id)));
				this._sites.add(plot.x, FOOT + landHeight(plot.x, plot.z), plot.z, 0.35, 1.25 * Math.min(1.4, grown));
			} else if (!work) this._plots.delete(p.id);
		}
		if (!this._still) for (const gun of guns) {
			// every gun in its own time, seconds apart
			const every = 3.4 + gun.seed * 3;
			const t = fract(this._time / every + gun.seed * 7) * every;
			if (t < 0.16) this._flashCrowd.add(gun.x, gun.y, gun.z, gun.yaw, gun.size * (1 - t * 3));
		}
		for (const crowd of [this._flashCrowd, this._flames, this._tents, this._trenches, this._guns, this._sites]) crowd.end();
		// burnt fields smoke for some days
		for (const s of this._scars) if (s.fields && sim.hour - s.since < 24 * 6) for (let i = 0; i < 5; i++) {
			const a = chance(s.x, i) * 6.28, r = s.fields * (0.35 + 0.5 * chance(i, s.z)), [x, z] = [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r];
			if (landHeight(x, z) > 0.8) burning.push({ x, y: FOOT + landHeight(x, z), z, power: 0.5, seed: chance(i + 7, s.x) });
		}
		this._volleys.set(volleys);
		this._burning.set(burning);
		this._volleys.update(this._time, height, close * (this._low ? 0.8 : 1));
		this._burning.update(this._time, height, close);

		// where the fighting is over the ground stays burnt for a while
		const fought = new Set(sim.battles), held = new Set(sim.provinces.filter((p) => p.siege).map((p) => p.id));
		for (const id of this._battles) if (!fought.has(id)) this._scorch(this._field(id).x, this._field(id).z, 150);
		for (const id of this._sieges) if (!held.has(id)) {
			const { x, z, reach } = this._towns.seat(id);
			this._scorch(x + 20, z - reach - 55, 85, reach + 420);
		}
		this._battles = fought;
		this._sieges = held;
		this._scars = this._scars.filter((scar) => {
			const age = (sim.hour - scar.since) / 24 / HEALING;
			if (age >= 1) scar.mesh.dispose();
			else scar.mesh.visibility = Math.pow(1 - age, 0.8);
			return age < 1;
		});
		this.burnt.fill(0);
		this._scars.filter((s) => s.fields).slice(-BURNT).forEach((s, i) => this.burnt.splice(i * 4, 4, s.x, s.z, s.fields, Math.max(0, 1 - (sim.hour - s.since) / 24 / HEALING)));
	}

	public dispose(): void {
		this._forget(null);
		for (const crowd of [this._flashCrowd, this._flames, this._tents, this._trenches, this._guns, this._sites, ...this._colours.map((c) => c.crowd)]) crowd.dispose();
		for (const { material } of this._colours) material.dispose(false, true);
		for (const thing of [this._torches, this._prints, this._volleys, this._burning, this._glow, this._fire, ...this._materials]) thing.dispose();
	}

	/** Another game has begun. */
	private _forget(sim: Simulation | null): void {
		this._sim = sim;
		this._prints.clear();
		this._battles.clear();
		this._sieges.clear();
		this._plots.clear();
		for (const scar of this._scars) scar.mesh.dispose();
		this._scars = [];
	}

	private _field(province: number): { x: number; z: number } {
		const { lx, ly } = worldData.provinces[province];
		return { x: (lx - worldData.width / 2) * MAP_SCALE, z: (worldData.height / 2 - ly) * MAP_SCALE };
	}

	/** Every army carries the flag of its realm. */
	private _fly(sim: Simulation, posts: Post[]): void {
		this._colours.forEach((colours, id) => {
			const realm = sim.realms[id];
			const key = realm ? flagKey(realm) : "";
			if (realm && key !== colours.key) {
				colours.key = key;
				void flagPicture(realm).then((url) => {
					if (colours.key !== key) return;
					colours.material.diffuseTexture?.dispose();
					const picture = new Texture(url, this._scene, false, true);
					picture.hasAlpha = true;
					colours.material.diffuseTexture = picture;
					colours.material.useAlphaFromDiffuseTexture = true;
				}).catch((error) => console.error("Campaign: no flag for the armies.", error));
			}
			colours.crowd.begin();
			if (colours.material.diffuseTexture) for (const post of posts) {
				if (post.realm !== id || !post.shown) continue;
				if (post.afloat) {
					colours.crowd.add(post.x, post.y + 84 * post.scale, post.z, 0.05 * Math.sin(this._time * 1.7 + post.x), post.scale, 0.03 * Math.sin(this._time * 2.3 + post.z), 0.5);
					continue;
				}
				const [x, , z] = post.marching ? POLE.column : POLE.line;
				const foot = z + 2;
				const [sin, cos] = [Math.sin(post.yaw), Math.cos(post.yaw)];
				// faces the player and leans back a little, so that it reads from above
				colours.crowd.add(post.x + (x * cos + foot * sin) * post.scale, post.y + (POLE.top - 0.5) * post.scale, post.z + (foot * cos - x * sin) * post.scale, 0.05 * Math.sin(this._time * 1.7 + post.x), post.scale, 0.03 * Math.sin(this._time * 2.3 + post.z), 0.5);
			}
			colours.crowd.end();
		});
	}

	/** Banks of musket smoke between the lines, and guns on both wings. */
	private _fight(id: number, sim: Simulation, grown: number, volleys: SmokeSpot[], guns: Gun[]): void {
		const { x, z } = this._field(id);
		const here = Math.max(2, sim.armies.filter((a) => a.province === id && a.inBattle).length);
		const wide = 95 * (here - 1) * grown;
		const n = this._low ? 6 : 14;
		for (let i = 0; i < n; i++) {
			const px = x + wide * chance(id, i) + (chance(i, id) - 0.5) * 50 * grown;
			const pz = z + (chance(id + 5, i) - 0.5) * 105 * grown;
			volleys.push({ x: px, y: FOOT + 9 * grown + landHeight(px, pz), z: pz, power: 0.62 * grown, seed: chance(i + 3, id) });
		}
		for (let i = 0; i < 6; i++) {
			const px = x + wide * (i % 2) + (i % 2 ? 1 : -1) * (18 + 30 * chance(i, id)) * grown;
			const pz = z + (chance(id, i + 20) - 0.5) * 90 * grown;
			guns.push({ x: px, y: FOOT + 5 * grown + landHeight(px, pz), z: pz, yaw: i % 2 ? -Math.PI / 2 : Math.PI / 2, size: 0.8 * grown, seed: chance(id + i, 9) });
		}
	}

	/** Trenches and batteries around the place, tents behind them, and more fires inside as the walls give way. */
	private _besiege(id: number, progress: number, grown: number, volleys: SmokeSpot[], burning: SmokeSpot[], guns: Gun[]): void {
		const { x, z, reach } = this._towns.seat(id);
		const ring = reach + 34 + 14 * grown;
		const parts = Math.max(9, Math.round((ring * Math.PI * 2) / (54 * grown)));
		const dry = (px: number, pz: number) => landHeight(px, pz) > 0.8;
		for (let i = 0; i < parts; i++) {
			const a = ((i + 0.5) / parts) * Math.PI * 2;
			const [sin, cos] = [Math.sin(a), Math.cos(a)];
			const at = (r: number) => [x + sin * r, z + cos * r];
			const [tx, tz] = at(ring);
			if (!dry(tx, tz)) continue;
			this._trenches.add(tx, FOOT + 3 + landHeight(tx, tz), tz, a + Math.PI, grown);
			if (i % 3 === 0) {
				const [gx, gz] = at(ring + 13 * grown);
				const y = FOOT + 3 + landHeight(gx, gz);
				this._guns.add(gx, y, gz, a + Math.PI, 1.25 * grown);
				guns.push({ x: gx - sin * 8 * grown, y: y + 1, z: gz - cos * 8 * grown, yaw: a + Math.PI, size: 0.85 * grown, seed: chance(id, i) });
				volleys.push({ x: gx - sin * 12 * grown, y: y + 5, z: gz - cos * 12 * grown, power: 0.42 * grown, seed: chance(id + 1, i) });
			} else {
				const [cx, cz] = at(ring + (34 + 14 * chance(i, id)) * grown);
				if (dry(cx, cz)) this._tents.add(cx, FOOT + 3 + landHeight(cx, cz), cz, chance(id, i) * 0.8 - 0.4, grown);
			}
		}
		const fires = 1 + Math.round(Math.min(1, progress) * 4);
		for (let i = 0; i < fires; i++) {
			const [a, r] = [chance(id, i + 40) * 6.28, reach * (0.25 + 0.5 * chance(i, id + 40))];
			const [fx, fz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
			const y = FOOT + 14 + landHeight(fx, fz);
			const flicker = 1 + 0.12 * Math.sin(this._time * 7 + i * 5) + 0.08 * Math.sin(this._time * 12 + i);
			this._flames.add(fx, y, fz, i * 1.3, 0.9 * flicker, 0.06 * Math.sin(this._time * 3 + i));
			burning.push({ x: fx, y: y + 9, z: fz, power: 0.8, seed: chance(i, id) });
		}
	}

	/** Burnt and trampled ground that follows the slopes. */
	private _scorch(x: number, z: number, reach: number, fields = 0): void {
		if (this._scars.length >= SCARS) this._scars.shift()!.mesh.dispose();
		const [rings, sides] = [9, 30];
		const [positions, colors, indices]: number[][] = [[], [], []];
		for (let r = 0; r <= rings; r++) for (let i = 0; i <= sides; i++) {
			const k = i % sides;
			const a = (k / sides) * Math.PI * 2;
			const t = r / rings;
			const far = reach * t * (0.78 + 0.16 * Math.sin(a * 3 + x) + 0.1 * Math.sin(a * 7 + z));
			const [px, pz] = [Math.cos(a) * far, Math.sin(a) * far * 0.8];
			const land = landHeight(x + px, z + pz);
			positions.push(px, land + 19, pz);
			const patch = chance(r * 3.1 + x, k);
			const ash = patch > 0.86 ? 0.34 : 0.1 + patch * 0.1;
			colors.push(ash * 1.12, ash * 0.92, ash * 0.76, land < 0.5 || r === rings ? 0 : (0.44 + 0.4 * chance(k, r + z)) * Math.min(1, (1 - t) * 2.4));
			if (r && i) {
				const at = r * (sides + 1) + i;
				indices.push(at, at - 1, at - sides - 1, at - 1, at - sides - 2, at - sides - 1);
			}
		}
		const mesh = new Mesh("Scorched", this._scene);
		const data = new VertexData();
		Object.assign(data, { positions, colors, indices, normals: positions.map((_, i) => (i % 3 === 1 ? 1 : 0)) });
		data.applyToMesh(mesh);
		mesh.position.set(x, 0, z);
		mesh.hasVertexAlpha = true;
		mesh.material = this._scarMaterial;
		mesh.isPickable = false;
		mesh.alphaIndex = 1001; // on the ground, over the sheet
		this._scars.push({ mesh, x, z, fields, since: this._hour });
	}
}
