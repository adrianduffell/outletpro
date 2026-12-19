<?php
/**
 * Tests for outlet_page_title_hook().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use PHPUnit\Framework\Attributes\DataProvider;
use function OutletPro\init_taxonomies;
use function OutletPro\seed_outlet_status_taxonomy;
use const OutletPro\OUTLET_PAGE_OPTION;
use const OutletPro\OUTLET_SEARCH_INDEX_TAXONOMY;

class Test_Outlet_Page_Title_Hook extends WP_UnitTestCase {

	public function test_outlet_archive_uses_the_configured_page_title(): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$page_id = self::factory()->post->create(
			array(
				'post_type'  => 'page',
				'post_title' => 'Clearance',
			)
		);
		update_option( OUTLET_PAGE_OPTION, $page_id );
		$this->go_to( get_permalink( $page_id ) );

		// Act.
		$block_title   = do_blocks( '<!-- wp:query-title {"type":"archive","showPrefix":false} /-->' );
		$classic_title = woocommerce_page_title( false );
		$document      = wp_get_document_title();

		// Assert.
		$this->assertStringContainsString( '>Clearance</h1>', $block_title );
		$this->assertSame( 'Clearance', $classic_title );
		$this->assertStringContainsString( 'Clearance', $document );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider outlet_filters
	 * @param array<string, mixed> $filters Selected outlet query parameters.
	 */
	#[DataProvider( 'outlet_filters' )]
	public function test_outlet_title_reflects_the_selected_filters( array $filters, string $page_title, string $expected ): void {
		// Arrange.
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$page_id = self::factory()->post->create(
			array(
				'post_type'  => 'page',
				'post_title' => $page_title,
			)
		);
		update_option( OUTLET_PAGE_OPTION, $page_id );
		update_option( 'woocommerce_currency', 'USD' );
		update_option( 'woocommerce_currency_pos', 'left' );
		self::factory()->term->create(
			array(
				'taxonomy' => 'product_cat',
				'name'     => 'Men',
				'slug'     => 'men',
			)
		);
		self::factory()->term->create(
			array(
				'taxonomy' => OUTLET_SEARCH_INDEX_TAXONOMY,
				'slug'     => 'outlet-price-20',
			)
		);
		self::factory()->term->create(
			array(
				'taxonomy' => OUTLET_SEARCH_INDEX_TAXONOMY,
				'slug'     => 'outlet-discount-50',
			)
		);
		$this->go_to( add_query_arg( $filters, get_permalink( $page_id ) ) );

		// Act.
		$block_title   = do_blocks( '<!-- wp:query-title {"type":"archive","showPrefix":false} /-->' );
		$classic_title = woocommerce_page_title( false );
		$document      = wp_get_document_title();

		// Assert.
		$this->assertStringContainsString( '>' . $expected . '</h1>', wp_specialchars_decode( $block_title, ENT_QUOTES ) );
		$this->assertSame( $expected, $classic_title );
		$this->assertStringContainsString( $expected, wp_specialchars_decode( $document, ENT_QUOTES ) );
	}

	/**
	 * Provides selected outlet filters and their expected page titles.
	 *
	 * @return array<string, array{array<string, mixed>, string, string}>
	 */
	public static function outlet_filters(): array {
		return array(
			'category'                           => array( array( 'outlet_category' => 'men' ), 'Outlet', 'Men Outlet' ),
			'price'                              => array( array( 'outlet_price' => '20' ), 'Outlet', 'Under $20 Outlet' ),
			'discount'                           => array( array( 'outlet_discount' => '50' ), 'Outlet', '50% off Outlet' ),
			'custom page title'                  => array( array( 'outlet_category' => 'men' ), 'Clearance', 'Men Clearance' ),
			'price and discount'                 => array(
				array(
					'outlet_price'    => '20',
					'outlet_discount' => '50',
				),
				'Outlet',
				'Under $20, 50% off Outlet',
			),
			'category and price'                 => array(
				array(
					'outlet_category' => 'men',
					'outlet_price'    => '20',
				),
				'Outlet',
				'Men Under $20 Outlet',
			),
			'category and discount'              => array(
				array(
					'outlet_category' => 'men',
					'outlet_discount' => '50',
				),
				'Outlet',
				'Men 50% off Outlet',
			),
			'custom title with combined filters' => array(
				array(
					'outlet_price'    => '20',
					'outlet_discount' => '50',
				),
				'Clearance',
				'Under $20, 50% off Clearance',
			),
			'combined filters'                   => array(
				array(
					'outlet_category' => 'men',
					'outlet_price'    => '20',
					'outlet_discount' => '50',
				),
				'Outlet',
				'Men Under $20, 50% off Outlet',
			),
			'missing price with discount'        => array(
				array(
					'outlet_price'    => '999',
					'outlet_discount' => '50',
				),
				'Outlet',
				'50% off Outlet',
			),
			'missing category'                   => array( array( 'outlet_category' => 'missing' ), 'Outlet', 'Outlet' ),
			'missing price tier'                 => array( array( 'outlet_price' => '999' ), 'Outlet', 'Outlet' ),
			'missing discount'                   => array( array( 'outlet_discount' => '49' ), 'Outlet', 'Outlet' ),
			'invalid category'                   => array( array( 'outlet_category' => array( 'men' ) ), 'Outlet', 'Outlet' ),
			'invalid price'                      => array( array( 'outlet_price' => '-20' ), 'Outlet', 'Outlet' ),
			'invalid discount'                   => array( array( 'outlet_discount' => '101' ), 'Outlet', 'Outlet' ),
			'valid and invalid'                  => array(
				array(
					'outlet_category' => 'missing',
					'outlet_discount' => '50',
				),
				'Outlet',
				'50% off Outlet',
			),
		);
	}

	public function test_other_product_terms_keep_their_titles(): void {
		// Arrange.
		init_taxonomies();
		$page_id = self::factory()->post->create( array( 'post_type' => 'page' ) );
		update_option( OUTLET_PAGE_OPTION, $page_id );
		$category = self::factory()->term->create_and_get(
			array(
				'taxonomy' => 'product_cat',
				'name'     => 'Boots',
			)
		);
		$this->go_to( get_term_link( $category ) );

		// Act.
		$title = woocommerce_page_title( false );

		// Assert.
		$this->assertSame( 'Boots', $title );
	}
}
