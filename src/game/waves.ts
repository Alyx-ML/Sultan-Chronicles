import "@babylonjs/core/Engines/Extensions/engine.rawTexture";

import { Scene } from "@babylonjs/core/scene";
import { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";

/**
 * Waves of the open sea. The spectrum (after Elfouhaily and others), the sideways pull that sharpens the crests and the
 * fast Fourier transform follow David Li's "waves", https://github.com/dli/waves, Copyright (c) 2014 David Li, used under
 * the MIT licence; see public/licenses.txt.
 *
 * His program works the sea out anew for every picture. Here every wave runs through a whole number of cycles in one
 * loop, so the loop is worked out once at the start and then only looked up, which costs next to nothing.
 */

/** Points along one side of the patch and pictures in the loop; both powers of two. */
const SIDE = 128;
const FRAMES = 64;
/** Whole waves of the longest strong swell across the patch, and how often they pass in one loop. */
const PEAK = 5;
const CYCLES = 4;
/** The finest waves kept, in whole waves across the patch: finer ones pass too fast for the pictures of the loop. */
const FINEST = 44;
const WIND = 10; // metres a second
const G = 9.81, KM = 370, CM = 0.23, OMEGA = 0.84;
/** How strongly the crests are drawn together. */
const CHOPPY = 0.34;
/** Standard deviations from the middle of a byte to its end. */
const RANGE = 4;

/** Strength of the wave with n and m whole waves along the two sides of the patch; the wind blows along the first. */
function strength(n: number, m: number): number {
	const kp = G * (OMEGA / WIND) ** 2;
	const k = (Math.hypot(n, m) / PEAK) * kp;
	const speed = (q: number) => Math.sqrt(G * q * (1 + (q / KM) ** 2)) / q;
	const c = speed(k), cp = speed(kp);
	const lpm = Math.exp(-1.25 * (kp / k) ** 2);
	const sigma = 0.08 * (1 + 4 * OMEGA ** -3);
	const peaked = 1.7 ** Math.exp((-((Math.sqrt(k / kp) - 1) ** 2) / 2) * sigma ** 2);
	const long = 0.5 * 0.006 * Math.sqrt(OMEGA) * (cp / c) * lpm * peaked * Math.exp((-OMEGA / Math.sqrt(10)) * (Math.sqrt(k / kp) - 1));
	const z0 = ((0.000037 * WIND ** 2) / G) * (WIND / cp) ** 0.9;
	const drag = (0.41 * WIND) / Math.log(10 / z0);
	const alpha = 0.01 * (drag < CM ? 1 + Math.log(drag / CM) : 1 + 3 * Math.log(drag / CM));
	const short = 0.5 * alpha * (CM / c) * Math.exp(-0.25 * (k / KM - 1) ** 2) * lpm;
	const spread = Math.tanh(Math.log(2) / 4 + 4 * (c / cp) ** 2.5 + ((0.13 * drag) / CM) * (CM / c) ** 2.5);
	const along = n / Math.hypot(n, m);
	const s = (k ** -4 * (long + short) * (1 + spread * (2 * along * along - 1))) / (2 * Math.PI);
	// hardly any wave runs against the wind
	return Math.sqrt(Math.max(0, s) / 2) * (along > 0 ? 1 : 0.12);
}

const REVERSED = Uint16Array.from({ length: SIDE }, (_, i) => {
	let out = 0;
	for (let bit = 1, from = i; bit < SIDE; bit <<= 1, from >>= 1) out = (out << 1) | (from & 1);
	return out;
});
const COS = Float64Array.from({ length: SIDE / 2 }, (_, i) => Math.cos((i / SIDE) * Math.PI * 2));
const SIN = Float64Array.from({ length: SIDE / 2 }, (_, i) => Math.sin((i / SIDE) * Math.PI * 2));

/** Turns a line of wave strengths into heights, in place. */
function transformLine(re: Float64Array, im: Float64Array, from: number, step: number): void {
	for (let i = 0; i < SIDE; i++) {
		const j = REVERSED[i];
		if (j <= i) continue;
		const a = from + i * step, b = from + j * step;
		[re[a], re[b]] = [re[b], re[a]];
		[im[a], im[b]] = [im[b], im[a]];
	}
	for (let half = 1; half < SIDE; half *= 2) {
		const stride = SIDE / 2 / half;
		for (let start = 0; start < SIDE; start += half * 2) {
			for (let k = 0; k < half; k++) {
				const c = COS[k * stride], s = SIN[k * stride];
				const a = from + (start + k) * step, b = a + half * step;
				const x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
				re[b] = re[a] - x;
				im[b] = im[a] - y;
				re[a] += x;
				im[a] += y;
			}
		}
	}
}

function transform(re: Float64Array, im: Float64Array): void {
	for (let y = 0; y < SIDE; y++) transformLine(re, im, y * SIDE, 1);
	for (let x = 0; x < SIDE; x++) transformLine(re, im, x, SIDE);
}

const COUNT = SIDE * SIDE;
const wrap = (i: number) => i & (SIDE - 1);

/** Works out the loop picture by picture, so that it can be spread over a few moments. */
export function* waveLoop(): Generator<number, Uint8Array> {
	let seed = 1622;
	const random = () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
	interface Wave { i: number; back: number; n: number; m: number; tall: number; start: number; turns: number }
	const waves: Wave[] = [];
	for (let m = -FINEST; m <= FINEST; m++) {
		for (let n = -FINEST; n <= FINEST; n++) {
			const k = Math.hypot(n, m);
			if (k < 1 || k > FINEST) continue;
			const start = random() * Math.PI * 2;
			waves.push({ i: wrap(m) * SIDE + wrap(n), back: wrap(-m) * SIDE + wrap(-n), n: n / k, m: m / k, tall: strength(n, m), start, turns: Math.max(1, Math.round(CYCLES * Math.sqrt(k / PEAK))) });
		}
	}

	const out = new Uint8Array(COUNT * 4 * FRAMES);
	const foam = new Float32Array(COUNT * FRAMES);
	const [re, im, re2, im2] = [0, 1, 2, 3].map(() => new Float64Array(COUNT));
	const [tall, east, north] = [0, 1, 2].map(() => new Float32Array(COUNT));
	let [pull, high, steep] = [0, 0, 0];
	for (let f = 0; f < FRAMES; f++) {
		for (const part of [re, im, re2, im2]) part.fill(0);
		for (const w of waves) {
			const phase = w.start - (f / FRAMES) * Math.PI * 2 * w.turns; // runs with the wind
			const a = w.tall * Math.cos(phase), b = w.tall * Math.sin(phase);
			// the height in the real part of the first field, the pull along both sides in the other two
			re[w.i] += a - a * w.n;
			im[w.i] += b - b * w.n;
			re[w.back] += a + a * w.n;
			im[w.back] -= b + b * w.n;
			re2[w.i] += -b * w.m;
			im2[w.i] += a * w.m;
			re2[w.back] += -b * w.m;
			im2[w.back] -= a * w.m;
		}
		transform(re, im);
		transform(re2, im2);
		if (!pull) {
			let sum = 0;
			for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
				const i = y * SIDE + x;
				sum += ((im[y * SIDE + wrap(x + 1)] - im[y * SIDE + wrap(x - 1)] + re2[wrap(y + 1) * SIDE + x] - re2[wrap(y - 1) * SIDE + x]) / 2) ** 2;
				high += re[i] ** 2;
			}
			pull = CHOPPY / Math.sqrt(sum / COUNT);
			high = Math.sqrt(high / COUNT);
		}
		const read = (field: Float64Array, u: number, v: number) => {
			const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
			const [x0, x1, y0, y1] = [wrap(i), wrap(i + 1), wrap(j) * SIDE, wrap(j + 1) * SIDE];
			return (field[y0 + x0] * (1 - a) + field[y0 + x1] * a) * (1 - b) + (field[y1 + x0] * (1 - a) + field[y1 + x1] * a) * b;
		};
		// the water at a place was drawn there from beside it: that makes crests narrow and troughs wide
		for (let y = 0; y < SIDE; y++) {
			for (let x = 0; x < SIDE; x++) {
				let [u, v] = [x, y];
				for (let round = 0; round < 3; round++) [u, v] = [x - pull * read(im, u, v), y - pull * read(re2, u, v)];
				const i = y * SIDE + x;
				tall[i] = read(re, u, v);
				const xx = 1 + (pull * (read(im, u + 1, v) - read(im, u - 1, v))) / 2, yy = 1 + (pull * (read(re2, u, v + 1) - read(re2, u, v - 1))) / 2;
				const xy = (pull * (read(im, u, v + 1) - read(im, u, v - 1))) / 2, yx = (pull * (read(re2, u + 1, v) - read(re2, u - 1, v))) / 2;
				// where the surface is pressed together it breaks
				foam[f * COUNT + i] = Math.max(0, Math.min(1, (0.62 - (xx * yy - xy * yx)) / 0.6));
			}
		}
		for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
			east[y * SIDE + x] = tall[y * SIDE + wrap(x + 1)] - tall[y * SIDE + wrap(x - 1)];
			north[y * SIDE + x] = tall[wrap(y + 1) * SIDE + x] - tall[wrap(y - 1) * SIDE + x];
		}
		// both slopes share one measure, so that waves keep their direction
		if (!steep) steep = Math.sqrt(east.reduce((sum, e, i) => sum + e * e + north[i] ** 2, 0) / COUNT / 2);
		const pack = (value: number) => Math.max(0, Math.min(255, Math.round((value / RANGE) * 127.5 + 127.5)));
		for (let i = 0; i < COUNT; i++) {
			const at = (f * COUNT + i) * 4;
			out[at] = pack(east[i] / steep);
			out[at + 1] = pack(north[i] / steep);
			out[at + 2] = pack(tall[i] / high);
		}
		yield f;
	}
	// foam stays behind for a while after the crest has passed; twice round, because the loop has no beginning
	const left = new Float32Array(COUNT);
	for (let f = 0; f < FRAMES * 2; f++) {
		for (let i = 0; i < COUNT; i++) {
			const at = (f % FRAMES) * COUNT + i;
			left[i] = Math.max(foam[at], left[i] * 0.8);
			if (f >= FRAMES) out[at * 4 + 3] = Math.round(left[i] * 255);
		}
	}
	return out;
}

/** The loop as a stack of pictures: slopes along x and y, height, foam. The sea is calm until it is there. */
export function bakeWaves(scene: Scene): RawTexture2DArray {
	const calm = new Uint8Array(COUNT * 4 * FRAMES);
	for (let i = 0; i < calm.length; i += 4) calm[i] = calm[i + 1] = calm[i + 2] = 128;
	const texture = RawTexture2DArray.CreateRGBATexture(calm, SIDE, SIDE, FRAMES, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
	texture.name = "SeaWaves";
	texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
	texture.anisotropicFilteringLevel = 4;
	const loop = waveLoop();
	const work = () => {
		if (scene.isDisposed || !texture.getInternalTexture()) return;
		const until = performance.now() + 8;
		let step = loop.next();
		while (!step.done && performance.now() < until) step = loop.next();
		if (step.done) {
			texture.update(step.value);
			swell.pictures = step.value;
		} else setTimeout(work, 0);
	};
	setTimeout(work, 0);
	return texture;
}

/** Width of the copy of the patch that lifts the surface, the way it runs and the seconds in its loop. */
const LONG = { size: 2300, x: 0.921, y: 0.39, loop: 30 };
const SWELL = `${LONG.size.toFixed(1)}, vec2(${LONG.x}, ${LONG.y}), ${LONG.loop.toFixed(1)}`;
/** Height of the swell, and how far the open sea lies above the painted one, so that no trough reaches down to it. */
const HIGH = 3.6, RAISED = 5.5;
/** The swell dies out between these distances to the shore, in atlas pixels, and towards the end of the map. */
const SHELTER = [7, 32], MARGIN = 500;

/** Reads the loop; needs \`time\`. */
const LOOKUP = `
uniform highp sampler2DArray waves;
vec2 seaTurned(vec2 p, vec2 turn) {
	return vec2(p.x * turn.x + p.y * turn.y, p.y * turn.x - p.x * turn.y);
}
`;

export const WAVES_VERTEX_GLSL = `${LOOKUP}
float seaSwell(vec2 p, float size, vec2 turn, float loop) {
	vec2 q = seaTurned(p, turn) / size;
	float f = fract(time / loop) * ${FRAMES.toFixed(1)}, a = floor(f);
	// a coarse copy: the corners of the surface lie too far apart for small waves
	float h = mix(textureLod(waves, vec3(q, a), 1.6).z, textureLod(waves, vec3(q, mod(a + 1.0, ${FRAMES.toFixed(1)})), 1.6).z, f - a);
	return (h - 0.5) * ${(RANGE * 2).toFixed(1)};
}
// how far the surface stands above the flat sea; shore in atlas pixels
float seaLift(vec2 p, vec2 halfSize, float shore) {
	vec2 inside = halfSize - abs(p);
	float open = smoothstep(${SHELTER.map((v) => v.toFixed(1)).join(", ")}, shore) * smoothstep(0.0, ${MARGIN.toFixed(1)}, min(inside.x, inside.y));
	return open > 0.0 ? open * (${RAISED.toFixed(1)} + ${HIGH.toFixed(1)} * seaSwell(p, ${SWELL})) : 0.0;
}`;

const smooth = (a: number, b: number, v: number) => {
	const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

/** The same surface for whatever floats on it. */
class Swell {
	public time = 0;
	/** 0 is a flat sea, 1 the full swell. */
	public share = 0;
	public pictures: Uint8Array | null = null;
	private _coast: { data: Uint8ClampedArray; width: number; height: number } | null = null;
	private _half = { x: 1, y: 1 };

	/** Reads the distances to the shore, see coast-data.ts. */
	public async load(coast: string, x: number, y: number): Promise<void> {
		this._half = { x, y };
		const image = new Image();
		image.src = coast;
		await image.decode();
		const canvas = document.createElement("canvas");
		canvas.width = image.width;
		canvas.height = image.height;
		const context = canvas.getContext("2d", { willReadFrequently: true })!;
		context.drawImage(image, 0, 0);
		this._coast = context.getImageData(0, 0, image.width, image.height);
	}

	/** How far the water stands above the flat sea at a place. */
	public lift(x: number, z: number): number {
		if (!this.share || !this.pictures || !this._coast) return 0;
		const { data, width, height } = this._coast, half = this._half;
		const column = Math.floor(((x / half.x) * 0.5 + 0.5) * width), row = Math.floor((0.5 - (z / half.y) * 0.5) * height);
		if (column < 0 || row < 0 || column >= width || row >= height) return 0;
		const open = smooth(SHELTER[0], SHELTER[1], (data[(row * width + column) * 4] - 128) / 2) * smooth(0, MARGIN, Math.min(half.x - Math.abs(x), half.y - Math.abs(z)));
		if (!open) return 0;
		const u = ((x * LONG.x + z * LONG.y) / LONG.size) * SIDE - 0.5, v = ((z * LONG.x - x * LONG.y) / LONG.size) * SIDE - 0.5;
		const f = ((this.time / LONG.loop) % 1) * FRAMES, now = Math.floor(f), i = Math.floor(u), j = Math.floor(v);
		const at = (frame: number, a: number, b: number) => this.pictures![((frame % FRAMES) * COUNT + wrap(b) * SIDE + wrap(a)) * 4 + 2];
		const picture = (frame: number) => (at(frame, i, j) * (1 - u + i) + at(frame, i + 1, j) * (u - i)) * (1 - v + j) + (at(frame, i, j + 1) * (1 - u + i) + at(frame, i + 1, j + 1) * (u - i)) * (v - j);
		const tall = ((picture(now) * (1 - f + now) + picture(now + 1) * (f - now)) / 255 - 0.5) * RANGE * 2;
		return this.share * open * (RAISED + HIGH * tall);
	}
}

/** The swell of the running game. */
export const swell = new Swell();

/** One copy of the patch at a place: slope along x and z and height, in standard deviations, and foam from 0 to 1. */
export const WAVES_GLSL = `${LOOKUP}
// size: width of the copy; turn: cosine and sine of the way it runs; loop: seconds until it repeats.
// dx and dy are the steps to the next pixel, given by hand so that it can be read inside a branch
vec4 seaWaves(vec2 p, vec2 dx, vec2 dy, float size, vec2 turn, float loop) {
	vec2 q = seaTurned(p, turn) / size, qx = seaTurned(dx, turn) / size, qy = seaTurned(dy, turn) / size;
	float f = fract(time / loop) * ${FRAMES.toFixed(1)}, a = floor(f);
	vec4 w = mix(textureGrad(waves, vec3(q, a), qx, qy), textureGrad(waves, vec3(q, mod(a + 1.0, ${FRAMES.toFixed(1)})), qx, qy), f - a);
	w.xyz = (w.xyz - 0.5) * ${(RANGE * 2).toFixed(1)};
	return vec4(w.x * turn.x - w.y * turn.y, w.x * turn.y + w.y * turn.x, w.z, w.w);
}
vec4 seaLong(vec2 p, vec2 dx, vec2 dy) {
	return seaWaves(p, dx, dy, ${SWELL});
}`;
