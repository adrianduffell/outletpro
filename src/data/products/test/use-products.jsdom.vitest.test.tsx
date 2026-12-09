/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { expect, test, vi } from 'vitest';
import useProducts from '../useProducts';
import { PRODUCT_ENTITY } from '../product-entity';
import type { ProductQuery } from '../product-entity';
import {
	createProduct,
	createProductsRegistry,
	productsResponse,
} from '../test-utils/store-fixtures';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

const query: ProductQuery = {
	page: 1,
	per_page: 25,
	search_name_or_sku: '',
	orderby: 'title',
	order: 'asc',
};

test( 'receives changed product editing permissions', async () => {
	// Arrange.
	const product = createProduct();
	const registry = createProductsRegistry();
	vi.mocked( apiFetch )
		.mockReset()
		.mockImplementation( async () => productsResponse( [ product ] ) );
	const { result } = renderHook( () => useProducts( query ), {
		wrapper: ( { children } ) => (
			<RegistryProvider value={ registry }>{ children }</RegistryProvider>
		),
	} );
	await waitFor( () =>
		expect( result.current.permissions[ 1 ] ).toBe( true )
	);
	vi.mocked( apiFetch ).mockImplementation( async () =>
		productsResponse( [
			{
				...product,
				_links: {
					self: [
						{
							href: '/wc/v3/products/1',
							targetHints: { allow: [ 'GET' ] },
						},
					],
				},
			},
		] )
	);
	// Act.
	act( () => {
		registry
			.dispatch( coreStore )
			.invalidateResolution( 'getEntityRecords', [
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				query,
			] );
	} );
	// Assert.
	await waitFor( () =>
		expect( result.current.permissions[ 1 ] ).toBe( false )
	);
} );
