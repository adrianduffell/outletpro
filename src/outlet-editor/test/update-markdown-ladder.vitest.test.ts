/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import updateMarkdownLadder from '../update-markdown-ladder';
import type { MarkdownLadder } from '../../use-settings/markdown-ladder';

test( 'preserves the order of steps scheduled for the same day', () => {
	// Arrange.
	const ladder: MarkdownLadder = [
		[ 1, 30 ],
		[ 1, 70 ],
	];
	// Act.
	const updated = updateMarkdownLadder( ladder, 30, [ 1, 40 ] );
	// Assert.
	expect( updated ).toEqual( [
		[ 1, 40 ],
		[ 1, 70 ],
	] );
} );

test.each< {
	previous: number | 'add';
	next?: [ number, number ];
	expected: MarkdownLadder;
} >( [
	{
		previous: 'add',
		next: [ 15, 50 ],
		expected: [
			[ 1, 30 ],
			[ 15, 50 ],
			[ 45, 70 ],
		],
	},
	{
		previous: 30,
		next: [ 2, 40 ],
		expected: [
			[ 2, 40 ],
			[ 45, 70 ],
		],
	},
	{ previous: 30, expected: [ [ 45, 70 ] ] },
] )(
	'updates the ladder for $previous with $next',
	( { previous, next, expected } ) => {
		// Arrange.
		const ladder: MarkdownLadder = [
			[ 45, 70 ],
			[ 1, 30 ],
		];
		// Act.
		const updated = updateMarkdownLadder( ladder, previous, next );
		// Assert.
		expect( updated ).toEqual( expected );
		expect( ladder ).toEqual( [
			[ 45, 70 ],
			[ 1, 30 ],
		] );
	}
);
