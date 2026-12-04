/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { RestProduct } from '../../data/products/types';
import { calculateMarkdownPrice, formatProductPrice } from './markdown-price';
import type { MarkdownSettings } from './markdown-price';

type Currency = Window[ 'wc' ][ 'wcSettings' ][ 'CURRENCY' ];
type EnteredPrice = Pick<
	RestProduct,
	'regular_price' | 'sale_price' | 'on_sale'
>;
export type MarkdownOption = { level: number | null; price: string };
export type ProductPricing = {
	regular: number | null;
	display:
		| { status: 'ready'; regular: string; sale: string | null }
		| { status: 'loading' | 'unavailable' | 'fallback' };
	options: MarkdownOption[];
	selected: MarkdownOption | null;
};

function readPrice( value: string ): number | null {
	const amount = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(
		value.trim()
	)
		? Number.parseFloat( value )
		: NaN;
	return Number.isFinite( amount ) ? amount : null;
}

function formatRange( values: number[], currency: Currency ): string {
	const minimum = formatProductPrice( Math.min( ...values ), currency );
	const maximum = formatProductPrice( Math.max( ...values ), currency );
	return minimum === maximum ? minimum : `${ minimum }–${ maximum }`;
}

export function getProductPricing(
	records: EnteredPrice[],
	currency: Currency,
	settings?: MarkdownSettings,
	presetLevels: number[] = []
): ProductPricing {
	const resolved = records
		.filter( ( record ) => record.regular_price !== '' )
		.map( ( record ) => {
			const regular = readPrice( record.regular_price );
			if ( regular === null ) {
				return null;
			}
			let current = regular;
			if ( record.on_sale ) {
				const sale =
					record.sale_price === ''
						? 0
						: readPrice( record.sale_price );
				if ( sale === null ) {
					return null;
				}
				current = sale;
			}
			const markdown = settings
				? calculateMarkdownPrice(
						{
							...record,
							sale_price: record.sale_price.trim(),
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
				sale:
					markdown === null
						? record.sale_price
						: markdown.sale.toFixed( currency.precision ),
				onSale: record.on_sale,
				changed: markdown !== null,
			};
		} );
	const prices = resolved.filter( ( price ) => price !== null );
	const regular = readPrice( records[ 0 ]?.regular_price ?? '' );
	const options: MarkdownOption[] = [];
	if ( regular !== null && regular > 0 ) {
		options.push( { level: 0, price: '' } );
		for ( const level of [ ...new Set( presetLevels ) ].sort(
			( a, b ) => a - b
		) ) {
			const markdown = calculateMarkdownPrice(
				{
					type: 'simple',
					outletpro: { is_outlet: false },
					regular_price: records[ 0 ].regular_price,
					sale_price: '',
					on_sale: false,
				},
				{
					outletpro_auto_markdown: true,
					outletpro_markdown_levels: [ level ],
				},
				currency.precision
			);
			if ( markdown === null ) {
				continue;
			}
			if ( markdown.sale <= 0 ) {
				continue;
			}
			options.push( {
				level,
				price: markdown.sale.toFixed( currency.precision ),
			} );
		}
	}
	const sale = prices[ 0 ]?.sale ?? records[ 0 ]?.sale_price ?? '';
	const amount = readPrice( sale );
	let selected =
		options.find(
			( option ) =>
				option.price === sale ||
				( amount !== null && readPrice( option.price ) === amount )
		) ?? null;
	if ( options.length > 0 && selected === null ) {
		selected = { level: null, price: sale };
		options.push( selected );
		options.sort(
			( a, b ) =>
				( readPrice( b.price ) ?? regular ?? 0 ) -
				( readPrice( a.price ) ?? regular ?? 0 )
		);
	}
	let display: ProductPricing[ 'display' ] = { status: 'unavailable' };
	if ( prices.length === resolved.length ) {
		const current =
			prices.length > 0
				? formatRange(
						prices.map( ( price ) => price.current ),
						currency
					)
				: '';
		const samePrices = prices.every(
			( price ) =>
				price.regular === prices[ 0 ].regular &&
				price.current === prices[ 0 ].current
		);
		const onSale = prices.some( ( price ) => price.onSale );
		const changed = prices.some( ( price ) => price.changed );
		display =
			changed || ( samePrices && onSale )
				? {
						status: 'ready',
						regular: formatRange(
							prices.map( ( price ) => price.regular ),
							currency
						),
						sale: current,
					}
				: { status: 'ready', regular: current, sale: null };
	}
	return { regular, display, options, selected };
}
