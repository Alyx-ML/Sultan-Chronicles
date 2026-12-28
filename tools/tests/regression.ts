// Run with: bun tools/tests/regression.ts
import { Simulation } from "../../src/game/sim";
import { RealmAI } from "../../src/game/ai";

let failed = 0;
function check(name: string, ok: boolean, detail = ""): void {
	console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
	if (!ok) failed++;
}

function occupy(s: Simulation, victim: number, by: number): void {
	for (const p of s.provinces) if (p.owner === victim) p.controller = by;
}

// 1. A realm that leads two wars capitulates: only its own wars may end.
{
	const s = new Simulation();
	s.pacts.clear();
	const first = s.declareWar(1, 7)!, second = s.declareWar(6, 7)!, unrelated = s.declareWar(2, 3)!;
	occupy(s, 7, 1);
	(s as any)._checkCapitulation(7);
	check("capitulation ends only the loser's wars", s.wars.includes(unrelated) && !s.wars.includes(first) && !s.wars.includes(second), `wars left: ${s.wars.map((w) => w.name).join(", ") || "none"}`);
}

// 2. A war leader is wiped out by someone else: a surviving ally must take over so peace stays possible.
{
	const s = new Simulation();
	s.pacts.clear();
	s.pacts.set("3-7", "alliance");
	const war = s.declareWar(1, 7)!;
	for (const p of s.provinces) if (p.owner === 7) p.owner = p.controller = 6;
	s.cleanupRealm(7);
	check("a dead war leader is replaced", s.wars.includes(war) && s.realms[war.leaderD].alive && war.defenders.has(war.leaderD), `leader: ${s.realmName(war.leaderD)}`);
}

// 3. A restored save must play out exactly like the game it was taken from.
if ("fromSave" in Simulation) {
	const a = new Simulation();
	a.player = 1;
	const aiA = new RealmAI(a);
	for (let d = 0; d < 900; d++) { a.tick(); aiA.update(); }
	const b = (Simulation as any).fromSave(JSON.parse(JSON.stringify((a as any).serialize()))) as Simulation;
	const aiB = new RealmAI(b);
	for (let d = 0; d < 2500; d++) { a.tick(); aiA.update(); b.tick(); aiB.update(); }
	check("save and load round-trips", JSON.stringify((a as any).serialize()) === JSON.stringify((b as any).serialize()));
	check("broken saves are rejected", [null, {}, { version: 99 }, { ...(a as any).serialize(), provinces: [] }, { ...(a as any).serialize(), armies: undefined }].every((x) => (Simulation as any).fromSave(x) === null));
} else check("save and load round-trips", false, "not implemented");

process.exit(failed ? 1 : 0);
