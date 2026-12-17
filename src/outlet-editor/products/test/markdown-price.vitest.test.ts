/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { formatProductPrice } from '../markdown-price';
import { parsePriceString } from '../../../data/products/parse-price-string';

const currency = {
	symbol: '£',
	priceFormat: '%1$s%2$s',
	thousandSeparator: ',',
	decimalSeparator: '.',
	precision: 2,
};

test.each( [
	[ '1250.5', '£', '%1$s%2$s', ',', '.', 2, '£1,250.50' ],
	[ '1250.5', '€', '%2$s\u00a0%1$s', '.', ',', 2, '1.250,50\u00a0€' ],
	[ '1250.5', '¥', '%1$s%2$s', ',', '.', 0, '¥1,251' ],
	[ '19.955', '£', '%1$s%2$s', ',', '.', 2, '£19.96' ],
	[ '9.995', '£', '%1$s%2$s', ',', '.', 2, '£10.00' ],
	[ '1.005', '£', '%1$s%2$s', ',', '.', 2, '£1.01' ],
	[ '19.954', '£', '%1$s%2$s', ',', '.', 2, '£19.95' ],
	[ '1.0005', '£', '%1$s%2$s', ',', '.', 3, '£1.001' ],
	[ '2.704999999999999', '£', '%1$s%2$s', ',', '.', 2, '£2.70' ],
	[ '-1.005', '£', '%1$s%2$s', ',', '.', 2, '£-1.01' ],
	[ '-0.004', '£', '%1$s%2$s', ',', '.', 2, '£0.00' ],
	[ '0', '£', '%1$s%2$s', ',', '.', 2, '£0.00' ],
	[ '0.00000000000000000001', '£', '%1$s%2$s', ',', '.', 3, '£0.000' ],
	[ '12', '£', '%1$s%2$s', ',', '.', 3, '£12.000' ],
	[
		'90071992547409.91',
		'£',
		'%1$s%2$s',
		',',
		'.',
		2,
		'£90,071,992,547,409.91',
	],
	[
		'9007199254740.985',
		'£',
		'%1$s%2$s',
		',',
		'.',
		2,
		'£9,007,199,254,740.99',
	],
	[
		'9007199254740991',
		'£',
		'%1$s%2$s',
		',',
		'.',
		20,
		'£9,007,199,254,740,991.00000000000000000000',
	],
] )(
	'formats product price %s in %s',
	(
		value,
		symbol,
		priceFormat,
		thousandSeparator,
		decimalSeparator,
		precision,
		expected
	) => {
		// Arrange.
		const price = parsePriceString( value );
		const settings = {
			symbol,
			priceFormat,
			thousandSeparator,
			decimalSeparator,
			precision,
		};
		// Act.
		const formatted = formatProductPrice( price, settings );
		// Assert.
		expect( formatted ).toBe( expected );
	}
);

test.each( [ 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1 ] )(
	'rejects invalid minor units %s',
	( minorUnits ) => {
		// Arrange.
		const price = { minorUnits, decimals: 2 };
		// Act.
		const format = () => formatProductPrice( price, currency );
		// Assert.
		expect( format ).toThrow( 'Price minor units must be a safe integer.' );
	}
);

test.each( [
	{ precision: 1.5, error: 'Currency precision must be an integer.' },
	{ precision: -1, error: 'Currency precision is below the allowed range.' },
	{ precision: 21, error: 'Currency precision exceeds the allowed range.' },
] )(
	'rejects invalid currency precision $precision',
	( { precision, error } ) => {
		// Arrange.
		const price = { minorUnits: 1005, decimals: 3 };
		const settings = { ...currency, precision };
		// Act.
		const format = () => formatProductPrice( price, settings );
		// Assert.
		expect( format ).toThrow( error );
	}
);
