import type { Province, Simulation } from "./sim";
import type { TerrainKind } from "../data/world-data";
import type { MapMode } from "./ui-state";

/** Colours of the map modes, shared by the map and its legend. Political mode uses the realms' own colours. */

export const TERRAIN_TINT: Record<TerrainKind, string> = {
	plains: "#a8b45a",
	forest: "#3f7a48",
	jungle: "#1f6b5c",
	hills: "#b08a4e",
	marsh: "#6d7f94",
	mountains: "#7b6a66",
};

const STANCE_TINT = { you: "#d8b05e", ally: "#5c9e5b", pact: "#3f8ea0", neutral: "#8d9087", war: "#b53c2c" };
const DEV_TINT = ["#5d5f63", "#6b6a5c", "#807650", "#998446", "#b3923d", "#cda236", "#e8b530"];

const devStep = (dev: number) => Math.min(DEV_TINT.length - 1, Math.floor(Math.max(0, dev - 1) * 0.75));

export const LEGEND: Record<MapMode, { label: string; color: string }[]> = {
	political: [],
	diplomatic: [
		{ label: "You", color: STANCE_TINT.you },
		{ label: "Ally", color: STANCE_TINT.ally },
		{ label: "Pact", color: STANCE_TINT.pact },
		{ label: "Neutral", color: STANCE_TINT.neutral },
		{ label: "At war", color: STANCE_TINT.war },
	],
	development: [1, 4, 6, 8, 10].map((dev) => ({ label: String(dev), color: DEV_TINT[devStep(dev)] })),
	terrain: [
		{ label: "Plains", color: TERRAIN_TINT.plains },
		{ label: "Forest", color: TERRAIN_TINT.forest },
		{ label: "Jungle", color: TERRAIN_TINT.jungle },
		{ label: "Hills", color: TERRAIN_TINT.hills },
		{ label: "Marsh", color: TERRAIN_TINT.marsh },
		{ label: "Mountains", color: TERRAIN_TINT.mountains },
	],
};

/** Colour of a province in a map mode; null leaves it to the realm's own colour. */
export function provinceTint(sim: Simulation, mode: MapMode, p: Province): string | null {
	if (mode === "political") return null;
	if (mode === "terrain") return TERRAIN_TINT[p.data.terrain];
	if (mode === "development") return DEV_TINT[devStep(p.dev)];
	const realm = p.controller;
	if (realm < 0 || sim.player < 0) return null;
	if (realm === sim.player) return STANCE_TINT.you;
	if (sim.hostile(sim.player, realm)) return STANCE_TINT.war;
	const pact = sim.pact(sim.player, realm);
	return pact === "alliance" ? STANCE_TINT.ally : pact ? STANCE_TINT.pact : STANCE_TINT.neutral;
}
