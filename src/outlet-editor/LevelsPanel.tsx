/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import type { MouseEvent, ReactNode } from 'react';
import {
	Button,
	DropdownMenu,
	Flex,
	Notice,
	PanelBody,
	SelectControl,
	Spinner,
	ToggleControl,
} from '@wordpress/components';
import { useEffect, useRef, useState } from '@wordpress/element';
import { moreVertical, plus, tag } from '@wordpress/icons';
import { __, sprintf } from '@wordpress/i18n';
import LevelPopover from './LevelPopover';
import updateMarkdownLadder from './update-markdown-ladder';
import type { MarkdownLadder } from '../use-settings/markdown-ladder';
import './markdown-levels.css';

export type LevelsProps = {
	levels: number[] | null;
	error: string;
	onChange: ( levels: number[] ) => void;
	disabled: boolean;
	displayInSaleBadge?: boolean;
	onDisplayInSaleBadgeChange?: ( enabled: boolean ) => void;
	maximumSaleBadgeLevel?: number;
	onMaximumSaleBadgeLevelChange?: ( level: number ) => void;
};

export default function LevelsPanel( {
	levels: unsortedLevels,
	error,
	onChange,
	disabled,
	displayInSaleBadge,
	onDisplayInSaleBadgeChange,
	maximumSaleBadgeLevel,
	onMaximumSaleBadgeLevelChange,
	labels,
	formatLevel,
	formatRemoveLabel,
	min,
	max,
	children,
	schedule,
}: LevelsProps & {
	labels: {
		title: string;
		add: string;
		edit: string;
		input: string;
		duplicate: string;
	};
	formatLevel: ( level: number ) => string;
	formatRemoveLabel: ( level: number ) => string;
	min: number;
	max?: number;
	children?: ReactNode;
	schedule?: {
		ladder: MarkdownLadder;
		onChange: ( ladder: MarkdownLadder ) => void;
	};
} ) {
	const [ editing, setEditing ] = useState<
		| { level: 'add'; anchor: HTMLButtonElement }
		| { level: number; anchor: HTMLButtonElement; value: number }
		| null
	>( null );
	const focusAfterClose = useRef< number | null >( null );
	const pendingChange = useRef< ( ( value?: number ) => void ) | null >(
		null
	);
	useEffect( () => () => pendingChange.current?.(), [] );
	const add = useRef< HTMLButtonElement >( null );
	const levels =
		unsortedLevels === null
			? null
			: [ ...unsortedLevels ].sort( ( first, second ) => first - second );
	const ladder =
		schedule?.ladder.filter( ( [ , level ] ) =>
			levels?.includes( level )
		) ?? [];
	const popoverTitle = editing?.level === 'add' ? labels.add : labels.edit;
	function removeLevel( removedLevel: number ) {
		if ( levels === null ) {
			throw new Error( 'Levels are unavailable.' );
		}
		pendingChange.current = null;
		onChange( levels.filter( ( level ) => level !== removedLevel ) );
		schedule?.onChange( updateMarkdownLadder( ladder, removedLevel ) );
		setEditing( null );
		add.current?.focus();
	}
	function closePopover( restoreFocus: boolean ) {
		if ( editing === null ) {
			return;
		}
		if ( restoreFocus ) {
			if ( editing.level === 'add' ) {
				editing.anchor.focus();
			} else {
				focusAfterClose.current = editing.value;
			}
		}
		const change = pendingChange.current;
		pendingChange.current = null;
		change?.();
		setEditing( null );
	}
	return (
		<PanelBody
			title={ labels.title }
			initialOpen={ false }
			className="outletpro-markdown-levels"
		>
			{ error && (
				<Notice status="error" isDismissible={ false }>
					{ error }
				</Notice>
			) }
			{ ! error && levels === null && <Spinner /> }
			{ ! error && levels !== null && (
				<>
					{ levels.map( ( level ) => {
						const day = ladder.find(
							( [ , percentage ] ) => percentage === level
						)?.[ 0 ];
						return (
							<div
								key={ level }
								className="outletpro-markdown-level-row"
							>
								<Button
									ref={ ( element ) => {
										if (
											element &&
											focusAfterClose.current === level
										) {
											element.focus();
											focusAfterClose.current = null;
										}
									} }
									className="outletpro-markdown-level"
									icon={ tag }
									disabled={ disabled }
									aria-haspopup="dialog"
									aria-expanded={ editing?.level === level }
									onClick={ (
										event: MouseEvent< HTMLButtonElement >
									) => {
										setEditing( {
											level,
											anchor: event.currentTarget,
											value: level,
										} );
									} }
								>
									{ day === undefined
										? formatLevel( level )
										: sprintf(
												/* translators: 1: markdown level label, 2: scheduled day. */
												__(
													'%1$s • Day %2$d',
													'outletpro'
												),
												formatLevel( level ),
												day
											) }
								</Button>
								<DropdownMenu
									className="outletpro-markdown-level-menu"
									icon={ moreVertical }
									label={ __( 'Options', 'outletpro' ) }
									toggleProps={ { disabled } }
									controls={ [
										{
											title: formatRemoveLabel( level ),
											isDisabled: disabled,
											onClick: () => removeLevel( level ),
										},
									] }
								/>
							</div>
						);
					} ) }
					<Button
						ref={ add }
						icon={ plus }
						label={ labels.add }
						variant="primary"
						disabled={ disabled }
						aria-haspopup="dialog"
						aria-expanded={ editing?.level === 'add' }
						onClick={ (
							event: MouseEvent< HTMLButtonElement >
						) => {
							setEditing( {
								level: 'add',
								anchor: event.currentTarget,
							} );
						} }
					/>
					{ children }
					{ onDisplayInSaleBadgeChange && (
						<Flex
							className="outletpro-levels-sale-badge"
							direction="column"
							align="stretch"
							gap={ 3 }
						>
							{ displayInSaleBadge === undefined ? (
								<Spinner />
							) : (
								<ToggleControl
									__nextHasNoMarginBottom
									label={ __(
										'Display in sale badge',
										'outletpro'
									) }
									checked={ displayInSaleBadge }
									onChange={ onDisplayInSaleBadgeChange }
									disabled={ disabled }
								/>
							) }
							{ onMaximumSaleBadgeLevelChange &&
								maximumSaleBadgeLevel !== undefined && (
									<SelectControl
										__nextHasNoMarginBottom
										label={ __(
											'Sale badge maximum',
											'outletpro'
										) }
										value={ String(
											maximumSaleBadgeLevel
										) }
										options={ levels.map( ( level ) => ( {
											label: formatLevel( level ),
											value: String( level ),
										} ) ) }
										disabled={
											disabled ||
											displayInSaleBadge !== true ||
											levels.length === 0
										}
										onChange={ ( value ) => {
											const selected = levels.find(
												( level ) =>
													String( level ) === value
											);
											if ( selected === undefined ) {
												throw new Error(
													'Sale badge maximum price level is invalid.'
												);
											}
											onMaximumSaleBadgeLevelChange(
												selected
											);
										} }
										help={ __(
											'The markdown level will be displayed when the price is above this level.',
											'outletpro'
										) }
									/>
								) }
						</Flex>
					) }
				</>
			) }
			{ editing !== null && levels !== null && (
				<LevelPopover
					key={ editing.level }
					anchor={ editing.anchor }
					title={ popoverTitle }
					label={ labels.input }
					min={ min }
					max={ max }
					mode={ editing.level === 'add' ? 'add' : 'edit' }
					initialValue={
						editing.level === 'add' ? '' : editing.value
					}
					disabled={ disabled }
					schedule={
						schedule && {
							initialDay:
								ladder.find(
									( [ , level ] ) => level === editing.level
								)?.[ 0 ] ?? '',
						}
					}
					validate={ ( value ) =>
						levels.some(
							( level ) =>
								level !== editing.level && level === value
						)
							? labels.duplicate
							: undefined
					}
					onChange={ ( value, day = '' ) => {
						const change = ( nextValue = value ) => {
							onChange(
								[
									...levels.filter(
										( level ) => level !== editing.level
									),
									nextValue,
								].sort( ( first, second ) => first - second )
							);
							schedule?.onChange(
								updateMarkdownLadder(
									ladder,
									editing.level,
									day === '' ? undefined : [ day, nextValue ]
								)
							);
						};
						if ( editing.level === 'add' ) {
							change();
							return;
						}
						pendingChange.current = change;
						setEditing( { ...editing, value } );
					} }
					onClearValue={ () => {
						if ( editing.level === 'add' ) {
							return;
						}
						const value = editing.level;
						const change = pendingChange.current;
						// Restore the amount while retaining schedule edits.
						pendingChange.current = change
							? () => change( value )
							: null;
						setEditing( { ...editing, value } );
					} }
					onClose={ () => closePopover( true ) }
					onFocusOutside={ () => closePopover( false ) }
				/>
			) }
		</PanelBody>
	);
}
