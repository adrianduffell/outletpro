/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import {
	act,
	fireEvent,
	render,
	renderHook,
	waitFor,
} from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { http, HttpResponse } from 'msw/http';
import type { ReactNode } from 'react';
import { expect, onTestFinished, test, vi } from 'vitest';
import { server } from '../../../mocks/server';
import ProductPrice from '../../../outlet-editor/products/ProductPrice';
import { getProductRow } from '../../../outlet-editor/products/presentation';
import { currency } from '../../../outlet-editor/test-utils';
import { PRODUCT_ENTITY } from '../product-entity';
import {
	createProduct,
	createProductsRegistry,
} from '../test-utils/store-fixtures';
import useVariations from '../useVariations';

const variationsUrl = 'http://localhost/wc/v3/products/1/variations';
const productUrl = 'http://localhost/wc/v3/products/1';
const variation = {
	id: 21,
	regular_price: '20',
	sale_price: '14',
	on_sale: true,
};

function fixture( isOutlet = false ) {
	const product = createProduct( {
		type: 'variable',
		variations: [ 21 ],
		regular_price: '',
		outletpro: { is_outlet: isOutlet },
	} );
	const registry = createProductsRegistry( [ product ] );
	const { kind, name } = PRODUCT_ENTITY;
	const root = apiFetch.createRootURLMiddleware( 'http://localhost/' );
	apiFetch.use( root );
	onTestFinished( () => {
		apiFetch.unregister( root );
	} );
	function wrapper( { children }: { children: ReactNode } ) {
		return (
			<RegistryProvider value={ registry }>{ children }</RegistryProvider>
		);
	}
	return {
		product,
		wrapper,
		saveProduct: () =>
			registry
				.dispatch( coreStore )
				.saveEntityRecord( kind, name, product, {
					throwOnError: true,
				} ),
	};
}

function pendingResponse() {
	let complete: ( response: Response ) => void;
	let started: () => void;
	let pendingId: string;
	const response = new Promise< Response >( ( resolve ) => {
		complete = resolve;
	} );
	const requested = new Promise< void >( ( resolve ) => {
		started = resolve;
	} );
	const returned = new Promise< void >( ( resolve ) => {
		const onResponse = ( { requestId }: { requestId: string } ) => {
			if ( requestId === pendingId ) {
				resolve();
			}
		};
		server.events.on( 'response:mocked', onResponse );
		onTestFinished( () =>
			server.events.removeListener( 'response:mocked', onResponse )
		);
	} );
	return {
		requested,
		returned,
		respond: ( value: Response ) => complete( value ),
		handle: ( { requestId }: { requestId: string } ) => {
			pendingId = requestId;
			started();
			return response;
		},
	};
}

test( 'shows an unavailable price after a failed cached refresh', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const { product, wrapper, saveProduct } = fixture();
	server.use(
		http.get( variationsUrl, () => HttpResponse.json( [ variation ] ) ),
		http.post( productUrl, () => HttpResponse.json( product ) )
	);
	const view = render(
		<ProductPrice item={ getProductRow( product, true ) } />,
		{ wrapper }
	);
	expect( await view.findByText( '£14.00' ) ).toBeVisible();
	server.use(
		http.get( variationsUrl, () =>
			HttpResponse.json( {}, { status: 500 } )
		)
	);
	// Act.
	await act( async () => {
		await saveProduct();
	} );
	// Assert.
	expect( await view.findByText( 'Price unavailable' ) ).toBeVisible();
	expect( view.queryByText( '£14.00' ) ).not.toBeInTheDocument();
	expect( view.queryByText( 'Loading price…' ) ).not.toBeInTheDocument();
} );

test( 'preserves an entered variation price through a failed refresh', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const { product, wrapper, saveProduct } = fixture( true );
	server.use(
		http.get( variationsUrl, () => HttpResponse.json( [ variation ] ) ),
		http.post( productUrl, () => HttpResponse.json( product ) )
	);
	const view = render(
		<ProductPrice
			item={ getProductRow( product, true ) }
			settings={ { outletpro_markdown_levels: [ 40 ] } }
		/>,
		{ wrapper }
	);
	fireEvent.click(
		await view.findByRole( 'button', { name: /Change markdown for Hat$/ } )
	);
	fireEvent.click( view.getByRole( 'button', { name: /40% off/ } ) );
	expect( await view.findByText( '£12.00' ) ).toBeVisible();
	server.use(
		http.get( variationsUrl, () =>
			HttpResponse.json( {}, { status: 500 } )
		)
	);
	// Act.
	await act( async () => {
		await saveProduct();
	} );
	expect( await view.findByText( 'Price unavailable' ) ).toBeVisible();
	server.use(
		http.get( variationsUrl, () => HttpResponse.json( [ variation ] ) )
	);
	await act( async () => {
		await saveProduct();
	} );
	// Assert.
	expect( await view.findByText( '£12.00' ) ).toBeVisible();
} );

test( 'reports a request failure after remounting', async () => {
	// Arrange.
	const { wrapper } = fixture();
	const response = pendingResponse();
	server.use( http.get( variationsUrl, response.handle ) );
	const first = renderHook( () => useVariations( 1 ), { wrapper } );
	await response.requested;
	first.unmount();
	// Act.
	await act( async () => {
		response.respond( HttpResponse.json( {}, { status: 500 } ) );
		await response.returned;
	} );
	server.use(
		http.get( variationsUrl, () => HttpResponse.json( [ variation ] ) )
	);
	const second = renderHook( () => useVariations( 1 ), { wrapper } );
	// Assert.
	expect( second.result.current ).toEqual( {
		records: null,
		error: true,
		isResolving: false,
	} );
} );

test( 'recovers from a request failure after saving the product', async () => {
	// Arrange.
	const { product, wrapper, saveProduct } = fixture();
	server.use(
		http.get( variationsUrl, () =>
			HttpResponse.json( {}, { status: 500 } )
		),
		http.post( productUrl, () => HttpResponse.json( product ) )
	);
	const { result } = renderHook( () => useVariations( 1 ), { wrapper } );
	await waitFor( () => expect( result.current.error ).toBe( true ) );
	const fresh = { ...variation, sale_price: '10' };
	server.use(
		http.get( variationsUrl, () => HttpResponse.json( [ fresh ] ) )
	);
	// Act.
	await act( async () => {
		await saveProduct();
	} );
	// Assert.
	await waitFor( () =>
		expect( result.current ).toEqual( {
			records: [ fresh ],
			error: false,
			isResolving: false,
		} )
	);
} );

test.each( [ false, true ] )(
	'keeps newer variation data when a stale response fails=%s',
	async ( fails ) => {
		// Arrange.
		const { product, wrapper, saveProduct } = fixture();
		const older = pendingResponse();
		server.use(
			http.get( variationsUrl, older.handle ),
			http.post( productUrl, () => HttpResponse.json( product ) )
		);
		const { result } = renderHook( () => useVariations( 1 ), { wrapper } );
		await older.requested;
		server.use(
			http.get( variationsUrl, () => HttpResponse.json( [ variation ] ) )
		);
		await act( async () => {
			await saveProduct();
		} );
		await waitFor( () =>
			expect( result.current.records ).toEqual( [ variation ] )
		);
		// Act.
		await act( async () => {
			older.respond(
				fails
					? HttpResponse.json( {}, { status: 500 } )
					: HttpResponse.json( [ { ...variation, sale_price: '5' } ] )
			);
			await older.returned;
		} );
		// Assert.
		expect( result.current.records ).toEqual( [ variation ] );
		expect( result.current.error ).toBe( false );
	}
);
