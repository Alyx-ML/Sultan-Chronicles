import "@babylonjs/core/Meshes/thinInstanceMesh";

import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Material } from "@babylonjs/core/Materials/material";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Effect } from "@babylonjs/core/Materials/effect";
import { Matrix, Quaternion, Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";

import { BRIDGES, FIELDS, INNS, RIVERS, ROAD_LINES, TRACKS, VILLAGES, WATERMILLS, WINDMILLS } from "../data/countryside-data";
import { worldData } from "../data/world-data";
import type { Detail } from "./graphics-settings";
import { HALF_H, HALF_W, LAND_Y, landHeight, layOver } from "./relief";
import { Point, Rgb, Sculpt, lerp } from "./sculpt";
import type { LitGroup } from "./settlements";
import { MAP_SCALE } from "./sim";
import { WEATHER_GLSL } from "./seasons";
import { GROUND_GLSL, GROUND_SAMPLERS, SNOW_GLSL, bindGround, groundDetail } from "./ground";
import { cloudSun } from "./sun";
import { Fades } from "./fades";
import { kitMaterial } from "./kit";
import { BLOSSOM, foliage, hedge, plant, sapling } from "./foliage";
import { Model, SAILS, WHEEL, bridge, inn, sails, village, watermill, wheel, windmill } from "./town-models";
import { dice } from "./trees";

/**
 * The land between the cities: fields, rivers, winding roads and the buildings along them. Where everything lies is
 * worked out by tools/atlas/countryside.py. It is scenery only; the rules never look at it.
 */

const FOOT = LAND_Y + 4;
/** Above the tints of the realms (14) and below the borders (17). */
const GROUND = 15;
/** Side of the squares in which hedges and orchards are drawn. */
const SQUARE = 1800;
const ORCHARD = 5;
/** So many burnt places are shown at once. */
export const BURNT = 8;
const ROW = 16;

const worldX = (x: number) => (x - worldData.width / 2) * MAP_SCALE;
const worldZ = (y: number) => (worldData.height / 2 - y) * MAP_SCALE;

Effect.ShadersStore["sultanCountryVertexShader"] = `
precision highp float;
attribute vec3 position;
attribute vec4 color; // kind, a number of its own, and the size of a field or the way to the side of a road
attribute vec2 uv;
uniform mat4 viewProjection;
uniform float widen;
varying vec4 vWhat;
varying vec2 vUv;
varying vec2 vPlace;
void main(void) {
	vWhat = color;
	vUv = uv;
	vec3 p = position;
	if (color.x > 10.5) p.xz += color.zw * widen;
	vPlace = p.xz;
	gl_Position = viewProjection * vec4(p, 1.0);
}`;

Effect.ShadersStore["sultanCountryFragmentShader"] = `
precision highp float;
varying vec4 vWhat;
varying vec2 vUv;
varying vec2 vPlace;
uniform vec4 season; // spring, summer, autumn, winter
#define scSeason season
uniform float time;
uniform float shown; // how strongly the fields cover the realm's colour
uniform float fine;
uniform float scStep;
uniform vec2 halfSize;
uniform sampler2D scClimate;
#define scTime time
#define scHalf halfSize
uniform vec4 scSun;
uniform vec4 burnt[${BURNT}];
${WEATHER_GLSL}
${GROUND_GLSL}
${SNOW_GLSL}
float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the colour of a crop on this day; between the seasons it is plain green
vec3 crop(vec3 spring, vec3 summer, vec3 autumn, vec3 winter) {
	vec3 green = vec3(0.45, 0.54, 0.22);
	return (green * 0.08 + spring * season.x + summer * season.y + autumn * season.z + winter * season.w) / (0.08 + season.x + season.y + season.z + season.w);
}
void main(void) {
	float pixel = max(length(dFdx(vPlace)), length(dFdy(vPlace)));
	float rough = noise(vPlace / 34.0) * 0.6 + noise(vPlace / 9.0) * 0.4;
	float kind = floor(vWhat.x + 0.5);
	vec3 color;
	float alpha;
	// the bare land here, and the grain of its soil and grass around 1, read before any branch
	vec3 land = scGround(vPlace, halfSize, season, fine).rgb * 1.23;
	vec3 soil = texture2D(scTiles, vec3(vPlace / 62.0, 5.0)).rgb;
	vec3 blades = texture2D(scTiles, vec3(vPlace.yx / 58.0, 0.0)).rgb;
	float clods = dot(soil, vec3(0.333)) / 0.376;
	float tufts = dot(blades, vec3(0.333)) / 0.288;
	float snow = scSnow(vPlace), wet = scWet(vPlace) * (1.0 - snow);
	float trodden = snow;
	vec3 snowy = snow > 0.0 ? scSnowfield(vPlace, fine, snow) : vec3(0.0);
	if (kind > 5.5) snow = trodden;
	float lies = 0.94; // how much of the snow stays
	if (kind < 5.5) {
		vec2 size = vWhat.zw;
		vec2 at = vUv * size;
		// nobody ploughs a straight line: the sides and the furrows bend
		vec2 sway = vec2(noise(vPlace / 95.0 + 3.0), noise(vPlace / 95.0 + 17.0)) - 0.5;
		at += sway * 22.0;
		float edge = min(min(vUv.x, 1.0 - vUv.x) * size.x, min(vUv.y, 1.0 - vUv.y) * size.y) - abs(sway.x) * 16.0 - abs(sway.y) * 10.0;
		float close = (1.0 - smoothstep(1.6, 4.5, pixel)) * fine;
		float turn = at.y * 1.05 + rough * 0.8;
		float furrow = (0.5 + 0.5 * sin(turn)) * close + 0.5 * (1.0 - close);
		// the ridges are lit from one side, and crops stand in rows upon them
		float lit = cos(turn) * close;
		float rows = smoothstep(0.35, 0.75, furrow + (tufts - 1.0) * 0.5 + (rough - 0.5) * 0.5);
		if (kind < 0.5) {
			// wheat: gold in summer, with the wind running through it
			color = crop(vec3(0.42, 0.60, 0.20), vec3(0.93, 0.73, 0.25), vec3(0.74, 0.61, 0.36), vec3(0.34, 0.42, 0.17));
			// sown in autumn: green rows over dark earth until spring
			color = mix(color, mix(soil * 1.25, color, rows), clamp(season.w + season.z * 0.4 - season.x * 0.5, 0.0, 1.0));
			float gust = noise(vPlace / 60.0 - vec2(time * 0.5, time * 0.22));
			color *= 0.88 + 0.16 * furrow + (gust - 0.5) * 0.22 * (season.x + season.y);
		} else if (kind < 1.5) {
			color = crop(vec3(0.52, 0.64, 0.27), vec3(0.86, 0.76, 0.42), vec3(0.64, 0.52, 0.32), vec3(0.60, 0.51, 0.31));
			// stubble until it is ploughed for the spring
			color = mix(color, mix(soil * 1.3, color, rows * 0.85), season.w);
			color *= 0.86 + 0.22 * furrow;
		} else if (kind < 2.5) {
			// fallow: ploughed earth
			color = crop(vec3(0.44, 0.31, 0.20), vec3(0.52, 0.42, 0.25), vec3(0.40, 0.28, 0.18), vec3(0.36, 0.28, 0.20)) * (0.74 + 0.40 * furrow) * (1.0 + 0.24 * lit);
			// weeds creep back in patches
			color = mix(color, land * 0.95, smoothstep(0.55, 0.72, noise(vPlace / 21.0 + vWhat.y * 5.0) * 0.7 + rough * 0.3) * 0.75);
		} else if (kind < 3.5) {
			// meadow, with flowers in spring
			color = crop(vec3(0.42, 0.62, 0.22), vec3(0.62, 0.62, 0.27), vec3(0.54, 0.52, 0.25), vec3(0.44, 0.46, 0.28)) * (0.86 + 0.26 * rough);
			vec2 cell = floor(vPlace / 5.0);
			float flower = step(0.90, hash(cell)) * (1.0 - smoothstep(0.8, 1.6, length(fract(vPlace / 5.0) * 5.0 - 2.5))) * close;
			color = mix(color, hash(cell + 7.0) < 0.5 ? vec3(0.97, 0.90, 0.45) : vec3(0.95, 0.93, 0.95), flower * season.x);
		} else if (kind < 4.5) {
			// earth between the vines
			color = crop(vec3(0.52, 0.46, 0.27), vec3(0.56, 0.49, 0.27), vec3(0.56, 0.42, 0.24), vec3(0.44, 0.36, 0.25)) * (0.9 + 0.2 * rough);
			float vine = smoothstep(0.25, 0.75, 0.5 + 0.5 * cos(at.y * 0.6283)) * (1.0 - fine);
			color = mix(color, crop(vec3(0.36, 0.52, 0.20), vec3(0.30, 0.46, 0.18), vec3(0.66, 0.34, 0.15), vec3(0.36, 0.28, 0.19)), vine * 0.7);
		} else {
			color = crop(vec3(0.44, 0.60, 0.25), vec3(0.50, 0.57, 0.25), vec3(0.54, 0.48, 0.24), vec3(0.42, 0.42, 0.27)) * (0.88 + 0.2 * rough);
			float shadow = 1.0 - smoothstep(3.0, 8.0, length(fract(at / 16.0) * 16.0 - 8.0));
			color *= 1.0 - shadow * 0.38;
		}
		if (kind < 1.5) color *= 1.0 + 0.10 * lit;
		color *= 0.90 + 0.20 * vWhat.y;
		// real earth and blades instead of a flat tone, thinner where the ground is poor
		float bare = kind > 1.5 && kind < 2.5 ? 1.0 : 0.25 + 0.5 * season.w;
		color *= mix(tufts, clods, bare) * 0.85 + 0.15;
		color = mix(color, soil * 1.5, bare * 0.45);
		color = mix(dot(color, vec3(0.30, 0.55, 0.15)) * vec3(1.02, 1.0, 0.92), color, 0.80);
		color = mix(color, land, 0.16 + 0.30 * smoothstep(0.45, 0.85, noise(vPlace / 75.0 + vWhat.y * 9.0)));
		// burnt by an army: field by field, with ash lying in drifts, until weeds and corn come back in patches
		float fire = 0.0;
		for (int i = 0; i < ${BURNT}; i++) {
			if (burnt[i].w <= 0.0) continue;
			float far = length(vPlace - burnt[i].xy) / burnt[i].z + (fract(vWhat.y * 37.0) - 0.5) * 0.6;
			fire = max(fire, burnt[i].w * (1.0 - smoothstep(0.8, 1.0, far)));
		}
		if (fire > 0.0) {
			float left = smoothstep(0.0, 0.3, fire * 1.3 - noise(vPlace / 48.0) * 0.55 - rough * 0.3);
			float ash = smoothstep(0.52, 0.78, noise(vPlace / 27.0 + 9.0) * 0.6 + rough * 0.4);
			color = mix(color, mix(vec3(0.085, 0.072, 0.062), vec3(0.34, 0.32, 0.30), ash * 0.75) * (0.7 + 0.45 * furrow) * clods, left * 0.94);
		}
		// ploughed up to an uneven, overgrown edge
		float ragged = edge + (rough - 0.5) * 12.0 + (tufts - 1.0) * 4.0;
		color = mix(land * 0.80, color, smoothstep(2.5, 6.5, ragged));
		alpha = shown * smoothstep(0.0, 6.0, ragged);
		// furrows show through the snow, and hold the rain
		lies -= 0.55 * (1.0 - furrow) * close + 0.06 * close;
		color = mix(color, scSky(vPlace) * 0.8, smoothstep(0.45, 0.95, wet) * smoothstep(0.62, 0.9, 1.0 - furrow + (rough - 0.5) * 0.7) * close * bare * 0.6);
	} else if (kind < 10.5) {
		// a river: banks, a darker bed and ripples that run downstream
		float side = abs(vUv.y);
		float ragged = side + (rough - 0.5) * 0.22;
		float flow = noise(vec2(vUv.x / 26.0 - time * 0.55, vUv.y * 2.2)) * 0.6 + noise(vec2(vUv.x / 9.0 - time * 1.1, vUv.y * 4.0)) * 0.4;
		color = mix(vec3(0.13, 0.33, 0.42), vec3(0.27, 0.50, 0.54), smoothstep(0.1, 0.8, side));
		color += vec3(0.42, 0.48, 0.48) * smoothstep(0.62, 0.86, flow) * 0.55;
		color = mix(color, vec3(0.80, 0.88, 0.93) * (0.88 + 0.2 * rough), smoothstep(0.35, 0.8, snow * season.w * 1.2 + (side - 0.5) * 0.5) * 0.8);
		lies = smoothstep(0.62, 0.8, ragged) * 0.9;
		wet *= 0.3;
		color = mix(color, soil * 1.15, smoothstep(0.70, 0.84, ragged));
		alpha = 1.0 - smoothstep(0.88, 1.0, ragged);
	} else {
		// a dirt road with two ruts, or a fainter track
		float track = step(11.5, kind);
		float side = abs(vUv.y) + (rough - 0.5) * 0.34;
		float rut = 1.0 - smoothstep(0.08, 0.2, abs(abs(vUv.y) - 0.42));
		color = mix(vec3(0.63, 0.51, 0.34), vec3(0.45, 0.34, 0.22), rut * 0.7 * (1.0 - smoothstep(2.0, 6.0, pixel)));
		color = mix(color, vec3(0.42, 0.45, 0.22), (1.0 - smoothstep(0.0, 0.2, abs(vUv.y))) * 0.4);
		color = mix(color, soil * 1.75, 0.5) * (0.6 + 0.4 * clods) * (0.9 + 0.2 * rough);
		color = mix(color, vec3(0.38, 0.29, 0.20), season.z * 0.25);
		// rain turns it to mud, which wheels and hooves churn up and carry over the edges. Each cart has cut its own ruts
		float mud = smoothstep(0.12, 0.7, wet);
		float bend = noise(vec2(vUv.x / 70.0, 3.0)) - 0.5, near = (1.0 - smoothstep(1.4, 4.0, pixel)) * fine;
		float cut = min(abs(abs(vUv.y + bend * 0.25) - 0.42), abs(abs(vUv.y - bend * 0.5) - 0.30));
		float groove = 1.0 - smoothstep(0.03, 0.11, cut);
		vec3 mire = soil * vec3(0.80, 0.68, 0.55) * (0.45 + 0.75 * clods) * (0.75 + 0.5 * noise(vPlace / 5.0));
		color = mix(color, mire, mud * 0.8);
		color *= 1.0 - (0.22 + 0.33 * mud) * groove * near;
		// one lip of every rut catches the light
		color *= 1.0 + 0.30 * near * (0.4 + 0.6 * mud) * (smoothstep(0.10, 0.14, cut) - smoothstep(0.14, 0.2, cut));
		side -= mud * (0.10 + 0.22 * (rough - 0.4));
		rut = max(rut * 0.7, groove);
		alpha = (1.0 - smoothstep(0.62, 0.95, side)) * mix(0.96, mix(0.7, 0.9, mud), track);
		// wheels keep the ruts free of snow; rain turns them to mud and water
		lies = 0.80 - 0.55 * rut;
		color = mix(color, scSky(vPlace) * 0.85, smoothstep(0.4, 0.9, wet) * rut * smoothstep(0.40, 0.62, noise(vPlace / 13.0)) * 0.75);
	}
	color *= mix(1.0, kind > 10.5 ? 0.78 : 0.62, wet);
	color = mix(color, snowy, snow * lies);
	// the snowed-in land around shines through
	if (kind < 5.5) alpha *= 1.0 - 0.45 * snow * lies;
	gl_FragColor = vec4(color, alpha);
}`;

/** Puts copies of a mesh at fixed places. */
function stand(mesh: Mesh, places: [number, number, number, number, number, number?][]): Float32Array {
	const matrices = new Float32Array(places.length * 16);
	const [size, turn, at, matrix] = [new Vector3(), new Quaternion(), new Vector3(), new Matrix()];
	places.forEach(([x, y, z, yaw, scale, long], i) => {
		Matrix.ComposeToRef(size.set(scale, scale, long ?? scale), Quaternion.RotationYawPitchRollToRef(yaw, 0, 0, turn), at.set(x, y, z), matrix);
		matrix.copyToArray(matrices, i * 16);
	});
	mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
	mesh.thinInstanceRefreshBoundingInfo(true);
	return matrices;
}

/** Middle ground under something as wide as `reach`. */
function footing(x: number, z: number, reach: number): number {
	let [low, high] = [Infinity, -Infinity];
	for (let i = 0; i < 6; i++) {
		const h = landHeight(x + Math.cos(i * 1.047) * reach, z + Math.sin(i * 1.047) * reach);
		[low, high] = [Math.min(low, h), Math.max(high, h)];
	}
	return FOOT + lerp(low, high, 0.6);
}

const SPANS = BRIDGES.map(([x, y, t, long]) => ({ x: worldX(x), z: worldZ(y), sin: Math.sin(t), cos: Math.cos(t), half: ((long * MAP_SCALE) / 100 + 0.12) * 50 }));

/** How far a road is raised where it runs over a bridge. */
export function bridgeRise(x: number, z: number): number {
	for (const b of SPANS) {
		const [dx, dz] = [x - b.x, z - b.z];
		if (Math.abs(dx) > b.half || Math.abs(dz) > b.half) continue;
		const at = (dx * b.sin + dz * b.cos) / b.half;
		if (Math.abs(at) < 1 && Math.abs(dx * b.cos - dz * b.sin) < 14) return 1.25 * (3 + 9 * Math.cos((at * Math.PI) / 2)) * Math.min(1, (1 - Math.abs(at)) * 8);
	}
	return 0;
}

interface Turning {
	mesh: Mesh;
	places: { at: Vector3; yaw: number; speed: number }[];
	matrices: Float32Array;
}

export class Country {
	public readonly lights: LitGroup[] = [];
	/** Chimneys of the villages, inns and mills. */
	public readonly hearths: { x: number; y: number; z: number; reach: number }[] = [];
	/** Some of the fruit trees, for their petals. */
	public orchards: Vector3[] = [];
	/** The villages as places with people in them, see Citizens. */
	public readonly quarters: { x: number; y: number; z: number; yaw: number; size: number; level: number }[] = [];
	private _ground: Mesh;
	private _groundMaterial: ShaderMaterial;
	private _green: Material;
	/** Small things that are only worth drawing close up. */
	private _small: Mesh[] = [];
	private _built: Mesh[] = [];
	private _turning: Turning[] = [];
	private _low = false;
	private _span = 1;
	private _fades = new Fades();

	/** To be made after the land has its shape and before the seasons change the materials, and followed by settle(). */
	public constructor(scene: Scene) {
		this._green = foliage(scene, true);

		const material = new ShaderMaterial("SultanCountry", scene, { vertex: "sultanCountry", fragment: "sultanCountry" }, {
			attributes: ["position", "color", "uv"],
			uniforms: ["viewProjection", "season", "scSun", "time", "shown", "fine", "scStep", "widen", "halfSize", "burnt"],
			samplers: [...GROUND_SAMPLERS, "scClimate"],
			needAlphaBlending: true,
		});
		material.backFaceCulling = false;
		material.disableDepthWrite = true;
		material.setVector4("season", new Vector4(0, 0, 0, 0));
		material.setFloat("time", 0);
		material.setFloat("shown", 0.7);
		material.setFloat("fine", 1);
		material.setFloat("scStep", 1);
		material.setFloat("widen", 0);
		material.setArray4("burnt", new Array(BURNT * 4).fill(0));
		material.setVector2("halfSize", new Vector2(HALF_W, HALF_H));
		bindGround(scene, material);
		this._groundMaterial = material;
		this._ground = this._layGround(scene, material);
	}

	/** Plants and builds, a piece at a time. */
	public *settle(scene: Scene): Generator<void> {
		yield* this._plant(scene);
		yield;
		this._build(scene, kitMaterial(scene));
	}

	public setDetail(detail: Detail): void {
		this._low = detail === "Low";
		this._groundMaterial.setFloat("fine", this._low ? 0 : 1);
	}

	/** Where snow lies and what is wet, see climate.ts. */
	public set climate(texture: BaseTexture) {
		this._groundMaterial.setTexture("scClimate", texture);
	}

	/** `burnt`: place, reach and freshness of fields that a siege has laid waste, see BURNT. */
	public update(time: number, step: number, dt: number, height: number, season: Vector4, burnt: number[]): void {
		const m = this._groundMaterial;
		m.setVector4("season", season);
		m.setVector4("scSun", cloudSun);
		m.setFloat("time", time);
		m.setArray4("burnt", burnt);
		m.setFloat("scStep", groundDetail.step);
		// from high up the colours of the realms matter more than what grows there
		m.setFloat("shown", lerp(0.96, 0.4, Math.max(0, Math.min(1, (height - 2500) / 8000))));
		m.setFloat("widen", Math.max(0, Math.min(1.3, (height - 4000) / 6000)));

		for (const mesh of this._small) this._fades.show(mesh, !this._low && height < 6500, dt);
		const detailed = height < 11000;
		for (const mesh of this._built) this._fades.show(mesh, detailed, dt);
		this._span += step;
		for (const { mesh, places, matrices } of this._turning) {
			this._fades.show(mesh, detailed, dt);
			if (!mesh.isEnabled(false)) continue;
			places.forEach(({ at, yaw, speed }, i) => {
				Matrix.ComposeToRef(ONE, Quaternion.RotationYawPitchRollToRef(yaw, 0, this._span * speed + i, turn), at, spot);
				spot.copyToArray(matrices, i * 16);
			});
			mesh.thinInstanceBufferUpdated("matrix");
		}
	}

	public dispose(): void {
		for (const mesh of [this._ground, ...this._small, ...this._built, ...this._turning.map((t) => t.mesh)]) mesh.dispose();
		this._groundMaterial.dispose();
	}

	/** Fields, rivers and roads in one mesh: later ones cover earlier ones. */
	private _layGround(scene: Scene, material: Material): Mesh {
		const points: number[][] = [], order: number[] = [];
		const quad = (corners: number[][]) => {
			const base = points.length;
			points.push(...corners);
			order.push(base, base + 1, base + 2, base, base + 2, base + 3);
		};
		const roll = dice(97);
		for (const f of FIELDS) {
			const corners = [0, 1, 2, 3].map((i) => [worldX(f[i * 2]), worldZ(f[i * 2 + 1])]);
			const long = (Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1]) + Math.hypot(corners[2][0] - corners[3][0], corners[2][1] - corners[3][1])) / 2;
			const deep = (Math.hypot(corners[3][0] - corners[0][0], corners[3][1] - corners[0][1]) + Math.hypot(corners[2][0] - corners[1][0], corners[2][1] - corners[1][1])) / 2;
			const own = roll();
			quad(corners.map(([x, z], i) => [x, z, f[8], own, long, deep, i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0]));
		}
		const ribbon = (line: number[][], kind: number) => {
			let gone = 0;
			const rims = line.map(([x, z, half], i) => {
				const [ax, az] = line[Math.max(0, i - 1)];
				const [bx, bz] = line[Math.min(line.length - 1, i + 1)];
				const l = Math.hypot(bx - ax, bz - az) || 1;
				const [nx, nz] = [((bz - az) / l) * half, (-(bx - ax) / l) * half];
				if (i) gone += Math.hypot(x - line[i - 1][0], z - line[i - 1][1]);
				return [-1, 1].map((side) => [x + nx * side, z + nz * side, kind, 0, nx * side, nz * side, gone, side]);
			});
			for (let i = 1; i < rims.length; i++) quad([rims[i - 1][0], rims[i - 1][1], rims[i][1], rims[i][0]]);
		};
		const pairs = (line: number[], half: number) => Array.from({ length: line.length / 2 }, (_, i) => [worldX(line[i * 2]), worldZ(line[i * 2 + 1]), half]);
		for (const r of RIVERS) ribbon(Array.from({ length: r.length / 3 }, (_, i) => [worldX(r[i * 3]), worldZ(r[i * 3 + 1]), (r[i * 3 + 2] * MAP_SCALE) / 2 + 3]), 10);
		for (const line of TRACKS) ribbon(pairs(line, 5), 12);
		for (const line of ROAD_LINES) ribbon(pairs(line, 9), 11);

		const mesh = new Mesh("Countryside", scene);
		layOver(points, order, GROUND).applyToMesh(mesh);
		mesh.material = material;
		mesh.isPickable = false;
		mesh.alphaIndex = 1.5; // over the tints of the realms, under the borders
		return mesh;
	}

	/** Hedges, vines and fruit trees. */
	private *_plant(scene: Scene): Generator<void> {
		const roll = dice(311);
		// in squares, so that those off screen cost nothing
		const squares = new Map<string, Sculpt>();
		const squareAt = (x: number, z: number) => `${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`;
		const HEDGE: Rgb = [0.27, 0.36, 0.155];
		const VINE: Rgb = [0.31, 0.42, 0.18];
		const row = (from: number[], to: number[], half: number, high: number, color: Rgb, vines = false) => {
			const key = squareAt(from[0], from[1]);
			const s = squares.get(key) ?? plant();
			squares.set(key, s);
			const foot = (t: number): Point => {
				const [x, z] = [lerp(from[0], to[0], t), lerp(from[1], to[1], t)];
				return [x, FOOT + landHeight(x, z) - 0.5, z];
			};
			hedge(s, foot, Math.hypot(to[0] - from[0], to[1] - from[1]), half, high, color, roll, vines);
		};
		const fruit: [number, number, number, number, number][] = [];
		for (const [n, f] of FIELDS.entries()) {
			if (n % 25 === 24) yield;
			const corners = [0, 1, 2, 3].map((i) => [worldX(f[i * 2]), worldZ(f[i * 2 + 1])]);
			const at = (u: number, v: number) => [0, 1].map((k) => lerp(lerp(corners[0][k], corners[1][k], u), lerp(corners[3][k], corners[2][k], u), v));
			const long = Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1]);
			const deep = Math.hypot(corners[3][0] - corners[0][0], corners[3][1] - corners[0][1]);
			const kind = f[8];
			if (roll() < (kind === 3 || kind === ORCHARD ? 0.75 : 0.28)) {
				const side = roll() < 0.5 ? 0 : 1;
				row(at(0, side), at(1, side), 2.1, 4.8, HEDGE);
				if (roll() < 0.6) row(at(side, 0), at(side, 1), 2.1, 4.8, HEDGE);
			}
			if (kind === 4) for (let v = 5; v < deep - 3; v += 10) row(at(0.05, v / deep), at(0.95, v / deep), 1.3, 3.8, VINE, true);
			if (kind === ORCHARD) {
				for (let u = 8; u < long - 5; u += ROW) for (let v = 8; v < deep - 5; v += ROW) {
					if (roll() < 0.1) continue;
					const [x, z] = at(u / long, v / deep);
					fruit.push([x, FOOT + landHeight(x, z), z, roll() * 6, 0.85 + roll() * 0.4]);
				}
			}
		}
		yield;
		for (const [key, s] of squares) {
			const mesh = s.build(`Hedges ${key}`, scene, this._green);
			mesh.alwaysSelectAsActiveMesh = false;
			this._small.push(mesh);
		}
		const tree = plant();
		sapling(tree, [0, 0, 0], 5.8, BLOSSOM, dice(41));
		this.orchards = fruit.filter((_, i) => i % 3 === 0).map(([x, y, z]) => new Vector3(x, y, z));
		const groves = new Map<string, typeof fruit>();
		for (const one of fruit) {
			const key = squareAt(one[0], one[2]);
			groves.set(key, [...(groves.get(key) ?? []), one]);
		}
		for (const [key, trees] of groves) {
			const orchard = tree.build(`Orchards ${key}`, scene, this._green);
			stand(orchard, trees);
			orchard.alwaysSelectAsActiveMesh = false;
			this._small.push(orchard);
		}
	}

	private _build(scene: Scene, props: Material): void {
		const roll = dice(577);
		const raise = (name: string, { shape, trees, lamps }: Model, halo: [number, number], places: [number, number, number, number, number][], hearth = 0) => {
			const mesh = shape.build(name, scene, props);
			const matrices = stand(mesh, places);
			mesh.receiveShadows = true;
			this._built.push(mesh);
			if (trees) {
				const green = trees.build(`${name} trees`, scene, foliage(scene));
				stand(green, places);
				this._built.push(green);
			}
			this.lights.push({ name, lamps, halo, matrices, version: 0 });
			if (hearth) for (const [x, y, z] of places) this.hearths.push({ x, y, z, reach: hearth });
		};
		const spots = VILLAGES.map(([x, y]) => [worldX(x), worldZ(y)]);
		for (let kind = 0; kind < 3; kind++) {
			const places = spots.filter((_, i) => i % 3 === kind).map(([x, z]): [number, number, number, number, number] => [x, footing(x, z, 26), z, (roll() - 0.5) * 0.9, 1]);
			raise(`Villages${kind}`, village(kind), [85, 0.38], places, 26);
			for (const [x, y, z, yaw] of places) this.quarters.push({ x, y, z, yaw, size: 1, level: 5 });
		}
		// fronts face -z in the models
		const fronting = (turn: number) => turn + Math.PI;
		raise("Inns", inn(), [55, 0.42], INNS.map(([x, y, t]) => [worldX(x), footing(worldX(x), worldZ(y), 14), worldZ(y), fronting(t), 1]), 5);

		const mills = WINDMILLS.map(([x, y]): [number, number, number, number, number] => [worldX(x), footing(worldX(x), worldZ(y), 7), worldZ(y), (roll() - 0.5) * 1.1, 1.15]);
		raise("Windmills", windmill(), [40, 0.3], mills);
		const water = WATERMILLS.map(([x, y, t]): [number, number, number, number, number] => {
			// close enough for the wheel to reach the water
			const [mx, mz] = [worldX(x) + Math.sin(t) * 6, worldZ(y) + Math.cos(t) * 6];
			return [mx, footing(mx, mz, 9), mz, fronting(t), 1];
		});
		raise("Watermills", watermill(), [40, 0.3], water, 5);

		const spin = (name: string, shape: Sculpt, axle: Point, places: [number, number, number, number, number][], speed: () => number) => {
			if (!places.length) return;
			const mesh = shape.build(name, scene, props);
			const matrices = new Float32Array(places.length * 16);
			mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
			this._turning.push({
				mesh,
				matrices,
				places: places.map(([x, y, z, yaw, size]) => {
					const [ax, ay, az] = axle;
					return { at: new Vector3(x + (ax * Math.cos(yaw) + az * Math.sin(yaw)) * size, y + ay * size, z + (az * Math.cos(yaw) - ax * Math.sin(yaw)) * size), yaw, speed: speed() };
				}),
			});
		};
		spin("MillSails", sails(), SAILS, mills, () => 0.55 + roll() * 0.4);
		spin("MillWheels", wheel(), WHEEL, water, () => 0.8 + roll() * 0.3);

		const crossing = bridge().build("Bridges", scene, props);
		stand(crossing, BRIDGES.map(([x, y, t, long]) => [worldX(x), FOOT + landHeight(worldX(x), worldZ(y)), worldZ(y), t, 1.25, (long * MAP_SCALE) / 100 + 0.12]));
		this._built.push(crossing);
	}
}

const ONE = new Vector3(1, 1, 1);
const turn = new Quaternion();
const spot = new Matrix();
