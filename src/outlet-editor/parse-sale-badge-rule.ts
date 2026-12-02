/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

export type SaleBadgeRule = {
	type: 'price' | 'markdown';
	start: number | null;
	end: number | null;
};

export default function parseSaleBadgeRule( rule: string ): SaleBadgeRule {
	const match =
		/^(price|markdown)(?:\[([1-9][0-9]*)(?:(\.\.)([1-9][0-9]*)?)?\])?$/.exec(
			rule
		);
	if ( match === null ) {
		throw new Error( 'Sale badge rule is invalid.' );
	}
	if ( match[ 0 ] !== rule ) {
		throw new Error( 'Sale badge rule is invalid.' );
	}
	const start =
		match[ 2 ] === undefined ? null : Number.parseInt( match[ 2 ], 10 );
	let end = start;
	if ( match[ 3 ] !== undefined ) {
		end =
			match[ 4 ] === undefined ? null : Number.parseInt( match[ 4 ], 10 );
	}
	if ( start !== null && ! Number.isSafeInteger( start ) ) {
		throw new Error( 'Sale badge rule rank is invalid.' );
	}
	if ( end !== null && ! Number.isSafeInteger( end ) ) {
		throw new Error( 'Sale badge rule rank is invalid.' );
	}
	if ( start !== null && end !== null && end < start ) {
		throw new Error( 'Sale badge rule range is reversed.' );
	}
	return { type: match[ 1 ] === 'price' ? 'price' : 'markdown', start, end };
}
