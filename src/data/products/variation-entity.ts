/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { store as coreStore } from '@wordpress/core-data';
import { dispatch, select, subscribe } from '@wordpress/data';
import { decodeEntities } from '@wordpress/html-entities';
import { __, sprintf } from '@wordpress/i18n';
import { PRODUCT_ENTITY } from './product-entity';
import type { RestProduct } from './types';

export const VARIATION_QUERY = { status: 'publish', per_page: -1 };

function getSavedMarkdownSettingsKey( registry: { select: typeof select } ) {
	const data = registry.select( coreStore );
	if ( ! data.hasEntityRecord( 'root', 'site' ) ) {
		return '';
	}
	const settings = data.getEntityRecord< Record< string, unknown > >(
		'root',
		'site'
	);
	return JSON.stringify( [
		settings?.outletpro_auto_markdown,
		settings?.outletpro_markdown_levels,
	] );
}

export function getVariationEntity(
	product: Pick< RestProduct, 'id' | 'name' >
) {
	return {
		kind: 'outletpro',
		name: `product-variation-${ product.id }`,
		label: __( 'Product variations', 'outletpro' ),
		getTitle: ( record: { id: number } ) =>
			sprintf(
				/* translators: 1: product name, 2: variation ID. */
				__( '%1$s — Variation #%2$d', 'outletpro' ),
				decodeEntities( product.name ),
				record.id
			),
		baseURL: `/wc/v3/products/${ product.id }/variations`,
		baseURLParams: {
			context: 'edit',
			_fields: 'id,regular_price,sale_price,on_sale',
		},
	};
}

export function registerVariationEntity(
	product: Pick< RestProduct, 'id' | 'name' >,
	registry = { dispatch, select, subscribe }
) {
	const entity = getVariationEntity( product );
	if (
		registry.select( coreStore ).getEntityConfig( entity.kind, entity.name )
	) {
		return;
	}
	registry.dispatch( coreStore ).addEntities( [ entity ] );
	const data = registry.select( coreStore );
	const { kind, name } = PRODUCT_ENTITY;
	let wasSaving = data.isSavingEntityRecord( kind, name, product.id );
	let settingsKey = getSavedMarkdownSettingsKey( registry );
	// Watch for successful parent saves.
	registry.subscribe( () => {
		const saving = data.isSavingEntityRecord( kind, name, product.id );
		const saved =
			wasSaving &&
			! saving &&
			! data.getLastEntitySaveError( kind, name, product.id );
		wasSaving = saving;
		const nextSettingsKey = getSavedMarkdownSettingsKey( registry );
		const settingsChanged = settingsKey !== nextSettingsKey;
		settingsKey = nextSettingsKey;
		if ( saved || settingsChanged ) {
			// Refresh server-calculated prices without discarding variation drafts.
			registry
				.dispatch( coreStore )
				.invalidateResolution( 'getEntityRecords', [
					entity.kind,
					entity.name,
					VARIATION_QUERY,
				] );
		}
	}, coreStore );
}
