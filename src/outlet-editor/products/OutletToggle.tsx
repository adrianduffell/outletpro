/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { FormToggle } from '@wordpress/components';
import { store as coreStore, useEntityRecord } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { decodeEntities } from '@wordpress/html-entities';
import { __, sprintf } from '@wordpress/i18n';
import { PRODUCT_ENTITY } from '../../data/products/product-entity';
import type { RestProduct } from '../../data/products/types';
import type { Product } from './types';
import { getOutletMembershipEdits } from './price-edits';

export default function OutletToggle( { item }: { item: Product } ) {
	const { kind, name } = PRODUCT_ENTITY;
	const { record, edits, edit } = useEntityRecord< RestProduct >(
		kind,
		name,
		item.id
	);
	const saving = useSelect(
		( select ) =>
			select( coreStore ).isSavingEntityRecord( kind, name, item.id ),
		[ kind, name, item.id ]
	);
	return (
		<div className="outletpro-editor-outlet-cell">
			<FormToggle
				aria-label={ sprintf(
					/* translators: %s: product name. */
					__( 'Include %s in outlet', 'outletpro' ),
					decodeEntities( item.name )
				) }
				checked={
					( edits?.outletpro ?? record?.outletpro ?? item.outletpro )
						.is_outlet === true
				}
				disabled={ ! item.canEdit || saving }
				onChange={ ( event ) =>
					edit(
						getOutletMembershipEdits(
							record ?? item,
							edits,
							event.target.checked
						)
					)
				}
			/>
		</div>
	);
}
