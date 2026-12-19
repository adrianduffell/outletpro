/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, fireEvent, render, waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { expect, test, vi } from 'vitest';
import { MarkdownLevels } from '../level-panels';
import useSettings from '../../use-settings';
import { createSettingsRegistry } from '../../use-settings/test-utils';
import type { MarkdownLadder } from '../../use-settings/markdown-ladder';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

function SchedulePanel() {
	const settings = useSettings();
	return (
		<MarkdownLevels
			levels={ settings.markdownLevels ?? null }
			onChange={ settings.setMarkdownLevels }
			markdownLadder={ settings.markdownLadder }
			onMarkdownLadderChange={ settings.setMarkdownLadder }
			error=""
			disabled={ false }
		/>
	);
}

function renderSchedule( ladder: MarkdownLadder = [] ) {
	const { registry, wrapper } = createSettingsRegistry( {
		outletpro_markdown_levels: [ 30, 50, 70 ],
		outletpro_automarkdown_ladder: ladder,
	} );
	const view = render( <SchedulePanel />, { wrapper } );
	fireEvent.click( view.getByRole( 'button', { name: 'Markdown Levels' } ) );
	return { ...view, registry };
}

function openLevel( view: ReturnType< typeof renderSchedule >, level: number ) {
	fireEvent.click(
		view.getByRole( 'button', {
			name: new RegExp( `^${ level }% off(?: • Day \\d+)?$` ),
		} )
	);
	return view.getByRole( 'dialog', { name: 'Markdown level' } );
}

test.each( [ 'add', 'edit' ] )( 'starts unscheduled in %s mode', ( mode ) => {
	// Arrange.
	const view = renderSchedule();
	// Act.
	if ( mode === 'add' ) {
		fireEvent.click(
			view.getByRole( 'button', { name: 'Add markdown level' } )
		);
	} else {
		openLevel( view, 30 );
	}
	// Assert.
	expect(
		view.getByRole( 'checkbox', {
			name: 'Schedule',
		} )
	).not.toBeChecked();
	expect( view.getByRole( 'spinbutton', { name: 'Day' } ) ).toBeDisabled();
	expect( view.getByRole( 'spinbutton', { name: 'Day' } ) ).toHaveValue(
		null
	);
} );

test( 'turning Schedule off removes only its ladder entry', () => {
	// Arrange.
	const view = renderSchedule( [
		[ 1, 30 ],
		[ 45, 70 ],
	] );
	openLevel( view, 30 );
	const toggle = view.getByRole( 'checkbox', {
		name: 'Schedule',
	} );
	expect( toggle ).toBeChecked();
	expect( view.getByRole( 'spinbutton', { name: 'Day' } ) ).toHaveValue( 1 );
	// Act.
	fireEvent.click( toggle );
	// Assert.
	expect( view.getByRole( 'spinbutton', { name: 'Day' } ) ).toBeDisabled();
	expect( view.getByRole( 'spinbutton', { name: 'Day' } ) ).toHaveValue(
		null
	);
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toBeUndefined();
	// Act.
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect( view.getByRole( 'button', { name: '30% off' } ) ).toHaveFocus();
	expect(
		view.registry
			.select( coreStore )
			.getEditedEntityRecord( 'root', 'site' )
	).toMatchObject( {
		outletpro_markdown_levels: [ 30, 50, 70 ],
		outletpro_automarkdown_ladder: [ [ 45, 70 ] ],
	} );
} );

test.each( [ '', '0', '101', '1.5', '50' ] )(
	'disables Schedule with invalid percentage "%s"',
	( percentage ) => {
		// Arrange.
		const view = renderSchedule( [
			[ 1, 30 ],
			[ 45, 70 ],
		] );
		openLevel( view, 30 );
		fireEvent.change(
			view.getByRole( 'spinbutton', { name: 'Percentage' } ),
			{
				target: { value: percentage },
			}
		);
		// Act.
		fireEvent.click(
			view.getByRole( 'checkbox', {
				name: 'Schedule',
			} )
		);
		fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
		// Assert.
		expect(
			view.registry
				.select( coreStore )
				.getEditedEntityRecord( 'root', 'site' )
		).toMatchObject( {
			outletpro_markdown_levels: [ 30, 50, 70 ],
			outletpro_automarkdown_ladder: [ [ 45, 70 ] ],
		} );
	}
);

test.each( [
	{ percentage: '', retained: 30 },
	{ percentage: '50', retained: 40 },
] )(
	'unschedules the retained percentage after invalid percentage "$percentage"',
	( { percentage, retained } ) => {
		// Arrange.
		const view = renderSchedule( [ [ 1, 30 ] ] );
		openLevel( view, 30 );
		const input = view.getByRole( 'spinbutton', { name: 'Percentage' } );
		fireEvent.change( input, { target: { value: '40' } } );
		fireEvent.change( input, { target: { value: percentage } } );
		// Act.
		fireEvent.click(
			view.getByRole( 'checkbox', {
				name: 'Schedule',
			} )
		);
		fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
		// Assert.
		expect(
			view.registry
				.select( coreStore )
				.getEditedEntityRecord( 'root', 'site' )
		).toMatchObject( {
			outletpro_markdown_levels: [ retained, 50, 70 ],
			outletpro_automarkdown_ladder: [],
		} );
	}
);

test( 're-enabling Schedule starts with an empty day', () => {
	// Arrange.
	const view = renderSchedule( [ [ 15, 30 ] ] );
	openLevel( view, 30 );
	const toggle = view.getByRole( 'checkbox', {
		name: 'Schedule',
	} );
	fireEvent.click( toggle );
	// Act.
	fireEvent.click( toggle );
	// Assert.
	expect( toggle ).toBeChecked();
	expect( view.getByRole( 'spinbutton', { name: 'Day' } ) ).toBeEnabled();
	expect( view.getByRole( 'spinbutton', { name: 'Day' } ) ).toHaveValue(
		null
	);
	// Act.
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	openLevel( view, 30 );
	// Assert.
	expect(
		view.getByRole( 'checkbox', {
			name: 'Schedule',
		} )
	).not.toBeChecked();
	expect( view.getByRole( 'spinbutton', { name: 'Day' } ) ).toBeDisabled();
} );

test.each( [ 'Close', 'Escape', 'Enter', 'focus outside' ] )(
	'closing an empty day with %s disables Schedule',
	async ( action ) => {
		// Arrange.
		const view = renderSchedule( [ [ 15, 30 ] ] );
		openLevel( view, 30 );
		await waitFor( () =>
			expect(
				view.getByRole( 'spinbutton', { name: 'Percentage' } )
			).toHaveFocus()
		);
		const day = view.getByRole( 'spinbutton', { name: 'Day' } );
		fireEvent.change( day, { target: { value: '' } } );
		// Act.
		if ( action === 'Close' ) {
			fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
		} else if ( action === 'Escape' ) {
			fireEvent.keyDown( day, { key: 'Escape', keyCode: 27 } );
		} else if ( action === 'Enter' ) {
			// jsdom does not submit a form when Enter is pressed.
			fireEvent.submit( day );
		} else {
			act( () =>
				view
					.getByRole( 'button', { name: 'Add markdown level' } )
					.focus()
			);
		}
		await waitFor( () =>
			expect( view.queryByRole( 'dialog' ) ).not.toBeInTheDocument()
		);
		openLevel( view, 30 );
		// Assert.
		expect(
			view.getByRole( 'checkbox', {
				name: 'Schedule',
			} )
		).not.toBeChecked();
		expect(
			view.getByRole( 'spinbutton', { name: 'Day' } )
		).toBeDisabled();
		expect(
			view.registry
				.select( coreStore )
				.getEditedEntityRecord( 'root', 'site' )
		).toMatchObject( { outletpro_automarkdown_ladder: [] } );
	}
);

test( 'turning Schedule off clears an invalid day', () => {
	// Arrange.
	const view = renderSchedule( [ [ 15, 30 ] ] );
	openLevel( view, 30 );
	const day = view.getByRole( 'spinbutton', { name: 'Day' } );
	fireEvent.change( day, { target: { value: '1000' } } );
	// Act.
	fireEvent.click(
		view.getByRole( 'checkbox', {
			name: 'Schedule',
		} )
	);
	// Assert.
	expect( day ).toHaveValue( null );
	expect( day ).toHaveAttribute( 'aria-invalid', 'false' );
	expect( day ).toHaveAccessibleDescription( 'in outlet.' );
	// Act.
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect(
		view.registry
			.select( coreStore )
			.getEditedEntityRecord( 'root', 'site' )
	).toMatchObject( { outletpro_automarkdown_ladder: [] } );
} );

test( 'adding with an enabled empty schedule creates an unscheduled level', () => {
	// Arrange.
	const view = renderSchedule( [ [ 15, 30 ] ] );
	fireEvent.click(
		view.getByRole( 'button', { name: 'Add markdown level' } )
	);
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Percentage' } ), {
		target: { value: '40' },
	} );
	fireEvent.click(
		view.getByRole( 'checkbox', {
			name: 'Schedule',
		} )
	);
	// Act.
	fireEvent.click( view.getByRole( 'button', { name: 'Add' } ) );
	// Assert.
	expect( view.getByRole( 'button', { name: '40% off' } ) ).toBeVisible();
	expect(
		view.registry
			.select( coreStore )
			.getEditedEntityRecord( 'root', 'site' )
	).toMatchObject( {
		outletpro_markdown_levels: [ 30, 40, 50, 70 ],
		outletpro_automarkdown_ladder: [ [ 15, 30 ] ],
	} );
} );

test( 'restores the original percentage when a cleared popover unmounts', () => {
	// Arrange.
	const view = renderSchedule( [ [ 1, 30 ] ] );
	openLevel( view, 30 );
	const input = view.getByRole( 'spinbutton', { name: 'Percentage' } );
	fireEvent.change( input, { target: { value: '3' } } );
	fireEvent.change( input, { target: { value: '' } } );
	// Act.
	view.unmount();
	// Assert.
	expect(
		view.registry
			.select( coreStore )
			.getEditedEntityRecord( 'root', 'site' )
	).toMatchObject( {
		outletpro_markdown_levels: [ 30, 50, 70 ],
		outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
	} );
} );

test( 'preserves schedule edits when clearing the percentage', () => {
	// Arrange.
	const view = renderSchedule( [ [ 1, 30 ] ] );
	openLevel( view, 30 );
	const input = view.getByRole( 'spinbutton', { name: 'Percentage' } );
	fireEvent.change( input, { target: { value: '3' } } );
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Day' } ), {
		target: { value: '15' },
	} );
	// Act.
	fireEvent.change( input, { target: { value: '' } } );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect(
		view.registry
			.select( coreStore )
			.getEditedEntityRecord( 'root', 'site' )
	).toMatchObject( {
		outletpro_markdown_levels: [ 30, 50, 70 ],
		outletpro_automarkdown_ladder: [ [ 15, 30 ] ],
	} );
} );

test( 'clearing an unedited percentage leaves settings unchanged', () => {
	// Arrange.
	const view = renderSchedule( [ [ 15, 40 ] ] );
	openLevel( view, 30 );
	// Act.
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Percentage' } ), {
		target: { value: '' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toBeUndefined();
} );

test( 'preserves same-day priority after reverting an edit', () => {
	// Arrange.
	const ladder: MarkdownLadder = [
		[ 1, 30 ],
		[ 1, 70 ],
	];
	const view = renderSchedule( ladder );
	openLevel( view, 30 );
	const percentage = view.getByRole( 'spinbutton', { name: 'Percentage' } );
	// Act.
	fireEvent.change( percentage, { target: { value: '40' } } );
	fireEvent.change( percentage, { target: { value: '30' } } );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect(
		view.registry
			.select( coreStore )
			.getEditedEntityRecord( 'root', 'site' )
	).toMatchObject( { outletpro_automarkdown_ladder: ladder } );
} );

test( 'incomplete numeric input preserves the scheduled day', () => {
	// Arrange.
	const view = renderSchedule( [ [ 1, 30 ] ] );
	openLevel( view, 30 );
	const day = view.getByRole( 'spinbutton', { name: 'Day' } );
	// jsdom cannot represent a partially typed number.
	Object.defineProperty( day, 'validity', { value: { badInput: true } } );
	// Act.
	fireEvent.change( day, { target: { value: '' } } );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toBeUndefined();
} );

test( 'clearing a day unschedules its level', () => {
	// Arrange.
	const view = renderSchedule( [
		[ 1, 30 ],
		[ 45, 70 ],
	] );
	openLevel( view, 30 );
	// Act.
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Day' } ), {
		target: { value: '' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect( view.getByRole( 'button', { name: '30% off' } ) ).toBeVisible();
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toEqual( {
		outletpro_automarkdown_ladder: [ [ 45, 70 ] ],
	} );
} );

test.each( [ '0', '1.5', '1000' ] )( 'rejects invalid day %s', ( value ) => {
	// Arrange.
	const view = renderSchedule( [ [ 45, 70 ] ] );
	openLevel( view, 30 );
	fireEvent.click(
		view.getByRole( 'checkbox', {
			name: 'Schedule',
		} )
	);
	// Act.
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Day' } ), {
		target: { value },
	} );
	// Assert.
	expect( view.getByRole( 'spinbutton', { name: 'Day' } ) ).toHaveAttribute(
		'aria-invalid',
		'true'
	);
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toBeUndefined();
} );

test.each( [
	{ mode: 'add', percentage: 40 },
	{ mode: 'edit', percentage: 30 },
] )( 'allows $mode to reuse a scheduled day', ( { mode, percentage } ) => {
	// Arrange.
	const view = renderSchedule( [ [ 45, 70 ] ] );
	if ( mode === 'add' ) {
		fireEvent.click(
			view.getByRole( 'button', { name: 'Add markdown level' } )
		);
		fireEvent.change(
			view.getByRole( 'spinbutton', { name: 'Percentage' } ),
			{ target: { value: percentage.toString() } }
		);
	} else {
		openLevel( view, percentage );
	}
	fireEvent.click(
		view.getByRole( 'checkbox', {
			name: 'Schedule',
		} )
	);
	// Act.
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Day' } ), {
		target: { value: '45' },
	} );
	fireEvent.click(
		view.getByRole( 'button', {
			name: mode === 'add' ? 'Add' : 'Close',
		} )
	);
	// Assert.
	expect(
		view.getByRole( 'button', { name: `${ percentage }% off • Day 45` } )
	).toBeVisible();
	expect(
		view.registry
			.select( coreStore )
			.getEditedEntityRecord( 'root', 'site' )
	).toMatchObject( {
		outletpro_automarkdown_ladder: [
			[ 45, 70 ],
			[ 45, percentage ],
		],
	} );
} );

test.each( [ 1, 999 ] )( 'schedules a level on day %d', ( day ) => {
	// Arrange.
	const view = renderSchedule();
	openLevel( view, 30 );
	fireEvent.click(
		view.getByRole( 'checkbox', {
			name: 'Schedule',
		} )
	);
	// Act.
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Day' } ), {
		target: { value: day.toString() },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toEqual( { outletpro_automarkdown_ladder: [ [ day, 30 ] ] } );
	expect(
		view.getByRole( 'button', { name: `30% off • Day ${ day }` } )
	).toHaveFocus();
} );

test( 'leaves hidden entries stored until a markdown edit', () => {
	// Arrange.
	const view = renderSchedule( [ [ 15, 40 ] ] );
	// Act.
	openLevel( view, 30 );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect(
		view.queryByRole( 'button', { name: /^40% off/ } )
	).not.toBeInTheDocument();
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toBeUndefined();
	expect(
		view.registry.select( coreStore ).getEntityRecord( 'root', 'site' )
	).toMatchObject( {
		outletpro_automarkdown_ladder: [ [ 15, 40 ] ],
	} );
} );

test( 'allows a day reserved only by a hidden entry', () => {
	// Arrange.
	const view = renderSchedule( [
		[ 1, 30 ],
		[ 15, 40 ],
		[ 45, 70 ],
	] );
	openLevel( view, 50 );
	fireEvent.click(
		view.getByRole( 'checkbox', {
			name: 'Schedule',
		} )
	);
	// Act.
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Day' } ), {
		target: { value: '15' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect(
		view.getByRole( 'button', { name: '50% off • Day 15' } )
	).toBeVisible();
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toEqual( {
		outletpro_automarkdown_ladder: [
			[ 1, 30 ],
			[ 15, 50 ],
			[ 45, 70 ],
		],
	} );
} );

test( 'prunes hidden entries when another schedule changes', () => {
	// Arrange.
	const view = renderSchedule( [
		[ 1, 30 ],
		[ 15, 40 ],
		[ 45, 70 ],
	] );
	openLevel( view, 70 );
	// Act.
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Day' } ), {
		target: { value: '60' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toEqual( {
		outletpro_automarkdown_ladder: [
			[ 1, 30 ],
			[ 60, 70 ],
		],
	} );
} );

test.each( [ '', '20' ] )(
	'uses the entered day "%s" when adding a formerly hidden level',
	( day ) => {
		// Arrange.
		const view = renderSchedule( [
			[ 1, 30 ],
			[ 15, 40 ],
			[ 45, 70 ],
		] );
		fireEvent.click(
			view.getByRole( 'button', { name: 'Add markdown level' } )
		);
		fireEvent.change(
			view.getByRole( 'spinbutton', { name: 'Percentage' } ),
			{
				target: { value: '40' },
			}
		);
		fireEvent.click(
			view.getByRole( 'checkbox', {
				name: 'Schedule',
			} )
		);
		fireEvent.change( view.getByRole( 'spinbutton', { name: 'Day' } ), {
			target: { value: day },
		} );
		// Act.
		fireEvent.click( view.getByRole( 'button', { name: 'Add' } ) );
		// Assert.
		expect(
			view.getByRole( 'button', {
				name: day === '' ? '40% off' : '40% off • Day 20',
			} )
		).toBeVisible();
		expect(
			view.registry
				.select( coreStore )
				.getEntityRecordEdits( 'root', 'site' )
		).toEqual( {
			outletpro_markdown_levels: [ 30, 40, 50, 70 ],
			outletpro_automarkdown_ladder:
				day === ''
					? [
							[ 1, 30 ],
							[ 45, 70 ],
						]
					: [
							[ 1, 30 ],
							[ 20, 40 ],
							[ 45, 70 ],
						],
		} );
	}
);

test( 'keeps the edited schedule when renaming to a hidden percentage', () => {
	// Arrange.
	const view = renderSchedule( [
		[ 1, 30 ],
		[ 15, 40 ],
		[ 45, 70 ],
	] );
	openLevel( view, 30 );
	// Act.
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Percentage' } ), {
		target: { value: '40' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toEqual( {
		outletpro_markdown_levels: [ 40, 50, 70 ],
		outletpro_automarkdown_ladder: [
			[ 1, 40 ],
			[ 45, 70 ],
		],
	} );
} );

test( 'prunes hidden entries when removing a level', () => {
	// Arrange.
	const view = renderSchedule( [
		[ 1, 30 ],
		[ 15, 40 ],
		[ 45, 70 ],
	] );
	// Act.
	fireEvent.click( view.getAllByRole( 'button', { name: 'Options' } )[ 0 ] );
	fireEvent.click( view.getByRole( 'menuitem', { name: 'Remove 30% off' } ) );
	// Assert.
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toEqual( {
		outletpro_markdown_levels: [ 50, 70 ],
		outletpro_automarkdown_ladder: [ [ 45, 70 ] ],
	} );
} );

test( 'leaves hidden entries stored when saving unrelated settings', async () => {
	// Arrange.
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValue( {
			outletpro_markdown_levels: [ 30, 50, 70 ],
			outletpro_automarkdown_ladder: [ [ 15, 40 ] ],
			outletpro_message: 'Updated message',
		} );
	const view = renderSchedule( [ [ 15, 40 ] ] );
	act( () => {
		view.registry
			.dispatch( coreStore )
			.editEntityRecord( 'root', 'site', undefined, {
				outletpro_message: 'Updated message',
			} );
	} );
	// Act.
	await act( async () => {
		await view.registry
			.dispatch( coreStore )
			.saveEditedEntityRecord( 'root', 'site' );
	} );
	// Assert.
	expect( apiFetch ).toHaveBeenCalledWith(
		expect.objectContaining( {
			path: '/wp/v2/settings',
			method: 'POST',
			data: { outletpro_message: 'Updated message' },
		} )
	);
	expect(
		view.registry.select( coreStore ).getEntityRecord( 'root', 'site' )
	).toMatchObject( {
		outletpro_automarkdown_ladder: [ [ 15, 40 ] ],
	} );
} );

test( 'saves schedule edits without hidden entries', async () => {
	// Arrange.
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValue( {
			outletpro_markdown_levels: [ 30, 50, 70 ],
			outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
		} );
	const view = renderSchedule( [ [ 15, 40 ] ] );
	openLevel( view, 30 );
	fireEvent.click(
		view.getByRole( 'checkbox', {
			name: 'Schedule',
		} )
	);
	fireEvent.change( view.getByRole( 'spinbutton', { name: 'Day' } ), {
		target: { value: '1' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Act.
	await act( async () => {
		await view.registry
			.dispatch( coreStore )
			.saveEditedEntityRecord( 'root', 'site' );
	} );
	// Assert.
	expect( apiFetch ).toHaveBeenCalledWith(
		expect.objectContaining( {
			path: '/wp/v2/settings',
			method: 'POST',
			data: { outletpro_automarkdown_ladder: [ [ 1, 30 ] ] },
		} )
	);
	expect(
		view.registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toBeUndefined();
} );
