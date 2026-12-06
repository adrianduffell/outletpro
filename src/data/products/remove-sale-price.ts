/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { PriceRecord } from './types';

/**
 * Return product entity records with sale prices cleared.
 *
 * @param prices Current product or variation prices.
 * @return Records with cleared sale prices and inactive sale status.
 */
export function removeSalePrice< T extends PriceRecord >( prices: T[] ): T[] {
	return prices.map( ( price ) => ( {
		...price,
		sale_price: '',
		on_sale: false,
	} ) );
}
