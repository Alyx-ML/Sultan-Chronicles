import "@babylonjs/core/Rendering/geometryBufferRendererSceneComponent";
import "@babylonjs/core/Rendering/prePassRendererSceneComponent";
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent";

import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Effect } from "@babylonjs/core/Materials/effect";
import { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Constants } from "@babylonjs/core/Engines/constants";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { CascadedShadowGenerator } from "@babylonjs/core/Lights/Shadows/cascadedShadowGenerator";

import { worldData } from "../data/world-data";
import { COAST_DISTANCE } from "../data/coast-data";
import type { Detail } from "./graphics-settings";
import { MAP_SCALE } from "./sim";
import { bakeGroundShade, shadeModels } from "./contact-shade";
import { BARE_MATERIAL, FOLIAGE_MATERIAL, HERB_MATERIAL, KIT_MATERIAL, ROCK_MATERIAL, WILD_MATERIAL, isScenery } from "./kit";
import type { LitGroup } from "./settlements";
import { MOUNTAIN_MATERIAL, Mountains } from "./mountains";
import { Reflections } from "./reflections";
import { landSurface } from "./relief";
import { GROUND_SAMPLERS, GroundPlugin, LAND_SLOPE, bindGround } from "./ground";
import { CLOUDS, air } from "./air";
import { Aurora } from "./aurora";
import { Climate } from "./climate";
import { CloudCaps } from "./cloud-caps";
import { shedShadows } from "./leaf-shadows";
import { CLOUD_GLSL, SeasonPlugin, WEATHER_GLSL, shed } from "./seasons";
import { COLUMNS, COLUMN_GLSL, cloudSun, localHour, moonlight, sunAt } from "./sun";
import { Daylight } from "./daylight";
import { WAVES_GLSL, WAVES_VERTEX_GLSL, bakeWaves, swell } from "./waves";
import { SHOWER_GLSL, Weather, bakeValleys } from "./weather";
import { heading } from "./heading";

/** How far into the map the mist is dense enough to hide the ground. */
const MIST_DEPTH = 260;
/** Above the borders (17), below the markers (20): the sea effects and the mist are one transparent sheet over the map. */
const SHEET_Y = 18;
/** How bright the sun makes level ground. The scene's materials and colours are made for it; the time of day is laid over them, see daylight.ts. */
const LEVEL = 1.23;
/** The sky lights the ground as well, at least this much. Too much of it would drown the shadows: materials show no more than 1 in all. */
const SKYLIGHT = 0.2;
/** The gleam on wet and polished things. */
const GLEAM = [1.55, 1.4, 1.12];
/** Lowest height of the light, as the sine of its angle: flatter light would draw shadows without end. */
const LOWEST = 0.27;
/** Hour at which the sun stands still while the days fly past. */
const STILL = 10.2;
/** Highest peak on the map. */
const TALLEST = 580;
/** Longest shadow thrown by anything on the map, with room to spare. */
const SHADOW_LENGTH = 1000;

Effect.ShadersStore["sultanSeaVertexShader"] = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
uniform sampler2D coast;
uniform vec2 halfSize;
uniform float time;
uniform float lifted; // 0 is a flat sea, 1 the full swell
varying vec3 vWorld;
varying vec4 vScreen;
${WAVES_VERTEX_GLSL}
void main(void) {
	vec4 p = world * vec4(position, 1.0);
	if (lifted > 0.0) {
		float shore = (texture2D(coast, clamp(p.xz / halfSize * 0.5 + 0.5, 0.001, 0.999)).r * 255.0 - 128.0) * 0.5;
		p.y += lifted * seaLift(p.xz, halfSize, shore);
	}
	vWorld = p.xyz;
	gl_Position = viewProjection * p;
	vScreen = gl_Position;
}`;

Effect.ShadersStore["sultanSeaFragmentShader"] = `
precision highp float;
varying vec3 vWorld;
varying vec4 vScreen;
uniform sampler2D mirror; // ships and shores upside down, see reflections.ts
uniform float mirrored; // how strongly they show
uniform sampler2D coast;
uniform sampler2D shade;
uniform sampler2D scRelief; // slope of the land to the east and north, and how rocky it is, and at sea, how steep the coast is
uniform sampler2D light; // how high the land rises towards the morning and the evening sun, and how deep a place lies
uniform highp sampler2DArray scTiles; // see ground.ts
uniform vec4 low; // the low sun: how strong its shadows are and how steeply it shines, in the morning and in the evening
uniform vec2 halfSize;
uniform vec3 eye;
uniform vec3 sun;
uniform vec3 sunColor;
uniform float beam; // how much of the light comes straight from the sun or moon
uniform vec4 scSun; // see cloudSun in sun.ts
uniform float time;
uniform float fine; // 0 leaves out the small waves
uniform sampler2D scClimate;
uniform vec4 scSeason; // spring, summer, autumn, snow
uniform vec2 ahead; // the way the player looks
#define scTime time
#define scHalf halfSize
${WEATHER_GLSL}${CLOUD_GLSL}
${COLUMN_GLSL}
${SHOWER_GLSL}
uniform sampler2D valleys;
uniform float haze[${COLUMNS}]; // morning mist from west to east
uniform vec4 flash; // lightning: place and brightness
uniform vec4 moon; // where it stands and how bright it is
uniform vec2 night; // how dark it is, and the northern lights
float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
// value noise with its slope: x = value, yz = gradient
vec3 noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
	float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
	float k = a - b - c + d;
	return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du * vec2(b - a + k * u.y, c - a + k * u.x));
}
float cloud(vec2 p) {
	return noise(p).x * 0.55 + noise(p * 2.1 + 7.3).x * 0.3 + noise(p * 4.3 + 3.1).x * 0.15;
}
${WAVES_GLSL}
// ice floes: how far a place lies from the nearest crack (x), and a number for the whole floe (y)
vec2 seaFloe(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	float first = 9.0, second = 9.0, own = 0.0;
	for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
		vec2 c = vec2(float(x), float(y));
		float h = hash(i + c + 41.0);
		vec2 to = c + 0.12 + 0.76 * vec2(h, fract(h * 57.31)) - f;
		float d = dot(to, to);
		if (d < first) { second = first; first = d; own = fract(h * 91.7); }
		else second = min(second, d);
	}
	return vec2(sqrt(second) - sqrt(first), own);
}

void main(void) {
	vec2 p = vWorld.xz;
	float pixel = max(length(dFdx(p)), length(dFdy(p)));
	vec2 beyond = abs(p) - halfSize;
	float edge = max(beyond.x, beyond.y);
	float outside = length(max(beyond, 0.0)) + min(edge, 0.0);

	// atlas pixels to the shore; the border of the bake continues outwards
	float shore = (texture2D(coast, clamp(p / halfSize * 0.5 + 0.5, 0.001, 0.999)).r * 255.0 - 128.0) * 0.5;
	float sea = smoothstep(-0.5, 2.0, shore);

	vec2 stepX = dFdx(p), stepY = dFdy(p);

	vec3 ground = texture2D(scRelief, clamp(p / halfSize * 0.5 + 0.5, 0.001, 0.999)).rgb;
	vec3 beach = texture2D(scTiles, vec3(p / 190.0, 2.0)).rgb * 1.2;
	vec3 reef = texture2D(scTiles, vec3(p / 260.0, 6.0)).rgb * 1.2;


	vec3 color = vec3(0.0);
	float cover = 0.0;
	vec2 shower = scShower(p, scNoise(p / 420.0 + scTime * 0.02));
	vec3 toSun = normalize(-sun);
	if (sea > 0.0 && outside < 0.0) {
		// three copies of the simulated waves, each running a little off the wind; the small ones only where they can be seen.
		// long waves take longer to pass than short ones
		vec4 swell = seaLong(p, stepX, stepY);
		vec4 chop = pixel < 24.0 ? seaWaves(p + 370.0, stepX, stepY, 760.0, vec2(0.781, 0.625), 17.0) : vec4(0.0);
		vec4 ripple = fine > 0.5 && pixel < 9.0 ? seaWaves(p, stepX, stepY, 233.0, vec2(0.999, -0.050), 9.5) : vec4(0.0);
		// gusts roughen the water in wide patches and leave it smooth between them
		float gust = smoothstep(0.2, 0.8, noise(p / 1300.0 - time * vec2(0.030, 0.013)).x);
		float near = 1.0 - smoothstep(5.0, 13.0, pixel);
		// calmer from high up, where the waves would drown the lanes and names on the map
		float rough = (0.44 + 0.42 * gust + 0.6 * shower.x) * mix(1.0, 0.36, smoothstep(3.0, 14.0, pixel));
		vec2 slope = (swell.xy * 0.40 + chop.xy * 0.34 + ripple.xy * 0.26) * rough;
		vec3 normal = normalize(vec3(-slope.x * 0.32, 1.0, -slope.y * 0.32));
		vec3 view = normalize(eye - vWorld);

		// the body of the water: sides turned to the sun are bright, the others deep, and gusts darken it.
		// the painted sea still shows a little, and more of it near the shore
		float lit = (dot(normal, toSun) - toSun.y) * beam;
		float ink = 0.70 * smoothstep(6.0, 58.0, shore) + 0.08;
		vec3 body = mix(vec3(0.062, 0.205, 0.300), vec3(0.046, 0.158, 0.246), gust) * clamp(1.0 + lit * 2.6, 0.5, 1.7);
		color = body * ink + vec3(0.62, 0.82, 0.84) * max(lit, 0.0) * 0.45;
		cover = ink + max(-lit, 0.0) * 0.95 * (1.0 - ink);

		// clear water over the shallows: sand or rock shows through it, turns turquoise and is lost in the deep.
		// below a cliff the bottom falls away at once
		float cliff = smoothstep(0.25, 0.65, ground.b);
		float banks = (noise(p / 210.0 + 3.0).x - 0.5) * 7.0 + (noise(p / 640.0).x - 0.5) * 10.0;
		float depth = max(0.0, shore * (1.0 + 1.6 * cliff) + banks * smoothstep(2.0, 12.0, shore));
		float web = 1.0 - smoothstep(0.0, 0.5, abs(chop.z * 0.6 + ripple.z * 0.8));
		vec3 bed = mix(beach, reef * 0.62, max(cliff, smoothstep(0.62, 0.74, noise(p / 95.0 + 17.0).x) * 0.7));
		vec3 bottom = bed * exp(-depth * vec3(0.170, 0.055, 0.050)) + vec3(0.045, 0.235, 0.275) * (1.0 - exp(-depth * 0.105));
		float shallow = (1.0 - smoothstep(10.0, 40.0, depth)) * mix(1.0, 0.92, smoothstep(2.0, 10.0, depth));
		color = mix(color, bottom, shallow);
		cover = mix(cover, 1.0, shallow);
		// light shining through the thin tops of the waves, strongest when the sun stands behind them
		float crested = smoothstep(0.7, 3.0, swell.z * 0.75 + chop.z * 0.6) * rough;
		color += vec3(0.03, 0.17, 0.15) * crested * (0.55 + 0.75 * max(0.0, dot(normalize(view.xz + 0.0001), -normalize(toSun.xz))));

		// the sky in the water: the same clouds that shade the map, bent by the waves. Water mirrors little from above and
		// nearly everything at a flat angle; on the far sides of the waves the angle is flatter than on the near ones
		vec3 calm = normalize(vec3(-slope.x * 0.12, 1.0, -slope.y * 0.12));
		vec3 bounce = reflect(-view, calm);
		float graze = 1.0 - max(dot(view, calm), 0.0);
		float above = scClouds(p + bounce.xz / max(bounce.y, 0.2) * 2600.0, 0.0);
		vec3 sky = mix(vec3(0.26, 0.44, 0.62), vec3(0.64, 0.74, 0.80), smoothstep(0.1, 0.85, graze));
		sky = mix(sky, vec3(0.80, 0.88, 0.92), above * 0.8);
		float flatter = graze * graze;
		float shine = min(0.85, 0.05 + 0.07 * above + 0.95 * flatter * flatter);
		color = mix(color, sky, shine);
		cover = mix(cover, 1.0, shine);

		// ships and shores in the water, broken up by the waves
		if (mirrored > 0.0) {
			vec2 at = vScreen.xy / vScreen.w * 0.5 + 0.5 + slope * vec2(0.010, 0.016) * (2600.0 / max(vScreen.w, 900.0));
			vec4 image = texture2D(mirror, at);
			float shown = image.a * mirrored * (0.5 + 0.3 * graze);
			color = mix(color, image.rgb * vec3(0.80, 0.92, 0.96), shown);
			cover = mix(cover, 1.0, shown);
		}

		// sun glints: a soft sheen, broken into sparkles by the small waves
		// glints need the sun ahead of the camera although the land may be lit from behind it
		vec2 before = ahead * (abs(dot(toSun.xz, ahead)) * 1.6 + 0.1), beside = vec2(ahead.y, -ahead.x);
		vec2 along = before + beside * dot(toSun.xz, beside);
		vec3 toGlint = normalize(vec3(along.x, toSun.y, along.y));
		float facing = clamp(dot(normal, normalize(toGlint + view)), 0.05, 1.0);
		float off = 1.0 / (facing * facing) - 1.0; // how far the wave is turned away from the glint
		// waves too small to see still scatter the light: far away the sparkles melt into one soft road
		float wide = mix(0.0045, 0.024, smoothstep(1.0, 10.0, pixel));
		// none over the shallows, where they look like foam
		float offshore = smoothstep(26.0, 60.0, shore);
		// from high up sparkles would compete with the army counters
		color += sunColor * (exp(-off / 0.05) * 0.07 + exp(-off / wide) * 0.26 * (0.35 + 0.65 * gust) * near) * offshore;

		// no foam along the coasts: the water stays clear up to the beach
		float ragged = clamp(0.5 + chop.z * 0.16 + ripple.z * 0.14, 0.0, 1.0);
		// white horses: where the simulated crests break, a few in gusts and many under a storm. The foam stays behind them
		float blown = max(gust * 0.35, shower.x);
		float broken = max(swell.w, chop.w * 0.85) * (0.2 + 1.4 * blown) + (ragged - 0.5) * 0.25;
		float foam = smoothstep(0.28, 0.85, broken) * (0.45 + 0.35 * web) * smoothstep(28.0, 55.0, shore) * near;
		foam *= 1.0 - smoothstep(25.0, 70.0, pixel);
		foam = clamp(foam, 0.0, 0.85);
		color = mix(color, vec3(0.93, 0.97, 0.94), foam);
		cover = mix(cover, 1.0, foam);

		// in the depth of winter the sea freezes: a solid sheet along the shores, floes with open leads between them further out.
		// It comes and goes with the snow, so it breaks up as the days grow warmer
		float cold = texture2D(scClimate, clamp(p / halfSize * 0.5 + 0.5, 0.0, 1.0)).b * smoothstep(0.15, 0.85, scSeason.w);
		float iced = 0.0;
		if (cold > 0.02) {
			vec2 bent = p + (vec2(noise(p / 640.0).x, noise(p / 640.0 + 31.0).x) - 0.5) * 760.0 + (vec2(noise(p / 150.0).x, noise(p / 150.0 + 31.0).x) - 0.5) * 150.0 + (vec2(noise(p / 38.0).x, noise(p / 38.0 + 13.0).x) - 0.5) * 34.0;
			float far = smoothstep(14.0, 85.0, shore + (noise(p / 380.0).x - 0.5) * 60.0);
			float firm = clamp(cold * 1.45 - far * 0.40, 0.0, 1.0);
			// wind and currents break the sheet up in some stretches and leave it whole in others
			float loose = smoothstep(0.46, 0.74, noise(p / 1500.0 + 5.0).x * 0.65 + noise(p / 520.0 + 9.0).x * 0.35 + (1.0 - firm) * 0.42) * far;
			vec2 sheet = seaFloe(bent / 1500.0);
			vec2 floe = seaFloe(bent / 290.0 + 7.0);
			// a few long leads between the sheets, and many short ones where the ice is loose
			float wide = noise(p / 460.0 + 21.0).x;
			float lead = (0.010 + 0.075 * wide * wide + 0.10 * (1.0 - firm)) * far;
			float gap = loose * (0.05 + 0.40 * (1.0 - firm) + 0.16 * wide);
			float soft = max(0.05, pixel / 290.0);
			float ice = smoothstep(lead - pixel / 1500.0, lead + 0.006 + pixel / 1500.0, sheet.x);
			ice *= mix(1.0, smoothstep(gap - soft, gap + soft, floe.x), smoothstep(0.02, 0.2, loose));
			ice *= smoothstep(-0.05, 0.05, firm * 1.35 - floe.y * mix(0.25, 1.05, loose));
			// hairline cracks, seen from close by
			float crack = 0.0;
			if (pixel < 4.0) crack = (1.0 - smoothstep(0.004, 0.014 + pixel / 180.0, seaFloe(bent / 170.0 + 3.0).x)) * smoothstep(0.42, 0.62, noise(p / 210.0 + 2.0).x) * (1.0 - smoothstep(2.0, 4.0, pixel));
			// snow drifts in long streaks along the wind and leaves blue ice bare here and there
			vec2 blow = vec2(p.x * 0.92 + p.y * 0.39, p.y * 0.92 - p.x * 0.39);
			float drifts = noise(blow / vec2(620.0, 190.0)).x * 0.50 + noise(blow / vec2(210.0, 62.0)).x * 0.32 + noise(blow / vec2(58.0, 17.0)).x * 0.18 * (1.0 - smoothstep(6.0, 16.0, pixel)) + 0.09 * smoothstep(6.0, 16.0, pixel);
			vec3 frozen = mix(vec3(0.47, 0.63, 0.71), vec3(0.79, 0.85, 0.90), smoothstep(0.22, 0.56, drifts + firm * 0.06));
			frozen *= 0.95 + 0.09 * mix(sheet.y, floe.y, loose) + 0.12 * (drifts - 0.5);
			frozen = mix(frozen, vec3(0.34, 0.51, 0.60), crack * 0.6);
			// a raised rim where the ice grinds together
			frozen += 0.07 * loose * (1.0 - smoothstep(0.0, 0.10, floe.x - gap)) * (1.0 - smoothstep(4.0, 12.0, pixel));
			frozen += sunColor * 0.10 * pow(max(0.0, 1.0 - view.y), 2.0) * (1.0 - drifts);
			// new ice darkens the open water
			color = mix(color, vec3(0.16, 0.30, 0.38), 0.35 * firm);
			cover = mix(cover, 1.0, 0.35 * firm);
			color = mix(color, frozen, ice * 0.96);
			cover = mix(cover, 1.0, ice * 0.96);
			iced = ice;
		}

		// the moon's road over the water
		if (moon.w > 0.0) {
			vec3 bent = normalize(vec3(-slope.x * 0.20, 1.0, -slope.y * 0.34));
			float road = max(dot(bent, normalize(normalize(moon.xyz) + view)), 0.0);
			color += vec3(0.80, 0.90, 1.0) * moon.w * (pow(road, 70.0) * 0.16 + pow(road, 420.0) * 0.75 * mix(0.45, 1.0, near)) * (1.0 - 0.88 * iced);
		}
		if (night.x > 0.02) {
			// stars in the calm stretches between the gusts. Each trembles on the waves and hides behind the clouds
			vec3 deep = reflect(-view, vec3(0.0, 1.0, 0.0));
			vec2 dome = deep.xz / (deep.y + 0.35) * 34.0 + slope * 0.22;
			vec2 cell = floor(dome);
			float own = hash(cell + 11.0);
			vec2 off = fract(dome) - 0.2 - 0.6 * vec2(hash(cell + 3.0), hash(cell + 27.0));
			float star = step(0.62, own) * exp(-dot(off, off) * mix(900.0, 260.0, own * own)) * (0.65 + 0.35 * sin(time * (2.0 + 3.0 * own) + own * 40.0));
			color += mix(vec3(1.0, 0.90, 0.76), vec3(0.78, 0.88, 1.0), fract(own * 17.0)) * star * night.x * (1.0 - 0.75 * gust) * (1.0 - above) * (1.0 - 0.6 * moon.w) * (1.0 - iced) * 1.7;
			// the northern lights on the water below them
			float shimmer = scNoise(vec2(p.x / 300.0 + slope.x * 2.0, p.y / 1500.0 - time * 0.05));
			color += vec3(0.10, 0.62, 0.34) * night.y * smoothstep(0.35, 0.95, p.y / halfSize.y) * (0.25 + 0.75 * shimmer * shimmer) * 0.55;
		}
		color *= sea;
		cover *= sea;
	}

	// the seasons wash over the land, thin enough for realm colours and borders to read through
	float land = (1.0 - sea) * step(outside, 0.0);
	if (land > 0.0) {
		float meadow = scNoise(p / 260.0) * 0.6 + scNoise(p / 70.0) * 0.4;
		vec4 wash = vec4(0.0);
		// the ground itself changes with the seasons, see ground.ts; this only carries a little of it over the realm colours
		wash += vec4(0.40, 0.62, 0.16, 1.0) * scSeason.x * 0.10 * meadow;
		wash += vec4(0.80, 0.66, 0.28, 1.0) * scSeason.y * 0.13 * meadow;
		wash += vec4(0.74, 0.38, 0.10, 1.0) * scSeason.z * 0.24 * meadow;
		wash = mix(wash, vec4(0.88, 0.92, 0.97, 1.0), scSnow(p) * mix(0.03, 0.24, smoothstep(5.0, 16.0, pixel)));

		// where the land meets the sea: sand as light as the bed of the shallows, or bare rock. A darker wet edge would run round every
		// coast like a drawn line
		float steepCoast = smoothstep(0.22, 0.5, ground.b);
		float inland = -shore + (scNoise(p / 48.0) - 0.5) * 3.2 + (scNoise(p / 330.0) - 0.5) * 5.0;
		// always sand at the water's edge, or the grass below would show as a line along it
		float edgeSand = smoothstep(-1.8, -0.6, shore);
		float strand = max(1.0 - smoothstep(2.6, 5.2, inland), edgeSand);
		vec3 rim = mix(beach, reef * 0.8, steepCoast);
		rim *= 1.0 - 0.34 * scWet(p);
		rim = mix(rim, vec3(0.86, 0.90, 0.95), scSnow(p) * (0.92 - 0.25 * edgeSand));
		wash = mix(wash, vec4(rim, 1.0), strand * max(mix(0.94, 0.85, steepCoast), edgeSand));
		// light and shade of hills and valleys, over the realm colours so that they read on every map
		vec2 rise = (ground.rg * 255.0 - 128.0) / 127.0 * ${LAND_SLOPE.toFixed(1)};
		float lit = dot(normalize(vec3(-rise.x * 1.7, 1.0, -rise.y * 1.7)), toSun) - toSun.y;
		lit *= beam;
		float dark = 0.58 * (1.0 - exp(min(lit, 0.0) * 2.7));
		float bright = clamp(lit * 0.55, 0.0, 0.26);
		// ridges throw long shadows while the sun is low, and hollows see less of the sky
		vec3 around = texture2D(light, clamp(p / halfSize * 0.5 + 0.5, 0.001, 0.999)).rgb;
		vec2 hidden = smoothstep(low.zw - 0.03, low.zw + 0.09, around.rg * 0.8) * low.xy;
		float gloom = max(hidden.x, hidden.y);
		dark = 1.0 - (1.0 - dark) * (1.0 - gloom * 0.46) * (1.0 - around.b * 0.30);
		bright *= 1.0 - gloom;
		// all land rises from the water, so its shading would outline the coasts too; only cliffs keep it
		float inner = max(smoothstep(2.0, 14.0, -shore), steepCoast);
		dark *= mix(0.2, 1.0, inner);
		bright *= inner;
		wash.rgb = wash.rgb * (1.0 - dark) + vec3(0.02, 0.02, 0.05) * dark;
		wash.a += dark * (1.0 - wash.a);
		// sunlight adds to the colours below it instead of veiling them
		wash.rgb = wash.rgb * (1.0 + bright * 0.7) + vec3(0.62, 0.56, 0.36) * bright;
		wash.a += bright * 0.35 * (1.0 - wash.a);
		wash *= land;
		// land and sea share the pixels at the water's edge, so their parts add up and leave no gap
		color += wash.rgb;
		cover = min(1.0, cover + wash.a);
	}

	// clouds pass between the sun and the map
	// thicker ones where it rains or snows
	float overcast = max(scCloud(p), max(shower.x, shower.y * 0.6) * scSun.z) * mix(0.38, 0.30, sea);
	color *= 1.0 - overcast;
	cover += overcast * (1.0 - cover);

	// a shower darkens the ground and hangs a grey veil over it; snow brightens it
	float wet = shower.x * 0.34;
	color *= 1.0 - wet;
	cover += wet * (1.0 - cover);
	float drape = max(shower.x * 0.16, shower.y * 0.30);
	color = mix(color, mix(vec3(0.40, 0.47, 0.54), vec3(0.86, 0.89, 0.94), shower.y / max(shower.x + shower.y, 0.001)), drape);
	cover = mix(cover, 1.0, drape);

	// mist lies in the valleys until the sun has climbed
	float column = scColumn(p.x);
	int west = int(min(column, ${COLUMNS - 2}.0));
	float misty = mix(haze[west], haze[west + 1], column - float(west));
	if (misty > 0.0) {
		float hollow = texture2D(valleys, clamp(p / halfSize * 0.5 + 0.5, 0.0, 1.0)).r;
		float drifting = scNoise(p / 520.0 + scTime * vec2(-0.025, 0.012)) * 0.6 + scNoise(p / 190.0 - scTime * vec2(0.03, 0.01)) * 0.4;
		float fog = misty * land * smoothstep(0.08, 0.75, hollow * (0.55 + 0.9 * drifting)) * smoothstep(0.0, 9.0, -shore) * 0.26; // the rest of it hangs in the air, see air.ts
		color = mix(color, vec3(0.86, 0.88, 0.90), fog);
		cover = mix(cover, 1.0, fog);
	}

	// ground shaded by the scenery on it
	float blocked = texture2D(shade, clamp(p / halfSize * 0.5 + 0.5, 0.0, 1.0)).r * 0.62;
	color *= 1.0 - blocked;
	cover += blocked * (1.0 - cover);

	// lightning throws its light on the water around it
	if (flash.w > 0.0) color += vec3(0.20, 0.25, 0.34) * flash.w * exp(-dot(p - flash.xy, p - flash.xy) / 810000.0);

	// the world fades into sea mist where the atlas ends, and the mist into deep water
	if (outside > -1000.0) {
		float drift = cloud(p / 1500.0 + vec2(time * 0.012, -time * 0.007));
		float wisps = cloud(p / 620.0 + vec2(-time * 0.02, time * 0.011) + drift);
		float mist = smoothstep(-620.0, -40.0, outside + (wisps - 0.5) * 620.0);
		mist = max(mist, smoothstep(-160.0, -10.0, outside));
		vec3 haze = mix(vec3(0.40, 0.47, 0.54), vec3(0.68, 0.70, 0.72), smoothstep(0.25, 0.75, wisps));
		vec3 deep = vec3(0.10, 0.165, 0.225) + 0.05 * (drift - 0.5);
		vec3 far = mix(haze, deep, smoothstep(100.0, 4200.0, outside + (drift - 0.5) * 2200.0));
		color = mix(color, far, mist);
		cover = mix(cover, 1.0, mist);
	}

	gl_FragColor = vec4(color, cover);
}`;

/** Breadth of the sun as its shadows see it, as a share of the shadow map. */
const SOFTNESS = 0.03;

/** Sea, mist and shadows of the map. Sun and colour grading are authored in the editor's scene. */
export class Atmosphere {
	private _sheet: Mesh | null = null;
	private _material: ShaderMaterial | null = null;
	private _coast: Texture | null = null;
	private _shade: Texture | null = null;
	private _climate: Climate | null = null;
	private _plugins: SeasonPlugin[] = [];
	private _mountains: Mountains | null = null;
	private _light: Texture | null = null;
	private _ground: GroundPlugin | null = null;
	/** See `low` in the shader. */
	private _low = new Vector4(0, 0, 1, 1);
	private _reflections: Reflections | null = null;
	private _weather: Weather | null = null;
	private _aurora: Aurora | null = null;
	private _caps: CloudCaps | null = null;
	private _daylight: Daylight | null = null;
	private _valleys: Texture | null = null;
	private _waves: BaseTexture | null = null;
	private _season = new Vector4(0, 0, 0, 0);
	private _moon = new Vector4(0, 1, 0, 0);
	private _sun: DirectionalLight | null;
	private _time = 0;
	private _shadowEye = new Vector3(Infinity, 0, 0);
	private _shadowAge = 0;
	private _shadowStale = false;
	/** Fills up what the sun leaves dark, so that level ground stays equally bright all day. */
	private _fill: HemisphericLight | null = null;
	/** How much of the light comes straight from the sun or the moon, 0..1. */
	private _beam = 1;
	/** Which side the moon stands on: 1 east, -1 west. */
	private _toMoon = 0;
	private _seasoned = false;
	/** Whether the surface of the sea rises and falls close up. */
	private _rolling = true;
	private _still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

	/** `lights` are the buildings with windows to light up at night. */
	public constructor(private _scene: Scene, lights: LitGroup[]) {
		this._sun = _scene.getLightByName("sun") as DirectionalLight | null;

		const shadowMap = this._shadows?.getShadowMap();
		if (shadowMap) {
			// only what stands on the map casts a shadow: the flat tints and lines would darken all land beneath them
			shadowMap.renderListPredicate = (mesh) => (isScenery(mesh.material) || mesh.material?.name === MOUNTAIN_MATERIAL) && mesh.isEnabled() && mesh.isVisible && mesh.getAbsolutePosition().y > -50 && !mesh.name.startsWith("Boulders") && this._castsIntoView(mesh); // the many small rocks would cost more than all trees
			this._shadows!.transparencyShadow = true; // the mountains fade out at the foot
			shedShadows(this._shadows!, () => shed(this._season));
			shadowMap.refreshRate = 0; // redrawn when something moves, see update()
		}

		const backdrop = _scene.getMeshByName("SeaBackdrop") as Mesh | null;
		if (!backdrop) return;
		this._coast = new Texture(COAST_DISTANCE, _scene, true, true, Texture.BILINEAR_SAMPLINGMODE);
		this._coast.wrapU = this._coast.wrapV = Texture.CLAMP_ADDRESSMODE;
		const material = new ShaderMaterial("SultanSea", _scene, { vertex: "sultanSea", fragment: "sultanSea" }, {
			attributes: ["position"],
			uniforms: ["world", "viewProjection", "halfSize", "eye", "ahead", "sun", "sunColor", "time", "scSeason", "fine", "mirrored", "cells", "haze", "flash", "moon", "night", "low", "lifted", "beam", "scSun"],
			samplers: ["coast", "shade", "scClimate", "light", "mirror", "valleys", "waves", ...GROUND_SAMPLERS],
			needAlphaBlending: true,
		});
		material.alphaMode = Constants.ALPHA_PREMULTIPLIED;
		material.backFaceCulling = false;
		material.disableDepthWrite = true;
		material.setTexture("coast", this._coast);
		material.setFloat("fine", 1);
		material.setVector2("halfSize", new Vector2((worldData.width * MAP_SCALE) / 2, (worldData.height * MAP_SCALE) / 2));
		this._material = material;

		this._light = new Texture("/map/light.webp", _scene);
		this._light.wrapU = this._light.wrapV = Texture.CLAMP_ADDRESSMODE;
		material.setTexture("light", this._light);
		material.setVector4("low", this._low);
		bindGround(_scene, material);

		this._reflections = new Reflections(_scene, SHEET_Y, this._coast, new Vector2((worldData.width * MAP_SCALE) / 2, (worldData.height * MAP_SCALE) / 2));
		material.setTexture("mirror", this._reflections.texture);
		material.setFloat("mirrored", 0);

		this._weather = new Weather(_scene, this._still);
		this._daylight = new Daylight(_scene, lights);
		this._valleys = bakeValleys(_scene);
		material.setTexture("valleys", this._valleys);
		air.valleys = this._valleys;
		this._waves = bakeWaves(_scene);
		material.setTexture("waves", this._waves);
		material.setFloat("lifted", 0);
		void swell.load(COAST_DISTANCE, (worldData.width * MAP_SCALE) / 2, (worldData.height * MAP_SCALE) / 2);
		material.setArray4("cells", this._weather.cells);
		material.setVector4("flash", this._weather.flash);
		material.setFloats("haze", this._daylight.haze);
		material.setVector4("moon", this._moon);
		material.setVector2("night", Vector2.Zero());
		this._aurora = new Aurora(_scene);

		this._sheet = new Mesh("SeaSheet", _scene);
		landSurface(200000).applyToMesh(this._sheet);
		this._sheet.position.y = SHEET_Y;
		this._sheet.material = material;
		this._sheet.isPickable = false;
		this._sheet.receiveShadows = false;
		this._sheet.alphaIndex = 1000; // after the tints, borders and roads
		// the mist covers it completely
		backdrop.isVisible = false;

		// trees and hills that would stand on top of the mist
		const halfW = (worldData.width * MAP_SCALE) / 2 - MIST_DEPTH;
		const halfH = (worldData.height * MAP_SCALE) / 2 - MIST_DEPTH;
		for (const mesh of _scene.meshes) {
			if (mesh.parent?.name !== "Decor") continue;
			const { x, z } = mesh.getAbsolutePosition();
			if (Math.abs(x) > halfW || Math.abs(z) > halfH) mesh.isVisible = false;
		}

		shadeModels(_scene);
		this._shade = bakeGroundShade(_scene, halfW + MIST_DEPTH, halfH + MIST_DEPTH);
		material.setTexture("shade", this._shade);

		this._climate = new Climate(_scene, halfW + MIST_DEPTH, halfH + MIST_DEPTH);
		const climate = this._climate.texture;
		material.setTexture("scClimate", climate);
		air.climate = climate;
		const land = _scene.getMaterialByName("SC_MapTerrain");
		if (land) this._ground = new GroundPlugin(land, _scene, this._coast, climate, new Vector2(halfW + MIST_DEPTH, halfH + MIST_DEPTH));
		const props = _scene.getMaterialByName("SC_Props");
		if (props) {
			const half = new Vector2(halfW + MIST_DEPTH, halfH + MIST_DEPTH);
			this._mountains = new Mountains(_scene, props, climate, half);
			this._caps = new CloudCaps(_scene, this._mountains.summits);
			this._plugins.push(new SeasonPlugin(props, climate, half), this._mountains.plugin);
			for (const name of [KIT_MATERIAL, FOLIAGE_MATERIAL, HERB_MATERIAL, WILD_MATERIAL, BARE_MATERIAL, ROCK_MATERIAL]) {
				const other = _scene.getMaterialByName(name);
				if (other) this._plugins.push(new SeasonPlugin(other, climate, half, name !== KIT_MATERIAL && name !== ROCK_MATERIAL, name === WILD_MATERIAL ? 1 : name === BARE_MATERIAL ? 2 : 0));
			}
		}
	}

	/** Where snow lies and what is wet. */
	public get climate(): BaseTexture | null {
		return this._climate?.texture ?? null;
	}

	/** The seasons as they show on the map, see seasonOf. */
	public get season(): Vector4 {
		return this._season;
	}

	public snowAt(x: number, z: number): number {
		return this._climate?.snowAt(x, z) ?? 0;
	}

	/** 0 by day, 1 in the dead of night. */
	public get dark(): number {
		return this._daylight?.dark ?? 0;
	}

	/** The same at a place on the map: evening comes to the east first. */
	public darkAt(x: number): number {
		return this._daylight?.darkAt(x) ?? 0;
	}

	/** Seconds that the wind and the water have been moving. */
	public get time(): number {
		return this._time;
	}

	private get _shadows(): CascadedShadowGenerator | null {
		return (this._sun?.getShadowGenerator() as CascadedShadowGenerator | null) ?? null;
	}

	/** Simpler waves and shadow edges for slow computers. `built` is the detail of what is part of the shaders: changing it makes those of everything in the sun again. */
	public setDetail(detail: Detail, built = detail): void {
		this._material?.setFloat("fine", detail === "Low" ? 0 : 1);
		this._rolling = detail !== "Low";
		if (this._ground) this._ground.fine = detail === "Low" ? 0 : 1;
		if (this._reflections) this._reflections.wanted = detail !== "Low";
		this._weather?.setDetail(detail);
		air.looks = { High: 9, Medium: 6, Low: 0 }[detail];
		const shadows = this._shadows;
		if (!shadows) return;
		// sharp where something touches the ground and softer the further its shadow falls (PCSS)
		if (built === "Low") shadows.usePercentageCloserFiltering = true;
		else shadows.useContactHardeningShadow = true;
		shadows.contactHardeningLightSizeUVRatio = SOFTNESS;
		shadows.penumbraDarkness = 0.3;
		shadows.setDarkness(0.22);
		shadows.filteringQuality = built === "High" ? ShadowGenerator.QUALITY_MEDIUM : ShadowGenerator.QUALITY_LOW;
	}

	/** Something that casts a shadow moved: draw the shadows again soon. */
	public touch(): void {
		this._shadowStale = true;
	}

	/** Whether a shadow of this mesh can reach the part of the map on screen. */
	private _castsIntoView(mesh: AbstractMesh): boolean {
		const camera = this._scene.activeCamera;
		const shadows = this._shadows;
		if (!camera || !shadows) return true;
		const { centerWorld, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
		const p = Vector3.TransformCoordinates(centerWorld, camera.getViewMatrix());
		const depth = this._scene.useRightHandedSystem ? -p.z : p.z;
		const spare = radiusWorld * 4 + SHADOW_LENGTH;
		if (depth < -spare || depth > shadows.shadowMaxZ + spare) return false;
		const half = Math.max(0, depth) * Math.tan(camera.fov / 2) + spare;
		return Math.abs(p.y) < half * 1.1 && Math.abs(p.x) < half * 1.1 * Math.max(1, this._scene.getEngine().getAspectRatio(camera));
	}

	/**
	 * Called every frame with the camera's position, its height above the map, the season (see seasonOf), how much of the
	 * day has passed (0 to 1), whether days go by too fast to show dusk and dawn, the day of the game and how fast the
	 * weather moves on (0 while the game is paused).
	 */
	public update(dt: number, eye: Vector3, height: number, season: Vector4, day: number, steady: boolean, date: number, pace: number): void {
		if (!this._still) this._time += dt / 1000;
		// at top speed a day is a blink: ease from one to the next
		const ease = this._seasoned ? Math.min(1, dt * 0.004) : 1;
		this._season.addInPlace(season.subtract(this._season).scaleInPlace(ease));
		this._seasoned = true;
		this._material?.setVector4("scSeason", this._season);
		for (const plugin of this._plugins) {
			plugin.time = this._time;
			plugin.season.copyFrom(this._season);
		}
		if (this._ground) {
			this._ground.time = this._time;
			this._ground.season.copyFrom(this._season);
		}
		if (this._material && this._sun) {
			this._material.setFloat("time", this._time);
			// from higher up nobody would see the water rise
			swell.share = this._rolling ? Math.max(0, Math.min(1, (3400 - height) / 1400)) * (1 - 0.88 * this._season.w) : 0; // ice holds the waves down
			swell.time = this._time;
			this._material.setFloat("lifted", swell.share);
			this._material.setVector3("eye", eye);
			this._material.setVector2("ahead", heading.ahead);
			this._mountains?.face();
			this._weather?.update(dt, this._time, eye, height, this._season.w, 1 - this.dark, pace);
			if (this._weather) this._climate?.update(date, (dt / 1000) * pace, season.w, this._weather.cells);
			this._daylight?.update(dt, day * 24, this._time, steady, this._season.w, eye, date);
			this._followSun(day * 24, eye.x, date);
			if (this._daylight) {
				this._material.setFloats("haze", this._daylight.haze);
				air.haze = this._daylight.haze;
				air.day = this._daylight.day;
			}
			air.time = this._time;
			air.winter = this._season.w;
			air.light.set(this._sun.diffuse.r, this._sun.diffuse.g, this._sun.diffuse.b).scaleInPlace(this._beam);
			// the moon stands wherever its light falls on the water in the upper half of the view
			const view = this._scene.activeCamera?.getForwardRay(1).direction;
			if (view) this._moon.set(view.x + heading.ahead.y * this._toMoon * 0.45, -view.y * 0.86, view.z - heading.ahead.x * this._toMoon * 0.45, this.dark * (0.08 + 0.92 * moonlight(date)));
			if (view) air.reach = eye.y / Math.max(0.1, -view.y);
			this._aurora?.update(this._time, date, this.dark, this._season.w);
			this._caps?.update(this._time);
			this._material.setVector2("night", nights.set(this.dark, this._aurora?.strength ?? 0));
			this._material.setVector4("moon", this._moon);
			if (this._weather) {
				this._material.setArray4("cells", this._weather.cells);
				this._material.setVector4("flash", this._weather.flash);
			}
			this._material.setFloat("mirrored", this._reflections?.update(height) ?? 0);
			this._material.setVector3("sun", this._sun.direction);
			this._material.setFloat("beam", this._beam);
			this._material.setVector4("scSun", cloudSun);
			this._material.setColor3("sunColor", this._sun.diffuse.scale(this._beam));
		}

		// spend the shadow map on what is in view; in steps, because a change re-evaluates every lit material
		const shadows = this._shadows;
		const camera = this._scene.activeCamera;
		const top = camera ? Math.asin(Math.min(1, -camera.getForwardRay(1).direction.y)) - camera.fov / 2 : 1; // how far below the horizon the view ends
		const deep = Math.max(2.4, Math.min(6, 1.05 / Math.sin(Math.max(0.05, top))));
		const reach = 3000 * Math.pow(1.3, Math.ceil(Math.log((height * deep) / 3000) / Math.log(1.3)));
		if (shadows instanceof CascadedShadowGenerator && Math.abs(shadows.shadowMaxZ - reach) > 1) shadows.shadowMaxZ = reach;
		// nothing stands nearer than the highest peaks. Babylon can measure this too, but then the processor waits for the
		// graphics card in every frame, which cost a third of the frame rate
		if (shadows instanceof CascadedShadowGenerator && camera) {
			shadows.autoCalcDepthBounds = false;
			const range = camera.maxZ - camera.minZ;
			shadows.setMinMaxDistance(Math.max(0, height * 0.85 - TALLEST - camera.minZ) / range, Math.min(1, (reach - camera.minZ) / range));
		}

		// a still view keeps its shadows; the slow beat picks up new markers and scenery
		this._shadowAge += dt;
		// armies march and the sun turns all the time, but too slowly for anyone to see twelve steps a second
		if (!eye.equalsWithEpsilon(this._shadowEye, 0.01) || this._shadowAge > (this._shadowStale ? 80 : 500)) {
			this._shadowEye.copyFrom(eye);
			this._shadowAge = 0;
			this._shadowStale = false;
			this._shadows?.getShadowMap()?.resetRefreshCounter();
		}
	}

	/**
	 * Turns the light to where the sun stands over the place the player looks at, or the moon when it has set. In between
	 * hardly any light has a direction, so nobody sees the one take over from the other.
	 */
	private _followSun(hour: number, x: number, date: number): void {
		const sun = this._sun!, share = this._daylight?.share ?? 0;
		const ramp = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));
		sunAt(localHour(hour, x), date, toLight);
		const up = toLight.y, east = toLight.x / Math.max(0.01, Math.hypot(toLight.x, toLight.z)), night = up < -0.04;
		this._toMoon = -east;
		let beam = night ? (0.12 + 0.55 * moonlight(date)) * ramp(-up, 0.06, 0.3) : ramp(up, -0.02, 0.26);
		if (night) toLight.scaleInPlace(-1);
		const flat = Math.hypot(toLight.x, toLight.z);
		toLight.y = Math.max(LOWEST, toLight.y);
		const squeeze = Math.sqrt(1 - Math.min(1, toLight.y * toLight.y)) / Math.max(0.001, flat);
		toLight.x *= squeeze;
		toLight.z *= squeeze;
		if (share < 0.999) {
			Vector3.LerpToRef(sunAt(STILL, date, toStill), toLight, share, toLight);
			toLight.y = Math.max(LOWEST, toLight.y);
			toLight.normalize();
			beam = 1 + (beam - 1) * share;
		}
		this._beam = beam;

		// in small steps, as every one draws the shadows again
		if (Math.abs(sun.direction.x + toLight.x) + Math.abs(sun.direction.y + toLight.y) + Math.abs(sun.direction.z + toLight.z) > 0.008) {
			sun.direction = toLight.scale(-1);
			this.touch();
		}
		sun.intensity = beam * LEVEL / toLight.y; // stronger the flatter it falls, which leaves level ground as it is
		sun.specular.set((GLEAM[0] * toLight.y) / LEVEL, (GLEAM[1] * toLight.y) / LEVEL, (GLEAM[2] * toLight.y) / LEVEL);
		// gold while it is low, silver by night
		const [low, moonlit] = [(1 - ramp(up, 0.05, 0.42)) * share, night ? share : 0];
		sun.diffuse.set(1 - 0.24 * moonlit, 0.92 - 0.12 * low + 0.10 * moonlit, 0.78 - 0.24 * low + 0.46 * moonlit);
		if (!this._fill) {
			this._fill = new HemisphericLight("SkyFill", Vector3.Up(), this._scene);
			this._fill.diffuse.set(1, 0.93, 0.82);
			this._fill.groundColor.set(0.42, 0.42, 0.44);
			this._fill.specular.set(0, 0, 0);
		}
		this._fill.intensity = Math.max(SKYLIGHT, 1.05 - beam * LEVEL);

		cloudSun.set((toLight.x / toLight.y) * CLOUDS, (toLight.z / toLight.y) * CLOUDS, Math.min(1, beam * 1.5), 0.16 * (1 - beam));
		// ridges throw their longest shadows eastwards and westwards, see light.webp
		const long = night ? 0 : ramp(up, 0, 0.1) * (1 - ramp(up, 0.4, 0.6)) * share;
		const rise = Math.max(0.06, Math.min(0.9, up / Math.max(0.05, flat)));
		this._low.set(long * ramp(east, 0.25, 0.85), long * ramp(-east, 0.25, 0.85), rise, rise);
		this._material!.setVector4("low", this._low);
	}

	public dispose(): void {
		this._fill?.dispose();
		this._sheet?.dispose();
		this._material?.dispose();
		this._coast?.dispose();
		this._shade?.dispose();
		this._climate?.dispose();
		this._light?.dispose();
		this._mountains?.dispose();
		this._reflections?.dispose();
		this._weather?.dispose();
		this._aurora?.dispose();
		this._caps?.dispose();
		this._daylight?.dispose();
		this._valleys?.dispose();
		air.valleys = air.climate = null;
		this._waves?.dispose();
		swell.share = 0;
	}
}

const toLight = new Vector3();
const toStill = new Vector3();
const nights = new Vector2();
