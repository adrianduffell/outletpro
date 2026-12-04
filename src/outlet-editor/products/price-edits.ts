/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { RestProduct } from '../../data/products/types';

const autoMarkdownKey = '_outletpro_disable_auto_markdown';

export function getMarkdownEdits(
	price: string,
	metadata: RestProduct[ 'meta_data' ]
): Partial< RestProduct > {
	return {
		sale_price: price,
		date_on_sale_from: null,
		date_on_sale_to: null,
		meta_data: [
			...metadata.filter( ( meta ) => meta.key !== autoMarkdownKey ),
			{ key: autoMarkdownKey, value: true },
		],
	};
}

export function getOutletMembershipEdits(
	saved: Pick< RestProduct, 'outletpro' | 'meta_data' >,
	edits: Partial< RestProduct >,
	included: boolean
): Partial< RestProduct > {
	const membership = { outletpro: { is_outlet: included } };
	if ( included ) {
		return membership;
	}
	const savedFlag = saved.meta_data.filter(
		( meta ) => meta.key === autoMarkdownKey
	);
	return {
		...membership,
		sale_price: undefined,
		date_on_sale_from: undefined,
		date_on_sale_to: undefined,
		meta_data:
			edits.meta_data === undefined
				? undefined
				: [
						...edits.meta_data.filter(
							( meta ) => meta.key !== autoMarkdownKey
						),
						...savedFlag,
					],
	};
}
