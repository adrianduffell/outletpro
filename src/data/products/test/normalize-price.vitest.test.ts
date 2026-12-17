/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { normalizePrice } from '../normalize-price';
import { parsePriceString } from '../parse-price-string';

test.each( [
	[ '12.50', 2, 1250 ],
	[ '12.5', 3, 12500 ],
	[ '12', 0, 12 ],
	[ '12', 2, 1200 ],
	[ '19.954', 2, 1995 ],
	[ '19.955', 2, 1996 ],
	[ '1.005', 2, 101 ],
	[ '9.995', 2, 1000 ],
	[ '1.0005', 3, 1001 ],
	[ '1250.5', 0, 1251 ],
	[ '-1.005', 2, -101 ],
	[ '-1.004', 2, -100 ],
	[ '-0.004', 2, 0 ],
	[ '0', 20, 0 ],
	[ '0.00000000000000000001', 20, 1 ],
	[ '0.00000000000000000001', 2, 0 ],
	[ '90071992547409.91', 2, Number.MAX_SAFE_INTEGER ],
	[ '9007199254740.985', 2, 900719925474099 ],
	[ '9007.199254740991', 12, Number.MAX_SAFE_INTEGER ],
] )( 'normalizes %s to precision %s', ( value, precision, minorUnits ) => {
	// Arrange.
	const price = parsePriceString( value );
	// Act.
	const normalized = normalizePrice( price, precision );
	// Assert.
	expect( normalized ).toEqual( { minorUnits, decimals: precision } );
} );

test( 'normalizes negative zero', () => {
	// Arrange.
	const price = { minorUnits: -0, decimals: 2 };
	// Act.
	const normalized = normalizePrice( price, 2 );
	// Assert.
	expect( normalized ).toEqual( { minorUnits: 0, decimals: 2 } );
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
	const price = { minorUnits, decimals: 2 };
	// Act.
	const normalize = () => normalizePrice( price, 2 );
	// Assert.
	expect( normalize ).toThrow( 'Price minor units must be a safe integer.' );
} );

for ( const field of [ 'decimals', 'precision' ] ) {
	test.each( [ 1.5, NaN, Infinity, -Infinity, -1, 21 ] )(
		`rejects invalid ${ field } %s`,
		( value ) => {
			// Arrange.
			const price = {
				minorUnits: 100,
				decimals: field === 'decimals' ? value : 2,
			};
			const precision = field === 'precision' ? value : 2;
			// Act.
			const normalize = () => normalizePrice( price, precision );
			// Assert.
			expect( normalize ).toThrow();
		}
	);
}

test.each( [
	[ '90071992547409.91', 3 ],
	[ '-90071992547409.91', 3 ],
	[ '1', 20 ],
] )( 'rejects unsafe scaling of %s to precision %s', ( value, precision ) => {
	// Arrange.
	const price = parsePriceString( value );
	// Act.
	const normalize = () => normalizePrice( price, precision );
	// Assert.
	expect( normalize ).toThrow(
		'Product price exceeds the safe integer range.'
	);
} );

test( 'leaves the input price unchanged', () => {
	// Arrange.
	const price = { minorUnits: 1005, decimals: 3 };
	// Act.
	normalizePrice( price, 2 );
	// Assert.
	expect( price ).toEqual( { minorUnits: 1005, decimals: 3 } );
} );
