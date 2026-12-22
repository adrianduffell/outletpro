<?php
/**
 * Tests for init_products().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\init_products;

class Test_Init_Products extends WP_UnitTestCase {

	public function test_registers_the_outlet_timestamp(): void {
		// Arrange.
		unregister_post_meta( 'product', 'outletpro_added_at' );

		// Act.
		init_products();

		// Assert.
		$this->assertArrayHasKey( 'outletpro_added_at', get_registered_meta_keys( 'post', 'product' ) );
	}

	public function test_registers_the_private_outlet_timestamp(): void {
		// Arrange.
		unregister_post_meta( 'product', '_outletpro_added_at' );

		// Act.
		init_products();

		// Assert.
		$this->assertArrayHasKey( '_outletpro_added_at', get_registered_meta_keys( 'post', 'product' ) );
	}
}
