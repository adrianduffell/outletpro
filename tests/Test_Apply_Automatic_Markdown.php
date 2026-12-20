<?php
/**
 * Tests for apply_automatic_markdown().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use PHPUnit\Framework\Attributes\DataProvider;
use function OutletPro\apply_automatic_markdown;
use const OutletPro\OUTLET_AUTO_MARKDOWN_OPTION;
use const OutletPro\OUTLET_MARKDOWN_LADDER_OPTION;
use const OutletPro\OUTLET_MARKDOWN_LEVELS_OPTION;

class Test_Apply_Automatic_Markdown extends WP_UnitTestCase {

	public function test_allows_an_explicit_full_markdown_of_a_subprecision_price(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 100 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '0.004' );
		$product->save();
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertSame( '0.00', $saved->get_price( 'edit' ) );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider formatted_regular_prices
	 */
	#[DataProvider( 'formatted_regular_prices' )]
	public function test_formats_regular_prices_using_the_store_precision( string $regular_price, int $decimals, string $expected ): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		update_option( 'woocommerce_price_num_decimals', $decimals );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( $regular_price );
		$product->save();

		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		// Act.
		apply_automatic_markdown( $product );

		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertSame( $regular_price, $saved->get_regular_price( 'edit' ) );
		$this->assertSame( $expected, $saved->get_sale_price( 'edit' ) );
		$this->assertSame( $expected, $saved->get_price( 'edit' ) );
	}

	/**
	 * Provide raw product prices and the sale prices at each store precision.
	 *
	 * @return array<int, array{string, int, string}>
	 */
	public static function formatted_regular_prices(): array {
		return array(
			array( '499', 0, '349' ),
			array( '499', 2, '349.00' ),
			array( '499', 3, '349.300' ),
			array( '1995.00', 0, '1395' ),
			array( '19.9500', 2, '13.95' ),
			array( '19.955', 2, '13.97' ),
			array( '19.95', 3, '13.965' ),
			array( '4.99', 3, '3.493' ),
			array( '1080.01', 0, '750' ),
		);
	}

	public function test_replaces_scheduled_sale_price(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ), array( 15, 50 ), array( 29, 70 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_sale_price( '50' );
		$product->set_date_on_sale_from( time() + DAY_IN_SECONDS );
		$product->set_date_on_sale_to( time() + WEEK_IN_SECONDS );
		$product->save();

		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		// Act.
		apply_automatic_markdown( $product );

		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertSame( '70.00', $saved->get_sale_price( 'edit' ) );
		$this->assertSame( '70.00', $saved->get_price( 'edit' ) );
		$this->assertNull( $saved->get_date_on_sale_from() );
		$this->assertNull( $saved->get_date_on_sale_to() );
	}

	public function test_preserves_a_lower_sale_price_and_its_sale_dates(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ), array( 15, 50 ), array( 29, 70 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$from    = time() - DAY_IN_SECONDS;
		$to      = time() + WEEK_IN_SECONDS;
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_sale_price( '50' );
		$product->set_date_on_sale_from( $from );
		$product->set_date_on_sale_to( $to );
		$product->save();

		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		// Act.
		apply_automatic_markdown( $product );

		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertSame( '50', $saved->get_sale_price( 'edit' ) );
		$this->assertSame( '50', $saved->get_price( 'edit' ) );
		$this->assertSame( $from, $saved->get_date_on_sale_from()->getTimestamp() );
		$this->assertSame( $to, $saved->get_date_on_sale_to()->getTimestamp() );
	}

	public function test_clears_sale_dates(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_sale_price( '80' );
		$product->set_date_on_sale_from( time() - DAY_IN_SECONDS );
		$product->set_date_on_sale_to( time() + WEEK_IN_SECONDS );
		$product->save();

		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		// Act.
		apply_automatic_markdown( $product );

		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertNull( $saved->get_date_on_sale_from() );
		$this->assertNull( $saved->get_date_on_sale_to() );
	}

	public function test_preserves_deeper_variation_discounts_while_marking_down_other_variations(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = new WC_Product_Variable();
		$product->save();
		$first = new WC_Product_Variation();
		$first->set_parent_id( $product->get_id() );
		$first->set_regular_price( '100' );
		$first->set_sale_price( '50' );
		$first->save();
		$second = new WC_Product_Variation();
		$second->set_parent_id( $product->get_id() );
		$second->set_regular_price( '200.95' );
		$second->set_sale_price( '180' );
		$second->save();
		$third = new WC_Product_Variation();
		$third->set_parent_id( $product->get_id() );
		$third->set_regular_price( '1995.00' );
		$third->set_sale_price( '1800' );
		$third->save();
		$fourth = new WC_Product_Variation();
		$fourth->set_parent_id( $product->get_id() );
		$fourth->set_regular_price( '53.49' );
		$fourth->set_sale_price( '50' );
		$fourth->save();
		$product = wc_get_product( $product->get_id() );

		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		$product->save_meta_data();
		// Act.
		apply_automatic_markdown( $product );

		// Assert.
		$this->assertSame( '50', wc_get_product( $first->get_id() )->get_sale_price( 'edit' ) );
		$this->assertSame( '140.65', wc_get_product( $second->get_id() )->get_sale_price( 'edit' ) );
		$this->assertSame( '1396.50', wc_get_product( $third->get_id() )->get_sale_price( 'edit' ) );
		$this->assertSame( '37.44', wc_get_product( $fourth->get_id() )->get_sale_price( 'edit' ) );
		$this->assertSame( '37.44', $product->get_variation_price( 'min' ) );
		$this->assertSame( '1396.50', $product->get_variation_price( 'max' ) );
	}

	public function test_preserves_a_lower_active_sale_when_charming_would_raise_it(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '200.95' );
		$product->set_sale_price( '140.50' );
		$product->save();

		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		// Act.
		apply_automatic_markdown( $product );

		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertSame( '140.50', $saved->get_sale_price( 'edit' ) );
		$this->assertSame( '140.50', $saved->get_price( 'edit' ) );
	}

	public function test_uses_appealing_endings_for_prices_ending_in_99(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '2.99' );
		$product->save();

		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		// Act.
		apply_automatic_markdown( $product );

		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertSame( '1.99', $saved->get_sale_price( 'edit' ) );
		$this->assertSame( '1.99', $saved->get_price( 'edit' ) );
	}

	public function test_rounds_a_whole_price_of_ten_down_to_a_half(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 33 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '10.00' );
		$product->save();

		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		// Act.
		apply_automatic_markdown( $product );

		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertSame( '6.50', $saved->get_sale_price( 'edit' ) );
		$this->assertSame( '6.50', $saved->get_price( 'edit' ) );
	}

	public function test_uses_unfiltered_regular_prices_when_saving_markdowns(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->save();
		add_filter( 'woocommerce_product_get_regular_price', static fn(): string => '50' );
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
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
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product   = WC_Helper_Product::create_variation_product();
		$variation = wc_get_product( $product->get_children()[0] );
		$variation->set_regular_price( '100' );
		$variation->save();
		add_filter( 'woocommerce_product_variation_get_regular_price', static fn(): string => '50' );
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		$product->save_meta_data();
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$saved = wc_get_product( $variation->get_id() );
		$this->assertSame( '50', $saved->get_regular_price() );
		$this->assertSame( '100', $saved->get_regular_price( 'edit' ) );
		$this->assertSame( '70.00', $saved->get_sale_price( 'edit' ) );
	}

	public function test_applies_the_instant_markdown(): void {
		// Arrange.
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LEVELS_OPTION, array( 70, 30, 50 ) );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 45, 70 ), array( 1, 30 ), array( 15, 50 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '19.99' );
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$saved = wc_get_product( $product->get_id() );
		$this->assertSame( '13.99', $saved->get_sale_price() );
		$this->assertSame( '13.99', $saved->get_price() );
	}

	public function test_does_not_apply_a_price_without_an_instant_markdown(): void {
		// Arrange.
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array() );
		$product = WC_Helper_Product::create_simple_product();
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$this->assertSame( '', $product->get_sale_price() );
	}

	public function test_does_not_apply_a_price_without_an_outlet_timestamp(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		$product = WC_Helper_Product::create_simple_product();
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$this->assertSame( '', $product->get_sale_price() );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider outlet_ages
	 */
	#[DataProvider( 'outlet_ages' )]
	public function test_applies_the_markdown_for_the_outlet_age( int $age, string $expected ): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ), array( 15, 50 ), array( 45, 70 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		update_option( 'timezone_string', 'Australia/Perth' );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z', time() - $age ) );
		$product->save();
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$this->assertSame( $expected, wc_get_product( $product->get_id() )->get_sale_price( 'edit' ) );
	}

	/**
	 * Provide outlet ages in seconds and their sale prices.
	 *
	 * @return array<array{int, string}>
	 */
	public static function outlet_ages(): array {
		return array(
			array( 0, '70.00' ),
			array( 14 * DAY_IN_SECONDS - HOUR_IN_SECONDS, '70.00' ),
			array( 14 * DAY_IN_SECONDS, '50.00' ),
			array( 28 * DAY_IN_SECONDS, '50.00' ),
			array( 44 * DAY_IN_SECONDS, '30.00' ),
			array( 49 * DAY_IN_SECONDS, '30.00' ),
			array( -DAY_IN_SECONDS, '' ),
		);
	}

	public function test_uses_the_parent_outlet_age_for_variations(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ), array( 15, 50 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_variation_product();
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z', time() - 14 * DAY_IN_SECONDS ) );
		$product->save_meta_data();
		$variation = wc_get_product( $product->get_children()[0] );
		$variation->set_regular_price( '100' );
		$variation->save();
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$this->assertSame( '50.00', wc_get_product( $variation->get_id() )->get_sale_price( 'edit' ) );
	}

	public function test_rejects_an_invalid_outlet_timestamp(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		$product->update_meta_data( 'outletpro_added_at', 'invalid' );
		// Expect.
		$this->expectException( RuntimeException::class );
		// Act.
		apply_automatic_markdown( $product );
	}

	public function test_marks_down_variable_product_children(): void {
		// Arrange.
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 100 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_variation_product();
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		$product->save_meta_data();
		// Act.
		apply_automatic_markdown( $product );
		// Assert.
		$child = wc_get_product( $product->get_children()[0] );
		$this->assertSame( '0.00', $child->get_sale_price() );
		$this->assertSame( '0.00', $product->get_variation_price( 'max' ) );
	}
}
