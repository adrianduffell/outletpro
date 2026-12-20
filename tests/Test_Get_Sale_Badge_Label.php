<?php
/**
 * Tests for get_sale_badge_label().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use PHPUnit\Framework\Attributes\DataProvider;
use function OutletPro\add_to_outlet;
use function OutletPro\batch_discount_tiers;
use function OutletPro\batch_price_tiers;
use function OutletPro\deinit_taxonomies;
use function OutletPro\get_sale_badge_label;
use function OutletPro\init_taxonomies;
use function OutletPro\set_search_index_facets;
use function OutletPro\truncate_outlet_search_index_taxonomy;
use const OutletPro\OUTLET_SALE_BADGE_RULES_OPTION;

class Test_Get_Sale_Badge_Label extends WP_UnitTestCase {

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider rules
	 * @param string[] $rules Ordered badge rules.
	 */
	#[DataProvider( 'rules' )]
	public function test_returns_the_first_applicable_rule( array $rules, ?string $expected, string $price = '24' ): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 10, 20, 40, 100 ) );
		batch_discount_tiers( array( 30, 50, 70 ) );
		update_option( 'woocommerce_currency', 'USD' );
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, $rules );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( $price );
		add_to_outlet( $product );
		set_search_index_facets( $product, 20, null );

		// Act.
		$label = get_sale_badge_label( $product );

		// Assert.
		$this->assertSame( $expected, $label );
	}

	/**
	 * Provide ordered rules and expected labels.
	 *
	 * @return array<string, array{0: string[], 1: string|null, 2?: string}>
	 */
	public static function rules(): array {
		return array(
			'price first'             => array( array( 'price[1..2]', 'markdown' ), 'Under $20' ),
			'markdown first'          => array( array( 'markdown', 'price[1..2]' ), '76% off' ),
			'single price rank'       => array( array( 'price[2]' ), 'Under $20' ),
			'inclusive price range'   => array( array( 'price[2..4]' ), 'Under $20' ),
			'unbounded price range'   => array( array( 'price[3..]', 'markdown' ), '76% off' ),
			'all prices'              => array( array( 'price' ), 'Under $20' ),
			'single markdown rank'    => array( array( 'markdown[1]' ), '76% off' ),
			'deepest markdown levels' => array( array( 'markdown[1..2]' ), '76% off' ),
			'second markdown level'   => array( array( 'markdown[2]' ), '60% off', '40' ),
			'third markdown level'    => array( array( 'markdown[3..]' ), '45% off', '55' ),
			'below configured levels' => array( array( 'markdown[1..3]' ), null, '80' ),
			'any positive markdown'   => array( array( 'markdown' ), '20% off', '80' ),
			'excluded deepest level'  => array( array( 'markdown[2..]', 'price' ), 'Under $20' ),
			'no available ranks'      => array( array( 'price[8..10]', 'markdown[4..]' ), null ),
			'no match'                => array( array( 'price[3..]' ), null ),
			'empty'                   => array( array(), null ),
		);
	}

	public function test_returns_null_when_rules_are_missing(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		delete_option( OUTLET_SALE_BADGE_RULES_OPTION );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '24' );
		add_to_outlet( $product );

		// Act.
		$label = get_sale_badge_label( $product );

		// Assert.
		$this->assertNull( $label );
	}

	public function test_uses_current_price_ranks_after_a_cheaper_band_is_added(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 10, 25, 50 ) );
		update_option( 'woocommerce_currency', 'USD' );
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price[1..2]' ) );
		$product = WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		set_search_index_facets( $product, 25, null );

		// Act.
		$before = get_sale_badge_label( $product );
		batch_price_tiers( array( 5 ) );
		$after = get_sale_badge_label( $product );
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price[1..3]' ) );
		$expanded = get_sale_badge_label( $product );

		// Assert.
		$this->assertSame( 'Under $25', $before );
		$this->assertNull( $after );
		$this->assertSame( 'Under $25', $expanded );
	}

	public function test_uses_current_markdown_ranks_after_a_deeper_level_is_added(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_discount_tiers( array( 30, 50, 70 ) );
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'markdown[1]' ) );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '24' );
		add_to_outlet( $product );

		// Act.
		$before = get_sale_badge_label( $product );
		batch_discount_tiers( array( 90 ) );
		$after = get_sale_badge_label( $product );
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'markdown[1..2]' ) );
		$expanded = get_sale_badge_label( $product );

		// Assert.
		$this->assertSame( '76% off', $before );
		$this->assertNull( $after );
		$this->assertSame( '76% off', $expanded );
	}

	public function test_falls_back_to_later_price_bands_when_markdown_is_unavailable(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 10, 25, 50, 100 ) );
		update_option( 'woocommerce_currency', 'USD' );
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price[1..2]', 'markdown', 'price[3..]' ) );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '100' );
		add_to_outlet( $product );
		set_search_index_facets( $product, 100, null );

		// Act.
		$label = get_sale_badge_label( $product );

		// Assert.
		$this->assertSame( 'Under $100', $label );
	}

	public function test_skips_ranked_rules_when_no_levels_exist(): void {
		// Arrange.
		init_taxonomies();
		truncate_outlet_search_index_taxonomy();
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price[1..2]', 'markdown[1..2]' ) );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '24' );
		add_to_outlet( $product );

		// Act.
		$label = get_sale_badge_label( $product );

		// Assert.
		$this->assertNull( $label );
	}

	public function test_returns_null_for_non_outlet_products(): void {
		// Arrange.
		init_taxonomies();
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'markdown' ) );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '24' );

		// Act.
		$label = get_sale_badge_label( $product );

		// Assert.
		$this->assertNull( $label );
	}

	public function test_rejects_invalid_rules(): void {
		// Arrange.
		init_taxonomies();
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'outlet_discount=30' ) );
		$product = WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );

		// Expect.
		$this->expectException( RuntimeException::class );
		$this->expectExceptionMessage( 'Sale badge rule is invalid.' );

		// Act.
		get_sale_badge_label( $product );
	}

	public function test_throws_when_outlet_status_cannot_be_determined(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'markdown' ) );
		$product = WC_Helper_Product::create_simple_product();
		deinit_taxonomies();

		// Expect.
		$this->expectException( RuntimeException::class );
		$this->expectExceptionMessage( 'Outlet status taxonomy does not exist.' );

		// Act.
		get_sale_badge_label( $product );
	}
}
