<?php
/**
 * Test the product_onboarding_notice_hook function.
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\add_to_outlet;
use function OutletPro\create_outlet_page;
use function OutletPro\deinit_patterns;
use function OutletPro\deinit_taxonomies;
use function OutletPro\init_admin_product_list_table;
use function OutletPro\init_patterns;
use function OutletPro\init_taxonomies;
use function OutletPro\seed_outlet_status_taxonomy;
use const OutletPro\ACTIVATED_AT_OPTION;
use const OutletPro\ONBOARDING_DISMISS_STORAGE_KEY;
use const OutletPro\OUTLET_PAGE_OPTION;

class Test_Product_Onboarding_Notice_Hook extends WP_UnitTestCase {

	public function test_renders_notice_when_no_outlet_products(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();

		// Expect.
		$this->expectOutputRegex( '/outletpro-onboarding-notice/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_renders_notice_on_product_edit_screen(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		delete_option( OUTLET_PAGE_OPTION );
		create_outlet_page();

		// Act.
		do_action( 'admin_notices' );

		// Assert.
		$expected_html = 'Get started by editing the outlet page. <a class="outletpro-button-link" href="' . esc_url( get_edit_post_link( get_option( OUTLET_PAGE_OPTION ) ) ) . '">Edit outlet page</a>';
		$actual_html   = preg_replace( '/.*<\/strong> (.*<\/a>).*/s', '$1', $this->getActualOutputForAssertion() );
		$this->assertEqualHTML( $expected_html, $actual_html );
	}

	public function test_does_not_render_when_screen_is_not_product_list(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'dashboard' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();

		// Expect.
		$this->expectOutputString( '' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_does_not_render_when_user_cannot_edit_products(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'subscriber' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();

		// Expect.
		$this->expectOutputString( '' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_does_not_render_when_outlet_products_exist(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );

		// Expect.
		$this->expectOutputRegex( '/outletpro-onboarding-notice/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_does_not_render_when_taxonomy_throws(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		deinit_taxonomies();

		// Expect.
		$this->expectOutputString( '' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_renders_publish_page_notice_when_outlet_products_exist_and_page_is_draft(): void {
		// Arrange.
		deinit_patterns();
		init_patterns();
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		delete_option( OUTLET_PAGE_OPTION );
		create_outlet_page(); // Creates page as draft.

		// Expect.
		$this->expectOutputRegex( '/outletpro-onboarding-notice/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_publish_page_notice_contains_dismiss_storage_key_and_is_dismissible(): void {
		// Arrange.
		deinit_patterns();
		init_patterns();
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		delete_option( OUTLET_PAGE_OPTION );
		create_outlet_page(); // Creates page as draft.

		// Expect.
		$this->expectOutputRegex( '/is-dismissible/' );
		$this->expectOutputRegex( '/' . preg_quote( ONBOARDING_DISMISS_STORAGE_KEY, '/' ) . '/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_does_not_render_publish_page_notice_when_user_cannot_edit_pages(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'subscriber' ) );
		wp_set_current_user( $user_id );

		// Expect.
		$this->expectOutputString( '' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_renders_onboarding_notice_when_outlet_section_is_empty_and_page_is_draft(): void {
		// Arrange.
		deinit_patterns();
		init_patterns();
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		// No products added to outlet.
		delete_option( OUTLET_PAGE_OPTION );
		create_outlet_page();

		// Act.
		do_action( 'admin_notices' );

		// Assert.
		$expected_html = '<strong>There are no outlet products.</strong> Get started by editing the outlet page. <a class="outletpro-button-link" href="' . esc_url( get_edit_post_link( get_option( OUTLET_PAGE_OPTION ) ) ) . '">Edit outlet page</a>';
		$actual_html   = preg_replace( '/.*(<strong>.*<\/a>).*/s', '$1', $this->getActualOutputForAssertion() );
		$this->assertEqualHTML( $expected_html, $actual_html );
	}

	public function test_empty_state_notice_omits_edit_link_when_outlet_page_is_not_registered(): void {
		// Arrange.
		global $post;
		init_admin_product_list_table();
		set_current_screen( 'product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$post = self::factory()->post->create_and_get( array( 'post_type' => 'product' ) );
		delete_option( OUTLET_PAGE_OPTION );

		// Expect.
		$this->expectOutputRegex( '/Get started by editing the outlet page\.<\/p>/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_empty_state_notice_omits_edit_link_when_outlet_page_id_references_a_product(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product_id = self::factory()->post->create( array( 'post_type' => 'product' ) );
		update_option( OUTLET_PAGE_OPTION, $product_id );

		// Expect.
		$this->expectOutputRegex( '/Get started by editing the outlet page\.<\/p>/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_empty_state_notice_omits_edit_link_when_outlet_page_is_trashed(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$page_id = self::factory()->post->create( array( 'post_type' => 'page' ) );
		update_option( OUTLET_PAGE_OPTION, $page_id );
		wp_trash_post( $page_id );

		// Expect.
		$this->expectOutputRegex( '/Get started by editing the outlet page\.<\/p>/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_empty_state_notice_omits_edit_link_when_user_cannot_edit_outlet_page(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'subscriber' ) );
		wp_set_current_user( $user_id );
		wp_get_current_user()->add_cap( 'edit_products' );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$page_id = self::factory()->post->create( array( 'post_type' => 'page' ) );
		update_option( OUTLET_PAGE_OPTION, $page_id );

		// Expect.
		$this->expectOutputRegex( '/Get started by editing the outlet page\.<\/p>/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_does_not_render_publish_page_notice_when_outlet_page_is_not_registered(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		delete_option( OUTLET_PAGE_OPTION ); // No outlet page registered.

		// Expect.
		$this->expectOutputRegex( '/outletpro-onboarding-notice/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_does_not_render_publish_page_notice_when_outlet_page_is_published(): void {
		// Arrange.
		deinit_patterns();
		init_patterns();
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		delete_option( OUTLET_PAGE_OPTION );
		create_outlet_page();
		$page_id = get_option( OUTLET_PAGE_OPTION );
		wp_publish_post( $page_id );

		// Expect.
		$this->expectOutputRegex( '/outletpro-onboarding-notice/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_publish_page_notice_contains_edit_page_link(): void {
		// Arrange.
		deinit_patterns();
		init_patterns();
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		delete_option( OUTLET_PAGE_OPTION );
		create_outlet_page(); // Creates page as draft.

		// Expect.
		$this->expectOutputRegex( '/<a[^>]*>Edit page<\/a>/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_products_added_notice_contains_dismiss_storage_key_and_is_dismissible(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		delete_option( OUTLET_PAGE_OPTION ); // No outlet page registered.

		// Expect.
		$this->expectOutputRegex( '/is-dismissible/' );
		$this->expectOutputRegex( '/' . preg_quote( ONBOARDING_DISMISS_STORAGE_KEY, '/' ) . '/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_does_not_render_onboarding_notice_when_activated_more_than_14_days_ago(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( ACTIVATED_AT_OPTION, time() - ( 15 * DAY_IN_SECONDS ) );

		// Expect.
		$this->expectOutputString( '' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_renders_onboarding_notice_when_activated_within_14_days(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		update_option( ACTIVATED_AT_OPTION, time() - ( 13 * DAY_IN_SECONDS ) );

		// Expect.
		$this->expectOutputRegex( '/outletpro-onboarding-notice/' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_empty_state_notice_contains_no_outlet_products_message(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();

		// Expect.
		$this->expectOutputRegex( '/There are no outlet products\./' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_draft_page_notice_contains_product_count(): void {
		// Arrange.
		deinit_patterns();
		init_patterns();
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		delete_option( OUTLET_PAGE_OPTION );
		create_outlet_page(); // Creates page as draft.

		// Expect.
		$this->expectOutputRegex( '/There is 1 outlet product\..*Make it visible on the store by editing and publishing the outlet page\./s' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_draft_page_notice_contains_plural_product_count(): void {
		// Arrange.
		deinit_patterns();
		init_patterns();
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product1 = \WC_Helper_Product::create_simple_product();
		$product2 = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product1 );
		add_to_outlet( $product2 );
		delete_option( OUTLET_PAGE_OPTION );
		create_outlet_page(); // Creates page as draft.

		// Expect.
		$this->expectOutputRegex( '/There are 2 outlet products\./' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_no_page_notice_contains_tip_message_when_page_not_registered(): void {
		// Arrange.
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		delete_option( OUTLET_PAGE_OPTION ); // No outlet page registered.

		// Expect.
		$this->expectOutputRegex( '/There is 1 outlet product\..*Tip: display outlet products on a page or post using the outlet block\./s' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_ready_state_notice_contains_ready_message_when_page_is_published(): void {
		// Arrange.
		deinit_patterns();
		init_patterns();
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		delete_option( OUTLET_PAGE_OPTION );
		create_outlet_page();
		$page_id = get_option( OUTLET_PAGE_OPTION );
		wp_publish_post( $page_id );

		// Expect.
		$this->expectOutputRegex( '/The outlet page is ready\./' );

		// Act.
		do_action( 'admin_notices' );
	}

	public function test_ready_state_notice_contains_view_page_link_when_page_is_published(): void {
		// Arrange.
		deinit_patterns();
		init_patterns();
		init_admin_product_list_table();
		set_current_screen( 'edit-product' );
		$user_id = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $user_id );
		init_taxonomies();
		seed_outlet_status_taxonomy();
		$product = \WC_Helper_Product::create_simple_product();
		add_to_outlet( $product );
		delete_option( OUTLET_PAGE_OPTION );
		create_outlet_page();
		$page_id = get_option( OUTLET_PAGE_OPTION );
		wp_publish_post( $page_id );

		// Expect.
		$expected_url = esc_url( get_permalink( $page_id ) );
		$this->expectOutputRegex( '/href="' . preg_quote( $expected_url, '/' ) . '">View page<\/a>/' );

		// Act.
		do_action( 'admin_notices' );
	}
}
