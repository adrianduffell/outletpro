/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { store as coreStore } from '@wordpress/core-data';
import { dispatch, resolveSelect, select } from '@wordpress/data';

export const VARIATION_QUERY = { per_page: -1, status: 'any' };

export function getVariationEntity( productId: number ) {
	// Native variation routes are scoped to a parent, so their caches are too.
	return {
		kind: 'outletpro',
		name: `product-variations-${ productId }`,
		baseURL: `/wc/v3/products/${ productId }/variations`,
		baseURLParams: {
			context: 'edit',
			_fields: 'id,status,regular_price,sale_price,on_sale',
		},
	};
}

export async function invalidateVariationPrices(
	productId: number,
	registry = { dispatch, resolveSelect, select }
): Promise< void > {
	const { kind, name } = getVariationEntity( productId );
	if (
		registry.select( coreStore ).getEntityConfig( kind, name ) === undefined
	) {
		return;
	}
	// Finish an active read first so its old response cannot overwrite the refresh.
	if (
		registry
			.select( coreStore )
			.isResolving( 'getEntityRecords', [ kind, name, VARIATION_QUERY ] )
	) {
		await registry
			.resolveSelect( coreStore )
			.getEntityRecords( kind, name, VARIATION_QUERY );
	}
	// Clear the query as well as its resolution: a failed refresh must not expose stale prices.
	registry
		.dispatch( coreStore )
		.receiveEntityRecords( kind, name, [], VARIATION_QUERY, true );
}
