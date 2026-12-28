/**
 * Arms of the Sultans: a pattern in two colours and one emblem, as plain SVG on a 60 x 40 field.
 * Shared by the interface and the map, so it knows nothing about React or Babylon.js.
 */

export interface Arms {
	pattern: number;
	emblem: number;
	/** The realm's own colour, also used on the map. */
	field: string;
	second: string;
	charge: string;
}

const BONE = "#efe6d0";
const BRASS = "#ddb765";
const INK = "#2b2622";

type Ground = "field" | "second" | "both";

interface Pattern {
	name: string;
	draw: (field: string, second: string) => string;
	/** What lies behind the emblem. */
	ground: Ground;
	/** How far the emblem moves towards the fly, to clear the pattern. */
	shift?: number;
	/** Fits any emblem into the room the pattern leaves; the one it was drawn for already fits. */
	fit?: string;
	made?: number;
}

const all = (c: string) => `<path d="M0 0h60v40H0z" fill="${c}"/>`;
const RAISED = "translate(30 14.5) scale(.8) translate(-30 -20)";

export const PATTERNS: Pattern[] = [
	{ name: "Hoist", ground: "field", shift: 9, draw: (a, b) => all(a) + `<path d="M0 0h17v40H0z" fill="${b}"/>` },
	{ name: "Sea bars", ground: "field", fit: RAISED, made: 1, draw: (a, b) => all(a) + `<path d="M0 29h60v3H0zM0 34h60v3H0z" fill="${b}"/>` },
	{ name: "Quarters", ground: "both", draw: (a, b) => all(a) + `<path d="M0 0h30v20H0zM30 20h30v20H30z" fill="${b}"/>` },
	{ name: "Chevron", ground: "field", shift: 8, draw: (a, b) => all(a) + `<path d="M0 0l22 20L0 40z" fill="${b}"/>` },
	{ name: "Uprights", ground: "second", fit: "translate(30 20) scale(.8) translate(-30 -20)", made: 4, draw: (a, b) => all(b) + `<path d="M0 0h17v40H0zM43 0h17v40H43z" fill="${a}"/>` },
	{ name: "Diagonal", ground: "both", draw: (a, b) => all(a) + `<path d="M0 40 60 0v40z" fill="${b}"/>` },
	{ name: "Waterline", ground: "field", fit: RAISED, made: 6, draw: (a, b) => all(a) + `<path d="M0 30h60v10H0z" fill="${b}"/>` },
	{ name: "Border", ground: "second", draw: (a, b) => all(b) + `<path d="M0 0h60v40H0zM5 5v30h50V5z" fill="${a}" fill-rule="evenodd"/>` },
];

const STAR = Array.from({ length: 16 }, (_, i) => {
	const r = i % 2 ? 9.6 : 12.5, a = (i * Math.PI) / 8;
	return `${(30 + r * Math.sin(a)).toFixed(2)} ${(20 - r * Math.cos(a)).toFixed(2)}`;
}).join("L");

/** Emblems stand upright around 30,20. The ship's hull has a colour of its own. */
export const EMBLEMS: { name: string; draw: (c: string, hull: string) => string }[] = [
	{ name: "Tower", draw: (c) => `<path d="M22 32V13h4v3h4v-3h4v3h4v-3h4v19h-7v-6a3 3 0 0 0-6 0v6z" transform="translate(-2)" fill="${c}"/>` },
	{ name: "Anchor", draw: (c) => `<g fill="none" stroke="${c}" stroke-width="2.6"><circle cx="30" cy="6.5" r="2.5"/><path d="M30 9v16M25 12.5h10M20.500 17c.5 5 4 8 9.500 8.500 5.500-.5 9-3.500 9.500-8.500"/></g>` },
	{ name: "Crown", draw: (c) => `<path d="M17 13l7 6 6-10 6 10 7-6-3 13H20zM20 28h20v3H20z" fill="${c}"/>` },
	{ name: "Peak", draw: (c) => `<path d="M16 31 29 9l6 10 3-4 9 16z" fill="${c}"/>` },
	{ name: "Bell", draw: (c) => `<path d="M30 8c-5.500 0-7 4-7 9 0 5-1.500 6.500-3 9h20c-1.500-2.500-3-4-3-9 0-5-1.500-9-7-9zM27 28h6a3 3 0 0 1-6 0z" fill="${c}"/>` },
	{ name: "Axe", draw: (c) => `<path d="M28.500 7h3v26h-3zM31.500 9c5 0 9 2 10.500 7-1.500 5-5.500 6-10.500 6z" fill="${c}"/>` },
	{ name: "Ship", draw: (c, hull) => `<path d="M17 27h28l-4 7H22z" fill="${hull}"/><path d="M30 6v18H18.500C24 19 27.500 13 30 6zM32 9c5 4 8 9 9 15h-9z" fill="${c}"/>` },
	{ name: "Broom", draw: (c) => `<path d="M29 9h2.500v11H29zM25 20h10.500v3H25zM24 24h12.500L39 32H21.500z" fill="${c}"/>` },
	{ name: "Crescent", draw: (c) => `<path d="M37 9.500A12 12 0 1 0 37 30.500A10.600 10.600 0 0 1 37 9.500z" fill="${c}"/>` },
	{ name: "Star", draw: (c) => `<path d="M${STAR}zM30 16a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" fill="${c}" fill-rule="evenodd"/>` },
	{ name: "Scimitar", draw: (c) => `<path d="M22 26C31 25 39 18 40 5c5 12-1 24-14 25zM19 23.500l8.500 8.500-2 2L17 25.500zM20.500 29l2.500 2.500-5 5-2.500-2.500z" fill="${c}"/>` },
	{ name: "Key", draw: (c) => `<path d="M30 6a6 6 0 0 0-1.500 11.800V34h3v-2.500H36v-3h-4.500V26h5.500v-3h-5.500v-5.200A6 6 0 0 0 30 6zM30 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" fill="${c}" fill-rule="evenodd"/>` },
];

/** The arms each Sultan bears in the atlas, without their field. */
const ATLAS: Omit<Arms, "field">[] = [
	{ pattern: 0, emblem: 0, second: BONE, charge: BONE },
	{ pattern: 1, emblem: 1, second: BONE, charge: BRASS },
	{ pattern: 2, emblem: 2, second: "#523268", charge: BRASS },
	{ pattern: 3, emblem: 3, second: INK, charge: BONE },
	{ pattern: 4, emblem: 4, second: BONE, charge: "" },
	{ pattern: 5, emblem: 5, second: "#1f2a1c", charge: BONE },
	{ pattern: 6, emblem: 6, second: BONE, charge: BONE },
	{ pattern: 7, emblem: 7, second: BONE, charge: "" },
];

export interface Bearer {
	id: number;
	color: string;
	arms?: Arms;
}

export function armsOf(realm: Bearer): Arms {
	const own = ATLAS[realm.id] ?? ATLAS[0];
	return realm.arms ?? { ...own, field: realm.color, charge: own.charge || realm.color };
}

export const fieldSvg = (a: Arms) => PATTERNS[a.pattern].draw(a.field, a.second);

/** The emblem alone, upright around 30,20. */
export const emblemSvg = (a: Arms, color = a.charge, hull = color) => EMBLEMS[a.emblem].draw(color, hull);

export function bannerSvg(a: Arms): string {
	const p = PATTERNS[a.pattern];
	const hull = p.name === "Waterline" && luminance(a.second) > 0.3 ? "#3a2530" : a.charge;
	const place = `${p.shift ? `translate(${p.shift}) ` : ""}${p.fit && p.made !== a.emblem ? p.fit : ""}`;
	return `${fieldSvg(a)}<g transform="${place}">${emblemSvg(a, a.charge, hull)}</g>`;
}

// ---------- colours ----------
/** Colours a new realm can take; those too close to a living neighbour's are left out. */
const FIELDS: [string, string][] = [
	["Ruby", "#962a23"], ["Teal", "#176a76"], ["Violet", "#724690"], ["Amber", "#ad591c"], ["Blue", "#3459a2"], ["Green", "#427136"], ["Rose", "#93385e"], ["Slate", "#435566"],
	["Gold", "#a8841c"], ["Coral", "#c4614e"], ["Jade", "#2f8f6b"], ["Lavender", "#8b7cc4"], ["Sky", "#4f94bd"], ["Olive", "#75762c"], ["Chestnut", "#613825"], ["Ink", "#2c2a33"], ["Navy", "#262f66"], ["Plum", "#4d1f42"], ["Sand", "#a88d66"],
];
const SECONDS: [string, string][] = [["Bone", BONE], ["Brass", BRASS], ["Ink", INK], ["Wine", "#6b1c28"], ["Navy", "#22335c"], ["Forest", "#264231"], ["Sky", "#8fb4c6"]];
const CHARGES: [string, string][] = [["Bone", BONE], ["Brass", BRASS], ["Ink", INK]];

const channels = (hex: string) => [1, 3, 5].map((i) => {
	const v = parseInt(hex.slice(i, i + 2), 16) / 255;
	return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});

export function luminance(hex: string): number {
	const [r, g, b] = channels(hex);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: string, b: string) => {
	const [x, y] = [luminance(a), luminance(b)];
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

function oklab(hex: string): number[] {
	const [r, g, b] = channels(hex);
	const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
	return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
}

/** How different two colours look: 0 is the same, black to white is 1. */
export function colorDistance(a: string, b: string): number {
	const [p, q] = [oklab(a), oklab(b)];
	return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

const shadeOf = (hex: string) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.62).toString(16).padStart(2, "0")).join("");

/** Field colours that cannot be taken for one of the rivals' on the map. */
export function fieldChoices(own: string, rivals: string[]): [string, string][] {
	return FIELDS.filter(([, c]) => c === own || rivals.every((r) => colorDistance(c, r) > 0.075));
}

export function secondChoices(a: Arms): [string, string][] {
	return [...SECONDS, ["Darker shade", shadeOf(a.field)] as [string, string]].filter(([, c]) => colorDistance(c, a.field) > 0.1);
}

export function chargeChoices(a: Arms): [string, string][] {
	const ground = PATTERNS[a.pattern].ground;
	const behind = ground === "both" ? [a.field, a.second] : [a[ground]];
	const seen = [...CHARGES, ["Realm colour", a.field] as [string, string]].map((c) => ({ c, clear: Math.min(...behind.map((b) => contrast(c[1], b))) }));
	const clear = seen.filter((s) => s.clear >= 1.9);
	return (clear.length ? clear : [seen.reduce((m, s) => (s.clear > m.clear ? s : m))]).map((s) => s.c);
}

/** Applies a change and moves colours that no longer work with it. */
export function changeArms(a: Arms, change: Partial<Arms>): Arms {
	const next = { ...a, ...change };
	if (change.field) {
		if (a.charge === a.field) next.charge = next.field;
		if (a.second === shadeOf(a.field)) next.second = shadeOf(next.field);
	}
	const has = (list: [string, string][], c: string) => list.some(([, v]) => v === c);
	if (!has(secondChoices(next), next.second)) next.second = colorDistance(BONE, next.field) > 0.1 ? BONE : INK;
	const charges = chargeChoices(next);
	if (!has(charges, next.charge)) next.charge = charges[0][1];
	return next;
}

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export function randomArms(own: string, rivals: string[]): Arms {
	const base: Arms = { pattern: Math.floor(Math.random() * PATTERNS.length), emblem: Math.floor(Math.random() * EMBLEMS.length), field: pick(fieldChoices(own, rivals))[1], second: BONE, charge: BONE };
	base.second = pick(secondChoices(base))[1];
	base.charge = pick(chargeChoices(base))[1];
	return base;
}

/** Stored arms are drawn into the page, so anything but known shapes and plain colours is refused. */
export function validArms(a: unknown): a is Arms {
	const v = a as Arms | null;
	return !!v && !!PATTERNS[v.pattern] && !!EMBLEMS[v.emblem] && [v.field, v.second, v.charge].every((c) => /^#[0-9a-f]{6}$/i.test(c));
}

// ---------- names ----------
export const TITLES = ["Sultan", "Sultana", "Emir", "Emira", "Shah", "Khan"] as const;
export type Title = (typeof TITLES)[number];

/** Finds the title in front of a realm's name, to shorten long texts. */
export const TITLE_OF = new RegExp(`\\b(?:${TITLES.join("|")}) of `, "g");

/** Who rules a realm and under which banner, as the player made them. */
export interface Identity {
	ruler: string;
	title: Title;
	land: string;
	arms: Arms;
}

export const RULER_LENGTH = 26;
export const LAND_LENGTH = 16;

const NAMES = {
	him: ["Orhan", "Farid", "Tariq", "Yusuf", "Rashid", "Selim", "Idris", "Karim", "Malik", "Nasir", "Zafar", "Hakim"],
	her: ["Layla", "Amina", "Zaynab", "Soraya", "Yasmin", "Nadira", "Samira", "Farah", "Jamila", "Rania", "Halima", "Safiya"],
};
const EPITHETS = ["the Bold", "the Patient", "the Magnificent", "the Unbothered", "the Lucky", "the Fairly Wise", "the Early Riser", "the Well-Rested", "the Lion", "the Generous", "the Punctual", "the Unlikely"];

export function randomRuler(): Pick<Identity, "ruler" | "title"> {
	const title = pick(TITLES);
	return { title, ruler: `${pick(title === "Sultana" || title === "Emira" ? NAMES.her : NAMES.him)} ${pick(EPITHETS)}` };
}

export function validIdentity(i: unknown): i is Identity {
	const v = i as Identity | null;
	return !!v && typeof v.ruler === "string" && typeof v.land === "string" && TITLES.includes(v.title) && validArms(v.arms);
}
