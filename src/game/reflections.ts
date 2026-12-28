import { Scene } from "@babylonjs/core/scene";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Plane } from "@babylonjs/core/Maths/math.plane";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { isScenery } from "./kit";
import { Vector2 } from "@babylonjs/core/Maths/math.vector";

/** Share of the picture's width and height the mirror image is drawn at; the waves blur it anyway. */
const SHARPNESS = 0.5;
/** Camera heights between which the mirror image fades away: from high up nobody could make it out. */
const FULL = 5000;
const GONE = 7000;
/** Scenery further inland than this, in atlas pixels, never shows in the water. */
const INLAND = 14;

/** A small mirror image of the ships, gulls, ports and trees by the water, for the sea to show. Drawn only close up. */
export class Reflections {
	public readonly texture: MirrorTexture;
	private _on = false;
	private _wanted = true;

	public constructor(private _scene: Scene, water: number, coast: Texture, half: Vector2) {
		const mirror = new MirrorTexture("SeaMirror", this._fit(), _scene, false);
		mirror.mirrorPlane = new Plane(0, -1, 0, water);
		mirror.clearColor = new Color4(0, 0, 0, 0);
		mirror.wrapU = mirror.wrapV = Texture.CLAMP_ADDRESSMODE;
		mirror.renderList = _scene.meshes.filter((m) => /^Traffic(Galleons|Xebecs|Gull)/.test(m.name));
		this.texture = mirror;
		if (coast.isReady()) void this._addScenery(coast, half);
		else coast.onLoadObservable.addOnce(() => void this._addScenery(coast, half));
	}

	/** Slow computers go without. */
	public set wanted(wanted: boolean) {
		this._wanted = wanted;
	}

	/** Draws the mirror image only while it can be seen. Returns how strongly to show it. */
	public update(height: number): number {
		const strength = this._wanted ? Math.max(0, Math.min(1, (GONE - height) / (GONE - FULL))) : 0;
		if (strength > 0) {
			const size = this._fit();
			const now = this.texture.getSize();
			if (size.width !== now.width || size.height !== now.height) this.texture.resize(size);
		}
		if (strength > 0 !== this._on) {
			this._on = strength > 0;
			const targets = this._scene.customRenderTargets;
			if (this._on) targets.push(this.texture);
			else targets.splice(targets.indexOf(this.texture), 1);
		}
		return strength;
	}

	public dispose(): void {
		const at = this._scene.customRenderTargets.indexOf(this.texture);
		if (at >= 0) this._scene.customRenderTargets.splice(at, 1);
		this.texture.dispose();
	}

	private _fit(): { width: number; height: number } {
		const engine = this._scene.getEngine();
		return { width: Math.max(64, Math.round(engine.getRenderWidth() * SHARPNESS)), height: Math.max(64, Math.round(engine.getRenderHeight() * SHARPNESS)) };
	}

	/** The coast texture holds the distance to the shore, 128 at the shore itself and two steps to an atlas pixel. */
	private async _addScenery(coast: Texture, half: Vector2): Promise<void> {
		const pixels = (await coast.readPixels()) as Uint8Array | null;
		if (!pixels || !this.texture.renderList) return;
		const { width, height } = coast.getSize();
		const byWater = (mesh: AbstractMesh) => {
			const { x, z } = mesh.getAbsolutePosition();
			const column = Math.max(0, Math.min(width - 1, Math.floor((x / half.x / 2 + 0.5) * width)));
			const row = Math.max(0, Math.min(height - 1, Math.floor((z / half.y / 2 + 0.5) * height)));
			return pixels[(row * width + column) * 4] > 128 - INLAND * 2;
		};
		for (const mesh of this._scene.meshes) {
			const parent = mesh.parent?.name;
			if ((parent === "Decor" || parent === "Settlements") && mesh.isVisible && isScenery(mesh.material) && byWater(mesh)) this.texture.renderList.push(mesh);
		}
	}
}
