<?php
/**
 * Tests for register_outlet_sale_badge_rules_setting().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use PHPUnit\Framework\Attributes\DataProvider;
use function OutletPro\deinit_settings;
use function OutletPro\register_outlet_sale_badge_rules_setting;
use const OutletPro\OUTLET_SALE_BADGE_RULES_OPTION;

class Test_Register_Outlet_Sale_Badge_Rules_Setting extends WP_UnitTestCase {

	public function test_exposes_an_empty_array_when_no_rules_are_stored(): void {
		// Arrange.
		deinit_settings();
		delete_option( OUTLET_SALE_BADGE_RULES_OPTION );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		// Act.
		register_outlet_sale_badge_rules_setting();
		$response = rest_do_request( new WP_REST_Request( 'GET', '/wp/v2/settings' ) );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( array(), $response->get_data()[ OUTLET_SALE_BADGE_RULES_OPTION ] );
	}

	public function test_saves_rule_order_through_rest(): void {
		// Arrange.
		register_outlet_sale_badge_rules_setting();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$rules   = array( 'price[1..2]', 'markdown', 'price[3..]' );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_SALE_BADGE_RULES_OPTION, $rules );

		// Act.
		$response = rest_do_request( $request );
		$saved    = rest_do_request( new WP_REST_Request( 'GET', '/wp/v2/settings' ) );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( $rules, $saved->get_data()[ OUTLET_SALE_BADGE_RULES_OPTION ] );
		$this->assertSame( $rules, get_option( OUTLET_SALE_BADGE_RULES_OPTION ) );
	}

	public function test_clears_rules_through_rest(): void {
		// Arrange.
		register_outlet_sale_badge_rules_setting();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array( 'markdown' ) );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_SALE_BADGE_RULES_OPTION, array() );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( array(), get_option( OUTLET_SALE_BADGE_RULES_OPTION ) );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider malformed_rules
	 */
	#[DataProvider( 'malformed_rules' )]
	public function test_rejects_malformed_rules_through_rest( string $rule ): void {
		// Arrange.
		register_outlet_sale_badge_rules_setting();
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		update_option( OUTLET_SALE_BADGE_RULES_OPTION, array() );
		$request = new WP_REST_Request( 'POST', '/wp/v2/settings' );
		$request->set_param( OUTLET_SALE_BADGE_RULES_OPTION, array( $rule ) );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 400, $response->get_status() );
		$this->assertSame( array(), get_option( OUTLET_SALE_BADGE_RULES_OPTION ) );
	}

	/**
	 * Provide malformed rules and invalid ranks.
	 *
	 * @return array<array{string}>
	 */
	public static function malformed_rules(): array {
		return array(
			array( 'outlet_discount=30' ),
			array( 'price[0]' ),
			array( 'price[-1]' ),
			array( 'markdown[0..2]' ),
			array( 'price[1.2]' ),
			array( 'price[1..2' ),
		);
	}
}
