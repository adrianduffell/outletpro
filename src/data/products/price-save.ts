/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { APIFetchMiddleware, FetchHandler } from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { dispatch, select } from '@wordpress/data';
import { PRODUCT_ENTITY } from './product-entity';
import type { ProductRecord, RestProduct, SalePriceUpdate } from './types';

function assertSalePrices(
	value: unknown
): asserts value is SalePriceUpdate[] {
	if ( ! Array.isArray( value ) ) {
		throw new Error( 'Pending sale prices must be an array.' );
	}
	const ids = new Set< number >();
	for ( const price of value ) {
		if ( price === null ) {
			throw new Error( 'Pending sale price is invalid.' );
		}
		if ( typeof price !== 'object' ) {
			throw new Error( 'Pending sale price is invalid.' );
		}
		if ( ! Number.isInteger( price.id ) ) {
			throw new Error( 'Pending sale price ID is invalid.' );
		}
		if ( price.id <= 0 ) {
			throw new Error( 'Pending sale price ID is invalid.' );
		}
		if ( ids.has( price.id ) ) {
			throw new Error( 'Pending sale price ID is duplicated.' );
		}
		ids.add( price.id );
		if ( typeof price.sale_price !== 'string' ) {
			throw new Error( 'Pending sale price must be a string.' );
		}
		if ( ! /^\d+(?:\.\d+)?$/.test( price.sale_price ) ) {
			throw new Error( 'Pending sale price is invalid.' );
		}
		if ( ! Number.isFinite( Number.parseFloat( price.sale_price ) ) ) {
			throw new Error( 'Pending sale price is invalid.' );
		}
	}
}

export async function saveProductPrices(
	product: RestProduct,
	edits: Record< string, unknown >,
	prices: SalePriceUpdate[],
	request: FetchHandler,
	onFailure: (
		record: RestProduct,
		remaining: SalePriceUpdate[],
		committed: Record< string, unknown >
	) => void
): Promise< RestProduct > {
	assertSalePrices( prices );
	const variable = product.variations.length > 0;
	const allowed = variable ? product.variations : [ product.id ];
	for ( const price of prices ) {
		if ( ! allowed.includes( price.id ) ) {
			throw new Error( 'Sale price does not belong to this product.' );
		}
	}
	const path = `/wc/v3/products/${ product.id }`;
	// WooCommerce ignores null request fields; empty strings clear sale schedules.
	const dates = { date_on_sale_from: '', date_on_sale_to: '' };
	let remaining = prices;
	let saved = product;
	let committed = {};
	let pricesSaved = false;
	try {
		// Membership can trigger automatic markdowns. Apply explicit prices afterwards.
		if ( Object.keys( edits ).some( ( key ) => key !== 'id' ) ) {
			saved = await request( { path, method: 'PUT', data: edits } );
			committed = edits;
		}
		if ( variable ) {
			for ( let offset = 0; offset < prices.length; offset += 100 ) {
				const batch = prices.slice( offset, offset + 100 );
				const response: { update: { id: number; error?: unknown }[] } =
					await request( {
						path: `${ path }/variations/batch`,
						method: 'POST',
						data: {
							update: batch.map( ( price ) => ( {
								...price,
								...dates,
							} ) ),
						},
					} );
				if ( ! Array.isArray( response?.update ) ) {
					throw new Error( 'Variation save response is invalid.' );
				}
				const successes = batch.filter( ( price ) =>
					response.update.some(
						( result ) =>
							result.id === price.id && result.error === undefined
					)
				);
				remaining = remaining.filter(
					( price ) =>
						! successes.some(
							( success ) => success.id === price.id
						)
				);
				if ( successes.length !== batch.length ) {
					throw new Error(
						'Some variation sale prices could not be saved.'
					);
				}
			}
		} else if ( prices.length > 0 ) {
			saved = await request( {
				path,
				method: 'PUT',
				data: { sale_price: prices[ 0 ].sale_price, ...dates },
			} );
			remaining = [];
		}
		pricesSaved = true;
		return await request( {
			path: `${ path }?context=edit`,
			method: 'GET',
		} );
	} catch ( error ) {
		if ( pricesSaved ) {
			// eslint-disable-next-line no-console -- Record refresh failures even when the boundary retry succeeds.
			console.error( 'Product prices could not be refreshed.' );
		}
		try {
			saved = await request( {
				path: `${ path }?context=edit`,
				method: 'GET',
			} );
			if ( pricesSaved ) {
				return saved;
			}
		} catch {
			// eslint-disable-next-line no-console -- A failed refresh must not discard pending price edits.
			console.error( 'Product prices could not be refreshed.' );
			if ( pricesSaved ) {
				// Preserve the preview until a retry can retrieve authoritative prices.
				remaining = prices;
			}
		}
		onFailure( saved, remaining, committed );
		throw error;
	}
}

export function createProductPriceMiddleware(
	registry = { dispatch, select }
): APIFetchMiddleware {
	return async ( options, next ) => {
		if ( options.method !== 'PUT' ) {
			return next( options );
		}
		const match = /^\/wc\/v3\/products\/([1-9]\d*)$/.exec(
			options.path ?? ''
		);
		if ( ! match ) {
			return next( options );
		}
		const data: unknown = options.data;
		if ( data === null ) {
			return next( options );
		}
		if ( typeof data !== 'object' ) {
			return next( options );
		}
		if ( ! ( 'pending_sale_prices' in data ) ) {
			return next( options );
		}
		const { pending_sale_prices: prices, ...edits } = data;
		if ( prices === undefined ) {
			return next( { ...options, data: edits } );
		}
		try {
			assertSalePrices( prices );
			const id = Number.parseInt( match[ 1 ], 10 );
			const { kind, name } = PRODUCT_ENTITY;
			const core = registry.select( coreStore );
			const product = core.getEntityRecord< ProductRecord >(
				kind,
				name,
				id
			);
			if ( ! product ) {
				throw new Error(
					'Product could not be retrieved for saving prices.'
				);
			}
			const pendingEdits: Partial< ProductRecord > =
				core.getEntityRecordEdits( kind, name, id ) ?? {};
			if (
				( pendingEdits.outletpro ?? product.outletpro ).is_outlet !==
				true
			) {
				throw new Error(
					'Sale prices can only be applied to outlet products.'
				);
			}
			const revision = ( product.price_revision ?? 0 ) + 1;
			const saved = await saveProductPrices(
				product,
				edits,
				prices,
				next,
				( record, remaining, committed ) => {
					registry
						.dispatch( coreStore )
						.receiveEntityRecords(
							kind,
							name,
							[ { ...record, price_revision: revision } ],
							undefined,
							true,
							committed
						);
					registry.dispatch( coreStore ).editEntityRecord(
						kind,
						name,
						id,
						{
							pending_sale_prices:
								remaining.length > 0 ? remaining : undefined,
						},
						{ undoIgnore: true }
					);
				}
			);
			return { ...saved, price_revision: revision };
		} catch ( error ) {
			// eslint-disable-next-line no-console -- Log system failures at the save boundary before core-data reports the error.
			console.error( 'Product sale prices could not be saved.' );
			throw error;
		}
	};
}
