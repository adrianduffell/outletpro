/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { comparePrices } from '../../data/products/compare-prices';
import { getMarkdownPrice } from '../../data/products/markdown';
import { normalizePrice } from '../../data/products/normalize-price';
import { parsePriceString } from '../../data/products/parse-price-string';
import type { PriceMinorUnits, RestProduct } from '../../data/products/types';
import { formatProductPrice } from './markdown-price';
import type { MarkdownSettings } from './markdown-price';

// Format the price range across product variations.
function formatRange(
	values: PriceMinorUnits[],
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ]
): string {
	const { precision } = currency;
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
}

export default function formatEnteredPrices(
	records: Pick< RestProduct, 'regular_price' | 'sale_price' | 'on_sale' >[],
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ],
	settings?: MarkdownSettings
): { regular: string; sale: string | null } {
	const prices = records
		.filter( ( record ) => record.regular_price !== '' )
		.map( ( record ) => {
			const regular = parsePriceString( record.regular_price );
			const sale = record.sale_price === '' ? '0' : record.sale_price;
			const current = record.on_sale ? parsePriceString( sale ) : regular;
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
			if ( regular.minorUnits <= 0 ) {
				return price;
			}
			const { precision } = currency;
			// WooCommerce can store more decimals than the currency setting.
			const discounted = getMarkdownPrice(
				regular,
				step[ 1 ],
				precision
			);
			if ( record.on_sale && comparePrices( current, discounted ) <= 0 ) {
				return price;
			}
			return {
				...price,
				current: discounted,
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
			comparePrices( price.regular, prices[ 0 ].regular ) === 0 &&
			comparePrices( price.current, prices[ 0 ].current ) === 0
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
