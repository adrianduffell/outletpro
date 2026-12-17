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
	[ [ variation( '1.005' ) ], '£1.01', null ],
	[ [ variation( '2.704999999999999' ) ], '£2.70', null ],
	[ [ variation( '10', '5', true ) ], '£10.00', '£5.00' ],
	[ [ variation( '10', '5' ) ], '£10.00', null ],
	[ [ variation( '0' ) ], '£0.00', null ],
	[ [ variation( '10', '', true ) ], '£10.00', '£0.00' ],
	[ [ variation( '10' ), variation( '20' ) ], '£10.00–£20.00', null ],
	[ [ variation( '10' ), variation( '2.50' ) ], '£2.50–£10.00', null ],
	[ [ variation( '1.005' ), variation( '1.004' ) ], '£1.00–£1.01', null ],
	[ [ variation( '10.001' ), variation( '10.002' ) ], '£10.00', null ],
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
	[
		[ variation( '10', '7.0', true ), variation( '10.00', '7.00', true ) ],
		'£10.00',
		'£7.00',
	],
	[
		[ variation( '10.001', '7', true ), variation( '10.002', '7', true ) ],
		'£7.00',
		null,
	],
	[
		[ variation( '10', '7.001', true ), variation( '10', '7.002', true ) ],
		'£7.00',
		null,
	],
	[
		[ variation( '90071992547409.91' ), variation( '90071992547409.90' ) ],
		'£90,071,992,547,409.90–£90,071,992,547,409.91',
		null,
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

test( 'rejects a variation range outside safe currency units', () => {
	// Arrange.
	const records = [ variation( '10' ), variation( '9007199254740991' ) ];
	// Act.
	const format = () => formatEnteredPrices( records, currency );
	// Assert.
	expect( format ).toThrow( 'Product price exceeds the safe integer range.' );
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

test.each( [
	{ stored: '19.99', precision: 0, regular: '£20', sale: '£14' },
	{ stored: '2.991', precision: 2, regular: '£2.99', sale: '£1.99' },
	{ stored: '1080.01', precision: 0, regular: '£1,080', sale: '£750' },
	{ stored: '2.9900', precision: 2, regular: '£2.99', sale: '£1.99' },
	{ stored: '199500e-5', precision: 3, regular: '£1.995', sale: '£1.395' },
	{ stored: '+1.95', precision: 2, regular: '£1.95', sale: '£1.35' },
	{ stored: '19.9500', precision: 2, regular: '£19.95', sale: '£13.95' },
	{ stored: '19.95', precision: 3, regular: '£19.950', sale: '£13.965' },
	{ stored: '4.99', precision: 3, regular: '£4.990', sale: '£3.493' },
	{ stored: '9.995', precision: 2, regular: '£10.00', sale: '£7.00' },
] )(
	'normalizes $stored to currency precision $precision before markdown',
	( { stored, precision, regular, sale } ) => {
		// Arrange.
		const records = [ variation( stored ) ];
		const displayCurrency = { ...currency, precision };
		const settings: MarkdownSettings = {
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
		};
		// Act.
		const price = formatEnteredPrices( records, displayCurrency, settings );
		// Assert.
		expect( price ).toEqual( { regular, sale } );
	}
);

test( 'replaces a higher active sale with the automatic markdown', () => {
	// Arrange.
	const records = [ variation( '200.95', '180', true ) ];
	const settings: MarkdownSettings = {
		outletpro_auto_markdown: true,
		outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
	};
	// Act.
	const price = formatEnteredPrices( records, currency, settings );
	// Assert.
	expect( price ).toEqual( { regular: '£200.95', sale: '£140.65' } );
} );

test( 'preserves an equal active sale when displaying a range', () => {
	// Arrange.
	const records = [
		variation( '200.95', '140.65', true ),
		variation( '10', '5', true ),
	];
	const settings: MarkdownSettings = {
		outletpro_auto_markdown: true,
		outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
	};
	// Act.
	const price = formatEnteredPrices( records, currency, settings );
	// Assert.
	expect( price ).toEqual( { regular: '£5.00–£140.65', sale: null } );
} );

test( 'skips automatic markdowns for negative regular prices', () => {
	// Arrange.
	const records = [ variation( '-10' ) ];
	const settings: MarkdownSettings = {
		outletpro_auto_markdown: true,
		outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
	};
	// Act.
	const price = formatEnteredPrices( records, currency, settings );
	// Assert.
	expect( price ).toEqual( { regular: '£-10.00', sale: null } );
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
] )( 'leaves prices unchanged without a Day 1 step: %j', ( settings ) => {
	// Arrange.
	const records = [ variation( '20' ) ];
	// Act.
	const price = formatEnteredPrices( records, currency, {
		...settings,
		outletpro_auto_markdown: true,
	} );
	// Assert.
	expect( price ).toEqual( { regular: '£20.00', sale: null } );
} );

test.each< { ladder: [ number, number ][] } >( [
	{
		ladder: [
			[ 45, 60 ],
			[ 1, 20 ],
			[ 15, 40 ],
		],
	},
	{
		ladder: [
			[ 1, 60 ],
			[ 15, 40 ],
			[ 1, 20 ],
		],
	},
] )( 'uses the last Day 1 percentage in $ladder', ( { ladder } ) => {
	// Arrange.
	const records = [ variation( '20' ) ];
	// Act.
	const price = formatEnteredPrices( records, currency, {
		outletpro_auto_markdown: true,
		outletpro_automarkdown_ladder: ladder,
		outletpro_markdown_levels: [ 60, 40 ],
	} );
	// Assert.
	expect( price ).toEqual( { regular: '£20.00', sale: '£16.00' } );
} );

test( 'preserves the configured ladder order', () => {
	// Arrange.
	const ladder: [ number, number ][] = [
		[ 45, 60 ],
		[ 1, 20 ],
		[ 15, 40 ],
	];
	// Act.
	formatEnteredPrices( [ variation( '10' ) ], currency, {
		outletpro_auto_markdown: true,
		outletpro_automarkdown_ladder: ladder,
	} );
	// Assert.
	expect( ladder ).toEqual( [
		[ 45, 60 ],
		[ 1, 20 ],
		[ 15, 40 ],
	] );
} );

test.each( [ 0, 101, 30.5 ] )(
	'ignores an invalid percentage on a later day: %s',
	( markdown ) => {
		// Arrange.
		const records = [ variation( '20' ) ];
		// Act.
		const price = formatEnteredPrices( records, currency, {
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [
				[ 1, 20 ],
				[ 15, markdown ],
			],
		} );
		// Assert.
		expect( price.sale ).toBe( '£16.00' );
	}
);

test( 'compares automatic prices exactly across stored precisions', () => {
	// Arrange.
	const records = [
		variation( '9000000000000.06', '8910000000000.051', true ),
		variation( '10', '5', true ),
	];
	// Act.
	const price = formatEnteredPrices( records, currency, {
		outletpro_auto_markdown: true,
		outletpro_automarkdown_ladder: [ [ 1, 1 ] ],
	} );
	// Assert.
	expect( price.sale ).not.toBeNull();
} );

test.each( [
	{ stored: '90071992547409.90', precision: 2 },
	{ stored: '90071992547409.91', precision: 2 },
	{ stored: '9007.199254740990', precision: 12 },
	{ stored: '9007.199254740991', precision: 12 },
] )(
	'applies a markdown to safe-range price $stored at precision $precision',
	( { stored, precision } ) => {
		// Arrange.
		const records = [ variation( stored ) ];
		const displayCurrency = { ...currency, precision };
		const settings: MarkdownSettings = {
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
		};
		// Act.
		const price = formatEnteredPrices( records, displayCurrency, settings );
		// Assert.
		expect( price.sale ).not.toBeNull();
	}
);

test.each( [
	{ stored: '90071992547409.92', precision: 2 },
	{ stored: '9007.199254740992', precision: 12 },
] )(
	'rejects out-of-range price $stored at precision $precision',
	( { stored, precision } ) => {
		// Arrange.
		const records = [ variation( stored ) ];
		const displayCurrency = { ...currency, precision };
		const settings: MarkdownSettings = {
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
		};
		// Act and assert.
		expect( () =>
			formatEnteredPrices( records, displayCurrency, settings )
		).toThrow( 'Product price exceeds the safe integer range.' );
	}
);
