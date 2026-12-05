/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { useEffect, useRef } from '@wordpress/element';
import { range, sparkles } from 'party-js';

export default function usePriceAnimation(
	membership: boolean,
	price: string | null,
	waiting: boolean
) {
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
		const styles = window.getComputedStyle( amount.current );
		/* eslint-disable @wordpress/no-unknown-ds-tokens -- CSSOM requires token names to read their computed values. */
		const colors = [
			styles.color,
			styles
				.getPropertyValue(
					'--wpds-color-stroke-surface-neutral-strong'
				)
				.trim(),
			styles
				.getPropertyValue( '--wpds-color-stroke-surface-neutral' )
				.trim(),
		].filter( ( color ) => color !== '' );
		/* eslint-enable @wordpress/no-unknown-ds-tokens */
		const effect = sparkles( amount.current, {
			reducedMotion: 'skip',
			count: 4,
			startVelocity: range( 50, 100 ),
			size: 20,
			lifetime: 0.6,
			colors,
		} );
		return () => effect.stop();
	}, [ membership, price, waiting ] );

	return amount;
}
