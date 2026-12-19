/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, fireEvent, render } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { expect, onTestFinished, test, vi } from 'vitest';
import ProductPrice from '../ProductPrice';
import OutletToggle from '../OutletToggle';
import type { MarkdownSettings } from '../markdown-price';
import { getProductRow } from '../presentation';
import {
	createProduct,
	createProductsRegistry,
} from '../../../data/products/test-utils/store-fixtures';
import { PRODUCT_ENTITY } from '../../../data/products/product-entity';
import type { RestProduct } from '../../../data/products/types';
import { createEditorRegistry, currency } from '../../test-utils';
import { registerProductEntity } from '../../../data/products';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

const settings: MarkdownSettings = {
	outletpro_auto_markdown: true,
	outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
};

test.each( [ true, false ] )(
	'uses the pending automatic-markdown setting %s for previews',
	( enabled ) => {
		// Arrange.
		vi.mocked( window.matchMedia ).mockReturnValue( {
			...window.matchMedia( '' ),
			matches: true,
		} );
		const savedSettings = {
			...settings,
			outletpro_auto_markdown: ! enabled,
		};
		const { registry, wrapper } = createEditorRegistry( savedSettings );
		const product = createProduct();
		const { kind, name } = PRODUCT_ENTITY;
		registerProductEntity( registry );
		registry
			.dispatch( coreStore )
			.receiveEntityRecords( kind, name, [ product ] );
		registry
			.dispatch( coreStore )
			.finishResolution( 'getEntityRecord', [ kind, name, product.id ] );
		const item = getProductRow( product, true );
		const view = render(
			<>
				<ProductPrice item={ item } settings={ savedSettings } />
				<OutletToggle item={ item } />
			</>,
			{ wrapper }
		);
		fireEvent.click( view.getByRole( 'checkbox' ) );
		// Act.
		act( () => {
			registry
				.dispatch( coreStore )
				.editEntityRecord( 'root', 'site', undefined, {
					outletpro_auto_markdown: enabled,
				} );
		} );
		// Assert.
		const sale = view.container.querySelector( 'ins' );
		expect( sale?.textContent ?? null ).toBe( enabled ? '£7.00' : null );
		expect( view.container ).toHaveTextContent(
			enabled ? '£7.00' : '£10.00'
		);
	}
);

test.each( [ 'simple', 'external', 'custom-priced' ] )(
	'previews %s prices, reverses safely, and stages only membership',
	async ( type ) => {
		// Arrange.
		vi.mocked( apiFetch ).mockReset();
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		vi.mocked( window.matchMedia ).mockReturnValue( {
			...window.matchMedia( '' ),
			matches: true,
		} );
		const product = createProduct( {
			type,
			regular_price: '19.955',
			meta_data: [
				{ key: '_outletpro_disable_auto_markdown', value: false },
			],
			price_html:
				'<span onclick="alert(1)">£23.95</span><small>including VAT</small><script>alert(1)</script>',
		} );
		const registry = createProductsRegistry( [ product ] );
		const { kind, name } = PRODUCT_ENTITY;
		const { editEntityRecord } = registry.dispatch( coreStore );
		const item = getProductRow( product, true );
		const view = render(
			<RegistryProvider value={ registry }>
				<ProductPrice item={ item } settings={ settings } />
				<OutletToggle item={ item } />
			</RegistryProvider>
		);
		const price = view.container.querySelector( '.outletpro-editor-price' );
		expect( price ).toHaveTextContent( '£19.96' );
		expect( price?.querySelector( 'ins' ) ).toBeNull();
		expect( price ).not.toHaveTextContent( 'VAT' );
		// Act.
		fireEvent.click( view.getByRole( 'checkbox' ) );
		// Assert.
		expect( price?.querySelector( 'ins' ) ).toHaveTextContent( '£13.97' );
		expect( price?.querySelector( 'del' ) ).toHaveTextContent( '£19.96' );
		expect( price?.querySelector( 'del' ) ).toHaveAttribute(
			'aria-hidden',
			'true'
		);
		expect( price ).toHaveAttribute( 'aria-live', 'polite' );
		expect( price ).toHaveAttribute( 'aria-atomic', 'true' );
		// Act.
		await act( async () => {
			await editEntityRecord( kind, name, product.id, {
				meta_data: [
					{ key: '_outletpro_disable_auto_markdown', value: true },
				],
			} );
		} );
		// Assert.
		expect( price?.querySelector( 'ins' ) ).toBeNull();
		// Act.
		await act( async () => {
			await editEntityRecord( kind, name, product.id, {
				meta_data: product.meta_data,
			} );
		} );
		// Assert.
		expect( price?.querySelector( 'ins' ) ).toHaveTextContent( '£13.97' );
		expect(
			registry
				.select( coreStore )
				.getEntityRecordEdits(
					PRODUCT_ENTITY.kind,
					PRODUCT_ENTITY.name,
					product.id
				)
		).toEqual( { outletpro: { is_outlet: true } } );
		fireEvent.click( view.getByRole( 'checkbox' ) );
		expect( price ).toHaveTextContent( '£19.96' );
		expect(
			view.queryByText( 'Original price: £19.96.' )
		).not.toBeInTheDocument();
		expect( price?.querySelector( 'ins' ) ).toBeNull();
		expect( price?.querySelector( 'script, [onclick]' ) ).toBeNull();
		expect( product.regular_price ).toBe( '19.955' );
		expect( apiFetch ).not.toHaveBeenCalled();
	}
);

test.each< [ Partial< RestProduct >, MarkdownSettings | undefined, string ] >( [
	[
		{
			outletpro: { is_outlet: true },
			regular_price: '10',
			sale_price: '',
			on_sale: false,
		},
		settings,
		'£10.00',
	],
	[
		{ outletpro: { is_outlet: true }, sale_price: '7.00', on_sale: true },
		settings,
		'£7.00',
	],
	[ { sale_price: '5.00', on_sale: true }, settings, '£5.00' ],
	[ { sale_price: '7.00', on_sale: true }, settings, '£7.00' ],
	[ {}, { ...settings, outletpro_auto_markdown: false }, '£10.00' ],
	[ {}, undefined, '£10.00' ],
	[ {}, { ...settings, outletpro_automarkdown_ladder: [] }, '£10.00' ],
	[ { sale_price: '5.00', on_sale: false }, undefined, '£10.00' ],
	[ { regular_price: '0' }, settings, '£0.00' ],
	[ { sale_price: '0', on_sale: true }, settings, '£0.00' ],
	[ { sale_price: '', on_sale: true }, settings, '£0.00' ],
	[
		{
			meta_data: [
				{ key: '_outletpro_disable_auto_markdown', value: '1' },
			],
		},
		settings,
		'£10.00',
	],
	[
		{
			meta_data: [
				{ key: '_outletpro_disable_auto_markdown', value: true },
			],
			sale_price: '8.00',
			on_sale: true,
		},
		settings,
		'£8.00',
	],
	[ { regular_price: '', price_html: '' }, settings, '' ],
] )( 'preserves entered prices %j', ( values, markdownSettings, expected ) => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( values );
	const registry = createProductsRegistry( [ product ] );
	const item = getProductRow( product, true );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice item={ item } settings={ markdownSettings } />
			<OutletToggle item={ item } />
		</RegistryProvider>
	);
	const price = view.container.querySelector(
		'.outletpro-editor-price-amounts'
	);
	const html = price?.innerHTML;
	expect(
		price?.querySelector( 'ins' )?.textContent ?? price?.textContent
	).toBe( expected );
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect( price?.innerHTML ).toBe( html );
} );

test.each( [
	{ regular_price: '10garbage' },
	{ sale_price: 'Infinity', on_sale: true },
] )( 'shows an unavailable price for invalid entered prices %j', ( prices ) => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( prices );
	const registry = createProductsRegistry( [ product ] );
	const errorLog = vi
		.spyOn( console, 'error' )
		.mockImplementation( () => {} );
	onTestFinished( () => errorLog.mockRestore() );

	// Act.
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice item={ getProductRow( product, true ) } />
		</RegistryProvider>
	);

	// Assert.
	expect( view.getByText( 'Price unavailable' ) ).toBeVisible();
} );

test.each( [ '0.004', '0.005' ] )(
	'shows an unavailable price when an automatic markdown rounds %s to zero',
	( regularPrice ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		vi.mocked( apiFetch ).mockReset();
		vi.mocked( window.matchMedia ).mockReturnValue( {
			...window.matchMedia( '' ),
			matches: true,
		} );
		const product = createProduct( { regular_price: regularPrice } );
		const registry = createProductsRegistry( [ product ] );
		const item = getProductRow( product, true );
		const errorLog = vi
			.spyOn( console, 'error' )
			.mockImplementation( () => {} );
		try {
			const view = render(
				<RegistryProvider value={ registry }>
					<ProductPrice item={ item } settings={ settings } />
					<OutletToggle item={ item } />
				</RegistryProvider>
			);
			// Act.
			fireEvent.click( view.getByRole( 'checkbox' ) );
			// Assert.
			expect( view.getByText( 'Price unavailable' ) ).toBeVisible();
		} finally {
			errorLog.mockRestore();
		}
	}
);

test.each( [ 'before', 'after' ] )(
	'uses pending markdown settings edited %s adding a product',
	( timing ) => {
		// Arrange.
		vi.mocked( window.matchMedia ).mockReturnValue( {
			...window.matchMedia( '' ),
			matches: true,
		} );
		const savedSettings: MarkdownSettings = {
			outletpro_auto_markdown: true,
			outletpro_markdown_levels: [ 30 ],
			outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
		};
		const { registry, wrapper } = createEditorRegistry( savedSettings );
		const product = createProduct();
		const { kind, name } = PRODUCT_ENTITY;
		registerProductEntity( registry );
		const data = registry.dispatch( coreStore );
		data.receiveEntityRecords( kind, name, [ product ] );
		data.finishResolution( 'getEntityRecord', [ kind, name, product.id ] );
		const item = getProductRow( product, true );
		const view = render(
			<>
				<ProductPrice item={ item } settings={ savedSettings } />
				<OutletToggle item={ item } />
			</>,
			{ wrapper }
		);
		if ( timing === 'after' ) {
			fireEvent.click( view.getByRole( 'checkbox' ) );
		}
		// Act.
		act( () => {
			data.editEntityRecord( 'root', 'site', undefined, {
				outletpro_markdown_levels: [ 50 ],
				outletpro_automarkdown_ladder: [ [ 1, 50 ] ],
			} );
		} );
		if ( timing === 'before' ) {
			fireEvent.click( view.getByRole( 'checkbox' ) );
		}
		// Assert.
		expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
			'£5.00'
		);
	}
);
