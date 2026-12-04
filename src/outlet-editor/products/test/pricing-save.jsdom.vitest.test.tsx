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
import type {
	RestVariation,
	SalePriceUpdate,
} from '../../../data/products/types';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

test( 'keeps pricing pending after cancelling review and saves one variation batch through the real review flow', async () => {
	// Arrange.
	vi.stubGlobal( 'ResizeObserver', function ResizeObserver() {
		return { observe() {}, unobserve() {}, disconnect() {} };
	} );
	const { registry, wrapper } = createEditorRegistry( {
		outletpro_markdown_levels: [ 25, 50 ],
	} );
	registerProductEntity( registry );
	const middleware = createProductPriceMiddleware( registry );
	const page = {
		id: 39,
		title: { raw: 'Outlet' },
		slug: 'outlet',
		status: 'publish',
		link: '/outlet/',
	};
	const product = createProduct( {
		type: 'variable',
		regular_price: '',
		variations: [ 21, 22 ],
		outletpro: { is_outlet: true },
	} );
	let variations: RestVariation[] = [
		{ id: 21, regular_price: '120', sale_price: '', on_sale: false },
		{ id: 22, regular_price: '200', sale_price: '', on_sale: false },
	];
	let complete: () => void = vi.fn();
	const batch = new Promise< void >( ( resolve ) => {
		complete = resolve;
	} );
	const writes: { path: string; data: unknown }[] = [];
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
			if ( request.method === 'POST' ) {
				writes.push( { path, data: request.data } );
				await batch;
				variations = variations.map( ( variation ) => ( {
					...variation,
					sale_price: request.data.update.find(
						( price: SalePriceUpdate ) => price.id === variation.id
					).sale_price,
					on_sale: true,
				} ) );
				return { update: variations };
			}
			if ( path === '/wc/v3/products/1/variations' ) {
				return variations;
			}
			if ( path === '/wc/v3/products/1' ) {
				return product;
			}
			if ( path === '/wc/v3/products' ) {
				return productsResponse( [ product ] );
			}
			return new Response( JSON.stringify( page ) );
		} )
	);
	const view = render(
		<OutletEditorScreen config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	const trigger = await view.findByRole( 'button', {
		name: 'Change markdown for Hat',
	} );
	const save = within(
		view.getByRole( 'toolbar', { name: 'Page actions' } )
	).getByRole( 'button', { name: 'Save' } );
	// Act.
	fireEvent.click( trigger );
	fireEvent.click(
		within(
			await view.findByRole( 'dialog', { name: 'Price markdown' } )
		).getByRole( 'button', { name: /25% off/ } )
	);
	fireEvent.click( save );
	fireEvent.click(
		within(
			view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
		).getByRole( 'button', { name: 'Cancel' } )
	);
	// Assert.
	expect( writes ).toEqual( [] );
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£90.00–£150.00'
	);
	// Act.
	fireEvent.click( save );
	const review = within(
		view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
	);
	expect( review.getAllByRole( 'checkbox' ) ).toHaveLength( 1 );
	fireEvent.click( review.getByRole( 'button', { name: 'Save' } ) );
	await waitFor( () => expect( writes ).toHaveLength( 1 ) );
	// Assert.
	expect( save ).toBeDisabled();
	expect(
		view.getByRole( 'button', { name: 'Change markdown for Hat' } )
	).toBeDisabled();
	// Act.
	await act( async () => complete() );
	await within( view.container ).findByText( 'Site updated.' );
	// Assert.
	expect( writes ).toEqual( [
		{
			path: '/wc/v3/products/1/variations/batch',
			data: {
				update: [
					{
						id: 21,
						sale_price: '90.00',
						date_on_sale_from: '',
						date_on_sale_to: '',
					},
					{
						id: 22,
						sale_price: '150.00',
						date_on_sale_from: '',
						date_on_sale_to: '',
					},
				],
			},
		},
	] );
	expect(
		registry
			.select( coreStore )
			.hasEditsForEntityRecord(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				1
			)
	).toBe( false );
	await waitFor( () =>
		expect(
			view.getByRole( 'button', { name: 'Change markdown for Hat' } )
		).toBeEnabled()
	);
	expect(
		view.getByRole( 'button', { name: 'Change markdown for Hat' } )
	).toHaveTextContent( '£90.00–£150.00' );
} );
