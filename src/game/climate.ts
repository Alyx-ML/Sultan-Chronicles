import { Scene } from "@babylonjs/core/scene";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";

import { landHeight } from "./relief";

/** Cells of the map on which snow and rain are kept, about 90 units wide. */
const [WIDE, DEEP] = [192, 144];
/** Seconds between two looks at the sky. */
const BEAT = 0.2;

/**
 * What the weather leaves on the ground: snow lies where it fell and thaws with the days, rain soaks the land until it
 * dries. Everything on the map reads it from one small picture, see scSnow and scWet in seasons.ts.
 */
export class Climate {
	/** Red: how warm a place is. Green: how high. Blue: how deep the snow lies. Alpha: how wet it is. */
	public readonly texture: RawTexture;
	private _bytes = new Uint8Array(WIDE * DEEP * 4);
	private _warm = new Float32Array(WIDE * DEEP);
	private _high = new Float32Array(WIDE * DEEP);
	private _snow = new Float32Array(WIDE * DEEP);
	private _wet = new Float32Array(WIDE * DEEP);
	private _day = NaN;
	private _days = 0;
	private _seconds = 0;

	public constructor(scene: Scene, private _halfW: number, private _halfH: number) {
		// palms grow where it is warm; mountains gather the snow
		for (const mesh of scene.meshes) {
			const warm = mesh.name.startsWith("PalmTree");
			if ((!warm && !mesh.name.startsWith("Mountain")) || mesh.parent?.name !== "Decor") continue;
			const { x, z } = mesh.getAbsolutePosition();
			this._around(x, z, warm ? 900 : 380, (i, near) => {
				if (warm) this._warm[i] = Math.min(1, this._warm[i] + 0.6 * near);
				else this._high[i] = Math.min(1, this._high[i] + 0.7 * near);
			});
		}
		for (let i = 0; i < WIDE * DEEP; i++) this._high[i] = Math.min(1, this._high[i] + Math.max(0, landHeight(...this._place(i)) - 30) / 160);
		this.texture = RawTexture.CreateRGBATexture(this._bytes, WIDE, DEEP, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
		this.texture.name = "Climate";
		this.texture.wrapU = this.texture.wrapV = Texture.CLAMP_ADDRESSMODE;
	}

	/**
	 * `day` is the day of the game with its part, `seconds` how long the weather went on since the last call (0 while the
	 * game is paused), `winter` runs from 0 to 1, and `cells` are the showers, see SHOWER_GLSL in weather.ts.
	 */
	public update(day: number, seconds: number, winter: number, cells: number[]): void {
		const passed = day - this._day;
		this._day = day;
		// a new game, or a saved one: the snow lies as the season has it
		if (!(passed >= 0 && passed < 2)) {
			for (let i = 0; i < WIDE * DEEP; i++) {
				this._snow[i] = this._pack(i, winter);
				this._wet[i] = 0;
			}
			this._days = this._seconds = 0;
			this._show();
			return;
		}
		this._days += passed;
		this._seconds += seconds;
		if (this._seconds < BEAT) return;
		const [days, time] = [this._days, this._seconds];
		this._days = this._seconds = 0;

		const mild = Math.pow(1 - winter, 1.5);
		for (let i = 0; i < WIDE * DEEP; i++) {
			const thaw = Math.min(this._snow[i], days * (0.03 + 0.55 * mild) * (1 + this._warm[i] - 0.4 * this._high[i]));
			this._snow[i] -= thaw;
			const pack = this._pack(i, winter);
			if (this._snow[i] < pack) this._snow[i] = Math.min(pack, this._snow[i] + days * 0.2);
			this._wet[i] = Math.max(0, this._wet[i] - time / 80 - days * 0.35);
			// the ground is soft where snow is melting
			if (this._snow[i] > 0.03 && mild > 0.05) this._wet[i] = Math.max(this._wet[i], Math.min(0.6, mild * 1.6));
		}
		for (let k = 0; k < cells.length; k += 4) {
			const [x, z, reach, force] = cells.slice(k, k + 4);
			if (!force) continue;
			this._around(x, z, reach, (i, near) => {
				const falls = Math.abs(force) * Math.min(1, near / 0.5);
				if (force < 0) this._snow[i] = Math.min(1, this._snow[i] + (falls * time) / 26);
				else {
					this._wet[i] = Math.min(1, this._wet[i] + (falls * time) / 9);
					this._snow[i] = Math.max(0, this._snow[i] - (falls * time) / 90);
				}
			});
		}
		this._show();
	}

	/** About how much of a place the snow covers, 0..1; scSnow in seasons.ts has the patches too. */
	public snowAt(x: number, z: number): number {
		const i = Math.max(0, Math.min(WIDE - 1, Math.floor((x / this._halfW / 2 + 0.5) * WIDE)));
		const j = Math.max(0, Math.min(DEEP - 1, Math.floor((z / this._halfH / 2 + 0.5) * DEEP)));
		return Math.max(0, Math.min(1, (this._snow[j * WIDE + i] * 1.5 - 0.37) / 0.4));
	}

	public dispose(): void {
		this.texture.dispose();
	}

	/** Snow that lies in this season without any of it falling just now. The whole map has some, warm shores the least. */
	private _pack(i: number, winter: number): number {
		return Math.max(0, Math.min(1, winter * (0.84 + 0.5 * this._high[i] - 0.35 * this._warm[i])));
	}

	private _place(i: number): [number, number] {
		return [(((i % WIDE) + 0.5) / WIDE - 0.5) * 2 * this._halfW, ((Math.floor(i / WIDE) + 0.5) / DEEP - 0.5) * 2 * this._halfH];
	}

	/** Calls `on` for every cell within reach, with 1 in the middle and 0 at the rim. */
	private _around(x: number, z: number, reach: number, on: (cell: number, near: number) => void): void {
		const [cw, ch] = [(2 * this._halfW) / WIDE, (2 * this._halfH) / DEEP];
		const [ci, cj] = [(x + this._halfW) / cw - 0.5, (z + this._halfH) / ch - 0.5];
		for (let j = Math.max(0, Math.ceil(cj - reach / ch)); j <= Math.min(DEEP - 1, cj + reach / ch); j++) {
			for (let i = Math.max(0, Math.ceil(ci - reach / cw)); i <= Math.min(WIDE - 1, ci + reach / cw); i++) {
				const far = Math.hypot((i - ci) * cw, (j - cj) * ch) / reach;
				if (far < 1) on(j * WIDE + i, 1 - far);
			}
		}
	}

	private _show(): void {
		for (let i = 0; i < WIDE * DEEP; i++) {
			this._bytes[i * 4] = this._warm[i] * 255;
			this._bytes[i * 4 + 1] = this._high[i] * 255;
			this._bytes[i * 4 + 2] = this._snow[i] * 255;
			this._bytes[i * 4 + 3] = this._wet[i] * 255;
		}
		this.texture.update(this._bytes);
	}
}
