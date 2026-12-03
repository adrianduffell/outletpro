/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { fireEvent, render } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { expect, test, vi } from 'vitest';
import ProductPrice from '../ProductPrice';
import OutletToggle from '../OutletToggle';
import { getProductRow } from '../presentation';
import {
	createProduct,
	createProductsRegistry,
} from '../../../data/products/test-utils/store-fixtures';
import { PRODUCT_ENTITY } from '../../../data/products/product-entity';
import { currency } from '../../test-utils';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

const settings = {
	outletpro_auto_markdown: true,
	outletpro_markdown_levels: [ 30 ],
};

test( 'previews normalized prices, reverses safely, and stages only membership', () => {
	// Arrange.
	vi.mocked( apiFetch ).mockReset();
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( {
		regular_price: '19.955',
		price_html:
			'<span onclick="alert(1)">£19.96</span><script>alert(1)</script>',
	} );
	const registry = createProductsRegistry( [ product ] );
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
	expect( price?.querySelector( 'ins' ) ).toBeNull();
	expect( price?.querySelector( 'script, [onclick]' ) ).toBeNull();
	expect( product.regular_price ).toBe( '19.955' );
	expect( apiFetch ).not.toHaveBeenCalled();
} );

test.each( [
	{
		description: 'saved outlet removal',
		product: {
			outletpro: { is_outlet: true },
			price_html: '<del>£10.00</del><ins>£7.00</ins>',
			sale_price: '7.00',
			on_sale: true,
		},
		settings,
	},
	{
		description: 'a lower active sale',
		product: {
			price_html: '<del>£10.00</del><ins>£5.00</ins>',
			sale_price: '5.00',
			on_sale: true,
		},
		settings,
	},
	{
		description: 'an equal active sale',
		product: {
			price_html: '<del>£10.00</del><ins>£7.00</ins>',
			sale_price: '7.00',
			on_sale: true,
		},
		settings,
	},
	{
		description: 'a variable product',
		product: { type: 'variable', price_html: '£5.00–£10.00' },
		settings,
	},
	{
		description: 'disabled automatic markdowns',
		product: {},
		settings: { ...settings, outletpro_auto_markdown: false },
	},
	{ description: 'unavailable settings', product: {}, settings: undefined },
	{
		description: 'no markdown levels',
		product: {},
		settings: { ...settings, outletpro_markdown_levels: [] },
	},
] )( 'preserves the displayed price for $description', ( scenario ) => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( scenario.product );
	const registry = createProductsRegistry( [ product ] );
	const item = getProductRow( product, true );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice item={ item } settings={ scenario.settings } />
			<OutletToggle item={ item } />
		</RegistryProvider>
	);
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect(
		view.container.querySelector( '.outletpro-editor-price-amounts' )
			?.innerHTML
	).toBe( item.price );
} );
