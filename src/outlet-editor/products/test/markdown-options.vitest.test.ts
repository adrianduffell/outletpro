/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import {
	getEffectivePrices,
	getMarkdownOptions,
	getSelectedMarkdown,
} from '../markdown-options';

const currency = {
	symbol: '$',
	priceFormat: '%1$s%2$s',
	precision: 2,
	decimalSeparator: '.',
	thousandSeparator: ',',
};

test( 'builds sorted options with individual sale prices and savings ranges without changing input', () => {
	// Arrange.
	const records = [
		{ id: 1, regular_price: '120', sale_price: '1', on_sale: true },
		{ id: 2, regular_price: '200', sale_price: '', on_sale: false },
		{ id: 3, regular_price: '', sale_price: '', on_sale: false },
		{ id: 4, regular_price: '0', sale_price: '', on_sale: false },
	];
	const levels = [ 50, 25 ];
	// Act.
	const options = getMarkdownOptions( records, levels, currency );
	// Assert.
	expect( options[ 0 ] ).toEqual( {
		percentage: 25,
		price: '$90.00–$150.00',
		savings: '$30.00–$50.00',
		prices: [
			{ id: 1, sale_price: '90.00' },
			{ id: 2, sale_price: '150.00' },
		],
	} );
	expect( options[ 1 ].percentage ).toBe( 50 );
	expect( levels ).toEqual( [ 50, 25 ] );
	expect( records[ 0 ].sale_price ).toBe( '1' );
} );

test( 'derives selection by matching every price and resolves charm rounding ties in ascending order', () => {
	// Arrange.
	const records = [
		{ id: 1, regular_price: '10', sale_price: '6.50', on_sale: true },
	];
	const options = getMarkdownOptions( records, [ 35, 33 ], currency );
	// Act and assert.
	expect( getSelectedMarkdown( options, records ) ).toBe( 33 );
	expect(
		getSelectedMarkdown( options, [ { ...records[ 0 ], on_sale: false } ] )
	).toBeUndefined();
	expect(
		getSelectedMarkdown( options, [
			{ ...records[ 0 ], sale_price: '6.49' },
		] )
	).toBeUndefined();
} );

test( 'does not select an option when only the range endpoints match', () => {
	// Arrange.
	const records = [ 10, 20, 30 ].map( ( price, index ) => ( {
		id: index + 1,
		regular_price: price.toString(),
		sale_price: '',
		on_sale: false,
	} ) );
	const options = getMarkdownOptions( records, [ 50 ], currency );
	const effective = getEffectivePrices(
		records,
		options[ 0 ].prices,
		undefined,
		2
	);
	// Act.
	effective[ 1 ].sale_price = '9.00';
	// Assert.
	expect( getSelectedMarkdown( options, effective ) ).toBeUndefined();
} );

test( 'gives pending prices precedence over automatic markdowns without mutating saved prices', () => {
	// Arrange.
	const records = [
		{ id: 1, regular_price: '120', sale_price: '60', on_sale: true },
	];
	const settings = {
		outletpro_auto_markdown: true,
		outletpro_markdown_levels: [ 50 ],
	};
	// Act.
	const effective = getEffectivePrices(
		records,
		[ { id: 1, sale_price: '90.00' } ],
		settings,
		2
	);
	// Assert.
	expect( effective[ 0 ].sale_price ).toBe( '90.00' );
	expect( records[ 0 ].sale_price ).toBe( '60' );
	expect(
		getEffectivePrices( records, undefined, settings, 2 )[ 0 ].sale_price
	).toBe( '60' );
	expect( getEffectivePrices( records, undefined, undefined, 2 ) ).toEqual(
		records
	);
} );

test( 'matches an active zero sale and returns no options for unpriced records', () => {
	// Arrange.
	const record = {
		id: 1,
		regular_price: '120',
		sale_price: '',
		on_sale: true,
	};
	// Act.
	const options = getMarkdownOptions( [ record ], [ 100 ], currency );
	// Assert.
	expect( getSelectedMarkdown( options, [ record ] ) ).toBe( 100 );
	expect(
		getMarkdownOptions(
			[ { ...record, regular_price: '' } ],
			[ 25 ],
			currency
		)
	).toEqual( [] );
	expect( () =>
		getMarkdownOptions(
			[ { ...record, regular_price: 'corrupt' } ],
			[ 25 ],
			currency
		)
	).toThrow( 'Product regular price is invalid.' );
} );

test.each( [
	{ sale_price: '', on_sale: false, selected: undefined },
	{ sale_price: '0.00', on_sale: true, selected: 100 },
] )( 'distinguishes a pending reset from a zero sale %j', ( pending ) => {
	// Arrange.
	const records = [
		{ id: 1, regular_price: '120', sale_price: '60', on_sale: true },
	];
	const settings = {
		outletpro_auto_markdown: true,
		outletpro_markdown_levels: [ 50, 100 ],
	};
	const options = getMarkdownOptions( records, [ 50, 100 ], currency );
	// Act.
	const effective = getEffectivePrices(
		records,
		[ { id: 1, sale_price: pending.sale_price } ],
		settings,
		2
	);
	// Assert.
	expect( effective[ 0 ] ).toEqual( {
		...records[ 0 ],
		sale_price: pending.sale_price,
		on_sale: pending.on_sale,
	} );
	expect( getSelectedMarkdown( options, effective ) ).toBe(
		pending.selected
	);
	expect( records[ 0 ].sale_price ).toBe( '60' );
} );
