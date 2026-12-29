import { Material } from "@babylonjs/core/Materials/material";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Vector2, Vector4 } from "@babylonjs/core/Maths/math.vector";

import { dateOf } from "./sim";
import { cloudSun } from "./sun";

/** 0 before a, 1 from b to c, 0 again after d; days of the year, which may run past 365 into the next. */
function span(day: number, a: number, b: number, c: number, d: number): number {
	const at = day < a ? day + 365 : day;
	const t = Math.max(0, Math.min(1, (at - a) / (b - a), (d - at) / (d - c)));
	return t * t * (3 - 2 * t);
}

export type Season = "spring" | "summer" | "autumn" | "winter";

/** Month and day on which each season begins: the equinoxes and solstices. */
const BEGINS: [Season, number, number][] = [["spring", 2, 21], ["summer", 5, 21], ["autumn", 8, 23], ["winter", 11, 21]];

/** The season by the calendar, about three months each, with its day and how many it has. */
export function seasonAt(day: number): { name: Season; day: number; days: number } {
	const now = dateOf(Math.floor(day)).getTime(), year = new Date(now).getUTCFullYear();
	const starts = [year - 1, year, year + 1].flatMap((y) => BEGINS.map(([name, month, date]) => ({ name, at: Date.UTC(y, month, date) })));
	const next = starts.findIndex((s) => s.at > now), { name, at } = starts[next - 1];
	return { name, day: Math.round((now - at) / 86400000) + 1, days: Math.round((starts[next].at - at) / 86400000) };
}

/** How much of each season lies over the map on a day of the game: spring, summer, autumn, winter (0..1). Each fades into the next over about four weeks. */
export function seasonOf(day: number, out: Vector4): Vector4 {
	const date = dateOf(Math.floor(day));
	const of = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000 + (day % 1);
	return out.set(span(of, 66, 94, 157, 185), span(of, 157, 185, 250, 278), span(of, 250, 278, 341, 369), span(of, 341, 369, 430, 458));
}

/** How many of the wild plants have withered, 0..1, for the winter part of seasonOf. */
export const withered = (winter: number): number => Math.max(0, Math.min(1, winter * 1.5 - 0.15));

/** How many leaves the trees and hedges have shed, 0..1: some in late autumn, the rest as winter comes. */
export const shed = (season: Vector4): number => {
	const late = Math.max(0, Math.min(1, (season.z - 0.75) / 0.25));
	return Math.max(Math.min(1, season.w * 1.9), late * late * (3 - 2 * late) * 0.3);
};

/** What the sheet over the map and the models standing on it have in common. Needs scTime, scSeason, scHalf and scClimate. */
export const WEATHER_GLSL = `
float scHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float scNoise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(scHash(i), scHash(i + vec2(1.0, 0.0)), f.x), mix(scHash(i + vec2(0.0, 1.0)), scHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// the clouds drifting by, 0..1
float scClouds(vec2 p, float soft) {
	vec2 q = p / 2300.0 + scTime * vec2(-0.026, -0.011);
	float c = scNoise(q) * 0.55 + scNoise(q * 2.1 + 7.3 + scTime * 0.006) * 0.3 + scNoise(q * 4.7 + 3.1) * 0.15;
	return smoothstep(0.5 - soft, 0.72 + soft, c);
}
// how wet the rain or the thaw has left a place, 0..1
float scWet(vec2 p) {
	return texture2D(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).a;
}
// the grey sky that wet things show
vec3 scSky(vec2 p) {
	return mix(vec3(0.46, 0.56, 0.66), vec3(0.66, 0.71, 0.75), scClouds(p + 900.0, 0.0));
}
// how far snow covers a place, 0..1; thin snow lies in patches. See climate.ts
float scSnow(vec2 p) {
	float deep = texture2D(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).b;
	if (deep <= 0.004) return 0.0;
	float patchy = scNoise(p / 420.0) * 0.6 + scNoise(p / 130.0) * 0.4;
	return smoothstep(0.0, 0.4, deep * 1.5 - patchy * 0.75);
}
`;

/** The shadows of those clouds, which fall away from the sun. Goes after WEATHER_GLSL and needs scSun, see cloudSun. */
export const CLOUD_GLSL = `
float scCloud(vec2 p) {
	return scSun.z <= 0.0 ? 0.0 : scClouds(p + scSun.xy, scSun.w) * scSun.z;
}
`;

/** Clouds, snow and autumn leaves on the scenery. */
export class SeasonPlugin extends MaterialPluginBase {
	public time = 0;
	public readonly season = new Vector4(0, 0, 0, 0);

	/** `_keyed` is for leaves cut out of grey pictures, whose kind is told by the colour of the model alone. `_wild`: 1 for plants that are gone in winter, 2 for what stands there instead. */
	public constructor(material: Material, private _climate: BaseTexture, private _half: Vector2, private _keyed = false, private _wild = 0) {
		super(material, "Season", 200, { SCKEYED: false, SCWILD: 0 });
		this._enable(true);
	}

	public override getClassName(): string {
		return "SeasonPlugin";
	}

	public override isCompatible(language: ShaderLanguage): boolean {
		return language === 0; // GLSL: a const enum, which isolatedModules cannot import
	}

	public override prepareDefines(defines: MaterialDefines): void {
		defines.SCKEYED = this._keyed;
		defines.SCWILD = this._wild;
	}

	public override getSamplers(samplers: string[]): void {
		samplers.push("scClimate");
	}

	public override getUniforms() {
		return {
			ubo: [
				{ name: "scSeason", size: 4, type: "vec4" },
				{ name: "scSun", size: 4, type: "vec4" },
				{ name: "scHalf", size: 2, type: "vec2" },
				{ name: "scTime", size: 1, type: "float" },
			],
			fragment: "uniform vec4 scSeason;\nuniform vec4 scSun;\nuniform vec2 scHalf;\nuniform float scTime;",
		};
	}

	public override bindForSubMesh(buffer: UniformBuffer): void {
		buffer.updateVector4("scSeason", this.season);
		buffer.updateVector4("scSun", cloudSun);
		buffer.updateFloat2("scHalf", this._half.x, this._half.y);
		buffer.updateFloat("scTime", this.time);
		buffer.setTexture("scClimate", this._climate);
	}

	public override getCustomCode(shader: string): { [point: string]: string } | null {
		if (shader === "vertex") {
			return {
				CUSTOM_VERTEX_DEFINITIONS: "varying float vScPick;",
				// one number for the whole model, from the place it stands on
				CUSTOM_VERTEX_MAIN_END: "vScPick = fract(sin(dot(floor(finalWorld[3].xz), vec2(12.9898, 78.233))) * 43758.5453);",
			};
		}
		return {
			CUSTOM_FRAGMENT_DEFINITIONS: `uniform sampler2D scClimate;\nvarying float vScPick;\n${WEATHER_GLSL}${CLOUD_GLSL}`,
			CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
	vec3 key = baseColor.rgb;
#if defined(SCKEYED) && defined(VERTEXCOLOR) && defined(DIFFUSE)
	key = vColor.rgb;
#endif
	vec3 hue = key / max(max(key.r, key.g), max(key.b, 0.001));
	float light = max(baseColor.r, baseColor.g);
	// oak leaves are told apart by their colour: pines and palms are greener, grass is yellower
	float leaf = step(0.999, hue.g) * step(0.68, hue.r) * step(hue.r, 0.82);
	float grass = step(0.999, hue.g) * step(0.86, hue.r);
	// fruit trees have a green of their own, see BLOSSOM in town-models.ts: white and pink in spring
	float fruit = step(0.999, hue.g) * step(0.61, hue.r) * step(hue.r, 0.672);
	float pick = vScPick;
	float twig = 0.0;
#if defined(SCWILD) && SCWILD > 0
	// one plant after another withers, and comes back in spring
	float gone = step(pick, clamp(scSeason.w * 1.5 - 0.15, 0.0, 1.0));
	if ((SCWILD == 1) == (gone > 0.5)) discard;
#endif
#if defined(SCKEYED) && defined(VERTEXCOLOR) && defined(DIFFUSE)
	{
		// smaller copies of the picture are blurred: without this, leaves would vanish from afar
		vec2 texel = vDiffuseUV * 2048.0;
		vec2 tx = dFdx(texel), ty = dFdy(texel);
		float level = max(0.0, 0.5 * log2(max(dot(tx, tx), dot(ty, ty))));
		// the bare boughs between the leaves have a place of their own on the sheet, see BOUGHS in foliage.ts
#if SCWILD == 0
		twig = step(0.75, vDiffuseUV.x) * step(0.125, vDiffuseUV.y) * step(vDiffuseUV.y, 0.25);
#endif
		// leaves fall in late autumn and come back in spring; shrubs keep some until they wither, see SCWILD
#if SCWILD == 1
		float most = 0.72;
#else
		float most = 1.0;
#endif
		float fallen = step(scHash(floor(vDiffuseUV * 170.0) + floor(pick * 64.0)), (leaf + fruit) * max(min(most, scSeason.w * 1.9), smoothstep(0.75, 1.0, scSeason.z) * 0.3));
#if SCWILD == 2
		if (baseColor.a < 0.15) discard;
#else
		if (twig > 0.5 ? baseColor.a < mix(0.36, 0.1, min(level / 4.0, 1.0)) : baseColor.a < 0.2 || baseColor.a * (1.0 + level * 0.3) * (1.0 - fallen) < 0.42) discard;
#endif
	}
#endif
	vec3 turned = pick < 0.4 ? vec3(1.25, 0.72, 0.16) : pick < 0.75 ? vec3(1.2, 0.48, 0.13) : vec3(0.95, 0.27, 0.13);
	baseColor.rgb = mix(baseColor.rgb, mix(vec3(1.0, 0.72, 0.80), vec3(1.0, 0.95, 0.96), step(0.4, pick)) * min(light * 1.9, 1.05), fruit * smoothstep(0.25, 0.8, scSeason.x) * 0.92);
	leaf += fruit * (1.0 - step(0.001, scSeason.x));
	baseColor.rgb = mix(baseColor.rgb, turned * light * 1.15, leaf * scSeason.z);
	baseColor.rgb = mix(baseColor.rgb, vec3(0.72, 0.58, 0.42) * light, leaf * scSeason.w * 0.8);
	baseColor.rgb = mix(baseColor.rgb, vec3(1.1, 0.8, 0.42) * light, grass * max(scSeason.z, scSeason.y * 0.6) * 0.6);
	baseColor.rgb = mix(baseColor.rgb, vec3(0.78, 1.12, 0.45) * light, (leaf + grass) * scSeason.x * 0.35);
#if !defined(SCKEYED)
	{
		// close up, stone, wood, plaster and thatch have a grain, pits and streaks where water has run down
		vec3 ax = dFdx(vPositionW), ay = dFdy(vPositionW);
		float near = 1.0 - smoothstep(0.45, 1.6, max(length(ax), length(ay)));
		if (near > 0.0) {
			vec3 side = abs(normalW);
			vec2 q = side.y > 0.6 ? vPositionW.xz : side.x > side.z ? vPositionW.zy : vPositionW.xy;
			float grain = scNoise(q / 0.8) * 0.45 + scNoise(q / 2.1 + 7.0) * 0.35 + scNoise(q / 5.5 + 3.0) * 0.2;
			float streak = scNoise(vec2(q.x / 2.4, q.y / 19.0 + 5.0)) * (1.0 - smoothstep(0.3, 0.7, side.y));
			baseColor.rgb *= 1.0 + near * ((grain - 0.5) * 0.42 - max(0.0, streak - 0.55) * 0.55);
			vec3 across = cross(ay, normalW), along = cross(normalW, ax);
			float area = dot(ax, across);
			vec3 tilt = -sign(area) * (dFdx(grain) * across + dFdy(grain) * along) * 0.9 * near / max(abs(area), 0.0001);
			normalW = normalize(normalW + tilt * min(1.0, 0.55 / max(length(tilt), 0.0001)));
		}
	}
#endif
	// rain darkens walls and leaves; roofs and stones shine at a flat angle
	float wet = scWet(vPositionW.xz);
	baseColor.rgb *= 1.0 - 0.34 * wet;
	float glance = 1.0 - max(dot(viewDirectionW, normalW), 0.0);
	baseColor.rgb += scSky(vPositionW.xz) * wet * max(normalW.y, 0.0) * (0.05 + 0.55 * glance * glance * glance);
	// the sun comes back from what is wet
	vec3 toSun = normalize(vec3(scSun.x, 620.0, scSun.y));
	baseColor.rgb += vec3(1.0, 0.94, 0.82) * wet * scSun.z * pow(max(dot(normalW, normalize(toSun + viewDirectionW)), 0.0), 42.0) * 0.6 * (1.0 - scCloud(vPositionW.xz));
	float snow = scSnow(vPositionW.xz) * smoothstep(0.05, 0.5, normalW.y);
#if defined(SCKEYED)
	// snow lies on twigs and needles in clumps, and the dark of the tree shows between them
	float clump = scNoise(vPositionW.xz / 4.5 + vPositionW.y / 6.0) * 0.6 + scNoise(vPositionW.xz / 1.7 - vPositionW.y / 2.3) * 0.4;
#if SCWILD == 2
	snow *= 0.55;
#endif
	snow *= 1.0 - 0.45 * twig;
	snow *= smoothstep(0.30, 0.62, clump * 0.75 + light * 0.55);
	baseColor.rgb = mix(baseColor.rgb, vec3(0.86, 0.91, 0.98) * clamp(0.62 + light * 0.9, 0.0, 1.05), snow * 0.84);
#else
	baseColor.rgb = mix(baseColor.rgb, vec3(0.9, 0.94, 1.0), snow * 0.88);
#endif
#if defined(SCWILD) && SCWILD != 1
	// thin twigs cover only a part of what is behind them
#if SCWILD == 2
	twig = 1.0;
#endif
	baseColor.rgb = mix(baseColor.rgb, mix(vec3(0.44, 0.39, 0.25), vec3(0.80, 0.85, 0.92), scSnow(vPositionW.xz)), twig * (1.0 - smoothstep(0.05, 0.48, baseColor.a)) * 0.65);
#endif
	baseColor.rgb *= 1.0 - scCloud(vPositionW.xz) * 0.4;
}`,
		};
	}
}
