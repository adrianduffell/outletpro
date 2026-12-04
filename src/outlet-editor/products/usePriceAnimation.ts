/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { useEffect, useRef, useState } from '@wordpress/element';
import { gradient, range, sparkles } from 'party-js';
import type { AnimationEvent } from 'react';

export default function usePriceAnimation(
	membership: boolean,
	price: string | null,
	waiting: boolean
) {
	const previous = useRef( { membership, price } );
	const amount = useRef< HTMLModElement >( null );
	const [ shimmer, setShimmer ] = useState( 0 );

	useEffect( () => {
		if ( waiting ) {
			return;
		}
		const membershipChanged = previous.current.membership !== membership;
		const priceChanged = previous.current.price !== price;
		previous.current = { membership, price };
		if ( ! membership ) {
			setShimmer( 0 );
			return;
		}
		if ( ! membershipChanged ) {
			setShimmer( 0 );
			return;
		}
		if ( ! priceChanged ) {
			setShimmer( 0 );
			return;
		}
		if ( ! amount.current ) {
			return;
		}
		if ( window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) {
			return;
		}
		setShimmer( ( current ) => current + 1 );
		const effect = sparkles( amount.current, {
			reducedMotion: 'skip',
			count: 3,
			startVelocity: range( 50, 100 ),
			size: 20,
			lifetime: range( 0.35, 0.7 ),
			colors: gradient( [ '#ff5a5f', '#ffb400' ] ),
		} );
		return () => effect.stop();
	}, [ membership, price, waiting ] );

	return {
		ref: amount,
		key: shimmer,
		className: shimmer > 0 ? 'outletpro-editor-price-shimmer' : undefined,
		onAnimationEnd: ( event: AnimationEvent< HTMLModElement > ) => {
			if ( event.animationName === 'outletpro-price-shimmer' ) {
				setShimmer( 0 );
			}
		},
	};
}
