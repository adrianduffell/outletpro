/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, fireEvent, render } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { expect, test, vi } from 'vitest';
import SalePrice from '../SalePrice';
import OutletToggle from '../OutletToggle';
import { getProductRow } from '../presentation';
import {
	createProduct,
	createProductsRegistry,
} from '../../../data/products/test-utils/store-fixtures';
import { PRODUCT_ENTITY } from '../../../data/products/product-entity';
import type { RestProduct } from '../../../data/products/types';
import type { MarkdownSettings } from '../markdown-price';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );
vi.hoisted( () => {
	vi.stubGlobal( 'ResizeObserver', function ResizeObserver() {
		return { observe() {}, unobserve() {}, disconnect() {} };
	} );
} );

function renderPrice(
	changes: Partial< RestProduct > = {},
	canEdit = true,
	settings?: MarkdownSettings
) {
	const product = createProduct( {
		outletpro: { is_outlet: true },
		...changes,
	} );
	const registry = createProductsRegistry( [ product ] );
	vi.mocked( apiFetch ).mockReset();
	const item = getProductRow( product, canEdit );
	const view = render(
		<RegistryProvider value={ registry }>
			<table>
				<tbody>
					<tr>
						<td>
							<SalePrice item={ item } settings={ settings } />
						</td>
						<td>
							<OutletToggle item={ item } />
						</td>
					</tr>
				</tbody>
			</table>
		</RegistryProvider>
	);
	const { kind, name } = PRODUCT_ENTITY;
	const data = registry.select( coreStore );
	return {
		...view,
		registry,
		product,
		edits: () => data.getEntityRecordEdits( kind, name, product.id ),
		hasEdits: () => data.hasEditsForEntityRecord( kind, name, product.id ),
		save: () =>
			registry
				.dispatch( coreStore )
				.saveEditedEntityRecord( kind, name, product.id, {
					throwOnError: true,
				} ),
	};
}

test( 'saves only membership removal after discarding manual price edits', async () => {
	// Arrange.
	vi.mocked( window.matchMedia ).mockReturnValue( {
		...window.matchMedia( '' ),
		matches: true,
	} );
	const view = renderPrice( {
		outletpro: { is_outlet: true },
		sale_price: '5.00',
		on_sale: true,
		date_on_sale_to: '2027-01-01T00:00:00',
	} );
	const toggle = view.getByRole( 'checkbox', {
		name: 'Include Hat in outlet',
	} );
	// Act.
	fireEvent.click(
		view.getByRole( 'button', { name: 'Edit price markdown for Hat' } )
	);
	fireEvent.change( view.getByRole( 'slider', { name: 'Markdown level' } ), {
		target: { value: '1' },
	} );
	fireEvent.click( toggle );
	// Assert.
	expect( view.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
	expect(
		view.queryByRole( 'button', { name: 'Edit price markdown for Hat' } )
	).not.toBeInTheDocument();
	expect( view.getByText( '£5.00' ) ).toBeInTheDocument();
	expect( view.queryByText( '£7.00' ) ).not.toBeInTheDocument();
	expect( view.edits() ).toEqual( { outletpro: { is_outlet: false } } );
	vi.mocked( apiFetch ).mockResolvedValueOnce( {
		...view.product,
		outletpro: { is_outlet: false },
	} );
	await act( async () => {
		await view.save();
	} );
	expect( apiFetch ).toHaveBeenCalledExactlyOnceWith( {
		path: '/wc/v3/products/1',
		method: 'PUT',
		data: { id: 1, outletpro: { is_outlet: false } },
	} );
	fireEvent.click( toggle );
	expect(
		view.getByRole( 'button', { name: 'Edit price markdown for Hat' } )
	).toBeEnabled();
	expect( view.getByText( '£5.00' ) ).toBeInTheDocument();
	expect( view.edits() ).toEqual( {
		outletpro: { is_outlet: true },
	} );
} );

test( 'stages configured markdowns live without requests', () => {
	// Arrange.
	const view = renderPrice( {
		regular_price: '19.95',
		sale_price: '9.95',
		on_sale: true,
		price_html: '<del>£23.94</del> <ins>£11.94</ins>',
	} );
	act( () => {
		view.registry
			.dispatch( coreStore )
			.editEntityRecord( 'root', 'site', undefined, {
				outletpro_markdown_levels: [ 70, 30, 50, 30 ],
				outletpro_auto_markdown: false,
			} );
	} );
	const trigger = view.getByRole( 'button', {
		name: 'Edit price markdown for Hat',
	} );
	expect( trigger ).toHaveAccessibleDescription(
		'Original price: £19.95.£9.95'
	);
	fireEvent.click( trigger );
	const slider = view.getByRole( 'slider', { name: 'Markdown level' } );
	expect(
		view.getByRole( 'heading', { name: 'Price markdown' } )
	).toBeInTheDocument();
	// Act.
	fireEvent.change( slider, { target: { value: '1' } } );
	// Assert.
	expect( view.container.querySelector( 'del' ) ).toHaveTextContent(
		'£19.95'
	);
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£13.95'
	);
	expect( trigger ).toHaveAccessibleDescription(
		'Original price: £19.95.£13.95'
	);
	expect( view.edits() ).toEqual( {
		sale_price: '13.95',
		meta_data: [ { key: '_outletpro_disable_auto_markdown', value: true } ],
	} );
	fireEvent.keyDown( slider, { key: 'Escape', keyCode: 27 } );
	expect( view.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
	expect( view.edits()?.sale_price ).toBe( '13.95' );
	fireEvent.click( trigger.getElementsByTagName( 'svg' )[ 0 ] );
	expect( view.getByRole( 'dialog' ) ).toBeInTheDocument();
	act( () => {
		view.registry
			.dispatch( coreStore )
			.editEntityRecord( 'root', 'site', undefined, {
				outletpro_markdown_levels: [],
			} );
	} );
	expect(
		view.queryByRole( 'button', { name: 'Edit price markdown for Hat' } )
	).not.toBeInTheDocument();
	expect( view.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
	expect( view.getByText( '£13.95' ) ).toBeVisible();
	expect( apiFetch ).not.toHaveBeenCalled();
} );

test( 'opens at the automatic preview without staging a price and allows selecting None', async () => {
	// Arrange.
	vi.mocked( window.matchMedia ).mockReturnValue( {
		...window.matchMedia( '' ),
		matches: true,
	} );
	const view = renderPrice( { outletpro: { is_outlet: false } }, true, {
		outletpro_auto_markdown: true,
		outletpro_markdown_levels: [ 30 ],
	} );
	fireEvent.click( view.getByRole( 'checkbox' ) );
	expect( view.getByText( '£7.00' ) ).toBeVisible();
	// Act.
	fireEvent.click(
		view.getByRole( 'button', { name: 'Edit price markdown for Hat' } )
	);
	// Assert.
	const slider = view.getByRole( 'slider' );
	expect( slider ).toHaveAttribute( 'aria-valuetext', '30% off' );
	expect( view.edits() ).toEqual( { outletpro: { is_outlet: true } } );
	expect( apiFetch ).not.toHaveBeenCalled();
	fireEvent.change( slider, { target: { value: '0' } } );
	expect( view.getByText( '£10.00' ) ).toBeVisible();
	expect( view.queryByText( '£7.00' ) ).not.toBeInTheDocument();
	const changes = {
		outletpro: { is_outlet: true },
		meta_data: [ { key: '_outletpro_disable_auto_markdown', value: true } ],
	};
	expect( view.edits() ).toEqual( changes );
	vi.mocked( apiFetch ).mockResolvedValueOnce( {
		...view.product,
		...changes,
	} );
	await act( async () => {
		await view.save();
	} );
	expect( apiFetch ).toHaveBeenCalledExactlyOnceWith( {
		path: '/wc/v3/products/1',
		method: 'PUT',
		data: { id: 1, ...changes },
	} );
} );

test( 'stages an empty price to remove a sale', () => {
	// Arrange.
	const view = renderPrice( {
		sale_price: '5',
		on_sale: true,
	} );
	fireEvent.click(
		view.getByRole( 'button', { name: 'Edit price markdown for Hat' } )
	);
	// Act.
	fireEvent.change( view.getByRole( 'slider', { name: 'Markdown level' } ), {
		target: { value: '0' },
	} );
	// Assert.
	expect( view.edits() ).toEqual( {
		sale_price: '',
		meta_data: [ { key: '_outletpro_disable_auto_markdown', value: true } ],
	} );
	expect(
		view.getByRole( 'button', { name: 'Edit price markdown for Hat' } )
	).toHaveAccessibleDescription( '£10.00' );
	expect( apiFetch ).not.toHaveBeenCalled();
} );

test.each( [
	[ {}, false ],
	[ { type: 'variable' }, true ],
	[ { type: 'external' }, true ],
	[ { type: 'grouped' }, true ],
	[ { type: 'variation' }, true ],
	[ { status: 'trash' }, true ],
	[ { regular_price: '' }, true ],
	[ { regular_price: '0' }, true ],
] )(
	'does not offer price editing for %j with permission=%s',
	( changes, canEdit ) => {
		// Act.
		const view = renderPrice( changes, canEdit );
		// Assert.
		expect(
			view.queryByRole( 'button', {
				name: 'Edit price markdown for Hat',
			} )
		).not.toBeInTheDocument();
		expect( apiFetch ).not.toHaveBeenCalled();
	}
);

test( 'preserves markdown and cleared sale dates through a failed save and retry', async () => {
	// Arrange.
	const view = renderPrice( {
		sale_price: '5.00',
		on_sale: false,
		date_on_sale_from: '2027-01-01T00:00:00',
		date_on_sale_to: '2027-02-01T00:00:00',
	} );
	const changes = {
		sale_price: '7.00',
		date_on_sale_from: null,
		date_on_sale_to: null,
		meta_data: [ { key: '_outletpro_disable_auto_markdown', value: true } ],
	};
	const trigger = view.getByRole( 'button', {
		name: 'Edit price markdown for Hat',
	} );
	fireEvent.click( trigger );
	const slider = view.getByRole( 'slider', { name: 'Markdown level' } );
	// Act.
	fireEvent.change( slider, { target: { value: '1' } } );
	fireEvent.change( slider, { target: { value: '2' } } );
	// Assert.
	expect( view.edits() ).toEqual( {
		date_on_sale_from: null,
		date_on_sale_to: null,
		meta_data: changes.meta_data,
	} );
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£5.00'
	);
	fireEvent.change( slider, { target: { value: '1' } } );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	vi.mocked( apiFetch ).mockRejectedValueOnce( new Error( 'Save failed.' ) );
	// Act and assert.
	await act( async () => {
		await expect( view.save() ).rejects.toThrow( 'Save failed.' );
	} );
	expect( view.edits() ).toEqual( changes );
	expect(
		view.getByRole( 'button', { name: 'Edit price markdown for Hat' } )
	).toHaveAccessibleDescription( 'Original price: £10.00.£7.00' );
	vi.mocked( apiFetch ).mockResolvedValueOnce( {
		...view.product,
		...changes,
		sale_price: '4.99',
		on_sale: true,
		price_html: '<ins>£5.99</ins><small>including VAT</small>',
	} );
	await act( async () => {
		await view.save();
	} );
	expect( apiFetch ).toHaveBeenCalledTimes( 2 );
	for ( const [ request ] of vi.mocked( apiFetch ).mock.calls ) {
		expect( request ).toEqual(
			expect.objectContaining( {
				method: 'PUT',
				data: { id: view.product.id, ...changes },
			} )
		);
	}
	expect( view.hasEdits() ).toBe( false );
	expect(
		view.getByRole( 'button', { name: 'Edit price markdown for Hat' } )
	).toHaveAccessibleDescription( 'Original price: £10.00.£4.99' );
	fireEvent.click(
		view.getByRole( 'button', { name: 'Edit price markdown for Hat' } )
	);
	expect(
		view.getByRole( 'slider', { name: 'Markdown level' } )
	).toHaveAttribute( 'aria-valuetext', 'Other' );
	expect( view.edits() ).toBeUndefined();
} );
