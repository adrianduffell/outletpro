<?php
/**
 * Tests for defer_reindex_all_outlet_products_hook().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\init_products;
use function OutletPro\init_taxonomies;
use function OutletPro\truncate_outlet_search_index_taxonomy;
use const OutletPro\OUTLET_SEARCH_INDEX_TAXONOMY;

class Test_Defer_Reindex_All_Outlet_Products_Hook extends WP_UnitTestCase {

	public function test_creating_search_index_term_defers_reindexing(): void {
		// Arrange.
		init_taxonomies();
		init_products();
		truncate_outlet_search_index_taxonomy();
		remove_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook', 10 );

		// Act.
		wp_insert_term( 'outlet-price-25', OUTLET_SEARCH_INDEX_TAXONOMY );

		// Assert.
		$this->assertSame( 10, has_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook' ) );
	}

	public function test_editing_search_index_term_defers_reindexing(): void {
		// Arrange.
		init_taxonomies();
		init_products();
		truncate_outlet_search_index_taxonomy();
		$term = wp_insert_term( 'outlet-price-25', OUTLET_SEARCH_INDEX_TAXONOMY );
		remove_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook', 10 );

		// Act.
		wp_update_term( $term['term_id'], OUTLET_SEARCH_INDEX_TAXONOMY, array( 'name' => 'outlet-price-50' ) );

		// Assert.
		$this->assertSame( 10, has_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook' ) );
	}

	public function test_deleting_search_index_term_defers_reindexing(): void {
		// Arrange.
		init_taxonomies();
		init_products();
		truncate_outlet_search_index_taxonomy();
		$term = wp_insert_term( 'outlet-price-25', OUTLET_SEARCH_INDEX_TAXONOMY );
		remove_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook', 10 );

		// Act.
		wp_delete_term( $term['term_id'], OUTLET_SEARCH_INDEX_TAXONOMY );

		// Assert.
		$this->assertSame( 10, has_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook' ) );
	}
}
