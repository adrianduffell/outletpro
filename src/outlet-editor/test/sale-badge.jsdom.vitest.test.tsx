/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { fireEvent, render, waitFor, within } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { expect, test, vi } from 'vitest';
import OutletEditor from '../OutletEditor';
import { PriceLevels } from '../level-panels';
import { createEditorRegistry, currency } from '../test-utils';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

function page() {
	return {
		id: 39,
		title: { raw: 'Outlet' },
		slug: 'outlet',
		status: 'publish',
	};
}

test.each( [
	{
		panel: 'Markdown Levels',
		other: 'Price Levels',
		add: 'Add markdown level',
		before: [ 'price[1..2]', 'markdown' ],
		after: [ 'price[1..2]' ],
		enabled: true,
	},
	{
		panel: 'Markdown Levels',
		other: 'Price Levels',
		add: 'Add markdown level',
		before: [ 'price[1..2]' ],
		after: [ 'price[1..2]', 'markdown' ],
		enabled: false,
	},
	{
		panel: 'Price Levels',
		other: 'Markdown Levels',
		add: 'Add price level',
		before: [ 'price[1..2]', 'markdown' ],
		after: [ 'markdown' ],
		enabled: true,
	},
	{
		panel: 'Price Levels',
		other: 'Markdown Levels',
		add: 'Add price level',
		before: [ 'markdown' ],
		after: [ 'price[1..2]', 'markdown' ],
		enabled: false,
	},
] )( 'saves $panel rules independently from $enabled', async ( setting ) => {
	// Arrange.
	const settings = {
		outletpro_sales_badge_rules: setting.before,
		outletpro_price_levels: [ 10, 30, 50 ],
		outletpro_markdown_levels: [ 30, 50 ],
	};
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValueOnce( new Response( JSON.stringify( page() ) ) )
		.mockResolvedValueOnce( {
			...settings,
			outletpro_sales_badge_rules: setting.after,
		} );
	const { registry, wrapper } = createEditorRegistry( settings );
	const site = registry.select( coreStore );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	fireEvent.click( view.getByRole( 'button', { name: 'Page settings' } ) );
	await view.findByRole( 'button', { name: 'outlet' } );
	fireEvent.click( view.getByRole( 'button', { name: setting.panel } ) );
	fireEvent.click( view.getByRole( 'button', { name: setting.other } ) );
	const panel = within( view.getByRole( 'region', { name: setting.panel } ) );
	const other = within( view.getByRole( 'region', { name: setting.other } ) );
	const toggle = panel.getByRole( 'checkbox', {
		name: 'Display in sale badge',
	} );
	expect( toggle ).toHaveProperty( 'checked', setting.enabled );

	// Act.
	fireEvent.click( toggle );

	// Assert.
	expect(
		other.getByRole( 'checkbox', { name: 'Display in sale badge' } )
	).toBeChecked();
	expect( panel.getByRole( 'button', { name: setting.add } ) ).toBeEnabled();
	expect( site.getEntityRecordEdits( 'root', 'site' ) ).toEqual( {
		outletpro_sales_badge_rules: setting.after,
	} );
	expect( apiFetch ).not.toHaveBeenCalledWith(
		expect.objectContaining( {
			method: expect.stringMatching( /^(POST|PUT|PATCH)$/ ),
		} )
	);

	// Act.
	fireEvent.click( view.getByRole( 'button', { name: 'Save' } ) );
	fireEvent.click(
		within(
			view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
		).getByRole( 'button', { name: 'Save' } )
	);

	// Assert.
	await waitFor( () =>
		expect( apiFetch ).toHaveBeenCalledWith(
			expect.objectContaining( {
				path: '/wp/v2/settings',
				data: { outletpro_sales_badge_rules: setting.after },
			} )
		)
	);
} );

test( 'writes the selected rank and keeps it when a price level is removed', async () => {
	// Arrange.
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValue( new Response( JSON.stringify( page() ) ) );
	const { registry, wrapper } = createEditorRegistry( {
		outletpro_sales_badge_rules: [ 'price[1..2]', 'markdown' ],
		outletpro_price_levels: [ 50, 10, 30 ],
		outletpro_markdown_levels: [ 70 ],
	} );
	const site = registry.select( coreStore );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	fireEvent.click( view.getByRole( 'button', { name: 'Page settings' } ) );
	await view.findByRole( 'button', { name: 'outlet' } );
	fireEvent.click( view.getByRole( 'button', { name: 'Price Levels' } ) );
	const panel = within(
		view.getByRole( 'region', { name: 'Price Levels' } )
	);
	const maximum = panel.getByRole( 'combobox', {
		name: 'Sale badge maximum',
	} );
	expect( maximum ).toHaveValue( '30' );
	expect(
		panel.getByText(
			'The markdown level will be displayed when the price is above this level.'
		)
	).toBeVisible();

	// Act.
	fireEvent.change( maximum, { target: { value: '50' } } );

	// Assert.
	expect( site.getEntityRecordEdits( 'root', 'site' ) ).toEqual( {
		outletpro_sales_badge_rules: [ 'price[1..3]', 'markdown' ],
	} );

	// Act.
	fireEvent.click( panel.getAllByRole( 'button', { name: 'Options' } )[ 2 ] );
	fireEvent.click(
		view.getByRole( 'menuitem', { name: 'Remove Under £50' } )
	);

	// Assert.
	expect( maximum ).toHaveValue( '30' );
	expect( site.getEntityRecordEdits( 'root', 'site' ) ).toEqual( {
		outletpro_price_levels: [ 10, 30 ],
		outletpro_sales_badge_rules: [ 'price[1..3]', 'markdown' ],
	} );

	// Act.
	fireEvent.click(
		panel.getByRole( 'checkbox', { name: 'Display in sale badge' } )
	);

	// Assert.
	expect( maximum ).toBeDisabled();
	expect(
		panel.getByRole( 'button', { name: 'Add price level' } )
	).toBeEnabled();
	expect( site.getEntityRecordEdits( 'root', 'site' ) ).toMatchObject( {
		outletpro_sales_badge_rules: [ 'markdown' ],
	} );
} );

test( 'disables sale badge controls while saving', () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const change = vi.fn();
	const view = render(
		<PriceLevels
			levels={ [ 30 ] }
			onChange={ change }
			disabled
			error=""
			displayInSaleBadge
			maximumSaleBadgeLevel={ 30 }
			onDisplayInSaleBadgeChange={ change }
			onMaximumSaleBadgeLevelChange={ change }
		/>
	);

	// Act.
	fireEvent.click( view.getByRole( 'button', { name: 'Price Levels' } ) );

	// Assert.
	expect(
		view.getByRole( 'checkbox', { name: 'Display in sale badge' } )
	).toBeDisabled();
	expect(
		view.getByRole( 'combobox', { name: 'Sale badge maximum' } )
	).toBeDisabled();
} );
