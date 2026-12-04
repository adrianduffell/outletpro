/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { Button, Dropdown } from '@wordpress/components';
import { store as coreStore, useEntityProp } from '@wordpress/core-data';
import { useDispatch, useSelect } from '@wordpress/data';
import { useState } from '@wordpress/element';
import { decodeEntities } from '@wordpress/html-entities';
import { __, sprintf } from '@wordpress/i18n';
import type { MouseEvent } from 'react';
import { PRODUCT_ENTITY } from '../../data/products/product-entity';
import type { RestProduct } from '../../data/products/types';
import { formatProductPrice } from './markdown-price';
import type { MarkdownSettings } from './markdown-price';
import MarkdownControl from './MarkdownControl';
import { parseEnteredPrice } from './price-display';
import ProductPrice from './ProductPrice';
import type { Product } from './types';

type SalePriceProps = {
	item: Product;
	settings?: MarkdownSettings;
};

export default function SalePrice( { item, settings }: SalePriceProps ) {
	let regularPrice: number;
	try {
		regularPrice = parseEnteredPrice( item.regular_price );
	} catch {
		return <ProductPrice item={ item } settings={ settings } />;
	}
	const editable = item.canEdit && item.type === 'simple' && regularPrice > 0;
	if ( ! editable ) {
		return <ProductPrice item={ item } settings={ settings } />;
	}
	return <EditableSalePrice item={ item } settings={ settings } />;
}

function EditableSalePrice( { item, settings }: SalePriceProps ) {
	const [ anchor, setAnchor ] = useState< Element | null >( null );
	const { kind, name } = PRODUCT_ENTITY;
	const { saved, edits, saving } = useSelect(
		( select ) => {
			const data = select( coreStore );
			return {
				saved: data.getEntityRecord< RestProduct >(
					kind,
					name,
					item.id
				),
				edits: data.getEntityRecordEdits( kind, name, item.id ),
				saving: data.isSavingEntityRecord( kind, name, item.id ),
			};
		},
		[ kind, name, item.id ]
	);
	const { editEntityRecord } = useDispatch( coreStore );
	const [ markdownLevels ]: [ number[] | undefined, unknown, unknown ] =
		useEntityProp( 'root', 'site', 'outletpro_markdown_levels' );
	const product = { ...( saved ?? item ), ...edits };
	const currency = window.wc.wcSettings.CURRENCY;
	const regularPrice = decodeEntities(
		formatProductPrice( parseFloat( product.regular_price ), currency )
	);
	const priceStyle = {
		width: `${ regularPrice.length * 2 + 2 }ch`,
	};
	const sale = product.sale_price;
	const preview =
		edits?.sale_price !== undefined ||
		edits?.date_on_sale_from === null ||
		edits?.date_on_sale_to === null;
	const price = (
		<div
			style={ {
				...priceStyle,
				display: 'inline-block',
				textAlign: 'center',
			} }
		>
			<ProductPrice
				item={ {
					...item,
					...product,
					outletpro: ( saved ?? item ).outletpro,
					on_sale: preview ? sale !== '' : product.on_sale,
				} }
				settings={ preview ? undefined : settings }
			/>
		</div>
	);
	if ( product.outletpro.is_outlet !== true ) {
		return price;
	}
	return (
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
					style={ {
						padding: 0,
						height: 'auto',
						minHeight: 24,
						color: 'inherit',
						fontWeight: 400,
					} }
					variant="tertiary"
					disabled={ saving }
					aria-haspopup="dialog"
					aria-expanded={ isOpen }
					aria-label={ sprintf(
						/* translators: %s: product name. */
						__( 'Edit sale price for %s', 'outletpro' ),
						decodeEntities( item.name )
					) }
					onClick={ ( event: MouseEvent< HTMLButtonElement > ) => {
						setAnchor(
							event.currentTarget.closest( 'td' ) ??
								event.currentTarget
						);
						onToggle();
					} }
				>
					{ price }
				</Button>
			) }
			renderContent={ ( { onClose } ) => (
				<MarkdownControl
					onClose={ onClose }
					sale={ sale }
					regular={ product.regular_price }
					markdownLevels={ markdownLevels ?? [] }
					disabled={ saving }
					precision={ currency.precision }
					onChange={ ( value ) =>
						editEntityRecord( kind, name, item.id, {
							sale_price: value,
							date_on_sale_from: null,
							date_on_sale_to: null,
						} )
					}
				/>
			) }
		/>
	);
}
