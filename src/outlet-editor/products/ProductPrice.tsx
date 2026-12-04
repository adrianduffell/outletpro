/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { VisuallyHidden } from '@wordpress/components';
import { store as coreStore, useEntityProp } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { decodeEntities } from '@wordpress/html-entities';
import { RawHTML } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { PRODUCT_ENTITY } from '../../data/products/product-entity';
import useVariations from '../../data/products/useVariations';
import formatEnteredPrices from './price-display';
import usePriceAnimation from './usePriceAnimation';
import type { MarkdownSettings } from './markdown-price';
import type { Product } from './types';
import type { SalePriceUpdate } from '../../data/products/types';
import MarkdownPricePopover from './MarkdownPricePopover';
import {
	getEffectivePrices,
	getMarkdownOptions,
	getSelectedMarkdown,
} from './markdown-options';

export default function ProductPrice( {
	item,
	settings,
	disabled = false,
}: {
	item: Product;
	settings?: MarkdownSettings;
	disabled?: boolean;
} ) {
	const [ outletpro ] = useEntityProp(
		PRODUCT_ENTITY.kind,
		PRODUCT_ENTITY.name,
		'outletpro',
		item.id
	);
	const [ metaData ]: [
		Product[ 'meta_data' ] | undefined,
		unknown,
		unknown,
	] = useEntityProp(
		PRODUCT_ENTITY.kind,
		PRODUCT_ENTITY.name,
		'meta_data',
		item.id
	);
	const [ pendingValue, setPending ] = useEntityProp(
		PRODUCT_ENTITY.kind,
		PRODUCT_ENTITY.name,
		'pending_sale_prices',
		item.id
	);
	const pending: SalePriceUpdate[] | undefined = pendingValue;
	const saving = useSelect(
		( select ) =>
			select( coreStore ).isSavingEntityRecord(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				item.id
			),
		[ item.id ]
	);
	const hasVariations = item.variations.length > 0;
	const variations = useVariations(
		hasVariations ? item.id : null,
		JSON.stringify( [
			settings?.outletpro_auto_markdown,
			settings?.outletpro_markdown_levels,
		] )
	);
	const enteredPrices = item.regular_price === '' ? null : [ item ];
	const records = hasVariations ? variations.records : enteredPrices;
	const membership = outletpro?.is_outlet === true;
	const disableAutoMarkdown = metaData?.find(
		( meta ) => meta.key === '_outletpro_disable_auto_markdown'
	)?.value;
	const markdownSettings =
		membership &&
		// Product is not already in outlet.
		item.outletpro.is_outlet === false &&
		! Array.of< unknown >( true, '1' ).includes( disableAutoMarkdown )
			? settings
			: undefined;
	const waiting = hasVariations && variations.records === null;
	const status = variations.error
		? __( 'Price unavailable', 'outletpro' )
		: __( 'Loading price…', 'outletpro' );
	const prepared = ( () => {
		if ( records === null ) {
			return { price: null, options: [], selected: undefined };
		}
		try {
			const currency = window.wc.wcSettings.CURRENCY;
			const effective = getEffectivePrices(
				records,
				pending,
				markdownSettings,
				currency.precision
			);
			const visible = ! hasVariations
				? records
				: records.filter(
						( record ) =>
							( record.status ?? 'publish' ) === 'publish'
					);
			const current = ! hasVariations
				? effective
				: effective.filter(
						( record ) =>
							( record.status ?? 'publish' ) === 'publish'
					);
			const formatted = formatEnteredPrices( current, currency );
			const price =
				pending === undefined
					? formatEnteredPrices( visible, currency, markdownSettings )
					: {
							regular: formatEnteredPrices(
								visible.map( ( record ) => ( {
									...record,
									on_sale: false,
								} ) ),
								currency
							).regular,
							sale: formatted.sale ?? formatted.regular,
						};
			const options =
				membership && item.canEdit
					? getMarkdownOptions(
							records,
							settings?.outletpro_markdown_levels ?? [],
							currency
						)
					: [];
			return {
				price,
				options,
				selected: getSelectedMarkdown( options, effective ),
			};
		} catch {
			// eslint-disable-next-line no-console -- Log formatting failures before showing the safe fallback.
			console.error( 'Product prices could not be formatted.' );
			return {
				price: {
					regular: __( 'Price unavailable', 'outletpro' ),
					sale: null,
				},
				options: [],
				selected: undefined,
			};
		}
	} )();
	const { price, options, selected } = prepared;
	const animation = usePriceAnimation(
		membership,
		price?.sale ?? price?.regular ?? null,
		waiting
	);
	const amounts = price && (
		<span className="outletpro-editor-price-amounts">
			{ price.sale ? (
				<>
					<del aria-hidden="true">{ price.regular }</del>
					<VisuallyHidden as="span">
						{ sprintf(
							/* translators: %s: formatted regular price. */
							__( 'Original price: %s.', 'outletpro' ),
							price.regular
						) }
					</VisuallyHidden>
					<ins
						ref={ animation.ref }
						key={ animation.key }
						className={ animation.className }
						onAnimationEnd={ animation.onAnimationEnd }
					>
						{ price.sale }
					</ins>
				</>
			) : (
				price.regular
			) }
		</span>
	);
	return (
		<div
			className="outletpro-editor-price"
			aria-live="polite"
			aria-atomic="true"
			aria-busy={ waiting && ! variations.error }
		>
			{ waiting && status }
			{ options.length > 0 ? (
				<MarkdownPricePopover
					label={ sprintf(
						/* translators: %s: product name. */
						__( 'Change markdown for %s', 'outletpro' ),
						decodeEntities( item.name )
					) }
					options={ options }
					selected={ selected }
					disabled={ disabled || saving }
					onSelect={ ( option ) => setPending( option.prices ) }
				>
					{ amounts }
				</MarkdownPricePopover>
			) : (
				amounts
			) }

			{ ! waiting && price === null && (
				<RawHTML className="outletpro-editor-price-amounts">
					{ item.price }
				</RawHTML>
			) }
		</div>
	);
}
