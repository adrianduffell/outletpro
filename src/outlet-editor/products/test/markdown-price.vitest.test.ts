/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { expect, test } from 'vitest';
import { formatProductPrice } from '../markdown-price';

test.each( [
	[ 1250.5, '£', '%1$s%2$s', ',', '.', 2, '£1,250.50' ],
	[ 1250.5, '€', '%2$s\u00a0%1$s', '.', ',', 2, '1.250,50\u00a0€' ],
	[ 1250.5, '¥', '%1$s%2$s', ',', '.', 0, '¥1,251' ],
	[ 19.955, '£', '%1$s%2$s', ',', '.', 2, '£19.96' ],
	[ 9.995, '£', '%1$s%2$s', ',', '.', 2, '£10.00' ],
	[ 1.005, '£', '%1$s%2$s', ',', '.', 2, '£1.01' ],
	[ 19.954, '£', '%1$s%2$s', ',', '.', 2, '£19.95' ],
	[ 1.0005, '£', '%1$s%2$s', ',', '.', 3, '£1.001' ],
] )(
	'formats product price %s in %s',
	(
		amount,
		symbol,
		priceFormat,
		thousandSeparator,
		decimalSeparator,
		precision,
		expected
	) => {
		// Arrange.
		const currency = {
			symbol,
			priceFormat,
			thousandSeparator,
			decimalSeparator,
			precision,
		};
		// Act.
		const formatted = formatProductPrice( amount, currency );
		// Assert.
		expect( formatted ).toBe( expected );
	}
);
