/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { useEntityProp } from '@wordpress/core-data';
import useStringEntityProp from '../use-string-entity-prop';
import useUnsignedIntegerEntityProp from '../use-unsigned-integer-entity-prop';
import useArrayUnsignedIntegersEntityProp from './use-array-unsigned-integers-entity-prop';
import { assertMarkdownLadder, type MarkdownLadder } from './markdown-ladder';

export type Settings = {
	label: string | undefined;
	setLabel: ( value: string | undefined ) => void;
	textColor: string | undefined;
	setTextColor: ( value: string | undefined ) => void;
	bgColor: string | undefined;
	setBgColor: ( value: string | undefined ) => void;
	fontWeight: string | undefined;
	setFontWeight: ( value: string | undefined ) => void;
	borderColor: string | undefined;
	setBorderColor: ( value: string | undefined ) => void;
	borderStyle: string | undefined;
	setBorderStyle: ( value: string | undefined ) => void;
	borderWidth: string | undefined;
	setBorderWidth: ( value: string | undefined ) => void;
	borderRadius: string | undefined;
	setBorderRadius: ( value: string | undefined ) => void;
	scale: number | undefined;
	setScale: ( value: number | undefined ) => void;
	density: number | undefined;
	setDensity: ( value: number | undefined ) => void;
	message: string | undefined;
	setMessage: ( value: string | undefined ) => void;
	markdownLevels: number[] | undefined;
	setMarkdownLevels: ( value: number[] | undefined ) => void;
	markdownLadder: MarkdownLadder | undefined;
	setMarkdownLadder: ( value: MarkdownLadder ) => void;
	autoMarkdown: boolean | undefined;
	setAutoMarkdown: ( value: boolean ) => void;
	priceLevels: number[] | undefined;
	setPriceLevels: ( value: number[] | undefined ) => void;
	saleBadgeRules: string[] | undefined;
	setSaleBadgeRules: ( value: string[] ) => void;
};

const useSettings = (): Settings => {
	const [ label, setLabel ] = useStringEntityProp( 'outletpro_badge_label' );
	const [ textColor, setTextColor ] = useStringEntityProp(
		'outletpro_badge_text_color'
	);
	const [ bgColor, setBgColor ] = useStringEntityProp(
		'outletpro_badge_bg_color'
	);
	const [ fontWeight, setFontWeight ] = useStringEntityProp(
		'outletpro_badge_font_weight'
	);
	const [ borderColor, setBorderColor ] = useStringEntityProp(
		'outletpro_badge_border_color'
	);
	const [ borderStyle, setBorderStyle ] = useStringEntityProp(
		'outletpro_badge_border_style'
	);
	const [ borderWidth, setBorderWidth ] = useStringEntityProp(
		'outletpro_badge_border_width'
	);
	const [ borderRadius, setBorderRadius ] = useStringEntityProp(
		'outletpro_badge_border_radius'
	);
	const [ scale, setScale ] = useUnsignedIntegerEntityProp(
		'outletpro_badge_scale'
	);
	const [ density, setDensity ] = useUnsignedIntegerEntityProp(
		'outletpro_badge_density'
	);
	const [ message, setMessage ] = useStringEntityProp( 'outletpro_message' );
	const [ markdownLevels, setMarkdownLevels ] =
		useArrayUnsignedIntegersEntityProp( 'outletpro_markdown_levels' );
	const [ ladder, setLadder ] = useEntityProp(
		'root',
		'site',
		'outletpro_automarkdown_ladder'
	);
	const markdownLadder = ladder === null ? undefined : ladder;
	assertMarkdownLadder( markdownLadder );
	const [ autoMarkdown, setAutoMarkdown ] = useEntityProp(
		'root',
		'site',
		'outletpro_auto_markdown'
	);
	if ( autoMarkdown !== undefined && autoMarkdown !== null ) {
		if ( typeof autoMarkdown !== 'boolean' ) {
			throw new Error( 'Auto-markdown setting must be a boolean.' );
		}
	}

	const [ priceLevels, setPriceLevels ] = useArrayUnsignedIntegersEntityProp(
		'outletpro_price_levels'
	);
	const [ rules, setRules ] = useEntityProp(
		'root',
		'site',
		'outletpro_sales_badge_rules'
	);
	if ( rules !== undefined && rules !== null ) {
		if ( ! Array.isArray( rules ) ) {
			throw new Error( 'Sale badge rules must be an array.' );
		}
		for ( const rule of rules ) {
			if ( typeof rule !== 'string' ) {
				throw new Error( 'Sale badge rule must be a string.' );
			}
		}
	}
	const saleBadgeRules: string[] | undefined =
		rules === null ? undefined : rules;

	return {
		label,
		setLabel,
		textColor,
		setTextColor,
		bgColor,
		setBgColor,
		fontWeight,
		setFontWeight,
		borderColor,
		setBorderColor,
		borderStyle,
		setBorderStyle,
		borderWidth,
		setBorderWidth,
		borderRadius,
		setBorderRadius,
		scale,
		setScale,
		density,
		setDensity,
		message,
		setMessage,
		markdownLevels,
		setMarkdownLevels,
		markdownLadder,
		setMarkdownLadder: ( value ) => {
			assertMarkdownLadder( value );
			setLadder( value );
		},
		autoMarkdown: autoMarkdown ?? undefined,
		setAutoMarkdown: ( value ) => setAutoMarkdown( value ),
		priceLevels,
		setPriceLevels,
		saleBadgeRules,
		setSaleBadgeRules: ( value ) => setRules( value ),
	};
};

export default useSettings;
