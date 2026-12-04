/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { getMarkdownEdits, getOutletMembershipEdits } from '../price-edits';

const key = '_outletpro_disable_auto_markdown';

test( 'stages price, dates, and opt-out without mutating metadata', () => {
	// Arrange.
	const metadata = [
		{ key: 'other', value: 'keep' },
		{ key, value: false },
	];
	// Act / Assert.
	expect( getMarkdownEdits( '', metadata ) ).toEqual( {
		sale_price: '',
		date_on_sale_from: null,
		date_on_sale_to: null,
		meta_data: [ metadata[ 0 ], { key, value: true } ],
	} );
	expect( metadata[ 1 ].value ).toBe( false );
} );

test.each( [ { meta_data: [] }, { meta_data: [ { key, value: '0' } ] } ] )(
	'restores saved opt-out metadata %j and preserves unrelated pending metadata',
	( saved ) => {
		// Arrange.
		const other = { key: 'other', value: 'keep' };
		const pending = [ other, { key, value: true } ];
		// Act / Assert.
		expect(
			getOutletMembershipEdits(
				{ ...saved, outletpro: { is_outlet: true } },
				{ meta_data: pending },
				false
			)
		).toEqual( {
			outletpro: { is_outlet: false },
			sale_price: undefined,
			date_on_sale_from: undefined,
			date_on_sale_to: undefined,
			meta_data: [ other, ...saved.meta_data ],
		} );
		expect( pending ).toEqual( [ other, { key, value: true } ] );
	}
);
