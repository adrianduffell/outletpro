/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import {
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- Match WordPress's inspector popovers.
	__experimentalInspectorPopoverHeader as InspectorPopoverHeader,
} from '@wordpress/block-editor';
import { RangeControl } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { calculateMarkdownPrice } from './markdown-price';

export default function MarkdownControl( {
	sale,
	regular,
	markdownLevels,
	precision,
	disabled = false,
	previewSale,
	onChange,
	onClose,
}: {
	sale: string;
	regular: string;
	markdownLevels: number[];
	precision: number;
	disabled?: boolean;
	previewSale?: string;
	onChange: ( value: string ) => void;
	onClose: () => void;
} ) {
	const [ initialSale ] = useState( sale );
	const [ initialPreviewSale ] = useState( previewSale );
	const [ chosenLevel, setChosenLevel ] = useState< number | null >();
	const options = getSalePriceOptions(
		regular,
		initialSale,
		markdownLevels,
		precision,
		initialPreviewSale
	);
	const hasOther = options.some( ( option ) => option.level === null );
	const sliderDisabled =
		disabled ||
		! options.some(
			( option ) => option.level !== null && option.level > 0
		);
	const chosenIndex = options.findIndex(
		( option ) => option.level === chosenLevel
	);
	const matched =
		chosenIndex === -1
			? options.findIndex(
					( option ) =>
						option.price ===
							( initialPreviewSale ?? initialSale ) ||
						parseFloat( option.price ) ===
							parseFloat( initialPreviewSale ?? initialSale )
				)
			: chosenIndex;
	const selected =
		matched === -1
			? options.findIndex( ( option ) => option.level === null )
			: matched;
	const selectedLevel = options[ selected ].level;
	let selectedLabel: string = __( 'Other', 'outletpro' );
	if ( selectedLevel !== null ) {
		selectedLabel =
			selectedLevel === 0
				? __( 'None', 'outletpro' )
				: sprintf(
						/* translators: %d: selected markdown percentage. */
						__( '%d%% off', 'outletpro' ),
						selectedLevel
					);
	}
	return (
		<div
			style={ {
				boxSizing: 'border-box',
				width: hasOther ? 400 : 360,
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
					min={ 0 }
					max={ Math.max( options.length - 1, 1 ) }
					aria-valuemax={ options.length - 1 }
					step={ 1 }
					value={ selected }
					aria-valuetext={ selectedLabel }
					withInputField={ false }
					showTooltip={ false }
					disabled={ sliderDisabled }
					marks={ options.map( ( option, index ) => {
						let label: string | undefined;
						if ( option.level === null ) {
							label = __( 'Other', 'outletpro' );
						} else if ( option.level !== 0 ) {
							label = `${ option.level }%`;
						}
						return { value: index, label };
					} ) }
					onChange={ ( index ) => {
						if ( sliderDisabled ) {
							return;
						}
						if ( index === undefined ) {
							return;
						}
						const option = options[ index ];
						if ( option === undefined ) {
							throw new Error( 'Markdown level is unavailable.' );
						}
						const amount = parseFloat( option.price );
						const canApply =
							option.price === '' ||
							( amount > 0 &&
								amount < parseFloat( regular ) &&
								( option.price.split( '.' )[ 1 ]?.length ??
									0 ) <= precision );
						if ( ! canApply ) {
							return;
						}
						setChosenLevel( option.level );
						const unchanged =
							option.price === ( previewSale ?? sale ) ||
							amount === parseFloat( previewSale ?? sale );
						if ( ! unchanged ) {
							onChange( option.price );
						}
					} }
					__nextHasNoMarginBottom
				/>
			</div>
		</div>
	);
}

function getSalePriceOptions(
	regularPrice: string,
	salePrice: string,
	levels: number[],
	precision: number,
	previewSale?: string
): { level: number | null; price: string }[] {
	// Calculate each candidate independently of outlet membership or an active sale.
	const product = {
		type: 'simple',
		outletpro: { is_outlet: false },
		regular_price: regularPrice,
		sale_price: '',
		on_sale: false,
	};
	const options: { level: number | null; price: string }[] = [
		{ level: 0, price: '' },
		...[ ...new Set( levels ) ]
			.sort( ( first, second ) => first - second )
			.flatMap( ( level ) => {
				const price = calculateMarkdownPrice(
					product,
					{
						outletpro_auto_markdown: true,
						outletpro_markdown_levels: [ level ],
					},
					precision
				);
				if ( price === null ) {
					return [];
				}
				if ( price.sale <= 0 ) {
					return [];
				}
				if ( price.sale >= parseFloat( regularPrice ) ) {
					return [];
				}
				return [ { level, price: price.sale.toFixed( precision ) } ];
			} ),
	];
	const matches = options.some(
		( option ) =>
			option.price === salePrice ||
			parseFloat( option.price ) === parseFloat( salePrice )
	);
	const previewMatches =
		previewSale === undefined ||
		options.some(
			( option ) =>
				option.price === previewSale ||
				parseFloat( option.price ) === parseFloat( previewSale )
		);
	if ( matches && previewMatches ) {
		return options;
	}
	return [
		...options,
		{
			level: null,
			price:
				matches && previewSale !== undefined ? previewSale : salePrice,
		},
	].sort(
		( first, second ) =>
			parseFloat( second.price === '' ? regularPrice : second.price ) -
			parseFloat( first.price === '' ? regularPrice : first.price )
	);
}
