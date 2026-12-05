/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { PriceRecord, SalePriceUpdate } from './types';

/**
 * Identify sale-price edits relative to the saved records.
 *
 * @param savedPrices  Saved product or variation prices.
 * @param editedPrices Edited product or variation prices.
 * @return Sale-price updates for records whose sale price or sale status changed.
 */
export function getSalePriceChanges(
	savedPrices: PriceRecord[],
	editedPrices: PriceRecord[]
): SalePriceUpdate[] {
	const editedIds = new Set< number >();
	return editedPrices.flatMap( ( price ) => {
		if ( editedIds.has( price.id ) ) {
			throw new Error( 'Sale price update is duplicated.' );
		}
		editedIds.add( price.id );
		const original = savedPrices.find( ( item ) => item.id === price.id );
		if ( ! original ) {
			throw new Error( 'Sale price does not belong to this product.' );
		}
		if (
			price.sale_price === original.sale_price &&
			price.on_sale === original.on_sale
		) {
			return [];
		}
		// An active empty sale must be written as zero, since empty updates remove sales.
		const salePrice =
			price.on_sale && price.sale_price === '' ? '0' : price.sale_price;
		return [ { id: price.id, sale_price: salePrice } ];
	} );
}
