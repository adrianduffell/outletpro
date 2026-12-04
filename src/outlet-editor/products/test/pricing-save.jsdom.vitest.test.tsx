/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import {
	act,
	fireEvent,
	render,
	waitFor,
	within,
} from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { expect, test, vi } from 'vitest';
import OutletEditorScreen from '../../OutletEditorScreen';
import { createEditorRegistry } from '../../test-utils';
import { registerProductEntity } from '../../../data/products';
import { createProductPriceMiddleware } from '../../../data/products/price-save';
import { PRODUCT_ENTITY } from '../../../data/products/product-entity';
import {
	createProduct,
	productsResponse,
} from '../../../data/products/test-utils/store-fixtures';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

test( 'disables price editing while a save is pending and restores it after completion', async () => {
	// Arrange.
	vi.stubGlobal( 'ResizeObserver', function ResizeObserver() {
		return { observe() {}, unobserve() {}, disconnect() {} };
	} );
	const { registry, wrapper } = createEditorRegistry( {
		outletpro_markdown_levels: [ 25 ],
	} );
	registerProductEntity( registry );
	const product = createProduct( {
		regular_price: '120',
		outletpro: { is_outlet: true },
	} );
	const saved = { ...product, sale_price: '90.00', on_sale: true };
	let current = product;
	let complete: () => void = vi.fn();
	const pending = new Promise< void >( ( resolve ) => {
		complete = resolve;
	} );
	const middleware = createProductPriceMiddleware( registry );
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( ( options ) =>
		middleware( options, async ( request ) => {
			const path = new URL( request.path ?? '', 'http://localhost' )
				.pathname;
			if ( path === '/wp/v2/product' ) {
				return new Response( null, {
					headers: { Allow: 'GET, POST' },
				} );
			}
			if ( request.method === 'PUT' ) {
				await pending;
				current = saved;
				return current;
			}
			if ( path === '/wc/v3/products/1' ) {
				return current;
			}
			if ( path === '/wc/v3/products' ) {
				return productsResponse( [ current ] );
			}
			return new Response(
				JSON.stringify( {
					id: 39,
					title: { raw: 'Outlet' },
					slug: 'outlet',
					status: 'publish',
					link: '/outlet/',
				} )
			);
		} )
	);
	const view = render(
		<OutletEditorScreen config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	await view.findByRole( 'button', {
		name: 'Change markdown for Hat',
	} );
	const save = within(
		view.getByRole( 'toolbar', { name: 'Page actions' } )
	).getByRole( 'button', { name: 'Save' } );
	// Act.
	act( () => {
		registry
			.dispatch( coreStore )
			.editEntityRecord( PRODUCT_ENTITY.kind, PRODUCT_ENTITY.name, 1, {
				pending_sale_prices: [ { id: 1, sale_price: '90.00' } ],
			} );
	} );
	fireEvent.click( save );
	fireEvent.click(
		within(
			view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
		).getByRole( 'button', { name: 'Save' } )
	);
	// Assert.
	await waitFor( () =>
		expect(
			view.getByRole( 'button', { name: 'Change markdown for Hat' } )
		).toBeDisabled()
	);
	expect( save ).toBeDisabled();
	// Act.
	await act( async () => complete() );
	await within( view.container ).findByText( 'Site updated.' );
	// Assert.
	await waitFor( () =>
		expect(
			view.getByRole( 'button', { name: 'Change markdown for Hat' } )
		).toBeEnabled()
	);
	expect(
		view.getByRole( 'button', { name: 'Change markdown for Hat' } )
	).toHaveTextContent( '£90.00' );
} );
