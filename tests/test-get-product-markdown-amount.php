<?php
/**
 * Tests for get_product_markdown_amount().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\get_product_markdown_amount;

class Test_Get_Product_Markdown_Amount extends WP_UnitTestCase {

	public function test_returns_the_discount_as_an_integer(): void {
		// Arrange.
		$product = new WC_Product_Simple();
		$product->set_regular_price( '100' );
		$product->set_price( '55' );

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 45, $amount );
	}

	public function test_rounds_half_a_percent_up(): void {
		// Arrange.
		$product = new WC_Product_Simple();
		$product->set_regular_price( '200' );
		$product->set_price( '109' );

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 46, $amount );
	}

	public function test_rounds_down_below_half_a_percent(): void {
		// Arrange.
		$product = new WC_Product_Simple();
		$product->set_regular_price( '200' );
		$product->set_price( '109.20' );

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 45, $amount );
	}

	public function test_returns_zero_when_price_exceeds_regular_price(): void {
		// Arrange.
		$product = new WC_Product_Simple();
		$product->set_regular_price( '100' );
		$product->set_price( '110' );

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 0, $amount );
	}

	public function test_returns_zero_when_regular_price_is_missing(): void {
		// Arrange.
		$product = new WC_Product_Simple();
		$product->set_price( '55' );

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 0, $amount );
	}

	public function test_returns_zero_when_current_price_is_missing(): void {
		// Arrange.
		$product = new WC_Product_Simple();
		$product->set_regular_price( '100' );

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 0, $amount );
	}

	public function test_returns_zero_when_regular_price_is_zero(): void {
		// Arrange.
		$product = new WC_Product_Simple();
		$product->set_regular_price( '0' );
		$product->set_price( '0' );

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 0, $amount );
	}

	public function test_returns_one_hundred_for_a_free_product(): void {
		// Arrange.
		$product = new WC_Product_Simple();
		$product->set_regular_price( '100' );
		$product->set_price( '0' );

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 100, $amount );
	}

	public function test_throws_when_current_price_is_invalid(): void {
		// Arrange.
		$product = new WC_Product_Simple();
		$product->set_regular_price( '100' );
		$product->set_price( '55' );
		add_filter( 'woocommerce_product_get_price', '__return_empty_array', PHP_INT_MAX );

		// Expect.
		$this->expectException( RuntimeException::class );
		$this->expectExceptionMessage( 'Outlet product price is invalid.' );

		// Act.
		get_product_markdown_amount( $product );
	}

	public function test_returns_the_shared_visible_variation_discount(): void {
		// Arrange.
		$product = new WC_Product_Variable();
		$product->save();
		$first = new WC_Product_Variation();
		$first->set_parent_id( $product->get_id() );
		$first->set_regular_price( '100' );
		$first->set_sale_price( '55' );
		$first->save();
		$second = new WC_Product_Variation();
		$second->set_parent_id( $product->get_id() );
		$second->set_regular_price( '200' );
		$second->set_sale_price( '110' );
		$second->save();
		$hidden = new WC_Product_Variation();
		$hidden->set_parent_id( $product->get_id() );
		$hidden->set_regular_price( '100' );
		$hidden->set_sale_price( '10' );
		$hidden->set_status( 'private' );
		$hidden->save();
		$product = wc_get_product( $product->get_id() );

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 45, $amount );
	}

	public function test_returns_zero_when_variation_discounts_differ_within_the_same_tier(): void {
		// Arrange.
		$product = new WC_Product_Variable();
		$product->save();
		$first = new WC_Product_Variation();
		$first->set_parent_id( $product->get_id() );
		$first->set_regular_price( '100' );
		$first->set_sale_price( '55' );
		$first->save();
		$second = new WC_Product_Variation();
		$second->set_parent_id( $product->get_id() );
		$second->set_regular_price( '200' );
		$second->set_sale_price( '120' );
		$second->save();
		$product = wc_get_product( $product->get_id() );

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 0, $amount );
	}

	public function test_returns_zero_when_variable_product_has_no_variations(): void {
		// Arrange.
		$product = new WC_Product_Variable();

		// Act.
		$amount = get_product_markdown_amount( $product );

		// Assert.
		$this->assertSame( 0, $amount );
	}
}
