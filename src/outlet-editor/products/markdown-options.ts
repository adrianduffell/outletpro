/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { RestVariation, SalePriceUpdate } from '../../data/products/types';
import { calculateMarkdownPrice, calculateSalePrice } from './markdown-price';
import type { MarkdownSettings } from './markdown-price';
import { formatRange } from './price-display';

export type MarkdownOption = {
	percentage: number;
	price: string;
	savings: string;
	prices: SalePriceUpdate[];
};

export function getMarkdownOptions(
	records: RestVariation[],
	levels: number[],
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ]
): MarkdownOption[] {
	return levels
		.slice()
		.sort( ( a, b ) => a - b )
		.flatMap( ( percentage ) => {
			const prices = records.flatMap( ( record ) => {
				const price = calculateSalePrice(
					record.regular_price,
					percentage,
					currency.precision
				);
				return price === null ? [] : [ { id: record.id, ...price } ];
			} );
			if ( prices.length === 0 ) {
				return [];
			}
			return [
				{
					percentage,
					price: formatRange(
						prices.map( ( price ) => price.sale ),
						currency
					),
					savings: formatRange(
						prices.map( ( price ) => price.regular - price.sale ),
						currency
					),
					prices: prices.map( ( price ) => ( {
						id: price.id,
						sale_price: price.sale.toFixed( currency.precision ),
					} ) ),
				},
			];
		} );
}

export function getEffectivePrices(
	records: RestVariation[],
	pending: SalePriceUpdate[] | undefined,
	settings: MarkdownSettings | undefined,
	precision: number
): RestVariation[] {
	return records.map( ( record ) => {
		const update = pending?.find( ( price ) => price.id === record.id );
		if ( update ) {
			return {
				...record,
				sale_price: update.sale_price,
				on_sale: update.sale_price !== '',
			};
		}
		if ( pending !== undefined ) {
			return record;
		}
		if ( settings === undefined ) {
			return record;
		}
		const price = calculateMarkdownPrice(
			{
				...record,
				type: 'simple',
				outletpro: { is_outlet: false },
			},
			settings,
			precision
		);
		return price === null
			? record
			: {
					...record,
					sale_price: price.sale.toFixed( precision ),
					on_sale: true,
				};
	} );
}

export function getSelectedMarkdown(
	options: MarkdownOption[],
	records: RestVariation[]
): number | undefined {
	return options.find( ( option ) =>
		option.prices.every( ( price ) => {
			const record = records.find( ( item ) => item.id === price.id );
			if ( ! record?.on_sale ) {
				return false;
			}
			// WooCommerce may serialize an active zero sale as an empty string.
			const sale =
				record.sale_price === ''
					? 0
					: Number.parseFloat( record.sale_price );
			return sale === Number.parseFloat( price.sale_price );
		} )
	)?.percentage;
}
