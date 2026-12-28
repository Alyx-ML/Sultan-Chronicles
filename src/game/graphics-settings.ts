/** The player's graphics choices. Free of Babylon and React, because both sides read it. */

export const QUALITIES = ["Automatic", "Low", "Medium", "High"] as const;
export type Quality = (typeof QUALITIES)[number];
export type Detail = Exclude<Quality, "Automatic">;

/** How much smaller than the window the map is drawn before FSR enlarges it; 1 draws it at full size. */
export const UPSCALINGS = { Automatic: 0, Off: 1, Sharp: 1.3, Balanced: 1.5, Fast: 2 } as const;
export type Upscaling = keyof typeof UPSCALINGS;

export interface GraphicsChoice {
	quality: Quality;
	upscaling: Upscaling;
}

/** What is on screen at this moment. */
export interface GraphicsState {
	detail: Detail;
	factor: number;
}

const KEY = "sultan-chronicles-graphics";
const SETTLED_KEY = "sultan-chronicles-graphics-settled";

export function loadGraphics(): GraphicsChoice {
	const choice: GraphicsChoice = { quality: "Automatic", upscaling: "Automatic" };
	try {
		const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}");
		if (QUALITIES.includes(stored?.quality)) choice.quality = stored.quality;
		if (typeof stored?.upscaling === "string" && Object.hasOwn(UPSCALINGS, stored.upscaling)) choice.upscaling = stored.upscaling;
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

/** From best looking to fastest. The size of the map goes first, because FSR hides that better than missing detail. */
const LADDER: GraphicsState[] = [
	{ detail: "High", factor: 1 },
	{ detail: "High", factor: 1.3 },
	{ detail: "Medium", factor: 1.3 },
	{ detail: "Medium", factor: 1.5 },
	{ detail: "Medium", factor: 1.7 },
	{ detail: "Low", factor: 1.7 },
	{ detail: "Low", factor: 2 },
];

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
