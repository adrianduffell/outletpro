<?php
/**
 * Plugin Name: Outlet Pro
 * Description: WooCommerce extension to add a modern outlet page.
 * Version: 1.3.1-dev.0
 * Author: Adrian Duffell
 * Author URI: https://adrianduffell.com
 * Text Domain: outletpro
 * License: GPL v2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Requires Plugins: woocommerce
 * Requires at least: 7.1.5
 * Requires PHP: 7.4
 * Update URI: https://adrianduffell.store/outletpro
 *
 * WC requires at least: 11.3.2
 * WC tested up to: 11.4.1
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

namespace OutletPro;

defined( 'ABSPATH' ) || exit; // @codeCoverageIgnore

/**
 * Plugin version.
 *
 * @internal
 */
const VERSION = '1.3.1-dev.0';

/**
 * Database version.
 *
 * Last updated in Outlet Pro 1.3.0.
 *
 * @internal
 */
const DB_VERSION = '4';

/**
 * Plugin file path.
 *
 * @internal
 */
const PLUGIN_FILE = __FILE__;

// Run migrations on init.
add_action( 'init', static fn() => require __DIR__ . '/migrate.php', 1 );

require_once __DIR__ . '/includes/vanilla.php';
require_once __DIR__ . '/includes/activate.php';
require_once __DIR__ . '/includes/system-status.php';
require_once __DIR__ . '/includes/taxonomies.php';
require_once __DIR__ . '/includes/products.php';
require_once __DIR__ . '/includes/cron.php';
require_once __DIR__ . '/includes/rest-api.php';
require_once __DIR__ . '/includes/admin-outlet-editor.php';
// #ifdef LICENSE
require_once __DIR__ . '/includes/admin-menu-license.php';
// #endif
require_once __DIR__ . '/includes/admin-product-options.php';
require_once __DIR__ . '/includes/admin-product-bulk-edit.php';
require_once __DIR__ . '/includes/admin-page-list-table.php';
require_once __DIR__ . '/includes/query-vars.php';
require_once __DIR__ . '/includes/shortcodes.php';
require_once __DIR__ . '/includes/settings.php';
require_once __DIR__ . '/includes/theme-mods.php';
require_once __DIR__ . '/includes/theme-json.php';
// #ifdef LICENSE
require_once __DIR__ . '/includes/settings-license.php';
require_once __DIR__ . '/includes/admin-plugins-license.php';
require_once __DIR__ . '/includes/enqueue-license.php';
// #endif
require_once __DIR__ . '/includes/patterns.php';
require_once __DIR__ . '/includes/page.php';
require_once __DIR__ . '/includes/template-parts.php';
require_once __DIR__ . '/includes/widgets.php';
require_once __DIR__ . '/includes/tools.php';
require_once __DIR__ . '/includes/setup-task.php';
require_once __DIR__ . '/includes/admin-product-list-table.php';
require_once __DIR__ . '/includes/block-editor.php';
require_once __DIR__ . '/includes/blocks.php';
require_once __DIR__ . '/includes/admin-order.php';
require_once __DIR__ . '/includes/cart.php';
require_once __DIR__ . '/includes/store-api.php';
require_once __DIR__ . '/includes/orders.php';
require_once __DIR__ . '/includes/customizer.php';
require_once __DIR__ . '/includes/woocommerce-template-hooks.php';
require_once __DIR__ . '/includes/enqueue.php';
// #ifdef UPDATES
require_once __DIR__ . '/includes/update-plugin.php';
// #endif

/**
 * Initialize the plugin.
 *
 * Fired by `init`.
 *
 * @internal WordPress action hook
 */
function init_hook(): void {
	// #ifdef LICENSE
	init_license_settings();
	// #endif
	// #ifdef UPDATES
	init_update_plugin();
	// #endif
	init_settings();
	init_theme_mods();
	init_taxonomies();
	init_rest_api();
	init_query_vars();
	init_shortcodes();
	init_patterns();
	init_template_parts();
	init_page();
	init_blocks();
	init_block_editor();
	init_orders();
	init_products();
	init_auto_markdowns();
	init_cart();
	init_store_api();

	// #ifdef LICENSE
	if ( is_admin() ) {
		// The admin menu hooks need to run before admin_init.
		init_admin_menu();
	}
	// #endif
	if ( ! wp_is_block_theme() ) {
		init_customizer();
		init_woocommerce_template_hooks();
	}
	enqueue_init();
	// #ifdef LICENSE
	license_enqueue_init();
	// #endif
	try {
		init_setup_task();
	} catch ( \Throwable $e ) {
		\wc_get_logger()->error( 'Could not initialize setup task: ' . $e->getMessage() );
	}
}

/**
 * Initialize the plugin's wp-admin dashboard features.
 *
 * Fired by `admin_init`.
 *
 * @internal WordPress action hook
 */
function admin_init_hook(): void {
	// #ifdef LICENSE
	init_license();
	// #endif
	init_admin_product_options();
	init_admin_product_bulk_edit();
	init_outlet_editor();
	init_system_status();
	init_tools();
	init_admin_page_list_table();
	init_admin_product_list_table();
	init_admin_order();
}

/**
 * Register the plugin's init hooks once WooCommerce is active.
 *
 * Fired by `woocommerce_loaded`.
 *
 * @internal WordPress action hook
 */
function woocommerce_loaded_hook(): void {
	init_theme_json();
	add_action( 'init', 'OutletPro\init_hook', 20 );
	add_action( 'admin_init', 'OutletPro\admin_init_hook' );
	if ( wp_is_block_theme() ) {
		return;
	}
	init_widgets();
}

add_action( 'woocommerce_loaded', 'OutletPro\woocommerce_loaded_hook' );

/**
 * Plugin activation hook.
 *
 * @internal
 */
function activate(): void {
	\wc_get_logger()->info( 'Activating Outlet plugin.' );

	try {
		if ( false !== get_option( 'outletpro_db_version' ) ) {
			require __DIR__ . '/migrate.php';
		}
		init_taxonomies(); // Needed since init hook does not run on activation.
		init_settings(); // Register option hooks before seeding search index settings.
		seed_settings();
		seed_theme_mods();
		add_option( 'outletpro_db_version', DB_VERSION, '', true );
		init_patterns(); // Needed to create the outlet page.
		seed_outlet_status_taxonomy();
		create_outlet_page();
		if ( ! wp_is_block_theme() ) {
			register_classic_outlet_sidebar();
			seed_outlet_hero_widgets();
		}
		seed_activated_at_option();
	} catch ( \RuntimeException $e ) {
		\wc_get_logger()->error( $e->getMessage() );
	}
}

register_activation_hook( __FILE__, __NAMESPACE__ . '\activate' );

add_action(
	'before_woocommerce_init',
	function (): void {
		if ( ! class_exists( \Automattic\WooCommerce\Utilities\FeaturesUtil::class ) ) {
			return;
		}
		\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', PLUGIN_FILE, true );
	}
);
