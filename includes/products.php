<?php
/**
 * Product functions.
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

namespace OutletPro;

defined( 'ABSPATH' ) || exit;

/**
 * Initialize product hooks.
 *
 * @internal
 */
function init_products(): void {
	register_disable_auto_markdown_meta();
	register_added_at_meta();
	add_filter( 'woocommerce_sale_badge_text', 'OutletPro\sale_badge_text_hook', PHP_INT_MAX, 2 );
	add_filter( 'woocommerce_sale_flash', 'OutletPro\sale_flash_hook', PHP_INT_MAX, 3 );
	add_action( 'woocommerce_after_product_object_save', 'OutletPro\update_search_index_hook' );
	add_action( 'outletpro_reindex_search_facets', 'OutletPro\reindex_search_facets' );
	add_action( 'outletpro_reindex_search_facets_batch', 'OutletPro\reindex_search_facets_batch' );
	add_action( 'created_' . OUTLET_SEARCH_INDEX_TAXONOMY, 'OutletPro\defer_reindex_all_outlet_products_hook' );
	add_action( 'edited_' . OUTLET_SEARCH_INDEX_TAXONOMY, 'OutletPro\defer_reindex_all_outlet_products_hook' );
	add_action( 'delete_' . OUTLET_SEARCH_INDEX_TAXONOMY, 'OutletPro\defer_reindex_all_outlet_products_hook' );
}

/**
 * Register meta to disable auto-markdown for the product.
 *
 * @internal
 */
function register_disable_auto_markdown_meta(): void {
	register_post_meta(
		'product',
		'_outletpro_disable_auto_markdown',
		array(
			'description'  => __( 'Disable automatic markdowns if in outlet.', 'outletpro' ),
			'type'         => 'boolean',
			'single'       => true,
			'default'      => '0',
			'show_in_rest' => false,
		)
	);
}

/**
 * Register the UTC ISO 8601 timestamp when a product was added to the outlet.
 *
 * @internal
 */
function register_added_at_meta(): void {
	register_post_meta(
		'product',
		'outletpro_added_at',
		array(
			'description'  => __( 'UTC ISO 8601 timestamp when the product was added to outlet.', 'outletpro' ),
			'type'         => 'string',
			'single'       => true,
			'default'      => '',
			'show_in_rest' => false,
		)
	);
}

/**
 * Returns the matching step in the markdown ladder for a given day.
 *
 * Matches the minimum day. For example, a request for day 16 in a ladder of
 * [ 1, 10 ], [ 15, 20 ], [ 30, 30 ] returns 20, the amount for day 15.
 *
 * @param int $day Day number.
 * @throws \InvalidArgumentException If the day is not positive.
 * @throws \RuntimeException If the ladder or selected percentage is invalid.
 * @internal
 */
function get_auto_markdown_amount( int $day ): ?int {
	if ( $day < 1 ) {
		throw new \InvalidArgumentException( 'Outlet day must be positive.' );
	}
	$ladder = get_option( OUTLET_MARKDOWN_LADDER_OPTION, array() );
	if ( ! is_array( $ladder ) ) {
		throw new \RuntimeException( 'Markdown ladder must be an array.' );
	}
	$selected_day  = 0;
	$selected_step = null;
	foreach ( $ladder as $step ) {
		if ( ! is_array( $step ) ) {
			throw new \RuntimeException( 'Markdown ladder step must be an array.' );
		}
		if ( ! array_key_exists( 0, $step ) ) {
			throw new \RuntimeException( 'Markdown ladder day is missing.' );
		}
		if ( ! is_int( $step[0] ) ) {
			throw new \RuntimeException( 'Markdown ladder day must be an integer.' );
		}
		if ( $step[0] < 1 ) {
			throw new \RuntimeException( 'Markdown ladder day must be positive.' );
		}
		if ( $step[0] > $day ) {
			continue;
		}
		if ( $step[0] <= $selected_day ) {
			continue;
		}
		$selected_day  = $step[0];
		$selected_step = $step;
	}
	if ( null === $selected_step ) {
		return null;
	}
	if ( ! array_key_exists( 1, $selected_step ) ) {
		throw new \RuntimeException( 'Markdown level is missing.' );
	}
	$markdown = $selected_step[1];
	if ( ! is_int( $markdown ) ) {
		throw new \RuntimeException( 'Markdown level must be an integer.' );
	}
	if ( $markdown < 1 ) {
		throw new \RuntimeException( 'Markdown level is below the allowed range.' );
	}
	if ( $markdown > 100 ) {
		throw new \RuntimeException( 'Markdown level exceeds the allowed range.' );
	}
	return $markdown;
}

/**
 * Set and save sale prices using the store's lowest markdown level.
 *
 * Replaces regular sale prices only when it would make the new price lower.
 * Replaces existing scheduled sale prices in all cases.
 *
 * Uses calculate_sale_price() to match the original price format.
 *
 * @param \WC_Product $product Product to mark down.
 * @throws \RuntimeException If markdown levels or product prices are invalid.
 * @internal
 */
function apply_automatic_markdown( \WC_Product $product ): void {
	$levels = get_option( OUTLET_MARKDOWN_LEVELS_OPTION, array() );
	if ( ! is_array( $levels ) ) {
		throw new \RuntimeException( 'Markdown levels are invalid.' );
	}
	if ( array() === $levels ) {
		return;
	}
	foreach ( $levels as $level ) {
		if ( ! is_int( $level ) ) {
			throw new \RuntimeException( 'Markdown level must be an integer.' );
		}
		if ( $level < 1 ) {
			throw new \RuntimeException( 'Markdown level is below the allowed range.' );
		}
		if ( $level > 100 ) {
			throw new \RuntimeException( 'Markdown level exceeds the allowed range.' );
		}
	}
	if ( $product instanceof \WC_Product_Variable ) {
		foreach ( $product->get_children() as $child_id ) {
			$child = wc_get_product( $child_id );
			if ( ! $child ) {
				throw new \RuntimeException( 'Outlet variation could not be retrieved.' );
			}
			apply_automatic_markdown( $child );
		}
		\WC_Product_Variable::sync( $product );
		return;
	}
	$regular_price = $product->get_regular_price( 'edit' );
	if ( '' === $regular_price ) {
		return;
	}
	if ( ! is_numeric( $regular_price ) ) {
		throw new \RuntimeException( 'Outlet product regular price is invalid.' );
	}
	if ( $regular_price <= 0 ) {
		return;
	}
	$regular_price       = wc_format_decimal( $regular_price, wc_get_price_decimals() );
	$sale_price          = calculate_sale_price( $regular_price, min( $levels ) );
	$existing_sale_price = $product->get_sale_price( 'edit' );
	if ( $product->is_on_sale( 'edit' ) && $existing_sale_price <= $sale_price ) {
		return;
	}
	$product->set_sale_price( $sale_price );
	$product->set_date_on_sale_from( null );
	$product->set_date_on_sale_to( null );
	$product->save();
}

/**
 * Return the percentage markdown for a product.
 *
 * The markdown is rounded down to avoid overstating the amount.
 *
 * Variable products must have the same markdown for all variations to return a markdown.
 *
 * @param \WC_Product $product Product to calculate the markdown for.
 * @return int Discount percentage rounded down, or zero when there is no shared markdown.
 * @throws \RuntimeException If product prices or the calculated markdown are invalid.
 * @internal
 */
function get_product_markdown_amount( \WC_Product $product ): int {
	$prices = array(
		'price'         => array( $product->get_price() ),
		'regular_price' => array( $product->get_regular_price() ),
	);
	if ( $product instanceof \WC_Product_Variable ) {
		$prices = $product->get_variation_prices();
	}

	$markdown = null;
	foreach ( $prices['price'] as $id => $price ) {
		$regular_price = $prices['regular_price'][ $id ];
		if ( '' === $price ) {
			return 0;
		}
		if ( '' === $regular_price ) {
			return 0;
		}
		if ( ! is_numeric( $price ) ) {
			throw new \RuntimeException( 'Outlet product price is invalid.' );
		}
		if ( ! is_numeric( $regular_price ) ) {
			throw new \RuntimeException( 'Outlet product regular price is invalid.' );
		}
		if ( $regular_price <= 0 ) {
			return 0;
		}
		if ( $price >= $regular_price ) {
			return 0;
		}

		$discount = ( 1 - $price / $regular_price ) * 100;

		// Allow tiny floating-point errors.
		$epsilon = 1e-9;
		$amount  = filter_var( floor( $discount + $epsilon ), FILTER_VALIDATE_INT );
		if ( false === $amount ) {
			throw new \RuntimeException( 'Outlet product markdown amount is invalid.' );
		}
		if ( null !== $markdown && $markdown !== $amount ) {
			return 0;
		}
		$markdown = $amount;
	}

	return $markdown ?? 0;
}

/**
 * Return the product's price level.
 *
 * @param \WC_Product $product Product to get the price level for.
 * @return int|null Assigned price level, or null when no level is assigned.
 * @throws \RuntimeException If the price levels cannot be retrieved.
 * @internal
 */
function get_product_price_level( \WC_Product $product ): ?int {
	if ( 0 === $product->get_id() ) {
		return null;
	}

	foreach ( get_price_tiers() as $level ) {
		if ( has_term( 'outlet-price-' . $level, OUTLET_SEARCH_INDEX_TAXONOMY, $product->get_id() ) ) {
			return $level;
		}
	}

	return null;
}

/**
 * Return the sales trend for a product.
 *
 * Uses WooCommerce analytics tables, which must be in sync.
 *
 * Sales are flat when within margin of +- 5 units, or 10 percent, whichever is larger.
 *
 * @param int $product_id Product ID (the parent ID for a variable product).
 * @param int $days       Number of days in each comparison period.
 * @return int 1 for increasing sales, -1 for decreasing sales, or 0 for flat sales.
 * @throws \InvalidArgumentException If the product ID or period is not positive.
 * @throws \RuntimeException If Analytics is disabled, sales cannot be retrieved, or quantities are invalid.
 * @internal
 */
function get_product_sales_trend( int $product_id, int $days = 15 ): int {
	global $wpdb;

	if ( $product_id < 1 ) {
		throw new \InvalidArgumentException( 'Product ID must be positive.' );
	}
	if ( $days < 1 ) {
		throw new \InvalidArgumentException( 'Sales period must be positive.' );
	}
	if ( ! \Automattic\WooCommerce\Utilities\FeaturesUtil::feature_is_enabled( 'analytics' ) ) {
		throw new \RuntimeException( 'WooCommerce Analytics must be enabled to retrieve product sales.' );
	}

	$utc      = new \DateTimeZone( 'UTC' );
	$now      = time();
	$midpoint = $now - $days * DAY_IN_SECONDS;
	$start    = $midpoint - $days * DAY_IN_SECONDS;

	// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Sales must reflect the current rolling periods.
	$result = $wpdb->get_row(
		$wpdb->prepare(
			"SELECT
				COALESCE(SUM(CASE
					WHEN o.date_created_gmt >= %s
					THEN p.product_qty ELSE 0
					END), 0) AS recent,
				COALESCE(SUM(CASE
					WHEN o.date_created_gmt < %s
					THEN p.product_qty ELSE 0
					END), 0) AS previous
			FROM {$wpdb->prefix}wc_order_product_lookup p
			INNER JOIN {$wpdb->prefix}wc_order_stats o
				ON p.order_id = o.order_id
			WHERE p.product_id = %d
				AND o.date_created_gmt >= %s
				AND o.date_created_gmt < %s
				AND o.status IN ('wc-completed', 'wc-processing', 'wc-refunded')
				AND o.parent_id = 0",
			wp_date( 'Y-m-d H:i:s', $midpoint, $utc ),
			wp_date( 'Y-m-d H:i:s', $midpoint, $utc ),
			$product_id,
			wp_date( 'Y-m-d H:i:s', $start, $utc ),
			wp_date( 'Y-m-d H:i:s', $now, $utc )
		)
	);

	if ( ! $result ) {
		throw new \RuntimeException( 'Unable to retrieve product sales.' );
	}

	$recent   = filter_var( $result->recent, FILTER_VALIDATE_INT );
	$previous = filter_var( $result->previous, FILTER_VALIDATE_INT );
	if ( false === $recent ) {
		throw new \RuntimeException( 'Recent product sales quantity is invalid.' );
	}
	if ( false === $previous ) {
		throw new \RuntimeException( 'Previous product sales quantity is invalid.' );
	}

	// Unit totals are integers, so round the 10% tolerance down without floats.
	if ( abs( $recent - $previous ) <= max( 5, intdiv( $previous, 10 ) ) ) {
		return 0;
	}

	return $recent <=> $previous;
}

/**
 * Returns text for the sale badge.
 *
 * @param \WC_Product $product Product displayed by the badge.
 * @return string|null Sale badge label, or null when no label applies.
 * @throws \RuntimeException If rules are invalid or product information cannot be determined.
 * @internal
 */
function get_sale_badge_label( \WC_Product $product ): ?string {
	$rules = get_option( OUTLET_SALE_BADGE_RULES_OPTION, array() );
	if ( ! is_array( $rules ) ) {
		throw new \RuntimeException( 'Sale badge rules are invalid.' );
	}
	if ( array() === $rules ) {
		return null;
	}
	if ( ! is_outlet( $product ) ) {
		return null;
	}

	$discount = null;
	foreach ( $rules as $rule ) {
		if ( ! is_string( $rule ) ) {
			throw new \RuntimeException( 'Sale badge rule is invalid.' );
		}
		if ( 1 !== preg_match( '/^(price|markdown)(.*)$/D', $rule, $parts ) ) {
			throw new \RuntimeException( 'Sale badge rule is invalid.' );
		}
		$start = 1;
		$end   = null;
		if ( '' !== $parts[2] ) {
			list( $start, $end ) = parse_range( $parts[2] );
		}
		$offset = $start - 1;
		$length = null === $end ? null : $end - $start + 1;
		if ( 'price' === $parts[1] ) {
			$level = get_product_price_level( $product );
			if ( null === $level ) {
				continue;
			}
			if ( ! in_array( $level, array_slice( get_price_tiers(), $offset, $length ), true ) ) {
				continue;
			}
			$amount = html_entity_decode( wp_strip_all_tags( wc_price( $level, array( 'decimals' => 0 ) ) ), ENT_QUOTES, 'UTF-8' );
			/* translators: %s: formatted outlet price level, including the currency symbol. */
			return sprintf( __( 'Under %s', 'outletpro' ), $amount );
		}

		$discount ??= get_product_markdown_amount( $product );
		if ( $discount <= 0 ) {
			continue;
		}
		if ( '' !== $parts[2] ) {
			$levels = array_reverse( get_discount_tiers() );
			$level  = null;
			foreach ( $levels as $threshold ) {
				if ( $discount >= $threshold ) {
					$level = $threshold;
					break;
				}
			}
			if ( ! in_array( $level, array_slice( $levels, $offset, $length ), true ) ) {
				continue;
			}
		}
		/* translators: %s: rounded discount percentage. */
		return sprintf( __( '%s%% off', 'outletpro' ), $discount );
	}

	return null;
}

/**
 * Customize sale badge block label for outlet products.
 *
 * Fired by `woocommerce_sale_badge_text`.
 *
 * @param string      $text Original sale badge text.
 * @param \WC_Product $product Product displayed by the badge.
 * @return string Sale badge text.
 * @internal WordPress filter hook
 */
function sale_badge_text_hook( string $text, \WC_Product $product ): string {
	try {
		return get_sale_badge_label( $product ) ?? $text;
	} catch ( \Throwable $e ) {
		return $text;
	}
}

/**
 * Customize classic sale badge label for outlet products.
 *
 * Fired by `woocommerce_sale_flash`.
 *
 * @param string      $html Original sale badge markup.
 * @param \WP_Post    $post Product post.
 * @param \WC_Product $product Product displayed by the badge.
 * @return string Sale badge markup with its original attributes.
 * @internal WordPress filter hook
 */
function sale_flash_hook( string $html, \WP_Post $post, \WC_Product $product ): string {
	try {
		$label = get_sale_badge_label( $product );
	} catch ( \Throwable $e ) {
		return $html;
	}

	if ( null === $label ) {
		return $html;
	}
	if ( '' === $label ) {
		return $html;
	}

	$processor = new \WP_HTML_Tag_Processor( $html );
	if ( ! $processor->next_tag( array( 'class_name' => 'onsale' ) ) ) {
		return $html;
	}

	$tag_name = $processor->get_tag();
	if ( ! $processor->next_token() ) {
		return $html;
	}
	if ( '#text' !== $processor->get_token_type() ) {
		return $html;
	}
	$processor->set_modifiable_text( $label );
	if ( ! $processor->next_token() ) {
		return $html;
	}
	if ( ! $processor->is_tag_closer() ) {
		return $html;
	}
	if ( $tag_name !== $processor->get_tag() ) {
		return $html;
	}

	return $processor->get_updated_html();
}

/**
 * Schedule re-indexing a product’s search facets after it is saved.
 *
 * Fired by `woocommerce_after_product_object_save`.
 *
 * @param \WC_Product $product Saved product.
 * @internal WordPress action hook
 */
function update_search_index_hook( \WC_Product $product ): void {
	// Skip variations, since Woo will also fire the hook for the parent product.
	if ( $product->is_type( 'variation' ) ) {
		return;
	}

	try {
		if ( ! is_outlet( $product ) ) {
			return;
		}
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Outlet product status could not be determined.' );
		return;
	}

	try {
		as_enqueue_async_action( 'outletpro_reindex_search_facets', array( $product->get_id() ), 'outletpro' );
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Outlet product search index update could not be scheduled.' );
	}
}

/**
 * Defer search index re-indexing until shutdown.
 *
 * Fired by `created_outletpro_search_index`, `edited_outletpro_search_index`, and `delete_outletpro_search_index`.
 *
 * @internal WordPress action hook
 */
function defer_reindex_all_outlet_products_hook(): void {
	add_action( 'shutdown', 'OutletPro\reindex_all_outlet_products_hook' );
}

/**
 * Schedule outlet products for re-indexing in batches of 100 after search index terms change.
 *
 * Fired by `shutdown`.
 *
 * @internal WordPress action hook
 */
function reindex_all_outlet_products_hook(): void {
	$page = 1;
	do {
		try {
			$query = new \WP_Query(
				array(
					'post_type'      => 'product',
					'post_status'    => 'any',
					'posts_per_page' => 100,
					'paged'          => $page,
					'orderby'        => 'ID',
					'order'          => 'ASC',
					'fields'         => 'ids',
					'no_found_rows'  => true,
					'tax_query'      => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
						array(
							'taxonomy' => OUTLET_STATUS_TAXONOMY,
							'field'    => 'name',
							'terms'    => OUTLET_STATUS_CANONICAL_TERM,
						),
					),
				)
			);
		} catch ( \Throwable $e ) {
			wc_get_logger()->error( 'Outlet products could not be retrieved for search index updates.' );
			return;
		}

		if ( empty( $query->posts ) ) {
			return;
		}

		try {
			as_enqueue_async_action( 'outletpro_reindex_search_facets_batch', array( $query->posts ), 'outletpro' );
		} catch ( \Throwable $e ) {
			wc_get_logger()->error( 'Outlet product search index batch could not be scheduled.' );
			return;
		}
		$batch_size = count( $query->posts );
		++$page;
	} while ( 100 === $batch_size );
}

/**
 * Reindex the search facets for a batch of products.
 *
 * @param array<\WC_Product|int> $products Product objects or product IDs.
 * @internal
 */
function reindex_search_facets_batch( array $products ): void {
	foreach ( $products as $product ) {
		reindex_search_facets( $product );
	}
}

/**
 * Reindex the search facets for a product.
 *
 * @param \WC_Product|int $product Product object or product ID.
 * @internal
 */
function reindex_search_facets( $product ): void { // phpcs:ignore SlevomatCodingStandard.TypeHints.ParameterTypeHint.MissingNativeTypeHint -- PHP 7.4 does not support a WC_Product|int union type.
	if ( is_int( $product ) ) {
		$product = wc_get_product( $product );

		if ( ! $product ) {
			return; // A queued product may have been deleted before the action runs.
		}
	}

	try {
		if ( ! is_outlet( $product ) ) {
			set_search_index_facets( $product, null, null );
			return;
		}
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Outlet product search index could not be removed from non-outlet product.' );
		return;
	}

	try {
		set_search_index_facets(
			$product,
			classify_price_tier( $product ),
			classify_discount_tier( $product )
		);
	} catch ( \Throwable $e ) {
		wc_get_logger()->error( 'Outlet product search indexes could not be synchronized.' );
	}
}

/**
 * Classify the price tier for the product.
 *
 * @param \WC_Product $product Product to classify.
 * @return int|null Matching price tier threshold.
 * @throws \RuntimeException If the product price is invalid.
 * @throws \RuntimeException If the price tiers cannot be retrieved.
 * @internal
 */
function classify_price_tier( \WC_Product $product ): ?int {
	if ( $product->is_type( 'variable' ) ) {
		return classify_price_tier_for_variable_product( $product );
	}

	$price = $product->get_price();
	// WooCommerce represents unset prices as empty strings.
	if ( '' === $price ) {
		return null;
	}
	if ( ! is_numeric( $price ) ) {
		throw new \RuntimeException( 'Outlet product price is invalid.' );
	}

	$tiers = get_price_tiers();
	$match = null;
	$best  = INF;
	foreach ( $tiers as $threshold ) {
		if ( $price > $threshold ) {
			continue;
		}
		if ( $threshold >= $best ) {
			continue;
		}
		$match = $threshold;
		$best  = $threshold;
	}

	return $match;
}

/**
 * Classify the price tier for the product.
 *
 * Returns the lowest price tier across all visible variations.
 *
 * @param \WC_Product_Variable $product Product to classify.
 * @return int|null Smallest matching variation price tier.
 * @throws \RuntimeException If a variation cannot be retrieved or classified.
 * @internal
 */
function classify_price_tier_for_variable_product( \WC_Product_Variable $product ): ?int {
	// Determine the visible variations from the price lookup.
	$prices        = $product->get_variation_prices( false );
	$variation_ids = array_keys( $prices['price'] );

	$tier = null;
	foreach ( $variation_ids as $variation_id ) {
		$variation = wc_get_product( $variation_id );
		if ( ! $variation ) {
			throw new \RuntimeException( 'Outlet product variation could not be retrieved.' );
		}
		$variation_tier = classify_price_tier( $variation );
		if ( null === $variation_tier ) {
			continue;
		}
		$tier = null === $tier ? $variation_tier : min( $tier, $variation_tier );
	}
	return $tier;
}

/**
 * Classify the discount tier for the product.
 *
 * @param \WC_Product $product Product to classify.
 * @return int|null Matching discount tier threshold.
 * @throws \RuntimeException If the product prices are invalid.
 * @throws \RuntimeException If the discount tiers cannot be retrieved.
 * @internal
 */
function classify_discount_tier( \WC_Product $product ): ?int {
	if ( $product->is_type( 'variable' ) ) {
		return classify_discount_tier_for_variable_product( $product );
	}

	$price         = $product->get_price();
	$regular_price = $product->get_regular_price();

	// WooCommerce represents unset prices as empty strings.
	if ( '' === $price ) {
		return null;
	}

	if ( '' === $regular_price ) {
		return null;
	}

	if ( ! is_numeric( $price ) ) {
		throw new \RuntimeException( 'Outlet product price is invalid.' );
	}

	if ( ! is_numeric( $regular_price ) ) {
		throw new \RuntimeException( 'Outlet product regular price is invalid.' );
	}

	$discount = $regular_price > 0 && $price < $regular_price ? ( 1 - $price / $regular_price ) * 100 : 0;

	// Allow tiny floating-point errors at discount tier boundaries.
	$epsilon = 1e-9;

	$tiers = get_discount_tiers();
	$match = null;
	$best  = -INF;

	foreach ( $tiers as $threshold ) {
		if ( $discount + $epsilon < $threshold ) {
			continue;
		}

		if ( $threshold <= $best ) {
			continue;
		}

		$match = $threshold;
		$best  = $threshold;
	}

	return $match;
}

/**
 * Classify the discount tier for variable products.
 *
 * Ensures that all visible variations have the same discount tier, otherwise returns null due to the mismatch.
 *
 * @param \WC_Product_Variable $product Product to classify.
 * @return int|null Shared variation discount tier, or null when tiers differ.
 * @throws \RuntimeException If a variation cannot be retrieved or classified.
 * @internal
 */
function classify_discount_tier_for_variable_product( \WC_Product_Variable $product ): ?int {
	// Determine the visible variations from the price lookup.
	$prices        = $product->get_variation_prices( false );
	$variation_ids = array_keys( $prices['price'] );

	$tier = null;

	foreach ( $variation_ids as $variation_id ) {
		$variation = wc_get_product( $variation_id );

		if ( ! $variation ) {
			throw new \RuntimeException( 'Outlet product variation could not be retrieved.' );
		}

		$variation_tier = classify_discount_tier( $variation );

		if ( null === $variation_tier ) {
			return null;
		}

		if ( null !== $tier && $tier !== $variation_tier ) {
			return null;
		}

		$tier = $variation_tier;
	}

	return $tier;
}

/**
 * Set the product's search index facets.
 *
 * @param \WC_Product $product Product to update.
 * @param int|null    $price_tier Price tier, or null when no tier matches.
 * @param int|null    $discount_tier Discount tier, or null when no tier matches.
 * @throws \RuntimeException If term assignment fails.
 * @internal
 */
function set_search_index_facets( \WC_Product $product, ?int $price_tier, ?int $discount_tier ): void {
	$search_indexes = array();

	if ( null !== $price_tier ) {
		$search_indexes[] = 'outlet-price-' . $price_tier;
	}

	if ( null !== $discount_tier ) {
		$search_indexes[] = 'outlet-discount-' . $discount_tier;
	}

	$result = wp_set_object_terms( $product->get_id(), $search_indexes, OUTLET_SEARCH_INDEX_TAXONOMY );

	if ( is_wp_error( $result ) ) {
		throw new \RuntimeException( 'Outlet search indexes could not be assigned.' );
	}
}
