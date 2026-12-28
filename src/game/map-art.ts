import { EMBLEMS, PATTERNS, armsOf, emblemSvg, type Bearer } from "./heraldry";

/** The banners, ribbons and badges of the labels on the map, as SVG. Sizes are in CSS pixels. */

export type Badge = "Crown" | "Tower" | "Anchor" | "";

const DARK = "#120708";
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
	const [p, q] = [rgb(a), rgb(b)];
	return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

const BRASS = `<linearGradient id="b" x2="0" y2="1"><stop stop-color="#ffe6a6"/><stop offset=".45" stop-color="#cf9b46"/><stop offset="1" stop-color="#6e4518"/></linearGradient>`;
/** Light and shadow of cloth hanging in folds. */
const FOLDS = `<linearGradient id="f"><stop stop-color="#000" stop-opacity=".42"/><stop offset=".2" stop-color="#fff" stop-opacity=".2"/><stop offset=".42" stop-color="#000" stop-opacity=".16"/><stop offset=".62" stop-color="#fff" stop-opacity=".16"/><stop offset=".82" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>`;

/** Arms on hanging cloth: cities fly a pointed pennant, armies a longer one with two tails. */
export function pennantSvg(realm: Bearer | null, w: number, h: number, tails = false): string {
	const arms = realm && armsOf(realm);
	// an emblem made for the second colour hangs on it, with the realm's own colour as its border
	const swap = !!arms && PATTERNS[arms.pattern].ground === "second";
	const cloth = !arms ? "#6d6152" : swap ? arms.second : arms.field;
	const trim = !arms ? "#8d8070" : swap ? arms.field : mix(arms.field, "#f3d28a", 0.55);
	const shape = (i: number, y: number) => {
		const l = 2 + i, r = w - 2 - i, c = w / 2, b = h - 2 - i * 1.4;
		return tails ? `M${l} ${y}H${r}V${b}L${c} ${b - 6}L${l} ${b}z` : `M${l} ${y}H${r}V${b - w * 0.36}L${c} ${b}L${l} ${b - w * 0.36}z`;
	};
	const size = (w - 7.5) / 29;
	return svg(w, h, `<defs>${BRASS}${FOLDS}</defs>
		<path d="${shape(0, 3)}" transform="translate(.8 1.4)" fill="#000" opacity=".45"/>
		<path d="${shape(0, 3)}" fill="${trim}" stroke="${DARK}" stroke-width="1.6" stroke-linejoin="round" paint-order="stroke"/>
		<path d="${shape(1.6, 3)}" fill="${cloth}"/>
		${arms ? `<g transform="translate(${w / 2} ${3 + (h - 3) * (tails ? 0.42 : 0.4)}) scale(${size.toFixed(3)}) translate(-30 -20)">${emblemSvg(arms)}</g>` : ""}
		<path d="${shape(0, 3)}" fill="url(#f)"/>
		<path d="M1.500 2.600H${w - 1.5}" stroke="${DARK}" stroke-width="4" stroke-linecap="round"/><path d="M1.500 2.600H${w - 1.5}" stroke="url(#b)" stroke-width="2.200" stroke-linecap="round"/><path d="M1.500 2H${w - 1.5}" stroke="#f0c977" stroke-width="1.300" stroke-linecap="round"/>`);
}

/** Cloth ribbon behind a city's name, cut to two points at its end. The player's own are edged in bright gold. */
export function ribbonSvg(color: string, w: number, h: number, mine: boolean, capital: boolean): string {
	const base = mix(color || "#5a4d40", "#170a0c", 0.42);
	const edge = mine ? "#f2c96f" : mix(color || "#7a6a58", "#b99a6a", 0.5);
	const cut = h * 0.42;
	const shape = (i: number) => `M0 ${1 + i}H${w - 1.5 - i * 2.2}L${w - 1.5 - cut - i * 0.6} ${h / 2}L${w - 1.5 - i * 2.2} ${h - 1 - i}H0z`;
	return svg(w, h, `<defs><linearGradient id="r" x2="0" y2="1"><stop stop-color="${mix(base, "#ffe2b0", 0.2)}"/><stop offset=".3" stop-color="${base}"/><stop offset="1" stop-color="${mix(base, "#080203", 0.45)}"/></linearGradient>
		<linearGradient id="s"><stop stop-color="#000" stop-opacity=".55"/><stop offset=".16" stop-color="#000" stop-opacity="0"/><stop offset=".86" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs>
		<path d="${shape(0)}" fill="url(#r)" stroke="${DARK}" stroke-width="1.600" stroke-linejoin="round" paint-order="stroke"/>
		<path d="${shape(2)}" fill="none" stroke="${edge}" stroke-width="${capital ? 1.1 : 0.8}" stroke-opacity="${mine || capital ? 0.95 : 0.6}"/>
		<path d="${shape(0)}" fill="url(#s)"/>`);
}

/** Small brass medal for what a place is: a capital, a stronghold or a port. */
export function badgeSvg(kind: Exclude<Badge, "">, d: number): string {
	const c = d / 2, emblem = EMBLEMS.find((e) => e.name === kind)!;
	return svg(d, d, `<defs>${BRASS}<radialGradient id="g" cy=".3"><stop stop-color="#6d3036"/><stop offset="1" stop-color="#2a1013"/></radialGradient></defs>
		<circle cx="${c}" cy="${c}" r="${c - 0.4}" fill="${DARK}"/><circle cx="${c}" cy="${c}" r="${c - 1.2}" fill="url(#b)"/><circle cx="${c}" cy="${c}" r="${c - 2.9}" fill="url(#g)"/>
		<g transform="translate(${c} ${c}) scale(${((d - 7.5) / 28).toFixed(3)}) translate(-30 -20)">${emblem.draw("#ffe3a0", "#ffe3a0")}</g>`);
}

/** Plate under an army's head count, with bitten corners. Its rim tells friend from foe. */
export function plateSvg(rim: string, w: number, h: number, selected: boolean): string {
	const shape = (i: number) => {
		const l = 1 + i, t = 1 + i, r = w - 1 - i, b = h - 1 - i, q = 3.5;
		return `M${l + q} ${t}H${r - q}A${q} ${q} 0 0 0 ${r} ${t + q}V${b - q}A${q} ${q} 0 0 0 ${r - q} ${b}H${l + q}A${q} ${q} 0 0 0 ${l} ${b - q}V${t + q}A${q} ${q} 0 0 0 ${l + q} ${t}z`;
	};
	return svg(w, h, `<defs><linearGradient id="p" x2="0" y2="1"><stop stop-color="${selected ? "#7a4a34" : "#4a2d2c"}"/><stop offset="1" stop-color="${selected ? "#432322" : "#1a0e10"}"/></linearGradient></defs>
		<path d="${shape(0)}" fill="url(#p)" stroke="${DARK}" stroke-width="2" paint-order="stroke"/>
		<path d="${shape(0.6)}" fill="none" stroke="${rim}" stroke-width="${selected ? 1.9 : 1.3}"/>`);
}

const painted = new Map<string, Promise<string>>();

/** Turns a drawing into a picture once, so the map does not draw it afresh on every frame. */
export function pictureOf(drawing: string): Promise<string> {
	let job = painted.get(drawing);
	if (!job) {
		job = new Promise<string>((resolve, reject) => {
			const image = new Image();
			image.onload = () => {
				const c = document.createElement("canvas");
				c.width = image.width;
				c.height = image.height;
				c.getContext("2d")!.drawImage(image, 0, 0);
				resolve(c.toDataURL());
			};
			image.onerror = () => reject(new Error("A map label could not be drawn"));
			image.src = `data:image/svg+xml,${encodeURIComponent(drawing)}`;
		});
		painted.set(drawing, job);
	}
	return job;
}
