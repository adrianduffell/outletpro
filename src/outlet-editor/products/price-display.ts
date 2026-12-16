/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { getMarkdownPrice } from '../../data/products/markdown';
import { parsePriceString } from '../../data/products/parse-price-string';
import type { RestProduct } from '../../data/products/types';
import { formatProductPrice } from './markdown-price';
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
			const ladder = settings.outletpro_automarkdown_ladder;
			if ( ladder === undefined ) {
				return price;
			}
			const step = [ ...ladder ]
				.reverse()
				.find( ( [ day ] ) => day === 1 );
			if ( step === undefined ) {
				return price;
			}
			if ( regular <= 0 ) {
				return price;
			}
			const { precision } = currency;
			// WooCommerce can store more decimals than the currency setting.
			const discounted = getMarkdownPrice(
				parsePriceString( record.regular_price ),
				step[ 1 ],
				precision
			);
			const existingSale = record.on_sale
				? parsePriceString( sale )
				: null;
			const decimals = Math.min(
				existingSale?.decimals ?? precision,
				precision
			);
			if (
				existingSale !== null &&
				existingSale.minorUnits /
					10 ** ( existingSale.decimals - decimals ) <=
					discounted.minorUnits / 10 ** ( precision - decimals )
			) {
				return price;
			}
			return {
				...price,
				current: discounted.minorUnits / 10 ** precision,
				changed: true,
			};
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
