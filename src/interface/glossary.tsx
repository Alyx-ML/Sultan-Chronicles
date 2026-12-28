import type { ReactNode } from "react";

import { TipTitle, useTip } from "./parts";

/** Words of the game that explain themselves wherever they are underlined. The figures are those of src/game/sim.ts. */
const WORDS = {
	exhaustion: ["War exhaustion", () => <>How tired your people are of fighting. It grows by 0.4 a day at war and with the men lost in battle, and fades by 1.5 a day in peace. Half of it is taken off your daily <Term id="manpower" />.</>],
	manpower: ["Manpower", () => <>Men ready to be called up. Every <Term id="regiment" /> takes 1,000 of them, and armies on friendly land refill from here. Provinces send more with <Term id="development" /> and cities.</>],
	regiment: ["Regiment", () => <>1,000 men. Training one costs 25 gold and a day, and its <Term id="upkeep" /> starts when it is ready.</>],
	upkeep: ["Upkeep", () => <>Gold paid every day: 0.9 for each 1,000 soldiers and 0.25 for each <Term id="fort" />. With an empty treasury 8% of the soldiers desert each day.</>],
	morale: ["Morale", () => <>The will to fight. It falls with losses, and a side breaks and flees below 18%. Outside battle it returns by 3% an hour on friendly land and 1.2% elsewhere.</>],
	development: ["Development", () => <>How built up a province is, from 1 to 10. Each level adds 40 <Term id="manpower" /> and up to 0.35 gold a day; rough <Term id="terrain" /> lowers the gold.</>],
	fort: ["Forts", () => <>Up to three in a province. Each adds 25 hours of work to a <Term id="siege" /> and makes defenders 15% stronger.</>],
	siege: ["Siege", () => <>An army that stands unopposed on enemy land takes the province in time. More men work faster, up to 9,000. Every <Term id="fort" />, city and capital makes it longer.</>],
	terrain: ["Terrain", () => <>Hills, woods, marshes and mountains slow armies down and shield the defenders, but pay less tax. Roads make marching 60% faster.</>],
	trade: ["Trade pact", () => <>Adds 6% to the taxes of both realms for as long as it lasts.</>],
} satisfies Record<string, [string, () => ReactNode]>;

export type Word = keyof typeof WORDS;

export function Term({ id, children }: { id: Word; children?: ReactNode }) {
	const [title, about] = WORDS[id];
	return <span className="sc-term" {...useTip(() => <><TipTitle>{title}</TipTitle><p>{about()}</p></>, "top")}>{children ?? title.toLowerCase()}</span>;
}
