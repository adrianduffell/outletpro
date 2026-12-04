/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { getProductPricing } from '../price-display';
import { currency } from '../../test-utils';

function variation( regular: string, sale = '', onSale = false ) {
	return { regular_price: regular, sale_price: sale, on_sale: onSale };
}

function formatPrices( ...args: Parameters< typeof getProductPricing > ) {
	const { display } = getProductPricing( ...args );
	return display.status === 'ready'
		? { regular: display.regular, sale: display.sale }
		: null;
}

test.each< [ ReturnType< typeof variation >[], string, string | null ] >( [
	[ [ variation( '19.955' ) ], '£19.96', null ],
	[ [ variation( '10', '5', true ) ], '£10.00', '£5.00' ],
	[ [ variation( '10', '5' ) ], '£10.00', null ],
	[ [ variation( '0' ) ], '£0.00', null ],
	[ [ variation( '10', '', true ) ], '£10.00', '£0.00' ],
	[ [ variation( '10' ), variation( '20' ) ], '£10.00–£20.00', null ],
	[
		[ variation( '10', '2', true ), variation( '20', '3', true ) ],
		'£2.00–£3.00',
		null,
	],
	[
		[ variation( '10', '7', true ), variation( '10', '7', true ) ],
		'£10.00',
		'£7.00',
	],
	[ [ variation( '' ), variation( '20' ) ], '£20.00', null ],
	[ [], '', null ],
] )( 'formats entered prices %j', ( records, regular, sale ) => {
	// Arrange.
	const settings = { ...currency };
	// Act.
	const price = formatPrices( records, settings );
	// Assert.
	expect( price ).toEqual( { regular, sale } );
} );

test.each( [
	[
		[ variation( '19.99' ), variation( '20.95' ) ],
		'£19.99–£20.95',
		'£13.99–£14.65',
	],
	[
		[ variation( '20', '5', true ), variation( '10' ) ],
		'£10.00–£20.00',
		'£5.00–£7.00',
	],
	[
		[ variation( '10', '1' ), variation( '20' ) ],
		'£10.00–£20.00',
		'£7.00–£14.00',
	],
	[ [ variation( '0' ), variation( '20' ) ], '£0.00–£20.00', '£0.00–£14.00' ],
	[
		[ variation( '10', '2', true ), variation( '20', '3', true ) ],
		'£2.00–£3.00',
		null,
	],
] )( 'previews the variation range %j', ( records, regular, sale ) => {
	// Arrange.
	const settings = {
		outletpro_auto_markdown: true,
		outletpro_markdown_levels: [ 50, 30 ],
	};
	// Act.
	const price = formatPrices( records, currency, settings );
	// Assert.
	expect( price ).toEqual( { regular, sale } );
} );

test.each( [
	[ '', 0 ],
	[ '5.000', 50 ],
	[ '4.99', null ],
] )( 'matches the current sale %s', ( sale, level ) => {
	// Arrange / Act.
	const result = getProductPricing(
		[ variation( '10', sale ) ],
		currency,
		undefined,
		[ 30, 50 ]
	);
	// Assert.
	expect( result.selected?.level ).toBe( level );
} );

test( 'builds usable ordered choices without mutating levels and selects the first price match', () => {
	// Arrange.
	const levels = [ 32, 31, 100, 31 ];
	// Act.
	const result = getProductPricing(
		[ variation( '0.10', '0.06' ) ],
		currency,
		undefined,
		levels
	);
	const tiny = getProductPricing(
		[ variation( '0.01' ) ],
		currency,
		undefined,
		[ 30 ]
	);
	// Assert.
	expect( result.options.map( ( option ) => option.level ) ).toEqual( [
		0, 31, 32,
	] );
	expect( result.selected?.level ).toBe( 31 );
	expect( levels ).toEqual( [ 32, 31, 100, 31 ] );
	expect( tiny.options ).toEqual( [ { level: 0, price: '' } ] );
} );
