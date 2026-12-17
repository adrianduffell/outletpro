/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { PriceMinorUnits } from './types';

export function subtractPrices(
	a: PriceMinorUnits,
	b: PriceMinorUnits
): PriceMinorUnits {
	for ( const price of [ a, b ] ) {
		if ( ! Number.isSafeInteger( price.minorUnits ) ) {
			throw new Error( 'Price minor units must be a safe integer.' );
		}
		if ( ! Number.isInteger( price.decimals ) ) {
			throw new Error( 'Currency precision must be an integer.' );
		}
		if ( price.decimals < 0 ) {
			throw new Error( 'Currency precision is below the allowed range.' );
		}
		if ( price.decimals > 20 ) {
			throw new Error( 'Currency precision exceeds the allowed range.' );
		}
	}
	const decimals = Math.max( a.decimals, b.decimals );
	const aUnits = a.minorUnits * 10 ** ( decimals - a.decimals );
	if ( ! Number.isSafeInteger( aUnits ) ) {
		throw new Error( 'Product price exceeds the safe integer range.' );
	}
	const bUnits = b.minorUnits * 10 ** ( decimals - b.decimals );
	if ( ! Number.isSafeInteger( bUnits ) ) {
		throw new Error( 'Product price exceeds the safe integer range.' );
	}
	const minorUnits = aUnits - bUnits;
	if ( ! Number.isSafeInteger( minorUnits ) ) {
		throw new Error( 'Price difference exceeds the safe integer range.' );
	}
	return { minorUnits: minorUnits === 0 ? 0 : minorUnits, decimals };
}
