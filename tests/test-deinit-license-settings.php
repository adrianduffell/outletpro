<?php
/**
 * Test the deinit_license_settings function.
 *
 * @package OutletPro
 * @group license
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use PHPUnit\Framework\Attributes\Group;
use function OutletPro\deinit_license_settings;
use function OutletPro\init_license_settings;
use const OutletPro\LICENSE_KEY_OPTION;

#[Group( 'license' )]
class Test_Deinit_License_Settings extends WP_UnitTestCase {

	public function test_deinit_license_settings_unregisters_setting(): void {
		// Arrange.
		deinit_license_settings();
		init_license_settings();
		$this->assertArrayHasKey( LICENSE_KEY_OPTION, get_registered_settings() );

		// Act.
		deinit_license_settings();

		// Assert.
		$this->assertArrayNotHasKey( LICENSE_KEY_OPTION, get_registered_settings() );
	}
}
