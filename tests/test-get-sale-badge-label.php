<?php
/**
 * Tests for get_sale_badge_label().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\add_to_outlet;
use function OutletPro\batch_price_tiers;
use function OutletPro\deinit_taxonomies;
use function OutletPro\get_sale_badge_label;
use function OutletPro\init_taxonomies;
use function OutletPro\set_search_index_facets;
use function OutletPro\truncate_outlet_search_index_taxonomy;

class Test_Get_Sale_Badge_Label extends WP_UnitTestCase {

	public function test_returns_null_for_non_outlet_products(): void {
		// Arrange.
		init_taxonomies();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '55' );

		// Act.
		$label = get_sale_badge_label( $product );

		// Assert.
		$this->assertNull( $label );
	}

	public function test_shows_the_first_price_level_label(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 160, 40, 80 ) );
		update_option( 'woocommerce_currency', 'USD' );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '200' );
		$product->set_price( '120' );
		add_to_outlet( $product );
		set_search_index_facets( $product, 40, null );

		// Act.
		$text = get_sale_badge_label( $product );

		// Assert.
		$this->assertSame( 'Under $40', $text );
	}

	public function test_shows_the_second_price_level_label(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 40, 80, 160 ) );
		update_option( 'woocommerce_currency', 'USD' );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '80' );
		add_to_outlet( $product );
		set_search_index_facets( $product, 80, null );

		// Act.
		$text = get_sale_badge_label( $product );

		// Assert.
		$this->assertSame( 'Under $80', $text );
	}

	public function test_shows_the_discount_for_a_price_level_after_the_second(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 10, 20, 30 ) );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '25' );
		add_to_outlet( $product );
		set_search_index_facets( $product, 30, null );

		// Act.
		$label = get_sale_badge_label( $product );

		// Assert.
		$this->assertSame( '75% off', $label );
	}

	public function test_shows_the_first_price_level_when_only_one_exists(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 80 ) );
		update_option( 'woocommerce_currency', 'USD' );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '20' );
		add_to_outlet( $product );
		set_search_index_facets( $product, 80, null );

		// Act.
		$label = get_sale_badge_label( $product );

		// Assert.
		$this->assertSame( 'Under $80', $label );
	}

	public function test_shows_the_discount_when_no_price_levels_exist(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '0' );
		add_to_outlet( $product );

		// Act.
		$text = get_sale_badge_label( $product );

		// Assert.
		$this->assertSame( '100% off', $text );
	}

	public function test_uses_the_calculated_markdown_when_no_price_facet_is_assigned(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 10, 20, 30 ) );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '19.50' );
		add_to_outlet( $product );
		set_search_index_facets( $product, null, 70 );

		// Act.
		$label = get_sale_badge_label( $product );

		// Assert.
		$this->assertSame( '81% off', $label );
	}

	public function test_returns_null_when_product_has_no_discount(): void {
		// Arrange.
		init_taxonomies();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '100' );
		add_to_outlet( $product );

		// Act.
		$text = get_sale_badge_label( $product );

		// Assert.
		$this->assertNull( $text );
	}

	public function test_throws_when_outlet_status_cannot_be_determined(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		deinit_taxonomies();

		// Expect.
		$this->expectException( RuntimeException::class );
		$this->expectExceptionMessage( 'Outlet status taxonomy does not exist.' );

		// Act.
		get_sale_badge_label( $product );
	}
}
