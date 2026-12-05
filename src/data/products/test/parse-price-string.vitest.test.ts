/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { parsePriceString } from '../parse-price-string';

test.each( [
	{ value: '0', expected: 0 },
	{ value: '12.50', expected: 1250 },
	{ value: '12.5', expected: 1250 },
	{ value: '12', expected: 1200 },
	{ value: ' 12.50 ', expected: 1250 },
	{ value: '-2.50', expected: -250 },
	{ value: '+1.95', expected: 195 },
	{ value: '.50', expected: 50 },
	{ value: '12.', expected: 1200 },
	{ value: '00012.50', expected: 1250 },
	{ value: '0.29', expected: 29 },
	{ value: '2e2', expected: 20000 },
	{ value: '2E+2', expected: 20000 },
	{ value: '1250e-2', expected: 1250 },
] )( 'parses $value into hundredths', ( example ) => {
	// Arrange.
	const { value, expected } = example;
	// Act.
	const price = parsePriceString( value, 2 );
	// Assert.
	expect( price ).toEqual( { minorUnits: expected, decimals: 2 } );
} );

test.each( [
	{ value: '12', precision: 0, expected: 12 },
	{ value: '12.50', precision: 3, expected: 12500 },
	{ value: '19.955', precision: 3, expected: 19955 },
	{ value: '199500e-5', precision: 3, expected: 1995 },
	{ value: '1.2345', precision: 4, expected: 12345 },
	{ value: '0.00000000000000000001', precision: 20, expected: 1 },
] )( 'parses $value with $precision decimal places', ( example ) => {
	// Arrange.
	const { value, precision, expected } = example;
	// Act.
	const price = parsePriceString( value, precision );
	// Assert.
	expect( price ).toEqual( { minorUnits: expected, decimals: precision } );
} );

test.each( [
	{ value: '12.500', precision: 2, expected: 1250 },
	{ value: '12.000', precision: 0, expected: 12 },
	{ value: '120000e-4', precision: 0, expected: 12 },
	{ value: '12.3450', precision: 3, expected: 12345 },
] )( 'accepts redundant fractional zeros in $value', ( example ) => {
	// Arrange.
	const { value, precision, expected } = example;
	// Act.
	const price = parsePriceString( value, precision );
	// Assert.
	expect( price ).toEqual( { minorUnits: expected, decimals: precision } );
} );

test.each( [ '0', '-0', '-0.00', '0e999', '0e-999' ] )(
	'normalizes %s to zero',
	( value ) => {
		// Arrange.
		const precision = 3;
		// Act.
		const price = parsePriceString( value, precision );
		// Assert.
		expect( price ).toEqual( { minorUnits: 0, decimals: precision } );
	}
);

test.each( [
	{ value: '9007199254740991', precision: 0 },
	{ value: '90071992547409.91', precision: 2 },
	{ value: '9007199254740.991', precision: 3 },
	{ value: '90071992547409910e-1', precision: 0 },
] )( 'accepts the safe integer limit for $value', ( example ) => {
	// Arrange.
	const { value, precision } = example;
	// Act.
	const price = parsePriceString( value, precision );
	// Assert.
	expect( price ).toEqual( {
		minorUnits: Number.MAX_SAFE_INTEGER,
		decimals: precision,
	} );
} );

test( 'accepts the negative safe integer limit', () => {
	// Arrange.
	const value = '-90071992547409.91';
	// Act.
	const price = parsePriceString( value, 2 );
	// Assert.
	expect( price ).toEqual( {
		minorUnits: Number.MIN_SAFE_INTEGER,
		decimals: 2,
	} );
} );

test.each( [
	'',
	' ',
	'12garbage',
	'1,000',
	'2,00',
	'2,000',
	'£12',
	'0x10',
	'NaN',
	'Infinity',
	'-Infinity',
	'1..2',
	'.',
	'+',
	'1e',
] )( 'rejects an invalid price string %j', ( value ) => {
	// Arrange.
	const input = value;
	// Act.
	const parse = () => parsePriceString( input, 2 );
	// Assert.
	expect( parse ).toThrow( 'Product price is invalid.' );
} );

test.each( [
	{ value: undefined },
	{ value: null },
	{ value: 12 },
	{ value: true },
	{ value: {} },
	{ value: [] },
] )( 'rejects a non-string price $value', ( example ) => {
	// Arrange.
	const { value } = example;
	// Act.
	const parse = () => parsePriceString( value, 2 );
	// Assert.
	expect( parse ).toThrow( 'Product price must be a string.' );
} );

test.each( [
	{ value: '19.955', precision: 2 },
	{ value: '.001', precision: 2 },
	{ value: '12.5', precision: 0 },
	{ value: '1e-999', precision: 2 },
	{ value: '199500e-5', precision: 2 },
] )(
	'rejects $value requiring rounding at precision $precision',
	( example ) => {
		// Arrange.
		const { value, precision } = example;
		// Act.
		const parse = () => parsePriceString( value, precision );
		// Assert.
		expect( parse ).toThrow(
			'Product price exceeds the currency precision.'
		);
	}
);

test.each( [
	'90071992547409.92',
	'90071992547409.93',
	'-90071992547409.92',
	'1e999',
] )( 'rejects %s outside the safe integer range', ( value ) => {
	// Arrange.
	const precision = 2;
	// Act.
	const parse = () => parsePriceString( value, precision );
	// Assert.
	expect( parse ).toThrow( 'Product price exceeds the safe integer range.' );
} );

test.each( [ 1.5, NaN, Infinity, -Infinity ] )(
	'rejects non-integer precision %s',
	( precision ) => {
		// Arrange.
		const value = '12.50';
		// Act.
		const parse = () => parsePriceString( value, precision );
		// Assert.
		expect( parse ).toThrow( 'Currency precision must be an integer.' );
	}
);

test( 'rejects negative precision', () => {
	// Arrange.
	const value = '12.50';
	// Act.
	const parse = () => parsePriceString( value, -1 );
	// Assert.
	expect( parse ).toThrow( 'Currency precision is below the allowed range.' );
} );

test( 'rejects precision above twenty decimal places', () => {
	// Arrange.
	const value = '12.50';
	// Act.
	const parse = () => parsePriceString( value, 21 );
	// Assert.
	expect( parse ).toThrow( 'Currency precision exceeds the allowed range.' );
} );
