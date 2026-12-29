import { Material } from "@babylonjs/core/Materials/material";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";

import { CLOUDS } from "./air";
import { cloudSun } from "./sun";

/** Helmets, breastplates and blades glint in the sun, and cloth has a soft edge of light. Steel is known by its cool grey. */
export class ShinePlugin extends MaterialPluginBase {
	public constructor(material: Material) {
		super(material, "Shine", 205);
		this._enable(true);
	}

	public override getClassName(): string {
		return "ShinePlugin";
	}

	public override isCompatible(language: ShaderLanguage): boolean {
		return language === 0; // GLSL: a const enum, which isolatedModules cannot import
	}

	public override getUniforms() {
		return { ubo: [{ name: "scSun", size: 4, type: "vec4" }], fragment: "uniform vec4 scSun;" };
	}

	public override bindForSubMesh(buffer: UniformBuffer): void {
		buffer.updateVector4("scSun", cloudSun);
	}

	public override getCustomCode(shader: string): { [point: string]: string } | null {
		if (shader === "vertex") return null;
		return {
			CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
#ifdef DIFFUSE
{
	vec3 look = texture2D(diffuseSampler, vDiffuseUV).rgb;
	vec3 hue = look / max(max(look.r, look.g), max(look.b, 0.02));
	float steel = smoothstep(0.985, 1.0, hue.b) * smoothstep(0.86, 0.93, hue.r) * (1.0 - smoothstep(0.982, 0.998, hue.r)) * smoothstep(0.14, 0.4, look.g);
	vec3 toSun = normalize(vec3(scSun.x, ${CLOUDS.toFixed(1)}, scSun.y));
	float gleam = max(dot(normalW, normalize(toSun + viewDirectionW)), 0.0);
	float rim = 1.0 - max(dot(normalW, viewDirectionW), 0.0);
	// polished steel mirrors the sky above and the dark ground below
	color.rgb = mix(color.rgb, color.rgb * mix(0.55, 1.35, smoothstep(-0.2, 0.7, reflect(-viewDirectionW, normalW).y)), steel * 0.8);
	color.rgb += steel * scSun.z * vec3(1.0, 0.95, 0.84) * (pow(gleam, 24.0) * 0.8 + pow(gleam, 160.0) * 3.2);
	color.rgb += (1.0 - steel) * color.rgb * rim * rim * rim * 0.35;
}
#endif`,
		};
	}
}
