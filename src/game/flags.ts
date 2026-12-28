import { armsOf, bannerSvg, type Arms, type Bearer } from "./heraldry";

/**
 * Pictures of the Sultans' flags. The atlas flags are finished renders; a player's own arms are laid over
 * a render of the same cloth, so they get the same folds, light and shadow.
 */

const W = 240, H = 176; // two pixels per unit of the model in tools/interface-art/pieces.py
const GREY = 128; // colour the cloth was rendered in

const made = new Map<string, string>();
const making = new Map<string, Promise<string>>();
let cloth: Promise<ImageData> | null = null;

const keyOf = (a: Arms) => `${a.pattern}/${a.emblem}/${a.field}/${a.second}/${a.charge}`;

/** Tells two flags apart. */
export const flagKey = (r: Bearer) => (r.arms ? keyOf(r.arms) : String(r.id));

/** The picture, when it can be shown right away. */
export function flagNow(r: Bearer): string | undefined {
	return r.arms ? made.get(keyOf(r.arms)) : `/ui/flag-${r.id}.webp`;
}

export function flagPicture(r: Bearer): Promise<string> {
	const now = flagNow(r);
	if (now) return Promise.resolve(now);
	const arms = armsOf(r), key = keyOf(arms);
	let job = making.get(key);
	if (!job) {
		job = paint(arms).then((url) => {
			made.set(key, url);
			if (made.size > 40) made.delete(made.keys().next().value!); // trying out colours leaves many behind
			return url;
		}).finally(() => making.delete(key));
		making.set(key, job);
	}
	return job;
}

function load(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const image = new Image();
		image.onload = () => resolve(image);
		image.onerror = () => reject(new Error(`Could not load ${src.slice(0, 60)}`));
		image.src = src;
	});
}

function canvas(width: number, height: number): CanvasRenderingContext2D {
	const c = document.createElement("canvas");
	c.width = width;
	c.height = height;
	return c.getContext("2d", { willReadFrequently: true })!;
}

async function paint(arms: Arms): Promise<string> {
	cloth ??= load("/ui/flag-cloth.webp").then((image) => {
		const g = canvas(W, H * 2);
		g.drawImage(image, 0, 0);
		return g.getImageData(0, 0, W, H * 2);
	});
	cloth.catch(() => { cloth = null; });
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 60 40">${bannerSvg(arms)}<path d="M.75.75h58.5v38.500H.75z" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="1.500"/></svg>`;
	const [light, flat] = await Promise.all([cloth, load(`data:image/svg+xml,${encodeURIComponent(svg)}`)]);

	// the same wave as the model: every column of the flag hangs a little higher or lower
	const g = canvas(W, H);
	for (let x = 0; x < W; x++) {
		const u = Math.max(0, Math.min(1, (x + 0.5 - 8) / 224));
		const y = 12 + 3.2 * Math.sin(u * 8.2 + 0.5) * (0.3 + 0.7 * u);
		const from = Math.min(478, u * 480);
		g.drawImage(flat, from, 0, 2, 320, x, y - 2, 1, 148); // reaches under the soft edge
		g.drawImage(flat, from, 0, 2, 320, x, y, 1, 144);
	}

	const out = g.getImageData(0, 0, W, H), d = out.data, l = light.data, under = W * H * 4;
	for (let i = 0; i < under; i += 4) {
		const cover = l[i + 3] / 255, shade = l[under + i + 3] / 255;
		const alpha = cover + shade * (1 - cover);
		for (let k = 0; k < 3; k++) {
			const lit = Math.min(255, (d[i + k] * l[i + k]) / GREY);
			d[i + k] = alpha ? (lit * cover + l[under + i + k] * shade * (1 - cover)) / alpha : 0;
		}
		d[i + 3] = alpha * 255;
	}
	g.putImageData(out, 0, 0);
	return g.canvas.toDataURL("image/webp", 0.92);
}
