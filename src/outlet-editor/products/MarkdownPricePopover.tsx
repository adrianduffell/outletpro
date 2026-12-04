/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { ReactNode } from 'react';
import {
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- Match the other outlet editor popover headers.
	__experimentalInspectorPopoverHeader as InspectorPopoverHeader,
} from '@wordpress/block-editor';
import { Button, Dropdown, Icon } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import { check } from '@wordpress/icons';
import type { MarkdownOption } from './markdown-options';

export default function MarkdownPricePopover( {
	children,
	label,
	options,
	selected,
	disabled,
	onSelect,
}: {
	children: ReactNode;
	label: string;
	options: MarkdownOption[];
	selected?: number;
	disabled: boolean;
	onSelect: ( option: MarkdownOption ) => void;
} ) {
	const title = __( 'Price markdown', 'outletpro' );
	return (
		<Dropdown
			contentClassName="outletpro-editor-markdown-popover"
			focusOnMount="firstInputElement"
			popoverProps={ {
				placement: 'bottom',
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
					aria-label={ label }
					disabled={ disabled }
					aria-haspopup="dialog"
					aria-expanded={ isOpen }
					onClick={ onToggle }
				>
					{ children }
				</Button>
			) }
			renderContent={ ( { onClose } ) => (
				<>
					<InspectorPopoverHeader
						title={ title }
						onClose={ onClose }
					/>
					<div className="outletpro-editor-markdown-options">
						{ options.map( ( option, index ) => (
							<Button
								key={ option.percentage }
								className="outletpro-editor-markdown-option"
								aria-pressed={ selected === option.percentage }
								disabled={ disabled }
								onClick={ () => {
									onSelect( option );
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
								{ selected === option.percentage && (
									<Icon
										icon={ check }
										className="outletpro-editor-markdown-check"
									/>
								) }
							</Button>
						) ) }
					</div>
				</>
			) }
		/>
	);
}
