/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { Button, Dropdown, VisuallyHidden } from '@wordpress/components';
import { store as coreStore, useEntityRecord } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { RawHTML, useEffect, useId, useState } from '@wordpress/element';
import { decodeEntities } from '@wordpress/html-entities';
import { __, sprintf } from '@wordpress/i18n';
import { pencil } from '@wordpress/icons';
import type { MouseEvent } from 'react';
import { PRODUCT_ENTITY } from '../../data/products/product-entity';
import type { RestProduct } from '../../data/products/types';
import useVariations from '../../data/products/useVariations';
import { formatProductPrice } from './markdown-price';
import type { MarkdownSettings } from './markdown-price';
import MarkdownControl from './MarkdownControl';
import { getProductPricing } from './price-display';
import { getMarkdownEdits } from './price-edits';
import usePriceAnimation from './usePriceAnimation';
import type { Product } from './types';

export default function ProductPrice( {
	item,
	settings,
}: {
	item: Product;
	settings?: MarkdownSettings;
} ) {
	const [ anchor, setAnchor ] = useState< Element | null >( null );
	const priceId = useId();
	const { kind, name } = PRODUCT_ENTITY;
	const { record, edits, edit } = useEntityRecord< RestProduct >(
		kind,
		name,
		item.id
	);
	const { saving, levels } = useSelect(
		( select ) => {
			const data = select( coreStore );
			const pendingSettings: MarkdownSettings | undefined =
				data.getEntityRecordEdits( 'root', 'site' );
			return {
				saving: data.isSavingEntityRecord( kind, name, item.id ),
				levels:
					pendingSettings?.outletpro_markdown_levels ??
					settings?.outletpro_markdown_levels,
			};
		},
		[ kind, name, item.id, settings ]
	);
	const hasVariations = item.variations.length > 0;
	const variations = useVariations(
		hasVariations ? item.id : null,
		JSON.stringify( [
			settings?.outletpro_auto_markdown,
			settings?.outletpro_markdown_levels,
		] )
	);
	const product = record ?? item;
	const entered = { ...product, ...edits };
	const membership = entered.outletpro.is_outlet === true;
	const currency = window.wc.wcSettings.CURRENCY;
	const manual =
		membership &&
		( edits?.sale_price !== undefined ||
			edits?.date_on_sale_from === null ||
			edits?.date_on_sale_to === null );
	const disableAutoMarkdown = entered.meta_data.find(
		( meta ) => meta.key === '_outletpro_disable_auto_markdown'
	)?.value;
	const markdownSettings =
		membership &&
		// Product is not already in outlet.
		product.outletpro.is_outlet === false &&
		! manual &&
		! Array.of< unknown >( true, '1' ).includes( disableAutoMarkdown )
			? settings
			: undefined;
	if ( manual ) {
		entered.on_sale = entered.sale_price !== '';
	}
	let records = variations.records;
	if ( ! hasVariations && product.regular_price !== '' ) {
		records = [ entered ];
	}
	const pricing = getProductPricing(
		records ?? [],
		currency,
		markdownSettings,
		levels
	);
	if ( records === null ) {
		if ( ! hasVariations ) {
			pricing.display = { status: 'fallback' };
		} else {
			pricing.display = {
				status: variations.error ? 'unavailable' : 'loading',
			};
		}
	}
	const { regular, display, options, selected } = pricing;
	const price = display.status === 'ready' ? display : null;
	const waiting = display.status === 'loading';
	const unavailable = display.status === 'unavailable' && ! variations.error;
	useEffect( () => {
		if ( unavailable ) {
			// eslint-disable-next-line no-console -- Log malformed external prices before showing the safe fallback.
			console.error( 'Product prices could not be formatted.' );
		}
	}, [ unavailable, item.id ] );
	const animation = usePriceAnimation(
		membership,
		price?.sale ?? price?.regular ?? null,
		waiting
	);
	function selectLevel( level: number ) {
		const option = options.find(
			( candidate ) => candidate.level === level
		);
		if ( option === undefined ) {
			throw new Error( 'Markdown level is unavailable.' );
		}
		if ( option.price === selected?.price ) {
			return;
		}
		edit( getMarkdownEdits( option.price, entered.meta_data ) );
	}
	const editable =
		item.canEdit &&
		item.type === 'simple' &&
		! hasVariations &&
		regular !== null &&
		regular > 0;
	const width = editable
		? `${ decodeEntities( formatProductPrice( regular, currency ) ).length * 2 + 2 }ch`
		: undefined;
	const amount = (
		<div
			className="outletpro-editor-price"
			id={ priceId }
			style={ { width, textAlign: 'center' } }
			aria-live="polite"
			aria-atomic="true"
			aria-busy={ waiting }
		>
			{ display.status === 'unavailable' &&
				__( 'Price unavailable', 'outletpro' ) }
			{ waiting && __( 'Loading price…', 'outletpro' ) }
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
				</div>
			) }
			{ display.status === 'fallback' && (
				<RawHTML className="outletpro-editor-price-amounts">
					{ item.price }
				</RawHTML>
			) }
		</div>
	);
	if ( ! editable ) {
		return amount;
	}
	const canOpen =
		membership &&
		options.some( ( option ) => option.level !== null && option.level > 0 );
	const label = sprintf(
		/* translators: %s: product name. */
		__( 'Edit price markdown for %s', 'outletpro' ),
		decodeEntities( item.name )
	);
	return (
		<div
			className="outletpro-editor-price-control"
			style={ {
				position: 'relative',
				display: 'inline-flex',
				alignItems: 'center',
				minHeight: 24,
				paddingInline: 24,
			} }
		>
			{ amount }
			{ canOpen && (
				<Dropdown
					focusOnMount={ true }
					popoverProps={ {
						anchor,
						placement: 'bottom-start',
						shift: true,
						resize: false,
						role: 'dialog',
						'aria-label': __( 'Price markdown', 'outletpro' ),
					} }
					renderToggle={ ( { isOpen, onToggle } ) => (
						<Button
							className="outletpro-editor-price-toggle"
							style={ {
								position: 'absolute',
								inset: 0,
								height: '100%',
								padding: 0,
								justifyContent: 'flex-end',
							} }
							icon={ pencil }
							disabled={ saving }
							aria-haspopup="dialog"
							aria-expanded={ isOpen }
							aria-describedby={ priceId }
							aria-label={ label }
							onClick={ ( event: MouseEvent ) => {
								setAnchor(
									event.currentTarget.closest( 'td' ) ??
										event.currentTarget
								);
								onToggle();
							} }
						/>
					) }
					renderContent={ ( { onClose } ) => (
						<MarkdownControl
							onClose={ onClose }
							options={ options }
							selectedLevel={ selected?.level ?? null }
							disabled={ saving }
							onSelect={ selectLevel }
						/>
					) }
				/>
			) }
		</div>
	);
}
