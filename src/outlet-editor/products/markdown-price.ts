/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { priceMinorUnitsToString } from '../../data/products/price-minor-units-to-string';
import type { PriceMinorUnits } from '../../data/products/types';

export type MarkdownSettings = {
	outletpro_auto_markdown?: boolean;
	outletpro_markdown_levels?: number[];
	outletpro_automarkdown_ladder?: [ number, number ][];
};

export function formatProductPrice(
	price: PriceMinorUnits,
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ]
): string {
	const { precision } = currency;
	if ( ! Number.isInteger( precision ) ) {
		throw new Error( 'Currency precision must be an integer.' );
	}
	if ( precision < 0 ) {
		throw new Error( 'Currency precision is below the allowed range.' );
	}
	if ( precision > 20 ) {
		throw new Error( 'Currency precision exceeds the allowed range.' );
	}
	let decimalPrice = priceMinorUnitsToString( price );
	if ( price.decimals > precision ) {
		const factor = 10 ** ( price.decimals - precision );
		const magnitude = Math.abs( price.minorUnits );
		const rounded =
			Math.floor( magnitude / factor ) +
			( magnitude % factor >= factor / 2 ? 1 : 0 );
		decimalPrice = priceMinorUnitsToString( {
			minorUnits: price.minorUnits < 0 ? -rounded : rounded,
			decimals: precision,
		} );
	}
	const [ integer, fraction = '' ] = decimalPrice.split( '.' );
	const paddedFraction = fraction.padEnd( precision, '0' );
	const grouped = integer.replace(
		/\B(?=(\d{3})+(?!\d))/g,
		() => currency.thousandSeparator
	);
	const formatted = paddedFraction
		? grouped + currency.decimalSeparator + paddedFraction
		: grouped;
	return currency.priceFormat.replace( /%[12]\$s/g, ( placeholder ) =>
		placeholder === '%1$s' ? currency.symbol : formatted
	);
}
