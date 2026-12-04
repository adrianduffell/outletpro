<?php
/**
 * Tests for register_disable_auto_markdown_meta().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\register_disable_auto_markdown_meta;

class Test_Register_Disable_Auto_Markdown_Meta extends WP_UnitTestCase {
	public function test_defaults_missing_product_metadata_to_zero(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		unregister_post_meta( 'product', '_outletpro_disable_auto_markdown' );

		// Act.
		register_disable_auto_markdown_meta();

		// Assert.
		$this->assertSame( '0', get_post_meta( $product->get_id(), '_outletpro_disable_auto_markdown', true ) );
	}
}
