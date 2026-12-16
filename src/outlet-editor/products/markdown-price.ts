/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

export type MarkdownSettings = {
	outletpro_auto_markdown?: boolean;
	outletpro_markdown_levels?: number[];
	outletpro_automarkdown_ladder?: [ number, number ][];
};

function roundPriceUnits( units: number, precision: number ): number {
	const factor = 10 ** precision;
	const scaled = units * factor;
	if ( ! Number.isFinite( scaled ) ) {
		return units;
	}
	return Math.round( scaled + Math.abs( scaled ) * Number.EPSILON ) / factor;
}

export function formatProductPrice(
	amount: number,
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ]
): string {
	const [ integer, fraction ] = roundPriceUnits( amount, currency.precision )
		.toFixed( currency.precision )
		.split( '.' );
	const grouped = integer.replace(
		/\B(?=(\d{3})+(?!\d))/g,
		() => currency.thousandSeparator
	);
	const formatted = fraction
		? grouped + currency.decimalSeparator + fraction
		: grouped;
	return currency.priceFormat.replace( /%[12]\$s/g, ( placeholder ) =>
		placeholder === '%1$s' ? currency.symbol : formatted
	);
}
