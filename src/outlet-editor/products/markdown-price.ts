/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

export type MarkdownSettings = {
	outletpro_auto_markdown?: boolean;
	outletpro_markdown_levels?: number[];
};

const pricePattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

function roundPriceUnits( units: number, precision: number ): number {
	const factor = 10 ** precision;
	const scaled = units * factor;
	if ( ! Number.isFinite( scaled ) ) {
		return units;
	}
	return Math.round( scaled + Math.abs( scaled ) * Number.EPSILON ) / factor;
}

export function calculateMarkdownPrice(
	product: {
		type: string;
		outletpro: { is_outlet?: boolean };
		regular_price: string;
		sale_price: string;
		on_sale: boolean;
	},
	settings: MarkdownSettings,
	precision: number
): { regular: number; sale: number } | null {
	if ( product.type !== 'simple' ) {
		return null;
	}
	if ( product.outletpro.is_outlet !== false ) {
		return null;
	}
	if ( settings.outletpro_auto_markdown !== true ) {
		return null;
	}
	const levels = settings.outletpro_markdown_levels;
	if ( levels === undefined ) {
		return null;
	}
	if ( ! Array.isArray( levels ) ) {
		throw new Error( 'Markdown levels must be an array.' );
	}
	if ( levels.length === 0 ) {
		return null;
	}
	for ( const level of levels ) {
		if ( ! Number.isInteger( level ) ) {
			throw new Error( 'Markdown level must be an integer.' );
		}
		if ( level < 1 ) {
			throw new Error( 'Markdown level is below the allowed range.' );
		}
		if ( level > 100 ) {
			throw new Error( 'Markdown level exceeds the allowed range.' );
		}
	}
	if ( product.regular_price === '' ) {
		return null;
	}
	if ( typeof product.regular_price !== 'string' ) {
		throw new Error( 'Product regular price must be a string.' );
	}
	const regularPrice = product.regular_price.trim();
	if ( ! pricePattern.test( regularPrice ) ) {
		throw new Error( 'Product regular price is invalid.' );
	}
	const regular = Number.parseFloat( regularPrice );
	if ( ! Number.isFinite( regular ) ) {
		throw new Error( 'Product regular price is invalid.' );
	}
	if ( regular <= 0 ) {
		return null;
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
	const scale = 10 ** precision;
	const [ mantissa, exponent ] = regularPrice.toLowerCase().split( 'e' );
	const [ integer, fraction = '' ] = mantissa.split( '.' );
	const digits = integer + fraction;
	const trailingZeros = digits.length - digits.replace( /0+$/, '' ).length;
	const pricePrecision = Math.max(
		0,
		fraction.length -
			( exponent === undefined ? 0 : Number.parseInt( exponent, 10 ) ) -
			trailingZeros
	);
	// Match calculate_sale_price() in PR #1493, including its noise normalization.
	const roundingPrecision = Math.max( 2, 6 - precision );
	const remainingPercent = 100 - Math.min( ...levels );
	const regularUnits = roundPriceUnits( regular * scale, roundingPrecision );
	const normalUnits = roundPriceUnits(
		regular * ( remainingPercent / 100 ) * scale,
		roundingPrecision
	);
	let charmUnits = 0;
	if (
		[ 0, 2, 3 ].includes( precision ) &&
		pricePrecision <= precision &&
		Number.isFinite( regularUnits )
	) {
		const ending = regularUnits % 100;
		if ( [ 95, 99 ].includes( ending ) ) {
			charmUnits = 100 - ending;
		}
	}
	let saleUnits = normalUnits;
	if ( precision === 2 && charmUnits === 1 ) {
		saleUnits = Math.floor( ( normalUnits + 1 ) / 10 ) * 10 - 1;
		if ( saleUnits % 100 === 9 ) {
			saleUnits -= 10;
		}
	} else if ( charmUnits > 0 ) {
		saleUnits =
			( ( regularUnits + charmUnits ) / 100 ) * remainingPercent -
			charmUnits;
	} else if (
		precision === 0 &&
		pricePrecision === 0 &&
		regular >= 1000 &&
		regular % 10 === 0
	) {
		saleUnits = Math.floor( normalUnits / 10 ) * 10;
	} else if ( precision === 2 && pricePrecision === 0 && regular >= 10 ) {
		saleUnits = Math.floor( normalUnits / 50 ) * 50;
	}
	if ( saleUnits <= 0 ) {
		saleUnits = normalUnits;
	}
	if ( ! Number.isFinite( saleUnits ) ) {
		throw new Error( 'Product sale price is invalid.' );
	}
	const sale =
		Math.floor( roundPriceUnits( saleUnits, roundingPrecision ) ) / scale;
	if ( product.on_sale ) {
		// WooCommerce can serialize an active zero sale price as an empty string.
		if ( product.sale_price === '' ) {
			return null;
		}
		if ( ! pricePattern.test( product.sale_price ) ) {
			throw new Error( 'Product sale price is invalid.' );
		}
		const existingSale = Number.parseFloat( product.sale_price );
		if ( ! Number.isFinite( existingSale ) ) {
			throw new Error( 'Product sale price is invalid.' );
		}
		if ( existingSale <= sale ) {
			return null;
		}
	}
	return { regular, sale };
}

export function formatProductPrice(
	amount: number,
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ]
): string {
	const [ integer, fraction ] = amount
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
