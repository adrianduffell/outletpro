<?php
/**
 * Tests for deactivate_auto_markdowns_hook().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\init_auto_markdowns;
use const OutletPro\PLUGIN_FILE;

class Test_Deactivate_Auto_Markdowns_Hook extends WP_UnitTestCase {

	public function test_cancels_only_automatic_markdown_actions(): void {
		// Arrange.
		require_once ABSPATH . 'wp-admin/includes/plugin.php';
		init_auto_markdowns();
		as_enqueue_async_action( 'outletpro_run_auto_markdowns_batch', array( 1 ), 'outletpro' );
		as_enqueue_async_action( 'outletpro_reindex_search_facets', array( 1 ), 'outletpro' );
		update_option( 'active_plugins', array( plugin_basename( PLUGIN_FILE ) ) );
		// Act.
		deactivate_plugins( plugin_basename( PLUGIN_FILE ) );
		// Assert.
		$this->assertFalse( as_has_scheduled_action( 'outletpro_run_auto_markdowns', null, 'outletpro' ) );
		$this->assertFalse( as_has_scheduled_action( 'outletpro_run_auto_markdowns_batch', null, 'outletpro' ) );
		$this->assertTrue( as_has_scheduled_action( 'outletpro_reindex_search_facets', array( 1 ), 'outletpro' ) );
	}
}
