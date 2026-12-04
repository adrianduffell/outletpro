/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { test, expect } from '@wordpress/e2e-test-utils-playwright';

test( 'balances markdown grids, caps the visible levels, and keeps phone layouts usable', async ( {
	page,
	requestUtils,
} ) => {
	// Arrange.
	const settings = await requestUtils.rest( { path: '/wp/v2/settings' } );
	const outlet = await requestUtils.rest( {
		method: 'POST',
		path: '/wp/v2/pages',
		data: { title: 'Markdown grid test', status: 'publish' },
	} );
	const product = await requestUtils.rest( {
		method: 'POST',
		path: '/wc/v3/products',
		data: {
			name: '000 Markdown grid product',
			regular_price: '120',
			outletpro: { is_outlet: true },
		},
	} );
	const levels = [ 5, 10, 15, 20, 25, 30, 35, 40, 45, 50 ];
	try {
		const trigger = page.getByRole( 'button', {
			name: 'Change markdown for 000 Markdown grid product',
		} );
		const popover = page.getByRole( 'dialog', { name: 'Price markdown' } );
		const grid = popover.locator( '.outletpro-editor-markdown-options' );
		const cards = grid.getByRole( 'button' );
		await page.setViewportSize( { width: 1280, height: 1000 } );
		for ( const count of [ 1, 2, 3, 4, 5, 6, 7, 8, 10 ] ) {
			// Arrange.
			await requestUtils.rest( {
				method: 'POST',
				path: '/wp/v2/settings',
				data: {
					outletpro_page_id: outlet.id,
					outletpro_markdown_levels: levels.slice( 0, count ),
				},
			} );
			await page.goto(
				`wp-admin/post.php?post=${ outlet.id }&action=edit`
			);
			await page
				.getByRole( 'button', { name: 'Close settings' } )
				.click();
			// Act.
			await trigger.click();
			await expect( popover ).toHaveClass( /is-positioned/ );
			// Assert.
			const visibleCount = Math.min( count, 8 );
			const columns =
				count === 5 || count === 6 ? 3 : Math.min( count, 4 );
			await expect( cards ).toHaveCount( visibleCount );
			const layout = await grid.evaluate( ( container ) => {
				const bounds = container.getBoundingClientRect();
				return {
					width: Math.round( bounds.width ),
					cards: [ ...container.querySelectorAll( 'button' ) ].map(
						( card ) => {
							const box = card.getBoundingClientRect();
							return {
								x: Math.round( box.left - bounds.left ),
								y: Math.round( box.top - bounds.top ),
								right: Math.round( box.right - bounds.left ),
							};
						}
					),
				};
			} );
			expect(
				layout.cards.filter( ( card ) => card.y === 0 )
			).toHaveLength( columns );
			expect(
				new Set( layout.cards.map( ( card ) => card.y ) ).size
			).toBe( Math.ceil( visibleCount / columns ) );
			expect( layout.cards[ columns - 1 ].right ).toBe( layout.width );
			for ( const [ index, card ] of layout.cards.entries() ) {
				expect( card.x ).toBe( layout.cards[ index % columns ].x );
			}
			if ( count === 10 ) {
				await expect( cards.last() ).toContainText( '40% off' );
				await expect(
					popover.getByRole( 'button', { name: /45% off/ } )
				).toHaveCount( 0 );
				await expect(
					popover.getByRole( 'button', { name: /50% off/ } )
				).toHaveCount( 0 );
			}
			if ( [ 6, 8 ].includes( count ) ) {
				await popover.screenshot( {
					path: test
						.info()
						.outputPath( `markdown-grid-${ count }.png` ),
				} );
			}
			await popover.press( 'Escape' );
		}
		// Act.
		await page.setViewportSize( { width: 390, height: 844 } );
		await trigger.click();
		await expect( popover ).toBeInViewport();
		// Assert.
		await expect( cards ).toHaveCount( 8 );
		const rows = await cards.evaluateAll( ( buttons ) =>
			buttons.map( ( button ) =>
				Math.round( button.getBoundingClientRect().top )
			)
		);
		expect( rows.filter( ( row ) => row === rows[ 0 ] ) ).toHaveLength( 2 );
		expect( new Set( rows ).size ).toBe( 4 );
		await cards.last().scrollIntoViewIfNeeded();
		await expect( cards.last() ).toBeInViewport();
		await popover.press( 'Escape' );
		// Arrange.
		await requestUtils.rest( {
			method: 'POST',
			path: '/wp/v2/settings',
			data: { outletpro_markdown_levels: [ 5 ] },
		} );
		await page.reload();
		// Act.
		await trigger.click();
		await expect( cards ).toHaveCount( 1 );
		// Assert.
		const singleColumn = await grid.evaluate( ( container ) => ( {
			width: Math.round( container.getBoundingClientRect().width ),
			cardWidth: Math.round(
				container.querySelector( 'button' ).getBoundingClientRect()
					.width
			),
		} ) );
		expect( singleColumn.cardWidth ).toBe( singleColumn.width );
		await popover.press( 'Escape' );
	} finally {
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
