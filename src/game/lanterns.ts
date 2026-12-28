import { Scene } from "@babylonjs/core/scene";
import { Constants } from "@babylonjs/core/Engines/constants";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";

import { GlowShape, glowMaterial } from "./daylight";
import { kitMaterial } from "./kit";
import { Crowd } from "./map-traffic";
import { landHeight } from "./relief";
import { Point, Sculpt, skinned } from "./sculpt";

/** The small lanterns of iron and horn that carts and riders carry on the roads in the evening, by night and through snow. */

export type Bearer = "cart" | "rider";
/** The middle of the flame in the models of wagon() and rider(). */
const HANGS: Record<Bearer, Point> = { cart: [-10.5, 18, 5], rider: [-6, 14.5, 8] };
/** Radius of the light on the ground. */
const REACH = 34;
const IRON: [number, number, number] = [0.13, 0.11, 0.1];
const WOOD = skinned([0.36, 0.24, 0.14], "timber");

/** `x`, `y`, `z` is where the traveller stands on the ground. */
export class Lanterns {
	private _bodies: Record<Bearer, Crowd>;
	private _flames: Crowd;
	private _pools: Crowd;
	private _fire: ShaderMaterial;
	private _light: ShaderMaterial;

	public constructor(scene: Scene, carts: number, riders: number) {
		const body = (who: Bearer, most: number) => {
			const s = new Sculpt(true), [x, y, z] = HANGS[who];
			if (who === "cart") {
				// a post by the driver's seat with an arm
				s.pole(WOOD, [-6.5, 12, z - 2], [-6.5, y + 5, z - 2], 0.5, 0.4, 5);
				s.pole(WOOD, [-6.2, y + 4.4, z - 2], [x, y + 4.4, z], 0.4, 0.3, 5);
			} else s.pole(WOOD, [-1.6, 13, 1], [x, y + 4.2, z], 0.35, 0.28, 5); // a short staff in the hand
			s.pole(IRON, [x, y + 2.4, z], [x, y + 4.4, z], 0.16, 0.16, 4);
			s.pole(IRON, [x, y + 1.5, z], [x, y + 2.8, z], 1.5, 0.2, 6);
			s.pole(IRON, [x, y - 2, z], [x, y - 1.4, z], 1.3, 1.3, 6);
			for (let i = 0; i < 4; i++) {
				const [a, b] = [Math.cos((i * Math.PI) / 2) * 1.15, Math.sin((i * Math.PI) / 2) * 1.15];
				s.pole(IRON, [x + a, y - 1.5, z + b], [x + a, y + 1.6, z + b], 0.14, 0.14, 4);
			}
			return new Crowd(s.build(`Lanterns_${who}`, scene, kitMaterial(scene)), most);
		};
		this._bodies = { cart: body("cart", carts), rider: body("rider", riders) };

		this._fire = glowMaterial("SultanLanterns", scene);
		this._fire.setFloat("strength", 1);
		const flame = new GlowShape().disc([1, 0.5, 0.14], [0, 0.4, 0], 6.5, 0.6);
		for (let k = 0; k < 3; k++) {
			const [cos, sin] = [Math.cos(k * 1.047), Math.sin(k * 1.047)];
			const pane = [[-1.1, -1.4], [1.1, -1.4], [1.1, 1.5], [-1.1, 1.5]];
			flame.fan([1, 0.6, 0.2], pane.map(([a, y]) => [a * cos, y, a * sin]), [0.8, 0.8, 0.6, 0.6]);
		}
		const flames = flame.build("LanternFlames", scene, this._fire);
		flames.alphaIndex = 1012; // after the veil of the night
		this._flames = new Crowd(flames, carts + riders);

		this._light = glowMaterial("SultanLanternlight", scene);
		this._light.depthFunction = Constants.ALWAYS; // it lies over every slope, like the light of the torches
		this._light.alphaMode = Constants.ALPHA_PREMULTIPLIED;
		this._light.setFloat("cover", 0.6);
		this._light.setFloat("strength", 1);
		const pools = new GlowShape().disc([1, 0.5, 0.16], [0, 0, 0], REACH, 0.42).build("LanternPools", scene, this._light);
		pools.alphaIndex = 1011;
		this._pools = new Crowd(pools, carts + riders);
	}

	private get _crowds(): Crowd[] {
		return [this._bodies.cart, this._bodies.rider, this._flames, this._pools];
	}

	public begin(): void {
		for (const crowd of this._crowds) crowd.begin();
	}

	/** `lit` 0..1: how brightly it burns; by day it lights up little of the ground. */
	public add(who: Bearer, x: number, y: number, z: number, yaw: number, size: number, lit: number, dark: number, time: number, own: number): void {
		if (lit < 0.05) return;
		const [hx, hy, hz] = HANGS[who], [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
		const [px, pz] = [x + (hx * cos + hz * sin) * size, z + (hz * cos - hx * sin) * size];
		const flicker = Math.sin(time * 6.1 + own * 7) * 0.6 + Math.sin(time * 10.7 + own * 3) * 0.4;
		this._bodies[who].add(x, y, z, yaw, size);
		this._flames.add(px, y + hy * size, pz, yaw, size * lit * (1 + 0.06 * flicker));
		this._pools.add(px, Math.max(y + 2, 18 + landHeight(px, pz)) + 1, pz, 0, size * lit * (0.5 + 0.5 * dark) * (1 + 0.03 * flicker));
	}

	public end(): void {
		for (const crowd of this._crowds) crowd.end();
	}

	public dispose(): void {
		for (const crowd of this._crowds) crowd.dispose();
		this._fire.dispose();
		this._light.dispose();
	}
}
