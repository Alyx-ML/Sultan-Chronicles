import "@babylonjs/core/Meshes/thinInstanceMesh";

import { Scene } from "@babylonjs/core/scene";
import { Constants } from "@babylonjs/core/Engines/constants";
import { Effect } from "@babylonjs/core/Materials/effect";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";

import type { Post } from "./campaign";
import { GlowShape, glowMaterial } from "./daylight";
import { kitMaterial } from "./kit";
import { Crowd } from "./map-traffic";
import { landHeight } from "./relief";
import { Point, Sculpt, skinned } from "./sculpt";

/** What armies carry through the dark and leave behind in the snow: torches, and footprints that melt away. */

/** The season sheet lies at 18 over the land, see atmosphere.ts. */
const SHEET = 18;
/** Where the flames burn in the models of company(), and the stern lantern of the flagship. */
const HAND = 25;
const TORCHES: Record<"line" | "column" | "ship", Point[]> = {
	line: [[43.5, HAND, 16], [-38.5, HAND, 16], [27, HAND, 0], [-21.5, HAND, 0], [7, HAND, 4], [-11, HAND, 4], [41, HAND + 5, -17], [-35, HAND + 5, -17]],
	column: [[11.8, HAND, 8], [-6.2, HAND, -8.5], [11.8, HAND, -29], [-6.2, HAND, -37], [11.8, HAND, -54], [-4, HAND + 5, 55], [10, HAND + 5, 33]],
	ship: [[0, 28.5, -42.5]],
};
const MOST = 1200;

export class Torches {
	private _poles: Record<"line" | "column", Crowd>;
	private _flames: Crowd;
	private _pools: Crowd;
	private _fire: ShaderMaterial;
	private _light: ShaderMaterial;

	public constructor(scene: Scene) {
		const poles = (which: "line" | "column") => {
			const s = new Sculpt(true);
			for (const [x, y, z] of TORCHES[which]) {
				s.pole(skinned([0.36, 0.24, 0.14], "timber"), [x, y - 14, z - 1.5], [x, y - 1, z], 0.35, 0.45, 5);
				s.pole([0.1, 0.08, 0.07], [x, y - 2.4, z - 0.1], [x, y, z + 0.1], 0.8, 1, 6);
			}
			return new Crowd(s.build(`Torches_${which}`, scene, kitMaterial(scene)), 200);
		};
		this._poles = { line: poles("line"), column: poles("column") };

		this._fire = glowMaterial("SultanTorches", scene);
		const flame = new GlowShape().disc([1, 0.52, 0.16], [0, 2, 0], 9, 0.55);
		for (let k = 0; k < 3; k++) {
			const [cos, sin] = [Math.cos(k * 1.047), Math.sin(k * 1.047)];
			for (const [hue, size] of [[[1, 0.42, 0.1], 1], [[1, 0.8, 0.38], 0.6]] as [[number, number, number], number][]) {
				const outline = [[-1.4, 0], [-1.7, 2.4], [-0.8, 5.4], [0.2, 9], [0.9, 5], [1.7, 2.4], [1.4, 0]];
				flame.fan(hue, [[0, 1.4, 0], ...outline.map(([a, y]) => [a * cos * size, y * size, a * sin * size])], [1, 0.5, 0.5, 0.4, 0, 0.4, 0.5, 0.5]);
			}
		}
		const flames = flame.build("TorchFlames", scene, this._fire);
		flames.alphaIndex = 1012; // after the veil of the night
		this._flames = new Crowd(flames, MOST);

		// firelight on the ground; it takes some of the snow's blue away, so that it stays orange
		this._light = glowMaterial("SultanTorchlight", scene);
		this._light.depthFunction = Constants.ALWAYS; // it lies over every slope, like the glow of the towns
		this._light.alphaMode = Constants.ALPHA_PREMULTIPLIED;
		this._light.setFloat("cover", 0.6);
		const pools = new GlowShape().disc([1, 0.5, 0.16], [0, 0, 0], 52, 0.42).build("TorchPools", scene, this._light);
		pools.alphaIndex = 1011;
		this._pools = new Crowd(pools, MOST);
	}

	/** `dark` as in Atmosphere; in winter the torches are lit earlier in the evening. */
	public update(time: number, posts: Post[], dark: number, winter: number): void {
		const lit = Math.min(1, dark * (1.5 + winter));
		const crowds = [this._poles.line, this._poles.column, this._flames, this._pools];
		for (const crowd of crowds) crowd.begin();
		this._fire.setFloat("strength", lit);
		this._light.setFloat("strength", lit);
		let left = MOST;
		if (lit > 0.02) for (const post of posts) {
			if (!post.shown) continue;
			const kind = post.afloat ? "ship" : post.marching ? "column" : "line";
			const spots = TORCHES[kind];
			if ((left -= spots.length) < 0) break;
			if (kind !== "ship") this._poles[kind].add(post.x, post.y, post.z, post.yaw, post.scale);
			const [sin, cos] = [Math.sin(post.yaw), Math.cos(post.yaw)];
			for (const [i, [x, y, z]] of spots.entries()) {
				const [px, pz] = [post.x + (x * cos + z * sin) * post.scale, post.z + (z * cos - x * sin) * post.scale];
				// each flickers in its own time, and its light with it
				const t = time + i * 5.3 + post.id * 2.1;
				const flicker = Math.sin(t * 7.3) * 0.5 + Math.sin(t * 12.1 + 1) * 0.3 + Math.sin(t * 18.7 + 2) * 0.2;
				this._flames.add(px, post.y + y * post.scale, pz, i * 1.3, post.scale * (1 + 0.14 * flicker), 0.12 * Math.sin(t * 2.7), 0.1 * Math.sin(t * 3.1));
				this._pools.add(px, Math.max(post.y + 4, SHEET + landHeight(px, pz)) + 1, pz, 0, post.scale * (kind === "ship" ? 1.5 : 1) * (1 + 0.05 * flicker));
			}
		}
		for (const crowd of crowds) crowd.end();
	}

	public dispose(): void {
		for (const crowd of [this._poles.line, this._poles.column, this._flames, this._pools]) crowd.dispose();
		this._fire.dispose();
		this._light.dispose();
	}
}

/** Hours of the game until a print has melted: the trail is as long at every speed, and stays while the game is paused. */
const MELTS = 7;
const PRINTS = 2400;
/** From one row of prints to the next, and where the last men of a column walk. */
const STRIDE = 8.4;
const TAIL = -58;
/** Heights of the camera between which the prints fade out. */
const [NEAR, FAR] = [1700, 2900];

Effect.ShadersStore["sultanPrintsVertexShader"] = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute float born;
uniform mat4 viewProjection;
uniform float now;
varying vec4 vPrint;
#include<instancesDeclaration>
void main(void) {
	#include<instancesVertex>
	float age = clamp((now - born) / ${MELTS.toFixed(1)}, 0.0, 1.0);
	vPrint = vec4(color.rgb, color.a * (1.0 - age * age * age));
	gl_Position = viewProjection * finalWorld * vec4(position, 1.0);
}`;
Effect.ShadersStore["sultanPrintsFragmentShader"] = `
precision highp float;
varying vec4 vPrint;
uniform float strength;
void main(void) {
	gl_FragColor = vec4(vPrint.rgb, vPrint.a * strength);
}`;

export class Footprints {
	private _material: ShaderMaterial;
	private _mesh: Mesh;
	private _places = new Float32Array(PRINTS * 16);
	private _born = new Float32Array(PRINTS).fill(-1e6);
	private _next = 0;
	private _now = 0;
	/** Where each army last left a row. */
	private _last = new Map<number, { x: number; z: number }>();
	private _matrix = new Matrix();
	private _turn = new Quaternion();
	private _size = new Vector3();
	private _place = new Vector3();

	public constructor(scene: Scene) {
		this._material = new ShaderMaterial("SultanPrints", scene, { vertex: "sultanPrints", fragment: "sultanPrints" }, { attributes: ["position", "color", "born"], uniforms: ["world", "viewProjection", "now", "strength"], needAlphaBlending: true });
		this._material.backFaceCulling = false;
		this._material.disableDepthWrite = true;
		this._material.zOffset = -2;

		// one row: a left and a right foot for each of the three files, the hollow in blue shade, its far rim in the light
		const [positions, colors, indices]: number[][] = [[], [], []];
		const oval = (x: number, z: number, wide: number, long: number, turn: number, hue: number[], middle: number, rim: number) => {
			const base = positions.length / 3;
			positions.push(x, 0, z);
			colors.push(...hue, middle);
			for (let i = 0; i <= 10; i++) {
				const a = (i / 10) * Math.PI * 2, [u, v] = [Math.cos(a) * wide, Math.sin(a) * long];
				positions.push(x + u * Math.cos(turn) + v * Math.sin(turn), 0, z + v * Math.cos(turn) - u * Math.sin(turn));
				colors.push(...hue, rim);
				if (i) indices.push(base, base + i, base + i + 1);
			}
		};
		// snow trodden by the many before them
		oval(0, 0, 19, 10, 0, [0.5, 0.57, 0.72], 0.42, 0);
		[-9, 0, 9].forEach((file, f) => {
			for (const side of [-1, 1]) {
				const z = side * STRIDE * 0.25 + Math.sin(f * 4.1 + side) * 1.1, x = file + side * 1.7 + Math.sin(f * 2.7 + side * 3) * 0.6;
				oval(x + 0.25, z + 0.4, 1.95, 3.1, side * 0.16, [0.97, 0.98, 1], 0.7, 0.3);
				oval(x, z, 1.45, 2.6, side * 0.16, [0.14, 0.18, 0.3], 1, 0.7);
			}
		});
		this._mesh = new Mesh("Footprints", scene);
		const data = new VertexData();
		Object.assign(data, { positions, colors, indices });
		data.applyToMesh(this._mesh);
		this._mesh.material = this._material;
		this._mesh.isPickable = false;
		this._mesh.alwaysSelectAsActiveMesh = true;
		this._mesh.alphaIndex = 1009; // after the falling snow, which would wash them out, but under the night
		this._mesh.thinInstanceSetBuffer("matrix", this._places, 16, false);
		this._mesh.thinInstanceSetBuffer("born", this._born, 1, false);
		this._mesh.setEnabled(false);
	}

	/** `snowAt` tells how much of a place is covered, 0..1. `hours` is the time of the game. */
	public update(hours: number, posts: Post[], height: number, snowAt: (x: number, z: number) => number): void {
		this._now = hours;
		const strength = Math.max(0, Math.min(1, (FAR - height) / (FAR - NEAR)));
		let fresh = false;
		if (!strength) this._last.clear();
		else for (const post of posts) {
			if (!post.marching || post.afloat || !post.shown) {
				this._last.delete(post.id);
				continue;
			}
			const last = this._last.get(post.id);
			const far = last ? Math.hypot(post.x - last.x, post.z - last.z) : Infinity;
			const stride = STRIDE * post.scale;
			if (!last || far > stride * 30) {
				this._last.set(post.id, { x: post.x, z: post.z }); // it has only just come into sight, or was moved
				continue;
			}
			const [sin, cos] = [Math.sin(post.yaw), Math.cos(post.yaw)];
			for (let gone = stride; gone <= far; gone += stride) {
				const rest = Math.max(stride, Math.hypot(post.x - last.x, post.z - last.z));
				last.x += ((post.x - last.x) * stride) / rest;
				last.z += ((post.z - last.z) * stride) / rest;
				const x = last.x + sin * TAIL * post.scale, z = last.z + cos * TAIL * post.scale;
				if (landHeight(x, z) < 0.5 || snowAt(x, z) < 0.35) continue;
				this._tread(x, z, post.yaw, post.scale, sin, cos);
				fresh = true;
			}
		}
		if (fresh) {
			this._mesh.thinInstanceBufferUpdated("matrix");
			this._mesh.thinInstanceBufferUpdated("born");
		}
		this._mesh.setEnabled(strength > 0);
		this._material.setFloat("now", this._now);
		this._material.setFloat("strength", strength);
	}

	/** Another game has begun. */
	public clear(): void {
		this._last.clear();
		this._born.fill(-1e6);
		this._mesh.thinInstanceBufferUpdated("born");
	}

	public dispose(): void {
		this._mesh.dispose();
		this._material.dispose();
	}

	/** One row, lying on the slope. */
	private _tread(x: number, z: number, yaw: number, size: number, sin: number, cos: number): void {
		const d = 8 * size;
		const pitch = -Math.atan2(landHeight(x + sin * d, z + cos * d) - landHeight(x - sin * d, z - cos * d), 2 * d);
		const roll = Math.atan2(landHeight(x + cos * d, z - sin * d) - landHeight(x - cos * d, z + sin * d), 2 * d);
		Quaternion.RotationYawPitchRollToRef(yaw, pitch, roll, this._turn);
		Matrix.ComposeToRef(this._size.setAll(size), this._turn, this._place.set(x, SHEET + landHeight(x, z) + 0.8, z), this._matrix);
		this._matrix.copyToArray(this._places, this._next * 16);
		this._born[this._next] = this._now;
		this._next = (this._next + 1) % PRINTS;
	}
}
