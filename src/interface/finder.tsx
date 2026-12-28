import { useEffect, useMemo, useRef, useState } from "react";

import { fmtMen } from "../game/sim";
import { uiState } from "../game/ui-state";
import { armyName } from "./facts";
import { Icon } from "./icons";
import { RealmBanner, realmStyle, useGame, useUI } from "./parts";

interface Hit {
	key: string;
	realm: number;
	name: string;
	about: string;
	/** Words it can be found by, plain and in small letters. */
	words: string;
	go: () => void;
}

const MOST = 8;
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** One line to type a city, a Sultan or an army into; Enter goes there. */
export function Finder() {
	return useUI().finding ? <Search /> : null;
}

function Search() {
	const { sim, commands } = useGame();
	const [text, setText] = useState("");
	const [at, setAt] = useState(0);
	const input = useRef<HTMLInputElement>(null);
	const list = useRef<HTMLUListElement>(null);
	useEffect(() => input.current?.focus(), []);
	const close = () => uiState.find(false);

	const all = useMemo<Hit[]>(() => [
		...sim.realms.filter((r) => r.alive).map((r) => ({
			key: `r${r.id}`, realm: r.id, name: r.ruler ? `${r.ruler}, ${r.name}` : r.name, about: r.id === sim.player ? "Your realm" : "Sultan", words: plain(`${r.name} ${r.ruler ?? ""}`),
			go: () => {
				commands.visit(sim.capitalOf(r.id));
				if (r.id !== sim.player) uiState.openDiplomacy(r.id);
			},
		})),
		...sim.provinces.map((p) => ({ key: `p${p.id}`, realm: p.owner, name: p.data.name, about: sim.realmName(p.owner), words: plain(`${p.data.name} ${p.data.settlements.join(" ")}`), go: () => commands.visit(p.id) })),
		...sim.armies.map((a) => ({ key: `a${a.id}`, realm: a.realm, name: armyName(sim, a), about: `${fmtMen(a.men)} in ${sim.provinces[a.province].data.name}`, words: plain(`${a.general ?? ""} army ${sim.shortName(a.realm)} ${sim.provinces[a.province].data.name}`), go: () => commands.visit(a.province, a) })),
	], [sim, commands]);

	const wanted = plain(text).split(/\s+/).filter(Boolean);
	const score = (h: Hit) => (plain(h.name).startsWith(wanted[0]) ? 0 : h.words.split(" ").some((w) => w.startsWith(wanted[0])) ? 1 : 2) + (h.realm === sim.player ? 0 : 0.5);
	const hits = wanted.length ? all.filter((h) => wanted.every((w) => h.words.includes(w))).sort((a, b) => score(a) - score(b) || a.name.length - b.name.length).slice(0, MOST) : [];
	const now = Math.min(at, Math.max(0, hits.length - 1));

	const choose = (hit: Hit | undefined) => {
		if (!hit) return;
		close();
		hit.go();
	};
	const onKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "Escape") close();
		else if (e.key === "Enter") choose(hits[now]);
		else if (e.key === "ArrowDown") setAt(Math.min(hits.length - 1, now + 1));
		else if (e.key === "ArrowUp") setAt(Math.max(0, now - 1));
		else return;
		e.preventDefault();
		e.stopPropagation();
	};
	return (
		<div className="sc-finder" role="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}>
			<label><Icon name="search" size={18} />
				<input ref={input} type="text" value={text} placeholder="City, Sultan or army" aria-label="Find a city, Sultan or army" role="combobox" aria-expanded={hits.length > 0} aria-controls="sc-finder-list" aria-activedescendant={hits.length ? `sc-hit-${hits[now].key}` : undefined} autoComplete="off" spellCheck={false}
					onChange={(e) => { setText(e.target.value); setAt(0); }} onKeyDown={onKeyDown} />
			</label>
			<ul ref={list} id="sc-finder-list" role="listbox">
				{hits.map((h, i) => (
					<li key={h.key} id={`sc-hit-${h.key}`} role="option" aria-selected={i === now} style={realmStyle(sim.realms[h.realm]?.color)} onPointerMove={() => i !== now && setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(h)}>
						<RealmBanner sim={sim} realm={h.realm} width={24} tip={false} /><strong>{h.name}</strong><small>{h.about}</small>
					</li>
				))}
			</ul>
			{wanted.length > 0 && !hits.length && <p>Nothing by that name.</p>}
		</div>
	);
}
