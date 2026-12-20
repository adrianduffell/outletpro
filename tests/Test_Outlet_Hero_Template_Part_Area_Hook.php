<?php
/**
 * Outlet hero template part area tests.
 *
 * @package OutletPro
 */

use function OutletPro\deinit_template_parts;
use function OutletPro\init_template_parts;

class Test_Outlet_Hero_Template_Part_Area_Hook extends WP_UnitTestCase {

	public function test_adds_outlet_hero_to_the_allowed_template_part_areas(): void {
		// Arrange.
		deinit_template_parts();
		$existing_areas = get_allowed_block_template_part_areas();
		init_template_parts();

		// Act.
		$areas = get_allowed_block_template_part_areas();

		// Assert.
		$this->assertContains( 'outlet-hero', wp_list_pluck( $areas, 'area' ) );
		$this->assertSame( $existing_areas, array_slice( $areas, 0, count( $existing_areas ) ) );
	}
}
