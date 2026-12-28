import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { TERRAIN, dateOf, fmtMen, fmtSpan, formatDate, shortDate, type Army, type LogEntry } from "../game/sim";
import { forecast } from "../game/forecast";
import { LEGEND } from "../game/map-modes";
import { seasonAt } from "../game/seasons";
import { uiState, type MapMode, type PanelId } from "../game/ui-state";
import { TITLE_OF } from "../game/heraldry";
import { Standard } from "./banner";
import { Icon, type IconName } from "./icons";
import { Count, IconButton, Meter, RealmBanner, Sums, TipTitle, plural, realmStyle, signed, toneOf, useGame, useTip, useUI } from "./parts";
import { armyErrand, armyStatus, warView } from "./facts";
import { Term } from "./glossary";
import { mute, prefs, unmuteAll } from "./prefs";

// ---------- top bar ----------
function Resource({ icon, label, value, spoken, alarm, delta, tone, tip, onClick }: { icon: IconName; label: string; value: React.ReactNode; spoken: string; alarm?: boolean; delta?: string; tone?: "good" | "bad"; tip: () => React.ReactNode; onClick: () => void }) {
	return (
		<button type="button" className="sc-resource" data-kind={icon} aria-label={`${label}: ${spoken}${delta ? `, ${delta}` : ""}`} onClick={onClick} {...useTip(tip)}>
			<Icon name={icon} size={22} />
			<span className="sc-resource-value" data-tone={alarm ? "bad" : undefined}>{value}{delta && <small data-tone={tone}>{delta}</small>}</span>
		</button>
	);
}

const gold = (n: number) => Math.floor(n).toLocaleString("en");

export function TopBar() {
	const { sim, speed, commands } = useGame();
	const me = sim.realms[sim.player];
	const income = sim.income(me.id);
	const owned = sim.ownedCount(me.id);
	const armies = sim.armies.filter((a) => a.realm === me.id);
	const rank = 1 + sim.realms.filter((r) => r.alive && sim.ownedCount(r.id) > owned).length;
	return (
		<header className="sc-top" style={realmStyle(me.color)}>
			<div className="sc-plaque">
				<button type="button" className="sc-crest" onClick={() => uiState.togglePanel("realm")} aria-label={`${me.name}: open realm overview`} {...useTip(() => <><TipTitle>{me.ruler ? `${me.ruler}, ${me.name}` : me.name}</TipTitle><p>{me.alive ? `Ranked ${rank} of ${sim.realms.filter((r) => r.alive).length} by land.` : "Fallen."} Open the realm overview (R).</p></>)}>
					<Standard realm={me} width={48} fallen={!me.alive} />
				</button>
				<Resource icon="coin" label="Gold" value={<Count value={me.gold} show={gold} />} spoken={gold(me.gold)} alarm={me.gold < 0} delta={signed(income.net, 1)} tone={toneOf(income.net)} onClick={() => uiState.togglePanel("realm")}
					tip={() => <><TipTitle>Gold each day</TipTitle><Sums rows={[["Taxes", signed(income.tax, 1), "good"], ["Trade pacts", signed(income.trade, 1), toneOf(income.trade)], ["Army pay", signed(-income.armyUpkeep, 1), toneOf(-income.armyUpkeep)], ["Fort upkeep", signed(-income.fortUpkeep, 1), toneOf(-income.fortUpkeep)]]} total={["Balance", signed(income.net, 1), toneOf(income.net)]} /><p>If the treasury falls below zero, unpaid soldiers desert. Learn about <Term id="upkeep" />, <Term id="trade">trade pacts</Term> and <Term id="development" />.</p></>} />
				<Resource icon="people" label="Manpower" value={<Count value={me.manpower} show={fmtMen} />} spoken={fmtMen(me.manpower)} delta={`+${fmtMen(income.manpower)}`} tone="good" onClick={() => uiState.togglePanel("armies")}
					tip={() => <><TipTitle>Manpower</TipTitle><p>{Math.round(me.manpower).toLocaleString()} recruits are waiting and {Math.round(income.manpower).toLocaleString()} join each day. A <Term id="regiment" /> needs 1,000, and armies refill from here at home. <Term id="exhaustion">War exhaustion</Term> lowers it.</p></>} />
				<Resource icon="helmet" label="Soldiers" value={<Count value={sim.realmMen(me.id)} show={fmtMen} />} spoken={fmtMen(sim.realmMen(me.id))} onClick={() => uiState.togglePanel("armies")}
					tip={() => <><TipTitle>Your soldiers</TipTitle><p>{Math.round(sim.realmMen(me.id)).toLocaleString()} soldiers in {plural(armies.length, "army", "armies")}. Their <Term id="upkeep" /> is {(sim.realmMen(me.id) / 1000 * 0.9).toFixed(1)} gold a day. Open the army list (A).</p></>} />
				<Resource icon="flag" label="Provinces" value={`${owned} / ${sim.provincesToWin}`} spoken={`${owned} of ${sim.provincesToWin}`} onClick={() => uiState.togglePanel("ledger")}
					tip={() => <><TipTitle>Path to victory</TipTitle><p>You own {owned} of the {sim.provincesToWin} provinces needed to dominate the known world.</p><Meter value={owned / sim.provincesToWin} tone="progress" label="Provinces towards victory" /></>} />
				<Resource icon="hourglass" label="Exhaustion" value={`${Math.round(me.exhaustion)}%`} spoken={`${Math.round(me.exhaustion)}%`} alarm={me.exhaustion >= 25} onClick={() => uiState.togglePanel("wars")}
					tip={() => <><TipTitle>War exhaustion</TipTitle><p>Battles and long wars tire your people. At this level it lowers daily <Term id="manpower" /> by {Math.round(me.exhaustion / 2)}%. It fades in peacetime.</p></>} />
				<button type="button" className="sc-find" aria-label="Find a city, Sultan or army" onClick={() => uiState.find(true)} {...useTip(() => "Find a city, Sultan or army (F)")}><Icon name="search" size={17} /></button>
			</div>
			<div className="sc-clock" data-paused={!speed || undefined}>
				<Clock />
				<SpeedDial />
				<button type="button" className="sc-menu-button" aria-label="Game menu" onClick={commands.openMenu} {...useTip(() => "Game menu (Esc)")}><Icon name="menu" size={30} /></button>
			</div>
		</header>
	);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Minutes the clock moves on at a time, by speed: one step a second. Goes with MS_PER_DAY in strategy-game.ts. */
const MINUTES = [1, 1, 5, 15, 60, 360];

/** Date and time of day. Follows the game frame by frame, while the rest of the interface looks only a few times a second. */
function Clock() {
	const game = useGame();
	const { speed, commands } = game;
	const read = () => {
		const day = Math.floor(game.time), step = MINUTES[speed];
		return day * 1440 + Math.floor(((game.time - day) * 1440) / step + 1e-6) * step;
	};
	const [, setMinute] = useState(0);
	useEffect(() => {
		if (!speed) return;
		let frame = 0;
		const follow = () => {
			setMinute(read()); // draws again only when it changed
			frame = requestAnimationFrame(follow);
		};
		follow();
		return () => cancelAnimationFrame(frame);
	}, [game, speed]);
	const minutes = read(), day = Math.floor(minutes / 1440);
	const two = (n: number) => String(Math.floor(n)).padStart(2, "0");
	const season = seasonAt(day), title = season.name[0].toUpperCase() + season.name.slice(1);
	return (
		<>
		<span className="sc-season" role="img" aria-label={title} {...useTip(() => <><TipTitle>{title}</TipTitle><p>Day {season.day} of {season.days}.</p></>)}><Icon name={season.name} size={28} /></span>
		<button type="button" className="sc-date" onClick={commands.togglePause} aria-label={`${formatDate(day)}, ${speed ? `speed ${speed}, click to pause` : "paused, click to continue"}`} {...useTip(() => (speed ? "Pause (Space)" : "Let time flow (Space)"))}>
			<strong>{formatDate(day)}</strong>
			<span><Icon name={speed ? "pause" : "play"} size={13} />{speed ? `${WEEKDAYS[dateOf(day).getUTCDay()]} ${two((minutes % 1440) / 60)}:${two(minutes % 60)}` : "Paused"}</span>
		</button>
		</>
	);
}

const NUMERALS = ["I", "II", "III", "IV", "V"];

/** Half a clock face: each segment is a speed, the hub stops and starts time. */
function SpeedDial() {
	const { speed, lastSpeed, commands } = useGame();
	const shown = speed || lastSpeed;
	return (
		<div className="sc-dial" role="group" aria-label="Game speed">
			{NUMERALS.map((numeral, i) => {
				const at = ((-72 + i * 36) * Math.PI) / 180;
				return (
					<button key={numeral} type="button" aria-label={`Speed ${i + 1}`} aria-pressed={speed === i + 1} data-on={i < shown || undefined} style={{ clipPath: wedge(i) }} onClick={() => commands.setSpeed(i + 1)} {...useTip(() => `Speed ${i + 1} (${i + 1})`)}>
						<span style={{ left: 60 + Math.sin(at) * 38, top: 61 - Math.cos(at) * 38 }}>{numeral}</span>
					</button>
				);
			})}
			<i className="sc-dial-face" />
			<i className="sc-dial-needle" style={{ rotate: `${-72 + (shown - 1) * 36}deg` }} />
			<button type="button" className="sc-dial-hub" aria-label={speed ? "Pause" : "Let time flow"} onClick={commands.togglePause} {...useTip(() => (speed ? "Pause (Space)" : "Let time flow (Space)"))}><Icon name={speed ? "pause" : "play"} size={17} /></button>
		</div>
	);
}

/** One fifth of the half circle around 60,61, as a clip path. */
function wedge(i: number): string {
	const at = (r: number, degrees: number) => `${(60 + Math.sin((degrees * Math.PI) / 180) * r).toFixed(1)}px ${(61 - Math.cos((degrees * Math.PI) / 180) * r).toFixed(1)}px`;
	const from = -90 + i * 36;
	return `polygon(${[0, 9, 18, 27, 36].map((a) => at(54, from + a)).join(", ")}, ${[36, 18, 0].map((a) => at(21, from + a)).join(", ")})`;
}

// ---------- left rail ----------
const RAIL: [PanelId, IconName, string, string][] = [
	["realm", "crown", "Realm", "R"],
	["armies", "shield", "Armies", "A"],
	["diplomacy", "treaty", "Diplomacy", "D"],
	["wars", "swords", "Wars", "C"],
	["ledger", "ledger", "Ledger", "L"],
	["chronicle", "book", "Chronicle", "H"],
];

export function Rail() {
	const { sim } = useGame();
	const wars = sim.wars.filter((w) => w.attackers.has(sim.player) || w.defenders.has(sim.player)).length;
	return (
		<nav className="sc-rail" style={realmStyle(sim.realms[sim.player].color)} aria-label="Realm screens">
			{RAIL.map(([id, icon, label, hotkey]) => (
				<button key={id} type="button" aria-pressed={uiState.panel === id} aria-label={id === "wars" && wars ? `${label}, ${wars} active` : label} onClick={() => uiState.togglePanel(id)}>
					<Icon name={icon} size={26} />
					{/* every name slides out while the pointer is on the rail */}
					<span>{label}<kbd>{hotkey}</kbd></span>
					{id === "wars" && wars > 0 && <b>{wars}</b>}
				</button>
			))}
		</nav>
	);
}

// ---------- alerts ----------
/** What costs land or soldiers right now, what will soon, and what is only advice. */
const RANKS = ["urgent", "warning", "advice"] as const;

interface Alert {
	id: string;
	icon: IconName;
	rank: (typeof RANKS)[number];
	/** Two or three words, always visible. */
	label: string;
	title: string;
	text: string;
	/** Changes when the matter becomes a new one, which brings a dismissed alert back. */
	about?: string;
	go: () => void;
}

/** Alerts put away by hand, with what they were about; forgotten once the matter is over. */
const dismissed = new Map<string, string>();

function useAlerts(): Alert[] {
	const { sim, commands } = useGame();
	const me = sim.realms[sim.player];
	const out: Alert[] = [];
	if (!me.alive) return out;
	const mine = sim.provinces.filter((p) => p.owner === me.id);
	const besieged = mine.filter((p) => p.siege && p.controller === me.id);
	const lost = mine.filter((p) => p.controller !== me.id);
	const battles = sim.battles.filter((id) => sim.armies.some((a) => a.province === id && a.realm === me.id));
	const income = sim.income(me.id);
	if (battles.length) out.push({ id: "battle", label: plural(battles.length, "battle"), icon: "burst", rank: "urgent", title: plural(battles.length, "battle"), text: `Your soldiers are fighting at ${battles.map((id) => sim.provinces[id].data.name).join(", ")}.`, go: () => commands.goTo(battles[0]) });
	if (besieged.length) out.push({ id: "siege", label: plural(besieged.length, "siege"), icon: "castle", rank: "urgent", title: `${plural(besieged.length, "province")} under siege`, text: besieged.map((p) => `${p.data.name} (${Math.round((p.siege!.progress / p.siege!.needed) * 100)}%)`).join(", "), go: () => commands.goTo(besieged[0].id) });
	if (lost.length) out.push({ id: "lost", label: `${lost.length} occupied`, icon: "flag", rank: "urgent", title: `${plural(lost.length, "province")} occupied`, text: `Enemies hold ${lost.slice(0, 6).map((p) => p.data.name).join(", ")}${lost.length > 6 ? " and more" : ""}. March in to free them.`, go: () => commands.goTo(lost[0].id) });
	if (me.gold < 0) out.push({ id: "broke", label: "Treasury empty", icon: "coin", rank: "urgent", title: "The treasury is empty", text: "Unpaid soldiers desert every day until you have gold again. Disband an army or end a war to save on pay.", go: () => uiState.panel !== "realm" && uiState.togglePanel("realm") });
	else if (income.net < 0) out.push({ id: "deficit", label: "Losing gold", icon: "coin", rank: "warning", title: "You are losing money", text: `The treasury shrinks by ${Math.abs(income.net).toFixed(1)} gold a day${me.gold > 0 ? ` and lasts about ${plural(Math.max(1, Math.floor(me.gold / -income.net)), "day")}` : ""}.`, go: () => uiState.panel !== "realm" && uiState.togglePanel("realm") });
	const weak = sim.armies.filter((a) => a.realm === me.id && a.men < a.max * 0.5);
	if (weak.length) out.push({ id: "weak", label: plural(weak.length, "weak army", "weak armies"), icon: "warning", rank: "warning", title: `${plural(weak.length, "army", "armies")} below half strength`, about: weak.map((a) => a.id).join(), text: "Halt them in friendly land and they refill from your manpower.", go: () => commands.selectArmy(weak[0]) });
	if (me.gold >= 200 && !mine.some((p) => p.queue.length)) out.push({ id: "idle", label: "Nothing building", icon: "house", rank: "advice", title: "Nothing is being built", text: `You have ${Math.floor(me.gold)} gold. Recruit, develop or fortify one of your provinces.`, go: () => commands.goTo(sim.capitalOf(me.id)) });
	return out.sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank));
}

/** Urgent ones stay until they are dealt with; the others can be put away for now, or for good. */
function AlertRow({ alert: a }: { alert: Alert }) {
	return (
		<div className="sc-alert" data-rank={a.rank}>
			<button type="button" className="sc-alert-go" aria-label={`${a.title}. ${a.text}`} onClick={a.go} {...useTip(() => <><TipTitle>{a.title}</TipTitle><p>{a.text}</p></>)}>
				<Icon name={a.icon} size={a.rank === "urgent" ? 22 : 18} /><span>{a.label}</span>
			</button>
			{a.rank !== "urgent" && (
				<span className="sc-alert-tools">
					<IconButton icon="close" size={13} label="Dismiss until it happens again" onClick={() => { dismissed.set(a.id, a.about ?? ""); uiState.notify(); }} />
					<IconButton icon="mute" size={15} label="Never show this kind" onClick={() => mute(a.id)} />
				</span>
			)}
		</div>
	);
}

export function Alerts() {
	const alerts = useAlerts();
	for (const id of dismissed.keys()) if (!alerts.some((a) => a.id === id)) dismissed.delete(id);
	const shown = alerts.filter((a) => a.rank === "urgent" || (!prefs.muted.includes(a.id) && dismissed.get(a.id) !== (a.about ?? "")));
	const silent = alerts.filter((a) => a.rank !== "urgent" && prefs.muted.includes(a.id)).length;
	return (
		<div className="sc-alerts">
			{shown.map((a) => <AlertRow key={a.id} alert={a} />)}
			{silent > 0 && <button type="button" className="sc-alert-muted" onClick={unmuteAll} {...useTip(() => "Show muted alerts again")}><Icon name="mute" size={14} />{silent} muted</button>}
		</div>
	);
}

// ---------- outliner ----------
function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
	const [open, setOpen] = useState(true);
	return (
		<section>
			<button type="button" className="sc-outliner-head" aria-expanded={open} onClick={() => setOpen(!open)}>
				<Icon name="down" size={14} /><span>{title}</span><small>{count}</small>
			</button>
			{open && children}
		</section>
	);
}

/** A small upright tube that empties from the top. */
function Gauge({ value, tone, label }: { value: number; tone: "strength" | "morale"; label: string }) {
	const percent = Math.round(Math.max(0, Math.min(1, value)) * 100);
	return <span className="sc-gauge" data-tone={tone} role="img" aria-label={`${label}: ${percent}%`}><i style={{ height: `${percent}%` }} /></span>;
}

const BUILD_LABEL = { regiment: "Regiment", fort: "Fort", develop: "Development", colonize: "Settlers" } as const;
const BUILD_ICON: Record<keyof typeof BUILD_LABEL, IconName> = { regiment: "recruit", fort: "castle", develop: "house", colonize: "tent" };

export function Outliner() {
	const { sim, selectedArmy, selectedProvince, commands } = useGame();
	const ui = useUI();
	const me = sim.player;
	const wars = sim.wars.map((w) => warView(sim, w)).filter((w) => w.mine);
	const armies = sim.armies.filter((a) => a.realm === me);
	const sieges = sim.provinces.filter((p) => p.siege && (p.siege.realm === me || p.controller === me || p.owner === me));
	const pins = (prefs.pins[me] ?? []).map((id) => sim.provinces[id]).filter(Boolean);
	const works = sim.provinces.filter((p) => p.queue.some((q) => q.realm === me));
	if (!ui.outliner) return null;
	return (
		<aside className="sc-outliner" aria-label="Outliner">
			<div className="sc-scroll">
				{wars.length > 0 && (
					<Group title="Wars" count={wars.length}>
						{wars.map((w) => (
							<button key={w.war.id} type="button" className="sc-line" onClick={() => ui.panel !== "wars" && ui.togglePanel("wars")}>
								<RealmBanner sim={sim} realm={w.enemyLeader} width={24} tip={false} />
								<span>{w.war.name}</span><b data-tone={toneOf(w.score)}>{signed(w.score)}</b>
							</button>
						))}
					</Group>
				)}
				{sieges.length > 0 && (
					<Group title="Sieges" count={sieges.length}>
						{sieges.map((p) => (
							<button key={p.id} type="button" className="sc-line" aria-pressed={selectedProvince === p.id} onClick={() => commands.goTo(p.id)}>
								<RealmBanner sim={sim} realm={p.siege!.realm} width={24} tip={false} />
								<span>{p.data.name}</span><b>{Math.round((p.siege!.progress / p.siege!.needed) * 100)}%</b>
								<Meter value={p.siege!.progress / p.siege!.needed} tone={p.siege!.realm === me ? "progress" : "bad"} label="Siege" />
							</button>
						))}
					</Group>
				)}
				<Group title="Armies" count={armies.length}>
					{armies.length === 0 && <p className="sc-empty">No armies. Select a city and recruit a regiment.</p>}
					{armies.map((a) => {
						const errand = armyErrand(sim, a);
						return (
							<button key={a.id} type="button" className="sc-line" data-busy={errand ? (errand.tone ?? "on") : undefined} aria-pressed={selectedArmy === a.id} title="Double-click to go there" onClick={() => commands.selectArmy(a, true)} onDoubleClick={() => commands.visit(a.province, a)}>
								<Icon name={armyStatus(sim, a).icon} size={20} />
								<span>{sim.provinces[a.province].data.name}{errand && <small data-tone={errand.tone}>{errand.text}</small>}</span><b>{fmtMen(a.men)}</b>
								<Gauge value={a.men / a.max} tone="strength" label="Strength" /><Gauge value={a.morale} tone="morale" label="Morale" />
							</button>
						);
					})}
				</Group>
				{pins.length > 0 && (
					<Group title="Pinned" count={pins.length}>
						{pins.map((p) => {
							const q = p.queue[0], lost = p.controller !== p.owner;
							const news = p.siege ? `Besieged, ${Math.round((p.siege.progress / p.siege.needed) * 100)}%` : lost ? `Held by ${sim.shortName(p.controller)}` : q && q.realm === me ? `${BUILD_LABEL[q.kind]}, ${fmtSpan(q.hours, true)}` : "";
							return (
								<button key={p.id} type="button" className="sc-line" data-busy={p.siege || lost ? "bad" : news ? "on" : undefined} aria-pressed={selectedProvince === p.id} title="Double-click to go there" onClick={() => commands.selectProvince(p.id)} onDoubleClick={() => commands.visit(p.id)}>
									<RealmBanner sim={sim} realm={p.controller} width={21} tip={false} />
									<span>{p.data.name}{news && <small data-tone={p.siege || lost ? "bad" : undefined}>{news}</small>}</span>{p.owner === me && <b>{signed(sim.provinceIncome(p), 1)}</b>}
								</button>
							);
						})}
					</Group>
				)}
				{works.length > 0 && (
					<Group title="Construction" count={works.length}>
						{works.map((p) => {
							const q = p.queue.find((o) => o.realm === me)!;
							return (
								<button key={p.id} type="button" className="sc-line" aria-pressed={selectedProvince === p.id} onClick={() => commands.goTo(p.id)}>
									<Icon name={BUILD_ICON[q.kind]} size={20} />
									<span>{BUILD_LABEL[q.kind]}, {p.data.name}</span><b>{fmtSpan(q.hours, true)}</b>
									<Meter value={1 - q.hours / q.total} tone="progress" label="Progress" />
								</button>
							);
						})}
					</Group>
				)}
			</div>
		</aside>
	);
}


export { BUILD_ICON, BUILD_LABEL };

// ---------- chronicle feed & map modes ----------
const LOG_ICON: Record<LogEntry["tone"], IconName> = { info: "treaty", war: "swords", good: "check", bad: "warning" };

export function LogLine({ entry, full }: { entry: LogEntry; full?: boolean }) {
	const { commands } = useGame();
	const chronicled = /^\[(.*?)\] (.*)$/.exec(entry.text);
	const text = chronicled ? chronicled[2] : entry.text;
	const tip = useTip(() => (full || text.length < 70 ? null : text), "top");
	const content = (
		<>
			<Icon name={LOG_ICON[entry.tone]} size={18} />
			<span>{full ? text : text.replace(TITLE_OF, "")}</span>
			<time>{chronicled ? chronicled[1] : full ? formatDate(entry.day) : shortDate(entry.day)}</time>
		</>
	);
	return entry.province !== undefined
		? <button type="button" className="sc-log" data-tone={entry.tone} onClick={() => commands.goTo(entry.province!)} {...tip}>{content}</button>
		: <div className="sc-log" data-tone={entry.tone} {...tip}>{content}</div>;
}

const MODES: [MapMode, IconName, string, string][] = [
	["political", "map", "Realms", "Who controls each province"],
	["diplomatic", "rings", "Diplomacy", "Allies, pacts and enemies"],
	["development", "house", "Growth", "How built up each province is"],
	["terrain", "mountains", "Terrain", "Rough ground slows armies and favours defenders"],
];

function ModeButton({ mode, icon, label, about }: { mode: MapMode; icon: IconName; label: string; about: string }) {
	const { mapMode, commands } = useGame();
	return (
		<button type="button" aria-label={`${label} map`} aria-pressed={mapMode === mode} onClick={() => commands.setMapMode(mode)} {...useTip(() => <><TipTitle>{label} map</TipTitle><p>{about}. Press M for the next map.</p></>, "top")}>
			<i><Icon name={icon} size={26} /></i><span>{label}</span>
		</button>
	);
}

/** The four maps in the bottom right corner, with two small helpers at the ends. */
export function Lenses() {
	const { sim, mapMode, commands } = useGame();
	const ui = useUI();
	const legend = LEGEND[mapMode];
	return (
		<div className="sc-lenses">
			<div className="sc-dock">
				{legend.length > 0 && <div className="sc-legend" aria-label="Map legend">{legend.map((l) => <span key={l.label}><i style={{ background: l.color }} />{l.label}</span>)}</div>}
				<button type="button" className="sc-dock-end" aria-label="Go to your capital" onClick={() => commands.goTo(sim.capitalOf(sim.player))} {...useTip(() => "Go to your capital", "top")}><Icon name="compass" size={22} /></button>
				<div className="sc-modes" role="group" aria-label="Map modes">
					{MODES.map(([mode, icon, label, about]) => <ModeButton key={mode} {...{ mode, icon, label, about }} />)}
				</div>
				<button type="button" className="sc-dock-end" aria-pressed={ui.outliner} aria-label="Show your armies and wars on the right" onClick={() => ui.toggleOutliner()} {...useTip(() => `${ui.outliner ? "Hide" : "Show"} your armies and wars on the right (O)`, "top")}><Icon name="eye" size={22} /></button>
			</div>
		</div>
	);
}

/** A tab on the right edge; what happened lately slides out from it to the left. */
export function Feed() {
	const { sim } = useGame();
	const [open, setOpen] = useState(false);
	return (
		<aside className="sc-feed" data-open={open || undefined} aria-label="Latest events">
			<button type="button" className="sc-feed-tab" aria-expanded={open} aria-controls="sc-feed-list" aria-label="Latest events" onClick={() => setOpen(!open)}>
				<Icon name="down" size={14} /><span>Events</span>
			</button>
			<div id="sc-feed-list" className="sc-feed-list">
				<h2 className="sc-outliner-head">Latest events</h2>
				{sim.log.slice(-3).reverse().map((l, i) => <LogLine key={`${sim.logCount - i}`} entry={l} />)}
			</div>
		</aside>
	);
}

// ---------- map tooltip & toast ----------
const pointer = { x: 0, y: 0 };

/** What would come of sending the selected army there. */
function Prospect({ army, target }: { army: Army; target: number }) {
	const { sim } = useGame();
	const p = sim.provinces[target];
	const f = forecast(sim, army, target);
	const enemy = p.controller >= 0 && !sim.friendly(army.realm, p.controller);
	const rows: [string, React.ReactNode, ("good" | "bad")?][] = [];
	if (f.hours !== null) rows.push(["March", fmtSpan(f.hours)]);
	if (f.enemies) {
		const chance = Math.round(f.odds * 100);
		rows.push(["Odds of winning", f.odds >= 0.995 ? "Almost certain" : f.odds <= 0.005 ? "Almost none" : `${chance}%`, f.odds >= 0.6 ? "good" : f.odds < 0.4 ? "bad" : undefined]);
		rows.push(["Against", fmtMen(f.enemies)], ["You would lose", `about ${fmtMen(f.losses)}`]);
	} else if (enemy) rows.push(["Defenders", "None there now"]);
	if (enemy && f.odds > 0.005) rows.push(["Siege after that", fmtSpan(f.siege)]);
	return (
		<div className="sc-prospect">
			<strong>If your {fmtMen(army.men)} went there</strong>
			{rows.length > 0 && <Sums rows={rows} />}
			{!f.allowed ? <p data-tone="bad">Needs a war with {sim.shortName(p.controller)}, or an alliance.</p> : f.hours === null && <p data-tone="bad">{army.inBattle ? "Locked in battle." : army.retreating ? "Retreating." : "No route there."}</p>}
		</div>
	);
}

export function MapTip({ scale }: { scale: number }) {
	const { sim, started, hoveredProvince, hoveredArmy, selectedArmy } = useGame();
	const box = useRef<HTMLDivElement>(null);
	const place = useRef(() => {});
	place.current = () => {
		const el = box.current;
		if (!el) return;
		const size = el.getBoundingClientRect();
		const x = pointer.x + 18 + size.width > innerWidth - 8 ? pointer.x - size.width - 12 : pointer.x + 18;
		const y = pointer.y + 18 + size.height > innerHeight - 8 ? pointer.y - size.height - 12 : pointer.y + 18;
		el.style.transform = `translate(${Math.max(8, x) / scale}px, ${Math.max(8, y) / scale}px)`;
	};
	useEffect(() => {
		const move = (e: PointerEvent) => {
			pointer.x = e.clientX;
			pointer.y = e.clientY;
			place.current();
		};
		addEventListener("pointermove", move);
		return () => removeEventListener("pointermove", move);
	}, []);
	useLayoutEffect(() => place.current());
	const p = sim.provinces[hoveredProvince];
	if (!p || uiState.blocked) return null;
	const army = sim.armies.find((a) => a.id === hoveredArmy);
	const here = started ? sim.armiesIn(p.id) : [];
	const mine = started ? sim.armies.find((a) => a.id === selectedArmy && a.realm === sim.player) : undefined;
	return (
		<div ref={box} className="sc-tip sc-map-tip">
			<div className="sc-map-tip-head">
				<RealmBanner sim={sim} realm={army ? army.realm : p.owner} width={30} tip={false} />
				<span><TipTitle>{army ? `Army of ${sim.shortName(army.realm)}` : p.data.name}</TipTitle><small>{army ? p.data.name : sim.realmName(p.owner)}</small></span>
			</div>
			{army ? (
				<><Sums rows={[["Soldiers", `${Math.round(army.men).toLocaleString()} of ${army.max.toLocaleString()}`], ["Morale", `${Math.round(army.morale * 100)}%`]]} /><p>{armyStatus(sim, army).text}</p></>
			) : (
				<>
					<p>{TERRAIN[p.data.terrain].label}{p.data.coastal ? ", coastal" : ""}. Development {p.dev}{p.forts ? `, ${plural(p.forts, "fort")}` : ""}.</p>
					{p.controller !== p.owner && <p data-tone="bad">Occupied by {sim.realmName(p.controller)}</p>}
					{p.siege && <p data-tone="bad">{sim.shortName(p.siege.realm)} is besieging it: {Math.round((p.siege.progress / p.siege.needed) * 100)}%</p>}
					{here.length > 0 && <p>{here.map((a) => `${sim.shortName(a.realm)}: ${fmtMen(a.men)}`).join(", ")}</p>}
				</>
			)}
			{mine && mine.province !== p.id && <Prospect army={mine} target={p.id} />}
		</div>
	);
}

export function Toast() {
	const { toast, clearToast } = useUI();
	useEffect(() => {
		if (!toast) return;
		const timer = setTimeout(() => clearToast.call(uiState, toast.id), toast.ms);
		return () => clearTimeout(timer);
	}, [toast, clearToast]);
	return <div className="sc-toast-area" role="status">{toast && <p key={toast.id} className="sc-toast" data-tone={toast.tone}>{toast.text}</p>}</div>;
}
