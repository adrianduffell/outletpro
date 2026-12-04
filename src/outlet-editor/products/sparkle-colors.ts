/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { color } from 'party-js';
import type { Color, SamplerFn } from 'party-js';

export function isSparkleColor( value: unknown ): value is string {
	if ( typeof value !== 'string' ) {
		return false;
	}
	if ( value === '' ) {
		return false;
	}
	const { l, a, b } = color( value );
	// Exclude very light, nearly neutral shades while keeping pale badge hues.
	const nearWhite = l >= 0.9 && Math.hypot( a, b ) <= 0.05;
	return ! nearWhite;
}

export function createSparkleColorSampler(
	background: unknown,
	foreground: unknown
): SamplerFn< Color > {
	const usable = [ background, foreground ].filter( isSparkleColor );
	const base = color( usable[ 0 ] ?? '#FACC15' );
	const text = isSparkleColor( foreground ) ? color( foreground ) : base;
	// Keep lighter neutral shades below the near-white threshold.
	const maximum =
		Math.hypot( base.a, base.b ) <= 0.05 ? 0.9 - Number.EPSILON : 1;
	const lighter = { ...base, l: Math.min( maximum, base.l + 0.08 ) };
	const darker = { ...base, l: Math.max( 0, base.l - 0.08 ) };
	const colors = [ base, base, lighter, darker, text ];
	return ( { index } ) => colors[ index % colors.length ];
}
