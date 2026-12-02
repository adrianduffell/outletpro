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
	public function test_registers_a_boolean_rest_setting_disabled_by_default(): void {
		// Arrange.
		deinit_settings();
		delete_option( OUTLET_AUTO_MARKDOWN_OPTION );
		// Act.
		register_outlet_auto_markdown_setting();
		// Assert.
		$this->assertFalse( get_option( OUTLET_AUTO_MARKDOWN_OPTION ) );
		$this->assertSame( 'boolean', get_registered_settings()[ OUTLET_AUTO_MARKDOWN_OPTION ]['show_in_rest']['schema']['type'] );
	}
}
