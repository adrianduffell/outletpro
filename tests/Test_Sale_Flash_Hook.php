<?php
/**
 * Tests for sale_flash_hook().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use PHPUnit\Framework\Attributes\DataProvider;
use function OutletPro\add_to_outlet;
use function OutletPro\batch_price_tiers;
use function OutletPro\deinit_taxonomies;
use function OutletPro\init_products;
use function OutletPro\init_taxonomies;
use function OutletPro\set_search_index_facets;
use function OutletPro\truncate_outlet_search_index_taxonomy;
use const OutletPro\OUTLET_SALE_BADGE_RULES_OPTION;

class Test_Sale_Flash_Hook extends WP_UnitTestCase {

	public function test_preserves_the_original_markup_when_disabled(): void {
		// Arrange.
		init_taxonomies();
		init_products();
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array() );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '55' );
		add_to_outlet( $product );
		$post = get_post( $product->get_id() );
		$html = '<span class="onsale custom" data-label="Sale!">Special offer</span>';

		// Act.
		$result = apply_filters( 'woocommerce_sale_flash', $html, $post, $product );

		// Assert.
		$this->assertSame( $html, $result );
	}

	public function test_changes_only_the_text_in_the_native_classic_sale_badge(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_taxonomies();
		init_products();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_sale_price( '55' );
		$product->save();
		$GLOBALS['product'] = $product;
		$GLOBALS['post']    = get_post( $product->get_id() );
		$original           = wc_get_template_html( 'loop/sale-flash.php' );
		add_to_outlet( $product );

		// Act.
		$html = wc_get_template_html( 'loop/sale-flash.php' );

		// Assert.
		$this->assertStringContainsString( '>45% off</span>', $html );
		$this->assertSame( str_replace( 'Sale!', '45% off', $original ), $html );
	}

	public function test_preserves_custom_badge_classes_and_attributes(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_taxonomies();
		init_products();
		truncate_outlet_search_index_taxonomy();
		batch_price_tiers( array( 20, 40 ) );
		update_option( 'woocommerce_currency', 'USD' );
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_sale_price( '20' );
		$product->save();
		add_to_outlet( $product );
		set_search_index_facets( $product, 20, null );
		$GLOBALS['product'] = $product;
		$GLOBALS['post']    = get_post( $product->get_id() );
		add_filter( 'woocommerce_sale_flash', static fn() => '<span class="onsale custom" data-label="Sale!">Sale!</span>', PHP_INT_MAX - 1 );

		// Act.
		$html = wc_get_template_html( 'single-product/sale-flash.php' );

		// Assert.
		$this->assertStringContainsString( '<span class="onsale custom" data-label="Sale!">Under $20</span>', $html );
	}

	public function test_preserves_sale_badges_for_non_outlet_products(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_taxonomies();
		init_products();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_sale_price( '55' );
		$product->save();
		$GLOBALS['product'] = $product;
		$GLOBALS['post']    = get_post( $product->get_id() );

		// Act.
		$html = wc_get_template_html( 'loop/sale-flash.php' );

		// Assert.
		$this->assertStringContainsString( '<span class="onsale">Sale!</span>', $html );
	}

	public function test_preserves_markup_when_outlet_status_cannot_be_determined(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_products();
		$product = WC_Helper_Product::create_simple_product();
		$post    = get_post( $product->get_id() );
		$html    = '<span class="onsale custom">Sale!</span>';
		deinit_taxonomies();

		// Act.
		$result = apply_filters( 'woocommerce_sale_flash', $html, $post, $product );

		// Assert.
		$this->assertSame( $html, $result );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider badge_markup
	 */
	#[DataProvider( 'badge_markup' )]
	public function test_updates_only_safe_sale_badge_text( string $html, string $expected ): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_taxonomies();
		init_products();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '55' );
		add_to_outlet( $product );
		$post = get_post( $product->get_id() );

		// Act.
		$result = apply_filters( 'woocommerce_sale_flash', $html, $post, $product );

		// Assert.
		$this->assertSame( $expected, $result );
	}

	/**
	 * Provide sale badge markup and the expected result.
	 *
	 * @return array<string, array{0: string, 1: string}>
	 */
	public static function badge_markup(): array {
		return array(
			'neighboring controls' => array(
				'<span class="onsale">Sale!</span><a class="button" href="/?add-to-cart=123" aria-label="Sale!">Sale!</a>',
				'<span class="onsale">45% off</span><a class="button" href="/?add-to-cart=123" aria-label="Sale!">Sale!</a>',
			),
			'no badge'             => array(
				'<a class="button" href="/?add-to-cart=123">Add to cart</a>',
				'<a class="button" href="/?add-to-cart=123">Add to cart</a>',
			),
			'partial class name'   => array(
				'<span class="onsale-custom">Sale!</span>',
				'<span class="onsale-custom">Sale!</span>',
			),
			'nested elements'      => array(
				'<span class="onsale"><strong>Sale!</strong></span>',
				'<span class="onsale"><strong>Sale!</strong></span>',
			),
			'mixed content'        => array(
				'<span class="onsale">Sale! <em>Limited offer</em></span>',
				'<span class="onsale">Sale! <em>Limited offer</em></span>',
			),
			'empty badge'          => array(
				'<span class="onsale"></span>',
				'<span class="onsale"></span>',
			),
			'missing closing tag'  => array(
				'<span class="onsale">Sale!',
				'<span class="onsale">Sale!',
			),
			'mismatched tags'      => array(
				'<span class="onsale">Sale!</div>',
				'<span class="onsale">Sale!</div>',
			),
		);
	}

	public function test_escapes_translated_label_text(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_taxonomies();
		init_products();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '55' );
		add_to_outlet( $product );
		$post = get_post( $product->get_id() );
		add_filter( 'gettext_outletpro', static fn( string $translation, string $text ): string => '%s%% off' === $text ? '<%s%% off & more>' : $translation, 10, 2 );

		// Act.
		$html = apply_filters( 'woocommerce_sale_flash', '<span class="onsale">Sale!</span>', $post, $product );

		// Assert.
		$this->assertSame( '<span class="onsale">&lt;45% off &amp; more&gt;</span>', $html );
	}

	public function test_preserves_markup_when_the_translated_label_is_empty(): void {
		// Arrange.
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'price', 'markdown' ) );
		init_taxonomies();
		init_products();
		$product = WC_Helper_Product::create_simple_product();
		$product->set_regular_price( '100' );
		$product->set_price( '55' );
		add_to_outlet( $product );
		$post = get_post( $product->get_id() );
		$html = '<span class="onsale">Sale!</span>';
		add_filter( 'gettext_outletpro', static fn( string $translation, string $text ): string => '%s%% off' === $text ? '' : $translation, 10, 2 );

		// Act.
		$result = apply_filters( 'woocommerce_sale_flash', $html, $post, $product );

		// Assert.
		$this->assertSame( $html, $result );
	}
}
