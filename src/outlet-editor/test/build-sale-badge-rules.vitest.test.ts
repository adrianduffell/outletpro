/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import buildSaleBadgeRules from '../build-sale-badge-rules';

test.each( [
	{
		price: true,
		markdown: true,
		rank: 2,
		expected: [ 'price[1..2]', 'markdown' ],
	},
	{ price: true, markdown: false, rank: 1, expected: [ 'price[1]' ] },
	{ price: true, markdown: false, rank: 3, expected: [ 'price[1..3]' ] },
	{ price: false, markdown: true, rank: 2, expected: [ 'markdown' ] },
	{ price: false, markdown: false, rank: 2, expected: [] },
] )(
	'builds rules for price=$price markdown=$markdown maximum=$rank',
	( { price, markdown, rank, expected } ) => {
		// Arrange and act.
		const rules = buildSaleBadgeRules( price, markdown, rank );

		// Assert.
		expect( rules ).toEqual( expected );
	}
);

test.each( [ 0, -1, 1.5 ] )( 'rejects invalid maximum rank %s', ( rank ) => {
	// Expect and act.
	expect( () => buildSaleBadgeRules( true, true, rank ) ).toThrow(
		'Sale badge maximum price rank is invalid.'
	);
} );
