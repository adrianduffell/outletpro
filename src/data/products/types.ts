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

export type PriceRecord = Pick<
	RestProduct,
	'id' | 'regular_price' | 'sale_price' | 'on_sale'
>;

export type RestVariation = PriceRecord;

export type SalePriceUpdate = Pick< PriceRecord, 'id' | 'sale_price' >;
