<?php
/**
 * Tests for run_auto_markdowns_batch_hook().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use Automattic\WooCommerce\Admin\API\Reports\Orders\Stats\DataStore as OrderStats;
use Automattic\WooCommerce\Admin\API\Reports\Products\DataStore as ProductStats;
use PHPUnit\Framework\Attributes\DataProvider;
use function OutletPro\init_auto_markdowns;
use function OutletPro\init_taxonomies;
use function OutletPro\seed_outlet_status_taxonomy;
use const OutletPro\OUTLET_AUTO_MARKDOWN_OPTION;
use const OutletPro\OUTLET_MARKDOWN_LADDER_OPTION;
use const OutletPro\OUTLET_STATUS_CANONICAL_TERM;
use const OutletPro\OUTLET_STATUS_TAXONOMY;

class Test_Run_Auto_Markdowns_Batch_Hook extends WP_UnitTestCase {

	public function test_continues_after_a_processed_product_leaves_outlet(): void {
		// Arrange.
		init_auto_markdowns();
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ), array( 15, 50 ), array( 45, 70 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$ids = self::factory()->post->create_many(
			101,
			array(
				'post_type'   => 'product',
				'post_status' => 'publish',
				'meta_input'  => array(
					'_regular_price'     => '100',
					'_price'             => '100',
					'outletpro_added_at' => gmdate( 'Y-m-d\TH:i:s\Z' ),
				),
			)
		);
		update_post_meta( $ids[99], 'outletpro_added_at', 'invalid' );
		array_map( 'wp_set_object_terms', $ids, array_fill( 0, 101, OUTLET_STATUS_CANONICAL_TERM ), array_fill( 0, 101, OUTLET_STATUS_TAXONOMY ) );
		$action_id = as_enqueue_async_action( 'outletpro_run_auto_markdowns_batch', array( 2 ), 'outletpro' );
		// Act.
		ActionScheduler::runner()->process_action( $action_id, 'test' );
		wp_remove_object_terms( $ids[0], OUTLET_STATUS_CANONICAL_TERM, OUTLET_STATUS_TAXONOMY );
		$next = as_get_scheduled_actions(
			array(
				'hook'   => 'outletpro_run_auto_markdowns_batch',
				'group'  => 'outletpro',
				'status' => ActionScheduler_Store::STATUS_PENDING,
			),
			'ids'
		);
		ActionScheduler::runner()->process_action( $next[0], 'test' );
		// Assert.
		$this->assertSame( '70.00', wc_get_product( $ids[0] )->get_sale_price( 'edit' ) );
		$this->assertSame( '70.00', wc_get_product( $ids[1] )->get_sale_price( 'edit' ) );
		$this->assertSame( '70.00', wc_get_product( $ids[100] )->get_sale_price( 'edit' ) );
		$this->assertFalse( as_has_scheduled_action( 'outletpro_run_auto_markdowns_batch', null, 'outletpro' ) );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider ineligible_products
	 */
	#[DataProvider( 'ineligible_products' )]
	public function test_skips_ineligible_products( bool $store_enabled, bool $disabled, string $added_at ): void {
		// Arrange.
		init_auto_markdowns();
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		$product = WC_Helper_Product::create_simple_product();
		$product->update_meta_data( 'outletpro_added_at', $added_at );
		$product->update_meta_data( '_outletpro_disable_auto_markdown', $disabled );
		$product->save();
		wp_set_object_terms( $product->get_id(), OUTLET_STATUS_CANONICAL_TERM, OUTLET_STATUS_TAXONOMY );
		$action_id = as_enqueue_async_action( 'outletpro_run_auto_markdowns_batch', array( 1 ), 'outletpro' );
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, $store_enabled );
		// Act.
		ActionScheduler::runner()->process_action( $action_id, 'test' );
		// Assert.
		$this->assertSame( '', wc_get_product( $product->get_id() )->get_sale_price( 'edit' ) );
	}

	/**
	 * Provide products that must not receive a scheduled markdown.
	 *
	 * @return array<array{bool, bool, string}>
	 */
	public static function ineligible_products(): array {
		return array(
			array( false, false, gmdate( 'Y-m-d\TH:i:s\Z' ) ),
			array( true, true, gmdate( 'Y-m-d\TH:i:s\Z' ) ),
			array( true, false, '' ),
		);
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider sales_trends
	 */
	#[DataProvider( 'sales_trends' )]
	public function test_applies_markdowns_according_to_sales_trend( int $age, int $recent, int $previous, string $expected, bool $analytics_enabled ): void {
		// Arrange.
		init_auto_markdowns();
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ), array( 15, 50 ), array( 45, 70 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		update_option( 'woocommerce_analytics_enabled', $analytics_enabled ? 'yes' : 'no' );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z', time() - $age ) );
		$product->save();
		wp_set_object_terms( $product->get_id(), OUTLET_STATUS_CANONICAL_TERM, OUTLET_STATUS_TAXONOMY );
		$recent_order = new WC_Order();
		$recent_order->set_status( 'completed' );
		$recent_order->set_date_created( time() - DAY_IN_SECONDS );
		$recent_order->add_product( $product, $recent );
		$recent_order->calculate_totals();
		$recent_order->save();
		OrderStats::sync_order( $recent_order->get_id() );
		ProductStats::sync_order_products( $recent_order->get_id() );
		$previous_order = new WC_Order();
		$previous_order->set_status( 'completed' );
		$previous_order->set_date_created( time() - 14 * DAY_IN_SECONDS - HOUR_IN_SECONDS );
		$previous_order->add_product( $product, $previous );
		$previous_order->calculate_totals();
		$previous_order->save();
		OrderStats::sync_order( $previous_order->get_id() );
		ProductStats::sync_order_products( $previous_order->get_id() );
		$action_id = as_enqueue_async_action( 'outletpro_run_auto_markdowns_batch', array( 1 ), 'outletpro' );
		// Act.
		ActionScheduler::runner()->process_action( $action_id, 'test' );
		// Assert.
		$this->assertSame( $expected, wc_get_product( $product->get_id() )->get_sale_price( 'edit' ) );
	}

	/**
	 * Provide outlet ages and sales quantities for the two 14-day periods.
	 *
	 * @return array<array{int, int, int, string, bool}>
	 */
	public static function sales_trends(): array {
		return array(
			array( 0, 20, 1, '70.00', true ),
			array( 28 * DAY_IN_SECONDS, 20, 1, '', true ),
			array( 28 * DAY_IN_SECONDS, 1, 20, '50.00', true ),
			array( 28 * DAY_IN_SECONDS, 20, 20, '50.00', true ),
			array( 28 * DAY_IN_SECONDS, 0, 0, '50.00', true ),
			array( 0, 20, 1, '70.00', false ),
			array( 28 * DAY_IN_SECONDS, 20, 1, '50.00', false ),
		);
	}

	public function test_repeat_runs_do_not_save_variable_products(): void {
		// Arrange.
		init_auto_markdowns();
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ), array( 15, 50 ) ) );
		$product = WC_Helper_Product::create_variation_product();
		$product->update_meta_data( 'outletpro_added_at', gmdate( 'Y-m-d\TH:i:s\Z' ) );
		$product->save_meta_data();
		wp_set_object_terms( $product->get_id(), OUTLET_STATUS_CANONICAL_TERM, OUTLET_STATUS_TAXONOMY );
		$first = as_enqueue_async_action( 'outletpro_run_auto_markdowns_batch', array( 1 ), 'outletpro' );
		ActionScheduler::runner()->process_action( $first, 'test' );
		$saves = new ArrayObject();
		add_action( 'woocommerce_update_product', array( $saves, 'append' ) );
		add_action( 'woocommerce_update_product_variation', array( $saves, 'append' ) );
		$second = as_enqueue_async_action( 'outletpro_run_auto_markdowns_batch', array( 1 ), 'outletpro' );
		// Act.
		ActionScheduler::runner()->process_action( $second, 'test' );
		// Assert.
		$this->assertSame( array(), $saves->getArrayCopy() );
	}
}
