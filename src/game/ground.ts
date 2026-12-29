import "@babylonjs/core/Engines/Extensions/engine.rawTexture";

import { Scene } from "@babylonjs/core/scene";
import { Material } from "@babylonjs/core/Materials/material";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Vector2, Vector4 } from "@babylonjs/core/Maths/math.vector";

import { fillLayers } from "./packed";
import { WEATHER_GLSL } from "./seasons";
import { cloudSun } from "./sun";

/**
 * What the land is made of: photographs of grass, steppe, sand, woodland floor, marsh, soil and rock, laid out by
 * public/map/ground.webp (tools/terrain/landscape.py) and by how steep the ground is.
 */

/** Layers of public/map/tiles.ktx2 with their mean colours, shown until the picture is there. */
const TILES: [string, number, number, number][] = [
	["grass", 89, 92, 41],
	["steppe", 144, 124, 94],
	["sand", 194, 163, 128],
	["woodland", 96, 88, 57],
	["marsh", 93, 88, 63],
	["soil", 120, 96, 73],
	["rock", 136, 118, 102],
	["snow", 172, 176, 186],
];

/** Steepest slope in public/map/relief.webp, LAND_SLOPE in tools/terrain/relief.py. */
export const LAND_SLOPE = 1.2;

/** How far apart the pixels of the finished picture lie, compared with the one being drawn: a picture that is enlarged later needs finer textures. */
export const groundDetail = { step: 1 };

export const GROUND_SAMPLERS = ["scTiles", "scCover", "scRelief"];

/**
 * vec4 scGround(p, halfSize, season, fine): the bare ground at a place of the map. rgb is its colour in this season,
 * not yet lit and without snow; a is a height for small bumps, around 0.5. Needs scStep, see groundDetail.
 */
export const GROUND_GLSL = `
uniform highp sampler2DArray scTiles; // rgb and height
uniform sampler2D scCover; // woodland floor, marsh, dry soil
uniform sampler2D scRelief; // slope to the east and north, and how rocky the land is
float sgHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float sgNoise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(sgHash(i), sgHash(i + vec2(1.0, 0.0)), f.x), mix(sgHash(i + vec2(0.0, 1.0)), sgHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// a material close up, and a wide turned copy of it that hides the repeats and still shows from higher up
vec4 sgTile(float layer, float size, vec2 p, vec2 dx, vec2 dy, float wide, float fine) {
	vec4 near = textureGrad(scTiles, vec3(p / size, layer), dx / size, dy / size);
	if (fine < 0.5) return near;
	mat2 turned = mat2(0.829, 0.559, -0.559, 0.829);
	float large = size * 3.3;
	vec4 far = textureGrad(scTiles, vec3(turned * p / large + 0.37, layer), turned * dx / large, turned * dy / large);
	return mix(near, far, wide);
}
// one material over another: the higher grains of both show first along the seam
vec4 sgOver(vec4 low, vec4 high, float share) {
	float at = share * 2.0 - 1.0 + (high.a - low.a) * 0.9 * (1.0 - abs(share * 2.0 - 1.0));
	return mix(low, high, smoothstep(-0.3, 0.3, at));
}
vec4 scGround(vec2 p, vec2 halfSize, vec4 season, float fine) {
	vec2 at = clamp(p / halfSize * 0.5 + 0.5, 0.001, 0.999);
	vec3 cover = texture2D(scCover, at).rgb;
	vec3 land = texture2D(scRelief, at).rgb;
	vec2 dx = dFdx(p) * scStep, dy = dFdy(p) * scStep;
	float pixel = max(length(dx), length(dy));
	// close up only a hint of the wide copy, or its blades would be giants beside the houses
	float wide = mix(0.10, 0.74, smoothstep(0.55, 3.5, pixel));
	float steep = length((land.rg * 255.0 - 128.0) / 127.0 * ${LAND_SLOPE.toFixed(1)});
	float big = sgNoise(p / 1150.0) * 0.6 + sgNoise(p / 430.0 + 5.0) * 0.4;
	float mid = sgNoise(p / 150.0 + 9.0) * 0.6 + sgNoise(p / 52.0) * 0.4;

	float dry = cover.b + season.y * 0.12 + (big - 0.5) * 0.35;
	float steppe = smoothstep(0.22, 0.62, dry + (mid - 0.5) * 0.45);
	float sand = smoothstep(0.80, 1.05, dry + (mid - 0.5) * 0.3);
	float soil = smoothstep(0.60, 0.80, mid * 0.62 + big * 0.28 + steep * 0.42) * 0.85;
	float leaf = smoothstep(0.30, 0.72, cover.r + (mid - 0.5) * 0.35);
	float wet = smoothstep(0.32, 0.70, cover.g + (mid - 0.5) * 0.3);
	float stone = smoothstep(0.38, 0.72, land.b * (0.42 + steep * 1.1) + smoothstep(0.45, 0.95, steep) * 0.8 + (mid - 0.5) * 0.4);

	vec4 g = sgTile(0.0, 118.0, p, dx, dy, wide, fine);
	// the seasons in the grass
	vec3 turn = vec3(0.97, 1.07, 0.92) + season.x * vec3(0.00, 0.20, -0.08) + season.y * vec3(0.34, 0.14, -0.04) + season.z * vec3(0.44, -0.02, -0.16) + season.w * vec3(0.16, 0.02, 0.10);
	g.rgb *= turn * mix(vec3(0.88, 0.96, 0.90), vec3(1.20, 1.10, 0.98), big * 0.6 + mid * 0.4);
	if (steppe > 0.01) {
		vec4 dryGrass = sgTile(1.0, 130.0, p, dx, dy, wide, fine);
		dryGrass.rgb *= mix(vec3(1.0), turn, 0.55);
		g = sgOver(g, dryGrass, steppe);
	}
	if (soil > 0.01) g = sgOver(g, sgTile(5.0, 96.0, p, dx, dy, wide, fine), soil);
	if (sand > 0.01) g = sgOver(g, sgTile(2.0, 190.0, p, dx, dy, wide * 0.6, fine), sand);
	if (leaf > 0.01) {
		vec4 floor_ = sgTile(3.0, 88.0, p, dx, dy, wide * 0.7, fine);
		floor_.rgb *= vec3(1.0) + season.z * vec3(0.30, 0.06, -0.15) + season.x * vec3(-0.06, 0.08, 0.0);
		g = sgOver(g, floor_, leaf);
	}
	if (wet > 0.01) g = sgOver(g, sgTile(4.0, 104.0, p, dx, dy, wide * 0.6, fine), wet);
	if (stone > 0.01) g = sgOver(g, sgTile(6.0, 260.0, p, dx, dy, wide * 0.7, fine), stone);
	g.rgb *= 0.86 + 0.28 * big;
	// the gaps between blades and clods lie in the dark
	g.rgb *= mix(1.0, 0.80 + 0.62 * smoothstep(0.12, 0.80, g.a), 1.0 - smoothstep(0.8, 4.0, pixel));
	return g;
}`;

/**
 * Snow as the wind leaves it. Goes after WEATHER_GLSL and GROUND_GLSL and needs scSun, see cloudSun.
 * snow is how much of the place is covered, and less of it is left where the wind has swept the ground bare.
 */
export const SNOW_GLSL = `
// height of the drifts: long backs across the land, crests on them and ripples close up
float ssDrift(vec2 p, float close) {
	vec2 b = vec2(p.x * 0.92 + p.y * 0.39, p.y * 0.92 - p.x * 0.39);
	b.y += (sgNoise(b / vec2(260.0, 180.0)) - 0.5) * 80.0;
	// rounded on the windward side; crests only in some stretches, or they would look like contour lines
	float crest = sgNoise(b / vec2(210.0, 78.0));
	float sharp = 1.0 - abs(sgNoise(b / vec2(150.0, 47.0) + 21.0) * 2.0 - 1.0);
	float h = sgNoise(b / vec2(560.0, 250.0) + 4.0) * 24.0 + crest * 9.0 + sharp * sharp * 3.6 * smoothstep(0.45, 0.75, sgNoise(p / 410.0 + 13.0));
	if (close > 0.0) {
		float ripple = 1.0 - abs(sgNoise(b / vec2(66.0, 15.0) + 9.0) * 2.0 - 1.0);
		h += ripple * 0.9 * close;
	}
	return h;
}
vec3 scSnowfield(vec2 p, float fine, inout float snow) {
	vec2 dx = dFdx(p) * scStep, dy = dFdy(p) * scStep;
	float pixel = max(length(dx), length(dy));
	float close = 1.0 - smoothstep(1.6, 5.0, pixel);
	float wide = mix(0.15, 0.6, smoothstep(0.55, 3.5, pixel));
	vec4 photo = sgTile(7.0, 430.0, p, dx, dy, wide, fine);
	vec3 grain = photo.rgb / vec3(0.675, 0.690, 0.729);
	float step_ = max(2.0, pixel);
	float h = ssDrift(p, close);
	vec3 n = normalize(vec3(h - ssDrift(p + vec2(step_, 0.0), close), step_, h - ssDrift(p + vec2(0.0, step_), close)));
	// the low sun gilds one side of a drift, the other one only sees the blue sky
	vec3 toSun = normalize(vec3(scSun.x, 620.0, scSun.y));
	float lit = (dot(n, toSun) - toSun.y) * scSun.z + (n.z * -0.18 - n.x * 0.08) * (1.0 - 0.6 * scSun.z);
	vec3 color = mix(vec3(0.58, 0.665, 0.785), vec3(0.835, 0.87, 0.915), smoothstep(-0.32, 0.03, lit));
	color = mix(color, vec3(1.0, 0.985, 0.95), smoothstep(0.0, 0.24, lit));
	color *= mix(vec3(1.0), grain, 0.50);
	// swept bare between the drifts, where stubble and earth look out
	float swept = sgNoise(p / 330.0 + 3.0) * 0.5 + sgNoise(p / 88.0) * 0.3 + (1.0 - h / 34.0) * 0.32 + (1.0 - grain.g) * 0.55;
	snow *= 1.0 - 0.75 * smoothstep(0.74, 0.96, swept + (1.0 - snow) * 0.25);
	// crystals glitter in the sun
	float glint = step(0.988, sgHash(floor(p / 1.3))) * (1.0 - smoothstep(0.5, 1.3, pixel)) * step(0.0, lit);
	return color + glint * 0.35 * scSun.z;
}`;

interface Pictures {
	tiles: RawTexture2DArray;
	cover: Texture;
	relief: Texture;
}
const known = new WeakMap<Scene, Pictures>();

/** The pictures of the ground, shared by everything that shows it. They go when the scene goes. */
export function groundPictures(scene: Scene): Pictures {
	let pictures = known.get(scene);
	if (!pictures) {
		const blank = Uint8Array.from(TILES.flatMap(([, r, g, b]) => [r, g, b, 128]));
		const tiles = RawTexture2DArray.CreateRGBATexture(blank, 1, 1, TILES.length, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
		tiles.name = "GroundTiles";
		tiles.wrapU = tiles.wrapV = Texture.WRAP_ADDRESSMODE;
		tiles.anisotropicFilteringLevel = 4;
		const map = (url: string) => {
			const texture = new Texture(url, scene);
			texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
			return texture;
		};
		pictures = { tiles, cover: map("/map/ground.webp"), relief: map("/map/relief.webp") };
		known.set(scene, pictures);
		fillLayers(tiles, "/map/tiles", scene).catch((error) => console.warn("The ground textures could not be loaded", error));
	}
	return pictures;
}

/** Lets a shader with GROUND_GLSL in it read the ground. Its samplers must list GROUND_SAMPLERS. */
export function bindGround(scene: Scene, material: ShaderMaterial): void {
	const { tiles, cover, relief } = groundPictures(scene);
	material.setTexture("scTiles", tiles);
	material.setTexture("scCover", cover);
	material.setTexture("scRelief", relief);
}

/** Lays the ground over the painted atlas, which keeps the sea. */
export class GroundPlugin extends MaterialPluginBase {
	public time = 0;
	public fine = 1;
	public readonly season = new Vector4(0, 0, 0, 0);
	private _pictures: Pictures;

	public constructor(material: Material, scene: Scene, private _coast: BaseTexture, private _climate: BaseTexture, private _half: Vector2) {
		super(material, "Ground", 200);
		this._pictures = groundPictures(scene);
		this._enable(true);
	}

	public override getClassName(): string {
		return "GroundPlugin";
	}

	public override isCompatible(language: ShaderLanguage): boolean {
		return language === 0; // GLSL: a const enum, which isolatedModules cannot import
	}

	public override getSamplers(samplers: string[]): void {
		samplers.push(...GROUND_SAMPLERS, "scCoast", "scClimate");
	}

	public override getUniforms() {
		return {
			ubo: [
				{ name: "scSeason", size: 4, type: "vec4" },
				{ name: "scSun", size: 4, type: "vec4" },
				{ name: "scHalf", size: 2, type: "vec2" },
				{ name: "scTime", size: 1, type: "float" },
				{ name: "scFine", size: 1, type: "float" },
				{ name: "scStep", size: 1, type: "float" },
			],
			fragment: "uniform vec4 scSeason;\nuniform vec4 scSun;\nuniform vec2 scHalf;\nuniform float scTime;\nuniform float scFine;\nuniform float scStep;",
		};
	}

	public override bindForSubMesh(buffer: UniformBuffer): void {
		buffer.updateVector4("scSeason", this.season);
		buffer.updateVector4("scSun", cloudSun);
		buffer.updateFloat2("scHalf", this._half.x, this._half.y);
		buffer.updateFloat("scTime", this.time);
		buffer.updateFloat("scFine", this.fine);
		buffer.updateFloat("scStep", groundDetail.step);
		buffer.setTexture("scTiles", this._pictures.tiles);
		buffer.setTexture("scCover", this._pictures.cover);
		buffer.setTexture("scRelief", this._pictures.relief);
		buffer.setTexture("scCoast", this._coast);
		buffer.setTexture("scClimate", this._climate);
	}

	public override getCustomCode(shader: string): { [point: string]: string } | null {
		if (shader === "vertex") return null;
		return {
			CUSTOM_FRAGMENT_DEFINITIONS: `uniform sampler2D scCoast;\nuniform sampler2D scClimate;\n${WEATHER_GLSL}\n${GROUND_GLSL}\n${SNOW_GLSL}`,
			CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
{
	vec2 p = vPositionW.xz;
	float shore = (texture2D(scCoast, clamp(p / scHalf * 0.5 + 0.5, 0.001, 0.999)).r * 255.0 - 128.0) * 0.5;
	vec4 ground = scGround(p, scHalf, scSeason, scFine);
	float bump = ground.a;
	// terraced hillsides in the warm lands: walls of field stone, and strips of earth and green between them
	vec3 slopes = texture2D(scRelief, clamp(p / scHalf * 0.5 + 0.5, 0.001, 0.999)).rgb;
	float steepness = length((slopes.rg * 255.0 - 128.0) / 127.0 * 1.2);
	float terraced = smoothstep(0.17, 0.26, steepness) * (1.0 - smoothstep(0.62, 0.85, steepness)) * smoothstep(0.52, 0.60, scNoise(p / 760.0 + 40.0)) * smoothstep(0.02, 0.2, texture2D(scClimate, clamp(p / scHalf * 0.5 + 0.5, 0.0, 1.0)).r) * (1.0 - smoothstep(0.5, 0.8, slopes.b));
	float riser = 0.0;
	if (terraced > 0.0) {
		float step_ = (vPositionW.y + (scNoise(p / 85.0) - 0.5) * 7.0) / 10.0, tall = fwidth(step_);
		float rung = fract(step_), seen = terraced * (1.0 - smoothstep(0.25, 0.6, tall));
		riser = (1.0 - smoothstep(0.20, 0.20 + tall + 0.03, rung)) * smoothstep(0.0, tall + 0.02, rung) * seen;
		float strip = scNoise(vec2(floor(step_) * 7.3, 2.0) + p / 340.0);
		vec3 grown_ = mix(vec3(0.42, 0.33, 0.21), mix(vec3(0.36, 0.42, 0.19), vec3(0.55, 0.47, 0.24), max(scSeason.y, scSeason.z)), smoothstep(0.35, 0.6, strip)) * (0.7 + 0.6 * bump);
		ground.rgb = mix(ground.rgb, grown_, 0.62 * seen);
		ground.rgb *= 1.0 - 0.35 * seen * smoothstep(0.80, 1.0, rung); // the shade of the wall above
		vec3 stones = vec3(0.60, 0.55, 0.47) * (0.55 + 0.7 * scNoise(vec2(p.x + p.y, p.x - p.y) / 3.2));
		ground.rgb = mix(ground.rgb, stones, riser * 0.85);
	}
	// blades and stones stick out of thin snow
	float snow = scSnow(p);
	vec3 snowy = vec3(0.0);
	if (snow > 0.0) {
		// less of it reaches the floor of the woods
		vec3 grown = texture2D(scCover, clamp(p / scHalf * 0.5 + 0.5, 0.001, 0.999)).rgb;
		snow *= 1.0 - 0.38 * smoothstep(0.25, 0.8, grown.r);
		snowy = scSnowfield(p, scFine, snow);
		// frozen marshes
		snowy = mix(snowy, vec3(0.52, 0.64, 0.72), smoothstep(0.35, 0.75, grown.g) * smoothstep(0.45, 0.6, scNoise(p / 60.0)) * 0.75);
		// what looks out of the snow is dead and brown
		ground.rgb = mix(ground.rgb, dot(ground.rgb, vec3(0.4, 0.5, 0.1)) * vec3(1.45, 1.27, 1.02), 0.7);
	}
	snow *= smoothstep(0.0, 0.4, snow * 1.1 - bump * 0.5 + 0.08);
	// rain soaks in, darkens the land and stands in the hollows
	float wet = scWet(p) * (1.0 - snow);
	ground.rgb *= mix(vec3(1.0), vec3(0.56, 0.55, 0.56), wet);
	float pool = smoothstep(0.50, 0.62, scNoise(p / 38.0) * 0.62 + scNoise(p / 11.0) * 0.26 + (0.5 - bump) * 0.5 + wet * 0.16 - 0.06);
	pool *= smoothstep(0.35, 0.8, wet) * smoothstep(0.965, 0.992, normalW.y) * scFine;
	float flat_ = 1.0 - max(dot(viewDirectionW, normalW), 0.0);
	ground.rgb = mix(ground.rgb, scSky(p) * (0.80 + 0.25 * scNoise(p / 5.0 + scTime * 1.4)), pool * 0.62);
	ground.rgb += scSky(p) * wet * (0.03 + 0.30 * flat_ * flat_);
	ground.rgb = mix(ground.rgb, snowy, snow * 0.96);
	float ashore = 1.0 - smoothstep(-0.5, 1.5, shore);
	baseColor.rgb = mix(baseColor.rgb, ground.rgb, ashore);
	// blades, ripples and stones catch the light, as long as they are larger than a pixel
	vec3 ax = dFdx(vPositionW), ay = dFdy(vPositionW);
	float right = dFdx(bump), up = dFdy(bump);
	float near = (1.0 - smoothstep(0.9, 5.0, max(length(ax), length(ay)))) * scFine * ashore * (1.0 - snow * 0.7) * (1.0 - pool) * (1.0 + wet * 0.5);
	if (near > 0.0) {
		vec3 across = cross(ay, normalW), along = cross(normalW, ax);
		float area = dot(ax, across);
		vec3 rise = sign(area) * (right * across + up * along);
		vec3 tilt = -rise * 3.4 * near / max(abs(area), 0.0001);
		normalW = normalize(normalW + tilt * min(1.0, 0.75 / max(length(tilt), 0.0001)));
	}
}`,
		};
	}
}
