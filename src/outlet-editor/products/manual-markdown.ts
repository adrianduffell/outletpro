/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { __ } from '@wordpress/i18n';
import { getMarkdownPrice } from '../../data/products/markdown';
import { normalizePrice } from '../../data/products/normalize-price';
import { parsePriceString } from '../../data/products/parse-price-string';
import { priceMinorUnitsToString } from '../../data/products/price-minor-units-to-string';
import { subtractPrices } from '../../data/products/subtract-prices';
import type {
	PriceMinorUnits,
	RestProduct,
	RestVariation,
} from '../../data/products/types';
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
					parsePriceString( record.regular_price ),
					level,
					precision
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
	edits: Partial< RestVariation > | undefined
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
	const regular = parsePriceString( record.regular_price );
	const sale = parsePriceString( record.sale_price );
	// At the lower stored precision, one operand remains an exact integer.
	const decimals = Math.min( regular.decimals, sale.decimals );
	return {
		...record,
		on_sale:
			sale.minorUnits > 0 &&
			sale.minorUnits / 10 ** ( sale.decimals - decimals ) <
				regular.minorUnits / 10 ** ( regular.decimals - decimals ),
	};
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
					regular = parsePriceString( record.regular_price );
				} catch {
					return false;
				}
				try {
					price = getMarkdownPrice( regular, level, precision );
				} catch {
					return false;
				}
				if ( price.minorUnits <= 0 ) {
					return false;
				}
				let sale: PriceMinorUnits | null = null;
				const salePrice =
					record.sale_price === '' ? '0' : record.sale_price;
				if ( record.on_sale ) {
					try {
						sale = parsePriceString( salePrice );
					} catch {
						return false;
					}
				}
				const decimals = Math.min(
					sale?.decimals ?? precision,
					precision
				);
				const matchesSavedPrice =
					sale !== null &&
					sale.minorUnits / 10 ** ( sale.decimals - decimals ) ===
						price.minorUnits / 10 ** ( precision - decimals );
				if ( settings?.outletpro_auto_markdown !== true ) {
					return matchesSavedPrice;
				}
				const ladder = settings.outletpro_automarkdown_ladder;
				if ( ladder === undefined ) {
					return matchesSavedPrice;
				}
				const step = [ ...ladder ]
					.reverse()
					.find( ( [ day ] ) => day === 1 );
				if ( step === undefined ) {
					return matchesSavedPrice;
				}
				const automaticPrice = getMarkdownPrice(
					regular,
					step[ 1 ],
					precision
				);
				if (
					sale !== null &&
					sale.minorUnits / 10 ** ( sale.decimals - decimals ) <=
						automaticPrice.minorUnits /
							10 ** ( precision - decimals )
				) {
					return matchesSavedPrice;
				}
				return automaticPrice.minorUnits === price.minorUnits;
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
	// Format the price or savings range across product variations.
	const format = ( values: PriceMinorUnits[] ) => {
		const amounts = values.map(
			( value ) => normalizePrice( value, precision ).minorUnits
		);
		const minimum = formatProductPrice(
			{ minorUnits: Math.min( ...amounts ), decimals: precision },
			currency
		);
		const maximum = formatProductPrice(
			{ minorUnits: Math.max( ...amounts ), decimals: precision },
			currency
		);
		return minimum === maximum ? minimum : `${ minimum }–${ maximum }`;
	};
	return [ ...levels ]
		.sort( ( a, b ) => a - b )
		.map( ( percentage ) => {
			try {
				const regulars = priced.map( ( record ) =>
					parsePriceString( record.regular_price )
				);
				const sales = regulars.map( ( regular ) => {
					const price = getMarkdownPrice(
						regular,
						percentage,
						precision
					);
					if ( price.minorUnits <= 0 ) {
						throw new Error( 'Markdown price must be positive.' );
					}
					return price;
				} );
				const savings = regulars.map( ( regular, index ) =>
					subtractPrices( regular, sales[ index ] )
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
