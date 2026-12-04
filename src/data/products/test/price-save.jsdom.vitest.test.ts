/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { APIFetchOptions } from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { expect, test, vi } from 'vitest';
import { createProductPriceMiddleware, saveProductPrices } from '../price-save';
import {
	createProduct,
	createProductsRegistry,
} from '../test-utils/store-fixtures';
import { PRODUCT_ENTITY } from '../product-entity';
import type { SalePriceUpdate } from '../types';

test.each( [ '9.00', '', '0.00' ] )(
	'saves membership before explicit simple price %j and clears the grouped edit through core-data',
	async ( salePrice ) => {
		// Arrange.
		const product = createProduct();
		const saved = {
			...product,
			outletpro: { is_outlet: true },
			sale_price: salePrice,
			on_sale: salePrice !== '',
		};
		const registry = createProductsRegistry( [ product ] );
		const { kind, name } = PRODUCT_ENTITY;
		registry.dispatch( coreStore ).editEntityRecord( kind, name, 1, {
			outletpro: { is_outlet: true },
			pending_sale_prices: [ { id: 1, sale_price: salePrice } ],
		} );
		const middleware = createProductPriceMiddleware( registry );
		const request = vi.fn().mockResolvedValue( saved );
		// Act.
		await registry
			.dispatch( coreStore )
			.saveEditedEntityRecord( kind, name, 1, {
				__unstableFetch: ( options: APIFetchOptions ) =>
					middleware( options, request ),
				throwOnError: true,
			} );
		// Assert.
		expect( request.mock.calls.map( ( [ options ] ) => options ) ).toEqual(
			[
				{
					path: '/wc/v3/products/1',
					method: 'PUT',
					data: { id: 1, outletpro: { is_outlet: true } },
				},
				{
					path: '/wc/v3/products/1',
					method: 'PUT',
					data: {
						sale_price: salePrice,
						date_on_sale_from: '',
						date_on_sale_to: '',
					},
				},
				{ path: '/wc/v3/products/1?context=edit', method: 'GET' },
			]
		);
		expect(
			registry
				.select( coreStore )
				.hasEditsForEntityRecord( kind, name, 1 )
		).toBe( false );
		expect(
			registry.select( coreStore ).getEntityRecord( kind, name, 1 )
		).toEqual( saved );
	}
);

test.each( [
	{ count: 100, salePrice: '7.00' },
	{ count: 101, salePrice: '7.00' },
	{ count: 100, salePrice: '' },
	{ count: 101, salePrice: '' },
] )(
	'saves $count variation prices of $salePrice in batches and clears the single parent edit',
	async ( { count, salePrice } ) => {
		// Arrange.
		const prices = Array.from( { length: count }, ( _, index ) => ( {
			id: index + 20,
			sale_price: salePrice,
		} ) );
		const product = createProduct( {
			type: 'variable',
			regular_price: '',
			variations: prices.map( ( price ) => price.id ),
			outletpro: { is_outlet: true },
		} );
		const registry = createProductsRegistry( [ product ] );
		const { kind, name } = PRODUCT_ENTITY;
		registry
			.dispatch( coreStore )
			.editEntityRecord( kind, name, 1, { pending_sale_prices: prices } );
		const middleware = createProductPriceMiddleware( registry );
		const request = vi
			.fn()
			.mockImplementation( async ( options ) =>
				options.method === 'POST'
					? { update: options.data.update }
					: product
			);
		// Act.
		await registry
			.dispatch( coreStore )
			.saveEditedEntityRecord( kind, name, 1, {
				__unstableFetch: ( options: APIFetchOptions ) =>
					middleware( options, request ),
				throwOnError: true,
			} );
		// Assert.
		const batches = request.mock.calls
			.map( ( [ options ] ) => options )
			.filter( ( options ) => options.method === 'POST' );
		expect( batches ).toHaveLength( Math.ceil( count / 100 ) );
		expect( batches[ 0 ].path ).toBe(
			'/wc/v3/products/1/variations/batch'
		);
		expect( batches[ 0 ].data.update ).toHaveLength( 100 );
		expect( batches.flatMap( ( batch ) => batch.data.update ) ).toEqual(
			prices.map( ( price ) => ( {
				...price,
				date_on_sale_from: '',
				date_on_sale_to: '',
			} ) )
		);
		expect(
			registry
				.select( coreStore )
				.hasEditsForEntityRecord( kind, name, 1 )
		).toBe( false );
	}
);

test.each( [ '7.00', '' ] )(
	'retains only failed and unattempted prices of %j after a partial batch failure and retries those edits',
	async ( salePrice ) => {
		// Arrange.
		const prices = Array.from( { length: 101 }, ( _, index ) => ( {
			id: index + 20,
			sale_price: salePrice,
		} ) );
		const product = createProduct( {
			type: 'variable',
			variations: prices.map( ( price ) => price.id ),
		} );
		const saved = { ...product, outletpro: { is_outlet: true } };
		const registry = createProductsRegistry( [ product ] );
		const { kind, name } = PRODUCT_ENTITY;
		registry.dispatch( coreStore ).editEntityRecord( kind, name, 1, {
			outletpro: { is_outlet: true },
			pending_sale_prices: prices,
		} );
		const middleware = createProductPriceMiddleware( registry );
		const request = vi.fn().mockImplementation( async ( options ) =>
			options.method === 'POST'
				? {
						update: options.data.update.map(
							( price: SalePriceUpdate ) =>
								price.id === 21
									? {
											id: 21,
											error: { message: 'Unavailable' },
										}
									: price
						),
					}
				: saved
		);
		const error = vi
			.spyOn( console, 'error' )
			.mockImplementation( () => {} );
		try {
			// Act and assert.
			await expect(
				registry
					.dispatch( coreStore )
					.saveEditedEntityRecord( kind, name, 1, {
						__unstableFetch: ( options: APIFetchOptions ) =>
							middleware( options, request ),
						throwOnError: true,
					} )
			).rejects.toThrow(
				'Some variation sale prices could not be saved.'
			);
			expect(
				request.mock.calls.filter(
					( [ options ] ) => options.method === 'POST'
				)
			).toHaveLength( 1 );
			expect(
				registry
					.select( coreStore )
					.getEntityRecordEdits( kind, name, 1 )
			).toEqual( {
				pending_sale_prices: [ prices[ 1 ], prices[ 100 ] ],
			} );
			// Arrange.
			request.mockClear();
			request.mockImplementation( async ( options ) =>
				options.method === 'POST'
					? { update: options.data.update }
					: saved
			);
			// Act.
			await registry
				.dispatch( coreStore )
				.saveEditedEntityRecord( kind, name, 1, {
					__unstableFetch: ( options: APIFetchOptions ) =>
						middleware( options, request ),
					throwOnError: true,
				} );
			// Assert.
			expect(
				request.mock.calls[ 0 ][ 0 ].data.update.map(
					( price: SalePriceUpdate ) => price.id
				)
			).toEqual( [ 21, 120 ] );
			expect(
				registry
					.select( coreStore )
					.hasEditsForEntityRecord( kind, name, 1 )
			).toBe( false );
			expect( error ).toHaveBeenCalledWith(
				'Product sale prices could not be saved.'
			);
		} finally {
			error.mockRestore();
		}
	}
);

test( 'keeps the uncertain batch after a transport failure without retrying successful chunks', async () => {
	// Arrange.
	const prices = Array.from( { length: 101 }, ( _, index ) => ( {
		id: index + 20,
		sale_price: '7.00',
	} ) );
	const product = createProduct( {
		variations: prices.map( ( price ) => price.id ),
	} );
	const error = new Error( 'Offline' );
	const request = vi
		.fn()
		.mockResolvedValueOnce( { update: prices.slice( 0, 100 ) } )
		.mockRejectedValueOnce( error )
		.mockResolvedValueOnce( product );
	// Act.
	const result = await saveProductPrices(
		product,
		{ id: 1 },
		prices,
		request
	);
	// Assert.
	expect( result ).toEqual( {
		success: false,
		record: product,
		remaining: [ prices[ 100 ] ],
		committed: {},
		error,
	} );
} );

test.each( [
	{ method: 'GET', path: '/wc/v3/products/1' },
	{
		method: 'PUT',
		path: '/wc/v3/products/1',
		data: { outletpro: { is_outlet: true } },
	},
	{
		method: 'PUT',
		path: '/wp/v2/pages/1',
		data: { pending_sale_prices: [] },
	},
	{
		method: 'PUT',
		path: '/wc/v3/products/1/variations/20',
		data: { sale_price: '7.00' },
	},
] )( 'passes unrelated requests through unchanged %j', async ( options ) => {
	// Arrange.
	const middleware = createProductPriceMiddleware( createProductsRegistry() );
	const request = vi.fn().mockResolvedValue( 'response' );
	// Act.
	const result = await middleware( options, request );
	// Assert.
	expect( request ).toHaveBeenCalledExactlyOnceWith( options );
	expect( result ).toBe( 'response' );
} );

test( 'recovers from a failed final refresh without repeating a successful price write', async () => {
	// Arrange.
	const product = createProduct();
	const saved = { ...product, sale_price: '7.00', on_sale: true };
	const request = vi
		.fn()
		.mockResolvedValueOnce( saved )
		.mockRejectedValueOnce( new Error( 'Offline' ) )
		.mockResolvedValueOnce( saved );
	const error = vi.spyOn( console, 'error' ).mockImplementation( () => {} );
	try {
		// Act.
		const result = await saveProductPrices(
			product,
			{ id: 1 },
			[ { id: 1, sale_price: '7.00' } ],
			request
		);
		// Assert.
		expect( result ).toEqual( {
			success: true,
			record: saved,
			remaining: [],
			committed: {},
		} );
		expect(
			request.mock.calls.filter(
				( [ options ] ) => options.method === 'PUT'
			)
		).toHaveLength( 1 );
		expect( error ).toHaveBeenCalledWith(
			'Product prices could not be refreshed.'
		);
	} finally {
		error.mockRestore();
	}
} );

test( 'retains the pending preview when authoritative prices cannot be refreshed', async () => {
	// Arrange.
	const product = createProduct();
	const prices = [ { id: 1, sale_price: '7.00' } ];
	const failure = new Error( 'Offline' );
	const request = vi
		.fn()
		.mockResolvedValueOnce( product )
		.mockRejectedValue( failure );
	const error = vi.spyOn( console, 'error' ).mockImplementation( () => {} );
	try {
		// Act.
		const result = await saveProductPrices(
			product,
			{ id: 1 },
			prices,
			request
		);
		// Assert.
		expect( result ).toEqual( {
			success: false,
			record: product,
			remaining: prices,
			committed: {},
			error: failure,
		} );
		expect( error ).toHaveBeenCalledWith(
			'Product prices could not be refreshed.'
		);
	} finally {
		error.mockRestore();
	}
} );

test.each( [
	[ { id: 1, sale_price: ' ' } ],
	[ { id: 1, sale_price: null } ],
	[ { id: 1, sale_price: '-1' } ],
	[ { id: 1, sale_price: 'Infinity' } ],
	[ { id: 1, sale_price: '1garbage' } ],
	[ { id: 2, sale_price: '1.00' } ],
	[
		{ id: 1, sale_price: '1.00' },
		{ id: 1, sale_price: '2.00' },
	],
] )(
	'rejects malformed or foreign prices before making requests %j',
	async ( ...prices ) => {
		// Arrange.
		const request = vi.fn();
		// Act and assert.
		await expect(
			saveProductPrices( createProduct(), {}, prices, request )
		).rejects.toThrow();
		expect( request ).not.toHaveBeenCalled();
	}
);
