/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import {
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis -- Match the header used by WordPress's slug popover.
	__experimentalInspectorPopoverHeader as InspectorPopoverHeader,
} from '@wordpress/block-editor';
import {
	BaseControl,
	Button,
	Popover,
	ToggleControl,
} from '@wordpress/components';
import { useId, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

export default function LevelPopover( {
	anchor,
	title,
	label,
	min,
	max,
	mode,
	initialValue,
	schedule,
	validate,
	disabled = false,
	onChange,
	onClearValue,
	onClose,
	onFocusOutside,
}: {
	anchor: HTMLElement;
	title: string;
	label: string;
	min: number;
	max?: number;
	mode: 'add' | 'edit';
	initialValue: number | '';
	schedule?: {
		initialDay: number | '';
	};
	validate?: ( value: number ) => string | undefined;
	disabled?: boolean;
	onChange: ( value: number, day?: number | '' ) => void;
	onClearValue?: () => void;
	onClose: () => void;
	onFocusOutside?: () => void;
} ) {
	const [ value, setValue ] = useState( initialValue );
	const [ day, setDay ] = useState( schedule?.initialDay ?? '' );
	const [ scheduleEnabled, setScheduleEnabled ] = useState( day !== '' );
	const id = useId();
	const dayId = useId();
	function getDayError( nextDay: number | '' ) {
		if ( nextDay === '' ) {
			return '';
		}
		const validDay =
			Number.isInteger( nextDay ) && nextDay >= 1 && nextDay <= 999;
		if ( ! validDay ) {
			return __( 'Enter a whole number from 1 to 999.', 'outletpro' );
		}
		return '';
	}
	const dayError = getDayError( day );
	function changeValue( nextValue: number, nextDay = day ) {
		if ( schedule ) {
			onChange( nextValue, nextDay );
			return;
		}
		onChange( nextValue );
	}
	const validNumber =
		typeof value === 'number' &&
		Number.isInteger( value ) &&
		value >= min &&
		( max === undefined || value <= max );
	let validationError = '';
	if ( value !== '' ) {
		if ( validNumber ) {
			validationError = validate?.( value ) ?? '';
		} else if ( max === undefined ) {
			validationError = sprintf(
				/* translators: %d: minimum level. */
				__( 'Enter a whole number of at least %d.', 'outletpro' ),
				min
			);
		} else {
			validationError = sprintf(
				/* translators: 1: minimum level, 2: maximum level. */
				__( 'Enter a whole number from %1$d to %2$d.', 'outletpro' ),
				min,
				max
			);
		}
	}
	const valid = validNumber && ! validationError;
	return (
		<Popover
			anchor={ anchor }
			placement="left-start"
			offset={ 8 }
			shift
			resize={ false }
			noArrow
			focusOnMount="firstInputElement"
			onClose={ onClose }
			onFocusOutside={ onFocusOutside }
			role="dialog"
			aria-label={ title }
		>
			<div
				style={ {
					width: 280,
					maxWidth: 'calc(100vw - 32px)',
					padding: 16,
				} }
			>
				<InspectorPopoverHeader title={ title } onClose={ onClose } />
				<form
					style={ { marginTop: 16 } }
					onSubmit={ ( event ) => {
						event.preventDefault();
						if ( disabled ) {
							return;
						}
						if ( ! valid ) {
							return;
						}
						if ( dayError ) {
							return;
						}
						if ( typeof value !== 'number' ) {
							return;
						}
						if ( mode === 'add' ) {
							changeValue( value );
						}
						onClose();
					} }
				>
					<BaseControl
						id={ id }
						label={ label }
						hideLabelFromVision
						help={ validationError }
					>
						<input
							id={ id }
							className="components-text-control__input"
							type="number"
							min={ min }
							max={ max }
							step={ 1 }
							required
							value={ value }
							disabled={ disabled }
							aria-invalid={ value !== '' && ! valid }
							aria-describedby={
								validationError ? `${ id }__help` : undefined
							}
							onChange={ ( event ) => {
								const next =
									event.currentTarget.value === ''
										? ''
										: event.currentTarget.valueAsNumber;
								setValue( next );
								if ( mode === 'add' ) {
									return;
								}
								if ( next === '' ) {
									if (
										event.currentTarget.validity.badInput
									) {
										return;
									}
									onClearValue?.();
									return;
								}
								if ( ! event.currentTarget.validity.valid ) {
									return;
								}
								if ( typeof next !== 'number' ) {
									return;
								}
								if ( validate?.( next ) ) {
									return;
								}
								if ( dayError ) {
									return;
								}
								changeValue( next );
							} }
						/>
					</BaseControl>
					{ schedule && (
						<fieldset
							className="outletpro-level-schedule-section"
							aria-label={ __( 'Schedule', 'outletpro' ) }
						>
							<ToggleControl
								__nextHasNoMarginBottom
								className="outletpro-level-schedule-toggle"
								label={ __( 'Schedule', 'outletpro' ) }
								checked={ scheduleEnabled }
								disabled={ disabled }
								onChange={ ( enabled ) => {
									setScheduleEnabled( enabled );
									if ( enabled ) {
										return;
									}
									setDay( '' );
									if ( mode === 'add' ) {
										return;
									}
									const nextValue = valid
										? value
										: initialValue;
									if ( typeof nextValue !== 'number' ) {
										return;
									}
									changeValue( nextValue, '' );
								} }
							/>
							<div className="outletpro-level-schedule">
								<BaseControl
									id={ dayId }
									label={ __( 'Day', 'outletpro' ) }
									help={ dayError }
								>
									<input
										id={ dayId }
										className="components-text-control__input"
										type="number"
										min={ 1 }
										max={ 999 }
										step={ 1 }
										value={ day }
										disabled={
											disabled || ! scheduleEnabled
										}
										aria-invalid={ !! dayError }
										aria-describedby={
											dayError
												? `${ dayId }__suffix ${ dayId }__help`
												: `${ dayId }__suffix`
										}
										onChange={ ( event ) => {
											if (
												event.currentTarget.validity
													.badInput
											) {
												return;
											}
											const nextDay =
												event.currentTarget.value === ''
													? ''
													: event.currentTarget
															.valueAsNumber;
											setDay( nextDay );
											if ( mode === 'add' ) {
												return;
											}
											if ( ! valid ) {
												return;
											}
											if ( typeof value !== 'number' ) {
												return;
											}
											if ( getDayError( nextDay ) ) {
												return;
											}
											changeValue( value, nextDay );
										} }
									/>
									<span id={ `${ dayId }__suffix` }>
										{ __( 'in outlet.', 'outletpro' ) }
									</span>
								</BaseControl>
							</div>
						</fieldset>
					) }
					{ mode === 'edit' && schedule && (
						<button type="submit" hidden>
							{ __( 'Apply', 'outletpro' ) }
						</button>
					) }
					{ mode === 'add' && (
						<div
							style={ {
								display: 'flex',
								justifyContent: 'flex-end',
								gap: 8,
								marginTop: 16,
							} }
						>
							<Button variant="secondary" onClick={ onClose }>
								{ __( 'Cancel', 'outletpro' ) }
							</Button>
							<Button
								variant="primary"
								type="submit"
								disabled={ disabled || ! valid || !! dayError }
							>
								{ __( 'Add', 'outletpro' ) }
							</Button>
						</div>
					) }
				</form>
			</div>
		</Popover>
	);
}
