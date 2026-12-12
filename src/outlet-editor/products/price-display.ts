/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { getMarkdownPrice } from '../../data/products/markdown';
import { parsePriceString } from '../../data/products/parse-price-string';
import type { RestProduct } from '../../data/products/types';
import { formatProductPrice, roundPriceUnits } from './markdown-price';
import type { MarkdownSettings } from './markdown-price';

function parseEnteredPrice( value: string ): number {
	if (
		! /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test( value.trim() )
	) {
		throw new Error( 'Product price is invalid.' );
	}
	const amount = Number.parseFloat( value );
	if ( ! Number.isFinite( amount ) ) {
		throw new Error( 'Product price is invalid.' );
	}
	return amount;
}

function formatRange(
	values: number[],
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ]
): string {
	const minimum = formatProductPrice( Math.min( ...values ), currency );
	const maximum = formatProductPrice( Math.max( ...values ), currency );
	return minimum === maximum ? minimum : `${ minimum }–${ maximum }`;
}

export default function formatEnteredPrices(
	records: Pick< RestProduct, 'regular_price' | 'sale_price' | 'on_sale' >[],
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ],
	settings?: MarkdownSettings
): { regular: string; sale: string | null } {
	const prices = records
		.filter( ( record ) => record.regular_price !== '' )
		.map( ( record ) => {
			const regular = parseEnteredPrice( record.regular_price );
			const sale = record.sale_price === '' ? '0' : record.sale_price;
			const current = record.on_sale
				? parseEnteredPrice( sale )
				: regular;
			const price = {
				regular,
				current,
				onSale: record.on_sale,
				changed: false,
			};
			if ( settings?.outletpro_auto_markdown !== true ) {
				return price;
			}
			const levels = settings.outletpro_markdown_levels;
			if ( levels === undefined ) {
				return price;
			}
			if ( levels.length === 0 ) {
				return price;
			}
			if ( regular <= 0 ) {
				return price;
			}
			const { precision } = currency;
			let regularPrice: ReturnType< typeof parsePriceString >;
			try {
				// Preserve exact minor units near the safe integer limit.
				regularPrice = parsePriceString(
					record.regular_price,
					precision
				);
			} catch ( error ) {
				if ( ! ( error instanceof Error ) ) {
					throw error;
				}
				if (
					error.message !==
					'Product price exceeds the currency precision.'
				) {
					throw error;
				}
				// WooCommerce can store prices with more decimals than the currency setting.
				// Match the server's rounding only when those extra decimals need rounding.
				const roundedRegular = roundPriceUnits(
					regular,
					precision
				).toFixed( precision );
				regularPrice = parsePriceString( roundedRegular, precision );
			}
			const discounted =
				getMarkdownPrice( regularPrice, Math.min( ...levels ) )
					.minorUnits /
				10 ** precision;
			if ( record.on_sale && current <= discounted ) {
				return price;
			}
			return { ...price, current: discounted, changed: true };
		} );
	if ( prices.length === 0 ) {
		return { regular: '', sale: null };
	}
	const current = formatRange(
		prices.map( ( price ) => price.current ),
		currency
	);
	const samePrices = prices.every(
		( price ) =>
			price.regular === prices[ 0 ].regular &&
			price.current === prices[ 0 ].current
	);
	const onSale = prices.some( ( price ) => price.onSale );
	const changed = prices.some( ( price ) => price.changed );
	return changed || ( samePrices && onSale )
		? {
				regular: formatRange(
					prices.map( ( price ) => price.regular ),
					currency
				),
				sale: current,
			}
		: { regular: current, sale: null };
}
