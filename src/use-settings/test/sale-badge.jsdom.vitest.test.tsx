/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, renderHook } from '@testing-library/react';
import { store as coreStore } from '@wordpress/core-data';
import { expect, test, vi } from 'vitest';
import useSettings from '..';
import { createSettingsRegistry } from '../test-utils';

test( 'reads stored rules in their saved order', () => {
	// Arrange.
	const rules = [ 'markdown', 'price[1..2]' ];
	const { wrapper } = createSettingsRegistry( {
		outletpro_sales_badge_rules: rules,
		outletpro_price_levels: [ 10, 25, 50 ],
	} );

	// Act.
	const { result } = renderHook( useSettings, { wrapper } );

	// Assert.
	expect( result.current.saleBadgeRules ).toEqual( rules );
} );

test( 'writes the supplied rules', () => {
	// Arrange.
	const { registry, wrapper } = createSettingsRegistry( {
		outletpro_sales_badge_rules: [ 'price[1..2]', 'markdown' ],
		outletpro_price_levels: [ 10, 25, 50 ],
		outletpro_markdown_levels: [ 30, 70 ],
	} );
	const { result } = renderHook( useSettings, { wrapper } );

	// Act.
	act( () => result.current.setSaleBadgeRules( [] ) );

	// Assert.
	expect(
		registry.select( coreStore ).getEntityRecordEdits( 'root', 'site' )
	).toEqual( {
		outletpro_sales_badge_rules: [],
	} );
} );

test.each( [
	{ value: false, message: 'Sale badge rules must be an array.' },
	{ value: [ 70 ], message: 'Sale badge rule must be a string.' },
] )( 'rejects invalid rules $value', ( { value, message } ) => {
	// Arrange.
	const { wrapper } = createSettingsRegistry( {
		outletpro_sales_badge_rules: value,
	} );
	const reportError = vi
		.spyOn( console, 'error' )
		.mockImplementation( () => {} );
	const preventErrorReport = ( event: ErrorEvent ) => event.preventDefault();
	window.addEventListener( 'error', preventErrorReport );

	// Expect and act.
	try {
		expect( () => renderHook( useSettings, { wrapper } ) ).toThrow(
			message
		);
	} finally {
		window.removeEventListener( 'error', preventErrorReport );
		reportError.mockRestore();
	}
} );
