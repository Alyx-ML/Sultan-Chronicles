import { worldData, ProvinceData, TerrainKind } from "../data/world-data";
import { validArms, type Arms, type Identity } from "./heraldry";

/**
 * The strategy simulation: realms, provinces, armies, wars, economy and diplomacy.
 * It knows nothing about Babylon.js; the scene script reads its state and draws it.
 * One tick = one hour; income, upkeep and recruits arrive once a day, at midnight. The game starts where the atlas chronicle stops (Winter 1621).
 */

export const START_DATE = Date.UTC(1622, 2, 1);
export const REGIMENT = 1000;
export const MAP_SCALE = 10; // centimeters per atlas pixel

export const TERRAIN: Record<TerrainKind, { label: string; move: number; defense: number; tax: number }> = {
	plains: { label: "Plains", move: 1, defense: 1, tax: 1 },
	forest: { label: "Forest", move: 0.75, defense: 1.2, tax: 0.9 },
	jungle: { label: "Jungle", move: 0.6, defense: 1.25, tax: 0.8 },
	hills: { label: "Hills", move: 0.7, defense: 1.3, tax: 0.9 },
	marsh: { label: "Marsh", move: 0.55, defense: 1.2, tax: 0.7 },
	mountains: { label: "Mountains", move: 0.5, defense: 1.5, tax: 0.7 },
};

export const COSTS = {
	regimentGold: 25,
	regimentHours: 24,
	fortGold: 70,
	fortHours: 96,
	colonizeGold: 50,
	colonizeHours: 72,
	improveGold: 20,
	developGold: (dev: number) => 40 + dev * 15,
	developHours: 48,
};

export type BuildKind = "regiment" | "fort" | "develop" | "colonize";

export interface BuildOrder {
	kind: BuildKind;
	realm: number;
	hours: number;
	total: number;
}

export interface Province {
	id: number;
	data: ProvinceData;
	owner: number;
	controller: number;
	dev: number;
	forts: number;
	siege: { realm: number; progress: number; needed: number } | null;
	queue: BuildOrder[];
}

export interface Realm {
	id: number;
	/** With the title, as in "Sultan of Gonk". */
	name: string;
	/** Without it, as in "Gonk". */
	land: string;
	/** Name and banner the player gave their realm; missing for the Sultans of the atlas. */
	ruler?: string;
	arms?: Arms;
	color: string;
	capital: number;
	gold: number;
	manpower: number;
	exhaustion: number;
	alive: boolean;
	lastIncome: number;
	lastManpower: number;
	improveCooldown: Record<number, number>;
	/** Hour of the game in which its last war began. */
	lastWar: number;
}

export interface Army {
	id: number;
	realm: number;
	province: number;
	men: number;
	max: number;
	morale: number;
	path: number[];
	progress: number; // hours travelled on the current edge
	edgeHours: number;
	retreating: boolean;
	inBattle: boolean;
	general: string | null;
}

export interface War {
	id: number;
	name: string;
	attackers: Set<number>;
	defenders: Set<number>;
	leaderA: number;
	leaderD: number;
	/** Hour of the game in which it began. */
	start: number;
	score: number; // from the attackers' point of view, -100..100
	battleScore: number;
}

export interface LogEntry {
	day: number;
	text: string;
	tone: "info" | "war" | "good" | "bad";
	/** Where it happened, so the interface can take the player there. */
	province?: number;
}

export interface PeaceOffer {
	war: number;
	from: number;
	to: number;
	kind: "white" | "demands" | "surrender";
}

export const SAVE_VERSION = 2;

/** Plain-JSON snapshot of a running game. */
export interface SaveData {
	version: number;
	hour: number;
	player: number;
	provinces: Omit<Province, "id" | "data">[];
	realms: Realm[];
	armies: Army[];
	wars: (Omit<War, "attackers" | "defenders"> & { attackers: number[]; defenders: number[] })[];
	relations: [string, number][];
	pacts: [string, "alliance" | "nonaggression" | "trade"][];
	truces: [string, number][];
	log: LogEntry[];
	offers: PeaceOffer[];
	alerts: number[];
	winner: number;
	nextArmy: number;
	nextWar: number;
	rng: number;
}

const landOf = (name: string) => name.replace("Sultan of ", "");

type OldSave = Record<string, any>;

/** Games saved before the simulation ran by the hour: what took a month now takes a day. */
function inHours(data: OldSave): void {
	const then = Number(data.day) || 0;
	const at = (day: number) => then * 24 + Math.round((day - then) * 0.8);
	data.hour = then * 24;
	for (const w of data.wars ?? []) w.start = at(w.start);
	for (const t of data.truces ?? []) t[1] = at(t[1]);
	for (const r of data.realms ?? []) {
		r.lastWar = at(r.lastWarDay);
		delete r.lastWarDay;
		for (const other in r.improveCooldown) r.improveCooldown[other] = at(r.improveCooldown[other]);
	}
	for (const a of data.armies ?? []) {
		a.edgeHours = a.edgeDays;
		delete a.edgeDays;
	}
	for (const p of data.provinces ?? []) for (const q of p.queue ?? []) {
		q.hours = Math.ceil(q.days * 0.8);
		q.total = Math.ceil(q.total * 0.8);
		delete q.days;
	}
	data.version = SAVE_VERSION;
}

export function pairKey(a: number, b: number): string {
	return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function dateOf(day: number): Date {
	return new Date(START_DATE + day * 86400000);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function formatDate(day: number): string {
	const d = dateOf(day);
	return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function shortDate(day: number): string {
	const d = dateOf(day);
	return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
}

/** Fighting strength: tired men count for less, a general for more. */
export function armyPower(a: Army): number {
	return a.men * (0.35 + 0.65 * a.morale) * (a.general ? 1.2 : 1);
}

export function fmtMen(n: number): string {
	if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k";
	return Math.round(n).toString();
}

/** "5 hours", "2 days 4 hours", or "2d 4h" where space is short. */
export function fmtSpan(hours: number, short = false): string {
	const h = Math.max(1, Math.ceil(hours)), parts = [[Math.floor(h / 24), "day"], [h % 24, "hour"]] as const;
	return parts.filter(([n]) => n > 0).map(([n, unit]) => (short ? `${n}${unit[0]}` : `${n} ${unit}${n === 1 ? "" : "s"}`)).join(" ");
}

export class Simulation {
	/** Hours since the start of the first day. The game opens in the morning. */
	public hour = 8;
	/** Whole days since the start, for dates. */
	public get day(): number {
		return Math.floor(this.hour / 24);
	}

	public player = -1;
	public provinces: Province[] = [];
	public realms: Realm[] = [];
	public armies: Army[] = [];
	public wars: War[] = [];
	public relations = new Map<string, number>();
	public pacts = new Map<string, "alliance" | "nonaggression" | "trade">();
	public truces = new Map<string, number>();
	public log: LogEntry[] = [];
	public logCount = 0; // entries ever written; the log itself only keeps the latest
	public offers: PeaceOffer[] = [];
	public alerts: number[] = []; // ids of wars the player was just dragged into
	public mapDirty = true;
	public winner = -1;
	public battles: number[] = []; // province ids with a battle today

	private _nextArmy = 1;
	private _nextWar = 1;
	private _rng = 1622;
	private _roadLinks = new Set<string>();

	public constructor() {
		for (const [a, b] of worldData.roadLinks) this._roadLinks.add(pairKey(a, b));

		for (const p of worldData.provinces) {
			const dev = Math.min(6, 1 + p.cities * 2 + p.ports + p.road);
			this.provinces.push({ id: p.id, data: p, owner: p.owner, controller: p.owner, dev, forts: p.forts, siege: null, queue: [] });
		}

		for (const r of worldData.realms) {
			const owned = this.provinces.filter((p) => p.owner === r.id).length;
			this.realms.push({
				id: r.id,
				name: r.name,
				land: landOf(r.name),
				color: r.color,
				capital: r.capital,
				gold: 80 + owned * 3,
				manpower: 3000 + owned * 700,
				exhaustion: 0,
				alive: owned > 0,
				lastIncome: 0,
				lastManpower: 0,
				improveCooldown: {},
				lastWar: -9999,
			});
		}

		for (const k in worldData.relations) this.relations.set(k, worldData.relations[k]);
		for (const k in worldData.pacts) this.pacts.set(k, worldData.pacts[k]);

		// starting armies: a main host at the capital plus garrisons in strongholds
		const hero = worldData.heroes[0];
		for (const r of this.realms) {
			if (!r.alive) continue;
			const owned = this.provinces.filter((p) => p.owner === r.id);
			const total = 2000 + owned.length * 450;
			const forts = owned.filter((p) => p.forts > 0 && p.id !== r.capital).slice(0, Math.floor(owned.length / 14));
			const garrison = forts.length ? Math.round((total * 0.35) / forts.length / REGIMENT) * REGIMENT : 0;
			const main = Math.max(REGIMENT, Math.round((total - garrison * forts.length) / REGIMENT) * REGIMENT);
			const a = this.spawnArmy(r.id, this.capitalOf(r.id), main);
			if (hero && hero.realm === r.id) a.general = hero.name;
			for (const f of forts) if (garrison > 0) this.spawnArmy(r.id, f.id, garrison);
		}

		const tail = worldData.history.slice(-8);
		for (const h of tail) this.log.push({ day: 0, text: `[${h.when}] ${h.text}`, tone: "info" });
		this.addLog("The atlas chronicle ends in Winter 1621. A new age of Sultans begins.", "good");
	}

	// ---------- helpers ----------
	public rand(): number {
		this._rng = (this._rng * 16807) % 2147483647;
		return this._rng / 2147483647;
	}

	public addLog(text: string, tone: LogEntry["tone"] = "info", province?: number): void {
		this.log.push({ day: this.day, text, tone, province });
		this.logCount++;
		if (this.log.length > 200) this.log.shift();
	}

	/** Gives a realm the ruler, name and banner the player made, or with null those of the atlas. */
	public setIdentity(realm: number, identity: Identity | null): void {
		const r = this.realms[realm], atlas = worldData.realms[realm];
		r.land = identity?.land ?? landOf(atlas.name);
		r.name = identity ? `${identity.title} of ${identity.land}` : atlas.name;
		r.color = identity?.arms.field ?? atlas.color;
		r.ruler = identity?.ruler;
		r.arms = identity?.arms;
	}

	/** A realm's name and colour before the player changes them. */
	public atlasRealm(id: number): { id: number; land: string; color: string } {
		const { name, color } = worldData.realms[id];
		return { id, land: landOf(name), color };
	}

	public realmName(id: number): string {
		return id >= 0 ? this.realms[id].name : "Free tribes";
	}

	public capitalOf(realm: number): number {
		const r = this.realms[realm];
		const cap = this.provinces[r.capital];
		if (cap && cap.owner === realm) return cap.id;
		const owned = this.provinces.filter((p) => p.owner === realm);
		if (!owned.length) return r.capital;
		owned.sort((a, b) => b.dev + b.data.cities * 3 - (a.dev + a.data.cities * 3));
		r.capital = owned[0].id;
		return r.capital;
	}

	public relation(a: number, b: number): number {
		return this.relations.get(pairKey(a, b)) ?? 0;
	}

	public addRelation(a: number, b: number, v: number): void {
		if (a === b || a < 0 || b < 0) return;
		const k = pairKey(a, b);
		this.relations.set(k, Math.max(-100, Math.min(100, (this.relations.get(k) ?? 0) + v)));
	}

	public pact(a: number, b: number) {
		return this.pacts.get(pairKey(a, b));
	}

	public allied(a: number, b: number): boolean {
		return a !== b && this.pact(a, b) === "alliance";
	}

	public hostile(a: number, b: number): boolean {
		if (a === b || a < 0 || b < 0) return false;
		for (const w of this.wars) {
			if ((w.attackers.has(a) && w.defenders.has(b)) || (w.defenders.has(a) && w.attackers.has(b))) return true;
		}
		return false;
	}

	public friendly(a: number, b: number): boolean {
		if (a === b) return true;
		if (a < 0 || b < 0) return false;
		if (this.allied(a, b)) return true;
		for (const w of this.wars) {
			if ((w.attackers.has(a) && w.attackers.has(b)) || (w.defenders.has(a) && w.defenders.has(b))) return true;
		}
		return false;
	}

	public atWar(a: number): boolean {
		return this.wars.some((w) => w.attackers.has(a) || w.defenders.has(a));
	}

	public warBetween(a: number, b: number): War | undefined {
		return this.wars.find((w) => (w.attackers.has(a) && w.defenders.has(b)) || (w.defenders.has(a) && w.attackers.has(b)));
	}

	public truceUntil(a: number, b: number): number {
		return this.truces.get(pairKey(a, b)) ?? -1;
	}

	public canEnter(realm: number, pid: number): boolean {
		const p = this.provinces[pid];
		if (p.controller < 0 && p.owner < 0) return true;
		return this.friendly(realm, p.controller) || this.hostile(realm, p.controller) || this.friendly(realm, p.owner);
	}

	public isLink(a: number, b: number): "land" | "sea" | null {
		const p = this.provinces[a].data;
		if (p.n.includes(b)) return "land";
		if (p.sea.includes(b)) return "sea";
		return null;
	}

	public edgeHours(a: number, b: number): number {
		const pa = this.provinces[a].data, pb = this.provinces[b].data;
		const dist = Math.hypot(pa.x - pb.x, pa.y - pb.y);
		if (this.isLink(a, b) === "sea") return Math.max(4, dist / 18);
		let speed = 9 * TERRAIN[pb.terrain].move;
		if (this._roadLinks.has(pairKey(a, b))) speed *= 1.6;
		return Math.max(2, dist / speed);
	}

	/** Dijkstra over land neighbours and sea lanes, honouring military access. `detour` is how many hours each province is worth avoiding. */
	public findPath(realm: number, from: number, to: number, detour?: ArrayLike<number>): number[] | null {
		if (from === to) return [];
		const n = this.provinces.length;
		const dist = new Float64Array(n).fill(Infinity);
		const prev = new Int32Array(n).fill(-1);
		const done = new Uint8Array(n);
		dist[from] = 0;
		for (;;) {
			let u = -1, best = Infinity;
			for (let i = 0; i < n; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
			if (u < 0) return null;
			if (u === to) break;
			done[u] = 1;
			const d = this.provinces[u].data;
			for (const v of d.n.concat(d.sea)) {
				if (done[v]) continue;
				if (v !== to && !this.canEnter(realm, v)) continue;
				if (v === to && !this.canEnter(realm, v)) return null;
				const nd = dist[u] + this.edgeHours(u, v) + (detour && v !== to ? detour[v] : 0);
				if (nd < dist[v]) { dist[v] = nd; prev[v] = u; }
			}
		}
		const path: number[] = [];
		for (let v = to; v !== from; v = prev[v]) path.unshift(v);
		return path;
	}

	public pathHours(from: number, path: number[]): number {
		let t = 0, a = from;
		for (const b of path) { t += this.edgeHours(a, b); a = b; }
		return t;
	}

	// ---------- armies ----------
	public spawnArmy(realm: number, province: number, men: number): Army {
		const a: Army = { id: this._nextArmy++, realm, province, men, max: men, morale: 1, path: [], progress: 0, edgeHours: 0, retreating: false, inBattle: false, general: null };
		this.armies.push(a);
		return a;
	}

	public armiesIn(pid: number): Army[] {
		return this.armies.filter((a) => a.province === pid);
	}

	public realmMen(realm: number): number {
		let m = 0;
		for (const a of this.armies) if (a.realm === realm) m += a.men;
		return m;
	}

	public sideMen(realms: Iterable<number>): number {
		let m = 0;
		for (const r of realms) m += this.realmMen(r);
		return m;
	}

	public order(army: Army, target: number, detour?: ArrayLike<number>): boolean {
		if (army.inBattle || army.retreating) return false;
		const path = this.findPath(army.realm, army.province, target, detour);
		if (!path) return false;
		const keepEdge = army.path.length > 0 && path.length > 0 && path[0] === army.path[0];
		army.path = path;
		if (!keepEdge) army.progress = 0;
		army.edgeHours = path.length ? this.edgeHours(army.province, path[0]) : 0;
		return true;
	}

	public merge(into: Army): number {
		let merged = 0;
		for (const a of this.armies.slice()) {
			if (a !== into && a.realm === into.realm && a.province === into.province && !a.inBattle && !a.retreating && !a.path.length) {
				into.morale = (into.morale * into.men + a.morale * a.men) / Math.max(1, into.men + a.men);
				into.men += a.men;
				into.max += a.max;
				into.general = into.general || a.general;
				this.armies.splice(this.armies.indexOf(a), 1);
				merged++;
			}
		}
		return merged;
	}

	public split(army: Army): Army | null {
		if (army.max < REGIMENT * 2 || army.inBattle || army.retreating) return null;
		const regs = Math.floor(army.max / REGIMENT);
		const half = Math.floor(regs / 2) * REGIMENT;
		const ratio = half / army.max;
		const men = Math.round(army.men * ratio);
		const b = this.spawnArmy(army.realm, army.province, men);
		b.max = half;
		b.morale = army.morale;
		army.men -= men;
		army.max -= half;
		return b;
	}

	public disband(army: Army): void {
		this.realms[army.realm].manpower += Math.round(army.men * 0.5);
		this.armies.splice(this.armies.indexOf(army), 1);
	}

	// ---------- economy ----------
	public provinceIncome(p: Province): number {
		if (p.owner < 0 || p.controller !== p.owner) return 0;
		const d = p.data;
		return (0.5 + p.dev * 0.35 + d.cities * 1.1 + d.ports * 0.8 + d.road * 0.25) * TERRAIN[d.terrain].tax;
	}

	public provinceManpower(p: Province): number {
		if (p.owner < 0 || p.controller !== p.owner) return 0;
		return 100 + p.dev * 40 + p.data.cities * 80;
	}

	public income(realm: number): { tax: number; trade: number; armyUpkeep: number; fortUpkeep: number; upkeep: number; net: number; manpower: number } {
		let tax = 0, man = 0, forts = 0;
		for (const p of this.provinces) {
			if (p.owner !== realm) continue;
			tax += this.provinceIncome(p);
			man += this.provinceManpower(p);
			forts += p.forts;
		}
		let trades = 0;
		for (const [k, v] of this.pacts) if (v === "trade" && k.split("-").map(Number).includes(realm)) trades++;
		const trade = tax * 0.06 * trades;
		const armyUpkeep = (this.realmMen(realm) / REGIMENT) * 0.9;
		const fortUpkeep = forts * 0.25;
		const upkeep = armyUpkeep + fortUpkeep;
		const ex = this.realms[realm].exhaustion;
		man *= 1 - ex / 200;
		return { tax, trade, armyUpkeep, fortUpkeep, upkeep, net: tax + trade - upkeep, manpower: man };
	}

	public canBuild(realm: number, pid: number, kind: BuildKind): string {
		const p = this.provinces[pid];
		const r = this.realms[realm];
		if (kind === "colonize") {
			if (p.owner >= 0) return "Already claimed";
			if (!p.data.n.concat(p.data.sea).some((n) => this.provinces[n].owner === realm)) return "Must border your land";
			if (p.queue.some((q) => q.kind === "colonize")) return "Colonists already on the way";
			if (r.gold < COSTS.colonizeGold) return `Needs ${COSTS.colonizeGold} gold`;
			return "";
		}
		if (p.owner !== realm || p.controller !== realm) return "Not under your control";
		if (kind === "regiment") {
			if (!(p.data.cities || p.data.forts || p.forts || p.id === this.capitalOf(realm))) return "Needs a city, stronghold or the capital";
			if (r.gold < COSTS.regimentGold) return `Needs ${COSTS.regimentGold} gold`;
			if (r.manpower < REGIMENT) return `Needs ${REGIMENT} manpower`;
			return "";
		}
		if (kind === "fort") {
			if (p.forts + p.queue.filter((q) => q.kind === "fort").length >= 3) return "Fortifications maxed";
			if (r.gold < COSTS.fortGold) return `Needs ${COSTS.fortGold} gold`;
			return "";
		}
		if (kind === "develop") {
			if (p.dev + p.queue.filter((q) => q.kind === "develop").length >= 10) return "Fully developed";
			const cost = COSTS.developGold(p.dev);
			if (r.gold < cost) return `Needs ${cost} gold`;
			return "";
		}
		return "";
	}

	public build(realm: number, pid: number, kind: BuildKind): boolean {
		if (this.canBuild(realm, pid, kind)) return false;
		const p = this.provinces[pid];
		const r = this.realms[realm];
		let hours = 0;
		if (kind === "regiment") { r.gold -= COSTS.regimentGold; r.manpower -= REGIMENT; hours = COSTS.regimentHours; }
		if (kind === "fort") { r.gold -= COSTS.fortGold; hours = COSTS.fortHours; }
		if (kind === "develop") { r.gold -= COSTS.developGold(p.dev); hours = COSTS.developHours; }
		if (kind === "colonize") { r.gold -= COSTS.colonizeGold; hours = COSTS.colonizeHours; }
		p.queue.push({ kind, realm, hours, total: hours });
		return true;
	}

	// ---------- diplomacy ----------
	public canDeclareWar(a: number, b: number): string {
		if (a === b) return "";
		if (!this.realms[b].alive) return "That realm has fallen";
		if (this.hostile(a, b)) return "Already at war";
		if (this.allied(a, b)) return "Break the alliance first";
		if (this.truceUntil(a, b) > this.hour) return `Truce until ${shortDate(this.truceUntil(a, b) / 24)}`;
		return "";
	}

	public declareWar(a: number, b: number, name?: string): War | null {
		if (this.canDeclareWar(a, b)) return null;
		const broke = this.pact(a, b) === "nonaggression";
		if (broke) this.pacts.delete(pairKey(a, b));
		const war: War = { id: this._nextWar++, name: name || `${this.realms[a].land}–${this.realms[b].land} War`, attackers: new Set([a]), defenders: new Set([b]), leaderA: a, leaderD: b, start: this.hour, score: 0, battleScore: 0 };
		this.wars.push(war);
		this.addRelation(a, b, -60);
		for (const r of this.realms) if (r.alive && r.id !== a && r.id !== b) this.addRelation(a, r.id, broke ? -15 : -5);
		this.realms[a].lastWar = this.hour;
		this.realms[b].lastWar = this.hour;
		this.addLog(`${this.realms[a].name} declared war on ${this.realms[b].name}${broke ? ", breaking their non-aggression pact" : ""}!`, "war");
		// calls to arms: the defender's allies honour their alliance; the attacker's allies join if friendly enough
		for (const r of this.realms) {
			if (!r.alive || r.id === a || r.id === b) continue;
			if (this.allied(r.id, b) && !this.allied(r.id, a)) {
				war.defenders.add(r.id);
				this.addLog(`${r.name} honours the alliance and joins ${this.realms[b].name}.`, "war");
			} else if (this.allied(r.id, a) && !this.allied(r.id, b) && (r.id === this.player || this.relation(r.id, a) > 30)) {
				if (r.id === this.player) continue; // the player chooses their own wars
				war.attackers.add(r.id);
				this.addLog(`${r.name} answers the call to arms of ${this.realms[a].name}.`, "war");
			}
		}
		// the player is never dragged in offensively, but is called to defend allies
		if (war.defenders.has(this.player)) this.alerts.push(war.id);
		return war;
	}

	public joinWar(realm: number, war: War, side: "attackers" | "defenders"): void {
		war[side].add(realm);
		this.addLog(`${this.realms[realm].name} joined the ${war.name}.`, "war");
	}

	public peaceAcceptance(war: War, from: number, kind: PeaceOffer["kind"]): boolean {
		const fromAtt = war.attackers.has(from);
		const score = fromAtt ? war.score : -war.score; // score from the offering side's view
		const length = this.hour - war.start;
		if (kind === "white") return Math.abs(score) < 12 || score > 0 || length > 24 * 24;
		if (kind === "demands") return score >= 25 || (score >= 10 && length > 18 * 24);
		if (kind === "surrender") return true;
		return false;
	}

	public makePeace(war: War, kind: PeaceOffer["kind"], winnerSide: "attackers" | "defenders" | null): void {
		if (!this.wars.includes(war)) return;
		const all = [...war.attackers, ...war.defenders];
		const transfers: string[] = [];
		for (const p of this.provinces) {
			if (p.controller === p.owner) continue;
			const ctrlAtt = war.attackers.has(p.controller), ctrlDef = war.defenders.has(p.controller);
			const ownAtt = war.attackers.has(p.owner), ownDef = war.defenders.has(p.owner);
			const relevant = (ctrlAtt && ownDef) || (ctrlDef && ownAtt);
			if (!relevant && !(p.owner < 0 && (ctrlAtt || ctrlDef))) continue;
			const winnerHolds = winnerSide && ((winnerSide === "attackers" && ctrlAtt) || (winnerSide === "defenders" && ctrlDef));
			if ((kind === "demands" || kind === "surrender") && winnerHolds) {
				p.owner = p.controller;
				transfers.push(p.data.name);
			} else {
				p.controller = p.owner;
			}
			p.siege = null;
		}
		this.wars.splice(this.wars.indexOf(war), 1);
		for (const a of war.attackers) for (const d of war.defenders) this.truces.set(pairKey(a, d), this.hour + 36 * 24);
		const desc = kind === "white" ? "a white peace" : `peace — ${transfers.length} province${transfers.length === 1 ? "" : "s"} changed hands`;
		this.addLog(`The ${war.name} ended in ${desc}.`, "good");
		for (const r of all) this.cleanupRealm(r);
		this.expelArmies();
		this.mapDirty = true;
	}

	/** Armies left in territory they may no longer enter walk home instantly (as in grand strategy games). */
	public expelArmies(): void {
		for (const a of this.armies) {
			if (this.canEnter(a.realm, a.province)) continue;
			const home = this.capitalOf(a.realm);
			a.province = home;
			a.path = [];
			a.progress = 0;
			a.retreating = false;
		}
	}

	public cleanupRealm(r: number): void {
		const realm = this.realms[r];
		if (!realm.alive) return;
		if (!this.provinces.some((p) => p.owner === r)) {
			realm.alive = false;
			this.armies = this.armies.filter((a) => a.realm !== r);
			for (const [k] of this.pacts) if (k.split("-").map(Number).includes(r)) this.pacts.delete(k);
			for (const w of this.wars.slice()) {
				w.attackers.delete(r);
				w.defenders.delete(r);
				if (!w.attackers.size || !w.defenders.size) {
					this.wars.splice(this.wars.indexOf(w), 1);
					for (const p of this.provinces) if (p.controller !== p.owner && !this.hostile(p.controller, p.owner)) p.controller = p.owner;
				} else this._replaceDeadLeaders(w);
			}
			this.addLog(`${realm.name} has fallen from the map.`, "bad");
			this.mapDirty = true;
		} else {
			this.capitalOf(r);
		}
	}

	/** Only leaders can negotiate, so a war whose leader is gone passes to the strongest realm left on that side. */
	private _replaceDeadLeaders(w: War): void {
		const strongest = (side: Set<number>) => [...side].reduce((best, r) => (this.realmMen(r) > this.realmMen(best) ? r : best));
		if (!w.attackers.has(w.leaderA)) w.leaderA = strongest(w.attackers);
		if (!w.defenders.has(w.leaderD)) w.leaderD = strongest(w.defenders);
	}

	// ---------- daily tick ----------
	public tick(): void {
		this.hour++;
		this.battles = [];
		this._moveArmies();
		this._resolveBattles();
		this._sieges();
		this._buildQueues();
		this._recoverArmies();
		if (this.hour % 4 === 0) this._updateWarScores();
		if (this.hour % 24 === 0) this._daily();
		// an occupation cannot outlive the war that caused it
		for (const p of this.provinces) {
			if (p.controller === p.owner || this.hostile(p.controller, p.owner)) continue;
			p.controller = p.owner;
			p.siege = null;
			this.mapDirty = true;
		}
		this._checkVictory();
	}

	private _moveArmies(): void {
		for (const a of this.armies) {
			if (a.inBattle || !a.path.length) continue;
			a.progress += 1;
			if (a.progress < a.edgeHours) continue;
			const next = a.path[0];
			// path may have become illegal (peace, alliance change)
			if (!this.canEnter(a.realm, next) && !a.retreating) {
				a.path = [];
				a.progress = 0;
				continue;
			}
			a.province = next;
			a.path.shift();
			a.progress = 0;
			a.edgeHours = a.path.length ? this.edgeHours(a.province, a.path[0]) : 0;
			if (!a.path.length) a.retreating = false;
			// stop when walking into enemies
			if (!a.retreating && this.armies.some((b) => b.province === next && this.hostile(a.realm, b.realm) && !b.retreating)) {
				a.path = [];
			}
		}
	}

	private _resolveBattles(): void {
		const byProv = new Map<number, Army[]>();
		for (const a of this.armies) {
			a.inBattle = false;
			if (a.retreating) continue;
			const l = byProv.get(a.province);
			l ? l.push(a) : byProv.set(a.province, [a]);
		}
		for (const [pid, list] of byProv) {
			if (list.length < 2) continue;
			const first = list.find((a) => list.some((b) => this.hostile(a.realm, b.realm)));
			if (!first) continue;
			const sideA = list.filter((a) => !this.hostile(a.realm, first.realm) && this.friendly(a.realm, first.realm));
			const sideB = list.filter((a) => this.hostile(a.realm, first.realm));
			if (!sideB.length) continue;
			this.battles.push(pid);
			for (const a of sideA.concat(sideB)) { a.inBattle = true; a.path = []; a.progress = 0; }
			this._fight(pid, sideA, sideB);
		}
	}

	/** How many times less a side suffers that defends its own land here. */
	public ground(pid: number): number {
		const p = this.provinces[pid];
		return TERRAIN[p.data.terrain].defense * (1 + 0.15 * p.forts);
	}

	private _fight(pid: number, A: Army[], B: Army[]): void {
		const p = this.provinces[pid];
		const terr = this.ground(pid);
		const aDef = A.some((a) => this.friendly(a.realm, p.controller));
		const bDef = B.some((b) => this.friendly(b.realm, p.controller));
		const power = (side: Army[]) => side.reduce((s, a) => s + armyPower(a), 0);
		const menA = A.reduce((s, a) => s + a.men, 0), menB = B.reduce((s, a) => s + a.men, 0);
		const dmgToB = (power(A) * 0.012 * (0.8 + this.rand() * 0.4)) / (bDef ? terr : 1);
		const dmgToA = (power(B) * 0.012 * (0.8 + this.rand() * 0.4)) / (aDef ? terr : 1);
		const apply = (side: Army[], total: number, dmg: number) => {
			for (const a of side) {
				const loss = Math.min(a.men, (dmg * a.men) / Math.max(1, total));
				a.men -= loss;
				a.morale = Math.max(0, a.morale - (loss / Math.max(1, a.men + loss)) * 3.2 - 0.02);
			}
		};
		apply(A, menA, dmgToA);
		apply(B, menB, dmgToB);
		this._battleScore(A, B, dmgToB, dmgToA);

		const broken = (side: Army[]) => side.reduce((s, a) => s + a.men, 0) < 80 || side.reduce((s, a) => s + a.morale * a.men, 0) / Math.max(1, side.reduce((s, a) => s + a.men, 0)) < 0.18;
		const aBroken = broken(A), bBroken = broken(B);
		if (aBroken || bBroken) {
			const losers = aBroken && (!bBroken || menA < menB) ? A : B;
			const winners = losers === A ? B : A;
			for (const w of winners) w.morale = Math.min(1, w.morale + 0.1);
			const winName = this.realms[winners[0].realm].name, loseName = this.realms[losers[0].realm].name;
			const involvesPlayer = winners.concat(losers).some((a) => a.realm === this.player);
			this.addLog(`Battle of ${p.data.name}: ${winName} defeated ${loseName}.`, involvesPlayer ? (winners.some((a) => a.realm === this.player) ? "good" : "bad") : "war", pid);
			for (const l of losers) this._retreat(l);
		}
	}

	private _battleScore(A: Army[], B: Army[], dmgToB: number, dmgToA: number): void {
		const war = this.warBetween(A[0].realm, B[0].realm);
		if (!war) return;
		const aIsAtt = war.attackers.has(A[0].realm);
		const delta = ((dmgToB - dmgToA) / REGIMENT) * 1.5;
		war.battleScore = Math.max(-35, Math.min(35, war.battleScore + (aIsAtt ? delta : -delta)));
		const exA = dmgToA / 2500, exB = dmgToB / 2500;
		for (const a of A) this.realms[a.realm].exhaustion = Math.min(100, this.realms[a.realm].exhaustion + exA / A.length);
		for (const b of B) this.realms[b.realm].exhaustion = Math.min(100, this.realms[b.realm].exhaustion + exB / B.length);
	}

	private _retreat(a: Army): void {
		if (a.men < 50) {
			this.armies.splice(this.armies.indexOf(a), 1);
			return;
		}
		// nearest controlled-by-friend province without hostile armies
		const n = this.provinces.length;
		const seen = new Uint8Array(n);
		const q = [a.province];
		seen[a.province] = 1;
		const prev = new Int32Array(n).fill(-1);
		let target = -1;
		while (q.length) {
			const u = q.shift()!;
			const p = this.provinces[u];
			if (u !== a.province && this.friendly(a.realm, p.controller) && !this.armies.some((b) => b.province === u && this.hostile(a.realm, b.realm))) { target = u; break; }
			for (const v of p.data.n.concat(p.data.sea)) if (!seen[v] && this.canEnter(a.realm, v)) { seen[v] = 1; prev[v] = u; q.push(v); }
		}
		if (target < 0) {
			this.addLog(`An army of ${this.realms[a.realm].name} was destroyed with nowhere to retreat.`, a.realm === this.player ? "bad" : "war", a.province);
			this.armies.splice(this.armies.indexOf(a), 1);
			return;
		}
		const path: number[] = [];
		for (let v = target; v !== a.province; v = prev[v]) path.unshift(v);
		a.path = path;
		a.progress = 0;
		a.edgeHours = this.edgeHours(a.province, path[0]);
		a.retreating = true;
		a.inBattle = false;
	}

	private _sieges(): void {
		for (const p of this.provinces) {
			const here = this.armies.filter((a) => a.province === p.id && !a.retreating && !a.inBattle && !a.path.length);
			// who can take control here?
			const besiegers = here.filter((a) => (p.controller < 0 && p.owner < 0 ? false : this.hostile(a.realm, p.controller)) || (p.controller !== p.owner && this.friendly(a.realm, p.owner) && this.hostile(a.realm, p.controller)));
			const defenders = here.filter((a) => this.friendly(a.realm, p.controller));
			if (!besiegers.length || defenders.length) {
				if (p.siege && !besiegers.length) p.siege = null;
				continue;
			}
			const lead = besiegers.reduce((m, a) => (a.men > m.men ? a : m));
			const men = besiegers.reduce((s, a) => s + a.men, 0);
			if (!p.siege || p.siege.realm !== lead.realm) p.siege = { realm: lead.realm, progress: 0, needed: 10 + p.forts * 25 + p.data.cities * 6 + (p.id === this.realms[p.controller]?.capital ? 10 : 0) };
			p.siege.progress += Math.min(3, Math.sqrt(men / REGIMENT));
			if (p.siege.progress >= p.siege.needed) {
				const old = p.controller;
				p.controller = this.friendly(lead.realm, p.owner) ? p.owner : lead.realm;
				p.siege = null;
				this.mapDirty = true;
				const tone = lead.realm === this.player ? "good" : old === this.player ? "bad" : "war";
				this.addLog(`${p.data.name} ${p.controller === p.owner ? "was liberated by" : "fell to"} ${this.realms[lead.realm].name}.`, tone, p.id);
				this._checkCapitulation(old);
			}
		}
	}

	private _checkCapitulation(realm: number): void {
		if (realm < 0) return;
		const owned = this.provinces.filter((p) => p.owner === realm);
		const held = owned.filter((p) => p.controller === realm).length;
		const capLost = this.provinces[this.realms[realm].capital]?.controller !== realm;
		if (!owned.length || held / owned.length > (capLost ? 0.5 : 0.2)) return;
		for (const w of this.wars.slice()) {
			if (!this.wars.includes(w)) continue; // already ended when an earlier war wiped the realm out
			const isLeaderD = w.leaderD === realm, isLeaderA = w.leaderA === realm;
			if (isLeaderD || isLeaderA) {
				this.addLog(`${this.realms[realm].name} capitulated!`, realm === this.player ? "bad" : "war");
				this.makePeace(w, "surrender", isLeaderD ? "attackers" : "defenders");
			} else if (w.attackers.has(realm) || w.defenders.has(realm)) {
				// a minor participant leaves the war and cedes what it lost
				const side = w.attackers.has(realm) ? w.attackers : w.defenders;
				side.delete(realm);
				for (const p of this.provinces) if (p.owner === realm && p.controller !== realm) p.owner = p.controller;
				for (const p of this.provinces) if (p.controller === realm && p.owner !== realm) p.controller = p.owner;
				this.addLog(`${this.realms[realm].name} surrendered and left the ${w.name}.`, "war");
				this.cleanupRealm(realm);
				this.expelArmies();
				this.mapDirty = true;
			}
		}
	}

	private _buildQueues(): void {
		for (const p of this.provinces) {
			const q = p.queue[0];
			if (!q) continue;
			if (q.kind !== "colonize" && (p.owner !== q.realm || p.controller !== q.realm)) {
				p.queue.shift();
				continue;
			}
			q.hours--;
			if (q.hours > 0) continue;
			p.queue.shift();
			if (q.kind === "regiment") {
				const idle = this.armies.find((a) => a.realm === q.realm && a.province === p.id && !a.path.length && !a.inBattle && !a.retreating);
				if (idle) { idle.men += REGIMENT; idle.max += REGIMENT; }
				else this.spawnArmy(q.realm, p.id, REGIMENT);
				if (q.realm === this.player) this.addLog(`A regiment finished training in ${p.data.name}.`, "good", p.id);
			} else if (q.kind === "fort") {
				p.forts++;
				this.mapDirty = true; // its name on the map gets a badge
				if (q.realm === this.player) this.addLog(`Fortifications completed in ${p.data.name}.`, "good", p.id);
			} else if (q.kind === "develop") {
				p.dev++;
				if (q.realm === this.player) this.addLog(`${p.data.name} grew to development ${p.dev}.`, "good", p.id);
			} else if (q.kind === "colonize") {
				if (p.owner < 0) {
					p.owner = p.controller = q.realm;
					this.mapDirty = true;
					this.addLog(`${this.realms[q.realm].name} settled ${p.data.name}.`, q.realm === this.player ? "good" : "info", p.id);
				}
			}
		}
	}

	private _recoverArmies(): void {
		for (const a of this.armies) {
			if (a.inBattle) continue;
			const p = this.provinces[a.province];
			const home = this.friendly(a.realm, p.controller);
			a.morale = Math.min(1, a.morale + (home ? 0.03 : 0.012));
			if (home && a.men < a.max && !a.path.length) {
				const r = this.realms[a.realm];
				const add = Math.min(a.max - a.men, a.max * 0.01, r.manpower);
				a.men += add;
				r.manpower -= add;
			}
		}
	}

	private _updateWarScores(): void {
		const value = (p: Province) => 1 + p.data.cities * 2 + p.forts + (this.realms.some((r) => r.capital === p.id) ? 3 : 0);
		for (const w of this.wars) {
			let attVal = 0, attTotal = 0, defVal = 0, defTotal = 0;
			for (const p of this.provinces) {
				const v = value(p);
				if (w.defenders.has(p.owner)) { defTotal += v; if (w.attackers.has(p.controller)) attVal += v; }
				if (w.attackers.has(p.owner)) { attTotal += v; if (w.defenders.has(p.controller)) defVal += v; }
			}
			const occ = (attVal / Math.max(1, defTotal) - defVal / Math.max(1, attTotal)) * 100;
			w.score = Math.max(-100, Math.min(100, occ + w.battleScore));
		}
	}

	private _daily(): void {
		for (const r of this.realms) {
			if (!r.alive) continue;
			const inc = this.income(r.id);
			r.gold += inc.net;
			r.manpower += inc.manpower;
			r.lastIncome = inc.net;
			r.lastManpower = inc.manpower;
			if (r.gold < 0) {
				for (const a of this.armies) if (a.realm === r.id) {
					// unpaid soldiers desert until the treasury can carry the army again
					a.morale = Math.max(0, a.morale - 0.08);
					a.men *= 0.92;
					a.max = Math.max(REGIMENT, Math.round((a.max * 0.92) / 100) * 100);
				}
				r.gold = Math.max(-100, r.gold);
				r.exhaustion = Math.min(100, r.exhaustion + 1);
				if (r.id === this.player) this.addLog("The treasury is empty — unpaid soldiers are deserting!", "bad");
			}
			r.exhaustion = this.atWar(r.id) ? Math.min(100, r.exhaustion + 0.4) : Math.max(0, r.exhaustion - 1.5);
		}
		// relations slowly drift back to neutral; neighbours grow wary of the strong
		for (const [k, v] of this.relations) this.relations.set(k, v > 0 ? Math.max(0, v - 0.5) : Math.min(0, v + 0.5));
	}

	private _checkVictory(): void {
		if (this.winner >= 0) return;
		const landed = this.provinces.filter((p) => p.owner >= 0).length;
		for (const r of this.realms) {
			if (!r.alive) continue;
			const owned = this.provinces.filter((p) => p.owner === r.id).length;
			if (owned >= this.provincesToWin || this.realms.filter((x) => x.alive).length === 1) {
				this.winner = r.id;
				this.addLog(`${r.name} dominates the known world (${owned} of ${landed} provinces)!`, r.id === this.player ? "good" : "bad");
			}
		}
	}

	// ---------- saving ----------
	public serialize(): SaveData {
		return {
			version: SAVE_VERSION,
			hour: this.hour,
			player: this.player,
			provinces: this.provinces.map(({ owner, controller, dev, forts, siege, queue }) => ({ owner, controller, dev, forts, siege, queue })),
			realms: this.realms,
			armies: this.armies,
			wars: this.wars.map((w) => ({ ...w, attackers: [...w.attackers], defenders: [...w.defenders] })),
			relations: [...this.relations],
			pacts: [...this.pacts],
			truces: [...this.truces],
			log: this.log,
			offers: this.offers,
			alerts: this.alerts,
			winner: this.winner,
			nextArmy: this._nextArmy,
			nextWar: this._nextWar,
			rng: this._rng,
		};
	}

	/** Rebuilds a game from a snapshot; null when it is damaged or belongs to another version of the map. */
	public static fromSave(data: SaveData | null | undefined): Simulation | null {
		const sim = new Simulation();
		if (!data) return null;
		if ((data.version as number) === 1) inHours(data as unknown as OldSave);
		if (data.version !== SAVE_VERSION) return null;
		const lists = [data.provinces, data.realms, data.armies, data.wars, data.relations, data.pacts, data.truces, data.log, data.offers, data.alerts];
		if (!lists.every(Array.isArray) || data.provinces.length !== sim.provinces.length || data.realms.length !== sim.realms.length || !data.realms[data.player]) return null;
		sim.hour = data.hour;
		sim.player = data.player;
		data.provinces.forEach((p, i) => Object.assign(sim.provinces[i], p));
		sim.realms = data.realms;
		for (const r of sim.realms) {
			r.land ??= landOf(r.name); // saved before realms could be renamed
			if (r.arms && !validArms(r.arms)) delete r.arms;
		}
		sim.armies = data.armies;
		sim.wars = data.wars.map((w) => ({ ...w, attackers: new Set(w.attackers), defenders: new Set(w.defenders) }));
		sim.relations = new Map(data.relations);
		sim.pacts = new Map(data.pacts);
		sim.truces = new Map(data.truces);
		sim.log = data.log;
		sim.logCount = data.log.length;
		sim.offers = data.offers;
		sim.alerts = data.alerts;
		sim.winner = data.winner;
		sim._nextArmy = data.nextArmy;
		sim._nextWar = data.nextWar;
		sim._rng = data.rng;
		return sim;
	}

	// ---------- summaries for the UI ----------
	public shortName(realm: number): string {
		return realm >= 0 ? this.realms[realm].land : this.realmName(realm);
	}

	/** Enemy provinces a side occupies, which it keeps when the other side gives in. */
	public spoils(war: War, side: "attackers" | "defenders"): Province[] {
		const other = side === "attackers" ? war.defenders : war.attackers;
		return this.provinces.filter((p) => war[side].has(p.controller) && other.has(p.owner));
	}

	public get provincesToWin(): number {
		return Math.ceil(this.provinces.length * 0.6);
	}

	public ownedCount(realm: number): number {
		return this.provinces.filter((p) => p.owner === realm).length;
	}

	public stance(realm: number, other: number): string {
		if (realm === other) return "You";
		if (!this.realms[other].alive) return "Fallen";
		if (this.hostile(realm, other)) return "At war";
		if (this.allied(realm, other)) return "Allied";
		const p = this.pact(realm, other);
		if (p === "nonaggression") return "Non-aggression";
		if (p === "trade") return "Trade pact";
		if (this.truceUntil(realm, other) > this.hour) return "Truce";
		return "Neutral";
	}
}
