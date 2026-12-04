/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import prepareProductPrice from '../prepare-product-price';

const currency = {
	symbol: '$',
	priceFormat: '%1$s%2$s',
	precision: 2,
	decimalSeparator: '.',
	thousandSeparator: ',',
};
const product = {
	variations: [],
	outletpro: { is_outlet: false },
	canEdit: true,
};
const settings = {
	outletpro_auto_markdown: true,
	outletpro_markdown_levels: [ 50, 25 ],
};

test( 'prepares an automatic preview and selection without changing saved records', () => {
	// Arrange.
	const records = [
		{ id: 1, regular_price: '120', sale_price: '', on_sale: false },
	];
	// Act.
	const result = prepareProductPrice( {
		product,
		records,
		isOutlet: true,
		settings,
		currency,
	} );
	// Assert.
	expect( result.price ).toEqual( { regular: '$120.00', sale: '$90.00' } );
	expect( result.selected ).toBe( 25 );
	expect( result.options.map( ( option ) => option.percentage ) ).toEqual( [
		25, 50,
	] );
	expect( records[ 0 ].sale_price ).toBe( '' );
} );

test.each( [
	{ optionLevels: [ 90, 50, 25 ], expected: [ 25, 50, 90 ], selected: 25 },
	{ optionLevels: [ 70, 40 ], expected: [ 40, 70 ], selected: undefined },
	{ optionLevels: [], expected: [], selected: undefined },
] )(
	'uses draft option levels without changing the saved automatic preview %j',
	( { optionLevels, expected, selected } ) => {
		// Arrange.
		const records = [
			{ id: 1, regular_price: '120', sale_price: '', on_sale: false },
		];
		// Act.
		const result = prepareProductPrice( {
			product,
			records,
			isOutlet: true,
			settings,
			optionLevels,
			currency,
		} );
		// Assert.
		expect( result.options.map( ( option ) => option.percentage ) ).toEqual(
			expected
		);
		expect( result.price ).toEqual( {
			regular: '$120.00',
			sale: '$90.00',
		} );
		expect( result.selected ).toBe( selected );
		expect( settings.outletpro_markdown_levels ).toEqual( [ 50, 25 ] );
		expect( records[ 0 ].sale_price ).toBe( '' );
	}
);

test.each( [
	{ optionLevels: [ 25, 90 ] },
	{ optionLevels: [ 40, 70 ] },
	{ optionLevels: [] },
] )(
	'preserves staged prices while deriving selection from draft levels %j',
	( { optionLevels } ) => {
		// Arrange.
		const records = [
			{ id: 1, regular_price: '120', sale_price: '60', on_sale: true },
		];
		const pending = [ { id: 1, sale_price: '90.00' } ];
		// Act.
		const result = prepareProductPrice( {
			product,
			records,
			pending,
			isOutlet: true,
			settings,
			optionLevels,
			currency,
		} );
		// Assert.
		expect( result.price ).toEqual( {
			regular: '$120.00',
			sale: '$90.00',
		} );
		expect( result.selected ).toBe(
			optionLevels.includes( 25 ) ? 25 : undefined
		);
		expect( pending ).toEqual( [ { id: 1, sale_price: '90.00' } ] );
		expect( records[ 0 ].sale_price ).toBe( '60' );
	}
);

test( 'prepares pending prices for all variations while displaying only published prices', () => {
	// Arrange.
	const records = [
		{
			id: 1,
			regular_price: '120',
			sale_price: '60',
			on_sale: true,
			status: 'publish',
		},
		{
			id: 2,
			regular_price: '200',
			sale_price: '100',
			on_sale: true,
			status: 'private',
		},
	];
	const pending = [
		{ id: 1, sale_price: '90.00' },
		{ id: 2, sale_price: '150.00' },
	];
	// Act.
	const result = prepareProductPrice( {
		product: { ...product, variations: [ 1, 2 ] },
		records,
		pending,
		isOutlet: true,
		settings,
		currency,
	} );
	// Assert.
	expect( result.price ).toEqual( { regular: '$120.00', sale: '$90.00' } );
	expect( result.options[ 0 ].price ).toBe( '$90.00–$150.00' );
	expect( result.selected ).toBe( 25 );
	expect( records[ 0 ].sale_price ).toBe( '60' );
	expect( pending ).toEqual( [
		{ id: 1, sale_price: '90.00' },
		{ id: 2, sale_price: '150.00' },
	] );
} );

test.each( [ true, '1' ] )(
	'respects the auto-markdown opt out %s',
	( value ) => {
		// Arrange.
		const records = [
			{ id: 1, regular_price: '120', sale_price: '', on_sale: false },
		];
		// Act.
		const result = prepareProductPrice( {
			product,
			records,
			isOutlet: true,
			settings,
			currency,
			metaData: [ { key: '_outletpro_disable_auto_markdown', value } ],
		} );
		// Assert.
		expect( result.price ).toEqual( { regular: '$120.00', sale: null } );
		expect( result.selected ).toBeUndefined();
		expect( result.options ).toHaveLength( 2 );
	}
);

test( 'preserves a deeper active sale and the saved variable range presentation', () => {
	// Arrange.
	const records = [
		{ id: 1, regular_price: '120', sale_price: '20', on_sale: true },
		{ id: 2, regular_price: '200', sale_price: '30', on_sale: true },
	];
	// Act.
	const result = prepareProductPrice( {
		product: { ...product, variations: [ 1, 2 ] },
		records,
		isOutlet: true,
		settings,
		currency,
	} );
	// Assert.
	expect( result.price ).toEqual( { regular: '$20.00–$30.00', sale: null } );
	expect( result.selected ).toBeUndefined();
} );

test( 'keeps draft simple-product prices visible and non-outlet products read only', () => {
	// Arrange.
	const records = [
		{
			id: 1,
			regular_price: '120',
			sale_price: '',
			on_sale: false,
			status: 'draft',
		},
	];
	// Act.
	const result = prepareProductPrice( {
		product,
		records,
		isOutlet: false,
		settings,
		currency,
	} );
	// Assert.
	expect( result.price ).toEqual( { regular: '$120.00', sale: null } );
	expect( result.options ).toEqual( [] );
} );

test( 'returns the unloaded state and fails fast on malformed prices', () => {
	// Arrange and act.
	const result = prepareProductPrice( {
		product,
		records: null,
		isOutlet: true,
		currency,
	} );
	// Assert.
	expect( result ).toEqual( {
		price: null,
		options: [],
		resetPrices: [],
		selected: undefined,
	} );
	expect( () =>
		prepareProductPrice( {
			product,
			records: [
				{
					id: 1,
					regular_price: 'corrupt',
					sale_price: '',
					on_sale: false,
				},
			],
			isOutlet: true,
			currency,
		} )
	).toThrow();
} );

test.each( [ false, true ] )(
	'prepares a reset of a simple product with saved outlet membership %s',
	( isSavedMember ) => {
		// Arrange.
		const records = [
			{ id: 1, regular_price: '120', sale_price: '60', on_sale: true },
		];
		const pending = [ { id: 1, sale_price: '' } ];
		// Act.
		const result = prepareProductPrice( {
			product: { ...product, outletpro: { is_outlet: isSavedMember } },
			records,
			pending,
			isOutlet: true,
			settings,
			currency,
		} );
		// Assert.
		expect( result.price ).toEqual( { regular: '$120.00', sale: null } );
		expect( result.selected ).toBeUndefined();
		expect( result.resetPrices ).toEqual( pending );
		expect( records[ 0 ] ).toEqual( {
			id: 1,
			regular_price: '120',
			sale_price: '60',
			on_sale: true,
		} );
	}
);

test( 'prepares resets for all variations while displaying only published regular prices', () => {
	// Arrange.
	const records = [
		{
			id: 1,
			regular_price: '120',
			sale_price: '60',
			on_sale: true,
			status: 'publish',
		},
		{
			id: 2,
			regular_price: '200',
			sale_price: '100',
			on_sale: true,
			status: 'private',
		},
		{
			id: 3,
			regular_price: '',
			sale_price: '',
			on_sale: false,
			status: 'private',
		},
	];
	const pending = records.map( ( record ) => ( {
		id: record.id,
		sale_price: '',
	} ) );
	// Act.
	const result = prepareProductPrice( {
		product: { ...product, variations: [ 1, 2, 3 ] },
		records,
		pending,
		isOutlet: true,
		settings,
		currency,
	} );
	// Assert.
	expect( result.price ).toEqual( { regular: '$120.00', sale: null } );
	expect( result.selected ).toBeUndefined();
	expect( result.resetPrices ).toEqual( pending );
} );
