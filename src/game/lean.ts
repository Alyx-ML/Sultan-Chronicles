import { forgetLists } from "./lists";
import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import { CascadedShadowGenerator } from "@babylonjs/core/Lights/Shadows/cascadedShadowGenerator";

/** Models whose points the game reads again: armies change their colours. */
const READ_AGAIN = /^Army/;
/** Large models that nobody reads or picks. */
const UNREAD = /^(Meadow|Mountains_|Hedges |Countryside$|SeaSheet$|MapTerrain$)/;
/** Armies and provinces are found under the pointer by their points alone. */
const PICKED = /^(Army_|ArmyColumn_|Province_)/;

/**
 * Frees what is only needed while the map is built. The graphics card has its own copy of every model, so the ones nobody
 * reads again can go; the others are kept as packed numbers, which take half the room of a list. To be called when
 * everything stands on the map. After this a lost graphics context cannot be repaired, see page.tsx.
 */
export function slim(scene: Scene): void {
	forgetLists();
	for (const geometry of scene.geometries) {
		const users = geometry.meshes;
		if (users.length && users.every((m) => m instanceof Mesh && !m.instances.length && (UNREAD.test(m.name) || (m.hasThinInstances && !m.isPickable && !READ_AGAIN.test(m.name))))) {
			geometry.clearCachedData();
			continue;
		}
		const picked = users.length && users.every((m) => PICKED.test(m.name));
		for (const kind of geometry.getVerticesDataKinds()) {
			const buffer = geometry.getVertexBuffer(kind)?._buffer as unknown as { _data: unknown } | undefined;
			if (buffer && picked && (kind === VertexBuffer.NormalKind || kind === VertexBuffer.UVKind)) buffer._data = null;
			else if (buffer && Array.isArray(buffer._data)) buffer._data = new Float32Array(buffer._data as number[]);
		}
		const inner = geometry as unknown as { _indices: unknown };
		if (Array.isArray(inner._indices)) inner._indices = new Uint32Array(inner._indices as number[]);
	}

	// the loader makes the shadows of the sun twice and forgets the first ones
	const used = new Set<unknown>();
	for (const light of scene.lights) {
		for (const generator of light.getShadowGenerators()?.values() ?? []) {
			used.add(generator.getShadowMap());
			if (!(generator instanceof CascadedShadowGenerator) || generator.autoCalcDepthBounds) continue;
			// what measured the depth of the view, see Atmosphere
			const inner = generator as unknown as { _depthReducer: { dispose(): void } | null };
			inner._depthReducer?.dispose();
			inner._depthReducer = null;
		}
	}
	for (const texture of [...scene.textures]) if (texture instanceof RenderTargetTexture && texture.name.endsWith("_CSMShadowMap") && !used.has(texture)) texture.dispose();
}
