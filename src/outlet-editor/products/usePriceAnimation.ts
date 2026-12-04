/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { store as coreStore } from '@wordpress/core-data';
import { useRegistry } from '@wordpress/data';
import { useEffect, useRef } from '@wordpress/element';
import { range, sparkles } from 'party-js';
import { createSparkleColorSampler } from './sparkle-colors';

export default function usePriceAnimation(
	membership: boolean,
	price: string | null,
	waiting: boolean
) {
	const registry = useRegistry();
	const previous = useRef( { membership, price } );
	const amount = useRef< HTMLModElement >( null );

	useEffect( () => {
		if ( waiting ) {
			return;
		}
		const membershipChanged = previous.current.membership !== membership;
		const priceChanged = previous.current.price !== price;
		previous.current = { membership, price };
		if ( ! membership ) {
			return;
		}
		if ( ! membershipChanged ) {
			return;
		}
		if ( ! priceChanged ) {
			return;
		}
		if ( ! amount.current ) {
			return;
		}
		if ( window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) {
			return;
		}
		const badge = registry
			.select( coreStore )
			.getEditedEntityRecord( 'root', 'site' );
		const background =
			badge && 'outletpro_badge_bg_color' in badge
				? badge.outletpro_badge_bg_color
				: undefined;
		const text =
			badge && 'outletpro_badge_text_color' in badge
				? badge.outletpro_badge_text_color
				: undefined;
		const effect = sparkles( amount.current, {
			reducedMotion: 'skip',
			count: 5,
			startVelocity: range( 50, 100 ),
			size: 20,
			lifetime: 0.6,
			colors: createSparkleColorSampler( background, text ),
		} );
		return () => effect.stop();
	}, [ membership, price, waiting, registry ] );

	return amount;
}
