/** Lets the service worker tell one build from the next, see public/sw.js. */
const build = Date.now().toString(36);

/** @type {import('next').NextConfig} */
const nextConfig = {
	reactStrictMode: false,
	devIndicators: false, // the badge covers the game's selection panel; errors are still shown

	async headers() {
		return [
			{ source: "/", headers: [{ key: "x-game-build", value: build }] },
			{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
		];
	},

	turbopack: {
		root: __dirname,
		resolveAlias: {
			"@recast-navigation/core": "./src/stubs/recast.js",
			"@recast-navigation/generators": "./src/stubs/recast.js",
		},
		rules: {
			"*.{fx}": {
				loaders: ["raw-loader"],
				as: "*.js",
			},
		},
	},
};

module.exports = nextConfig;
