import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import {
	EMBLEMS, LAND_LENGTH, PATTERNS, RULER_LENGTH, TITLES, armsOf, changeArms, chargeChoices, emblemSvg, fieldChoices, fieldSvg, randomArms, randomRuler, secondChoices,
	type Arms, type Identity,
} from "../game/heraldry";
import { loadRuler } from "../game/save";
import type { Simulation } from "../game/sim";
import { Banner } from "./banner";
import { Button, Section, realmStyle, useGame, useTip } from "./parts";

/** Making a ruler: after the realm come the name and the banner. The map and the dossier show every change at once. */

export type Step = "realm" | "ruler" | "banner";
const STEPS: [Step, string][] = [["realm", "Realm"], ["ruler", "Ruler"], ["banner", "Banner"]];

/** Colours of the other living Sultans, which a new banner must not be mistaken for. */
const rivalColors = (sim: Simulation, realm: number) => sim.realms.filter((r) => r.alive && r.id !== realm).map((r) => r.color);

/** What the player had made fits another realm too, except for its land and a colour a neighbour already has. */
export function draftFor(sim: Simulation, realm: number, before: Identity | null): Identity {
	const atlas = sim.atlasRealm(realm);
	const own = before ?? loadRuler();
	const arms = own?.arms ?? armsOf(atlas);
	const named = own && tidy(own.land) && !sim.realms.some((r) => sim.atlasRealm(r.id).land.toLowerCase() === tidy(own.land).toLowerCase());
	const free = fieldChoices(atlas.color, rivalColors(sim, realm)).some(([, c]) => c === arms.field);
	return {
		ruler: own?.ruler ?? "",
		title: own?.title ?? "Sultan",
		land: named ? own.land : atlas.land,
		arms: free ? arms : changeArms(arms, { field: atlas.color }),
	};
}

const tidy = (text: string) => text.trim().replace(/\s+/g, " ");

export function Creator({ step, onStep, draft, onDraft }: { step: Step; onStep: (step: Step) => void; draft: Identity; onDraft: (draft: Identity) => void }) {
	const { sim, preview, commands } = useGame();
	const ruler = tidy(draft.ruler), land = tidy(draft.land);
	const taken = sim.realms.find((r) => r.id !== preview && r.land.toLowerCase() === land.toLowerCase());
	const problem = !ruler ? "Your ruler needs a name." : !land ? "Your realm needs a name." : taken ? `${taken.name} already rules a realm with that name.` : "";
	const finished: Identity = { ...draft, ruler, land };

	// the realm wears the new name and banner while they are being made
	useEffect(() => {
		commands.dress(preview, { ...draft, ruler, land: land || " " });
	}, [draft, preview]);

	const surprise = () => onDraft(step === "ruler" ? { ...draft, ...randomRuler() } : { ...draft, arms: randomArms(sim.atlasRealm(preview).color, rivalColors(sim, preview)) });
	const begin = () => {
		commands.dress(preview, finished);
		commands.begin(preview);
	};
	return (
		<section className="sc-panel sc-creator" aria-label="Create your ruler" style={realmStyle(draft.arms.field)}>
			<header>
				<h1>Create your ruler</h1>
				<ol className="sc-steps">
					{STEPS.map(([id, label], i) => (
						<li key={id}>
							<button type="button" aria-current={id === step ? "step" : undefined} aria-disabled={(id === "banner" && !!problem) || undefined} onClick={() => (id === "banner" && problem ? undefined : onStep(id))}>
								<b>{i + 1}</b>{label}
							</button>
						</li>
					))}
				</ol>
			</header>
			{step === "ruler"
				? <RulerStep draft={draft} onDraft={onDraft} problem={problem} onDone={() => !problem && onStep("banner")} />
				: <BannerStep arms={draft.arms} onArms={(arms) => onDraft({ ...draft, arms })} />}
			<footer>
				<Button tone="plain" onClick={() => onStep(step === "ruler" ? "realm" : "ruler")}>Back</Button>
				<Button onClick={surprise}>Surprise me</Button>
				{step === "ruler"
					? <Button tone="primary" reason={problem} onClick={() => onStep("banner")}>Next: banner</Button>
					: <Button tone="primary" reason={problem} onClick={begin}>Start game</Button>}
			</footer>
		</section>
	);
}

function RulerStep({ draft, onDraft, problem, onDone }: { draft: Identity; onDraft: (draft: Identity) => void; problem: string; onDone: () => void }) {
	const first = useRef<HTMLInputElement>(null);
	const [left, setLeft] = useState(false); // an empty form is no mistake until it has been touched
	useEffect(() => first.current?.focus(), []);
	const onKeyDown = (e: KeyboardEvent) => e.key === "Enter" && onDone();
	return (
		<div className="sc-scroll sc-panel-body">
			<label className="sc-field">
				<span>Name of your ruler</span>
				<input ref={first} type="text" value={draft.ruler} maxLength={RULER_LENGTH} placeholder="Zaynab the Bold" autoComplete="off" spellCheck={false} onKeyDown={onKeyDown} onBlur={() => setLeft(true)} onChange={(e) => onDraft({ ...draft, ruler: e.target.value })} />
			</label>
			<div className="sc-field">
				<span id="sc-title-choice">Title</span>
				<div className="sc-options" role="group" aria-labelledby="sc-title-choice">
					{TITLES.map((t) => <button key={t} type="button" aria-pressed={t === draft.title} onClick={() => onDraft({ ...draft, title: t })}>{t}</button>)}
				</div>
			</div>
			<label className="sc-field">
				<span>Name of your realm</span>
				<input type="text" value={draft.land} maxLength={LAND_LENGTH} autoComplete="off" spellCheck={false} onKeyDown={onKeyDown} onBlur={() => setLeft(true)} onChange={(e) => onDraft({ ...draft, land: e.target.value })} />
				<small>Written across your land on the map.</small>
			</label>
			<p className="sc-field-problem" role="status" data-tone="bad">{(left || draft.ruler) && problem}</p>
		</div>
	);
}

function BannerStep({ arms, onArms }: { arms: Arms; onArms: (arms: Arms) => void }) {
	const { sim, preview } = useGame();
	const set = (change: Partial<Arms>) => onArms(changeArms(arms, change));
	return (
		<div className="sc-scroll sc-panel-body">
			<Section title="Pattern" aside={PATTERNS[arms.pattern].name}>
				<div className="sc-designs" data-columns="4">
					{PATTERNS.map((p, i) => <Choice key={p.name} label={p.name} on={i === arms.pattern} onClick={() => set({ pattern: i })}><Banner drawing={fieldSvg({ ...arms, pattern: i })} width={58} /></Choice>)}
				</div>
			</Section>
			<Section title="Emblem" aside={EMBLEMS[arms.emblem].name}>
				<div className="sc-designs" data-columns="6">
					{EMBLEMS.map((e, i) => <Choice key={e.name} label={e.name} on={i === arms.emblem} onClick={() => set({ emblem: i })}><svg width="36" height="36" viewBox="10 0 40 40" aria-hidden="true"><g dangerouslySetInnerHTML={{ __html: emblemSvg({ ...arms, emblem: i }, "currentColor") }} /></svg></Choice>)}
				</div>
			</Section>
			<Section title="Colours">
				<Swatches label="Realm" value={arms.field} options={fieldChoices(sim.atlasRealm(preview).color, rivalColors(sim, preview))} onChange={(field) => set({ field })} />
				<Swatches label="Pattern" value={arms.second} options={secondChoices(arms)} onChange={(second) => set({ second })} />
				<Swatches label="Emblem" value={arms.charge} options={chargeChoices(arms)} onChange={(charge) => set({ charge })} />
				<p className="sc-note">Only colours that stand out from your rivals are offered.</p>
			</Section>
		</div>
	);
}

function Choice({ label, on, onClick, children }: { label: string; on: boolean; onClick: () => void; children: ReactNode }) {
	return <button type="button" aria-label={label} aria-pressed={on} onClick={onClick} {...useTip(() => label, "top")}>{children}</button>;
}

function Swatches({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (color: string) => void }) {
	return (
		<div className="sc-swatches" role="group" aria-label={`${label} colour`}>
			<span>{label}</span>
			<div>{options.map(([name, color]) => <Swatch key={name} name={name} color={color} on={color === value} onClick={() => onChange(color)} />)}</div>
		</div>
	);
}

function Swatch({ name, color, on, onClick }: { name: string; color: string; on: boolean; onClick: () => void }) {
	return <button type="button" aria-label={name} aria-pressed={on} style={{ background: color }} onClick={onClick} {...useTip(() => name, "top")} />;
}
