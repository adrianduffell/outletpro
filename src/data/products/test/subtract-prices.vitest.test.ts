/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { parsePriceString } from '../parse-price-string';
import { subtractPrices } from '../subtract-prices';

test.each( [
	[ '12.34', '2.34', 1000, 2 ],
	[ '10.005', '7.00', 3005, 3 ],
	[ '7.00', '10.005', -3005, 3 ],
	[ '2.00', '5.00', -300, 2 ],
	[ '-1.00', '2.50', -350, 2 ],
	[ '1.00', '-2.50', 350, 2 ],
	[ '0', '0.10', -10, 2 ],
	[ '1.23', '1.230', 0, 3 ],
	[ '0', '0', 0, 0 ],
	[ '0.00000000000000000002', '0.00000000000000000001', 1, 20 ],
	[ '90071992547409.91', '0.01', 9007199254740990, 2 ],
	[ '-90071992547409.91', '-0.01', -9007199254740990, 2 ],
] )(
	'subtracts %s minus %s without rounding',
	( first, second, minorUnits, decimals ) => {
		// Arrange.
		const a = parsePriceString( first );
		const b = parsePriceString( second );
		// Act.
		const result = subtractPrices( a, b );
		// Assert.
		expect( result ).toEqual( { minorUnits, decimals } );
	}
);

test( 'normalizes negative zero', () => {
	// Arrange.
	const a = { minorUnits: -0, decimals: 2 };
	const b = { minorUnits: 0, decimals: 0 };
	// Act.
	const result = subtractPrices( a, b );
	// Assert.
	expect( result ).toEqual( { minorUnits: 0, decimals: 2 } );
} );

for ( const operand of [ 'first', 'second' ] ) {
	test.each( [
		1.5,
		NaN,
		Infinity,
		-Infinity,
		Number.MAX_SAFE_INTEGER + 1,
		Number.MIN_SAFE_INTEGER - 1,
	] )(
		`rejects invalid minor units %s in the ${ operand } operand`,
		( minorUnits ) => {
			// Arrange.
			const invalid = { minorUnits, decimals: 2 };
			const valid = { minorUnits: 100, decimals: 2 };
			// Act.
			const subtract = () =>
				operand === 'first'
					? subtractPrices( invalid, valid )
					: subtractPrices( valid, invalid );
			// Assert.
			expect( subtract ).toThrow(
				'Price minor units must be a safe integer.'
			);
		}
	);

	test.each( [ 1.5, NaN, Infinity, -Infinity, -1, 21 ] )(
		`rejects invalid decimal count %s in the ${ operand } operand`,
		( decimals ) => {
			// Arrange.
			const invalid = { minorUnits: 100, decimals };
			const valid = { minorUnits: 100, decimals: 2 };
			// Act.
			const subtract = () =>
				operand === 'first'
					? subtractPrices( invalid, valid )
					: subtractPrices( valid, invalid );
			// Assert.
			expect( subtract ).toThrow();
		}
	);
}

test.each( [
	[ '9007199254740991', '0.0' ],
	[ '0.0', '9007199254740991' ],
	[ '-9007199254740991', '0.0' ],
	[ '0.0', '-9007199254740991' ],
	[ '900719925474100', '900719925474099.1' ],
	[ '900719925474099.1', '900719925474100' ],
] )( 'rejects unsafe scaling of %s minus %s', ( first, second ) => {
	// Arrange.
	const a = parsePriceString( first );
	const b = parsePriceString( second );
	// Act.
	const subtract = () => subtractPrices( a, b );
	// Assert.
	expect( subtract ).toThrow(
		'Product price exceeds the safe integer range.'
	);
} );

test.each( [
	[ '9007199254740991', '-1' ],
	[ '-9007199254740991', '1' ],
] )( 'rejects an unsafe difference of %s minus %s', ( first, second ) => {
	// Arrange.
	const a = parsePriceString( first );
	const b = parsePriceString( second );
	// Act.
	const subtract = () => subtractPrices( a, b );
	// Assert.
	expect( subtract ).toThrow(
		'Price difference exceeds the safe integer range.'
	);
} );

test( 'leaves input prices unchanged', () => {
	// Arrange.
	const a = { minorUnits: 10005, decimals: 3 };
	const b = { minorUnits: 700, decimals: 2 };
	// Act.
	subtractPrices( a, b );
	// Assert.
	expect( a ).toEqual( { minorUnits: 10005, decimals: 3 } );
	expect( b ).toEqual( { minorUnits: 700, decimals: 2 } );
} );
