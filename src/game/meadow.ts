import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Effect } from "@babylonjs/core/Materials/effect";
import { Constants } from "@babylonjs/core/Engines/constants";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { ToHalfFloat } from "@babylonjs/core/Misc/textureTools";
import { Vector2, Vector4 } from "@babylonjs/core/Maths/math.vector";

import { bareMaterial, foliageMaterial } from "./kit";
import type { Detail } from "./graphics-settings";
import { HALF_H, HALF_W, LAND_Y, landHeight } from "./relief";
import { CLOUD_GLSL, WEATHER_GLSL } from "./seasons";
import { cloudSun } from "./sun";
import { dice } from "./trees";
import { BURNT } from "./country";
import { heading } from "./heading";

/**
 * Standing grass and corn around the place the player looks at. The same few thousand tufts are laid out anew around
 * the view in the vertex shader; public/map/meadow.webp (tools/terrain/landscape.py) says where they grow.
 */

/** Side of the square a layer covers, and between which heights of the camera it fades away. */
const LAYERS = [
	{ side: 3300, from: 1000, to: 1700, wide: 7.4, high: 6.4 },
	{ side: 1900, from: 650, to: 1050, wide: 5.2, high: 5.4 },
	{ side: 950, from: 340, to: 560, wide: 3.7, high: 4.4 },
];
const TUFTS = 270;
/** Width of one step of the height map, in units of the map. */
const STEP = 20;

Effect.ShadersStore["sultanMeadowVertexShader"] = `
precision highp float;
attribute vec3 position; // place of the tuft in the square (x, z), and which side of its picture this is
attribute vec2 uv; // how far up the picture, and a number for the whole tuft
attribute vec2 uv2; // two more numbers of its own
uniform mat4 viewProjection;
uniform vec4 around; // middle of the square, its side, how tall everything stands
uniform vec2 ahead; // the way the player looks
uniform vec2 size; // of a tuft: half its width, its height
uniform vec4 scSeason;
uniform vec4 scSun;
uniform vec2 scHalf;
uniform float scTime;
uniform vec4 burnt[${BURNT}];
uniform highp sampler2D heights;
uniform sampler2D growth;
uniform sampler2D scCover;
uniform sampler2D scClimate;
varying vec3 vColor;
varying vec2 vCell;
varying vec2 vDead; // 1 for a dead stalk, and how much snow lies on it
${WEATHER_GLSL}${CLOUD_GLSL}
void main(void) {
	float side = around.z;
	vec2 root = around.xy + mod(position.xz * side - around.xy + side * 0.5, side) - side * 0.5;
	vec2 at = root;
	vec2 map = clamp(at / scHalf * 0.5 + 0.5, 0.001, 0.999);
	vDead = vec2(0.0);
	vec3 grows = textureLod(growth, map, 0.0).rgb;
	float corn = step(grows.r, grows.g);
	float share = max(grows.r, grows.g);
	// the rim of the square is ragged and low, so that nobody sees where it ends
	vec2 off = abs(root - around.xy) / (side * 0.5);
	float rim = 1.0 - smoothstep(0.72, 0.98, max(off.x, off.y) + (uv.y - 0.5) * 0.2);
	float stands = step(uv.y * 0.92 + 0.04, share) * rim * around.w;
	if (stands < 0.02) {
		gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
		vColor = vec3(0.0);
		vCell = vec2(0.0);
		return;
	}
	float big = scNoise(at / 430.0 + 5.0), mid = scNoise(at / 90.0);
	float dry = textureLod(scCover, map, 0.0).b + scSeason.y * 0.12;
	// mostly thick sward, here and there tall grass gone to seed, thin wisps where it is dry
	float seeds = step(0.90 - 0.10 * scSeason.y, uv2.x) * (1.0 - corn);
	float wisps = step(uv2.x, clamp(dry * 0.7, 0.04, 0.5)) * (1.0 - corn);
	float grass = size.y * (0.62 + 0.62 * mid) * (1.0 - 0.30 * scSeason.w + 0.25 * scSeason.x + 0.20 * scSeason.y) * (1.0 + 0.75 * seeds + 0.35 * wisps);
	float ear = 7.4 * (0.30 + 0.35 * scSeason.x + 0.75 * scSeason.y - 0.1 * scSeason.z);
	// only the tips look out of deep snow
	float snow = scSnow(at);
	float lot = fract(uv.y * 37.0 + uv2.x * 11.0);
	// in winter dead stalks stand here and there where the grass was, and the young corn lies under the snow
	float dead = step(lot, clamp(scSeason.w * 1.5 - 0.15, 0.0, 1.0)) * (1.0 - corn);
	float kind = floor(fract(uv2.x * 7.0) * 4.0);
	float few = min(0.985, mix(0.70, 0.90, snow) + 0.16 * (0.5 - big) + 0.12 * (0.5 - mid));
	stands *= mix(1.0 - step(uv2.x, 1.2 * snow), step(few, uv2.x), dead);
	grass = mix(grass, size.y * mix(1.25, 0.95, step(2.5, kind)) * (0.75 + 0.5 * mid), dead);
	// where a siege has burnt the fields only charred stubble is left, and new growth comes up tuft by tuft
	float fire = 0.0;
	for (int i = 0; i < ${BURNT}; i++) {
		if (burnt[i].w <= 0.0) continue;
		float far = length(at - burnt[i].xy) / burnt[i].z + (mid - 0.5) * 0.5 + (1.0 - corn) * 0.35;
		fire = max(fire, burnt[i].w * (1.0 - smoothstep(0.8, 1.0, far)));
	}
	fire = step(lot, fire * 1.15 - 0.05);
	stands *= mix(1.0, step(0.45, uv2.x), fire);
	float tall = mix(1.0, 0.42, fire) * mix(grass, ear, corn) * (1.0 - 0.35 * snow * (1.0 - dead)) * stands * (0.6 + 0.4 * share) * (0.8 + 0.4 * uv2.y);
	// the wind runs over the land in gusts
	float gust = scNoise(at / 150.0 - vec2(scTime * 0.55, scTime * 0.24));
	float sway = (gust - 0.25) * 0.75 + sin(scTime * 2.3 + uv2.y * 6.28 + at.x * 0.05) * 0.09;
	float up = uv.x;
	vec3 p = vec3(at.x, ${(LAND_Y + 4).toFixed(1)} + textureLod(heights, map, 0.0).r, at.y);
	float wide = size.x * (0.8 + 0.45 * uv2.y) * smoothstep(0.0, 0.3, stands) * mix(1.0, 0.80, dead);
	float turned = (uv.y - 0.5) * 0.6;
	p.xz += position.y * wide * (vec2(ahead.y, -ahead.x) * cos(turned) + ahead * sin(turned));
	p.x += up * tall * sway * 0.5;
	// they lean away from the camera, which looks down on them, and so show their whole height
	p.xz += ahead * up * tall * (0.6 + sway * 0.2);
	p.y += up * tall;
	vec4 cell = corn > 0.5 ? vec4(0.5, 0.0, 0.25, 0.20) : seeds > 0.5 ? vec4(0.0, 0.25, 0.25, 0.23) : wisps > 0.5 ? vec4(0.25, 0.25, 0.25, 0.18) : vec4(0.75, 0.0, 0.25, 0.125);
	cell = mix(cell, vec4(kind * 0.25, 0.0, 0.25, 0.5), dead);
	float across = uv2.y < 0.5 ? position.y : -position.y;
	vCell = cell.xy + vec2(0.003) + (cell.zw - 0.006) * vec2(across * 0.5 + 0.5, up);
	gl_Position = viewProjection * vec4(p, 1.0);

	vec3 green = mix(vec3(0.265, 0.320, 0.130), vec3(0.355, 0.385, 0.165), big * 0.5 + uv2.y * 0.5);
	vec3 straw = vec3(0.600, 0.520, 0.280);
	float yellow = clamp(smoothstep(0.25, 0.8, dry) * 0.8 + scSeason.y * 0.35 + scSeason.z * 0.45 + scSeason.w * 0.25 - scSeason.x * 0.3, 0.0, 0.9);
	vec3 meadow = mix(green, straw, yellow * (0.55 + 0.6 * uv.y));
	vec3 field = mix(vec3(0.360, 0.440, 0.165), vec3(0.310, 0.350, 0.150), scSeason.w);
	field = mix(field, vec3(0.880, 0.660, 0.240), scSeason.y);
	field = mix(field, vec3(0.680, 0.540, 0.300), scSeason.z);
	vec3 tone = mix(meadow, field, corn);
	tone *= 1.0 - 0.36 * scWet(at);
	tone *= mix(0.86, 1.32, up) * (0.84 + 0.32 * uv2.y) * (0.88 + 0.35 * gust);
	// flowers on the longest blades of the hay meadows
	float flower = step(0.95, uv2.x) * grows.b * step(0.5, up) * (scSeason.x + 0.35 * scSeason.y);
	tone = mix(tone, uv.y < 0.4 ? vec3(0.95, 0.83, 0.30) : uv.y < 0.7 ? vec3(0.93, 0.92, 0.90) : vec3(0.78, 0.30, 0.34), flower);
	vec3 stalk = kind < 0.5 ? vec3(0.52, 0.41, 0.28) : kind < 1.5 ? vec3(0.60, 0.49, 0.34) : kind < 2.5 ? vec3(0.50, 0.32, 0.20) : vec3(0.76, 0.64, 0.43);
	tone = mix(tone, stalk * (0.8 + 0.4 * uv2.y) * (1.0 - 0.3 * scWet(at)), dead);
	tone = mix(tone, vec3(0.80, 0.85, 0.92), snow * smoothstep(0.16, 0.0, up)); // the foot is snowed in
	tone = mix(tone, mix(vec3(0.075, 0.066, 0.060), vec3(0.20, 0.17, 0.14), up * uv2.y), fire * (1.0 - snow));
	vDead = vec2(dead, snow);
	vColor = tone * (1.0 - scCloud(at) * 0.4);
}`;

Effect.ShadersStore["sultanMeadowFragmentShader"] = `
precision highp float;
varying vec3 vColor;
varying vec2 vCell;
varying vec2 vDead;
uniform sampler2D plants;
uniform sampler2D stalks;
void main(void) {
	vec4 plant = vDead.x > 0.5 ? texture2D(stalks, vCell) : texture2D(plants, vCell);
	// smaller copies of the picture are blurred: without this, blades would vanish from afar
	vec2 tx = dFdx(vCell) * 2048.0, ty = dFdy(vCell) * 2048.0;
	float level = max(0.0, 0.5 * log2(max(0.0001, max(dot(tx, tx), dot(ty, ty)))));
	if (plant.a * (1.0 + level * 0.16 * (1.0 - vDead.x)) < mix(0.36, 0.14, vDead.x)) discard;
	vec3 color = vColor * mix(vec3(0.5), plant.rgb, 0.75) * 1.7;
	// snow rests on the upper sides, which are the bright ones in the picture
	color = mix(color, vec3(0.86, 0.90, 0.96), vDead.x * vDead.y * smoothstep(0.46, 0.62, plant.r) * 0.55);
	// thin stalks cover only a part of what is behind them
	color = mix(color, mix(vec3(0.44, 0.39, 0.25), vec3(0.80, 0.85, 0.92), vDead.y), vDead.x * (1.0 - smoothstep(0.05, 0.48, plant.a)) * 0.72);
	gl_FragColor = vec4(color, 1.0);
}`;

export class Meadow {
	private _layers: { mesh: Mesh; material: ShaderMaterial; around: Vector4 }[];
	private _heights: RawTexture;
	private _growth: Texture;
	private _low = false;

	/** To be made after the atmosphere, whose map of the climate it reads. */
	public constructor(scene: Scene, cover: Texture) {
		const [columns, deep] = [Math.round((HALF_W * 2) / STEP), Math.round((HALF_H * 2) / STEP)];
		const heights = new Uint16Array(columns * deep);
		for (let j = 0; j < deep; j++) for (let i = 0; i < columns; i++) heights[j * columns + i] = ToHalfFloat(landHeight(((i + 0.5) / columns) * HALF_W * 2 - HALF_W, ((j + 0.5) / deep) * HALF_H * 2 - HALF_H));
		this._heights = new RawTexture(heights, columns, deep, Constants.TEXTUREFORMAT_R, scene, false, false, Texture.BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT);
		this._growth = new Texture("/map/meadow.webp", scene, true, true, Texture.BILINEAR_SAMPLINGMODE);
		for (const texture of [this._heights, this._growth]) texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
		const climate = scene.textures.find((t) => t.name === "Climate");

		const plants = foliageMaterial(scene).diffuseTexture, stalks = bareMaterial(scene).diffuseTexture;
		const shape = this._shape();
		let drawn: Mesh | null = null; // all layers are the same tufts
		this._layers = LAYERS.map(({ wide, high }, i) => {
			const material = new ShaderMaterial(`SultanMeadow${i}`, scene, { vertex: "sultanMeadow", fragment: "sultanMeadow" }, {
				attributes: ["position", "uv", "uv2"],
				uniforms: ["viewProjection", "around", "ahead", "size", "scSeason", "scSun", "scHalf", "scTime", "burnt"],
				samplers: ["plants", "stalks", "heights", "growth", "scCover", "scClimate"],
			});
			material.backFaceCulling = false;
			if (plants) material.setTexture("plants", plants);
			if (stalks) material.setTexture("stalks", stalks);
			material.setVector2("size", new Vector2(wide, high));
			material.setTexture("heights", this._heights);
			material.setTexture("growth", this._growth);
			material.setTexture("scCover", cover);
			if (climate) material.setTexture("scClimate", climate);
			material.setVector2("scHalf", new Vector2(HALF_W, HALF_H));
			material.setArray4("burnt", new Array(BURNT * 4).fill(0));
			const mesh = new Mesh(`Meadow${i}`, scene);
			if (drawn) drawn.geometry!.applyToMesh(mesh);
			else shape.applyToMesh((drawn = mesh));
			mesh.material = material;
			mesh.isPickable = false;
			mesh.alwaysSelectAsActiveMesh = true;
			mesh.setEnabled(false);
			return { mesh, material, around: new Vector4() };
		});
	}

	private _shape(): VertexData {
		const roll = dice(733);
		const count = TUFTS * TUFTS * 4;
		const [positions, uvs, uvs2] = [3, 2, 2].map((size) => new Float32Array(count * size));
		const indices = new Uint32Array(TUFTS * TUFTS * 6);
		let base = 0;
		for (let j = 0; j < TUFTS; j++) for (let i = 0; i < TUFTS; i++) {
			const [x, z, own, kind, tall] = [(i + roll()) / TUFTS, (j + roll()) / TUFTS, roll(), roll(), roll()];
			indices.set([base, base + 1, base + 2, base, base + 2, base + 3], (base / 4) * 6);
			for (const [side, up] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
				positions.set([x, side, z], base * 3);
				uvs.set([up, own], base * 2);
				uvs2.set([kind, tall], base * 2);
				base++;
			}
		}
		return Object.assign(new VertexData(), { positions, uvs, uvs2, indices });
	}

	public setDetail(detail: Detail): void {
		this._low = detail === "Low";
	}

	/** `x`, `z` is the place in the middle of the view. */
	public update(time: number, height: number, x: number, z: number, season: Vector4, burnt: number[]): void {
		this._layers.forEach(({ mesh, material, around }, i) => {
			const { side, from, to } = LAYERS[i];
			const stands = this._low ? 0 : Math.max(0, Math.min(1, (to - height) / (to - from)));
			if (mesh.isEnabled(false) !== stands > 0) mesh.setEnabled(stands > 0);
			if (!stands) return;
			// the view reaches further ahead than behind
			material.setVector4("around", around.set(x + heading.ahead.x * side * 0.14, z + heading.ahead.y * side * 0.14, side, stands));
			material.setVector2("ahead", heading.ahead);
			material.setVector4("scSeason", season);
			material.setVector4("scSun", cloudSun);
			material.setFloat("scTime", time);
			material.setArray4("burnt", burnt);
		});
	}

	public dispose(): void {
		for (const { mesh, material } of this._layers) {
			mesh.dispose();
			material.dispose();
		}
		this._heights.dispose();
		this._growth.dispose();
	}
}
