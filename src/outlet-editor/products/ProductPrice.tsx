/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { VisuallyHidden } from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';
import { useDispatch, useRegistry, useSelect } from '@wordpress/data';
import { decodeEntities } from '@wordpress/html-entities';
import { RawHTML } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { PRODUCT_ENTITY } from '../../data/products/product-entity';
import useVariations from '../../data/products/useVariations';
import { getVariationEntity } from '../../data/products/variation-entity';
import type { RestProduct, RestVariation } from '../../data/products/types';
import MarkdownPricePopover from './MarkdownPricePopover';
import MarkdownPriceOptions from './MarkdownPriceOptions';
import {
	getManualMarkdownMeta,
	getMarkdownEdits,
	getMarkdownOptions,
	getPendingPriceRecord,
	getSelectedMarkdown,
} from './manual-markdown';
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
	const registry = useRegistry();
	const { editEntityRecord } = useDispatch( coreStore );
	const hasVariations = item.variations.length > 0;
	const variations = useVariations( hasVariations ? item.id : null );
	const entity = hasVariations ? getVariationEntity( item ) : PRODUCT_ENTITY;
	const state = useSelect(
		( select ) => {
			const data = select( coreStore );
			const product =
				data.getEntityRecord< RestProduct >(
					PRODUCT_ENTITY.kind,
					PRODUCT_ENTITY.name,
					item.id
				) ?? item;
			const productEdits = data.getEntityRecordEdits(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				item.id
			);
			const records = hasVariations ? variations.records : [ product ];
			return {
				product,
				productEdits,
				saving:
					data.isSavingEntityRecord(
						PRODUCT_ENTITY.kind,
						PRODUCT_ENTITY.name,
						item.id
					) ||
					( records ?? [] ).some( ( record ) =>
						data.isSavingEntityRecord(
							entity.kind,
							entity.name,
							record.id
						)
					),
				autoMarkdown:
					( data.getEntityRecordEdits( 'root', 'site' )
						?.outletpro_auto_markdown ??
						settings?.outletpro_auto_markdown ) === true,
			};
		},
		[
			item,
			hasVariations,
			variations.records,
			entity.kind,
			entity.name,
			settings,
		]
	);
	const { product, productEdits, saving, autoMarkdown } = state;
	const editedProduct: RestProduct = { ...product, ...productEdits };
	const enteredPrices =
		editedProduct.regular_price === '' ? null : [ product ];
	const savedRecords = hasVariations ? variations.records : enteredPrices;
	const recordEdits = useSelect(
		( select ) =>
			savedRecords?.map( ( record ) =>
				select( coreStore ).getEntityRecordEdits(
					entity.kind,
					entity.name,
					record.id
				)
			) ?? null,
		[ savedRecords, entity.kind, entity.name ]
	);
	const levels = settings?.outletpro_markdown_levels ?? [];
	const { outletpro, meta_data: metaData } = editedProduct;
	const membership = outletpro?.is_outlet === true;
	const canEditMarkdown = membership && item.canEdit;
	const disableAutoMarkdown = metaData?.find(
		( meta ) => meta.key === '_outletpro_disable_auto_markdown'
	)?.value;
	const markdownSettings =
		membership &&
		autoMarkdown &&
		// Product is not already in outlet.
		product.outletpro.is_outlet === false &&
		! Array.of< unknown >( true, '1' ).includes( disableAutoMarkdown )
			? { ...settings, outletpro_auto_markdown: autoMarkdown }
			: undefined;
	const waiting = hasVariations && variations.records === null;
	const status = variations.error
		? __( 'Price unavailable', 'outletpro' )
		: __( 'Loading price…', 'outletpro' );
	const currency = window.wc.wcSettings.CURRENCY;
	const { price, records } = ( () => {
		if ( savedRecords === null ) {
			return { price: null, records: null };
		}
		try {
			const pendingRecords = savedRecords.map( ( record, index ) =>
				getPendingPriceRecord(
					{ ...record, ...recordEdits?.[ index ] },
					recordEdits?.[ index ],
					currency.precision
				)
			);
			const formattedPrice = formatEnteredPrices(
				pendingRecords,
				currency,
				markdownSettings
			);
			return { price: formattedPrice, records: pendingRecords };
		} catch {
			// eslint-disable-next-line no-console -- Log formatting failures before showing the safe fallback.
			console.error( 'Product prices could not be formatted.' );
			return {
				price: {
					regular: __( 'Price unavailable', 'outletpro' ),
					sale: null,
				},
				records: null,
			};
		}
	} )();
	const canOpenMarkdown =
		canEditMarkdown &&
		levels.length > 0 &&
		records?.some( ( record ) => record.regular_price !== '' );
	const amountRef = usePriceAnimation(
		membership,
		price?.sale ?? price?.regular ?? null,
		waiting
	);
	function applyMarkdown( level: number | null ) {
		if ( saving ) {
			return;
		}
		if ( ! item.canEdit ) {
			return;
		}
		// Read current unsaved edits again at the action boundary, then validate the entire choice.
		const data = registry.select( coreStore );
		const parent: RestProduct = {
			...data.getEntityRecord< RestProduct >(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				item.id
			),
			...data.getEntityRecordEdits(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				item.id
			),
		};
		if ( parent.outletpro.is_outlet !== true ) {
			return;
		}
		const current: RestVariation[] = (
			variations.records ?? [ product ]
		).map( ( record ) => ( {
			...data.getEntityRecord< RestVariation >(
				entity.kind,
				entity.name,
				record.id
			),
			...data.getEntityRecordEdits( entity.kind, entity.name, record.id ),
		} ) );
		const edits = getMarkdownEdits( current, level, currency.precision );
		if ( edits.length === 0 ) {
			return;
		}
		const metadata = getManualMarkdownMeta( parent.meta_data );
		registry.batch( () => {
			editEntityRecord(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				item.id,
				{ meta_data: metadata }
			);
			for ( const { id, ...edit } of edits ) {
				editEntityRecord( entity.kind, entity.name, id, edit );
			}
		} );
	}
	function renderMarkdownOptions( onClose: () => void ) {
		if ( records === null ) {
			return null;
		}
		let options: ReturnType< typeof getMarkdownOptions >;
		try {
			options = getMarkdownOptions( records, levels, currency );
		} catch {
			// eslint-disable-next-line no-console -- Log calculation failures before showing the safe fallback.
			console.error( 'Product prices could not be formatted.' );
			return <p>{ __( 'Price unavailable', 'outletpro' ) }</p>;
		}
		const availableLevels = options
			.filter( ( option ) => ! option.disabled )
			.map( ( option ) => option.percentage );
		let selected: number | null;
		try {
			selected = getSelectedMarkdown(
				records,
				availableLevels,
				currency.precision,
				markdownSettings
			);
		} catch {
			// eslint-disable-next-line no-console -- Log calculation failures before showing the safe fallback.
			console.error( 'Product prices could not be formatted.' );
			return <p>{ __( 'Price unavailable', 'outletpro' ) }</p>;
		}
		return (
			<MarkdownPriceOptions
				options={ options }
				selected={ selected }
				disabled={ saving }
				onSelect={ ( option ) => applyMarkdown( option.percentage ) }
				onReset={ () => applyMarkdown( null ) }
				onClose={ onClose }
			/>
		);
	}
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
					</VisuallyHidden>{ ' ' }
					<ins ref={ amountRef }>{ price.sale }</ins>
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
			aria-busy={ hasVariations && variations.isResolving }
		>
			{ waiting && status }
			{ canOpenMarkdown ? (
				<MarkdownPricePopover
					label={ sprintf(
						/* translators: %s: product name. */
						__( 'Change markdown for %s', 'outletpro' ),
						decodeEntities( item.name )
					) }
					disabled={ saving }
					renderContent={ renderMarkdownOptions }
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
