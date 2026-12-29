import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";

import { worldData } from "../data/world-data";
import { lift } from "./relief";
import { MAP_SCALE, type Province, type Simulation } from "./sim";
import { heading } from "./heading";

/** Well above the borders (17): the letters bend over the hills in larger steps than the land does. */
const NAME_Y = 34;
/** Camera heights between which the names fade in; closer than that the city tags take over. */
const FADE = [4200, 5600];

interface NamePlate {
	mesh: Mesh;
	/** The provinces it was drawn for. */
	key: string;
}

/** Each Sultan's name lettered across their land, bent along its shape the way an atlas does it. */
export class RealmNames {
	private _plates: (NamePlate | null)[] = [];
	private _font = "Georgia, serif";
	private _disposed = false;

	public constructor(private _scene: Scene, private _sim: Simulation) {
		if (typeof document === "undefined") return;
		const face = getComputedStyle(document.documentElement).getPropertyValue("--font-names").trim();
		if (face) this._font = `${face}, Georgia, serif`;
		// letters drawn before the web font arrives would keep the fallback face
		document.fonts?.ready.then(() => {
			if (this._disposed) return;
			this._plates.forEach((p) => p && (p.key = ""));
			this.refresh();
		});
	}

	/** Moves the names after land has changed hands. */
	public refresh(sim: Simulation = this._sim): void {
		this._sim = sim;
		for (const r of sim.realms) {
			const land = largestLand(sim.provinces, r.id);
			const key = `${r.land}:${land.map((p) => p.id).sort((a, b) => a - b).join(",")}`;
			const old = this._plates[r.id];
			if (old?.key === key) continue;
			old?.mesh.dispose(false, true);
			this._plates[r.id] = land.length ? { mesh: this._letter(sim.shortName(r.id).toUpperCase(), land), key } : null;
		}
	}

	/** `only` keeps a single realm's name, for the title screen. */
	public show(height: number, only = -1): void {
		const visibility = Math.max(0, Math.min(1, (height - FADE[0]) / (FADE[1] - FADE[0])));
		this._plates.forEach((p, realm) => {
			if (!p) return;
			const on = visibility > 0 && (only < 0 || only === realm);
			if (p.mesh.isEnabled() !== on) p.mesh.setEnabled(on);
			p.mesh.visibility = visibility;
			// seen from the other side the letters would stand on their heads
			const picture = (p.mesh.material as StandardMaterial).diffuseTexture as DynamicTexture;
			const over = Math.cos(p.mesh.rotation.y - heading.turn) < -0.05 ? Math.PI : 0;
			if (picture.wAng !== over) picture.wAng = over;
		});
	}

	public dispose(): void {
		this._disposed = true;
		for (const p of this._plates) p?.mesh.dispose(false, true);
		this._plates = [];
	}

	private _letter(name: string, land: Province[]): Mesh {
		const { x, y, angle, length, breadth, bend } = shapeOf(land);
		const measure = document.createElement("canvas").getContext("2d")!;
		measure.font = `700 100px ${this._font}`;
		const natural = [...name].map((c) => measure.measureText(c).width / 100);
		const sum = natural.reduce((a, b) => a + b, 0);
		// as tall as the land allows, then spaced out to fill its length; small realms get a readable minimum
		const size = Math.max(34, Math.min(150, (length * 0.6) / sum, breadth * 0.33));
		const gap = name.length > 1 ? Math.max(size * 0.06, Math.min(size * 1.1, (length * 0.72 - sum * size) / (name.length - 1))) : 0;
		const width = sum * size + gap * (name.length - 1);
		const sag = Math.max(-0.16, Math.min(0.16, bend * width)) * width; // how far the middle leaves the straight line
		const w = width + size, h = size * 1.7 + Math.abs(sag) * 1.2;

		const px = Math.min(3, 2048 / w);
		const texture = new DynamicTexture(`RealmName_${name}`, { width: Math.round(w * px), height: Math.round(h * px) }, this._scene, true);
		const ink = texture.getContext() as unknown as CanvasRenderingContext2D;
		ink.scale(px, px);
		ink.translate(w / 2, h / 2);
		ink.font = `700 ${size}px ${this._font}`;
		ink.textAlign = "center";
		ink.textBaseline = "middle";
		ink.lineJoin = "round";
		let at = -width / 2;
		[...name].forEach((c, i) => {
			const middle = at + (natural[i] * size) / 2, t = (2 * middle) / width;
			ink.save();
			ink.translate(middle, sag * (0.5 - t * t));
			ink.rotate(Math.atan((-4 * sag * t) / width));
			ink.strokeStyle = "rgba(24, 9, 11, 0.32)";
			ink.lineWidth = size * 0.09;
			ink.strokeText(c, 0, 0);
			ink.fillStyle = "rgba(250, 236, 204, 0.78)";
			ink.fillText(c, 0, 0);
			ink.restore();
			at += natural[i] * size + gap;
		});
		texture.update(true);
		texture.hasAlpha = true;
		texture.anisotropicFilteringLevel = 8;

		const material = new StandardMaterial(`RealmName_${name}`, this._scene);
		material.disableLighting = true;
		material.emissiveColor = Color3.White();
		material.diffuseTexture = texture;
		material.opacityTexture = texture;
		material.disableDepthWrite = true;
		material.backFaceCulling = false;

		const mesh = CreateGround(`RealmName_${name}`, { width: w * MAP_SCALE, height: h * MAP_SCALE, subdivisionsX: Math.ceil((w * MAP_SCALE) / 70), subdivisionsY: Math.ceil((h * MAP_SCALE) / 70), updatable: true }, this._scene);
		mesh.material = material;
		mesh.isPickable = false;
		mesh.alphaIndex = 999;
		mesh.position.set((x - worldData.width / 2) * MAP_SCALE, NAME_Y, (worldData.height / 2 - y) * MAP_SCALE);
		mesh.rotation.y = angle;
		lift(mesh);
		return mesh;
	}
}

/** The realm's largest stretch of connected land. */
export function largestLand(provinces: Province[], realm: number): Province[] {
	const left = new Set(provinces.filter((p) => p.owner === realm).map((p) => p.id));
	let best: Province[] = [], most = 0;
	for (const first of left) {
		left.delete(first);
		const land = [provinces[first]];
		for (const p of land) for (const n of p.data.n) if (left.delete(n)) land.push(provinces[n]);
		const size = land.reduce((s, p) => s + p.data.area, 0);
		if (size > most) [best, most] = [land, size];
	}
	return best;
}

/** The province closest to the middle of a realm's largest stretch of land. */
export function middleOf(provinces: Province[], realm: number): Province | null {
	const land = largestLand(provinces, realm);
	if (!land.length) return null;
	const { x, y } = shapeOf(land);
	return land.reduce((best, p) => (Math.hypot(p.data.x - x, p.data.y - y) < Math.hypot(best.data.x - x, best.data.y - y) ? p : best));
}

/** Middle, direction, size and curvature of a stretch of land, in atlas pixels. */
function shapeOf(land: Province[]) {
	const area = land.reduce((s, p) => s + p.data.area, 0);
	const mean = (f: (p: Province) => number) => land.reduce((s, p) => s + f(p) * p.data.area, 0) / area;
	const x = mean((p) => p.data.x), y = mean((p) => p.data.y);
	const xx = mean((p) => (p.data.x - x) ** 2 + p.data.area / 12), yy = mean((p) => (p.data.y - y) ** 2 + p.data.area / 12);
	const xy = mean((p) => (p.data.x - x) * (p.data.y - y));
	// along the longer axis, but never so steep that the name is hard to read
	const angle = Math.max(-0.7, Math.min(0.7, 0.5 * Math.atan2(2 * xy, xx - yy)));
	const cos = Math.cos(angle), sin = Math.sin(angle);
	const along = (p: Province) => (p.data.x - x) * cos + (p.data.y - y) * sin;
	const across = (p: Province) => (p.data.y - y) * cos - (p.data.x - x) * sin;
	const reach = (f: (p: Province) => number) => Math.max(...land.map((p) => f(p) + Math.sqrt(p.data.area) / 2)) - Math.min(...land.map((p) => f(p) - Math.sqrt(p.data.area) / 2));
	const m2 = mean((p) => along(p) ** 2) || 1;
	const m4 = mean((p) => (along(p) ** 2 - m2) ** 2);
	// least squares of the land's middle line against the square of the way along it
	const curve = land.length > 3 && m4 ? mean((p) => (along(p) ** 2 - m2) * across(p)) / m4 : 0;
	return { x, y, angle, length: reach(along), breadth: Math.sqrt(12 * mean((p) => across(p) ** 2 + p.data.area / 12)), bend: -curve / 4 };
}
