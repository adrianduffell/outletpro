/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, fireEvent, render } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { expect, test, vi } from 'vitest';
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
import { currency } from '../../test-utils';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

const settings = {
	outletpro_auto_markdown: true,
	outletpro_markdown_levels: [ 30 ],
};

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
		{ outletpro: { is_outlet: true }, sale_price: '7.00', on_sale: true },
		settings,
		'£7.00',
	],
	[ { sale_price: '5.00', on_sale: true }, settings, '£5.00' ],
	[ { sale_price: '7.00', on_sale: true }, settings, '£7.00' ],
	[ {}, { ...settings, outletpro_auto_markdown: false }, '£10.00' ],
	[ {}, undefined, '£10.00' ],
	[ {}, { ...settings, outletpro_markdown_levels: [] }, '£10.00' ],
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

test( 'opens at the automatic price and stages None locally', () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	vi.mocked( window.matchMedia ).mockReturnValue( {
		...window.matchMedia( '' ),
		matches: true,
	} );
	vi.mocked( apiFetch ).mockReset();
	const product = createProduct();
	const registry = createProductsRegistry( [ product ] );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ settings }
			/>
			<OutletToggle item={ getProductRow( product, true ) } />
		</RegistryProvider>
	);
	const { kind, name } = PRODUCT_ENTITY;
	const data = registry.select( coreStore );
	const id = product.id;
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	const trigger = view.getByRole( 'button', {
		name: 'Edit price markdown for Hat',
	} );
	fireEvent.click( trigger );
	const slider = view.getByRole( 'slider' );
	// Assert.
	expect( trigger ).toHaveAccessibleDescription(
		'Original price: £10.00.£7.00'
	);
	expect( slider ).toHaveAttribute( 'aria-valuetext', '30%' );
	fireEvent.change( slider, { target: { value: '1' } } );
	expect( data.getEntityRecordEdits( kind, name, id ) ).toEqual( {
		outletpro: { is_outlet: true },
	} );
	fireEvent.change( slider, { target: { value: '0' } } );
	fireEvent.keyDown( slider, { key: 'Escape', keyCode: 27 } );
	expect( trigger ).toHaveAccessibleDescription( '£10.00' );
	expect( data.getEntityRecordEdits( kind, name, id ) ).toEqual( {
		outletpro: { is_outlet: true },
		meta_data: [ { key: '_outletpro_disable_auto_markdown', value: true } ],
	} );
	expect( apiFetch ).not.toHaveBeenCalled();
} );

test( 'previews date-only edits through a failed save and follows the retry response while open', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	vi.mocked( window.matchMedia ).mockReturnValue( {
		...window.matchMedia( '' ),
		matches: true,
	} );
	vi.mocked( apiFetch ).mockReset();
	const product = createProduct( {
		outletpro: { is_outlet: true },
		sale_price: '7.00',
		date_on_sale_from: '2027-01-01T00:00:00',
		date_on_sale_to: '2027-02-01T00:00:00',
	} );
	const registry = createProductsRegistry( [ product ] );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ {
					...settings,
					outletpro_markdown_levels: [ 30, 50 ],
				} }
			/>
		</RegistryProvider>
	);
	const { kind, name } = PRODUCT_ENTITY;
	const data = registry.select( coreStore );
	const id = product.id;
	const save = () =>
		registry
			.dispatch( coreStore )
			.saveEditedEntityRecord( kind, name, product.id, {
				throwOnError: true,
			} );
	const pending = {
		date_on_sale_from: null,
		date_on_sale_to: null,
		meta_data: [ { key: '_outletpro_disable_auto_markdown', value: true } ],
	};
	// Act.
	fireEvent.click(
		view.getByRole( 'button', { name: 'Edit price markdown for Hat' } )
	);
	const slider = view.getByRole( 'slider' );
	fireEvent.change( slider, { target: { value: '2' } } );
	fireEvent.change( slider, { target: { value: '1' } } );
	// Assert.
	expect( view.getByText( '£7.00' ) ).toBeVisible();
	expect( data.getEntityRecordEdits( kind, name, id ) ).toEqual( pending );
	vi.mocked( apiFetch ).mockRejectedValueOnce( new Error( 'Save failed.' ) );
	await act( async () => {
		await expect( save() ).rejects.toThrow( 'Save failed.' );
	} );
	expect( data.getEntityRecordEdits( kind, name, id ) ).toEqual( pending );
	vi.mocked( apiFetch ).mockResolvedValueOnce( {
		...product,
		...pending,
		sale_price: '4.99',
		on_sale: true,
	} );
	await act( async () => {
		await save();
	} );
	expect( view.getByText( '£4.99' ) ).toBeVisible();
	expect( slider ).toHaveAttribute( 'aria-valuetext', 'Other' );
} );
