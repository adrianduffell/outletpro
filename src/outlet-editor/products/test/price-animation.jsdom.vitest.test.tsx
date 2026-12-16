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
import type { MarkdownSettings } from '../markdown-price';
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

const settings: MarkdownSettings = {
	outletpro_auto_markdown: true,
	outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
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

test( 'uses the price text color when gray tokens are unavailable', () => {
	// Arrange.
	mockSparkles();
	const view = renderPrice( createProduct(), false );
	view.container.style.color = '#123456';
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect( sparkles ).toHaveBeenCalledExactlyOnceWith(
		view.container.querySelector( 'ins' ),
		expect.objectContaining( { colors: [ 'rgb(18, 52, 86)' ] } )
	);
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
	expect( sparkles ).toHaveBeenCalledTimes( 1 );
	expect( stop ).toHaveBeenCalledTimes( 1 );
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£7.00'
	);
	expect( sparkles ).toHaveBeenCalledTimes( 2 );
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
		expect( view.getByText( '£7.00–£14.00' ) ).toBeVisible()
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
	expect( sparkles ).toHaveBeenCalledTimes( 1 );
} );
