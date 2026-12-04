/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { RestVariation, SalePriceUpdate } from '../../data/products/types';
import type { Product } from './types';
import type { MarkdownSettings } from './markdown-price';
import {
	getEffectivePrices,
	getMarkdownOptions,
	getSelectedMarkdown,
} from './markdown-options';
import type { MarkdownOption } from './markdown-options';
import formatEnteredPrices from './price-display';

export default function prepareProductPrice( {
	product,
	records,
	pending,
	isOutlet,
	metaData,
	settings,
	optionLevels,
	currency,
}: {
	product: Pick< Product, 'variations' | 'outletpro' | 'canEdit' >;
	records: RestVariation[] | null;
	pending?: SalePriceUpdate[];
	isOutlet: boolean;
	metaData?: Product[ 'meta_data' ];
	settings?: MarkdownSettings;
	optionLevels?: number[];
	currency: Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ];
} ): {
	price: ReturnType< typeof formatEnteredPrices > | null;
	options: MarkdownOption[];
	resetPrices: SalePriceUpdate[];
	selected: number | undefined;
} {
	if ( records === null ) {
		return {
			price: null,
			options: [],
			resetPrices: [],
			selected: undefined,
		};
	}
	const disabled = metaData?.find(
		( meta ) => meta.key === '_outletpro_disable_auto_markdown'
	)?.value;
	const automatic =
		isOutlet &&
		product.outletpro.is_outlet === false &&
		! Array.of< unknown >( true, '1' ).includes( disabled )
			? settings
			: undefined;
	const effective = getEffectivePrices(
		records,
		pending,
		automatic,
		currency.precision
	);
	const visible = records.filter(
		( record ) =>
			product.variations.length === 0 ||
			( record.status ?? 'publish' ) === 'publish'
	);
	const current = effective.filter(
		( record ) =>
			product.variations.length === 0 ||
			( record.status ?? 'publish' ) === 'publish'
	);
	const formatted = formatEnteredPrices( current, currency );
	const previewed = current.some(
		( record, index ) =>
			record.sale_price !== visible[ index ].sale_price ||
			record.on_sale !== visible[ index ].on_sale
	);
	const price =
		( pending !== undefined || previewed ) &&
		current.some( ( record ) => record.on_sale )
			? {
					regular: formatEnteredPrices(
						visible.map( ( record ) => ( {
							...record,
							on_sale: false,
						} ) ),
						currency
					).regular,
					sale: formatted.sale ?? formatted.regular,
				}
			: formatted;
	const options =
		isOutlet && product.canEdit
			? getMarkdownOptions(
					records,
					optionLevels ?? settings?.outletpro_markdown_levels ?? [],
					currency
				)
			: [];
	return {
		price,
		options,
		resetPrices: records.map( ( record ) => ( {
			id: record.id,
			sale_price: '',
		} ) ),
		selected: getSelectedMarkdown( options, effective ),
	};
}
