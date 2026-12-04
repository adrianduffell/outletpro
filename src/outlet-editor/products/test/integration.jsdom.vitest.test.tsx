/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { fireEvent, render, within, waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { expect, test, vi } from 'vitest';
import OutletEditorScreen from '../../OutletEditorScreen';
import { createEditorRegistry } from '../../test-utils';
import { registerProductEntity } from '../../../data/products';
import {
	createProduct,
	productsResponse,
} from '../../../data/products/test-utils/store-fixtures';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );
vi.hoisted( () => {
	vi.stubGlobal( 'ResizeObserver', function ResizeObserver() {
		return { observe() {}, unobserve() {}, disconnect() {} };
	} );
} );

test( 'includes product edits in native review and saves only selected products', async () => {
	// Arrange.
	vi.stubGlobal(
		'matchMedia',
		vi.fn( () => ( {
			matches: true,
			addListener: vi.fn(),
			removeListener: vi.fn(),
		} ) )
	);
	const page = {
		id: 39,
		title: { raw: 'Outlet' },
		slug: 'outlet',
		status: 'publish',
		link: '/outlet/',
	};
	let products = [
		createProduct( { price_html: '£12.00 <small>including VAT</small>' } ),
		createProduct( { id: 2, name: 'Scarf &amp; hat' } ),
	];
	const writes: { path: string; data: unknown }[] = [];
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async ( options ) => {
		const path = new URL( options.path ?? '', 'http://localhost' ).pathname;
		if ( path === '/wp/v2/product' ) {
			return new Response( null, { headers: { Allow: 'GET, POST' } } );
		}
		if ( [ 'POST', 'PUT' ].includes( options.method ?? '' ) ) {
			writes.push( { path, data: options.data } );
			if ( path === '/wp/v2/pages/39' ) {
				return { ...page, ...options.data };
			}
			products = products.map( ( product ) =>
				path === `/wc/v3/products/${ product.id }`
					? {
							...product,
							...options.data,
							sale_price:
								typeof options.data?.sale_price === 'string'
									? options.data.sale_price
									: '7',
							on_sale: true,
						}
					: product
			);
			return products.find( ( product ) =>
				path.endsWith( `/${ product.id }` )
			);
		}
		if ( path.startsWith( '/wc/v3/products' ) ) {
			return productsResponse( products );
		}
		return new Response( JSON.stringify( page ) );
	} );
	const { registry, wrapper } = createEditorRegistry( {
		outletpro_auto_markdown: true,
		outletpro_markdown_levels: [ 30, 50 ],
	} );
	registerProductEntity( registry );
	const view = render(
		<OutletEditorScreen config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	const hat = await view.findByRole( 'checkbox', {
		name: 'Include Hat in outlet',
	} );
	const scarf = view.getByRole( 'checkbox', {
		name: 'Include Scarf & hat in outlet',
	} );
	const slugButton = await view.findByRole( 'button', {
		name: 'outlet',
	} );
	const save = within(
		view.getByRole( 'toolbar', { name: 'Page actions' } )
	).getByRole( 'button', { name: 'Save' } );

	// Act.
	fireEvent.click( hat );
	fireEvent.click( scarf );
	expect(
		view
			.getByRole( 'row', { name: /Hat/ } )
			.querySelector( '.outletpro-editor-price' )
	).toHaveTextContent( '£10.00' );
	expect(
		view.getByRole( 'row', { name: /Hat/ } ).querySelector( 'ins' )
	).toBeNull();
	fireEvent.click(
		view.getByRole( 'button', { name: 'Edit sale price for Hat' } )
	);
	fireEvent.change( view.getByRole( 'slider', { name: 'Markdown level' } ), {
		target: { value: '2' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	fireEvent.click( slugButton );
	const slug = view.getByRole( 'textbox', { name: 'Slug' } );
	fireEvent.change( slug, { target: { value: 'sale' } } );
	fireEvent.keyDown( slug, { key: 'Escape', keyCode: 27 } );
	fireEvent.click( save );
	const review = within(
		view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
	);
	expect( review.getByRole( 'button', { name: 'Products' } ) ).toBeVisible();
	fireEvent.click( review.getByRole( 'checkbox', { name: 'Scarf & hat' } ) );
	fireEvent.click( review.getByRole( 'checkbox', { name: 'Outlet' } ) );
	fireEvent.click( review.getByRole( 'button', { name: 'Save' } ) );
	await within( view.container ).findByText( 'Site updated.' );

	// Assert.
	expect(
		view.getByRole( 'row', { name: /Hat/ } ).querySelector( 'ins' )
	).toHaveTextContent( '£5.00' );
	expect( writes ).toEqual( [
		{
			path: '/wc/v3/products/1',
			data: { id: 1, sale_price: '5.00', outletpro: { is_outlet: true } },
		},
	] );
	expect( view.getByRole( 'button', { name: 'sale' } ) ).toHaveTextContent(
		'sale'
	);
	expect( scarf ).toBeChecked();
	expect( save ).toBeEnabled();
	fireEvent.click( save );
	const remaining = within(
		view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
	);
	expect(
		remaining.getByRole( 'checkbox', { name: 'Scarf & hat' } )
	).toBeChecked();
	expect(
		remaining.queryByRole( 'checkbox', { name: 'Hat' } )
	).not.toBeInTheDocument();
	fireEvent.click( remaining.getByRole( 'button', { name: 'Save' } ) );
	await waitFor( () => expect( save ).toBeDisabled() );
	expect( writes.slice( 1 ) ).toEqual(
		expect.arrayContaining( [
			{
				path: '/wc/v3/products/2',
				data: { id: 2, outletpro: { is_outlet: true } },
			},
			{ path: '/wp/v2/pages/39', data: { id: 39, slug: 'sale' } },
		] )
	);
} );
