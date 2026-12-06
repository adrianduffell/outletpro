/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { PriceMinorUnits } from './types';

/**
 * Returns a decimal price string from minor units without rounding.
 *
 * @param price Integer minor units with their decimal count.
 * @return Price string with the specified number of decimal places.
 */
export function priceMinorUnitsToString( price: PriceMinorUnits ): string {
	const { minorUnits, decimals } = price;
	if ( ! Number.isSafeInteger( minorUnits ) ) {
		throw new Error( 'Price minor units must be a safe integer.' );
	}
	if ( ! Number.isInteger( decimals ) ) {
		throw new Error( 'Currency precision must be an integer.' );
	}
	if ( decimals < 0 ) {
		throw new Error( 'Currency precision is below the allowed range.' );
	}
	if ( decimals > 20 ) {
		throw new Error( 'Currency precision exceeds the allowed range.' );
	}
	const sign = minorUnits < 0 ? '-' : '';
	const digits = Math.abs( minorUnits )
		.toString()
		.padStart( decimals + 1, '0' );
	if ( decimals === 0 ) {
		return sign + digits;
	}
	return (
		sign + digits.slice( 0, -decimals ) + '.' + digits.slice( -decimals )
	);
}
