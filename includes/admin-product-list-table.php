<?php
/**
 * Admin product list table functions.
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

namespace OutletPro;

defined( 'ABSPATH' ) || exit; // @codeCoverageIgnore

/**
 * Number of days after activation during which the onboarding notice is displayed.
 *
 * @internal
 */
const ONBOARDING_TTL_DAYS = 14;

/**
 * Key used in localStorage to persist the onboarding notice dismissal.
 *
 * @internal
 */
const ONBOARDING_DISMISS_STORAGE_KEY = 'outletpro_product_onboarding_dismissed';

/**
 * Helper to initialize admin product list table features.
 *
 * @internal
 */
function init_admin_product_list_table(): void {
	add_action( 'admin_notices', 'OutletPro\product_onboarding_notice_hook' );
	add_filter( 'woocommerce_admin_stock_html', 'OutletPro\add_badge_to_stock_html_hook', 10, 2 );
}

/**
 * Display the appropriate admin notice on products admin pages.
 *
 * Fired by `admin_notices`.
 *
 * @internal WordPress action hook
 */
function product_onboarding_notice_hook(): void {
	$screen = get_current_screen();

	if ( ! $screen instanceof \WP_Screen || ! in_array( $screen->id, array( 'edit-product', 'product' ), true ) ) {
		return;
	}

	if ( ! current_user_can( 'edit_products' ) ) {
		return;
	}

	$activated_at = get_option( ACTIVATED_AT_OPTION );
	if ( $activated_at && time() - (int) $activated_at > ONBOARDING_TTL_DAYS * DAY_IN_SECONDS ) {
		return;
	}

	try {
		$is_empty = outlet_empty();
	} catch ( \RuntimeException $e ) {
		return;
	}

	// Try to get the outlet page ID; treat a corrupted value the same as no page.
	try {
		$page_id = get_outlet_page_id();
	} catch ( \UnexpectedValueException $e ) {
		$page_id = null;
	}

	$status    = 'info';
	$new_badge = '<span class="outletpro-new">' . esc_html__( 'New', 'outletpro' ) . '</span> ';

	if ( $is_empty ) {
		$edit_url = null;
		if ( null !== $page_id && 'page' === get_post_type( $page_id ) && 'trash' !== get_post_status( $page_id ) ) {
			$edit_url = get_edit_post_link( $page_id );
		}
		$edit_link = $edit_url ? ' <a class="outletpro-button-link" href="' . esc_url( $edit_url ) . '">' . esc_html__( 'Edit outlet page', 'outletpro' ) . '</a>' : '';
		$content   = '<p>' . $new_badge .
			'<strong>' . esc_html__( 'There are no outlet products.', 'outletpro' ) . '</strong> ' .
			esc_html__( 'Get started by editing the outlet page.', 'outletpro' ) .
			$edit_link . '</p>';
	} elseif ( null === $page_id || 'trash' === get_post_status( $page_id ) ) {
		$count   = count_outlet();
		$content = '<p>' . $new_badge .
			/* translators: %d: number of outlet products */
			'<strong>' . sprintf( _n( 'There is %d outlet product.', 'There are %d outlet products.', $count, 'outletpro' ), $count ) . '</strong> ' .
			esc_html__( 'Tip: display outlet products on a page or post using the outlet block.', 'outletpro' ) . '</p>';
	} elseif ( 'publish' !== get_post_status( $page_id ) ) {
		$count     = count_outlet();
		$edit_url  = get_edit_post_link( $page_id );
		$edit_link = $edit_url ? ' <a class="outletpro-button-link" href="' . esc_url( $edit_url ) . '">' . esc_html__( 'Edit page', 'outletpro' ) . '</a>' : '';
		$content   = '<p>' . $new_badge .
			/* translators: %d: number of outlet products */
			'<strong>' . sprintf( _n( 'There is %d outlet product.', 'There are %d outlet products.', $count, 'outletpro' ), $count ) . '</strong> ' .
			esc_html__( 'Make it visible on the store by editing and publishing the outlet page.', 'outletpro' ) .
			$edit_link . '</p>';
	} else {
		$status    = 'success';
		$view_url  = get_permalink( $page_id );
		$view_link = $view_url ? ' <a class="outletpro-button-link" href="' . esc_url( $view_url ) . '">' . esc_html__( 'View page', 'outletpro' ) . '</a>' : '';
		$content   = '<p><span aria-hidden="true" style="font-size:1.1em; margin-right:0.25em">✅</span><span class="screen-reader-text">' . esc_html__( '(complete)', 'outletpro' ) . '</span> ' .
			'<strong>' . esc_html__( 'The outlet page is ready.', 'outletpro' ) . '</strong> ' .
			esc_html__( 'Tip: promote it in your store by creating a link to the outlet page or adding it to the navigation.', 'outletpro' ) .
			$view_link . '</p>';
	}

	?>
<div class="notice notice-<?php echo esc_attr( $status ); ?> is-dismissible outletpro-onboarding-notice">
	<?php echo wp_kses_post( $content ); ?>
</div>
<script>
( function() {
var storageKey = <?php echo wp_json_encode( ONBOARDING_DISMISS_STORAGE_KEY ); ?>;
var noticeClass = 'outletpro-onboarding-notice';
try {
if ( localStorage.getItem( storageKey ) ) {
// Notice has been dismissed, do not show.
return;
}
} catch ( e ) {
// localStorage unavailable (e.g. privacy mode), do not show.
return;
}

var notice = document.querySelector( '.' + noticeClass );

if ( notice ) {
notice.classList.add( 'is-visible' );

var handler = function( event ) {
if ( ! event.target.closest( '.notice-dismiss' ) ) {
return;
}

try {
localStorage.setItem( storageKey, '1' );
} catch ( e ) {}
notice.classList.remove( 'is-visible' );
};

notice.addEventListener( 'click', handler );
}
}() );
</script>
	<?php
}
/**
 * Add the outlet badge to the stock HTML on the product admin list table.
 *
 * Fired by `woocommerce_admin_stock_html`.
 *
 * @internal WordPress filter hook
 * @phpcsSuppress SlevomatCodingStandard.TypeHints
 *
 * @param string|mixed $stock_html The stock HTML.
 * @param \WC_Product  $product    The product object.
 * @return string|mixed The modified stock HTML.
 */
function add_badge_to_stock_html_hook( $stock_html, $product ) {
	try {
		if ( ! is_outlet( $product ) ) {
			return $stock_html;
		}
	} catch ( \Throwable $e ) {
		return $stock_html;
	}
	$label = get_option( OUTLET_BADGE_LABEL_OPTION, '' );
	return $stock_html . '<div class="outletpro-admin-badge">' . esc_html( $label ) . '</div>';
}
