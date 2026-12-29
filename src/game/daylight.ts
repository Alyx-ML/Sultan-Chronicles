import "@babylonjs/core/Meshes/thinInstanceMesh";

import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Effect } from "@babylonjs/core/Materials/effect";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Constants } from "@babylonjs/core/Engines/constants";
import { Matrix, Quaternion, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";

import { FIRE, LitGroup } from "./settlements";
import { HALF_W } from "./relief";
import { COLUMNS, COLUMN_GLSL, COLUMN_X, localHour, moonlight, sunAt } from "./sun";

/**
 * The light of the day, only for looks: a tint over the finished map, lamps in the towns and the open fires of
 * the beacon towers. It follows the clock and stays gentle, because realm colours have to read at midnight too.
 */

type Hue = [number, number, number];
/** How high the sun stands, as the sine of its angle, and what the map is multiplied by. */
const SKIES: [number, Hue][] = [
	[-0.34, [0.53, 0.59, 0.77]],
	[-0.14, [0.69, 0.66, 0.81]],
	[0.0, [0.92, 0.74, 0.72]],
	[0.14, [1, 0.88, 0.76]],
	[0.34, [1, 1, 1]],
];

const ramp = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));

Effect.ShadersStore["sultanVeilVertexShader"] = `
precision highp float;
attribute vec3 position;
uniform mat4 back; // from the screen to the world
varying vec4 vFar;
void main(void) {
	vFar = back * vec4(position.xy, 0.5, 1.0);
	gl_Position = vec4(position.xy, 0.5, 1.0);
}`;
Effect.ShadersStore["sultanVeilFragmentShader"] = `
precision highp float;
varying vec4 vFar;
uniform vec3 eye;
uniform vec4 day[${COLUMNS}]; // tint and darkness from west to east
${COLUMN_GLSL}
void main(void) {
	// where on the map this point of the screen lies, as dawn and dusk come from the east
	vec3 ray = vFar.xyz / vFar.w - eye;
	float at = scColumn(eye.x + ray.x * eye.y / max(-ray.y, length(ray) * 0.05));
	int i = int(min(at, ${COLUMNS - 2}.0));
	gl_FragColor = vec4(mix(day[i].rgb, day[i + 1].rgb, at - float(i)), 1.0);
}`;

/** Light that adds to what lies behind it: windows, glows, fires and lightning. */
Effect.ShadersStore["sultanGlowVertexShader"] = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 viewProjection;
uniform vec4 day[${COLUMNS}];
// 1 for lamps that follow the darkness where they stand, their strength by night and on winter days, and how much of the latter goes at night
uniform vec4 local;
varying vec4 vGlow;
#include<instancesDeclaration>
${COLUMN_GLSL}
void main(void) {
	#include<instancesVertex>
	vGlow = color;
	if (local.x > 0.5) {
		float at = scColumn(finalWorld[3].x);
		int i = int(min(at, ${COLUMNS - 2}.0));
		float dark = mix(day[i].a, day[i + 1].a, at - float(i));
		vGlow.a *= dark * local.y + local.z * (1.0 - local.w * dark);
	}
	gl_Position = viewProjection * finalWorld * vec4(position, 1.0);
}`;
Effect.ShadersStore["sultanGlowFragmentShader"] = `
precision highp float;
varying vec4 vGlow;
uniform float strength;
uniform float cover; // how much of the light behind it a glow takes away, so that it stays orange over snow
void main(void) {
	// the heart of a light is brighter than white and glows, see bloom in graphics.ts
	gl_FragColor = vec4(vGlow.rgb * vGlow.a * strength * (1.0 + 1.5 * vGlow.a), min(1.0, vGlow.a * strength * cover));
}`;

export function glowMaterial(name: string, scene: Scene): ShaderMaterial {
	const material = new ShaderMaterial(name, scene, { vertex: "sultanGlow", fragment: "sultanGlow" }, { attributes: ["position", "color"], uniforms: ["world", "viewProjection", "strength", "cover", "day", "local"], needAlphaBlending: true });
	material.alphaMode = Constants.ALPHA_ONEONE;
	material.backFaceCulling = false;
	material.disableDepthWrite = true;
	material.setFloat("strength", 0);
	material.setFloat("cover", 0);
	material.setVector4("local", Vector4.Zero());
	return material;
}

/** Faces with a colour and a strength at every corner. */
export class GlowShape {
	private _positions: number[] = [];
	private _colors: number[] = [];
	private _indices: number[] = [];

	public fan(hue: Hue, points: number[][], strengths: number[]): this {
		const base = this._positions.length / 3;
		points.forEach((p, i) => {
			this._positions.push(...p);
			this._colors.push(...hue, strengths[i]);
			if (i > 1) this._indices.push(base, base + i - 1, base + i);
		});
		return this;
	}

	/** A round glow lying flat. */
	public disc(hue: Hue, [x, y, z]: number[], radius: number, strength: number): this {
		const rings = [[0.35, 0.42], [0.7, 0.1], [1, 0]];
		const at = (r: number, i: number) => [x + Math.cos((i / 16) * Math.PI * 2) * r * radius, y, z + Math.sin((i / 16) * Math.PI * 2) * r * radius];
		for (let i = 0; i < 16; i++) {
			this.fan(hue, [[x, y, z], at(0.35, i), at(0.35, i + 1)], [strength, strength * 0.42, strength * 0.42]);
			for (let k = 0; k < 2; k++) {
				const [[r0, s0], [r1, s1]] = [rings[k], rings[k + 1]];
				this.fan(hue, [at(r0, i), at(r1, i), at(r1, i + 1), at(r0, i + 1)], [s0 * strength, s1 * strength, s1 * strength, s0 * strength]);
			}
		}
		return this;
	}

	public build(name: string, scene: Scene, material: ShaderMaterial): Mesh {
		const mesh = new Mesh(name, scene);
		const data = new VertexData();
		data.positions = this._positions;
		data.colors = this._colors;
		data.indices = this._indices;
		data.applyToMesh(mesh);
		mesh.material = material;
		mesh.isPickable = false;
		mesh.alwaysSelectAsActiveMesh = true;
		return mesh;
	}
}

const LAMP: Hue = [1, 0.54, 0.17];
/** Low winter sun: a cooler, slightly blue light over everything, but hardly darker. */
const WINTER: Hue = [0.89, 0.97, 1.06];
const EMBER: Hue = [1, 0.4, 0.1];
const FLAME: Hue = [1, 0.78, 0.35];

export class Daylight {
	/** 0 by day, 1 in the dead of night, where the player looks. */
	public dark = 0;
	/** How much of the morning mist lies in the valleys, from west to east. */
	public readonly haze: number[] = new Array(COLUMNS).fill(0);
	/** Tint and darkness from west to east. */
	public readonly day: number[] = new Array(COLUMNS * 4).fill(1);
	/** How much of the course of the day shows: 0 while days go by too fast for it. */
	public get share(): number {
		return this._steadiness;
	}
	private _veil: Mesh;
	private _veilMaterial: ShaderMaterial;
	private _windows: ShaderMaterial;
	private _halo: ShaderMaterial;
	private _fire: ShaderMaterial;
	private _lit: { group: LitGroup; meshes: Mesh[]; shown: number }[] = [];
	private _fires: Mesh | null = null;
	private _towers: Vector3[] = [];
	private _places = new Float32Array(0);
	private _steadiness = 0;

	public constructor(scene: Scene, groups: LitGroup[]) {
		const veil = new ShaderMaterial("SultanVeil", scene, { vertex: "sultanVeil", fragment: "sultanVeil" }, { attributes: ["position"], uniforms: ["back", "eye", "day"], needAlphaBlending: true });
		veil.alphaMode = Constants.ALPHA_MULTIPLY;
		veil.backFaceCulling = false;
		veil.disableDepthWrite = true;
		veil.depthFunction = Constants.ALWAYS;
		this._veilMaterial = veil;
		this._veil = new Mesh("DaylightVeil", scene);
		const screen = new VertexData();
		screen.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
		screen.indices = [0, 1, 2, 0, 2, 3];
		screen.applyToMesh(this._veil);
		this._veil.material = veil;
		this._veil.isPickable = false;
		this._veil.alwaysSelectAsActiveMesh = true;
		const back = new Matrix();
		this._veil.onBeforeRenderObservable.add(() => {
			const camera = scene.activeCamera;
			if (!camera) return;
			scene.getTransformMatrix().invertToRef(back);
			veil.setMatrix("back", back);
			veil.setVector3("eye", camera.globalPosition);
		});
		this._veil.alphaIndex = 1010; // after everything on the map, before the lights

		this._windows = glowMaterial("SultanWindows", scene);
		this._halo = glowMaterial("SultanHalo", scene);
		this._halo.depthFunction = Constants.ALWAYS;
		this._halo.alphaMode = Constants.ALPHA_PREMULTIPLIED;
		this._halo.setFloat("cover", 0.75);
		this._fire = glowMaterial("SultanFire", scene);
		this._fire.setVector4("local", new Vector4(1, 1, 0, 0));
		for (const material of [this._windows, this._fire]) material.setFloat("strength", 1);

		for (const group of groups) {
			const panes = new GlowShape();
			for (const [[x, y, z], yaw, w, h] of group.lamps) {
				const [ux, uz] = [(Math.cos(yaw) * w) / 2, (-Math.sin(yaw) * w) / 2];
				panes.fan(LAMP, [[x - ux, y - h / 2, z - uz], [x + ux, y - h / 2, z + uz], [x + ux, y + h / 2, z + uz], [x - ux, y + h / 2, z - uz]], [1, 1, 1, 1]);
			}
			const halo = new GlowShape().disc(LAMP, [0, 30, 0], ...group.halo);
			const meshes = [panes.build(`Windows_${group.name}`, scene, this._windows), halo.build(`Halo_${group.name}`, scene, this._halo)];
			for (const mesh of meshes) mesh.alphaIndex = 1011;
			this._lit.push({ group, meshes, shown: -1 });
			if (group.name === "Port") for (let i = 0; i < group.matrices.length; i += 16) this._towers.push(Vector3.TransformCoordinates(Vector3.FromArray(FIRE), Matrix.FromArray(group.matrices, i)));
		}
		if (this._towers.length) {
			const shape = new GlowShape().disc(LAMP, [0, 2, 0], 85, 0.6);
			for (let k = 0; k < 3; k++) {
				const [cos, sin] = [Math.cos(k * 1.047), Math.sin(k * 1.047)];
				for (const [hue, size] of [[EMBER, 1], [FLAME, 0.6]] as [Hue, number][]) {
					const outline = [[-4.5, 0], [-5, 5], [-2, 12], [0.6, 19], [2.2, 11], [5, 5], [4.5, 0]];
					shape.fan(hue, [[0, 3, 0], ...outline.map(([a, y]) => [a * cos * size, y * size, a * sin * size])], [0.8, 0.3, 0.3, 0.25, 0, 0.25, 0.3, 0.3]);
				}
			}
			this._fires = shape.build("BeaconFires", scene, this._fire);
			this._fires.alphaIndex = 1012;
			this._places = new Float32Array(this._towers.length * 16);
			this._fires.thinInstanceSetBuffer("matrix", this._places, 16, false);
		}
	}

	/**
	 * `steady` keeps plain daylight: at high speed the days would flicker past. `winter` runs from 0 to 1. `eye` is where the
	 * camera stands: close by the windows show, so the glow over a town is fainter. `date` is the day of the game.
	 */
	public update(dt: number, hour: number, time: number, steady: boolean, winter: number, eye: Vector3, date: number): void {
		const wanted = steady ? 0 : 1;
		this._steadiness += (wanted - this._steadiness) * Math.min(1, dt * 0.0015);
		const share = this._steadiness;
		const darkAt = (up: number) => (1 - ramp(up, -0.3, 0.06)) * share;
		let [least, most] = [1, 0];
		const moonless = 1 - moonlight(date);
		COLUMN_X.forEach((x, k) => {
			const here = localHour(hour, x), up = sunAt(here, date, sunny).y;
			let i = 1;
			while (i < SKIES.length - 1 && SKIES[i][0] < up) i++;
			const [[h0, a], [h1, b]] = [SKIES[i - 1], SKIES[i]];
			const t = ramp(up, h0, h1);
			for (let c = 0; c < 3; c++) {
				const tint = Math.min(1, (1 + (a[c] + (b[c] - a[c]) * t - 1) * share) * (1 + (WINTER[c] - 1) * winter * (1 - 0.8 * darkAt(up)))) * (1 - 0.2 * moonless * darkAt(up));
				this.day[k * 4 + c] = tint;
				least = Math.min(least, tint);
			}
			const dark = darkAt(up);
			this.day[k * 4 + 3] = dark;
			most = Math.max(most, dark);
			this.haze[k] = here < 12 ? ramp(up, -0.18, 0.06) * (1 - ramp(up, 0.2, 0.42)) * share : 0;
		});
		for (const material of [this._veilMaterial, this._windows, this._halo, this._fire]) material.setArray4("day", this.day);
		this._veil.setEnabled(least < 0.995);
		this.dark = darkAt(sunAt(localHour(hour, eye.x), date, sunny).y);

		// on short grey winter days lamps and hearths burn from morning on
		const lit = most > 0.01 || winter > 0.01;
		for (const town of this._lit) {
			const { group, meshes } = town;
			if (town.shown !== group.version && group.matrices.length) for (const mesh of meshes) mesh.thinInstanceSetBuffer("matrix", group.matrices, 16, true);
			town.shown = group.version;
			for (const mesh of meshes) mesh.setEnabled(lit && group.matrices.length > 0);
		}
		this._fires?.setEnabled(most > 0.01);
		this._windows.setVector4("local", new Vector4(1, 0.95, 0.76 * winter, 1));
		this._halo.setVector4("local", new Vector4(1, 0.5, winter * (0.3 + 0.6 * ramp(eye.y, 400, 2600)), 0.7));
		this._halo.setFloat("strength", 1 + 0.04 * Math.sin(time * 2.1));
		if (most <= 0.01) return;
		if (!this._fires) return;
		this._towers.forEach((at, k) => {
			// every fire flickers in its own time
			const t = time + k * 7.3;
			const flicker = Math.sin(t * 7.1) * 0.5 + Math.sin(t * 11.7 + 1) * 0.3 + Math.sin(t * 17.3 + 2) * 0.2;
			size.set(1 + 0.05 * flicker, 1 + 0.2 * flicker, 1 + 0.05 * flicker);
			Matrix.ComposeToRef(size, Quaternion.RotationYawPitchRollToRef(k * 1.9, 0.08 * Math.sin(t * 3.3), 0.1 * Math.sin(t * 2.3), turn), at, spot);
			spot.copyToArray(this._places, k * 16);
		});
		this._fires.thinInstanceBufferUpdated("matrix");
	}

	/** 0 by day, 1 in the dead of night, at a place on the map. */
	public darkAt(x: number): number {
		const at = Math.max(0, Math.min(1, x / (HALF_W * 2) + 0.5)) * (COLUMNS - 1), i = Math.min(COLUMNS - 2, Math.floor(at));
		const [a, b] = [this.day[i * 4 + 3], this.day[i * 4 + 7]];
		return a + (b - a) * (at - i);
	}

	public dispose(): void {
		for (const mesh of [this._veil, this._fires, ...this._lit.flatMap((l) => l.meshes)]) mesh?.dispose();
		for (const material of [this._veilMaterial, this._windows, this._halo, this._fire]) material.dispose();
	}
}

const size = new Vector3(1, 1, 1);
const turn = new Quaternion();
const spot = new Matrix();
const sunny = new Vector3();
