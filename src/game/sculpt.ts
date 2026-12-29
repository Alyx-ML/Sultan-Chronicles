import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Material } from "@babylonjs/core/Materials/material";

import { Floats, Indices } from "./lists";
import { GROWN, Kit, PATCH, partOf, patchOf } from "./kit";

/** A colour, which may name the surface it has in the pictures of the kit. */
export type Rgb = [number, number, number] & { skin?: string };
export type Point = [number, number, number];

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const skinned = (c: Rgb, skin?: string): Rgb => (skin ? Object.assign([...c] as Rgb, { skin }) : c);
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => skinned([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], a.skin);
export const shade = (c: Rgb, by: number): Rgb => skinned([c[0] * by, c[1] * by, c[2] * by], c.skin);
export const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Point): Point => {
	const l = Math.hypot(...a) || 1;
	return [a[0] / l, a[1] / l, a[2] / l];
};
/** Runs up and down between 0 and 1, so that a patch laid again and again meets its mirror image. */
const fold = (t: number) => 1 - Math.abs((((t % 2) + 2) % 2) - 1);
/** The white corner of the pictures. */
const PLAIN = [0.004, 0.004];

/** Builds a smooth-shaded model with a colour at every point. */
export class Sculpt {
	private _positions = new Floats();
	private _normals = new Floats();
	private _colors = new Floats();
	private _indices = new Indices();
	private _at: Point = [0, 0, 0];
	private _turn = [0, 1];
	private _size = 1;
	private _yaw = 0;
	private _mark = 1;
	private _uvs = new Floats();

	private _textured: Kit | null;

	/** Models of a kit are drawn with its material (`true` for the buildings); the others show their bare colours. */
	public constructor(kit: Kit | boolean = false) {
		this._textured = kit === true ? "kit" : kit || null;
	}

	/** Adds a model of the kit. Returns its windows. `cloth` dyes what a figure wears in the colour of its realm. */
	public part(name: string, at: Point = [0, 0, 0], yaw = 0, size: number | Point = 1, tint: Rgb = [1, 1, 1], dye?: Rgb): [Point, number, number, number][] {
		const { positions, normals, uvs, indices, lamps, cloth } = partOf(name);
		const [sx, sy, sz] = typeof size === "number" ? [size, size, size] : size;
		const lit: [Point, number, number, number][] = [];
		this.within(at, yaw, 1, () => {
			const base = this._positions.length / 3;
			for (let i = 0; i < positions.length; i += 3) {
				this._add([(positions[i] * sx) / 100, (positions[i + 1] * sy) / 100, (positions[i + 2] * sz) / 100], unit([normals[i] / sx, normals[i + 1] / sy, normals[i + 2] / sz]), dye && cloth?.[i / 3] ? dye : tint, [uvs[(i / 3) * 2] / 20000, uvs[(i / 3) * 2 + 1] / 20000]);
			}
			for (let i = 0; i < indices.length; i += 3) this._face(base + indices[i], base + indices[i + 1], base + indices[i + 2], this._normalOf(base + indices[i]));
			for (const [x, z, y, turn, w, h] of lamps) lit.push([this.spot([x * sx, y * sy, z * sz]), this._yaw + Math.PI - turn, w * sx * this._size, h * sy * this._size]);
		});
		return lit;
	}

	/** The colour and the place in the picture for a point `u`, `v` units along a surface. */
	private _dress(color: Rgb, u: number, v: number): [Rgb, number[]] {
		const patch = this._textured && color.skin ? patchOf(color.skin, this._textured) : undefined;
		if (!patch) return [color, PLAIN];
		const [a, b] = [fold(u / this._tile), fold(v / this._tile)];
		const [p, q, r, s] = patch.uv;
		const at = [0, 1].map((k) => lerp(lerp(p[k], q[k], a), lerp(s[k], r[k], a), b));
		return [[color[0] / patch.mean[0], color[1] / patch.mean[1], color[2] / patch.mean[2]], at];
	}

	/** Size of a patch on this model, in its present units. */
	private get _tile(): number {
		return (PATCH * GROWN) / this._size;
	}

	/** Moves, turns and scales everything added from here on, for models put together from others. */
	public place(at: Point = [0, 0, 0], yaw = 0, size = 1): this {
		this._at = at;
		this._turn = [Math.sin(yaw), Math.cos(yaw)];
		this._size = size;
		this._yaw = yaw;
		return this;
	}

	/** Draws a part in a place of its own inside the current one. */
	public within(at: Point, yaw: number, size: number, draw: () => void): this {
		const [before, turned, grown] = [this._at, this._yaw, this._size];
		this.place(this.spot(at), turned + yaw, grown * size);
		draw();
		return this.place(before, turned, grown);
	}

	/** Where a point of the current part ends up in the whole model. */
	public spot(p: Point): Point {
		const [x, y, z] = this._turned(p);
		return [this._at[0] + x * this._size, this._at[1] + y * this._size, this._at[2] + z * this._size];
	}

	public get yaw(): number {
		return this._yaw;
	}

	public get size(): number {
		return this._size;
	}

	/** A number kept with every point added from here on, for materials that move parts of a model. */
	public mark(value: number): this {
		this._mark = value;
		return this;
	}

	private _turned([x, y, z]: Point): Point {
		const [sin, cos] = this._turn;
		return [x * cos + z * sin, y, z * cos - x * sin];
	}

	private _add(p: Point, normal: Point, color: Rgb, uv = PLAIN): void {
		const [x, y, z] = this._turned(p);
		this._positions.push(this._at[0] + x * this._size, this._at[1] + y * this._size, this._at[2] + z * this._size);
		const n = this._turned(normal);
		this._normals.push(n[0], n[1], n[2]);
		this._colors.push(color[0], color[1], color[2], this._mark);
		this._uvs.push(uv[0], uv[1]);
	}

	/**
	 * A smooth surface through rows of points. `out` says which way is outside at a point;
	 * `lift` leans the normals upwards, so that thin cloth and wings are bright from both sides.
	 */
	public surface(rows: Point[][], color: (row: number, column: number) => Rgb, out: (p: Point) => Point, lift = 0): this {
		const base = this._positions.length / 3;
		const wide = rows[0].length;
		// how far along the surface every row and column lies, measured where it is widest
		const far = (a: Point, b: Point) => Math.hypot(...minus(a, b));
		const down = [0], across = [0];
		for (let r = 1; r < rows.length; r++) down.push(down[r - 1] + Math.max(...rows[r].map((p, c) => far(p, rows[r - 1][c]))));
		for (let c = 1; c < wide; c++) across.push(across[c - 1] + Math.max(...rows.map((row) => far(row[c], row[c - 1]))));
		// with few points a patch is stretched rather than folded between them
		const [fitDown, fitAcross] = [down, across].map((l) => Math.min(1, ((l.length - 1) * this._tile) / Math.max(1e-6, l[l.length - 1])));
		rows.forEach((row, r) =>
			row.forEach((p, c) => {
				const side = minus(row[Math.min(wide - 1, c + 1)], row[Math.max(0, c - 1)]);
				const along = minus(rows[Math.min(rows.length - 1, r + 1)][c], rows[Math.max(0, r - 1)][c]);
				const o = out(p);
				const square = cross(side, along);
				// where a row shrinks to a point there is nothing to measure
				let n = unit(Math.hypot(...square) > 1e-4 ? square : o);
				if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = [-n[0], -n[1], -n[2]];
				n = unit([n[0] * (1 - lift), n[1] * (1 - lift) + lift, n[2] * (1 - lift)]);
				this._add(p, n, ...this._dress(color(r, c), across[c] * fitAcross, down[r] * fitDown));
				if (r && c) {
					const i = base + r * wide + c;
					const n = this._normalOf(i);
					this._face(i, i - 1, i - wide, n);
					this._face(i - 1, i - wide - 1, i - wide, n);
				}
			})
		);
		return this;
	}

	/** A sheet of leaves cut out of a picture: rows of points with their places in it. It is seen from both sides. */
	public leaf(rows: Point[][], uvs: number[][][], color: (row: number, column: number) => Rgb, normal: (row: number, column: number) => Point): this {
		const base = this._positions.length / 3, wide = rows[0].length;
		rows.forEach((row, r) => row.forEach((p, c) => {
			// the pictures are half as bright as what they show
			this._add(p, normal(r, c), shade(color(r, c), 2), uvs[r][c]);
			const i = base + r * wide + c;
			if (!r || !c) return;
			this._indices.push(i, i - 1, i - wide);
			this._indices.push(i - 1, i - wide - 1, i - wide);
		}));
		return this;
	}

	/** A flat face lit by a normal of its own; `front` is the side it is seen from, if that is another. */
	public flat(color: Rgb, points: Point[], normal: Point, front = normal): this {
		if (this._textured && color.skin) return this._paved(color, points, normal, front);
		const base = this._positions.length / 3;
		for (const p of points) this._add(p, normal, color);
		for (let i = 1; i < points.length - 1; i++) this._face(base, base + i, base + i + 1, this._turned(front));
		return this;
	}

	/** A flat face in the skin of its colour: laid out in squares as large as a patch. */
	private _paved(color: Rgb, points: Point[], normal: Point, front: Point): this {
		const [a, b, c, d] = points;
		const far = (p: Point, q: Point) => Math.hypot(...minus(p, q));
		const facing = this._turned(front);
		if (points.length === 4) {
			// courses of stone lie level: v runs along the side that climbs
			const climbs = Math.abs(b[1] - a[1]) > Math.abs(d[1] - a[1]);
			const [p, q, r, s] = climbs ? [a, d, c, b] : [a, b, c, d];
			const [long, high] = [Math.max(far(p, q), far(s, r)), Math.max(far(p, s), far(q, r))];
			const [n, m] = [Math.max(1, Math.ceil(long / this._tile - 0.2)), Math.max(1, Math.ceil(high / this._tile - 0.2))];
			const base = this._positions.length / 3;
			for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
				const at = [0, 1, 2].map((k) => lerp(lerp(p[k], q[k], i / n), lerp(s[k], r[k], i / n), j / m)) as Point;
				const [tint, uv] = this._dress(color, n === 1 ? Math.min(long, this._tile) * i : i * this._tile, m === 1 ? Math.min(high, this._tile) * j : j * this._tile);
				this._add(at, normal, tint, uv);
				if (!i || !j) continue;
				const k = base + j * (n + 1) + i;
				this._face(k, k - 1, k - n - 1, facing);
				this._face(k - 1, k - n - 2, k - n - 1, facing);
			}
			return this;
		}
		// other outlines are cut from one patch
		const u = unit(minus(b, a)), v = unit(cross(unit(normal), u));
		const flat = points.map((p) => { const o = minus(p, a); return [o[0] * u[0] + o[1] * u[1] + o[2] * u[2], o[0] * v[0] + o[1] * v[1] + o[2] * v[2]]; });
		const [lu, lv] = [0, 1].map((k) => Math.min(...flat.map((f) => f[k])));
		const span = Math.max(this._tile, ...flat.map((f) => Math.max(f[0] - lu, f[1] - lv)));
		const base = this._positions.length / 3;
		points.forEach((p, i) => this._add(p, normal, ...this._dress(color, ((flat[i][0] - lu) / span) * this._tile, ((flat[i][1] - lv) / span) * this._tile)));
		for (let i = 1; i < points.length - 1; i++) this._face(base, base + i, base + i + 1, facing);
		return this;
	}

	/** A round pole that may taper: masts, yards, beaks. */
	public pole(color: Rgb, from: Point, to: Point, thick: number, thin = thick, sides = 6): this {
		const axis = unit(minus(to, from));
		const u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
		const v = cross(axis, u);
		const ring = (at: Point, r: number) =>
			Array.from({ length: sides + 1 }, (_, i): Point => {
				const a = (i / sides) * Math.PI * 2;
				const c = Math.cos(a) * r;
				const s = Math.sin(a) * r;
				return [at[0] + u[0] * c + v[0] * s, at[1] + u[1] * c + v[1] * s, at[2] + u[2] * c + v[2] * s];
			});
		const middle: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
		return this.surface([ring(from, thick), ring(to, thin)], () => color, (p) => {
			const d = minus(p, middle);
			const along = d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2];
			return [d[0] - axis[0] * along, d[1] - axis[1] * along, d[2] - axis[2] * along];
		});
	}

	public block(color: Rgb, [x, y, z]: Point, [w, h, d]: Point): this {
		const [a, b, c, e, f, g] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2];
		this.flat(color, [[a, e, f], [a, e, g], [b, e, g], [b, e, f]], [0, 1, 0]);
		this.flat(color, [[a, c, g], [b, c, g], [b, e, g], [a, e, g]], [0, 0, 1]);
		this.flat(color, [[a, c, f], [b, c, f], [b, e, f], [a, e, f]], [0, 0, -1]);
		this.flat(color, [[b, c, f], [b, c, g], [b, e, g], [b, e, f]], [1, 0, 0]);
		return this.flat(color, [[a, c, f], [a, c, g], [a, e, g], [a, e, f]], [-1, 0, 0]);
	}

	private _normalOf(point: number): Point {
		const n = this._normals.data;
		return [n[point * 3], n[point * 3 + 1], n[point * 3 + 2]];
	}

	/** Adds a triangle whose front is on the side that `front` points to. */
	private _face(a: number, b: number, c: number, front: Point): void {
		const p = this._positions.data;
		const at = (i: number): Point => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
		const [x, y, z] = cross(minus(at(a), at(b)), minus(at(c), at(b)));
		if (x * front[0] + y * front[1] + z * front[2] < 0) this._indices.push(a, c, b);
		else this._indices.push(a, b, c);
	}

	/** Puts the model into a mesh. */
	public pour(mesh: Mesh): Mesh {
		const data = new VertexData();
		data.positions = this._positions.packed();
		const indices = this._indices.packed();
		data.indices = this._positions.length / 3 < 65535 ? new Uint16Array(indices) : indices;
		data.normals = this._normals.packed();
		data.colors = this._colors.packed();
		if (this._textured) data.uvs = this._uvs.packed();
		data.applyToMesh(mesh);
		return mesh;
	}

	/** A mesh of its own for things drawn as thin instances. */
	public build(name: string, scene: Scene, material: Material): Mesh {
		const mesh = this.pour(new Mesh(name, scene));
		mesh.hasVertexAlpha = false;
		mesh.material = material;
		mesh.isPickable = false;
		mesh.alwaysSelectAsActiveMesh = true;
		return mesh;
	}
}
