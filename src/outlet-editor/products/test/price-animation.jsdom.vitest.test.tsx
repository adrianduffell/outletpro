/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, fireEvent, render, waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { color, sparkles } from 'party-js';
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

function getEmittedColors() {
	const sampler = vi.mocked( sparkles ).mock.lastCall?.[ 1 ]?.colors;
	if ( typeof sampler !== 'function' ) {
		throw new Error( 'Sparkle color sampler is unavailable.' );
	}
	return Array.from( { length: 5 }, ( _, index ) =>
		color( sampler( { index, rng: () => 0 } ) )
	);
}

function renderPrice(
	product: RestProduct,
	reducedMotion: boolean,
	badgeSettings: Record< string, string | undefined > = {
		outletpro_badge_bg_color: '#FFEE85',
		outletpro_badge_text_color: '#222',
	}
) {
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	vi.mocked( window.matchMedia ).mockReturnValue( {
		...window.matchMedia( '' ),
		matches: reducedMotion,
	} );
	const registry = createProductsRegistry( [ product ] );
	registry.dispatch( coreStore ).addEntities( [
		{
			kind: 'root',
			name: 'site',
			key: false,
			baseURL: '/wp/v2/settings',
		},
	] );
	registry
		.dispatch( coreStore )
		.receiveEntityRecords( 'root', 'site', badgeSettings );
	const item = getProductRow( product, true );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice item={ item } settings={ settings } />
			<OutletToggle item={ item } />
		</RegistryProvider>
	);
	return { ...view, registry };
}

test( 'sparkles only on the discount and restarts cleanly on rapid toggles', () => {
	// Arrange.
	const stop = mockSparkles();
	const view = renderPrice( createProduct(), false );
	expect( sparkles ).not.toHaveBeenCalled();
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	const discount = view.container.querySelector( 'ins' );
	expect( discount ).toHaveTextContent( '£7.00' );
	expect( discount ).not.toHaveAttribute( 'class' );
	expect( sparkles ).toHaveBeenCalledExactlyOnceWith( discount, {
		reducedMotion: 'skip',
		count: 5,
		startVelocity: expect.any( Function ),
		size: 20,
		lifetime: 0.6,
		colors: expect.any( Function ),
	} );
	const colors = getEmittedColors();
	expect( colors[ 0 ] ).toEqual( color( '#FFEE85' ) );
	expect( colors[ 1 ] ).toEqual( colors[ 0 ] );
	expect( colors[ 2 ].l ).toBeGreaterThan( colors[ 0 ].l );
	expect( colors[ 3 ].l ).toBeLessThan( colors[ 0 ].l );
	expect( colors[ 4 ] ).toEqual( color( '#222' ) );
	fireEvent.click( view.getByRole( 'checkbox' ) );
	expect( view.container.querySelector( 'ins' ) ).toBeNull();
	expect( stop ).toHaveBeenCalledTimes( 1 );
	fireEvent.click( view.getByRole( 'checkbox' ) );
	expect( view.container.querySelector( 'ins' ) ).not.toBe( discount );
	expect( sparkles ).toHaveBeenCalledTimes( 2 );
	view.unmount();
	expect( stop ).toHaveBeenCalledTimes( 2 );
} );

test.each( [
	{
		badgeSettings: { outletpro_badge_bg_color: '#123456' },
		colors: [ '#123456' ],
	},
	{
		badgeSettings: {
			outletpro_badge_bg_color: '',
			outletpro_badge_text_color: '#654321',
		},
		colors: [ '#654321' ],
	},
	{
		badgeSettings: {
			outletpro_badge_bg_color: '',
			outletpro_badge_text_color: '',
		},
		colors: undefined,
	},
	{ badgeSettings: {}, colors: undefined },
] )( 'handles unset badge colors %j', ( { badgeSettings, colors } ) => {
	// Arrange.
	mockSparkles();
	const view = renderPrice( createProduct(), false, badgeSettings );
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect( sparkles ).toHaveBeenCalledExactlyOnceWith(
		view.container.querySelector( 'ins' ),
		expect.objectContaining( { colors: expect.any( Function ) } )
	);
	const emitted = getEmittedColors();
	expect( emitted[ 0 ] ).toEqual( color( colors?.[ 0 ] ?? '#FACC15' ) );
	expect( emitted[ 4 ] ).toEqual( color( colors?.[ 0 ] ?? '#FACC15' ) );
} );

test.each( [
	{
		background: '#F81240',
		text: '#222',
		colors: [ '#F81240', '#222' ],
	},
	{
		background: '#F81240',
		text: '#FFFFFF',
		colors: [ '#F81240' ],
	},
	{
		background: '#EFEFEF',
		text: '#000',
		colors: [ '#000' ],
	},
	{
		background: '#FDFBF7',
		text: '#fff',
		colors: undefined,
	},
] )(
	'uses both badge colors while excluding whiteish shades %j',
	( { background, text, colors } ) => {
		// Arrange.
		mockSparkles();
		const view = renderPrice( createProduct(), false, {
			outletpro_badge_bg_color: background,
			outletpro_badge_text_color: text,
		} );
		// Act.
		fireEvent.click( view.getByRole( 'checkbox' ) );
		// Assert.
		expect( sparkles ).toHaveBeenCalledExactlyOnceWith(
			view.container.querySelector( 'ins' ),
			expect.objectContaining( {
				count: 5,
				colors: expect.any( Function ),
			} )
		);
		const emitted = getEmittedColors();
		expect( emitted[ 0 ] ).toEqual( color( colors?.[ 0 ] ?? '#FACC15' ) );
		expect( emitted[ 4 ] ).toEqual(
			color( colors?.[ 1 ] ?? colors?.[ 0 ] ?? '#FACC15' )
		);
	}
);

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
