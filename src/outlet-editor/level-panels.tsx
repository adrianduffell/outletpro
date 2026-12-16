/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { __, sprintf } from '@wordpress/i18n';
import { Icon, ToggleControl } from '@wordpress/components';
import { createInterpolateElement } from '@wordpress/element';
import { Link } from '@wordpress/ui';
import LevelsPanel, { type LevelsProps } from './LevelsPanel';
import { formatPrice } from './currency';
import SparklesIcon from './sparkles-icon';
import type { MarkdownLadder } from '../use-settings/markdown-ladder';

export function MarkdownLevels( {
	autoMarkdown,
	onAutoMarkdownChange,
	markdownLadder,
	onMarkdownLadderChange,
	...props
}: LevelsProps & {
	autoMarkdown?: boolean;
	onAutoMarkdownChange?: ( value: boolean ) => void;
	markdownLadder?: MarkdownLadder;
	onMarkdownLadderChange?: ( value: MarkdownLadder ) => void;
} ) {
	return (
		<section aria-label={ __( 'Markdown Levels', 'outletpro' ) }>
			<LevelsPanel
				{ ...props }
				schedule={
					onMarkdownLadderChange
						? {
								ladder: markdownLadder ?? [],
								onChange: onMarkdownLadderChange,
							}
						: undefined
				}
				labels={ {
					title: __( 'Markdown Levels', 'outletpro' ),
					add: __( 'Add markdown level', 'outletpro' ),
					edit: __( 'Markdown level', 'outletpro' ),
					input: __( 'Percentage', 'outletpro' ),
					duplicate: __(
						'This markdown level already exists.',
						'outletpro'
					),
				} }
				min={ 1 }
				max={ 100 }
				formatLevel={ ( level ) =>
					sprintf(
						/* translators: %d: markdown percentage. */
						__( '%d%% off', 'outletpro' ),
						level
					)
				}
				formatRemoveLabel={ ( level ) =>
					sprintf(
						/* translators: %d: markdown percentage. */
						__( 'Remove %d%% off', 'outletpro' ),
						level
					)
				}
			>
				{ onAutoMarkdownChange && (
					<ToggleControl
						className="outletpro-auto-markdown"
						label={
							<span className="outletpro-auto-markdown-label">
								{ __( 'Enable Auto-Markdown', 'outletpro' ) }
								<Icon
									icon={ SparklesIcon }
									size={ 16 }
									aria-hidden="true"
								/>
							</span>
						}
						checked={ autoMarkdown ?? false }
						onChange={ onAutoMarkdownChange }
						disabled={ props.disabled }
						__nextHasNoMarginBottom
						help={ createInterpolateElement(
							__(
								'Automatically set prices on outlet products. <learnMore>Learn more</learnMore>',
								'outletpro'
							),
							{
								learnMore: (
									<Link href="https://outletpro.zip/auto-markdown" />
								),
							}
						) }
					/>
				) }
			</LevelsPanel>
		</section>
	);
}

export function PriceLevels( props: LevelsProps ) {
	function formatLevel( level: number ) {
		return sprintf(
			/* translators: %s: formatted price. */
			__( 'Under %s', 'outletpro' ),
			formatPrice( level, window.wc.wcSettings.CURRENCY )
		);
	}
	return (
		<section aria-label={ __( 'Price Levels', 'outletpro' ) }>
			<LevelsPanel
				{ ...props }
				labels={ {
					title: __( 'Price Levels', 'outletpro' ),
					add: __( 'Add price level', 'outletpro' ),
					edit: __( 'Price level', 'outletpro' ),
					input: __( 'Price', 'outletpro' ),
					duplicate: __(
						'This price level already exists.',
						'outletpro'
					),
				} }
				min={ 1 }
				formatLevel={ formatLevel }
				formatRemoveLabel={ ( level ) =>
					sprintf(
						/* translators: %s: price level label. */
						__( 'Remove %s', 'outletpro' ),
						formatLevel( level )
					)
				}
			/>
		</section>
	);
}
