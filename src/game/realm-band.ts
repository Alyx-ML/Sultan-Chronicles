import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Material } from "@babylonjs/core/Materials/material";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";

import { HALF_H, HALF_W } from "./relief";
import type { Simulation } from "./sim";

/**
 * Close up, a realm's colour is a band along its borders and the land inside keeps its own colours; from high up the
 * colour fills the whole realm. The band follows the borders as they move.
 */

const WIDE = 448, HIGH = 336;
const CELL = (HALF_W * 2) / WIDE;
/** Distance to the border that the brightest point of the picture stands for. */
const FARTHEST = CELL * 16;
/** The band is narrower along the coast, where there is no neighbour: as if the border lay this many cells out at sea. */
const OFFSHORE = 2;
const NOBODY = -1, SEA = -2;

class BandPlugin extends MaterialPluginBase {
	public constructor(material: Material, private _band: RealmBand) {
		super(material, "RealmBand", 210);
		this._enable(true);
	}

	public override getClassName(): string {
		return "RealmBandPlugin";
	}

	public override isCompatible(language: ShaderLanguage): boolean {
		return language === 0; // GLSL: a const enum, which isolatedModules cannot import
	}

	public override getSamplers(samplers: string[]): void {
		samplers.push("rbDistance");
	}

	public override getUniforms() {
		return { ubo: [{ name: "rbShape", size: 2, type: "vec2" }], fragment: "uniform vec2 rbShape;" };
	}

	public override bindForSubMesh(buffer: UniformBuffer): void {
		buffer.updateFloat2("rbShape", this._band.width, this._band.inland);
		buffer.setTexture("rbDistance", this._band.texture);
	}

	public override getCustomCode(shader: string): { [point: string]: string } | null {
		if (shader === "vertex") return null;
		return {
			CUSTOM_FRAGMENT_DEFINITIONS: "uniform sampler2D rbDistance;",
			// not UPDATE_ALPHA: Babylon leaves that out of materials without a texture
			CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
	float away = texture2D(rbDistance, vPositionW.xz / vec2(${(HALF_W * 2).toFixed(1)}, ${(HALF_H * 2).toFixed(1)}) + 0.5).r * ${FARTHEST.toFixed(1)};
	float band = 1.0 - smoothstep(rbShape.x * 0.12, rbShape.x, away);
	alpha *= mix(rbShape.y, 1.0 + 0.35 * (1.0 - rbShape.y), band * band * (1.0 - rbShape.y) + rbShape.y * band);
}`,
		};
	}
}

export class RealmBand {
	public readonly texture: RawTexture;
	/** How far the band reaches inland, and how much of the colour is left behind it. */
	public width = 200;
	public inland = 1;
	private _provinces: Int16Array;
	private _bytes = new Uint8Array(WIDE * HIGH * 4);

	/** `provinces` are the meshes of the provinces by number, already laid over the land. */
	public constructor(scene: Scene, provinces: Mesh[], materials: Material[]) {
		this._provinces = raster(provinces);
		this.texture = RawTexture.CreateRGBATexture(this._bytes, WIDE, HIGH, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
		this.texture.name = "RealmBand";
		this.texture.wrapU = this.texture.wrapV = Texture.CLAMP_ADDRESSMODE;
		for (const material of materials) new BandPlugin(material, this);
	}

	/** Called with the camera's height above the map. */
	public see(height: number): void {
		const t = Math.max(0, Math.min(1, (height - 3200) / 7300));
		this.inland = 0.05 + 0.95 * t * t * (3 - 2 * t);
		this.width = 150 + 420 * t;
	}

	/** Measures the distance to the borders again after a province changed hands. */
	public refresh(sim: Simulation): void {
		const holder = (i: number) => (this._provinces[i] === SEA ? SEA : (sim.provinces[this._provinces[i]]?.controller ?? NOBODY));
		const owners = Int16Array.from(this._provinces, (_, i) => holder(i));
		const field = new Float64Array(WIDE * HIGH).fill(1e9);
		for (let y = 0; y < HIGH; y++) {
			for (let x = 0; x < WIDE; x++) {
				const i = y * WIDE + x, own = owners[i];
				if (own === SEA) continue;
				for (const j of [x ? i - 1 : i, x < WIDE - 1 ? i + 1 : i, y ? i - WIDE : i, y < HIGH - 1 ? i + WIDE : i]) {
					if (owners[j] !== own) field[i] = Math.min(field[i], owners[j] === SEA ? OFFSHORE * OFFSHORE : 0);
				}
			}
		}
		for (let x = 0; x < WIDE; x++) nearest(field, x, WIDE, HIGH);
		for (let y = 0; y < HIGH; y++) nearest(field, y * WIDE, 1, WIDE);
		for (let i = 0; i < field.length; i++) {
			this._bytes[i * 4] = Math.min(255, (Math.sqrt(field[i]) * CELL * 255) / FARTHEST);
			this._bytes[i * 4 + 3] = 255;
		}
		this.texture.update(this._bytes);
	}

	public dispose(): void {
		this.texture.dispose();
	}
}

/** Squared distances along one line, after Felzenszwalb and Huttenlocher. */
function nearest(field: Float64Array, from: number, step: number, n: number): void {
	const f = new Float64Array(n), hull = new Int32Array(n), bounds = new Float64Array(n + 1);
	for (let i = 0; i < n; i++) f[i] = field[from + i * step];
	let k = 0;
	bounds[0] = -Infinity;
	bounds[1] = Infinity;
	const meet = (q: number, p: number) => (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p);
	for (let q = 1; q < n; q++) {
		let s = meet(q, hull[k]);
		while (s <= bounds[k]) s = meet(q, hull[--k]);
		hull[++k] = q;
		bounds[k] = s;
		bounds[k + 1] = Infinity;
	}
	k = 0;
	for (let q = 0; q < n; q++) {
		while (bounds[k + 1] < q) k++;
		field[from + q * step] = (q - hull[k]) ** 2 + f[hull[k]];
	}
}

/** Which province lies under the middle of every cell, from the south-west corner. */
function raster(provinces: Mesh[]): Int16Array {
	const out = new Int16Array(WIDE * HIGH).fill(SEA);
	const tall = (HALF_H * 2) / HIGH;
	provinces.forEach((mesh, id) => {
		const points = mesh.getVerticesData(VertexBuffer.PositionKind), order = mesh.getIndices();
		if (!points || !order) return;
		const x = (i: number) => (points[i * 3] + mesh.position.x + HALF_W) / CELL - 0.5;
		const y = (i: number) => (points[i * 3 + 2] + mesh.position.z + HALF_H) / tall - 0.5;
		for (let t = 0; t < order.length; t += 3) {
			const [ax, ay, bx, by, cx, cy] = [x(order[t]), y(order[t]), x(order[t + 1]), y(order[t + 1]), x(order[t + 2]), y(order[t + 2])];
			const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
			if (!area) continue;
			for (let v = Math.max(0, Math.ceil(Math.min(ay, by, cy))); v <= Math.min(HIGH - 1, Math.max(ay, by, cy)); v++) {
				for (let u = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); u <= Math.min(WIDE - 1, Math.max(ax, bx, cx)); u++) {
					const b = ((u - ax) * (cy - ay) - (v - ay) * (cx - ax)) / area, c = ((bx - ax) * (v - ay) - (by - ay) * (u - ax)) / area;
					if (b >= -1e-6 && c >= -1e-6 && b + c <= 1 + 1e-6) out[v * WIDE + u] = id;
				}
			}
		}
	});
	return out;
}
