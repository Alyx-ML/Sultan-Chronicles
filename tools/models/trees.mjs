/**
 * node tools/models/trees.mjs PACKAGE public/data/trees.glb
 * Grows the spruces and oaks with Telperion (https://github.com/DanielKillenberger/telperion, MIT) and writes them as one
 * light GLB, which game/model/grown.blood reads. PACKAGE is the unpacked npm package, telperion 0.7.0. Every group of
 * leaves becomes a picture from the sheet of plants.py, so the seasons and the snow treat it like any other tree.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

/** Name, species, age, seed and height in the game. */
const TREES = [
	["fir0", "norway-spruce", 20, 0, 80],
	["fir1", "norway-spruce", 30, 3, 90],
	["fir2", "norway-spruce", 42, 7, 97],
	["oak0", "oregon-white-oak", 26, 0, 66],
	["oak1", "oregon-white-oak", 38, 5, 74],
	["oak2", "oregon-white-oak", 52, 9, 80],
];
/**
 * The most triangles that Telperion's leaves, the wood within them and the wood of a bare tree may have, and how much larger
 * the pictures are than the groups they stand for. Where Telperion has nothing as light as that, `keep` is the share of its
 * groups that stay: one for oaks and one for spruces. "shade" is never seen itself: it throws the shadows of trees far away.
 */
const TIERS = [
	{ tier: "near", leaves: 620, wood: 400, bare: 1800, larger: 1.06 },
	{ tier: "far", leaves: 150, wood: 120, bare: 300, larger: 1.3 },
	{ tier: "distant", leaves: 90, wood: 70, bare: 130, larger: 1.4 },
	{ tier: "shade", leaves: 90, wood: 40, bare: 130, larger: 2.05, keep: [0.36, 0.6] },
];
/** Left, bottom, right and top of a picture on the sheet, see game/model/foliage.blood. */
const cell = (x, y) => [x / 4 + 0.002, y / 4 + 0.002, (x + 1) / 4 - 0.002, (y + 1) / 4 - 0.002];
const BOUGHS = [cell(0, 3), cell(1, 3)];
const BROAD = [cell(2, 1), cell(3, 1)];
/** How much of a tree one picture of bark covers. */
const TILE = 22.8;
/** The colours are darker by this, to fit into bytes; BRIGHT in game/model/grown.blood. */
const BRIGHT = 2.6;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.max(0, Math.min(1, x));
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Runs up and down between 0 and 1, so that the bark has no seam. */
const fold = (t) => 1 - Math.abs((((t % 2) + 2) % 2) - 1);
function hash(n) {
	let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
	x ^= x >>> 13;
	x = Math.imul(x, 0xc2b2ae35);
	x ^= x >>> 16;
	return (x >>> 0) / 4294967296;
}

/** The most detailed level that keeps to a number of triangles, or the simplest one. */
const pick = (levels, part, most) => levels.filter((l) => l[part].indices.length / 3 <= most * 1.15).reduce((a, l) => (l[part].indices.length > a[part].indices.length ? l : a), levels[0]);

/** The points of every group of leaves: those that triangles join. */
function groupsOf(leaves) {
	const n = leaves.flowers; // flowers and fruit come after the leaves
	const parent = new Int32Array(n).map((_, i) => i);
	const root = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
	for (let t = 0; t < leaves.indices.length; t += 3) {
		if (leaves.indices[t] >= n) continue;
		const r = root(leaves.indices[t]);
		parent[root(leaves.indices[t + 1])] = r;
		parent[root(leaves.indices[t + 2])] = r;
	}
	const groups = new Map();
	for (let i = 0; i < n; i++) {
		const r = root(i);
		if (groups.has(r)) groups.get(r).push(i);
		else groups.set(r, [i]);
	}
	return [...groups.values()];
}

function grow(engine, presetById, [name, species, age, seed, high]) {
	const oak = name.startsWith("oak");
	const form = presetById(species);
	form.age = age;
	if (seed) form.skeleton.seed = seed;
	const grown = engine.build(form, { surface: "limbs", foliage: true, steps: { finest: 0.1 } });
	const k = high / grown.surface.bounds.max[1];
	const slim = oak ? k : k * 0.82;
	// small leaves leave more of the wood to be seen, so its levels suit a bare tree
	let woods = grown.steps.levels;
	if (oak) {
		const thin = structuredClone(form);
		for (const part of ["length", "width", "connectorLength"]) thin.element[part] *= 0.3;
		woods = engine.build(thin, { surface: "limbs", foliage: true, steps: { finest: 0.6 } }).steps.levels;
	}
	return TIERS.map(({ tier, leaves: most, wood, bare, larger, keep }) => {
		const level = pick(grown.steps.levels, "foliage", most);
		const leaves = level.foliage;
		const mesh = { name: `${name}.${tier}`, wood: 0, positions: [], normals: [], colors: [], uvs: [], indices: [] };
		const add = (p, normal, color, u, v) => {
			mesh.positions.push(...p);
			mesh.normals.push(...unit(normal));
			mesh.colors.push(...color.map((c) => (c * 2) / BRIGHT), 1);
			mesh.uvs.push(u, v);
		};
		const open = [...leaves.skyVisibility.slice(0, leaves.flowers)].sort((a, b) => a - b);
		const dim = open[(leaves.flowers * 0.08) | 0] / 255;
		const lit = open[(leaves.flowers * 0.92) | 0] / 255;
		const at = (i) => [leaves.positions[i * 3] * slim, leaves.positions[i * 3 + 1] * k - 1.5, leaves.positions[i * 3 + 2] * slim];
		const pictures = [];
		const groups = groupsOf(leaves);
		// evenly from all over the crown: they stand in the order in which the branches grow
		const share = keep?.[oak ? 0 : 1] ?? 1;
		for (const group of groups.filter((_, i) => Math.floor((i + 1) * share) > Math.floor(i * share))) {
			let [low, tip] = [group[0], group[0]];
			for (const i of group) {
				if (leaves.coords[i * 2] < leaves.coords[low * 2]) low = i;
				if (leaves.coords[i * 2] > leaves.coords[tip * 2]) tip = i;
			}
			let [a, b] = [at(low), at(tip)];
			const roll = (q) => hash(leaves.placements[group[0]] * 7 + q);
			const sky = clamp((leaves.skyVisibility[group[0]] / 255 - dim) / (lit - dim || 1));
			const c = a.map((v, j) => (v + b[j]) / 2);
			const out = unit([c[0], (c[1] - high * (oak ? 0.5 : 0.3)) * (oak ? 1 : 0.25), c[2]]);
			// from the trunk outwards
			if (a[0] * a[0] + a[2] * a[2] > b[0] * b[0] + b[2] * b[2]) [a, b] = [b, a];
			const tone = lerp(0.86, 1.12, roll(1));
			const up = clamp(c[1] / high);
			const base = mesh.positions.length / 3;
			if (oak) {
				const e = BROAD[(roll(2) * 2) | 0];
				const half = level.error * k * larger * 0.5 * lerp(0.85, 1.15, roll(3));
				const spin = roll(4) * 6.28;
				const face = unit([out[0] + roll(5) * 1.2 - 0.6, out[1] + roll(6) * 1.1 - 0.3, out[2] + roll(7) * 1.2 - 0.6]);
				const u = unit(cross(face, Math.abs(face[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
				const v = cross(face, u);
				const bright = lerp(0.46, 1.16, up * 0.45 + sky * 0.55) * tone;
				// the ratio of red to green tells the seasons that these leaves turn, see LEAF in game/model/foliage.blood
				const color = [0.35 * bright, 0.48 * bright, 0.19 * bright];
				for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
					const h = (x * Math.cos(spin) - y * Math.sin(spin)) * half;
					const w = (x * Math.sin(spin) + y * Math.cos(spin)) * half;
					add(c.map((q, j) => q + u[j] * h + v[j] * w), [out[0], out[1] + 0.35, out[2]], color, x < 0 ? e[0] : e[2], y < 0 ? e[1] : e[3]);
				}
				pictures.push(base, base + 1, base + 3, base, base + 3, base + 2);
			} else {
				const e = BOUGHS[(roll(2) * 2) | 0];
				const away = unit([c[0], 0, c[2]]);
				const along = unit(b.map((v, j) => v - a[j]));
				const axis = c[1] > high * 0.95 ? along : unit([along[0] * 0.45 + away[0] * 0.8, along[1] * 0.3 - 0.22, along[2] * 0.45 + away[2] * 0.8]);
				const side = unit(Math.abs(axis[1]) > 0.8 ? [Math.cos(roll(3) * 6.28), 0, Math.sin(roll(3) * 6.28)] : cross(axis, [0, 1, 0]));
				const size = Math.max(Math.hypot(...b.map((v, j) => v - a[j])), level.error * k * 0.8) * larger;
				const foot = c.map((v, j) => v - axis[j] * size * 0.5);
				const bright = tone * lerp(0.85, 1.12, sky);
				for (const d of [0, 1]) {
					const t = Math.min(1, d * 0.55 + up * 0.15 + sky * 0.35);
					// no redder, or the seasons take it for a fruit tree
					const color = [lerp(0.105, 0.205, t) * bright, lerp(0.185, 0.355, t) * bright, lerp(0.115, 0.2, t) * bright];
					for (const x of [-1, 1]) {
						const p = foot.map((v, j) => v + axis[j] * size * d + side[j] * x * size * 0.5 - (j === 1 ? 0.16 * size * 0.5 : 0));
						add(p, [out[0] * 0.55 + side[0] * x * 0.3, 1, out[2] * 0.55 + side[2] * x * 0.3], color, x < 0 ? e[0] : e[2], d ? e[3] : e[1]);
					}
				}
				pictures.push(base, base + 1, base + 3, base, base + 3, base + 2);
			}
		}
		// the bare tree comes first, then the wood within the leaves, then the leaves
		for (const most of oak ? [bare, wood] : [wood / 2]) {
			const limbs = pick(woods, "wood", most).wood;
			const base = mesh.positions.length / 3;
			for (let i = 0; i < limbs.positions.length / 3; i++) {
				const p = [limbs.positions[i * 3] * slim, limbs.positions[i * 3 + 1] * k - 1.5, limbs.positions[i * 3 + 2] * slim];
				const bright = lerp(0.7, 1.1, limbs.skyVisibility[i] / 255) * lerp(0.9, 1.1, hash(i >> 3));
				const [left, wide] = oak ? [0, 0.125] : [0.25, 0.25];
				add(p, [0, 1, 2].map((c) => limbs.normals[i * 4 + c]), (oak ? [0.36, 0.29, 0.22] : [0.33, 0.24, 0.18]).map((c) => c * bright), left + 0.004 + fold((p[0] + p[2]) / TILE) * (wide - 0.008), 0.004 + fold(p[1] / TILE) * 0.242);
			}
			for (const i of limbs.indices) mesh.indices.push(i + base);
			mesh.wood ||= mesh.indices.length;
		}
		for (const i of pictures) mesh.indices.push(i);
		return mesh;
	});
}

function glb(meshes) {
	const file = { asset: { version: "2.0", generator: "telperion 0.7.0" }, extensionsUsed: ["KHR_mesh_quantization"], extensionsRequired: ["KHR_mesh_quantization"], scene: 0, scenes: [{ nodes: meshes.map((_, i) => i) }], nodes: [], meshes: [], materials: [{ doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } }], accessors: [], bufferViews: [], buffers: [] };
	const parts = [];
	let at = 0;
	const put = (array, look, stride) => {
		file.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: array.byteLength, ...(stride ? { byteStride: stride, target: 34962 } : { target: 34963 }) });
		parts.push(Buffer.from(array.buffer), Buffer.alloc((4 - (array.byteLength % 4)) % 4));
		at += array.byteLength + parts.at(-1).length;
		file.accessors.push({ bufferView: file.bufferViews.length - 1, ...look });
		return file.accessors.length - 1;
	};
	for (const m of meshes) {
		const count = m.positions.length / 3;
		const size = m.positions.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
		const positions = new Int16Array(count * 4);
		const normals = new Int8Array(count * 4);
		const uvs = new Uint16Array(count * 2);
		for (let i = 0; i < count; i++) {
			for (let c = 0; c < 3; c++) {
				positions[i * 4 + c] = Math.round((m.positions[i * 3 + c] / size) * 32767);
				normals[i * 4 + c] = Math.round(m.normals[i * 3 + c] * 127);
			}
			uvs[i * 2] = Math.round(m.uvs[i * 2] * 65535);
			uvs[i * 2 + 1] = Math.round((1 - m.uvs[i * 2 + 1]) * 65535);
		}
		const colors = Uint8Array.from(m.colors, (c) => Math.round(clamp(c) * 255));
		const along = (c) => positions.filter((_, i) => i % 4 === c);
		const [min, max] = [Math.min, Math.max].map((f) => [0, 1, 2].map((c) => along(c).reduce((a, b) => f(a, b))));
		const attributes = {
			POSITION: put(positions, { componentType: 5122, normalized: true, count, type: "VEC3", min, max }, 8),
			NORMAL: put(normals, { componentType: 5120, normalized: true, count, type: "VEC3" }, 4),
			COLOR_0: put(colors, { componentType: 5121, normalized: true, count, type: "VEC4" }, 4),
			TEXCOORD_0: put(uvs, { componentType: 5123, normalized: true, count, type: "VEC2" }, 4),
		};
		const short = count < 65535;
		const indices = put(short ? new Uint16Array(m.indices) : new Uint32Array(m.indices), { componentType: short ? 5123 : 5125, count: m.indices.length, type: "SCALAR" });
		file.nodes.push({ name: m.name, mesh: file.meshes.length, scale: [size, size, size] });
		file.meshes.push({ name: m.name, extras: { wood: m.wood }, primitives: [{ attributes, indices, material: 0 }] });
	}
	file.buffers.push({ byteLength: at });
	let json = Buffer.from(JSON.stringify(file));
	json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, " ")]);
	const chunk = (kind, bytes) => { const head = Buffer.alloc(8); head.writeUInt32LE(bytes.length, 0); head.write(kind, 4, "latin1"); return Buffer.concat([head, bytes]); };
	const body = Buffer.concat([chunk("JSON", json), chunk("BIN\0", Buffer.concat(parts))]);
	const head = Buffer.alloc(12);
	head.write("glTF");
	head.writeUInt32LE(2, 4);
	head.writeUInt32LE(12 + body.length, 8);
	return Buffer.concat([head, body]);
}

if (isMainThread) {
	const [from, to] = process.argv.slice(2);
	const meshes = await Promise.all(TREES.map((tree) => new Promise((done, failed) => {
		const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { from, tree } });
		worker.on("message", done);
		worker.on("error", failed);
	})));
	for (const m of meshes.flat()) console.log(m.name, m.indices.length / 3, "triangles");
	writeFileSync(to, glb(meshes.flat()));
} else {
	const { TreeEngine, presetById } = await import(pathToFileURL(`${workerData.from}/dist/telperion.js`));
	const engine = await TreeEngine.create(readFileSync(`${workerData.from}/dist/telperion.wasm`));
	parentPort.postMessage(grow(engine, presetById, workerData.tree));
	process.exit(0);
}
