import { Vector2 } from "@babylonjs/core/Maths/math.vector";

/** Which way the player looks across the map: 0 is north, a quarter turn is east. Everything that has to face the player reads it here. */
export const heading = {
	turn: 0,
	/** The way ahead on the map, east and north. To the right of the player is (ahead.y, -ahead.x). */
	ahead: new Vector2(0, 1),
	set(turn: number): void {
		this.turn = Math.atan2(Math.sin(turn), Math.cos(turn));
		this.ahead.set(Math.sin(turn), Math.cos(turn));
	},
};
