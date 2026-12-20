<?php
/**
 * Settings functions.
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

namespace OutletPro;

defined( 'ABSPATH' ) || exit; // @codeCoverageIgnore

/**
 * WordPress option key used to store the outlet message.
 *
 * @internal
 */
const OUTLET_MESSAGE_OPTION = 'outletpro_message';

/**
 * WordPress option key used to store the outlet page ID.
 *
 * @internal
 */
const OUTLET_PAGE_OPTION = 'outletpro_page_id';

/**
 * WordPress option key used to store markdown levels (as percentages).
 *
 * @internal
 */
const OUTLET_MARKDOWN_LEVELS_OPTION = 'outletpro_markdown_levels';

/**
 * WordPress option key used to store whether outlet products should be marked down automatically.
 *
 * @internal
 */
const OUTLET_AUTO_MARKDOWN_OPTION = 'outletpro_auto_markdown';

/**
 * WordPress option key used to store the auto-markdown ladder.
 *
 * Contains an array of tuple pairs representing the ladder's day number and markdown amount.
 *
 * @internal
 */
const OUTLET_MARKDOWN_LADDER_OPTION = 'outletpro_automarkdown_ladder';

/**
 * WordPress option key used to store price levels (in the store's currency).
 *
 * @internal
 */
const OUTLET_PRICE_LEVELS_OPTION = 'outletpro_price_levels';

/**
 * WordPress option key used to store sale badge rules in priority order.
 *
 * Allowed rules:
 *
 * - discount, for discount levels
 * - price, for price levels
 *
 * A range may be used with the notation [a..n] to select a slice of the set. For example price[1..2].
 *
 * @internal
 */
const OUTLET_SALE_BADGE_RULES_OPTION = 'outletpro_sales_badge_rules';

/**
 * WordPress option key used to enable the legacy outlet page template.
 *
 * @internal
 */
const LEGACY_OUTLET_PAGE_TEMPLATE_OPTION = 'legacy_outlet_page_template';

/**
 * WordPress option key used to store the badge label text.
 *
 * @internal
 */
const OUTLET_BADGE_LABEL_OPTION = 'outletpro_badge_label';

/**
 * WordPress option key used to store the badge text color.
 *
 * @internal
 */
const OUTLET_BADGE_TEXT_COLOR_OPTION = 'outletpro_badge_text_color';

/**
 * WordPress option key used to store the badge background color.
 *
 * @internal
 */
const OUTLET_BADGE_BG_COLOR_OPTION = 'outletpro_badge_bg_color';

/**
 * WordPress option key used to store the badge border radius.
 *
 * @internal
 */
const OUTLET_BADGE_BORDER_RADIUS_OPTION = 'outletpro_badge_border_radius';

/**
 * WordPress option key used to store the badge border color.
 *
 * @internal
 */
const OUTLET_BADGE_BORDER_COLOR_OPTION = 'outletpro_badge_border_color';

/**
 * WordPress option key used to store the badge border style.
 *
 * @internal
 */
const OUTLET_BADGE_BORDER_STYLE_OPTION = 'outletpro_badge_border_style';

/**
 * WordPress option key used to store the badge border width.
 *
 * @internal
 */
const OUTLET_BADGE_BORDER_WIDTH_OPTION = 'outletpro_badge_border_width';

/**
 * WordPress option key used to store the badge font weight.
 *
 * @internal
 */
const OUTLET_BADGE_FONT_WEIGHT_OPTION = 'outletpro_badge_font_weight';

/**
 * WordPress option key used to store the badge scale.
 *
 * @internal
 */
const OUTLET_BADGE_SCALE_OPTION = 'outletpro_badge_scale';

/**
 * WordPress option key used to store the badge density.
 *
 * @internal
 */
const OUTLET_BADGE_DENSITY_OPTION = 'outletpro_badge_density';

/**
 * Sanitize a CSS property value, rejecting values that contain CSS block delimiters or
 * values that fail sanitize_text_field().
 *
 * Intentionally light-weight as CSS is broad and evolving.
 *
 * Accepts int and float in addition to string so that callers may pass numeric
 * CSS values (e.g. a unitless scale factor) without first converting them.
 * The numeric value is converted to its string representation before the
 * remaining sanitization steps run.
 *
 * @internal
 *
 * @param mixed $value The CSS property value to sanitize. Accepts string, int, or float.
 * @phpcsSuppress SlevomatCodingStandard.TypeHints.ParameterTypeHint.MissingNativeTypeHint
 */
function sanitize_css_value( $value ): string {
	if ( is_int( $value ) || ( is_float( $value ) && is_finite( $value ) ) ) {
		// Convert numeric types to string for the CSS pipeline.
		$value = (string) $value;
	}

	if ( ! is_string( $value ) ) {
		return '';
	}

	$value = sanitize_text_field( $value );

	if (
		false !== strpos( $value, ';' ) ||
		false !== strpos( $value, '{' ) ||
		false !== strpos( $value, '}' )
	) {
		return '';
	}

	return $value;
}

/**
 * Sanitize an unsigned integer value.
 *
 * Expects an integer > 0, or null, passed as an int, string, or float.
 * All other values return null.
 *
 * Fractional floats are normalized to int.
 *
 * @internal
 *
 * @param mixed $value The value to sanitize.
 * @phpcsSuppress SlevomatCodingStandard.TypeHints.ParameterTypeHint.MissingNativeTypeHint
 */
function sanitize_unsigned_integer( $value ): ?int {
	if ( is_null( $value ) ) {
		return null;
	}

	if ( ! is_scalar( $value ) ) {
		return null;
	}

	if ( $value < 0 ) {
		return null;
	}

	if ( is_int( $value ) ) {
		return $value;
	}

	if ( is_string( $value ) && ctype_digit( $value ) ) {
		return (int) $value;
	}

	if ( is_float( $value ) && is_finite( $value ) ) {
		return (int) $value;
	}

	return null;
}

/**
 * Sanitize an array of integers.
 *
 * @param mixed $values Values to sanitize.
 * @return int[] Unique integers in input order, with sequential indexes.
 * @internal
 * @phpcsSuppress SlevomatCodingStandard.TypeHints.ParameterTypeHint.MissingNativeTypeHint
 */
function sanitize_integer_array( $values ): array {
	if ( ! is_array( $values ) ) {
		return array();
	}
	return array_values( array_unique( array_filter( $values, 'is_int' ) ) );
}

/**
 * Check whether the settings screen is enabled.
 *
 * @internal
 */
function settings_screen_enabled(): bool {
	return (bool) apply_filters( 'outletpro_settings_screen_enabled', false );
}

/**
 * Helper to initialize settings.
 *
 * @internal
 */
function init_settings(): void {
	register_outlet_page_setting();
	register_outlet_markdown_levels_setting();
	register_outlet_auto_markdown_setting();
	register_outlet_auto_markdown_ladder_setting();
	register_outlet_price_levels_setting();
	register_outlet_sale_badge_rules_setting();
	register_outlet_badge_label_setting();
	register_outlet_badge_text_color_setting();
	register_outlet_badge_bg_color_setting();
	register_outlet_badge_border_color_setting();
	register_outlet_badge_border_style_setting();
	register_outlet_badge_border_width_setting();
	register_outlet_badge_border_radius_setting();
	register_outlet_badge_font_weight_setting();
	register_outlet_badge_scale_setting();
	register_outlet_badge_density_setting();
	register_outlet_message_setting();

	add_action( 'update_option_' . OUTLET_MARKDOWN_LEVELS_OPTION, 'OutletPro\sync_outlet_markdown_levels_hook', 10, 0 );
	add_action( 'add_option_' . OUTLET_MARKDOWN_LEVELS_OPTION, 'OutletPro\sync_outlet_markdown_levels_hook', 10, 0 );
	add_action( 'delete_option_' . OUTLET_MARKDOWN_LEVELS_OPTION, 'OutletPro\sync_outlet_markdown_levels_hook', 10, 0 );

	add_action( 'update_option_' . OUTLET_PRICE_LEVELS_OPTION, 'OutletPro\sync_outlet_price_levels_hook', 10, 0 );
	add_action( 'add_option_' . OUTLET_PRICE_LEVELS_OPTION, 'OutletPro\sync_outlet_price_levels_hook', 10, 0 );
	add_action( 'delete_option_' . OUTLET_PRICE_LEVELS_OPTION, 'OutletPro\sync_outlet_price_levels_hook', 10, 0 );

	add_action( 'add_option_' . OUTLET_BADGE_BG_COLOR_OPTION, 'wp_clean_theme_json_cache' );
	add_action( 'update_option_' . OUTLET_BADGE_BG_COLOR_OPTION, 'wp_clean_theme_json_cache' );
	add_action( 'add_option_' . OUTLET_BADGE_TEXT_COLOR_OPTION, 'wp_clean_theme_json_cache' );
	add_action( 'update_option_' . OUTLET_BADGE_TEXT_COLOR_OPTION, 'wp_clean_theme_json_cache' );
}

/**
 * Unregister settings and remove option sync hooks.
 *
 * @internal
 */
function deinit_settings(): void {
	unregister_setting( 'outletpro', OUTLET_PAGE_OPTION );
	unregister_setting( 'outletpro', OUTLET_MARKDOWN_LEVELS_OPTION );
	unregister_setting( 'outletpro', OUTLET_AUTO_MARKDOWN_OPTION );
	unregister_setting( 'outletpro', OUTLET_MARKDOWN_LADDER_OPTION );
	unregister_setting( 'outletpro', OUTLET_PRICE_LEVELS_OPTION );
	unregister_setting( 'outletpro', OUTLET_SALE_BADGE_RULES_OPTION );
	unregister_setting( 'outletpro', OUTLET_BADGE_LABEL_OPTION );
	unregister_setting( 'outletpro', OUTLET_BADGE_TEXT_COLOR_OPTION );
	unregister_setting( 'outletpro', OUTLET_BADGE_BG_COLOR_OPTION );
	unregister_setting( 'outletpro', OUTLET_BADGE_BORDER_COLOR_OPTION );
	unregister_setting( 'outletpro', OUTLET_BADGE_BORDER_STYLE_OPTION );
	unregister_setting( 'outletpro', OUTLET_BADGE_BORDER_WIDTH_OPTION );
	unregister_setting( 'outletpro', OUTLET_BADGE_BORDER_RADIUS_OPTION );
	unregister_setting( 'outletpro', OUTLET_BADGE_FONT_WEIGHT_OPTION );
	unregister_setting( 'outletpro', OUTLET_BADGE_SCALE_OPTION );
	unregister_setting( 'outletpro', OUTLET_BADGE_DENSITY_OPTION );
	unregister_setting( 'outletpro', OUTLET_MESSAGE_OPTION );

	remove_action( 'update_option_' . OUTLET_MARKDOWN_LEVELS_OPTION, 'OutletPro\sync_outlet_markdown_levels_hook' );
	remove_action( 'add_option_' . OUTLET_MARKDOWN_LEVELS_OPTION, 'OutletPro\sync_outlet_markdown_levels_hook' );
	remove_action( 'delete_option_' . OUTLET_MARKDOWN_LEVELS_OPTION, 'OutletPro\sync_outlet_markdown_levels_hook' );

	remove_action( 'update_option_' . OUTLET_PRICE_LEVELS_OPTION, 'OutletPro\sync_outlet_price_levels_hook' );
	remove_action( 'add_option_' . OUTLET_PRICE_LEVELS_OPTION, 'OutletPro\sync_outlet_price_levels_hook' );
	remove_action( 'delete_option_' . OUTLET_PRICE_LEVELS_OPTION, 'OutletPro\sync_outlet_price_levels_hook' );

	remove_action( 'add_option_' . OUTLET_BADGE_BG_COLOR_OPTION, 'wp_clean_theme_json_cache' );
	remove_action( 'update_option_' . OUTLET_BADGE_BG_COLOR_OPTION, 'wp_clean_theme_json_cache' );
	remove_action( 'add_option_' . OUTLET_BADGE_TEXT_COLOR_OPTION, 'wp_clean_theme_json_cache' );
	remove_action( 'update_option_' . OUTLET_BADGE_TEXT_COLOR_OPTION, 'wp_clean_theme_json_cache' );
}

/**
 * Get the default outlet message based on the store's country.
 *
 * Returns "Only while supplies last." for US and Canada, and
 * "Only while stocks last." for all other countries.
 *
 * @since 1.0.0
 */
function get_default_outlet_message(): string {
	$base_location = (string) get_option( 'woocommerce_default_country', '' );
	$country       = explode( ':', $base_location )[0];

	if ( in_array( $country, array( 'US', 'CA' ), true ) ) {
		return __( 'Only while supplies last.', 'outletpro' );
	}

	return __( 'Only while stocks last.', 'outletpro' );
}

/**
 * Seed option values with defaults.
 *
 * Uses add_option() so that existing values are never overwritten. This
 * preserves the default at the time of installation even if defaults change
 * in future versions.
 *
 * @internal
 */
function seed_settings(): void {
	add_option( OUTLET_BADGE_LABEL_OPTION, __( 'Last chance', 'outletpro' ) );
	add_option( OUTLET_BADGE_TEXT_COLOR_OPTION, '#FFFFFF' );
	add_option( OUTLET_BADGE_BG_COLOR_OPTION, '#F81240' );
	add_option( OUTLET_BADGE_BORDER_COLOR_OPTION, '' );
	add_option( OUTLET_BADGE_BORDER_STYLE_OPTION, 'none' );
	add_option( OUTLET_BADGE_BORDER_WIDTH_OPTION, '0' );
	add_option( OUTLET_BADGE_BORDER_RADIUS_OPTION, '2px' );
	add_option( OUTLET_BADGE_FONT_WEIGHT_OPTION, '600' );
	add_option( OUTLET_BADGE_SCALE_OPTION, 166 );
	add_option( OUTLET_BADGE_DENSITY_OPTION, 50 );
	add_option( OUTLET_MESSAGE_OPTION, get_default_outlet_message() );
	add_option( OUTLET_PRICE_LEVELS_OPTION, get_default_outlet_price_levels() ?? array( 10, 25, 50, 100 ) );
	add_option( OUTLET_MARKDOWN_LEVELS_OPTION, DEFAULT_DISCOUNT_TIERS );
	add_option( OUTLET_AUTO_MARKDOWN_OPTION, '1' );
	if ( false === get_option( OUTLET_MARKDOWN_LADDER_OPTION, false ) ) {
		add_option(
			OUTLET_MARKDOWN_LADDER_OPTION,
			array(
				array( 1, 20 ),
				array( 15, 40 ),
				array( 45, 60 ),
			)
		);
	}
	add_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price[1..2]', 'markdown' ) );
}

/**
 * Register the sale badge rules setting.
 *
 * @internal
 */
function register_outlet_sale_badge_rules_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_SALE_BADGE_RULES_OPTION,
		array(
			'type'         => 'array',
			'default'      => array(),
			'show_in_rest' => array(
				'schema' => array(
					'title' => __( 'Sale badge rules', 'outletpro' ),
					'type'  => 'array',
					'items' => array(
						'type'    => 'string',
						'pattern' => '^(price|markdown)(\[[1-9][0-9]*(\.\.([1-9][0-9]*)?)?\])?$',
					),
				),
			),
		)
	);
}

/**
 * Register automatic markdowns for new outlet products.
 *
 * @internal
 */
function register_outlet_auto_markdown_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_AUTO_MARKDOWN_OPTION,
		array(
			'type'         => 'boolean',
			'default'      => false,
			'show_in_rest' => array(
				'schema' => array(
					'title' => __( 'Automatically markdown new outlet products', 'outletpro' ),
					'type'  => 'boolean',
				),
			),
		)
	);
}

/**
 * Register the automatic markdown ladder setting.
 *
 * @internal
 */
function register_outlet_auto_markdown_ladder_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_MARKDOWN_LADDER_OPTION,
		array(
			'type'         => 'array',
			'default'      => array(),
			'show_in_rest' => array(
				'schema' => array(
					'title' => __( 'Automatic markdown ladder', 'outletpro' ),
					'type'  => 'array',
					'items' => array(
						'type'     => 'array',
						'minItems' => 2,
						'maxItems' => 2,
						'items'    => array(
							'type'    => 'integer',
							'minimum' => 1,
						),
					),
				),
			),
		)
	);
}

/**
 * Returns the matching step in the markdown ladder for a given day.
 *
 * Matches the minimum day. For example, a request for day 16 in a ladder of
 * [ 1, 10 ], [ 15, 20 ], [ 30, 30 ] returns 20, the amount for day 15.
 *
 * @param int $day Day number.
 * @throws \InvalidArgumentException If the day is not positive.
 * @throws \RuntimeException If the ladder or selected percentage is invalid.
 * @internal
 */
function get_markdown_ladder_step( int $day ): ?int {
	if ( $day < 1 ) {
		throw new \InvalidArgumentException( 'Outlet day must be positive.' );
	}
	$ladder = get_option( OUTLET_MARKDOWN_LADDER_OPTION, array() );
	if ( ! is_array( $ladder ) ) {
		throw new \RuntimeException( 'Markdown ladder must be an array.' );
	}
	$selected_day  = 0;
	$selected_step = null;
	foreach ( $ladder as $step ) {
		if ( ! is_array( $step ) ) {
			throw new \RuntimeException( 'Markdown ladder step must be an array.' );
		}
		if ( ! array_key_exists( 0, $step ) ) {
			throw new \RuntimeException( 'Markdown ladder day is missing.' );
		}
		if ( ! is_int( $step[0] ) ) {
			throw new \RuntimeException( 'Markdown ladder day must be an integer.' );
		}
		if ( $step[0] < 1 ) {
			throw new \RuntimeException( 'Markdown ladder day must be positive.' );
		}
		if ( $step[0] > $day ) {
			continue;
		}
		if ( $step[0] <= $selected_day ) {
			continue;
		}
		$selected_day  = $step[0];
		$selected_step = $step;
	}
	if ( null === $selected_step ) {
		return null;
	}
	if ( ! array_key_exists( 1, $selected_step ) ) {
		throw new \RuntimeException( 'Markdown level is missing.' );
	}
	$markdown = $selected_step[1];
	if ( ! is_int( $markdown ) ) {
		throw new \RuntimeException( 'Markdown level must be an integer.' );
	}
	if ( $markdown < 1 ) {
		throw new \RuntimeException( 'Markdown level is below the allowed range.' );
	}
	if ( $markdown > 100 ) {
		throw new \RuntimeException( 'Markdown level exceeds the allowed range.' );
	}
	return $markdown;
}

/**
 * Register the markdown levels setting.
 *
 * @internal
 */
function register_outlet_markdown_levels_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_MARKDOWN_LEVELS_OPTION,
		array(
			'type'              => 'array',
			'default'           => array(),
			'sanitize_callback' => 'OutletPro\sanitize_integer_array',
			'show_in_rest'      => array(
				'schema' => array(
					'title'       => __( 'Markdown Levels', 'outletpro' ),
					'type'        => 'array',
					'uniqueItems' => true,
					'items'       => array(
						'type'    => 'integer',
						'minimum' => 1,
						'maximum' => 100,
					),
				),
			),
		)
	);
}

/**
 * Sync search index facets when the markdown levels change.
 *
 * Fired by `update_option_outletpro_markdown_levels`, `add_option_outletpro_markdown_levels`, and `delete_option_outletpro_markdown_levels`.
 *
 * @internal WordPress action hook
 */
function sync_outlet_markdown_levels_hook(): void {
	try {
		$values = get_option( OUTLET_MARKDOWN_LEVELS_OPTION );
		sort( $values, SORT_NUMERIC );
		$delta = calculate_facet_delta( get_discount_tiers(), $values );
		if ( array() === array_filter( $delta ) ) {
			return;
		}
		batch_discount_tiers( $delta['add'], $delta['update'], $delta['delete'] );
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Markdown levels could not be synchronized with discount facets.' );
	}
}

/**
 * Register the price levels setting.
 *
 * @internal
 */
function register_outlet_price_levels_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_PRICE_LEVELS_OPTION,
		array(
			'type'              => 'array',
			'default'           => array(),
			'sanitize_callback' => 'OutletPro\sanitize_integer_array',
			'show_in_rest'      => array(
				'schema' => array(
					'title'       => __( 'Price Levels', 'outletpro' ),
					'type'        => 'array',
					'uniqueItems' => true,
					'items'       => array(
						'type'    => 'integer',
						'minimum' => 1,
					),
				),
			),
		)
	);
}

/**
 * Sync search index facets when the price levels change.
 *
 * Fired by `update_option_outletpro_price_levels`, `add_option_outletpro_price_levels`, and `delete_option_outletpro_price_levels`.
 *
 * @internal WordPress action hook
 */
function sync_outlet_price_levels_hook(): void {
	try {
		$values = get_option( OUTLET_PRICE_LEVELS_OPTION );
		sort( $values, SORT_NUMERIC );
		$delta = calculate_facet_delta( get_price_tiers(), $values );
		if ( array() === array_filter( $delta ) ) {
			return;
		}
		batch_price_tiers( $delta['add'], $delta['update'], $delta['delete'] );
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Price levels could not be synchronized with price facets.' );
	}
}

/**
 * Register the outlet page ID setting.
 *
 * @internal
 */
function register_outlet_page_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_PAGE_OPTION,
		array(
			'type'         => 'integer',
			'show_in_rest' => array(
				'schema' => array(
					'type'    => 'integer',
					'minimum' => 1,
				),
			),
		)
	);
}

/**
 * Register the outlet badge label setting.
 *
 * @internal
 */
function register_outlet_badge_label_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_BADGE_LABEL_OPTION,
		array(
			'type'              => 'string',
			'label'             => __( 'Outlet badge label', 'outletpro' ),
			'description'       => __( 'Store-wide outlet badge label.', 'outletpro' ),
			'default'           => '',
			'sanitize_callback' => 'sanitize_text_field',
			'show_in_rest'      => array(
				'schema' => array(
					'type' => 'string',
				),
			),
		)
	);
}

/**
 * Register the outlet badge text color setting.
 *
 * @since 1.0.0
 */
function register_outlet_badge_text_color_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_BADGE_TEXT_COLOR_OPTION,
		array(
			'type'              => 'string',
			'label'             => __( 'Outlet badge text color', 'outletpro' ),
			'description'       => __( 'Store-wide outlet badge text color.', 'outletpro' ),
			'default'           => '',
			'sanitize_callback' => 'sanitize_hex_color',
			'show_in_rest'      => array(
				'schema' => array(
					'type' => 'string',
				),
			),
		)
	);
}

/**
 * Register the outlet badge background color setting.
 *
 * @since 1.0.0
 */
function register_outlet_badge_bg_color_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_BADGE_BG_COLOR_OPTION,
		array(
			'type'              => 'string',
			'label'             => __( 'Outlet badge background color', 'outletpro' ),
			'description'       => __( 'Store-wide outlet badge background color.', 'outletpro' ),
			'default'           => '',
			'sanitize_callback' => 'sanitize_hex_color',
			'show_in_rest'      => array(
				'schema' => array(
					'type' => 'string',
				),
			),
		)
	);
}

/**
 * Register the outlet badge border radius setting.
 *
 * @internal
 */
function register_outlet_badge_border_radius_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_BADGE_BORDER_RADIUS_OPTION,
		array(
			'type'              => 'string',
			'label'             => __( 'Outlet badge border radius', 'outletpro' ),
			'description'       => __( 'Store-wide outlet badge border radius.', 'outletpro' ),
			'default'           => '',
			'sanitize_callback' => 'OutletPro\sanitize_css_value',
			'show_in_rest'      => array(
				'schema' => array(
					'type' => 'string',
				),
			),
		)
	);
}

/**
 * Register the outlet badge border color setting.
 *
 * @internal
 */
function register_outlet_badge_border_color_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_BADGE_BORDER_COLOR_OPTION,
		array(
			'type'              => 'string',
			'label'             => __( 'Outlet badge border color', 'outletpro' ),
			'description'       => __( 'Store-wide outlet badge border color.', 'outletpro' ),
			'default'           => '',
			'sanitize_callback' => 'OutletPro\sanitize_css_value',
			'show_in_rest'      => array(
				'schema' => array(
					'type' => 'string',
				),
			),
		)
	);
}

/**
 * Register the outlet badge border style setting.
 *
 * @internal
 */
function register_outlet_badge_border_style_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_BADGE_BORDER_STYLE_OPTION,
		array(
			'type'              => 'string',
			'label'             => __( 'Outlet badge border style', 'outletpro' ),
			'description'       => __( 'Store-wide outlet badge border style.', 'outletpro' ),
			'default'           => '',
			'sanitize_callback' => 'OutletPro\sanitize_css_value',
			'show_in_rest'      => array(
				'schema' => array(
					'type' => 'string',
				),
			),
		)
	);
}

/**
 * Register the outlet badge border width setting.
 *
 * @internal
 */
function register_outlet_badge_border_width_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_BADGE_BORDER_WIDTH_OPTION,
		array(
			'type'              => 'string',
			'label'             => __( 'Outlet badge border width', 'outletpro' ),
			'description'       => __( 'Store-wide outlet badge border width.', 'outletpro' ),
			'default'           => '',
			'sanitize_callback' => 'OutletPro\sanitize_css_value',
			'show_in_rest'      => array(
				'schema' => array(
					'type' => 'string',
				),
			),
		)
	);
}

/**
 * Register the outlet badge font weight setting.
 *
 * @internal
 */
function register_outlet_badge_font_weight_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_BADGE_FONT_WEIGHT_OPTION,
		array(
			'type'              => 'string',
			'label'             => __( 'Outlet badge font weight', 'outletpro' ),
			'description'       => __( 'Store-wide outlet badge font weight.', 'outletpro' ),
			'default'           => '',
			'sanitize_callback' => 'OutletPro\sanitize_css_value',
			'show_in_rest'      => array(
				'schema' => array(
					'type' => 'string',
				),
			),
		)
	);
}

/**
 * Register the outlet badge scale setting.
 *
 * @internal
 */
function register_outlet_badge_scale_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_BADGE_SCALE_OPTION,
		array(
			'type'              => 'integer',
			'label'             => __( 'Outlet badge scale', 'outletpro' ),
			'description'       => __( 'Percentage size of the outlet badge relative to the surrounding text cap-height.', 'outletpro' ),
			'default'           => null,
			'sanitize_callback' => 'OutletPro\sanitize_unsigned_integer',
			'show_in_rest'      => array(
				'schema' => array(
					'type'    => 'integer',
					'minimum' => 0,
				),
			),
		)
	);
}

/**
 * Register the outlet badge density setting.
 *
 * @internal
 */
function register_outlet_badge_density_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_BADGE_DENSITY_OPTION,
		array(
			'type'              => 'integer',
			'label'             => __( 'Outlet badge density', 'outletpro' ),
			'description'       => __( 'Controls the ratio between font size and padding for the badge. A lower density results in more whitespace. A Higher density results in a larger font.', 'outletpro' ),
			'default'           => null,
			'sanitize_callback' => 'OutletPro\sanitize_unsigned_integer',
			'show_in_rest'      => array(
				'schema' => array(
					'type'    => 'integer',
					'minimum' => 0,
					'maximum' => 100,
				),
			),
		)
	);
}

/**
 * Register the outlet message setting.
 *
 * @internal
 */
function register_outlet_message_setting(): void {
	register_setting(
		'outletpro',
		OUTLET_MESSAGE_OPTION,
		array(
			'type'              => 'string',
			'label'             => __( 'Outlet message', 'outletpro' ),
			'description'       => __( 'Message displayed on outlet products.', 'outletpro' ),
			'default'           => '',
			'sanitize_callback' => 'sanitize_text_field',
			'show_in_rest'      => array(
				'schema' => array(
					'type' => 'string',
				),
			),
		)
	);
}

/**
 * Get the outlet page ID from the option.
 *
 * Validates the page ID is a positive integer. Zero and non-digit values
 * indicate a corrupted state and exceptions are thrown in these cases.
 *
 * Returns the page ID as a normalized int, or null when the option does
 * not exist.
 *
 * @since 1.0.0
 * @throws \UnexpectedValueException If the stored option value is not an integer greater than zero.
 */
function get_outlet_page_id(): ?int {
	$value = get_option( OUTLET_PAGE_OPTION );

	if ( false === $value ) {
		return null;
	}

	if ( ! is_scalar( $value ) ) {
		throw new \UnexpectedValueException( 'Invalid outlet page option value.' );
	}

	// Cast the value to a string for simpler validation.
	// The original value may have been returned as an int or a string depending on the storage and caching layer.
	$as_string = (string) $value;

	// Validate the value is a positive integer.
	if ( ! ctype_digit( $as_string ) || '0' === $as_string ) {
		throw new \UnexpectedValueException( 'Invalid outlet page option value.' );
	}

	// Return the original value in normalized form.
	return (int) $value;
}

/**
 * Get the outlet badge label from the option.
 *
 * Validates the badge label is a string. Non-string values indicate a
 * corrupted state and an exception is thrown in these cases.
 *
 * Returns the badge label unchanged, or null when the option does not exist.
 *
 * @since 1.1.0
 * @throws \UnexpectedValueException If the stored option value is not a string.
 */
function get_outlet_badge_label(): ?string {
	$value = get_option( OUTLET_BADGE_LABEL_OPTION, null );

	if ( null === $value ) {
		return null;
	}

	if ( ! is_string( $value ) ) {
		throw new \UnexpectedValueException( 'Invalid outlet badge label option value.' );
	}

	return $value;
}

/**
 * Get default outlet price levels.
 *
 * Samples up to 200 products on the store and determines price levels from the
 * median price.
 *
 * @internal
 * @return int[]|null Four ascending price thresholds, or null when no eligible products exist.
 */
function get_default_outlet_price_levels(): ?array {
	$allowed_values = array( 10, 15, 20, 25, 30, 40, 50, 75, 100, 200, 250, 400, 500, 1000, 2000, 2500, 3000, 5000, 10000, 25000, 30000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000 );

	$products = wc_get_products(
		array(
			'type'         => array_merge( array_diff( array_keys( wc_get_product_types() ), array( 'variable' ) ), array( 'variation' ) ),
			'status'       => 'publish',
			'meta_key'     => '_regular_price', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- Filter eligible regular prices before sampling.
			'meta_value'   => 1, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value -- Exclude prices below one before sampling.
			'meta_compare' => '>=',
			'meta_type'    => 'NUMERIC',
			'limit'        => 200,
			'orderby'      => 'rand',
		)
	);
	if ( empty( $products ) ) {
		return null;
	}

	$prices = array();
	foreach ( $products as $product ) {
		$prices[] = $product->get_regular_price( 'edit' );
	}

	sort( $prices, SORT_NUMERIC );
	$count      = count( $prices );
	$median     = ( $prices[ intdiv( $count - 1, 2 ) ] + $prices[ intdiv( $count, 2 ) ] ) / 2;
	$anchor     = $median * 0.7;
	$raw_levels = array( $anchor / 4, $anchor / 2, $anchor, $anchor * 2 );
	$levels     = array();
	foreach ( array_reverse( $raw_levels, true ) as $index => $raw_level ) {
		$candidates     = array_slice( $allowed_values, $index );
		$levels[]       = nearest( $raw_level, ...$candidates );
		$allowed_values = array_slice( $allowed_values, 0, array_search( end( $levels ), $allowed_values, true ) );
	}
	return array_reverse( $levels );
}
