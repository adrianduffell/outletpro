/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { priceMinorUnitsToString } from '../price-minor-units-to-string';
import { parsePriceString } from '../parse-price-string';
import type { PriceMinorUnits } from '../types';

test.each( [
	{ minorUnits: 1250, decimals: 2, expected: '12.50' },
	{ minorUnits: 12500, decimals: 3, expected: '12.500' },
	{ minorUnits: 12, decimals: 0, expected: '12' },
	{ minorUnits: 50, decimals: 2, expected: '0.50' },
	{ minorUnits: 1, decimals: 3, expected: '0.001' },
	{ minorUnits: -1250, decimals: 2, expected: '-12.50' },
	{ minorUnits: -1, decimals: 3, expected: '-0.001' },
	{ minorUnits: -12, decimals: 0, expected: '-12' },
	{ minorUnits: 0, decimals: 0, expected: '0' },
	{ minorUnits: 0, decimals: 3, expected: '0.000' },
	{ minorUnits: -0, decimals: 2, expected: '0.00' },
	{ minorUnits: 1, decimals: 20, expected: '0.00000000000000000001' },
	{
		minorUnits: Number.MAX_SAFE_INTEGER,
		decimals: 2,
		expected: '90071992547409.91',
	},
	{
		minorUnits: Number.MIN_SAFE_INTEGER,
		decimals: 3,
		expected: '-9007199254740.991',
	},
] )( 'formats $minorUnits with $decimals decimal places', ( example ) => {
	// Arrange.
	const { minorUnits, decimals, expected } = example;
	const price: PriceMinorUnits = { minorUnits, decimals };
	// Act.
	const result = priceMinorUnitsToString( price );
	// Assert.
	expect( result ).toBe( expected );
} );

test.each( [
	{ value: '12', precision: 0 },
	{ value: '12.50', precision: 2 },
	{ value: '12.500', precision: 3 },
	{ value: '-0.001', precision: 3 },
	{ value: '0.000', precision: 3 },
	{ value: '90071992547409.91', precision: 2 },
	{ value: '0.00000000000000000001', precision: 20 },
] )( 'restores the parsed price $value', ( example ) => {
	// Arrange.
	const { value, precision } = example;
	const price = parsePriceString( value, precision );
	// Act.
	const result = priceMinorUnitsToString( price );
	// Assert.
	expect( result ).toBe( value );
} );

test.each( [
	1.5,
	NaN,
	Infinity,
	-Infinity,
	Number.MAX_SAFE_INTEGER + 1,
	Number.MIN_SAFE_INTEGER - 1,
] )( 'rejects invalid minor units %s', ( minorUnits ) => {
	// Arrange.
	const price: PriceMinorUnits = { minorUnits, decimals: 2 };
	// Act.
	const format = () => priceMinorUnitsToString( price );
	// Assert.
	expect( format ).toThrow( 'Price minor units must be a safe integer.' );
} );

test.each( [ 1.5, NaN, Infinity, -Infinity ] )(
	'rejects non-integer decimal count %s',
	( decimals ) => {
		// Arrange.
		const price: PriceMinorUnits = { minorUnits: 1250, decimals };
		// Act.
		const format = () => priceMinorUnitsToString( price );
		// Assert.
		expect( format ).toThrow( 'Currency precision must be an integer.' );
	}
);

test( 'rejects a negative decimal count', () => {
	// Arrange.
	const price: PriceMinorUnits = { minorUnits: 1250, decimals: -1 };
	// Act.
	const format = () => priceMinorUnitsToString( price );
	// Assert.
	expect( format ).toThrow(
		'Currency precision is below the allowed range.'
	);
} );

test( 'rejects more than twenty decimal places', () => {
	// Arrange.
	const price: PriceMinorUnits = { minorUnits: 1250, decimals: 21 };
	// Act.
	const format = () => priceMinorUnitsToString( price );
	// Assert.
	expect( format ).toThrow( 'Currency precision exceeds the allowed range.' );
} );
