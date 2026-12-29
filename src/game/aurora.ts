import { Scene } from "@babylonjs/core/scene";
import { Constants } from "@babylonjs/core/Engines/constants";
import { Effect } from "@babylonjs/core/Materials/effect";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";

import { HALF_H, HALF_W } from "./relief";

/** Northern lights over the far north of the map, on some nights, more of them in winter. */

Effect.ShadersStore.sultanAuroraVertexShader = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 viewProjection;
uniform float time;
varying vec2 vUv;
void main(void) {
	vUv = uv;
	vec3 p = position;
	p.z += 170.0 * sin(uv.x * 3.1 + time * 0.11) + 70.0 * sin(uv.x * 9.0 - time * 0.17);
	gl_Position = viewProjection * vec4(p, 1.0);
}`;
Effect.ShadersStore.sultanAuroraFragmentShader = `
precision highp float;
varying vec2 vUv;
uniform float time;
uniform float strength;
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float noise(float x) { float i = floor(x), f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
void main(void) {
	// tall rays that run along the curtain, and folds that light up one after the other
	float rays = noise(vUv.x * 46.0 + time * 0.5) * 0.55 + noise(vUv.x * 130.0 - time * 0.7) * 0.45;
	float folds = smoothstep(0.35, 0.85, noise(vUv.x * 5.0 - time * 0.09) * 0.7 + noise(vUv.x * 2.0 + time * 0.05) * 0.5);
	float tall = 0.45 + 0.55 * rays;
	float up = vUv.y / tall;
	float veil = smoothstep(0.0, 0.10, vUv.y) * exp(-up * 2.6) * (1.0 - smoothstep(0.8, 1.0, up));
	vec3 hue = mix(vec3(0.16, 0.95, 0.48), vec3(0.52, 0.22, 0.85), smoothstep(0.15, 0.75, up));
	float ends = smoothstep(0.0, 0.12, fract(vUv.x / 6.0)) * smoothstep(1.0, 0.88, fract(vUv.x / 6.0));
	gl_FragColor = vec4(hue * veil * folds * (0.4 + 0.8 * rays) * ends * strength, 0.0);
}`;

export class Aurora {
	/** 0..1, for its shine on the water. */
	public strength = 0;
	private _mesh: Mesh;
	private _material: ShaderMaterial;

	public constructor(scene: Scene) {
		const material = new ShaderMaterial("SultanAurora", scene, { vertex: "sultanAurora", fragment: "sultanAurora" }, { attributes: ["position", "uv"], uniforms: ["viewProjection", "time", "strength"], needAlphaBlending: true });
		material.alphaMode = Constants.ALPHA_ONEONE;
		material.backFaceCulling = false;
		material.disableDepthWrite = true;
		this._material = material;
		const [positions, uvs, indices]: number[][] = [[], [], []];
		// three curtains behind each other; every one counts six on its own scale
		[[-0.95, 0.35, 0.80], [-0.35, 0.95, 0.88], [-0.8, 0.8, 0.95]].forEach(([from, to, north], k) => {
			for (let i = 0; i <= 90; i++) {
				const t = i / 90;
				for (const v of [0, 1]) {
					positions.push((from + (to - from) * t) * HALF_W, 420 + v * 1700, north * HALF_H + 260 * Math.sin(t * 5 + k * 2));
					uvs.push((k + t * 0.999) * 6, v);
				}
				if (i) {
					const at = positions.length / 3;
					indices.push(at - 4, at - 2, at - 3, at - 2, at - 1, at - 3);
				}
			}
		});
		const data = new VertexData();
		Object.assign(data, { positions, uvs, indices });
		this._mesh = new Mesh("Aurora", scene);
		data.applyToMesh(this._mesh);
		this._mesh.material = material;
		this._mesh.isPickable = false;
		this._mesh.alwaysSelectAsActiveMesh = true;
		this._mesh.alphaIndex = 1011; // a light of its own, over the veil of the night
	}

	public update(time: number, day: number, dark: number, winter: number): void {
		// the same nights in every game; a night runs from noon to noon
		const luck = Math.abs(Math.sin(Math.floor(day + 0.5) * 127.1) * 43758.5453) % 1;
		const wanted = luck < 0.25 + 0.4 * winter ? Math.max(0, (dark - 0.35) / 0.65) : 0;
		this.strength = wanted;
		this._mesh.setEnabled(wanted > 0.01);
		this._material.setFloat("time", time);
		this._material.setFloat("strength", wanted * 0.85);
	}

	public dispose(): void {
		this._mesh.dispose();
		this._material.dispose();
	}
}
