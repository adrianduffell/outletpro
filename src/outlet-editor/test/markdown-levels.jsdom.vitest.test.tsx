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
import { useState } from '@wordpress/element';
import { expect, test, vi } from 'vitest';
import { MarkdownLevels, PriceLevels } from '../level-panels';
import { currency } from '../test-utils';

test.each( [ '0', '30', '1250' ] )( 'validates price input %s', ( value ) => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const change = vi.fn();
	const view = render(
		<PriceLevels
			levels={ [ 30 ] }
			error=""
			disabled={ false }
			onChange={ change }
		/>
	);
	// Act.
	fireEvent.click( view.getByRole( 'button', { name: 'Price Levels' } ) );
	fireEvent.click( view.getByRole( 'button', { name: 'Add price level' } ) );
	const input = view.getByRole( 'spinbutton', { name: 'Price' } );
	fireEvent.change( input, { target: { value } } );
	fireEvent.click( view.getByRole( 'button', { name: 'Add' } ) );
	// Assert.
	expect( input ).not.toHaveAttribute( 'max' );
	expect( change.mock.calls ).toEqual(
		value === '1250' ? [ [ [ 30, 1250 ] ] ] : []
	);
} );

type LevelKind = 'markdown' | 'price';

function TestPanel( {
	initialLevels,
	kind,
}: {
	initialLevels: number[];
	kind: LevelKind;
} ) {
	const [ levels, setLevels ] = useState( initialLevels );
	const LevelPanel = kind === 'price' ? PriceLevels : MarkdownLevels;
	return (
		<>
			<LevelPanel
				levels={ levels }
				onChange={ setLevels }
				error=""
				disabled={ false }
			/>
			<output aria-label="Levels">{ JSON.stringify( levels ) }</output>
		</>
	);
}

function renderPanel( initialLevels: number[], kind: LevelKind = 'markdown' ) {
	vi.stubGlobal(
		'matchMedia',
		vi.fn( () => ( {
			matches: true,
			addListener: vi.fn(),
			removeListener: vi.fn(),
		} ) )
	);
	const view = render(
		<TestPanel initialLevels={ initialLevels } kind={ kind } />
	);
	fireEvent.click(
		view.getByRole( 'button', {
			name: kind === 'price' ? 'Price Levels' : 'Markdown Levels',
		} )
	);
	return view;
}

const clearCases: {
	kind: LevelKind;
	action: 'Close' | 'focus outside';
}[] = [
	{ kind: 'markdown', action: 'Close' },
	{ kind: 'price', action: 'Close' },
	{ kind: 'markdown', action: 'focus outside' },
];

test.each( clearCases )(
	'restores a cleared $kind amount after $action',
	async ( { kind, action } ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		const view = renderPanel( [ 30, 50 ], kind );
		const label = kind === 'price' ? 'Under £30' : '30% off';
		fireEvent.click( view.getByRole( 'button', { name: label } ) );
		const input = view.getByRole( 'spinbutton' );
		await waitFor( () => expect( input ).toHaveFocus() );
		fireEvent.change( input, { target: { value: '3' } } );
		fireEvent.change( input, { target: { value: '' } } );
		// Act.
		if ( action === 'Close' ) {
			fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
		} else {
			act( () =>
				view
					.getByRole( 'button', { name: `Add ${ kind } level` } )
					.focus()
			);
		}
		// Assert.
		await waitFor( () =>
			expect( view.queryByRole( 'dialog' ) ).not.toBeInTheDocument()
		);
		expect(
			view.getByRole( 'status', { name: 'Levels' } )
		).toHaveTextContent( '[30,50]' );
		const focused = view.getByRole( 'button', {
			name: action === 'focus outside' ? `Add ${ kind } level` : label,
		} );
		expect( focused ).toHaveFocus();
	}
);

test( 'preserves the last valid amount for incomplete numeric input', () => {
	// Arrange.
	const view = renderPanel( [ 30, 50 ] );
	fireEvent.click( view.getByRole( 'button', { name: '30% off' } ) );
	const input = view.getByRole( 'spinbutton' );
	fireEvent.change( input, { target: { value: '3' } } );
	// jsdom cannot represent a partially typed number.
	Object.defineProperty( input, 'validity', {
		value: { badInput: true },
	} );
	// Act.
	fireEvent.change( input, { target: { value: '' } } );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect( view.getByRole( 'status', { name: 'Levels' } ) ).toHaveTextContent(
		'[3,50]'
	);
} );

test( 'accepts a replacement amount after clearing', () => {
	// Arrange.
	const view = renderPanel( [ 30, 50 ] );
	fireEvent.click( view.getByRole( 'button', { name: '30% off' } ) );
	const input = view.getByRole( 'spinbutton' );
	fireEvent.change( input, { target: { value: '3' } } );
	fireEvent.change( input, { target: { value: '' } } );
	// Act.
	fireEvent.change( input, { target: { value: '45' } } );
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect( view.getByRole( 'status', { name: 'Levels' } ) ).toHaveTextContent(
		'[45,50]'
	);
} );

test( 'shows a load error without editable defaults', () => {
	// Arrange.
	const change = vi.fn();
	// Act.
	const view = render(
		<MarkdownLevels
			levels={ null }
			error="Settings access denied."
			onChange={ change }
			disabled={ false }
		/>
	);
	fireEvent.click( view.getByRole( 'button', { name: 'Markdown Levels' } ) );
	// Assert.
	expect(
		within( view.container ).getByText( 'Settings access denied.' )
	).toBeVisible();
	expect(
		view.queryByRole( 'button', { name: 'Add markdown level' } )
	).not.toBeInTheDocument();
	expect( change ).not.toHaveBeenCalled();
} );

test.each( [ '', '0', '101', '1.5', '30' ] )(
	'keeps invalid or duplicate input "%s" out of the controlled list',
	( value ) => {
		// Arrange.
		const view = renderPanel( [ 30, 50 ] );
		// Act.
		fireEvent.click(
			view.getByRole( 'button', { name: 'Add markdown level' } )
		);
		fireEvent.change(
			view.getByRole( 'spinbutton', { name: 'Percentage' } ),
			{ target: { value } }
		);
		// Assert.
		expect( view.getByRole( 'button', { name: 'Add' } ) ).toBeDisabled();
		expect(
			view.getByRole( 'status', { name: 'Levels' } )
		).toHaveTextContent( '[30,50]' );
	}
);

test( 'adds only on confirmation and removes every level through its options menu', () => {
	// Arrange.
	const view = renderPanel( [ 30, 50 ] );
	const add = view.getByRole( 'button', { name: 'Add markdown level' } );
	const edited = view.getByRole( 'button', { name: '30% off' } );
	// Act.
	fireEvent.click( edited );
	fireEvent.change( view.getByRole( 'spinbutton' ), {
		target: { value: '95' },
	} );
	fireEvent.keyDown( view.getByRole( 'spinbutton' ), {
		key: 'Escape',
		keyCode: 27,
	} );
	fireEvent.click( add );
	expect( view.getByRole( 'spinbutton' ) ).toHaveValue( null );
	fireEvent.change( view.getByRole( 'spinbutton' ), {
		target: { value: '30' },
	} );
	expect(
		view.queryByRole( 'button', { name: '30% off' } )
	).not.toBeInTheDocument();
	fireEvent.click( view.getByRole( 'button', { name: 'Cancel' } ) );
	expect( add ).toHaveFocus();
	fireEvent.click( add );
	expect( view.getByRole( 'spinbutton' ) ).toHaveValue( null );
	fireEvent.change( view.getByRole( 'spinbutton' ), {
		target: { value: '30' },
	} );
	fireEvent.click( view.getByRole( 'button', { name: 'Add' } ) );
	expect( view.getByRole( 'status', { name: 'Levels' } ) ).toHaveTextContent(
		'[30,50,95]'
	);
	for ( const level of [ 30, 50, 95 ] ) {
		fireEvent.click(
			view.getAllByRole( 'button', { name: 'Options' } )[ 0 ]
		);
		expect( view.getAllByRole( 'menuitem' ) ).toHaveLength( 1 );
		fireEvent.click(
			view.getByRole( 'menuitem', { name: `Remove ${ level }% off` } )
		);
	}
	// Assert.
	expect(
		view.queryByRole( 'button', { name: /^\d+% off$/ } )
	).not.toBeInTheDocument();
	expect( view.getByRole( 'status', { name: 'Levels' } ) ).toHaveTextContent(
		'[]'
	);
	expect( add ).toHaveFocus();
} );

test( 'keeps edits local until closing and restores focus after sorting', () => {
	// Arrange.
	const view = renderPanel( [ 30, 50, 70 ] );
	// Act.
	fireEvent.click( view.getByRole( 'button', { name: '30% off' } ) );
	expect( view.getByRole( 'spinbutton' ) ).toHaveValue( 30 );
	expect(
		view.getByRole( 'dialog', { name: 'Markdown level' } )
	).not.toHaveTextContent( '% off' );
	expect(
		within( view.getByRole( 'dialog' ) ).getAllByRole( 'button' )
	).toHaveLength( 1 );
	for ( const value of [ '90', '95' ] ) {
		fireEvent.change( view.getByRole( 'spinbutton' ), {
			target: { value },
		} );
		expect(
			view
				.getAllByRole( 'button', { name: /^\d+% off$/ } )
				.map( ( button ) => button.textContent )
		).toEqual( [ '30% off', '50% off', '70% off' ] );
		expect(
			view.getByRole( 'status', { name: 'Levels' } )
		).toHaveTextContent( '[30,50,70]' );
	}
	fireEvent.keyDown( view.getByRole( 'spinbutton' ), {
		key: 'Escape',
		keyCode: 27,
	} );
	expect( view.getByRole( 'status', { name: 'Levels' } ) ).toHaveTextContent(
		'[50,70,95]'
	);
	expect( view.getByRole( 'button', { name: '95% off' } ) ).toHaveFocus();
	fireEvent.click( view.getByRole( 'button', { name: '95% off' } ) );
	for ( const value of [ '20', '30' ] ) {
		fireEvent.change( view.getByRole( 'spinbutton' ), {
			target: { value },
		} );
	}
	expect( view.getByRole( 'status', { name: 'Levels' } ) ).toHaveTextContent(
		'[50,70,95]'
	);
	fireEvent.click( view.getByRole( 'button', { name: 'Close' } ) );
	// Assert.
	expect( view.getByRole( 'status', { name: 'Levels' } ) ).toHaveTextContent(
		'[30,50,70]'
	);
	expect( view.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
	expect( view.getByRole( 'button', { name: '30% off' } ) ).toHaveFocus();
} );

test( 'displays saved levels in numeric order without changing the supplied list', () => {
	// Arrange.
	const levels = [ 100, 50, 5 ];
	const change = vi.fn();
	// Act.
	const view = render(
		<MarkdownLevels
			levels={ levels }
			error=""
			onChange={ change }
			disabled={ false }
		/>
	);
	fireEvent.click( view.getByRole( 'button', { name: 'Markdown Levels' } ) );
	// Assert.
	expect(
		view
			.getAllByRole( 'button', { name: /^\d+% off$/ } )
			.map( ( button ) => button.textContent )
	).toEqual( [ '5% off', '50% off', '100% off' ] );
	expect( levels ).toEqual( [ 100, 50, 5 ] );
	expect( change ).not.toHaveBeenCalled();
} );

test.each( [ 'level', 'options' ] )(
	'keeps focus on the same logical row when closing onto another row’s %s button',
	async ( target ) => {
		// Arrange.
		const view = renderPanel( [ 30, 50, 70 ] );
		const edited = view.getByRole( 'button', { name: '30% off' } );
		fireEvent.click( edited );
		fireEvent.change( view.getByRole( 'spinbutton' ), {
			target: { value: '95' },
		} );
		await waitFor( () =>
			expect( view.getByRole( 'spinbutton' ) ).toHaveFocus()
		);
		const focused =
			target === 'level'
				? view.getByRole( 'button', { name: '50% off' } )
				: view.getAllByRole( 'button', { name: 'Options' } )[ 1 ];
		// Act.
		act( () => focused.focus() );
		await waitFor( () =>
			expect( view.queryByRole( 'dialog' ) ).not.toBeInTheDocument()
		);
		// Assert.
		expect( focused.closest( '.outletpro-markdown-level-row' ) ).toBe(
			view
				.getByRole( 'button', { name: '50% off' } )
				.closest( '.outletpro-markdown-level-row' )
		);
		expect( focused ).toHaveFocus();
		expect(
			view.getByRole( 'status', { name: 'Levels' } )
		).toHaveTextContent( '[50,70,95]' );
	}
);
