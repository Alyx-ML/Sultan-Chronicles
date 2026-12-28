import { Material } from "@babylonjs/core/Materials/material";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";

/** Where the ensigns of the ships begin: kept in the mark of their points, see Sculpt.mark. */
const REACH = 80;
export const flown = (z: number) => 0.05 + (0.9 * (z + REACH)) / (2 * REACH);

/**
 * Cloth that waves in the wind: folds run from the pole to the loose end and grow on the way. `long` is the length of a
 * flag that flies along x from its pole at 0. Without it the material belongs to ships, whose flags fly along z from where `flown` says.
 */
export class WindPlugin extends MaterialPluginBase {
	public time = 0;

	public constructor(material: Material, private _long = 0) {
		super(material, "Wind", 205);
		this._enable(true);
	}

	public override getClassName(): string {
		return "WindPlugin";
	}

	public override isCompatible(language: ShaderLanguage): boolean {
		return language === 0; // GLSL, see seasons.ts
	}

	public override getUniforms() {
		return { ubo: [{ name: "scWind", size: 1, type: "float" }], vertex: "uniform float scWind;" };
	}

	public override bindForSubMesh(buffer: UniformBuffer): void {
		buffer.updateFloat("scWind", this.time);
	}

	public override getCustomCode(shader: string): { [point: string]: string } | null {
		if (shader !== "vertex") {
			return {
				CUSTOM_FRAGMENT_DEFINITIONS: "varying float vScFold;",
				CUSTOM_FRAGMENT_UPDATE_DIFFUSE: "baseColor.rgb *= vScFold;",
			};
		}
		const free = this._long;
		// t: 0 at the pole, 1 at the loose end; way: how far along the cloth, in units of a flag 25 long
		const cloth = free
			? `float t = clamp(positionUpdated.x / ${free.toFixed(1)}, 0.0, 1.0); float way = t * 25.0; float size = ${(free / 25).toFixed(3)};`
			: `
#ifdef VERTEXCOLOR
	float from = (color.a - 0.05) / 0.9 * ${(REACH * 2).toFixed(1)} - ${REACH.toFixed(1)};
	float t = color.a < 0.99 ? clamp((positionUpdated.z - from) / 14.0, 0.0, 1.3) : 0.0;
#else
	float t = 0.0;
#endif
	float way = t * 25.0; float size = 0.55;`;
		return {
			CUSTOM_VERTEX_DEFINITIONS: "varying float vScFold;",
			CUSTOM_VERTEX_UPDATE_POSITION: `
vScFold = 1.0;
{
	${cloth}
	if (t > 0.0) {
		float own = 0.0;
#ifdef INSTANCES
		own = fract(sin(dot(world3.xz, vec2(0.129898, 0.78233))) * 437.5853) * 6.283;
#endif
		// gusts lift the cloth, lulls let it droop
		float gust = 0.72 + 0.28 * sin(scWind * 0.62 + own) + 0.14 * sin(scWind * 1.7 + own * 2.0);
		float a = way * 0.36 - scWind * 6.2 + own;
		float b = way * 0.71 - scWind * 9.7 + own * 1.7 + positionUpdated.y * 0.10;
		float grown = smoothstep(0.0, 0.45, t) * (0.55 + 0.45 * t) * gust;
		float fold = (sin(a) * 2.3 + sin(b) * 0.75) * grown * size;
		float slope = (cos(a) * 0.83 + cos(b) * 0.53) * grown;
		positionUpdated.y += (sin(way * 0.20 - scWind * 3.9 + own) * 1.1 * t - (1.0 - gust) * 7.0 * t * t) * size;
		${free ? "positionUpdated.z += fold; positionUpdated.x -= abs(fold) * 0.22 * t;" : "positionUpdated.x += fold; positionUpdated.z -= abs(fold) * 0.22 * t;"}
		vScFold = 1.0 + 0.36 * clamp(slope, -1.3, 1.0);
	}
}`,
		};
	}
}
