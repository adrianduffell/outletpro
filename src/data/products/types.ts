/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

export type PriceMinorUnits = {
	minorUnits: number;
	decimals: number;
};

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
	date_on_sale_from?: string | null;
	date_on_sale_from_gmt?: string | null;
	date_on_sale_to?: string | null;
	date_on_sale_to_gmt?: string | null;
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
	| 'id'
	| 'regular_price'
	| 'sale_price'
	| 'on_sale'
	| 'date_on_sale_from'
	| 'date_on_sale_from_gmt'
	| 'date_on_sale_to'
	| 'date_on_sale_to_gmt'
>;
