/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { fireEvent, render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import MarkdownControl from '../MarkdownControl';

function renderControl(
	changes: Partial< Parameters< typeof MarkdownControl >[ 0 ] > = {}
) {
	const props = {
		sale: '',
		regular: '10',
		markdownLevels: [ 30, 50, 70 ],
		precision: 2,
		onClose: vi.fn(),
		...changes,
	};
	const change = vi.fn();
	const view = render( <MarkdownControl { ...props } onChange={ change } /> );
	return {
		...view,
		change,
		setSale: ( sale: string ) =>
			view.rerender(
				<MarkdownControl
					{ ...props }
					sale={ sale }
					onChange={ change }
				/>
			),
	};
}

test( 'offers equally spaced configured levels without a None label or a free price', () => {
	// Arrange.
	const levels = [ 70, 30, 100, 50, 30 ];
	const view = renderControl( { markdownLevels: levels } );
	const slider = view.getByRole( 'slider', { name: 'Markdown level' } );
	// Act.
	fireEvent.change( slider, { target: { value: '3' } } );
	// Assert.
	expect( view.change ).toHaveBeenCalledExactlyOnceWith( '3.00' );
	expect( slider ).toHaveAttribute( 'min', '0' );
	expect( slider ).toHaveAttribute( 'max', '3' );
	expect( slider ).toHaveAttribute( 'step', '1' );
	expect( slider ).toHaveAttribute( 'aria-valuetext', '70% off' );
	expect( view.queryByText( 'None' ) ).not.toBeInTheDocument();
	expect( view.queryByText( '100%' ) ).not.toBeInTheDocument();
	expect( levels ).toEqual( [ 70, 30, 100, 50, 30 ] );
} );

test( 'calculates a selected markdown using the store precision', () => {
	// Arrange.
	const view = renderControl( { regular: '19.95', precision: 0 } );
	// Act.
	fireEvent.change( view.getByRole( 'slider' ), { target: { value: '1' } } );
	// Assert.
	expect( view.change ).toHaveBeenCalledExactlyOnceWith( '14' );
} );

test( 'matches numeric prices and retains the chosen level when prices round to the same amount', () => {
	// Arrange.
	const view = renderControl( {
		regular: '0.10',
		sale: '0.060',
		markdownLevels: [ 31, 32 ],
	} );
	const slider = view.getByRole( 'slider' );
	expect( slider ).toHaveValue( '1' );
	// Act.
	fireEvent.change( slider, { target: { value: '2' } } );
	// Assert.
	expect( slider ).toHaveValue( '2' );
	expect( slider ).toHaveAttribute( 'aria-valuetext', '32% off' );
	expect( view.queryByText( 'Other' ) ).not.toBeInTheDocument();
	expect( view.change ).not.toHaveBeenCalled();
} );

test( 'selects the preview and keeps Other available to restore the original custom price', () => {
	// Arrange.
	const view = renderControl( { sale: '8.00', previewSale: '7.00' } );
	const slider = view.getByRole( 'slider' );
	expect( slider ).toHaveValue( '2' );
	expect( slider ).toHaveAttribute( 'aria-valuetext', '30% off' );
	expect( view.change ).not.toHaveBeenCalled();
	// Act.
	fireEvent.change( slider, { target: { value: '3' } } );
	view.setSale( '5.00' );
	fireEvent.change( slider, { target: { value: '1' } } );
	// Assert.
	expect( view.change.mock.calls ).toEqual( [ [ '5.00' ], [ '8.00' ] ] );
	expect( slider ).toHaveAttribute( 'aria-valuetext', 'Other' );
	expect( view.getByText( 'Other' ) ).toBeInTheDocument();
} );

test.each( [
	{ markdownLevels: [], sale: '', label: 'None' },
	{ markdownLevels: [], sale: '6.25', label: 'Other' },
	{ disabled: true, sale: '7', label: '30% off' },
	{ regular: '0.01', sale: '', label: 'None' },
] )(
	'disables unavailable markdown selection for %j',
	( { label, ...props } ) => {
		// Act.
		const view = renderControl( props );
		// Assert.
		expect( view.getByRole( 'slider' ) ).toBeDisabled();
		expect( view.getByRole( 'slider' ) ).toHaveAttribute(
			'aria-valuetext',
			label
		);
		expect( view.change ).not.toHaveBeenCalled();
	}
);

test.each( [
	[ '0', '4' ],
	[ '10', '1' ],
	[ '1.001', '4' ],
] )(
	'does not apply an invalid existing Other price of %s',
	( sale, index ) => {
		// Arrange.
		const view = renderControl( { sale } );
		const slider = view.getByRole( 'slider' );
		fireEvent.change( slider, {
			target: { value: sale === '10' ? '2' : '1' },
		} );
		view.setSale( '7.00' );
		// Act.
		fireEvent.change( slider, { target: { value: index } } );
		// Assert.
		expect( view.change ).toHaveBeenCalledExactlyOnceWith( '7.00' );
		expect( slider ).toHaveAttribute( 'aria-valuetext', '30% off' );
	}
);
