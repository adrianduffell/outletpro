/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import type { MarkdownSettings } from '../markdown-price';
import formatEnteredPrices from '../price-display';
import { currency } from '../../test-utils';

function variation( regular: string, sale = '', onSale = false ) {
	return { regular_price: regular, sale_price: sale, on_sale: onSale };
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
	const price = formatEnteredPrices( records, settings );
	// Assert.
	expect( price ).toEqual( { regular, sale } );
} );

test.each( [ '10garbage', 'Infinity' ] )(
	'rejects invalid entered price %s',
	( value ) => {
		// Arrange.
		const records = [ variation( value ) ];
		// Act and assert.
		expect( () => formatEnteredPrices( records, currency ) ).toThrow(
			'Product price is invalid.'
		);
	}
);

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
	const settings: MarkdownSettings = {
		outletpro_auto_markdown: true,
		outletpro_automarkdown_ladder: [
			[ 15, 50 ],
			[ 1, 30 ],
		],
	};
	// Act.
	const price = formatEnteredPrices( records, currency, settings );
	// Assert.
	expect( price ).toEqual( { regular, sale } );
} );
