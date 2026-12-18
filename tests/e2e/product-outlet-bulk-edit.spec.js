/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { test, expect } from '@wordpress/e2e-test-utils-playwright';

test( 'can bulk include products in outlet', async ( {
	page,
	admin,
	requestUtils,
} ) => {
	// Arrange.
	const runId = Date.now();
	const [ product1, product2 ] = await Promise.all( [
		requestUtils.rest( {
			method: 'POST',
			path: '/wc/v3/products',
			data: {
				name: `Bulk Add Outlet Test ${ runId } 1`,
				type: 'simple',
				status: 'publish',
			},
		} ),
		requestUtils.rest( {
			method: 'POST',
			path: '/wc/v3/products',
			data: {
				name: `Bulk Add Outlet Test ${ runId } 2`,
				type: 'simple',
				status: 'publish',
			},
		} ),
	] );

	// Act: navigate to the products list, filter to the test products, and select them.
	await admin.visitAdminPage( 'edit.php', `post_type=product&s=${ runId }` );
	await page.locator( `#cb-select-${ product1.id }` ).check();
	await page.locator( `#cb-select-${ product2.id }` ).check();

	// Choose "Edit" from the bulk actions dropdown and click Apply.
	await page.locator( '#bulk-action-selector-top' ).selectOption( 'edit' );
	await page.locator( '#doaction' ).click();

	// Set the outlet field to "Include" and click Update.
	await page.locator( 'select[name="outletpro_bulk"]' ).selectOption( 'yes' );
	await page.locator( '#bulk_edit' ).click();

	// Assert
	await expect(
		page
			.locator( '.notice' )
			.getByText( '2 products updated.', { exact: true } )
	).toBeVisible();
	const table = page.locator( 'table.wp-list-table' );
	await expect( table ).toBeVisible();

	// Find first product
	const row1 = table.locator( `#post-${ product1.id }` );
	await expect( row1 ).toBeVisible();
	await expect( row1.locator( '.outletpro-admin-badge' ) ).toBeAttached();

	// Find second product
	const row2 = table.locator( `#post-${ product2.id }` );
	await expect( row2 ).toBeVisible();
	await expect( row2.locator( '.outletpro-admin-badge' ) ).toBeAttached();
} );

test( 'can bulk remove products from outlet', async ( {
	page,
	admin,
	requestUtils,
} ) => {
	// Arrange
	const runId = Date.now();
	const product = await requestUtils.rest( {
		method: 'POST',
		path: '/wc/v3/products',
		data: {
			name: `Bulk Remove Outlet Test ${ runId }`,
			type: 'simple',
			status: 'publish',
			outletpro: { is_outlet: true },
		},
	} );

	// Act: navigate to the products list, filter to the test product, and select it.
	await admin.visitAdminPage( 'edit.php', `post_type=product&s=${ runId }` );
	const table = page.locator( 'table.wp-list-table' );
	const row = table.locator( `#post-${ product.id }` );
	await expect( row.locator( '.outletpro-admin-badge' ) ).toBeAttached();
	await page.locator( `#cb-select-${ product.id }` ).check();

	// Choose "Edit" from the bulk actions dropdown and click Apply.
	await page.locator( '#bulk-action-selector-top' ).selectOption( 'edit' );
	await page.locator( '#doaction' ).click();

	// Set the outlet field to "Remove" and click Update.
	await page.locator( 'select[name="outletpro_bulk"]' ).selectOption( 'no' );
	await page.locator( '#bulk_edit' ).click();

	// Assert
	await expect(
		page
			.locator( '.notice' )
			.getByText( '1 product updated.', { exact: true } )
	).toBeVisible();
	await expect( table ).toBeVisible();
	await expect( row ).toBeVisible();
	await expect( row.locator( '.outletpro-admin-badge' ) ).toHaveCount( 0 );
} );
