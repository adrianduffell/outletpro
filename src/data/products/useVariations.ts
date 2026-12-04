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
	invalidateVariationPrices,
	VARIATION_QUERY,
} from './variation-entity';
import type { RestProduct, RestVariation } from './types';

export default function useVariations( id: number | null, settingsKey = '' ) {
	const registry = useRegistry();
	useEffect( () => {
		if ( id === null ) {
			return;
		}
		const entity = getVariationEntity( id );
		registry.batch( () => {
			if (
				registry
					.select( coreStore )
					.getEntityConfig( entity.kind, entity.name ) === undefined
			) {
				registry.dispatch( coreStore ).addEntities( [ entity ] );
			}
			invalidateVariationPrices( id, registry );
		} );
	}, [ id, settingsKey, registry ] );
	const state = useSelect(
		( select ) => {
			if ( id === null ) {
				return { records: null, error: false };
			}
			const data = select( coreStore );
			const { kind, name } = getVariationEntity( id );
			if ( data.getEntityConfig( kind, name ) === undefined ) {
				return { records: null, error: false };
			}
			const product = data.getEntityRecord< RestProduct >(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				id
			);
			const records = data.getEntityRecords< RestVariation >(
				kind,
				name,
				VARIATION_QUERY
			);
			const children =
				records?.filter( ( record ) =>
					product?.variations.includes( record.id )
				) ?? null;
			const loading = ! data.hasFinishedResolution( 'getEntityRecords', [
				kind,
				name,
				VARIATION_QUERY,
			] );
			const error =
				! loading &&
				( children === null ||
					children.length !== product?.variations.length );
			return { records: loading || error ? null : children, error };
		},
		[ id ]
	);
	useEffect( () => {
		if ( state.error ) {
			// eslint-disable-next-line no-console -- Report failed or incomplete REST reads at the UI boundary.
			console.error( 'Variation prices could not be loaded.' );
		}
	}, [ state.error ] );
	return state;
}
