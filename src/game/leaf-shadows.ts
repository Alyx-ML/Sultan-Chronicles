import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore";
import { shadowMapPixelShader } from "@babylonjs/core/Shaders/shadowMap.fragment";
import { shadowMapVertexShader } from "@babylonjs/core/Shaders/shadowMap.vertex";

/** The shadows of trees lose their leaves with them. Only broad-leaved trees use the two pictures of leaves on the right of foliage.webp, see BROAD in foliage.ts. */

const NAME = "sultanLeafShadow";
const CUT = "#include<shadowMapFragment>";

/** `shed` tells how many leaves have fallen, 0..1. */
export function shedShadows(shadows: ShadowGenerator, shed: () => number): void {
	// the shaders of WebGPU are written in another language
	if (shadows.getLight().getScene().getEngine().isWebGPU || !shadowMapPixelShader.shader.includes(CUT)) return;
	ShaderStore.ShadersStore[`${NAME}VertexShader`] = shadowMapVertexShader.shader;
	ShaderStore.ShadersStore[`${NAME}PixelShader`] = `uniform float scShed;\n${shadowMapPixelShader.shader.replace(CUT, `
#if defined(ALPHATEXTURE) && defined(ALPHATESTVALUE)
{
	bool twig = vUV.x > 0.75 && vUV.y > 0.125 && vUV.y < 0.25;
	if (!twig && alphaFromAlphaTexture < 0.2) discard;
	if (vUV.x > 0.5 && vUV.y > 0.25 && vUV.y < 0.5) {
		vec2 leaf = floor(vUV * 170.0);
		if (fract(sin(dot(leaf, vec2(12.9898, 78.233))) * 43758.5453) < scShed) discard;
	}
}
#endif
${CUT}`)}`;
	// the define makes shadows that were drawn before take the new shader
	shadows.customShaderOptions = { shaderName: NAME, uniforms: ["scShed"], defines: ["#define SCSHED"] };
	shadows.onBeforeShadowMapRenderObservable.add((effect) => effect.setFloat("scShed", shed()));
}
