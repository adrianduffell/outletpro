<?php
/**
 * Tests for apply_automatic_markdown().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\apply_automatic_markdown;
use const OutletPro\OUTLET_AUTO_MARKDOWN_OPTION;
use const OutletPro\OUTLET_MARKDOWN_LEVELS_OPTION;

class Test_Apply_Automatic_Markdown extends WP_UnitTestCase {
	public function test_uses_unfiltered_regular_prices_when_saving_markdowns(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LEVELS_OPTION, array( 30 ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->save();
		add_filter( 'woocommerce_product_get_regular_price', static fn(): string => '50' );
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertSame( '50', $saved->get_regular_price() );
		$this->assertSame( '100', $saved->get_regular_price( 'edit' ) );
		$this->assertSame( '70.00', $saved->get_sale_price( 'edit' ) );
	}

	public function test_uses_unfiltered_variation_prices_when_saving_markdowns(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LEVELS_OPTION, array( 30 ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product   = WC_Helper_Product::create_variation_product();
		$variation = wc_get_product( $product->get_children()[0] );
		$variation->set_regular_price( '100' );
		$variation->save();
		add_filter( 'woocommerce_product_variation_get_regular_price', static fn(): string => '50' );
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$saved = wc_get_product( $variation->get_id() );
		$this->assertSame( '50', $saved->get_regular_price() );
		$this->assertSame( '100', $saved->get_regular_price( 'edit' ) );
		$this->assertSame( '70.00', $saved->get_sale_price( 'edit' ) );
	}

	public function test_uses_lowest_level_and_currency_precision_and_clears_sale_dates(): void {
		// Arrange.
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, 'yes' );
		update_option( OUTLET_MARKDOWN_LEVELS_OPTION, array( 70, 30, 50 ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '19.99' );
		$product->set_date_on_sale_from( time() + DAY_IN_SECONDS );
		$product->set_date_on_sale_to( time() + WEEK_IN_SECONDS );
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertSame( '13.99', $saved->get_sale_price() );
		$this->assertSame( '13.99', $saved->get_price() );
		$this->assertNull( $saved->get_date_on_sale_from() );
		$this->assertNull( $saved->get_date_on_sale_to() );
	}

	public function test_does_not_apply_a_price_without_markdown_levels(): void {
		// Arrange.
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, 'yes' );
		update_option( OUTLET_MARKDOWN_LEVELS_OPTION, array() );
		$product = WC_Helper_Product::create_simple_product();
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$this->assertSame( '', $product->get_sale_price() );
	}

	public function test_marks_down_variable_product_children(): void {
		// Arrange.
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, 'yes' );
		update_option( OUTLET_MARKDOWN_LEVELS_OPTION, array( 100 ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_variation_product();
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$child = wc_get_product( $product->get_children()[0] );
		$this->assertSame( '0.00', $child->get_sale_price() );
		$this->assertSame( '0.00', $product->get_variation_price( 'max' ) );
	}

	public function test_rejects_out_of_range_levels(): void {
		// Arrange.
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, 'yes' );
		update_option( OUTLET_MARKDOWN_LEVELS_OPTION, array( 101 ) );
		$product = WC_Helper_Product::create_simple_product();
		// Expect.
		$this->expectException( RuntimeException::class );
		// Act.
		apply_automatic_markdown( $product );
	}
}
