/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, fireEvent, render, waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { http, HttpResponse } from 'msw/http';
import { expect, onTestFinished, test, vi } from 'vitest';
import { server } from '../../../mocks/server';
import ProductPrice from '../ProductPrice';
import OutletToggle from '../OutletToggle';
import { getProductRow } from '../presentation';
import { PRODUCT_ENTITY } from '../../../data/products/product-entity';
import {
	createProduct,
	createProductsRegistry,
} from '../../../data/products/test-utils/store-fixtures';
import { currency } from '../../test-utils';

function variation( id: number, regular: string, sale = '' ) {
	return {
		id,
		regular_price: regular,
		sale_price: sale,
		on_sale: sale !== '',
	};
}

test( 'previews all native pages, reverses locally, and refreshes saved variation prices', async () => {
	// Arrange.
	vi.mocked( window.matchMedia ).mockReturnValue( {
		...window.matchMedia( '' ),
		matches: true,
	} );
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( {
		type: 'custom-variable',
		variations: [ 1, 101 ],
		regular_price: '',
		price_html: 'taxed range',
	} );
	const registry = createProductsRegistry( [ product ] );
	let finish: ( response: Response ) => void = vi.fn();
	const secondPage = new Promise< Response >( ( resolve ) => {
		finish = resolve;
	} );
	let saved = false;
	const fetch = vi
		.spyOn( globalThis, 'fetch' )
		.mockImplementation( async ( input ) => {
			if ( typeof input !== 'string' ) {
				throw new Error( 'Unexpected request input.' );
			}
			const url = new URL( input, 'http://localhost' );
			if ( url.pathname === '/wc/v3/products/1' ) {
				saved = true;
				return new Response(
					JSON.stringify( {
						...product,
						outletpro: { is_outlet: true },
					} )
				);
			}
			if ( saved ) {
				return new Response(
					JSON.stringify( [
						variation( 1, '100', '65' ),
						variation( 101, '500', '325' ),
					] )
				);
			}
			if ( url.searchParams.get( 'page' ) === '2' ) {
				return secondPage;
			}
			expect( url.pathname ).toBe( '/wc/v3/products/1/variations' );
			expect( url.searchParams.get( 'per_page' ) ).toBe( '100' );
			expect( url.searchParams.get( 'status' ) ).toBe( 'publish' );
			url.searchParams.set( 'page', '2' );
			return new Response(
				JSON.stringify(
					Array.from( { length: 100 }, ( _, index ) =>
						variation( index + 1, '100' )
					)
				),
				{ headers: { Link: `<${ url.href }>; rel="next"` } }
			);
		} );
	try {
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
		await waitFor( () => expect( fetch ).toHaveBeenCalledTimes( 2 ) );
		// Act.
		fireEvent.click( view.getByRole( 'checkbox' ) );
		// Assert.
		expect( view.getByText( 'Loading price…' ) ).toBeVisible();
		expect( view.container.querySelector( 'ins' ) ).toBeNull();
		// Act.
		await act( async () =>
			finish(
				new Response( JSON.stringify( [ variation( 101, '500' ) ] ) )
			)
		);
		// Assert.
		expect( await view.findByText( '£70.00–£350.00' ) ).toBeVisible();
		expect( view.container.querySelector( 'del' ) ).toHaveTextContent(
			'£100.00–£500.00'
		);
		fireEvent.click( view.getByRole( 'checkbox' ) );
		expect( view.getByText( '£100.00–£500.00' ) ).toBeVisible();
		expect( view.container.querySelector( 'ins' ) ).toBeNull();
		fireEvent.click( view.getByRole( 'checkbox' ) );
		expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
			'£70.00–£350.00'
		);
		expect( fetch ).toHaveBeenCalledTimes( 2 );
		// Act.
		await act( async () => {
			await registry
				.dispatch( coreStore )
				.saveEditedEntityRecord(
					PRODUCT_ENTITY.kind,
					PRODUCT_ENTITY.name,
					product.id,
					{ throwOnError: true }
				);
		} );
		// Assert.
		expect( await view.findByText( '£65.00–£325.00' ) ).toBeVisible();
		expect( fetch ).toHaveBeenCalledTimes( 4 );
		view.unmount();
	} finally {
		fetch.mockRestore();
	}
} );

test.each( [
	{
		status: 500,
		body: { code: 'error', message: 'Unavailable' },
	},
	{
		status: 200,
		body: [ variation( 1, '10garbage' ) ],
	},
	{
		status: 200,
		body: [ variation( 1, '10', 'Infinity' ) ],
	},
] )( 'handles unavailable variation prices %j', async ( response ) => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( { type: 'custom', variations: [ 1 ] } );
	const registry = createProductsRegistry( [ product ] );
	const root = apiFetch.createRootURLMiddleware( 'http://localhost/' );
	apiFetch.use( root );
	onTestFinished( () => {
		apiFetch.unregister( root );
	} );
	server.use(
		http.get( 'http://localhost/wc/v3/products/1/variations', () =>
			HttpResponse.json( response.body, { status: response.status } )
		)
	);
	// Act.
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice item={ getProductRow( product, true ) } />
		</RegistryProvider>
	);
	// Assert.
	expect( await view.findByText( 'Price unavailable' ) ).toBeVisible();
	expect( view.queryByText( 'Loading price…' ) ).not.toBeInTheDocument();
	const liveRegion = view
		.getByText( 'Price unavailable' )
		.closest( '[aria-live="polite"]' );
	expect( liveRegion ).toHaveAttribute( 'aria-busy', 'false' );
	view.unmount();
} );
