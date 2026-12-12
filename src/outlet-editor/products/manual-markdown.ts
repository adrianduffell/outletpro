/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { __ } from '@wordpress/i18n';
import { getMarkdownPrice } from '../../data/products/markdown';
import { parsePriceString } from '../../data/products/parse-price-string';
import { priceMinorUnitsToString } from '../../data/products/price-minor-units-to-string';
import type { RestProduct, RestVariation } from '../../data/products/types';
import { formatProductPrice } from './markdown-price';
import type { MarkdownSettings } from './markdown-price';

export type MarkdownOption = {
	percentage: number;
	price: string;
	savings: string;
	disabled: boolean;
};

export function getMarkdownEdits(
	records: RestVariation[],
	level: number | null,
	precision: number
) {
	return records
		.filter( ( record ) => record.regular_price !== '' )
		.map( ( record ) => {
			let sale = '';
			if ( level !== null ) {
				const price = getMarkdownPrice(
					parsePriceString( record.regular_price, precision ),
					level
				);
				if ( price.minorUnits <= 0 ) {
					throw new Error( 'Markdown price must be positive.' );
				}
				sale = priceMinorUnitsToString( price );
			}
			return {
				id: record.id,
				sale_price: sale,
				// WooCommerce ignores null sale dates on variation updates.
				date_on_sale_from: '',
				date_on_sale_from_gmt: '',
				date_on_sale_to: '',
				date_on_sale_to_gmt: '',
			};
		} );
}

export function getManualMarkdownMeta( metadata: RestProduct[ 'meta_data' ] ) {
	const key = '_outletpro_disable_auto_markdown';
	if ( metadata.some( ( meta ) => meta.key === key ) ) {
		return metadata.map( ( meta ) =>
			meta.key === key ? { ...meta, value: true } : meta
		);
	}
	return [ ...metadata, { key, value: true } ];
}

export function getPendingPriceRecord(
	record: RestVariation,
	edits: Partial< RestVariation > | undefined,
	precision: number
): RestVariation {
	const pendingSale = [
		edits?.sale_price,
		edits?.date_on_sale_from,
		edits?.date_on_sale_from_gmt,
		edits?.date_on_sale_to,
		edits?.date_on_sale_to_gmt,
	].some( ( value ) => value !== undefined );
	if ( ! pendingSale ) {
		return record;
	}
	if ( record.regular_price === '' ) {
		return { ...record, on_sale: false };
	}
	if ( record.sale_price === '' ) {
		return { ...record, on_sale: false };
	}
	const regular = parsePriceString(
		record.regular_price,
		precision
	).minorUnits;
	const sale = parsePriceString( record.sale_price, precision ).minorUnits;
	return { ...record, on_sale: sale > 0 && sale < regular };
}

export function getSelectedMarkdown(
	records: RestVariation[],
	levels: number[],
	precision: number,
	settings?: MarkdownSettings
): number | null {
	const priced = records.filter( ( record ) => record.regular_price !== '' );
	if ( priced.length === 0 ) {
		return null;
	}
	return (
		levels.find( ( level ) =>
			priced.every( ( record ) => {
				let price: ReturnType< typeof getMarkdownPrice >;
				let regular: ReturnType< typeof parsePriceString >;
				try {
					regular = parsePriceString(
						record.regular_price,
						precision
					);
				} catch {
					return false;
				}
				try {
					price = getMarkdownPrice( regular, level );
				} catch {
					return false;
				}
				if ( price.minorUnits <= 0 ) {
					return false;
				}
				let matchesSavedPrice = false;
				if ( record.on_sale && record.sale_price !== '' ) {
					try {
						matchesSavedPrice =
							parsePriceString( record.sale_price, precision )
								.minorUnits === price.minorUnits;
					} catch {
						matchesSavedPrice = false;
					}
				}
				if ( settings?.outletpro_auto_markdown !== true ) {
					return matchesSavedPrice;
				}
				const automaticLevels = settings.outletpro_markdown_levels;
				if ( automaticLevels === undefined ) {
					return matchesSavedPrice;
				}
				if ( automaticLevels.length === 0 ) {
					return matchesSavedPrice;
				}
				const automaticPrice = getMarkdownPrice(
					regular,
					Math.min( ...automaticLevels )
				);
				const existingSale = record.on_sale
					? Number.parseFloat(
							record.sale_price === '' ? '0' : record.sale_price
						)
					: Infinity;
				if (
					automaticPrice.minorUnits / 10 ** precision <
					existingSale
				) {
					return automaticPrice.minorUnits === price.minorUnits;
				}
				return matchesSavedPrice;
			} )
		) ?? null
	);
}

export function getMarkdownOptions(
	records: RestVariation[],
	levels: number[],
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ]
): MarkdownOption[] {
	const priced = records.filter( ( record ) => record.regular_price !== '' );
	if ( priced.length === 0 ) {
		return [];
	}
	const { precision } = currency;
	const format = ( values: number[] ) => {
		const minimum = formatProductPrice(
			Math.min( ...values ) / 10 ** precision,
			currency
		);
		const maximum = formatProductPrice(
			Math.max( ...values ) / 10 ** precision,
			currency
		);
		return minimum === maximum ? minimum : `${ minimum }–${ maximum }`;
	};
	return [ ...levels ]
		.sort( ( a, b ) => a - b )
		.map( ( percentage ) => {
			try {
				const sales = priced.map( ( record ) => {
					const price = getMarkdownPrice(
						parsePriceString( record.regular_price, precision ),
						percentage
					);
					if ( price.minorUnits <= 0 ) {
						throw new Error( 'Markdown price must be positive.' );
					}
					return price.minorUnits;
				} );
				const savings = priced.map(
					( record, index ) =>
						parsePriceString( record.regular_price, precision )
							.minorUnits - sales[ index ]
				);
				return {
					percentage,
					price: format( sales ),
					savings: format( savings ),
					disabled: false,
				};
			} catch {
				// Invalid choices are disabled before any entity edits can be staged.
				return {
					percentage,
					price: __( 'Price unavailable', 'outletpro' ),
					savings: '—',
					disabled: true,
				};
			}
		} );
}
