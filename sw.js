/**
 * Keeps the files of the game. The page itself always comes from the network when there is one, and says which build it
 * belongs to, in a header (see server/main.blood) or, where files are all there is, in <meta name="game-build">: files of another build are thrown away, so pictures and code always fit together.
 */
const PAGE = "sultan-page";
const FILES = "sultan-files-";
/** The folder of the game: "/", or another one if the site holds more than the game. */
const ROOT = new URL("./", location.href).pathname;
let store = null;

const ours = (url) => url.origin === location.origin && url.pathname.startsWith(ROOT) && /^((data|fonts|ktx|map|models|ui)\/|(sultan\.wasm|glue\.js|unpack\.js|game\.css)$)/.test(url.pathname.slice(ROOT.length));

async function files() {
	store ??= (await caches.keys()).find((name) => name.startsWith(FILES)) ?? FILES + "first";
	return caches.open(store);
}

async function page(request) {
	try {
		const response = await fetch(request);
		if (response.ok) {
			const build = response.headers.get("x-game-build") ?? (await response.clone().text()).match(/<meta name="game-build" content="([^"]+)"/)?.[1];
			if (build) {
				store = FILES + build;
				for (const name of await caches.keys()) if (name.startsWith(FILES) && name !== store) await caches.delete(name);
				await caches.open(store); // remembers the build even if this worker is stopped
			}
			await (await caches.open(PAGE)).put(ROOT, response.clone());
		}
		return response;
	} catch (error) {
		const kept = await (await caches.open(PAGE)).match(ROOT);
		if (kept) return kept;
		throw error;
	}
}

async function file(request) {
	const cache = await files();
	const kept = await cache.match(request);
	if (kept) return kept;
	const response = await fetch(request);
	// a full disk must not stop the game
	if (response.status === 200) cache.put(request, response.clone()).catch(() => {});
	return response;
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (request.method !== "GET" || request.headers.has("range")) return;
	if (request.mode === "navigate" && url.origin === location.origin && url.pathname === ROOT) event.respondWith(page(request));
	else if (ours(url)) event.respondWith(file(request));
});

/** What the page loaded before this worker was there. */
self.addEventListener("message", (event) => {
	if (!Array.isArray(event.data)) return;
	event.waitUntil((async () => {
		const pages = await caches.open(PAGE);
		if (!(await pages.match(ROOT))) await page(new Request(ROOT));
		const cache = await files();
		for (const address of event.data) {
			const url = new URL(address, location.origin);
			if (ours(url) && !(await cache.match(url.href))) await cache.add(url.href).catch(() => {});
		}
	})());
});
