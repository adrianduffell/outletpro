/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { fireEvent, render, waitFor, within } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { expect, test, vi } from 'vitest';
import ProductPrice from '../ProductPrice';
import OutletToggle from '../OutletToggle';
import { getProductRow } from '../presentation';
import { PRODUCT_ENTITY } from '../../../data/products/product-entity';
import {
	createProduct,
	createProductsRegistry,
} from '../../../data/products/test-utils/store-fixtures';
import { currency } from '../../test-utils';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

test( 'shows only the lowest eight levels without changing a higher selected sale price', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	vi.mocked( apiFetch ).mockReset();
	const levels = [ 100, 90, 80, 70, 60, 50, 40, 30, 20, 10 ];
	const product = createProduct( {
		regular_price: '120',
		sale_price: '12.00',
		on_sale: true,
		outletpro: { is_outlet: true },
	} );
	const registry = createProductsRegistry( [ product ] );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ { outletpro_markdown_levels: levels } }
			/>
		</RegistryProvider>
	);
	const trigger = view.getByRole( 'button', {
		name: 'Change markdown for Hat',
	} );
	// Act.
	trigger.focus();
	fireEvent.click( trigger );
	const dialog = await view.findByRole( 'dialog', {
		name: 'Price markdown',
	} );
	const popover = within( dialog );
	// Assert.
	await waitFor( () => expect( dialog ).toHaveFocus() );
	const buttons = popover.getAllByRole( 'button', { pressed: false } );
	expect( buttons ).toHaveLength( 8 );
	expect(
		buttons.map(
			( button ) =>
				button.querySelector( '.outletpro-editor-markdown-percentage' )
					?.textContent
		)
	).toEqual( [
		'10% off',
		'20% off',
		'30% off',
		'40% off',
		'50% off',
		'60% off',
		'70% off',
		'80% off',
	] );
	expect(
		popover.queryByRole( 'button', { pressed: true } )
	).not.toBeInTheDocument();
	expect(
		popover.queryByRole( 'button', { name: /90% off/ } )
	).not.toBeInTheDocument();
	expect(
		popover.queryByRole( 'button', { name: /100% off/ } )
	).not.toBeInTheDocument();
	expect( trigger.querySelector( 'ins' ) ).toHaveTextContent( '£12.00' );
	expect(
		registry
			.select( coreStore )
			.hasEditsForEntityRecord(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				1
			)
	).toBe( false );
	expect( levels ).toEqual( [ 100, 90, 80, 70, 60, 50, 40, 30, 20, 10 ] );
	// Act.
	fireEvent.click( popover.getByRole( 'button', { name: /40% off/ } ) );
	// Assert.
	expect( trigger ).toHaveFocus();
	expect( trigger.querySelector( 'ins' ) ).toHaveTextContent( '£72.00' );
	// Act.
	fireEvent.click( trigger );
	fireEvent.click(
		within( await view.findByRole( 'dialog' ) ).getByRole( 'button', {
			pressed: true,
		} )
	);
	// Assert.
	expect( trigger ).toHaveTextContent( '£120.00' );
	expect( trigger.querySelector( 'ins' ) ).toBeNull();
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits( PRODUCT_ENTITY.kind, PRODUCT_ENTITY.name, 1 )
	).toEqual( { pending_sale_prices: [ { id: 1, sale_price: '' } ] } );
	expect( apiFetch ).not.toHaveBeenCalled();
} );

test( 'stages prices, derives selection after remounting, and cancels pending markdowns on toggle off', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	vi.mocked( apiFetch ).mockReset();
	const product = createProduct( {
		regular_price: '120',
		sale_price: '90',
		on_sale: true,
		outletpro: { is_outlet: true },
	} );
	const registry = createProductsRegistry( [ product ] );
	const item = getProductRow( product, true );
	const content = (
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ item }
				settings={ { outletpro_markdown_levels: [ 70, 10, 50, 25 ] } }
			/>
			<OutletToggle item={ item } />
		</RegistryProvider>
	);
	const view = render( content );
	const trigger = view.getByRole( 'button', {
		name: 'Change markdown for Hat',
	} );
	// Act.
	trigger.focus();
	fireEvent.click( trigger );
	const dialog = await view.findByRole( 'dialog', {
		name: 'Price markdown',
	} );
	const popover = within( dialog );
	// Assert.
	await waitFor( () => expect( dialog ).toHaveFocus() );
	await waitFor( () =>
		expect(
			popover.getByRole( 'heading', { name: 'Price markdown' } )
		).toBeVisible()
	);
	expect( popover.queryByText( /^Regular price:/ ) ).not.toBeInTheDocument();
	expect( popover.queryByText( 'Level' ) ).not.toBeInTheDocument();
	expect( popover.queryByText( 'Hat' ) ).not.toBeInTheDocument();
	expect(
		view.container.ownerDocument.querySelector(
			'.outletpro-editor-markdown-check'
		)
	).toBeNull();
	expect(
		popover.getByRole( 'button', { pressed: true } )
	).toHaveTextContent( '25% off' );
	expect(
		popover.getAllByRole( 'button', { pressed: false } )[ 0 ]
	).toHaveTextContent( '10% off' );
	// Act.
	fireEvent.click( popover.getByRole( 'button', { name: /50% off/ } ) );
	// Assert.
	expect( view.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
	expect( trigger ).toHaveFocus();
	// Act.
	fireEvent.click( trigger );
	const reopened = within(
		await view.findByRole( 'dialog', { name: 'Price markdown' } )
	);
	await waitFor( () =>
		expect(
			reopened.getByRole( 'heading', { name: 'Price markdown' } )
		).toBeVisible()
	);
	expect(
		view.getByRole( 'dialog', { name: 'Price markdown' } )
	).toHaveFocus();
	fireEvent.click( reopened.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect( view.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
	expect( trigger ).toHaveFocus();
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£60.00'
	);
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits( PRODUCT_ENTITY.kind, PRODUCT_ENTITY.name, 1 )
	).toEqual( { pending_sale_prices: [ { id: 1, sale_price: '60.00' } ] } );
	expect( apiFetch ).not.toHaveBeenCalled();
	// Act.
	view.unmount();
	const remounted = render( content );
	fireEvent.click(
		remounted.getByRole( 'button', { name: 'Change markdown for Hat' } )
	);
	// Assert.
	expect(
		within( await remounted.findByRole( 'dialog' ) ).getByRole( 'button', {
			pressed: true,
		} )
	).toHaveTextContent( '50% off' );
	// Act.
	fireEvent.click( remounted.getByRole( 'checkbox' ) );
	// Assert.
	expect( remounted.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
	expect( remounted.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£90.00'
	);
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits( PRODUCT_ENTITY.kind, PRODUCT_ENTITY.name, 1 )
	).toEqual( { outletpro: { is_outlet: false } } );
} );

test.each( [
	{ member: false, canEdit: true, levels: [ 25 ] },
	{ member: true, canEdit: false, levels: [ 25 ] },
	{ member: true, canEdit: true, levels: [] },
] )(
	'keeps prices read only when markdown editing is unavailable %j',
	( { member, canEdit, levels } ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		const product = createProduct( { outletpro: { is_outlet: member } } );
		const registry = createProductsRegistry( [ product ] );
		// Act.
		const view = render(
			<RegistryProvider value={ registry }>
				<ProductPrice
					item={ getProductRow( product, canEdit ) }
					settings={ { outletpro_markdown_levels: levels } }
				/>
			</RegistryProvider>
		);
		// Assert.
		expect( view.queryByRole( 'button' ) ).not.toBeInTheDocument();
		expect( view.getByText( '£10.00' ) ).toBeVisible();
	}
);

test( 'includes disabled variations in staged prices while preserving the published table range', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockResolvedValue( [
		{
			id: 21,
			regular_price: '120',
			sale_price: '',
			on_sale: false,
			status: 'publish',
		},
		{
			id: 22,
			regular_price: '200',
			sale_price: '',
			on_sale: false,
			status: 'private',
		},
	] );
	const product = createProduct( {
		type: 'variable',
		variations: [ 21, 22 ],
		regular_price: '',
		outletpro: { is_outlet: true },
	} );
	const registry = createProductsRegistry( [ product ] );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ { outletpro_markdown_levels: [ 25 ] } }
			/>
		</RegistryProvider>
	);
	const trigger = await view.findByRole( 'button', {
		name: 'Change markdown for Hat',
	} );
	expect( trigger ).toHaveTextContent( '£120.00' );
	// Act.
	fireEvent.click( trigger );
	const option = within( await view.findByRole( 'dialog' ) ).getByRole(
		'button',
		{ name: /25% off/ }
	);
	// Assert.
	await waitFor( () => expect( option ).toBeVisible() );
	expect( option ).toHaveTextContent( '£90.00–£150.00' );
	expect( option ).toHaveTextContent( 'Save £30.00–£50.00' );
	// Act.
	fireEvent.click( option );
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£90.00'
	);
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits( PRODUCT_ENTITY.kind, PRODUCT_ENTITY.name, 1 )
	).toEqual( {
		pending_sale_prices: [
			{ id: 21, sale_price: '90.00' },
			{ id: 22, sale_price: '150.00' },
		],
	} );
	expect( apiFetch ).toHaveBeenCalledTimes( 1 );
	// Act.
	fireEvent.click( trigger );
	fireEvent.click(
		within( await view.findByRole( 'dialog' ) ).getByRole( 'button', {
			pressed: true,
		} )
	);
	// Assert.
	expect( trigger ).toHaveTextContent( '£120.00' );
	expect( view.container.querySelector( 'ins' ) ).toBeNull();
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits( PRODUCT_ENTITY.kind, PRODUCT_ENTITY.name, 1 )
	).toEqual( {
		pending_sale_prices: [
			{ id: 21, sale_price: '' },
			{ id: 22, sale_price: '' },
		],
	} );
	expect( apiFetch ).toHaveBeenCalledTimes( 1 );
} );

test.each( [ false, true ] )(
	'resets a simple product with pending markdown %s and cancels on toggle off',
	async ( hasPending ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		vi.mocked( apiFetch ).mockReset();
		const product = createProduct( {
			regular_price: '120',
			sale_price: '90',
			on_sale: true,
			outletpro: { is_outlet: true },
		} );
		const registry = createProductsRegistry( [ product ] );
		if ( hasPending ) {
			registry
				.dispatch( coreStore )
				.editEntityRecord(
					PRODUCT_ENTITY.kind,
					PRODUCT_ENTITY.name,
					1,
					{ pending_sale_prices: [ { id: 1, sale_price: '60.00' } ] }
				);
		}
		const item = getProductRow( product, true );
		const view = render(
			<RegistryProvider value={ registry }>
				<ProductPrice
					item={ item }
					settings={ { outletpro_markdown_levels: [ 25, 50 ] } }
				/>
				<OutletToggle item={ item } />
			</RegistryProvider>
		);
		const trigger = view.getByRole( 'button', {
			name: 'Change markdown for Hat',
		} );
		// Act.
		trigger.focus();
		fireEvent.click( trigger );
		fireEvent.click(
			within( await view.findByRole( 'dialog' ) ).getByRole( 'button', {
				pressed: true,
			} )
		);
		// Assert.
		expect( view.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
		expect( trigger ).toHaveFocus();
		expect( trigger ).toHaveTextContent( '£120.00' );
		expect( view.container.querySelector( 'del' ) ).toBeNull();
		expect( view.container.querySelector( 'ins' ) ).toBeNull();
		expect(
			registry
				.select( coreStore )
				.getEntityRecordEdits(
					PRODUCT_ENTITY.kind,
					PRODUCT_ENTITY.name,
					1
				)
		).toEqual( { pending_sale_prices: [ { id: 1, sale_price: '' } ] } );
		// Act.
		fireEvent.click( trigger );
		const resetPopover = within( await view.findByRole( 'dialog' ) );
		// Assert.
		expect(
			resetPopover.queryByRole( 'button', { pressed: true } )
		).not.toBeInTheDocument();
		// Act.
		fireEvent.click(
			resetPopover.getByRole( 'button', { name: /50% off/ } )
		);
		// Assert.
		expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
			'£60.00'
		);
		// Act.
		fireEvent.click( trigger );
		fireEvent.click(
			within( await view.findByRole( 'dialog' ) ).getByRole( 'button', {
				pressed: true,
			} )
		);
		fireEvent.click( view.getByRole( 'checkbox' ) );
		// Assert.
		expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
			'£90.00'
		);
		expect(
			registry
				.select( coreStore )
				.getEntityRecordEdits(
					PRODUCT_ENTITY.kind,
					PRODUCT_ENTITY.name,
					1
				)
		).toEqual( { outletpro: { is_outlet: false } } );
		expect( apiFetch ).not.toHaveBeenCalled();
	}
);
