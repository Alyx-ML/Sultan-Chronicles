import { VOLUMES, prefs } from "./prefs";

/** Paper, coins and sealing wax, made on the spot: no files to load. */

let context: AudioContext | null = null;
let hiss: AudioBuffer | null = null;

/** Browsers allow sound only after a click or a key, and every call here follows one. */
function open(): { ctx: AudioContext; out: GainNode } | null {
	const volume = VOLUMES[prefs.volume];
	if (!volume || typeof AudioContext === "undefined") return null;
	context ??= new AudioContext();
	if (context.state === "suspended") void context.resume();
	const out = context.createGain();
	out.gain.value = volume * 0.3;
	out.connect(context.destination);
	return { ctx: context, out };
}

/** A puff of noise around one pitch. */
function rustle(ctx: AudioContext, out: AudioNode, at: number, length: number, pitch: number, loud: number): void {
	if (!hiss) {
		hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
		const data = hiss.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
	}
	const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
	source.buffer = hiss;
	band.type = "bandpass";
	band.frequency.value = pitch;
	band.Q.value = 0.8;
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(loud, at + length * 0.3);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
	source.connect(band).connect(gain).connect(out);
	source.start(at, Math.random() * 0.6, length + 0.02);
}

function tone(ctx: AudioContext, out: AudioNode, at: number, length: number, from: number, to: number, loud: number): void {
	const wave = ctx.createOscillator(), gain = ctx.createGain();
	wave.frequency.setValueAtTime(from, at);
	wave.frequency.exponentialRampToValueAtTime(to, at + length);
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(loud, at + 0.004);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
	wave.connect(gain).connect(out);
	wave.start(at);
	wave.stop(at + length + 0.02);
}

/** A sheet is turned. */
export function paper(): void {
	const s = open();
	if (!s) return;
	const t = s.ctx.currentTime;
	rustle(s.ctx, s.out, t, 0.1, 2600, 0.22);
	rustle(s.ctx, s.out, t + 0.07, 0.14, 4200, 0.16);
}

/** Two coins on a table. */
export function coin(): void {
	const s = open();
	if (!s) return;
	const t = s.ctx.currentTime;
	for (const [delay, pitch, loud] of [[0, 1, 0.13], [0.075, 1.12, 0.09]]) {
		for (const [partial, length] of [[2870, 0.3], [4390, 0.2], [6730, 0.12]]) tone(s.ctx, s.out, t + delay, length, partial * pitch, partial * pitch * 0.998, loud);
	}
}

/** A seal pressed into wax. */
export function seal(): void {
	const s = open();
	if (!s) return;
	const t = s.ctx.currentTime;
	tone(s.ctx, s.out, t, 0.2, 150, 58, 0.8);
	rustle(s.ctx, s.out, t, 0.09, 700, 0.35);
}
