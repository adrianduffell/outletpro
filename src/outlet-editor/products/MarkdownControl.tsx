/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import {
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- Match WordPress's inspector popovers.
	__experimentalInspectorPopoverHeader as InspectorPopoverHeader,
} from '@wordpress/block-editor';
import { RangeControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import type { MarkdownOption } from './price-display';

export default function MarkdownControl( {
	options,
	selectedLevel,
	disabled = false,
	onSelect,
	onClose,
}: {
	options: MarkdownOption[];
	selectedLevel: number | null;
	disabled?: boolean;
	onSelect: ( level: number ) => void;
	onClose: () => void;
} ) {
	const selected = options.findIndex(
		( option ) => option.level === selectedLevel
	);
	const labels = options.map( ( { level } ) => {
		if ( level === null ) {
			return __( 'Other', 'outletpro' );
		}
		if ( level === 0 ) {
			return __( 'None', 'outletpro' );
		}
		return `${ level }%`;
	} );
	return (
		<div
			style={ {
				width: selectedLevel === null ? 400 : 360,
				maxWidth: 'calc(100vw - 32px)',
			} }
		>
			<InspectorPopoverHeader
				title={ __( 'Price markdown', 'outletpro' ) }
				onClose={ onClose }
			/>
			<div
				style={ {
					paddingInline: '0 12px',
					marginTop: 16,
					marginBottom: 24,
				} }
			>
				<RangeControl
					label={ __( 'Markdown level', 'outletpro' ) }
					hideLabelFromVision
					max={ options.length - 1 }
					value={ selected }
					aria-valuetext={ labels[ selected ] }
					withInputField={ false }
					showTooltip={ false }
					disabled={ disabled }
					marks={ options.map( ( option, index ) => ( {
						value: index,
						label: option.level === 0 ? undefined : labels[ index ],
					} ) ) }
					onChange={ ( index ) => {
						if ( index === undefined ) {
							return;
						}
						const option = options[ index ];
						if ( option === undefined ) {
							throw new Error( 'Markdown level is unavailable.' );
						}
						if ( option.level === null ) {
							return;
						}
						onSelect( option.level );
					} }
				/>
			</div>
		</div>
	);
}
