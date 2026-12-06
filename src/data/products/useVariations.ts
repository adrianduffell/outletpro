/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { store as coreStore } from '@wordpress/core-data';
import { useRegistry, useSelect } from '@wordpress/data';
import { useEffect, useRef } from '@wordpress/element';
import { PRODUCT_ENTITY } from './product-entity';
import {
	getVariationEntity,
	registerVariationEntity,
} from './variation-entity';
import type { RestProduct, RestVariation } from './types';

const query = { status: 'publish', per_page: -1 };

export default function useVariations( id: number | null, settingsKey = '' ) {
	const registry = useRegistry();
	const product = useSelect(
		( select ) =>
			id === null
				? null
				: select( coreStore ).getEntityRecord< RestProduct >(
						PRODUCT_ENTITY.kind,
						PRODUCT_ENTITY.name,
						id
					),
		[ id ]
	);
	const previous = useRef( { product, settingsKey } );
	useEffect( () => {
		if ( ! product ) {
			return;
		}
		registerVariationEntity( product, registry );
		const entity = getVariationEntity( product );
		if ( previous.current.product?.id === product.id ) {
			if (
				previous.current.product !== product ||
				previous.current.settingsKey !== settingsKey
			) {
				// Refresh saved automatic prices without discarding drafts.
				registry
					.dispatch( coreStore )
					.invalidateResolution( 'getEntityRecords', [
						entity.kind,
						entity.name,
						query,
					] );
			}
		}
		previous.current = { product, settingsKey };
	}, [ product, settingsKey, registry ] );
	const result = useSelect(
		( select ) => {
			if ( ! product ) {
				return { records: null, error: false };
			}
			const data = select( coreStore );
			const { kind, name } = getVariationEntity( product );
			if ( ! data.getEntityConfig( kind, name ) ) {
				return { records: null, error: false };
			}
			const records = data.getEntityRecords< RestVariation >(
				kind,
				name,
				query
			);
			return {
				records,
				error:
					records === null &&
					data.hasFinishedResolution( 'getEntityRecords', [
						kind,
						name,
						query,
					] ),
			};
		},
		[ product ]
	);
	useEffect( () => {
		if ( result.error ) {
			// eslint-disable-next-line no-console -- Log request failures before showing the safe fallback.
			console.error( 'Variation prices could not be loaded.' );
		}
	}, [ result.error ] );
	return result;
}
