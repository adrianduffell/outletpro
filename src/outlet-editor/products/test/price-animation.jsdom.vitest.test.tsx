/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, fireEvent, render, waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { sparkles } from 'party-js';
import { expect, test, vi } from 'vitest';
import ProductPrice from '../ProductPrice';
import OutletToggle from '../OutletToggle';
import { getProductRow } from '../presentation';
import { PRODUCT_ENTITY } from '../../../data/products/product-entity';
import {
	createProduct,
	createProductsRegistry,
} from '../../../data/products/test-utils/store-fixtures';
import type { RestProduct } from '../../../data/products/types';
import { currency } from '../../test-utils';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );
vi.mock( 'party-js', async ( importOriginal ) => ( {
	...( await importOriginal< typeof import( 'party-js' ) >() ),
	sparkles: vi.fn(),
} ) );

const settings = {
	outletpro_auto_markdown: true,
	outletpro_markdown_levels: [ 30 ],
};

function mockSparkles() {
	const stop = vi.fn();
	vi.mocked( sparkles )
		.mockReset()
		.mockReturnValue( {
			finished: Promise.resolve( 'completed' ),
			stop,
			end: vi.fn(),
			pause: vi.fn(),
			resume: vi.fn(),
		} );
	return stop;
}

function renderPrice( product: RestProduct, reducedMotion: boolean ) {
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	vi.mocked( window.matchMedia ).mockReturnValue( {
		...window.matchMedia( '' ),
		matches: reducedMotion,
	} );
	const registry = createProductsRegistry( [ product ] );
	const item = getProductRow( product, true );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice item={ item } settings={ settings } />
			<OutletToggle item={ item } />
		</RegistryProvider>
	);
	return { ...view, registry };
}

test( 'animates only the discount and restarts cleanly on rapid toggles', () => {
	// Arrange.
	const stop = mockSparkles();
	const view = renderPrice( createProduct(), false );
	expect( sparkles ).not.toHaveBeenCalled();
	expect(
		view.container.querySelector( '.outletpro-editor-price-shimmer' )
	).toBeNull();
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	const discount = view.container.querySelector( 'ins' );
	expect( discount ).toHaveTextContent( '£7.00' );
	expect( discount ).toHaveClass( 'outletpro-editor-price-shimmer' );
	expect( view.container.querySelector( 'del' ) ).not.toHaveClass(
		'outletpro-editor-price-shimmer'
	);
	expect( sparkles ).toHaveBeenCalledExactlyOnceWith(
		expect.objectContaining( { tagName: 'INS' } ),
		{
			reducedMotion: 'skip',
			count: 3,
			startVelocity: expect.any( Function ),
			size: 20,
			lifetime: expect.any( Function ),
			colors: expect.any( Function ),
		}
	);
	fireEvent.click( view.getByRole( 'checkbox' ) );
	expect( view.container.querySelector( 'ins' ) ).toBeNull();
	expect( stop ).toHaveBeenCalledTimes( 1 );
	fireEvent.click( view.getByRole( 'checkbox' ) );
	expect( view.container.querySelector( 'ins' ) ).not.toBe( discount );
	expect( sparkles ).toHaveBeenCalledTimes( 2 );
	view.unmount();
	expect( stop ).toHaveBeenCalledTimes( 2 );
} );

test( 'restores an existing sale price without animating when toggled off', () => {
	// Arrange.
	const stop = mockSparkles();
	const view = renderPrice(
		createProduct( { sale_price: '8', on_sale: true } ),
		false
	);
	fireEvent.click( view.getByRole( 'checkbox' ) );
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£7.00'
	);
	expect( sparkles ).toHaveBeenCalledTimes( 1 );
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£8.00'
	);
	expect(
		view.container.querySelector( '.outletpro-editor-price-shimmer' )
	).toBeNull();
	expect( sparkles ).toHaveBeenCalledTimes( 1 );
	expect( stop ).toHaveBeenCalledTimes( 1 );
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£7.00'
	);
	expect( view.container.querySelector( 'ins' ) ).toHaveClass(
		'outletpro-editor-price-shimmer'
	);
	expect( sparkles ).toHaveBeenCalledTimes( 2 );
} );

test( 'returns the discount to normal text when the shimmer ends', () => {
	// Arrange.
	mockSparkles();
	const view = renderPrice( createProduct(), false );
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// jsdom has no AnimationEvent constructor, so React uses the prefixed event.
	const end = new Event( 'webkitAnimationEnd', { bubbles: true } );
	Object.defineProperty( end, 'animationName', {
		value: 'outletpro-price-shimmer',
	} );
	// Act.
	fireEvent( view.getByText( '£7.00' ), end );
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£7.00'
	);
	expect(
		view.container.querySelector( '.outletpro-editor-price-shimmer' )
	).toBeNull();
	expect( sparkles ).toHaveBeenCalledTimes( 1 );
} );

test.each( [
	{ outletpro: { is_outlet: true }, sale_price: '7', on_sale: true },
	{ sale_price: '5', on_sale: true },
	{ sale_price: '7', on_sale: true },
] )( 'skips animation for unchanged prices %j', ( values ) => {
	// Arrange.
	mockSparkles();
	const view = renderPrice( createProduct( values ), false );
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect( sparkles ).not.toHaveBeenCalled();
	expect(
		view.container.querySelector( '.outletpro-editor-price-shimmer' )
	).toBeNull();
} );

test( 'updates the price without motion when reduced motion is preferred', () => {
	// Arrange.
	mockSparkles();
	const view = renderPrice( createProduct(), true );
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£7.00'
	);
	expect( sparkles ).not.toHaveBeenCalled();
	expect(
		view.container.querySelector( '.outletpro-editor-price-shimmer' )
	).toBeNull();
} );

test( 'animates a toggled variation preview when its prices finish loading', async () => {
	// Arrange.
	mockSparkles();
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValue( [
			{ id: 1, regular_price: '10', sale_price: '', on_sale: false },
			{ id: 2, regular_price: '20', sale_price: '', on_sale: false },
		] );
	const view = renderPrice(
		createProduct( { variations: [ 1, 2 ], regular_price: '' } ),
		false
	);
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect( view.getByText( 'Loading price…' ) ).toBeVisible();
	await waitFor( () =>
		expect( view.getByText( '£7.00–£14.00' ) ).toHaveClass(
			'outletpro-editor-price-shimmer'
		)
	);
	expect( sparkles ).toHaveBeenCalledTimes( 1 );
} );

test( 'accepts authoritative saved prices without another animation', async () => {
	// Arrange.
	mockSparkles();
	const view = renderPrice( createProduct(), false );
	fireEvent.click( view.getByRole( 'checkbox' ) );
	const saved = createProduct( {
		outletpro: { is_outlet: true },
		sale_price: '6.50',
		on_sale: true,
	} );
	// Act.
	await act( async () => {
		await view.registry
			.dispatch( coreStore )
			.receiveEntityRecords( PRODUCT_ENTITY.kind, PRODUCT_ENTITY.name, [
				saved,
			] );
	} );
	view.rerender(
		<RegistryProvider value={ view.registry }>
			<ProductPrice
				item={ getProductRow( saved, true ) }
				settings={ settings }
			/>
		</RegistryProvider>
	);
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£6.50'
	);
	expect(
		view.container.querySelector( '.outletpro-editor-price-shimmer' )
	).toBeNull();
	expect( sparkles ).toHaveBeenCalledTimes( 1 );
} );
