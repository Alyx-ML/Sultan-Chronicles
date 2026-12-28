import "@babylonjs/core/Engines/Extensions/engine.dynamicTexture";

import { Scene } from "@babylonjs/core/scene";
import { isScenery } from "./kit";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";

const WIDTH = 2048;

/**
 * Ambient occlusion of the scenery, worked out once at the start because nothing that casts it ever moves.
 * Returns a map of the ground, light where the sky is blocked, for the sheet over the map to darken.
 */
export function bakeGroundShade(scene: Scene, halfW: number, halfH: number): DynamicTexture {
	const height = Math.round((WIDTH * halfH) / halfW);
	const texture = new DynamicTexture("ContactShade", { width: WIDTH, height }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
	texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
	const context = texture.getContext() as CanvasRenderingContext2D;
	context.fillStyle = "#000";
	context.fillRect(0, 0, WIDTH, height);
	const scale = WIDTH / (halfW * 2);

	for (const mesh of scene.meshes) {
		if (!isScenery(mesh.material) || !mesh.isEnabled() || !mesh.isVisible) continue;
		if (mesh.parent?.name !== "Decor" && mesh.parent?.name !== "Settlements") continue;
		mesh.computeWorldMatrix(true);
		const { centerWorld: center, extendSizeWorld: size } = mesh.getBoundingInfo().boundingBox;
		const spread = size.y * 0.55; // tall things block the sky further out
		const reach = Math.max(size.x, size.z) + spread;
		const foot = Math.max(size.x, size.z) / reach;
		const strength = Math.min(0.75, 0.3 + size.y / 400);

		context.save();
		context.translate((center.x + halfW) * scale, (halfH - center.z) * scale);
		context.scale(((size.x + spread) * scale) / 100, ((size.z + spread) * scale) / 100);
		const fade = context.createRadialGradient(0, 0, 0, 0, 0, 100);
		fade.addColorStop(0, `rgba(255,255,255,${strength})`);
		fade.addColorStop(foot * 0.75, `rgba(255,255,255,${strength * 0.85})`);
		fade.addColorStop(foot + (1 - foot) * 0.45, `rgba(255,255,255,${strength * 0.25})`);
		fade.addColorStop(1, "rgba(255,255,255,0)");
		context.fillStyle = fade;
		context.fillRect(-100, -100, 200, 200);
		context.restore();
	}
	texture.update(true);
	return texture;
}

/** Darkens the models towards their feet, where the ground and their neighbours block the sky. Armies get this too. */
export function shadeModels(scene: Scene): void {
	const done = new Set<number>();
	for (const mesh of scene.meshes) {
		const geometry = mesh.geometry;
		if (mesh.material?.name !== "SC_Props" || !geometry || done.has(geometry.uniqueId)) continue;
		done.add(geometry.uniqueId);
		const positions = geometry.getVerticesData(VertexBuffer.PositionKind);
		if (!positions) continue;
		const colors = geometry.getVerticesData(VertexBuffer.ColorKind, true, true) ?? new Float32Array((positions.length / 3) * 4).fill(1);
		let low = Infinity;
		let high = -Infinity;
		for (let i = 1; i < positions.length; i += 3) {
			low = Math.min(low, positions[i]);
			high = Math.max(high, positions[i]);
		}
		for (let i = 0; i < positions.length / 3; i++) {
			const rise = Math.min(1, (positions[i * 3 + 1] - low) / Math.max(1, (high - low) * 0.6));
			const open = 0.68 + 0.32 * rise * (2 - rise);
			for (let k = 0; k < 3; k++) colors[i * 4 + k] *= open;
		}
		geometry.setVerticesData(VertexBuffer.ColorKind, colors, false, 4);
	}
}
