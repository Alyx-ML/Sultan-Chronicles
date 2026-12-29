import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";

import { HALF_W } from "./relief";
import { dateOf } from "./sim";

/** Where the sun stands. Only for looks: the rules know one clock for the whole map. */

/** Hours by which the east edge of the map is ahead of the west edge. Real time zones would hardly show on a map this small. */
const ACROSS = 2;
/** The map lies about as far north as the Mediterranean. */
const LATITUDE = (38 * Math.PI) / 180;
/** Places from west to east for which the light is worked out; the shaders blend between them. */
export const COLUMNS = 9;

/** What the clouds need to throw their shadows: how far these fall from the cloud (x, z), how dark they are and how blurred. One for the whole game. */
export const cloudSun = new Vector4(0, 0, 1, 0);

/** The time of day at a place, 0 to 24, when the game's clock shows `hour`. */
export function localHour(hour: number, x: number): number {
	return (hour + (Math.max(-1, Math.min(1, x / HALF_W)) * ACROSS) / 2 + 24) % 24;
}

/** How much of the moon is lit on a day, 0 at new moon and 1 when it is full. */
export function moonlight(day: number): number {
	const since = (dateOf(Math.floor(day)).getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000 + (day - Math.floor(day));
	return 0.5 - 0.5 * Math.cos((since / 29.530588) * Math.PI * 2);
}

/** Direction to the sun: x east, y up, z north, of length 1. The moon stands opposite, whatever its phase: only its light changes. */
export function sunAt(hour: number, day: number, out: Vector3): Vector3 {
	const date = dateOf(Math.floor(day));
	const ofYear = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000;
	const tilt = -0.4091 * Math.cos(((ofYear + 10) / 365) * Math.PI * 2);
	const turn = ((hour - 12) / 12) * Math.PI;
	return out.set(
		-Math.cos(tilt) * Math.sin(turn),
		Math.sin(LATITUDE) * Math.sin(tilt) + Math.cos(LATITUDE) * Math.cos(tilt) * Math.cos(turn),
		Math.cos(LATITUDE) * Math.sin(tilt) - Math.sin(LATITUDE) * Math.cos(tilt) * Math.cos(turn),
	);
}

/** For shaders: place 0..COLUMNS-1 between the values of the columns, from x on the map. */
export const COLUMN_GLSL = `
float scColumn(float x) {
	return clamp(x / ${(HALF_W * 2).toFixed(1)} + 0.5, 0.0, 1.0) * ${(COLUMNS - 1).toFixed(1)};
}`;
/** East or west of the middle, in units of the map, of every column. */
export const COLUMN_X = Array.from({ length: COLUMNS }, (_, i) => (i / (COLUMNS - 1)) * HALF_W * 2 - HALF_W);
