import { REGIMENT, TERRAIN, type Army, type Simulation } from "./sim";

/** What an order would lead to, worked out before it is given. Nothing here changes the game or draws on its dice. */

export interface Forecast {
	/** Hours of marching; null when there is no way there. */
	hours: number | null;
	/** The army may set foot there. */
	allowed: boolean;
	enemies: number;
	/** Chance of winning the field, 0..1. */
	odds: number;
	/** Men lost on average, won or not. */
	losses: number;
	/** Hours of siege after a victory, by the men who are left. */
	siege: number;
}

const RUNS = 60;

let lastKey = "", last: Forecast | null = null;

export function forecast(sim: Simulation, army: Army, target: number): Forecast {
	const p = sim.provinces[target];
	const foes = sim.armies.filter((a) => a.province === target && !a.retreating && (sim.hostile(army.realm, a.realm) || (!sim.friendly(army.realm, a.realm) && sim.friendly(a.realm, p.controller))));
	const key = [sim.hour, army.id, army.province, army.path[0], Math.round(army.men), target, p.controller, foes.map((f) => `${f.id}:${Math.round(f.men)}`)].join("|");
	if (last && key === lastKey) return last;
	const path = army.inBattle || army.retreating ? null : sim.findPath(army.realm, army.province, target);
	const hours = path && sim.pathHours(army.province, path) - (path[0] === army.path[0] ? army.progress : 0);
	const fresh = Math.min(1, army.morale + (hours ?? 0) * 0.012);
	const wall = TERRAIN[p.data.terrain].defense * (1 + 0.15 * p.forts);
	const guarded = foes.some((f) => sim.friendly(f.realm, p.controller)) ? wall : 1;
	const enemies = foes.reduce((s, f) => s + f.men, 0);

	let won = 0, lost = 0;
	if (enemies) for (let run = 0; run < RUNS; run++) {
		const end = battle(army, fresh, foes, guarded);
		if (end > 0) won++;
		lost += army.men - Math.abs(end);
	}
	const losses = enemies ? lost / RUNS : 0;
	// the same sum as Simulation._sieges
	const work = 10 + p.forts * 25 + p.data.cities * 6 + (p.id === sim.realms[p.controller]?.capital ? 10 : 0);
	lastKey = key;
	return (last = {
		hours,
		allowed: sim.canEnter(army.realm, target),
		enemies,
		odds: enemies ? won / RUNS : 1,
		losses,
		siege: work / Math.min(3, Math.sqrt(Math.max(100, army.men - losses) / REGIMENT)),
	});
}

/** One battle by the rules of Simulation._fight. The men left, negative after a defeat. */
function battle(army: Army, morale: number, foes: Army[], guarded: number): number {
	const us = [{ men: army.men, morale, lead: army.general ? 1.2 : 1 }];
	const them = foes.map((f) => ({ men: f.men, morale: f.morale, lead: f.general ? 1.2 : 1 }));
	type Side = typeof us;
	const count = (side: Side) => side.reduce((s, a) => s + a.men, 0);
	const power = (side: Side) => side.reduce((s, a) => s + a.men * (0.35 + 0.65 * a.morale) * a.lead, 0) * 0.012 * (0.8 + Math.random() * 0.4);
	const suffer = (side: Side, damage: number) => {
		const total = Math.max(1, count(side));
		for (const a of side) {
			const loss = Math.min(a.men, (damage * a.men) / total);
			a.men -= loss;
			a.morale = Math.max(0, a.morale - (loss / Math.max(1, a.men + loss)) * 3.2 - 0.02);
		}
	};
	const broken = (side: Side) => count(side) < 80 || side.reduce((s, a) => s + a.morale * a.men, 0) / Math.max(1, count(side)) < 0.18;
	for (let hour = 0; hour < 500; hour++) {
		const before = [count(us), count(them)];
		const toThem = power(us) / guarded, toUs = power(them);
		suffer(us, toUs);
		suffer(them, toThem);
		const ours = broken(us), theirs = broken(them);
		if (ours && (!theirs || before[0] < before[1])) return -count(us);
		if (theirs) return count(us);
	}
	return count(us);
}
