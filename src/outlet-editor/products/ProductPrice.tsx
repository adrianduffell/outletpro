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
	const enteredPrices = item.regular_price === '' ? null : [ item ];
	const records = hasVariations ? variations.records : enteredPrices;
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
				window.wc.wcSettings.CURRENCY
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
