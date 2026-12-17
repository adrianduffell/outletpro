<?php
/**
 * Scheduled background tasks.
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

namespace OutletPro;

use Automattic\WooCommerce\Utilities\FeaturesUtil;

defined( 'ABSPATH' ) || exit;

/**
 * Register markdown actions and ensure a daily scan is scheduled after init.
 *
 * @internal
 */
function init_auto_markdowns(): void {
	add_action( 'outletpro_run_auto_markdowns', 'OutletPro\run_auto_markdowns_hook' );
	add_action( 'outletpro_run_auto_markdowns_batch', 'OutletPro\run_auto_markdowns_batch_hook' );
	register_deactivation_hook( PLUGIN_FILE, 'OutletPro\deactivate_auto_markdowns_hook' );
	if ( as_has_scheduled_action( 'outletpro_run_auto_markdowns', array(), 'outletpro' ) ) {
		return;
	}
	try {
		$action_id = as_schedule_recurring_action( time(), DAY_IN_SECONDS, 'outletpro_run_auto_markdowns', array(), 'outletpro', true );
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Daily automatic markdowns could not be scheduled.' );
		return;
	}
	if ( 0 !== $action_id ) {
		return;
	}
	if ( as_has_scheduled_action( 'outletpro_run_auto_markdowns', array(), 'outletpro' ) ) {
		return;
	}
	wc_get_logger()->error( 'Daily automatic markdowns could not be scheduled.' );
}

/**
 * Queue a scan when automatic markdowns are enabled and no scan is running.
 *
 * Fired by `outletpro_run_auto_markdowns` through Action Scheduler.
 *
 * @internal WordPress action hook
 */
function run_auto_markdowns_hook(): void {
	if ( ! get_option( OUTLET_AUTO_MARKDOWN_OPTION, false ) ) {
		return;
	}
	if ( array() === get_option( OUTLET_MARKDOWN_LADDER_OPTION, array() ) ) {
		return;
	}
	if ( as_has_scheduled_action( 'outletpro_run_auto_markdowns_batch', null, 'outletpro' ) ) {
		return;
	}
	$query = new \WP_Query(
		array(
			'post_type'      => 'product',
			'post_status'    => 'any',
			'posts_per_page' => 100,
			'fields'         => 'ids',
			'tax_query'      => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
				array(
					'taxonomy' => OUTLET_STATUS_TAXONOMY,
					'field'    => 'name',
					'terms'    => OUTLET_STATUS_CANONICAL_TERM,
				),
			),
		)
	);
	$page  = $query->max_num_pages;
	if ( $page < 1 ) {
		return;
	}
	try {
		$action_id = as_enqueue_async_action( 'outletpro_run_auto_markdowns_batch', array( $page ), 'outletpro', true );
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Automatic markdown scan could not be queued.' );
		return;
	}
	if ( 0 !== $action_id ) {
		return;
	}
	if ( as_has_scheduled_action( 'outletpro_run_auto_markdowns_batch', null, 'outletpro' ) ) {
		return;
	}
	wc_get_logger()->error( 'Automatic markdown scan could not be queued.' );
}

/**
 * Apply the latest due markdown to a batch, processing the last page first.
 * After Day 1, sales must be flat or falling across 14-day periods.
 *
 * Fired by `outletpro_run_auto_markdowns_batch` through Action Scheduler.
 *
 * @param int $page Page of outlet products to process.
 * @internal WordPress action hook
 */
function run_auto_markdowns_batch_hook( int $page ): void {
	if ( $page < 1 ) {
		wc_get_logger()->error( 'Automatic markdown page must be positive.' );
		return;
	}
	if ( ! get_option( OUTLET_AUTO_MARKDOWN_OPTION, false ) ) {
		return;
	}
	$query_args = array(
		'post_type'      => 'product',
		'post_status'    => 'any',
		'posts_per_page' => 100,
		'paged'          => $page,
		'orderby'        => 'ID',
		'order'          => 'DESC',
		'fields'         => 'ids',
		'no_found_rows'  => true,
		'tax_query'      => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
			array(
				'taxonomy' => OUTLET_STATUS_TAXONOMY,
				'field'    => 'name',
				'terms'    => OUTLET_STATUS_CANONICAL_TERM,
			),
		),
	);
	$query      = new \WP_Query( $query_args );
	foreach ( $query->posts as $product_id ) {
		if ( ! get_option( OUTLET_AUTO_MARKDOWN_OPTION, false ) ) {
			return;
		}
		try {
			$product = wc_get_product( $product_id );
		} catch ( \Throwable $e ) {
			wc_get_logger()->error( 'Outlet product could not be retrieved.', array( 'product_id' => $product_id ) );
			continue;
		}
		if ( ! $product ) {
			continue;
		}
		try {
			$outlet = is_outlet( $product );
		} catch ( \Throwable $e ) {
			wc_get_logger()->error( 'Outlet membership could not be checked.', array( 'product_id' => $product_id ) );
			continue;
		}
		if ( ! $outlet ) {
			continue;
		}
		if ( in_array( $product->get_meta( '_outletpro_disable_auto_markdown', true, 'edit' ), array( true, '1' ), true ) ) {
			continue;
		}
		try {
			$day = get_product_days_in_outlet( $product );
		} catch ( \Throwable $e ) {
			wc_get_logger()->error( 'Outlet day could not be calculated.', array( 'product_id' => $product_id ) );
			continue;
		}
		if ( null === $day ) {
			continue;
		}
		try {
			$markdown = get_markdown_ladder_step( $day );
		} catch ( \Throwable $e ) {
			wc_get_logger()->error( 'Automatic markdown step could not be retrieved.', array( 'product_id' => $product_id ) );
			continue;
		}
		if ( null === $markdown ) {
			continue;
		}
		try {
			$current_markdown = get_product_markdown_amount( $product );
		} catch ( \Throwable $e ) {
			wc_get_logger()->error( 'Outlet product markdown could not be calculated.', array( 'product_id' => $product_id ) );
			continue;
		}
		if ( $current_markdown >= $markdown ) {
			continue;
		}
		if ( $day > 1 && FeaturesUtil::feature_is_enabled( 'analytics' ) ) {
			try {
				$trend = get_product_sales_trend( $product_id, 14 );
			} catch ( \Throwable $e ) {
				wc_get_logger()->error( 'Outlet product sales trend could not be retrieved.', array( 'product_id' => $product_id ) );
				continue;
			}
			if ( $trend > 0 ) {
				continue;
			}
		}
		try {
			apply_automatic_markdown( $product );
		} catch ( \Throwable $e ) {
			wc_get_logger()->error( 'Automatic markdown could not be applied to the outlet product.', array( 'product_id' => $product_id ) );
		}
	}
	if ( $page <= 1 ) {
		return;
	}
	if ( ! get_option( OUTLET_AUTO_MARKDOWN_OPTION, false ) ) {
		return;
	}
	try {
		$action_id = as_enqueue_async_action( 'outletpro_run_auto_markdowns_batch', array( $page - 1 ), 'outletpro', true );
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Automatic markdown batch could not be queued.' );
		return;
	}
	if ( 0 !== $action_id ) {
		return;
	}
	wc_get_logger()->error( 'Automatic markdown batch could not be queued.' );
}

/**
 * Cancel the markdown scanner's actions when the plugin is deactivated.
 *
 * Fired by the plugin's WordPress deactivation hook.
 *
 * @internal WordPress action hook
 */
function deactivate_auto_markdowns_hook(): void {
	try {
		as_unschedule_all_actions( 'outletpro_run_auto_markdowns', null, 'outletpro' );
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Daily automatic markdowns could not be cancelled.' );
	}
	try {
		as_unschedule_all_actions( 'outletpro_run_auto_markdowns_batch', null, 'outletpro' );
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Automatic markdown batches could not be cancelled.' );
	}
}
