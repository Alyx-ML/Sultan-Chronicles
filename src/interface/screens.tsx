import { useEffect, useRef, useState } from "react";

import { fmtMen, formatDate } from "../game/sim";
import { worldData } from "../data/world-data";
import { uiState, type DialogSpec } from "../game/ui-state";
import type { Identity } from "../game/heraldry";
import { Flag } from "./banner";
import { Creator, draftFor, type Step } from "./creator";
import { Icon } from "./icons";
import { difficulty } from "./facts";
import { Button, RealmBanner, RealmSeal, RealmStandard, RelationBar, Section, Tabs, plural, realmStyle, signed, toneOf, useGame } from "./parts";
import { VOLUMES, prefs, setVolume, type VolumeName } from "./prefs";
import { coin, seal } from "./sound";
import { SCALES, type ScaleName } from "./scale";
import { QUALITIES, UPSCALERS, UPSCALINGS, type Upscaling } from "@/game/graphics-settings";

// ---------- title screen ----------
export function Title() {
	const { sim, saved, preview, commands } = useGame();
	const r = sim.realms[preview];
	const isSaved = saved && preview === saved.player;
	const ties = sim.realms.filter((o) => o.id !== preview && o.alive);
	const hero = worldData.heroes.find((h) => h.realm === preview);
	const [step, setStep] = useState<Step>("realm");
	const [draft, setDraft] = useState<Identity | null>(null);
	const making = step !== "realm" && draft;
	const go = (next: Step) => {
		if (next === "realm") commands.dress(preview, null); // the draft waits for the player to come back
		else if (step === "realm") setDraft(draftFor(sim, preview, draft));
		setStep(next);
	};
	return (
		<div className="sc-title">
			{making ? <Creator step={step} onStep={go} draft={draft} onDraft={setDraft} /> : <section className="sc-panel sc-title-list" aria-label="Choose your Sultan">
				<header>
					<h1>Sultan Chronicles</h1>
					<p>The atlas ends in the winter of 1621. Its borders, alliances and old grudges are yours to settle. Rule {sim.provincesToWin} of {sim.provinces.length} provinces to win.</p>
				</header>
				{saved && (
					<button type="button" className="sc-continue" style={realmStyle(saved.realms[saved.player].color)} onClick={commands.resume}>
						<RealmBanner sim={saved} realm={saved.player} width={42} tip={false} />
						<span><strong>Continue your game</strong><small>{saved.realmName(saved.player)}, {formatDate(saved.day)}</small></span>
						<Icon name="play" size={22} />
					</button>
				)}
				<h2>{saved ? "Or choose a Sultan for a new game" : "Choose your Sultan"}</h2>
				<ul className="sc-scroll">
					{sim.realms.map((o) => (
						<li key={o.id}>
							<button type="button" style={realmStyle(o.color)} aria-pressed={o.id === preview} data-fallen={!o.alive || undefined} onClick={() => commands.previewRealm(o.id)}>
								<RealmBanner sim={sim} realm={o.id} width={33} tip={false} />
								<strong>{o.name}</strong>
								<em>{o.alive ? difficulty(sim, o.id) : "Fallen"}</em>
							</button>
						</li>
					))}
				</ul>
			</section>}
			{r && (
				<section key={r.id} className="sc-panel sc-dossier" style={realmStyle(r.color)} aria-label={r.name}>
					<header className="sc-dossier-head">
						<Flag className="sc-dossier-flag" realm={r} width={168} fallen={!r.alive} />
						<h2>{r.ruler || r.name}</h2>
						{r.ruler && <p>{r.name}</p>}
					</header>
					{r.alive ? (
						<>
							<div className="sc-scroll sc-panel-body">
								<dl className="sc-dossier-facts">
									<div><dt>Provinces</dt><dd>{sim.ownedCount(r.id)}</dd></div>
									<div><dt>Soldiers</dt><dd>{fmtMen(sim.realmMen(r.id))}</dd></div>
									<div><dt>Income</dt><dd>{signed(sim.income(r.id).net, 1)}</dd></div>
									<div><dt>Difficulty</dt><dd>{difficulty(sim, r.id)}</dd></div>
								</dl>
								<p className="sc-dossier-seat"><Icon name="crown" size={24} />Rules from {sim.provinces[r.capital].data.name}</p>
								{hero && <p className="sc-hero"><Icon name="star" size={26} /><span><strong>{hero.name}</strong>{hero.lore}. Commands the main army.</span></p>}
								<Section title="Relations with other Sultans">
									{[...ties].sort((a, b) => sim.relation(r.id, b.id) - sim.relation(r.id, a.id)).map((o) => {
										const value = Math.round(sim.relation(r.id, o.id));
										const pact = sim.pact(r.id, o.id);
										return (
											<div key={o.id} className="sc-line sc-line-static sc-tie">
												<RealmBanner sim={sim} realm={o.id} width={27} tip={false} />
												<span>{sim.shortName(o.id)}{pact && <small data-tone="good"> {pact === "alliance" ? "Ally" : pact === "trade" ? "Trade pact" : "Pact"}</small>}</span>
												<b data-tone={toneOf(value)}>{signed(value)}</b>
												<RelationBar value={value} />
											</div>
										);
									})}
								</Section>
							</div>
							{!making && <footer><Button tone="primary" onClick={() => commands.begin(r.id)}>{isSaved ? `Start over as ${sim.shortName(r.id)}` : `Play as ${r.name}`}</Button><Button icon="crown" onClick={() => go("ruler")}>Create your own ruler</Button></footer>}
						</>
					) : (
						<p className="sc-panel-body sc-empty">All of this Sultan&apos;s lands were annexed before the chronicle ended. Choose another realm.</p>
					)}
				</section>
			)}
		</div>
	);
}

// ---------- dialogs ----------
const CONTROLS: [string, string][] = [
	["Select", "Left-click"],
	["March there", "Right-click"],
	["Move map", "Drag, arrows, W, S"],
	["Rotate map", "Q, E"],
	["Zoom", "Mouse wheel"],
	["Pause or continue", "Space"],
	["Speed", "1 to 5, + and −"],
	["Screens", "Letter on each button"],
	["Next map mode", "M"],
	["Find a place or army", "F"],
	["Go to an army", "Double-click in the list"],
	["Keep a tooltip open", "Rest on it a moment"],
	["Outliner", "O"],
	["Close, then menu", "Esc"],
];

export function Dialog({ dialog, scale, onScale }: { dialog: DialogSpec; scale: ScaleName; onScale: (scale: ScaleName) => void }) {
	const { sim, saved } = useGame();
	const box = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const before = document.activeElement as HTMLElement | null;
		box.current?.focus();
		return () => before?.focus?.();
	}, [dialog]);
	const keepFocus = (e: React.KeyboardEvent) => {
		if (e.key !== "Tab") return;
		const items = [...box.current!.querySelectorAll<HTMLElement>("button")];
		const edge = e.shiftKey ? items[0] : items[items.length - 1];
		if (document.activeElement !== edge && document.activeElement !== box.current) return;
		e.preventDefault();
		(e.shiftKey ? items[items.length - 1] : items[0]).focus();
	};
	const realm = dialog.realm ?? sim.player;
	const total = dialog.sides ? Math.max(1, dialog.sides[0].men + dialog.sides[1].men) : 1;
	return (
		<div className="sc-veil">
			<div ref={box} className="sc-panel sc-dialog" data-paper role="dialog" aria-modal="true" aria-labelledby="sc-dialog-title" tabIndex={-1} onKeyDown={keepFocus} style={realmStyle((sim.realms[realm] ?? saved?.realms[realm])?.color)}>
				<header className="sc-panel-head">
					{realm >= 0 && <RealmStandard sim={sim} realm={dialog.sides ? dialog.sides[0].realms[0] : realm} width={48} />}
					<h2 id="sc-dialog-title" className="sc-cartouche">{dialog.title}</h2>
					{dialog.sides && <RealmStandard sim={sim} realm={dialog.sides[1].realms[0]} width={48} />}
				</header>
				<div className="sc-panel-body">
					<p className="sc-dialog-text">{dialog.body}</p>
					{dialog.sides && (
						<div className="sc-sides">
							{dialog.sides.map((side, i) => (
								<div key={i}>
									<strong>{side.title}</strong>
									<ul>{side.realms.map((r) => <li key={r}><RealmBanner sim={sim} realm={r} width={30} tip={false} />{r === sim.player ? "You" : sim.shortName(r)}</li>)}</ul>
								</div>
							))}
							<div className="sc-balance" role="img" aria-label={`${fmtMen(dialog.sides[0].men)} soldiers against ${fmtMen(dialog.sides[1].men)}`}>
								<b>{fmtMen(dialog.sides[0].men)}</b><i><i style={{ width: `${(dialog.sides[0].men / total) * 100}%` }} /></i><b>{fmtMen(dialog.sides[1].men)}</b>
							</div>
						</div>
					)}
					{!dialog.menu && realm >= 0 && <RealmSeal sim={sim} realm={realm} />}
					{dialog.menu && (
						<>
							<GraphicsSettings />
							<Section title="Sound"><Tabs label="Sound" value={prefs.volume} onChange={(v) => { setVolume(v); coin(); }} options={(Object.keys(VOLUMES) as VolumeName[]).map((v) => [v, v])} /></Section>
							<Section title="Interface size"><Tabs label="Interface size" value={scale} onChange={onScale} options={(Object.keys(SCALES) as ScaleName[]).map((s) => [s, s])} /></Section>
							<Section title="Controls"><dl className="sc-controls">{CONTROLS.map(([what, how]) => <div key={what}><dt>{what}</dt><dd>{how}</dd></div>)}</dl></Section>
						</>
					)}
				</div>
				<footer>{dialog.buttons.map((b) => <Button key={b.label} tone={b.tone} onClick={() => { if (!dialog.menu && b.tone) seal(); uiState.answerDialog(b); }}>{b.label}</Button>)}</footer>
			</div>
		</div>
	);
}

/** Quality and upscaling, with what the game is really drawing right now. */
function GraphicsSettings() {
	const { graphics, commands } = useGame();
	const { choice, state, temporal, canGather } = graphics;
	const percent = Math.round(100 / state.factor);
	return (
		<Section title="Graphics">
			<div className="sc-graphics">
				<span>Quality</span>
				<Tabs label="Graphics quality" value={choice.quality} onChange={(quality) => commands.setGraphics({ ...choice, quality })} options={QUALITIES.map((q) => [q, q])} />
				<span>Upscaling</span>
				<Tabs label="Upscaling" value={choice.upscaling} onChange={(upscaling) => commands.setGraphics({ ...choice, upscaling })} options={(Object.keys(UPSCALINGS) as Upscaling[]).map((u) => [u, u])} />
				{canGather && (
					<>
						<span>Upscaler and edges</span>
						<Tabs label="Upscaler and edge smoothing" value={choice.upscaler} onChange={(upscaler) => commands.setGraphics({ ...choice, upscaler })} options={UPSCALERS.map((u) => [u, u])} />
					</>
				)}
			</div>
			<p>Now: {state.detail.toLowerCase()} quality, {percent === 100 ? "map at full size" : `map drawn at ${percent}% size and ${temporal ? "rebuilt" : "sharpened"}`}{temporal ? ", with edges smoothed over several frames" : ""}. Automatic adjusts itself to keep the game smooth.</p>
		</Section>
	);
}
