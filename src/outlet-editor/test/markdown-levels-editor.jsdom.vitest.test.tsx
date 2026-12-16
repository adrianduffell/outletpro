/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import {
	act,
	fireEvent,
	render,
	waitFor,
	within,
} from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { expect, test, vi } from 'vitest';
import OutletEditor from '../OutletEditor';
import { createEditorRegistry } from '../test-utils';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

const cases = [
	{
		kind: 'markdown',
		panel: 'Markdown Levels',
		option: 'outletpro_markdown_levels',
		before: '30% off',
		after: '40% off',
		input: 'Percentage',
	},
	{
		kind: 'price',
		panel: 'Price Levels',
		option: 'outletpro_price_levels',
		before: 'Under £30',
		after: 'Under £40',
		input: 'Price',
	},
];

function page() {
	return {
		id: 39,
		title: { raw: 'Outlet' },
		slug: 'outlet',
		status: 'publish',
		link: '/outlet/',
	};
}

test( 'shows settings load failures in the sidebar', async () => {
	// Arrange.
	vi.stubGlobal(
		'matchMedia',
		vi.fn( () => ( {
			matches: true,
			addListener: vi.fn(),
			removeListener: vi.fn(),
		} ) )
	);
	const failure = { message: 'Settings access denied.' };
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async ( options ) => {
		if ( options.path === '/wp/v2/settings' ) {
			throw failure;
		}
		return new Response( JSON.stringify( page() ) );
	} );
	const { wrapper } = createEditorRegistry();
	// Act.
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	fireEvent.click( view.getByRole( 'button', { name: 'Markdown Levels' } ) );
	// Assert.
	expect(
		( await within( view.container ).findAllByText( failure.message ) )[ 0 ]
	).toBeVisible();
	expect(
		view.queryByRole( 'button', { name: 'Add markdown level' } )
	).not.toBeInTheDocument();
} );

test.each( cases )( 'retains $kind edits', async ( level ) => {
	// Arrange.
	vi.stubGlobal(
		'matchMedia',
		vi.fn( () => ( {
			matches: true,
			addListener: vi.fn(),
			removeListener: vi.fn(),
		} ) )
	);
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValueOnce( new Response( JSON.stringify( page() ) ) );
	const { wrapper } = createEditorRegistry( {
		[ level.option ]: [ 30 ],
	} );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	fireEvent.click( view.getByRole( 'button', { name: level.panel } ) );
	await view.findByRole( 'button', { name: level.before } );
	await view.findByRole( 'button', { name: 'outlet' } );
	// Act.
	fireEvent.click( view.getByRole( 'button', { name: level.before } ) );
	fireEvent.change( view.getByRole( 'spinbutton', { name: level.input } ), {
		target: { value: '40' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close settings' } ) );
	fireEvent.click( view.getByRole( 'button', { name: 'Page settings' } ) );
	fireEvent.click( view.getByRole( 'button', { name: level.panel } ) );
	// Assert.
	expect(
		await view.findByRole( 'button', { name: level.after } )
	).toBeVisible();
	expect(
		within(
			view.getByRole( 'toolbar', { name: 'Page actions' } )
		).getByRole( 'button', { name: 'Save' } )
	).toBeEnabled();
	expect( apiFetch ).not.toHaveBeenCalledWith(
		expect.objectContaining( {
			method: expect.stringMatching( /^(POST|PUT|PATCH|DELETE)$/ ),
		} )
	);
} );

test.each( cases )( 'saves $kind edits', async ( level ) => {
	// Arrange.
	vi.stubGlobal(
		'matchMedia',
		vi.fn( () => ( {
			matches: true,
			addListener: vi.fn(),
			removeListener: vi.fn(),
		} ) )
	);
	const completion: {
		resolve?: ( value: Record< string, unknown > ) => void;
	} = {};
	const response = new Promise< Record< string, unknown > >( ( resolve ) => {
		completion.resolve = resolve;
	} );
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValueOnce( new Response( JSON.stringify( page() ) ) )
		.mockReturnValueOnce( response );
	const { wrapper } = createEditorRegistry( {
		[ level.option ]: [ 30 ],
	} );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	fireEvent.click( view.getByRole( 'button', { name: level.panel } ) );
	await view.findByRole( 'button', { name: `Add ${ level.kind } level` } );
	// Act.
	fireEvent.click(
		view.getByRole( 'button', { name: `Add ${ level.kind } level` } )
	);
	fireEvent.change( view.getByRole( 'spinbutton', { name: level.input } ), {
		target: { value: '40' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Add' } ) );
	fireEvent.click(
		within(
			view.getByRole( 'toolbar', { name: 'Page actions' } )
		).getByRole( 'button', { name: 'Save' } )
	);
	fireEvent.click(
		within(
			view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
		).getByRole( 'button', { name: 'Save' } )
	);
	fireEvent.click( await view.findByRole( 'button', { name: level.panel } ) );
	// Assert.
	await waitFor( () =>
		expect(
			view.getByRole( 'button', { name: level.after } )
		).toBeDisabled()
	);
	expect(
		view.getByRole( 'button', { name: 'Rename page' } )
	).toBeDisabled();
	expect( view.getByRole( 'button', { name: 'outlet' } ) ).toBeDisabled();
	expect( view.getByRole( 'button', { name: 'Published' } ) ).toBeDisabled();
	expect( view.getByRole( 'button', { name: 'Save' } ) ).toBeDisabled();
	await act( async () => {
		if ( completion.resolve === undefined ) {
			throw new Error( 'The pending save could not be completed.' );
		}
		completion.resolve( { [ level.option ]: [ 40 ] } );
	} );
	await waitFor( () =>
		expect(
			view.getByRole( 'button', { name: 'Page settings' } )
		).toHaveFocus()
	);
	expect( view.getByRole( 'button', { name: level.after } ) ).toBeEnabled();
} );

test( 'saves auto-markdowns with help reflecting the lowest edited level', async () => {
	// Arrange.
	vi.stubGlobal(
		'matchMedia',
		vi.fn( () => ( {
			matches: true,
			addListener: vi.fn(),
			removeListener: vi.fn(),
		} ) )
	);
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValueOnce( new Response( JSON.stringify( page() ) ) )
		.mockResolvedValueOnce( {
			outletpro_auto_markdown: true,
			outletpro_markdown_levels: [ 40, 70 ],
		} );
	const { registry, wrapper } = createEditorRegistry( {
		outletpro_markdown_levels: [ 70, 30 ],
	} );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	await view.findByRole( 'button', { name: 'outlet' } );
	fireEvent.click( view.getByRole( 'button', { name: 'Markdown Levels' } ) );
	const toggle = view.getByRole( 'checkbox', {
		name: 'Automatically markdown new outlet products.',
	} );
	expect( toggle ).not.toBeChecked();
	expect( toggle ).toHaveAccessibleDescription(
		'Applies a sale price of 30% off the regular price when outlet products are created.'
	);
	// Act.
	fireEvent.click( toggle );
	fireEvent.click( view.getByRole( 'button', { name: '30% off' } ) );
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Percentage' } ), {
		target: { value: '40' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect( toggle ).toBeChecked();
	expect( toggle ).toHaveAccessibleDescription(
		'Applies a sale price of 40% off the regular price when outlet products are created.'
	);
	// Act.
	fireEvent.click(
		within(
			view.getByRole( 'toolbar', { name: 'Page actions' } )
		).getByRole( 'button', { name: 'Save' } )
	);
	fireEvent.click(
		within(
			view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
		).getByRole( 'button', { name: 'Save' } )
	);
	// Assert.
	await waitFor( () =>
		expect(
			registry.select( coreStore ).getEntityRecord( 'root', 'site' )
		).toMatchObject( { outletpro_auto_markdown: true } )
	);
} );
