/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { MarkdownLadder } from '../use-settings/markdown-ladder';

export default function updateMarkdownLadder(
	ladder: MarkdownLadder,
	previousLevel: number | 'add',
	nextStep?: [ number, number ]
): MarkdownLadder {
	const previousIndex = ladder.findIndex(
		( [ , level ] ) => level === previousLevel
	);
	const steps = ladder.filter( ( [ , level ] ) => level !== previousLevel );
	if ( nextStep !== undefined ) {
		steps.splice(
			previousIndex === -1 ? steps.length : previousIndex,
			0,
			nextStep
		);
	}
	return steps.sort(
		( [ firstDay ], [ secondDay ] ) => firstDay - secondDay
	);
}
