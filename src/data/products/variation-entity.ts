/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { store as coreStore } from '@wordpress/core-data';
import { dispatch, select } from '@wordpress/data';
import { decodeEntities } from '@wordpress/html-entities';
import { __, sprintf } from '@wordpress/i18n';
import type { RestProduct } from './types';

export function getVariationEntity(
	product: Pick< RestProduct, 'id' | 'name' >
) {
	return {
		kind: 'outletpro',
		name: `product-variation-${ product.id }`,
		label: __( 'Product variations', 'outletpro' ),
		getTitle: ( record: { id: number } ) =>
			sprintf(
				/* translators: 1: product name, 2: variation ID. */
				__( '%1$s — Variation #%2$d', 'outletpro' ),
				decodeEntities( product.name ),
				record.id
			),
		baseURL: `/wc/v3/products/${ product.id }/variations`,
		baseURLParams: {
			context: 'edit',
			_fields: 'id,regular_price,sale_price,on_sale',
		},
	};
}

export function registerVariationEntity(
	product: Pick< RestProduct, 'id' | 'name' >,
	registry = { dispatch, select }
) {
	const entity = getVariationEntity( product );
	if (
		registry.select( coreStore ).getEntityConfig( entity.kind, entity.name )
	) {
		return;
	}
	registry.dispatch( coreStore ).addEntities( [ entity ] );
}
