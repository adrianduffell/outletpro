/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { MouseEvent, ReactNode } from 'react';
import { Button, Notice, Spinner } from '@wordpress/components';
import { store as coreStore } from '@wordpress/core-data';
import { useDispatch, useSelect } from '@wordpress/data';
import {
	EntitiesSavedStates,
	UnsavedChangesWarning,
	useEntitiesSavedStatesIsDirty,
} from '@wordpress/editor';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { InlineNotices, SnackbarNotices } from '@wordpress/notices';
import EditorFrame from './EditorFrame';
import PageDetails from './PageDetails';
import { MarkdownLevels, PriceLevels } from './level-panels';
import useOutletPage from './useOutletPage';
import useSettings from '../use-settings';
import BadgeSettings from '../settings-sidebar/BadgeSettings';
import MessageSettings from '../settings-sidebar/MessageSettings';
import { getErrorMessage } from './error-message';
import type { EditorConfig } from './types';
import buildSaleBadgeRules from './build-sale-badge-rules';
import parseSaleBadgeRule from './parse-sale-badge-rule';

export type EditorState = { busy: boolean; disabled: boolean };
type ReviewedEntity = { kind: string; name: string; key?: number | string };

export default function OutletEditor( {
	config,
	workspace,
	settingsPanels,
}: {
	config: EditorConfig;
	workspace?: ( state: EditorState ) => ReactNode;
	settingsPanels?: ( state: EditorState ) => ReactNode;
} ) {
	const details = useOutletPage( config.pageId );
	const outletSettings = useSettings();
	const {
		markdownLevels,
		setMarkdownLevels,
		priceLevels,
		setPriceLevels,
		saleBadgeRules,
		setSaleBadgeRules,
	} = outletSettings;
	const rules = saleBadgeRules?.map( parseSaleBadgeRule );
	const priceRule = rules?.find( ( rule ) => rule.type === 'price' );
	const displayPrice = rules?.some( ( rule ) => rule.type === 'price' );
	const displayMarkdown = rules?.some( ( rule ) => rule.type === 'markdown' );
	const sortedPrices = priceLevels
		?.slice()
		.sort( ( first, second ) => first - second );
	const count = sortedPrices?.length ?? 0;
	const lastRank = count === 0 ? 2 : count;
	const maximumRank =
		priceRule === undefined
			? Math.min( 2, lastRank )
			: ( priceRule.end ?? lastRank );
	const maximumLevel =
		sortedPrices?.[ Math.min( maximumRank, count ) - 1 ] ?? 0;
	const { editEntityRecord } = useDispatch( coreStore );
	const { isDirty } = useEntitiesSavedStatesIsDirty();
	const { busy, hasSettings, settingsFailure } = useSelect(
		( select ) => {
			const core = select( coreStore );
			return {
				hasSettings: !! core.getEntityRecord( 'root', 'site' ),
				busy:
					core.isSavingEntityRecord( 'root', 'site' ) ||
					core.isSavingEntityRecord(
						'postType',
						'page',
						config.pageId
					),
				settingsFailure: core.getResolutionError( 'getEntityRecord', [
					'root',
					'site',
				] ),
			};
		},
		[ config.pageId ]
	);
	const [ reviewing, setReviewing ] = useState( false );
	const trigger = useRef< HTMLElement | null >( null );
	const pendingStatus = useRef< { status: unknown; date: unknown } | null >(
		null
	);
	const state = { busy, disabled: busy };
	const savingDraft =
		details.status === 'draft' && details.page?.status !== 'draft';
	const publishing =
		details.page !== null &&
		details.page.status !== 'publish' &&
		config.canPublish &&
		! savingDraft;
	useEffect( () => {
		if ( reviewing ) {
			return;
		}
		if ( busy ) {
			return;
		}
		if ( trigger.current === null ) {
			return;
		}
		if (
			trigger.current.isConnected &&
			! trigger.current.hasAttribute( 'disabled' )
		) {
			trigger.current.focus();
		} else {
			document
				.getElementById( 'outletpro-editor-settings-toggle' )
				?.focus();
		}
	}, [ reviewing, busy ] );
	function review( nextStatus?: 'publish' | 'draft', button?: HTMLElement ) {
		trigger.current =
			button ??
			document.getElementById( 'outletpro-editor-settings-toggle' );
		if ( nextStatus !== undefined ) {
			if ( ! config.canPublish ) {
				throw new Error( 'Outlet page publishing is not permitted.' );
			}
		}
		pendingStatus.current = details.prepareSave( nextStatus );
		setReviewing( true );
	}
	function closeReview( savedEntities?: ReviewedEntity[] ) {
		const pageSelected = savedEntities?.some(
			( entity ) =>
				entity.kind === 'postType' &&
				entity.name === 'page' &&
				entity.key === config.pageId
		);
		if ( ! pageSelected ) {
			if ( pendingStatus.current !== null ) {
				editEntityRecord(
					'postType',
					'page',
					config.pageId,
					pendingStatus.current
				);
			}
		}
		pendingStatus.current = null;
		setReviewing( false );
	}
	return (
		<EditorFrame
			title={ details.title || undefined }
			link={ details.page?.link }
			disabled={ busy }
			notices={
				<>
					<InlineNotices />
					<SnackbarNotices />
				</>
			}
			workspace={
				<>
					<UnsavedChangesWarning />
					{ details.error && (
						<Notice status="error" isDismissible={ false }>
							{ details.error }
						</Notice>
					) }
					{ workspace?.( state ) }
				</>
			}
			settings={
				<>
					<PageDetails
						{ ...details }
						disabled={ busy }
						onTitleChange={ details.setTitle }
						onSlugChange={ details.setSlug }
						onStatusChange={
							config.canPublish ? details.setStatus : undefined
						}
					/>
					<MarkdownLevels
						levels={ markdownLevels ?? null }
						markdownLadder={ outletSettings.markdownLadder }
						onMarkdownLadderChange={
							outletSettings.setMarkdownLadder
						}
						autoMarkdown={ outletSettings.autoMarkdown }
						onAutoMarkdownChange={ outletSettings.setAutoMarkdown }
						error={
							settingsFailure
								? getErrorMessage(
										settingsFailure,
										__(
											'Markdown levels could not be loaded.',
											'outletpro'
										)
									)
								: ''
						}
						onChange={ setMarkdownLevels }
						displayInSaleBadge={ displayMarkdown }
						onDisplayInSaleBadgeChange={ ( enabled ) =>
							setSaleBadgeRules(
								buildSaleBadgeRules(
									displayPrice === true,
									enabled,
									maximumRank
								)
							)
						}
						disabled={ busy }
					/>
					<PriceLevels
						levels={ priceLevels ?? null }
						error={
							settingsFailure
								? getErrorMessage(
										settingsFailure,
										__(
											'Price levels could not be loaded.',
											'outletpro'
										)
									)
								: ''
						}
						onChange={ setPriceLevels }
						displayInSaleBadge={ displayPrice }
						onDisplayInSaleBadgeChange={ ( enabled ) =>
							setSaleBadgeRules(
								buildSaleBadgeRules(
									enabled,
									displayMarkdown === true,
									maximumRank
								)
							)
						}
						maximumSaleBadgeLevel={ maximumLevel }
						onMaximumSaleBadgeLevelChange={ ( value ) => {
							const rank =
								( sortedPrices?.indexOf( value ) ?? -1 ) + 1;
							setSaleBadgeRules(
								buildSaleBadgeRules(
									displayPrice === true,
									displayMarkdown === true,
									rank
								)
							);
						} }
						disabled={ busy }
					/>
					{ settingsPanels?.( state ) }
				</>
			}
			badgeSettings={
				<>
					{ settingsFailure && (
						<Notice status="error" isDismissible={ false }>
							{ getErrorMessage(
								settingsFailure,
								__(
									'Badge settings could not be loaded.',
									'outletpro'
								)
							) }
						</Notice>
					) }
					{ ! settingsFailure && ! hasSettings && <Spinner /> }
					{ ! settingsFailure && hasSettings && (
						<fieldset
							className="outletpro-editor-badge-settings"
							aria-label={ __( 'Badge settings', 'outletpro' ) }
							disabled={ busy }
						>
							<BadgeSettings settings={ outletSettings } />
						</fieldset>
					) }
				</>
			}
			messageSettings={
				<>
					{ settingsFailure && (
						<Notice status="error" isDismissible={ false }>
							{ getErrorMessage(
								settingsFailure,
								__(
									'Message settings could not be loaded.',
									'outletpro'
								)
							) }
						</Notice>
					) }
					{ ! settingsFailure && ! hasSettings && <Spinner /> }
					{ ! settingsFailure && hasSettings && (
						<fieldset
							className="outletpro-editor-message-settings"
							aria-label={ __( 'Message settings', 'outletpro' ) }
							disabled={ busy }
						>
							<MessageSettings settings={ outletSettings } />
						</fieldset>
					) }
				</>
			}
			actions={
				<Button
					variant="primary"
					size="compact"
					disabled={
						details.page === null ||
						!! details.error ||
						busy ||
						( ! publishing && ! isDirty )
					}
					isBusy={ busy }
					onClick={ ( event: MouseEvent< HTMLButtonElement > ) =>
						review(
							publishing ? 'publish' : undefined,
							event.currentTarget
						)
					}
				>
					{ publishing
						? __( 'Publish', 'outletpro' )
						: __( 'Save', 'outletpro' ) }
				</Button>
			}
			review={
				reviewing ? (
					<EntitiesSavedStates close={ closeReview } renderDialog />
				) : undefined
			}
			onCloseReview={ closeReview }
		/>
	);
}
