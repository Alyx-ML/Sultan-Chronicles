import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DitheredTileFadeMaterialPlugin } from "@babylonjs/core/Materials/ditheredTileFadeMaterialPlugin";

/** Milliseconds that something takes to appear or to go. */
const LONG = 450;

/**
 * Lets detail come and go gradually: a growing share of the pixels shows it. What takes the place of something else is
 * `coarse`: it gets just those pixels that the other one leaves free.
 */
export class Fades {
	private _shares = new Map<Mesh, number>();

	public show(mesh: Mesh, shown: boolean, dt: number, coarse = false): void {
		const before = this._shares.get(mesh);
		const share = before === undefined ? (shown ? 1 : 0) : Math.max(0, Math.min(1, before + (shown ? dt : -dt) / LONG));
		if (share === before) return;
		this._shares.set(mesh, share);
		if (mesh.isEnabled(false) !== share > 0) mesh.setEnabled(share > 0);
		// also when nothing fades yet, or every shader would be made again in the middle of the game
		if (mesh.material instanceof StandardMaterial) DitheredTileFadeMaterialPlugin.GetOrCreate(mesh.material).setFadeBounds(mesh, coarse ? 1 - share : 0, coarse ? 1 : share);
	}
}
