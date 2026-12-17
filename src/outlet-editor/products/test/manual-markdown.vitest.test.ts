/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { MarkdownSettings } from '../markdown-price';
import { expect, test } from 'vitest';
import {
	getManualMarkdownMeta,
	getMarkdownEdits,
	getMarkdownOptions,
	getPendingPriceRecord,
	getSelectedMarkdown,
} from '../manual-markdown';

const regular = {
	id: 1,
	regular_price: '19.99',
	sale_price: '',
	on_sale: false,
};

const currency = {
	symbol: '£',
	priceFormat: '%1$s%2$s',
	thousandSeparator: ',',
	decimalSeparator: '.',
	precision: 2,
};

test( 'calculates a manual markdown in minor units', () => {
	// Arrange.
	const records = [ regular ];
	// Act.
	const edits = getMarkdownEdits( records, 30, 2 );
	// Assert.
	expect( edits ).toEqual( [
		{
			id: 1,
			sale_price: '13.99',
			date_on_sale_from: '',
			date_on_sale_from_gmt: '',
			date_on_sale_to: '',
			date_on_sale_to_gmt: '',
		},
	] );
	expect( records ).toEqual( [ regular ] );
} );

test( 'removes a markdown with cleared sale schedules', () => {
	// Arrange.
	const records = [ { ...regular, sale_price: '13.99', on_sale: true } ];
	// Act.
	const edits = getMarkdownEdits( records, null, 2 );
	// Assert.
	expect( edits[ 0 ] ).toEqual( {
		id: 1,
		sale_price: '',
		date_on_sale_from: '',
		date_on_sale_from_gmt: '',
		date_on_sale_to: '',
		date_on_sale_to_gmt: '',
	} );
} );

test.each( [ 30, null ] )(
	'skips unpriced variations for choice %s',
	( level ) => {
		// Arrange.
		const records = [ regular, { ...regular, id: 2, regular_price: '' } ];
		// Act.
		const edits = getMarkdownEdits( records, level, 2 );
		// Assert.
		expect( edits.map( ( edit ) => edit.id ) ).toEqual( [ 1 ] );
	}
);

test.each( [
	{ price: '0', level: 30 },
	{ price: '-10', level: 30 },
	{ price: '0.01', level: 99 },
	{ price: '10', level: 100 },
	{ price: 'invalid', level: 30 },
] )( 'rejects an invalid affected price %j', ( { price, level } ) => {
	// Arrange.
	const records = [ regular, { ...regular, id: 2, regular_price: price } ];
	// Act.
	const calculate = () => getMarkdownEdits( records, level, 2 );
	// Assert.
	expect( calculate ).toThrow();
	expect( records[ 0 ] ).toBe( regular );
} );

test( 'preserves metadata when setting the existing opt-out', () => {
	// Arrange.
	const metadata = [
		{ id: 4, key: 'unrelated', value: { data: 'kept' } },
		{ id: 5, key: '_outletpro_disable_auto_markdown', value: false },
	];
	// Act.
	const result = getManualMarkdownMeta( metadata );
	// Assert.
	expect( result ).toEqual( [
		metadata[ 0 ],
		{ ...metadata[ 1 ], value: true },
	] );
	expect( metadata[ 1 ].value ).toBe( false );
} );

test( 'adds the opt-out without replacing other metadata', () => {
	// Arrange.
	const metadata = [ { id: 4, key: 'unrelated', value: 'kept' } ];
	// Act.
	const result = getManualMarkdownMeta( metadata );
	// Assert.
	expect( result ).toEqual( [
		...metadata,
		{ key: '_outletpro_disable_auto_markdown', value: true },
	] );
} );

test.each( [
	{ sale: '13.99', active: true },
	{ sale: '', active: false },
	{ sale: '0', active: false },
	{ sale: '19.99', active: false },
	{ sale: '20', active: false },
] )( 'derives pending sale status for $sale', ( { sale, active } ) => {
	// Arrange.
	const record = { ...regular, sale_price: sale, on_sale: ! active };
	// Act.
	const result = getPendingPriceRecord( record, { sale_price: sale } );
	// Assert.
	expect( result.on_sale ).toBe( active );
} );

test( 'uses confirmed sale status without a pending price edit', () => {
	// Arrange.
	const record = { ...regular, sale_price: '13.99', on_sale: false };
	// Act.
	const result = getPendingPriceRecord( record, undefined );
	// Assert.
	expect( result ).toBe( record );
} );

test( 'derives sale status when only the schedule changes', () => {
	// Arrange.
	const record = { ...regular, sale_price: '13.99', on_sale: false };
	// Act.
	const result = getPendingPriceRecord( record, { date_on_sale_from: '' } );
	// Assert.
	expect( result.on_sale ).toBe( true );
} );

test( 'compares selected options numerically across all priced records', () => {
	// Arrange.
	const records = [
		{
			...regular,
			regular_price: '10',
			sale_price: '7.0000',
			on_sale: true,
		},
		{
			...regular,
			id: 2,
			regular_price: '20',
			sale_price: '1.4e1',
			on_sale: true,
		},
		{ ...regular, id: 3, regular_price: '' },
	];
	// Act.
	const selected = getSelectedMarkdown( records, [ 30, 50 ], 2 );
	// Assert.
	expect( selected ).toBe( 30 );
} );

test.each( [ '10', '19.99', '20.95' ] )(
	'selects the automatic preview for regular price %s',
	( price ) => {
		// Arrange.
		const records = [ { ...regular, regular_price: price } ];
		const settings: MarkdownSettings = {
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
			outletpro_markdown_levels: [ 50, 30 ],
		};
		// Act.
		const selected = getSelectedMarkdown(
			records,
			[ 30, 50 ],
			2,
			settings
		);
		// Assert.
		expect( selected ).toBe( 30 );
	}
);

test.each( [
	{ sale: '8', expected: 30 },
	{ sale: '5', expected: 50 },
] )(
	'selects the effective markdown over saved sale $sale',
	( { sale, expected } ) => {
		// Arrange.
		const records = [
			{
				...regular,
				regular_price: '10',
				sale_price: sale,
				on_sale: true,
			},
		];
		const settings: MarkdownSettings = {
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
			outletpro_markdown_levels: [ 30, 50 ],
		};
		// Act.
		const selected = getSelectedMarkdown(
			records,
			[ 30, 50 ],
			2,
			settings
		);
		// Assert.
		expect( selected ).toBe( expected );
	}
);

test.each( [
	{ sale: '', onSale: false, expected: 30 },
	{ sale: '7', onSale: true, expected: 30 },
	{ sale: '5', onSale: true, expected: null },
] )(
	'matches every effective variation price with saved sale $sale',
	( { sale, onSale, expected } ) => {
		// Arrange.
		const records = [
			{
				...regular,
				regular_price: '10',
				sale_price: sale,
				on_sale: onSale,
			},
			{ ...regular, id: 2, regular_price: '20' },
			{ ...regular, id: 3, regular_price: '' },
		];
		const settings: MarkdownSettings = {
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
			outletpro_markdown_levels: [ 30, 50 ],
		};
		// Act.
		const selected = getSelectedMarkdown(
			records,
			[ 30, 50 ],
			2,
			settings
		);
		// Assert.
		expect( selected ).toBe( expected );
	}
);

test.each< MarkdownSettings | undefined >( [
	undefined,
	{},
	{ outletpro_auto_markdown: false, outletpro_markdown_levels: [ 30 ] },
	{
		outletpro_auto_markdown: true,
		outletpro_automarkdown_ladder: [],
		outletpro_markdown_levels: [],
	},
] )(
	'leaves an undiscounted product unselected without a preview: %j',
	( settings ) => {
		// Arrange.
		const records = [ regular ];
		// Act.
		const selected = getSelectedMarkdown(
			records,
			[ 30, 50 ],
			2,
			settings
		);
		// Assert.
		expect( selected ).toBeNull();
	}
);

test( 'leaves a preview unselected when its level is unavailable', () => {
	// Arrange.
	const records = [ regular ];
	const settings: MarkdownSettings = {
		outletpro_auto_markdown: true,
		outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
		outletpro_markdown_levels: [ 30, 50 ],
	};
	// Act.
	const selected = getSelectedMarkdown( records, [ 50 ], 2, settings );
	// Assert.
	expect( selected ).toBeNull();
} );

test( 'leaves mixed variation prices unselected', () => {
	// Arrange.
	const records = [
		{ ...regular, regular_price: '10', sale_price: '7', on_sale: true },
		{
			...regular,
			id: 2,
			regular_price: '20',
			sale_price: '10',
			on_sale: true,
		},
	];
	// Act.
	const selected = getSelectedMarkdown( records, [ 30, 50 ], 2 );
	// Assert.
	expect( selected ).toBeNull();
} );

test.each( [ '7.005', '7.0001' ] )(
	'leaves a saved sale requiring rounding unselected: %s',
	( sale ) => {
		// Arrange.
		const records = [
			{
				...regular,
				regular_price: '10',
				sale_price: sale,
				on_sale: true,
			},
		];
		// Act.
		const selected = getSelectedMarkdown( records, [ 30, 50 ], 2 );
		// Assert.
		expect( selected ).toBeNull();
	}
);

test( 'leaves a variation group unselected when one sale requires rounding', () => {
	// Arrange.
	const records = [
		{ ...regular, regular_price: '10', sale_price: '7', on_sale: true },
		{
			...regular,
			id: 2,
			regular_price: '20',
			sale_price: '14.005',
			on_sale: true,
		},
	];
	// Act.
	const selected = getSelectedMarkdown( records, [ 30, 50 ], 2 );
	// Assert.
	expect( selected ).toBeNull();
} );

test( 'leaves unpriced records unselected', () => {
	// Arrange.
	const records = [ { ...regular, regular_price: '' } ];
	// Act.
	const selected = getSelectedMarkdown( records, [ 30 ], 2 );
	// Assert.
	expect( selected ).toBeNull();
} );

test( 'leaves inactive saved sales unselected', () => {
	// Arrange.
	const records = [ { ...regular, regular_price: '10', sale_price: '7' } ];
	// Act.
	const selected = getSelectedMarkdown( records, [ 30 ], 2 );
	// Assert.
	expect( selected ).toBeNull();
} );

test( 'leaves an inactive sale unselected with a 100% level', () => {
	// Arrange.
	const records = [ { ...regular, regular_price: '20' } ];
	// Act.
	const selected = getSelectedMarkdown( records, [ 30, 100 ], 2 );
	// Assert.
	expect( selected ).toBeNull();
} );

test( 'finds a selected markdown after a 100% level', () => {
	// Arrange.
	const records = [
		{ ...regular, regular_price: '20', sale_price: '10', on_sale: true },
	];
	// Act.
	const selected = getSelectedMarkdown( records, [ 100, 50 ], 2 );
	// Assert.
	expect( selected ).toBe( 50 );
} );

test( 'leaves a non-positive sale unselected', () => {
	// Arrange.
	const records = [
		{ ...regular, regular_price: '20', sale_price: '0', on_sale: true },
	];
	// Act.
	const selected = getSelectedMarkdown( records, [ 100 ], 2 );
	// Assert.
	expect( selected ).toBeNull();
} );

test( 'skips a level that rounds an affected price to zero', () => {
	// Arrange.
	const records = [
		{ ...regular, regular_price: '1', sale_price: '0.70', on_sale: true },
		{
			...regular,
			id: 2,
			regular_price: '0.05',
			sale_price: '0.03',
			on_sale: true,
		},
	];
	// Act.
	const selected = getSelectedMarkdown( records, [ 99, 30 ], 2 );
	// Assert.
	expect( selected ).toBe( 30 );
} );

test( 'shows prices with savings for every configured level', () => {
	// Arrange.
	const levels = [ 50, 30 ];
	const records = [
		{ id: 1, regular_price: '10', sale_price: '', on_sale: false },
		{ id: 2, regular_price: '20', sale_price: '', on_sale: false },
	];
	// Act.
	const options = getMarkdownOptions( records, levels, currency );
	// Assert.
	expect( options ).toEqual( [
		{
			percentage: 30,
			price: '£7.00–£14.00',
			savings: '£3.00–£6.00',
			disabled: false,
		},
		{
			percentage: 50,
			price: '£5.00–£10.00',
			savings: '£5.00–£10.00',
			disabled: false,
		},
	] );
	expect( levels ).toEqual( [ 50, 30 ] );
} );

test( 'rounds savings below the half-cent boundary down', () => {
	// Arrange.
	const records = [ { ...regular, regular_price: '8.994999999999999' } ];
	// Act.
	const options = getMarkdownOptions( records, [ 30 ], currency );
	// Assert.
	expect( options[ 0 ].savings ).toBe( '£2.70' );
} );

test( 'formats savings across stored precisions', () => {
	// Arrange.
	const records = [
		{ ...regular, regular_price: '19.955' },
		{ ...regular, id: 2, regular_price: '10' },
	];
	// Act.
	const options = getMarkdownOptions( records, [ 30 ], currency );
	// Assert.
	expect( options[ 0 ].savings ).toBe( '£3.00–£5.99' );
} );

test( 'disables a choice with a non-positive price', () => {
	// Arrange.
	const records = [
		{ id: 1, regular_price: '10', sale_price: '', on_sale: false },
	];
	// Act.
	const options = getMarkdownOptions( records, [ 30, 100 ], currency );
	// Assert.
	expect( options[ 0 ].disabled ).toBe( false );
	expect( options[ 1 ].disabled ).toBe( true );
} );

test( 'disables a choice that rounds an affected price to zero', () => {
	// Arrange.
	const records = [
		{ ...regular, regular_price: '1' },
		{ ...regular, id: 2, regular_price: '0.05' },
	];
	// Act.
	const options = getMarkdownOptions( records, [ 30, 99 ], currency );
	// Assert.
	expect( options[ 0 ].disabled ).toBe( false );
	expect( options[ 1 ] ).toEqual( {
		percentage: 99,
		price: 'Price unavailable',
		savings: '—',
		disabled: true,
	} );
} );

test( 'omits choices for unpriced records', () => {
	// Arrange.
	const records = [
		{ id: 1, regular_price: '', sale_price: '', on_sale: false },
	];
	// Act.
	const options = getMarkdownOptions( records, [ 30 ], currency );
	// Assert.
	expect( options ).toEqual( [] );
} );

test.each( [
	{ value: '19.95', precision: 3, expected: '13.965' },
	{ value: '10.001', precision: 2, expected: '7.00' },
	{ value: '19.955', precision: 2, expected: '13.97' },
] )( 'uses currency precision for a manual markdown of $value', ( example ) => {
	// Arrange.
	const { value, precision, expected } = example;
	const records = [ { ...regular, regular_price: value } ];
	// Act.
	const edits = getMarkdownEdits( records, 30, precision );
	// Assert.
	expect( edits[ 0 ].sale_price ).toBe( expected );
} );

test.each( [
	{ value: '10', sale: '9.50', expected: true },
	{ value: '10.001', sale: '7.00', expected: true },
	{ value: '10.001', sale: '10.00', expected: true },
	{ value: '10.000', sale: '10.00', expected: false },
	{ value: '9.999', sale: '10.00', expected: false },
	{ value: '10', sale: '7.0001', expected: true },
	{ value: '10.0000', sale: '10.0001', expected: false },
	{ value: '9000000000000.06', sale: '9000000000000.061', expected: false },
	{ value: '9000000000000.061', sale: '9000000000000.06', expected: true },
	{ value: '9000000000000.060', sale: '9000000000000.06', expected: false },
	{ value: '9007199254740991', sale: '0.1', expected: true },
] )( 'compares pending sale $sale to regular price $value', ( example ) => {
	// Arrange.
	const { value, sale, expected } = example;
	const record = { ...regular, regular_price: value, sale_price: sale };
	// Act.
	const result = getPendingPriceRecord( record, { sale_price: sale } );
	// Assert.
	expect( result.on_sale ).toBe( expected );
} );

test( 'selects a manual markdown calculated from extra stored decimals', () => {
	// Arrange.
	const records = [
		{
			...regular,
			regular_price: '10.001',
			sale_price: '7.00',
			on_sale: true,
		},
	];
	// Act.
	const selected = getSelectedMarkdown( records, [ 30, 50 ], 2 );
	// Assert.
	expect( selected ).toBe( 30 );
} );

test.each( [
	{ value: '19.955', precision: 2, price: '£13.97', savings: '£5.99' },
	{ value: '19.95', precision: 3, price: '£13.965', savings: '£5.985' },
	{ value: '19.9500', precision: 3, price: '£13.965', savings: '£5.985' },
] )(
	'offers a manual markdown for stored price $value at precision $precision',
	( example ) => {
		// Arrange.
		const { value, precision, price, savings } = example;
		const records = [ { ...regular, regular_price: value } ];
		// Act.
		const options = getMarkdownOptions( records, [ 30 ], {
			...currency,
			precision,
		} );
		// Assert.
		expect( options ).toEqual( [
			{ percentage: 30, price, savings, disabled: false },
		] );
	}
);

test.each( [
	{ sale: '8910000000000.050', expected: 1 },
	{ sale: '8910000000000.051', expected: null },
] )(
	'matches saved sale $sale exactly near the safe integer limit',
	( example ) => {
		// Arrange.
		const { sale, expected } = example;
		const records = [
			{
				...regular,
				regular_price: '9000000000000.06',
				sale_price: sale,
				on_sale: true,
			},
		];
		// Act.
		const selected = getSelectedMarkdown( records, [ 1 ], 2 );
		// Assert.
		expect( selected ).toBe( expected );
	}
);

test.each< { ladder: [ number, number ][] } >( [
	{
		ladder: [
			[ 45, 60 ],
			[ 1, 20 ],
			[ 15, 40 ],
		],
	},
	{
		ladder: [
			[ 1, 60 ],
			[ 15, 40 ],
			[ 1, 20 ],
		],
	},
] )( 'selects the last Day 1 percentage in $ladder', ( { ladder } ) => {
	// Arrange.
	const records = [ { ...regular, regular_price: '20' } ];
	const settings: MarkdownSettings = {
		outletpro_auto_markdown: true,
		outletpro_automarkdown_ladder: ladder,
		outletpro_markdown_levels: [ 60, 40, 20 ],
	};
	// Act.
	const selected = getSelectedMarkdown(
		records,
		[ 60, 40, 20 ],
		2,
		settings
	);
	// Assert.
	expect( selected ).toBe( 20 );
} );

test.each( [
	{ regularPrice: '10', sale: '7.004', level: 30, expected: 30 },
	{ regularPrice: '10', sale: '6.996', level: 30, expected: null },
	{
		regularPrice: '9000000000000.06',
		sale: '8910000000000.051',
		level: 1,
		expected: 1,
	},
] )(
	'compares automatic markdowns against the exact saved sale $sale',
	( { regularPrice, sale, level, expected } ) => {
		// Arrange.
		const records = [
			{
				...regular,
				regular_price: regularPrice,
				sale_price: sale,
				on_sale: true,
			},
		];
		const settings: MarkdownSettings = {
			outletpro_auto_markdown: true,
			outletpro_automarkdown_ladder: [ [ 1, level ] ],
		};
		// Act.
		const selected = getSelectedMarkdown( records, [ level ], 2, settings );
		// Assert.
		expect( selected ).toBe( expected );
	}
);
