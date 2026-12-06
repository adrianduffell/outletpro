/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { expect, test, vi } from 'vitest';
import {
	getVariationEntity,
	registerVariationEntity,
} from '../variation-entity';
import {
	createProduct,
	createProductsRegistry,
} from '../test-utils/store-fixtures';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

test( 'registers variations under their parent endpoint', () => {
	// Arrange.
	const product = createProduct( { id: 42 } );
	const registry = createProductsRegistry( [ product ] );
	const entity = getVariationEntity( product );
	// Act.
	registerVariationEntity( product, registry );
	// Assert.
	expect(
		registry.select( coreStore ).getEntityConfig( entity.kind, entity.name )
	).toMatchObject( {
		baseURL: '/wc/v3/products/42/variations',
		baseURLParams: { context: 'edit' },
	} );
} );

test( 'uses decoded product names in variation titles', () => {
	// Arrange.
	const entity = getVariationEntity( { id: 42, name: 'Scarf &amp; hat' } );
	// Act.
	const title = entity.getTitle( { id: 43 } );
	// Assert.
	expect( title ).toBe( 'Scarf & hat — Variation #43' );
} );

test( 'separates variation entities by parent ID', () => {
	// Arrange.
	const product = { id: 42, name: 'Hat' };
	// Act.
	const first = getVariationEntity( product );
	const second = getVariationEntity( { ...product, id: 44 } );
	// Assert.
	expect( first.name ).not.toBe( second.name );
} );

test( 'preserves variation drafts on repeated registration', () => {
	// Arrange.
	const product = createProduct();
	const registry = createProductsRegistry( [ product ] );
	registerVariationEntity( product, registry );
	const { kind, name } = getVariationEntity( product );
	registry
		.dispatch( coreStore )
		.receiveEntityRecords( kind, name, [ { id: 2, sale_price: '' } ] );
	registry
		.dispatch( coreStore )
		.editEntityRecord( kind, name, 2, { sale_price: '7.00' } );
	// Act.
	registerVariationEntity( product, registry );
	// Assert.
	expect(
		registry.select( coreStore ).getEntityRecordEdits( kind, name, 2 )
	).toEqual( { sale_price: '7.00' } );
} );

test( 'saves a variation through its registered endpoint', async () => {
	// Arrange.
	const product = createProduct( { id: 42 } );
	const registry = createProductsRegistry( [ product ] );
	registerVariationEntity( product, registry );
	const { kind, name } = getVariationEntity( product );
	registry
		.dispatch( coreStore )
		.receiveEntityRecords( kind, name, [ { id: 43, sale_price: '' } ] );
	registry
		.dispatch( coreStore )
		.editEntityRecord( kind, name, 43, { sale_price: '7.00' } );
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValue( { id: 43, sale_price: '7.00', on_sale: true } );
	// Act.
	await registry
		.dispatch( coreStore )
		.saveEditedEntityRecord( kind, name, 43, { throwOnError: true } );
	// Assert.
	expect( apiFetch ).toHaveBeenCalledExactlyOnceWith(
		expect.objectContaining( {
			path: '/wc/v3/products/42/variations/43',
			method: 'PUT',
			data: { id: 43, sale_price: '7.00' },
		} )
	);
	expect(
		registry.select( coreStore ).hasEditsForEntityRecord( kind, name, 43 )
	).toBe( false );
} );
