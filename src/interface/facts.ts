import { RealmAI } from "../game/ai";
import { COSTS, fmtMen, fmtSpan, shortDate, type Army, type Simulation, type War } from "../game/sim";
import type { PactKind } from "../game/ui-state";
import type { IconName } from "./icons";

/** Small readings of the simulation that several screens share. */

export function armyStatus(sim: Simulation, a: Army): { icon: IconName; text: string } {
	if (a.inBattle) return { icon: "burst", text: "In battle" };
	if (a.path.length) {
		const goal = sim.provinces[a.path[a.path.length - 1]].data.name;
		const left = fmtSpan(sim.pathHours(a.province, a.path) - a.progress);
		return { icon: a.retreating ? "warning" : "flag", text: `${a.retreating ? "Retreating" : "Marching"} to ${goal}, ${left} left` };
	}
	const p = sim.provinces[a.province];
	if (p.siege && sim.friendly(a.realm, p.siege.realm)) return { icon: "castle", text: `Besieging, ${Math.round((p.siege.progress / p.siege.needed) * 100)}% done` };
	return { icon: "shield", text: "Holding position" };
}

const bySea = (sim: Simulation, a: Army) => sim.isLink(a.province, a.path[0]) === "sea";

export function armyName(sim: Simulation, a: Army): string {
	return a.general || `Army of ${sim.shortName(a.realm)}`;
}

/** What an army is up to, for a narrow list. Empty while it only stands guard. */
export function armyErrand(sim: Simulation, a: Army): { text: string; tone?: "bad" } | null {
	if (a.inBattle) {
		const foes = sim.armies.filter((b) => b.province === a.province && b.inBattle && sim.hostile(a.realm, b.realm));
		return { text: foes.length ? `Fighting ${fmtMen(foes.reduce((s, f) => s + f.men, 0))} of ${sim.shortName(foes[0].realm)}` : "Fighting", tone: "bad" };
	}
	if (a.path.length) {
		const goal = sim.provinces[a.path[a.path.length - 1]].data.name;
		return { text: `${a.retreating ? "Fleeing" : bySea(sim, a) ? "Sailing" : "Marching"} to ${goal}, ${fmtSpan(sim.pathHours(a.province, a.path) - a.progress, true)}`, tone: a.retreating ? "bad" : undefined };
	}
	const { siege } = sim.provinces[a.province];
	return siege && sim.friendly(a.realm, siege.realm) ? { text: `Besieging, ${Math.round((siege.progress / siege.needed) * 100)}%` } : null;
}

export interface WarView {
	war: War;
	/** The player's side, or the attackers when the player is not involved. */
	ours: "attackers" | "defenders";
	theirs: "attackers" | "defenders";
	mine: boolean;
	leads: boolean;
	ourLeader: number;
	enemyLeader: number;
	/** From the point of view of `ours`. */
	score: number;
}

export function warView(sim: Simulation, war: War): WarView {
	const defending = war.defenders.has(sim.player);
	const ours = defending ? "defenders" : "attackers";
	const ourLeader = defending ? war.leaderD : war.leaderA;
	return {
		war,
		ours,
		theirs: defending ? "attackers" : "defenders",
		mine: defending || war.attackers.has(sim.player),
		leads: ourLeader === sim.player,
		ourLeader,
		enemyLeader: defending ? war.leaderA : war.leaderD,
		score: Math.round(defending ? -war.score : war.score),
	};
}

/** Why a realm would turn a proposal down; empty when it would accept. */
export function refusal(sim: Simulation, realm: number, kind: PactKind): string {
	const accepts = { alliance: RealmAI.acceptsAlliance, trade: RealmAI.acceptsTrade, nonaggression: RealmAI.acceptsNonAggression }[kind];
	if (accepts(sim, realm, sim.player)) return "";
	const need = { alliance: 40, trade: 0, nonaggression: 10 }[kind];
	const now = Math.round(sim.relation(sim.player, realm));
	return sim.relation(sim.player, realm) < need ? `Refuses: needs relations of ${need}, now ${now}` : "Refuses: you are fighting their ally";
}

export function giftBlock(sim: Simulation, realm: number): string {
	const me = sim.realms[sim.player];
	const next = me.improveCooldown[realm] ?? -1;
	if (next > sim.hour) return `Next gift possible on ${shortDate(next / 24)}`;
	return me.gold < COSTS.improveGold ? `Needs ${COSTS.improveGold} gold` : "";
}

export function difficulty(sim: Simulation, realm: number): string {
	const count = sim.ownedCount(realm);
	return count > 60 ? "Easy" : count > 25 ? "Medium" : count > 8 ? "Hard" : "Very hard";
}

export function development(sim: Simulation, realm: number): number {
	return sim.provinces.reduce((s, p) => s + (p.owner === realm ? p.dev : 0), 0);
}
