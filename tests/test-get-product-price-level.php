<?php
/**
 * Tests for get_product_price_level().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\batch_price_tiers;
use function OutletPro\deinit_taxonomies;
use function OutletPro\get_product_price_level;
use function OutletPro\init_taxonomies;
use function OutletPro\set_search_index_facets;
use function OutletPro\truncate_outlet_search_index_taxonomy;

class Test_Get_Product_Price_Level extends WP_UnitTestCase {

	public function test_returns_the_price_level_from_the_search_index(): void {
		// Arrange.
		init_taxonomies();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '20' );
		set_search_index_facets( $product, 65, null );

		// Act.
		$level = get_product_price_level( $product );

		// Assert.
		$this->assertSame( 65, $level );
	}

	public function test_returns_null_when_no_level_is_assigned(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 30, 50, 70 ) );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '10' );
		set_search_index_facets( $product, null, null );

		// Act.
		$level = get_product_price_level( $product );

		// Assert.
		$this->assertNull( $level );
	}

	public function test_returns_null_for_an_unsaved_product(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 25, 50 ) );
		$saved_product = WC_Helper_Product::create_simple_product();
		set_search_index_facets( $saved_product, 25, null );
		$GLOBALS['post'] = get_post( $saved_product->get_id() );
		$product         = new WC_Product_Simple();

		// Act.
		$level = get_product_price_level( $product );

		// Assert.
		$this->assertNull( $level );
	}

	public function test_throws_when_the_search_index_taxonomy_is_missing(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		deinit_taxonomies();

		// Expect.
		$this->expectException( RuntimeException::class );
		$this->expectExceptionMessage( 'Outlet price tiers could not be retrieved.' );

		// Act.
		get_product_price_level( $product );
	}
}
