/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

export default function buildSaleBadgeRules(
	displayPrice: boolean,
	displayMarkdown: boolean,
	maximumPriceRank: number
): string[] {
	const rules: string[] = [];
	if ( displayPrice ) {
		if ( ! Number.isSafeInteger( maximumPriceRank ) ) {
			throw new Error( 'Sale badge maximum price rank is invalid.' );
		}
		if ( maximumPriceRank < 1 ) {
			throw new Error( 'Sale badge maximum price rank is invalid.' );
		}
		rules.push(
			maximumPriceRank === 1
				? 'price[1]'
				: `price[1..${ maximumPriceRank }]`
		);
	}
	if ( displayMarkdown ) {
		rules.push( 'markdown' );
	}
	return rules;
}
