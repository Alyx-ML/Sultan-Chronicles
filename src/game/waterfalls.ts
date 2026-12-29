import { Scene } from "@babylonjs/core/scene";
import { Effect } from "@babylonjs/core/Materials/effect";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";

import { landHeight } from "./relief";
import { Smoke } from "./smoke";

/** Becks that come down from the hills and fall over the sea cliffs, with foam and spray where they meet the water. */

export interface Brink {
	x: number;
	z: number;
	/** The way the cliff faces, out to sea. */
	yaw: number;
	/** Height of its top. */
	top: number;
}

const FALLS = 16;
/** The surface of the sea, see SHEET_Y in atmosphere.ts. */
const SEA = 18.5;
/** How far the face of the cliff stands out from its middle. */
const LIP = 13;

Effect.ShadersStore.sultanFallVertexShader = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 viewProjection;
varying vec2 vUv;
varying vec4 vWhat;
void main(void) {
	vUv = uv;
	vWhat = color;
	gl_Position = viewProjection * vec4(position, 1.0);
}`;
Effect.ShadersStore.sultanFallFragmentShader = `
precision highp float;
varying vec2 vUv; // across -1..1, and the way the water has come
varying vec4 vWhat; // 1 falling, 0 in its bed, -1 the foam below, then fading
uniform float time;
uniform float frozen;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(void) {
	float flow = time * (1.0 - 0.9 * frozen);
	if (vWhat.x < -0.5) {
		float r = length(vUv);
		float rings = noise(vec2(r * 6.0 - flow * 1.6, atan(vUv.y, vUv.x) * 3.0)) * 0.6 + noise(vUv * 9.0 + flow * 0.4) * 0.4;
		gl_FragColor = vec4(vec3(0.93, 0.97, 0.98), (1.0 - smoothstep(0.25, 1.0, r)) * smoothstep(0.25, 0.7, rings + 0.35 * (1.0 - r)) * 0.85);
		return;
	}
	float falling = vWhat.x;
	float speed = mix(9.0, 34.0, falling);
	float threads = noise(vec2(vUv.x * 5.0, (vUv.y - flow * speed) / mix(7.0, 15.0, falling))) * 0.55 + noise(vec2(vUv.x * 12.0 + 4.0, (vUv.y - flow * speed * 1.2) / 6.0)) * 0.45;
	vec3 color = mix(vec3(0.20, 0.42, 0.49), vec3(0.90, 0.96, 0.98), smoothstep(0.25, 0.75, threads + falling * 0.28));
	color = mix(color, vec3(0.74, 0.86, 0.93) * (0.85 + 0.2 * threads), frozen * 0.8);
	float edge = 1.0 - smoothstep(0.55, 1.0, abs(vUv.x) + (threads - 0.5) * 0.5);
	gl_FragColor = vec4(color, edge * vWhat.w * mix(0.85, 0.72 + 0.28 * threads, falling));
}`;

export class Waterfalls {
	private _mesh: Mesh;
	private _material: ShaderMaterial;
	private _spray: Smoke;

	public constructor(scene: Scene, brinks: Brink[]) {
		const chosen: Brink[] = [];
		for (const b of [...brinks].sort((p, q) => q.top - p.top)) {
			if (chosen.length >= FALLS) break;
			if (b.top - SEA < 24 || landHeight(b.x + Math.sin(b.yaw) * 45, b.z + Math.cos(b.yaw) * 45) > 1) continue;
			if (chosen.every((c) => Math.hypot(c.x - b.x, c.z - b.z) > 1100)) chosen.push(b);
		}
		const [positions, uvs, colors, indices]: number[][] = [[], [], [], []];
		for (const { x, z, yaw, top } of chosen) {
			const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
			let gone = 0, before: number[] | null = null;
			const row = (out: number, y: number, half: number, falling: number, shown: number, bend = 0) => {
				const at = [x + sin * out + cos * bend, y, z + cos * out - sin * bend];
				if (before) gone += Math.hypot(at[0] - before[0], at[1] - before[1], at[2] - before[2]);
				for (const side of [-1, 1]) {
					positions.push(at[0] + cos * half * side, y, at[2] - sin * half * side);
					uvs.push(side, gone);
					colors.push(falling, 0, 0, shown);
				}
				const n = positions.length / 3;
				if (before) indices.push(n - 4, n - 2, n - 3, n - 2, n - 1, n - 3);
				before = at;
			};
			// the beck, winding towards the edge
			for (let i = 0; i <= 14; i++) {
				const out = -190 + (i / 14) * (190 + LIP - 4), bend = Math.sin(out / 34 + x) * 9 * (1 - i / 14);
				const land = 10 + landHeight(x + sin * out + cos * bend, z + cos * out - sin * bend);
				row(out, i > 11 ? Math.max(top + 1, land + 9) : land + 9.5, 2.6 + i * 0.16, 0, Math.min(1, i / 5), bend);
			}
			for (let i = 1; i <= 8; i++) {
				const t = i / 8;
				row(LIP - 4 + Math.sqrt(t) * 7, top + 1 + (SEA - top - 1) * t, 4.8 + t * 1.6, Math.min(1, t * 4), 1);
			}
			const first = positions.length / 3, r = 17;
			for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
				positions.push(x + sin * (LIP + 7) + u * r, SEA + 1.5, z + cos * (LIP + 7) + v * r);
				uvs.push(u, v);
				colors.push(-1, 0, 0, 1);
			}
			indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
		}
		const material = new ShaderMaterial("SultanFalls", scene, { vertex: "sultanFall", fragment: "sultanFall" }, { attributes: ["position", "uv", "color"], uniforms: ["viewProjection", "time", "frozen"], needAlphaBlending: true });
		material.backFaceCulling = false;
		material.disableDepthWrite = true;
		this._material = material;
		this._mesh = new Mesh("Waterfalls", scene);
		if (chosen.length) Object.assign(new VertexData(), { positions, uvs, colors, indices }).applyToMesh(this._mesh);
		this._mesh.material = material;
		this._mesh.isPickable = false;
		this._mesh.alphaIndex = 1001;
		this._spray = new Smoke("FallSpray", scene, FALLS, { rise: 15, size: 21, rate: 0.55, young: [0.95, 0.97, 0.98], old: [0.88, 0.92, 0.94], density: 0.4, wind: [9, 4], puffs: 7 });
		this._spray.set(chosen.map(({ x, z, yaw }, i) => ({ x: x + Math.sin(yaw) * (LIP + 6), y: SEA + 2, z: z + Math.cos(yaw) * (LIP + 6), power: 1, seed: i / FALLS })));
	}

	public update(time: number, height: number, winter: number): void {
		this._mesh.setEnabled(height < 9000);
		this._material.setFloat("time", time);
		this._material.setFloat("frozen", winter);
		this._spray.update(time, height, (1 - winter) * Math.max(0, Math.min(1, (6000 - height) / 1500)));
	}

	public dispose(): void {
		this._mesh.dispose();
		this._material.dispose();
		this._spray.dispose();
	}
}
