/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { ReactNode } from 'react';
import {
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- Match the other outlet editor popover headers.
	__experimentalInspectorPopoverHeader as InspectorPopoverHeader,
} from '@wordpress/block-editor';
import { Button, Dropdown, VisuallyHidden } from '@wordpress/components';
import { __ } from '@wordpress/i18n';

export default function MarkdownPricePopover( {
	children,
	label,
	disabled,
	renderContent,
}: {
	children: ReactNode;
	label: string;
	disabled: boolean;
	renderContent: ( onClose: () => void ) => ReactNode;
} ) {
	const title = __( 'Price markdown', 'outletpro' );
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
					{ renderContent( onClose ) }
				</>
			) }
		/>
	);
}
