/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { Button, Tooltip } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import type { MarkdownOption } from './manual-markdown';

export default function MarkdownPriceOptions( {
	options,
	selected,
	disabled,
	onSelect,
	onReset,
	onClose,
}: {
	options: MarkdownOption[];
	selected: number | null;
	disabled: boolean;
	onSelect: ( option: MarkdownOption ) => void;
	onReset: () => void;
	onClose: () => void;
} ) {
	const count = options.length;
	const columns =
		count === 5 || count === 6 ? 3 : Math.max( 1, Math.min( count, 4 ) );
	return (
		<div
			className="outletpro-editor-markdown-options"
			data-columns={ columns }
		>
			{ options.map( ( option, index ) => {
				const isSelected = selected === option.percentage;
				return (
					<Tooltip
						key={ option.percentage }
						placement="bottom"
						text={
							isSelected
								? __( 'Remove markdown', 'outletpro' )
								: undefined
						}
					>
						<Button
							className="outletpro-editor-markdown-option"
							aria-pressed={ isSelected }
							disabled={ disabled || option.disabled }
							onClick={ () => {
								if ( isSelected ) {
									onReset();
								} else {
									onSelect( option );
								}
								onClose();
							} }
						>
							<span
								className="outletpro-editor-markdown-rank"
								aria-hidden="true"
							>
								{ index + 1 }
							</span>
							<span className="outletpro-editor-markdown-price">
								{ option.price }
							</span>
							<span className="outletpro-editor-markdown-percentage">
								{ sprintf(
									/* translators: %d: markdown percentage. */
									__( '%d%% off', 'outletpro' ),
									option.percentage
								) }
							</span>
							<span className="outletpro-editor-markdown-savings">
								{ sprintf(
									/* translators: %s: formatted savings amount or range. */
									__( 'Save %s', 'outletpro' ),
									option.savings
								) }
							</span>
						</Button>
					</Tooltip>
				);
			} ) }
		</div>
	);
}
