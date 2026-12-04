/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { fireEvent, render, waitFor, within } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { expect, test, vi } from 'vitest';
import Products from '../Products';
import OutletEditorScreen from '../../OutletEditorScreen';
import { createEditorRegistry, currency } from '../../test-utils';
import {
	createProduct,
	productsResponse,
	ProductsRegistry,
} from '../../../data/products/test-utils/store-fixtures';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );
vi.hoisted( () => {
	vi.stubGlobal( 'ResizeObserver', function ResizeObserver() {
		return { observe() {}, unobserve() {}, disconnect() {} };
	} );
} );

test( 'renders product rows and searches names or SKUs on the server', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async () =>
		productsResponse( [ createProduct() ] )
	);
	const view = render( <Products />, { wrapper: ProductsRegistry } );
	expect( await view.findByRole( 'row', { name: /Hat/ } ) ).toBeVisible();
	// Act.
	fireEvent.change( view.getByRole( 'searchbox' ), {
		target: { value: 'SKU-123' },
	} );
	// Assert.
	await waitFor( () =>
		expect( apiFetch ).toHaveBeenLastCalledWith(
			expect.objectContaining( {
				path: expect.stringContaining( 'search_name_or_sku=SKU-123' ),
			} )
		)
	);
} );
test( 'shows query failures', async () => {
	// Arrange.
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockRejectedValue(
		new Error( 'The network is unavailable.' )
	);

	// Act.
	const view = render( <Products />, { wrapper: ProductsRegistry } );

	// Assert.
	expect(
		await within( view.container ).findByText(
			'Products could not be loaded.'
		)
	).toBeVisible();
} );

test.each( [
	[ { regular_price: '10garbage' }, false ],
	[ { sale_price: 'Infinity', on_sale: true }, true ],
] )( 'keeps invalid price rows usable %j', async ( prices, editable ) => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async () =>
		productsResponse( [
			createProduct( prices ),
			createProduct( { id: 2, name: 'Valid product' } ),
		] )
	);
	const error = vi.spyOn( console, 'error' ).mockImplementation( () => {} );
	try {
		// Act.
		const view = render(
			<Products
				markdownSettings={ { outletpro_markdown_levels: [ 30 ] } }
			/>,
			{ wrapper: ProductsRegistry }
		);
		const row = await view.findByRole( 'row', { name: /Hat/ } );
		fireEvent.click( within( row ).getByRole( 'checkbox' ) );
		// Assert.
		expect( within( row ).getByText( 'Price unavailable' ) ).toBeVisible();
		expect( within( row ).getByRole( 'checkbox' ) ).toBeChecked();
		expect(
			within( row ).queryAllByRole( 'button', {
				name: 'Edit price markdown for Hat',
			} )
		).toHaveLength( editable ? 1 : 0 );
		expect(
			within(
				view.getByRole( 'row', { name: /Valid product/ } )
			).getByText( '£10.00' )
		).toBeVisible();
		expect( error ).toHaveBeenCalledWith(
			'Product prices could not be formatted.'
		);
	} finally {
		error.mockRestore();
	}
} );

test( 'requests outlet products when the outlet-only filter is enabled', async () => {
	// Arrange.
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async () =>
		productsResponse( [] )
	);
	const view = render( <Products />, { wrapper: ProductsRegistry } );
	await view.findByText( 'No products found' );

	// Act.
	fireEvent.click(
		view.getByRole( 'checkbox', { name: 'Show outlet products only' } )
	);

	// Assert.
	await waitFor( () =>
		expect( apiFetch ).toHaveBeenLastCalledWith(
			expect.objectContaining( {
				path: expect.stringContaining( 'outletpro=true' ),
			} )
		)
	);
} );

test( 'keeps a pending query in the loading state until its empty response arrives', async () => {
	// Arrange.
	let complete: ( response: Response ) => void = vi.fn();
	vi.mocked( apiFetch ).mockReset();
	const response = new Promise< Response >( ( resolve ) => {
		complete = resolve;
	} );
	vi.mocked( apiFetch ).mockReturnValue( response );
	const view = render( <Products />, { wrapper: ProductsRegistry } );
	expect(
		within( view.container ).queryByText( 'Products could not be loaded.' )
	).not.toBeInTheDocument();
	expect( view.queryByText( 'No products found' ) ).not.toBeInTheDocument();

	// Act.
	complete( productsResponse( [] ) );

	// Assert.
	expect( await view.findByText( 'No products found' ) ).toBeVisible();
} );

test.each( [
	[ 'GET', 'You do not have permission to manage products.' ],
	[ null, 'Product editing permission could not be loaded.' ],
] )( 'shows the native permission result %s', async ( allow, message ) => {
	// Arrange.
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async ( options ) => {
		if ( options.method === 'OPTIONS' ) {
			if ( allow === null ) {
				throw new Error( 'Permission could not be loaded.' );
			}
			return new Response( null, { headers: { Allow: allow } } );
		}
		return new Response(
			JSON.stringify( {
				id: 39,
				title: { raw: 'Outlet' },
				slug: 'outlet',
				status: 'draft',
				link: '/outlet/',
			} )
		);
	} );
	const { wrapper } = createEditorRegistry( {
		outletpro_markdown_levels: [],
	} );

	// Act.
	const view = render(
		<OutletEditorScreen config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);

	// Assert.
	expect(
		await within( view.container ).findByText( message )
	).toBeVisible();
} );

test( 'presents native product details and permits links according to REST permissions', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const allowed = createProduct( {
		name: 'Alpha &amp; Beta',
		sku: 'SKU-1',
		total_sales: 1234,
		manage_stock: true,
		stock_quantity: 8,
		regular_price: '18',
		sale_price: '12',
		on_sale: true,
		price_html:
			'<del>£21.60</del><ins>£14.40</ins><small>including VAT</small>',
	} );
	const denied = createProduct( {
		id: 2,
		name: 'Restricted',
		type: 'external',
		price_html: '£12.00 <small>including VAT</small>',
		_links: {
			self: [
				{
					href: '/wc/v3/products/2',
					targetHints: { allow: [ 'GET' ] },
				},
			],
		},
	} );
	const imageless = createProduct( {
		id: 3,
		name: 'No image',
		images: [],
		type: 'custom-quote',
		regular_price: '',
		price_html: 'Contact us',
	} );
	const extension = createProduct( {
		id: 4,
		name: 'Extension product',
		type: 'custom-priced',
		price_html: '£12.00 including VAT',
	} );
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async () =>
		productsResponse( [ allowed, denied, imageless, extension ] )
	);
	// Act.
	const view = render( <Products />, { wrapper: ProductsRegistry } );
	const row = await view.findByRole( 'row', { name: /Alpha & Beta/ } );
	// Assert.
	expect(
		within( row ).getByRole( 'link', { name: 'Alpha & Beta' } )
	).toHaveAttribute( 'href', 'post.php?post=1&action=edit' );
	expect( within( row ).getByText( 'SKU-1' ) ).toBeVisible();
	expect( within( row ).getByText( '1,234' ) ).toBeVisible();
	expect( within( row ).getByText( 'In stock (8)' ) ).toBeVisible();
	expect( row.querySelector( 'img' ) ).toHaveAttribute(
		'src',
		'/hat-small.jpg'
	);
	expect(
		( await view.findByRole( 'row', { name: /No image/ } ) ).querySelector(
			'img'
		)
	).not.toBeInTheDocument();
	expect( row.querySelector( 'del' ) ).toHaveAttribute(
		'aria-hidden',
		'true'
	);
	expect( row.querySelector( 'ins' ) ).toHaveTextContent( '£12' );
	const restricted = await view.findByRole( 'row', { name: /Restricted/ } );
	expect(
		within( restricted ).queryByRole( 'link' )
	).not.toBeInTheDocument();
	expect(
		restricted.querySelector( '.outletpro-editor-price' )
	).toHaveTextContent( /^£10\.00$/ );
	expect(
		view
			.getByRole( 'row', { name: /Extension product/ } )
			.querySelector( '.outletpro-editor-price' )
	).toHaveTextContent( /^£10\.00$/ );
	expect( view.getByRole( 'row', { name: /No image/ } ) ).toHaveTextContent(
		'Contact us'
	);
	expect( view.getAllByRole( 'columnheader' ) ).toHaveLength( 8 );
	expect( apiFetch ).toHaveBeenCalledTimes( 1 );
} );
