/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { test, expect } from '@wordpress/e2e-test-utils-playwright';

test( 'previews, saves, and resets every variation on desktop and mobile', async ( {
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
		await expect( trigger ).toBeEnabled();
		await trigger.focus();
		await expect( trigger ).toBeFocused();
		await trigger.press( 'Enter' );
		// Assert.
		await expect( popover ).toBeFocused();
		await expect( trigger ).toHaveCSS( 'outline-style', 'solid' );
		await page.keyboard.press( 'Tab' );
		await expect(
			popover.getByRole( 'button', { name: 'Close' } )
		).toBeFocused();
		await page.keyboard.press( 'Tab' );
		await expect(
			popover.getByRole( 'button', { name: /10% off/ } )
		).toBeFocused();
		await popover.getByRole( 'button', { name: 'Close' } ).click();
		await expect( popover ).toHaveCount( 0 );
		await expect( trigger ).toBeFocused();
		await trigger.press( 'Enter' );
		// Act.
		await popover.getByRole( 'button', { name: /25% off/ } ).click();
		await expect( trigger ).toBeFocused();
		await trigger.press( 'Enter' );
		const reset = popover.getByRole( 'button', { pressed: true } );
		await expect( reset ).toContainText( '25% off' );
		// Leave the reopened card before testing its mouse-enter tooltip.
		await popover
			.getByRole( 'heading', { name: 'Price markdown' } )
			.hover();
		const borderColor = await reset.evaluate(
			( button ) => window.getComputedStyle( button ).borderColor
		);
		await reset.hover();
		await expect(
			page.getByRole( 'tooltip', { name: 'Remove markdown' } )
		).toBeVisible();
		await expect( reset ).toHaveCSS( 'border-color', borderColor );
		await popover.press( 'Escape' );
		await expect( popover ).toHaveCount( 0 );
		await expect( trigger ).toBeFocused();
		await page.setViewportSize( { width: 390, height: 844 } );
		await trigger.click();
		await expect( popover ).toBeInViewport();
		await expect(
			popover.getByRole( 'button', { name: /70% off/ } )
		).toBeInViewport();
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
		// Act.
		await trigger.click();
		const selected = popover.getByRole( 'button', { pressed: true } );
		await expect( selected ).toContainText( '50% off' );
		await selected.click();
		// Assert.
		await expect( popover ).toHaveCount( 0 );
		await expect( trigger ).toBeFocused();
		await expect( trigger ).toHaveText( '$120.00' );
		await expect( trigger.locator( 'del, ins' ) ).toHaveCount( 0 );
		expect( batches ).toHaveLength( 1 );
		// Act.
		await save.click();
		await page
			.getByRole( 'dialog', { name: 'Are you ready to save?' } )
			.getByRole( 'button', { name: 'Save', exact: true } )
			.click();
		await expect( save ).toBeDisabled();
		await expect( trigger ).toBeEnabled();
		// Assert.
		expect( batches ).toHaveLength( 2 );
		for ( const variation of variations.create ) {
			const saved = await requestUtils.rest( {
				path: `/wc/v3/products/${ product.id }/variations/${ variation.id }`,
			} );
			expect( saved.sale_price ).toBe( '' );
			expect( saved.on_sale ).toBe( false );
			expect( saved.date_on_sale_from ).toBeNull();
			expect( saved.date_on_sale_to ).toBeNull();
		}
		await page.reload();
		await expect( trigger ).toHaveText( '$120.00' );
		await expect( trigger.locator( 'del, ins' ) ).toHaveCount( 0 );
		await trigger.click();
		await expect( popover ).toBeVisible();
		await expect(
			popover.getByRole( 'button', { pressed: true } )
		).toHaveCount( 0 );
		// Act.
		await popover.press( 'Escape' );
		await page.setViewportSize( { width: 1280, height: 900 } );
		await page.getByRole( 'button', { name: 'Page settings' } ).click();
		await page
			.getByRole( 'button', { name: 'Markdown Levels', exact: true } )
			.click();
		await page
			.getByRole( 'button', { name: 'Add markdown level' } )
			.click();
		const levelEditor = page.getByRole( 'dialog', {
			name: 'Add markdown level',
		} );
		await levelEditor
			.getByRole( 'spinbutton', { name: 'Percentage' } )
			.fill( '90' );
		await levelEditor
			.getByRole( 'button', { name: 'Add', exact: true } )
			.click();
		await expect( levelEditor ).toHaveCount( 0 );
		await page.getByRole( 'button', { name: 'Close settings' } ).click();
		await trigger.click();
		const draftOption = popover.getByRole( 'button', { name: /90% off/ } );
		// Assert.
		await expect( draftOption ).toContainText( '$12.00–$20.00' );
		const beforeSave = await requestUtils.rest( {
			path: '/wp/v2/settings',
		} );
		expect( beforeSave.outletpro_markdown_levels ).toEqual( [
			10, 25, 50, 70,
		] );
		// Act.
		await draftOption.click();
		await save.click();
		const review = page.getByRole( 'dialog', {
			name: 'Are you ready to save?',
		} );
		await review
			.getByRole( 'checkbox', { name: /markdown levels/i } )
			.uncheck();
		await review
			.getByRole( 'button', { name: 'Save', exact: true } )
			.click();
		await expect( trigger ).toBeEnabled();
		// Assert.
		await expect( trigger.locator( 'ins' ) ).toHaveText( '$12.00' );
		expect( batches ).toHaveLength( 3 );
		for ( const [ index, price ] of [ '12.00', '20.00' ].entries() ) {
			const saved = await requestUtils.rest( {
				path: `/wc/v3/products/${ product.id }/variations/${ variations.create[ index ].id }`,
			} );
			expect( saved.sale_price ).toBe( price );
		}
		const afterSave = await requestUtils.rest( {
			path: '/wp/v2/settings',
		} );
		expect( afterSave.outletpro_markdown_levels ).toEqual( [
			10, 25, 50, 70,
		] );
		page.once( 'dialog', ( dialog ) => dialog.accept() );
		await page.reload();
		await expect( trigger.locator( 'ins' ) ).toHaveText( '$12.00' );
		await trigger.click();
		await expect( popover ).toBeVisible();
		await expect(
			popover.getByRole( 'button', { name: /90% off/ } )
		).toHaveCount( 0 );
		await expect(
			popover.getByRole( 'button', { pressed: true } )
		).toHaveCount( 0 );
		await popover.press( 'Escape' );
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
