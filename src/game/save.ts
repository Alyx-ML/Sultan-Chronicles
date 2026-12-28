import { validIdentity, type Identity } from "./heraldry";
import { SaveData, Simulation } from "./sim";

/** One autosave slot in the browser. Storage can be missing or full (private windows, the editor preview): the game then simply runs unsaved. */
const KEY = "sultan-chronicles-save";
const RULER_KEY = "sultan-chronicles-ruler";

export function storeGame(sim: Simulation): boolean {
	try {
		localStorage.setItem(KEY, JSON.stringify(sim.serialize()));
		return true;
	} catch {
		return false;
	}
}

export function loadGame(): Simulation | null {
	try {
		const raw = localStorage.getItem(KEY);
		return raw ? Simulation.fromSave(JSON.parse(raw) as SaveData) : null;
	} catch {
		return null;
	}
}

export function clearGame(): void {
	try {
		localStorage.removeItem(KEY);
	} catch {
		// nothing stored, nothing to clear
	}
}

/** The player's last own ruler, offered again for the next game. */
export function storeRuler(ruler: Identity): void {
	try {
		localStorage.setItem(RULER_KEY, JSON.stringify(ruler));
	} catch {
		// the creator then starts from scratch
	}
}

export function loadRuler(): Identity | null {
	try {
		const ruler: unknown = JSON.parse(localStorage.getItem(RULER_KEY) ?? "null");
		return validIdentity(ruler) ? ruler : null;
	} catch {
		return null;
	}
}
