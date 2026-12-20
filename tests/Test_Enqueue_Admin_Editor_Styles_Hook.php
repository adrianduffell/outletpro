<?php
/**
 * Tests for enqueue_admin_editor_styles_hook().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\deinit_enqueue;
use function OutletPro\enqueue_init;

class Test_Enqueue_Admin_Editor_Styles_Hook extends WP_UnitTestCase {

	public function test_enqueues_admin_editor_style_in_admin(): void {
		// Arrange.
		deinit_enqueue();
		enqueue_init();
		set_current_screen( 'dashboard' );

		// Act.
		do_action( 'enqueue_block_assets' );

		// Assert.
		$this->assertTrue( wp_style_is( 'outletpro-admin-editor', 'enqueued' ) );
	}

	public function test_does_not_enqueue_admin_editor_style_on_front_end(): void {
		// Arrange.
		deinit_enqueue();
		enqueue_init();
		set_current_screen( 'front' );

		// Act.
		do_action( 'enqueue_block_assets' );

		// Assert.
		$this->assertFalse( wp_style_is( 'outletpro-admin-editor', 'enqueued' ) );
	}

	public function test_canvas_preview_does_not_load_woocommerce_checkout_scripts(): void {
		// Arrange.
		deinit_enqueue();
		enqueue_init();
		set_current_screen( 'site-editor' );
		get_current_screen()->is_block_editor( true );

		// Act.
		$assets = _wp_get_iframed_editor_assets();

		// Assert.
		$this->assertStringContainsString( 'outletpro-block-cart-editor-js', $assets['scripts'] );
		$this->assertStringNotContainsString( 'outletpro-checkout-filters-js', $assets['scripts'] );
		$this->assertStringNotContainsString( 'wc-blocks-checkout-js', $assets['scripts'] );
		$this->assertStringNotContainsString( 'wc-blocks-data-store-js', $assets['scripts'] );
	}

	public function test_canvas_preview_loads_block_styles_only(): void {
		// Arrange.
		deinit_enqueue();
		set_current_screen( 'site-editor' );
		get_current_screen()->is_block_editor( true );
		enqueue_init();

		// Act.
		$assets = _wp_get_iframed_editor_assets();

		// Assert.
		$this->assertStringContainsString( 'build/blocks.css', $assets['styles'] );
		$this->assertStringNotContainsString( 'build/style-index.css', $assets['styles'] );
	}
}
