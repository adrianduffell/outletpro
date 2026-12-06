/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { expect, test, vi } from 'vitest';
import { PRODUCT_ENTITY } from '../product-entity';
import {
	getVariationEntity,
	registerVariationEntity,
	VARIATION_QUERY,
} from '../variation-entity';
import {
	createProduct,
	createProductsRegistry,
} from '../test-utils/store-fixtures';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

function cachedVariations() {
	const product = createProduct( { type: 'variable', variations: [ 21 ] } );
	const registry = createProductsRegistry( [
		product,
		createProduct( { id: 2 } ),
	] );
	const actions = registry.dispatch( coreStore );
	actions.addEntities( [
		{
			kind: 'root',
			name: 'site',
			key: false,
			baseURL: '/wp/v2/settings',
		},
	] );
	actions.receiveEntityRecords( 'root', 'site', {
		outletpro_auto_markdown: true,
		outletpro_markdown_levels: [ 30 ],
	} );
	actions.finishResolution( 'getEntityRecord', [
		'root',
		'site',
		undefined,
	] );
	registerVariationEntity( product, registry );
	const { kind, name } = getVariationEntity( product );
	actions.receiveEntityRecords(
		kind,
		name,
		[ { id: 21, regular_price: '10', sale_price: '', on_sale: false } ],
		VARIATION_QUERY
	);
	const args = [ kind, name, VARIATION_QUERY ];
	actions.finishResolution( 'getEntityRecords', args );
	return { registry, product, kind, name, args };
}

test( 'registers each parent subscription only once', () => {
	// Arrange.
	const products = Array.from( { length: 200 }, ( _, index ) =>
		createProduct( { id: index + 1 } )
	);
	const registry = createProductsRegistry( products );
	const subscription = vi.spyOn( registry, 'subscribe' );
	try {
		// Act.
		for ( const product of products ) {
			registerVariationEntity( product, registry );
			registerVariationEntity( product, registry );
		}
		// Assert.
		expect( subscription ).toHaveBeenCalledTimes( products.length );
	} finally {
		subscription.mockRestore();
	}
} );

test.each( [
	{
		title: 'invalidates cached variations after their parent is saved',
		id: 1,
		fails: false,
		cached: false,
	},
	{
		title: 'keeps cached variations after a failed parent save',
		id: 1,
		fails: true,
		cached: true,
	},
	{
		title: 'keeps cached variations when a different product is saved',
		id: 2,
		fails: false,
		cached: true,
	},
] )( '$title', async ( { id, fails, cached } ) => {
	// Arrange.
	const { registry, args } = cachedVariations();
	const { kind, name } = PRODUCT_ENTITY;
	const request = vi.mocked( apiFetch ).mockReset();
	if ( fails ) {
		request.mockRejectedValue( new Error( 'Product could not be saved.' ) );
	} else {
		request.mockResolvedValue(
			createProduct( { id, outletpro: { is_outlet: true } } )
		);
	}
	registry
		.dispatch( coreStore )
		.editEntityRecord( kind, name, id, { outletpro: { is_outlet: true } } );
	// Act.
	await registry
		.dispatch( coreStore )
		.saveEditedEntityRecord( kind, name, id );
	// Assert.
	expect(
		registry
			.select( coreStore )
			.hasFinishedResolution( 'getEntityRecords', args )
	).toBe( cached );
	expect( request ).toHaveBeenCalledTimes( 1 );
} );

test( 'preserves variation drafts when refreshed after a parent save', async () => {
	// Arrange.
	const { registry, product, kind, name } = cachedVariations();
	registry
		.dispatch( coreStore )
		.editEntityRecord( kind, name, 21, { sale_price: '7.00' } );
	registry
		.dispatch( coreStore )
		.editEntityRecord(
			PRODUCT_ENTITY.kind,
			PRODUCT_ENTITY.name,
			product.id,
			{
				outletpro: { is_outlet: true },
			}
		);
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValueOnce( { ...product, outletpro: { is_outlet: true } } )
		.mockResolvedValueOnce( [
			{ id: 21, regular_price: '10', sale_price: '6.00', on_sale: true },
		] );
	// Act.
	await registry
		.dispatch( coreStore )
		.saveEditedEntityRecord(
			PRODUCT_ENTITY.kind,
			PRODUCT_ENTITY.name,
			product.id
		);
	await registry
		.resolveSelect( coreStore )
		.getEntityRecords( kind, name, VARIATION_QUERY );
	// Assert.
	expect(
		registry.select( coreStore ).getEntityRecordEdits( kind, name, 21 )
	).toEqual( { sale_price: '7.00' } );
} );

test( 'isolates parent save tracking between registries', async () => {
	// Arrange.
	const first = cachedVariations();
	const second = cachedVariations();
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValue( {
			...first.product,
			outletpro: { is_outlet: true },
		} );
	// Act.
	await first.registry
		.dispatch( coreStore )
		.saveEntityRecord( PRODUCT_ENTITY.kind, PRODUCT_ENTITY.name, {
			...first.product,
			outletpro: { is_outlet: true },
		} );
	// Assert.
	expect(
		first.registry
			.select( coreStore )
			.hasFinishedResolution( 'getEntityRecords', first.args )
	).toBe( false );
	expect(
		second.registry
			.select( coreStore )
			.hasFinishedResolution( 'getEntityRecords', second.args )
	).toBe( true );
} );

test( 'invalidates variations after markdown settings are saved', async () => {
	// Arrange.
	const { registry, args } = cachedVariations();
	const otherProduct = createProduct( { id: 2 } );
	registerVariationEntity( otherProduct, registry );
	const { kind, name } = getVariationEntity( otherProduct );
	const otherArgs = [ kind, name, VARIATION_QUERY ];
	registry
		.dispatch( coreStore )
		.receiveEntityRecords( kind, name, [], VARIATION_QUERY );
	registry
		.dispatch( coreStore )
		.finishResolution( 'getEntityRecords', otherArgs );
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValue( {
			outletpro_auto_markdown: true,
			outletpro_markdown_levels: [ 50 ],
		} );
	registry
		.dispatch( coreStore )
		.editEntityRecord( 'root', 'site', undefined, {
			outletpro_markdown_levels: [ 50 ],
		} );
	expect(
		registry
			.select( coreStore )
			.hasFinishedResolution( 'getEntityRecords', args )
	).toBe( true );
	// Act.
	await registry
		.dispatch( coreStore )
		.saveEditedEntityRecord( 'root', 'site' );
	// Assert.
	for ( const query of [ args, otherArgs ] ) {
		expect(
			registry
				.select( coreStore )
				.hasFinishedResolution( 'getEntityRecords', query )
		).toBe( false );
	}
} );
