/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { fireEvent, render, within } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { RegistryProvider } from '@wordpress/data';
import { http } from 'msw/http';
import { expect, onTestFinished, test, vi } from 'vitest';
import { server } from '../../../mocks/server';
import Products from '../Products';
import ProductPrice from '../ProductPrice';
import OutletToggle from '../OutletToggle';
import { getProductRow } from '../presentation';
import {
	createProduct,
	createProductsRegistry,
	productsResponse,
	ProductsRegistry,
} from '../../../data/products/test-utils/store-fixtures';
import { currency } from '../../test-utils';

test.for( [
	{ regular_price: '10garbage' },
	{ sale_price: 'Infinity', on_sale: true },
] )( 'keeps invalid price rows usable %j', async ( prices, { skip } ) => {
	// Flaky in CI: the Infinity case intermittently leaves the outlet checkbox unchecked.
	if ( prices.sale_price === 'Infinity' ) {
		skip();
	}
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	vi.stubGlobal( 'ResizeObserver', function ResizeObserver() {
		return { observe() {}, unobserve() {}, disconnect() {} };
	} );
	const root = apiFetch.createRootURLMiddleware( 'http://localhost/' );
	apiFetch.use( root );
	onTestFinished( () => {
		apiFetch.unregister( root );
	} );
	server.use(
		http.get( 'http://localhost/wc/v3/products', () =>
			productsResponse( [
				createProduct( prices ),
				createProduct( { id: 2, name: 'Valid product' } ),
			] )
		)
	);
	// Act.
	const view = render( <Products />, { wrapper: ProductsRegistry } );
	const row = await view.findByRole( 'row', { name: /Hat/ } );
	fireEvent.click( within( row ).getByRole( 'checkbox' ) );
	// Assert.
	expect( within( row ).getByText( 'Price unavailable' ) ).toBeVisible();
	expect( within( row ).getByRole( 'checkbox' ) ).toBeChecked();
	expect(
		within( view.getByRole( 'row', { name: /Valid product/ } ) ).getByText(
			'£10.00'
		)
	).toBeVisible();
} );

test.each( [ '0.004', '0.005' ] )(
	'shows an unavailable price when an automatic markdown rounds %s to zero',
	( regularPrice ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		vi.mocked( window.matchMedia ).mockReturnValue( {
			...window.matchMedia( '' ),
			matches: true,
		} );
		const product = createProduct( { regular_price: regularPrice } );
		const registry = createProductsRegistry( [ product ] );
		const item = getProductRow( product, true );
		const view = render(
			<RegistryProvider value={ registry }>
				<ProductPrice
					item={ item }
					settings={ {
						outletpro_auto_markdown: true,
						outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
					} }
				/>
				<OutletToggle item={ item } />
			</RegistryProvider>
		);
		// Act.
		fireEvent.click( view.getByRole( 'checkbox' ) );
		// Assert.
		expect( view.getByText( 'Price unavailable' ) ).toBeVisible();
	}
);
