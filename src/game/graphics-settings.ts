/** The player's graphics choices. Free of Babylon and React, because both sides read it. */

export const QUALITIES = ["Automatic", "Low", "Medium", "High"] as const;
export type Quality = (typeof QUALITIES)[number];
export type Detail = Exclude<Quality, "Automatic">;

/** TAA gathers detail and smooth edges over several frames, like FSR 2. FSR 1 only looks at the frame at hand. */
export const UPSCALERS = ["TAA", "FSR 1"] as const;
export type Upscaler = (typeof UPSCALERS)[number];

/** How much smaller than the window the map is drawn before it is enlarged; 1 draws it at full size. */
export const UPSCALINGS = { Automatic: 0, Off: 1, Sharp: 1.3, Balanced: 1.5, Fast: 2 } as const;
export type Upscaling = keyof typeof UPSCALINGS;

export interface GraphicsChoice {
	quality: Quality;
	upscaling: Upscaling;
	upscaler: Upscaler;
}

/** What is on screen at this moment. */
export interface GraphicsState {
	detail: Detail;
	factor: number;
}

const KEY = "sultan-chronicles-graphics";
const SETTLED_KEY = "sultan-chronicles-graphics-settled";

export function loadGraphics(): GraphicsChoice {
	const choice: GraphicsChoice = { quality: "Automatic", upscaling: "Automatic", upscaler: "TAA" };
	try {
		const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}");
		if (QUALITIES.includes(stored?.quality)) choice.quality = stored.quality;
		if (typeof stored?.upscaling === "string" && Object.hasOwn(UPSCALINGS, stored.upscaling)) choice.upscaling = stored.upscaling;
		if (UPSCALERS.includes(stored?.upscaler)) choice.upscaler = stored.upscaler;
	} catch {
		// private window or a damaged entry: start from the defaults
	}
	return choice;
}

export function storeGraphics(choice: GraphicsChoice): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(choice));
	} catch {
		// private window: the choice lasts until the page is closed
	}
}

/** Where Automatic ended up last time, so that a slow computer does not start every visit with a struggle. */
export function loadSettled(): string {
	try {
		return localStorage.getItem(SETTLED_KEY) ?? "";
	} catch {
		return "";
	}
}

export function storeSettled(state: GraphicsState): void {
	try {
		localStorage.setItem(SETTLED_KEY, nameOf(state));
	} catch {
		// private window: it finds its way again next time
	}
}

export const nameOf = (state: GraphicsState): string => `${state.detail} ${state.factor}`;

/**
 * From best looking to fastest. Low is left to the player: it takes the grass, hedges and detailed trees off the map, and a
 * few slow moments would make them vanish and come back a minute later.
 */
const LADDER: GraphicsState[] = [
	{ detail: "High", factor: 1 },
	{ detail: "High", factor: 1.15 },
	{ detail: "High", factor: 1.3 },
	{ detail: "Medium", factor: 1.3 },
	{ detail: "Medium", factor: 1.5 },
	{ detail: "Medium", factor: 1.7 },
	{ detail: "Medium", factor: 2 },
];

/** The step that looks most like what is on screen, so that handing over to Automatic changes nothing at first. */
export function nearestStep(steps: GraphicsState[], state: GraphicsState): number {
	const details: Detail[] = ["Low", "Medium", "High"];
	const apart = (s: GraphicsState) => Math.abs(details.indexOf(s.detail) - details.indexOf(state.detail)) * 10 + Math.abs(s.factor - state.factor);
	return steps.reduce((best, s, i) => (apart(s) < apart(steps[best]) ? i : best), 0);
}

/** The steps the game may move along by itself: a single one when the player has decided everything. */
export function ladderOf(choice: GraphicsChoice): GraphicsState[] {
	const steps: GraphicsState[] = [];
	for (const step of LADDER) {
		const detail = choice.quality === "Automatic" ? step.detail : choice.quality;
		const factor = UPSCALINGS[choice.upscaling] || step.factor;
		if (!steps.some((s) => s.detail === detail && s.factor === factor)) steps.push({ detail, factor });
	}
	return steps;
}
