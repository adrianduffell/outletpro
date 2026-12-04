/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

export type RestProduct = {
	id: number;
	name: string;
	sku: string;
	type: string;
	status: string;
	images: { src: string; thumbnail?: string }[];
	price_html: string;
	regular_price: string;
	sale_price: string;
	on_sale: boolean;
	variations: number[];
	date_created_gmt: string | null;
	stock_status: string;
	manage_stock: boolean;
	stock_quantity: number | null;
	total_sales: number;
	categories: { id: number; name: string }[];
	outletpro: { is_outlet?: boolean };
	meta_data: { key: string; value: unknown }[];
	_links?: { self?: { href: string; targetHints?: { allow: string[] } }[] };
};

export type RestVariation = Pick<
	RestProduct,
	'id' | 'regular_price' | 'sale_price' | 'on_sale'
> & { status?: string };

export type SalePriceUpdate = { id: number; sale_price: string };

// Editor-only edits. The save adapter removes these before calling WooCommerce.
export type ProductRecord = RestProduct & {
	pending_sale_prices?: SalePriceUpdate[];
	// Invalidate variation-price readers even when the parent's range is unchanged.
	price_revision?: number;
};
