/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import {
	act,
	fireEvent,
	render,
	within,
	waitFor,
} from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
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

test( 'previews prices and saves selected product edits with authoritative prices', async () => {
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
		createProduct( {
			id: 2,
			name: 'Scarf &amp; hat',
			type: 'variable',
			variations: [ 21, 22 ],
			regular_price: '',
			price_html: '£12.00–£24.00',
		} ),
	];
	let variations = [
		{ id: 21, regular_price: '10', sale_price: '', on_sale: false },
		{ id: 22, regular_price: '20', sale_price: '', on_sale: false },
	];
	const writes: { path: string; data: unknown }[] = [];
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async ( options ) => {
		const path = new URL( options.path ?? '', 'http://localhost' ).pathname;
		if ( path === '/wp/v2/product' ) {
			return new Response( null, { headers: { Allow: 'GET, POST' } } );
		}
		if ( path === '/wc/v3/products/2/variations' ) {
			return variations;
		}
		if ( [ 'POST', 'PUT' ].includes( options.method ?? '' ) ) {
			writes.push( { path, data: options.data } );
			if ( path === '/wp/v2/pages/39' ) {
				return { ...page, ...options.data };
			}
			if ( path === '/wc/v3/products/2' ) {
				variations = [
					{
						id: 21,
						regular_price: '10',
						sale_price: '6.50',
						on_sale: true,
					},
					{
						id: 22,
						regular_price: '20',
						sale_price: '13.00',
						on_sale: true,
					},
				];
			}
			products = products.map( ( product ) =>
				path === `/wc/v3/products/${ product.id }`
					? {
							...product,
							...options.data,
							sale_price:
								product.type === 'variable'
									? ''
									: ( options.data?.sale_price ?? '6.50' ),
							on_sale: true,
							price_html:
								'<del>£12.00</del><ins>£7.80</ins><small>including VAT</small>',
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
	await view.findByText( '£10.00–£20.00' );
	expect(
		view
			.getByRole( 'row', { name: /Hat/ } )
			.querySelector( '.outletpro-editor-price' )
	).toHaveTextContent( '£10.00' );

	// Act.
	fireEvent.click( hat );
	fireEvent.click( scarf );
	expect(
		view.getByRole( 'row', { name: /Scarf/ } ).querySelector( 'ins' )
	).toHaveTextContent( '£7.00–£14.00' );
	expect(
		view.getByRole( 'row', { name: /Hat/ } ).querySelector( 'ins' )
	).toHaveTextContent( '£7.00' );
	expect( writes ).toEqual( [] );
	fireEvent.click(
		view.getByRole( 'button', { name: 'Edit price markdown for Hat' } )
	);
	fireEvent.change( view.getByRole( 'slider', { name: 'Markdown level' } ), {
		target: { value: '2' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	expect(
		view.getByRole( 'row', { name: /Hat/ } ).querySelector( 'ins' )
	).toHaveTextContent( '£5.00' );
	expect( writes ).toEqual( [] );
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
			data: {
				id: 1,
				sale_price: '5.00',
				outletpro: { is_outlet: true },
				meta_data: [
					{ key: '_outletpro_disable_auto_markdown', value: true },
				],
			},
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
	expect( await view.findByText( '£6.50–£13.00' ) ).toBeVisible();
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

test( 'uses saved markdown settings and refreshes products without losing staged membership', async () => {
	// Arrange.
	vi.stubGlobal(
		'matchMedia',
		vi.fn( () => ( {
			matches: true,
			addListener: vi.fn(),
			removeListener: vi.fn(),
		} ) )
	);
	const settings = {
		outletpro_auto_markdown: true,
		outletpro_markdown_levels: [ 30 ],
	};
	let saved = createProduct( {
		outletpro: { is_outlet: true },
		sale_price: '7.00',
		on_sale: true,
		price_html: '<del>£10.00</del><ins>£7.00</ins>',
	} );
	const staged = createProduct( {
		id: 2,
		name: 'Scarf',
		type: 'variable',
		variations: [ 21, 22 ],
		regular_price: '',
	} );
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async ( options ) => {
		const path = new URL( options.path ?? '', 'http://localhost' ).pathname;
		if ( path === '/wp/v2/product' ) {
			return new Response( null, { headers: { Allow: 'GET, POST' } } );
		}
		if ( path === '/wc/v3/products/2/variations' ) {
			return [
				{ id: 21, regular_price: '10', sale_price: '', on_sale: false },
				{ id: 22, regular_price: '20', sale_price: '', on_sale: false },
			];
		}
		if ( path === '/wc/v3/products' ) {
			return productsResponse( [ saved, staged ] );
		}
		if ( path === '/wp/v2/settings' && options.method === 'POST' ) {
			saved = {
				...saved,
				sale_price: '5.00',
				price_html: '<del>£10.00</del><ins>£5.00</ins>',
			};
			return { ...settings, ...options.data };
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
	} );
	const { registry, wrapper } = createEditorRegistry( settings );
	registerProductEntity( registry );
	const view = render(
		<OutletEditorScreen config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	const toggle = await view.findByRole( 'checkbox', {
		name: 'Include Scarf in outlet',
	} );
	await view.findByText( '£10.00–£20.00' );
	// Act.
	fireEvent.click( toggle );
	act( () => {
		registry
			.dispatch( coreStore )
			.editEntityRecord( 'root', 'site', undefined, {
				outletpro_markdown_levels: [ 50 ],
			} );
	} );
	// Assert.
	for ( const name of [ /Hat/, /Scarf/ ] ) {
		expect(
			view.getByRole( 'row', { name } ).querySelector( 'ins' )
		).toHaveTextContent( '£7.00' );
	}
	// Act.
	await act( async () => {
		await registry
			.dispatch( coreStore )
			.saveEditedEntityRecord( 'root', 'site', undefined, {
				throwOnError: true,
			} );
	} );
	// Assert.
	await waitFor( () => {
		for ( const name of [ /Hat/, /Scarf/ ] ) {
			expect(
				view.getByRole( 'row', { name } ).querySelector( 'ins' )
			).toHaveTextContent( '£5.00' );
		}
	} );
	expect( toggle ).toBeChecked();
	expect(
		view.getByRole( 'row', { name: /Scarf/ } ).querySelector( 'ins' )
	).toHaveTextContent( '£5.00–£10.00' );
	expect(
		vi
			.mocked( apiFetch )
			.mock.calls.filter( ( [ options ] ) => options.method === 'POST' )
	).toEqual( [
		[
			expect.objectContaining( {
				path: '/wp/v2/settings',
				data: { outletpro_markdown_levels: [ 50 ] },
			} ),
		],
	] );
} );
