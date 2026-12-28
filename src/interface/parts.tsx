import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { uiState, type GameState } from "../game/ui-state";
import type { Simulation } from "../game/sim";
import { armsOf } from "../game/heraldry";
import { Banner, Seal, Standard } from "./banner";
import { Icon, type IconName } from "./icons";

/** Re-renders whenever the game publishes a change. */
export function useUI() {
	useSyncExternalStore(uiState.subscribe, uiState.version, uiState.version);
	return uiState;
}

const GameContext = createContext<GameState | null>(null);
export const GameProvider = GameContext.Provider;

export function useGame(): GameState {
	useUI();
	return useContext(GameContext)!;
}

export const signed = (n: number, digits = 0) => {
	const text = Math.abs(n).toFixed(digits);
	return Number(text) === 0 ? text : `${n > 0 ? "+" : "−"}${text}`;
};
export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const toneOf = (n: number) => (n > 0 ? "good" : n < 0 ? "bad" : undefined);

// ---------- tooltips ----------
interface OpenTip {
	id: number;
	content: () => ReactNode;
	rect: DOMRect;
	side: "bottom" | "right" | "top";
	/** It stays open and the pointer can go into it. */
	held: boolean;
}

/** How long to rest on something before its explanation stays, and to cross over to it. */
const HOLD = 600, CROSS = 280;

/**
 * Open explanations, each opened from inside the one before it. One that contains underlined words stays open after a moment,
 * so that the pointer can move onto those words. `anchor` and `inside` say at which depth the pointer is, on a control or in a tip.
 */
const tips = { open: [] as OpenTip[], anchor: -1, inside: -1, last: 0, timer: 0, draw: () => {} };
const TipDepth = createContext(0);

function setTips(open: OpenTip[]): void {
	tips.open = open;
	tips.draw();
}

/** Closes what the pointer has left. */
function settle(): void {
	clearTimeout(tips.timer);
	const keep = Math.max(tips.anchor, tips.inside) + 1;
	if (tips.open.length <= keep) return;
	const close = () => setTips(tips.open.slice(0, Math.max(tips.anchor, tips.inside) + 1));
	if (tips.open[tips.open.length - 1].held) tips.timer = window.setTimeout(close, CROSS);
	else close();
}

function closeTips(): void {
	clearTimeout(tips.timer);
	tips.anchor = tips.inside = -1;
	if (tips.open.length) setTips([]);
}

export function TipLayer({ scale }: { scale: number }) {
	useUI(); // keeps the numbers inside an open tooltip current
	const [, draw] = useState(0);
	useLayoutEffect(() => {
		tips.draw = () => draw((n) => n + 1);
		// a click elsewhere puts them all away
		const away = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.(".sc-tip")) closeTips(); };
		addEventListener("pointerdown", away, true);
		return () => {
			tips.draw = () => {};
			removeEventListener("pointerdown", away, true);
			closeTips();
		};
	}, []);
	return tips.open.map((tip, depth) => <TipDepth.Provider key={tip.id} value={depth + 1}><TipBox tip={tip} depth={depth} scale={scale} /></TipDepth.Provider>);
}

function TipBox({ tip, depth, scale }: { tip: OpenTip; depth: number; scale: number }) {
	const box = useRef<HTMLDivElement>(null);
	const [words, setWords] = useState(false);
	useLayoutEffect(() => {
		const el = box.current;
		if (!el) return;
		const size = el.getBoundingClientRect();
		const { rect, side } = tip;
		let x = side === "right" ? rect.right + 10 : rect.left + Math.min(0, (rect.width - 40) / 2);
		let y = side === "right" ? rect.top + rect.height / 2 - size.height / 2 : side === "bottom" ? rect.bottom + 8 : rect.top - size.height - 8;
		if (y + size.height > innerHeight - 8) y = side === "bottom" ? rect.top - size.height - 8 : innerHeight - size.height - 8;
		if (y < 8 && side === "top") y = rect.bottom + 8;
		x = Math.max(8, Math.min(innerWidth - size.width - 8, x));
		el.style.left = `${x / scale}px`;
		el.style.top = `${Math.max(8, y) / scale}px`;
		setWords(!!el.querySelector(".sc-term"));
	});
	useLayoutEffect(() => {
		if (!words) return;
		const timer = setTimeout(() => {
			tip.held = true;
			tips.draw();
		}, HOLD);
		return () => clearTimeout(timer);
	}, [tip, words]);
	const content = tip.content();
	if (!content) return null;
	return (
		<div ref={box} className="sc-tip" role="tooltip" data-words={words || undefined} data-held={tip.held || undefined}
			onPointerEnter={() => { tips.inside = depth; clearTimeout(tips.timer); }} onPointerLeave={() => { tips.inside = -1; settle(); }}>
			{content}
		</div>
	);
}

/** Handlers that show a tooltip on hover and on keyboard focus. */
export function useTip(content: () => ReactNode, side: OpenTip["side"] = "bottom") {
	const depth = useContext(TipDepth);
	const latest = useRef(content);
	latest.current = content;
	const mine = useRef(0);
	useLayoutEffect(() => () => {
		const at = tips.open.findIndex((t) => t.id === mine.current);
		if (at < 0) return;
		tips.anchor = Math.min(tips.anchor, at - 1);
		tips.inside = Math.min(tips.inside, at - 1);
		setTips(tips.open.slice(0, at));
	}, []);
	const show = useCallback((el: Element) => {
		clearTimeout(tips.timer);
		tips.anchor = depth;
		if (tips.open[depth]?.id === mine.current && mine.current) return; // back from its own tip
		mine.current = ++tips.last;
		setTips([...tips.open.slice(0, depth), { id: mine.current, content: () => latest.current(), rect: el.getBoundingClientRect(), side, held: false }]);
	}, [side, depth]);
	const hide = useCallback(() => {
		tips.anchor = -1;
		settle();
	}, []);
	return {
		onPointerEnter: (e: { currentTarget: Element }) => show(e.currentTarget),
		onPointerLeave: hide,
		onFocus: (e: { currentTarget: Element }) => e.currentTarget.matches(":focus-visible") && show(e.currentTarget),
		onBlur: hide,
	};
}

export function Tip({ tip, side, className, children }: { tip: () => ReactNode; side?: OpenTip["side"]; className?: string; children: ReactNode }) {
	return <span className={className} {...useTip(tip, side)}>{children}</span>;
}

export function TipTitle({ children }: { children: ReactNode }) {
	return <strong className="sc-tip-title">{children}</strong>;
}

/** Label and figure pairs, the sum last. */
export function Sums({ rows, total }: { rows: [string, ReactNode, ("good" | "bad")?][]; total?: [string, ReactNode, ("good" | "bad")?] }) {
	return (
		<dl className="sc-sums">
			{rows.map(([k, v, tone]) => <div key={k}><dt>{k}</dt><dd data-tone={tone}>{v}</dd></div>)}
			{total && <div className="sc-sums-total"><dt>{total[0]}</dt><dd data-tone={total[2]}>{total[1]}</dd></div>}
		</dl>
	);
}

// ---------- movement ----------
/** A figure that runs up or down to its new value. */
export function Count({ value, show }: { value: number; show: (n: number) => string }) {
	const box = useRef<HTMLSpanElement>(null);
	const now = useRef(value);
	const latest = useRef(show);
	latest.current = show;
	useLayoutEffect(() => {
		const from = now.current, start = performance.now();
		const write = (n: number) => {
			now.current = n;
			if (box.current) box.current.textContent = latest.current(n);
		};
		if (latest.current(from) === latest.current(value) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
			write(value);
			return;
		}
		let frame = 0;
		const step = (time: number) => {
			const t = Math.min(1, Math.max(0, (time - start) / 450));
			write(from + (value - from) * (1 - (1 - t) ** 3));
			if (t < 1) frame = requestAnimationFrame(step);
		};
		write(from);
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	}, [value]);
	return <span ref={box} />;
}

/** Keeps something on the screen for the moment it needs to slide away. */
export function Leaving({ children }: { children: ReactNode }) {
	const last = useRef<ReactNode>(null);
	const [gone, setGone] = useState(!children);
	if (children) last.current = children;
	const there = !!children;
	useLayoutEffect(() => {
		if (there) {
			setGone(false);
			return;
		}
		const timer = setTimeout(() => setGone(true), 170);
		return () => clearTimeout(timer);
	}, [there]);
	if (!there && gone) return null;
	return <div className="sc-moving" data-leaving={!there || undefined}>{children || last.current}</div>;
}

// ---------- controls ----------
interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> {
	icon?: IconName;
	tone?: "primary" | "danger" | "caution" | "plain";
	/** Why the button cannot be used right now. It stays focusable so the reason can be read. */
	reason?: string;
	tip?: () => ReactNode;
	tipSide?: OpenTip["side"];
}

export function Button({ icon, tone, reason, tip, tipSide = "top", className = "", onClick, children, ...rest }: ButtonProps) {
	const handlers = useTip(() => (reason || tip ? <>{tip?.()}{reason && <p data-tone="bad">{reason}</p>}</> : null), tipSide);
	return (
		<button type="button" className={`sc-button ${className}`} data-tone={tone} aria-disabled={reason ? true : undefined} onClick={reason ? undefined : onClick} {...handlers} {...rest}>
			{icon && <Icon name={icon} size={18} />}
			{children && <span className="sc-button-text">{children}</span>}
		</button>
	);
}

export function IconButton({ icon, label, onClick, pressed, size = 18 }: { icon: IconName; label: string; onClick: () => void; pressed?: boolean; size?: number }) {
	return (
		<button type="button" className="sc-icon-button" aria-label={label} aria-pressed={pressed} onClick={onClick} {...useTip(() => label, "bottom")}>
			<Icon name={icon} size={size} />
		</button>
	);
}

export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
	return (
		<div className="sc-tabs" role="group" aria-label={label}>
			{options.map(([id, text]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>{text}</button>)}
		</div>
	);
}

export function Meter({ value, tone, label }: { value: number; tone?: "strength" | "morale" | "progress" | "bad"; label: string }) {
	const percent = Math.round(Math.max(0, Math.min(1, value)) * 100);
	return <span className="sc-meter" data-tone={tone} role="img" aria-label={`${label}: ${percent}%`}><i style={{ width: `${percent}%` }} /></span>;
}

/** Relations from −100 to +100, growing out of the middle. */
export function RelationBar({ value }: { value: number }) {
	const half = Math.min(50, Math.abs(value) / 2);
	return <span className="sc-relation" data-tone={toneOf(value)} role="img" aria-label={`Relations ${signed(value)}`}><i style={{ left: `${value < 0 ? 50 - half : 50}%`, width: `${half}%` }} /></span>;
}

export function RealmBanner({ sim, realm, width, tip = true }: { sim: Simulation; realm: number; width?: number; tip?: boolean }) {
	const flag = <Banner arms={realm >= 0 ? armsOf(sim.realms[realm]) : undefined} width={width} fallen={realm >= 0 && !sim.realms[realm].alive} />;
	return tip ? <Tip className="sc-banner-tip" tip={() => sim.realmName(realm)} side="top">{flag}</Tip> : flag;
}

export function RealmStandard({ sim, realm, width }: { sim: Simulation; realm: number; width?: number }) {
	return <Standard realm={sim.realms[realm]} width={width} fallen={realm >= 0 && !sim.realms[realm].alive} />;
}

export function RealmSeal({ sim, realm }: { sim: Simulation; realm: number }) {
	return <Seal realm={sim.realms[realm]} />;
}

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
	return (
		<section className="sc-section">
			<h3>{title}{aside !== undefined && <span>{aside}</span>}</h3>
			{children}
		</section>
	);
}

export function realmStyle(color: string | undefined) {
	return { "--realm": color || "#7a6a58" } as React.CSSProperties;
}
