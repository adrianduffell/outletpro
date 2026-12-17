/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { comparePrices } from '../compare-prices';
import { parsePriceString } from '../parse-price-string';

test.each( [
	[ '2.50', '10', -1 ],
	[ '10', '2.50', 1 ],
	[ '10.0', '10.00', 0 ],
	[ '0', '0.00', 0 ],
	[ '-2.50', '-10', 1 ],
	[ '-10', '2.50', -1 ],
	[ '9000000000000.06', '9000000000000.061', -1 ],
	[ '9000000000000.061', '9000000000000.06', 1 ],
	[ '9007199254740991', '0.1', 1 ],
	[ '0.1', '9007199254740991', -1 ],
	[ '0.00000000000000000001', '0', 1 ],
	[ '0', '0.00000000000000000001', -1 ],
	[ '-9007199254740991', '9007199254740991', -1 ],
] )( 'compares %s to %s', ( first, second, expected ) => {
	// Arrange.
	const a = parsePriceString( first );
	const b = parsePriceString( second );
	// Act.
	const result = comparePrices( a, b );
	// Assert.
	expect( Math.sign( result ) ).toBe( expected );
} );
