/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { removeSalePrice } from '../remove-sale-price';

test.each( [
	{ sale_price: '5', on_sale: true },
	{ sale_price: '', on_sale: true },
	{ sale_price: '5', on_sale: false },
] )( 'removes a sale from a price record %j', ( sale ) => {
	// Arrange.
	const prices = [
		{ id: 1, regular_price: '10', ...sale, status: 'private' },
	];
	// Act.
	const result = removeSalePrice( prices );
	// Assert.
	expect( result ).toEqual( [
		{
			id: 1,
			regular_price: '10',
			sale_price: '',
			on_sale: false,
			status: 'private',
		},
	] );
} );

test( 'preserves the inputs when clearing sales', () => {
	// Arrange.
	const record = Object.freeze( {
		id: 1,
		regular_price: '120',
		sale_price: '90',
		on_sale: true,
	} );
	const prices = [ record ];
	// Act.
	removeSalePrice( prices );
	// Assert.
	expect( prices ).toEqual( [
		{ id: 1, regular_price: '120', sale_price: '90', on_sale: true },
	] );
} );
