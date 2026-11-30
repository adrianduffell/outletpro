<?php
/**
 * Tests for register_block_styles().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\add_to_outlet;
use function OutletPro\deinit_blocks;
use function OutletPro\deinit_enqueue;
use function OutletPro\init_taxonomies;
use function OutletPro\register_block_styles;
use function OutletPro\register_outlet_menu_block;
use function OutletPro\register_outlet_message_block;
use function OutletPro\register_outlet_tile_block;
use function OutletPro\seed_outlet_status_taxonomy;
use const OutletPro\OUTLET_MESSAGE_OPTION;
use const OutletPro\OUTLET_PAGE_OPTION;
use const OutletPro\PLUGIN_FILE;

class Test_Register_Block_Styles extends WP_UnitTestCase {

	public function test_enqueues_message_styles_when_the_message_renders(): void {
		// Arrange.
		deinit_enqueue();
		switch_theme( 'purple' );
		set_current_screen( 'front' );
		deinit_blocks();
		register_outlet_message_block();
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( OUTLET_MESSAGE_OPTION, 'Final sale.' );
		$product = WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		$block = new WP_Block(
			parse_blocks( '<!-- wp:outletpro/outlet-message /-->' )[0],
			array( 'postId' => $product->get_id() )
		);
		wp_dequeue_style( 'outletpro-message-block' );
		wp_deregister_style( 'outletpro-message-block' );
		add_filter( 'should_load_block_assets_on_demand', '__return_true' );
		register_block_styles();
		remove_filter( 'should_load_block_assets_on_demand', '__return_true' );

		// Act.
		$block->render();

		// Assert.
		$this->assertTrue( wp_style_is( 'outletpro-message-block', 'enqueued' ) );
		$this->assertSame( plugin_dir_url( PLUGIN_FILE ) . 'build/blocks.css', wp_styles()->registered['outletpro-message-block']->src );
		$this->assertFalse( wp_style_is( 'outletpro-editor', 'enqueued' ) );
	}

	public function test_enqueues_menu_styles_when_a_menu_renders_without_tiles(): void {
		// Arrange.
		deinit_enqueue();
		switch_theme( 'storefront' );
		set_current_screen( 'front' );
		deinit_blocks();
		register_outlet_menu_block();
		$page_id = self::factory()->post->create( array( 'post_type' => 'page' ) );
		update_option( OUTLET_PAGE_OPTION, $page_id );
		wp_dequeue_style( 'outletpro-menu-block' );
		wp_deregister_style( 'outletpro-menu-block' );
		add_filter( 'should_load_block_assets_on_demand', '__return_true' );
		register_block_styles();
		remove_filter( 'should_load_block_assets_on_demand', '__return_true' );

		// Act.
		do_blocks( '<!-- wp:outletpro/outlet-menu {"showAll":true} /-->' );

		// Assert.
		$this->assertTrue( wp_style_is( 'outletpro-menu-block', 'enqueued' ) );
		$this->assertSame( plugin_dir_url( PLUGIN_FILE ) . 'build/blocks.css', wp_styles()->registered['outletpro-menu-block']->src );
	}

	public function test_enqueues_tile_styles_when_a_tile_renders(): void {
		// Arrange.
		deinit_enqueue();
		set_current_screen( 'front' );
		deinit_blocks();
		register_outlet_tile_block();
		$page_id = self::factory()->post->create( array( 'post_type' => 'page' ) );
		update_option( OUTLET_PAGE_OPTION, $page_id );
		$category_id = self::factory()->term->create( array( 'taxonomy' => 'product_cat' ) );
		wp_dequeue_style( 'outletpro-tile-block' );
		wp_deregister_style( 'outletpro-tile-block' );
		add_filter( 'should_load_block_assets_on_demand', '__return_true' );
		register_block_styles();
		remove_filter( 'should_load_block_assets_on_demand', '__return_true' );

		// Act.
		do_blocks( '<!-- wp:outletpro/outlet-tile {"category":' . $category_id . '} /-->' );

		// Assert.
		$this->assertTrue( wp_style_is( 'outletpro-tile-block', 'enqueued' ) );
		$this->assertSame( plugin_dir_url( PLUGIN_FILE ) . 'build/blocks.css', wp_styles()->registered['outletpro-tile-block']->src );
	}
}
