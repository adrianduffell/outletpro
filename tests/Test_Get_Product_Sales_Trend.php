<?php
/**
 * Tests for get_product_sales_trend().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use Automattic\WooCommerce\Admin\API\Reports\Orders\Stats\DataStore as OrderStats;
use Automattic\WooCommerce\Admin\API\Reports\Products\DataStore as ProductStats;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use function OutletPro\get_product_sales_trend;

class Test_Get_Product_Sales_Trend extends WP_UnitTestCase {

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider sales_periods
	 * @param array<array<int, int|string>> $sales Orders to create.
	 */
	#[DataProvider( 'sales_periods' )]
	public function test_compares_units_sold( array $sales, int $days, string $timezone, int $expected ): void { // phpcs:ignore Generic.Metrics.NestingLevel.MaxExceeded -- Create independent orders for each dataset.
		// Arrange.
		update_option( 'timezone_string', $timezone );
		$product = WC_Helper_Product::create_simple_product();
		$now     = time();
		array_map(
			static function ( array $sale ) use ( $product, $now ): void {
				$order = new WC_Order();
				$order->set_status( $sale[2] );
				$order->set_date_created( $now - $sale[0] * DAY_IN_SECONDS - ( $sale[4] ?? 0 ) );
				$order->set_parent_id( empty( $sale[3] ) ? 0 : wc_create_order()->get_id() );
				$order->add_product( $product, $sale[1] );
				$order->calculate_totals();
				$order->save();
				OrderStats::sync_order( $order->get_id() );
				ProductStats::sync_order_products( $order->get_id() );
			},
			$sales
		);

		// Act.
		$trend = get_product_sales_trend( $product->get_id(), $days );

		// Assert.
		$this->assertSame( $expected, $trend );
	}

	/**
	 * Provide days ago, quantity, status, optional parent flag, and seconds offset.
	 *
	 * @return array<string, array{array<array<int, int|string>>, int, string, int}>
	 */
	public static function sales_periods(): array {
		return array(
			'increasing'                     => array( array( array( 5, 7, 'completed' ), array( 40, 1, 'completed' ) ), 30, 'UTC', 1 ),
			'decreasing'                     => array( array( array( 5, 1, 'completed' ), array( 40, 7, 'completed' ) ), 30, 'UTC', -1 ),
			'equal'                          => array( array( array( 5, 2, 'completed' ), array( 40, 2, 'completed' ) ), 30, 'UTC', 0 ),
			'increase within tolerance'      => array( array( array( 5, 109, 'completed' ), array( 20, 100, 'completed' ) ), 15, 'UTC', 0 ),
			'decrease within tolerance'      => array( array( array( 5, 91, 'completed' ), array( 20, 100, 'completed' ) ), 15, 'UTC', 0 ),
			'increase at tolerance'          => array( array( array( 5, 110, 'completed' ), array( 20, 100, 'completed' ) ), 15, 'UTC', 0 ),
			'decrease at tolerance'          => array( array( array( 5, 90, 'completed' ), array( 20, 100, 'completed' ) ), 15, 'UTC', 0 ),
			'increase beyond tolerance'      => array( array( array( 5, 111, 'completed' ), array( 20, 100, 'completed' ) ), 15, 'UTC', 1 ),
			'decrease beyond tolerance'      => array( array( array( 5, 89, 'completed' ), array( 20, 100, 'completed' ) ), 15, 'UTC', -1 ),
			'fractional tolerance inside'    => array( array( array( 5, 67, 'completed' ), array( 20, 61, 'completed' ) ), 15, 'UTC', 0 ),
			'fractional tolerance outside'   => array( array( array( 5, 68, 'completed' ), array( 20, 61, 'completed' ) ), 15, 'UTC', 1 ),
			'one unit increase'              => array( array( array( 5, 5, 'completed' ), array( 20, 4, 'completed' ) ), 15, 'UTC', 0 ),
			'one unit decrease'              => array( array( array( 5, 4, 'completed' ), array( 20, 5, 'completed' ) ), 15, 'UTC', 0 ),
			'three unit increase'            => array( array( array( 5, 7, 'completed' ), array( 20, 4, 'completed' ) ), 15, 'UTC', 0 ),
			'increase at unit tolerance'     => array( array( array( 5, 9, 'completed' ), array( 20, 4, 'completed' ) ), 15, 'UTC', 0 ),
			'decrease at unit tolerance'     => array( array( array( 5, 2, 'completed' ), array( 20, 7, 'completed' ) ), 15, 'UTC', 0 ),
			'increase beyond unit tolerance' => array( array( array( 5, 10, 'completed' ), array( 20, 4, 'completed' ) ), 15, 'UTC', 1 ),
			'decrease beyond unit tolerance' => array( array( array( 5, 1, 'completed' ), array( 20, 7, 'completed' ) ), 15, 'UTC', -1 ),
			'small recent sales only'        => array( array( array( 5, 5, 'completed' ) ), 15, 'UTC', 0 ),
			'small previous sales only'      => array( array( array( 20, 5, 'completed' ) ), 15, 'UTC', 0 ),
			'no orders'                      => array( array(), 30, 'UTC', 0 ),
			'recent only'                    => array( array( array( 5, 6, 'completed' ) ), 30, 'UTC', 1 ),
			'previous only'                  => array( array( array( 40, 6, 'completed' ) ), 30, 'UTC', -1 ),
			'units over orders'              => array( array( array( 5, 8, 'completed' ), array( 40, 1, 'completed' ), array( 45, 1, 'completed' ) ), 30, 'UTC', 1 ),
			'processing'                     => array( array( array( 5, 7, 'processing' ), array( 40, 1, 'completed' ) ), 30, 'UTC', 1 ),
			'pending'                        => array( array( array( 5, 50, 'pending' ), array( 40, 6, 'completed' ) ), 30, 'UTC', -1 ),
			'on hold'                        => array( array( array( 5, 50, 'on-hold' ), array( 40, 6, 'completed' ) ), 30, 'UTC', -1 ),
			'cancelled'                      => array( array( array( 5, 50, 'cancelled' ), array( 40, 6, 'completed' ) ), 30, 'UTC', -1 ),
			'failed'                         => array( array( array( 5, 50, 'failed' ), array( 40, 6, 'completed' ) ), 30, 'UTC', -1 ),
			'refunded'                       => array( array( array( 5, 50, 'refunded' ), array( 40, 6, 'completed' ) ), 30, 'UTC', 1 ),
			'previous refunded sales'        => array( array( array( 5, 1, 'completed' ), array( 40, 7, 'refunded' ) ), 30, 'UTC', -1 ),
			'child order'                    => array( array( array( 5, 50, 'completed', 1 ), array( 40, 6, 'completed' ) ), 30, 'UTC', -1 ),
			'old orders'                     => array( array( array( 61, 50, 'completed' ) ), 30, 'UTC', 0 ),
			'future orders'                  => array( array( array( -1, 50, 'completed' ) ), 30, 'UTC', 0 ),
			'custom period'                  => array( array( array( 5, 1, 'completed' ), array( 10, 7, 'completed' ) ), 7, 'UTC', -1 ),
			'east of UTC'                    => array( array( array( 0, 6, 'completed', 0, 2 * HOUR_IN_SECONDS ) ), 30, 'Australia/Perth', 1 ),
			'west of UTC'                    => array( array( array( 60, 6, 'completed', 0, -2 * HOUR_IN_SECONDS ) ), 30, 'America/New_York', -1 ),
		);
	}

	public function test_defaults_to_fifteen_day_periods(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		$order   = new WC_Order();
		$order->set_status( 'completed' );
		$order->set_date_created( time() - 20 * DAY_IN_SECONDS );
		$order->add_product( $product, 6 );
		$order->calculate_totals();
		$order->save();
		OrderStats::sync_order( $order->get_id() );
		ProductStats::sync_order_products( $order->get_id() );

		// Act.
		$trend = get_product_sales_trend( $product->get_id() );

		// Assert.
		$this->assertSame( -1, $trend );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit test dataset metadata.
	/**
	 * @testWith ["2026-11-08 07:00:00", "2026-10-24 07:30:00", -1]
	 *           ["2026-11-08 07:00:00", "2026-10-24 08:30:00", 1]
	 *           ["2026-03-15 07:00:00", "2026-02-28 05:30:00", -1]
	 *           ["2026-03-15 07:00:00", "2026-02-28 06:30:00", 1]
	 */
	#[TestWith( array( '2026-11-08 07:00:00', '2026-10-24 07:30:00', -1 ) )]
	#[TestWith( array( '2026-11-08 07:00:00', '2026-10-24 08:30:00', 1 ) )]
	#[TestWith( array( '2026-03-15 07:00:00', '2026-02-28 05:30:00', -1 ) )]
	#[TestWith( array( '2026-03-15 07:00:00', '2026-02-28 06:30:00', 1 ) )]
	public function test_uses_elapsed_periods_across_daylight_saving_changes( string $now_date, string $sale_date, int $expected ): void {
		// Arrange.
		update_option( 'timezone_string', 'America/New_York' );
		$timezone = wp_timezone();
		$now      = new DateTimeImmutable( $now_date, $timezone );
		$sale     = new DateTimeImmutable( $sale_date, $timezone );
		$product  = WC_Helper_Product::create_simple_product();
		$order    = new WC_Order();
		$order->set_status( 'completed' );
		$order->set_date_created( $sale->getTimestamp() );
		$order->add_product( $product, 6 );
		$order->calculate_totals();
		$order->save();
		OrderStats::sync_order( $order->get_id() );
		ProductStats::sync_order_products( $order->get_id() );

		// Shift formatting to a fixed clock while preserving elapsed intervals.
		$clock_offset = $now->getTimestamp() - time();
		$fixed_clock  = static fn( string $_date, string $format, int $timestamp, DateTimeZone $zone ): string => ( new DateTimeImmutable( '@' . ( $timestamp + $clock_offset ) ) )->setTimezone( $zone )->format( $format );
		add_filter( 'wp_date', $fixed_clock, 10, 4 );

		// Act.
		$trend = get_product_sales_trend( $product->get_id() );
		remove_filter( 'wp_date', $fixed_clock );

		// Assert.
		$this->assertSame( $expected, $trend );
	}

	public function test_ignores_other_products(): void {
		// Arrange.
		$product = WC_Helper_Product::create_simple_product();
		$other   = WC_Helper_Product::create_simple_product();
		$order   = new WC_Order();
		$order->set_status( 'completed' );
		$order->set_date_created( time() - DAY_IN_SECONDS );
		$order->add_product( $other, 50 );
		$order->calculate_totals();
		$order->save();
		OrderStats::sync_order( $order->get_id() );
		ProductStats::sync_order_products( $order->get_id() );

		// Act.
		$trend = get_product_sales_trend( $product->get_id() );

		// Assert.
		$this->assertSame( 0, $trend );
	}

	public function test_includes_variations_for_the_parent_product(): void {
		// Arrange.
		$product = new WC_Product_Variable();
		$product->save();
		$variation = new WC_Product_Variation();
		$variation->set_parent_id( $product->get_id() );
		$variation->set_regular_price( '25' );
		$variation->save();
		$order = new WC_Order();
		$order->set_status( 'completed' );
		$order->set_date_created( time() - DAY_IN_SECONDS );
		$order->add_product( $variation, 6 );
		$order->calculate_totals();
		$order->save();
		OrderStats::sync_order( $order->get_id() );
		ProductStats::sync_order_products( $order->get_id() );

		// Act.
		$trend = get_product_sales_trend( $product->get_id() );

		// Assert.
		$this->assertSame( 1, $trend );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider refunded_sales
	 */
	#[DataProvider( 'refunded_sales' )]
	public function test_preserves_the_original_sales_signal_after_a_refund( int $days_ago, int $refunded_quantity, int $expected ): void {
		// Arrange.
		update_option( 'woocommerce_calc_taxes', 'no' );
		$product = WC_Helper_Product::create_simple_product( true, array( 'regular_price' => '10' ) );
		$order   = new WC_Order();
		$order->set_status( 'completed' );
		$order->set_date_created( time() - $days_ago * DAY_IN_SECONDS );
		$item_id = $order->add_product( $product, 6 );
		$order->calculate_totals();
		$order->save();
		$refund = wc_create_refund(
			array(
				'order_id'   => $order->get_id(),
				'amount'     => $refunded_quantity * 10,
				'line_items' => array(
					$item_id => array(
						'qty'          => $refunded_quantity,
						'refund_total' => $refunded_quantity * 10,
					),
				),
			)
		);
		$refund->set_date_created( time() - HOUR_IN_SECONDS );
		$refund->save();
		OrderStats::sync_order( $order->get_id() );
		ProductStats::sync_order_products( $order->get_id() );
		OrderStats::sync_order( $refund->get_id() );
		ProductStats::sync_order_products( $refund->get_id() );

		// Act.
		$trend = get_product_sales_trend( $product->get_id() );

		// Assert.
		$this->assertSame( $expected, $trend );
	}

	/**
	 * Provide purchase ages with quantities refunded in the recent period.
	 *
	 * @return array<string, array{int, int, int}>
	 */
	public static function refunded_sales(): array {
		return array(
			'recent partial refund'   => array( 5, 5, 1 ),
			'recent full refund'      => array( 5, 6, 1 ),
			'previous partial refund' => array( 20, 5, -1 ),
			'previous full refund'    => array( 20, 6, -1 ),
		);
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider invalid_arguments
	 */
	#[DataProvider( 'invalid_arguments' )]
	public function test_rejects_invalid_arguments( int $product_id, int $days ): void {
		// Arrange.
		// Arguments are provided by the data provider.

		// Expect.
		$this->expectException( InvalidArgumentException::class );

		// Act.
		get_product_sales_trend( $product_id, $days );
	}

	/**
	 * Provide invalid product IDs and periods.
	 *
	 * @return array<string, array{int, int}>
	 */
	public static function invalid_arguments(): array {
		return array(
			'zero product ID'     => array( 0, 30 ),
			'negative product ID' => array( -1, 30 ),
			'zero days'           => array( 1, 0 ),
			'negative days'       => array( 1, -1 ),
		);
	}

	public function test_throws_when_the_query_fails(): void { // phpcs:ignore Generic.Metrics.NestingLevel.MaxExceeded -- Restore the database prefix after the expected exception.
		// Arrange.
		global $wpdb;
		$prefix        = $wpdb->prefix;
		$wpdb->prefix .= 'missing_sales_tables_';
		$old_suppress  = $wpdb->suppress_errors();

		// Expect.
		$this->expectException( RuntimeException::class );
		$this->expectExceptionMessage( 'Unable to retrieve product sales.' );

		// Act.
		try {
			get_product_sales_trend( 1 );
		} finally {
			$wpdb->prefix = $prefix;
			$wpdb->suppress_errors( $old_suppress );
		}
	}

	public function test_throws_when_analytics_is_disabled(): void {
		// Arrange.
		update_option( 'woocommerce_analytics_enabled', 'no' );

		// Expect.
		$this->expectException( RuntimeException::class );
		$this->expectExceptionMessage( 'WooCommerce Analytics must be enabled to retrieve product sales.' );

		// Act.
		get_product_sales_trend( 1 );
	}
}
