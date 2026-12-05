/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { getSalePriceChanges } from '../get-sale-price-changes';

test( 'returns only the sale-price edits matched by record ID', () => {
	// Arrange.
	const saved = [
		{ id: 1, regular_price: '120', sale_price: '90', on_sale: true },
		{ id: 2, regular_price: '200', sale_price: '', on_sale: false },
	];
	const edited = [
		{ ...saved[ 1 ], sale_price: '150.00', on_sale: true },
		{ ...saved[ 0 ] },
	];
	// Act.
	const changes = getSalePriceChanges( saved, edited );
	// Assert.
	expect( changes ).toEqual( [ { id: 2, sale_price: '150.00' } ] );
} );

test( 'ignores changes to regular prices', () => {
	// Arrange.
	const saved = [
		{ id: 1, regular_price: '120', sale_price: '90', on_sale: true },
	];
	const edited = [ { ...saved[ 0 ], regular_price: '150' } ];
	// Act.
	const changes = getSalePriceChanges( saved, edited );
	// Assert.
	expect( changes ).toEqual( [] );
} );

test.each( [
	{
		change: 'replacement of an active sale',
		saved: { sale_price: '90', on_sale: true },
		edited: { sale_price: '60.00', on_sale: true },
		expected: '60.00',
	},
	{
		change: 'activation of a scheduled sale',
		saved: { sale_price: '90', on_sale: false },
		edited: { sale_price: '90', on_sale: true },
		expected: '90',
	},
	{
		change: 'sale removal',
		saved: { sale_price: '90', on_sale: true },
		edited: { sale_price: '', on_sale: false },
		expected: '',
	},
	{
		change: 'removal of an active empty zero sale',
		saved: { sale_price: '', on_sale: true },
		edited: { sale_price: '', on_sale: false },
		expected: '',
	},
	{
		change: 'an explicit zero-price sale',
		saved: { sale_price: '', on_sale: false },
		edited: { sale_price: '0.00', on_sale: true },
		expected: '0.00',
	},
	{
		change: 'activation of an empty zero sale',
		saved: { sale_price: '', on_sale: false },
		edited: { sale_price: '', on_sale: true },
		expected: '0',
	},
] )( 'reports $change', ( example ) => {
	// Arrange.
	const { saved, edited, expected } = example;
	const record = { id: 1, regular_price: '120' };
	// Act.
	const changes = getSalePriceChanges(
		[ { ...record, ...saved } ],
		[ { ...record, ...edited } ]
	);
	// Assert.
	expect( changes ).toEqual( [ { id: 1, sale_price: expected } ] );
} );

test( 'rejects an edited record absent from saved prices', () => {
	// Arrange.
	const saved = [
		{ id: 1, regular_price: '120', sale_price: '', on_sale: false },
	];
	const edited = [
		{ ...saved[ 0 ], id: 2, sale_price: '90', on_sale: true },
	];
	// Act.
	const compare = () => getSalePriceChanges( saved, edited );
	// Assert.
	expect( compare ).toThrow( 'Sale price does not belong to this product.' );
} );

test( 'rejects duplicate edited records', () => {
	// Arrange.
	const saved = [
		{ id: 1, regular_price: '120', sale_price: '', on_sale: false },
	];
	const edited = [
		{ ...saved[ 0 ], sale_price: '90', on_sale: true },
		{ ...saved[ 0 ], sale_price: '60', on_sale: true },
	];
	// Act.
	const compare = () => getSalePriceChanges( saved, edited );
	// Assert.
	expect( compare ).toThrow( 'Sale price update is duplicated.' );
} );

test( 'preserves its input records', () => {
	// Arrange.
	const saved = [
		Object.freeze( {
			id: 1,
			regular_price: '120',
			sale_price: '90',
			on_sale: true,
		} ),
	];
	const edited = [ Object.freeze( { ...saved[ 0 ], sale_price: '60' } ) ];
	const original = structuredClone( { saved, edited } );
	// Act.
	getSalePriceChanges( saved, edited );
	// Assert.
	expect( { saved, edited } ).toEqual( original );
} );
