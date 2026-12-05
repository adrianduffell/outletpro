/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { FormToggle } from '@wordpress/components';
import { store as coreStore, useEntityProp } from '@wordpress/core-data';
import { useDispatch, useSelect } from '@wordpress/data';
import { decodeEntities } from '@wordpress/html-entities';
import { __, sprintf } from '@wordpress/i18n';
import { PRODUCT_ENTITY } from '../../data/products/product-entity';
import type { RestProduct } from '../../data/products/types';
import type { Product } from './types';

export default function OutletToggle( { item }: { item: Product } ) {
	const { kind, name } = PRODUCT_ENTITY;
	const [ outletpro, setOutletpro ] = useEntityProp(
		kind,
		name,
		'outletpro',
		item.id
	);
	const { saving, saved, edits } = useSelect(
		( select ) => {
			const data = select( coreStore );
			return {
				saving: data.isSavingEntityRecord( kind, name, item.id ),
				saved: data.getEntityRecord< RestProduct >(
					kind,
					name,
					item.id
				),
				edits: data.getEntityRecordEdits( kind, name, item.id ),
			};
		},
		[ kind, name, item.id ]
	);
	const { editEntityRecord } = useDispatch( coreStore );
	return (
		<div className="outletpro-editor-outlet-cell">
			<FormToggle
				aria-label={ sprintf(
					/* translators: %s: product name. */
					__( 'Include %s in outlet', 'outletpro' ),
					decodeEntities( item.name )
				) }
				checked={ outletpro?.is_outlet === true }
				disabled={ ! item.canEdit || saving }
				onChange={ ( event ) => {
					setOutletpro( {
						...outletpro,
						is_outlet: event.target.checked,
					} );

					// Clear any pending entity record changes.
					if ( ! event.target.checked ) {
						const savedFlag = ( saved ?? item ).meta_data.find(
							( meta ) =>
								meta.key === '_outletpro_disable_auto_markdown'
						);
						editEntityRecord( kind, name, item.id, {
							sale_price: undefined,
							date_on_sale_from: undefined,
							date_on_sale_to: undefined,
							meta_data: edits?.meta_data?.flatMap(
								(
									meta: RestProduct[ 'meta_data' ][ number ]
								) => {
									if (
										meta.key !==
										'_outletpro_disable_auto_markdown'
									) {
										return [ meta ];
									}
									return savedFlag ? [ savedFlag ] : [];
								}
							),
						} );
					}
				} }
			/>
		</div>
	);
}
