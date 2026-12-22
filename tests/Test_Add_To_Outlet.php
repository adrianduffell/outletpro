<?php
/**
 * Test the add_to_outlet function.
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\add_to_outlet;
use function OutletPro\deinit_taxonomies;
use function OutletPro\init_products;
use function OutletPro\init_taxonomies;
use function OutletPro\is_outlet;
use function OutletPro\remove_from_outlet;
use function OutletPro\seed_outlet_search_index_taxonomy;
use function OutletPro\seed_outlet_status_taxonomy;
use function OutletPro\truncate_outlet_search_index_taxonomy;
use const OutletPro\OUTLET_AUTO_MARKDOWN_OPTION;
use const OutletPro\OUTLET_MARKDOWN_LADDER_OPTION;
use const OutletPro\OUTLET_SEARCH_INDEX_TAXONOMY;
use const OutletPro\OUTLET_STATUS_CANONICAL_TERM;
use const OutletPro\OUTLET_STATUS_TAXONOMY;

class Test_Add_To_Outlet extends WP_UnitTestCase {
	public function test_records_an_iso_8601_timestamp_in_utc(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, false );
		update_option( 'timezone_string', 'Australia/Perth' );
		$product = WC_Helper_Product::create_simple_product();
		$before  = time();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$timestamp = $product->get_meta( 'outletpro_added_at', true, 'edit' );
		$this->assertMatchesRegularExpression( '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/D', $timestamp );
		$added_at = new DateTimeImmutable( $timestamp );
		$this->assertGreaterThanOrEqual( $before, $added_at->getTimestamp() );
		$this->assertLessThanOrEqual( time(), $added_at->getTimestamp() );
		$this->assertSame( $timestamp, get_post_meta( $product->get_id(), 'outletpro_added_at', true ) );
	}

	public function test_preserves_the_timestamp_for_an_existing_member(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, false );
		$product = WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		$timestamp = '2026-01-02T03:04:05Z';
		$product->update_meta_data( 'outletpro_added_at', $timestamp );
		$product->save_meta_data();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$this->assertSame( $timestamp, $product->get_meta( 'outletpro_added_at', true, 'edit' ) );
		$this->assertSame( $timestamp, get_post_meta( $product->get_id(), 'outletpro_added_at', true ) );
	}

	public function test_records_a_missing_timestamp_for_an_existing_member(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, false );
		$product = WC_Helper_Product::create_simple_product();
		wp_set_object_terms( $product->get_id(), OUTLET_STATUS_CANONICAL_TERM, OUTLET_STATUS_TAXONOMY );
		$before = time();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$timestamp = get_post_meta( $product->get_id(), 'outletpro_added_at', true );
		$added_at  = new DateTimeImmutable( $timestamp );
		$this->assertNotSame( '', $timestamp );
		$this->assertGreaterThanOrEqual( $before, $added_at->getTimestamp() );
		$this->assertLessThanOrEqual( time(), $added_at->getTimestamp() );
	}

	public function test_preserves_existing_timestamp_meta_when_adding_a_new_member(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, false );
		$product   = WC_Helper_Product::create_simple_product();
		$timestamp = '2026-01-02T03:04:05Z';
		$product->add_meta_data( 'outletpro_added_at', $timestamp, true );
		$product->save_meta_data();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$this->assertSame( $timestamp, $product->get_meta( 'outletpro_added_at', true, 'edit' ) );
		$this->assertSame( array( $timestamp ), get_post_meta( $product->get_id(), 'outletpro_added_at', false ) );
	}

	public function test_records_a_timestamp_after_automatic_markdown(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->save();
		$before = time();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$timestamp = get_post_meta( $product->get_id(), 'outletpro_added_at', true );
		$added_at  = new DateTimeImmutable( $timestamp );
		$this->assertGreaterThanOrEqual( $before, $added_at->getTimestamp() );
		$this->assertLessThanOrEqual( time(), $added_at->getTimestamp() );
	}

	public function test_records_a_new_timestamp_after_reentry(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, false );
		$product = WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		$product->update_meta_data( 'outletpro_added_at', '2026-01-02T03:04:05Z' );
		$product->save_meta_data();
		remove_from_outlet( $product );
		$before = time();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$timestamp = $product->get_meta( 'outletpro_added_at', true, 'edit' );
		$added_at  = new DateTimeImmutable( $timestamp );
		$this->assertGreaterThanOrEqual( $before, $added_at->getTimestamp() );
		$this->assertLessThanOrEqual( time(), $added_at->getTimestamp() );
		$this->assertSame( $timestamp, get_post_meta( $product->get_id(), 'outletpro_added_at', true ) );
	}

	public function test_records_a_timestamp_for_a_variable_product(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, false );
		$product = WC_Helper_Product::create_variation_product();
		$before  = time();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$timestamp = get_post_meta( $product->get_id(), 'outletpro_added_at', true );
		$added_at  = new DateTimeImmutable( $timestamp );
		$this->assertGreaterThanOrEqual( $before, $added_at->getTimestamp() );
		$this->assertLessThanOrEqual( time(), $added_at->getTimestamp() );
	}

	public function test_does_not_record_a_timestamp_when_auto_markdown_fails(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 101 ) ) );
		$product = WC_Helper_Product::create_simple_product();

		// Expect.
		$this->expectException( RuntimeException::class );

		// Act.
		try {
			add_to_outlet( $product );
		} finally {
			// Assert.
			$this->assertFalse( metadata_exists( 'post', $product->get_id(), 'outletpro_added_at' ) );
		}
	}

	public function test_preserves_the_markdown_exception_when_membership_restoration_throws(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 101 ) ) );
		$product          = WC_Helper_Product::create_simple_product();
		$rollback_failure = static function (): void {
			throw new Error( 'Simulated membership restoration failure.' );
		};
		add_action( 'delete_term_relationships', $rollback_failure );
		// Expect.
		$this->expectException( RuntimeException::class );
		$this->expectExceptionMessage( 'Markdown level exceeds the allowed range.' );
		// Act.
		try {
			add_to_outlet( $product );
		} finally {
			remove_action( 'delete_term_relationships', $rollback_failure );
		}
	}

	public function test_restores_membership_and_allows_retry_after_invalid_markdown_settings(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 101 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->save();
		$failure = null;
		// Act.
		try {
			add_to_outlet( $product );
		} catch ( RuntimeException $e ) {
			$failure = $e;
		}
		// Assert.
		$this->assertInstanceOf( RuntimeException::class, $failure );
		$this->assertSame( 'Markdown level exceeds the allowed range.', $failure->getMessage() );
		$this->assertFalse( is_outlet( $product ) );
		$this->assertSame( '', wc_get_product( $product->get_id() )->get_sale_price( 'edit' ) );
		$this->assertTrue( as_has_scheduled_action( 'outletpro_reindex_search_facets', array( $product->get_id() ), 'outletpro' ) );
		// Act.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		add_to_outlet( $product );
		// Assert.
		$this->assertTrue( is_outlet( $product ) );
		$this->assertSame( '70.00', wc_get_product( $product->get_id() )->get_sale_price( 'edit' ) );
	}

	public function test_restores_membership_and_retries_partially_saved_variations(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_variation_product();
		$first   = wc_get_product( $product->get_children()[0] );
		$second  = wc_get_product( $product->get_children()[1] );
		$first->set_regular_price( '100' );
		$first->save();
		$second->set_regular_price( '200' );
		$second->save();
		$failure      = new Error( 'Simulated variation save failure.' );
		$save_failure = static function ( WC_Product $saving_product ) use ( $second, $failure ): void {
			if ( $saving_product->get_id() === $second->get_id() ) {
				throw $failure;
			}
		};
		add_action( 'woocommerce_before_product_object_save', $save_failure );
		$caught_failure = null;
		// Act.
		try {
			add_to_outlet( $product );
		} catch ( Throwable $e ) {
			$caught_failure = $e;
		}
		remove_action( 'woocommerce_before_product_object_save', $save_failure );
		// Assert.
		$this->assertSame( $failure, $caught_failure );
		$this->assertFalse( is_outlet( $product ) );
		$this->assertSame( '70.00', wc_get_product( $first->get_id() )->get_sale_price( 'edit' ) );
		$this->assertSame( '', wc_get_product( $second->get_id() )->get_sale_price( 'edit' ) );
		// Act.
		add_to_outlet( $product );
		// Assert.
		$this->assertTrue( is_outlet( $product ) );
		$this->assertSame( '70.00', wc_get_product( $first->get_id() )->get_sale_price( 'edit' ) );
		$this->assertSame( '140.00', wc_get_product( $second->get_id() )->get_sale_price( 'edit' ) );
	}

	public function test_uses_pending_prices_without_overwriting_subsequent_manual_edits(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '200' );
		// Act.
		add_to_outlet( $product );
		// Assert.
		$this->assertSame( '140.00', $product->get_sale_price() );
		$this->assertSame( '140.00', wc_get_product( $product->get_id() )->get_sale_price() );
		// Act.
		$product->set_sale_price( '80' );
		add_to_outlet( $product );
		$product->save();
		// Assert.
		$this->assertSame( '80', wc_get_product( $product->get_id() )->get_sale_price() );
	}

	public function test_only_marks_down_new_members_when_enabled_globally_and_for_the_product(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, '0' );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 15, 50 ), array( 1, 30 ) ) );
		update_option( 'woocommerce_price_num_decimals', 2 );
		$existing = WC_Helper_Product::create_simple_product();
		$product  = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->update_meta_data( '_outletpro_disable_auto_markdown', true );
		$product->save();
		$product->update_meta_data( '_outletpro_disable_auto_markdown', false );
		$disabled = WC_Helper_Product::create_simple_product();
		$disabled->set_regular_price( '100' );
		$disabled->update_meta_data( '_outletpro_disable_auto_markdown', true );
		$disabled->save();
		$pending = WC_Helper_Product::create_simple_product();
		$pending->update_meta_data( '_outletpro_disable_auto_markdown', true );
		add_to_outlet( $existing );
		// Act.
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, '1' );
		add_to_outlet( $existing );
		add_to_outlet( $product );
		add_to_outlet( $disabled );
		add_to_outlet( $pending );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 50 ) ) );
		add_to_outlet( $product );
		// Assert.
		$this->assertSame( '', wc_get_product( $existing->get_id() )->get_sale_price() );
		$this->assertSame( '70.00', wc_get_product( $product->get_id() )->get_sale_price() );
		$this->assertSame( '', wc_get_product( $disabled->get_id() )->get_sale_price() );
		$this->assertSame( '', wc_get_product( $pending->get_id() )->get_sale_price() );
		$this->assertTrue( is_outlet( $disabled ) );
	}

	public function test_throws_exception_when_taxonomy_not_registered(): void {
		// Arrange.
		deinit_taxonomies();
		$product = \WC_Helper_Product::create_simple_product();

		// Expect.
		$this->expectException( \RuntimeException::class );

		// Act.
		add_to_outlet( $product );
	}

	public function test_assigns_outlet_term_to_single_product(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = WC_Helper_Product::create_simple_product();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$terms = wp_get_object_terms( $product->get_id(), OUTLET_STATUS_TAXONOMY, array( 'fields' => 'names' ) );
		$this->assertContains( OUTLET_STATUS_CANONICAL_TERM, $terms );
	}

	public function test_throws_exception_on_insert_term_failure(): void {
		// Arrange.
		init_taxonomies();
		foreach ( get_terms(
			array(
				'taxonomy'   => OUTLET_STATUS_TAXONOMY,
				'hide_empty' => false,
			)
		) as $term ) {
			wp_delete_term( $term->term_id, OUTLET_STATUS_TAXONOMY );
		}
		$product = \WC_Helper_Product::create_simple_product();

		add_filter(
			'pre_insert_term',
			fn() => new WP_Error( 'simulated_error' ),
		);

		// Expect.
		$this->expectException( \RuntimeException::class );

		// Act.
		add_to_outlet( $product );
	}

	public function test_schedules_search_index_update_without_another_product_save(): void {
		// Arrange.
		init_taxonomies();
		init_products();
		seed_outlet_status_taxonomy();
		truncate_outlet_search_index_taxonomy();
		update_option( 'woocommerce_currency', 'USD' );
		seed_outlet_search_index_taxonomy();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_sale_price( '20' );
		$product->set_price( '20' );
		$product->save();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$this->assertSame( array(), wp_get_object_terms( $product->get_id(), OUTLET_SEARCH_INDEX_TAXONOMY ) );
		$action_ids = as_get_scheduled_actions(
			array(
				'hook'   => 'outletpro_reindex_search_facets',
				'args'   => array( $product->get_id() ),
				'status' => ActionScheduler_Store::STATUS_PENDING,
			),
			'ids'
		);
		$this->assertCount( 1, $action_ids );

		// Act.
		ActionScheduler::runner()->process_action( $action_ids[0], 'test' );

		// Assert.
		$this->assertSame( ActionScheduler_Store::STATUS_COMPLETE, ActionScheduler::store()->get_status( $action_ids[0] ) );
		$this->assertSame(
			array( 'outlet-discount-60', 'outlet-price-25' ),
			wp_get_object_terms( $product->get_id(), OUTLET_SEARCH_INDEX_TAXONOMY, array( 'fields' => 'slugs' ) )
		);
	}

	public function test_records_a_private_unix_timestamp(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, false );
		$product = WC_Helper_Product::create_simple_product();
		$before  = time();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$timestamp = $product->get_meta( '_outletpro_added_at', true, 'edit' );
		$this->assertIsInt( $timestamp );
		$this->assertGreaterThanOrEqual( $before, $timestamp );
		$this->assertLessThanOrEqual( time(), $timestamp );
		$this->assertEquals( $timestamp, get_post_meta( $product->get_id(), '_outletpro_added_at', true ) );
	}

	public function test_preserves_an_existing_private_timestamp(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, false );
		$product = WC_Helper_Product::create_simple_product();
		$product->add_meta_data( '_outletpro_added_at', '1767323045', true );
		$product->save_meta_data();

		// Act.
		add_to_outlet( $product );

		// Assert.
		$this->assertSame( '1767323045', $product->get_meta( '_outletpro_added_at', true, 'edit' ) );
		$this->assertSame( array( '1767323045' ), get_post_meta( $product->get_id(), '_outletpro_added_at', false ) );
	}

	public function test_clears_the_private_timestamp_when_auto_markdown_fails(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 101 ) ) );
		$product = WC_Helper_Product::create_simple_product();

		// Expect.
		$this->expectException( RuntimeException::class );

		// Act.
		try {
			add_to_outlet( $product );
		} finally {
			// Assert.
			$this->assertFalse( metadata_exists( 'post', $product->get_id(), '_outletpro_added_at' ) );
		}
	}
}
