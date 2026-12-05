/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { PriceRecord, SalePriceUpdate } from './types';

/**
 * Apply explicit sale-price edits to editor records.
 *
 * @param prices  Current product or variation prices.
 * @param updates Sale prices associated with record IDs; empty strings clear sales.
 * @return Updated records, preserving all other product fields.
 */
export function applySalePriceUpdates< T extends PriceRecord >(
	prices: T[],
	updates: SalePriceUpdate[]
): T[] {
	const updatesById = new Map< number, SalePriceUpdate >();
	for ( const update of updates ) {
		if ( updatesById.has( update.id ) ) {
			throw new Error( 'Sale price update is duplicated.' );
		}
		if ( ! prices.some( ( price ) => price.id === update.id ) ) {
			throw new Error( 'Sale price does not belong to this product.' );
		}
		updatesById.set( update.id, update );
	}
	return prices.map( ( price ) => {
		const update = updatesById.get( price.id );
		if ( ! update ) {
			return price;
		}
		return {
			...price,
			sale_price: update.sale_price,
			on_sale: update.sale_price !== '',
		};
	} );
}
