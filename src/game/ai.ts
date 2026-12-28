import { Simulation, Army, War, REGIMENT, COSTS, armyPower } from "./sim";

/** A war in preparation: the troops gather at the border before it is declared. */
interface Plan {
	target: number;
	/** Province where the troops gather. */
	rally: number;
	/** Hour at which the plan is given up. */
	until: number;
}

/** What a realm at war knows about the map. Strengths are those of armyPower. */
interface Front {
	/** Provinces its armies may enter. */
	open: boolean[];
	/** Enemies in each province, and enemies marching to it. */
	foe: Float64Array;
	coming: Float64Array;
	/** The strongest enemy host one short march away. */
	near: Float64Array;
	/** Friends in each province, and own armies already sent there. */
	help: Float64Array;
	sent: Float64Array;
}

/** An army only seeks battle when it is this much stronger than it needs to be. */
const MARGIN = 1.15;
/** How much weaker than that it may turn out to be before it gives up what it has begun. */
const TRUST = 1.4;
/** Marches shorter than this let a host fall upon a neighbour before he can leave, in hours. */
const SHORT_MARCH = 16;

/**
 * Computer-controlled Sultans. Armies are re-evaluated every few hours, the economy and diplomacy once a day.
 * Every realm except the player's runs through here. They know what the player could know as well, and pay for everything.
 */
export class RealmAI {
	private _plans = new Map<number, Plan>();
	/** Armies that rest until they are fit again. */
	private _resting = new Set<number>();

	public constructor(private _sim: Simulation) {}

	public update(): void {
		const sim = this._sim;
		for (const r of sim.realms) {
			if (!r.alive || r.id === sim.player) continue;
			if ((sim.hour + r.id) % 3 === 0) this._armies(r.id);
			if ((sim.hour + r.id * 3) % 24 === 0) {
				this._economy(r.id);
				this._diplomacy(r.id);
			}
		}
	}

	private _enemies(realm: number): number[] {
		return this._sim.realms.filter((r) => r.alive && this._sim.hostile(realm, r.id)).map((r) => r.id);
	}

	private _armies(realm: number): void {
		const sim = this._sim;
		// merge idle stacks sharing a province
		for (const a of sim.armies.filter((a) => a.realm === realm)) if (sim.armies.includes(a) && !a.path.length && !a.inBattle && !a.retreating) sim.merge(a);
		const enemies = this._enemies(realm);
		const mine = sim.armies.filter((a) => a.realm === realm && !a.inBattle && !a.retreating);
		if (!mine.length) return;
		if (enemies.length) this._campaign(realm, enemies, mine);
		else this._garrison(realm, mine);
	}

	/** In peace the troops rest where they stand, unless a war is being prepared. Marching costs them their recovery. */
	private _garrison(realm: number, mine: Army[]): void {
		const sim = this._sim;
		const rally = this._plans.get(realm)?.rally;
		for (const a of mine) {
			const abroad = sim.provinces[a.province].owner !== realm;
			if (rally !== undefined) {
				if (a.province === rally ? !a.path.length : a.path[a.path.length - 1] === rally) continue;
				if (sim.order(a, rally)) continue;
			}
			if (abroad && !a.path.length) sim.order(a, sim.capitalOf(realm));
		}
	}

	/** Hours of marching from a province to every other. `detour` as in Simulation.findPath. */
	private _hours(realm: number, from: number, open?: boolean[], detour?: Float64Array): Float64Array {
		const sim = this._sim, n = sim.provinces.length;
		const out = new Float64Array(n).fill(Infinity), done = new Uint8Array(n);
		out[from] = 0;
		for (;;) {
			let u = -1, least = Infinity;
			for (let i = 0; i < n; i++) if (!done[i] && out[i] < least) [u, least] = [i, out[i]];
			if (u < 0) return out;
			done[u] = 1;
			const d = sim.provinces[u].data;
			for (const list of [d.n, d.sea]) for (const v of list) {
				if (done[v] || !(open ? open[v] : sim.canEnter(realm, v))) continue;
				const h = least + sim.edgeHours(u, v) + (detour ? detour[u] : 0);
				if (h < out[v]) out[v] = h;
			}
		}
	}

	private _survey(realm: number, enemies: number[]): Front {
		const sim = this._sim, n = sim.provinces.length;
		const zeros = () => new Float64Array(n);
		const front: Front = { open: sim.provinces.map((p) => sim.canEnter(realm, p.id)), foe: zeros(), coming: zeros(), near: zeros(), help: zeros(), sent: zeros() };
		const foes = new Set(enemies);
		for (const b of sim.armies) {
			if (foes.has(b.realm)) {
				// a beaten army is no danger until it has rallied
				const power = armyPower(b) * (b.retreating ? 0.4 : 1);
				front.foe[b.province] += power;
				if (b.path.length && !b.retreating) front.coming[b.path[b.path.length - 1]] += power;
			} else if (b.realm !== realm && !b.retreating && sim.friendly(realm, b.realm)) front.help[b.path.length ? b.path[b.path.length - 1] : b.province] += armyPower(b);
			else if (b.realm === realm && b.inBattle) front.help[b.province] += armyPower(b);
		}
		for (let u = 0; u < n; u++) if (front.foe[u]) {
			const d = sim.provinces[u].data;
			for (const v of d.n.concat(d.sea)) if (sim.edgeHours(u, v) < SHORT_MARCH) front.near[v] = Math.max(front.near[v], front.foe[u]);
		}
		return front;
	}

	/** Strength it takes to beat `foe` in a province. Losses fall with the ground, so its worth grows with the root of it. */
	private _needed(realm: number, pid: number, foe: number): number {
		const sim = this._sim, holder = sim.provinces[pid].controller;
		const ground = Math.sqrt(sim.ground(pid));
		if (sim.friendly(realm, holder)) return (foe / ground) * MARGIN;
		return foe * (sim.hostile(realm, holder) ? ground : 1) * MARGIN;
	}

	private _worth(pid: number): number {
		const sim = this._sim, p = sim.provinces[pid];
		return p.data.cities * 3 + p.data.ports + p.dev * 0.4 + (p.controller >= 0 && sim.realms[p.controller].capital === pid ? 9 : 0);
	}

	/** War: every army takes the most useful thing it can win, and those that can win nothing join the main host. */
	private _campaign(realm: number, enemies: number[], mine: Army[]): void {
		const sim = this._sim, n = sim.provinces.length;
		const front = this._survey(realm, enemies);
		const strongest = Math.max(0, ...front.foe);
		mine.sort((a, b) => armyPower(b) - armyPower(a));
		const host = mine[0];
		const queue = [...mine];
		while (queue.length) {
			const a = queue.shift()!;
			const power = armyPower(a);
			const goal = a.path.length ? a.path[a.path.length - 1] : a.province;
			// on the road it keeps to its orders until the next province, unless a stronger enemy stands ahead
			if (a.path.length && a.progress > 0 && [a.path[0], goal].every((pid) => this._needed(realm, pid, front.foe[pid]) <= (power + front.help[pid] + front.sent[pid]) * TRUST)) {
				front.sent[goal] += power;
				continue;
			}
			// marching through a stronger enemy means fighting him
			const detour = new Float64Array(n);
			for (let i = 0; i < n; i++) if (front.foe[i] && this._needed(realm, i, front.foe[i]) > power) detour[i] = 90;
			const hours = this._hours(realm, a.province, front.open, detour);

			if (a.morale < 0.5 || a.men < a.max * 0.3) this._resting.add(a.id);
			else if (a.morale > 0.85) this._resting.delete(a.id);
			let target = this._resting.has(a.id) ? -1 : this._objective(realm, a, power, front, hours, goal);
			if (target < 0) target = this._refuge(realm, a, power, front, hours, host, goal);
			if (target < 0) continue;
			front.sent[target] += power;
			if (target !== goal) sim.order(a, target, detour);

			// a host with nothing to fear sends out half its men to take more land at once
			if (a.men >= 4 * REGIMENT && a.province === target && !front.foe[target] && !front.near[target] && armyPower(a) > strongest * 1.7 && mine.length < 7 && sim.hostile(realm, sim.provinces[target].controller)) {
				const other = sim.split(a);
				if (other) {
					mine.push(other);
					queue.push(other);
				}
			}
		}
	}

	private _objective(realm: number, a: Army, power: number, front: Front, hours: Float64Array, goal: number): number {
		const sim = this._sim;
		let best = -1, most = -Infinity;
		for (const p of sim.provinces) {
			const pid = p.id;
			if (hours[pid] > 200) continue;
			const ours = sim.friendly(realm, p.controller), trust = pid === goal ? TRUST : 1;
			const foe = ours ? front.foe[pid] + front.coming[pid] : front.foe[pid];
			const with_ = front.help[pid] + front.sent[pid];
			let score: number;
			if (foe > 0) {
				const need = this._needed(realm, pid, foe);
				if ((power + with_) * trust < need) continue;
				// enough of us are there already
				if (with_ > need * (pid === goal ? 2 : 1.3)) continue;
				score = 10 + Math.min(10, (foe / power) * 12) + (ours ? 8 + this._worth(pid) : 0) + (p.siege && ours ? 4 : 0);
			} else if (sim.hostile(realm, p.controller)) {
				const reclaim = p.owner === realm;
				const pace = Math.min(3, Math.sqrt(a.men / REGIMENT));
				const left = p.siege?.realm === realm && a.province === pid ? p.siege.needed - p.siege.progress : 10 + p.forts * 25 + p.data.cities * 6;
				score = 8 + this._worth(pid) + (reclaim ? 5 : 0) - left / pace / 8;
				if (front.sent[pid]) score -= 9;
			} else continue;
			// someone stronger stands ready to fall upon us there
			if (front.near[pid] > foe && this._needed(realm, pid, front.near[pid]) > (power + with_) * MARGIN * trust) score -= 14;
			score -= hours[pid] / 8;
			if (pid === goal) score += 6; // no dithering
			if (score > most) [best, most] = [pid, score];
		}
		return most > -6 ? best : -1;
	}

	/** Where an army goes that can win nothing by itself: to the main host, or if it is the host, to ground it can hold. */
	private _refuge(realm: number, a: Army, power: number, front: Front, hours: Float64Array, host: Army, goal: number): number {
		const sim = this._sim;
		const safe = (pid: number) => this._needed(realm, pid, Math.max(front.foe[pid] + front.coming[pid], front.near[pid])) / MARGIN;
		const rally = host.path.length ? host.path[host.path.length - 1] : host.province;
		if (host !== a && hours[rally] < 150 && safe(rally) < (power + armyPower(host)) * (rally === goal ? TRUST : 1)) return rally;
		let best = -1, most = -Infinity;
		for (const p of sim.provinces) {
			if (hours[p.id] > 90 || front.foe[p.id] || !sim.friendly(realm, p.controller)) continue;
			const danger = safe(p.id) / (power + front.help[p.id] + front.sent[p.id]);
			const score = -hours[p.id] / 10 - Math.max(0, danger - 0.9) * 25 + sim.ground(p.id) * 3 + this._worth(p.id) * 0.3 + (p.id === goal ? 6 : 0);
			if (score > most) [best, most] = [p.id, score];
		}
		return best;
	}

	private _economy(realm: number): void {
		const sim = this._sim;
		const r = sim.realms[realm];
		const owned = sim.provinces.filter((p) => p.owner === realm && p.controller === realm);
		if (!owned.length) return;
		const queued = sim.provinces.reduce((s, p) => s + p.queue.filter((q) => q.realm === realm && q.kind === "regiment").length, 0) * REGIMENT;
		const atWar = sim.atWar(realm);
		const desired = (1500 + sim.ownedCount(realm) * 520) * (atWar ? 1.5 : 1) + Math.max(0, r.gold - 400) * 20;
		const income = sim.income(realm);
		let guard = 6;
		while (guard-- > 0 && sim.realmMen(realm) + queued + (6 - guard - 1) * REGIMENT < desired && r.gold > COSTS.regimentGold + 10 && r.manpower > REGIMENT && income.net > 0.5) {
			const spots = owned.filter((p) => !sim.canBuild(realm, p.id, "regiment"));
			if (!spots.length) break;
			spots.sort((x, y) => this._borderScore(realm, y.id) - this._borderScore(realm, x.id));
			sim.build(realm, spots[0].id, "regiment");
		}
		if (r.gold > 140) {
			const border = owned.filter((p) => this._borderScore(realm, p.id) > 0 && !sim.canBuild(realm, p.id, "fort") && p.forts < 2);
			if (border.length && sim.rand() < 0.4) sim.build(realm, border[Math.floor(sim.rand() * border.length)].id, "fort");
			else {
				const dev = owned.filter((p) => !sim.canBuild(realm, p.id, "develop")).sort((x, y) => y.data.cities + y.dev * 0.2 - (x.data.cities + x.dev * 0.2));
				for (const p of dev.slice(0, 1 + Math.floor(r.gold / 300))) sim.build(realm, p.id, "develop");
			}
		}
		if (r.gold > 90) {
			const free = sim.provinces.filter((p) => p.owner < 0 && !sim.canBuild(realm, p.id, "colonize"));
			if (free.length) sim.build(realm, free[0].id, "colonize");
		}
	}

	private _borderScore(realm: number, pid: number): number {
		const sim = this._sim;
		const p = sim.provinces[pid];
		let s = 0;
		for (const n of p.data.n.concat(p.data.sea)) {
			const o = sim.provinces[n].controller;
			if (o !== realm) s += sim.hostile(realm, o) ? 3 : o >= 0 && !sim.allied(realm, o) ? 1 : 0;
		}
		return s + (p.data.cities ? 0.5 : 0);
	}

	private _neighbours(realm: number): Set<number> {
		const sim = this._sim;
		const out = new Set<number>();
		for (const p of sim.provinces) {
			if (p.owner !== realm) continue;
			for (const n of p.data.n.concat(p.data.sea)) {
				const o = sim.provinces[n].owner;
				if (o >= 0 && o !== realm) out.add(o);
			}
		}
		return out;
	}

	private _diplomacy(realm: number): void {
		const sim = this._sim;
		const r = sim.realms[realm];

		// peace
		for (const w of sim.wars.slice()) {
			const isLeader = w.leaderA === realm || w.leaderD === realm;
			if (!isLeader) continue;
			const ourAtt = w.leaderA === realm;
			const score = ourAtt ? w.score : -w.score;
			const other = ourAtt ? w.leaderD : w.leaderA;
			const length = sim.hour - w.start;
			let kind: "white" | "demands" | "surrender" | null = null;
			if (score >= 40 || (score >= 20 && length > 12 * 24)) kind = "demands";
			else if (score <= -50 || (score <= -25 && r.exhaustion > 30)) kind = "surrender";
			else if (length > 24 * 24 && Math.abs(score) < 20) kind = "white";
			if (!kind) continue;
			if (other === sim.player) {
				if (!sim.offers.some((o) => o.war === w.id)) {
					sim.offers.push({ war: w.id, from: realm, to: other, kind });
				}
				continue;
			}
			if (sim.peaceAcceptance(w, realm, kind)) {
				const winner = kind === "white" ? null : kind === "demands" ? (ourAtt ? "attackers" : "defenders") : ourAtt ? "defenders" : "attackers";
				sim.makePeace(w, kind, winner);
			}
		}

		// join allies' defensive wars that started while we were busy
		for (const w of sim.wars) {
			if (w.attackers.has(realm) || w.defenders.has(realm)) continue;
			if (sim.allied(realm, w.leaderD) && !sim.allied(realm, w.leaderA)) sim.joinWar(realm, w, "defenders");
		}

		this._ambition(realm);

		// alliances between friendly AIs facing a common threat
		for (const o of sim.realms) {
			if (!o.alive || o.id === realm || o.id === sim.player || sim.pact(realm, o.id) === "alliance" || sim.hostile(realm, o.id)) continue;
			if (sim.relation(realm, o.id) > 55 && sim.rand() < 0.08) {
				sim.pacts.set(realm < o.id ? `${realm}-${o.id}` : `${o.id}-${realm}`, "alliance");
				sim.addLog(`${r.name} and ${o.name} formed an alliance.`, "info");
			}
		}
	}

	/** Chooses whom to attack, gathers the troops at his border and declares war once they stand there. */
	private _ambition(realm: number): void {
		const sim = this._sim, r = sim.realms[realm];
		const plan = this._plans.get(realm);
		if (sim.atWar(realm) || r.exhaustion > 25) {
			this._plans.delete(realm);
			return;
		}
		if (plan) {
			const gathered = sim.armies.filter((a) => a.realm === realm && a.province === plan.rally).reduce((s, a) => s + a.men, 0);
			const odds = this._odds(realm, plan.target);
			if (odds < 1.15 || sim.hour > plan.until || sim.canDeclareWar(realm, plan.target) || sim.provinces[plan.rally].controller !== realm) this._plans.delete(realm);
			else if (gathered > sim.realmMen(realm) * 0.75) {
				this._plans.delete(realm);
				const reasons = ["Border dispute", "Insult to the throne", "Ancient claim", "Trade rivalry", "Holy duty", "Grudge of 1609"];
				const war = sim.declareWar(realm, plan.target, `${reasons[Math.floor(sim.rand() * reasons.length)]} (${r.land} vs ${sim.realms[plan.target].land})`);
				if (war && plan.target === sim.player) sim.addLog(`${r.name} has declared war on you!`, "bad");
			}
			return;
		}
		if (sim.hour - r.lastWar < 12 * 24 || sim.rand() > 0.22) return;
		let best = -1, most = 0;
		for (const o of this._neighbours(realm)) {
			if (sim.canDeclareWar(realm, o) || sim.relation(realm, o) >= 15) continue;
			const odds = this._odds(realm, o);
			if (odds < 1.3) continue;
			const gain = sim.provinces.filter((p) => p.owner === o).reduce((s, p) => s + 1 + p.data.cities * 2, 0);
			const score = Math.min(odds, 3) * (1 + Math.min(gain, 30) / 15);
			if (score > most) [best, most] = [o, score];
		}
		if (best < 0) return;
		const rally = this._rally(realm, best);
		if (rally >= 0) this._plans.set(realm, { target: best, rally, until: sim.hour + 20 * 24 });
	}

	/** Own strength against that of a victim with everyone who would come to his aid, less what a third neighbour ties down. */
	private _odds(realm: number, target: number): number {
		const sim = this._sim;
		const others = sim.realms.filter((x) => x.alive && x.id !== realm && x.id !== target);
		const men = (list: typeof others) => list.reduce((s, x) => s + sim.realmMen(x.id), 0);
		const ours = sim.realmMen(realm) + men(others.filter((x) => x.id !== sim.player && sim.allied(realm, x.id) && !sim.allied(target, x.id) && sim.relation(realm, x.id) > 30)) * 0.5;
		// a victim who is already fighting cannot turn all his troops on us
		const theirs = sim.realmMen(target) * (sim.atWar(target) ? 0.65 : 1) + men(others.filter((x) => sim.allied(target, x.id) && !sim.allied(realm, x.id))) * 0.85;
		const around = this._neighbours(realm);
		const lurking = Math.max(0, ...others.filter((x) => around.has(x.id) && !sim.allied(realm, x.id) && !sim.pact(realm, x.id) && sim.relation(realm, x.id) < -10 && sim.truceUntil(realm, x.id) < sim.hour && !sim.atWar(x.id)).map((x) => sim.realmMen(x.id)));
		return ((ours - lurking * 0.2) / Math.max(500, theirs)) * (sim.pact(realm, target) === "nonaggression" ? 0.6 : 1);
	}

	/** Own province at the border from which the victim's capital is reached soonest. */
	private _rally(realm: number, target: number): number {
		const sim = this._sim;
		const goal = sim.provinces[sim.capitalOf(target)].data;
		const home = this._hours(realm, sim.capitalOf(realm));
		let best = -1, least = Infinity;
		for (const p of sim.provinces) {
			if (p.owner !== realm || p.controller !== realm || home[p.id] === Infinity) continue;
			const land = p.data.n.some((n) => sim.provinces[n].owner === target);
			if (!land && !p.data.sea.some((n) => sim.provinces[n].owner === target)) continue;
			const far = Math.hypot(p.data.x - goal.x, p.data.y - goal.y) / 8 + home[p.id] * 0.4 + (land ? 0 : 12);
			if (far < least) [best, least] = [p.id, far];
		}
		return best;
	}

	/** How an AI realm answers the player's diplomatic proposals. */
	public static acceptsAlliance(sim: Simulation, ai: number, player: number): boolean {
		return sim.relation(ai, player) >= 40 && !sim.hostile(ai, player) && !sim.realms.some((r) => r.alive && sim.allied(ai, r.id) && sim.hostile(player, r.id));
	}

	public static acceptsNonAggression(sim: Simulation, ai: number, player: number): boolean {
		return sim.relation(ai, player) >= 10 && !sim.hostile(ai, player);
	}

	public static acceptsTrade(sim: Simulation, ai: number, player: number): boolean {
		return sim.relation(ai, player) >= 0 && !sim.hostile(ai, player);
	}

	public static warFor(sim: Simulation, a: number, b: number): War | undefined {
		return sim.warBetween(a, b);
	}
}
