/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { ReactNode } from 'react';
import {
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- Match the other outlet editor popover headers.
	__experimentalInspectorPopoverHeader as InspectorPopoverHeader,
} from '@wordpress/block-editor';
import {
	Button,
	Dropdown,
	Tooltip,
	VisuallyHidden,
} from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import type { MarkdownOption } from './manual-markdown';

export default function MarkdownPricePopover( {
	children,
	label,
	options,
	selected,
	disabled,
	onSelect,
	onReset,
}: {
	children: ReactNode;
	label: string;
	options: MarkdownOption[];
	selected: number | null;
	disabled: boolean;
	onSelect: ( option: MarkdownOption ) => void;
	onReset: () => void;
} ) {
	const title = __( 'Price markdown', 'outletpro' );
	const count = options.length;
	const columns =
		count === 5 || count === 6 ? 3 : Math.max( 1, Math.min( count, 4 ) );
	return (
		<Dropdown
			contentClassName="outletpro-editor-markdown-popover"
			focusOnMount
			popoverProps={ {
				placement: 'top',
				offset: 8,
				shift: true,
				noArrow: true,
				role: 'dialog',
				'aria-label': title,
			} }
			renderToggle={ ( { isOpen, onToggle } ) => (
				<Button
					className="outletpro-editor-price-button"
					variant="tertiary"
					disabled={ disabled }
					aria-haspopup="dialog"
					aria-expanded={ isOpen }
					onClick={ onToggle }
				>
					{ children }{ ' ' }
					<VisuallyHidden as="span">{ label }</VisuallyHidden>
				</Button>
			) }
			renderContent={ ( { onClose } ) => (
				<>
					<InspectorPopoverHeader
						title={ title }
						onClose={ onClose }
					/>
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
											? __(
													'Remove markdown',
													'outletpro'
												)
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
				</>
			) }
		/>
	);
}
