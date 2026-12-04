/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { fireEvent, render, within } from '@testing-library/react';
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

test( 'caps options at the lowest eight levels without editing a hidden selected price', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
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
				settings={ {
					outletpro_markdown_levels: [
						100, 90, 80, 70, 60, 50, 40, 30, 20, 10,
					],
				} }
			/>
		</RegistryProvider>
	);
	// Act.
	fireEvent.click(
		view.getByRole( 'button', { name: 'Change markdown for Hat' } )
	);
	const popover = within( await view.findByRole( 'dialog' ) );
	// Assert.
	const options = popover.getAllByRole( 'button', { pressed: false } );
	expect( options ).toHaveLength( 8 );
	expect( options[ 0 ] ).toHaveTextContent( '10% off' );
	expect( options[ 7 ] ).toHaveTextContent( '80% off' );
	expect(
		popover.queryByRole( 'button', { pressed: true } )
	).not.toBeInTheDocument();
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£12.00'
	);
	expect(
		registry
			.select( coreStore )
			.hasEditsForEntityRecord(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				1
			)
	).toBe( false );
} );

test.each( [ false, true ] )(
	'derives saved or pending selection after remounting and cancels edits on toggle off %s',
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
		const { kind, name } = PRODUCT_ENTITY;
		const item = getProductRow( product, true );
		const content = (
			<RegistryProvider value={ registry }>
				<ProductPrice
					item={ item }
					settings={ { outletpro_markdown_levels: [ 25, 50 ] } }
				/>
				<OutletToggle item={ item } />
			</RegistryProvider>
		);
		const view = render( content );
		// Act.
		if ( hasPending ) {
			fireEvent.click( view.getByRole( 'button' ) );
			fireEvent.click(
				within( await view.findByRole( 'dialog' ) ).getByRole(
					'button',
					{ name: /50% off/ }
				)
			);
		}
		// Assert.
		expect(
			registry.select( coreStore ).getEntityRecordEdits( kind, name, 1 )
				?.pending_sale_prices
		).toEqual(
			hasPending ? [ { id: 1, sale_price: '60.00' } ] : undefined
		);
		// Act.
		view.unmount();
		const remounted = render( content );
		const trigger = remounted.getByRole( 'button', {
			name: 'Change markdown for Hat',
		} );
		fireEvent.click( trigger );
		const popover = within( await remounted.findByRole( 'dialog' ) );
		// Assert.
		expect(
			popover.getByRole( 'button', { pressed: true } )
		).toHaveTextContent( hasPending ? '50% off' : '25% off' );
		// Act.
		fireEvent.click( popover.getByRole( 'button', { pressed: true } ) );
		// Assert.
		expect( remounted.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
		expect( trigger ).toHaveTextContent( '£120.00' );
		expect( trigger.querySelector( 'del, ins' ) ).toBeNull();
		expect(
			registry.select( coreStore ).getEntityRecordEdits( kind, name, 1 )
		).toEqual( { pending_sale_prices: [ { id: 1, sale_price: '' } ] } );
		// Act.
		fireEvent.click( trigger );
		// Assert.
		expect(
			within( await remounted.findByRole( 'dialog' ) ).queryByRole(
				'button',
				{ pressed: true }
			)
		).not.toBeInTheDocument();
		// Act.
		if ( hasPending ) {
			fireEvent.click(
				within( await remounted.findByRole( 'dialog' ) ).getByRole(
					'button',
					{ name: /50% off/ }
				)
			);
		}
		fireEvent.click( remounted.getByRole( 'checkbox' ) );
		// Assert.
		expect( remounted.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
		expect( remounted.container.querySelector( 'ins' ) ).toHaveTextContent(
			'£90.00'
		);
		expect(
			registry.select( coreStore ).getEntityRecordEdits( kind, name, 1 )
		).toEqual( { outletpro: { is_outlet: false } } );
		expect( apiFetch ).not.toHaveBeenCalled();
	}
);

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
