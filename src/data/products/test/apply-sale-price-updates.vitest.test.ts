/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { applySalePriceUpdates } from '../apply-sale-price-updates';

test( 'applies sale-price updates by record ID', () => {
	// Arrange.
	const prices = [
		{ id: 1, regular_price: '120', sale_price: '', on_sale: false },
		{
			id: 2,
			regular_price: '200',
			sale_price: '',
			on_sale: false,
			status: 'private',
		},
	];
	// Act.
	const result = applySalePriceUpdates( prices, [
		{ id: 2, sale_price: '150.00' },
	] );
	// Assert.
	expect( result ).toEqual( [
		prices[ 0 ],
		{ ...prices[ 1 ], sale_price: '150.00', on_sale: true },
	] );
} );

test.each( [
	{ sale_price: '7.00', on_sale: true },
	{ sale_price: '0.00', on_sale: true },
	{ sale_price: '', on_sale: false },
] )( 'derives sale status from the explicit update %j', ( update ) => {
	// Arrange.
	const prices = [
		{ id: 1, regular_price: '10', sale_price: '5', on_sale: true },
	];
	// Act.
	const result = applySalePriceUpdates( prices, [
		{ id: 1, sale_price: update.sale_price },
	] );
	// Assert.
	expect( result[ 0 ].on_sale ).toBe( update.on_sale );
} );

test( 'preserves the inputs when applying sale-price updates', () => {
	// Arrange.
	const record = Object.freeze( {
		id: 1,
		regular_price: '120',
		sale_price: '',
		on_sale: false,
	} );
	const prices = [ record ];
	const updates = [ Object.freeze( { id: 1, sale_price: '90.00' } ) ];
	// Act.
	applySalePriceUpdates( prices, updates );
	// Assert.
	expect( prices ).toEqual( [
		{ id: 1, regular_price: '120', sale_price: '', on_sale: false },
	] );
	expect( updates ).toEqual( [ { id: 1, sale_price: '90.00' } ] );
} );

test( 'rejects an update for an unknown record', () => {
	// Arrange.
	const prices = [
		{ id: 1, regular_price: '120', sale_price: '', on_sale: false },
	];
	const updates = [ { id: 2, sale_price: '90.00' } ];
	// Act.
	const apply = () => applySalePriceUpdates( prices, updates );
	// Assert.
	expect( apply ).toThrow( 'Sale price does not belong to this product.' );
} );

test( 'rejects duplicate updates for a record', () => {
	// Arrange.
	const prices = [
		{ id: 1, regular_price: '120', sale_price: '', on_sale: false },
	];
	const updates = [
		{ id: 1, sale_price: '90.00' },
		{ id: 1, sale_price: '60.00' },
	];
	// Act.
	const apply = () => applySalePriceUpdates( prices, updates );
	// Assert.
	expect( apply ).toThrow( 'Sale price update is duplicated.' );
} );
