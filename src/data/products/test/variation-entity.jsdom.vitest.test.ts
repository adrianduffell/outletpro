/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { expect, test, vi } from 'vitest';
import { createProductPriceMiddleware } from '../price-save';
import {
	getVariationEntity,
	invalidateVariationPrices,
	VARIATION_QUERY,
} from '../variation-entity';
import {
	createProduct,
	createProductsRegistry,
} from '../test-utils/store-fixtures';
import type { RestVariation } from '../types';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

test( 'caches native variation reads by parent and invalidates only the saved product', async () => {
	// Arrange.
	const product = createProduct( {
		variations: [ 21 ],
		outletpro: { is_outlet: true },
	} );
	const registry = createProductsRegistry( [ product ] );
	const first = getVariationEntity( 1 );
	const second = getVariationEntity( 2 );
	registry.dispatch( coreStore ).addEntities( [ first, second ] );
	let sale = '70.00';
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async () => [
		{ id: 21, regular_price: '100', sale_price: sale, on_sale: true },
	] );
	const read = registry.resolveSelect( coreStore );
	await read.getEntityRecords( first.kind, first.name, VARIATION_QUERY );
	const other = await read.getEntityRecords(
		second.kind,
		second.name,
		VARIATION_QUERY
	);
	await read.getEntityRecords( first.kind, first.name, VARIATION_QUERY );
	expect( apiFetch ).toHaveBeenCalledTimes( 2 );
	const request = vi.fn().mockImplementation( async () => {
		sale = '50.00';
		return product;
	} );
	// Act.
	await createProductPriceMiddleware( registry )(
		{
			path: '/wc/v3/products/1',
			method: 'PUT',
			data: { outletpro: { is_outlet: true } },
		},
		request
	);
	const updated = await read.getEntityRecords< RestVariation >(
		first.kind,
		first.name,
		VARIATION_QUERY
	);
	// Assert.
	expect( updated?.[ 0 ].sale_price ).toBe( '50.00' );
	expect(
		await read.getEntityRecords( second.kind, second.name, VARIATION_QUERY )
	).toBe( other );
	expect( apiFetch ).toHaveBeenCalledTimes( 3 );
	expect(
		registry
			.select( coreStore )
			.getEntityRecord( 'outletpro', 'product', 1 )
	).toEqual( product );
} );

test( 'waits for an active read before invalidating so its stale response cannot win', async () => {
	// Arrange.
	const registry = createProductsRegistry();
	const { kind, name } = getVariationEntity( 1 );
	registry.dispatch( coreStore ).addEntities( [ getVariationEntity( 1 ) ] );
	let finish: ( records: RestVariation[] ) => void = vi.fn();
	const pending = new Promise< RestVariation[] >( ( resolve ) => {
		finish = resolve;
	} );
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch )
		.mockReturnValueOnce( pending )
		.mockResolvedValueOnce( [
			{ id: 21, regular_price: '100', sale_price: '50', on_sale: true },
		] );
	const old = registry
		.resolveSelect( coreStore )
		.getEntityRecords( kind, name, VARIATION_QUERY );
	await waitFor( () => expect( apiFetch ).toHaveBeenCalledTimes( 1 ) );
	// Act.
	const invalidating = invalidateVariationPrices( 1, registry );
	finish( [
		{ id: 21, regular_price: '100', sale_price: '70', on_sale: true },
	] );
	await old;
	await invalidating;
	const current = await registry
		.resolveSelect( coreStore )
		.getEntityRecords< RestVariation >( kind, name, VARIATION_QUERY );
	// Assert.
	expect( current?.[ 0 ].sale_price ).toBe( '50' );
	expect( apiFetch ).toHaveBeenCalledTimes( 2 );
} );

test( 'clears stale query results even when the next REST read fails', async () => {
	// Arrange.
	const registry = createProductsRegistry();
	const entity = getVariationEntity( 1 );
	registry.dispatch( coreStore ).addEntities( [ entity ] );
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch )
		.mockResolvedValueOnce( [
			{ id: 21, regular_price: '100', sale_price: '70', on_sale: true },
		] )
		.mockRejectedValueOnce( new Error( 'Offline' ) );
	await registry
		.resolveSelect( coreStore )
		.getEntityRecords( entity.kind, entity.name, VARIATION_QUERY );
	// Act.
	await invalidateVariationPrices( 1, registry );
	const records = await registry
		.resolveSelect( coreStore )
		.getEntityRecords( entity.kind, entity.name, VARIATION_QUERY );
	// Assert.
	expect( records ).toEqual( [] );
} );
