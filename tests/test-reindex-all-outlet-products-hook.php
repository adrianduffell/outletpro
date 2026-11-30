<?php
/**
 * Tests for function reindex_all_outlet_products_hook().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\add_price_tier;
use function OutletPro\add_to_outlet;
use function OutletPro\batch_discount_tiers;
use function OutletPro\batch_price_tiers;
use function OutletPro\delete_price_tier;
use function OutletPro\init_products;
use function OutletPro\init_taxonomies;
use function OutletPro\seed_outlet_status_taxonomy;
use function OutletPro\truncate_outlet_search_index_taxonomy;
use function OutletPro\update_price_tier;
use const OutletPro\OUTLET_STATUS_CANONICAL_TERM;
use const OutletPro\OUTLET_STATUS_TAXONOMY;

class Test_Reindex_All_Outlet_Products_Hook extends WP_UnitTestCase {

	public function test_request_without_facet_changes_does_not_reindex(): void {
		// Arrange.
		remove_action( 'shutdown', 'wp_ob_end_flush_all', 1 ); // Preserve PHPUnit's output buffer.
		remove_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook', 10 );
		init_taxonomies();
		init_products();
		seed_outlet_status_taxonomy();
		$product = WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		as_unschedule_all_actions( 'outletpro_reindex_search_facets_batch', null, 'outletpro' );
		remove_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook', 10 );

		// Act.
		batch_price_tiers();
		batch_discount_tiers();
		do_action( 'shutdown' );

		// Assert.
		$this->assertFalse( as_has_scheduled_action( 'outletpro_reindex_search_facets_batch', null, 'outletpro' ) );
	}

	public function test_reindexes_once_after_individual_and_batch_facet_changes(): void {
		// Arrange.
		remove_action( 'shutdown', 'wp_ob_end_flush_all', 1 ); // Preserve PHPUnit's output buffer.
		remove_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook', 10 );
		init_taxonomies();
		init_products();
		seed_outlet_status_taxonomy();
		truncate_outlet_search_index_taxonomy();
		$product = WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		as_unschedule_all_actions( 'outletpro_reindex_search_facets_batch', null, 'outletpro' );

		// Act.
		add_price_tier( 25 );
		update_price_tier( 25, 30 );
		delete_price_tier( 30 );
		batch_price_tiers( array( 50, 100 ) );
		batch_discount_tiers( array( 30, 50, 70 ) );
		update_price_tier( 50, 75 );
		$this->assertFalse( as_has_scheduled_action( 'outletpro_reindex_search_facets_batch', null, 'outletpro' ) );
		do_action( 'shutdown' );

		// Assert.
		$actions = as_get_scheduled_actions(
			array(
				'hook'   => 'outletpro_reindex_search_facets_batch',
				'group'  => 'outletpro',
				'status' => ActionScheduler_Store::STATUS_PENDING,
			)
		);
		$this->assertCount( 1, $actions );
		$this->assertSame( array( array( $product->get_id() ) ), reset( $actions )->get_args() );
	}

	public function test_adding_search_index_term_queues_every_outlet_product(): void { // phpcs:ignore Generic.Metrics.NestingLevel.MaxExceeded -- Verify scheduling for each product status.
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		truncate_outlet_search_index_taxonomy();
		init_products();
		$products = array();
		foreach ( array( 'publish', 'draft', 'private', 'pending' ) as $status ) {
			$product = WC_Helper_Product::create_simple_product();
			$product->set_status( $status );
			$product->save();
			add_to_outlet( $product );
			as_unschedule_all_actions( 'outletpro_reindex_search_facets', array( $product->get_id() ), 'outletpro' );
			$products[] = $product;
		}
		$non_outlet = WC_Helper_Product::create_simple_product();

		// Act.
		add_price_tier( 25 );
		remove_action( 'shutdown', 'wp_ob_end_flush_all', 1 ); // Preserve PHPUnit's output buffer.
		do_action( 'shutdown' );

		// Assert.
		$product_ids = array_map( static fn( WC_Product $product ): int => $product->get_id(), $products );
		$actions     = as_get_scheduled_actions(
			array(
				'hook'   => 'outletpro_reindex_search_facets_batch',
				'group'  => 'outletpro',
				'status' => ActionScheduler_Store::STATUS_PENDING,
			)
		);
		$this->assertCount( 1, $actions );
		$this->assertSame( array( $product_ids ), reset( $actions )->get_args() );
		$this->assertNotContains( $non_outlet->get_id(), reset( $actions )->get_args()[0] );
	}

	public function test_editing_search_index_term_queues_every_outlet_product(): void { // phpcs:ignore Generic.Metrics.NestingLevel.MaxExceeded -- Verify scheduling for each product status.
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		truncate_outlet_search_index_taxonomy();
		init_products();
		add_price_tier( 50 );
		$products = array();
		foreach ( array( 'publish', 'draft', 'private', 'pending' ) as $status ) {
			$product = WC_Helper_Product::create_simple_product();
			$product->set_status( $status );
			$product->save();
			add_to_outlet( $product );
			as_unschedule_all_actions( 'outletpro_reindex_search_facets', array( $product->get_id() ), 'outletpro' );
			$products[] = $product;
		}
		$non_outlet = WC_Helper_Product::create_simple_product();

		// Act.
		update_price_tier( 50, 25 );
		remove_action( 'shutdown', 'wp_ob_end_flush_all', 1 ); // Preserve PHPUnit's output buffer.
		do_action( 'shutdown' );

		// Assert.
		$product_ids = array_map( static fn( WC_Product $product ): int => $product->get_id(), $products );
		$actions     = as_get_scheduled_actions(
			array(
				'hook'   => 'outletpro_reindex_search_facets_batch',
				'group'  => 'outletpro',
				'status' => ActionScheduler_Store::STATUS_PENDING,
			)
		);
		$this->assertCount( 1, $actions );
		$this->assertSame( array( $product_ids ), reset( $actions )->get_args() );
		$this->assertNotContains( $non_outlet->get_id(), reset( $actions )->get_args()[0] );
	}

	public function test_deleting_search_index_term_queues_every_outlet_product(): void { // phpcs:ignore Generic.Metrics.NestingLevel.MaxExceeded -- Verify scheduling for each product status.
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		truncate_outlet_search_index_taxonomy();
		init_products();
		add_price_tier( 50 );
		$products = array();
		foreach ( array( 'publish', 'draft', 'private', 'pending' ) as $status ) {
			$product = WC_Helper_Product::create_simple_product();
			$product->set_status( $status );
			$product->save();
			add_to_outlet( $product );
			as_unschedule_all_actions( 'outletpro_reindex_search_facets', array( $product->get_id() ), 'outletpro' );
			$products[] = $product;
		}
		$non_outlet = WC_Helper_Product::create_simple_product();

		// Act.
		delete_price_tier( 50 );
		remove_action( 'shutdown', 'wp_ob_end_flush_all', 1 ); // Preserve PHPUnit's output buffer.
		do_action( 'shutdown' );

		// Assert.
		$product_ids = array_map( static fn( WC_Product $product ): int => $product->get_id(), $products );
		$actions     = as_get_scheduled_actions(
			array(
				'hook'   => 'outletpro_reindex_search_facets_batch',
				'group'  => 'outletpro',
				'status' => ActionScheduler_Store::STATUS_PENDING,
			)
		);
		$this->assertCount( 1, $actions );
		$this->assertSame( array( $product_ids ), reset( $actions )->get_args() );
		$this->assertNotContains( $non_outlet->get_id(), reset( $actions )->get_args()[0] );
	}

	public function test_unrelated_term_changes_do_not_queue_outlet_products(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		init_products();
		$product = WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		as_unschedule_all_actions( 'outletpro_reindex_search_facets', array( $product->get_id() ), 'outletpro' );
		as_unschedule_all_actions( 'outletpro_reindex_search_facets_batch', null, 'outletpro' );
		remove_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook', 10 );
		remove_action( 'shutdown', 'wp_ob_end_flush_all', 1 ); // Preserve PHPUnit's output buffer.

		// Act.
		$term = wp_insert_term( 'Unrelated category', 'product_cat' );
		wp_update_term( $term['term_id'], 'product_cat', array( 'name' => 'Updated category' ) );
		wp_delete_term( $term['term_id'], 'product_cat' );
		do_action( 'shutdown' );

		// Assert.
		$this->assertFalse( as_has_scheduled_action( 'outletpro_reindex_search_facets_batch', null, 'outletpro' ) );
	}

	public function test_queues_full_batches_and_the_remaining_products(): void { // phpcs:ignore Generic.Metrics.NestingLevel.MaxExceeded -- Arrange products and inspect each queued batch.
		// Arrange.
		init_taxonomies();
		init_products();
		seed_outlet_status_taxonomy();
		truncate_outlet_search_index_taxonomy();
		$product_ids = self::factory()->post->create_many(
			201,
			array(
				'post_type'   => 'product',
				'post_status' => 'publish',
			)
		);
		foreach ( $product_ids as $product_id ) {
			wp_set_object_terms( $product_id, OUTLET_STATUS_CANONICAL_TERM, OUTLET_STATUS_TAXONOMY );
		}

		// Act.
		add_price_tier( 25 );
		remove_action( 'shutdown', 'wp_ob_end_flush_all', 1 ); // Preserve PHPUnit's output buffer.
		do_action( 'shutdown' );

		// Assert.
		$actions = as_get_scheduled_actions(
			array(
				'hook'   => 'outletpro_reindex_search_facets_batch',
				'group'  => 'outletpro',
				'status' => ActionScheduler_Store::STATUS_PENDING,
			)
		);
		$this->assertCount( 3, $actions );
		$queued_ids  = array();
		$batch_sizes = array();
		foreach ( $actions as $action ) {
			$batch         = $action->get_args()[0];
			$batch_sizes[] = count( $batch );
			$queued_ids    = array_merge( $queued_ids, $batch );
		}
		sort( $queued_ids );
		sort( $batch_sizes );
		$this->assertSame( array( 1, 100, 100 ), $batch_sizes );
		$this->assertSame( $product_ids, $queued_ids );
	}
}
