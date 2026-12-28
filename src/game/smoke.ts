import "@babylonjs/core/Meshes/thinInstanceMesh";

import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Effect } from "@babylonjs/core/Materials/effect";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";

/** Plumes of smoke, steam or spray. They move by themselves on the graphics card; only their places come from here. */

Effect.ShadersStore["sultanSmokeVertexShader"] = `
precision highp float;
attribute vec3 position; // a corner, and which puff of the plume it belongs to
uniform mat4 viewProjection;
uniform vec3 up;
uniform float time;
uniform vec4 shape; // how high it rises, how wide a puff grows, plumes a second, puffs in a plume
uniform vec2 wind;
varying vec2 vCorner;
varying vec2 vLife; // age 0..1 and a number of its own
#include<instancesDeclaration>
void main(void) {
	#include<instancesVertex>
	float power = finalWorld[0][0];
	float seed = finalWorld[1][1];
	float own = fract(sin(seed * 12.9898 + position.z * 78.233) * 43758.5453);
	float age = fract(time * shape.z * (0.85 + 0.3 * fract(seed * 7.13)) + own * 0.35 + position.z / shape.w + seed);
	vec3 at = finalWorld[3].xyz;
	at.y += shape.x * age * power;
	at.xz += (wind * age * age + vec2(own - 0.5, fract(own * 7.7) - 0.5) * shape.y * age) * power;
	float size = shape.y * power * (0.3 + 0.9 * sqrt(age)) * (0.75 + 0.5 * own);
	at += (vec3(1.0, 0.0, 0.0) * position.x + up * position.y) * size * 0.5;
	vCorner = position.xy;
	vLife = vec2(age, own);
	gl_Position = viewProjection * vec4(at, 1.0);
}`;
Effect.ShadersStore["sultanSmokeFragmentShader"] = `
precision highp float;
varying vec2 vCorner;
varying vec2 vLife;
uniform vec4 young; // colour and density at the start
uniform vec3 old;
void main(void) {
	float a = atan(vCorner.y, vCorner.x) + vLife.y * 6.28;
	float r = length(vCorner) * (1.0 + 0.10 * sin(a * 3.0) + 0.07 * sin(a * 5.0 + vLife.y * 9.0));
	float puff = 1.0 - smoothstep(0.15, 0.95, r);
	float lit = 0.88 + 0.14 * vCorner.y;
	gl_FragColor = vec4(mix(young.rgb, old, vLife.x) * lit, puff * young.a * smoothstep(0.0, 0.08, vLife.x) * (1.0 - vLife.x) * (1.0 - 0.4 * vLife.x));
}`;

export interface SmokeLook {
	rise: number;
	size: number;
	/** Plumes a second. */
	rate: number;
	young: [number, number, number];
	old: [number, number, number];
	density: number;
	wind?: [number, number];
	puffs?: number;
}

export interface SmokeSpot {
	x: number;
	y: number;
	z: number;
	/** Size of the plume. */
	power: number;
	/** 0..1, so that no two plumes look the same. */
	seed: number;
}

export class Smoke {
	private _mesh: Mesh;
	private _material: ShaderMaterial;
	private _matrices: Float32Array;
	private _count = 0;
	private _up = new Vector3(0, 1, 0);
	private _young = new Vector4(0, 0, 0, 0);

	public constructor(name: string, scene: Scene, private _most: number, private _look: SmokeLook) {
		const puffs = _look.puffs ?? 7;
		const material = new ShaderMaterial(name, scene, { vertex: "sultanSmoke", fragment: "sultanSmoke" }, {
			attributes: ["position"],
			uniforms: ["world", "viewProjection", "up", "time", "shape", "wind", "young", "old"],
			needAlphaBlending: true,
		});
		material.backFaceCulling = false;
		material.disableDepthWrite = true;
		material.setVector4("shape", new Vector4(_look.rise, _look.size, _look.rate, puffs));
		material.setVector2("wind", new Vector2(...(_look.wind ?? [16, 7])));
		material.setVector3("old", new Vector3(..._look.old));
		this._material = material;
		const data = new VertexData();
		const positions: number[] = [], indices: number[] = [];
		for (let i = 0; i < puffs; i++) {
			positions.push(-1, -1, i, 1, -1, i, 1, 1, i, -1, 1, i);
			indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
		}
		data.positions = positions;
		data.indices = indices;
		this._mesh = new Mesh(name, scene);
		data.applyToMesh(this._mesh);
		this._mesh.material = material;
		this._mesh.isPickable = false;
		this._mesh.alwaysSelectAsActiveMesh = true;
		this._mesh.alphaIndex = 1003; // over the sheet and the mountains, under the rain
		this._matrices = new Float32Array(_most * 16);
		this._mesh.thinInstanceSetBuffer("matrix", this._matrices, 16, false);
		this._mesh.setEnabled(false);
	}

	public set(spots: SmokeSpot[]): void {
		this._count = Math.min(this._most, spots.length);
		for (let i = 0; i < this._count; i++) {
			const { x, y, z, power, seed } = spots[i];
			this._matrices.set([power, 0, 0, 0, 0, seed + 0.001, 0, 0, 0, 0, power, 0, x, y, z, 1], i * 16);
		}
		if (!this._count) return;
		this._mesh.thinInstanceCount = this._count;
		this._mesh.thinInstanceBufferUpdated("matrix");
	}

	/** `strength` thins the smoke out, down to nothing at 0. */
	public update(time: number, eyeHeight: number, strength: number): void {
		const shown = this._count > 0 && strength > 0.01;
		this._mesh.setEnabled(shown);
		if (!shown) return;
		// puffs lie back towards the camera as far as it looks down
		const lean = Math.max(0.35, Math.min(0.97, eyeHeight / 9000 + 0.55));
		this._up.set(0, Math.sqrt(1 - lean * lean), lean);
		this._material.setVector3("up", this._up);
		this._material.setFloat("time", time);
		this._young.set(...this._look.young, this._look.density * Math.min(1, strength));
		this._material.setVector4("young", this._young);
	}

	public dispose(): void {
		this._mesh.dispose();
		this._material.dispose();
	}
}
