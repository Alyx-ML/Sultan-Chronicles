import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";

/** Heights the map is looked at from behind the loading screen: down in the grass, and where trees, towns and their shadows fill the view. */
const HEIGHTS = [300, 3500];
/** Frames in which everything is drawn from each height. */
const FRAMES = 3;
/** Time for a frame's share of the work, in milliseconds, and when the game starts with whatever is there. */
const SHARE = 30, ENOUGH = 12000;

/**
 * Gets everything on the map ready behind the loading screen. The browser prepares a material when it is first drawn, and
 * most things are first drawn when the player zooms in: without this they would appear one after another.
 */
export class WarmUp {
	private _waiting: Mesh[];
	private _all: number;
	private _next = 0;
	private _stage = 0;
	private _drawn = 0;
	private _begun = performance.now();

	/** To be made when everything stands on the map. */
	public constructor(private _scene: Scene) {
		this._waiting = _scene.meshes.filter((m): m is Mesh => m instanceof Mesh && !!m.material && m.isVisible && !!m.subMeshes?.length);
		this._all = Math.max(1, this._waiting.length);
	}

	/** Where the camera should be. */
	public get height(): number {
		return HEIGHTS[Math.min(this._stage, HEIGHTS.length - 1)];
	}

	/** 0..1 */
	public get progress(): number {
		return 0.9 * (1 - this._waiting.length / this._all) + 0.1 * (this._stage / HEIGHTS.length);
	}

	/** Called every frame when everything has decided whether it shows. True when all is done. */
	public step(): boolean {
		if (performance.now() - this._begun > ENOUGH) {
			console.warn(`WarmUp: started without waiting for ${this._waiting.slice(0, 8).map((m) => m.name).join(", ") || "all shaders"}`);
			return true;
		}
		if (this._waiting.length) {
			this._prepare();
			return false;
		}
		if (this._drawn < FRAMES) {
			this._drawn++;
			this._showAll();
			return false;
		}
		// shadows and mirror images have shaders of their own, which are asked for while drawing
		if (!this._scene.getEngine().areAllEffectsReady()) return false;
		this._drawn = 0;
		return ++this._stage >= HEIGHTS.length;
	}

	/** Asks for the shaders and pictures of as many models as fit in a frame; the browser makes them side by side. */
	private _prepare(): void {
		const until = performance.now() + SHARE;
		for (let n = this._waiting.length; n > 0 && this._waiting.length && performance.now() < until; n--) {
			this._next %= this._waiting.length;
			const mesh = this._waiting[this._next];
			let ready = mesh.isDisposed();
			try {
				ready ||= mesh.isReady(true);
			} catch {
				ready = true; // it is not needed yet, and will be made when it is
			}
			if (ready) this._waiting.splice(this._next, 1);
			else this._next++;
		}
	}

	/** Draws what is hidden or out of view for one frame: graphics cards finish their part of the work only then. */
	private _showAll(): void {
		const hidden: AbstractMesh[] = [], outside: AbstractMesh[] = [];
		for (const mesh of this._scene.meshes) {
			// shaders of our own may still wait for their numbers
			if (!(mesh instanceof Mesh) || !mesh.material || mesh.material instanceof ShaderMaterial || !mesh.isVisible) continue;
			if (!mesh.isEnabled(false)) {
				mesh.setEnabled(true);
				hidden.push(mesh);
			}
			if (!mesh.alwaysSelectAsActiveMesh) {
				mesh.alwaysSelectAsActiveMesh = true;
				outside.push(mesh);
			}
		}
		this._scene.onAfterRenderObservable.addOnce(() => {
			for (const mesh of hidden) mesh.setEnabled(false);
			for (const mesh of outside) mesh.alwaysSelectAsActiveMesh = false;
		});
	}
}
