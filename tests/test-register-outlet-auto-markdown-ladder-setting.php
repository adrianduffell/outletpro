<?php
/**
 * Tests for register_outlet_auto_markdown_ladder_setting().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\deinit_settings;
use function OutletPro\register_outlet_auto_markdown_ladder_setting;
use const OutletPro\OUTLET_MARKDOWN_LADDER_OPTION;

class Test_Register_Outlet_Auto_Markdown_Ladder_Setting extends WP_UnitTestCase {

	public function test_registers_the_ladder_option_key(): void {
		// Arrange.
		deinit_settings();

		// Act.
		register_outlet_auto_markdown_ladder_setting();

		// Assert.
		$this->assertArrayHasKey( 'outletpro_automarkdown_ladder', get_registered_settings() );
	}

	public function test_exposes_an_empty_array_when_no_ladder_is_stored(): void {
		// Arrange.
		deinit_settings();
		delete_option( OUTLET_MARKDOWN_LADDER_OPTION );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		// Act.
		register_outlet_auto_markdown_ladder_setting();
		$response = rest_do_request( new WP_REST_Request( 'GET', '/wp/v2/settings' ) );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( array(), $response->get_data()[ OUTLET_MARKDOWN_LADDER_OPTION ] );
	}

	public function test_saves_day_markdown_pairs_through_rest(): void {
		// Arrange.
		register_outlet_auto_markdown_ladder_setting();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$ladder  = array( array( 1, 30 ), array( 30, 50 ), array( 365, 70 ) );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_MARKDOWN_LADDER_OPTION, $ladder );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( $ladder, $response->get_data()[ OUTLET_MARKDOWN_LADDER_OPTION ] );
		$this->assertSame( $ladder, get_option( OUTLET_MARKDOWN_LADDER_OPTION ) );
	}

	public function test_clears_the_ladder_through_rest(): void {
		// Arrange.
		register_outlet_auto_markdown_ladder_setting();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 30, 50 ) ) );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_MARKDOWN_LADDER_OPTION, array() );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( array(), get_option( OUTLET_MARKDOWN_LADDER_OPTION, null ) );
	}

	public function test_rejects_incomplete_pairs_through_rest(): void {
		// Arrange.
		register_outlet_auto_markdown_ladder_setting();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array() );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 30 ) ) );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 400, $response->get_status() );
		$this->assertSame( array(), get_option( OUTLET_MARKDOWN_LADDER_OPTION, null ) );
	}

	public function test_rejects_extra_pair_values_through_rest(): void {
		// Arrange.
		register_outlet_auto_markdown_ladder_setting();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array() );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 30, 50, 70 ) ) );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 400, $response->get_status() );
		$this->assertSame( array(), get_option( OUTLET_MARKDOWN_LADDER_OPTION, null ) );
	}

	public function test_rejects_fractional_pair_values_through_rest(): void {
		// Arrange.
		register_outlet_auto_markdown_ladder_setting();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array() );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 30, 50.5 ) ) );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 400, $response->get_status() );
		$this->assertSame( array(), get_option( OUTLET_MARKDOWN_LADDER_OPTION, null ) );
	}

	public function test_rejects_non_positive_pair_values_through_rest(): void {
		// Arrange.
		register_outlet_auto_markdown_ladder_setting();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array() );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_MARKDOWN_LADDER_OPTION, array( array( -1, 30 ) ) );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 400, $response->get_status() );
		$this->assertSame( array(), get_option( OUTLET_MARKDOWN_LADDER_OPTION, null ) );
	}
}
