/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { useEffect, useState } from '@wordpress/element';
import { PRODUCT_ENTITY } from './product-entity';
import type { RestProduct, RestVariation } from './types';

export default function useVariations( id: number | null, settingsKey = '' ) {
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
	const [ state, setState ] = useState< {
		product: RestProduct;
		settingsKey: string;
		records: RestVariation[] | null;
		error: boolean;
	} | null >( null );
	useEffect( () => {
		if ( ! product ) {
			return;
		}
		const controller = new AbortController();
		const query = new URLSearchParams( {
			context: 'edit',
			status: 'any',
			// api-fetch combines every page before resolving this request.
			per_page: '-1',
			_fields: 'id,status,regular_price,sale_price,on_sale',
		} );
		apiFetch< RestVariation[] >( {
			path: `/wc/v3/products/${ product.id }/variations?${ query }`,
			signal: controller.signal,
		} )
			.then( ( records ) => {
				if ( controller.signal.aborted ) {
					return;
				}
				const children = records.filter( ( record ) =>
					product.variations.includes( record.id )
				);
				if ( children.length !== product.variations.length ) {
					throw new Error( 'Variation prices are incomplete.' );
				}
				setState( {
					product,
					settingsKey,
					records: children,
					error: false,
				} );
			} )
			.catch( () => {
				if ( controller.signal.aborted ) {
					return;
				}
				// eslint-disable-next-line no-console -- Log request failures before showing the safe fallback.
				console.error( 'Variation prices could not be loaded.' );
				setState( {
					product,
					settingsKey,
					records: null,
					error: true,
				} );
			} );
		return () => controller.abort();
	}, [ product, settingsKey ] );
	const current =
		state?.product === product && state?.settingsKey === settingsKey;
	return {
		records: current ? ( state?.records ?? null ) : null,
		error: current && state?.error === true,
	};
}
