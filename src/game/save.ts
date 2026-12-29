import { validIdentity, type Identity } from "./heraldry";
import { SaveData, Simulation } from "./sim";

/**
 * One autosave slot in the browser, in IndexedDB, which writes in the background. Storage can be missing or full (private
 * windows, the editor preview): the game then simply runs unsaved.
 */
const KEY = "sultan-chronicles-save";
const RULER_KEY = "sultan-chronicles-ruler";
const STORE = "saves";

type Stored = SaveData & { savedAt?: number };

let opened: Promise<IDBDatabase> | null = null;
let database: IDBDatabase | null = null;

function open(): Promise<IDBDatabase> {
	opened ??= new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open("sultan-chronicles", 1);
		request.onupgradeneeded = () => request.result.createObjectStore(STORE);
		request.onerror = () => reject(request.error);
		request.onsuccess = () => {
			database = request.result;
			database.onclose = () => { opened = database = null; };
			resolve(database);
		};
	});
	opened.catch(() => { opened = null; });
	return opened;
}

const slot = (db: IDBDatabase, mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);

function storeAtOnce(data: Stored): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(data));
	} catch {
		// the last daily save has to do
	}
}

/** `leaving`: the page is closing and nobody waits for the database, so the save also goes where writing takes effect at once. */
export function storeGame(sim: Simulation, leaving = false): void {
	const data: Stored = { ...sim.serialize(), savedAt: Date.now() };
	if (leaving) storeAtOnce(data);
	try {
		// copied right here, so the game may move on
		if (database) slot(database, "readwrite").put(data, KEY);
		else {
			const copy = structuredClone(data);
			open().then((db) => slot(db, "readwrite").put(copy, KEY)).catch(() => storeAtOnce(copy));
		}
	} catch {
		storeAtOnce(data);
	}
}

/** The newer one of both places: saves from before the database are only in the old one. */
export async function loadGame(): Promise<Simulation | null> {
	const found: Stored[] = [];
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) found.push(JSON.parse(raw) as Stored);
	} catch {
		// damaged or out of reach
	}
	try {
		const db = await open();
		const data = await new Promise<Stored | undefined>((resolve, reject) => {
			const request = slot(db, "readonly").get(KEY);
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		if (data) found.push(data);
	} catch {
		// no database: the old place alone has to do
	}
	found.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0));
	for (const data of found) {
		try {
			const sim = Simulation.fromSave(data);
			if (sim) return sim;
		} catch {
			// try the older one
		}
	}
	return null;
}

export function clearGame(): void {
	try {
		localStorage.removeItem(KEY);
	} catch {
		// nothing stored, nothing to clear
	}
	open().then((db) => slot(db, "readwrite").delete(KEY)).catch(() => {});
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
