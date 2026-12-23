const wpPlugin = require( '@wordpress/eslint-plugin' );
const jestPlugin = require( 'eslint-plugin-jest' );

const testFiles = [
	'**/@(test|__tests__)/**/*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}',
	'**/*.@(test|spec).{js,jsx,ts,tsx,mjs,cjs,mts,cts}',
];

module.exports = [
	{ ignores: [ '**/build/**', '**/node_modules/**', '**/vendor/**' ] },
	{ files: [ '**/*.jsx', '**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts' ] },
	...wpPlugin.configs.recommended,
	{
		...jestPlugin.configs[ 'flat/recommended' ],
		ignores: [ '**/*.vitest.test.*' ],
		files: testFiles,
	},
	...wpPlugin.configs[ 'test-unit' ].map( ( config ) => ( {
		...config,
		files: [ '**/*.vitest.test.{js,jsx,ts,tsx,mjs,cjs,mts,cts}' ],
	} ) ),
	{
		files: testFiles,
		rules: {
			'no-restricted-syntax': [
				'error',
				{
					selector: 'TryStatement',
					message: 'Do not use try statements in tests.',
				},
			],
		},
	},
];
