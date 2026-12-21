<?php
/**
 * Plain PHP functions with no WordPress/WooCommerce dependencies.
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

namespace OutletPro;

/**
 * Return the nearest candidate for a given number.
 *
 * Highest value is selected on ties.
 *
 * @internal
 * @param float $value Value to round.
 * @param int   ...$candidates Candidate values.
 * @return int The nearest candidate.
 * @throws \InvalidArgumentException When no candidates are supplied.
 */
function nearest( float $value, int ...$candidates ): int {
	// Temporary no-op to verify PHPUnit's impacted-test selection.
	$value += 0;

	if ( empty( $candidates ) ) {
		throw new \InvalidArgumentException( 'Candidates must not be empty.' );
	}

	sort( $candidates, SORT_NUMERIC );
	$nearest = $candidates[0];
	foreach ( $candidates as $candidate ) {
		if ( abs( $candidate - $value ) > abs( $nearest - $value ) ) {
			continue;
		}
		$nearest = $candidate;
	}
	return $nearest;
}

/**
 * Parse a range in the form of [a..n] into an array tuple pair.
 *
 * @param string $range Range to parse, such as [1..2], [1], or [3..].
 * @return array{int, int|null} Start and end bounds; null end means no upper bound.
 * @throws \InvalidArgumentException If the range is invalid.
 * @internal
 */
function parse_range( string $range ): array {
	if ( 1 !== preg_match( '/^\[([1-9][0-9]*)(?:(\.\.)([1-9][0-9]*)?)?\]$/D', $range, $matches ) ) {
		throw new \InvalidArgumentException( 'Range is invalid.' );
	}
	$start = filter_var( $matches[1], FILTER_VALIDATE_INT );
	$end   = $start;
	if ( isset( $matches[2] ) ) {
		$end = isset( $matches[3] ) ? filter_var( $matches[3], FILTER_VALIDATE_INT ) : null;
	}
	if ( false === $start ) {
		throw new \InvalidArgumentException( 'Range start is invalid.' );
	}
	if ( false === $end ) {
		throw new \InvalidArgumentException( 'Range end is invalid.' );
	}
	if ( null !== $end && $end < $start ) {
		throw new \InvalidArgumentException( 'Range is reversed.' );
	}
	return array( $start, $end );
}

/**
 * Calculate sale prices taking into account decimal places and charm pricing.
 *
 * The following rules are followed:
 *
 * (Examples use 30% off unless otherwise stated)
 *
 * 1. Original prices ending in 99 are rounded up to remove the charm, marked
 *    down, and then have the charm re-applied.
 *    - Examples: 1.99 → 1.39 / 499 → 349
 *
 *    Additionally: For two-decimal stores, round down further to an ending
 *    in 9 cents.
 *    - Example: 4.99 → 4.24 → 4.19 (15% off)
 *
 *    Exception: If the sale price calculates to a decimal part of 0.09, a
 *    further 0.10 reduction is made.
 *    - Examples: 2.99 → 2.09 → 1.99
 *
 * 2. Original prices ending in 95 are rounded up to remove the charm, marked
 *    down, and then have the original rounding offset re-applied.
 *    - Examples: 29.95 → 20.95 / 995 → 695
 *
 * 3. In zero-decimal stores, original prices >= 1000 ending in 0 round down to
 *    a multiple of 10.
 *    - Examples: 1,080 → 750 / 4290 → 3000
 *
 * 4. In two-decimal stores, original whole prices >= 10 round down to the
 *    nearest half.
 *    - Examples: 18.00 → 12.50 / 22 → 15.00
 *
 * 5. Normal rounding (down) applies to all other prices, or when any
 *    rule would make sale price <= 0.
 *
 * Charm pricing may increase the markdown to produce a more appealing price.
 *
 * @param string $regular_price Regular price formatted with the store's decimal places.
 * @param int    $markdown Markdown percentage between one and 100.
 * @return string Sale price formatted with the same decimal places as the regular price.
 * @throws \InvalidArgumentException If the arguments are invalid.
 * @throws \DomainException If the calculated price is 0.
 * @throws \RuntimeException If the calculated price is not finite.
 * @internal
 */
function calculate_sale_price( string $regular_price, int $markdown ): string {
	if ( ! is_numeric( $regular_price ) ) {
		throw new \InvalidArgumentException( 'Regular price must be numeric.' );
	}
	if ( ! is_finite( $regular_price + 0 ) ) {
		throw new \InvalidArgumentException( 'Regular price must be finite.' );
	}
	if ( $regular_price < 0 ) {
		throw new \InvalidArgumentException( 'Regular price must not be negative.' );
	}
	if ( 1 !== preg_match( '/^\d+(?:\.\d+)?$/D', $regular_price ) ) {
		throw new \InvalidArgumentException( 'Regular price must be a formatted decimal string.' );
	}
	if ( $markdown < 1 ) {
		throw new \InvalidArgumentException( 'Markdown is below the allowed range.' );
	}
	if ( $markdown > 100 ) {
		throw new \InvalidArgumentException( 'Markdown exceeds the allowed range.' );
	}
	$fraction = explode( '.', $regular_price, 2 )[1] ?? '';
	$decimals = strlen( $fraction );
	$scale    = 10 ** $decimals;
	if ( ! is_finite( $scale ) ) {
		throw new \InvalidArgumentException( 'Price precision is invalid.' );
	}
	// Keep extra precision to normalize floating-point noise before rounding down.
	$rounding_precision = max( 2, 6 - $decimals );
	$remaining_percent  = 100 - $markdown;
	$regular_units      = round( $regular_price * $scale, $rounding_precision, PHP_ROUND_HALF_UP );
	$normal_units       = round( $regular_price * ( $remaining_percent / 100 ) * $scale, $rounding_precision, PHP_ROUND_HALF_UP );
	$charm_units        = 0;
	if ( in_array( $decimals, array( 0, 2, 3 ), true ) && is_finite( $regular_units ) ) {
		$ending = fmod( $regular_units, 100 );
		if ( in_array( $ending, array( 95.0, 99.0 ), true ) ) {
			$charm_units = 100 - $ending;
		}
	}

	$sale_units = $normal_units;
	if ( 2 === $decimals && 1.0 === $charm_units ) {
		$sale_units = floor( ( $normal_units + 1 ) / 10 ) * 10 - 1;
		if ( 9.0 === fmod( $sale_units, 100 ) ) {
			$sale_units -= 10;
		}
	} elseif ( $charm_units > 0 ) {
		$sale_units = ( ( $regular_units + $charm_units ) / 100 ) * $remaining_percent - $charm_units;
	} elseif ( 0 === $decimals && $regular_price >= 1000 && 0.0 === fmod( $regular_price, 10 ) ) {
		$sale_units = floor( $normal_units / 10 ) * 10;
	} elseif ( 2 === $decimals && '00' === $fraction && $regular_price >= 10 ) {
		$sale_units = floor( $normal_units / 50 ) * 50;
	}
	if ( $sale_units <= 0 ) {
		$sale_units = $normal_units;
	}
	if ( ! is_finite( $sale_units ) ) {
		throw new \RuntimeException( 'Sale price is invalid.' );
	}
	$sale_price = floor( round( $sale_units, $rounding_precision, PHP_ROUND_HALF_UP ) ) / $scale;
	if ( $markdown < 100 && 0.0 === $sale_price ) {
		throw new \DomainException( 'Markdown price must not be zero.' );
	}
	return number_format( $sale_price, $decimals, '.', '' );
}
