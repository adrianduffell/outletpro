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
