/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { parsePriceString } from '../parse-price-string';

test.each( [
	{ value: '0', expected: { minorUnits: 0, decimals: 0 } },
	{ value: '12.50', expected: { minorUnits: 1250, decimals: 2 } },
	{ value: '12.5', expected: { minorUnits: 125, decimals: 1 } },
	{ value: '12', expected: { minorUnits: 12, decimals: 0 } },
	{ value: ' 12.50 ', expected: { minorUnits: 1250, decimals: 2 } },
	{ value: '-2.50', expected: { minorUnits: -250, decimals: 2 } },
	{ value: '+1.95', expected: { minorUnits: 195, decimals: 2 } },
	{ value: '.50', expected: { minorUnits: 50, decimals: 2 } },
	{ value: '12.', expected: { minorUnits: 12, decimals: 0 } },
	{ value: '00012.50', expected: { minorUnits: 1250, decimals: 2 } },
	{ value: '0.29', expected: { minorUnits: 29, decimals: 2 } },
	{ value: '2e2', expected: { minorUnits: 200, decimals: 0 } },
	{ value: '2E+2', expected: { minorUnits: 200, decimals: 0 } },
	{ value: '1250e-2', expected: { minorUnits: 1250, decimals: 2 } },
] )( 'infers the precision of $value', ( example ) => {
	// Arrange.
	const { value, expected } = example;
	// Act.
	const price = parsePriceString( value );
	// Assert.
	expect( price ).toEqual( expected );
} );

test.each( [
	{ value: '12', expected: { minorUnits: 12, decimals: 0 } },
	{ value: '12.50', expected: { minorUnits: 1250, decimals: 2 } },
	{ value: '19.955', expected: { minorUnits: 19955, decimals: 3 } },
	{ value: '199500e-5', expected: { minorUnits: 199500, decimals: 5 } },
	{ value: '1.2345', expected: { minorUnits: 12345, decimals: 4 } },
	{
		value: '0.00000000000000000001',
		expected: { minorUnits: 1, decimals: 20 },
	},
] )( 'parses stored price $value', ( example ) => {
	// Arrange.
	const { value, expected } = example;
	// Act.
	const price = parsePriceString( value );
	// Assert.
	expect( price ).toEqual( expected );
} );

test.each( [
	{ value: '12.500', expected: { minorUnits: 12500, decimals: 3 } },
	{ value: '12.000', expected: { minorUnits: 12000, decimals: 3 } },
	{ value: '120000e-4', expected: { minorUnits: 120000, decimals: 4 } },
	{ value: '12.3450', expected: { minorUnits: 123450, decimals: 4 } },
] )( 'preserves trailing fractional zeros in $value', ( example ) => {
	// Arrange.
	const { value, expected } = example;
	// Act.
	const price = parsePriceString( value );
	// Assert.
	expect( price ).toEqual( expected );
} );

test.each( [
	{ value: '0', expected: { minorUnits: 0, decimals: 0 } },
	{ value: '-0', expected: { minorUnits: 0, decimals: 0 } },
	{ value: '-0.00', expected: { minorUnits: 0, decimals: 2 } },
	{ value: '0e999', expected: { minorUnits: 0, decimals: 0 } },
] )( 'normalizes $value to zero', ( example ) => {
	// Arrange.
	const { value, expected } = example;
	// Act.
	const price = parsePriceString( value );
	// Assert.
	expect( price ).toEqual( expected );
} );

test.each( [
	{
		value: '9007199254740991',
		expected: { minorUnits: Number.MAX_SAFE_INTEGER, decimals: 0 },
	},
	{
		value: '90071992547409.91',
		expected: { minorUnits: Number.MAX_SAFE_INTEGER, decimals: 2 },
	},
	{
		value: '9007199254740.991',
		expected: { minorUnits: Number.MAX_SAFE_INTEGER, decimals: 3 },
	},
] )( 'accepts the safe integer limit for $value', ( example ) => {
	// Arrange.
	const { value, expected } = example;
	// Act.
	const price = parsePriceString( value );
	// Assert.
	expect( price ).toEqual( expected );
} );

test( 'accepts the negative safe integer limit', () => {
	// Arrange.
	const value = '-90071992547409.91';
	// Act.
	const price = parsePriceString( value );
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
	const parse = () => parsePriceString( input );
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
	const parse = () => parsePriceString( value );
	// Assert.
	expect( parse ).toThrow( 'Product price must be a string.' );
} );

test.each( [
	'90071992547409.92',
	'90071992547409.93',
	'-90071992547409.92',
	'1e999',
	'90071992547409910e-1',
	'90071992547409.910',
] )( 'rejects %s outside the safe integer range', ( value ) => {
	// Arrange.
	const input = value;
	// Act.
	const parse = () => parsePriceString( input );
	// Assert.
	expect( parse ).toThrow( 'Product price exceeds the safe integer range.' );
} );

test.each( [
	'0.000000000000000000001',
	'0.000000000000000000000',
	'1e-999',
	'0e-999',
] )( 'rejects excessive inferred precision in %s', ( value ) => {
	// Arrange.
	const input = value;
	// Act.
	const parse = () => parsePriceString( input );
	// Assert.
	expect( parse ).toThrow( 'Product price exceeds the allowed precision.' );
} );
