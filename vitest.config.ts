import { defineConfig } from 'vitest/config';

export default defineConfig( {
	test: {
		globals: false,
		projects: [
			{
				test: {
					name: 'node',
					environment: 'node',
					include: [ 'src/**/*.vitest.test.{ts,tsx,js,jsx}' ],
					exclude: [ 'src/**/*.jsdom.vitest.test.{ts,tsx,js,jsx}' ],
					setupFiles: [ './vitest.msw.setup.ts' ],
				},
			},
			{
				test: {
					name: 'jsdom',
					server: { deps: { inline: [ /@wordpress\// ] } },
					environment: 'jsdom',
					include: [ 'src/**/*.jsdom.vitest.test.{ts,tsx,js,jsx}' ],
					setupFiles: [
						'./vitest.msw.setup.ts',
						'./vitest.setup.ts',
					],
				},
			},
		],
	},
} );
