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

function page( status = 'draft' ) {
	return {
		id: 39,
		title: { raw: 'Outlet' },
		slug: 'outlet',
		status,
		link: '/outlet/',
	};
}

test.each( [
	{ status: 'draft', label: 'Publish', disabled: false },
	{ status: 'publish', label: 'Save', disabled: true },
	{ status: 'future', label: 'Publish', disabled: false },
	{ status: 'private', label: 'Publish', disabled: false },
	{ status: 'pending', label: 'Publish', disabled: false },
] )(
	'shows one primary action for a $status page',
	async ( { status, label, disabled } ) => {
		// Arrange.
		vi.mocked( apiFetch )
			.mockReset()
			.mockResolvedValueOnce(
				new Response( JSON.stringify( page( status ) ) )
			);
		const { wrapper } = createEditorRegistry( {
			outletpro_markdown_levels: [],
		} );

		// Act.
		const view = render(
			<OutletEditor config={ { pageId: 39, canPublish: true } } />,
			{ wrapper }
		);
		await view.findByRole( 'link', { name: 'View outlet' } );

		// Assert.
		const actions = within(
			view.getByRole( 'toolbar', { name: 'Page actions' } )
		).getAllByRole( 'button', { name: /^(Save|Publish)$/ } );
		expect( actions ).toHaveLength( 1 );
		expect( actions[ 0 ] ).toHaveClass( 'is-primary' );
		expect( actions[ 0 ] ).toHaveTextContent( label );
		expect( actions[ 0 ] ).toHaveProperty( 'disabled', disabled );
	}
);

test.each( [ 'loading', 'failed' ] )(
	'disables the action while the page is %s even with settings edits',
	async ( state ) => {
		// Arrange.
		vi.mocked( apiFetch ).mockReset();
		if ( state === 'failed' ) {
			vi.mocked( apiFetch ).mockRejectedValue(
				new Error( 'Page unavailable.' )
			);
		} else {
			vi.mocked( apiFetch ).mockReturnValue( new Promise( () => {} ) );
		}
		const { registry, wrapper } = createEditorRegistry( {
			outletpro_markdown_levels: [],
		} );
		registry
			.dispatch( coreStore )
			.editEntityRecord( 'root', 'site', undefined, {
				outletpro_markdown_levels: [ 40 ],
			} );

		// Act.
		const view = render(
			<OutletEditor config={ { pageId: 39, canPublish: true } } />,
			{ wrapper }
		);
		if ( state === 'failed' ) {
			await within( view.container ).findAllByText( 'Page unavailable.' );
		}

		// Assert.
		const actions = within(
			view.getByRole( 'toolbar', { name: 'Page actions' } )
		).getAllByRole( 'button', { name: /^(Save|Publish)$/ } );
		expect( actions ).toHaveLength( 1 );
		expect( actions[ 0 ] ).toBeDisabled();
	}
);

test( 'reviews and saves renamed page details through the pages REST API', async () => {
	// Arrange.
	vi.stubGlobal(
		'matchMedia',
		vi.fn( () => ( {
			matches: true,
			addListener: vi.fn(),
			removeListener: vi.fn(),
		} ) )
	);
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch )
		.mockResolvedValueOnce(
			new Response( JSON.stringify( page( 'publish' ) ) )
		)
		.mockResolvedValueOnce( {
			...page( 'publish' ),
			title: { raw: 'Clearance' },
			slug: 'sale',
			link: '/sale/',
		} );
	const { wrapper } = createEditorRegistry( {
		outletpro_markdown_levels: [],
	} );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	await view.findByRole( 'button', { name: 'outlet' } );

	// Act.
	fireEvent.click( view.getByRole( 'button', { name: 'Rename page' } ) );
	fireEvent.change( view.getByRole( 'textbox', { name: 'Name' } ), {
		target: { value: 'Clearance' },
	} );
	fireEvent.keyDown( view.getByRole( 'textbox', { name: 'Name' } ), {
		key: 'Escape',
		keyCode: 27,
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'outlet' } ) );
	fireEvent.change( view.getByRole( 'textbox', { name: 'Slug' } ), {
		target: { value: 'sale' },
	} );
	fireEvent.keyDown( view.getByRole( 'textbox', { name: 'Slug' } ), {
		key: 'Escape',
		keyCode: 27,
	} );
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
	await within( view.container ).findByText( 'Site updated.' );
	await view.findByRole( 'button', { name: 'sale' } );
	expect( apiFetch ).toHaveBeenLastCalledWith( {
		path: '/wp/v2/pages/39',
		method: 'PUT',
		data: { id: 39, title: 'Clearance', slug: 'sale' },
	} );
	expect( view.getByRole( 'link', { name: 'View outlet' } ) ).toHaveAttribute(
		'href',
		'/sale/'
	);
} );

test( 'publishes and unpublishes through the shared review flow', async () => {
	// Arrange.
	vi.stubGlobal(
		'matchMedia',
		vi.fn( () => ( {
			matches: true,
			addListener: vi.fn(),
			removeListener: vi.fn(),
		} ) )
	);
	vi.mocked( apiFetch ).mockReset();
	vi.mocked( apiFetch ).mockImplementation( async ( options ) => {
		if ( options.parse === false ) {
			return new Response( JSON.stringify( page() ) );
		}
		return page( options.data?.status === 'publish' ? 'publish' : 'draft' );
	} );
	const { wrapper } = createEditorRegistry( {
		outletpro_markdown_levels: [],
	} );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	const action = await view.findByRole( 'button', { name: 'Publish' } );
	expect( action ).toBeEnabled();

	// Act.
	fireEvent.click( action );
	fireEvent.click(
		within(
			view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
		).getByRole( 'button', { name: 'Save' } )
	);
	await view.findByText( 'Published', { exact: true } );
	expect( view.getByRole( 'button', { name: 'Save' } ) ).toBe( action );
	expect( action ).toBeDisabled();
	fireEvent.click( view.getByRole( 'button', { name: 'Published' } ) );
	fireEvent.click( view.getByRole( 'radio', { name: 'Draft' } ) );
	fireEvent.keyDown( view.getByRole( 'radio', { name: 'Draft' } ), {
		key: 'Escape',
		keyCode: 27,
	} );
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
	expect( await view.findByText( 'Draft', { exact: true } ) ).toBeVisible();
	expect( view.getByRole( 'button', { name: 'Publish' } ) ).toBe( action );
	expect( action ).toBeEnabled();
	expect( apiFetch ).toHaveBeenNthCalledWith( 2, {
		path: '/wp/v2/pages/39',
		method: 'PUT',
		data: {
			id: 39,
			status: 'publish',
			date: expect.any( String ),
		},
	} );
	expect( apiFetch ).toHaveBeenLastCalledWith( {
		path: '/wp/v2/pages/39',
		method: 'PUT',
		data: { id: 39, status: 'draft' },
	} );
} );

test.each( [
	{ status: 'future', label: 'Scheduled' },
	{ status: 'private', label: 'Private' },
	{ status: 'pending', label: 'Pending review' },
] )(
	'saves an explicit Draft selection for a $status page',
	async ( { status, label } ) => {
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
			.mockResolvedValueOnce(
				new Response( JSON.stringify( page( status ) ) )
			)
			.mockResolvedValueOnce( page() );
		const { registry, wrapper } = createEditorRegistry( {
			outletpro_markdown_levels: [],
		} );
		const view = render(
			<OutletEditor config={ { pageId: 39, canPublish: true } } />,
			{ wrapper }
		);
		const action = await view.findByRole( 'button', { name: 'Publish' } );

		// Act.
		fireEvent.click( view.getByRole( 'button', { name: label } ) );
		fireEvent.click( view.getByRole( 'radio', { name: 'Draft' } ) );
		fireEvent.keyDown( view.getByRole( 'radio', { name: 'Draft' } ), {
			key: 'Escape',
			keyCode: 27,
		} );

		// Assert.
		expect( action ).toHaveTextContent( 'Save' );
		expect(
			within(
				view.getByRole( 'toolbar', { name: 'Page actions' } )
			).getAllByRole( 'button', { name: /^(Save|Publish)$/ } )
		).toEqual( [ action ] );

		// Act.
		fireEvent.click( action );
		fireEvent.click(
			within(
				view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
			).getByRole( 'button', { name: 'Cancel' } )
		);

		// Assert.
		await waitFor( () => expect( action ).toHaveFocus() );
		expect(
			registry
				.select( coreStore )
				.getEntityRecord( 'postType', 'page', 39 )
		).toMatchObject( { status } );
		expect(
			registry
				.select( coreStore )
				.getEntityRecordEdits( 'postType', 'page', 39 )
		).toEqual( { status: 'draft' } );
		expect( apiFetch ).toHaveBeenCalledTimes( 1 );

		// Act.
		fireEvent.click( action );
		fireEvent.click(
			within(
				view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
			).getByRole( 'button', { name: 'Save' } )
		);
		await within( view.container ).findByText( 'Site updated.' );

		// Assert.
		expect( apiFetch ).toHaveBeenLastCalledWith( {
			path: '/wp/v2/pages/39',
			method: 'PUT',
			data: { id: 39, status: 'draft' },
		} );
		expect( action ).toHaveTextContent( 'Publish' );
		expect(
			registry
				.select( coreStore )
				.getEntityRecord( 'postType', 'page', 39 )
		).toMatchObject( { status: 'draft' } );
	}
);

test.each( [ 'draft', 'publish' ] )(
	'only saves a %s page without publishing permission',
	async ( status ) => {
		// Arrange.
		vi.stubGlobal(
			'matchMedia',
			vi.fn( () => ( {
				matches: true,
				addListener: vi.fn(),
				removeListener: vi.fn(),
			} ) )
		);
		vi.mocked( apiFetch ).mockReset();
		vi.mocked( apiFetch ).mockResolvedValueOnce(
			new Response( JSON.stringify( page( status ) ) )
		);
		const { registry, wrapper } = createEditorRegistry( {
			outletpro_markdown_levels: [],
		} );

		// Act.
		const view = render(
			<OutletEditor config={ { pageId: 39, canPublish: false } } />,
			{ wrapper }
		);
		await view.findByRole( 'button', { name: 'outlet' } );

		// Assert.
		expect(
			within(
				view.getByRole( 'toolbar', { name: 'Page actions' } )
			).getAllByRole( 'button', { name: /^(Save|Publish)$/ } )
		).toHaveLength( 1 );
		expect( view.getByRole( 'button', { name: 'Save' } ) ).toBeDisabled();
		expect(
			view.queryByRole( 'button', { name: 'Publish' } )
		).not.toBeInTheDocument();
		expect(
			view.queryByRole( 'button', { name: 'Published' } )
		).not.toBeInTheDocument();
		act( () => {
			registry
				.dispatch( coreStore )
				.editEntityRecord( 'root', 'site', undefined, {
					outletpro_markdown_levels: [ 40 ],
				} );
		} );
		expect( view.getByRole( 'button', { name: 'Save' } ) ).toBeEnabled();
		fireEvent.click( view.getByRole( 'button', { name: 'Save' } ) );
		expect(
			registry
				.select( coreStore )
				.getEditedEntityRecord( 'postType', 'page', 39 )
		).toMatchObject( { status } );
	}
);

test( 'keeps the selected status when cancelling save review', async () => {
	// Arrange.
	vi.stubGlobal(
		'matchMedia',
		vi.fn( () => ( {
			matches: true,
			addListener: vi.fn(),
			removeListener: vi.fn(),
		} ) )
	);
	const scheduled = { ...page( 'future' ), date: '2030-01-01T12:00:00' };
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValueOnce( new Response( JSON.stringify( scheduled ) ) );
	const { registry, wrapper } = createEditorRegistry( {
		outletpro_markdown_levels: [],
	} );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	fireEvent.click( await view.findByRole( 'button', { name: 'Scheduled' } ) );
	const current = view.getByRole( 'radio', { name: 'Scheduled' } );
	expect( current ).toBeChecked();
	expect( current ).toBeDisabled();
	fireEvent.click( view.getByRole( 'radio', { name: 'Published' } ) );
	fireEvent.keyDown( view.getByRole( 'radio', { name: 'Published' } ), {
		key: 'Escape',
		keyCode: 27,
	} );
	// Act.
	fireEvent.click(
		within(
			view.getByRole( 'toolbar', { name: 'Page actions' } )
		).getByRole( 'button', { name: 'Publish' } )
	);
	fireEvent.click(
		within(
			view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
		).getByRole( 'button', { name: 'Cancel' } )
	);
	// Assert.
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits( 'postType', 'page', 39 )
	).toEqual( { status: 'publish' } );
	expect(
		registry
			.select( coreStore )
			.getEditedEntityRecord( 'postType', 'page', 39 )
	).toMatchObject( { date: scheduled.date } );
	expect( apiFetch ).toHaveBeenCalledTimes( 1 );
} );
test.each( [ 'draft', 'publish' ] )(
	'cancels review without discarding drafts for a %s page',
	async ( status ) => {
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
			.mockResolvedValueOnce(
				new Response( JSON.stringify( page( status ) ) )
			);
		const { registry, wrapper } = createEditorRegistry( {
			outletpro_markdown_levels: [ 30 ],
		} );
		const view = render(
			<OutletEditor config={ { pageId: 39, canPublish: true } } />,
			{ wrapper }
		);
		fireEvent.click(
			await view.findByRole( 'button', { name: 'outlet' } )
		);
		fireEvent.change( view.getByRole( 'textbox', { name: 'Slug' } ), {
			target: { value: 'sale' },
		} );
		fireEvent.keyDown( view.getByRole( 'textbox', { name: 'Slug' } ), {
			key: 'Escape',
			keyCode: 27,
		} );
		act( () => {
			registry
				.dispatch( coreStore )
				.editEntityRecord( 'root', 'site', undefined, {
					outletpro_markdown_levels: [ 40 ],
				} );
		} );
		// Act.
		if ( status === 'publish' ) {
			fireEvent.click(
				view.getByRole( 'button', { name: 'Published' } )
			);
			fireEvent.click( view.getByRole( 'radio', { name: 'Draft' } ) );
			fireEvent.keyDown( view.getByRole( 'radio', { name: 'Draft' } ), {
				key: 'Escape',
				keyCode: 27,
			} );
		}
		const action = view.getByRole( 'button', {
			name: status === 'publish' ? 'Save' : 'Publish',
		} );
		fireEvent.click( action );
		fireEvent.click(
			within(
				view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
			).getByRole( 'button', { name: 'Cancel' } )
		);
		await waitFor( () => expect( action ).toHaveFocus() );
		fireEvent.click(
			view.getByRole( 'button', { name: 'Markdown Levels' } )
		);
		// Assert.
		expect(
			registry
				.select( coreStore )
				.getEntityRecordEdits( 'postType', 'page', 39 )
		).toEqual(
			status === 'publish'
				? { slug: 'sale', status: 'draft' }
				: { slug: 'sale' }
		);
		expect(
			view.getByRole( 'button', { name: 'sale' } )
		).toHaveTextContent( 'sale' );
		expect( view.getByRole( 'button', { name: '40% off' } ) ).toBeVisible();
		expect( apiFetch ).toHaveBeenCalledTimes( 1 );
	}
);

test( 'excludes publishing without discarding other page edits', async () => {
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
		.mockResolvedValueOnce( { outletpro_markdown_levels: [] } );
	const { registry, wrapper } = createEditorRegistry( {
		outletpro_markdown_levels: [ 30 ],
	} );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	fireEvent.click( await view.findByRole( 'button', { name: 'outlet' } ) );
	fireEvent.change( view.getByRole( 'textbox', { name: 'Slug' } ), {
		target: { value: 'sale' },
	} );
	fireEvent.keyDown( view.getByRole( 'textbox', { name: 'Slug' } ), {
		key: 'Escape',
		keyCode: 27,
	} );
	act( () => {
		registry
			.dispatch( coreStore )
			.editEntityRecord( 'root', 'site', undefined, {
				outletpro_markdown_levels: [],
			} );
	} );
	// Act.
	fireEvent.click( view.getByRole( 'button', { name: 'Draft' } ) );
	fireEvent.click( view.getByRole( 'radio', { name: 'Published' } ) );
	fireEvent.keyDown( view.getByRole( 'radio', { name: 'Published' } ), {
		key: 'Escape',
		keyCode: 27,
	} );
	fireEvent.click(
		within(
			view.getByRole( 'toolbar', { name: 'Page actions' } )
		).getByRole( 'button', { name: 'Publish' } )
	);
	const review = within(
		view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
	);
	fireEvent.click( review.getByRole( 'checkbox', { name: 'Outlet' } ) );
	fireEvent.click( review.getByRole( 'button', { name: 'Save' } ) );
	await within( view.container ).findByText( 'Site updated.' );
	// Assert.
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits( 'postType', 'page', 39 )
	).toEqual( { slug: 'sale', status: 'publish' } );
	expect( apiFetch ).toHaveBeenCalledTimes( 2 );
	expect( apiFetch ).toHaveBeenLastCalledWith( {
		path: '/wp/v2/settings',
		method: 'POST',
		data: { outletpro_markdown_levels: [] },
	} );
} );

test( 'saves selected settings without publishing a draft page', async () => {
	// Arrange.
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValueOnce( new Response( JSON.stringify( page() ) ) )
		.mockResolvedValueOnce( { outletpro_markdown_levels: [ 40 ] } );
	const { registry, wrapper } = createEditorRegistry( {
		outletpro_markdown_levels: [],
	} );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	const action = await view.findByRole( 'button', { name: 'Publish' } );
	act( () => {
		registry
			.dispatch( coreStore )
			.editEntityRecord( 'root', 'site', undefined, {
				outletpro_markdown_levels: [ 40 ],
			} );
	} );

	// Act.
	fireEvent.click( action );
	const review = within(
		view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
	);
	fireEvent.click( review.getByRole( 'checkbox', { name: 'Outlet' } ) );
	fireEvent.click( review.getByRole( 'button', { name: 'Save' } ) );
	await within( view.container ).findByText( 'Site updated.' );

	// Assert.
	expect(
		registry.select( coreStore ).getEntityRecord( 'postType', 'page', 39 )
	).toMatchObject( { status: 'draft' } );
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits( 'postType', 'page', 39 )
	).toEqual( {} );
	expect( action ).toHaveTextContent( 'Publish' );
	expect( apiFetch ).toHaveBeenCalledTimes( 2 );
	expect( apiFetch ).toHaveBeenLastCalledWith( {
		path: '/wp/v2/settings',
		method: 'POST',
		data: { outletpro_markdown_levels: [ 40 ] },
	} );
} );

test( 'retains Publish and page edits after publication fails', async () => {
	// Arrange.
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValueOnce( new Response( JSON.stringify( page() ) ) )
		.mockRejectedValueOnce( { message: 'Publication failed.' } );
	const { registry, wrapper } = createEditorRegistry( {
		outletpro_markdown_levels: [],
	} );
	const view = render(
		<OutletEditor config={ { pageId: 39, canPublish: true } } />,
		{ wrapper }
	);
	const action = await view.findByRole( 'button', { name: 'Publish' } );
	act( () => {
		registry
			.dispatch( coreStore )
			.editEntityRecord( 'postType', 'page', 39, {
				slug: 'sale',
			} );
	} );

	// Act.
	fireEvent.click( action );
	const review = within(
		view.getByRole( 'dialog', { name: 'Are you ready to save?' } )
	);
	fireEvent.click( review.getByRole( 'button', { name: 'Save' } ) );
	await within( view.container ).findByText( 'Publication failed.' );

	// Assert.
	expect( action ).toHaveTextContent( 'Publish' );
	await waitFor( () => expect( action ).toBeEnabled() );
	expect(
		registry.select( coreStore ).getEntityRecord( 'postType', 'page', 39 )
	).toMatchObject( { status: 'draft' } );
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits( 'postType', 'page', 39 )
	).toMatchObject( { slug: 'sale', status: 'publish' } );
} );
