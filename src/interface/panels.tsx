import { useState } from "react";

import { COSTS, TERRAIN, fmtMen, fmtSpan, formatDate, shortDate } from "../game/sim";
import { uiState, type PactKind, type PanelId } from "../game/ui-state";
import { worldData } from "../data/world-data";
import { Icon, type IconName } from "./icons";
import { BUILD_ICON, BUILD_LABEL, LogLine } from "./hud";
import { coin, seal } from "./sound";
import { armyStatus, development, giftBlock, refusal, warView, type WarView } from "./facts";
import { Button, IconButton, Meter, RealmBanner, RelationBar, Section, Sums, Tabs, plural, realmStyle, signed, toneOf, useGame } from "./parts";

const TITLES: Record<PanelId, string> = { realm: "Realm", armies: "Armies", diplomacy: "Diplomacy", wars: "Wars", ledger: "Ledger", chronicle: "Chronicle" };

export function SidePanel({ panel }: { panel: PanelId }) {
	const { sim } = useGame();
	const me = sim.realms[sim.player];
	const Body = { realm: RealmPanel, armies: ArmiesPanel, diplomacy: DiplomacyPanel, wars: WarsPanel, ledger: LedgerPanel, chronicle: ChroniclePanel }[panel];
	return (
		<section key={panel} className="sc-panel sc-side" data-wide={panel === "ledger" || undefined} data-paper={panel === "ledger" || panel === "chronicle" || undefined} style={realmStyle(me.color)} aria-label={TITLES[panel]}>
			<header className="sc-panel-head">
				<h2 className="sc-cartouche">{panel === "realm" ? me.name : TITLES[panel]}</h2>
				<IconButton icon="close" label="Close (Esc)" onClick={() => uiState.closePanel()} />
			</header>
			<Body />
		</section>
	);
}

// ---------- realm ----------
function RealmPanel() {
	const { sim, commands } = useGame();
	const me = sim.realms[sim.player];
	const income = sim.income(me.id);
	const mine = sim.provinces.filter((p) => p.owner === me.id);
	const rivals = sim.realms.filter((r) => r.alive).sort((a, b) => sim.ownedCount(b.id) - sim.ownedCount(a.id));
	const works = sim.provinces.filter((p) => p.queue.some((q) => q.realm === me.id));
	const richest = [...mine].sort((a, b) => sim.provinceIncome(b) - sim.provinceIncome(a)).slice(0, 5);
	const heroes = worldData.heroes.filter((h) => h.realm === me.id);
	return (
		<div className="sc-scroll sc-panel-body">
			{me.ruler && <p className="sc-hero"><Icon name="crown" size={26} /><span><strong>{me.ruler}</strong>{me.name}, ruling from {sim.provinces[sim.capitalOf(me.id)].data.name}</span></p>}
			<Section title="Daily balance" aside={<b data-tone={toneOf(income.net)}>{signed(income.net, 1)} gold</b>}>
				<Sums rows={[["Taxes from provinces", signed(income.tax, 1), "good"], ["Trade pacts", signed(income.trade, 1), toneOf(income.trade)], ["Army pay", signed(-income.armyUpkeep, 1), toneOf(-income.armyUpkeep)], ["Fort upkeep", signed(-income.fortUpkeep, 1), toneOf(-income.fortUpkeep)]]} total={["In the treasury", `${Math.floor(me.gold)} gold`]} />
			</Section>
			<Section title="Path to victory" aside={`${sim.provincesToWin} provinces win the game`}>
				<ol className="sc-race">
					{rivals.map((r) => (
						<li key={r.id} data-me={r.id === me.id || undefined}>
							<RealmBanner sim={sim} realm={r.id} width={24} tip={false} />
							<span>{sim.shortName(r.id)}</span>
							<i style={{ ...realmStyle(r.color), width: `${(sim.ownedCount(r.id) / sim.provincesToWin) * 100}%` }} />
							<b>{sim.ownedCount(r.id)}</b>
						</li>
					))}
				</ol>
			</Section>
			<Section title="Under construction" aside={works.length || undefined}>
				{!works.length && <p className="sc-empty">Nothing is being built. Select one of your provinces on the map to recruit, develop or fortify it.</p>}
				{works.map((p) => p.queue.filter((q) => q.realm === me.id).map((q, i) => (
					<button key={`${p.id}-${i}`} type="button" className="sc-line" onClick={() => commands.goTo(p.id)}>
						<Icon name={BUILD_ICON[q.kind]} size={22} /><span>{BUILD_LABEL[q.kind]}, {p.data.name}</span><b>{i ? "waiting" : fmtSpan(q.hours)}</b>
						<Meter value={1 - q.hours / q.total} tone="progress" label="Progress" />
					</button>
				)))}
			</Section>
			{heroes.map((h) => <Section key={h.name} title="Hero of the realm"><p className="sc-hero"><Icon name="star" size={26} /><span><strong>{h.name}</strong>{h.lore}. Leads your main army and adds 20% to its combat strength.</span></p></Section>)}
			<Section title="Richest provinces" aside="gold a day">
				{richest.map((p) => (
					<button key={p.id} type="button" className="sc-line" onClick={() => commands.goTo(p.id)}>
						<Icon name={p.id === me.capital ? "crown" : p.data.terrain} size={20} /><span>{p.data.name}{p.id === me.capital && <small> Capital</small>}</span><b>{sim.provinceIncome(p).toFixed(1)}</b>
					</button>
				))}
			</Section>
		</div>
	);
}

// ---------- armies ----------
function ArmiesPanel() {
	const { sim, selectedArmy, commands } = useGame();
	const me = sim.realms[sim.player];
	const armies = sim.armies.filter((a) => a.realm === me.id);
	const barracks = sim.provinces.filter((p) => p.owner === me.id && p.controller === me.id && (p.data.cities || p.data.forts || p.forts || p.id === me.capital)).sort((a, b) => Number(b.id === me.capital) - Number(a.id === me.capital) || a.data.name.localeCompare(b.data.name));
	const [all, setAll] = useState(false);
	return (
		<div className="sc-scroll sc-panel-body">
			<Section title="In the field" aside={`${Math.round(sim.realmMen(me.id)).toLocaleString()} soldiers`}>
				{!armies.length && <p className="sc-empty">You have no soldiers. Raise a regiment below.</p>}
				{armies.map((a) => {
					const status = armyStatus(sim, a);
					return (
						<button key={a.id} type="button" className="sc-army" aria-pressed={selectedArmy === a.id} onClick={() => commands.selectArmy(a)}>
							<Icon name={status.icon} size={26} />
							<span className="sc-army-name"><strong>{sim.provinces[a.province].data.name}</strong><small>{status.text}{a.general && `. Led by ${a.general}`}</small></span>
							<span className="sc-army-men">{Math.round(a.men).toLocaleString()}<small>of {a.max.toLocaleString()}</small></span>
							<span className="sc-army-bars"><Meter value={a.men / a.max} tone="strength" label="Strength" /><Meter value={a.morale} tone="morale" label="Morale" /></span>
						</button>
					);
				})}
				{armies.length > 0 && <p className="sc-note"><i data-tone="strength" />Strength<i data-tone="morale" />Morale. Select an army, then right-click a province to march there.</p>}
			</Section>
			<Section title="Recruit" aside={`${COSTS.regimentGold} gold, 1,000 manpower, ${fmtSpan(COSTS.regimentHours)}`}>
				{(all ? barracks : barracks.slice(0, 8)).map((p) => {
					const queued = p.queue.filter((q) => q.kind === "regiment").length;
					return (
						<div key={p.id} className="sc-line sc-line-static">
							<Icon name={p.id === me.capital ? "crown" : p.data.cities ? "house" : "castle"} size={20} />
							<button type="button" className="sc-link" onClick={() => commands.goTo(p.id)}>{p.data.name}</button>
							<b>{queued ? `${queued} training` : ""}</b>
							<Button icon="recruit" reason={sim.canBuild(me.id, p.id, "regiment")} onClick={() => commands.build(p.id, "regiment")}>Recruit</Button>
						</div>
					);
				})}
				{!barracks.length && <p className="sc-empty">Regiments need a city, a stronghold or the capital, and you control none.</p>}
				{barracks.length > 8 && <Button tone="plain" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${barracks.length} places`}</Button>}
			</Section>
		</div>
	);
}

// ---------- diplomacy ----------
const STANCE_TONE: Record<string, string> = { "At war": "bad", Allied: "good", "Non-aggression": "info", "Trade pact": "info" };

function Order({ icon, label, detail, reason, tone, onClick }: { icon: IconName; label: string; detail: string; reason?: string; tone?: "danger"; onClick: () => void }) {
	return (
		<button type="button" className="sc-order" data-tone={tone} aria-disabled={reason ? true : undefined} onClick={reason ? undefined : onClick}>
			<Icon name={icon} size={30} />
			<span><strong>{label}</strong><small data-tone={reason ? "bad" : undefined}>{reason || detail}</small></span>
		</button>
	);
}

function RealmDetail({ realm }: { realm: number }) {
	const { sim, commands } = useGame();
	const me = sim.player;
	const r = sim.realms[realm];
	const pact = sim.pact(me, realm);
	const war = sim.warBetween(me, realm);
	const allies = sim.realms.filter((o) => o.alive && sim.allied(realm, o.id));
	const enemies = sim.realms.filter((o) => o.alive && sim.hostile(realm, o.id));
	const propose = (kind: PactKind, label: string, detail: string, icon: IconName) => {
		const no = refusal(sim, realm, kind);
		return <Order key={kind} icon={icon} label={label} detail={`Will accept. ${detail}`} reason={no} onClick={() => { commands.propose(realm, kind); seal(); }} />;
	};
	return (
		<div className="sc-realm-detail">
			<div className="sc-versus-table">
				<span /><b>{sim.shortName(realm)}</b><b>You</b>
				<span>Provinces</span><span>{sim.ownedCount(realm)}</span><span>{sim.ownedCount(me)}</span>
				<span>Soldiers</span><span>{fmtMen(sim.realmMen(realm))}</span><span>{fmtMen(sim.realmMen(me))}</span>
				<span>Income</span><span>{signed(sim.income(realm).net, 1)}</span><span>{signed(sim.income(me).net, 1)}</span>
			</div>
			<dl className="sc-ties">
				<div><dt>Allies</dt><dd>{allies.length ? allies.map((o) => <span key={o.id}><RealmBanner sim={sim} realm={o.id} width={24} tip={false} />{o.id === me ? "You" : sim.shortName(o.id)}</span>) : "None"}</dd></div>
				<div><dt>At war with</dt><dd>{enemies.length ? enemies.map((o) => <span key={o.id}><RealmBanner sim={sim} realm={o.id} width={24} tip={false} />{o.id === me ? "You" : sim.shortName(o.id)}</span>) : "Nobody"}</dd></div>
			</dl>
			<div className="sc-orders">
				{war ? (
					<Order icon="swords" label="Negotiate peace" detail={`Open the ${war.name}`} onClick={() => uiState.togglePanel("wars")} />
				) : (
					<>
						<Order icon="gift" label="Send a gift" detail={`Costs ${COSTS.improveGold} gold, relations rise by 12`} reason={giftBlock(sim, realm)} onClick={() => { commands.gift(realm); coin(); }} />
						{pact === "alliance" ? (
							<Order icon="rings" label="End the alliance" detail="Relations fall by 25" tone="danger" onClick={() => commands.breakAlliance(realm)} />
						) : (
							<>
								{propose("alliance", "Propose an alliance", "Allies defend each other in war.", "rings")}
								{!pact && propose("nonaggression", "Propose a non-aggression pact", "Whoever breaks it angers every realm.", "treaty")}
								{!pact && propose("trade", "Propose a trade pact", "Adds 6% to both sides' taxes.", "trade")}
							</>
						)}
						<Order icon="swords" label="Declare war" detail="Shows both sides' strength first" reason={sim.canDeclareWar(me, realm)} tone="danger" onClick={() => commands.declareWar(realm)} />
					</>
				)}
				<Order icon="eye" label="Show on the map" detail={`Capital: ${sim.provinces[r.capital].data.name}`} onClick={() => commands.goTo(sim.capitalOf(realm))} />
			</div>
		</div>
	);
}

function DiplomacyPanel() {
	const { sim } = useGame();
	const others = sim.realms.filter((r) => r.id !== sim.player);
	return (
		<div className="sc-scroll sc-panel-body sc-panel-flush">
			{others.filter((r) => r.alive).map((r) => {
				const open = uiState.diplomacyWith === r.id;
				const relation = Math.round(sim.relation(sim.player, r.id));
				const stance = sim.stance(sim.player, r.id);
				const truce = sim.truceUntil(sim.player, r.id);
				return (
					<div key={r.id} className="sc-realm" data-open={open || undefined} style={realmStyle(r.color)}>
						<button type="button" className="sc-realm-row" aria-expanded={open} onClick={() => { uiState.diplomacyWith = open ? -1 : r.id; uiState.notify(); }}>
							<RealmBanner sim={sim} realm={r.id} width={36} tip={false} />
							<span className="sc-realm-name"><strong>{r.name}</strong><small data-tone={STANCE_TONE[stance]}>{stance === "Truce" ? `Truce until ${shortDate(truce)}` : stance}</small></span>
							<span className="sc-realm-relation"><b data-tone={toneOf(relation)}>{signed(relation)}</b><RelationBar value={relation} /></span>
							<Icon name="down" size={16} />
						</button>
						{open && <RealmDetail realm={r.id} />}
					</div>
				);
			})}
			{others.some((r) => !r.alive) && <p className="sc-empty">Fallen: {others.filter((r) => !r.alive).map((r) => r.name).join(", ")}.</p>}
		</div>
	);
}

// ---------- wars ----------
function WarCard({ view }: { view: WarView }) {
	const { sim, commands } = useGame();
	const { war, ours, theirs, score } = view;
	const side = (which: "attackers" | "defenders", leader: number) => {
		const realms = [leader, ...[...war[which]].filter((r) => r !== leader)];
		return (
			<div>
				<strong>{view.mine ? (which === ours ? "Your side" : "Enemies") : which === "attackers" ? "Attackers" : "Defenders"}</strong>
				<span className="sc-banners">{realms.map((r) => <RealmBanner key={r} sim={sim} realm={r} width={36} />)}</span>
				<small>{fmtMen(sim.sideMen(war[which]))} soldiers</small>
				<small>holds {plural(sim.spoils(war, which).length, "enemy province")}</small>
			</div>
		);
	};
	const terms = (kind: "demands" | "white" | "surrender") => (sim.peaceAcceptance(war, sim.player, kind) ? "" : kind === "demands" ? `They refuse: needs a war score of 25, now ${score}` : "They refuse: they believe they are winning");
	return (
		<article className="sc-war">
			<h4>{war.name}<small>since {formatDate(war.start / 24)}</small></h4>
			<div className="sc-war-sides">{side(ours, view.ourLeader)}<div className="sc-war-score"><b data-tone={toneOf(score)}>{signed(score)}</b><small>War score</small></div>{side(theirs, view.enemyLeader)}</div>
			<RelationBar value={score} />
			{view.mine && (view.leads ? (
				<div className="sc-orders">
					<Order icon="flag" label="Demand the occupied land" detail={`Accepted. Your side keeps ${plural(sim.spoils(war, ours).length, "province")}`} reason={terms("demands")} onClick={() => commands.offerPeace(war, "demands")} />
					<Order icon="treaty" label="White peace" detail="Accepted. All occupied land goes back" reason={terms("white")} onClick={() => commands.offerPeace(war, "white")} />
					<Order icon="warning" label="Concede" detail={`The enemy keeps ${plural(sim.spoils(war, theirs).length, "province")}`} tone="danger" onClick={() => commands.offerPeace(war, "surrender")} />
				</div>
			) : <p className="sc-empty">Only the war leaders, {sim.shortName(war.leaderA)} and {sim.shortName(war.leaderD)}, can negotiate peace.</p>)}
		</article>
	);
}

function WarsPanel() {
	const { sim } = useGame();
	const wars = sim.wars.map((w) => warView(sim, w));
	const mine = wars.filter((w) => w.mine);
	const other = wars.filter((w) => !w.mine);
	return (
		<div className="sc-scroll sc-panel-body">
			<Section title="Your wars" aside={mine.length || undefined}>
				{mine.map((w) => <WarCard key={w.war.id} view={w} />)}
				{!mine.length && <p className="sc-empty">You are at peace. War is declared from the Diplomacy screen (D).</p>}
			</Section>
			<Section title="Other wars" aside={other.length || undefined}>
				{other.map((w) => <WarCard key={w.war.id} view={w} />)}
				{!other.length && <p className="sc-empty">The other Sultans are not fighting each other.</p>}
			</Section>
		</div>
	);
}

// ---------- ledger ----------
interface Column<T> {
	id: string;
	label: string;
	value: (row: T) => number | string;
	show?: (row: T) => React.ReactNode;
}

function Table<T extends { id: number }>({ rows, columns, first, highlight, onPick }: { rows: T[]; columns: Column<T>[]; first: string; highlight: (row: T) => boolean; onPick: (row: T) => void }) {
	const [sort, setSort] = useState<{ id: string; down: boolean }>({ id: first, down: true });
	const column = columns.find((c) => c.id === sort.id)!;
	const sorted = [...rows].sort((a, b) => {
		const x = column.value(a), y = column.value(b);
		return (typeof x === "string" ? x.localeCompare(y as string) : (x as number) - (y as number)) * (sort.down ? -1 : 1);
	});
	return (
		<table className="sc-table">
			<thead><tr>{columns.map((c) => <th key={c.id} aria-sort={c.id === sort.id ? (sort.down ? "descending" : "ascending") : undefined}><button type="button" onClick={() => setSort({ id: c.id, down: c.id === sort.id ? !sort.down : typeof c.value(rows[0] ?? ({} as T)) !== "string" })}>{c.label}<Icon name="down" size={12} /></button></th>)}</tr></thead>
			<tbody>{sorted.map((row) => <tr key={row.id} data-me={highlight(row) || undefined}>{columns.map((c, i) => <td key={c.id}>{i ? (c.show ? c.show(row) : c.value(row)) : <button type="button" className="sc-link" onClick={() => onPick(row)}>{c.show ? c.show(row) : c.value(row)}</button>}</td>)}</tr>)}</tbody>
		</table>
	);
}

function LedgerPanel() {
	const { sim, commands } = useGame();
	const [tab, setTab] = useState<"sultans" | "provinces">("sultans");
	const me = sim.player;
	return (
		<>
			<Tabs label="Ledger pages" value={tab} onChange={setTab} options={[["sultans", "All Sultans"], ["provinces", "Your provinces"]]} />
			<div className="sc-scroll sc-panel-body sc-panel-flush">
				{tab === "sultans" ? (
					<Table key="s" rows={sim.realms.filter((r) => r.alive)} first="land" highlight={(r) => r.id === me} onPick={(r) => (r.id === me ? commands.goTo(sim.capitalOf(me)) : uiState.openDiplomacy(r.id))}
						columns={[
							{ id: "name", label: "Sultan", value: (r) => sim.shortName(r.id), show: (r) => <span className="sc-cell-realm"><RealmBanner sim={sim} realm={r.id} width={27} tip={false} />{sim.shortName(r.id)}</span> },
							{ id: "land", label: "Provinces", value: (r) => sim.ownedCount(r.id) },
							{ id: "dev", label: "Development", value: (r) => development(sim, r.id) },
							{ id: "income", label: "Income", value: (r) => sim.income(r.id).net, show: (r) => signed(sim.income(r.id).net, 1) },
							{ id: "gold", label: "Gold", value: (r) => Math.floor(r.gold) },
							{ id: "men", label: "Soldiers", value: (r) => sim.realmMen(r.id), show: (r) => fmtMen(sim.realmMen(r.id)) },
							{ id: "pool", label: "Manpower", value: (r) => r.manpower, show: (r) => fmtMen(r.manpower) },
							{ id: "tired", label: "Exhaustion", value: (r) => r.exhaustion, show: (r) => `${Math.round(r.exhaustion)}%` },
						]} />
				) : (
					<Table key="p" rows={sim.provinces.filter((p) => p.owner === me)} first="income" highlight={() => false} onPick={(p) => commands.goTo(p.id)}
						columns={[
							{ id: "name", label: "Province", value: (p) => p.data.name },
							{ id: "terrain", label: "Terrain", value: (p) => TERRAIN[p.data.terrain].label },
							{ id: "dev", label: "Development", value: (p) => p.dev },
							{ id: "forts", label: "Forts", value: (p) => p.forts },
							{ id: "income", label: "Income", value: (p) => sim.provinceIncome(p), show: (p) => sim.provinceIncome(p).toFixed(1) },
							{ id: "pool", label: "Manpower", value: (p) => Math.round(sim.provinceManpower(p)) },
							{ id: "work", label: "Building", value: (p) => (p.queue[0] ? BUILD_LABEL[p.queue[0].kind] : "–") },
						]} />
				)}
			</div>
		</>
	);
}

// ---------- chronicle ----------
function ChroniclePanel() {
	const { sim } = useGame();
	const [tab, setTab] = useState<"all" | "mine" | "atlas">("all");
	const name = sim.realmName(sim.player);
	const entries = sim.log.filter((l) => !l.text.startsWith("[") && (tab === "all" || l.text.includes(name) || l.tone === "good" || l.tone === "bad")).reverse();
	return (
		<>
			<Tabs label="Chronicle pages" value={tab} onChange={setTab} options={[["all", "Your reign"], ["mine", "About you"], ["atlas", "Before 1622"]]} />
			<div className="sc-scroll sc-panel-body sc-panel-flush">
				{tab === "atlas"
					? [...worldData.history].reverse().map((h, i) => <div key={i} className="sc-log" data-tone="info"><Icon name="book" size={15} /><span>{h.text}</span><time>{h.when || "Undated"}</time></div>)
					: entries.map((l, i) => <LogLine key={entries.length - i} entry={l} full />)}
			</div>
		</>
	);
}
