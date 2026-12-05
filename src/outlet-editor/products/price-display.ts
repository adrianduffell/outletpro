/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { RestProduct } from '../../data/products/types';
import { calculateMarkdownPrice, formatProductPrice } from './markdown-price';
import type { MarkdownSettings } from './markdown-price';

export function getMarkdownPreviewSettings(
	product: Pick< RestProduct, 'outletpro' | 'meta_data' >,
	membership: boolean,
	settings?: MarkdownSettings
): MarkdownSettings | undefined {
	if ( ! membership ) {
		return undefined;
	}
	// Product is not already in outlet.
	if ( product.outletpro.is_outlet !== false ) {
		return undefined;
	}
	const disableAutoMarkdown = product.meta_data.find(
		( meta ) => meta.key === '_outletpro_disable_auto_markdown'
	)?.value;
	if ( Array.of< unknown >( true, '1' ).includes( disableAutoMarkdown ) ) {
		return undefined;
	}
	return settings;
}

export function parseEnteredPrice( value: string ): number {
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
			const markdown = settings
				? calculateMarkdownPrice(
						{
							...record,
							type: 'simple',
							outletpro: { is_outlet: false },
						},
						settings,
						currency.precision
					)
				: null;
			return {
				regular,
				current: markdown?.sale ?? current,
				onSale: record.on_sale,
				changed: markdown !== null,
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
