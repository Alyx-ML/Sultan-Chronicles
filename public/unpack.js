/** Unpacks KTX2 pictures beside the page, with the Khronos decoder in public/ktx. */
"use strict";
importScripts("/ktx/decoder.js");

const K = KTX2DECODER;
K.LiteTranscoder_UASTC_ASTC.WasmModuleURL = "/ktx/uastc_astc.wasm";
K.LiteTranscoder_UASTC_BC7.WasmModuleURL = "/ktx/uastc_bc7.wasm";
K.LiteTranscoder_UASTC_RGBA_UNORM.WasmModuleURL = "/ktx/uastc_rgba8_unorm_v2.wasm";
K.LiteTranscoder_UASTC_RGBA_SRGB.WasmModuleURL = "/ktx/uastc_rgba8_srgb_v2.wasm";
K.LiteTranscoder_UASTC_R8_UNORM.WasmModuleURL = "/ktx/uastc_r8_unorm.wasm";
K.LiteTranscoder_UASTC_RG8_UNORM.WasmModuleURL = "/ktx/uastc_rg8_unorm.wasm";
K.MSCTranscoder.JSModuleURL = "/ktx/msc_basis_transcoder.js";
K.MSCTranscoder.WasmModuleURL = "/ktx/msc_basis_transcoder.wasm";
K.ZSTDDecoder.WasmModuleURL = "/ktx/zstddec.wasm";
// a card that only knows the older BC1 and BC3 gets the plain picture: packing it anew would take too long
K.KTX2Decoder.DefaultDecoderOptions = {
	transcodeFormatDecisionTree: {
		UASTC: { transcodeFormat: [3, 2], yes: { transcodeFormat: 8, engineFormat: 0x8058, roundToMultiple4: false } },
	},
};
const decoder = new K.KTX2Decoder();

onmessage = async ({ data: { bytes, caps } }) => {
	try {
		const picture = await decoder.decode(bytes, caps);
		postMessage({ picture }, picture.mipmaps.filter((m) => m.data).map((m) => m.data.buffer));
	} catch (error) {
		postMessage({ problem: String(error?.message ?? error) });
	}
};
