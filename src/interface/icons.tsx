import type { ReactNode } from "react";

import ART from "./art/icons.json";

/**
 * Things of the world (crowns, coins, swords) are small rendered models; plain controls (close, arrows, check) are line glyphs
 * on a 24-unit grid. A glyph here is replaced as soon as art/icons.json names a model for it.
 * Decorative by default; the control around an icon carries the label.
 */
const PATHS = {
	coin: <><ellipse cx="12" cy="7" rx="7.5" ry="3.5" /><path d="M4.5 7v5c0 1.9 3.4 3.5 7.5 3.5s7.5-1.6 7.5-3.5V7" /><path d="M4.5 12v5c0 1.9 3.4 3.5 7.5 3.5s7.5-1.6 7.5-3.5v-5" /></>,
	people: <><circle cx="9" cy="7.5" r="3.5" /><path d="M2.5 20c0-4 2.8-6.5 6.5-6.5s6.500 2.5 6.500 6.500z" /><path d="M15 4.300a3.500 3.500 0 0 1 0 6.400M17.800 14.200c2.300 1 3.700 3 3.700 5.800h-2.500" fill="none" /></>,
	shield: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5.500" fill="none" /><circle cx="12" cy="12" r="1.800" /></>,
	swords: <><path d="M20.500 3C20.500 11 15.500 16.500 8 18.300L7 16.300C13.500 14 17.500 9.500 20.500 3zM3.500 3C3.500 11 8.500 16.500 16 18.300l1-2C10.500 14 6.500 9.500 3.500 3z" /><path d="M5.300 14.300 9 20M18.700 14.300 15 20M7 17.500l-3.500 3.300M17 17.500l3.500 3.300" fill="none" /></>,
	flag: <><path d="M5.500 21.500V3" fill="none" /><path d="M5.500 4c4-2 6.500 2 13.500 0v9c-7 2-9.500-2-13.500 0z" /></>,
	hourglass: <><path d="M5.500 3h13M5.500 21h13" fill="none" /><path d="M7 3v3.500c0 2.500 5 4 5 5.500s-5 3-5 5.500V21h10v-3.500c0-2.500-5-4-5-5.500s5-3 5-5.500V3" /></>,
	crown: <><path d="M3.500 8 7.500 11.500 12 4.500l4.500 7L20.500 8 19 17H5z" /><path d="M5.500 20.300h13M12 4.500V2.500" fill="none" /><circle cx="12" cy="14" r="1.300" fill="none" /></>,
	treaty: <><path d="M6 3h9.500L19 6.500V21H6z" /><path d="M9 8h5M9 11.500h7" fill="none" /><circle cx="14.500" cy="16.500" r="2" /></>,
	ledger: <><path d="M4 4h16v16H4z" /><path d="M4 9.300h16M4 14.600h16M10 9.300V20" fill="none" /></>,
	book: <><path d="M12 6c-2-1.700-5-2.200-8.500-2v14.500c3.500-.2 6.500.3 8.500 2 2-1.700 5-2.200 8.500-2V4C17 3.800 14 4.300 12 6z" /><path d="M12 6v14.500" fill="none" /></>,
	search: <><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5" fill="none" /></>,
	mute: <><path d="M6 17V11a6 6 0 0 1 12 0v6l1.500 2h-15z" /><path d="M10 21.500h4M4 3.500l16 17" fill="none" /></>,
	menu: <path d="M4 6.500h16M4 12h16M4 17.500h16" fill="none" />,
	play: <path d="M7 4.500v15l12-7.500z" />,
	pause: <path d="M6.500 5h3.500v14H6.500zM14 5h3.500v14H14z" />,
	castle: <path d="M4 21V9h2.700v2h2.600V9h5.400v2h2.600V9H20v12h-5.500v-4a2.500 2.500 0 0 0-5 0v4zM9.300 9V3.500l5.400 2-5.400 2" />,
	house: <><path d="M4 12.500h16v8H4z" /><path d="M6 12.500c0-4 3-5 6-8 3 3 6 4 6 8z" /><path d="M12 4.500v-2M10 20.500v-3c0-1.200 1-1.800 2-2.700 1 .9 2 1.500 2 2.700v3" fill="none" /></>,
	recruit: <><circle cx="10" cy="7.500" r="3.700" /><path d="M3 20.500c0-4.200 3-7 7-7 1.600 0 3 .4 4.100 1.200" fill="none" /><path d="M18 14v7M14.500 17.500h7" fill="none" /></>,
	tent: <><path d="M12 3.500C10.500 8 7 10.500 3 11.500l1.500 9h15l1.500-9C17 10.500 13.500 8 12 3.500z" /><path d="M12 3.500v-2M3 11.500c3 1.500 15 1.500 18 0M12 12.700c-2 2-2.500 4.500-2.500 7.800M12 12.700c2 2 2.500 4.500 2.500 7.800" fill="none" /></>,
	gift: <><path d="M4 11h16v9.500H4zM3 7h18v4H3z" /><path d="M12 7v13.500M12 7C9 7 7 5.900 7.500 4.300 8.200 2.300 11.500 3.500 12 7c.5-3.500 3.800-4.700 4.500-2.700C17 5.900 15 7 12 7z" fill="none" /></>,
	rings: <><circle cx="8.700" cy="12" r="5.700" /><circle cx="15.300" cy="12" r="5.700" /></>,
	split: <path d="M12 21v-7L5.500 7.500M12 14l6.500-6.500M5 12V7h5M14 7h5v5" fill="none" />,
	merge: <path d="M5.500 3.500 12 10l6.500-6.500M12 10v10M7.500 16l4.500 4.500 4.500-4.500" fill="none" />,
	trade: <path d="M3.500 8.500h15M14.500 4.500l4 4-4 4M20.500 16h-15M9.500 12l-4 4 4 4" fill="none" />,
	stop: <path d="M6 6h12v12H6z" />,
	home: <><path d="M13 4h6.500v16H13" fill="none" /><path d="M14 12H4M8 8l-4 4 4 4" fill="none" /></>,
	pin: <><path d="M12 21.500c4.300-5 6.500-8.700 6.500-11.700a6.500 6.500 0 0 0-13 0c0 3 2.200 6.700 6.500 11.700z" /><circle cx="12" cy="9.800" r="2.200" fill="none" /></>,
	star: <path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z" />,
	burst: <path d="m12 2.500 2 5.500 5.200-2.800L17 10.500l5 2-5.300 1.700 2 5.300-5-2.500-1.700 4.500-1.700-4.500-5 2.500 2-5.300L2 12.500l5-2-2.200-5.300L10 8z" />,
	close: <path d="m5.500 5.500 13 13M18.500 5.500l-13 13" fill="none" />,
	down: <path d="m6 9.500 6 6 6-6" fill="none" />,
	up: <path d="m6 14.500 6-6 6 6" fill="none" />,
	check: <path d="m4.500 12.500 5 5 10-11" fill="none" />,
	warning: <><path d="M12 3.500 2.500 20h19z" /><path d="M12 9.500v5M12 17v.3" fill="none" /></>,
	anchor: <><circle cx="12" cy="5" r="2.200" /><path d="M12 7.200V21M8 10.500h8M4 13.500c.5 4.500 3.500 7 8 7.500 4.500-.5 7.500-3 8-7.500" fill="none" /></>,
	plains: <><path d="M2.500 16c5-2.500 14-2.500 19 0v4h-19z" /><path d="M7 13V9M5 11l2 2 2-2M16.500 12.500V7.500M14.500 10l2 2.500 2-2.500" fill="none" /></>,
	forest: <><path d="M12 2.500 7.500 9H10l-4.500 7h13L14 9h2.500z" /><path d="M12 16v5.500" fill="none" /></>,
	jungle: <><path d="M12.500 21.500c-.8-4-.8-8 .5-12" fill="none" /><path d="M13 9.500C9.500 6 6 6.500 3.500 9c3.500-.5 6 0 9.500.5zM13 9.500c-1-4.500 1.500-6.500 5-7-1.500 2-3 4-5 7zM13 9.500c4-2.500 7-1 8.500 2.500-3-1.500-5-2-8.500-2.500z" /></>,
	hills: <path d="M2 19c2.500-6.500 4.800-9 7-9s3.300 1.500 4.500 3.500c1-1.200 2-1.800 3.200-1.800 2.300 0 4 3 5.300 7.300z" />,
	marsh: <path d="M3 17c2-1.500 4-1.500 6 0s4 1.500 6 0 4-1.500 6 0M3 21c2-1.500 4-1.500 6 0s4 1.500 6 0 4-1.500 6 0M8 13V5M8 5c-1 2-1 3.500 0 5M14 13V3.500M14 3.500c1 2 1 4 0 5.500M18 13V8" fill="none" />,
	mountains: <><path d="M2 20 9 6l4 7.500 2.500-4L22 20z" /><path d="m6.800 10.500 2.200 1.700 2.200-1.700" fill="none" /></>,
	bars: <path d="M4 14h4v6.500H4zM10 9h4v11.500h-4zM16 4h4v16.500h-4z" />,
	eye: <><path d="M2 12c2.500-4.500 6-6.800 10-6.800S19.500 7.500 22 12c-2.500 4.500-6 6.800-10 6.800S4.500 16.500 2 12z" /><circle cx="12" cy="12" r="3" fill="none" /></>,
} satisfies Record<string, ReactNode>;

/** Rendered in art/icons.webp only, see tools/interface-art. */
type ArtOnly = "spring" | "summer" | "autumn" | "winter" | "helmet" | "compass" | "map";

export type IconName = keyof typeof PATHS | ArtOnly;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
	const cell = ART.indexOf(name);
	if (cell >= 0) return <i className="sc-art" aria-hidden="true" style={{ width: size, height: size, backgroundPosition: `${((cell % 8) / 7) * 100}% ${(Math.floor(cell / 8) / (Math.ceil(ART.length / 8) - 1)) * 100}%` }} />;
	return (
		<svg className="sc-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
			{PATHS[name as keyof typeof PATHS]}
		</svg>
	);
}


