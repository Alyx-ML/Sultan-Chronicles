import { Simulation, pairKey } from "../../src/game/sim";
import { RealmAI } from "../../src/game/ai";
for (const player of [-1, 1, 7]) {
 const s = new Simulation(); s.player = player; const ai = new RealmAI(s);
 const t = performance.now(); let worst = 0, bad = 0;
 const snap = () => s.realms.map(r => `${r.name.slice(10)}:${s.ownedCount(r.id)}p/${Math.round(s.realmMen(r.id)/1000)}k/${Math.round(r.gold)}g`).join(" ");
 console.log("PLAYER", player, "\n y0", snap());
 let logs = 0; const all: string[] = [];
 for (let y = 1; y <= 30; y++) {
  for (let d = 0; d < 365; d++) { const a = performance.now(); const n0=s.log.length; s.tick(); ai.update(); worst = Math.max(worst, performance.now() - a);
   for (const l of s.log) if (l.day===s.day) all.push(l.text);
   for (const x of s.armies) if (!isFinite(x.men) || x.men < 0 || !s.provinces[x.province] || !s.realms[x.realm].alive) bad++;
   for (const p of s.provinces) if (p.controller !== p.owner && !s.hostile(p.controller, p.owner)) bad++;
  }
  if (y % 5 === 0 || y < 4) console.log(" y" + y, snap(), "wars", s.wars.length, "winner", s.winner);
 }
 console.log(" ms", Math.round(performance.now() - t), "worst tick", worst.toFixed(1), "invariant violations", bad);
 console.log(" wars:", all.filter(x => /declared war|ended in|fallen|capit/.test(x)).slice(0, 14));
}
