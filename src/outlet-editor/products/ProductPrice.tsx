/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { VisuallyHidden } from '@wordpress/components';
import { store as coreStore, useEntityProp } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { RawHTML } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { PRODUCT_ENTITY } from '../../data/products/product-entity';
import useVariations from '../../data/products/useVariations';
import formatEnteredPrices from './price-display';
import usePriceAnimation from './usePriceAnimation';
import type { MarkdownSettings } from './markdown-price';
import type { Product } from './types';

export default function ProductPrice( {
	item,
	settings,
}: {
	item: Product;
	settings?: MarkdownSettings;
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
	const autoMarkdown = useSelect(
		( select ) => {
			const edits = select( coreStore ).getEntityRecordEdits(
				'root',
				'site'
			);
			return (
				( edits?.outletpro_auto_markdown ??
					settings?.outletpro_auto_markdown ) === true
			);
		},
		[ settings?.outletpro_auto_markdown ]
	);
	const hasVariations = item.variations.length > 0;
	const variations = useVariations( hasVariations ? item.id : null );
	const enteredPrices = item.regular_price === '' ? null : [ item ];
	const records = hasVariations ? variations.records : enteredPrices;
	const membership = outletpro?.is_outlet === true;
	const disableAutoMarkdown = metaData?.find(
		( meta ) => meta.key === '_outletpro_disable_auto_markdown'
	)?.value;
	const markdownSettings =
		membership &&
		autoMarkdown &&
		// Product is not already in outlet.
		item.outletpro.is_outlet === false &&
		! Array.of< unknown >( true, '1' ).includes( disableAutoMarkdown )
			? { ...settings, outletpro_auto_markdown: autoMarkdown }
			: undefined;
	const waiting = hasVariations && variations.records === null;
	const status = variations.error
		? __( 'Price unavailable', 'outletpro' )
		: __( 'Loading price…', 'outletpro' );
	const price = ( () => {
		if ( records === null ) {
			return null;
		}
		try {
			return formatEnteredPrices(
				records,
				window.wc.wcSettings.CURRENCY,
				markdownSettings
			);
		} catch {
			// eslint-disable-next-line no-console -- Log formatting failures before showing the safe fallback.
			console.error( 'Product prices could not be formatted.' );
			return {
				regular: __( 'Price unavailable', 'outletpro' ),
				sale: null,
			};
		}
	} )();
	const amountRef = usePriceAnimation(
		membership,
		price?.sale ?? price?.regular ?? null,
		waiting
	);
	return (
		<div
			className="outletpro-editor-price"
			aria-live="polite"
			aria-atomic="true"
			aria-busy={ hasVariations && variations.isResolving }
		>
			{ waiting && status }
			{ price && (
				<div className="outletpro-editor-price-amounts">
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
							<ins ref={ amountRef }>{ price.sale }</ins>
						</>
					) : (
						price.regular
					) }
				</div>
			) }
			{ ! waiting && price === null && (
				<RawHTML className="outletpro-editor-price-amounts">
					{ item.price }
				</RawHTML>
			) }
		</div>
	);
}
