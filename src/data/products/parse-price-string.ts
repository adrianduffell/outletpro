/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { PriceMinorUnits } from './types';

/**
 * Returns minor units with their decimal count from a price string without rounding.
 *
 * @param value Decimal price string.
 * @return Safe integer amount with its decimal count.
 */
export function parsePriceString( value: unknown ): PriceMinorUnits {
	if ( typeof value !== 'string' ) {
		throw new Error( 'Product price must be a string.' );
	}
	const match = /^([+-]?)(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d+))?$/i.exec(
		value.trim()
	);
	if ( match === null ) {
		throw new Error( 'Product price is invalid.' );
	}
	const [ , sign, coefficient, exponent = '0' ] = match;
	const [ integer, fraction = '' ] = coefficient.split( '.' );
	const exponentValue = Number.parseInt( exponent, 10 );
	const decimals = Math.max( 0, fraction.length - exponentValue );
	if ( decimals > 20 ) {
		throw new Error( 'Product price exceeds the allowed precision.' );
	}
	const digits = ( integer + fraction ).replace( /^0+/, '' );
	if ( digits === '' ) {
		return { minorUnits: 0, decimals };
	}
	// Shift decimal digits as text to avoid floating-point rounding.
	const shift = decimals + exponentValue - fraction.length;
	const unitLength = digits.length + shift;
	if ( unitLength > Number.MAX_SAFE_INTEGER.toString().length ) {
		throw new Error( 'Product price exceeds the safe integer range.' );
	}
	const units = digits.padEnd( unitLength, '0' );
	const amount = Number.parseInt( sign + units, 10 );
	if ( ! Number.isSafeInteger( amount ) ) {
		throw new Error( 'Product price exceeds the safe integer range.' );
	}
	return { minorUnits: amount, decimals };
}
