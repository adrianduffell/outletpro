<?php
/**
 * Tests for register_added_at_meta().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\register_added_at_meta;

class Test_Register_Added_At_Meta extends WP_UnitTestCase {

	public function test_registers_a_single_string_for_products(): void {
		// Arrange.
		unregister_post_meta( 'product', 'outletpro_added_at' );

		// Act.
		register_added_at_meta();

		// Assert.
		$meta = get_registered_meta_keys( 'post', 'product' )['outletpro_added_at'];
		$this->assertSame( 'string', $meta['type'] );
		$this->assertTrue( $meta['single'] );
		$this->assertFalse( $meta['show_in_rest'] );
	}

	public function test_defaults_missing_metadata_to_an_empty_string(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		unregister_post_meta( 'product', 'outletpro_added_at' );

		// Act.
		register_added_at_meta();

		// Assert.
		$this->assertSame( '', get_post_meta( $product->get_id(), 'outletpro_added_at', true ) );
		$this->assertFalse( metadata_exists( 'post', $product->get_id(), 'outletpro_added_at' ) );
	}

	public function test_registers_a_single_private_integer_for_products(): void {
		// Arrange.
		unregister_post_meta( 'product', '_outletpro_added_at' );

		// Act.
		register_added_at_meta();

		// Assert.
		$meta = get_registered_meta_keys( 'post', 'product' )['_outletpro_added_at'];
		$this->assertSame( 'integer', $meta['type'] );
		$this->assertTrue( $meta['single'] );
		$this->assertFalse( $meta['show_in_rest'] );
	}

	public function test_defaults_missing_private_metadata_to_an_empty_string(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		unregister_post_meta( 'product', '_outletpro_added_at' );

		// Act.
		register_added_at_meta();

		// Assert.
		$this->assertSame( '', get_post_meta( $product->get_id(), '_outletpro_added_at', true ) );
		$this->assertFalse( metadata_exists( 'post', $product->get_id(), '_outletpro_added_at' ) );
	}
}
