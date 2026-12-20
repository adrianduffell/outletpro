<?php
/**
 * Tests for init_auto_markdowns().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\init_auto_markdowns;

class Test_Init_Auto_Markdowns extends WP_UnitTestCase {

	public function test_keeps_one_daily_action(): void {
		// Arrange.
		as_unschedule_all_actions( 'outletpro_run_auto_markdowns', null, 'outletpro' );
		// Act.
		init_auto_markdowns();
		init_auto_markdowns();
		// Assert.
		$actions = as_get_scheduled_actions(
			array(
				'hook'   => 'outletpro_run_auto_markdowns',
				'group'  => 'outletpro',
				'status' => ActionScheduler_Store::STATUS_PENDING,
			)
		);
		$this->assertCount( 1, $actions );
		$this->assertSame( DAY_IN_SECONDS, reset( $actions )->get_schedule()->get_recurrence() );
	}
}
