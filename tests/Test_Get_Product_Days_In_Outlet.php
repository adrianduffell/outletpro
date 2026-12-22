<?php
/**
 * Tests for get_product_days_in_outlet().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use PHPUnit\Framework\Attributes\DataProvider;
use function OutletPro\get_product_days_in_outlet;

class Test_Get_Product_Days_In_Outlet extends WP_UnitTestCase {

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider outlet_ages
	 */
	#[DataProvider( 'outlet_ages' )]
	public function test_returns_the_outlet_day( int $age, int $expected ): void {
		// Arrange.
		update_option( 'timezone_string', 'Australia/Perth' );
		$product = WC_Helper_Product::create_simple_product();
		$product->update_meta_data( '_outletpro_added_at', time() - $age );
		// Act.
		$day = get_product_days_in_outlet( $product );
		// Assert.
		$this->assertSame( $expected, $day );
	}

	/**
	 * Provide outlet ages in seconds and their day numbers.
	 *
	 * @return array<array{int, int}>
	 */
	public static function outlet_ages(): array {
		return array(
			array( 0, 1 ),
			array( DAY_IN_SECONDS - HOUR_IN_SECONDS, 1 ),
			array( DAY_IN_SECONDS, 2 ),
			array( 14 * DAY_IN_SECONDS, 15 ),
		);
	}

	public function test_returns_null_without_an_outlet_timestamp(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		// Act.
		$day = get_product_days_in_outlet( $product );
		// Assert.
		$this->assertNull( $day );
	}

	public function test_reads_a_persisted_unix_timestamp(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		$product->update_meta_data( '_outletpro_added_at', time() - DAY_IN_SECONDS );
		$product->save_meta_data();
		$product = wc_get_product( $product->get_id() );
		// Act.
		$day = get_product_days_in_outlet( $product );
		// Assert.
		$this->assertSame( 2, $day );
	}

	public function test_ignores_a_legacy_outlet_timestamp(): void {
		// Arrange.
		update_option( 'timezone_string', 'Australia/Perth' );
		$product = WC_Helper_Product::create_simple_product();
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z', time() - DAY_IN_SECONDS ) );
		$product->save_meta_data();
		$product = wc_get_product( $product->get_id() );
		// Act.
		$day = get_product_days_in_outlet( $product );
		// Assert.
		$this->assertNull( $day );
	}

	public function test_returns_null_for_a_future_outlet_timestamp(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		$product->update_meta_data( '_outletpro_added_at', time() + DAY_IN_SECONDS );
		// Act.
		$day = get_product_days_in_outlet( $product );
		// Assert.
		$this->assertNull( $day );
	}

	public function test_uses_the_parent_timestamp_for_variations(): void {
		// Arrange.
		$product = WC_Helper_Product::create_variation_product();
		$product->update_meta_data( '_outletpro_added_at', time() - 14 * DAY_IN_SECONDS );
		$product->save_meta_data();
		$variation = wc_get_product( $product->get_children()[0] );
		// Act.
		$day = get_product_days_in_outlet( $variation );
		// Assert.
		$this->assertSame( 15, $day );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider invalid_outlet_timestamps
	 * @param mixed $timestamp Invalid outlet timestamp.
	 * @phpcsSuppress SlevomatCodingStandard.TypeHints.ParameterTypeHint.MissingNativeTypeHint
	 */
	#[DataProvider( 'invalid_outlet_timestamps' )]
	public function test_rejects_an_invalid_outlet_timestamp( $timestamp ): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		$product->update_meta_data( '_outletpro_added_at', $timestamp );
		// Expect.
		$this->expectException( RuntimeException::class );
		// Act.
		get_product_days_in_outlet( $product );
	}

	/**
	 * Provide invalid outlet timestamps.
	 *
	 * @return array<array{mixed}>
	 */
	public static function invalid_outlet_timestamps(): array {
		return array(
			array( true ),
			array( 123.0 ),
			array( 123.5 ),
			array( array() ),
			array( '2026-01-02T03:04:05Z' ),
			array( '2026-01-02 03:04:05' ),
			array( 'invalid' ),
			array( '2026-02-30T00:00:00Z' ),
			array( '999999999999999999999999' ),
		);
	}
}
