import "@babylonjs/core/Meshes/thinInstanceMesh";

import { Scene } from "@babylonjs/core/scene";
import { Effect } from "@babylonjs/core/Materials/effect";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";

/** Clouds that cling to the highest summits and drift slowly past them. They move by themselves on the graphics card. */

export interface Summit {
	x: number;
	y: number;
	z: number;
	/** Half the width of its mountain. */
	half: number;
}

const SUMMITS = 46;
const PUFFS = 7;

Effect.ShadersStore.sultanCapVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform vec3 right;
uniform vec3 up;
uniform vec3 eye;
uniform float time;
varying vec2 vCorner;
varying vec3 vOwn; // a number of its own, how thick it is now, how large
#include<instancesDeclaration>
void main(void) {
	#include<instancesVertex>
	float wide = finalWorld[0][0], own = finalWorld[1][1], half_ = finalWorld[2][2];
	// from one side of the summit to the other, thickest over the top
	float t = fract(time * 0.0065 * (0.8 + 0.4 * own) + own * 7.31);
	vec3 at = finalWorld[3].xyz;
	at.xz += vec2(0.92, 0.39) * (t - 0.5) * half_ * 1.5;
	at.y += (4.0 * t * (1.0 - t) - 0.6) * half_ * 0.16;
	at += normalize(eye - at) * wide * 0.35; // in front of the rock rather than cut by it
	at += (right * position.x + up * position.y * 0.62) * wide;
	vCorner = position.xy;
	vOwn = vec3(own, sin(t * 3.14159), wide);
	gl_Position = viewProjection * vec4(at, 1.0);
}`;
Effect.ShadersStore.sultanCapFragmentShader = `
precision highp float;
varying vec2 vCorner;
varying vec3 vOwn;
uniform float time;
uniform float strength;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(void) {
	vec2 q = vCorner * 2.1 + vOwn.x * 60.0 + vec2(-time * 0.02, 0.0);
	float billow = noise(q) * 0.5 + noise(q * 2.3 + 4.0) * 0.3 + noise(q * 5.1 + 9.0) * 0.2;
	float body = 1.0 - smoothstep(0.1, 1.0, length(vCorner));
	float thick = smoothstep(0.28, 0.85, body * 0.9 + (billow - 0.5) * 0.9);
	vec3 color = mix(vec3(0.66, 0.70, 0.77), vec3(0.97, 0.96, 0.94), smoothstep(-0.5, 0.55, vCorner.y + (billow - 0.5) * 1.2));
	gl_FragColor = vec4(color, thick * vOwn.y * strength);
}`;

export class CloudCaps {
	private _mesh: Mesh;
	private _material: ShaderMaterial;

	public constructor(private _scene: Scene, summits: Summit[]) {
		const material = new ShaderMaterial("SultanCaps", _scene, { vertex: "sultanCap", fragment: "sultanCap" }, { attributes: ["position"], uniforms: ["world", "viewProjection", "right", "up", "eye", "time", "strength"], needAlphaBlending: true });
		material.backFaceCulling = false;
		material.disableDepthWrite = true;
		this._material = material;
		const data = new VertexData();
		data.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
		data.indices = [0, 1, 2, 0, 2, 3];
		this._mesh = new Mesh("CloudCaps", _scene);
		data.applyToMesh(this._mesh);
		this._mesh.material = material;
		this._mesh.isPickable = false;
		this._mesh.alwaysSelectAsActiveMesh = true;
		this._mesh.alphaIndex = 1003; // over the mountains
		// not two for neighbours: one bank between them is enough
		const chosen: Summit[] = [];
		for (const s of [...summits].sort((a, b) => b.y - a.y)) {
			if (chosen.length >= SUMMITS) break;
			if (chosen.every((c) => Math.hypot(c.x - s.x, c.z - s.z) > 330)) chosen.push(s);
		}
		const matrices = new Float32Array(chosen.length * PUFFS * 16);
		chosen.forEach(({ x, y, z, half }, i) => {
			for (let k = 0; k < PUFFS; k++) {
				const own = Math.abs(Math.sin((i * PUFFS + k + 1) * 12.9898) * 43758.5453) % 1;
				matrices.set([half * (0.24 + 0.16 * own), 0, 0, 0, 0, own + 0.001, 0, 0, 0, 0, half, 0, x + (own - 0.5) * half * 0.25, y - half * 0.1, z + (((own * 7) % 1) - 0.5) * half * 0.5, 1], (i * PUFFS + k) * 16);
			}
		});
		this._mesh.setEnabled(chosen.length > 0);
		if (chosen.length) this._mesh.thinInstanceSetBuffer("matrix", matrices, 16, true);
	}

	public update(time: number): void {
		const camera = this._scene.activeCamera;
		if (!camera) return;
		const { m } = camera.getWorldMatrix();
		this._material.setVector3("eye", camera.globalPosition);
		this._material.setVector3("right", right.set(m[0], m[1], m[2]));
		this._material.setVector3("up", up.set(m[4], m[5], m[6]));
		this._material.setFloat("time", time);
		this._material.setFloat("strength", 0.62);
	}

	public dispose(): void {
		this._mesh.dispose();
		this._material.dispose();
	}
}

const right = new Vector3();
const up = new Vector3();
