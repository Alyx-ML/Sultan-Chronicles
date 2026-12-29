import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Material } from "@babylonjs/core/Materials/material";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";

import { MOUNTAINS, MOUNTAIN_KINDS, MOUNTAIN_POINTS } from "../data/relief-data";
import { Floats, Indices } from "./lists";
import { LAND_Y, bytesOf, landHeight } from "./relief";
import { CLOUD_GLSL, SeasonPlugin, WEATHER_GLSL } from "./seasons";
import type { Summit } from "./cloud-caps";
import { heading } from "./heading";
import { packed } from "./packed";

export const MOUNTAIN_MATERIAL = "SC_Mountains";
/** SLOPE in tools/terrain/relief.py. */
const STEEPEST = 5;
/** Points along a side of one shape in public/map/mountains.webp, which holds two rows of three. */
const TILE = 192;
/** Mountains are grouped in squares of this size, so that those off screen are not drawn. */
const BLOCK = 4500;

/** Rock, woods and snow on the mountains. */
class MountainPlugin extends SeasonPlugin {
	public constructor(material: Material, climate: Texture, half: Vector2, private _rock: Texture) {
		super(material, climate, half);
	}

	public override getClassName(): string {
		return "MountainPlugin";
	}

	public override getAttributes(attributes: string[]): void {
		attributes.push("scTurn");
	}

	public override getSamplers(samplers: string[]): void {
		samplers.push("scClimate", "scRock");
	}

	public override bindForSubMesh(buffer: UniformBuffer): void {
		super.bindForSubMesh(buffer);
		buffer.setTexture("scRock", this._rock);
	}

	public override getCustomCode(shader: string): { [point: string]: string } | null {
		if (shader === "vertex") {
			return {
				CUSTOM_VERTEX_DEFINITIONS: "attribute vec4 scTurn;\nvarying vec4 vScTurn;",
				CUSTOM_VERTEX_MAIN_END: "vScTurn = scTurn;",
			};
		}
		return {
			CUSTOM_FRAGMENT_DEFINITIONS: `uniform sampler2D scClimate;\nuniform sampler2D scRock;\nvarying vec4 vScTurn;\n${WEATHER_GLSL}${CLOUD_GLSL}`,
			// the picture holds slopes and height, not a colour; the foot runs out into the land
			CUSTOM_FRAGMENT_UPDATE_ALPHA: `
alpha = smoothstep(0.03, 0.2, baseColor.b + (scNoise(vPositionW.xz / 13.0) - 0.5) * 0.1);
if (alpha < 0.02) discard;`,
			CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
	vec2 along = (baseColor.rg * 255.0 - 128.0) / 127.0 * ${STEEPEST.toFixed(1)};
	float rise = baseColor.b;
	vec2 slope = vec2(along.x * vScTurn.x + along.y * vScTurn.y, along.y * vScTurn.x - along.x * vScTurn.y);
	normalW = normalize(vec3(-slope.x, 1.0, -slope.y));
	vec3 p = vPositionW;
	float patchy = scNoise(p.xz / 46.0) * 0.6 + scNoise(p.xz / 17.0) * 0.4;

	vec3 side = pow(abs(normalW), vec3(3.0));
	side /= side.x + side.y + side.z;
	vec3 grain = texture2D(scRock, p.xz / 240.0).rgb * side.y + texture2D(scRock, p.zy / 240.0).rgb * side.x + texture2D(scRock, p.xy / 240.0).rgb * side.z;
	float crack = dot(grain, vec3(0.333)) / 0.40;
	vec3 stone = mix(vec3(0.56, 0.54, 0.53), vec3(0.64, 0.53, 0.42), vScTurn.w) * mix(1.0, crack, 0.9);
	stone *= 0.92 + 0.16 * step(0.5, fract(p.y / 34.0 + patchy * 0.7)); // layers in the rock

	// grass and scrub climb the gentle slopes
	float green = (1.0 - smoothstep(0.16, 0.46, rise + (patchy - 0.5) * 0.3)) * smoothstep(0.42, 0.72, normalW.y);
	vec3 turf = mix(vec3(0.40, 0.42, 0.24), vec3(0.31, 0.36, 0.20), patchy);
	turf = mix(turf, vec3(0.50, 0.38, 0.20), max(scSeason.z, scSeason.y * 0.5) * 0.7);
	turf = mix(turf, vec3(0.58, 0.48, 0.32), texture2D(scClimate, clamp(p.xz / scHalf * 0.5 + 0.5, 0.0, 1.0)).r * 0.8);
	vec3 ground = mix(stone, turf, green * 0.85);

	// snow lies on the heights all year and comes down in winter; cliffs shed it
	float warm = texture2D(scClimate, clamp(p.xz / scHalf * 0.5 + 0.5, 0.0, 1.0)).r;
	float above = rise * vScTurn.z;
	float over = above - (76.0 + 0.24 * vScTurn.z + warm * 45.0 - scSeason.w * 70.0 + scSeason.y * 14.0) + (patchy - 0.5) * 46.0;
	float snow = smoothstep(0.0, 18.0, over) * smoothstep(0.36, 0.56, normalW.y + over / 420.0);
	// in winter the whole range is white down to the foot; only the steepest rock stays bare
	float held = smoothstep(0.14, 0.38, normalW.y + (patchy - 0.5) * 0.22 + (crack - 1.0) * 0.12);
	snow = max(snow, max(scSnow(p.xz), smoothstep(0.1, 0.7, scSeason.w)) * held);
	ground = mix(ground, vec3(0.83, 0.87, 0.94), snow * 0.95);

	ground *= 0.8 + 0.2 * smoothstep(0.0, 0.45, rise);
	baseColor.rgb = ground * (1.0 - scCloud(p.xz) * 0.4);
}`,
		};
	}
}

/**
 * Replaces the cones that mark the mountains in the scene by eroded peaks standing on the relief.
 * Every one is a different turn, size and shade of one of a few shapes.
 */
export class Mountains {
	public readonly plugin: MountainPlugin;
	public readonly summits: Summit[] = [];
	private _material: StandardMaterial;
	private _meshes: Mesh[] = [];
	/** The triangles of every single mountain, to draw them in another order when the view turns. */
	private _peaks: { x: number; z: number; indices: Uint32Array }[][] = [];
	private _faced = 0;
	private _textures: Texture[];

	public constructor(scene: Scene, props: Material, climate: Texture, half: Vector2) {
		const shapes = new Texture("/map/mountains.webp", scene);
		shapes.wrapU = shapes.wrapV = Texture.CLAMP_ADDRESSMODE;
		const rock = packed("/map/rock", scene);
		this._textures = [shapes, rock];
		const material = props.clone(MOUNTAIN_MATERIAL) as StandardMaterial;
		material.diffuseTexture = shapes;
		material.transparencyMode = Material.MATERIAL_ALPHABLEND;
		material.forceDepthWrite = true;
		this._material = material;
		this.plugin = new MountainPlugin(material, climate, half, rock);

		const heights = bytesOf(MOUNTAINS);
		const towns = scene.meshes.filter((m) => m.parent?.name === "Settlements").map((m) => m.getAbsolutePosition());
		const blocks = new Map<string, AbstractMesh[]>();
		for (const mesh of scene.meshes) {
			if (mesh.parent?.name !== "Decor" || !mesh.name.startsWith("Mountain") || !mesh.isVisible) continue;
			mesh.isVisible = false;
			const { x, z } = mesh.getAbsolutePosition();
			const key = `${Math.floor(x / BLOCK)},${Math.floor(z / BLOCK)}`;
			blocks.set(key, [...(blocks.get(key) ?? []), mesh]);
		}
		for (const [key, marks] of blocks) {
			// far ones first, so that a fading foot covers what stands behind it. See face()
			marks.sort((a, b) => b.position.z - a.position.z);
			const mesh = new Mesh(`Mountains_${key}`, scene);
			const parts = { positions: new Floats(), uvs: new Floats(), turns: new Floats(), indices: new Indices() };
			this._peaks.push(marks.map((mark) => {
				const from = parts.indices.length, { x, z } = mark.getAbsolutePosition();
				this.summits.push(build(mark, heights, towns, parts));
				return { x, z, indices: parts.indices.data.slice(from, parts.indices.length) };
			}));
			const data = new VertexData();
			data.positions = parts.positions.packed();
			data.uvs = parts.uvs.packed();
			data.indices = parts.indices.packed();
			data.normals = new Float32Array(data.positions.length);
			VertexData.ComputeNormals(data.positions, data.indices, data.normals);
			data.applyToMesh(mesh);
			mesh.setVerticesData("scTurn", parts.turns.packed(), false, 4);
			mesh.material = material;
			mesh.isPickable = false;
			mesh.alphaIndex = 1002; // after the sheet over the map, which it stands on
			this._meshes.push(mesh);
		}
	}

	/** Sorts the mountains again once the view has turned far enough. */
	public face(): void {
		const turned = heading.turn - this._faced;
		if (Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned))) < 0.3) return;
		this._faced = heading.turn;
		const { x, y } = heading.ahead;
		this._meshes.forEach((mesh, i) => {
			const sorted = [...this._peaks[i]].sort((a, b) => b.x * x + b.z * y - a.x * x - a.z * y);
			const indices = new Uint32Array(sorted.reduce((n, p) => n + p.indices.length, 0));
			let at = 0;
			for (const p of sorted) {
				indices.set(p.indices, at);
				at += p.indices.length;
			}
			mesh.updateIndices(indices);
		});
	}

	public dispose(): void {
		for (const mesh of this._meshes) mesh.dispose();
		this._material.dispose();
		for (const texture of this._textures) texture.dispose();
	}
}

/** The same number for the same place, 0..1. */
function chance(x: number, z: number, salt: number): number {
	const s = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453;
	return s - Math.floor(s);
}

function build(mark: AbstractMesh, heights: Uint8Array, towns: Vector3[], out: { positions: Floats; uvs: Floats; turns: Floats; indices: Indices }): Summit {
	const { x, z } = mark.getAbsolutePosition();
	const n = MOUNTAIN_POINTS;
	const kind = Math.floor(chance(x, z, 1) * MOUNTAIN_KINDS);
	const wide = 205 * mark.scaling.x * (0.85 + 0.45 * chance(x, z, 2));
	// a mountain next to a town makes room for it
	const room = Math.min(...towns.map((t) => Math.hypot(t.x - x, t.z - z))) - 50;
	const half = Math.min(wide, Math.max(85, room / 0.75));
	const tall = 235 * mark.scaling.y * (0.7 + 0.7 * chance(x, z, 3) ** 1.5) * Math.sqrt(half / wide);
	const yaw = chance(x, z, 4) * Math.PI * 2, cos = Math.cos(yaw), sin = Math.sin(yaw);
	const shade = chance(x, z, 5);
	const first = out.positions.length / 3;
	const top: Summit = { x, y: 0, z, half };
	const height = (i: number, j: number) => heights[(kind * n + j) * n + i] / 255;
	for (let j = 0; j < n; j++) {
		for (let i = 0; i < n; i++) {
			const u = i / (n - 1), v = j / (n - 1);
			const lx = (u * 2 - 1) * half, lz = (1 - v * 2) * half;
			const px = x + lx * cos + lz * sin, pz = z - lx * sin + lz * cos;
			// the foot sinks into the land where it fades out: a rim in the air would cut off the mist behind it
			const foot = Math.max(0, Math.min(1, (0.2 - height(i, j)) / 0.17));
			const py = LAND_Y + 8 + landHeight(px, pz) + height(i, j) * tall - foot * foot * (12 + 0.07 * tall);
			if (py > top.y) Object.assign(top, { x: px, y: py, z: pz });
			out.positions.push(px, py, pz);
			out.uvs.push(((kind % 3) + (u * (TILE - 1) + 0.5) / TILE) / 3, 1 - (Math.floor(kind / 3) + (v * (TILE - 1) + 0.5) / TILE) / 2);
			out.turns.push((cos * tall) / half, (sin * tall) / half, tall, shade);
			if (i === n - 1 || j === n - 1) continue;
			if (Math.max(height(i, j), height(i + 1, j), height(i, j + 1), height(i + 1, j + 1)) < 0.02) continue;
			const at = first + j * n + i, below = at + n;
			out.indices.push(below + 1, at + 1, at);
			out.indices.push(below, below + 1, at);
		}
	}
	return top;
}
