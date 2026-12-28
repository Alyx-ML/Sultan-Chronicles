import { Mesh, MeshBuilder, VertexData, VertexBuffer, StandardMaterial, Color3, Color4, Vector3, TransformNode, UniversalCamera, Tools } from "babylonjs";
import { UniqueNumber } from "babylonjs-editor";
import { readFileSync } from "fs";

// The map data is read from disk: embedding it made this script 1.6 MB and crashed the editor.
const DATA = JSON.parse(readFileSync("/*__DATA_PATH__*/", "utf-8"));

const S = 10; // centimeters per atlas pixel
const W = DATA.width;
const H = DATA.height;
const X = (px) => (px - W / 2) * S;
const Z = (py) => (H / 2 - py) * S;

function tag(e) {
	e.id = Tools.RandomId();
	e.uniqueId = UniqueNumber.Get();
	return e;
}

function hex(c) {
	return Color3.FromHexString(c);
}

function paint(mesh, c) {
	const n = mesh.getTotalVertices();
	const cols = new Float32Array(n * 4);
	for (let i = 0; i < n; i++) {
		cols[i * 4] = c.r;
		cols[i * 4 + 1] = c.g;
		cols[i * 4 + 2] = c.b;
		cols[i * 4 + 3] = c.a === undefined ? 1 : c.a;
	}
	mesh.setVerticesData(VertexBuffer.ColorKind, cols);
	return mesh;
}

function c4(h, a = 1) {
	const c = Color3.FromHexString(h);
	return new Color4(c.r, c.g, c.b, a);
}

function mat(scene, name, setup) {
	const m = tag(new StandardMaterial(name, scene));
	m.specularColor = new Color3(0.08, 0.08, 0.08);
	setup && setup(m);
	return m;
}

function merge(scene, name, parts) {
	const m = Mesh.MergeMeshes(parts, true, true);
	m.name = name;
	tag(m);
	return m;
}

// ---------- prop models (built once, reused through instances) ----------
function part(scene, kind, opts, color, pos, rot) {
	const m = MeshBuilder["Create" + kind]("p", opts, scene);
	if (pos) m.position.set(pos[0], pos[1], pos[2]);
	if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
	paint(m, c4(color));
	return m;
}

function cityModel(scene) {
	const p = [];
	p.push(part(scene, "Cylinder", { diameter: 150, height: 8, tessellation: 20 }, "#b9a27a", [0, 4, 0]));
	const houses = [[-38, -30, 34], [32, -34, 30], [-40, 30, 30], [36, 28, 36], [0, -55, 26], [55, -2, 24]];
	for (const [x, z, s] of houses) {
		p.push(part(scene, "Box", { width: s, depth: s, height: s * 0.9 }, "#efe3c4", [x, 8 + s * 0.45, z]));
		p.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: s * 1.3, height: s * 0.6, tessellation: 4 }, "#b1452f", [x, 8 + s * 0.9 + s * 0.3, z], [0, Math.PI / 4, 0]));
	}
	p.push(part(scene, "Cylinder", { diameter: 30, height: 70, tessellation: 12 }, "#e9dcb8", [0, 43, 0]));
	p.push(part(scene, "Sphere", { diameter: 34, segments: 8 }, "#d6a840", [0, 80, 0]));
	p.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: 6, height: 22, tessellation: 6 }, "#d6a840", [0, 104, 0]));
	return merge(scene, "CityModel", p);
}

function fortModel(scene) {
	const p = [];
	const stone = "#8d8a80";
	p.push(part(scene, "Box", { width: 120, depth: 120, height: 40 }, stone, [0, 20, 0]));
	p.push(part(scene, "Box", { width: 70, depth: 70, height: 75 }, "#a29f94", [0, 37, 0]));
	for (const [x, z] of [[-60, -60], [60, -60], [-60, 60], [60, 60]]) {
		p.push(part(scene, "Cylinder", { diameter: 34, height: 62, tessellation: 12 }, "#7c796f", [x, 31, z]));
		p.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: 40, height: 26, tessellation: 12 }, "#5d3b2a", [x, 75, z]));
	}
	for (let i = -2; i <= 2; i++) {
		p.push(part(scene, "Box", { width: 10, depth: 10, height: 10 }, stone, [i * 24, 80, 35]));
		p.push(part(scene, "Box", { width: 10, depth: 10, height: 10 }, stone, [i * 24, 80, -35]));
	}
	p.push(part(scene, "Cylinder", { diameter: 3, height: 50, tessellation: 6 }, "#3b2a1c", [0, 100, 0]));
	p.push(part(scene, "Box", { width: 28, depth: 2, height: 16 }, "#c3392b", [14, 116, 0]));
	return merge(scene, "FortModel", p);
}

function portModel(scene) {
	const p = [];
	p.push(part(scene, "Box", { width: 130, depth: 30, height: 6 }, "#7a5a3a", [0, 3, 0]));
	p.push(part(scene, "Box", { width: 24, depth: 70, height: 6 }, "#7a5a3a", [45, 3, -35]));
	p.push(part(scene, "Cylinder", { diameterTop: 18, diameterBottom: 26, height: 90, tessellation: 12 }, "#f2ede0", [-45, 45, 0]));
	p.push(part(scene, "Cylinder", { diameter: 27, height: 14, tessellation: 12 }, "#b5392a", [-45, 30, 0]));
	p.push(part(scene, "Cylinder", { diameter: 22, height: 14, tessellation: 12 }, "#ffd76a", [-45, 97, 0]));
	p.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: 28, height: 18, tessellation: 12 }, "#b5392a", [-45, 113, 0]));
	// little moored ship
	p.push(part(scene, "Box", { width: 60, depth: 20, height: 14 }, "#6b4528", [15, 10, -55]));
	p.push(part(scene, "Cylinder", { diameter: 3, height: 60, tessellation: 6 }, "#3b2a1c", [15, 45, -55]));
	p.push(part(scene, "Box", { width: 34, depth: 2, height: 36 }, "#f4efe0", [15, 50, -55]));
	return merge(scene, "PortModel", p);
}

function armyModel(scene, name, color) {
	const p = [];
	p.push(part(scene, "Cylinder", { diameter: 90, height: 10, tessellation: 24 }, "#2a2520", [0, 5, 0]));
	p.push(part(scene, "Cylinder", { diameter: 80, height: 6, tessellation: 24 }, color, [0, 12, 0]));
	// three soldiers
	for (const [x, z] of [[-22, 10], [22, 10], [0, -18]]) {
		p.push(part(scene, "Cylinder", { diameterTop: 14, diameterBottom: 22, height: 40, tessellation: 10 }, color, [x, 35, z]));
		p.push(part(scene, "Sphere", { diameter: 16, segments: 6 }, "#e3c39d", [x, 62, z]));
		p.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: 18, height: 10, tessellation: 10 }, "#2a2520", [x, 73, z]));
		p.push(part(scene, "Cylinder", { diameter: 2.5, height: 60, tessellation: 5 }, "#c9c4b8", [x + 11, 50, z]));
	}
	p.push(part(scene, "Cylinder", { diameter: 4, height: 110, tessellation: 6 }, "#3b2a1c", [-34, 65, -10]));
	p.push(part(scene, "Box", { width: 40, depth: 3, height: 26 }, color, [-14, 105, -10]));
	p.push(part(scene, "Box", { width: 40, depth: 3.5, height: 5 }, "#f2d27a", [-14, 95, -10]));
	return merge(scene, name, p);
}

function pineModel(scene) {
	const p = [];
	p.push(part(scene, "Cylinder", { diameter: 8, height: 20, tessellation: 6 }, "#5b3d25", [0, 10, 0]));
	p.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: 46, height: 46, tessellation: 7 }, "#2f5a32", [0, 38, 0]));
	p.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: 34, height: 38, tessellation: 7 }, "#3a6b3c", [0, 62, 0]));
	return merge(scene, "PineTree", p);
}

function oakModel(scene) {
	const p = [];
	p.push(part(scene, "Cylinder", { diameter: 10, height: 30, tessellation: 6 }, "#5b3d25", [0, 15, 0]));
	p.push(part(scene, "Sphere", { diameter: 50, segments: 6 }, "#5d7f35", [0, 46, 0]));
	p.push(part(scene, "Sphere", { diameter: 34, segments: 6 }, "#6c8f3d", [14, 58, 8]));
	return merge(scene, "OakTree", p);
}

function palmModel(scene) {
	const p = [];
	p.push(part(scene, "Cylinder", { diameterTop: 5, diameterBottom: 9, height: 60, tessellation: 6 }, "#7a5532", [0, 30, 0], [0, 0, 0.12]));
	for (let i = 0; i < 5; i++) {
		const a = (i / 5) * Math.PI * 2;
		p.push(part(scene, "Box", { width: 40, depth: 10, height: 3 }, "#2e8a3c", [Math.cos(a) * 16 - 4, 60, Math.sin(a) * 16], [0, -a, -0.35]));
	}
	return merge(scene, "PalmTree", p);
}

function mountainModel(scene) {
	const p = [];
	p.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: 300, height: 220, tessellation: 7 }, "#7d7468", [0, 110, 0]));
	p.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: 105, height: 78, tessellation: 7 }, "#f1efe8", [0, 181, 0]));
	p.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: 190, height: 140, tessellation: 6 }, "#6b6358", [95, 70, 40]));
	return merge(scene, "Mountain", p);
}

function hillModel(scene) {
	const p = [];
	const h = MeshBuilder.CreateSphere("p", { diameter: 200, segments: 8, slice: 0.5 }, scene);
	h.scaling.y = 0.45;
	paint(h, c4("#8b8f55"));
	p.push(h);
	return merge(scene, "Hill", p);
}

function reedModel(scene) {
	const p = [];
	for (const [x, z, hgt] of [[0, 0, 40], [8, 5, 32], [-7, 4, 36], [3, -8, 30], [-4, -6, 28]]) {
		p.push(part(scene, "Cylinder", { diameter: 2.5, height: hgt, tessellation: 4 }, "#7d8a3e", [x, hgt / 2, z]));
		p.push(part(scene, "Cylinder", { diameter: 5, height: 9, tessellation: 5 }, "#5b4028", [x, hgt, z]));
	}
	return merge(scene, "Reeds", p);
}

// ---------- strips ----------
function pushQuad(pos, ind, col, a, b, c, d, color) {
	const base = pos.length / 3;
	pos.push(...a, ...b, ...c, ...d);
	ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
	for (let i = 0; i < 4; i++) col.push(color.r, color.g, color.b, color.a);
}

function segmentQuad(pos, ind, col, x1, y1, x2, y2, w, color, y) {
	const ax = X(x1), az = Z(y1), bx = X(x2), bz = Z(y2);
	let dx = bx - ax, dz = bz - az;
	const L = Math.hypot(dx, dz) || 1;
	dx /= L;
	dz /= L;
	const nx = -dz * w, nz = dx * w;
	const ex = dx * w, ez = dz * w;
	pushQuad(pos, ind, col, [ax - ex + nx, y, az - ez + nz], [bx + ex + nx, y, bz + ez + nz], [bx + ex - nx, y, bz + ez - nz], [ax - ex - nx, y, az - ez - nz], color);
}

/** Mitred polyline: neighbouring quads share their corners, so translucent joints do not darken. Always 4 vertices per segment. */
function polylineQuads(pos, ind, col, pts, w, color, y) {
	const p = pts.map(([a, b]) => [X(a), Z(b)]);
	const closed = p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1];
	const dir = (a, b) => {
		const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
		return [dx / L, dz / L];
	};
	const sides = p.map((c, i) => {
		const before = i > 0 ? dir(p[i - 1], c) : closed ? dir(p[p.length - 2], c) : dir(c, p[1]);
		const after = i < p.length - 1 ? dir(c, p[i + 1]) : closed ? dir(c, p[1]) : before;
		let nx = -(before[1] + after[1]), nz = before[0] + after[0];
		const L = Math.hypot(nx, nz) || 1;
		nx /= L;
		nz /= L;
		const k = w / Math.max(0.5, nx * -after[1] + nz * after[0]);
		return [[c[0] + nx * k, y, c[1] + nz * k], [c[0] - nx * k, y, c[1] - nz * k]];
	});
	for (let i = 1; i < p.length; i++) pushQuad(pos, ind, col, sides[i - 1][0], sides[i][0], sides[i][1], sides[i - 1][1], color);
}

function stripMesh(scene, name, pos, ind, col) {
	const m = tag(new Mesh(name, scene));
	const vd = new VertexData();
	vd.positions = pos;
	vd.indices = ind;
	vd.colors = col;
	const normals = [];
	for (let i = 0; i < pos.length / 3; i++) normals.push(0, 1, 0);
	vd.normals = normals;
	vd.applyToMesh(m, true);
	m.hasVertexAlpha = true;
	m.isPickable = false;
	return m;
}

export async function main(editor) {
	const scene = editor.layout.preview.scene;

	// remove a previous build so the script can be re-run safely
	const old = scene.getTransformNodeByName("SultanWorld");
	if (old) old.dispose(false, true);
	for (const m of scene.materials.slice()) if (m.name.startsWith("SC_")) m.dispose(true, true);

	const root = tag(new TransformNode("SultanWorld", scene));
	const group = (name, parent = root) => {
		const n = tag(new TransformNode(name, scene));
		n.parent = parent;
		return n;
	};
	const gMap = group("Map");
	const gProv = group("Provinces");
	const gSett = group("Settlements");
	const gDecor = group("Decor");
	const gTpl = group("Templates");
	gTpl.position.y = -20000;

	// ---- materials ----
	const mapMat = mat(scene, "SC_MapTerrain", (m) => {
		m.diffuseColor = new Color3(1, 1, 1);
		m.specularColor = new Color3(0.02, 0.02, 0.02);
	});
	const realmMats = DATA.realms.map((r) =>
		mat(scene, "SC_Realm_" + r.id, (m) => {
			const c = hex(r.color);
			m.diffuseColor = c;
			m.emissiveColor = c;
			m.disableLighting = true;
			m.alpha = 0.5;
			m.backFaceCulling = false;
		})
	);
	const neutralMat = mat(scene, "SC_Realm_None", (m) => {
		m.diffuseColor = m.emissiveColor = new Color3(0.82, 0.8, 0.72);
		m.disableLighting = true;
		m.alpha = 0.3;
		m.backFaceCulling = false;
	});
	const lineMat = mat(scene, "SC_Lines", (m) => {
		m.diffuseColor = new Color3(1, 1, 1);
		m.emissiveColor = new Color3(1, 1, 1);
		m.disableLighting = true;
		m.backFaceCulling = false;
	});
	const propMat = mat(scene, "SC_Props", (m) => {
		m.diffuseColor = new Color3(1, 1, 1);
		m.specularColor = new Color3(0.05, 0.05, 0.05);
		m.emissiveColor = new Color3(0.32, 0.32, 0.34); // stands in for sky light on shaded faces
	});
	const markerMat = mat(scene, "SC_Markers", (m) => {
		m.diffuseColor = new Color3(1, 1, 1);
		m.emissiveColor = new Color3(0.35, 0.35, 0.35);
	});

	// ---- terrain plane ----
	const map = tag(MeshBuilder.CreateGround("MapTerrain", { width: W * S, height: H * S, subdivisions: 1 }, scene));
	map.parent = gMap;
	map.position.y = 10;
	map.material = mapMat;
	map.receiveShadows = true;

	// ---- open sea around the atlas ----
	const seaMat = mat(scene, "SC_Sea", (m) => {
		m.diffuseColor = new Color3(0, 0, 0);
		m.emissiveColor = hex("#3c5a61");
		m.specularColor = new Color3(0, 0, 0);
		m.disableLighting = true;
	});
	const sea = tag(MeshBuilder.CreateGround("SeaBackdrop", { width: 400000, height: 400000, subdivisions: 1 }, scene));
	sea.parent = gMap;
	sea.position.y = 2;
	sea.material = seaMat;
	sea.isPickable = false;

	// ---- provinces ----
	const owners = DATA.provinces.map((p) => p.owner);
	DATA.provinces.forEach((p, i) => {
		const shape = DATA.meshes[i];
		const cx = X(p.x), cz = Z(p.y);
		const pos = [], ind = [], nor = [];
		for (let k = 0; k < shape.v.length; k += 2) {
			pos.push(X(shape.v[k]) - cx, 0, Z(shape.v[k + 1]) - cz);
			nor.push(0, 1, 0);
		}
		for (const [a, b, c, e] of shape.q) ind.push(a, c, b, a, e, c);
		const m = tag(new Mesh("Province_" + p.id, scene));
		const vd = new VertexData();
		vd.positions = pos;
		vd.indices = ind;
		vd.normals = nor;
		vd.applyToMesh(m, false);
		m.parent = gProv;
		m.position.set(cx, 14, cz);
		m.material = p.owner >= 0 ? realmMats[p.owner] : neutralMat;
		m.alphaIndex = 1;
		m.metadata = { provinceId: p.id, name: p.name };
	});

	// ---- borders (vertex colours are recoloured at runtime when ownership changes) ----
	{
		const pos = [], ind = [], col = [];
		const coast = new Color4(0.1, 0.22, 0.24, 0.75);
		const country = new Color4(0.08, 0.06, 0.05, 0.9);
		const inner = new Color4(0.1, 0.1, 0.1, 0.28);
		for (const b of DATA.borders) {
			const c = b.a < 0 || b.b < 0 ? coast : owners[b.a] !== owners[b.b] ? country : inner;
			for (const l of b.l) polylineQuads(pos, ind, col, l, 8, c, 17);
		}
		const m = stripMesh(scene, "ProvinceBorders", pos, ind, col);
		m.parent = gMap;
		m.material = lineMat;
		m.alphaIndex = 3;
	}

	// ---- roads ----
	{
		const pos = [], ind = [], col = [];
		const c = new Color4(0.45, 0.3, 0.16, 0.85);
		for (const r of DATA.roads) for (let i = 1; i < r.length; i++) segmentQuad(pos, ind, col, r[i - 1][0], r[i - 1][1], r[i][0], r[i][1], 7, c, 16);
		const m = stripMesh(scene, "Roads", pos, ind, col);
		m.parent = gMap;
		m.material = lineMat;
		m.alphaIndex = 2;
	}

	// ---- shipping lanes (dashed) ----
	{
		const pos = [], ind = [], col = [];
		const c = new Color4(0.85, 0.95, 1, 0.28);
		for (const r of DATA.lanes) {
			for (let i = 1; i < r.length; i++) {
				const [x1, y1] = r[i - 1], [x2, y2] = r[i];
				const L = Math.hypot(x2 - x1, y2 - y1);
				for (let t = 0; t < L; t += 16) {
					const t2 = Math.min(L, t + 9);
					segmentQuad(pos, ind, col, x1 + ((x2 - x1) * t) / L, y1 + ((y2 - y1) * t) / L, x1 + ((x2 - x1) * t2) / L, y1 + ((y2 - y1) * t2) / L, 5, c, 12);
				}
			}
		}
		const m = stripMesh(scene, "ShippingLanes", pos, ind, col);
		m.parent = gMap;
		m.material = lineMat;
		m.alphaIndex = 2;
	}

	// ---- settlements: first of each kind is the source, the rest are instances ----
	const models = { city: cityModel(scene), stronghold: fortModel(scene), port: portModel(scene) };
	const kindName = { city: "City", stronghold: "Stronghold", port: "Port" };
	const firstUsed = {};
	let rnd = 12345;
	const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
	for (const k in models) {
		models[k].parent = gSett;
		models[k].material = propMat;
		models[k].isPickable = false;
		models[k].receiveShadows = true;
	}
	for (const s of DATA.settlements) {
		const src = models[s.t];
		let node;
		if (!firstUsed[s.t]) {
			firstUsed[s.t] = true;
			node = src;
			node.name = kindName[s.t] + " - " + s.n;
		} else {
			node = tag(src.createInstance(kindName[s.t] + " - " + s.n));
			node.parent = gSett;
			node.isPickable = false;
		}
		node.position.set(X(s.x), 14, Z(s.y));
		node.rotation.y = rand() * Math.PI * 2;
	}

	// ---- decoration ----
	const decorModels = { pine: pineModel(scene), oak: oakModel(scene), jungle: palmModel(scene), mountain: mountainModel(scene), hill: hillModel(scene), marsh: reedModel(scene) };
	const decorScale = { pine: [0.9, 1.5], oak: [0.9, 1.4], jungle: [0.9, 1.4], mountain: [0.6, 1.2], hill: [0.6, 1.1], marsh: [0.9, 1.3] };
	let decorCount = 0;
	for (const k in decorModels) {
		const src = decorModels[k];
		src.parent = gDecor;
		src.material = propMat;
		src.isPickable = false;
		const pts = DATA.scatter[k] || [];
		pts.forEach((pt, i) => {
			const node = i === 0 ? src : tag(src.createInstance(src.name + " " + i));
			node.parent = gDecor;
			node.isPickable = false;
			const [a, b] = decorScale[k];
			const sc = a + rand() * (b - a);
			node.position.set(X(pt[0]) + (rand() - 0.5) * 40, 12, Z(pt[1]) + (rand() - 0.5) * 40);
			node.scaling.set(sc, sc * (0.85 + rand() * 0.3), sc);
			node.rotation.y = rand() * Math.PI * 2;
			decorCount++;
		});
		if (!pts.length) src.position.y = -20000;
	}

	// ---- runtime templates (armies & markers), parked below the map ----
	DATA.realms.forEach((r) => {
		const a = armyModel(scene, "Army_" + r.id, r.color);
		a.parent = gTpl;
		a.material = propMat;
		a.isPickable = false;
		a.metadata = { realm: r.id };
	});
	{
		const ring = tag(MeshBuilder.CreateTorus("SelectionRing", { diameter: 120, thickness: 7, tessellation: 40 }, scene));
		paint(ring, c4("#ffd76a"));
		ring.parent = gTpl;
		ring.material = markerMat;
		ring.isPickable = false;

		const dot = tag(MeshBuilder.CreateCylinder("PathMarker", { diameter: 26, height: 4, tessellation: 16 }, scene));
		paint(dot, c4("#ffe9a6"));
		dot.parent = gTpl;
		dot.material = markerMat;
		dot.isPickable = false;

		const sw = [];
		sw.push(part(scene, "Box", { width: 10, depth: 10, height: 120 }, "#d8d8d8", [0, 70, 0], [0, 0, 0.7]));
		sw.push(part(scene, "Box", { width: 10, depth: 10, height: 120 }, "#d8d8d8", [0, 70, 0], [0, 0, -0.7]));
		sw.push(part(scene, "Box", { width: 36, depth: 12, height: 8 }, "#8a5b2b", [-28, 36, 0], [0, 0, 0.7]));
		sw.push(part(scene, "Box", { width: 36, depth: 12, height: 8 }, "#8a5b2b", [28, 36, 0], [0, 0, -0.7]));
		sw.push(part(scene, "Cylinder", { diameter: 70, height: 4, tessellation: 24 }, "#c0392b", [0, 2, 0]));
		const battle = merge(scene, "BattleMarker", sw);
		battle.parent = gTpl;
		battle.material = markerMat;
		battle.isPickable = false;

		const sg = [];
		sg.push(part(scene, "Torus", { diameter: 140, thickness: 8, tessellation: 32 }, "#e67e22", [0, 6, 0]));
		for (let i = 0; i < 6; i++) {
			const a = (i / 6) * Math.PI * 2;
			sg.push(part(scene, "Cylinder", { diameterTop: 0, diameterBottom: 16, height: 40, tessellation: 6 }, "#5b3d25", [Math.cos(a) * 70, 20, Math.sin(a) * 70]));
		}
		const siege = merge(scene, "SiegeMarker", sg);
		siege.parent = gTpl;
		siege.material = markerMat;
		siege.isPickable = false;
	}

	// ---- camera ----
	let cam = scene.getCameraByName("StrategyCamera");
	if (!cam) {
		cam = tag(new UniversalCamera("StrategyCamera", new Vector3(0, 9000, -5200), scene));
	}
	cam.setTarget(new Vector3(0, 0, 0));
	cam.fov = 0.7;
	cam.minZ = 20;
	cam.maxZ = 300000;

	// ---- game root (the strategy-game script gets attached here) ----
	if (!scene.getTransformNodeByName("StrategyGame")) tag(new TransformNode("StrategyGame", scene));

	await editor.layout.graph.refresh();
	editor.layout.graph.setSelectedNode(map);
	return `Built ${DATA.provinces.length} provinces, ${DATA.borders.length} borders, ${DATA.roads.length} roads, ${DATA.lanes.length} lanes, ${DATA.settlements.length} settlements, ${decorCount} decor props, ${DATA.realms.length} army templates. Map material id: ${mapMat.id}`;
}
