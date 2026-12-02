/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, renderHook } from '@testing-library/react';
import { store as coreStore } from '@wordpress/core-data';
import { expect, test, vi } from 'vitest';
import useSettings from '..';
import { createSettingsRegistry } from '../test-utils';

test.each( [
	{ value: 'yes', enabled: true },
	{ value: 'no', enabled: false },
] )( 'reads auto-markdown $value as $enabled', ( { value, enabled } ) => {
	// Arrange.
	const { wrapper } = createSettingsRegistry( {
		outletpro_auto_markdown: value,
	} );

	// Act.
	const { result } = renderHook( useSettings, { wrapper } );

	// Assert.
	expect( result.current.autoMarkdown ).toBe( enabled );
} );

test.each( [ { value: undefined }, { value: null } ] )(
	'normalizes absent auto-markdown $value',
	( { value } ) => {
		// Arrange.
		const { wrapper } = createSettingsRegistry( {
			outletpro_auto_markdown: value,
		} );

		// Act.
		const { result } = renderHook( useSettings, { wrapper } );

		// Assert.
		expect( result.current.autoMarkdown ).toBeUndefined();
	}
);

test.each( [
	{ original: 'no', enabled: true, expected: 'yes' },
	{ original: 'yes', enabled: false, expected: 'no' },
] )(
	'writes auto-markdown as $expected',
	( { original, enabled, expected } ) => {
		// Arrange.
		const { registry, wrapper } = createSettingsRegistry( {
			outletpro_auto_markdown: original,
		} );
		const { result } = renderHook( useSettings, { wrapper } );

		// Act.
		act( () => result.current.setAutoMarkdown( enabled ) );

		// Assert.
		expect( result.current.autoMarkdown ).toBe( enabled );
		expect(
			registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
		).toEqual( { outletpro_auto_markdown: expected } );
	}
);

test.each( [ { value: true }, { value: false }, { value: 'enabled' } ] )(
	'rejects invalid auto-markdown $value',
	( { value } ) => {
		// Arrange.
		const { wrapper } = createSettingsRegistry( {
			outletpro_auto_markdown: value,
		} );
		const reportError = vi
			.spyOn( console, 'error' )
			.mockImplementation( () => {} );
		const preventErrorReport = ( event: ErrorEvent ) =>
			event.preventDefault();
		window.addEventListener( 'error', preventErrorReport );

		// Expect and act.
		try {
			expect( () => renderHook( useSettings, { wrapper } ) ).toThrow(
				'Auto-markdown setting must be yes or no.'
			);
		} finally {
			window.removeEventListener( 'error', preventErrorReport );
			reportError.mockRestore();
		}
	}
);
