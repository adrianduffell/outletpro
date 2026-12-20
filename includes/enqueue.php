<?php
/**
 * Enqueue functions.
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

namespace OutletPro;

defined( 'ABSPATH' ) || exit; // @codeCoverageIgnore

/**
 * Helper to initialize enqueue registrations.
 *
 * @internal
 */
function enqueue_init(): void {
	add_action( 'wp_enqueue_scripts', 'OutletPro\register_classic_styles_hook' );
	add_action( 'wp_enqueue_scripts', 'OutletPro\register_block_cart_styles_hook' );
	add_action( 'wp_enqueue_scripts', 'OutletPro\register_block_cart_scripts_hook' );
	add_action( 'enqueue_block_assets', 'OutletPro\enqueue_admin_editor_styles_hook' );
	add_action( 'enqueue_block_assets', 'OutletPro\enqueue_admin_canvas_scripts_hook' );
	add_action( 'wp_head', 'OutletPro\output_badge_style_css_variables_hook' );
	add_action( 'admin_enqueue_scripts', 'OutletPro\enqueue_admin_styles_hook' );
	add_action( 'admin_enqueue_scripts', 'OutletPro\enqueue_admin_product_scripts_hook' );
	add_action( 'enqueue_block_editor_assets', 'OutletPro\enqueue_build_assets_hook' );
	add_action( 'enqueue_block_editor_assets', 'OutletPro\enqueue_admin_checkout_filters_hook' );

	register_block_styles();
}

/**
 * Helper to de-initialize enqueue registrations back to the uninitialized state.
 *
 * @internal
 */
function deinit_enqueue(): void {
	remove_action( 'wp_enqueue_scripts', 'OutletPro\register_block_cart_scripts_hook' );
	remove_action( 'wp_enqueue_scripts', 'OutletPro\register_block_cart_styles_hook' );
	remove_action( 'wp_enqueue_scripts', 'OutletPro\register_classic_styles_hook' );
	remove_action( 'enqueue_block_assets', 'OutletPro\enqueue_admin_editor_styles_hook' );
	remove_action( 'enqueue_block_assets', 'OutletPro\enqueue_admin_canvas_scripts_hook' );
	remove_action( 'wp_head', 'OutletPro\output_badge_style_css_variables_hook' );
	remove_action( 'admin_enqueue_scripts', 'OutletPro\enqueue_admin_styles_hook' );
	remove_action( 'admin_enqueue_scripts', 'OutletPro\enqueue_admin_product_scripts_hook' );
	remove_action( 'admin_enqueue_scripts', 'OutletPro\enqueue_admin_welcome_page_scripts_hook' );
	remove_action( 'enqueue_block_editor_assets', 'OutletPro\enqueue_build_assets_hook' );
	remove_action( 'enqueue_block_editor_assets', 'OutletPro\enqueue_admin_checkout_filters_hook' );
	wp_deregister_style( 'outletpro-classic-badge' );
	wp_deregister_style( 'outletpro-classic-message' );
	wp_dequeue_style( 'outletpro-block-cart' );
	wp_deregister_style( 'outletpro-block-cart' );
	wp_dequeue_script( 'outletpro-block-cart' );
	wp_deregister_script( 'outletpro-block-cart' );
	wp_dequeue_script( 'outletpro-block-cart-editor' );
	wp_deregister_script( 'outletpro-block-cart-editor' );
	wp_dequeue_script( 'outletpro-checkout-filters' );
	wp_deregister_script( 'outletpro-checkout-filters' );
	wp_dequeue_style( 'outletpro-admin' );
	wp_deregister_style( 'outletpro-admin' );
	wp_dequeue_style( 'outletpro-admin-editor' );
	wp_deregister_style( 'outletpro-admin-editor' );
	wp_dequeue_script( 'outletpro-admin-canvas-scripts' );
	wp_deregister_script( 'outletpro-admin-canvas-scripts' );
	wp_dequeue_script( 'outletpro-products-admin' );
	wp_deregister_script( 'outletpro-products-admin' );
	wp_dequeue_script( 'outletpro-welcome-page' );
	wp_deregister_script( 'outletpro-welcome-page' );
	wp_dequeue_script( 'outletpro-editor' );
	wp_deregister_script( 'outletpro-editor' );
	wp_dequeue_style( 'outletpro-outlet-editor-components' );
	wp_deregister_style( 'outletpro-outlet-editor-components' );
	wp_dequeue_style( 'outletpro-outlet-editor' );
	wp_deregister_style( 'outletpro-outlet-editor' );
	wp_dequeue_style( 'outletpro-editor' );
	wp_deregister_style( 'outletpro-editor' );
	wp_dequeue_style( 'outletpro-badge-block' );
	wp_deregister_style( 'outletpro-badge-block' );
	wp_dequeue_style( 'outletpro-message-block' );
	wp_deregister_style( 'outletpro-message-block' );
	wp_dequeue_style( 'outletpro-tile-block' );
	wp_deregister_style( 'outletpro-tile-block' );
	wp_dequeue_style( 'outletpro-menu-block' );
	wp_deregister_style( 'outletpro-menu-block' );
}

/**
 * Enqueue admin canvas scripts.
 *
 * Fired by `enqueue_block_assets`.
 *
 * @internal WordPress action hook
 */
function enqueue_admin_canvas_scripts_hook(): void {
	if ( ! is_admin() ) {
		return;
	}

	/**
	 * Admin canvas scripts.
	 *
	 * @internal
	 */
	wp_enqueue_script(
		'outletpro-admin-canvas-scripts',
		plugin_dir_url( PLUGIN_FILE ) . 'assets/js/admin-canvas.js',
		array(),
		VERSION,
		false
	);
}

/**
 * Enqueue admin editor styles for previewing cart and checkout badge placement in the editor canvas.
 *
 * Fired by `enqueue_block_assets`.
 *
 * @internal WordPress action hook
 */
function enqueue_admin_editor_styles_hook(): void {
	if ( ! is_admin() ) {
		return;
	}

	/**
	 * Admin editor stylesheet.
	 *
	 * @internal
	 */
	wp_enqueue_style(
		'outletpro-admin-editor',
		plugin_dir_url( PLUGIN_FILE ) . 'assets/css/block-cart.css',
		array(),
		VERSION
	);

	wp_enqueue_script(
		'outletpro-block-cart-editor',
		plugin_dir_url( PLUGIN_FILE ) . 'assets/js/admin-block-cart.js',
		array(),
		VERSION,
		true
	);

	$badge_style_options = array(
		OUTLET_BADGE_BG_COLOR_OPTION,
		OUTLET_BADGE_TEXT_COLOR_OPTION,
		OUTLET_BADGE_BORDER_COLOR_OPTION,
		OUTLET_BADGE_BORDER_STYLE_OPTION,
		OUTLET_BADGE_BORDER_WIDTH_OPTION,
		OUTLET_BADGE_BORDER_RADIUS_OPTION,
		OUTLET_BADGE_FONT_WEIGHT_OPTION,
		OUTLET_BADGE_SCALE_OPTION,
		OUTLET_BADGE_DENSITY_OPTION,
	);

	$declarations = array_map(
		function ( string $option_name ): string {
			$variable_name = '--' . str_replace( '_', '-', $option_name );
			$option_value  = sanitize_css_value( get_option( $option_name, '' ) );

			return $variable_name . ': ' . ( '' !== $option_value ? $option_value : 'unset' );
		},
		$badge_style_options
	);

	wp_add_inline_style(
		'outletpro-admin-editor',
		':root { ' . implode( '; ', $declarations ) . '; }'
	);
}

/**
 * Enqueue checkout filters in the editor window.
 *
 * Fired by `enqueue_block_editor_assets`.
 *
 * @internal WordPress action hook
 */
function enqueue_admin_checkout_filters_hook(): void {
	// Checkout dependencies access document.body and cannot run in the canvas head.
	register_checkout_filters_script();
	wp_enqueue_script( 'outletpro-checkout-filters' );
}

/**
 * Register shared checkout filters for the storefront and editor.
 *
 * @internal
 */
function register_checkout_filters_script(): void {
	wp_register_script(
		'outletpro-checkout-filters',
		plugin_dir_url( PLUGIN_FILE ) . 'assets/js/checkout-filters.js',
		array( 'wc-blocks-checkout' ),
		VERSION,
		true
	);
}

/**
 * Register classic theme front-end stylesheets.
 *
 * Fired by `wp_enqueue_scripts`.
 *
 * @internal WordPress action hook
 */
function register_classic_styles_hook(): void {
	/**
	 * Classic theme front-end badge stylesheet.
	 *
	 * @since 1.0.0
	 */
	wp_register_style(
		'outletpro-classic-badge',
		plugin_dir_url( PLUGIN_FILE ) . 'assets/css/classic-badge.css',
		array(),
		VERSION
	);

	/**
	 * Classic theme front-end message stylesheet.
	 *
	 * @since 1.0.0
	 */
	wp_register_style(
		'outletpro-classic-message',
		plugin_dir_url( PLUGIN_FILE ) . 'assets/css/classic-message.css',
		array(),
		VERSION
	);
}

/**
 * Register the front-end block cart badge stylesheet.
 *
 * Fired by `wp_enqueue_scripts`.
 *
 * @internal WordPress action hook
 */
function register_block_cart_styles_hook(): void {
	/**
	 * Front-end block cart badge stylesheet.
	 *
	 * @since 1.1.0
	 */
	wp_register_style(
		'outletpro-block-cart',
		plugin_dir_url( PLUGIN_FILE ) . 'assets/css/block-cart.css',
		array(),
		VERSION
	);
}

/**
 * Register the front-end block cart badge script.
 *
 * Fired by `wp_enqueue_scripts`.
 *
 * @internal WordPress action hook
 */
function register_block_cart_scripts_hook(): void {
	if ( wp_script_is( 'outletpro-block-cart', 'registered' ) ) {
		return;
	}

	$label = get_option( OUTLET_BADGE_LABEL_OPTION, '' );

	if ( ! is_string( $label ) ) {
		$label = '';
	}

	register_checkout_filters_script();

	/**
	 * Front-end block cart badge script.
	 *
	 * @since 1.1.0
	 */
	wp_register_script(
		'outletpro-block-cart',
		plugin_dir_url( PLUGIN_FILE ) . 'assets/js/block-cart.js',
		array( 'outletpro-checkout-filters' ),
		VERSION,
		true
	);

	wp_localize_script(
		'outletpro-block-cart',
		'__experimentalOutletProBlockCart',
		array( 'badgeLabel' => $label )
	);
}

/**
 * Output badge style settings as CSS variables on front-end pages.
 *
 * Fired by `wp_head`.
 *
 * @internal WordPress action hook
 */
function output_badge_style_css_variables_hook(): void {
	$badge_style_options = array(
		OUTLET_BADGE_BG_COLOR_OPTION,
		OUTLET_BADGE_TEXT_COLOR_OPTION,
		OUTLET_BADGE_BORDER_COLOR_OPTION,
		OUTLET_BADGE_BORDER_STYLE_OPTION,
		OUTLET_BADGE_BORDER_WIDTH_OPTION,
		OUTLET_BADGE_BORDER_RADIUS_OPTION,
		OUTLET_BADGE_FONT_WEIGHT_OPTION,
		OUTLET_BADGE_SCALE_OPTION,
		OUTLET_BADGE_DENSITY_OPTION,
	);

	$declarations = array_map(
		function ( string $option_name ): string {
			$variable_name = '--' . str_replace( '_', '-', $option_name );
			$option_value  = sanitize_css_value( get_option( $option_name, '' ) );

			return $variable_name . ': ' . ( '' !== $option_value ? $option_value : 'unset' );
		},
		$badge_style_options
	);

	echo '<style>:root { ' . esc_html( implode( '; ', $declarations ) ) . '; }</style>';
}

/**
 * Register stylesheets for blocks.
 *
 * @internal
 */
function register_block_styles(): void {
	$asset_file = plugin_dir_path( PLUGIN_FILE ) . 'build/index.asset.php';

	if ( ! file_exists( $asset_file ) ) {
		return;
	}

	$asset = require $asset_file;

	/**
	 * Block stylesheet for the outlet badge block.
	 *
	 * @internal
	 */
	wp_enqueue_block_style(
		'outletpro/outlet-badge',
		array(
			'handle' => 'outletpro-badge-block',
			'src'    => plugin_dir_url( PLUGIN_FILE ) . 'build/blocks.css',
			'deps'   => array(),
			'ver'    => $asset['version'],
		)
	);

	wp_enqueue_block_style(
		'outletpro/outlet-message',
		array(
			'handle' => 'outletpro-message-block',
			'src'    => plugin_dir_url( PLUGIN_FILE ) . 'build/blocks.css',
			'deps'   => array(),
			'ver'    => $asset['version'],
		)
	);

	wp_enqueue_block_style(
		'outletpro/outlet-tile',
		array(
			'handle' => 'outletpro-tile-block',
			'src'    => plugin_dir_url( PLUGIN_FILE ) . 'build/blocks.css',
			'deps'   => array(),
			'ver'    => $asset['version'],
		)
	);

	wp_enqueue_block_style(
		'outletpro/outlet-menu',
		array(
			'handle' => 'outletpro-menu-block',
			'src'    => plugin_dir_url( PLUGIN_FILE ) . 'build/blocks.css',
			'deps'   => array(),
			'ver'    => $asset['version'],
		)
	);
}

/**
 * Enqueue admin-specific stylesheets.
 *
 * Fired by `admin_enqueue_scripts`.
 *
 * @internal WordPress action hook
 */
function enqueue_admin_styles_hook(): void {
	/**
	 * Admin stylesheet.
	 *
	 * @internal
	 */
	wp_enqueue_style(
		'outletpro-admin',
		plugin_dir_url( PLUGIN_FILE ) . 'assets/css/admin.css',
		array(),
		VERSION
	);
}

/**
 * Enqueue admin scripts for the product edit page.
 *
 * Fired by `admin_enqueue_scripts`.
 *
 * @internal WordPress action hook
 */
function enqueue_admin_product_scripts_hook(): void {
	$screen = get_current_screen();

	if ( ! $screen || 'product' !== $screen->post_type || 'post' !== $screen->base ) {
		return;
	}

	/**
	 * Admin product edit page script.
	 *
	 * @internal
	 */
	wp_enqueue_script(
		'outletpro-products-admin',
		plugin_dir_url( PLUGIN_FILE ) . 'assets/js/admin-product.js',
		array(),
		VERSION,
		true
	);
}

/**
 * Enqueue the built JavaScript for the block editor.
 *
 * Fired by `enqueue_block_editor_assets`.
 *
 * @internal WordPress action hook
 */
function enqueue_build_assets_hook(): void {
	$asset_file = plugin_dir_path( PLUGIN_FILE ) . 'build/index.asset.php';

	if ( ! file_exists( $asset_file ) ) {
		return;
	}

	$asset = require $asset_file;

	// Remove wp-editor because it causes a conflict in non-block-editor
	// contexts (e.g. widgets screen) where wp-editor is not normally loaded,
	// and is guaranteed to be loaded in the block editor context anyway.
	$deps = array_diff( $asset['dependencies'], array( 'wp-editor' ) );

	/**
	 * Block editor script.
	 *
	 * @internal
	 */
	wp_enqueue_script(
		'outletpro-editor',
		plugin_dir_url( PLUGIN_FILE ) . 'build/index.js',
		array_merge( $deps, array( 'wc-blocks-registry' ) ),
		$asset['version'],
		true
	);

	/**
	 * Block editor UI stylesheet.
	 *
	 * @internal
	 */
	wp_enqueue_style(
		'outletpro-editor',
		plugin_dir_url( PLUGIN_FILE ) . 'build/style-index.css',
		array( 'wp-components' ),
		$asset['version']
	);
}

/**
 * Enqueue outlet editor assets
 *
 * Fired by `admin_enqueue_scripts`.
 *
 * @internal WordPress action hook
 */
function enqueue_outlet_editor_hook(): void {
	$asset = require plugin_dir_path( PLUGIN_FILE ) . 'build/outlet-editor.asset.php';
	wp_enqueue_style( 'outletpro-badge-block', plugin_dir_url( PLUGIN_FILE ) . 'build/blocks.css', array(), $asset['version'] );
	wp_enqueue_style( 'outletpro-editor', plugin_dir_url( PLUGIN_FILE ) . 'build/style-index.css', array( 'wp-components', 'outletpro-badge-block' ), $asset['version'] );
	$style_dependencies = array( 'wp-components', 'wp-editor', 'outletpro-editor' );
	// WordPress 7.2 moved review styles into the core-data stylesheet.
	if ( is_wp_version_compatible( '7.2' ) ) {
		wp_enqueue_style( 'wp-core-data', includes_url( 'css/dist/core-data/style.css' ), array( 'wp-components' ), get_bloginfo( 'version' ) );
		wp_style_add_data( 'wp-core-data', 'rtl', 'replace' );
		$style_dependencies[] = 'wp-core-data';
	}
	wp_enqueue_script( 'outletpro-outlet-editor', plugin_dir_url( PLUGIN_FILE ) . 'build/outlet-editor.js', array_merge( $asset['dependencies'], array( 'wc-settings' ) ), $asset['version'], true );
	wp_enqueue_style( 'outletpro-outlet-editor', plugin_dir_url( PLUGIN_FILE ) . 'build/style-outlet-editor.css', $style_dependencies, $asset['version'] );
	wp_enqueue_style( 'outletpro-outlet-editor-components', plugin_dir_url( PLUGIN_FILE ) . 'build/outlet-editor.css', array( 'outletpro-outlet-editor' ), $asset['version'] );
	wp_set_script_translations( 'outletpro-outlet-editor', 'outletpro' );
}
