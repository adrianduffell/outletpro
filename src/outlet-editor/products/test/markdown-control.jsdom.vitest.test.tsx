/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { fireEvent, render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import MarkdownControl from '../MarkdownControl';

test( 'uses controlled semantic levels and keeps Other read-only', () => {
	// Arrange.
	const options = [
		{ level: 0, price: '' },
		{ level: 30, price: '7.00' },
		{ level: null, price: '4.99' },
	];
	const onSelect = vi.fn();
	const props = { options, onSelect, onClose: vi.fn() };
	const view = render( <MarkdownControl { ...props } selectedLevel={ 0 } /> );
	const slider = view.getByRole( 'slider' );
	// Act.
	fireEvent.change( slider, { target: { value: '1' } } );
	// Assert.
	expect( onSelect ).toHaveBeenCalledExactlyOnceWith( 30 );
	expect( slider ).toHaveValue( '0' );
	view.rerender( <MarkdownControl { ...props } selectedLevel={ 30 } /> );
	expect( slider ).toHaveValue( '1' );
	fireEvent.change( slider, { target: { value: '2' } } );
	expect( onSelect ).toHaveBeenCalledOnce();
} );
