/**
 * Keeps the game's files in the browser, so that the next visit starts at once and works without a connection.
 * Only for the finished game: while developing, old files would hide every change. See public/sw.js.
 */
export function keepForLater(): void {
	if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
	navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
		.then(() => navigator.serviceWorker.ready)
		.then(({ active }) => {
			// on the first visit most files were loaded before the worker could see them
			const send = () => active?.postMessage(performance.getEntriesByType("resource").map((entry) => entry.name));
			setTimeout(send, 15000);
		})
		.catch((error) => console.warn("The game could not be kept for offline play", error));
}
