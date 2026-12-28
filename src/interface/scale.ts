/** Interface sizes the player can choose. "Automatic" follows the window, so 4K screens are not tiny and small laptops still fit. */
export const SCALES = { Automatic: 0, Small: 0.85, Normal: 1, Large: 1.2 } as const;
export type ScaleName = keyof typeof SCALES;

const KEY = "sultan-chronicles-scale";

export function loadScale(): ScaleName {
	try {
		const stored = localStorage.getItem(KEY);
		return stored && stored in SCALES ? (stored as ScaleName) : "Automatic";
	} catch {
		return "Automatic";
	}
}

export function storeScale(scale: ScaleName): void {
	try {
		localStorage.setItem(KEY, scale);
	} catch {
		// private window: the choice lasts until the page is closed
	}
}

export function scaleFactor(scale: ScaleName, width: number, height: number): number {
	// never below full size on its own: the interface is compact, and the text must stay readable
	const wanted = SCALES[scale] || Math.max(1, Math.min(1.8, Math.round(Math.min(width / 1700, height / 950) * 20) / 20));
	// a chosen size is honoured up to the point where the plaques and the cards would no longer fit
	return Math.max(0.7, Math.min(wanted, width / 1000, height / 620));
}
