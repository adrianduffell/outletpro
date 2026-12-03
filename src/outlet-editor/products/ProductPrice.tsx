/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { useEntityProp } from '@wordpress/core-data';
import { RawHTML } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { PRODUCT_ENTITY } from '../../data/products/product-entity';
import { calculateMarkdownPrice, formatProductPrice } from './markdown-price';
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
	const markdownPrice =
		outletpro?.is_outlet === true && settings
			? calculateMarkdownPrice(
					item,
					settings,
					window.wc.wcSettings.CURRENCY.precision
				)
			: null;
	const currency = markdownPrice ? window.wc.wcSettings.CURRENCY : null;
	const regular =
		markdownPrice && currency
			? formatProductPrice( markdownPrice.regular, currency )
			: '';
	const sale =
		markdownPrice && currency
			? formatProductPrice( markdownPrice.sale, currency )
			: '';
	return (
		<div
			className="outletpro-editor-price"
			aria-live="polite"
			aria-atomic="true"
		>
			{ markdownPrice ? (
				<div className="outletpro-editor-price-amounts">
					<del aria-hidden="true">{ regular }</del>
					<span className="screen-reader-text">
						{ sprintf(
							/* translators: %s: formatted regular price. */ __(
								'Original price: %s.',
								'outletpro'
							),
							regular
						) }
					</span>
					<ins>{ sale }</ins>
				</div>
			) : (
				<RawHTML className="outletpro-editor-price-amounts">
					{ item.price }
				</RawHTML>
			) }
		</div>
	);
}
