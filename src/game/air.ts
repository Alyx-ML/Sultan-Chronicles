import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import type { Camera } from "@babylonjs/core/Cameras/camera";
import { Effect } from "@babylonjs/core/Materials/effect";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";

import { HALF_H, HALF_W } from "./relief";
import { CLOUD_GLSL, WEATHER_GLSL } from "./seasons";
import { COLUMNS, COLUMN_GLSL, cloudSun } from "./sun";

/**
 * The air between the camera and the map, laid over the finished picture by its depth: distance that turns paler and
 * bluer, morning mist in the valleys, banks at the foot of the mountains and sunbeams between the clouds. In the same
 * pass, ambient occlusion darkens creases and the feet of things. See temporal-upscaler.ts, which runs it.
 */

/** Clouds hang this high, in units of the map. */
export const CLOUDS = 620;
/** Highest land that the green channel of the valleys can hold. */
export const VALLEY_TOP = 400;

/** What the weather and the hour make of the air. One for the whole game, filled in by the atmosphere. */
export const air = {
	/** See bakeValleys in weather.ts. */
	valleys: null as BaseTexture | null,
	climate: null as BaseTexture | null,
	haze: new Array<number>(COLUMNS).fill(0),
	/** Tint and darkness from west to east. */
	day: new Array<number>(COLUMNS * 4).fill(1),
	/** Colour and strength of the light that comes straight from the sun or the moon. */
	light: new Vector3(1, 1, 1),
	winter: 0,
	time: 0,
	/** Distance from the camera to the place it looks at. */
	reach: 3000,
	/** Places along the view at which the sunbeams are looked up; 0 leaves them out. */
	looks: 8,
};

Effect.ShadersStore.sultanAirFragmentShader = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform highp sampler2D depthSampler;
uniform vec4 lens; // the projection: width, height, and how depth is squeezed
uniform vec2 size;
uniform vec2 turn; // which frame this is, how strong the occlusion is
uniform mat4 stand; // the camera in the world
uniform sampler2D valleys; // how deep in a valley, height of the land, how near the mountains
uniform sampler2D scClimate;
uniform vec2 scHalf;
uniform vec4 scSun;
uniform float scTime;
uniform vec4 state; // distance to the middle of the view, winter, looks along a sunbeam
uniform vec3 light;
uniform float haze[${COLUMNS}];
uniform vec4 day[${COLUMNS}];
${WEATHER_GLSL}${CLOUD_GLSL}${COLUMN_GLSL}
#define LOOKS 12
vec3 placeAt(ivec2 cell) {
	cell = clamp(cell, ivec2(0), ivec2(size) - 1);
	float z = lens.w / (texelFetch(depthSampler, cell, 0).r * 2.0 - 1.0 - lens.z);
	return vec3(((vec2(cell) + 0.5) / size * 2.0 - 1.0) * z / lens.xy, z);
}
void main(void) {
	ivec2 cell = ivec2(gl_FragCoord.xy);
	vec4 color = texelFetch(textureSampler, cell, 0);
	bool empty = texelFetch(depthSampler, cell, 0).r > 0.99999;
	vec3 here = placeAt(cell);
	float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * turn.x, vec2(0.06711056, 0.00583715))));
	if (!empty && turn.y > 0.0) {
		// the slope from the nearer neighbour on either side, or edges would bend it
		vec3 r = placeAt(cell + ivec2(1, 0)) - here, l = here - placeAt(cell - ivec2(1, 0));
		vec3 u = placeAt(cell + ivec2(0, 1)) - here, d = here - placeAt(cell - ivec2(0, 1));
		vec3 normal = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
		if (dot(normal, here) > 0.0) normal = -normal;
		float reach = clamp(here.z * 0.022, 7.0, 60.0);
		float wide = reach / here.z * lens.y * 0.5 * size.y;
		float hidden = 0.0;
		for (int i = 0; i < LOOKS; i++) {
			float t = (float(i) + grain) / float(LOOKS), a = (float(i) * 2.4 + grain * 6.2832);
			vec3 to = placeAt(cell + ivec2(round(vec2(cos(a), sin(a)) * max(1.5, wide * t)))) - here;
			float far = dot(to, to);
			hidden += max(0.0, dot(to, normal) / sqrt(far + 0.0001) - 0.12) * max(0.0, 1.0 - far / (reach * reach));
		}
		color.rgb *= max(0.0, 1.0 - hidden * turn.y / float(LOOKS));
	}

	vec3 eye = stand[3].xyz;
	vec3 ray = normalize(mat3(stand) * vec3((vUV * 2.0 - 1.0) / lens.xy, 1.0));
	float long_ = empty ? eye.y / max(-ray.y, 0.05) : length(here);
	vec3 p = eye + ray * long_;
	float column = scColumn(p.x);
	int west = int(min(column, ${COLUMNS - 2}.0));
	vec4 hour = mix(day[west], day[west + 1], column - float(west));
	float misty = mix(haze[west], haze[west + 1], column - float(west));

	// mist lies on the ground and thins out upwards, so that crowns, roofs and peaks stand out of it
	vec4 valley = texture2D(valleys, clamp(p.xz / scHalf * 0.5 + 0.5, 0.0, 1.0));
	float inside = 1.0 - smoothstep(0.985, 1.0, max(abs(p.x) / scHalf.x, abs(p.z) / scHalf.y));
	float above = max(0.0, p.y - 10.0 - valley.g * ${VALLEY_TOP.toFixed(1)});
	float drifting = scNoise(p.xz / 520.0 + scTime * vec2(-0.025, 0.012)) * 0.6 + scNoise(p.xz / 190.0 - scTime * vec2(0.03, 0.01)) * 0.4;
	float hollow = misty * smoothstep(0.08, 0.75, valley.r * (0.55 + 0.9 * drifting)) * exp(-above / 26.0) * 0.55;
	float foot = smoothstep(0.05, 0.8, valley.b) * smoothstep(0.22, 0.72, drifting + valley.b * 0.12) * (0.42 + 0.4 * misty + 0.15 * state.y) * exp(-above / 38.0) * (1.0 - 0.75 * smoothstep(4000.0, 9000.0, state.x)); // circles around every mountain from high up
	vec3 white = mix(vec3(0.80, 0.84, 0.89), vec3(0.93, 0.90, 0.85), misty) * hour.rgb;
	color.rgb = mix(color.rgb, white, max(hollow, foot) * inside);

	// every ridge further away is a little paler and bluer, the heights rise out of the thickest of it
	float away = max(0.0, long_ / state.x - 0.95);
	float pale = (1.0 - exp(-away * (0.42 + 0.35 * misty + 0.12 * state.y))) * mix(1.0, 0.62, smoothstep(60.0, 320.0, p.y)) * 0.72;
	color.rgb = mix(color.rgb, vec3(0.60, 0.71, 0.83) * hour.rgb, pale);

	// where the sun finds a gap in the clouds its light shows in the air
	int looks = int(state.z);
	if (looks > 0 && scSun.z > 0.05) {
		float from = eye.y > ${CLOUDS.toFixed(1)} ? (eye.y - ${CLOUDS.toFixed(1)}) / max(-ray.y, 0.05) : 0.0;
		float through = max(0.0, long_ - from), lit = 0.0, most = 0.0;
		for (int i = 0; i < looks; i++) {
			vec3 q = eye + ray * (from + through * (float(i) + grain) / float(looks));
			float dense = 1.0 - 0.6 * q.y / ${CLOUDS.toFixed(1)};
			lit += (1.0 - scClouds(q.xz + scSun.xy * (1.0 - q.y / ${CLOUDS.toFixed(1)}), scSun.w)) * dense;
			most += dense;
		}
		// the flatter the sun, the longer its way through the air
		float slant = clamp(length(scSun.xy) / 1400.0, 0.15, 1.0);
		float shaft = smoothstep(0.35, 1.0, lit / max(most, 0.001)) * scSun.z * min(1.0, through / 1900.0);
		color.rgb += light * hour.rgb * shaft * slant * 0.16;
	}
	gl_FragColor = color;
}`;

export const AIR_UNIFORMS = ["lens", "size", "turn", "stand", "scHalf", "scSun", "scTime", "state", "light", "haze", "day"];
export const AIR_SAMPLERS = ["depthSampler", "valleys", "scClimate"];

export function bindAir(effect: Effect, camera: Camera): void {
	effect.setMatrix("stand", camera.getWorldMatrix());
	if (air.valleys) effect.setTexture("valleys", air.valleys);
	if (air.climate) effect.setTexture("scClimate", air.climate);
	effect.setFloat2("scHalf", HALF_W, HALF_H);
	effect.setVector4("scSun", cloudSun);
	effect.setFloat("scTime", air.time);
	effect.setFloat4("state", air.reach, air.winter, air.looks, 0);
	effect.setVector3("light", air.light);
	effect.setFloatArray("haze", air.haze as unknown as Float32Array);
	effect.setFloatArray4("day", air.day as unknown as Float32Array);
}
