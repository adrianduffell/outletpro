/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { store as coreStore } from '@wordpress/core-data';
import { useRegistry, useSelect } from '@wordpress/data';
import { useLayoutEffect } from '@wordpress/element';
import loadVariations from './load-variations';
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
	useLayoutEffect( () => {
		if ( ! product ) {
			return;
		}
		registerVariationEntity( product, registry );
	}, [ product, registry ] );
	const result = useSelect(
		( select ) => {
			if ( ! product ) {
				return {
					records: null,
					error: false,
					isResolving: id !== null,
					needsResolution: false,
				};
			}
			const data = select( coreStore );
			const { kind, name } = getVariationEntity( product );
			if ( ! data.getEntityConfig( kind, name ) ) {
				return {
					records: null,
					error: false,
					isResolving: true,
					needsResolution: false,
				};
			}
			const args = [ kind, name, VARIATION_QUERY ];
			const started = data.hasStartedResolution(
				'getEntityRecords',
				args
			);
			const error = data.hasResolutionFailed( 'getEntityRecords', args );
			// Start the explicit loader before reading through the resolving selector.
			const records =
				started && ! error
					? data.getEntityRecords< RestVariation >(
							kind,
							name,
							VARIATION_QUERY
						)
					: null;
			return {
				records,
				error,
				isResolving:
					! started || data.isResolving( 'getEntityRecords', args ),
				needsResolution: ! started,
			};
		},
		[ product, id ]
	);
	useLayoutEffect( () => {
		if ( ! product ) {
			return;
		}
		if ( result.needsResolution ) {
			void loadVariations( product, registry );
		}
	}, [ product, registry, result.needsResolution ] );
	return {
		records: result.records,
		error: result.error,
		isResolving: result.isResolving,
	};
}
