/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { PriceMinorUnits } from './types';

/**
 * Returns minor units with their decimal count from a price string without rounding.
 *
 * @param value     Decimal price string.
 * @param precision Number of currency decimal places, from 0 to 20.
 * @return Safe integer amount with its decimal count.
 */
export function parsePriceString(
	value: unknown,
	precision: number
): PriceMinorUnits {
	if ( typeof value !== 'string' ) {
		throw new Error( 'Product price must be a string.' );
	}
	if ( ! Number.isInteger( precision ) ) {
		throw new Error( 'Currency precision must be an integer.' );
	}
	if ( precision < 0 ) {
		throw new Error( 'Currency precision is below the allowed range.' );
	}
	if ( precision > 20 ) {
		throw new Error( 'Currency precision exceeds the allowed range.' );
	}
	const match = /^([+-]?)(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d+))?$/i.exec(
		value.trim()
	);
	if ( match === null ) {
		throw new Error( 'Product price is invalid.' );
	}
	const [ , sign, coefficient, exponent = '0' ] = match;
	const [ integer, fraction = '' ] = coefficient.split( '.' );
	const digits = ( integer + fraction ).replace( /^0+/, '' );
	if ( digits === '' ) {
		return { minorUnits: 0, decimals: precision };
	}
	// Shift decimal digits as text to avoid floating-point rounding.
	const shift = precision + Number.parseInt( exponent, 10 ) - fraction.length;
	const unitLength = digits.length + shift;
	if ( unitLength <= 0 ) {
		throw new Error( 'Product price exceeds the currency precision.' );
	}
	if ( /[1-9]/.test( digits.slice( unitLength ) ) ) {
		throw new Error( 'Product price exceeds the currency precision.' );
	}
	if ( unitLength > Number.MAX_SAFE_INTEGER.toString().length ) {
		throw new Error( 'Product price exceeds the safe integer range.' );
	}
	const units = digits.slice( 0, unitLength ).padEnd( unitLength, '0' );
	const amount = Number.parseInt( sign + units, 10 );
	if ( ! Number.isSafeInteger( amount ) ) {
		throw new Error( 'Product price exceeds the safe integer range.' );
	}
	return { minorUnits: amount, decimals: precision };
}
