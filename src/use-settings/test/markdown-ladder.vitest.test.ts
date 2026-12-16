/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { assertMarkdownLadder } from '../markdown-ladder';

test.each( [
	undefined,
	[],
	[
		[ 1, 30 ],
		[ 15, 50 ],
		[ 45, 100 ],
	],
] )( 'accepts a valid ladder %j', ( value ) => {
	// Arrange.
	// Expect and act.
	expect( () => assertMarkdownLadder( value ) ).not.toThrow();
} );

test.each( [
	null,
	{},
	[ 1 ],
	[ [ 1 ] ],
	[ [ 1, 30, 50 ] ],
	[ [ '1', 30 ] ],
	[ [ 0, 30 ] ],
	[ [ 1.5, 30 ] ],
	[ [ Infinity, 30 ] ],
	[ [ 1, '30' ] ],
	[ [ 1, 0 ] ],
	[ [ 1, 101 ] ],
	[ [ 1, 30.5 ] ],
] )( 'rejects a malformed ladder %j', ( value ) => {
	// Arrange.
	// Expect and act.
	expect( () => assertMarkdownLadder( value ) ).toThrow();
} );
