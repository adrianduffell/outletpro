/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { RawHTML } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import useVariations from '../../data/products/useVariations';
import formatEnteredPrices from './price-display';
import type { Product } from './types';

export default function ProductPrice( { item }: { item: Product } ) {
	const hasVariations = item.variations.length > 0;
	const variations = useVariations( hasVariations ? item.id : null );
	let records = variations.records;
	if ( ! hasVariations ) {
		records = item.regular_price === '' ? null : [ item ];
	}
	const price =
		records === null
			? null
			: formatEnteredPrices( records, window.wc.wcSettings.CURRENCY );
	const waiting = hasVariations && variations.records === null;
	const status = variations.error
		? __( 'Price unavailable', 'outletpro' )
		: __( 'Loading price…', 'outletpro' );
	return (
		<div
			className="outletpro-editor-price"
			aria-live="polite"
			aria-atomic="true"
			aria-busy={ waiting && ! variations.error }
		>
			{ waiting && status }
			{ price && (
				<div className="outletpro-editor-price-amounts">
					{ price.sale ? (
						<>
							<del aria-hidden="true">{ price.regular }</del>
							<span className="screen-reader-text">
								{ sprintf(
									/* translators: %s: formatted regular price. */
									__( 'Original price: %s.', 'outletpro' ),
									price.regular
								) }
							</span>
							<ins>{ price.sale }</ins>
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
