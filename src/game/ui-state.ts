import type { GraphicsChoice, GraphicsState } from "./graphics-settings";
import type { Identity } from "./heraldry";
import type { Army, PeaceOffer, Simulation, War } from "./sim";

/**
 * The meeting point of the game script and the HTML interface in src/interface.
 * The script publishes what is going on and carries out orders; the interface draws it. Neither imports the other,
 * so the Babylon Editor can compile the script without knowing about React or CSS.
 */

export type PanelId = "realm" | "armies" | "diplomacy" | "wars" | "ledger" | "chronicle";
export type MapMode = "political" | "diplomatic" | "development" | "terrain";
export type Tone = "info" | "good" | "bad";
export type PactKind = "alliance" | "nonaggression" | "trade";

export interface DialogButton {
	label: string;
	tone?: "primary" | "danger";
	onClick?: () => void;
}

export interface DialogSide {
	title: string;
	realms: number[];
	men: number;
}

export interface DialogSpec {
	title: string;
	body: string;
	/** Realm whose colours and banner head the dialog. */
	realm?: number;
	/** Two sides of a war, compared by strength. */
	sides?: [DialogSide, DialogSide];
	/** The pause menu carries the interface settings and the list of controls. */
	menu?: boolean;
	buttons: DialogButton[];
	/** Makes the dialog dismissible with Escape; leave it out when the player has to decide. */
	onCancel?: () => void;
}

/** Everything the interface can ask the game to do. */
export interface GameCommands {
	begin(realm: number): void;
	resume(): void;
	previewRealm(realm: number): void;
	/** Shows a realm under the ruler and banner being made; null puts the atlas ones back. */
	dress(realm: number, identity: Identity | null): void;
	setSpeed(speed: number): void;
	togglePause(): void;
	openMenu(): void;
	setGraphics(choice: GraphicsChoice): void;
	setMapMode(mode: MapMode): void;
	goTo(province: number): void;
	/** Selects without moving the map. */
	selectProvince(province: number): void;
	/** With `stay` the map does not move. */
	selectArmy(army: Army, stay?: boolean): void;
	/** Selects a province, or an army standing in it, and goes down to it. */
	visit(province: number, army?: Army): void;
	clearSelection(): void;
	build(province: number, kind: "regiment" | "fort" | "develop" | "colonize"): void;
	merge(army: Army): void;
	split(army: Army): void;
	halt(army: Army): void;
	disband(army: Army): void;
	declareWar(realm: number): void;
	gift(realm: number): void;
	propose(realm: number, kind: PactKind): void;
	breakAlliance(realm: number): void;
	offerPeace(war: War, kind: PeaceOffer["kind"]): void;
}

export interface GameState {
	sim: Simulation;
	saved: Simulation | null;
	started: boolean;
	speed: number;
	/** Days since the start, with the hour as a fraction. Moves on every frame. */
	time: number;
	lastSpeed: number;
	mapMode: MapMode;
	/** Realm highlighted on the title screen. */
	preview: number;
	selectedProvince: number;
	selectedArmy: number;
	hoveredProvince: number;
	hoveredArmy: number;
	graphics: { choice: GraphicsChoice; state: GraphicsState; temporal: boolean; canGather: boolean };
	commands: GameCommands;
}

class UIState {
	public game: GameState | null = null;
	/** How much of the map is ready to be drawn, 0..1, see warm-up.ts. */
	public warmth = 0;
	public panel: PanelId | null = null;
	/** Realm opened in the diplomacy panel. */
	public diplomacyWith = -1;
	public outliner = true;
	/** The search line is open. */
	public finding = false;
	/** Parts of the window the interface lies on, in CSS pixels: left, top, right, bottom. Names on the map keep clear of them. */
	public covers: [number, number, number, number][] = [];
	public dialog: DialogSpec | null = null;
	public toast: { id: number; text: string; tone: Tone; ms: number } | null = null;

	private _version = 0;
	private _toastId = 0;
	private _listeners = new Set<() => void>();

	public subscribe = (listener: () => void): (() => void) => {
		this._listeners.add(listener);
		return () => this._listeners.delete(listener);
	};

	public version = (): number => this._version;

	/** The simulation is changed in place, so the interface is told when to read it again. */
	public notify = (): void => {
		this._version++;
		for (const l of this._listeners) l();
	};

	/** Time stands still and the map ignores the mouse while this is true. */
	public get blocked(): boolean {
		return !!this.dialog;
	}

	public togglePanel(panel: PanelId): void {
		this.panel = this.panel === panel ? null : panel;
		this.notify();
	}

	public closePanel(): void {
		this.panel = null;
		this.notify();
	}

	public openDiplomacy(realm: number): void {
		this.panel = "diplomacy";
		this.diplomacyWith = realm;
		this.notify();
	}

	public find(open: boolean): void {
		if (this.finding === open) return;
		this.finding = open;
		this.notify();
	}

	public toggleOutliner(): void {
		this.outliner = !this.outliner;
		this.notify();
	}

	public showDialog(dialog: DialogSpec): void {
		this.dialog = dialog;
		this.notify();
	}

	public answerDialog(button: DialogButton): void {
		this.dialog = null;
		button.onClick?.();
		this.notify();
	}

	public cancelDialog(): void {
		const cancel = this.dialog?.onCancel;
		if (!cancel) return;
		this.dialog = null;
		cancel();
		this.notify();
	}

	public showToast(text: string, tone: Tone = "info", ms = 2800): void {
		this.toast = { id: ++this._toastId, text, tone, ms };
		this.notify();
	}

	public clearToast(id: number): void {
		if (this.toast?.id !== id) return;
		this.toast = null;
		this.notify();
	}

	/** Back to an empty interface, for a new game or when the scene goes away. */
	public reset(): void {
		this.panel = null;
		this.finding = false;
		this.covers = [];
		this.diplomacyWith = -1;
		this.dialog = null;
		this.toast = null;
		this.notify();
	}
}

export const uiState = new UIState();
