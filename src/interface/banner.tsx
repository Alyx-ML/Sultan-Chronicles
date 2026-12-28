import { useEffect, useState } from "react";

import { flagKey, flagNow, flagPicture } from "../game/flags";
import { armsOf, bannerSvg, emblemSvg, luminance, type Arms, type Bearer } from "../game/heraldry";

/** The Sultans' arms as banner, standard, seal and flag. The designs themselves are in src/game/heraldry.ts. */

const BONE = "#efe6d0";
const FALLBACK = "#7a6a58";
const svg = (markup: string) => ({ __html: markup });

/** The same arms on a long standard that ends in a pointed arch. */
export function Standard({ realm, width = 72, fallen = false }: { realm?: Bearer; width?: number; fallen?: boolean }) {
	const arms = realm && armsOf(realm);
	const light = !!arms && luminance(arms.charge) < 0.25; // a dark emblem gets a light ground
	return (
		<svg className="sc-standard" data-fallen={fallen || undefined} width={width} height={width * 1.5} viewBox="0 0 80 120" aria-hidden="true">
			<path d="M3 2h74v82c0 12-9 14-19 17-9 3-15 8-18 17-3-9-9-14-18-17C12 98 3 96 3 84z" fill={arms?.field ?? FALLBACK} stroke="#d5a653" strokeWidth="2.500" />
			<path d="M8 7h64v76c0 9-7 10.500-16 13.500-8 2.700-13 6.500-16 12.500-3-6-8-9.800-16-12.500C15 93.500 8 92 8 83z" fill="none" stroke="#f0d596" strokeOpacity=".65" />
			<path d="M40 14c4 6 9 5 13 9 4 3 10 5 10 11 0 5 3 7 6 11-3 4-6 6-6 11 0 6-6 8-10 11-4 4-9 3-13 9-4-6-9-5-13-9-4-3-10-5-10-11 0-5-3-7-6-11 3-4 6-6 6-11 0-6 6-8 10-11 4-4 9-3 13-9z" fill={light ? BONE : "#1a0b0e"} fillOpacity={light ? 1 : 0.45} stroke="#d5a653" strokeWidth="1.300" />
			{arms && <g transform="translate(7 23) scale(1.100)" dangerouslySetInnerHTML={svg(emblemSvg(arms))} />}
			<path d="M40 88l4 5-4 5-4-5z" fill="#f0d596" />
		</svg>
	);
}

/** A pressed wax seal with the realm's emblem. */
export function Seal({ realm, size = 64 }: { realm?: Bearer; size?: number }) {
	const edge = Array.from({ length: 48 }, (_, i) => {
		const a = (i / 48) * Math.PI * 2, r = 30 + Math.sin(i * 2.100) * 0.9 + Math.cos(i * 0.800) * 0.9;
		return `${(32 + r * Math.cos(a)).toFixed(1)} ${(32 + r * Math.sin(a)).toFixed(1)}`;
	}).join("L");
	return (
		<svg className="sc-seal" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
			<path d={`M${edge}z`} fill={`color-mix(in oklab, ${realm?.color || FALLBACK} 80%, #5c1410)`} />
			<circle cx="32" cy="32" r="23" fill="#000" fillOpacity=".16" stroke="#fff" strokeOpacity=".28" />
			{realm && <g transform="translate(5 14) scale(.9)" dangerouslySetInnerHTML={svg(emblemSvg(armsOf(realm), BONE))} />}
		</svg>
	);
}

/** `drawing` replaces the whole banner, to show a pattern or an emblem by itself. */
export function Banner({ arms, drawing, width = 30, fallen = false }: { arms?: Arms; drawing?: string; width?: number; fallen?: boolean }) {
	return (
		<svg className="sc-banner" data-fallen={fallen || undefined} width={width} height={(width * 2) / 3} viewBox="0 0 60 40" aria-hidden="true">
			{arms || drawing ? <g dangerouslySetInnerHTML={svg(drawing ?? bannerSvg(arms!))} /> : <rect width="60" height="40" fill={FALLBACK} />}
			<rect x=".75" y=".75" width="58.500" height="38.500" fill="none" stroke="#000" strokeOpacity=".45" strokeWidth="1.500" />
		</svg>
	);
}

/** The flag in the wind. While new arms are being painted, the one before stays up. */
export function Flag({ realm, width, className, fallen = false }: { realm: Bearer; width: number; className?: string; fallen?: boolean }) {
	const [painted, setPainted] = useState<string>();
	const now = flagNow(realm);
	const key = flagKey(realm);
	useEffect(() => {
		let current = true;
		flagPicture(realm).then((src) => { if (current) setPainted(src); }, () => {});
		return () => { current = false; };
	}, [key]);
	const size = { width, height: Math.round((width * 88) / 120) };
	const src = now ?? painted;
	return src ? <img className={className} data-fallen={fallen || undefined} src={src} alt="" {...size} draggable={false} /> : <span className={className} style={{ display: "block", ...size }} />;
}
