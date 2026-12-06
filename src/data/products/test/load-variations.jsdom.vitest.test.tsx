/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, render, renderHook, waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import type { ReactNode } from 'react';
import { expect, test, vi } from 'vitest';
import loadVariations from '../load-variations';
import useVariations from '../useVariations';
import {
	getVariationEntity,
	registerVariationEntity,
	VARIATION_QUERY,
} from '../variation-entity';
import {
	createProduct,
	createProductsRegistry,
} from '../test-utils/store-fixtures';
import type { RestVariation } from '../types';
import ProductPrice from '../../../outlet-editor/products/ProductPrice';
import { getProductRow } from '../../../outlet-editor/products/presentation';
import { currency } from '../../../outlet-editor/test-utils';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

const variation = {
	id: 21,
	regular_price: '20',
	sale_price: '14',
	on_sale: true,
};

function fixture( cached = false ) {
	const product = createProduct( {
		type: 'variable',
		variations: [ 21 ],
		regular_price: '',
		outletpro: { is_outlet: true },
	} );
	const registry = createProductsRegistry( [ product ] );
	const data = registry.select( coreStore );
	const actions = registry.dispatch( coreStore );
	registerVariationEntity( product, registry );
	const { kind, name } = getVariationEntity( product );
	const args = [ kind, name, VARIATION_QUERY ];
	if ( cached ) {
		actions.receiveEntityRecords(
			kind,
			name,
			[ variation ],
			VARIATION_QUERY
		);
		actions.finishResolution( 'getEntityRecords', args );
		actions.finishResolution( 'getEntityRecord', [ kind, name, 21 ] );
	}
	function wrapper( { children }: { children: ReactNode } ) {
		return (
			<RegistryProvider value={ registry }>{ children }</RegistryProvider>
		);
	}
	return { product, registry, kind, name, args, wrapper, data, actions };
}

function pendingResponse() {
	let resolve: ( value: RestVariation[] ) => void = vi.fn();
	let reject: ( error: Error ) => void = vi.fn();
	const promise = new Promise< RestVariation[] >( ( accept, fail ) => {
		resolve = accept;
		reject = fail;
	} );
	return { promise, resolve, reject };
}

test.each( [ { records: [ variation ] }, { records: [] } ] )(
	'loads a variation collection into Core Data: $records',
	async ( { records } ) => {
		// Arrange.
		const { product, registry, kind, name, args, data } = fixture();
		vi.mocked( apiFetch ).mockReset().mockResolvedValue( records );
		// Act.
		await loadVariations( product, registry );
		// Assert.
		expect( data.getEntityRecords( kind, name, VARIATION_QUERY ) ).toEqual(
			records
		);
		expect( data.hasFinishedResolution( 'getEntityRecords', args ) ).toBe(
			true
		);
		expect( apiFetch ).toHaveBeenCalledTimes( 1 );
		const url = new URL(
			vi.mocked( apiFetch ).mock.calls[ 0 ][ 0 ].path ?? '',
			'http://localhost'
		);
		expect( url.pathname ).toBe( '/wc/v3/products/1/variations' );
		expect( Object.fromEntries( url.searchParams ) ).toEqual( {
			context: 'edit',
			_fields: 'id,regular_price,sale_price,on_sale',
			status: 'publish',
			per_page: '-1',
		} );
		for ( const record of records ) {
			expect(
				data.hasFinishedResolution( 'getEntityRecord', [
					kind,
					name,
					record.id,
				] )
			).toBe( true );
		}
	}
);

test.each( [ '14', '10' ] )(
	'keeps cached prices visible during a refresh to %s',
	async ( sale ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		const { product, actions, args, wrapper } = fixture( true );
		const response = pendingResponse();
		vi.mocked( apiFetch ).mockReset().mockReturnValue( response.promise );
		const view = render(
			<ProductPrice item={ getProductRow( product, true ) } />,
			{ wrapper }
		);
		// Act.
		act( () => {
			actions.invalidateResolution( 'getEntityRecords', args );
		} );
		await waitFor( () => expect( apiFetch ).toHaveBeenCalledTimes( 1 ) );
		// Assert.
		expect( view.getByText( '£14.00' ) ).toBeVisible();
		expect( view.queryByText( 'Loading price…' ) ).not.toBeInTheDocument();
		expect( view.container.firstChild ).toHaveAttribute(
			'aria-busy',
			'true'
		);
		// Act.
		await act( async () =>
			response.resolve( [ { ...variation, sale_price: sale } ] )
		);
		// Assert.
		expect(
			await view.findByText( sale === '14' ? '£14.00' : '£10.00' )
		).toBeVisible();
		expect( view.container.firstChild ).toHaveAttribute(
			'aria-busy',
			'false'
		);
		expect( apiFetch ).toHaveBeenCalledTimes( 1 );
	}
);

test( 'shows an unavailable price after a failed cached refresh', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const { product, actions, data, kind, name, args, wrapper } =
		fixture( true );
	actions.editEntityRecord( kind, name, 21, { sale_price: '12' } );
	vi.mocked( apiFetch )
		.mockReset()
		.mockRejectedValue( new Error( 'Request failed.' ) );
	const logged = vi.spyOn( console, 'error' ).mockImplementation( () => {} );
	try {
		const view = render(
			<ProductPrice item={ getProductRow( product, true ) } />,
			{ wrapper }
		);
		// Act.
		act( () => {
			actions.invalidateResolution( 'getEntityRecords', args );
		} );
		// Assert.
		expect( await view.findByText( 'Price unavailable' ) ).toBeVisible();
		expect( view.queryByText( '£14.00' ) ).not.toBeInTheDocument();
		expect( view.container.firstChild ).toHaveAttribute(
			'aria-busy',
			'false'
		);
		expect(
			data.getEntityRecord< RestVariation >( kind, name, 21 )
		).toEqual( variation );
		expect( data.getEntityRecordEdits( kind, name, 21 ) ).toEqual( {
			sale_price: '12',
		} );
		expect( logged ).toHaveBeenCalledExactlyOnceWith(
			'Variation prices could not be loaded.'
		);
	} finally {
		logged.mockRestore();
	}
} );

test( 'records initial request failures after unmounting', async () => {
	// Arrange.
	const { data, args, wrapper } = fixture();
	const response = pendingResponse();
	vi.mocked( apiFetch ).mockReset().mockReturnValue( response.promise );
	const logged = vi.spyOn( console, 'error' ).mockImplementation( () => {} );
	try {
		const first = renderHook( () => useVariations( 1 ), { wrapper } );
		await waitFor( () => expect( apiFetch ).toHaveBeenCalledTimes( 1 ) );
		expect( first.result.current ).toEqual( {
			records: null,
			error: false,
			isResolving: true,
		} );
		first.unmount();
		// Act.
		response.reject( new Error( 'Request failed.' ) );
		await waitFor( () =>
			expect( data.hasResolutionFailed( 'getEntityRecords', args ) ).toBe(
				true
			)
		);
		const second = renderHook( () => useVariations( 1 ), { wrapper } );
		// Assert.
		expect( second.result.current ).toEqual( {
			records: null,
			error: true,
			isResolving: false,
		} );
		expect( apiFetch ).toHaveBeenCalledTimes( 1 );
		expect( logged ).toHaveBeenCalledExactlyOnceWith(
			'Variation prices could not be loaded.'
		);
	} finally {
		logged.mockRestore();
	}
} );

test( 'recovers from failure on the next invalidation', async () => {
	// Arrange.
	const { actions, args, wrapper } = fixture( true );
	const fresh = { ...variation, sale_price: '10' };
	vi.mocked( apiFetch )
		.mockReset()
		.mockRejectedValueOnce( new Error( 'Request failed.' ) )
		.mockResolvedValueOnce( [ fresh ] );
	const logged = vi.spyOn( console, 'error' ).mockImplementation( () => {} );
	try {
		const { result } = renderHook( () => useVariations( 1 ), { wrapper } );
		act( () => {
			actions.invalidateResolution( 'getEntityRecords', args );
		} );
		await waitFor( () => expect( result.current.error ).toBe( true ) );
		// Act.
		act( () => {
			actions.invalidateResolution( 'getEntityRecords', args );
		} );
		// Assert.
		await waitFor( () =>
			expect( result.current ).toEqual( {
				records: [ fresh ],
				error: false,
				isResolving: false,
			} )
		);
		expect( apiFetch ).toHaveBeenCalledTimes( 2 );
	} finally {
		logged.mockRestore();
	}
} );

test( 'shares an in-flight request across consumers', async () => {
	// Arrange.
	const { wrapper } = fixture();
	const response = pendingResponse();
	vi.mocked( apiFetch ).mockReset().mockReturnValue( response.promise );
	const first = renderHook(
		() => [ useVariations( 1 ), useVariations( 1 ) ],
		{ wrapper }
	);
	await waitFor( () => expect( apiFetch ).toHaveBeenCalledTimes( 1 ) );
	first.unmount();
	// Act.
	const second = renderHook( () => useVariations( 1 ), { wrapper } );
	await act( async () => response.resolve( [ variation ] ) );
	// Assert.
	await waitFor( () =>
		expect( second.result.current ).toEqual( {
			records: [ variation ],
			error: false,
			isResolving: false,
		} )
	);
	expect( apiFetch ).toHaveBeenCalledTimes( 1 );
} );

test.each( [ false, true ] )(
	'ignores superseded request results with failure=%s',
	async ( fails ) => {
		// Arrange.
		const { product, registry, actions, data, kind, name, args } =
			fixture();
		const older = pendingResponse();
		const newer = pendingResponse();
		vi.mocked( apiFetch )
			.mockReset()
			.mockReturnValueOnce( older.promise )
			.mockReturnValueOnce( newer.promise );
		const logged = vi
			.spyOn( console, 'error' )
			.mockImplementation( () => {} );
		try {
			const first = loadVariations( product, registry );
			await waitFor( () =>
				expect( apiFetch ).toHaveBeenCalledTimes( 1 )
			);
			actions.invalidateResolution( 'getEntityRecords', args );
			const second = loadVariations( product, registry );
			await waitFor( () =>
				expect( apiFetch ).toHaveBeenCalledTimes( 2 )
			);
			newer.resolve( [ variation ] );
			await second;
			// Act.
			if ( fails ) {
				older.reject( new Error( 'Request failed.' ) );
			} else {
				older.resolve( [ { ...variation, sale_price: '5' } ] );
			}
			await first;
			// Assert.
			expect(
				data.getEntityRecords( kind, name, VARIATION_QUERY )
			).toEqual( [ variation ] );
			expect( data.hasResolutionFailed( 'getEntityRecords', args ) ).toBe(
				false
			);
		} finally {
			logged.mockRestore();
		}
	}
);

test( 'preserves a confirmed variation save after an overlapping fetch', async () => {
	// Arrange.
	const { product, registry, actions, data, kind, name, args } =
		fixture( true );
	actions.editEntityRecord( kind, name, 21, { sale_price: '12' } );
	actions.invalidateResolution( 'getEntityRecords', args );
	const response = pendingResponse();
	vi.mocked( apiFetch )
		.mockReset()
		.mockReturnValueOnce( response.promise )
		.mockResolvedValueOnce( { ...variation, sale_price: '12' } );
	const loading = loadVariations( product, registry );
	await waitFor( () => expect( apiFetch ).toHaveBeenCalledTimes( 1 ) );
	// Act.
	const saving = actions.saveEditedEntityRecord( kind, name, 21, {
		throwOnError: true,
	} );
	await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );
	// Assert.
	expect( apiFetch ).toHaveBeenCalledTimes( 1 );
	// Act.
	response.resolve( [ { ...variation, sale_price: '13' } ] );
	await loading;
	await saving;
	// Assert.
	expect( apiFetch ).toHaveBeenLastCalledWith(
		expect.objectContaining( {
			path: '/wc/v3/products/1/variations/21',
			method: 'PUT',
		} )
	);
	expect(
		data.getEntityRecord< RestVariation >( kind, name, 21 )?.sale_price
	).toBe( '12' );
	expect( data.hasEditsForEntityRecord( kind, name, 21 ) ).toBe( false );
} );
