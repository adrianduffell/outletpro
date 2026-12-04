/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { test, expect } from '@wordpress/e2e-test-utils-playwright';

test( 'previews markdown cards and batch saves every variation on desktop and mobile', async ( {
	page,
	requestUtils,
} ) => {
	// Arrange.
	const settings = await requestUtils.rest( { path: '/wp/v2/settings' } );
	const decimals = await requestUtils.rest( {
		path: '/wc/v3/settings/general/woocommerce_price_num_decimals',
	} );
	const outlet = await requestUtils.rest( {
		method: 'POST',
		path: '/wp/v2/pages',
		data: { title: 'Markdown popover test', status: 'publish' },
	} );
	const product = await requestUtils.rest( {
		method: 'POST',
		path: '/wc/v3/products',
		data: {
			name: '000 Markdown popover product',
			type: 'variable',
			status: 'publish',
			outletpro: { is_outlet: true },
		},
	} );
	try {
		const batches = [];
		page.on( 'request', ( request ) => {
			if ( request.method() !== 'POST' ) {
				return;
			}
			if (
				request
					.url()
					.includes( `/products/${ product.id }/variations/batch` )
			) {
				batches.push( request.postDataJSON() );
			}
		} );
		await requestUtils.rest( {
			method: 'PUT',
			path: '/wc/v3/settings/general/woocommerce_price_num_decimals',
			data: { value: '2' },
		} );
		const variations = await requestUtils.rest( {
			method: 'POST',
			path: `/wc/v3/products/${ product.id }/variations/batch`,
			data: {
				create: [
					{
						regular_price: '120',
						sale_price: '110',
						status: 'publish',
						date_on_sale_from: '2030-01-01T00:00:00',
						date_on_sale_to: '2030-02-01T00:00:00',
					},
					{ regular_price: '200', status: 'private' },
				],
			},
		} );
		await requestUtils.rest( {
			method: 'POST',
			path: '/wp/v2/settings',
			data: {
				outletpro_page_id: outlet.id,
				outletpro_markdown_levels: [ 10, 25, 50, 70 ],
			},
		} );
		await page.setViewportSize( { width: 1280, height: 900 } );
		await page.goto( `wp-admin/post.php?post=${ outlet.id }&action=edit` );
		await page.getByRole( 'button', { name: 'Close settings' } ).click();
		const trigger = page.getByRole( 'button', {
			name: 'Change markdown for 000 Markdown popover product',
		} );
		const popover = page.getByRole( 'dialog', { name: 'Price markdown' } );
		const save = page
			.getByRole( 'toolbar', { name: 'Page actions' } )
			.getByRole( 'button', { name: 'Save', exact: true } );
		// Act.
		await trigger.focus();
		await trigger.press( 'Enter' );
		// Assert.
		await expect( popover.getByRole( 'button' ).first() ).toBeFocused();
		await expect(
			popover.getByRole( 'heading', { name: 'Price markdown' } )
		).toBeVisible();
		await popover.getByRole( 'button', { name: 'Close' } ).click();
		await expect( popover ).toHaveCount( 0 );
		await expect( trigger ).toBeFocused();
		await trigger.press( 'Enter' );
		await expect(
			popover.getByRole( 'button', { name: /25% off/ } )
		).toContainText( 'Save' );
		// Act.
		await popover.getByRole( 'button', { name: /25% off/ } ).click();
		await expect( trigger ).toBeFocused();
		await trigger.press( 'Enter' );
		await expect(
			popover.getByRole( 'button', { pressed: true } )
		).toContainText( '25% off' );
		await page.screenshot( {
			path: test.info().outputPath( 'markdown-desktop.png' ),
		} );
		await popover.getByRole( 'button' ).first().press( 'Escape' );
		await expect( popover ).toHaveCount( 0 );
		await expect( trigger ).toBeFocused();
		await page.setViewportSize( { width: 390, height: 844 } );
		await trigger.click();
		await expect( popover ).toBeInViewport();
		await expect(
			popover.getByRole( 'button', { name: /70% off/ } )
		).toBeInViewport();
		await page.screenshot( {
			path: test.info().outputPath( 'markdown-mobile.png' ),
		} );
		await popover.getByRole( 'button', { name: /50% off/ } ).click();
		expect( batches ).toHaveLength( 0 );
		await save.click();
		await page
			.getByRole( 'dialog', { name: 'Are you ready to save?' } )
			.getByRole( 'button', { name: 'Save', exact: true } )
			.click();
		await expect(
			page.getByText( 'Site updated.', { exact: true } )
		).toBeVisible();
		// Assert.
		expect( batches ).toHaveLength( 1 );
		expect( batches[ 0 ].update ).toHaveLength( 2 );
		for ( const [ index, price ] of [ '60.00', '100.00' ].entries() ) {
			const saved = await requestUtils.rest( {
				path: `/wc/v3/products/${ product.id }/variations/${ variations.create[ index ].id }`,
			} );
			expect( saved.sale_price ).toBe( price );
			expect( saved.date_on_sale_from ).toBeNull();
			expect( saved.date_on_sale_to ).toBeNull();
		}
	} finally {
		await requestUtils.rest( {
			method: 'PUT',
			path: '/wc/v3/settings/general/woocommerce_price_num_decimals',
			data: { value: decimals.value },
		} );
		await requestUtils.rest( {
			method: 'POST',
			path: '/wp/v2/settings',
			data: {
				outletpro_page_id: settings.outletpro_page_id,
				outletpro_markdown_levels: settings.outletpro_markdown_levels,
			},
		} );
		await requestUtils.rest( {
			method: 'DELETE',
			path: `/wc/v3/products/${ product.id }`,
			params: { force: true },
		} );
		await requestUtils.rest( {
			method: 'DELETE',
			path: `/wp/v2/pages/${ outlet.id }`,
			params: { force: true },
		} );
	}
} );
