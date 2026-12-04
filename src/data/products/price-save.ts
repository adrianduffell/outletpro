/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { APIFetchMiddleware, FetchHandler } from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { dispatch, resolveSelect, select } from '@wordpress/data';
import { PRODUCT_ENTITY } from './product-entity';
import { invalidateVariationPrices } from './variation-entity';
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
		if ( price.sale_price === '' ) {
			continue;
		}
		if ( ! /^\d+(?:\.\d+)?$/.test( price.sale_price ) ) {
			throw new Error( 'Pending sale price is invalid.' );
		}
		if ( ! Number.isFinite( Number.parseFloat( price.sale_price ) ) ) {
			throw new Error( 'Pending sale price is invalid.' );
		}
	}
}

type PriceSaveResult = {
	record: RestProduct;
	remaining: SalePriceUpdate[];
	committed: Record< string, unknown >;
} & ( { success: true } | { success: false; error: unknown } );

export async function saveProductPrices(
	product: RestProduct,
	edits: Record< string, unknown >,
	prices: unknown,
	request: FetchHandler
): Promise< PriceSaveResult > {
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
		saved = await request( {
			path: `${ path }?context=edit`,
			method: 'GET',
		} );
		return { success: true, record: saved, remaining: [], committed };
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
				return {
					success: true,
					record: saved,
					remaining: [],
					committed,
				};
			}
		} catch {
			// eslint-disable-next-line no-console -- A failed refresh must not discard pending price edits.
			console.error( 'Product prices could not be refreshed.' );
			if ( pricesSaved ) {
				// Preserve the preview until a retry can retrieve authoritative prices.
				remaining = prices;
			}
		}
		return { success: false, record: saved, remaining, committed, error };
	}
}

export async function saveProductPriceEdits(
	id: number,
	edits: Record< string, unknown >,
	prices: unknown,
	request: FetchHandler,
	registry = { dispatch, select }
): Promise< RestProduct > {
	try {
		const { kind, name } = PRODUCT_ENTITY;
		const core = registry.select( coreStore );
		const product = core.getEntityRecord< ProductRecord >( kind, name, id );
		if ( ! product ) {
			throw new Error(
				'Product could not be retrieved for saving prices.'
			);
		}
		const pendingEdits: Partial< ProductRecord > =
			core.getEntityRecordEdits( kind, name, id ) ?? {};
		if (
			( pendingEdits.outletpro ?? product.outletpro ).is_outlet !== true
		) {
			throw new Error(
				'Sale prices can only be applied to outlet products.'
			);
		}
		const result = await saveProductPrices(
			product,
			edits,
			prices,
			request
		);
		if ( result.success ) {
			return result.record;
		}
		registry
			.dispatch( coreStore )
			.receiveEntityRecords(
				kind,
				name,
				[ result.record ],
				undefined,
				true,
				result.committed
			);
		registry.dispatch( coreStore ).editEntityRecord(
			kind,
			name,
			id,
			{
				pending_sale_prices:
					result.remaining.length > 0 ? result.remaining : undefined,
			},
			{ undoIgnore: true }
		);
		throw result.error;
	} catch ( error ) {
		// eslint-disable-next-line no-console -- Report system failures at the product save boundary.
		console.error( 'Product sale prices could not be saved.' );
		throw error;
	}
}

export function createProductPriceMiddleware(
	registry = { dispatch, resolveSelect, select }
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
		try {
			const data: unknown = options.data;
			if ( data === null ) {
				return await next( options );
			}
			if ( typeof data !== 'object' ) {
				return await next( options );
			}
			if ( ! ( 'pending_sale_prices' in data ) ) {
				return await next( options );
			}
			const { pending_sale_prices: prices, ...edits } = data;
			if ( prices === undefined ) {
				return await next( { ...options, data: edits } );
			}
			return await saveProductPriceEdits(
				Number.parseInt( match[ 1 ], 10 ),
				edits,
				prices,
				next,
				registry
			);
		} finally {
			await invalidateVariationPrices(
				Number.parseInt( match[ 1 ], 10 ),
				registry
			);
		}
	};
}
