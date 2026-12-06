/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import type { DataRegistry } from '@wordpress/data';
import { getVariationEntity, VARIATION_QUERY } from './variation-entity';
import type { RestProduct, RestVariation } from './types';

export default async function loadVariations(
	product: Pick< RestProduct, 'id' | 'name' >,
	registry: DataRegistry
) {
	const entity = getVariationEntity( product );
	const { kind, name } = entity;
	const args = [ kind, name, VARIATION_QUERY ];
	const data = registry.select( coreStore );
	if ( data.hasStartedResolution( 'getEntityRecords', args ) ) {
		return;
	}
	const actions = registry.dispatch( coreStore );
	actions.startResolution( 'getEntityRecords', args );
	const resolution = data.getResolutionState( 'getEntityRecords', args );
	let lock: unknown;
	try {
		lock = await actions.__unstableAcquireStoreLock(
			coreStore.name,
			[ 'entities', 'records', kind, name ],
			{ exclusive: false }
		);
		if (
			data.getResolutionState( 'getEntityRecords', args ) !== resolution
		) {
			return;
		}
		const parameters = new URLSearchParams( {
			...entity.baseURLParams,
			status: VARIATION_QUERY.status,
			per_page: VARIATION_QUERY.per_page.toString(),
		} );
		const records = await apiFetch< RestVariation[] >( {
			path: `${ entity.baseURL }?${ parameters }`,
		} );
		if (
			data.getResolutionState( 'getEntityRecords', args ) !== resolution
		) {
			return;
		}
		if ( ! Array.isArray( records ) ) {
			throw new Error( 'Variation response is invalid.' );
		}
		registry.batch( () => {
			actions.receiveEntityRecords(
				kind,
				name,
				records,
				VARIATION_QUERY
			);
			actions.finishResolutions(
				'getEntityRecord',
				records.map( ( record ) => [ kind, name, record.id ] )
			);
			actions.finishResolution( 'getEntityRecords', args );
		} );
	} catch ( error ) {
		// eslint-disable-next-line no-console -- Log request failures before showing the safe fallback.
		console.error( 'Variation prices could not be loaded.' );
		if (
			data.getResolutionState( 'getEntityRecords', args ) === resolution
		) {
			actions.failResolution( 'getEntityRecords', args, error );
		}
	} finally {
		if ( lock !== undefined ) {
			actions.__unstableReleaseStoreLock( lock );
		}
	}
}
