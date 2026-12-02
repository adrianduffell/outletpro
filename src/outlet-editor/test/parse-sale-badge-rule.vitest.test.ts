/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import parseSaleBadgeRule from '../parse-sale-badge-rule';

test.each( [
	{ rule: 'price', type: 'price', start: null, end: null },
	{ rule: 'price[1]', type: 'price', start: 1, end: 1 },
	{ rule: 'price[2..4]', type: 'price', start: 2, end: 4 },
	{ rule: 'price[3..]', type: 'price', start: 3, end: null },
	{ rule: 'markdown', type: 'markdown', start: null, end: null },
	{ rule: 'markdown[1..2]', type: 'markdown', start: 1, end: 2 },
] )( 'parses $rule', ( { rule, type, start, end } ) => {
	// Arrange and act.
	const parsed = parseSaleBadgeRule( rule );

	// Assert.
	expect( parsed ).toEqual( { type, start, end } );
} );

test.each( [
	'price[0]',
	'price[-1]',
	'price[2..1]',
	'markdown[3..2]',
	'price[n-1..n]',
	'price[1.2]',
	'price[1..2',
	'price\n',
	'new',
] )( 'rejects %s', ( rule ) => {
	// Expect and act.
	expect( () => parseSaleBadgeRule( rule ) ).toThrow();
} );
