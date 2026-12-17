/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { PriceMinorUnits } from './types';

export function normalizePrice(
	price: PriceMinorUnits,
	precision: number
): PriceMinorUnits {
	if ( ! Number.isSafeInteger( price.minorUnits ) ) {
		throw new Error( 'Price minor units must be a safe integer.' );
	}
	for ( const decimals of [ price.decimals, precision ] ) {
		if ( ! Number.isInteger( decimals ) ) {
			throw new Error( 'Currency precision must be an integer.' );
		}
		if ( decimals < 0 ) {
			throw new Error( 'Currency precision is below the allowed range.' );
		}
		if ( decimals > 20 ) {
			throw new Error( 'Currency precision exceeds the allowed range.' );
		}
	}
	const difference = precision - price.decimals;
	const factor = 10 ** Math.abs( difference );
	let minorUnits = price.minorUnits;
	if ( difference < 0 ) {
		const magnitude = Math.abs( minorUnits );
		const rounded =
			Math.floor( magnitude / factor ) +
			( magnitude % factor >= factor / 2 ? 1 : 0 );
		minorUnits = minorUnits < 0 ? -rounded : rounded;
	} else {
		minorUnits *= factor;
	}
	if ( ! Number.isSafeInteger( minorUnits ) ) {
		throw new Error( 'Product price exceeds the safe integer range.' );
	}
	return {
		minorUnits: minorUnits === 0 ? 0 : minorUnits,
		decimals: precision,
	};
}
