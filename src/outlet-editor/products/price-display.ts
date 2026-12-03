/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { RestProduct } from '../../data/products/types';
import { formatProductPrice } from './markdown-price';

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
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ]
): { regular: string; sale: string | null } {
	const prices = records
		.filter( ( record ) => record.regular_price !== '' )
		.map( ( record ) => {
			const regular = parseEnteredPrice( record.regular_price );
			const sale = record.sale_price === '' ? '0' : record.sale_price;
			return {
				regular,
				current: record.on_sale ? parseEnteredPrice( sale ) : regular,
				onSale: record.on_sale,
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
	return samePrices && onSale
		? {
				regular: formatRange(
					prices.map( ( price ) => price.regular ),
					currency
				),
				sale: current,
			}
		: { regular: current, sale: null };
}
