/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { calculateMarkdownPrice, formatProductPrice } from '../markdown-price';
import type { MarkdownSettings } from '../markdown-price';

const [ header, ...rows ] = readFileSync(
	new URL( '../../../../fixtures/charm-pricing.csv', import.meta.url ),
	'utf8'
)
	.trim()
	.split( /\r?\n/ );

if ( header !== 'price,markdown,expected' ) {
	throw new Error( 'Sale price fixture header is invalid.' );
}

const charmPricingCases = rows.map( ( line ) => {
	const row = line.split( ',' );
	if ( row.length !== 3 ) {
		throw new Error( 'Sale price fixture row is invalid.' );
	}
	const [ regularPrice, markdown, expected ] = row;
	return {
		regularPrice,
		markdown: Number.parseInt( markdown, 10 ),
		precision: regularPrice.split( '.' )[ 1 ]?.length ?? 0,
		expected: Number.parseFloat( expected ),
	};
} );

function createProduct(
	edits: Partial< Parameters< typeof calculateMarkdownPrice >[ 0 ] > = {}
) {
	return {
		type: 'simple',
		outletpro: { is_outlet: false },
		regular_price: '10',
		sale_price: '',
		on_sale: false,
		...edits,
	};
}

test.each( charmPricingCases )(
	'matches shared pricing for $regularPrice at $markdown% with $precision decimals',
	( { regularPrice, markdown, precision, expected } ) => {
		// Arrange.
		const product = createProduct( { regular_price: regularPrice } );
		// Act.
		const price = calculateMarkdownPrice(
			product,
			{
				outletpro_auto_markdown: true,
				outletpro_automarkdown_ladder: [ [ 1, markdown ] ],
			},
			precision
		);
		// Assert.
		expect( price?.sale ).toBe( expected );
		expect( product.regular_price ).toBe( regularPrice );
	}
);

test( 'uses the Day 1 percentage', () => {
	// Arrange.
	const product = createProduct( { regular_price: '20' } );
	// Act.
	const price = calculateMarkdownPrice(
		product,
		{
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [
				[ 45, 60 ],
				[ 1, 20 ],
				[ 15, 40 ],
			],
		},
		2
	);
	// Assert.
	expect( price ).toEqual( { regular: 20, sale: 16 } );
} );

test.each< MarkdownSettings >( [
	{},
	{ outletpro_automarkdown_ladder: [] },
	{
		outletpro_automarkdown_ladder: [
			[ 15, 40 ],
			[ 45, 60 ],
		],
	},
] )( 'returns no preview without a Day 1 step: %j', ( settings ) => {
	// Arrange.
	const product = createProduct();
	// Act.
	const price = calculateMarkdownPrice(
		product,
		{ ...settings, outletpro_auto_markdown: true },
		2
	);
	// Assert.
	expect( price ).toBeNull();
} );

test( 'uses the last Day 1 percentage', () => {
	// Arrange.
	const product = createProduct( { regular_price: '20' } );
	// Act.
	const price = calculateMarkdownPrice(
		product,
		{
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [
				[ 1, 60 ],
				[ 15, 40 ],
				[ 1, 20 ],
			],
		},
		2
	);
	// Assert.
	expect( price?.sale ).toBe( 16 );
} );

test( 'preserves the configured ladder order', () => {
	// Arrange.
	const product = createProduct();
	const ladder: [ number, number ][] = [
		[ 45, 60 ],
		[ 1, 20 ],
		[ 15, 40 ],
	];
	// Act.
	calculateMarkdownPrice(
		product,
		{
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: ladder,
		},
		2
	);
	// Assert.
	expect( ladder ).toEqual( [
		[ 45, 60 ],
		[ 1, 20 ],
		[ 15, 40 ],
	] );
} );

test.each( [ 0, 101, 30.5 ] )(
	'ignores invalid percentages on later days: %s',
	( markdown ) => {
		// Arrange.
		const product = createProduct( { regular_price: '20' } );
		// Act.
		const price = calculateMarkdownPrice(
			product,
			{
				outletpro_auto_markdown: true,
				outletpro_automarkdown_ladder: [
					[ 1, 20 ],
					[ 15, markdown ],
				],
			},
			2
		);
		// Assert.
		expect( price?.sale ).toBe( 16 );
	}
);

test.each( [
	[ '19.99', [ 30, 50, 70 ], 2, 19.99, 13.99 ],
	[ '19.99', [ 30 ], 0, 20, 14 ],
	[ '2.991', [ 30 ], 2, 2.99, 1.99 ],
	[ '1080.01', [ 30 ], 0, 1080, 750 ],
	[ '2.9900', [ 30 ], 2, 2.99, 1.99 ],
	[ '199500e-5', [ 30 ], 3, 1.995, 1.395 ],
	[ '+1.95', [ 30 ], 2, 1.95, 1.35 ],
	[ '19.955', [ 30 ], 2, 19.96, 13.97 ],
	[ '19.9500', [ 30 ], 2, 19.95, 13.95 ],
	[ '19.95', [ 30 ], 3, 19.95, 13.965 ],
	[ '4.99', [ 30 ], 3, 4.99, 3.493 ],
	[ '9.995', [ 30 ], 2, 10, 7 ],
	[ '0.004', [ 30 ], 2, 0, 0 ],
	[ '0.005', [ 30 ], 2, 0.01, 0 ],
] )(
	'normalizes %s before calculating markdowns %j with %i decimals',
	( regularPrice, levels, precision, regular, sale ) => {
		// Arrange.
		const product = createProduct( { regular_price: regularPrice } );
		// Act.
		const price = calculateMarkdownPrice(
			product,
			{
				outletpro_auto_markdown: true,
				outletpro_automarkdown_ladder: levels.map(
					( amount, index ) => [ 1 + index * 14, amount ]
				),
			},
			precision
		);
		// Assert.
		expect( price ).toEqual( { regular, sale } );
		expect( product.regular_price ).toBe( regularPrice );
	}
);

test.each( [ '140.50', '140.65', '0', '' ] )(
	'preserves a lower or equal active sale price of %s',
	( salePrice ) => {
		// Arrange.
		const product = createProduct( {
			regular_price: '200.95',
			sale_price: salePrice,
			on_sale: true,
		} );
		// Act.
		const price = calculateMarkdownPrice(
			product,
			{
				outletpro_auto_markdown: true,
				outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
			},
			2
		);
		// Assert.
		expect( price ).toBeNull();
	}
);

test.each( [
	{ sale_price: '180', on_sale: true },
	{ sale_price: '100', on_sale: false },
] )( 'replaces higher active or scheduled sale prices %j', ( edits ) => {
	// Arrange.
	const product = createProduct( { regular_price: '200.95', ...edits } );
	// Act.
	const price = calculateMarkdownPrice(
		product,
		{
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
		},
		2
	);
	// Assert.
	expect( price?.sale ).toBe( 140.65 );
} );

test.each( [
	{ product: { type: 'variable' }, enabled: true, levels: [ 30 ] },
	{
		product: { outletpro: { is_outlet: true } },
		enabled: true,
		levels: [ 30 ],
	},
	{ product: { regular_price: '' }, enabled: true, levels: [ 30 ] },
	{ product: { regular_price: '0' }, enabled: true, levels: [ 30 ] },
	{ product: { regular_price: '-10' }, enabled: true, levels: [ 30 ] },
	{ product: {}, enabled: false, levels: [ 30 ] },
	{ product: {}, enabled: true, levels: [] },
] )(
	'returns no markdown price for ineligible products %j',
	( { product, enabled, levels } ) => {
		// Arrange.
		const item = createProduct( product );
		// Act.
		const price = calculateMarkdownPrice(
			item,
			{
				outletpro_auto_markdown: enabled,
				outletpro_automarkdown_ladder: levels.map(
					( amount, index ) => [ 1 + index * 14, amount ]
				),
			},
			2
		);
		// Assert.
		expect( price ).toBeNull();
	}
);

test.each( [ [ 0 ], [ 101 ], [ 30.5 ] ] )(
	'rejects invalid Day 1 markdowns %j',
	( level ) => {
		// Arrange.
		const product = createProduct();
		// Act and assert.
		expect( () =>
			calculateMarkdownPrice(
				product,
				{
					outletpro_auto_markdown: true,
					outletpro_automarkdown_ladder: [ [ 1, level ] ],
				},
				2
			)
		).toThrow();
	}
);

test.each( [ '10garbage', 'Infinity' ] )(
	'rejects invalid regular price %s',
	( regularPrice ) => {
		// Arrange.
		const product = createProduct( { regular_price: regularPrice } );
		// Act and assert.
		expect( () =>
			calculateMarkdownPrice(
				product,
				{
					outletpro_auto_markdown: true,
					outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
				},
				2
			)
		).toThrow( 'Product regular price is invalid.' );
	}
);

test.each( [
	[ 1250.5, '£', '%1$s%2$s', ',', '.', 2, '£1,250.50' ],
	[ 1250.5, '€', '%2$s\u00a0%1$s', '.', ',', 2, '1.250,50\u00a0€' ],
	[ 1250.5, '¥', '%1$s%2$s', ',', '.', 0, '¥1,251' ],
	[ 19.955, '£', '%1$s%2$s', ',', '.', 2, '£19.96' ],
	[ 9.995, '£', '%1$s%2$s', ',', '.', 2, '£10.00' ],
	[ 1.005, '£', '%1$s%2$s', ',', '.', 2, '£1.01' ],
	[ 19.954, '£', '%1$s%2$s', ',', '.', 2, '£19.95' ],
	[ 1.0005, '£', '%1$s%2$s', ',', '.', 3, '£1.001' ],
] )(
	'formats product price %s in %s',
	(
		amount,
		symbol,
		priceFormat,
		thousandSeparator,
		decimalSeparator,
		precision,
		expected
	) => {
		// Arrange.
		const currency = {
			symbol,
			priceFormat,
			thousandSeparator,
			decimalSeparator,
			precision,
		};
		// Act.
		const formatted = formatProductPrice( amount, currency );
		// Assert.
		expect( formatted ).toBe( expected );
	}
);
