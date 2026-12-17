/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { PriceMinorUnits } from './types';

export function comparePrices(
	a: PriceMinorUnits,
	b: PriceMinorUnits
): number {
	// Compare at the lower stored precision so one operand remains an exact integer.
	const decimals = Math.min( a.decimals, b.decimals );
	const aUnits = a.minorUnits / 10 ** ( a.decimals - decimals );
	const bUnits = b.minorUnits / 10 ** ( b.decimals - decimals );
	return aUnits - bUnits;
}
