import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";

import { RELIEF, RELIEF_COLUMNS, RELIEF_ROWS } from "../data/relief-data";
import { worldData } from "../data/world-data";
import { Floats, Indices } from "./lists";
import { MAP_SCALE } from "./sim";

/**
 * The land's height. The scene is authored flat; when the game starts, everything on the map is laid over the relief.
 * Heights and shapes come from tools/terrain/relief.py.
 */

export const HALF_W = (worldData.width * MAP_SCALE) / 2;
export const HALF_H = (worldData.height * MAP_SCALE) / 2;
/** The painted land lies this high in the scene. */
export const LAND_Y = 10;

export function bytesOf(base64: string): Uint8Array {
	return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

const heights = Float32Array.from(new Uint16Array(bytesOf(RELIEF).buffer), (v) => v / 64);

/** Height of a point of the grid, in columns from the west and rows from the north. The surface is flat between the points. */
function heightOnGrid(u: number, v: number): number {
	const x = Math.max(0, Math.min(RELIEF_COLUMNS - 1.000001, u));
	const y = Math.max(0, Math.min(RELIEF_ROWS - 1.000001, v));
	const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
	const at = j * RELIEF_COLUMNS + i;
	const corner = heights[at], far = heights[at + RELIEF_COLUMNS + 1];
	const side = a > b ? heights[at + 1] : heights[at + RELIEF_COLUMNS];
	return a > b ? corner + (side - corner) * a + (far - side) * b : corner + (side - corner) * b + (far - side) * a;
}

const columnOf = (x: number) => ((x + HALF_W) / (HALF_W * 2)) * (RELIEF_COLUMNS - 1);
const rowOf = (z: number) => ((HALF_H - z) / (HALF_H * 2)) * (RELIEF_ROWS - 1);

/** How far the land rises above the flat map at a place, in centimetres. 0 at sea. */
export function landHeight(x: number, z: number): number {
	return heightOnGrid(columnOf(x), rowOf(z));
}

/** Highest ground within reach, for flat things that must not sink into a slope. */
export function highestLand(x: number, z: number, reach: number): number {
	let most = landHeight(x, z);
	for (let i = 0; i < 8; i++) most = Math.max(most, landHeight(x + Math.cos((i * Math.PI) / 4) * reach, z + Math.sin((i * Math.PI) / 4) * reach));
	return most;
}

/** The whole map as one surface that follows the land. `surround` continues it flat, far out to sea. */
export function landSurface(surround = 0): VertexData {
	const positions = new Floats(), normals = new Floats(), uvs = new Floats(), indices = new Indices();
	for (let j = 0; j < RELIEF_ROWS; j++) {
		for (let i = 0; i < RELIEF_COLUMNS; i++) {
			const u = i / (RELIEF_COLUMNS - 1), v = j / (RELIEF_ROWS - 1);
			positions.push((u * 2 - 1) * HALF_W, heights[j * RELIEF_COLUMNS + i], (1 - v * 2) * HALF_H);
			normals.push(0, 1, 0);
			uvs.push(u, 1 - v);
			if (i === RELIEF_COLUMNS - 1 || j === RELIEF_ROWS - 1) continue;
			const at = j * RELIEF_COLUMNS + i, below = at + RELIEF_COLUMNS;
			indices.push(below + 1, at + 1, at);
			indices.push(below, below + 1, at);
		}
	}
	if (surround) {
		// tucked a little under the edge, or the seam would show
		const w = HALF_W - 5, h = HALF_H - 5, s = surround, first = positions.length / 3;
		for (const [x, z] of [[-w, h], [w, h], [w, -h], [-w, -h], [-s, s], [s, s], [s, -s], [-s, -s]]) {
			positions.push(x, 0, z);
			normals.push(0, 1, 0);
			uvs.push(0, 0);
		}
		for (let k = 0; k < 4; k++) {
			const next = (k + 1) % 4;
			indices.push(first + k, first + 4 + k, first + 4 + next);
			indices.push(first + k, first + 4 + next, first + next);
		}
	}
	const data = new VertexData();
	Object.assign(data, { positions: positions.packed(), normals: normals.packed(), uvs: uvs.packed(), indices: indices.packed() });
	return data;
}

/** Cuts a convex shape wherever `measure` passes a whole number. */
function slice(shape: number[][], measure: (p: number[]) => number, out: number[][][]): void {
	const at = shape.map(measure);
	const low = Math.floor(Math.min(...at) + 1e-6), high = Math.ceil(Math.max(...at) - 1e-6);
	if (high - low <= 1) {
		out.push(shape);
		return;
	}
	for (let k = low; k < high; k++) {
		let part = shape;
		for (const [limit, sign] of [[k, 1], [k + 1, -1]]) {
			const kept: number[][] = [];
			part.forEach((p, i) => {
				const q = part[(i + 1) % part.length];
				const a = (measure(p) - limit) * sign, b = (measure(q) - limit) * sign;
				if (a >= 0) kept.push(p);
				if ((a > 0 && b < 0) || (a < 0 && b > 0)) kept.push(p.map((value, c) => value + (q[c] - value) * (a / (a - b))));
			});
			part = kept;
		}
		if (part.length > 2) out.push(part);
	}
}

/** Cuts a triangle along the folds of the land surface. Points start with their column and row. */
function cut(triangle: number[][]): number[][][] {
	const columns: number[][][] = [], cells: number[][][] = [], pieces: number[][][] = [];
	slice(triangle, (p) => p[0], columns);
	for (const c of columns) slice(c, (p) => p[1], cells);
	for (const c of cells) slice(c, (p) => p[0] - p[1], pieces);
	return pieces;
}

/**
 * Lays triangles over the land, like drape, for shapes made in code. A point is x, z and any numbers that go with it,
 * which are carried over to the new points. Returns `height` above the land, and the first four
 * of those numbers as `colors` and the next two as `uvs`.
 */
export function layOver(points: number[][], order: number[], height: number): VertexData {
	const grid = points.map(([x, z, ...rest]) => [columnOf(x), rowOf(z), ...rest]);
	const positions = new Floats(), colors = new Floats(), uvs = new Floats(), indices = new Indices();
	for (let i = 0; i < order.length; i += 3) {
		for (const piece of cut([grid[order[i]], grid[order[i + 1]], grid[order[i + 2]]])) {
			const base = positions.length / 3;
			for (const [u, v, ...rest] of piece) {
				positions.push((u / (RELIEF_COLUMNS - 1)) * HALF_W * 2 - HALF_W, height + heightOnGrid(u, v), HALF_H - (v / (RELIEF_ROWS - 1)) * HALF_H * 2);
				colors.push(rest[0], rest[1], rest[2], rest[3]);
				uvs.push(rest[4], rest[5]);
			}
			for (let k = 1; k < piece.length - 1; k++) indices.push(base, base + k, base + k + 1);
		}
	}
	return Object.assign(new VertexData(), { positions: positions.packed(), colors: colors.packed(), uvs: uvs.packed(), indices: indices.packed() });
}

/**
 * Lays a flat mesh over the land. Its triangles are cut along the folds of the land surface, so both have exactly the
 * same shape and a thin layer never disappears into the ground or floats above it.
 */
function drape(mesh: Mesh): void {
	const from = mesh.getVerticesData(VertexBuffer.PositionKind), order = mesh.getIndices();
	if (!from || !order) return;
	const tints = mesh.getVerticesData(VertexBuffer.ColorKind);
	const { x: mx, z: mz } = mesh.position;
	const points: number[][] = [];
	for (let i = 0; i < from.length / 3; i++) {
		points.push([columnOf(from[i * 3] + mx), rowOf(from[i * 3 + 2] + mz), from[i * 3 + 1], ...(tints ? [tints[i * 4], tints[i * 4 + 1], tints[i * 4 + 2], tints[i * 4 + 3]] : [])]);
	}
	const positions = new Floats(), colors = new Floats(), indices = new Indices();
	const known = new Map<string, number>();
	const add = (p: number[]): number => {
		// lines meet in points of different colours, so only plain meshes share their points
		const key = tints ? "" : `${Math.round(p[0] * 2000)},${Math.round(p[1] * 2000)}`;
		let index = tints ? undefined : known.get(key);
		if (index === undefined) {
			index = positions.length / 3;
			positions.push((p[0] / (RELIEF_COLUMNS - 1)) * HALF_W * 2 - HALF_W - mx, p[2] + heightOnGrid(p[0], p[1]), HALF_H - (p[1] / (RELIEF_ROWS - 1)) * HALF_H * 2 - mz);
			if (tints) colors.push(p[3], p[4], p[5], p[6]);
			else known.set(key, index);
		}
		return index;
	};
	for (let i = 0; i < order.length; i += 3) {
		for (const piece of cut([points[order[i]], points[order[i + 1]], points[order[i + 2]]])) {
			const ids = piece.map(add);
			for (let k = 1; k < ids.length - 1; k++) if (ids[0] !== ids[k] && ids[k] !== ids[k + 1] && ids[0] !== ids[k + 1]) indices.push(ids[0], ids[k], ids[k + 1]);
		}
	}
	const data = new VertexData();
	data.positions = positions.packed();
	data.indices = positions.length / 3 < 65535 ? new Uint16Array(indices.packed()) : indices.packed();
	data.normals = data.positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
	if (tints) data.colors = colors.packed();
	data.applyToMesh(mesh);
}

/** Lifts the points of a mesh onto the land without cutting it, for lines of short pieces and meshes cut finely enough. */
export function lift(mesh: Mesh): void {
	const positions = mesh.getVerticesData(VertexBuffer.PositionKind, true, true);
	if (!positions) return;
	const { x, z } = mesh.position;
	const cos = Math.cos(mesh.rotation.y), sin = Math.sin(mesh.rotation.y);
	for (let i = 0; i < positions.length; i += 3) {
		const px = positions[i], pz = positions[i + 2];
		positions[i + 1] += landHeight(x + px * cos + pz * sin, z - px * sin + pz * cos);
	}
	mesh.setVerticesData(VertexBuffer.PositionKind, positions);
	mesh.refreshBoundingInfo();
}

/** Gives the authored flat map its relief, a piece at a time. To be gone through once, before anything measures or copies the scenery. */
export function* shapeLand(scene: Scene): Generator<void> {
	const land = scene.getMeshByName("MapTerrain") as Mesh | null;
	if (land) landSurface().applyToMesh(land);
	yield;
	for (const mesh of [...scene.meshes]) {
		const parent = mesh.parent?.name;
		if (parent === "Provinces") {
			drape(mesh as Mesh);
			yield;
		} else if (mesh.name === "Roads") mesh.setEnabled(false); // winding ones take their place, see country.ts
		else if (mesh.name === "ProvinceBorders") lift(mesh as Mesh); // recoloured by point number, so it must keep its points
		else if (parent === "Decor" || parent === "Settlements") {
			// the land itself has hills now
			if (mesh.name.startsWith("Hill")) mesh.isVisible = false;
			const { x, z } = mesh.getAbsolutePosition();
			const reach = parent === "Settlements" ? 45 : 8;
			let low = landHeight(x, z);
			for (let i = 0; i < 6; i++) low = Math.min(low, landHeight(x + Math.cos(i * 1.047) * reach, z + Math.sin(i * 1.047) * reach));
			mesh.position.y += (low + landHeight(x, z)) / 2;
		}
	}
}
