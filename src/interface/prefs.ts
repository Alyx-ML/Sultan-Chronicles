import { uiState } from "../game/ui-state";

/** What the player likes to see and hear, kept in this browser. */

export const VOLUMES = { Off: 0, Quiet: 0.4, Normal: 1 } as const;
export type VolumeName = keyof typeof VOLUMES;

interface Prefs {
	volume: VolumeName;
	/** Kinds of alert that stay away until they are brought back. */
	muted: string[];
	/** Provinces on the list at the right, for each realm the player has ruled. */
	pins: Record<number, number[]>;
}

const KEY = "sultan-chronicles-prefs";

function load(): Prefs {
	const prefs: Prefs = { volume: "Quiet", muted: [], pins: {} };
	try {
		const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}");
		if (stored.volume in VOLUMES) prefs.volume = stored.volume;
		if (Array.isArray(stored.muted)) prefs.muted = stored.muted.filter((m: unknown) => typeof m === "string");
		for (const realm in stored.pins ?? {}) if (Array.isArray(stored.pins[realm])) prefs.pins[Number(realm)] = stored.pins[realm].filter(Number.isInteger);
	} catch {
		// nothing stored, or storage is closed to us
	}
	return prefs;
}

export const prefs = load();

function changed(): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(prefs));
	} catch {
		// private window: the choice lasts until the page is closed
	}
	uiState.notify();
}

export function setVolume(volume: VolumeName): void {
	prefs.volume = volume;
	changed();
}

export function mute(kind: string): void {
	if (!prefs.muted.includes(kind)) prefs.muted.push(kind);
	changed();
}

export function unmuteAll(): void {
	prefs.muted = [];
	changed();
}

export function togglePin(realm: number, province: number): void {
	const pins = prefs.pins[realm] ?? [];
	prefs.pins[realm] = pins.includes(province) ? pins.filter((p) => p !== province) : [...pins, province];
	changed();
}
