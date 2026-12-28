import { SEA_LANES } from "../data/routes-data";
import { worldData } from "../data/world-data";
import { landHeight } from "./relief";
import { MAP_SCALE, pairKey } from "./sim";

/** The way an army takes from one province to the next, and where on it there is water, so that it goes aboard ships. */

const PARTS = 80;
/** Shorter stretches of land on a crossing, and shorter ones of water on a march, are passed over. */
const LANDING = 6;
const FORD = 2;

interface Way {
	/** Places in the world at even distances. */
	x: number[];
	z: number[];
	wet: boolean[];
}

export interface Step {
	x: number;
	z: number;
	yaw: number;
	afloat: boolean;
}

const lanes = new Map(SEA_LANES.map((lane) => [pairKey(lane.ends[0], lane.ends[1]), lane.points]));
const ways = new Map<number, Way>();

const far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (line: number[][]) => line.reduce((sum, p, i) => (i ? sum + far(p, line[i - 1]) : 0), 0);

function layOut(from: number, to: number): Way {
	const [a, b] = [from, to].map((id) => [worldData.provinces[id].lx, worldData.provinces[id].ly]);
	let line = [a, b];
	const lane = lanes.get(pairKey(from, to));
	if (lane) {
		const sailed: number[][] = [];
		for (let i = 0; i < lane.length; i += 2) sailed.push([lane[i], lane[i + 1]]);
		if (far(a, sailed[0]) > far(a, sailed[sailed.length - 1])) sailed.reverse();
		const whole = [a, ...sailed, b];
		// a lane between far-off ports would be a detour
		if (lengthOf(whole) < 1.8 * far(a, b)) line = whole;
	}
	const way: Way = { x: [], z: [], wet: [] };
	const part = lengthOf(line) / PARTS;
	let leg = 1, before = 0;
	for (let i = 0; i <= PARTS; i++) {
		while (leg < line.length - 1 && before + far(line[leg], line[leg - 1]) < i * part) before += far(line[leg], line[leg++ - 1]);
		const [p, q] = [line[leg - 1], line[leg]];
		const t = Math.min(1, (i * part - before) / Math.max(0.001, far(p, q)));
		way.x.push((p[0] + (q[0] - p[0]) * t - worldData.width / 2) * MAP_SCALE);
		way.z.push((worldData.height / 2 - p[1] - (q[1] - p[1]) * t) * MAP_SCALE);
		way.wet.push(landHeight(way.x[i], way.z[i]) < 0.5);
	}
	// nobody unloads a fleet for a sandbank, or calls one for a brook
	fill(way.wet, false, LANDING);
	fill(way.wet, true, FORD);
	return way;
}

/** Turns stretches of `what` that lie between two others and are shorter than `least`. */
function fill(row: boolean[], what: boolean, least: number): void {
	for (let i = 0; i < row.length; ) {
		let end = i;
		while (end < row.length && row[end] === row[i]) end++;
		if (row[i] === what && i > 0 && end < row.length && end - i < least) row.fill(!what, i, end);
		i = end;
	}
}

/** Where an army is that has done the share `t` of its way to a neighbouring province. */
export function onTheWay(from: number, to: number, t: number): Step {
	const key = from * 10000 + to;
	let way = ways.get(key);
	if (!way) ways.set(key, (way = layOut(from, to)));
	const at = Math.max(0, Math.min(1, t)) * PARTS;
	const i = Math.min(PARTS - 1, Math.floor(at));
	const [x, z] = [way.x[i], way.z[i]];
	const [nx, nz] = [way.x[i + 1], way.z[i + 1]];
	return { x: x + (nx - x) * (at - i), z: z + (nz - z) * (at - i), yaw: Math.atan2(nx - x, nz - z), afloat: way.wet[Math.round(at)] };
}
