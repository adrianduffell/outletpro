/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { getMarkdownPrice } from '../markdown';
import { parsePriceString } from '../parse-price-string';
import { priceMinorUnitsToString } from '../price-minor-units-to-string';
import type { PriceMinorUnits } from '../types';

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
		expected,
	};
} );

test.each( charmPricingCases )(
	'matches shared pricing for $regularPrice at $markdown% with $precision decimals',
	( { regularPrice, markdown, precision, expected } ) => {
		// Arrange.
		const price = parsePriceString( regularPrice, precision );
		// Act.
		const sale = getMarkdownPrice( price, markdown, precision );
		// Assert.
		expect( priceMinorUnitsToString( sale ) ).toBe( expected );
	}
);

test.each( [ 0, 1, 2, 3, 4, 20 ] )(
	'retains a decimal count of %i',
	( decimals ) => {
		// Arrange.
		const regularPrice: PriceMinorUnits = { minorUnits: 1245, decimals };
		// Act.
		const sale = getMarkdownPrice( regularPrice, 25, decimals );
		// Assert.
		expect( sale ).toEqual( { minorUnits: 933, decimals } );
	}
);

test( 'rejects a zero markdown price', () => {
	// Arrange.
	const regularPrice = parsePriceString( '0.00', 2 );
	// Act.
	const calculate = () => getMarkdownPrice( regularPrice, 30, 2 );
	// Assert.
	expect( calculate ).toThrow();
} );

test.each( [
	[ '1', 0, 30 ],
	[ '95', 0, 99 ],
	[ '0.1', 1, 1 ],
	[ '0.01', 2, 30 ],
	[ '0.10', 2, 99 ],
	[ '0.001', 3, 30 ],
	[ '0.0001', 4, 30 ],
] )(
	'rejects a markdown that would make the price free',
	( regular, decimals, markdown ) => {
		// Arrange.
		const price = parsePriceString( regular, decimals );
		// Act.
		const calculate = () => getMarkdownPrice( price, markdown, decimals );
		// Assert.
		expect( calculate ).toThrow();
	}
);

test.each( [
	{ minorUnits: 9007199254740991, decimals: 2, expected: 6305039478318693 },
	{ minorUnits: 9007199254740899, decimals: 2, expected: 6305039478318629 },
	{ minorUnits: 9007199254740895, decimals: 2, expected: 6305039478318625 },
	{ minorUnits: 9007199254740900, decimals: 2, expected: 6305039478318600 },
	{ minorUnits: 9007199254740990, decimals: 0, expected: 6305039478318690 },
] )( 'calculates exact sale units near the safe limit %j', ( example ) => {
	// Arrange.
	const { minorUnits, decimals, expected } = example;
	const regularPrice: PriceMinorUnits = { minorUnits, decimals };
	// Act.
	const sale = getMarkdownPrice( regularPrice, 30, decimals );
	// Assert.
	expect( sale ).toEqual( { minorUnits: expected, decimals } );
} );

test( 'preserves its input price', () => {
	// Arrange.
	const regularPrice = Object.freeze( { minorUnits: 1999, decimals: 2 } );
	// Act.
	getMarkdownPrice( regularPrice, 30, 2 );
	// Assert.
	expect( regularPrice ).toEqual( { minorUnits: 1999, decimals: 2 } );
} );

test.each( [
	1.5,
	NaN,
	Infinity,
	-Infinity,
	Number.MAX_SAFE_INTEGER + 1,
	Number.MIN_SAFE_INTEGER - 1,
] )( 'rejects invalid regular minor units %s', ( minorUnits ) => {
	// Arrange.
	const regularPrice: PriceMinorUnits = { minorUnits, decimals: 2 };
	// Act.
	const calculate = () => getMarkdownPrice( regularPrice, 30, 2 );
	// Assert.
	expect( calculate ).toThrow( 'Price minor units must be a safe integer.' );
} );

test( 'rejects a negative regular price', () => {
	// Arrange.
	const regularPrice = parsePriceString( '-1.00', 2 );
	// Act.
	const calculate = () => getMarkdownPrice( regularPrice, 30, 2 );
	// Assert.
	expect( calculate ).toThrow( 'Regular price must not be negative.' );
} );

test.each( [ 1.5, NaN, Infinity, -Infinity ] )(
	'rejects a non-integer decimal count %s',
	( decimals ) => {
		// Arrange.
		const regularPrice: PriceMinorUnits = { minorUnits: 1200, decimals };
		// Act.
		const calculate = () => getMarkdownPrice( regularPrice, 30, 2 );
		// Assert.
		expect( calculate ).toThrow( 'Currency precision must be an integer.' );
	}
);

test.each( [
	{ decimals: -1, error: 'Currency precision is below the allowed range.' },
	{ decimals: 21, error: 'Currency precision exceeds the allowed range.' },
] )( 'rejects a decimal count outside the allowed range %j', ( example ) => {
	// Arrange.
	const { decimals, error } = example;
	const regularPrice: PriceMinorUnits = { minorUnits: 1200, decimals };
	// Act.
	const calculate = () => getMarkdownPrice( regularPrice, 30, 2 );
	// Assert.
	expect( calculate ).toThrow( error );
} );

test.each( [ 30.5, NaN, Infinity, -Infinity ] )(
	'rejects a non-integer markdown %s',
	( markdown ) => {
		// Arrange.
		const regularPrice = parsePriceString( '12.00', 2 );
		// Act.
		const calculate = () => getMarkdownPrice( regularPrice, markdown, 2 );
		// Assert.
		expect( calculate ).toThrow( 'Markdown level must be an integer.' );
	}
);

test.each( [
	{ markdown: 0, error: 'Markdown level is below the allowed range.' },
	{ markdown: 101, error: 'Markdown level exceeds the allowed range.' },
] )( 'rejects a markdown outside the allowed range %j', ( example ) => {
	// Arrange.
	const { markdown, error } = example;
	const regularPrice = parsePriceString( '12.00', 2 );
	// Act.
	const calculate = () => getMarkdownPrice( regularPrice, markdown, 2 );
	// Assert.
	expect( calculate ).toThrow( error );
} );

test.each( [
	{ value: '19.954', decimals: 3, precision: 2, expected: '13.95' },
	{ value: '19.955', decimals: 3, precision: 2, expected: '13.97' },
	{ value: '19.956', decimals: 3, precision: 2, expected: '13.97' },
	{ value: '9.995', decimals: 3, precision: 2, expected: '7.00' },
	{ value: '19.95', decimals: 2, precision: 3, expected: '13.965' },
	{ value: '19.95', decimals: 2, precision: 2, expected: '13.95' },
	{ value: '19.950', decimals: 3, precision: 2, expected: '13.95' },
	{ value: '19.9500', decimals: 4, precision: 2, expected: '13.95' },
	{ value: '19.99', decimals: 2, precision: 0, expected: '14' },
	{ value: '1080.01', decimals: 2, precision: 0, expected: '750' },
	{ value: '2.991', decimals: 3, precision: 2, expected: '1.99' },
] )(
	'normalizes $value to currency precision $precision before calculating',
	( { value, decimals, precision, expected } ) => {
		// Arrange.
		const price = parsePriceString( value, decimals );
		// Act.
		const sale = getMarkdownPrice( price, 30, precision );
		// Assert.
		expect( priceMinorUnitsToString( sale ) ).toBe( expected );
	}
);

test.each( [
	{ minorUnits: 9007199254740044, expected: 630503947831802 },
	{ minorUnits: Number.MAX_SAFE_INTEGER, expected: 630503947831869 },
	{ minorUnits: 9007199254740985, expected: 630503947831869 },
] )(
	'rounds exact units near the safe limit %j',
	( { minorUnits, expected } ) => {
		// Arrange.
		const price = { minorUnits, decimals: 3 };
		// Act.
		const sale = getMarkdownPrice( price, 30, 2 );
		// Assert.
		expect( sale ).toEqual( { minorUnits: expected, decimals: 2 } );
	}
);

test.each( [ '0.004', '0.005' ] )(
	'rejects a markdown that becomes zero after normalizing %s',
	( value ) => {
		// Arrange.
		const price = parsePriceString( value, 3 );
		// Act.
		const calculate = () => getMarkdownPrice( price, 30, 2 );
		// Assert.
		expect( calculate ).toThrow( 'Markdown price must not be zero.' );
	}
);

test( 'allows a zero result at a 100% markdown after normalization', () => {
	// Arrange.
	const price = { minorUnits: 19955, decimals: 3 };
	// Act.
	const sale = getMarkdownPrice( price, 100, 2 );
	// Assert.
	expect( sale ).toEqual( { minorUnits: 0, decimals: 2 } );
} );

test.each( [
	{ minorUnits: Number.MAX_SAFE_INTEGER, decimals: 2, precision: 3 },
	{ minorUnits: 1, decimals: 0, precision: 20 },
] )( 'rejects unsafe scaling to currency precision %j', ( example ) => {
	// Arrange.
	const { minorUnits, decimals, precision } = example;
	const price = { minorUnits, decimals };
	// Act.
	const calculate = () => getMarkdownPrice( price, 30, precision );
	// Assert.
	expect( calculate ).toThrow(
		'Product price exceeds the safe integer range.'
	);
} );

test.each( [ 1.5, NaN, Infinity, -Infinity ] )(
	'rejects non-integer currency precision %s',
	( precision ) => {
		// Arrange.
		const price = { minorUnits: 1200, decimals: 2 };
		// Act.
		const calculate = () => getMarkdownPrice( price, 30, precision );
		// Assert.
		expect( calculate ).toThrow( 'Currency precision must be an integer.' );
	}
);

test.each( [
	{ precision: -1, error: 'Currency precision is below the allowed range.' },
	{ precision: 21, error: 'Currency precision exceeds the allowed range.' },
] )( 'rejects out-of-range currency precision %j', ( { precision, error } ) => {
	// Arrange.
	const price = { minorUnits: 1200, decimals: 2 };
	// Act.
	const calculate = () => getMarkdownPrice( price, 30, precision );
	// Assert.
	expect( calculate ).toThrow( error );
} );
