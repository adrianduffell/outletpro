/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { PriceMinorUnits } from './types';

/**
 * Returns the new price after applying a markdown on a price.
 *
 * @param price     Price in integer minor units with its input decimal count.
 * @param markdown  Markdown, as a percentage from 1 to 100.
 * @param precision Currency decimal places, from 0 to 20.
 * @return Sale price in minor units at the currency precision.
 */
export function getMarkdownPrice(
	price: PriceMinorUnits,
	markdown: number,
	precision: number
): PriceMinorUnits {
	const { minorUnits, decimals } = price;
	if ( ! Number.isSafeInteger( minorUnits ) ) {
		throw new Error( 'Price minor units must be a safe integer.' );
	}
	if ( minorUnits < 0 ) {
		throw new Error( 'Regular price must not be negative.' );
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
	if ( ! Number.isInteger( precision ) ) {
		throw new Error( 'Currency precision must be an integer.' );
	}
	if ( precision < 0 ) {
		throw new Error( 'Currency precision is below the allowed range.' );
	}
	if ( precision > 20 ) {
		throw new Error( 'Currency precision exceeds the allowed range.' );
	}
	if ( ! Number.isInteger( markdown ) ) {
		throw new Error( 'Markdown level must be an integer.' );
	}
	if ( markdown < 1 ) {
		throw new Error( 'Markdown level is below the allowed range.' );
	}
	if ( markdown > 100 ) {
		throw new Error( 'Markdown level exceeds the allowed range.' );
	}
	const difference = precision - decimals;
	const factor = 10 ** Math.abs( difference );
	// Match PHP number_format() half-up rounding used by WooCommerce.
	const regularUnits =
		difference < 0
			? Math.floor( minorUnits / factor ) +
				( minorUnits % factor >= factor / 2 ? 1 : 0 )
			: minorUnits * factor;
	if ( ! Number.isSafeInteger( regularUnits ) ) {
		throw new Error( 'Product price exceeds the safe integer range.' );
	}
	const remainingPercent = 100 - markdown;
	const hundreds = Math.floor( regularUnits / 100 );
	const ending = regularUnits % 100;
	// Split before multiplying to keep intermediate amounts within the safe integer range.
	const oldPrice =
		hundreds * remainingPercent +
		Math.floor( ( ending * remainingPercent ) / 100 );
	const charmUnits =
		[ 0, 2, 3 ].includes( precision ) && [ 95, 99 ].includes( ending )
			? 100 - ending
			: 0;
	let newPrice = oldPrice;
	if ( precision === 2 && charmUnits === 1 ) {
		newPrice = Math.floor( ( oldPrice + 1 ) / 10 ) * 10 - 1;
		if ( newPrice % 100 === 9 ) {
			newPrice -= 10;
		}
	} else if ( charmUnits > 0 ) {
		newPrice = ( hundreds + 1 ) * remainingPercent - charmUnits;
	} else if ( precision === 0 && regularUnits >= 1000 && ending % 10 === 0 ) {
		newPrice = Math.floor( oldPrice / 10 ) * 10;
	} else if ( precision === 2 && regularUnits >= 1000 && ending === 0 ) {
		newPrice = Math.floor( oldPrice / 50 ) * 50;
	}
	if ( newPrice <= 0 ) {
		newPrice = oldPrice;
	}
	if ( ! Number.isSafeInteger( newPrice ) ) {
		throw new Error( 'Product sale price is invalid.' );
	}
	if ( markdown < 100 && newPrice === 0 ) {
		throw new Error( 'Markdown price must not be zero.' );
	}
	return { minorUnits: newPrice, decimals: precision };
}
