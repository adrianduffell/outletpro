/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { test, expect } from '@wordpress/e2e-test-utils-playwright';

test( 'removes a markdown schedule after saving', async ( {
	page,
	requestUtils,
} ) => {
	// Arrange.
	const settings = await requestUtils.rest( { path: '/wp/v2/settings' } );
	const outlet = await requestUtils.rest( {
		method: 'POST',
		path: '/wp/v2/pages',
		data: { title: 'Markdown schedule browser test', status: 'publish' },
	} );
	try {
		await requestUtils.rest( {
			method: 'POST',
			path: '/wp/v2/settings',
			data: {
				outletpro_page_id: outlet.id,
				outletpro_markdown_levels: [ 30, 50, 70 ],
				outletpro_automarkdown_ladder: [
					[ 1, 30 ],
					[ 45, 70 ],
				],
			},
		} );
		await page.goto( `wp-admin/post.php?post=${ outlet.id }&action=edit` );
		const panel = page.getByRole( 'button', { name: 'Markdown Levels' } );
		await panel.click();
		await page
			.getByRole( 'button', { name: '30% off • Day 1', exact: true } )
			.click();
		const popover = page.getByRole( 'dialog', { name: 'Markdown level' } );
		const toggle = popover.getByRole( 'checkbox', {
			name: 'Schedule markdown',
		} );
		const save = page
			.getByRole( 'toolbar', { name: 'Page actions' } )
			.getByRole( 'button', { name: 'Save', exact: true } );
		// Act.
		await toggle.uncheck();
		await expect(
			popover.getByRole( 'spinbutton', { name: 'Day' } )
		).toBeDisabled();
		await popover
			.getByRole( 'button', { name: 'Close', exact: true } )
			.click();
		await save.click();
		await page
			.getByRole( 'dialog', { name: 'Are you ready to save?' } )
			.getByRole( 'button', { name: 'Save', exact: true } )
			.click();
		await expect(
			page.getByText( 'Site updated.', { exact: true } )
		).toBeVisible();
		await page.reload();
		await panel.click();
		await page
			.getByRole( 'button', { name: '30% off', exact: true } )
			.click();
		// Assert.
		await expect( toggle ).not.toBeChecked();
		await expect(
			popover.getByRole( 'spinbutton', { name: 'Day' } )
		).toBeDisabled();
		await expect(
			popover.getByRole( 'spinbutton', { name: 'Day' } )
		).toHaveValue( '' );
		expect(
			await requestUtils.rest( { path: '/wp/v2/settings' } )
		).toMatchObject( {
			outletpro_markdown_levels: [ 30, 50, 70 ],
			outletpro_automarkdown_ladder: [ [ 45, 70 ] ],
		} );
	} finally {
		await requestUtils.rest( {
			method: 'POST',
			path: '/wp/v2/settings',
			data: {
				outletpro_page_id: settings.outletpro_page_id,
				outletpro_markdown_levels: settings.outletpro_markdown_levels,
				outletpro_automarkdown_ladder:
					settings.outletpro_automarkdown_ladder,
			},
		} );
		await requestUtils.rest( {
			method: 'DELETE',
			path: `/wp/v2/pages/${ outlet.id }`,
			params: { force: true },
		} );
	}
} );
