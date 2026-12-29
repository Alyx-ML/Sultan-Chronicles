import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Effect } from "@babylonjs/core/Materials/effect";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Constants } from "@babylonjs/core/Engines/constants";
import { Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";

import type { Detail } from "./graphics-settings";
import { GlowShape, glowMaterial } from "./daylight";
import { HALF_H, HALF_W, landHeight } from "./relief";
import { VALLEY_TOP } from "./air";
import { heading } from "./heading";

/** Showers, snowfall and storms at sea that wander over the map with the clouds. They have no part in the rules. */

const SHOWERS = 5;
/** Drops at High detail; Medium has half of them. */
const DROPS = 6000;
/** Camera heights between which falling rain fades away. The shade under a shower stays. */
const NEAR = 6500;
const FAR = 8500;
/** The clouds of scCloud in seasons.ts drift this way, in centimetres a second. */
const DRIFT = { x: 60, z: 25 };

/** Needs cells: x, z, radius and strength of every shower, negative strength for snow. */
export const SHOWER_GLSL = `
uniform vec4 cells[${SHOWERS}];
// how hard it rains (x) and snows (y) at a place
vec2 scShower(vec2 p, float ragged) {
	vec2 fall = vec2(0.0);
	for (int i = 0; i < ${SHOWERS}; i++) {
		vec4 cell = cells[i];
		float here = abs(cell.w) * (1.0 - smoothstep(0.45, 1.0, length(p - cell.xy) / max(cell.z, 1.0) + (ragged - 0.5) * 0.5));
		if (cell.w < 0.0) fall.y = max(fall.y, here);
		else fall.x = max(fall.x, here);
	}
	return fall;
}`;

Effect.ShadersStore["sultanRainVertexShader"] = `
precision highp float;
attribute vec3 position; // side of the streak, place along it, height
attribute vec2 uv; // place in the box
uniform mat4 viewProjection;
uniform vec3 eye;
uniform vec2 focus;
uniform float span;
uniform float time;
varying vec2 vFall;
varying vec2 vPlace;
${SHOWER_GLSL}
void main(void) {
	// the box travels with the camera, but every drop keeps its place in the world
	vec2 ground = focus + span * (fract(uv - focus / span) - 0.5);
	vec2 fall = scShower(ground, 0.5);
	float snow = step(fall.x, fall.y);
	float tall = span * 0.32;
	float rate = mix(1.5, 0.16, snow) * (0.85 + 0.3 * uv.x);
	float drop = fract(position.z - time * rate);
	vec3 wind = normalize(mix(vec3(-0.22, 1.0, -0.10), vec3(-0.10, 1.0, -0.05), snow));
	vec3 p = vec3(ground.x, 18.0, ground.y) + wind * drop * tall;
	p.xz += snow * span * 0.006 * vec2(sin(time * 1.1 + uv.x * 40.0), cos(time * 0.9 + uv.y * 40.0));
	vec3 side = normalize(cross(wind, eye - p));
	float size = span * (0.8 + 0.4 * uv.y);
	p += wind * position.y * size * mix(0.012, 0.0022, snow) + side * position.x * size * mix(0.00022, 0.0011, snow);
	vec2 edge = abs(ground - focus) / span * 2.0;
	vFall = max(fall.x, fall.y) * (1.0 - smoothstep(0.8, 1.0, max(edge.x, edge.y))) * smoothstep(0.0, 0.08, drop) * (1.0 - smoothstep(0.85, 1.0, drop)) * vec2(1.0 - snow, snow);
	vPlace = vec2(position.x, position.y * 2.0 - 1.0);
	gl_Position = viewProjection * vec4(p, 1.0);
	if (vFall.x + vFall.y < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
Effect.ShadersStore["sultanRainFragmentShader"] = `
precision highp float;
varying vec2 vFall;
varying vec2 vPlace;
uniform float strength;
void main(void) {
	float flake = 1.0 - smoothstep(0.5, 1.0, length(vPlace));
	float streak = (0.35 - 0.35 * vPlace.y) * 0.9;
	gl_FragColor = vec4(mix(vec3(0.74, 0.82, 0.90), vec3(0.95, 0.97, 1.0), step(vFall.x, vFall.y)), (vFall.x * streak + vFall.y * flake * 0.85) * strength);
}`;

interface Shower {
	x: number;
	z: number;
	reach: number;
	age: number;
	life: number;
	snow: boolean;
	/** A storm at sea; thunders when this reaches 0. */
	storm: boolean;
	thunder: number;
}

/** 1 in the hollows of the land, 0 on open ground, for the morning mist. */
export function bakeValleys(scene: Scene): RawTexture {
	const [w, h] = [256, 192];
	const bytes = new Uint8Array(w * h * 4);
	for (let j = 0; j < h; j++) {
		for (let i = 0; i < w; i++) {
			const [x, z] = [((i + 0.5) / w - 0.5) * 2 * HALF_W, ((j + 0.5) / h - 0.5) * 2 * HALF_H];
			const here = landHeight(x, z);
			let around = 0;
			for (let k = 0; k < 10; k++) around += landHeight(x + Math.cos(k * 0.628) * (k % 2 ? 330 : 620), z + Math.sin(k * 0.628) * (k % 2 ? 330 : 620));
			bytes[(j * w + i) * 4] = here < 0.5 ? 0 : 255 * Math.max(0, Math.min(1, (around / 10 - here) / 22));
			bytes[(j * w + i) * 4 + 1] = (255 * Math.min(VALLEY_TOP, here)) / VALLEY_TOP;
			bytes[(j * w + i) * 4 + 3] = 255;
		}
	}
	// how near the mountains are, for the banks of mist at their feet
	for (const mesh of scene.meshes) {
		if (mesh.parent?.name !== "Decor" || !mesh.name.startsWith("Mountain")) continue;
		const { x, z } = mesh.getAbsolutePosition(), reach = 330 * mesh.scaling.x;
		for (let j = 0; j < h; j++) {
			const dz = ((j + 0.5) / h - 0.5) * 2 * HALF_H - z;
			if (Math.abs(dz) > reach) continue;
			for (let i = 0; i < w; i++) {
				const far = Math.hypot(((i + 0.5) / w - 0.5) * 2 * HALF_W - x, dz) / reach, at = (j * w + i) * 4 + 2;
				if (far < 1) bytes[at] = Math.max(bytes[at], 255 * Math.min(1, (1 - far) * 2.2));
			}
		}
	}
	const texture = RawTexture.CreateRGBATexture(bytes, w, h, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
	texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
	return texture;
}

export class Weather {
	/** For SHOWER_GLSL. */
	public readonly cells: number[] = new Array(SHOWERS * 4).fill(0);
	/** Place and brightness of the last lightning. */
	public readonly flash = new Vector4(0, 0, 0, 0);
	private _showers: Shower[] = [];
	private _rain: Mesh;
	private _rainMaterial: ShaderMaterial;
	private _bolts: Mesh[] = [];
	private _boltMaterial: ShaderMaterial;
	private _struck = Infinity;
	private _bolt = 0;
	private _palms: Vector3[];
	private _rainbow: Mesh;
	private _rainbowMaterial: ShaderMaterial;
	/** Seconds since the rainbow began to show. */
	private _arched = Infinity;
	private _share = 1;
	private _focus = new Vector2();

	public constructor(scene: Scene, private _still: boolean) {
		this._palms = scene.meshes.filter((m) => m.name.startsWith("PalmTree")).map((m) => m.getAbsolutePosition().clone());

		const material = new ShaderMaterial("SultanRain", scene, { vertex: "sultanRain", fragment: "sultanRain" }, {
			attributes: ["position", "uv"],
			uniforms: ["viewProjection", "eye", "focus", "span", "time", "cells", "strength"],
			needAlphaBlending: true,
		});
		material.backFaceCulling = false;
		material.disableDepthWrite = true;
		this._rainMaterial = material;
		const data = new VertexData();
		const [positions, uvs, indices]: number[][] = [[], [], []];
		for (let i = 0; i < DROPS; i++) {
			const [u, v, high] = [Math.random(), Math.random(), Math.random()];
			for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
				positions.push(x, y, high);
				uvs.push(u, v);
			}
			indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
		}
		data.positions = positions;
		data.uvs = uvs;
		data.indices = indices;
		this._rain = new Mesh("Rain", scene);
		data.applyToMesh(this._rain);
		this._rain.material = material;
		this._rain.isPickable = false;
		this._rain.alwaysSelectAsActiveMesh = true;
		this._rain.alphaIndex = 1005;
		this._rain.setEnabled(false);

		this._rainbowMaterial = glowMaterial("SultanRainbow", scene);
		this._rainbow = rainbow(scene, this._rainbowMaterial);
		this._boltMaterial = glowMaterial("SultanLightning", scene);
		for (let i = 0; i < 3; i++) this._bolts.push(lightning(`Lightning${i}`, scene, this._boltMaterial));
	}

	public setDetail(detail: Detail): void {
		this._share = detail === "High" ? 1 : detail === "Medium" ? 0.5 : 0;
		if (!this._share) return;
		const part = this._rain.subMeshes[0];
		part.indexCount = Math.floor(DROPS * this._share) * 6;
		// a part of a mesh has no bounds of its own, and drawing fails without them
		part.setBoundingInfo(this._rain.getBoundingInfo());
	}

	/** `pace`: how fast the weather moves on, 0 while the game is paused. */
	public update(dt: number, time: number, eye: Vector3, height: number, winter: number, daylight = 1, pace = 1): void {
		const seconds = (dt / 1000) * pace;
		// the camera looks down at the middle of the view
		const focus = this._focus.set(eye.x + heading.ahead.x * height * 0.55, eye.z + heading.ahead.y * height * 0.55);
		while (this._showers.length < SHOWERS) this._showers.push(this._gather(focus, height, winter, this._showers.length));
		this._showers.forEach((s, i) => {
			if (!this._still) {
				s.x += DRIFT.x * seconds;
				s.z += DRIFT.z * seconds;
				s.age += seconds;
				// the sun breaks through while the last of the rain drifts off
				if (!s.snow && daylight > 0.75 && this._arched > RAINBOW && s.age > s.life - 13 && s.age < s.life && Math.abs(s.x - focus.x) < height * 0.8 && Math.abs(s.z - focus.y) < height * 0.7) {
					this._arched = 0;
					this._rainbow.position.set(s.x, 18 + Math.max(0, landHeight(s.x, s.z)), s.z);
					this._rainbow.scaling.setAll(Math.max(0.7, Math.min(2.4, height / 3600)));
				}
				if (s.age > s.life) Object.assign(s, this._gather(focus, height, winter, i), { age: -Math.random() * 60 }) // clear skies for a while;
				if (s.storm && this._share && s.age > 12 && s.life - s.age > 12) {
					s.thunder -= seconds;
					if (s.thunder < 0) {
						s.thunder = 5 + Math.random() * 9;
						this._strike(s, height);
					}
				}
			}
			const strength = Math.min(1, s.age / 14, (s.life - s.age) / 14);
			this.cells.splice(i * 4, 4, s.x, s.z, s.reach, Math.max(0, strength) * (s.snow ? -1 : 1));
		});

		const shown = this._still ? 0 : this._share && Math.max(0, Math.min(1, (FAR - height) / (FAR - NEAR)));
		this._rain.setEnabled(shown > 0);
		if (shown > 0) {
			const m = this._rainMaterial;
			m.setArray4("cells", this.cells);
			m.setVector3("eye", eye);
			m.setVector2("focus", focus);
			m.setFloat("span", height * 2.3);
			m.setFloat("time", time);
			m.setFloat("strength", shown);
		}

		this._arched += seconds;
		const arch = Math.max(0, Math.min(1, this._arched / 7, (RAINBOW - this._arched) / 9)) * daylight;
		this._rainbow.setEnabled(arch > 0.01);
		this._rainbow.rotation.y = heading.turn;
		this._rainbow.rotation.x = 0.35 + 0.45 * Math.min(1, height / 11000); // leans back to be seen from above
		this._rainbowMaterial.setFloat("strength", arch * 0.34);

		// two quick flickers, then an afterglow; never faster than the pause between strikes
		this._struck += seconds;
		const t = this._struck;
		const light = t > 0.7 ? 0 : Math.max(Math.exp(-t * 9), t > 0.14 ? 0.8 * Math.exp(-(t - 0.14) * 7) : 0);
		this.flash.w = light;
		this._bolts.forEach((bolt, i) => bolt.setEnabled(i === this._bolt && light > 0.05));
		this._boltMaterial.setFloat("strength", light);
	}

	public dispose(): void {
		for (const mesh of [this._rain, this._rainbow, ...this._bolts]) mesh.dispose();
		this._rainMaterial.dispose();
		this._boltMaterial.dispose();
		this._rainbowMaterial.dispose();
	}

	private _strike(s: Shower, height: number): void {
		const [a, r] = [Math.random() * Math.PI * 2, Math.random() * s.reach * 0.5];
		const [x, z] = [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r];
		if (landHeight(x, z) > 0.5) return;
		this.flash.set(x, z, 0, 0);
		this._struck = 0;
		this._bolt = Math.floor(Math.random() * this._bolts.length);
		const bolt = this._bolts[this._bolt];
		bolt.position.set(x, 18, z);
		bolt.rotation.y = heading.turn;
		bolt.scaling.setAll(Math.max(0.6, Math.min(2.2, height / 3500)));
		bolt.scaling.x *= Math.random() < 0.5 ? -1 : 1;
	}

	/** A new shower: one in five where the player is looking, the rest anywhere on the map. */
	private _gather(focus: Vector2, height: number, winter: number, index: number): Shower {
		const wide = Math.min(HALF_W * 0.8, height * 1.1);
		const near = index === 0;
		// now and then a front crosses the whole country
		const front = index === 1 && Math.random() < (winter > 0.25 ? 0.8 : 0.35);
		const life = (front ? 110 : 70) + Math.random() * 80;
		const clampTo = (v: number, half: number) => Math.max(-half, Math.min(half, v));
		// it passes over its place halfway through its life
		const x = near ? clampTo(focus.x + (Math.random() - 0.5) * 2 * wide, HALF_W * 0.9) : (Math.random() - 0.5) * 1.8 * HALF_W;
		const z = near ? clampTo(focus.y + (Math.random() - 0.5) * 1.4 * wide, HALF_H * 0.9) : (Math.random() - 0.5) * 1.8 * HALF_H;
		let sea = 0;
		for (let i = 0; i < 12; i++) if (landHeight(x + Math.cos(i * 0.524) * (i % 2 ? 250 : 600), z + Math.sin(i * 0.524) * (i % 2 ? 250 : 600)) < 0.5) sea++;
		// the warm shores see snow only in the depth of winter
		const warm = winter < 0.7 && this._palms.some((p) => Math.hypot(p.x - x, p.z - z) < 1200);
		return {
			x: x - (DRIFT.x * life) / 2,
			z: z - (DRIFT.z * life) / 2,
			reach: front ? 4500 + Math.random() * 3500 : 700 + Math.random() * 700,
			age: Math.random() * life * 0.6,
			life,
			snow: winter > 0.25 && (front || (!warm && (sea < 9 || winter > 0.6))),
			storm: sea >= 9 && !front && winter <= 0.6,
			thunder: 3 + Math.random() * 6,
		};
	}
}

/** Seconds that a rainbow stays. */
const RAINBOW = 34;

/** An arch 620 high that faces the camera, red outside and violet inside, paler towards the ground. */
function rainbow(scene: Scene, material: ShaderMaterial): Mesh {
	const bands: [number, number, number][] = [[0.3, 0, 0.35], [0.28, 0.12, 0.85], [0.1, 0.4, 0.95], [0.1, 0.75, 0.35], [0.9, 0.85, 0.15], [1, 0.5, 0.08], [0.95, 0.12, 0.08]];
	const shape = new GlowShape();
	const [inner, band, steps] = [540, 13, 40];
	for (let i = 0; i < steps; i++) {
		const [a, b] = [(i / steps) * Math.PI, ((i + 1) / steps) * Math.PI];
		const [fa, fb] = [a, b].map((t) => Math.min(1, Math.sin(t) * 2.2));
		// every colour runs softly into its neighbours
		bands.forEach((hue, k) => {
			const at = (t: number, r: number) => [Math.cos(t) * r, Math.sin(t) * r, 0];
			const [r0, r1, r2] = [k - 1, k, k + 1].map((n) => inner + n * band);
			shape.fan(hue, [at(a, r0), at(a, r1), at(b, r1), at(b, r0)], [0, fa, fb, 0]);
			shape.fan(hue, [at(a, r1), at(a, r2), at(b, r2), at(b, r1)], [fa, 0, 0, fb]);
		});
	}
	const mesh = shape.build("Rainbow", scene, material);
	mesh.alphaIndex = 1014;
	mesh.setEnabled(false);
	return mesh;
}

/** A jagged bolt with a few branches, 1000 high, in a plane that faces the camera. */
function lightning(name: string, scene: Scene, material: ShaderMaterial): Mesh {
	const shape = new GlowShape();
	const branch = (x: number, y: number, end: number, lean: number, width: number) => {
		while (y > end) {
			const ny = Math.max(end, y - 45 - Math.random() * 60);
			// the main bolt comes down where its glow lies
			const nx = (x + (Math.random() - 0.5) * 90 + lean) * (lean ? 1 : Math.min(1, ny / 300));
			for (const [w, s] of [[width * 5, 0.22], [width, 1]]) {
				for (const side of [-1, 1]) shape.fan([0.78, 0.85, 1], [[x, y, 0], [x + side * w, y, 0], [nx + side * w * (ny <= end ? 0.1 : 1), ny, 0], [nx, ny, 0]], [s, 0, 0, s]);
			}
			if (width > 5 && Math.random() < 0.3) branch(nx, ny, Math.max(end, ny - 260), (Math.random() < 0.5 ? -1 : 1) * 40, width * 0.5);
			[x, y] = [nx, ny];
		}
	};
	branch(0, 1000, 0, 0, 9);
	const mesh = shape.disc([0.6, 0.72, 1], [0, 3, 0], 240, 0.28).build(name, scene, material);
	mesh.alphaIndex = 1013;
	mesh.setEnabled(false);
	return mesh;
}
