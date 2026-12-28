import { fmtMen, fmtSpan, COSTS, REGIMENT, TERRAIN, type Army, type BuildKind, type Province } from "../game/sim";
import { uiState } from "../game/ui-state";
import { Icon, type IconName } from "./icons";
import { BUILD_ICON, BUILD_LABEL } from "./hud";
import { armyName, armyStatus } from "./facts";
import { Term } from "./glossary";
import { prefs, togglePin } from "./prefs";
import { coin } from "./sound";
import { Button, IconButton, Leaving, Meter, RealmBanner, Sums, TipTitle, realmStyle, signed, useGame, useTip } from "./parts";

/** The command panel in the bottom left corner: the selected province or army. */
export function Selection() {
	const { sim, selectedArmy, selectedProvince } = useGame();
	const army = sim.armies.find((a) => a.id === selectedArmy);
	const province = sim.provinces[selectedProvince];
	return <Leaving>{army ? <ArmyDesk army={army} /> : province ? <ProvinceDesk p={province} /> : null}</Leaving>;
}

function Head({ realm, title, subtitle, tool, children }: { realm: number; title: string; subtitle: string; tool?: React.ReactNode; children?: React.ReactNode }) {
	const { sim } = useGame();
	return (
		<div className="sc-desk-head">
			<header><RealmBanner sim={sim} realm={realm} width={30} tip={false} /><h2>{title}<small>{subtitle}</small></h2>{tool}</header>
			<div className="sc-scroll">{children}</div>
		</div>
	);
}

function Close() {
	const { commands } = useGame();
	return <IconButton icon="close" label="Close (Esc)" onClick={commands.clearSelection} />;
}

/** One line of the ledger: what it is, and the figure. */
function Entry({ label, value, tip, meter, tone }: { label: string; value: string; tip?: React.ReactNode; meter?: number; tone?: "strength" | "morale" }) {
	return (
		<div className="sc-entry" {...useTip(() => (tip ? <><TipTitle>{label}</TipTitle><p>{tip}</p></> : null), "top")}>
			<dt>{label}</dt><dd>{value}</dd>{meter !== undefined && <Meter value={meter} tone={tone} label={label} />}
		</div>
	);
}

type Rows = [string, React.ReactNode, ("good" | "bad")?][];

/** An order with its price; pointing at it shows what will come of it. */
function Task({ p, kind, label, cost, hours, tip, outcome }: { p: Province; kind: BuildKind; label: string; cost: number; hours: number; tip: React.ReactNode; outcome: Rows }) {
	const { sim, commands } = useGame();
	const reason = sim.canBuild(sim.player, p.id, kind);
	return (
		<button type="button" className="sc-task" aria-disabled={reason ? true : undefined} onClick={reason ? undefined : () => { commands.build(p.id, kind); coin(); }} {...useTip(() => <><TipTitle>{label}</TipTitle><p>{tip}</p><Sums rows={outcome} />{reason && <p data-tone="bad">{reason}</p>}</>, "top")}>
			<Icon name={BUILD_ICON[kind]} size={22} /><strong>{label}</strong>
			{reason ? <small data-tone="bad">{reason}</small> : <><span>{cost} gold</span><span>{fmtSpan(hours)}</span></>}
		</button>
	);
}

function ProvinceDesk({ p }: { p: Province }) {
	const { sim, commands } = useGame();
	const terrain = TERRAIN[p.data.terrain];
	const mine = p.owner === sim.player;
	const owner = sim.realms[p.owner];
	const here = sim.armiesIn(p.id);
	const me = sim.realms[sim.player];
	const { net, tax, trade } = sim.income(sim.player);
	const taxed = 1 + (tax ? trade / tax : 0); // trade pacts add their share to every tax
	const gain = (sim.provinceIncome({ ...p, dev: p.dev + 1 }) - sim.provinceIncome(p)) * taxed;
	const settled = sim.provinceIncome({ ...p, owner: sim.player, controller: sim.player }) * taxed;
	const work = 10 + p.forts * 25 + p.data.cities * 6 + (owner?.capital === p.id ? 10 : 0);
	const pinned = !!prefs.pins[sim.player]?.includes(p.id);
	const slows = terrain.move < 1 ? `Armies move at ${Math.round(terrain.move * 100)}% speed` : "Armies move at full speed";
	return (
		<section className="sc-desk" style={realmStyle(owner?.color)} aria-label={p.data.name}>
			<Head realm={p.owner} title={p.data.name} subtitle={`${sim.realmName(p.owner)}${owner?.capital === p.id ? ", capital" : ""}`} tool={<IconButton icon="pin" pressed={pinned} label={pinned ? "Take off the list at the right" : "Pin to the list at the right"} onClick={() => togglePin(sim.player, p.id)} />}>
				{p.controller !== p.owner && <p className="sc-notice" data-tone="bad"><Icon name="flag" size={18} />Occupied by {sim.realmName(p.controller)}</p>}
				{p.siege && <div className="sc-notice" data-tone="bad"><Icon name="castle" size={18} /><span>Besieged by {sim.realmName(p.siege.realm)}, {Math.round((p.siege.progress / p.siege.needed) * 100)}%</span><Meter value={p.siege.progress / p.siege.needed} tone="bad" label="Siege" /></div>}
				{here.map((a) => (
					<button key={a.id} type="button" className="sc-line" onClick={() => commands.selectArmy(a)}>
						<RealmBanner sim={sim} realm={a.realm} width={21} tip={false} /><span>{a.realm === sim.player ? "Your army" : `Army of ${sim.shortName(a.realm)}`}</span><b>{Math.round(a.men).toLocaleString()}</b>
					</button>
				))}
			</Head>
			<dl className="sc-entries">
				<Entry label="Land" value={terrain.label} tip={<>{terrain.defense > 1 ? `Defenders take ${Math.round((1 - 1 / terrain.defense) * 100)}% less damage` : "No bonus for defenders"}. {slows}. More about <Term id="terrain" />.</>} />
				<Entry label="Income" value={`+${sim.provinceIncome(p).toFixed(1)}`} tip={<>Gold a day, from <Term id="development" />, cities, ports and roads, reduced by rough <Term id="terrain" />. Occupied provinces pay nothing.</>} />
				<Entry label="Development" value={`${p.dev} of 10`} tip={<>Each level adds taxes and <Term id="manpower" />. The highest level is 10.</>} />
				<Entry label="Recruits" value={`+${Math.round(sim.provinceManpower(p))}`} tip={<><Term id="manpower">Manpower</Term> a day, from <Term id="development" /> and cities. <Term id="exhaustion">War exhaustion</Term> lowers it.</>} />
				<Entry label="Forts" value={`${p.forts} of 3`} tip={<>Each fort lengthens a <Term id="siege" /> by 25 hours of work and strengthens defenders by 15%.</>} />
				<Entry label={p.data.ports ? "Ports" : "Cities"} value={String(p.data.ports || p.data.cities)} tip={p.data.settlements.length ? `Settlements: ${p.data.settlements.join(", ")}.` : "No settlements."} />
			</dl>
			<div className="sc-tasks sc-scroll">
				{mine ? (
					<>
						<Task p={p} kind="regiment" label="Recruit" cost={COSTS.regimentGold} hours={COSTS.regimentHours} tip={<>Trains a <Term id="regiment" /> of 1,000 men from your <Term id="manpower" />.</>}
							outcome={[["Soldiers", "+1,000"], ["Manpower left", fmtMen(Math.max(0, me.manpower - REGIMENT))], ["Balance each day", `${signed(net, 1)} → ${signed(net - 0.9, 1)}`, net - 0.9 < 0 ? "bad" : undefined]]} />
						<Task p={p} kind="develop" label="Develop" cost={COSTS.developGold(p.dev)} hours={COSTS.developHours} tip={<>Raises <Term id="development" /> by one level.</>}
							outcome={p.dev >= 10 ? [] : [["Gold a day", signed(gain, 1)], ["Manpower a day", "+40"], ["Pays for itself in", `${Math.ceil(COSTS.developGold(p.dev) / gain)} days`]]} />
						<Task p={p} kind="fort" label="Fortify" cost={COSTS.fortGold} hours={COSTS.fortHours} tip={<>Adds a <Term id="fort">fort</Term>, up to three.</>}
							outcome={p.forts >= 3 ? [] : [["Work to besiege it", `${work} → ${work + 25} hours`], ["Defenders", "15% stronger"], ["Balance each day", `${signed(net, 1)} → ${signed(net - 0.25, 1)}`, net - 0.25 < 0 ? "bad" : undefined]]} />
					</>
				) : p.owner < 0 ? (
					<Task p={p} kind="colonize" label="Settle" cost={COSTS.colonizeGold} hours={COSTS.colonizeHours} tip="Sends colonists. The land becomes yours when they arrive." outcome={[["Gold a day", signed(settled, 1)], ["Manpower a day", `+${100 + p.dev * 40 + p.data.cities * 80}`], ["Provinces", `${sim.ownedCount(sim.player)} → ${sim.ownedCount(sim.player) + 1}`]]} />
				) : (
					<Button icon="treaty" onClick={() => uiState.openDiplomacy(p.owner)}>Diplomacy with {sim.shortName(p.owner)}</Button>
				)}
				{p.queue.map((q, i) => (
					<div key={i} className="sc-line">
						<Icon name={BUILD_ICON[q.kind]} size={17} /><span>{BUILD_LABEL[q.kind]}{q.realm !== p.owner && ` from ${sim.shortName(q.realm)}`}</span><b>{i ? "waiting" : fmtSpan(q.hours)}</b>
						<Meter value={1 - q.hours / q.total} tone="progress" label="Progress" />
					</div>
				))}
			</div>
			<Close />
		</section>
	);
}

/** A larger army does not get more cards: each then stands for several regiments. */
const MOST_CARDS = 7;

/** The army as a row of regiments. The game counts men for the army as a whole, so every card shows the same share of them. */
function Regiments({ army: a }: { army: Army }) {
	const regiments = Math.max(1, Math.round(a.max / REGIMENT));
	const cards = Math.min(MOST_CARDS, regiments);
	const men = Math.round(a.men / cards);
	const handlers = useTip(() => <><TipTitle>{regiments === 1 ? "1 regiment" : `${regiments} regiments`}</TipTitle><p>Each picture stands for {Math.round(a.max / cards).toLocaleString()} men at full strength. {men.toLocaleString()} of them are fit to fight.</p></>, "top");
	return (
		<div className="sc-regiments" role="img" aria-label={`${regiments} regiments, ${Math.round(a.men).toLocaleString()} men`} {...handlers}>
			{Array.from({ length: cards }, (_, i) => <span key={i}><i style={{ backgroundPositionX: `${((i * 3 + (i >> 2)) % 4) * (100 / 3)}%` }} /><b>{fmtMen(men)}</b><Meter value={a.men / a.max} tone="strength" label="Strength" /></span>)}
		</div>
	);
}

function ArmyDesk({ army: a }: { army: Army }) {
	const { sim, commands } = useGame();
	const mine = a.realm === sim.player;
	const status = armyStatus(sim, a);
	const busy = a.inBattle ? "Locked in battle" : a.retreating ? "Retreating" : "";
	const others = sim.armies.some((b) => b !== a && b.realm === a.realm && b.province === a.province && !b.path.length);
	return (
		<section className="sc-desk" style={realmStyle(sim.realms[a.realm].color)} aria-label="Army">
			<Head realm={a.realm} title={armyName(sim, a)} subtitle={mine ? sim.provinces[a.province].data.name : `${sim.stance(sim.player, a.realm)}, in ${sim.provinces[a.province].data.name}`}>
				<dl className="sc-entries">
					<Entry label="Soldiers" value={`${Math.round(a.men).toLocaleString()} of ${a.max.toLocaleString()}`} meter={a.men / a.max} tone="strength" />
					<Entry label="Morale" value={`${Math.round(a.morale * 100)}%`} meter={a.morale} tone="morale" tip={<>Below 18% the army breaks and flees. More about <Term id="morale" />.</>} />
					{a.general && <Entry label="General" value="+20%" tip="A general adds 20% to the army's combat strength." />}
					{mine && <Entry label="Upkeep" value={`${signed((-a.men / REGIMENT) * 0.9, 1)} a day`} tip={<>Gold a day, 0.9 for every 1,000 men. More about <Term id="upkeep" />.</>} />}
				</dl>
			</Head>
			<div className="sc-desk-main">
				<div className="sc-desk-bar">
					<p><Icon name={status.icon} size={18} />{status.text}</p>
					{mine && (
						<>
							<Button tone="plain" reason={busy || (a.path.length ? "" : "Not marching")} tip={() => "Stop where they are. Right-click a province to march there."} onClick={() => commands.halt(a)}>Halt</Button>
							<Button tone="plain" reason={busy || (a.max < 2 * REGIMENT ? "Needs two regiments" : "")} tip={() => "Make two armies of equal size"} onClick={() => commands.split(a)}>Split</Button>
							<Button tone="plain" reason={busy || (a.path.length ? "Halt first" : others ? "" : "No other army of yours is here")} tip={() => "Join all your armies in this province"} onClick={() => commands.merge(a)}>Merge</Button>
							<Button tone="plain" reason={busy} tip={() => "Send the soldiers home for good"} onClick={() => commands.disband(a)}>Disband</Button>
						</>
					)}
				</div>
				<Regiments army={a} />
							</div>
			<Close />
		</section>
	);
}
