/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { store as coreStore } from '@wordpress/core-data';
import { useRegistry, useSelect } from '@wordpress/data';
import { useEffect } from '@wordpress/element';
import { PRODUCT_ENTITY } from './product-entity';
import {
	getVariationEntity,
	registerVariationEntity,
	VARIATION_QUERY,
} from './variation-entity';
import type { RestProduct, RestVariation } from './types';

export default function useVariations( id: number | null ) {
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
	useEffect( () => {
		if ( ! product ) {
			return;
		}
		registerVariationEntity( product, registry );
	}, [ product, registry ] );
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
				VARIATION_QUERY
			);
			return {
				records,
				error:
					records === null &&
					data.hasFinishedResolution( 'getEntityRecords', [
						kind,
						name,
						VARIATION_QUERY,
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
