<?php
/**
 * Tests for run_auto_markdowns_hook().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use function OutletPro\init_auto_markdowns;
use const OutletPro\OUTLET_AUTO_MARKDOWN_OPTION;
use const OutletPro\OUTLET_MARKDOWN_LADDER_OPTION;

class Test_Run_Auto_Markdowns_Hook extends WP_UnitTestCase {

	public function test_queues_a_scan_when_enabled(): void {
		// Arrange.
		init_auto_markdowns();
		as_unschedule_all_actions( 'outletpro_run_auto_markdowns_batch', null, 'outletpro' );
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		$action_id = as_enqueue_async_action( 'outletpro_run_auto_markdowns', array(), 'outletpro' );
		// Act.
		ActionScheduler::runner()->process_action( $action_id, 'test' );
		// Assert.
		$this->assertTrue( as_has_scheduled_action( 'outletpro_run_auto_markdowns_batch', array( 1 ), 'outletpro' ) );
	}

	public function test_completes_when_the_scan_cannot_be_queued(): void {
		// Arrange.
		init_auto_markdowns();
		as_unschedule_all_actions( 'outletpro_run_auto_markdowns_batch', null, 'outletpro' );
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		$action_id = as_enqueue_async_action( 'outletpro_run_auto_markdowns', array(), 'outletpro' );
		add_filter( 'pre_as_enqueue_async_action', '__return_zero' );
		// Act.
		ActionScheduler::runner()->process_action( $action_id, 'test' );
		// Assert.
		$this->assertSame( ActionScheduler_Store::STATUS_COMPLETE, ActionScheduler::store()->get_status( $action_id ) );
	}

	public function test_skips_an_existing_scan(): void {
		// Arrange.
		init_auto_markdowns();
		as_unschedule_all_actions( 'outletpro_run_auto_markdowns_batch', null, 'outletpro' );
		update_option( OUTLET_AUTO_MARKDOWN_OPTION, true );
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		as_enqueue_async_action( 'outletpro_run_auto_markdowns_batch', array( 2 ), 'outletpro' );
		$action_id = as_enqueue_async_action( 'outletpro_run_auto_markdowns', array(), 'outletpro' );
		// Act.
		ActionScheduler::runner()->process_action( $action_id, 'test' );
		// Assert.
		$this->assertFalse( as_has_scheduled_action( 'outletpro_run_auto_markdowns_batch', array( 1 ), 'outletpro' ) );
	}
}
