<?php
/**
 * Tests for sale_badge_text_hook().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\add_to_outlet;
use function OutletPro\batch_price_tiers;
use function OutletPro\deinit_taxonomies;
use function OutletPro\init_products;
use function OutletPro\init_taxonomies;
use function OutletPro\set_search_index_facets;
use function OutletPro\truncate_outlet_search_index_taxonomy;
use const OutletPro\OUTLET_SALE_BADGE_RULES_OPTION;

class Test_Sale_Badge_Text_Hook extends WP_UnitTestCase {

	public function test_preserves_the_original_label_when_disabled(): void {
		// Arrange.
		init_taxonomies();
		init_products();
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array() );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '55' );
		add_to_outlet( $product );

		// Act.
		$text = apply_filters( 'woocommerce_sale_badge_text', 'Special offer', $product );

		// Assert.
		$this->assertSame( 'Special offer', $text );
	}

	public function test_renders_the_price_label_in_the_sale_badge_block(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_taxonomies();
		init_products();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 10, 20, 30 ) );
		update_option( 'woocommerce_currency', 'USD' );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_sale_price( '19.50' );
		$product->save();
		$block    = new WP_Block(
			array(
				'blockName' => 'woocommerce/product-sale-badge',
				'attrs'     => array(),
			),
			array( 'postId' => $product->get_id() )
		);
		$original = $block->render();
		add_to_outlet( $product );
		set_search_index_facets( $product, 20, null );

		// Act.
		$html = $block->render();

		// Assert.
		$this->assertStringContainsString( '>Under $20</span>', $html );
		$this->assertSame( str_replace( 'Sale', 'Under $20', $original ), $html );
	}

	public function test_changes_only_native_sale_badge_text_for_outlet_products(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_taxonomies();
		init_products();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_sale_price( '55' );
		$product->save();
		add_filter( 'woocommerce_sale_badge_text', static fn(): string => 'Sale', PHP_INT_MAX - 1 );
		$block    = new WP_Block(
			array(
				'blockName' => 'woocommerce/product-sale-badge',
				'attrs'     => array(),
			),
			array( 'postId' => $product->get_id() )
		);
		$original = $block->render();
		add_to_outlet( $product );

		// Act.
		$html = $block->render();

		// Assert.
		$this->assertStringContainsString( '>45% off</span>', $html );
		$this->assertSame( str_replace( 'Sale', '45% off', $original ), $html );
	}

	public function test_preserves_text_for_non_outlet_products(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_taxonomies();
		init_products();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 20 ) );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '19.50' );

		// Act.
		$text = apply_filters( 'woocommerce_sale_badge_text', 'Special offer', $product );

		// Assert.
		$this->assertSame( 'Special offer', $text );
	}

	public function test_preserves_text_when_outlet_status_cannot_be_determined(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_taxonomies();
		init_products();
		$product = WC_Helper_Product::create_simple_product();
		deinit_taxonomies();

		// Act.
		$text = apply_filters( 'woocommerce_sale_badge_text', 'Sale', $product );

		// Assert.
		$this->assertSame( 'Sale', $text );
	}
}
