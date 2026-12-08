/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { fireEvent, render, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import MarkdownPricePopover from '../MarkdownPricePopover';

test( 'only renders markdown content while open', async () => {
	// Arrange.
	let renders = 0;
	const popover = (
		<MarkdownPricePopover
			label="Change markdown for Hat"
			disabled={ false }
			renderContent={ () => {
				renders++;
				return <p>Markdown choices</p>;
			} }
		>
			£10.00
		</MarkdownPricePopover>
	);
	const view = render( popover );
	const trigger = view.getByRole( 'button', {
		name: '£10.00 Change markdown for Hat',
	} );
	expect( renders ).toBe( 0 );
	// Act.
	fireEvent.click( trigger );
	// Assert.
	await waitFor( () =>
		expect( view.getByText( 'Markdown choices' ) ).toBeVisible()
	);
	expect( renders ).toBeGreaterThan( 0 );
	// Act.
	const previous = renders;
	fireEvent.click( trigger );
	// Assert.
	expect( view.queryByText( 'Markdown choices' ) ).not.toBeInTheDocument();
	expect( renders ).toBe( previous );
} );
