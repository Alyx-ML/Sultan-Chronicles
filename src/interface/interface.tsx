"use client";

import { useEffect, useRef, useState } from "react";

import "./interface.css";
import { uiState } from "../game/ui-state";
import { Finder } from "./finder";
import { Alerts, Feed, Lenses, MapTip, Outliner, Rail, Toast, TopBar } from "./hud";
import { SidePanel } from "./panels";
import { GameProvider, Leaving, TipLayer, realmStyle, useUI } from "./parts";
import { loadScale, scaleFactor, storeScale, type ScaleName } from "./scale";
import { Dialog, Title } from "./screens";
import { Selection } from "./selection";
import { paper } from "./sound";

/** Everything the map's names have to keep clear of. */
const COVERS = ".sc-top, .sc-clock, .sc-rail, .sc-side, .sc-alert, .sc-desk, .sc-outliner, .sc-feed, .sc-lenses, .sc-finder";

/** The whole HTML interface over the map. It draws what the game script publishes in uiState. */
export function Interface() {
	const ui = useUI();
	const [choice, setChoice] = useState<ScaleName>("Automatic");
	const [size, setSize] = useState({ width: 1440, height: 900 });
	useEffect(() => {
		const measure = () => setSize({ width: innerWidth, height: innerHeight });
		setChoice(loadScale());
		measure();
		addEventListener("resize", measure);
		return () => removeEventListener("resize", measure);
	}, []);
	const started = !!ui.game?.started;
	useEffect(() => {
		if (!started) return;
		const measure = () => {
			uiState.covers = [...document.querySelectorAll(COVERS)].map((el) => {
				const r = el.getBoundingClientRect();
				return [r.left, r.top, r.right, r.bottom] as [number, number, number, number];
			});
		};
		measure();
		const timer = setInterval(measure, 200);
		return () => clearInterval(timer);
	}, [started]);
	// a sheet is turned when a panel opens or closes and when a letter arrives
	const sheet = `${ui.panel ?? ""}|${ui.dialog?.title ?? ""}`;
	const lastSheet = useRef(sheet);
	useEffect(() => {
		if (lastSheet.current !== sheet && started) paper();
		lastSheet.current = sheet;
	}, [sheet, started]);
	if (!ui.game) return null;
	const scale = scaleFactor(choice, size.width, size.height);
	return (
		<GameProvider value={ui.game}>
			{/* a mouse click must not leave keyboard focus on a button, or Space would press it again instead of pausing */}
			<div className="sc-root" style={{ zoom: scale }} onMouseDown={(e) => (e.target as Element).closest("button") && e.preventDefault()} onContextMenu={(e) => e.preventDefault()}>
				{started ? (
					<div className="sc-hud" style={realmStyle(ui.game.sim.realms[ui.game.sim.player]?.color)} data-panel={ui.panel ?? undefined} ref={(el) => { if (el) el.inert = ui.blocked; }}>
						<TopBar />
						<Rail />
						<div className="sc-left">
							<div className="sc-left-top"><Leaving>{ui.panel && <SidePanel panel={ui.panel} />}</Leaving><Alerts /></div>
							<Selection />
						</div>
						<Outliner />
						<Lenses />
						<Feed />
						<Toast />
						<Finder />
					</div>
				) : <Title />}
				<MapTip scale={scale} />
				{ui.dialog && <Dialog dialog={ui.dialog} scale={choice} onScale={(s) => { setChoice(s); storeScale(s); }} />}
				<TipLayer scale={scale} />
			</div>
		</GameProvider>
	);
}
