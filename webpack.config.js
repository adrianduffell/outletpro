import { fileURLToPath } from 'node:url';
import defaultConfig from '@wordpress/scripts/config/webpack.config.js';

export default {
	...defaultConfig,
	entry: () => ( {
		...defaultConfig.entry(),
		'outlet-editor': fileURLToPath(
			new URL( './src/outlet-editor.tsx', import.meta.url )
		),
	} ),
	optimization: {
		...defaultConfig.optimization,
		splitChunks: {
			...defaultConfig.optimization.splitChunks,
			cacheGroups: {
				...defaultConfig.optimization.splitChunks.cacheGroups,
				blocks: {
					type: 'css/mini-extract',
					test: /[\\/]src[\\/]blocks[\\/].*[\\/]style\.css$/,
					name: 'blocks',
					chunks: 'all',
					enforce: true,
					priority: 10,
				},
			},
		},
	},
};
