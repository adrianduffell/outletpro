/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

export type MarkdownLadder = [ number, number ][];

export function assertMarkdownLadder(
	value: unknown
): asserts value is MarkdownLadder | undefined {
	if ( value === undefined ) {
		return;
	}
	if ( ! Array.isArray( value ) ) {
		throw new Error( 'Markdown ladder must be an array.' );
	}
	for ( const step of value ) {
		if ( ! Array.isArray( step ) ) {
			throw new Error( 'Markdown ladder step must be an array.' );
		}
		if ( step.length !== 2 ) {
			throw new Error(
				'Markdown ladder step must contain a day and percentage.'
			);
		}
		const validDay = Number.isSafeInteger( step[ 0 ] ) && step[ 0 ] >= 1;
		if ( ! validDay ) {
			throw new Error(
				'Markdown ladder day must be a positive integer.'
			);
		}
		const validPercentage =
			Number.isInteger( step[ 1 ] ) && step[ 1 ] >= 1 && step[ 1 ] <= 100;
		if ( ! validPercentage ) {
			throw new Error(
				'Markdown ladder percentage must be from 1 to 100.'
			);
		}
	}
}
