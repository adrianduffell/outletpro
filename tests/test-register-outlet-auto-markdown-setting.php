<?php
/**
 * Tests for register_outlet_auto_markdown_setting().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\deinit_settings;
use function OutletPro\register_outlet_auto_markdown_setting;
use const OutletPro\OUTLET_AUTO_MARKDOWN_OPTION;

class Test_Register_Outlet_Auto_Markdown_Setting extends WP_UnitTestCase {
	public function test_registers_a_yes_no_rest_setting_disabled_by_default(): void {
		// Arrange.
		deinit_settings();
		delete_option( OUTLET_AUTO_MARKDOWN_OPTION );
		// Act.
		register_outlet_auto_markdown_setting();
		// Assert.
		$this->assertSame( 'no', get_option( OUTLET_AUTO_MARKDOWN_OPTION ) );
		$setting = get_registered_settings()[ OUTLET_AUTO_MARKDOWN_OPTION ];
		$this->assertSame( 'string', $setting['type'] );
		$this->assertSame( 'string', $setting['show_in_rest']['schema']['type'] );
		$this->assertSame( array( 'yes', 'no' ), $setting['show_in_rest']['schema']['enum'] );
	}

	public function test_enables_automatic_markdowns_through_rest(): void {
		// Arrange.
		deinit_settings();
		register_outlet_auto_markdown_setting();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, 'no' );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_AUTO_MARKDOWN_OPTION, 'yes' );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( 'yes', get_option( OUTLET_AUTO_MARKDOWN_OPTION ) );
		$this->assertSame( 'yes', $response->get_data()[ OUTLET_AUTO_MARKDOWN_OPTION ] );
	}

	public function test_disables_automatic_markdowns_through_rest(): void {
		// Arrange.
		deinit_settings();
		register_outlet_auto_markdown_setting();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, 'yes' );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_AUTO_MARKDOWN_OPTION, 'no' );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( 'no', get_option( OUTLET_AUTO_MARKDOWN_OPTION ) );
		$this->assertSame( 'no', $response->get_data()[ OUTLET_AUTO_MARKDOWN_OPTION ] );
	}

	public function test_rejects_values_other_than_yes_and_no_through_rest(): void {
		// Arrange.
		deinit_settings();
		register_outlet_auto_markdown_setting();
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, 'no' );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_AUTO_MARKDOWN_OPTION, 'enabled' );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 400, $response->get_status() );
		$this->assertSame( 'no', get_option( OUTLET_AUTO_MARKDOWN_OPTION ) );
	}
}
