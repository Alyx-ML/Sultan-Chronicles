import { Scene } from "@babylonjs/core/scene";
import { Engine } from "@babylonjs/core/Engines/engine";
import { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { KhronosTextureContainer2 } from "@babylonjs/core/Misc/khronosTextureContainer2";

/**
 * Pictures that stay packed on the graphics card (KTX2), made by tools/textures/ktx.py. The decoder lies in public/ktx,
 * see tools/textures/decoder.sh, so that the game needs no other server.
 */
Object.assign(KhronosTextureContainer2.URLConfig, {
	jsDecoderModule: "/ktx/decoder.js",
	wasmUASTCToASTC: "/ktx/uastc_astc.wasm",
	wasmUASTCToBC7: "/ktx/uastc_bc7.wasm",
	wasmUASTCToRGBA_UNORM: "/ktx/uastc_rgba8_unorm_v2.wasm",
	wasmUASTCToRGBA_SRGB: "/ktx/uastc_rgba8_srgb_v2.wasm",
	wasmUASTCToR8_UNORM: "/ktx/uastc_r8_unorm.wasm",
	wasmUASTCToRG8_UNORM: "/ktx/uastc_rg8_unorm.wasm",
	jsMSCTranscoder: "/ktx/msc_basis_transcoder.js",
	wasmMSCTranscoder: "/ktx/msc_basis_transcoder.wasm",
	wasmZSTDDecoder: "/ktx/zstddec.wasm",
});

/** `file` without its ending, from public/. */
export function packed(file: string, scene: Scene): Texture {
	return new Texture(`${file}.ktx2`, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
}

/** Puts a file with several layers into an array of pictures, which Babylon's own loader cannot do yet. WebGL only. */
export async function fillLayers(target: RawTexture2DArray, file: string, scene: Scene): Promise<void> {
	const response = await fetch(`${file}.ktx2`);
	if (!response.ok) throw new Error(`${file}: ${response.status}`);
	const data = new Uint8Array(await response.arrayBuffer());
	const engine = scene.getEngine() as Engine;
	const picture = await new KhronosTextureContainer2(engine)._decodeAsync(data, undefined, true);
	const texture = target.getInternalTexture();
	if (scene.isDisposed || !texture) return;
	const gl = engine._gl;
	const { width, height, layerCount, mipmaps, transcodedFormat: format } = picture;
	const plain = (format as number) === gl.RGBA8;
	engine._bindTextureDirectly(gl.TEXTURE_2D_ARRAY, texture, true);
	engine._unpackFlipY(false);
	gl.texStorage3D(gl.TEXTURE_2D_ARRAY, mipmaps.length / layerCount!, format, width, height, layerCount!);
	mipmaps.forEach(({ data: bytes, width: w, height: h, layerIndex }, i) => {
		if (!bytes) return;
		const level = Math.floor(i / layerCount!);
		if (plain) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, layerIndex!, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
		else gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, layerIndex!, w, h, 1, format, bytes);
	});
	engine._bindTextureDirectly(gl.TEXTURE_2D_ARRAY, null);
	Object.assign(texture, { width, height, baseWidth: width, baseHeight: height });
}
