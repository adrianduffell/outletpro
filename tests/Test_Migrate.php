<?php
/**
 * Tests for the standalone database migration script.
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\init_taxonomies;
use function OutletPro\truncate_outlet_search_index_taxonomy;
use const OutletPro\DB_VERSION;
use const OutletPro\LEGACY_OUTLET_PAGE_TEMPLATE_OPTION;
use const OutletPro\OUTLET_AUTO_MARKDOWN_OPTION;
use const OutletPro\OUTLET_MARKDOWN_LADDER_OPTION;
use const OutletPro\OUTLET_MARKDOWN_LEVELS_OPTION;
use const OutletPro\OUTLET_PRICE_LEVELS_OPTION;
use const OutletPro\OUTLET_SALE_BADGE_RULES_OPTION;
use const OutletPro\PLUGIN_FILE;
use const OutletPro\SINGLE_PRODUCT_MESSAGE_BLOCK_STYLE_THEME_MOD;

class Test_Migrate extends WP_UnitTestCase {
	public function test_migrates_the_outlet_timestamp_to_a_private_unix_value(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '4' );
		$product_id = self::factory()->post->create( array( 'post_type' => 'product' ) );
		add_post_meta( $product_id, 'outletpro_added_at', '2026-01-02T03:04:05Z' );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( '1767323045', get_post_meta( $product_id, '_outletpro_added_at', true ) );
	}

	public function test_preserves_the_legacy_outlet_timestamp_for_rollback(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '4' );
		$product_id = self::factory()->post->create( array( 'post_type' => 'product' ) );
		add_post_meta( $product_id, 'outletpro_added_at', '2026-01-02T03:04:05Z' );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( array( '2026-01-02T03:04:05Z' ), get_post_meta( $product_id, 'outletpro_added_at', false ) );
	}

	public function test_overwrites_an_existing_private_outlet_timestamp(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '4' );
		$product_id = self::factory()->post->create( array( 'post_type' => 'product' ) );
		add_post_meta( $product_id, 'outletpro_added_at', '2026-01-02T03:04:05Z' );
		add_post_meta( $product_id, '_outletpro_added_at', 0 );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( array( '1767323045' ), get_post_meta( $product_id, '_outletpro_added_at', false ) );
	}

	public function test_converts_timestamps_independently_of_the_database_timezone(): void { // phpcs:ignore Generic.Metrics.NestingLevel.MaxExceeded -- Always restore the database session timezone.
		// Arrange.
		global $wpdb;
		update_option( 'outletpro_db_version', '4' );
		$product_id = self::factory()->post->create( array( 'post_type' => 'product' ) );
		add_post_meta( $product_id, 'outletpro_added_at', '2026-01-02T03:04:05Z' );
		$original_timezone = $wpdb->get_var( 'SELECT @@session.time_zone' ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
		$wpdb->query( "SET SESSION time_zone = '+08:00'" ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching

		// Act.
		try {
			require dirname( PLUGIN_FILE ) . '/migrate.php';
		} finally {
			$wpdb->query( $wpdb->prepare( 'SET SESSION time_zone = %s', $original_timezone ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
		}

		// Assert.
		$this->assertSame( '1767323045', get_post_meta( $product_id, '_outletpro_added_at', true ) );
	}

	public function test_migrates_automatic_markdown_ladder_to_an_empty_array(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '3' );
		delete_option( OUTLET_MARKDOWN_LADDER_OPTION );
		delete_option( 'outletpro_automarkdown_schedule' );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( array(), get_option( OUTLET_MARKDOWN_LADDER_OPTION, null ) );
	}

	public function test_migrates_automatic_markdowns_as_disabled(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '3' );
		delete_option( OUTLET_AUTO_MARKDOWN_OPTION );
		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';
		// Assert.
		$this->assertSame( '0', get_option( OUTLET_AUTO_MARKDOWN_OPTION, null ) );
	}

	public function test_migrates_sale_badge_rules_to_an_empty_array(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '3' );
		delete_option( OUTLET_SALE_BADGE_RULES_OPTION );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( array(), get_option( OUTLET_SALE_BADGE_RULES_OPTION ) );
		$this->assertSame( DB_VERSION, get_option( 'outletpro_db_version' ) );
	}

	public function test_ignores_price_facets_in_other_taxonomies(): void {
		// Arrange.
		init_taxonomies();
		update_option( 'outletpro_db_version', '2' );
		delete_option( OUTLET_PRICE_LEVELS_OPTION );
		truncate_outlet_search_index_taxonomy();
		wp_insert_term( 'outlet-price-1000', 'category' );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( array(), get_option( OUTLET_PRICE_LEVELS_OPTION, null ) );
	}

	public function test_migrates_empty_price_levels(): void {
		// Arrange.
		init_taxonomies();
		update_option( 'outletpro_db_version', '2' );
		delete_option( OUTLET_PRICE_LEVELS_OPTION );
		truncate_outlet_search_index_taxonomy();

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( array(), get_option( OUTLET_PRICE_LEVELS_OPTION, null ) );
	}

	public function test_migrates_default_markdown_levels(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '2' );
		delete_option( OUTLET_MARKDOWN_LEVELS_OPTION );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( array( 30, 50, 70 ), get_option( OUTLET_MARKDOWN_LEVELS_OPTION ) );
	}

	public function test_migrates_when_option_is_missing(): void {
		// Arrange.
		delete_option( 'outletpro_db_version' );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( DB_VERSION, get_option( 'outletpro_db_version' ) );
	}

	public function test_migrates_when_option_value_smaller(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '0' );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( DB_VERSION, get_option( 'outletpro_db_version' ) );
	}

	public function test_noops_when_values_match(): void {
		// Arrange.
		update_option( 'outletpro_db_version', DB_VERSION );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( DB_VERSION, get_option( 'outletpro_db_version' ) );
	}

	public function test_noops_when_option_value_greater(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '9999' );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( '9999', get_option( 'outletpro_db_version' ) );
	}

	public function test_migrates_single_product_message_block_style(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '2' );
		remove_theme_mod( SINGLE_PRODUCT_MESSAGE_BLOCK_STYLE_THEME_MOD );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( 'fine', get_theme_mod( SINGLE_PRODUCT_MESSAGE_BLOCK_STYLE_THEME_MOD ) );
	}

	public function test_enables_legacy_outlet_page_template_for_existing_installs(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '2' );
		delete_option( LEGACY_OUTLET_PAGE_TEMPLATE_OPTION );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( 'yes', get_option( LEGACY_OUTLET_PAGE_TEMPLATE_OPTION ) );
		$this->assertSame( DB_VERSION, get_option( 'outletpro_db_version' ) );
	}

	public function test_preserves_disabled_legacy_outlet_page_template_on_migration(): void {
		// Arrange.
		update_option( 'outletpro_db_version', '2' );
		update_option( LEGACY_OUTLET_PAGE_TEMPLATE_OPTION, 'no' );

		// Act.
		require dirname( PLUGIN_FILE ) . '/migrate.php';

		// Assert.
		$this->assertSame( 'no', get_option( LEGACY_OUTLET_PAGE_TEMPLATE_OPTION ) );
	}
}
