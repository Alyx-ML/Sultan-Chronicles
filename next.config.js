/** @type {import('next').NextConfig} */
const nextConfig = {
	reactStrictMode: false,
	devIndicators: false, // the badge covers the game's selection panel; errors are still shown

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
